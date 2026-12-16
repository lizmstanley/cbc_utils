import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { stringify } from 'csv-stringify/sync';
import type { Page } from 'puppeteer';
import { fetchChecklist, fetchTaxa, type Checklist, type Taxon } from './ebird/ebird-api.ts';
import { readChecklistOwnerUserId, readPendingChecklists, type PendingChecklist } from './ebird/pending-checklists-page.ts';
import { checkSpecies, type SpeciesCheck } from './species-check.ts';
import { launchBrowser } from './util/launch-browser.ts';
import { loginEbird, logoutEbird } from './util/ebird-login.ts';
import { pauseBetweenPages } from './util/pause.ts';

const OUTPUT_DIR = path.join(import.meta.dirname, 'output');
const KM_PER_MILE = 1.609344;

interface PendingWithOwner extends PendingChecklist {
    readonly ownerUserId: string;
}

type ApiResult<T> = { readonly status: 'ok'; readonly value: T } | { readonly status: 'error'; readonly message: string };

interface ReviewedChecklist {
    readonly pending: PendingWithOwner;
    readonly checklist?: Checklist;
    readonly apiError: string;
    readonly species: readonly SpeciesCheck[];
}

function requireEnv(name: string): string {
    const value = process.env[name];
    if (!value) {
        throw new Error(`checklist-utils: ${name} must be set in .env`);
    }
    return value;
}

function namesWhere(species: readonly SpeciesCheck[], isMatch: (check: SpeciesCheck) => boolean): string {
    return species
        .filter(isMatch)
        .map((check) => check.ebirdName)
        .join('; ');
}

function observerName({ pending, checklist }: ReviewedChecklist): string {
    return checklist?.userDisplayName || pending.sharedBy;
}

function checklistRow(reviewed: ReviewedChecklist): Record<string, string | number> {
    const { pending, checklist, species } = reviewed;
    const distanceKm = checklist?.effortDistanceKm;
    return {
        checklist_id: pending.checklistId,
        checklist_url: pending.url,
        observer_name: observerName(reviewed),
        observer_ebird_user_id: pending.ownerUserId,
        observed_at: checklist?.obsDt ?? '',
        location: pending.location,
        region: pending.region,
        location_id: checklist?.locId ?? '',
        protocol: checklist?.protocolId ?? '',
        duration_hrs: checklist?.durationHrs ?? '',
        distance_mi: distanceKm === undefined ? '' : (distanceKm / KM_PER_MILE).toFixed(2),
        num_observers: checklist?.numObservers ?? '',
        all_species_reported: checklist === undefined ? '' : checklist.allObsReported ? 'yes' : 'no',
        num_taxa: species.length,
        needs_documentation: namesWhere(species, (check) => check.status === 'notOnFormNeedsDocumentation'),
        rare_on_form: namesWhere(species, (check) => check.status === 'rareOnForm'),
        not_countable: namesWhere(species, (check) => check.status === 'notCountable'),
        count_missing_x: namesWhere(species, (check) => check.isCountMissing),
        api_error: reviewed.apiError,
    };
}

function speciesRows(reviewed: ReviewedChecklist): readonly Record<string, string>[] {
    return reviewed.species.map((check) => ({
        checklist_id: reviewed.pending.checklistId,
        observer_name: observerName(reviewed),
        ebird_species_code: check.speciesCode,
        ebird_name: check.ebirdName,
        form_name: check.formName,
        count: check.count,
        form_rarity: check.formRarity,
        status: check.status,
    }));
}

async function logoutReportingFailure(page: Page): Promise<void> {
    // A failed logout must not hide the scrape's own result or error, so it is reported, not thrown.
    try {
        await logoutEbird(page);
    } catch (error) {
        console.error(`LOGOUT FAILED, log out of eBird by hand: ${error instanceof Error ? error.message : String(error)}`);
    }
}

async function readPendingWithOwners(username: string, password: string): Promise<readonly PendingWithOwner[]> {
    const browser = await launchBrowser();
    try {
        const page = await browser.newPage();
        try {
            await loginEbird(page, username, password);
            await pauseBetweenPages();
            const pending = await readPendingChecklists(page);
            console.log(`Found ${pending.length} pending shared checklists`);
            const withOwners: PendingWithOwner[] = [];
            for (const checklist of pending) {
                await pauseBetweenPages();
                const ownerUserId = await readChecklistOwnerUserId(page, checklist.url);
                if (!ownerUserId) {
                    console.warn(`No owner user id found on ${checklist.url}; observer_ebird_user_id is blank`);
                }
                withOwners.push({ ...checklist, ownerUserId });
            }
            return withOwners;
        } finally {
            await logoutReportingFailure(page);
        }
    } finally {
        await browser.close();
    }
}

async function settle<T>(call: Promise<T>): Promise<ApiResult<T>> {
    // Every API failure (HTTP status, timeout, network, bad JSON) is recorded in the CSV, not thrown:
    // throwing here would lose the original checklist ids and links the browser already scraped.
    try {
        return { status: 'ok', value: await call };
    } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        console.warn(`eBird API call failed: ${message}`);
        return { status: 'error', message };
    }
}

async function main(): Promise<void> {
    const apiToken = requireEnv('EBIRD_API_TOKEN');
    const pending = await readPendingWithOwners(requireEnv('CBC_SHARED_EBIRD_USERNAME'), requireEnv('CBC_SHARED_EBIRD_PASSWORD'));
    if (pending.length === 0) {
        console.log('No pending shared checklists');
        return;
    }

    const results: ApiResult<Checklist>[] = [];
    for (const item of pending) {
        console.log(`Fetching ${item.checklistId} from the eBird API`);
        results.push(await settle(fetchChecklist(item.checklistId, apiToken)));
    }
    const checklists = results.flatMap((result) => (result.status === 'ok' ? [result.value] : []));
    const speciesCodes = [...new Set(checklists.flatMap((checklist) => checklist.obs.map((obs) => obs.speciesCode)))];
    const taxa: ApiResult<readonly Taxon[]> =
        speciesCodes.length > 0 ? await settle(fetchTaxa(speciesCodes, apiToken)) : { status: 'ok', value: [] };

    const reviewed: readonly ReviewedChecklist[] = pending.map((item, index) => {
        const result = results[index];
        if (result.status === 'error') {
            return { pending: item, apiError: result.message, species: [] };
        }
        if (taxa.status === 'error') {
            return { pending: item, checklist: result.value, apiError: `taxonomy: ${taxa.message}`, species: [] };
        }
        return { pending: item, checklist: result.value, apiError: '', species: checkSpecies(result.value.obs, taxa.value) };
    });

    const stamp = new Date().toISOString().replace(/[:.]/g, '-');
    await mkdir(OUTPUT_DIR, { recursive: true });
    const checklistsFile = path.join(OUTPUT_DIR, `pending-checklists-${stamp}.csv`);
    const speciesFile = path.join(OUTPUT_DIR, `pending-checklist-species-${stamp}.csv`);
    await writeFile(checklistsFile, stringify(reviewed.map(checklistRow), { header: true }));
    await writeFile(speciesFile, stringify(reviewed.flatMap(speciesRows), { header: true }));
    console.log(`Wrote ${checklistsFile}\nWrote ${speciesFile}`);
}

await main();

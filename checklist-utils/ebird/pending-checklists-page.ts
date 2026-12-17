import type { Page } from 'puppeteer';

const MY_CHECKLISTS_URL = 'https://ebird.org/mychecklists';

export interface PendingChecklist {
    readonly checklistId: string;
    readonly url: string;
    readonly location: string;
    readonly region: string;
    readonly sharedBy: string;
}

export class PendingChecklistsPageError extends Error {
    constructor(readonly pageUrl: string) {
        super(`eBird pending checklists: section not found on ${pageUrl}`);
        this.name = 'PendingChecklistsPageError';
    }
}

export async function readPendingChecklists(page: Page): Promise<readonly PendingChecklist[]> {
    await page.goto(MY_CHECKLISTS_URL, { waitUntil: 'networkidle2' });
    const section = await page.waitForSelector('#pending-shared-checklists', { timeout: 30_000 }).catch(() => null);
    if (!section) {
        throw new PendingChecklistsPageError(page.url());
    }
    return page.$$eval('#pending-shared-checklists li[id^="pending-checklist-"]', (items) =>
        items.map((item) => {
            const checklistId = item.id.replace('pending-checklist-', '');
            // tsx wraps named functions in a __name() helper that does not exist in the page, so no inner helper here.
            const [location, region, sharedBy] = [
                '.ResultsStats-details-location',
                '.ResultsStats-details .Breadcrumbs li',
                `#details-shared-${checklistId} li`,
            ].map((selector) =>
                Array.from(item.querySelectorAll(selector))
                    .map((el) => el.textContent?.trim() ?? '')
                    .filter(Boolean)
                    .join(', '),
            );
            return {
                checklistId,
                url: `https://ebird.org/checklist/${checklistId}`,
                location,
                region,
                sharedBy,
            };
        }),
    );
}

export async function readChecklistOwnerUserId(page: Page, url: string): Promise<string> {
    await page.goto(url, { waitUntil: 'networkidle2' });
    const owner = await page.$('section[aria-labelledby="other-details-people"] [data-participant-userid]');
    return owner ? owner.evaluate((el) => el.getAttribute('data-participant-userid') ?? '') : '';
}

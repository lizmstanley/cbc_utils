const API_BASE = 'https://api.ebird.org/v2';

export interface ChecklistObservation {
    readonly speciesCode: string;
    readonly howManyStr: string;
}

export interface Checklist {
    readonly subId: string;
    readonly userDisplayName: string;
    readonly obsDt: string;
    readonly locId: string;
    readonly protocolId: string;
    readonly durationHrs?: number;
    readonly effortDistanceKm?: number;
    readonly numObservers?: number;
    readonly allObsReported: boolean;
    readonly obs: readonly ChecklistObservation[];
}

export type TaxonCategory = 'species' | 'spuh' | 'slash' | 'issf' | 'form' | 'hybrid' | 'intergrade' | 'domestic';

export interface Taxon {
    readonly speciesCode: string;
    readonly comName: string;
    readonly category: TaxonCategory;
    readonly reportAs?: string;
}

export class EbirdApiError extends Error {
    constructor(
        readonly path: string,
        readonly status: number,
    ) {
        super(`eBird API: ${path} returned HTTP ${status}`);
        this.name = 'EbirdApiError';
    }
}

async function getJson(path: string, apiToken: string): Promise<unknown> {
    const response = await fetch(`${API_BASE}${path}`, {
        headers: { 'X-eBirdApiToken': apiToken },
        signal: AbortSignal.timeout(30_000),
    });
    if (!response.ok) {
        throw new EbirdApiError(path, response.status);
    }
    return response.json();
}

export async function fetchChecklist(checklistId: string, apiToken: string): Promise<Checklist> {
    if (!/^S\d+$/.test(checklistId)) {
        throw new TypeError(`eBird API: invalid checklist id ${checklistId}`);
    }
    return (await getJson(`/product/checklist/view/${checklistId}`, apiToken)) as Checklist;
}

export async function fetchTaxa(speciesCodes: readonly string[], apiToken: string): Promise<readonly Taxon[]> {
    const params = new URLSearchParams({ fmt: 'json', species: speciesCodes.join(',') });
    return (await getJson(`/ref/taxonomy/ebird?${params}`, apiToken)) as Taxon[];
}

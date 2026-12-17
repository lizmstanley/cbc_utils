import type { ChecklistObservation, Taxon } from './ebird/ebird-api.ts';
import { FORM_SPECIES, type FormRarity, type FormSpecies } from './form-species.ts';

export type SpeciesCheckStatus = 'onForm' | 'rareOnForm' | 'notOnFormNeedsDocumentation' | 'notCountable';

export interface SpeciesCheck {
    readonly speciesCode: string;
    readonly ebirdName: string;
    readonly count: string;
    readonly formName: string;
    readonly formRarity: FormRarity | '';
    readonly status: SpeciesCheckStatus;
    readonly isCountMissing: boolean;
}

const FORM_BY_CODE: ReadonlyMap<string, FormSpecies> = new Map(FORM_SPECIES.map((species) => [species.speciesCode, species]));

const ROLLS_UP_TO_SPECIES: ReadonlySet<Taxon['category']> = new Set(['issf', 'form', 'intergrade', 'domestic']);

function countedSpeciesCode(taxon: Taxon | undefined): string | undefined {
    if (taxon?.category === 'species') {
        return taxon.speciesCode;
    }
    return taxon?.reportAs && ROLLS_UP_TO_SPECIES.has(taxon.category) ? taxon.reportAs : undefined;
}

function statusFor(countedCode: string | undefined, formSpecies: FormSpecies | undefined): SpeciesCheckStatus {
    if (formSpecies) {
        return formSpecies.rarity === 'none' ? 'onForm' : 'rareOnForm';
    }
    return countedCode ? 'notOnFormNeedsDocumentation' : 'notCountable';
}

export function checkSpecies(observations: readonly ChecklistObservation[], taxa: readonly Taxon[]): readonly SpeciesCheck[] {
    const taxonByCode = new Map(taxa.map((taxon) => [taxon.speciesCode, taxon]));
    return observations.map((observation) => {
        const taxon = taxonByCode.get(observation.speciesCode);
        const countedCode = countedSpeciesCode(taxon);
        const formSpecies = FORM_BY_CODE.get(countedCode ?? observation.speciesCode);
        return {
            speciesCode: observation.speciesCode,
            ebirdName: taxon?.comName ?? observation.speciesCode,
            count: observation.howManyStr,
            formName: formSpecies?.formName ?? '',
            formRarity: formSpecies?.rarity ?? '',
            status: statusFor(countedCode, formSpecies),
            isCountMissing: observation.howManyStr === 'X',
        };
    });
}

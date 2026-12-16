import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Taxon } from '../ebird/ebird-api.ts';
import { checkSpecies } from '../species-check.ts';

const TAXA: readonly Taxon[] = [
    { speciesCode: 'blujay', comName: 'Blue Jay', category: 'species' },
    { speciesCode: 'buffle', comName: 'Bufflehead', category: 'species' },
    { speciesCode: 'comgra', comName: 'Common Grackle', category: 'species' },
    { speciesCode: 'tunswa', comName: 'Tundra Swan', category: 'species' },
    { speciesCode: 'tunswa1', comName: 'Tundra Swan (Whistling)', category: 'issf', reportAs: 'tunswa' },
    { speciesCode: 'rocpig1', comName: 'Rock Pigeon (Feral Pigeon)', category: 'domestic', reportAs: 'rocpig' },
    { speciesCode: 'comred', comName: 'Redpoll (Common)', category: 'form', reportAs: 'redpol1' },
    { speciesCode: 'larus', comName: 'gull sp.', category: 'spuh' },
    { speciesCode: 'y00632', comName: 'Trumpeter/Tundra Swan', category: 'slash' },
];

function statusOf(speciesCode: string, howManyStr = '1') {
    const [check] = checkSpecies([{ speciesCode, howManyStr }], TAXA);
    return { status: check.status, formName: check.formName, isCountMissing: check.isCountMissing };
}

test('a common form species is on the form', () => {
    assert.deepEqual(statusOf('blujay'), { status: 'onForm', formName: 'Blue Jay', isCountMissing: false });
});

test('starred and double-starred form species are flagged as rare on the form', () => {
    assert.equal(statusOf('buffle').status, 'rareOnForm');
    assert.equal(statusOf('comgra').status, 'rareOnForm');
});

test('a species missing from the form needs documentation', () => {
    assert.equal(statusOf('tunswa').status, 'notOnFormNeedsDocumentation');
});

test('a subspecies group missing from the form rolls up and needs documentation', () => {
    assert.equal(statusOf('tunswa1').status, 'notOnFormNeedsDocumentation');
});

test('a domestic or form entry rolls up to its form species', () => {
    assert.deepEqual(statusOf('rocpig1'), { status: 'onForm', formName: 'Rock Pigeon', isCountMissing: false });
    assert.deepEqual(statusOf('comred'), { status: 'rareOnForm', formName: 'Common Redpoll', isCountMissing: false });
});

test('gull sp. matches the Gull Species line on the form', () => {
    assert.equal(statusOf('larus').formName, 'Gull Species');
});

test('a slash entry is not countable', () => {
    assert.equal(statusOf('y00632').status, 'notCountable');
});

test('an X count is flagged as missing', () => {
    assert.equal(statusOf('blujay', 'X').isCountMissing, true);
});

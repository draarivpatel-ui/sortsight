import test from 'node:test';
import assert from 'node:assert/strict';

import { SATURDAY_BIN_TEMPLATE, analyzeBin, applyCorrections, correctItem, correctionIds, createSaturdayBin, serializeAuditAnalysis } from '../src/audit.js';

const ALL_FIXES = Object.freeze(['greasy-pizza-box', 'tangled-film', 'bagged-recyclables']);

test('Saturday Morning Bin fixture contains exactly 8 entries and 3 corrections', () => {
  assert.equal(SATURDAY_BIN_TEMPLATE.length, 8);
  assert.equal(SATURDAY_BIN_TEMPLATE.filter((entry) => entry.correction).length, 3);
  assert.equal(new Set(SATURDAY_BIN_TEMPLATE.map((entry) => entry.id)).size, 8);
});

test('initial audit has exactly 5.00 kg total and 1.90 kg correctly sorted mass', () => {
  const analysis = analyzeBin(createSaturdayBin(), 'standard');
  assert.equal(analysis.totalMassKg, 5);
  assert.equal(analysis.correctMassKg, 1.9);
  assert.equal(analysis.contaminantMassKg, 3.1);
});

test('initial audit starts at exactly 38 percent and LOAD REJECTED', () => {
  const analysis = analyzeBin(createSaturdayBin(), 'standard');
  assert.equal(analysis.purityPercent, 38);
  assert.equal(analysis.status, 'LOAD REJECTED');
});

test('initial audit identifies exactly the three required hidden contaminants', () => {
  const analysis = analyzeBin(createSaturdayBin(), 'standard');
  assert.deepEqual([...analysis.contaminantIds].sort(), ['bagged-recyclables', 'greasy-pizza-box', 'tangled-film']);
  assert.equal(analysis.contaminantIds.length, 3);
});

test('initial audit diversion and avoided CO2e estimates are deterministic', () => {
  const analysis = analyzeBin(createSaturdayBin(), 'standard');
  assert.equal(analysis.landfillDivertedKg, 1.9);
  assert.equal(analysis.co2eAvoidedKg, 3.12);
});

test('clean audit items remain accepted in all profiles so contaminant count stays three', () => {
  for (const profileId of ['standard', 'strict-glass-excluded', 'campus-zero-waste']) {
    const analysis = analyzeBin(createSaturdayBin(), profileId);
    assert.equal(analysis.contaminantIds.length, 3, profileId);
    assert.equal(analysis.purityPercent, 38, profileId);
  }
});

test('correctItem is immutable and marks only the requested correction fixed', () => {
  const original = createSaturdayBin();
  const corrected = correctItem(original, 'greasy-pizza-box');
  assert.notEqual(corrected, original);
  assert.equal(original.items.find((entry) => entry.id === 'greasy-pizza-box').fixed, false);
  assert.equal(corrected.items.find((entry) => entry.id === 'greasy-pizza-box').fixed, true);
  assert.equal(corrected.items.filter((entry) => entry.fixed).length, 1);
});

test('corrections reduce visible contaminants one at a time', () => {
  let bin = createSaturdayBin();
  assert.equal(analyzeBin(bin, 'standard').contaminantIds.length, 3);
  bin = correctItem(bin, 'greasy-pizza-box');
  assert.equal(analyzeBin(bin, 'standard').contaminantIds.length, 2);
  bin = correctItem(bin, 'tangled-film');
  assert.equal(analyzeBin(bin, 'standard').contaminantIds.length, 1);
  bin = correctItem(bin, 'bagged-recyclables');
  assert.equal(analyzeBin(bin, 'standard').contaminantIds.length, 0);
});

test('purity is nondecreasing after each correction and reaches 100 percent', () => {
  let bin = createSaturdayBin();
  let previous = analyzeBin(bin, 'standard').purityPercent;
  for (const fix of ALL_FIXES) {
    bin = correctItem(bin, fix);
    const next = analyzeBin(bin, 'standard').purityPercent;
    assert.ok(next >= previous, `${next} should not be lower than ${previous}`);
    previous = next;
  }
  assert.equal(previous, 100);
});

test('fully corrected audit has exactly 4.70 kg correctly sorted bin mass', () => {
  const bin = applyCorrections(createSaturdayBin(), ALL_FIXES);
  const analysis = analyzeBin(bin, 'standard');
  assert.equal(analysis.totalMassKg, 4.7);
  assert.equal(analysis.correctMassKg, 4.7);
  assert.equal(analysis.contaminantMassKg, 0);
  assert.equal(analysis.purityPercent, 100);
  assert.equal(analysis.status, 'CURBSIDE READY');
});

test('fully corrected audit diversion and avoided CO2e estimates increase deterministically', () => {
  const initial = analyzeBin(createSaturdayBin(), 'standard');
  const corrected = analyzeBin(applyCorrections(createSaturdayBin(), ALL_FIXES), 'standard');
  assert.equal(corrected.landfillDivertedKg, 5);
  assert.equal(corrected.co2eAvoidedKg, 6.65);
  assert.ok(corrected.landfillDivertedKg > initial.landfillDivertedKg);
  assert.ok(corrected.co2eAvoidedKg > initial.co2eAvoidedKg);
});

test('removed and transformed correction modes are represented accurately', () => {
  const analysis = analyzeBin(applyCorrections(createSaturdayBin(), ALL_FIXES), 'standard');
  const pizza = analysis.entries.find((entry) => entry.id === 'greasy-pizza-box');
  const film = analysis.entries.find((entry) => entry.id === 'tangled-film');
  const bagged = analysis.entries.find((entry) => entry.id === 'bagged-recyclables');
  assert.equal(pizza.removed, true);
  assert.equal(film.removed, true);
  assert.equal(bagged.transformed, true);
  assert.equal(bagged.correctInBin, true);
});

test('correctionIds round-trips fixed state in sorted-independent input order', () => {
  const bin = applyCorrections(createSaturdayBin(), ['bagged-recyclables', 'greasy-pizza-box']);
  assert.deepEqual(correctionIds(bin).sort(), ['bagged-recyclables', 'greasy-pizza-box'].sort());
});

test('unknown and non-correctable audit entries throw useful errors', () => {
  const bin = createSaturdayBin();
  assert.throws(() => correctItem(bin, 'missing'), /Unknown audit item/);
  assert.throws(() => correctItem(bin, 'cardboard-boxes'), /has no correction/);
});

test('serialized audit exposes flat export-safe entries without circular objects', () => {
  const analysis = analyzeBin(applyCorrections(createSaturdayBin(), ALL_FIXES), 'standard');
  const serialized = serializeAuditAnalysis(analysis);
  assert.equal(serialized.purityPercent, 100);
  assert.equal(serialized.entries.length, 8);
  assert.equal(serialized.entries.every((entry) => typeof entry.verdict === 'string'), true);
  assert.doesNotThrow(() => JSON.stringify(serialized));
});

test('audit analysis is deterministic across repeated fresh bins', () => {
  const first = analyzeBin(createSaturdayBin(), 'standard');
  const second = analyzeBin(createSaturdayBin(), 'standard');
  assert.deepEqual(serializeAuditAnalysis(first), serializeAuditAnalysis(second));
});

test('transformed bagged recyclables are evaluated as loose recyclable contents', () => {
  const analysis = analyzeBin(correctItem(createSaturdayBin(), 'bagged-recyclables'), 'standard');
  const bagged = analysis.entries.find((entry) => entry.id === 'bagged-recyclables');
  assert.equal(bagged.transformed, true);
  assert.equal(bagged.correctInBin, true);
  assert.equal(bagged.contaminantInBin, false);
  assert.equal(bagged.evaluation.verdict, 'Recycle');
  assert.equal(bagged.evaluation.state, 'clean');
});

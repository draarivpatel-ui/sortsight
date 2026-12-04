import test from 'node:test';
import assert from 'node:assert/strict';

import { CONTAMINATION_STATES, ITEMS, PROFILES } from '../src/data.js';
import { VERDICTS, compareAcrossProfiles, evaluateItem, normalizeItemInput } from '../src/rules.js';

test('clean aluminum can is recyclable with low residual risk', () => {
  const result = evaluateItem({ itemId: 'aluminum-can' }, 'standard');
  assert.equal(result.verdict, 'Recycle');
  assert.equal(result.contaminationRisk, 8);
  assert.equal(result.acceptedInCurbsideRecycling, true);
  assert.equal(result.contaminantInRecycling, false);
});

test('clean glass changes verdict across illustrative profiles', () => {
  assert.equal(evaluateItem({ itemId: 'glass-bottle', state: 'clean' }, 'standard').verdict, 'Recycle');
  assert.equal(evaluateItem({ itemId: 'glass-bottle', state: 'clean' }, 'strict-glass-excluded').verdict, 'Drop-Off Hazard');
  assert.equal(evaluateItem({ itemId: 'glass-bottle', state: 'clean' }, 'campus-zero-waste').verdict, 'Recycle');
});

test('PET and HDPE remain accepted in all three profiles when clean', () => {
  for (const profile of PROFILES) {
    assert.equal(evaluateItem({ itemId: 'pet-water-bottle', state: 'clean' }, profile.id).verdict, 'Recycle');
    assert.equal(evaluateItem({ itemId: 'hdpe-milk-jug', state: 'clean' }, profile.id).verdict, 'Recycle');
  }
});

test('plastic number 5 is profile dependent only when clean', () => {
  assert.equal(evaluateItem({ itemId: 'pp-yogurt-tub', state: 'clean' }, 'standard').verdict, 'Recycle');
  assert.equal(evaluateItem({ itemId: 'pp-yogurt-tub', state: 'clean' }, 'strict-glass-excluded').verdict, 'Trash');
  assert.equal(evaluateItem({ itemId: 'pp-yogurt-tub' }, 'standard').verdict, 'Trash');
});

test('wish-cycled plastic numbers 3, 6, and 7 are rejected when clean', () => {
  for (const itemId of ['pvc-pipe', 'polystyrene-cup', 'mixed-plastic-7']) {
    const result = evaluateItem({ itemId, state: 'clean' }, 'standard');
    assert.equal(result.verdict, 'Trash');
    assert.ok(result.contaminationRisk >= 60);
    assert.ok(result.why.join(' ').includes('resin number') || result.why.join(' ').includes('not accepted'));
  }
});

test('greasy pizza box routes to compost and explains fiber contamination', () => {
  for (const profile of PROFILES) {
    const result = evaluateItem({ itemId: 'greasy-pizza-box' }, profile.id);
    assert.equal(result.verdict, 'Compost');
    assert.equal(result.contaminationRisk, 82);
    assert.ok(result.actions.some((action) => action.includes('Tear off clean dry portions')));
  }
});

test('plastic-lined coffee cups are trash even in broad profiles', () => {
  const result = evaluateItem({ itemId: 'paper-coffee-cup' }, 'campus-zero-waste');
  assert.equal(result.verdict, 'Trash');
  assert.equal(result.contaminationRisk, 76);
  assert.ok(result.why.some((reason) => reason.includes('plastic-lined')));
});

test('bagged recyclables are treated as a high-risk trash item until emptied loose', () => {
  const result = evaluateItem({ itemId: 'bagged-recyclables' }, 'standard');
  assert.equal(result.verdict, 'Trash');
  assert.equal(result.contaminationRisk, 92);
  assert.equal(result.loadImpact.rejectionProbabilityPoints, 24);
});

test('loose mixed recyclables can be recycled when clean', () => {
  const result = evaluateItem({ material: 'mixed-recyclables', state: 'clean', name: 'Loose bottles and cans' }, 'strict-glass-excluded');
  assert.equal(result.verdict, 'Recycle');
  assert.equal(result.itemName, 'Loose bottles and cans');
});

test('tangled film is a drop-off hazard and clean film still does not belong curbside', () => {
  assert.equal(evaluateItem({ itemId: 'plastic-shopping-bag' }, 'standard').verdict, 'Drop-Off Hazard');
  const cleanFilm = evaluateItem({ itemId: 'plastic-shopping-bag', state: 'clean' }, 'standard');
  assert.equal(cleanFilm.verdict, 'Drop-Off Hazard');
  assert.equal(cleanFilm.contaminationRisk, 68);
});

test('food scraps route to compost and never to recycling', () => {
  const result = evaluateItem({ itemId: 'food-scraps' }, 'standard');
  assert.equal(result.verdict, 'Compost');
  assert.equal(result.contaminationRisk, 88);
  assert.equal(result.acceptedInCurbsideRecycling, false);
});

test('lithium batteries are hazardous drop-off items in every profile and state override', () => {
  for (const profile of PROFILES) {
    const byMaterial = evaluateItem({ itemId: 'lithium-battery' }, profile.id);
    const byState = evaluateItem({ itemId: 'aluminum-can', state: 'battery' }, profile.id);
    assert.equal(byMaterial.verdict, 'Drop-Off Hazard');
    assert.equal(byState.verdict, 'Drop-Off Hazard');
    assert.equal(byMaterial.contaminationRisk, 98);
    assert.equal(byMaterial.loadImpact.rejectionProbabilityPoints, 35);
  }
});

test('ceramics and textiles stay out of curbside recycling', () => {
  assert.equal(evaluateItem({ itemId: 'ceramic-mug' }, 'standard').verdict, 'Trash');
  assert.equal(evaluateItem({ itemId: 'cotton-shirt' }, 'standard').verdict, 'Drop-Off Hazard');
  assert.equal(evaluateItem({ itemId: 'cotton-shirt', state: 'wet' }, 'standard').verdict, 'Trash');
});

test('wet fiber and wet containers are not accepted in their current state', () => {
  const cardboard = evaluateItem({ itemId: 'cardboard-box', state: 'wet' }, 'standard');
  const bottle = evaluateItem({ itemId: 'pet-water-bottle', state: 'wet' }, 'standard');
  assert.equal(cardboard.verdict, 'Trash');
  assert.equal(cardboard.contaminationRisk, 74);
  assert.equal(bottle.verdict, 'Trash');
  assert.equal(bottle.contaminationRisk, 58);
});

test('mixed-material state prevents wish-cycling otherwise recyclable material', () => {
  const result = evaluateItem({ itemId: 'cardboard-box', state: 'mixed-material' }, 'standard');
  assert.equal(result.verdict, 'Trash');
  assert.equal(result.contaminationRisk, 76);
});

test('unknown material can be evaluated as trash but unknown identifiers throw', () => {
  const result = evaluateItem({ material: 'unknown', state: 'clean', name: 'Mystery packaging' }, 'standard');
  assert.equal(result.verdict, 'Trash');
  assert.equal(result.itemName, 'Mystery packaging');
  assert.throws(() => evaluateItem({ material: 'not-a-material', state: 'clean' }, 'standard'), /Unknown material/);
  assert.throws(() => evaluateItem({ material: 'paper', state: 'not-a-state' }, 'standard'), /Unknown contamination state/);
  assert.throws(() => evaluateItem({ itemId: 'not-an-item' }, 'standard'), /Unknown catalog item/);
  assert.throws(() => evaluateItem({ itemId: 'paper-coffee-cup' }, 'not-a-profile'), /Unknown profile/);
});

test('normalization fills catalog defaults and supports custom items', () => {
  const catalog = normalizeItemInput({ itemId: 'aluminum-can' });
  assert.equal(catalog.material, 'aluminum');
  assert.equal(catalog.state, 'clean');
  assert.equal(catalog.name, 'Aluminum beverage can');

  const custom = normalizeItemInput({ material: 'pet1', state: 'food-soiled', name: '  Custom sauce bottle  ' });
  assert.equal(custom.itemId, null);
  assert.equal(custom.name, 'Custom sauce bottle');
  assert.equal(custom.material, 'pet1');
  assert.equal(custom.state, 'food-soiled');
});

test('every catalog item, state, and profile combination returns a bounded deterministic verdict', () => {
  for (const item of ITEMS) {
    for (const state of CONTAMINATION_STATES) {
      for (const profile of PROFILES) {
        const first = evaluateItem({ itemId: item.id, state: state.id }, profile.id);
        const second = evaluateItem({ itemId: item.id, state: state.id }, profile.id);
        assert.ok(VERDICTS.includes(first.verdict));
        assert.ok(first.contaminationRisk >= 0);
        assert.ok(first.contaminationRisk <= 100);
        assert.ok(Number.isFinite(first.loadImpact.rejectionProbabilityPoints));
        assert.ok(first.why.length >= 1);
        assert.ok(first.actions.length >= 1);
        assert.deepEqual(first, second);
      }
    }
  }
});

test('compareAcrossProfiles returns one verdict per profile in profile order', () => {
  const results = compareAcrossProfiles({ itemId: 'glass-bottle', state: 'clean' });
  assert.equal(results.length, PROFILES.length);
  assert.deepEqual(results.map((result) => result.profileId), PROFILES.map((profile) => profile.id));
});

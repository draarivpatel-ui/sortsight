import test from 'node:test';
import assert from 'node:assert/strict';

import { CONTAMINATION_STATES, ITEMS, MATERIALS, PROFILES, VERIFY_LOCAL_NOTICE, getContaminationState, getItem, getMaterial, getProfile } from '../src/data.js';

test('catalog contains 21 realistic household items', () => {
  assert.equal(ITEMS.length, 21);
  assert.ok(ITEMS.length >= 15);
});

test('all catalog identifiers are unique and use stable lowercase slugs', () => {
  const ids = ITEMS.map((item) => item.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) {
    assert.match(id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
  }
});

test('every catalog item is complete and points to known vocabulary', () => {
  for (const item of ITEMS) {
    assert.ok(item.name.length >= 3);
    assert.ok(item.searchTerms.length >= 3);
    assert.ok(item.guidance.length >= 20);
    assert.ok(item.typicalWeightKg > 0);
    assert.ok(MATERIALS.some((material) => material.id === item.material));
    assert.ok(CONTAMINATION_STATES.some((state) => state.id === item.defaultState));
  }
});

test('lookup helpers return records and null for unknown identifiers', () => {
  assert.equal(getItem('aluminum-can').name, 'Aluminum beverage can');
  assert.equal(getMaterial('pet1').label, 'PET plastic #1');
  assert.equal(getProfile('standard').name, 'Standard Single-Stream MRF');
  assert.equal(getContaminationState('bagged').label, 'Inside a plastic bag');
  assert.equal(getItem('missing'), null);
  assert.equal(getMaterial('missing'), null);
  assert.equal(getProfile('missing'), null);
  assert.equal(getContaminationState('missing'), null);
});

test('required contamination states are represented in the catalog vocabulary', () => {
  const ids = CONTAMINATION_STATES.map((state) => state.id);
  for (const required of ['clean', 'food-soiled', 'greasy', 'bagged', 'mixed-material', 'battery', 'wet', 'tangled']) {
    assert.ok(ids.includes(required), `missing ${required}`);
  }
});

test('contamination states and materials have unique identifiers', () => {
  assert.equal(new Set(CONTAMINATION_STATES.map((state) => state.id)).size, CONTAMINATION_STATES.length);
  assert.equal(new Set(MATERIALS.map((material) => material.id)).size, MATERIALS.length);
});

test('material impact factors are finite and non-negative', () => {
  for (const material of MATERIALS) {
    assert.ok(Number.isFinite(material.co2eFactor));
    assert.ok(material.co2eFactor >= 0);
    assert.ok(material.label.length >= 3);
    assert.ok(material.description.length >= 10);
  }
});

test('exactly three clearly labeled illustrative profiles exist', () => {
  assert.equal(PROFILES.length, 3);
  assert.deepEqual(PROFILES.map((profile) => profile.id), ['standard', 'strict-glass-excluded', 'campus-zero-waste']);
  for (const profile of PROFILES) {
    assert.equal(profile.badge, 'Illustrative reference profile');
    assert.ok(profile.summary.length > 30);
    assert.ok(profile.notes.length >= 3);
  }
});

test('strict profile excludes glass cartons and plastic number 5', () => {
  const strict = getProfile('strict-glass-excluded');
  assert.equal(strict.recyclables.includes('glass'), false);
  assert.equal(strict.recyclables.includes('carton'), false);
  assert.equal(strict.recyclables.includes('pp5'), false);
  assert.equal(strict.recyclables.includes('pet1'), true);
  assert.equal(strict.recyclables.includes('hdpe2'), true);
});

test('profile recyclable lists reference only known materials', () => {
  for (const profile of PROFILES) {
    for (const materialId of profile.recyclables) {
      assert.ok(MATERIALS.some((material) => material.id === materialId), `${profile.id} references ${materialId}`);
    }
  }
});

test('municipal honesty notice is explicit and prominent', () => {
  assert.ok(VERIFY_LOCAL_NOTICE.includes('illustrative reference rules'));
  assert.ok(VERIFY_LOCAL_NOTICE.includes('not legal or municipal advice'));
  assert.ok(VERIFY_LOCAL_NOTICE.includes('verify your local city, campus, or hauler guidelines'));
});

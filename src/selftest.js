import { analyzeBin, applyCorrections, createSaturdayBin } from './audit.js';
import { decodeBookmark, encodeBookmark } from './bookmark.js';
import { CONTAMINATION_STATES, ITEMS, MATERIALS, PROFILES } from './data.js';
import { createCsvBrief, createJsonBrief, escapeCsvCell, verifyJsonBrief } from './exports.js';
import { evaluateItem } from './rules.js';
import { sha256Hex } from './sha256.js';

const assert = {
  equal(actual, expected, message = 'Values are not equal') {
    if (!Object.is(actual, expected)) {
      throw new Error(`${message}: expected ${String(expected)}, received ${String(actual)}`);
    }
  },
  notEqual(actual, expected, message = 'Values should differ') {
    if (Object.is(actual, expected)) {
      throw new Error(message);
    }
  },
  ok(value, message = 'Expected a truthy value') {
    if (!value) {
      throw new Error(message);
    }
  },
  deepEqual(actual, expected, message = 'Values are not deeply equal') {
    if (JSON.stringify(actual) !== JSON.stringify(expected)) {
      throw new Error(message);
    }
  },
  throws(callback, pattern, message = 'Expected callback to throw') {
    try {
      callback();
    } catch (error) {
      const text = error instanceof Error ? error.message : String(error);
      if (!pattern.test(text)) {
        throw new Error(`${message}: error did not match ${pattern}: ${text}`);
      }
      return;
    }
    throw new Error(message);
  }
};


function execute(id, name, check) {
  try {
    check();
    return Object.freeze({ id, name, passed: true, details: 'Pass' });
  } catch (error) {
    return Object.freeze({
      id,
      name,
      passed: false,
      details: error instanceof Error ? error.message : 'Unknown failure'
    });
  }
}

export function runSelfTests() {
  const initialBin = createSaturdayBin();
  const initialAnalysis = analyzeBin(initialBin, 'standard');
  const correctedBin = applyCorrections(initialBin, ['greasy-pizza-box', 'tangled-film', 'bagged-recyclables']);
  const correctedAnalysis = analyzeBin(correctedBin, 'standard');
  const bookmarkState = {
    version: 1,
    profileId: 'standard',
    inspector: {
      itemId: 'aluminum-can',
      material: 'aluminum',
      state: 'clean',
      customName: ''
    },
    audit: { fixed: ['greasy-pizza-box'] }
  };
  const sampleBrief = createJsonBrief({
    generatedAt: '2026-01-01T00:00:00.000Z',
    profile: { id: 'standard', name: 'Standard Single-Stream MRF' },
    value: 'deterministic'
  });

  const checks = [
    execute('sha-empty', 'SHA-256 empty string vector', () => {
      assert.equal(sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    }),
    execute('sha-abc', 'SHA-256 abc vector', () => {
      assert.equal(sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
    }),
    execute('catalog-size', 'Catalog contains at least 15 realistic items', () => {
      assert.ok(ITEMS.length >= 15);
    }),
    execute('catalog-unique', 'Catalog item identifiers are unique', () => {
      assert.equal(new Set(ITEMS.map((item) => item.id)).size, ITEMS.length);
    }),
    execute('catalog-materials', 'Every catalog item uses a known material', () => {
      assert.ok(ITEMS.every((item) => MATERIALS.some((material) => material.id === item.material)));
    }),
    execute('catalog-states', 'Every catalog item uses a known default contamination state', () => {
      assert.ok(ITEMS.every((item) => CONTAMINATION_STATES.some((state) => state.id === item.defaultState)));
    }),
    execute('profile-count', 'Exactly three illustrative rule profiles are present', () => {
      assert.equal(PROFILES.length, 3);
    }),
    execute('clean-aluminum', 'Clean aluminum is recyclable in the standard profile', () => {
      const result = evaluateItem({ itemId: 'aluminum-can' }, 'standard');
      assert.equal(result.verdict, 'Recycle');
      assert.ok(result.contaminationRisk <= 15);
    }),
    execute('strict-glass', 'Strict profile excludes curbside glass', () => {
      const result = evaluateItem({ itemId: 'glass-bottle', state: 'clean' }, 'strict-glass-excluded');
      assert.equal(result.verdict, 'Drop-Off Hazard');
    }),
    execute('battery-hazard', 'Lithium batteries route to hazard drop-off in every profile', () => {
      for (const profile of PROFILES) {
        assert.equal(evaluateItem({ itemId: 'lithium-battery' }, profile.id).verdict, 'Drop-Off Hazard');
      }
    }),
    execute('bagged-trash', 'Bagged recyclables are rejected as a curbside trash item', () => {
      const result = evaluateItem({ itemId: 'bagged-recyclables' }, 'standard');
      assert.equal(result.verdict, 'Trash');
      assert.ok(result.contaminationRisk >= 90);
    }),
    execute('greasy-fiber-compost', 'Greasy uncoated fiber routes to compost where organics are available', () => {
      const result = evaluateItem({ itemId: 'greasy-pizza-box' }, 'campus-zero-waste');
      assert.equal(result.verdict, 'Compost');
    }),
    execute('film-dropoff', 'Tangled film routes away from curbside recycling', () => {
      const result = evaluateItem({ itemId: 'plastic-shopping-bag' }, 'standard');
      assert.equal(result.verdict, 'Drop-Off Hazard');
    }),
    execute('coffee-cup-trash', 'Plastic-lined coffee cups are not wish-cycled', () => {
      const result = evaluateItem({ itemId: 'paper-coffee-cup' }, 'standard');
      assert.equal(result.verdict, 'Trash');
    }),
    execute('audit-initial-purity', 'Saturday Morning Bin starts at exactly 38 percent purity', () => {
      assert.equal(initialAnalysis.purityPercent, 38);
      assert.equal(initialAnalysis.status, 'LOAD REJECTED');
    }),
    execute('audit-contaminants', 'Saturday Morning Bin reveals exactly three hidden contaminants', () => {
      assert.deepEqual([...initialAnalysis.contaminantIds].sort(), ['bagged-recyclables', 'greasy-pizza-box', 'tangled-film'].sort());
      assert.equal(initialAnalysis.contaminantIds.length, 3);
    }),
    execute('audit-final-purity', 'Applying all three one-click corrections reaches 100 percent purity', () => {
      assert.equal(correctedAnalysis.fixedCount, 3);
      assert.equal(correctedAnalysis.purityPercent, 100);
      assert.equal(correctedAnalysis.status, 'CURBSIDE READY');
    }),
    execute('audit-impact-math', 'Landfill diversion and avoided CO2e increase after correction', () => {
      assert.ok(correctedAnalysis.landfillDivertedKg > initialAnalysis.landfillDivertedKg);
      assert.ok(correctedAnalysis.co2eAvoidedKg > initialAnalysis.co2eAvoidedKg);
    }),
    execute('csv-injection', 'CSV output protects spreadsheet formula injection', () => {
      assert.equal(escapeCsvCell('=2+5'), "'=2+5");
      assert.equal(escapeCsvCell('  +cmd'), "'  +cmd");
      const brief = createCsvBrief([{ item_name: '=HYPERLINK("https://example.invalid")' }]);
      assert.ok(brief.csv.includes("'=HYPERLINK"));
    }),
    execute('bookmark-roundtrip', 'Bookmark codec round-trips profile, inspector, and audit state', () => {
      const encoded = encodeBookmark(bookmarkState);
      assert.deepEqual(decodeBookmark(encoded), bookmarkState);
    }),
    execute('bookmark-tamper', 'Bookmark codec rejects checksum tampering', () => {
      const encoded = encodeBookmark(bookmarkState);
      const tampered = `${encoded.slice(0, -1)}${encoded.endsWith('0') ? '1' : '0'}`;
      assert.throws(() => decodeBookmark(tampered), /checksum/i);
    }),
    execute('json-checksum', 'JSON audit brief checksum verifies and detects mutation', () => {
      assert.equal(verifyJsonBrief(sampleBrief.json).valid, true);
      const mutated = sampleBrief.json.replace('deterministic', 'changed');
      assert.equal(verifyJsonBrief(mutated).valid, false);
    }),
    execute('profile-difference', 'Rule profiles produce visibly different verdicts for glass', () => {
      const standard = evaluateItem({ itemId: 'glass-bottle', state: 'clean' }, 'standard').verdict;
      const strict = evaluateItem({ itemId: 'glass-bottle', state: 'clean' }, 'strict-glass-excluded').verdict;
      assert.notEqual(standard, strict);
    })
  ];

  return Object.freeze({
    suite: 'SortSight deterministic self-test battery',
    total: checks.length,
    passed: checks.filter((check) => check.passed).length,
    failed: checks.filter((check) => !check.passed).length,
    checks: Object.freeze(checks)
  });
}

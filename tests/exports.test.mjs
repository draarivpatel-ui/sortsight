import test from 'node:test';
import assert from 'node:assert/strict';

import { analyzeBin, applyCorrections, createSaturdayBin } from '../src/audit.js';
import { canonicalize, createCsvBrief, createJsonBrief, createMarkdownBrief, escapeCsvCell, rowFromInspectorEvaluation, rowsFromAuditAnalysis, stableStringify, verifyJsonBrief } from '../src/exports.js';
import { evaluateItem } from '../src/rules.js';

function samplePayload() {
  const evaluation = evaluateItem({ itemId: 'greasy-pizza-box' }, 'standard');
  const analysis = analyzeBin(applyCorrections(createSaturdayBin(), ['greasy-pizza-box']), 'standard');
  return {
    generatedAt: '2026-01-01T00:00:00.000Z',
    tool: { name: 'SortSight', version: '1.0.0' },
    illustrativeNotice: 'Illustrative reference profile. Verify local guidelines.',
    profile: { id: 'standard', name: 'Standard Single-Stream MRF' },
    inspector: { input: { itemId: 'greasy-pizza-box' }, evaluation },
    audit: {
      purityPercent: analysis.purityPercent,
      status: analysis.status,
      correctMassKg: analysis.correctMassKg,
      totalMassKg: analysis.totalMassKg,
      landfillDivertedKg: analysis.landfillDivertedKg,
      co2eAvoidedKg: analysis.co2eAvoidedKg,
      entries: analysis.entries.map((entry) => ({
        displayName: entry.displayName,
        verdict: entry.evaluation.verdict,
        contaminationRisk: entry.evaluation.contaminationRisk,
        fixed: entry.fixed,
        weightKg: entry.weightKg
      }))
    },
    selfTest: null
  };
}

test('canonicalize sorts object keys recursively', () => {
  const value = { z: 1, a: { z: 2, a: 3 }, m: [{ z: 4, a: 5 }] };
  assert.equal(stableStringify(value), '{"a":{"a":3,"z":2},"m":[{"a":5,"z":4}],"z":1}');
});

test('canonicalize preserves array order', () => {
  assert.notEqual(stableStringify({ a: [1, 2] }), stableStringify({ a: [2, 1] }));
});

test('canonicalize omits undefined and function properties like JSON output', () => {
  assert.equal(stableStringify({ a: undefined, b: () => true, c: 1 }), '{"c":1}');
});

test('JSON brief contains schema, checksum algorithm, checksum, and payload', () => {
  const brief = createJsonBrief(samplePayload());
  const parsed = JSON.parse(brief.json);
  assert.equal(parsed.schema, 'sortsight.audit-brief.v1');
  assert.equal(parsed.checksumAlgorithm, 'SHA-256');
  assert.match(parsed.checksum, /^[0-9a-f]{64}$/);
  assert.equal(parsed.checksum, brief.checksum);
  assert.equal(parsed.payload.tool.name, 'SortSight');
});

test('JSON brief checksum verifies a valid brief', () => {
  const brief = createJsonBrief(samplePayload());
  const verification = verifyJsonBrief(brief.json);
  assert.equal(verification.valid, true);
  assert.equal(verification.reason, 'Checksum verified');
});

test('JSON brief checksum rejects payload mutation', () => {
  const brief = createJsonBrief(samplePayload());
  const mutated = brief.json.replace('Standard Single-Stream MRF', 'Mutated profile');
  const verification = verifyJsonBrief(mutated);
  assert.equal(verification.valid, false);
  assert.equal(verification.reason, 'Checksum mismatch');
});

test('JSON brief verification rejects malformed JSON and wrong schema safely', () => {
  assert.equal(verifyJsonBrief('{bad json').valid, false);
  assert.equal(verifyJsonBrief('{"schema":"other","payload":{}}').valid, false);
});

test('JSON brief checksum is deterministic for key-order-equivalent payloads', () => {
  const first = createJsonBrief({ b: 2, a: { d: 4, c: 3 } });
  const second = createJsonBrief({ a: { c: 3, d: 4 }, b: 2 });
  assert.equal(first.checksum, second.checksum);
});

test('escapeCsvCell leaves ordinary values unchanged', () => {
  assert.equal(escapeCsvCell('paper'), 'paper');
  assert.equal(escapeCsvCell(42), '42');
  assert.equal(escapeCsvCell(''), '');
  assert.equal(escapeCsvCell(null), '');
  assert.equal(escapeCsvCell(undefined), '');
});

test('escapeCsvCell quotes comma quote CR and LF values correctly', () => {
  assert.equal(escapeCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell('line one\nline two'), '"line one\nline two"');
  assert.equal(escapeCsvCell('line one\r\nline two'), '"line one\r\nline two"');
});

test('escapeCsvCell protects spreadsheet formula injection at the first character', () => {
  assert.equal(escapeCsvCell('=2+5'), "'=2+5");
  assert.equal(escapeCsvCell('+cmd'), "'+cmd");
  assert.equal(escapeCsvCell('-10'), "'-10");
  assert.equal(escapeCsvCell('@SUM(1,2)'), `"'@SUM(1,2)"`);
});

test('escapeCsvCell protects formula injection after leading whitespace', () => {
  assert.equal(escapeCsvCell('  =2+5'), "'  =2+5");
  assert.equal(escapeCsvCell('\t+cmd'), "'\t+cmd");
  assert.equal(escapeCsvCell('\n@cmd'), '"' + "'\n@cmd" + '"');
});

test('CSV brief uses CRLF, stable headers, item rows, and a checksum row', () => {
  const brief = createCsvBrief([
    {
      record_type: 'test_row',
      item_id: 'item-1',
      item_name: 'Greasy pizza box',
      material: 'cardboard',
      state: 'greasy',
      verdict: 'Compost',
      contamination_risk: 82,
      weight_kg: 0.18,
      load_impact_points: 13,
      recommended_action: 'Tear off clean dry portions'
    }
  ]);
  assert.ok(brief.csv.includes('\r\n'));
  assert.ok(brief.csv.startsWith('record_type,item_id,item_name,material,state,verdict,contamination_risk,weight_kg,load_impact_points,recommended_action\r\n'));
  assert.ok(brief.csv.includes('test_row,item-1,Greasy pizza box,cardboard,greasy,Compost,82,0.18,13'));
  assert.match(brief.csv, /checksum_sha256,[0-9a-f]{64}/);
  assert.match(brief.checksum, /^[0-9a-f]{64}$/);
});

test('CSV brief checksum changes when row content changes', () => {
  const first = createCsvBrief([{ item_name: 'safe' }]);
  const second = createCsvBrief([{ item_name: 'changed' }]);
  assert.notEqual(first.checksum, second.checksum);
});

test('CSV brief does not leave an unprotected formula at a cell start', () => {
  const brief = createCsvBrief([{ item_name: '=HYPERLINK("https://example.invalid")' }]);
  assert.ok(brief.csv.includes("'=HYPERLINK"));
  assert.ok(!brief.csv.includes(',=HYPERLINK'));
});

test('rowsFromAuditAnalysis flattens nested evaluations', () => {
  const analysis = analyzeBin(createSaturdayBin(), 'standard');
  const rows = rowsFromAuditAnalysis(analysis);
  assert.equal(rows.length, 8);
  assert.equal(rows[0].record_type, 'audit_item');
  assert.equal(rows[0].item_id, 'cardboard-boxes');
  assert.equal(typeof rows[0].verdict, 'string');
  assert.equal(typeof rows[0].recommended_action, 'string');
});

test('rowFromInspectorEvaluation flattens custom evaluation output', () => {
  const row = rowFromInspectorEvaluation(evaluateItem({ material: 'film', state: 'clean', name: 'Film test' }, 'standard'));
  assert.equal(row.record_type, 'inspector_item');
  assert.equal(row.item_id, 'custom');
  assert.equal(row.item_name, 'Film test');
  assert.equal(row.verdict, 'Drop-Off Hazard');
});

test('Markdown brief includes verdict, audit metrics, integrity checksum, and local privacy note', () => {
  const brief = createMarkdownBrief(samplePayload());
  assert.match(brief.checksum, /^[0-9a-f]{64}$/);
  assert.ok(brief.markdown.includes('# SortSight Audit Brief'));
  assert.ok(brief.markdown.includes('## Inspector Verdict'));
  assert.ok(brief.markdown.includes('Greasy pizza box'));
  assert.ok(brief.markdown.includes('## Saturday Morning Bin Audit'));
  assert.ok(brief.markdown.includes(`SHA-256 payload checksum: \`${brief.checksum}\``));
  assert.ok(brief.markdown.includes('No item data leaves the device'));
});

test('Markdown brief escapes pipe and newline characters in table cells', () => {
  const payload = samplePayload();
  payload.inspector.evaluation = {
    ...payload.inspector.evaluation,
    itemName: 'Pipe | test\nwith newline',
    why: ['Reason'],
    actions: ['Action']
  };
  const brief = createMarkdownBrief(payload);
  assert.ok(brief.markdown.includes('Pipe \\| test with newline'));
  assert.ok(!tableDataLine(brief.markdown, 'Pipe').includes('\nwith newline'));
});

function tableDataLine(markdown, prefix) {
  return markdown.split('\n').find((line) => line.includes(prefix)) || '';
}


test('Markdown brief escapes HTML-significant characters in table cells', () => {
  const payload = samplePayload();
  payload.inspector.evaluation = {
    ...payload.inspector.evaluation,
    itemName: '<script>alert(1)</script>',
    why: ['Reason'],
    actions: ['Action']
  };
  const brief = createMarkdownBrief(payload);
  assert.ok(brief.markdown.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!brief.markdown.includes('|<script>alert(1)</script>|'));
});

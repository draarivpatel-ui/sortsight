import { sha256Hex } from './sha256.js';

export const CSV_HEADERS = Object.freeze([
  'record_type',
  'item_id',
  'item_name',
  'material',
  'state',
  'verdict',
  'contamination_risk',
  'weight_kg',
  'load_impact_points',
  'recommended_action'
]);

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function canonicalize(value) {
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((entry) => canonicalize(entry));
  }
  if (isPlainObject(value)) {
    const output = {};
    for (const key of Object.keys(value).sort()) {
      const entry = value[key];
      if (entry !== undefined && typeof entry !== 'function' && typeof entry !== 'symbol') {
        output[key] = canonicalize(entry);
      }
    }
    return output;
  }
  return value;
}

export function stableStringify(value) {
  return JSON.stringify(canonicalize(value));
}

export function createJsonBrief(payload) {
  const canonicalPayload = canonicalize(payload);
  const unsigned = {
    schema: 'sortsight.audit-brief.v1',
    payload: canonicalPayload
  };
  const checksum = sha256Hex(stableStringify(unsigned));
  const signed = canonicalize({
    schema: 'sortsight.audit-brief.v1',
    checksumAlgorithm: 'SHA-256',
    checksum,
    payload: canonicalPayload
  });
  return Object.freeze({
    checksum,
    json: JSON.stringify(signed, null, 2),
    payload: canonicalPayload
  });
}

export function verifyJsonBrief(jsonText) {
  try {
    const parsed = JSON.parse(jsonText);
    if (!isPlainObject(parsed) || parsed.schema !== 'sortsight.audit-brief.v1' || !isPlainObject(parsed.payload)) {
      return Object.freeze({ valid: false, reason: 'Unexpected brief schema' });
    }
    const unsigned = {
      schema: 'sortsight.audit-brief.v1',
      payload: canonicalize(parsed.payload)
    };
    const expectedChecksum = sha256Hex(stableStringify(unsigned));
    const valid = parsed.checksumAlgorithm === 'SHA-256' && parsed.checksum === expectedChecksum;
    return Object.freeze({
      valid,
      checksum: typeof parsed.checksum === 'string' ? parsed.checksum : null,
      expectedChecksum,
      reason: valid ? 'Checksum verified' : 'Checksum mismatch'
    });
  } catch (error) {
    return Object.freeze({ valid: false, reason: error instanceof Error ? error.message : 'Invalid JSON' });
  }
}

export function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  const injectionSafe = /^[\s]*[=+\-@]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(injectionSafe)) {
    return `"${injectionSafe.replace(/"/g, '""')}"`;
  }
  return injectionSafe;
}

export function rowsFromAuditAnalysis(analysis) {
  return analysis.entries.map((entry) => ({
    record_type: 'audit_item',
    item_id: entry.id,
    item_name: entry.displayName,
    material: entry.material,
    state: entry.state,
    verdict: entry.evaluation.verdict,
    contamination_risk: entry.evaluation.contaminationRisk,
    weight_kg: entry.weightKg,
    load_impact_points: entry.evaluation.loadImpact.rejectionProbabilityPoints,
    recommended_action: entry.evaluation.actions[0] || ''
  }));
}

export function rowFromInspectorEvaluation(evaluation) {
  return {
    record_type: 'inspector_item',
    item_id: evaluation.itemId || 'custom',
    item_name: evaluation.itemName,
    material: evaluation.material,
    state: evaluation.state,
    verdict: evaluation.verdict,
    contamination_risk: evaluation.contaminationRisk,
    weight_kg: '',
    load_impact_points: evaluation.loadImpact.rejectionProbabilityPoints,
    recommended_action: evaluation.actions[0] || ''
  };
}

export function createCsvBrief(rows) {
  const lines = [CSV_HEADERS.map(escapeCsvCell).join(',')];
  for (const row of rows) {
    lines.push(CSV_HEADERS.map((header) => escapeCsvCell(row[header])).join(','));
  }
  const body = lines.join('\r\n');
  const checksum = sha256Hex(body);
  const checksumCells = ['checksum_sha256', checksum];
  while (checksumCells.length < CSV_HEADERS.length) {
    checksumCells.push('');
  }
  const csv = `${body}\r\n${checksumCells.map(escapeCsvCell).join(',')}\r\n`;
  return Object.freeze({ checksum, csv });
}

function markdownText(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/[\r\n]+/g, ' ');
}

function tableRow(values) {
  return `| ${values.map(markdownText).join(' | ')} |`;
}

export function createMarkdownBrief(payload) {
  const checksum = sha256Hex(stableStringify(payload));
  const lines = [
    '# SortSight Audit Brief',
    '',
    `Generated: ${payload.generatedAt || 'Not supplied'}`,
    `Profile: ${payload.profile ? payload.profile.name : 'Not supplied'}`,
    `Notice: ${payload.illustrativeNotice || 'Verify local guidelines.'}`,
    ''
  ];

  if (payload.inspector && payload.inspector.evaluation) {
    const evaluation = payload.inspector.evaluation;
    lines.push(
      '## Inspector Verdict',
      '',
      tableRow(['Item', 'Material', 'State', 'Verdict', 'Risk', 'Load impact points']),
      tableRow(['---', '---', '---', '---', '---:', '---:']),
      tableRow([
        evaluation.itemName,
        evaluation.materialLabel,
        evaluation.stateLabel,
        evaluation.verdict,
        evaluation.contaminationRisk,
        evaluation.loadImpact.rejectionProbabilityPoints
      ]),
      '',
      'Why:',
      ...evaluation.why.map((reason) => `- ${reason}`),
      '',
      'Recommended actions:',
      ...evaluation.actions.map((action) => `- ${action}`),
      ''
    );
  }

  if (payload.audit) {
    lines.push(
      '## Saturday Morning Bin Audit',
      '',
      `Purity: ${payload.audit.purityPercent}% (${payload.audit.status})`,
      `Correctly sorted mass: ${payload.audit.correctMassKg} kg of ${payload.audit.totalMassKg} kg`,
      `Estimated landfill diversion: ${payload.audit.landfillDivertedKg} kg`,
      `Estimated avoided CO2e: ${payload.audit.co2eAvoidedKg} kg`,
      '',
      tableRow(['Item', 'Verdict', 'Risk', 'Fixed', 'Weight kg']),
      tableRow(['---', '---', '---:', '---', '---:']),
      ...payload.audit.entries.map((entry) => tableRow([
        entry.displayName,
        entry.verdict,
        entry.contaminationRisk,
        entry.fixed ? 'Yes' : 'No',
        entry.weightKg
      ])),
      ''
    );
  }

  lines.push(
    '## Integrity',
    '',
    `SHA-256 payload checksum: \`${checksum}\``,
    '',
    'This brief is generated entirely in the browser. No item data leaves the device.'
  );

  return Object.freeze({
    checksum,
    markdown: `${lines.join('\n')}\n`
  });
}

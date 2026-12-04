import { analyzeBin, applyCorrections, correctItem, correctionIds, createSaturdayBin, serializeAuditAnalysis } from './audit.js';
import { buildBookmarkUrl, decodeBookmark } from './bookmark.js';
import { CONTAMINATION_STATES, ITEMS, MATERIALS, PROFILES, VERIFY_LOCAL_NOTICE, getContaminationState, getItem, getMaterial, getProfile } from './data.js';
import { createCsvBrief, createJsonBrief, createMarkdownBrief, rowFromInspectorEvaluation, rowsFromAuditAnalysis } from './exports.js';
import { compareAcrossProfiles, evaluateItem } from './rules.js';
import { runSelfTests } from './selftest.js';

const uiState = {
  profileId: 'standard',
  evaluation: null,
  auditBin: null,
  auditAnalysis: null,
  auditLog: [],
  selfTestSummary: null
};

function byId(id) {
  return document.getElementById(id);
}

function clearElement(element) {
  while (element.firstChild) {
    element.removeChild(element.firstChild);
  }
}

function makeElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) {
    element.className = className;
  }
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function verdictSlug(verdict) {
  return verdict.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function formatKg(value) {
  return `${Number(value).toFixed(2)} kg`;
}

function selectedProfile() {
  return getProfile(uiState.profileId);
}

function populateStaticControls() {
  const materialSelect = byId('material-select');
  const stateSelect = byId('state-select');

  for (const material of MATERIALS) {
    const option = document.createElement('option');
    option.value = material.id;
    option.textContent = material.label;
    materialSelect.append(option);
  }

  for (const state of CONTAMINATION_STATES) {
    const option = document.createElement('option');
    option.value = state.id;
    option.textContent = state.label;
    stateSelect.append(option);
  }
}

function itemMatches(item, query) {
  if (!query) {
    return true;
  }
  return `${item.name} ${item.searchTerms}`.toLowerCase().includes(query);
}

function renderItemOptions() {
  const search = byId('item-search').value.trim().toLowerCase();
  const select = byId('item-select');
  const previousValue = select.value;
  const matches = ITEMS.filter((item) => itemMatches(item, search));
  clearElement(select);

  if (matches.length === 0) {
    const option = document.createElement('option');
    option.value = '';
    option.textContent = 'No catalog items match this filter';
    option.disabled = true;
    select.append(option);
    return;
  }

  for (const item of matches) {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = item.name;
    select.append(option);
  }

  if (matches.some((item) => item.id === previousValue)) {
    select.value = previousValue;
  } else {
    select.value = matches[0].id;
  }
}

function syncControlsFromCatalogItem() {
  const item = getItem(byId('item-select').value);
  if (!item) {
    return;
  }
  byId('material-select').value = item.material;
  byId('state-select').value = item.defaultState;
  byId('custom-name').value = '';
}

function currentInspectorInput() {
  const itemId = byId('item-select').value || null;
  const item = itemId ? getItem(itemId) : null;
  const customName = byId('custom-name').value.trim();
  return {
    itemId,
    material: byId('material-select').value,
    state: byId('state-select').value,
    name: customName || (item ? item.name : 'Custom household item')
  };
}

function evaluateCurrentItem() {
  uiState.evaluation = evaluateItem(currentInspectorInput(), uiState.profileId);
  renderVerdict();
}

function renderProfileDetail() {
  const profile = selectedProfile();
  const container = byId('profile-detail');
  clearElement(container);

  container.append(makeElement('p', 'eyebrow', profile.badge));
  container.append(makeElement('h3', '', profile.name));
  container.append(makeElement('p', '', profile.summary));

  const materialHeading = makeElement('h4', '', 'Curbside materials accepted in this profile');
  container.append(materialHeading);
  const materialList = makeElement('p', '', profile.recyclables.map((materialId) => getMaterial(materialId).label).join(', '));
  container.append(materialList);

  const notesHeading = makeElement('h4', '', 'Key cautions');
  const notes = document.createElement('ul');
  for (const note of profile.notes) {
    const item = document.createElement('li');
    item.textContent = note;
    notes.append(item);
  }
  container.append(notesHeading, notes);
}

function renderProfileComparison() {
  const rows = [
    { label: 'Clean glass bottle', input: { itemId: 'glass-bottle', state: 'clean' } },
    { label: 'Clean yogurt tub', input: { itemId: 'pp-yogurt-tub', state: 'clean' } },
    { label: 'Greasy pizza box', input: { itemId: 'greasy-pizza-box' } },
    { label: 'Tangled plastic film', input: { itemId: 'plastic-shopping-bag' } }
  ];
  const tbody = byId('profile-comparison').querySelector('tbody');
  clearElement(tbody);

  for (const row of rows) {
    const tr = document.createElement('tr');
    const itemCell = makeElement('th', '', row.label);
    itemCell.scope = 'row';
    tr.append(itemCell);
    for (const evaluation of compareAcrossProfiles(row.input)) {
      const cell = document.createElement('td');
      cell.textContent = `${evaluation.verdict}, risk ${evaluation.contaminationRisk}`;
      tr.append(cell);
    }
    tbody.append(tr);
  }
}

function renderVerdict() {
  const evaluation = uiState.evaluation;
  if (!evaluation) {
    return;
  }

  byId('verdict-heading').textContent = evaluation.itemName;
  const badge = byId('verdict-badge');
  badge.className = `verdict-badge verdict-badge-${verdictSlug(evaluation.verdict)}`;
  badge.textContent = evaluation.verdict;

  byId('risk-value').textContent = `${evaluation.contaminationRisk} of 100`;
  const meter = byId('risk-meter');
  meter.value = evaluation.contaminationRisk;
  meter.textContent = String(evaluation.contaminationRisk);

  const details = byId('verdict-details');
  clearElement(details);

  const metaList = makeElement('dl', 'detail-list');
  const materialTerm = makeElement('dt', '', 'Material');
  const materialValue = makeElement('dd', '', evaluation.materialLabel);
  const stateTerm = makeElement('dt', '', 'Contamination state');
  const stateValue = makeElement('dd', '', evaluation.stateLabel);
  const profileTerm = makeElement('dt', '', 'Rule profile');
  const profileValue = makeElement('dd', '', evaluation.profileName);
  metaList.append(materialTerm, materialValue, stateTerm, stateValue, profileTerm, profileValue);
  details.append(metaList);

  const whyHeading = makeElement('h4', '', 'Why this verdict');
  const whyList = makeElement('ul', 'reason-list');
  for (const reason of evaluation.why) {
    const item = document.createElement('li');
    item.textContent = reason;
    whyList.append(item);
  }

  const actionHeading = makeElement('h4', '', 'What to do next');
  const actionList = makeElement('ol', 'action-list');
  for (const action of evaluation.actions) {
    const item = document.createElement('li');
    item.textContent = action;
    actionList.append(item);
  }

  const impactHeading = makeElement('h4', '', 'Illustrative load-rejection impact');
  const impactText = makeElement('p', '', `Impact score ${evaluation.loadImpact.rejectionProbabilityPoints}. This is an illustrative rule-engine score, not a measured probability. ${evaluation.loadImpact.summary}`);
  const ruleText = makeElement('p', 'form-note', `Rule basis: ${evaluation.ruleReference}`);

  details.append(whyHeading, whyList, actionHeading, actionList, impactHeading, impactText, ruleText);

  const catalogItem = evaluation.itemId ? getItem(evaluation.itemId) : null;
  if (catalogItem) {
    details.append(makeElement('h4', '', 'Catalog preparation note'));
    details.append(makeElement('p', 'form-note', catalogItem.guidance));
  }
}

function renderAudit() {
  const empty = byId('audit-empty');
  const layout = byId('audit-layout');
  if (!uiState.auditBin) {
    empty.classList.remove('is-hidden');
    layout.classList.add('is-hidden');
    return;
  }

  const analysis = analyzeBin(uiState.auditBin, uiState.profileId);
  uiState.auditAnalysis = analysis;
  empty.classList.add('is-hidden');
  layout.classList.remove('is-hidden');

  const list = byId('audit-items');
  clearElement(list);

  for (const entry of analysis.entries) {
    const item = document.createElement('li');
    const classes = ['audit-item'];
    if (entry.contaminantInBin) {
      classes.push('audit-item-contaminant');
    } else if (entry.fixed) {
      classes.push('audit-item-fixed');
    } else if (entry.correctInBin) {
      classes.push('audit-item-correct');
    }
    item.className = classes.join(' ');

    const body = document.createElement('div');
    body.append(makeElement('p', 'audit-item-title', entry.displayName));
    body.append(makeElement('p', 'audit-item-meta', `${formatKg(entry.weightKg)} | ${entry.materialLabel} | ${getContaminationState(entry.state).label}`));
    body.append(makeElement('p', 'audit-item-reason', entry.evaluation.why[0]));

    const tags = makeElement('div', 'audit-item-tags');
    if (entry.contaminantInBin) {
      tags.append(makeElement('span', 'tag tag-danger', 'Hidden contaminant'));
    }
    if (entry.correctInBin) {
      tags.append(makeElement('span', 'tag tag-success', 'Correctly sorted'));
    }
    if (entry.fixed) {
      tags.append(makeElement('span', 'tag tag-info', entry.removed ? 'Fixed and removed' : 'Fixed in place'));
    }
    tags.append(makeElement('span', 'tag', entry.evaluation.verdict));
    body.append(tags);

    if (entry.fixed && entry.correction) {
      body.append(makeElement('p', 'audit-item-reason', entry.correction.note));
    }

    const actionWrap = makeElement('div', 'audit-item-actions');
    if (entry.contaminantInBin && entry.correction) {
      const button = makeElement('button', 'button button-secondary', entry.correction.label);
      button.type = 'button';
      button.dataset.fix = entry.id;
      button.setAttribute('aria-label', `${entry.correction.label} for ${entry.displayName}`);
      actionWrap.append(button);
    } else if (entry.fixed) {
      actionWrap.append(makeElement('span', 'tag tag-success', 'Correction complete'));
    }
    item.append(body, actionWrap);
    list.append(item);
  }

  byId('purity-number').textContent = `${analysis.purityPercent}%`;
  const progress = byId('purity-progress');
  progress.value = analysis.purityPercent;
  progress.textContent = `${analysis.purityPercent}%`;
  progress.className = analysis.status === 'LOAD REJECTED' ? 'progress-rejected' : analysis.status === 'AT RISK' ? 'progress-risk' : 'progress-ready';
  const status = byId('purity-status');
  status.textContent = analysis.status;
  status.className = `status-pill ${analysis.status === 'LOAD REJECTED' ? 'status-rejected' : analysis.status === 'AT RISK' ? 'status-risk' : 'status-ready'}`;
  byId('correct-mass').textContent = `${formatKg(analysis.correctMassKg)} of ${formatKg(analysis.totalMassKg)}`;
  byId('contaminant-mass').textContent = formatKg(analysis.contaminantMassKg);
  byId('diversion-metric').textContent = formatKg(analysis.landfillDivertedKg);
  byId('co2e-metric').textContent = `${analysis.co2eAvoidedKg.toFixed(2)} kg CO2e`;

  const auditLog = byId('audit-log');
  clearElement(auditLog);
  for (const message of uiState.auditLog) {
    const logItem = document.createElement('li');
    logItem.textContent = message;
    auditLog.append(logItem);
  }
}

function runAudit(shouldScroll) {
  uiState.auditBin = createSaturdayBin();
  const analysis = analyzeBin(uiState.auditBin, uiState.profileId);
  uiState.auditLog = [
    `Loaded Saturday Morning Bin with ${formatKg(analysis.totalMassKg)} total mass.`,
    `Detected ${analysis.contaminantIds.length} hidden contaminants at ${analysis.purityPercent}% purity.`
  ];
  renderAudit();
  if (shouldScroll) {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    byId('demo').scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }
}

function resetAudit() {
  uiState.auditBin = null;
  uiState.auditAnalysis = null;
  uiState.auditLog = [];
  renderAudit();
}

function fixAuditItem(entryId) {
  if (!uiState.auditBin) {
    return;
  }
  const before = analyzeBin(uiState.auditBin, uiState.profileId);
  const beforeEntry = before.entries.find((entry) => entry.id === entryId);
  uiState.auditBin = correctItem(uiState.auditBin, entryId);
  const after = analyzeBin(uiState.auditBin, uiState.profileId);
  const correctionLabel = beforeEntry && beforeEntry.correction ? beforeEntry.correction.label : 'Correction applied';
  uiState.auditLog.push(`${correctionLabel}. Purity moved from ${before.purityPercent}% to ${after.purityPercent}%.`);
  renderAudit();
}

function buildExportPayload() {
  const profile = selectedProfile();
  return {
    generatedAt: new Date().toISOString(),
    tool: {
      name: 'SortSight',
      version: '1.0.0',
      runtime: 'Client-side browser workbench'
    },
    illustrativeNotice: VERIFY_LOCAL_NOTICE,
    profile: {
      id: profile.id,
      name: profile.name,
      badge: profile.badge,
      summary: profile.summary,
      recyclables: [...profile.recyclables],
      notes: [...profile.notes]
    },
    inspector: {
      input: currentInspectorInput(),
      evaluation: uiState.evaluation
    },
    audit: uiState.auditAnalysis ? serializeAuditAnalysis(uiState.auditAnalysis) : null,
    selfTest: uiState.selfTestSummary
  };
}

function downloadText(filename, text, mimeType) {
  const blob = new Blob([text], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showExport(checksum, previewText) {
  byId('checksum-output').textContent = checksum;
  byId('export-preview').textContent = previewText.length > 3000 ? `${previewText.slice(0, 3000)}\n\nPreview truncated.` : previewText;
}

function exportJson() {
  const brief = createJsonBrief(buildExportPayload());
  showExport(brief.checksum, brief.json);
  downloadText('sortsight-audit-brief.json', brief.json, 'application/json');
}

function exportCsv() {
  const payload = buildExportPayload();
  const rows = [rowFromInspectorEvaluation(payload.inspector.evaluation)];
  if (uiState.auditAnalysis) {
    rows.unshift({
      record_type: 'audit_summary',
      item_id: uiState.auditAnalysis.binId,
      item_name: uiState.auditAnalysis.binName,
      material: 'mixed-bin',
      state: `${uiState.auditAnalysis.fixedCount} corrections applied`,
      verdict: uiState.auditAnalysis.status,
      contamination_risk: 100 - uiState.auditAnalysis.purityPercent,
      weight_kg: uiState.auditAnalysis.totalMassKg,
      load_impact_points: '',
      recommended_action: 'Review item-level rows'
    });
    rows.push(...rowsFromAuditAnalysis(uiState.auditAnalysis));
  }
  const brief = createCsvBrief(rows);
  showExport(brief.checksum, brief.csv);
  downloadText('sortsight-audit-brief.csv', brief.csv, 'text/csv');
}

function exportMarkdown() {
  const brief = createMarkdownBrief(buildExportPayload());
  showExport(brief.checksum, brief.markdown);
  downloadText('sortsight-audit-brief.md', brief.markdown, 'text/markdown');
}

function collectBookmarkState() {
  return {
    version: 1,
    profileId: uiState.profileId,
    inspector: {
      itemId: byId('item-select').value || null,
      material: byId('material-select').value,
      state: byId('state-select').value,
      customName: byId('custom-name').value.trim()
    },
    audit: {
      fixed: uiState.auditBin ? correctionIds(uiState.auditBin) : []
    }
  };
}

function createBookmark() {
  const url = buildBookmarkUrl(window.location.href, collectBookmarkState());
  byId('share-link').value = url;
  window.history.replaceState(null, '', url);
  byId('share-link').focus();
  byId('share-link').select();
}

function restoreBookmark() {
  if (!window.location.hash.startsWith('#ss=')) {
    return;
  }
  try {
    const bookmark = decodeBookmark(window.location.hash);
    uiState.profileId = bookmark.profileId;
    const radio = document.querySelector(`input[name="profile"][value="${bookmark.profileId}"]`);
    if (radio) {
      radio.checked = true;
    }

    if (bookmark.inspector) {
      renderItemOptions();
      if (bookmark.inspector.itemId && getItem(bookmark.inspector.itemId)) {
        byId('item-select').value = bookmark.inspector.itemId;
      }
      byId('material-select').value = bookmark.inspector.material;
      byId('state-select').value = bookmark.inspector.state;
      byId('custom-name').value = bookmark.inspector.customName;
    }

    if (bookmark.audit && bookmark.audit.fixed.length > 0) {
      uiState.auditBin = applyCorrections(createSaturdayBin(), bookmark.audit.fixed);
      uiState.auditLog = [`Restored ${bookmark.audit.fixed.length} correction state entries from the bookmark.`];
    }
  } catch (error) {
    uiState.auditLog = [];
  }
}

function renderSelfTests() {
  const result = runSelfTests();
  uiState.selfTestSummary = {
    total: result.total,
    passed: result.passed,
    failed: result.failed
  };
  const summary = byId('self-test-summary');
  summary.textContent = `${result.passed} of ${result.total} checks passed. ${result.failed === 0 ? 'All deterministic checks are passing.' : 'Some checks need attention.'}`;

  const list = byId('self-test-results');
  clearElement(list);
  for (const check of result.checks) {
    const item = document.createElement('li');
    item.className = check.passed ? 'self-test-pass' : 'self-test-fail';
    item.textContent = `${check.name}: ${check.passed ? 'Pass' : `Fail - ${check.details}`}`;
    list.append(item);
  }
}

function refreshForProfileChange() {
  renderProfileDetail();
  renderProfileComparison();
  evaluateCurrentItem();
  if (uiState.auditBin) {
    renderAudit();
  }
}

function resetInspector() {
  byId('item-search').value = '';
  renderItemOptions();
  byId('item-select').value = 'aluminum-can';
  syncControlsFromCatalogItem();
  evaluateCurrentItem();
}

function bindEvents() {
  byId('profile-picker').addEventListener('change', (event) => {
    if (event.target instanceof HTMLInputElement && event.target.name === 'profile') {
      uiState.profileId = event.target.value;
      refreshForProfileChange();
    }
  });

  byId('item-search').addEventListener('input', () => {
    const before = byId('item-select').value;
    renderItemOptions();
    if (byId('item-select').value !== before) {
      syncControlsFromCatalogItem();
    }
    evaluateCurrentItem();
  });

  byId('item-select').addEventListener('change', () => {
    syncControlsFromCatalogItem();
    evaluateCurrentItem();
  });

  byId('material-select').addEventListener('change', evaluateCurrentItem);
  byId('state-select').addEventListener('change', evaluateCurrentItem);
  byId('custom-name').addEventListener('input', evaluateCurrentItem);

  byId('inspector-form').addEventListener('submit', (event) => {
    event.preventDefault();
    evaluateCurrentItem();
  });

  byId('reset-inspector').addEventListener('click', resetInspector);
  byId('hero-demo-button').addEventListener('click', () => runAudit(true));
  byId('run-demo').addEventListener('click', () => runAudit(false));
  byId('reset-demo').addEventListener('click', resetAudit);

  byId('audit-items').addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('button[data-fix]') : null;
    if (button) {
      fixAuditItem(button.dataset.fix);
    }
  });

  byId('download-json').addEventListener('click', exportJson);
  byId('download-csv').addEventListener('click', exportCsv);
  byId('download-markdown').addEventListener('click', exportMarkdown);
  byId('make-bookmark').addEventListener('click', createBookmark);
  byId('run-self-tests').addEventListener('click', renderSelfTests);
}

function init() {
  populateStaticControls();
  renderItemOptions();
  byId('item-select').value = 'aluminum-can';
  syncControlsFromCatalogItem();
  restoreBookmark();
  bindEvents();
  renderProfileDetail();
  renderProfileComparison();
  evaluateCurrentItem();
  renderAudit();
}

if ('serviceWorker' in navigator && /^https?:$/.test(window.location.protocol)) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }, { once: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}

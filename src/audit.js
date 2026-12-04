import { getMaterial } from './data.js';
import { evaluateItem } from './rules.js';

export const SATURDAY_BIN_TEMPLATE = Object.freeze([
  Object.freeze({
    id: 'cardboard-boxes',
    itemId: 'cardboard-box',
    displayName: 'Flattened cardboard shipping boxes',
    material: 'cardboard',
    state: 'clean',
    weightKg: 1.0,
    correction: null
  }),
  Object.freeze({
    id: 'office-paper',
    itemId: 'office-paper',
    displayName: 'Office paper bundle',
    material: 'paper',
    state: 'clean',
    weightKg: 0.45,
    correction: null
  }),
  Object.freeze({
    id: 'steel-cans',
    itemId: 'steel-food-can',
    displayName: 'Two rinsed steel food cans',
    material: 'steel',
    state: 'clean',
    weightKg: 0.18,
    correction: null
  }),
  Object.freeze({
    id: 'aluminum-cans',
    itemId: 'aluminum-can',
    displayName: 'Four empty aluminum cans',
    material: 'aluminum',
    state: 'clean',
    weightKg: 0.12,
    correction: null
  }),
  Object.freeze({
    id: 'pet-bottles',
    itemId: 'pet-water-bottle',
    displayName: 'Five empty PET bottles',
    material: 'pet1',
    state: 'clean',
    weightKg: 0.15,
    correction: null
  }),
  Object.freeze({
    id: 'greasy-pizza-box',
    itemId: 'greasy-pizza-box',
    displayName: 'Greasy pizza box',
    material: 'cardboard',
    state: 'greasy',
    weightKg: 0.18,
    correction: Object.freeze({
      id: 'fix-greasy-pizza-box',
      label: 'Compost greasy fiber',
      mode: 'remove',
      targetStream: 'Compost',
      diversionFactor: 0.45,
      note: 'Greasy uncoated fiber leaves the recycling cart and is counted as organics diversion.'
    })
  }),
  Object.freeze({
    id: 'tangled-film',
    itemId: 'plastic-shopping-bag',
    displayName: 'Tangled plastic shopping bag and film',
    material: 'film',
    state: 'tangled',
    weightKg: 0.12,
    correction: Object.freeze({
      id: 'fix-tangled-film',
      label: 'Move film to drop-off',
      mode: 'remove',
      targetStream: 'Retail drop-off',
      diversionFactor: 0.8,
      note: 'Film leaves the curbside cart. Only clean dry film belongs in a participating retail drop-off.'
    })
  }),
  Object.freeze({
    id: 'bagged-recyclables',
    itemId: 'bagged-recyclables',
    displayName: 'Large bag of mixed recyclables',
    material: 'mixed-recyclables',
    state: 'bagged',
    weightKg: 2.8,
    correction: Object.freeze({
      id: 'fix-bagged-recyclables',
      label: 'Empty contents loose',
      mode: 'transform',
      targetStream: 'Recycle',
      resultingState: 'clean',
      diversionFactor: 1.2,
      note: 'The contents are emptied loose into the cart so sorters can verify each item.'
    })
  })
]);

function cloneEntry(entry) {
  return {
    ...entry,
    correction: entry.correction ? { ...entry.correction } : null,
    fixed: false
  };
}

function cloneBin(bin) {
  return {
    id: bin.id,
    name: bin.name,
    description: bin.description,
    items: bin.items.map((entry) => ({
      ...entry,
      correction: entry.correction ? { ...entry.correction } : null
    }))
  };
}

export function createSaturdayBin() {
  return {
    id: 'saturday-morning-bin',
    name: 'Saturday Morning Bin',
    description: 'A realistic 8-item household recycling cart used for the 30-second contamination audit.',
    items: SATURDAY_BIN_TEMPLATE.map(cloneEntry)
  };
}

export function correctItem(bin, entryId) {
  const nextBin = cloneBin(bin);
  const entry = nextBin.items.find((candidate) => candidate.id === entryId);
  if (!entry) {
    throw new TypeError(`Unknown audit item: ${entryId}`);
  }
  if (!entry.correction) {
    throw new TypeError(`Audit item has no correction: ${entryId}`);
  }
  entry.fixed = true;
  return nextBin;
}

export function applyCorrections(bin, entryIds) {
  return entryIds.reduce((nextBin, entryId) => correctItem(nextBin, entryId), bin);
}

function roundTo(value, places) {
  const scale = 10 ** places;
  return Math.round(value * scale) / scale;
}

export function analyzeBin(bin, profileId = 'standard') {
  let totalMassKg = 0;
  let correctMassKg = 0;
  let landfillDivertedKg = 0;
  let co2eAvoidedKg = 0;

  const entries = bin.items.map((entry) => {
    const removed = Boolean(entry.fixed && entry.correction && entry.correction.mode === 'remove');
    const transformed = Boolean(entry.fixed && entry.correction && entry.correction.mode === 'transform');
    const evaluatedState = transformed && entry.correction.resultingState ? entry.correction.resultingState : entry.state;
    const evaluation = evaluateItem(
      {
        itemId: entry.itemId,
        name: entry.displayName,
        material: entry.material,
        state: evaluatedState
      },
      profileId
    );

    const countsInBin = !removed;
    const correctInBin = countsInBin && (transformed || evaluation.verdict === 'Recycle');
    const contaminantInBin = countsInBin && !correctInBin;
    const material = getMaterial(entry.material);

    if (countsInBin) {
      totalMassKg += entry.weightKg;
    }
    if (correctInBin) {
      correctMassKg += entry.weightKg;
      landfillDivertedKg += entry.weightKg;
      co2eAvoidedKg += entry.weightKg * (material ? material.co2eFactor : 0);
    }
    if (removed) {
      landfillDivertedKg += entry.weightKg;
      co2eAvoidedKg += entry.weightKg * (entry.correction ? entry.correction.diversionFactor : 0);
    }

    return Object.freeze({
      id: entry.id,
      itemId: entry.itemId,
      displayName: entry.displayName,
      material: entry.material,
      materialLabel: material ? material.label : entry.material,
      state: entry.state,
      weightKg: entry.weightKg,
      evaluation,
      fixed: Boolean(entry.fixed),
      removed,
      transformed,
      correctInBin,
      contaminantInBin,
      correction: entry.correction ? Object.freeze({ ...entry.correction }) : null
    });
  });

  const purityRaw = totalMassKg > 0 ? (correctMassKg / totalMassKg) * 100 : 0;
  const purityPercent = Math.round(purityRaw);
  const status = purityPercent < 70 ? 'LOAD REJECTED' : purityPercent < 90 ? 'AT RISK' : 'CURBSIDE READY';
  const contaminants = entries.filter((entry) => entry.contaminantInBin);

  return Object.freeze({
    binId: bin.id,
    binName: bin.name,
    profileId,
    totalMassKg: roundTo(totalMassKg, 2),
    correctMassKg: roundTo(correctMassKg, 2),
    contaminantMassKg: roundTo(totalMassKg - correctMassKg, 2),
    purityRaw,
    purityPercent,
    status,
    landfillDivertedKg: roundTo(landfillDivertedKg, 2),
    co2eAvoidedKg: roundTo(co2eAvoidedKg, 2),
    contaminantIds: Object.freeze(contaminants.map((entry) => entry.id)),
    fixedCount: entries.filter((entry) => entry.fixed).length,
    entries: Object.freeze(entries)
  });
}

export function correctionIds(bin) {
  return bin.items.filter((entry) => entry.fixed).map((entry) => entry.id);
}

export function serializeAuditAnalysis(analysis) {
  return {
    binId: analysis.binId,
    binName: analysis.binName,
    profileId: analysis.profileId,
    totalMassKg: analysis.totalMassKg,
    correctMassKg: analysis.correctMassKg,
    contaminantMassKg: analysis.contaminantMassKg,
    purityPercent: analysis.purityPercent,
    status: analysis.status,
    landfillDivertedKg: analysis.landfillDivertedKg,
    co2eAvoidedKg: analysis.co2eAvoidedKg,
    contaminantIds: [...analysis.contaminantIds],
    fixedCount: analysis.fixedCount,
    entries: analysis.entries.map((entry) => ({
      id: entry.id,
      displayName: entry.displayName,
      material: entry.material,
      state: entry.state,
      weightKg: entry.weightKg,
      verdict: entry.evaluation.verdict,
      contaminationRisk: entry.evaluation.contaminationRisk,
      fixed: entry.fixed,
      correctInBin: entry.correctInBin,
      contaminantInBin: entry.contaminantInBin,
      correctionApplied: entry.correction && entry.fixed ? entry.correction.label : null
    }))
  };
}

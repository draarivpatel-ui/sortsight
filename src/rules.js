import { CONTAMINATION_STATES, ITEMS, MATERIALS, PROFILES, getContaminationState, getItem, getMaterial, getProfile } from './data.js';

export const VERDICTS = Object.freeze(['Recycle', 'Compost', 'Trash', 'Drop-Off Hazard']);

const WISH_CYCLE_IMPACT = Object.freeze({
  plastic3: 9,
  plastic6: 9,
  plastic7: 8,
  ceramic: 10,
  'paper-cup': 8,
  unknown: 8,
  textile: 14
});

function assertKnownMaterial(materialId) {
  const material = getMaterial(materialId);
  if (!material) {
    throw new TypeError(`Unknown material: ${materialId}`);
  }
  return material;
}

function assertKnownState(stateId) {
  const state = getContaminationState(stateId);
  if (!state) {
    throw new TypeError(`Unknown contamination state: ${stateId}`);
  }
  return state;
}

function assertKnownProfile(profileId) {
  const profile = getProfile(profileId);
  if (!profile) {
    throw new TypeError(`Unknown profile: ${profileId}`);
  }
  return profile;
}

function makeResult({ input, profile, verdict, risk, why, actions, loadImpactPercent, impactSummary, ruleReference }) {
  return Object.freeze({
    inputKey: `${input.material}:${input.state}:${profile.id}`,
    itemId: input.itemId || null,
    itemName: input.name,
    material: input.material,
    materialLabel: getMaterial(input.material).label,
    state: input.state,
    stateLabel: getContaminationState(input.state).label,
    profileId: profile.id,
    profileName: profile.name,
    verdict,
    contaminationRisk: Math.max(0, Math.min(100, Math.round(risk))),
    why: Object.freeze(why),
    actions: Object.freeze(actions),
    loadImpact: Object.freeze({
      rejectionProbabilityPoints: loadImpactPercent,
      summary: impactSummary
    }),
    ruleReference,
    acceptedInCurbsideRecycling: verdict === 'Recycle',
    contaminantInRecycling: verdict !== 'Recycle'
  });
}

function baseInput(itemInput) {
  if (itemInput.itemId && !getItem(itemInput.itemId)) {
    throw new TypeError(`Unknown catalog item: ${itemInput.itemId}`);
  }
  const item = itemInput.itemId ? getItem(itemInput.itemId) : null;
  const material = itemInput.material || (item ? item.material : null);
  const state = itemInput.state || (item ? item.defaultState : null) || 'clean';
  const name = String(itemInput.name || (item ? item.name : 'Custom household item')).trim() || 'Custom household item';
  return { itemId: item ? item.id : null, name, material, state };
}

export function normalizeItemInput(itemInput = {}) {
  const input = baseInput(itemInput);
  assertKnownMaterial(input.material);
  assertKnownState(input.state);
  return Object.freeze(input);
}

export function evaluateItem(itemInput = {}, profileId = 'standard') {
  const input = normalizeItemInput(itemInput);
  const profile = assertKnownProfile(profileId);
  const material = getMaterial(input.material);
  const state = getContaminationState(input.state);
  const isFiber = input.material === 'cardboard' || input.material === 'paper';
  const isFoodOrGrease = input.state === 'food-soiled' || input.state === 'greasy';
  const isProfileRecyclable = profile.recyclables.includes(input.material);

  if (input.material === 'battery' || input.state === 'battery') {
    return makeResult({
      input,
      profile,
      verdict: 'Drop-Off Hazard',
      risk: 98,
      why: [
        'Lithium batteries can ignite when crushed in a collection truck or sorting facility.',
        'Battery fires are a severe load-rejection and worker-safety problem even when the outer object looks recyclable.'
      ],
      actions: [
        'Keep the battery or device out of recycling, compost, and trash carts.',
        'Tape exposed terminals if the battery program instructs you to do so.',
        'Use a household hazardous waste site, battery retailer, or campus battery drop-off.'
      ],
      loadImpactPercent: 35,
      impactSummary: 'A single battery can force emergency handling and can destroy an otherwise recyclable truckload through fire or smoke damage.',
      ruleReference: 'Universal safety rule used by all three illustrative profiles.'
    });
  }

  if (input.state === 'bagged') {
    return makeResult({
      input,
      profile,
      verdict: 'Trash',
      risk: 92,
      why: [
        'A closed bag hides its contents, so sorters cannot safely confirm what is inside.',
        'Bagged recyclables are commonly pulled as trash or can cause an entire cart to be rejected.'
      ],
      actions: [
        'Open the bag and place accepted recyclables loose in the cart.',
        'Reuse the bag when possible or take clean film to a participating retail drop-off.',
        'Never tie recyclables inside a plastic bag.'
      ],
      loadImpactPercent: 24,
      impactSummary: 'Bagged material can convert a large mass of good recyclables into a rejected or landfilled portion of the load.',
      ruleReference: 'Loose-only rule used by all three illustrative profiles.'
    });
  }

  if (input.state === 'tangled') {
    const filmLike = input.material === 'film' || input.material === 'textile' || input.material === 'unknown';
    return makeResult({
      input,
      profile,
      verdict: filmLike ? 'Drop-Off Hazard' : 'Trash',
      risk: filmLike ? 84 : 76,
      why: [
        'Film, fabric, hoses, and cords wrap around sorting screens and shafts.',
        'Tanglers can shut down sorting equipment and place workers in hazardous cutting situations.'
      ],
      actions: filmLike
        ? [
            'Keep the item out of curbside recycling.',
            'Use a retail film drop-off for clean plastic film or a textile collection point for fabric.',
            'Cut nothing into smaller pieces for curbside recycling because small tanglers still jam equipment.'
          ]
        : [
            'Keep the tangled item out of curbside recycling.',
            'Separate recyclable rigid parts only when they come apart safely and completely.'
          ],
      loadImpactPercent: 18,
      impactSummary: 'Tanglers create downtime, contamination, and maintenance cost that can make a marginal load uneconomic to recover.',
      ruleReference: 'No tanglers rule used by all three illustrative profiles.'
    });
  }

  if (input.material === 'organic') {
    return makeResult({
      input,
      profile,
      verdict: 'Compost',
      risk: 88,
      why: [
        'Food scraps are not recyclable and can soil paper, cardboard, and containers around them.',
        'Organics are valuable when kept separate because they can become compost instead of landfill methane.'
      ],
      actions: [
        'Place food scraps in municipal organics service or a suitable home compost system.',
        'Do not place food scraps in curbside recycling.',
        'Check local compost rules for meat, dairy, shells, and compostable plastics.'
      ],
      loadImpactPercent: 16,
      impactSummary: 'Food residue spreads across high-value paper and cardboard, reducing fiber quality and raising rejection risk.',
      ruleReference: `Organics guidance for a ${profile.compostLevel} composting profile.`
    });
  }

  if (input.material === 'ceramic') {
    return makeResult({
      input,
      profile,
      verdict: 'Trash',
      risk: 68,
      why: [
        'Ceramics, drinkware, mirrors, and heat-resistant glass melt at different temperatures from container glass.',
        'Even small ceramic fragments can ruin a batch of recycled container glass.'
      ],
      actions: [
        'Place broken ceramics in trash, wrapped when needed for safety.',
        'Do not mix them with bottles or jars.',
        'Donate intact usable items instead of disposing of them.'
      ],
      loadImpactPercent: WISH_CYCLE_IMPACT.ceramic,
      impactSummary: 'Ceramic fragments can contaminate glass cullet and lower the value of recovered material.',
      ruleReference: 'Container-glass-only rule used by all three illustrative profiles.'
    });
  }

  if (input.material === 'textile') {
    return makeResult({
      input,
      profile,
      verdict: input.state === 'clean' ? 'Drop-Off Hazard' : 'Trash',
      risk: 78,
      why: [
        'Textiles are not compatible with curbside material recovery facilities.',
        'Fabric behaves like a tangler and can also absorb liquid contamination.'
      ],
      actions: [
        'Donate clean usable textiles or use a dedicated textile collection point.',
        'Keep textiles out of recycling carts even when they are clean.',
        'Trash only wet, moldy, or otherwise unusable fabric when no reuse option exists.'
      ],
      loadImpactPercent: WISH_CYCLE_IMPACT.textile,
      impactSummary: 'Textiles can wrap equipment and spread moisture or residue through paper-heavy recycling.',
      ruleReference: 'No textiles in curbside recycling rule used by all three illustrative profiles.'
    });
  }

  if (input.state === 'wet' && isFiber) {
    return makeResult({
      input,
      profile,
      verdict: 'Trash',
      risk: 74,
      why: [
        'Wet or frozen fiber loses strength and can stick to other recyclables.',
        'Moisture can make paper and cardboard fail quality checks at the mill.'
      ],
      actions: [
        'Keep fiber dry before it goes into recycling.',
        'Trash saturated or moldy fiber when composting is not available.',
        'Use a lid or indoor storage to protect the recycling cart from rain.'
      ],
      loadImpactPercent: 12,
      impactSummary: 'Wet fiber can downgrade paper bales and make nearby material harder to recover.',
      ruleReference: 'Clean, empty, and dry rule used by all three illustrative profiles.'
    });
  }

  if (input.state === 'wet') {
    return makeResult({
      input,
      profile,
      verdict: 'Trash',
      risk: 58,
      why: [
        'Curbside recycling expects material to be empty and dry enough not to leak onto fiber.',
        'A wet container can be dried and checked again, but it is not ready for the cart in its current state.'
      ],
      actions: [
        'Empty any liquid and let the item dry.',
        'Re-check the item using the clean, empty, and dry state.',
        'Trash the item if it cannot be emptied or dried.'
      ],
      loadImpactPercent: 6,
      impactSummary: 'Wet containers can spread liquid residue to paper and cardboard, where quality loss is much more severe.',
      ruleReference: 'Clean, empty, and dry rule used by all three illustrative profiles.'
    });
  }

  if (isFoodOrGrease && isFiber) {
    const compostAvailable = profile.compostLevel === 'basic' || profile.compostLevel === 'strong';
    return makeResult({
      input,
      profile,
      verdict: compostAvailable ? 'Compost' : 'Trash',
      risk: 82,
      why: [
        'Grease and food residue interrupt paper fiber recycling and cannot be washed off at the mill.',
        'Only clean portions of cardboard or paper belong in curbside recycling.'
      ],
      actions: [
        'Tear off clean dry portions and recycle those portions loose.',
        compostAvailable ? 'Place greasy uncoated fiber in organics service or compost.' : 'Place greasy fiber in trash if no organics service accepts it.',
        'Do not recycle cheese, food chunks, or oil-soaked paperboard.'
      ],
      loadImpactPercent: 13,
      impactSummary: 'Food-soiled fiber can contaminate a much larger mass of clean paper and cardboard in a truckload.',
      ruleReference: `${profile.name}: fiber quality rule.`
    });
  }

  if (isFoodOrGrease) {
    return makeResult({
      input,
      profile,
      verdict: 'Trash',
      risk: 78,
      why: [
        `${material.label} is only recyclable when it is empty and reasonably clean.`,
        'Food residue can leak onto paper and cardboard, which are the most contamination-sensitive materials in single-stream recycling.'
      ],
      actions: [
        'Empty, scrape, and rinse the item if it is otherwise accepted.',
        'Re-check the item using the clean, empty, and dry state after rinsing.',
        'Trash it if it cannot be cleaned or if the material is not accepted locally.'
      ],
      loadImpactPercent: 12,
      impactSummary: 'A dirty container can spread residue across fiber and reduce the value of the load even when the container itself is technically recyclable.',
      ruleReference: 'Clean, empty, and dry rule used by all three illustrative profiles.'
    });
  }

  if (input.state === 'mixed-material' || input.material === 'paper-cup') {
    return makeResult({
      input,
      profile,
      verdict: 'Trash',
      risk: 76,
      why: [
        'Bonded layers cannot be separated by normal curbside sorting equipment.',
        input.material === 'paper-cup'
          ? 'Most plastic-lined hot drink cups are not accepted in paper recycling or plastic recycling.'
          : 'A mixed-material object can contaminate multiple output streams at once.'
      ],
      actions: [
        'Separate components only when they come apart completely and safely.',
        'Recycle clean separated parts that are accepted in the selected profile.',
        'Trash bonded parts unless a verified local specialty program accepts them.'
      ],
      loadImpactPercent: input.material === 'paper-cup' ? WISH_CYCLE_IMPACT['paper-cup'] : 9,
      impactSummary: 'Mixed-material wish-cycling adds sorting cost and can contaminate both paper and plastic output streams.',
      ruleReference: 'Separability rule used by all three illustrative profiles.'
    });
  }

  if (input.material === 'film') {
    return makeResult({
      input,
      profile,
      verdict: 'Drop-Off Hazard',
      risk: input.state === 'clean' ? 68 : 82,
      why: [
        'Plastic film is usually excluded from curbside recycling because it wraps sorting equipment.',
        'Clean dry film may still have a separate retail or depot stream even though it does not belong in the cart.'
      ],
      actions: [
        'Keep film out of curbside recycling.',
        'Take clean dry bags and wrap to a participating retail drop-off when available.',
        'Trash wet, dirty, or multi-layer film if no verified drop-off accepts it.'
      ],
      loadImpactPercent: 15,
      impactSummary: 'Film is a high-impact tangler that can shut down sorting lines and embed contamination in otherwise good material.',
      ruleReference: 'No curbside film rule used by all three illustrative profiles.'
    });
  }

  if (input.material === 'mixed-recyclables' && input.state === 'clean') {
    return makeResult({
      input,
      profile,
      verdict: 'Recycle',
      risk: 22,
      why: [
        'Loose recyclable containers can be sorted when each item is empty, clean, and visible.',
        'The mixture must remain loose because a bag prevents sorters from verifying the contents.'
      ],
      actions: [
        'Keep every item loose in the cart.',
        'Remove caps, pumps, or parts only when local guidance asks for that.',
        'Check any unfamiliar rigid plastic item before adding it.'
      ],
      loadImpactPercent: 2,
      impactSummary: 'Loose mixed recyclables have a modest residual risk because individual hidden items still need correct material-level sorting.',
      ruleReference: `${profile.name}: loose container rule.`
    });
  }

  if (input.material === 'unknown') {
    return makeResult({
      input,
      profile,
      verdict: 'Trash',
      risk: 62,
      why: [
        'An unidentified material cannot be matched to a reliable end market.',
        'Wish-cycling uncertain items moves the cost of disposal onto the recycling system.'
      ],
      actions: [
        'Look for a resin code, material label, or verified local guidance.',
        'Reuse or donate the item when practical.',
        'Trash the item when its material and accepted stream cannot be verified.'
      ],
      loadImpactPercent: WISH_CYCLE_IMPACT.unknown,
      impactSummary: 'Unknown items create manual sorting work and can contaminate output bales when misidentified.',
      ruleReference: 'When in doubt, leave it out reference rule.'
    });
  }

  if (isProfileRecyclable) {
    const fiberRisk = isFiber ? 13 : 8;
    const risk = input.material === 'mixed-recyclables' ? 22 : fiberRisk;
    return makeResult({
      input,
      profile,
      verdict: 'Recycle',
      risk,
      why: [
        `${material.label} is accepted in the ${profile.name} illustrative profile when clean, empty, dry, and loose.`,
        'Correct preparation keeps the item visible to sorting equipment and protects paper and cardboard quality.'
      ],
      actions: [
        'Place it loose in the recycling cart.',
        'Empty and rinse containers when needed.',
        'Keep it out of plastic bags and verify local guidelines before relying on this illustrative rule.'
      ],
      loadImpactPercent: isFiber ? 0.5 : 0.2,
      impactSummary: 'Correctly prepared material has a low residual rejection impact and helps displace virgin material production.',
      ruleReference: `${profile.name}: accepted material list.`
    });
  }

  if (input.material === 'glass') {
    return makeResult({
      input,
      profile,
      verdict: 'Drop-Off Hazard',
      risk: 58,
      why: [
        `${profile.name} does not assume curbside glass acceptance.`,
        'Glass can still be recyclable through a depot or separated glass program even when curbside carts exclude it.'
      ],
      actions: [
        'Check for a local glass depot or drop-off program.',
        'Keep bottle and jar glass separate from ceramics and drinkware.',
        'Do not place glass in curbside recycling unless your local program explicitly accepts it.'
      ],
      loadImpactPercent: 7,
      impactSummary: 'Excluded glass can break, embed in paper, and create safety and quality problems for a load sorted without glass-handling equipment.',
      ruleReference: `${profile.name}: glass exclusion rule.`
    });
  }

  const wishCycleImpact = WISH_CYCLE_IMPACT[input.material] || 7;
  return makeResult({
    input,
    profile,
    verdict: 'Trash',
    risk: input.material === 'plastic3' || input.material === 'plastic6' || input.material === 'plastic7' ? 66 : 54,
    why: [
      `${material.label} is not accepted in the ${profile.name} illustrative profile.`,
      'A resin number inside a triangle is a material code, not a guarantee that a local recycling market exists.'
    ],
    actions: [
      'Keep this item out of curbside recycling.',
      'Look for a verified specialty collection only if the item is valuable enough to justify the trip.',
      'Trash the item when no verified local reuse, refill, or specialty recycling option exists.'
    ],
    loadImpactPercent: wishCycleImpact,
    impactSummary: 'Wish-cycled items add sorting cost, reduce bale quality, and can turn a marginal load into a rejected load.',
    ruleReference: `${profile.name}: excluded material rule.`
  });
}

export function compareAcrossProfiles(itemInput) {
  return PROFILES.map((profile) => evaluateItem(itemInput, profile.id));
}

export function listSupportedMaterials() {
  return MATERIALS.map((material) => material.id);
}

export function listSupportedStates() {
  return CONTAMINATION_STATES.map((state) => state.id);
}

export function listCatalogItems() {
  return ITEMS.map((item) => item.id);
}

export const MATERIALS = Object.freeze([
  Object.freeze({ id: 'aluminum', label: 'Aluminum', co2eFactor: 9.0, description: 'Beverage cans and clean aluminum foil containers' }),
  Object.freeze({ id: 'steel', label: 'Steel or tin', co2eFactor: 1.7, description: 'Food cans, lids, and clean steel containers' }),
  Object.freeze({ id: 'glass', label: 'Glass bottle or jar', co2eFactor: 0.3, description: 'Rigid container glass only, not ceramics or window glass' }),
  Object.freeze({ id: 'pet1', label: 'PET plastic #1', co2eFactor: 1.5, description: 'Water bottles, soda bottles, and many clear clamshells' }),
  Object.freeze({ id: 'hdpe2', label: 'HDPE plastic #2', co2eFactor: 1.4, description: 'Milk jugs, detergent bottles, and opaque jugs' }),
  Object.freeze({ id: 'pp5', label: 'Polypropylene plastic #5', co2eFactor: 1.2, description: 'Yogurt tubs, some takeout containers, and rigid caps' }),
  Object.freeze({ id: 'plastic3', label: 'PVC plastic #3', co2eFactor: 0.4, description: 'Pipe, blister packaging, and vinyl products' }),
  Object.freeze({ id: 'plastic6', label: 'Polystyrene plastic #6', co2eFactor: 0.4, description: 'Foam cups, foam trays, and brittle disposable plastic' }),
  Object.freeze({ id: 'plastic7', label: 'Mixed plastic #7', co2eFactor: 0.4, description: 'Layered, bio-based, or otherwise hard to identify plastics' }),
  Object.freeze({ id: 'cardboard', label: 'Cardboard or paperboard', co2eFactor: 1.1, description: 'Shipping boxes, cereal boxes, and dry paperboard' }),
  Object.freeze({ id: 'paper', label: 'Paper', co2eFactor: 0.9, description: 'Office paper, newspaper, mail, and magazines' }),
  Object.freeze({ id: 'paper-cup', label: 'Plastic-lined paper cup', co2eFactor: 0.2, description: 'Hot drink cups and other fiber with bonded plastic lining' }),
  Object.freeze({ id: 'carton', label: 'Shelf-stable carton', co2eFactor: 0.6, description: 'Layered cartons for broth, juice, milk, or plant milk' }),
  Object.freeze({ id: 'film', label: 'Plastic film or bag', co2eFactor: 0.8, description: 'Shopping bags, wrap, bubble mailers, and flexible film' }),
  Object.freeze({ id: 'mixed-recyclables', label: 'Mixed recyclable containers', co2eFactor: 1.2, description: 'A grouped mixture of otherwise recyclable bottles, cans, and paper' }),
  Object.freeze({ id: 'organic', label: 'Food scraps or food-soiled fiber', co2eFactor: 0.45, description: 'Fruit, vegetables, coffee grounds, napkins, and uncoated food-soiled paper' }),
  Object.freeze({ id: 'battery', label: 'Lithium battery or device', co2eFactor: 0.0, description: 'Rechargeable batteries, vapes, power banks, and battery-containing devices' }),
  Object.freeze({ id: 'ceramic', label: 'Ceramic or drinkware glass', co2eFactor: 0.0, description: 'Mugs, plates, bakeware, mirrors, and heat-resistant glass' }),
  Object.freeze({ id: 'textile', label: 'Textile or clothing', co2eFactor: 0.7, description: 'Clothing, towels, bedding, shoes, and fabric scraps' }),
  Object.freeze({ id: 'unknown', label: 'Unknown or mixed material', co2eFactor: 0.2, description: 'Items whose material cannot be confidently identified' })
]);

export const CONTAMINATION_STATES = Object.freeze([
  Object.freeze({ id: 'clean', label: 'Clean, empty, and dry' }),
  Object.freeze({ id: 'food-soiled', label: 'Food-soiled' }),
  Object.freeze({ id: 'greasy', label: 'Greasy' }),
  Object.freeze({ id: 'bagged', label: 'Inside a plastic bag' }),
  Object.freeze({ id: 'mixed-material', label: 'Mixed materials cannot be separated' }),
  Object.freeze({ id: 'battery', label: 'Lithium battery hazard' }),
  Object.freeze({ id: 'wet', label: 'Wet or frozen' }),
  Object.freeze({ id: 'tangled', label: 'Tangled film, hose, or cord' })
]);

export const ITEMS = Object.freeze([
  Object.freeze({ id: 'aluminum-can', name: 'Aluminum beverage can', material: 'aluminum', defaultState: 'clean', typicalWeightKg: 0.03, searchTerms: 'soda pop drink beer can aluminum', guidance: 'Empty fully. A quick rinse helps but crushing is optional.' }),
  Object.freeze({ id: 'steel-food-can', name: 'Steel food can', material: 'steel', defaultState: 'clean', typicalWeightKg: 0.09, searchTerms: 'tin soup beans vegetables can lid', guidance: 'Rinse and dry. Labels can usually stay attached.' }),
  Object.freeze({ id: 'glass-bottle', name: 'Glass beverage bottle', material: 'glass', defaultState: 'clean', typicalWeightKg: 0.28, searchTerms: 'jar bottle drink sauce glass', guidance: 'Empty and rinse. Remove loose metal lids when local rules ask.' }),
  Object.freeze({ id: 'pet-water-bottle', name: 'PET water bottle', material: 'pet1', defaultState: 'clean', typicalWeightKg: 0.03, searchTerms: 'plastic bottle water soda pet number 1', guidance: 'Empty and dry. Caps are accepted in some places and removed in others.' }),
  Object.freeze({ id: 'hdpe-milk-jug', name: 'HDPE milk jug', material: 'hdpe2', defaultState: 'clean', typicalWeightKg: 0.06, searchTerms: 'milk jug detergent hdpe number 2 plastic', guidance: 'Empty fully and rinse. Do not flatten if your local program asks for jugs to keep their shape.' }),
  Object.freeze({ id: 'pp-yogurt-tub', name: 'Polypropylene yogurt tub', material: 'pp5', defaultState: 'food-soiled', typicalWeightKg: 0.05, searchTerms: 'yogurt tub cottage cheese number 5 plastic', guidance: 'Scrape and rinse until food residue is removed.' }),
  Object.freeze({ id: 'pvc-pipe', name: 'PVC pipe or blister pack', material: 'plastic3', defaultState: 'clean', typicalWeightKg: 0.20, searchTerms: 'pvc number 3 pipe blister vinyl plastic', guidance: 'Do not place rigid PVC in curbside recycling unless a local specialist accepts it.' }),
  Object.freeze({ id: 'polystyrene-cup', name: 'Polystyrene foam cup', material: 'plastic6', defaultState: 'food-soiled', typicalWeightKg: 0.02, searchTerms: 'styrofoam foam cup number 6 polystyrene', guidance: 'Foam is a common wish-cycling item and is rarely accepted curbside.' }),
  Object.freeze({ id: 'mixed-plastic-7', name: 'Mixed plastic #7 container', material: 'plastic7', defaultState: 'clean', typicalWeightKg: 0.04, searchTerms: 'number 7 compostable plastic bioplastic mixed resin', guidance: 'Number 7 is a catch-all category and is not a reliable recycling signal.' }),
  Object.freeze({ id: 'cardboard-box', name: 'Flattened cardboard shipping box', material: 'cardboard', defaultState: 'clean', typicalWeightKg: 0.45, searchTerms: 'cardboard shipping amazon box carton paperboard', guidance: 'Remove loose plastic packaging and flatten the box.' }),
  Object.freeze({ id: 'greasy-pizza-box', name: 'Greasy pizza box', material: 'cardboard', defaultState: 'greasy', typicalWeightKg: 0.18, searchTerms: 'pizza box grease cheese cardboard food', guidance: 'Separate clean cardboard from greasy portions. Greasy uncoated fiber is usually compost or trash.' }),
  Object.freeze({ id: 'office-paper', name: 'Office paper bundle', material: 'paper', defaultState: 'clean', typicalWeightKg: 0.45, searchTerms: 'paper printer mail notebook office', guidance: 'Keep paper dry and loose. Shredded paper often needs special handling.' }),
  Object.freeze({ id: 'newspaper', name: 'Newspaper and magazine stack', material: 'paper', defaultState: 'clean', typicalWeightKg: 0.60, searchTerms: 'news newspaper magazine catalog paper', guidance: 'Keep it clean and dry. Remove plastic wrapping.' }),
  Object.freeze({ id: 'paper-coffee-cup', name: 'Plastic-lined paper coffee cup', material: 'paper-cup', defaultState: 'mixed-material', typicalWeightKg: 0.02, searchTerms: 'coffee cup hot cup lined paper plastic', guidance: 'The bonded plastic lining usually makes the cup trash unless a dedicated local program exists.' }),
  Object.freeze({ id: 'plastic-shopping-bag', name: 'Plastic shopping bag or film', material: 'film', defaultState: 'tangled', typicalWeightKg: 0.02, searchTerms: 'plastic bag film wrap grocery bag bubble mailer', guidance: 'Never put loose film in curbside recycling. Use a participating retail drop-off when it is clean and dry.' }),
  Object.freeze({ id: 'bagged-recyclables', name: 'Bagged mixed recyclables', material: 'mixed-recyclables', defaultState: 'bagged', typicalWeightKg: 2.80, searchTerms: 'bagged recyclables plastic bag bottles cans paper', guidance: 'Empty the contents loose into the cart. A closed bag can be treated as trash at a sorting facility.' }),
  Object.freeze({ id: 'juice-carton', name: 'Shelf-stable juice carton', material: 'carton', defaultState: 'clean', typicalWeightKg: 0.04, searchTerms: 'juice carton broth shelf stable tetra pak', guidance: 'Acceptance varies widely. Check whether your local program lists cartons by name.' }),
  Object.freeze({ id: 'food-scraps', name: 'Banana peel and food scraps', material: 'organic', defaultState: 'food-soiled', typicalWeightKg: 0.20, searchTerms: 'banana peel apple core food scraps compost', guidance: 'Food scraps belong in organics service or home compost, never in curbside recycling.' }),
  Object.freeze({ id: 'lithium-battery', name: 'Lithium-ion battery or power bank', material: 'battery', defaultState: 'battery', typicalWeightKg: 0.10, searchTerms: 'battery lithium ion power bank vape rechargeable device fire', guidance: 'Tape terminals when instructed and use a battery drop-off. Batteries can ignite collection trucks and sorting facilities.' }),
  Object.freeze({ id: 'ceramic-mug', name: 'Broken ceramic mug', material: 'ceramic', defaultState: 'clean', typicalWeightKg: 0.30, searchTerms: 'ceramic mug plate dish broken glass cookware', guidance: 'Ceramics and drinkware melt differently from container glass and should stay out of recycling.' }),
  Object.freeze({ id: 'cotton-shirt', name: 'Cotton shirt or textile scrap', material: 'textile', defaultState: 'clean', typicalWeightKg: 0.18, searchTerms: 'shirt clothes textile fabric towel clothing', guidance: 'Textiles tangle sorting equipment. Donate usable clothing or use a textile collection point.' })
]);

export const PROFILES = Object.freeze([
  Object.freeze({
    id: 'standard',
    name: 'Standard Single-Stream MRF',
    badge: 'Illustrative reference profile',
    summary: 'A typical North American single-stream recycling profile with paper, cardboard, metal, container glass, cartons, rigid plastics #1, #2, and #5, plus a basic separate organics service.',
    recyclables: Object.freeze(['aluminum', 'steel', 'glass', 'pet1', 'hdpe2', 'pp5', 'cardboard', 'paper', 'carton']),
    compostLevel: 'basic',
    notes: Object.freeze([
      'No loose plastic bags, film, cords, or textiles in the cart.',
      'No batteries or devices in any household bin.',
      'Food-soiled containers must be emptied and rinsed before recycling.'
    ])
  }),
  Object.freeze({
    id: 'strict-glass-excluded',
    name: 'Strict Glass-Excluded Curbside',
    badge: 'Illustrative reference profile',
    summary: 'A stricter curbside profile that accepts paper, cardboard, metal, PET #1, and HDPE #2, but excludes glass, cartons, and plastic #5, with a basic separate organics service.',
    recyclables: Object.freeze(['aluminum', 'steel', 'pet1', 'hdpe2', 'cardboard', 'paper']),
    compostLevel: 'basic',
    notes: Object.freeze([
      'Glass bottles and jars usually require a depot or drop-off point.',
      'Rigid plastic #5 and cartons are not assumed to be accepted.',
      'Wish-cycling excluded items can raise sorting costs and rejection risk.'
    ])
  }),
  Object.freeze({
    id: 'campus-zero-waste',
    name: 'Campus or Dorm Zero-Waste',
    badge: 'Illustrative reference profile',
    summary: 'A campus-style three-stream profile with broad container recycling, strong organics collection, staffed sorting stations, and clear battery drop-off routing.',
    recyclables: Object.freeze(['aluminum', 'steel', 'glass', 'pet1', 'hdpe2', 'pp5', 'cardboard', 'paper', 'carton']),
    compostLevel: 'strong',
    notes: Object.freeze([
      'Uncoated food-soiled paper and cardboard are routed to organics.',
      'Staffed stations may accept more materials, but this demo keeps the rules conservative.',
      'Battery, film, textile, and specialty streams remain separate drop-offs.'
    ])
  })
]);

export const VERIFY_LOCAL_NOTICE = 'These profiles are illustrative reference rules, not legal or municipal advice. Always verify your local city, campus, or hauler guidelines before changing what you place in a bin.';

export function getMaterial(id) {
  return MATERIALS.find((material) => material.id === id) || null;
}

export function getItem(id) {
  return ITEMS.find((item) => item.id === id) || null;
}

export function getProfile(id) {
  return PROFILES.find((profile) => profile.id === id) || null;
}

export function getContaminationState(id) {
  return CONTAMINATION_STATES.find((state) => state.id === id) || null;
}

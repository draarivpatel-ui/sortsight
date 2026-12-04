# SortSight

## Tagline

Client-side household recycling contamination coach and bin-rule verifier that shows exactly how a bin goes from 38 percent LOAD REJECTED to 100 percent CURBSIDE READY.

## Inspiration

Recycling contamination is a systems failure hidden inside ordinary kitchens and dorm rooms. One greasy pizza box can soil valuable fiber. One closed bag can turn otherwise good recyclables into trash at a sorting facility. One tangled plastic bag can jam equipment. One lithium battery can start a truck or facility fire.

Most household guidance is a static PDF, a long city web page, or a resin-code myth. We wanted to build a judgeable, offline, privacy-preserving workbench that makes the consequence of each sorting decision immediate and measurable.

## What it does

SortSight is a zero-dependency web app that runs completely on the device.

1. Item inspector
   - Filters 21 realistic household items.
   - Supports custom item labels, material selection, and contamination-state selection.
   - Produces deterministic Recycle, Compost, Trash, or Drop-Off Hazard verdicts.
   - Explains why in plain language.
   - Scores contamination risk from 0 to 100 with an illustrative rule-engine score, not a measured statistic.
   - Shows an illustrative load-rejection impact score on the same rule-engine basis.

2. One-click Saturday Morning Bin audit
   - Loads 8 realistic grouped household items.
   - Starts at exactly 38 percent purity with LOAD REJECTED status.
   - Reveals exactly 3 hidden contaminants: a greasy pizza box, tangled film, and bagged recyclables.
   - Provides one-click corrections for each contaminant.
   - Ends at exactly 100 percent purity with CURBSIDE READY status after all corrections.
   - Updates correctly sorted mass, contaminant mass, landfill diversion, and avoided CO2e estimates live. These figures are computed from the fixed example bin and illustrative factors, not measured from a real bin.

3. Municipal rule-profile verifier
   - Standard Single-Stream MRF.
   - Strict Glass-Excluded Curbside.
   - Campus or Dorm Zero-Waste.
   - Shows how glass, plastic #5, organics, and wish-cycled materials change by profile.
   - Clearly labels all three as illustrative reference profiles and prompts users to verify local guidelines.

4. Audit evidence and trust layer
   - Downloads JSON, CSV, and Markdown audit briefs.
   - Includes SHA-256 integrity checksums.
   - Protects CSV output against spreadsheet formula injection.
   - Creates a checksum-checked `#ss=` bookmark in the URL fragment.
   - Runs a 23-check deterministic self-test battery inside the page.

## How we built it

The implementation is intentionally simple to audit:

- Vanilla HTML5, CSS3, and JavaScript ES modules.
- No runtime dependencies.
- No external CDN, font, analytics, API, or image request.
- Strict offline Content-Security-Policy meta tag.
- No inline scripts or styles.
- Dependency-free SHA-256 implementation.
- Dependency-free base64url bookmark codec.
- Progressive service worker cache for offline use after first same-origin load.
- Deterministic rule engine separated from DOM rendering.
- Node.js built-in test runner for verification.

The rule engine is data-driven. Materials, contamination states, catalog items, and municipal profiles live in `src/data.js`. Verdict logic lives in `src/rules.js`. The audit fixture and purity math live in `src/audit.js`. Export and bookmark integrity logic are isolated in `src/exports.js` and `src/bookmark.js`, so the test suite can verify them without a browser DOM.

## New-code compliance

All application source in this project folder was newly written for the GenHacks submission window. The project does not copy a pre-existing application, template, component library, or runtime dependency. The only external asset referenced in submission metadata is the hackathon page itself, not application code.

## Exact verification command

From the directory that contains the `sortsight` folder:

```sh
cd sortsight && npm test
```

No `npm install` is required because `dependencies` and `devDependencies` are empty. The command uses the Node.js built-in test runner:

```sh
node --test tests/*.test.mjs
```

The suite contains more than 90 test blocks and well over 100 assertion call sites, including deterministic rule-matrix checks across every catalog item, contamination state, and municipal profile.

## 60-second judge demo script

This script is grounded in the actual interface.

### 0:00 to 0:07 - Open and frame the problem

Serve the folder locally with `python3 -m http.server 8000` and open `http://localhost:8000`. Say: "SortSight is fully client-side after this local static load. There is no server lookup, no account, and no external dependency. The problem is that one contaminated household item can reject an otherwise valuable recycling load."

### 0:07 to 0:15 - Run the one-click audit

Click "Run 30-second judge demo" in the hero. The Saturday Morning Bin appears with 8 grouped household items. Point to the Bin Purity Score: exactly 38 percent and LOAD REJECTED.

### 0:15 to 0:28 - Reveal the hidden contaminants

Point to the three items tagged "Hidden contaminant": greasy pizza box, tangled plastic shopping bag and film, and the large bag of mixed recyclables. Say: "These are realistic failure modes. Food grease ruins fiber, film tangles sorting equipment, and a closed bag prevents sorters from verifying contents."

### 0:28 to 0:40 - Fix the bin with three clicks

Click "Compost greasy fiber", then "Move film to drop-off", then "Empty contents loose". Watch the audit trail and metrics. The final Bin Purity Score is exactly 100 percent and CURBSIDE READY. Correctly sorted mass is 4.70 kg of 4.70 kg, landfill diversion reaches 5.00 kg, and avoided CO2e reaches 6.65 kg in the illustrative model.

### 0:40 to 0:48 - Show that recycling is local

Scroll to the item inspector, filter for "glass", and select "Glass beverage bottle". Switch from Standard Single-Stream MRF to Strict Glass-Excluded Curbside. The verdict changes from Recycle to Drop-Off Hazard. Say: "The app does not pretend one national rule exists. The profiles are honestly labeled as illustrative and users are told to verify local guidance."

### 0:48 to 0:55 - Export evidence

Click "Download JSON". The checksum field shows a SHA-256 digest. Say: "JSON, CSV, and Markdown briefs are generated locally. CSV cells are protected against spreadsheet formula injection, and the checksum detects accidental corruption."

### 0:55 to 1:00 - Verify trust

Click "Run self-test battery". Say: "The browser runs 23 deterministic checks, and the independent Node test command is `cd sortsight && npm test`."

## Challenges we ran into

- Making the audit math both realistic and exact enough for a memorable demo. The solution was a mass-balanced 5.00 kg fixture where 1.90 kg is correctly sorted at the start, producing exactly 38 percent.
- Avoiding the common resin-code trap. SortSight treats #3, #6, and #7 plastics as profile- and market-dependent rather than automatically recyclable.
- Keeping all logic dependency-free while still providing SHA-256, canonical JSON, base64url state, CSV injection protection, and browser self-tests.
- Making the UI colorful and demo-friendly without relying on color alone for accessibility.

## Accomplishments that we are proud of

- The demo tells a complete story in under a minute.
- The initial and final audit numbers are exact, not decorative.
- The app is inspectable by judges because there is no dependency tree.
- The contamination model includes high-impact real-world cases such as batteries, bagged recyclables, film tanglers, food-soiled fiber, ceramics, textiles, wet fiber, and mixed materials.
- The project is honest about municipal variability instead of inventing one universal rule.
- The test suite exercises every catalog item against every contamination state and every profile.

## What we learned

- Recycling contamination is usually a preparation and sorting problem, not a household motivation problem.
- Small contaminants have outsized system effects because they damage fiber, equipment, safety, or verifier trust.
- "When in doubt, leave it out" is easier to teach when the tool explains what to do instead of only saying no.
- Offline-first constraints improve privacy and make judging easier because the app works without network assumptions.

## What is next for SortSight

- Add a guided municipal-profile builder so a city or campus can publish a signed local rule pack.
- Add printable dorm-room and kitchen sorting cards generated from the same deterministic rules.
- Add multilingual plain-language explanations.
- Add optional image-based item recognition only if it can run locally without uploading household photos.
- Partner with campuses or municipalities to replace illustrative profiles with verified local rule data.

## AI-assistance disclosure

AI coding assistants were used as implementation assistants for this hackathon project. They helped generate and revise the application architecture, rule model, fixture design, tests, documentation, and submission copy iteratively in the project workspace. The app itself does not use AI at run time and does not call any remote service. Every verdict and score comes from the deterministic rule engine in `src/rules.js`, and every audit figure is computed locally. No external runtime package, template, or pre-existing application code is required or included.

## Municipal guidance disclosure

SortSight profiles are illustrative reference rules for education and demonstration. They are not legal, municipal, hauler, or campus advice. Users should verify local guidelines before changing what they place in any bin.

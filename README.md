# SortSight

SortSight is a zero-dependency, offline-first household recycling contamination coach and bin-rule verifier. It helps households, students, and judges understand why one greasy pizza box, bagged recyclables, tangled film, or lithium battery can compromise an otherwise valuable recycling load.

The app runs entirely in the browser. It has no runtime dependencies, no external CDN requests, no analytics, and no server-side lookup. All rule evaluation, audit math, export generation, checksums, bookmarks, and self-tests execute client-side.

## Why it exists

Recycling contamination is expensive and counterproductive. A small number of incorrect items can spread food residue onto paper, jam sorting equipment, create battery-fire risk, or cause a facility to reject a truckload. SortSight turns that invisible systems problem into a fast, inspectable household decision tool.

## Core features

- Inspect 21 realistic household items, or test a custom item label with any supported material and contamination state.
- Receive deterministic Recycle, Compost, Trash, or Drop-Off Hazard verdicts.
- Read plain-language reasons, next actions, an illustrative contamination risk score from 0 to 100, and an illustrative load-rejection impact score.
- Compare three clearly labeled illustrative municipal profiles:
  - Standard Single-Stream MRF
  - Strict Glass-Excluded Curbside
  - Campus or Dorm Zero-Waste
- Run the one-click Saturday Morning Bin audit with 8 realistic grouped items and exactly 3 hidden contaminants.
- Correct each contaminant with one click and watch purity move from 38 percent LOAD REJECTED to 100 percent CURBSIDE READY.
- See live correctly sorted mass, contaminant mass, landfill diversion, and avoided CO2e estimates for the built-in example bin.
- Export SHA-256 checksummed audit briefs in JSON, CSV, and Markdown.
- Use CSV output protected against spreadsheet formula injection.
- Create a checksum-checked `#ss=` URL bookmark that stores profile, inspector, and audit state locally in the fragment.
- Run a built-in browser self-test battery with 23 deterministic checks.

## Quick start

No install step is needed for the web app. For the most reliable ES-module and service-worker behavior, serve the folder with any static file server. Python is enough:

```sh
cd sortsight
python3 -m http.server 8000
```

Then open `http://localhost:8000` in a modern browser. After the first same-origin load, the service worker caches every application file for offline use. Opening `index.html` directly can also work in browsers that allow module imports from local files, but the local static-server path is the reliable verification path.

## Verification

The exact verification command is:

```sh
cd sortsight && npm test
```

The test suite uses only the Node.js built-in test runner. There are no dependencies to install. Node.js 18.18 or newer is recommended.

The suite covers:

- SHA-256 vectors and Unicode behavior
- Deterministic rule verdicts across all three profiles
- Contamination-state edge cases
- Catalog and profile data integrity
- Saturday Morning Bin purity math and correction behavior
- JSON checksum verification and corruption detection
- CSV quoting and spreadsheet formula-injection protection
- Markdown checksum generation
- Bookmark encoding, decoding, canonicalization, and corruption detection
- Static HTML CSP, external reference, inline script, inline style, accessibility, and prohibited-character checks
- In-page self-test battery behavior

## Security and privacy posture

- Strict Content-Security-Policy meta tag
- `default-src 'none'`
- No remote scripts, fonts, images, styles, APIs, analytics, or iframe content
- No inline scripts or inline styles
- No service or network dependency
- Service worker caches the complete same-origin application after first load
- URL fragment bookmark state is not sent to a server by the browser
- CSV formula-injection protection for values beginning with `=`, `+`, `-`, or `@`, including after leading whitespace
- SHA-256 implemented locally in dependency-free JavaScript for deterministic integrity checks

## Accessibility and responsive design

- Semantic landmarks, headings, labels, fieldset, legend, tables, lists, and buttons
- Skip link and visible focus states
- Keyboard-native controls rather than custom key trapping
- `aria-live` feedback for verdicts and self-test results
- Text labels supplement color-coded verdicts
- Responsive layout for mobile, tablet, and desktop widths
- Reduced-motion media query
- WCAG AA-oriented color contrast palette

## Deployment note for social metadata

Open Graph and Twitter Card tags are present. The `og:image` and `twitter:image` values are absolute URLs for the first-party desktop preview, `https://aariv.xyz/sortsight/docs/preview-desktop.png`, because social crawlers cannot resolve a relative image path. The application itself still loads every asset from local relative files and remains fully offline. The relative `og:url` value can be replaced with the final absolute deployment URL.

## Municipal rule honesty

The three profiles are illustrative reference profiles, not municipal advice. Material acceptance varies by city, hauler, campus, contract, and end market. SortSight intentionally labels this limitation in the interface and exports. Users should verify local guidelines before changing what they place in a bin.

## Project structure

```text
sortsight/
  index.html              Main static application shell
  styles.css              Responsive accessible design system
  favicon.svg             Local application icon
  og-image.svg            Local social preview artwork
  package.json            Zero-dependency package metadata and test command
  manifest.webmanifest    Install metadata
  sw.js                   Offline cache service worker
  README.md               Project documentation
  DEVPOST_SUBMISSION.md   Hackathon submission copy and judge demo script
  LICENSE                 MIT license
  src/
    app.js                Browser UI orchestration
    audit.js              Saturday Morning Bin fixture and audit math
    bookmark.js           Base64url plus SHA-256 bookmark codec
    data.js               Item catalog, materials, states, and profiles
    exports.js            JSON, CSV, Markdown, canonicalization, and checksums
    rules.js              Deterministic verdict engine
    selftest.js           Browser-compatible deterministic self-test battery
    sha256.js             Dependency-free SHA-256 implementation
  tests/
    *.test.mjs            Node built-in test suite
```

## How the scores work

The contamination risk score (0 to 100) and the load-rejection impact score are heuristic outputs of the deterministic rule engine in `src/rules.js`. Each value is a fixed number assigned by rule, so the same item, contamination state, and profile always produce the same score. They are illustrative scores for comparing items, not measured probabilities or statistics.

The Saturday Morning Bin is a built-in example with fixed item weights. Its purity, mass, landfill diversion, and avoided CO2e figures are arithmetic on those example weights, not measurements of a real bin.

## CO2e and diversion estimates

The audit uses transparent illustrative kilogram CO2e avoided per kilogram material factors stored in `src/data.js`. They are designed for comparative demonstration, not carbon accounting. The important behavior is that corrections monotonically increase correctly sorted mass, landfill diversion, and avoided emissions estimates while the app explains the assumptions.

## License

MIT. See `LICENSE`.

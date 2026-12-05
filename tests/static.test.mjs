import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = fileURLToPath(new URL('../', import.meta.url));
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../styles.css', import.meta.url), 'utf8');
const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const license = readFileSync(new URL('../LICENSE', import.meta.url), 'utf8');

function projectFiles(directory = rootDir) {
  const files = [];
  for (const entry of readdirSync(directory)) {
    if (entry === '.git') continue;
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      files.push(...projectFiles(path));
    } else {
      files.push(path);
    }
  }
  return files;
}

test('required project files exist', () => {
  for (const file of ['index.html', 'styles.css', 'favicon.svg', 'og-image.svg', 'sw.js', 'manifest.webmanifest', 'package.json', 'README.md', 'DEVPOST_SUBMISSION.md', 'LICENSE']) {
    assert.ok(statSync(join(rootDir, file)).isFile(), `${file} is missing`);
  }
});

test('HTML declares a strict offline Content-Security-Policy', () => {
  assert.match(html, /http-equiv="Content-Security-Policy"/);
  for (const directive of [
    "default-src 'none'",
    "script-src 'self'",
    "style-src 'self'",
    "img-src 'self' data:",
    "connect-src 'none'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'"
  ]) {
    assert.ok(html.includes(directive), `missing CSP directive ${directive}`);
  }
  assert.equal(html.includes('frame-ancestors'), false, 'frame-ancestors is ignored in meta CSP and triggers a browser console error');
});

test('HTML has zero inline scripts, inline styles, and inline event handlers', () => {
  assert.equal(/<script\b(?![^>]*\bsrc=)[^>]*>/i.test(html), false);
  assert.equal(/<style\b/i.test(html), false);
  assert.equal(/\sstyle\s*=/i.test(html), false);
  assert.equal(/\son[a-z]+\s*=/i.test(html), false);
});

// The only absolute URLs allowed in the page shell are the two first-party social preview image tags.
const socialImageTags = /<meta (?:property="og:image"|name="twitter:image") content="https:\/\/aariv\.xyz\/sortsight\/docs\/preview-desktop\.png">/g;
const firstPartyUrlTags = /<meta property="og:url" content="https:\/\/aariv\.xyz\/sortsight\/">|<link rel="canonical" href="https:\/\/aariv\.xyz\/sortsight\/" \/>/g;

test('HTML has no external network asset or CDN reference', () => {
  assert.equal((html.match(socialImageTags) || []).length, 2, 'social image tags must use the first-party preview PNG');
  assert.equal((html.match(/<link rel="canonical" href="https:\/\/aariv\.xyz\/sortsight\/" \/>/g) || []).length, 1, 'canonical link must use the first-party page URL');
  assert.equal(/(?:src|href|content)=["'](?:https?:)?\/\//i.test(html.replace(socialImageTags, '').replace(firstPartyUrlTags, '')), false);
  assert.equal(/cdn\.|unpkg|jsdelivr|googleapis|cloudflare/i.test(html), false);
});

test('HTML references local shell assets that exist', () => {
  assert.ok(html.includes('href="./styles.css"'));
  assert.ok(html.includes('src="./src/app.js"'));
  assert.ok(html.includes('href="./favicon.svg"'));
  assert.ok(html.includes('href="./manifest.webmanifest"'));
});

test('document language, viewport, title, description, and theme metadata are present', () => {
  assert.match(html, /<html lang="en">/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
  assert.match(html, /<title>SortSight - Household Recycling Contamination Coach<\/title>/);
  assert.match(html, /<meta name="description"/);
  assert.match(html, /<meta name="theme-color" content="#075b39">/);
});

test('Open Graph and Twitter Card tags are present', () => {
  for (const token of [
    'property="og:title"',
    'property="og:description"',
    'property="og:type"',
    'property="og:url"',
    'property="og:image"',
    'property="og:image:alt"',
    'name="twitter:card"',
    'name="twitter:title"',
    'name="twitter:description"',
    'name="twitter:image"',
    'name="twitter:image:alt"'
  ]) {
    assert.ok(html.includes(token), `missing ${token}`);
  }
});

test('semantic landmarks and skip link are present', () => {
  assert.match(html, /<header class="site-header"/);
  assert.match(html, /<main id="main-content"/);
  assert.match(html, /<footer class="site-footer"/);
  assert.match(html, /class="skip-link" href="#main-content"/);
  assert.match(html, /<nav aria-label="Primary navigation">/);
});

test('all primary form controls have explicit labels', () => {
  for (const id of ['item-search', 'item-select', 'custom-name', 'material-select', 'state-select', 'share-link']) {
    assert.match(html, new RegExp(`<label for="${id}">`), `missing label for ${id}`);
  }
});

test('profile radio group uses fieldset legend and wrapped labels', () => {
  assert.match(html, /<fieldset class="profile-picker"/);
  assert.match(html, /<legend>Select an illustrative rule profile<\/legend>/);
  assert.equal((html.match(/type="radio" name="profile"/g) || []).length, 3);
  assert.equal((html.match(/class="profile-option"/g) || []).length, 3);
});

test('dynamic feedback regions use accessible live output patterns', () => {
  assert.ok(html.includes('id="verdict-card" aria-labelledby="verdict-heading" aria-live="polite"'));
  assert.ok(html.includes('id="profile-detail" aria-live="polite"'));
  assert.ok(html.includes('id="self-test-summary" aria-live="polite"'));
  assert.match(html, /<output id="checksum-output">/);
  assert.ok(html.includes('aria-label="Contamination risk score"'));
  assert.ok(html.includes('aria-label="Bin purity score"'));
});

test('all static buttons declare a type', () => {
  const buttons = [...html.matchAll(/<button\b([^>]*)>/g)];
  assert.ok(buttons.length >= 10);
  for (const [fullMatch, attributes] of buttons) {
    assert.ok(/type="button"|type="submit"/.test(attributes), `button missing type: ${fullMatch}`);
  }
});

test('comparison table uses captions and scoped column headers', () => {
  assert.match(html, /<caption>Verdicts for four common items/);
  assert.equal((html.match(/<th scope="col">/g) || []).length, 4);
});

test('CSS includes visible focus, responsive, reduced-motion, and print support', () => {
  assert.ok(css.includes(':focus-visible'));
  assert.ok(css.includes('@media (max-width: 920px)'));
  assert.ok(css.includes('@media (max-width: 700px)'));
  assert.ok(css.includes('@media (prefers-reduced-motion: reduce)'));
  assert.ok(css.includes('@media print'));
  assert.ok(css.includes('.skip-link:focus'));
});

test('mobile navigation wraps within the small-screen header width', () => {
  const mobileBlock = css.slice(css.indexOf('@media (max-width: 700px)'));
  assert.match(mobileBlock, /\.header-inner nav\s*\{[^}]*align-self:\s*stretch/s);
  assert.match(mobileBlock, /\.header-inner nav\s*\{[^}]*min-width:\s*0/s);
  assert.match(mobileBlock, /\.nav-list\s*\{[^}]*flex-wrap:\s*wrap/s);
  assert.equal(/\.nav-list\s*\{[^}]*overflow-x:\s*auto/s.test(mobileBlock), false, 'mobile nav must not clip links inside a horizontal scroller');
});

test('responsive grid children can shrink instead of forcing horizontal page overflow', () => {
  assert.match(css, /\.hero-grid\s*>\s*\*,\s*\.profile-grid\s*>\s*\*,\s*\.inspector-grid\s*>\s*\*,\s*\.audit-layout\s*>\s*\*,\s*\.export-grid\s*>\s*\*\s*\{[^}]*min-width:\s*0/s);
});

test('project text files contain no em dashes, en dashes, or emoji characters', () => {
  const dashPattern = /[\u2013\u2014]/;
  const emojiPattern = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
  const binaryFilePattern = /\.(?:png|jpe?g|gif|webp|ico|icns|zip|gz|woff2?)$/i;
  for (const file of projectFiles().filter((path) => !binaryFilePattern.test(path))) {
    const text = readFileSync(file, 'utf8');
    assert.equal(dashPattern.test(text), false, `dash violation in ${file}`);
    assert.equal(emojiPattern.test(text), false, `emoji violation in ${file}`);
  }
});

test('browser modules avoid dangerous dynamic evaluation and network access', () => {
  for (const file of projectFiles(join(rootDir, 'src'))) {
    const text = readFileSync(file, 'utf8');
    assert.equal(/eval\s*\(/.test(text), false, `eval in ${file}`);
    assert.equal(/new Function/.test(text), false, `Function constructor in ${file}`);
    assert.equal(/document\.write/.test(text), false, `document.write in ${file}`);
    assert.equal(/\bfetch\s*\(/.test(text), false, `fetch in ${file}`);
    assert.equal(/XMLHttpRequest/.test(text), false, `XMLHttpRequest in ${file}`);
  }
});

test('app rendering uses textContent rather than innerHTML for dynamic user-facing strings', () => {
  const app = readFileSync(join(rootDir, 'src', 'app.js'), 'utf8');
  assert.equal(app.includes('innerHTML'), false);
  assert.ok(app.includes('textContent'));
});

test('package metadata is zero dependency and uses the exact requested test command', () => {
  assert.equal(packageJson.type, 'module');
  assert.equal(packageJson.scripts.test, 'node --test tests/*.test.mjs');
  assert.deepEqual(packageJson.dependencies, {});
  assert.deepEqual(packageJson.devDependencies, {});
  assert.equal(packageJson.license, 'MIT');
});

test('README documents the exact verification command and local-rule limitation', () => {
  assert.ok(readme.includes('cd sortsight && npm test'));
  assert.ok(readme.includes('illustrative reference profiles'));
  assert.ok(readme.includes('not municipal advice'));
});

test('license is MIT and copyright-bearing', () => {
  assert.ok(license.includes('MIT License'));
  assert.ok(license.includes('Copyright (c) 2026 SortSight contributors'));
});

test('test suite itself is broad enough to exceed 50 deterministic checks', () => {
  const testDirectory = join(rootDir, 'tests');
  const files = readdirSync(testDirectory).filter((file) => file.endsWith('.test.mjs'));
  const aggregate = files.map((file) => readFileSync(join(testDirectory, file), 'utf8')).join('\n');
  const testBlocks = (aggregate.match(/\btest\(/g) || []).length;
  const assertionCalls = (aggregate.match(/\bassert\./g) || []).length;
  assert.ok(files.length >= 6);
  assert.ok(testBlocks >= 60, `only ${testBlocks} test blocks`);
  assert.ok(assertionCalls >= 100, `only ${assertionCalls} assertion calls`);
});


test('service worker caches only same-origin local application assets', () => {
  const worker = readFileSync(join(rootDir, 'sw.js'), 'utf8');
  assert.ok(worker.includes("self.addEventListener('install'"));
  assert.ok(worker.includes("self.addEventListener('fetch'"));
  assert.ok(worker.includes('./src/app.js'));
  for (const assetPath of ['./styles.css', './favicon.svg', './og-image.svg', './manifest.webmanifest', './src/app.js', './src/audit.js', './src/bookmark.js', './src/data.js', './src/exports.js', './src/rules.js', './src/selftest.js', './src/sha256.js']) {
    assert.ok(worker.includes(assetPath), `service worker missing ${assetPath}`);
    assert.ok(statSync(join(rootDir, assetPath.replace('./', ''))).isFile(), `missing cached file ${assetPath}`);
  }
  assert.equal(/https?:\/\//.test(worker), false);
  const manifest = JSON.parse(readFileSync(join(rootDir, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.name, 'SortSight');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.start_url, './index.html');
});

test('service worker registration is progressive and HTTP-only', () => {
  const app = readFileSync(join(rootDir, 'src', 'app.js'), 'utf8');
  assert.ok(app.includes("'serviceWorker' in navigator"));
  assert.ok(app.includes('/^https?:$/'));
  assert.ok(app.includes("navigator.serviceWorker.register('./sw.js')"));
});


test('every browser UI element id referenced by app.js exists in index.html', () => {
  const app = readFileSync(join(rootDir, 'src', 'app.js'), 'utf8');
  const referenced = [...new Set([...app.matchAll(/byId\('([^']+)'\)/g)].map((match) => match[1]))];
  const present = new Set([...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]));
  assert.ok(referenced.length >= 30);
  for (const id of referenced) {
    assert.ok(present.has(id), `missing element id ${id}`);
  }
});

test('application screens do not use eyebrow labels above headings', () => {
  for (const file of [join(rootDir, 'index.html'), join(rootDir, 'styles.css'), join(rootDir, 'src', 'app.js')]) {
    const text = readFileSync(file, 'utf8');
    assert.equal(/eyebrow/i.test(text), false, `eyebrow label remains in ${file}`);
  }
});

test('page and section headings are not followed by tagline or helper lines', () => {
  assert.equal(/<h1 id="hero-title">[^<]+<\/h1>\s*<p class="hero-lede">/.test(html), false, 'hero lede is still attached to the title');
  const headingBlocks = [...html.matchAll(/<div class="section-heading">([\s\S]*?)<\/div>/g)];
  assert.ok(headingBlocks.length >= 5);
  for (const [block] of headingBlocks) {
    assert.equal(/<h2[\s\S]*?<\/h2>\s*<p[\s>]/.test(block), false, `helper line remains in ${block.slice(0, 100)}`);
  }
});

test('gallery screenshots are crisp PNG files at the committed dimensions', () => {
  for (const [file, width, height] of [
    ['preview-desktop.png', 1600, 1000],
    ['preview-mobile.png', 780, 1688]
  ]) {
    const image = readFileSync(join(rootDir, 'docs', file));
    assert.equal(image[0], 0x89, `${file} is not a PNG`);
    assert.equal(image.subarray(1, 4).toString('ascii'), 'PNG');
    assert.equal(image.readUInt32BE(16), width, `${file} width`);
    assert.equal(image.readUInt32BE(20), height, `${file} height`);
  }
});

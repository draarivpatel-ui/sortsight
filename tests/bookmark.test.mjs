import test from 'node:test';
import assert from 'node:assert/strict';

import { base64UrlDecode, base64UrlEncode, buildBookmarkUrl, decodeBookmark, encodeBookmark, normalizeBookmarkState } from '../src/bookmark.js';

function validState() {
  return {
    version: 1,
    profileId: 'standard',
    inspector: {
      itemId: 'greasy-pizza-box',
      material: 'cardboard',
      state: 'greasy',
      customName: ''
    },
    audit: {
      fixed: ['greasy-pizza-box', 'bagged-recyclables']
    }
  };
}

test('base64url codec matches known vectors', () => {
  assert.equal(base64UrlEncode(''), '');
  assert.equal(base64UrlEncode('f'), 'Zg');
  assert.equal(base64UrlEncode('fo'), 'Zm8');
  assert.equal(base64UrlEncode('foo'), 'Zm9v');
  assert.equal(base64UrlDecode(''), '');
  assert.equal(base64UrlDecode('Zg'), 'f');
  assert.equal(base64UrlDecode('Zm8'), 'fo');
  assert.equal(base64UrlDecode('Zm9v'), 'foo');
});

test('base64url codec round-trips Unicode text', () => {
  const input = 'caf\u00e9 recycling';
  assert.equal(base64UrlDecode(base64UrlEncode(input)), input);
});

test('base64url decoder rejects invalid and non-canonical payloads', () => {
  assert.throws(() => base64UrlDecode('abc!'), /Invalid base64url/);
  assert.throws(() => base64UrlDecode('a'), /Invalid base64url/);
  assert.throws(() => base64UrlDecode('Zh'), /Non-canonical/);
});

test('bookmark codec round-trips complete UI state', () => {
  const state = validState();
  const decoded = decodeBookmark(encodeBookmark(state));
  assert.deepEqual(decoded, normalizeBookmarkState(state));
  assert.equal(decoded.profileId, 'standard');
  assert.equal(decoded.inspector.itemId, 'greasy-pizza-box');
  assert.deepEqual(decoded.audit.fixed, ['bagged-recyclables', 'greasy-pizza-box']);
});

test('bookmark codec accepts a leading hash character', () => {
  const encoded = encodeBookmark(validState());
  assert.deepEqual(decodeBookmark(`#${encoded}`), decodeBookmark(encoded));
});

test('bookmark output starts with ss= and carries a 16-character checksum suffix', () => {
  const encoded = encodeBookmark(validState());
  assert.ok(encoded.startsWith('ss='));
  assert.match(encoded, /^ss=[A-Za-z0-9_-]+\.[0-9a-f]{16}$/);
});

test('bookmark checksum rejects payload tampering', () => {
  const encoded = encodeBookmark(validState());
  const parts = encoded.split('.');
  const tamperedPayload = `${parts[0].slice(0, -1)}${parts[0].endsWith('A') ? 'B' : 'A'}.${parts[1]}`;
  assert.throws(() => decodeBookmark(tamperedPayload), /checksum mismatch|Invalid base64url|Non-canonical/);
});

test('bookmark checksum rejects checksum tampering', () => {
  const encoded = encodeBookmark(validState());
  const tampered = `${encoded.slice(0, -1)}${encoded.endsWith('0') ? '1' : '0'}`;
  assert.throws(() => decodeBookmark(tampered), /checksum mismatch/);
});

test('bookmark decoder rejects missing prefix and malformed checksum format', () => {
  assert.throws(() => decodeBookmark('bad=value'), /start with ss=/);
  assert.throws(() => decodeBookmark('ss=abc'), /invalid payload or checksum/);
  assert.throws(() => decodeBookmark('ss=abc.nothex'), /invalid payload or checksum/);
});

test('bookmark normalization rejects unsupported versions and unknown identifiers', () => {
  assert.throws(() => normalizeBookmarkState({ version: 2, profileId: 'standard' }), /version 1/i);
  assert.throws(() => normalizeBookmarkState({ version: 1, profileId: 'bad' }), /unknown profile/i);
  assert.throws(() => normalizeBookmarkState({ version: 1, profileId: 'standard', inspector: { itemId: 'bad', material: 'paper', state: 'clean' } }), /unknown item/i);
  assert.throws(() => normalizeBookmarkState({ version: 1, profileId: 'standard', inspector: { itemId: null, material: 'bad', state: 'clean' } }), /unknown material/i);
  assert.throws(() => normalizeBookmarkState({ version: 1, profileId: 'standard', inspector: { itemId: null, material: 'paper', state: 'bad' } }), /unknown contamination state/i);
  assert.throws(() => normalizeBookmarkState({ version: 1, profileId: 'standard', audit: { fixed: ['bad'] } }), /unknown correction/i);
});

test('bookmark normalization permits absent itemId as null', () => {
  const normalized = normalizeBookmarkState({
    version: 1,
    profileId: 'standard',
    inspector: { material: 'paper', state: 'clean' }
  });
  assert.equal(normalized.inspector.itemId, null);
});

test('bookmark normalization deduplicates and sorts audit correction state', () => {
  const normalized = normalizeBookmarkState({
    version: 1,
    profileId: 'standard',
    audit: { fixed: ['tangled-film', 'greasy-pizza-box', 'tangled-film'] }
  });
  assert.deepEqual(normalized.audit.fixed, ['greasy-pizza-box', 'tangled-film']);
});

test('bookmark normalization truncates custom names to 120 characters', () => {
  const normalized = normalizeBookmarkState({
    version: 1,
    profileId: 'standard',
    inspector: {
      itemId: null,
      material: 'paper',
      state: 'clean',
      customName: 'x'.repeat(150)
    }
  });
  assert.equal(normalized.inspector.customName.length, 120);
});

test('bookmark round-trips Unicode custom item labels', () => {
  const state = validState();
  state.inspector.customName = 'caf\u00e9 takeout container';
  assert.equal(decodeBookmark(encodeBookmark(state)).inspector.customName, 'caf\u00e9 takeout container');
});

test('buildBookmarkUrl strips an existing hash and appends exactly one encoded fragment', () => {
  const url = buildBookmarkUrl('https://example.invalid/path#old-state', validState());
  assert.ok(url.startsWith('https://example.invalid/path#ss='));
  assert.equal((url.match(/#ss=/g) || []).length, 1);
  assert.equal(url.includes('old-state'), false);
});

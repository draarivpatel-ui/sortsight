import { SATURDAY_BIN_TEMPLATE } from './audit.js';
import { CONTAMINATION_STATES, ITEMS, MATERIALS, PROFILES } from './data.js';
import { stableStringify } from './exports.js';
import { sha256Hex, utf8Bytes, utf8Text } from './sha256.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const REVERSE_ALPHABET = new Map([...ALPHABET].map((character, index) => [character, index]));
const AUDIT_ENTRY_IDS = new Set(SATURDAY_BIN_TEMPLATE.map((entry) => entry.id));

export function base64UrlEncode(text) {
  const bytes = utf8Bytes(text);
  let output = '';
  for (let index = 0; index < bytes.length; index += 3) {
    const first = bytes[index];
    const second = index + 1 < bytes.length ? bytes[index + 1] : 0;
    const third = index + 2 < bytes.length ? bytes[index + 2] : 0;
    const triplet = (first << 16) | (second << 8) | third;
    output += ALPHABET[(triplet >> 18) & 63];
    output += ALPHABET[(triplet >> 12) & 63];
    if (index + 1 < bytes.length) {
      output += ALPHABET[(triplet >> 6) & 63];
    }
    if (index + 2 < bytes.length) {
      output += ALPHABET[triplet & 63];
    }
  }
  return output;
}

export function base64UrlDecode(encoded) {
  if (typeof encoded !== 'string' || encoded.length % 4 === 1 || /[^A-Za-z0-9_-]/.test(encoded)) {
    throw new TypeError('Invalid base64url payload');
  }
  const bytes = [];
  let buffer = 0;
  let bitCount = 0;
  for (const character of encoded) {
    const value = REVERSE_ALPHABET.get(character);
    buffer = ((buffer << 6) | value) >>> 0;
    bitCount += 6;
    if (bitCount >= 8) {
      bitCount -= 8;
      bytes.push((buffer >>> bitCount) & 0xff);
      buffer &= (1 << bitCount) - 1;
    }
  }
  if (bitCount > 0 && buffer !== 0) {
    throw new TypeError('Non-canonical base64url payload');
  }
  return utf8Text(new Uint8Array(bytes));
}

function validId(records, id) {
  return typeof id === 'string' && records.some((record) => record.id === id);
}

export function normalizeBookmarkState(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new TypeError('Bookmark state must be an object');
  }
  if (input.version !== 1) {
    throw new TypeError('Bookmark state must use version 1');
  }
  if (!validId(PROFILES, input.profileId)) {
    throw new TypeError('Bookmark state has an unknown profile');
  }

  const output = {
    version: 1,
    profileId: input.profileId
  };

  if (input.inspector !== undefined) {
    const inspector = input.inspector;
    if (!inspector || typeof inspector !== 'object' || Array.isArray(inspector)) {
      throw new TypeError('Bookmark inspector state must be an object');
    }
    const itemId = inspector.itemId === undefined ? null : inspector.itemId;
    if (itemId !== null && !validId(ITEMS, itemId)) {
      throw new TypeError('Bookmark inspector state has an unknown item');
    }
    if (!validId(MATERIALS, inspector.material)) {
      throw new TypeError('Bookmark inspector state has an unknown material');
    }
    if (!validId(CONTAMINATION_STATES, inspector.state)) {
      throw new TypeError('Bookmark inspector state has an unknown contamination state');
    }
    output.inspector = {
      itemId,
      material: inspector.material,
      state: inspector.state,
      customName: typeof inspector.customName === 'string' ? inspector.customName.slice(0, 120) : ''
    };
  }

  if (input.audit !== undefined) {
    const audit = input.audit;
    if (!audit || typeof audit !== 'object' || Array.isArray(audit) || !Array.isArray(audit.fixed)) {
      throw new TypeError('Bookmark audit state must contain a fixed array');
    }
    if (!audit.fixed.every((entry) => typeof entry === 'string' && AUDIT_ENTRY_IDS.has(entry))) {
      throw new TypeError('Bookmark audit state has an unknown correction entry');
    }
    output.audit = {
      fixed: [...new Set(audit.fixed)].sort()
    };
  }

  return Object.freeze(output);
}

export function encodeBookmark(state) {
  const normalized = normalizeBookmarkState(state);
  const payload = stableStringify(normalized);
  const body = base64UrlEncode(payload);
  const checksum = sha256Hex(payload).slice(0, 16);
  return `ss=${body}.${checksum}`;
}

export function decodeBookmark(hashOrValue) {
  const withoutHash = String(hashOrValue || '').replace(/^#/, '');
  if (!withoutHash.startsWith('ss=')) {
    throw new TypeError('Bookmark must start with ss=');
  }
  const encoded = withoutHash.slice(3);
  const parts = encoded.split('.');
  if (parts.length !== 2 || !parts[0] || !/^[a-f0-9]{16}$/.test(parts[1])) {
    throw new TypeError('Bookmark has an invalid payload or checksum format');
  }
  const payload = base64UrlDecode(parts[0]);
  const expectedChecksum = sha256Hex(payload).slice(0, 16);
  if (expectedChecksum !== parts[1]) {
    throw new TypeError('Bookmark checksum mismatch');
  }
  return normalizeBookmarkState(JSON.parse(payload));
}

export function buildBookmarkUrl(baseUrl, state) {
  const cleanBase = String(baseUrl).split('#')[0];
  return `${cleanBase}#${encodeBookmark(state)}`;
}

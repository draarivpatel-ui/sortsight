import test from 'node:test';
import assert from 'node:assert/strict';

import { sha256Hex, utf8Bytes, utf8Text } from '../src/sha256.js';

const VECTORS = Object.freeze([
  ['', 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
  ['abc', 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'],
  ['The quick brown fox jumps over the lazy dog', 'd7a8fbb307d7809469ca9abcb0082e4f8d5651e46d3cdb762d02d0bf37c9e592'],
  ['a'.repeat(55), '9f4390f8d30c2dd92ec9f095b65e2b9ae9b0a925a5258e241c9f1e910f734318'],
  ['a'.repeat(56), 'b35439a4ac6f0948b6d6f9e3c6af0f5f590ce20f1bde7090ef7970686ec6738a'],
  ['a'.repeat(64), 'ffe054fe7ae0cb6dc65c3af9b61d5209f439851db43d0ba5997337df154668eb'],
  ['Recycling rules are local.', '3c326263f702c9ea78d3e101ef4e930eb191ce19b912344f9810e79dbdeb3322'],
  ['caf\u00e9', '850f7dc43910ff890f8879c0ed26fe697c93a067ad93a7d50f466a7028a9bf4e'],
  ['SortSight', 'a509b4091dfdf43f5826f2efb8f68777884159f93d1d7c286752dd98f22c39c3']
]);

test('SHA-256 matches published and independently generated vectors', () => {
  for (const [input, expected] of VECTORS) {
    assert.equal(sha256Hex(input), expected, `vector mismatch for ${JSON.stringify(input)}`);
  }
});

test('SHA-256 accepts byte input equivalent to UTF-8 text input', () => {
  const input = 'caf\u00e9';
  assert.equal(sha256Hex(utf8Bytes(input)), sha256Hex(input));
});

test('SHA-256 output is lowercase hexadecimal and 64 characters long', () => {
  const digest = sha256Hex('SortSight integrity');
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.equal(digest.length, 64);
});

test('SHA-256 is deterministic across repeated calls', () => {
  assert.equal(sha256Hex('deterministic'), sha256Hex('deterministic'));
});

test('SHA-256 has avalanche behavior for nearby inputs', () => {
  const first = sha256Hex('recycling');
  const second = sha256Hex('recyclinh');
  assert.notEqual(first, second);
  let differentCharacters = 0;
  for (let index = 0; index < first.length; index += 1) {
    if (first[index] !== second[index]) {
      differentCharacters += 1;
    }
  }
  assert.ok(differentCharacters > 20);
});

test('SHA-256 handles multi-block input', () => {
  const input = 'sortsight-'.repeat(1000);
  const digest = sha256Hex(input);
  assert.match(digest, /^[0-9a-f]{64}$/);
  assert.equal(digest, sha256Hex(input));
});


test('UTF-8 encoder produces exact bytes for ASCII BMP and astral input', () => {
  assert.deepEqual([...utf8Bytes('A')], [65]);
  assert.deepEqual([...utf8Bytes('caf\u00e9')], [99, 97, 102, 195, 169]);
  assert.deepEqual([...utf8Bytes('\uD840\uDC00')], [240, 160, 128, 128]);
});

test('UTF-8 decoder round-trips encoder output', () => {
  assert.equal(utf8Text(utf8Bytes('caf\u00e9')), 'caf\u00e9');
  assert.equal(utf8Text(utf8Bytes('\uD840\uDC00')), '\uD840\uDC00');
});

test('UTF-8 encoder replaces unpaired surrogates and decoder rejects malformed bytes', () => {
  assert.deepEqual([...utf8Bytes('\uD800')], [239, 191, 189]);
  assert.throws(() => utf8Text(new Uint8Array([0xc0, 0x80])), /Overlong UTF-8/);
  assert.throws(() => utf8Text(new Uint8Array([0xe2, 0x28, 0xa1])), /continuation byte/);
});

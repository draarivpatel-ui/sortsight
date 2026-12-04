import test from 'node:test';
import assert from 'node:assert/strict';

import { runSelfTests } from '../src/selftest.js';

test('in-page self-test battery passes every deterministic check', () => {
  const result = runSelfTests();
  assert.equal(result.total, 23);
  assert.equal(result.failed, 0);
  assert.equal(result.passed, result.total);
});

test('in-page self-test battery has unique stable check identifiers', () => {
  const result = runSelfTests();
  const ids = result.checks.map((check) => check.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(ids.includes('audit-initial-purity'));
  assert.ok(ids.includes('bookmark-tamper'));
  assert.ok(ids.includes('json-checksum'));
});

test('in-page self-test results expose user-readable names and details', () => {
  const result = runSelfTests();
  for (const check of result.checks) {
    assert.equal(typeof check.name, 'string');
    assert.ok(check.name.length > 5);
    assert.equal(typeof check.details, 'string');
  }
});

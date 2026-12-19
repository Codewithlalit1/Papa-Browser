const assert = require('node:assert/strict');
const test = require('node:test');
const { resolveAddress, websiteUrl } = require('../dist/main/address');

test('typed domains default to HTTPS and explicit HTTP is accepted', () => {
  assert.equal(resolveAddress('example.com'), 'https://example.com/');
  assert.equal(resolveAddress(' localhost:3000/path '), 'https://localhost:3000/path');
  assert.equal(resolveAddress('http://example.com/path'), 'http://example.com/path');
});

test('search queries round trip through encoded Google URLs', () => {
  const result = new URL(resolveAddress('tea & cake + café'));
  assert.equal(result.origin, 'https://www.google.com');
  assert.equal(result.searchParams.get('q'), 'tea & cake + café');
});

test('browser inputs allow only website schemes and reject URL credentials', () => {
  for (const address of ['', 'file:///C:/example', 'about:blank', 'https://name@example.com/', 'https://']) {
    assert.equal(resolveAddress(address), undefined, address);
  }
  assert.equal(websiteUrl('papa://app/'), undefined);
});

const assert = require('node:assert/strict');
const test = require('node:test');
const { secureMediaOrigin } = require('../dist/main/site-permissions');

test('site media requests require a matching top-level HTTPS origin', () => {
  assert.equal(secureMediaOrigin('https://example.com/a', 'https://example.com/b', true), 'https://example.com');
  assert.equal(secureMediaOrigin('https://example.com', 'https://files.example.com', true), undefined);
  assert.equal(secureMediaOrigin('https://example.com', 'https://example.com', false), undefined);
  assert.equal(secureMediaOrigin('http://example.com', 'http://example.com', true), undefined);
});

const assert = require('node:assert/strict');
const test = require('node:test');
const { resolveShellAsset } = require('../dist/main/shell-protocol');

test('the shell protocol serves the app root and bundled assets', () => {
  assert.equal(resolveShellAsset('papa://app/').file, 'index.html');
  assert.equal(resolveShellAsset('papa://app/assets/app-123.js').file, 'assets/app-123.js');
});

test('the shell protocol has no route to arbitrary origins or files', () => {
  for (const address of ['https://app/', 'papa://other/', 'papa://app/private.db', 'papa://app/assets/nested/app.js']) {
    assert.equal(resolveShellAsset(address), undefined, address);
  }
});

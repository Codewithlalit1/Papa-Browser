const assert = require('node:assert/strict');
const test = require('node:test');
const { browserWindowOptions } = require('../dist/main/window-options');

test('the browser shell starts sandboxed and context-isolated', () => {
  const { webPreferences } = browserWindowOptions(false);
  assert.equal(webPreferences.sandbox, true);
  assert.equal(webPreferences.contextIsolation, true);
  assert.equal(webPreferences.nodeIntegration, false);
});

test('only the smoke test creates a hidden browser window', () => {
  assert.equal(browserWindowOptions(false).show, true);
  assert.equal(browserWindowOptions(true).show, false);
});

const assert = require('node:assert/strict');
const test = require('node:test');
const { BrowserTabs } = require('../dist/main/browser-tabs');

test('creating a browser tab selects it without altering previous snapshots', () => {
  const reports = [];
  const tabs = new BrowserTabs((snapshot) => reports.push(snapshot));
  const original = tabs.snapshot();
  tabs.open();
  const updated = tabs.snapshot();
  assert.equal(original.tabs.length, 1);
  assert.equal(updated.tabs.length, 2);
  assert.notEqual(updated.activeId, original.activeId);
  assert.equal(updated.activeId, updated.tabs[1].id);
  assert.deepEqual(reports, [updated]);
});

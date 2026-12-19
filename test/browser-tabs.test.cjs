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

test('tab selection keeps tab order and ignores absent IDs', () => {
  const tabs = new BrowserTabs(() => {});
  const first = tabs.snapshot().activeId;
  tabs.open();
  const before = tabs.snapshot();
  tabs.select(first);
  tabs.select('absent');
  assert.deepEqual(tabs.snapshot().tabs, before.tabs);
  assert.equal(tabs.active, first);
});

test('reordering preserves the active tab and rejects invalid positions', () => {
  const tabs = new BrowserTabs(() => {});
  tabs.open();
  tabs.open();
  const before = tabs.snapshot();
  tabs.reorder(before.activeId, 0);
  tabs.reorder(before.activeId, Infinity);
  tabs.reorder(before.activeId, -1);
  const after = tabs.snapshot();
  assert.equal(after.activeId, before.activeId);
  assert.deepEqual(after.tabs, [before.tabs[2], before.tabs[0], before.tabs[1]]);
  assert.equal(after.revision, before.revision + 1);
});

test('closing selects the adjacent tab and reopening recreates the saved URL', () => {
  const tabs = new BrowserTabs(() => {});
  const first = tabs.active;
  tabs.open();
  const second = tabs.active;
  tabs.setLocation(second, 'https://example.com/', 'Example');
  assert.equal(tabs.close(second), true);
  assert.equal(tabs.active, first);
  assert.equal(tabs.snapshot().canReopen, true);
  const reopened = tabs.reopen();
  assert.equal(reopened.url, 'https://example.com/');
  assert.notEqual(reopened.id, second);
  assert.equal(tabs.active, reopened.id);
  tabs.close(reopened.id);
  tabs.close(first);
  assert.equal(tabs.snapshot().tabs.length, 1);
  assert.notEqual(tabs.active, first);
});

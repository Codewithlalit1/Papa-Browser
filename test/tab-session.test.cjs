const assert = require('node:assert/strict');
const test = require('node:test');
const { openBrowserDatabase } = require('../dist/main/database');
const { SettingsStore } = require('../dist/main/settings-store');
const { TabSession } = require('../dist/main/tab-session');
const { BrowserTabs } = require('../dist/main/browser-tabs');

test('the committed tab snapshot stores order, active ID and committed location', () => {
  const database = openBrowserDatabase(':memory:');
  try {
    const settings = new SettingsStore(database);
    const session = new TabSession(settings);
    const tabs = new BrowserTabs((snapshot) => session.save(snapshot));
    const first = tabs.active;
    tabs.open();
    const second = tabs.active;
    tabs.setLocation(second, 'https://example.com/', 'Example');
    tabs.reorder(second, 0);
    assert.deepEqual(JSON.parse(settings.get('browser.tabs')), {
      activeId: second,
      tabs: [{ id: second, url: 'https://example.com/', title: 'Example' }, { id: first, url: '', title: 'New tab' }],
    });
    tabs.close(second);
    assert.deepEqual(JSON.parse(settings.get('browser.tabs')).tabs.map(({ id }) => id), [first]);
  } finally {
    database.close();
  }
});

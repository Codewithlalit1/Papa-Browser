const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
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

test('a new process restores tabs and selection after an immediate process exit', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'papa-session-test-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const file = join(folder, 'browser.sqlite');
  const fixture = {
    activeId: 'two',
    tabs: [{ id: 'one', title: 'One', url: 'https://one.example/' }, { id: 'two', title: 'Two', url: 'https://two.example/' }],
  };
  execFileSync(process.execPath, ['-e', `
    const { openBrowserDatabase } = require('./dist/main/database');
    const { SettingsStore } = require('./dist/main/settings-store');
    const { TabSession } = require('./dist/main/tab-session');
    new TabSession(new SettingsStore(openBrowserDatabase(process.argv[1]))).save(JSON.parse(process.argv[2]));
    process.exit(0);
  `, file, JSON.stringify(fixture)]);
  const database = openBrowserDatabase(file);
  try {
    const session = new TabSession(new SettingsStore(database)).read();
    assert.deepEqual(session, fixture);
    const tabs = new BrowserTabs(() => {}, session);
    assert.equal(tabs.active, 'two');
    assert.deepEqual(tabs.snapshot().tabs.map(({ id }) => id), ['one', 'two']);
  } finally {
    database.close();
  }
});

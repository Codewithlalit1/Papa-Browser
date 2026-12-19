const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const test = require('node:test');
const { BrowserHistory } = require('../dist/main/browser-history');
const { openBrowserDatabase } = require('../dist/main/database');

test('history tracks committed main-frame visits, excluding reloads and failures', () => {
  const database = openBrowserDatabase(':memory:');
  try {
    const history = new BrowserHistory(database);
    const site = new EventEmitter();
    const first = 'https://example.com/';
    site.getTitle = () => 'Example';
    site.getURL = () => first;
    history.observe(site);
    site.emit('did-navigate', {}, first, 200);
    site.emit('did-navigate', {}, first, 200);
    site.emit('did-navigate', {}, 'https://failed.example/', 404);
    site.emit('did-navigate-in-page', {}, 'https://iframe.example/', false);
    site.emit('page-title-updated', {}, 'Example site');
    site.emit('did-navigate-in-page', {}, first + 'next', true);
    assert.deepEqual(history.list().map(({ url }) => url), [first + 'next', first]);
    assert.equal(history.list('example site')[0].title, 'Example site');
    history.remove(history.list()[0].id);
    assert.equal(history.list().length, 1);
    history.clear();
    assert.deepEqual(history.list(), []);
  } finally {
    database.close();
  }
});

const assert = require('node:assert/strict');
const test = require('node:test');
const { Bookmarks } = require('../dist/main/bookmarks');
const { openBrowserDatabase } = require('../dist/main/database');

test('bookmarks normalize URLs and reuse a single record per URL', () => {
  const database = openBrowserDatabase(':memory:');
  try {
    const bookmarks = new Bookmarks(database);
    assert.equal(bookmarks.toggle('https://EXAMPLE.com:443', 'Example'), true);
    assert.equal(bookmarks.has('https://example.com/'), true);
    assert.equal(bookmarks.toggle('https://example.com/', 'Ignored'), false);
    assert.deepEqual(bookmarks.list(), []);
    assert.equal(bookmarks.toggle('https://example.com/', 'Example'), true);
    bookmarks.edit('https://example.com/', 'https://example.com/guide', 'Guide');
    assert.deepEqual(bookmarks.list().map((bookmark) => ({ ...bookmark })), [
      { url: 'https://example.com/guide', title: 'Guide' },
    ]);
    assert.throws(() => bookmarks.toggle('file:///example', 'File'), /HTTPS/);
    assert.equal(bookmarks.remove('https://example.com/guide'), true);
  } finally {
    database.close();
  }
});

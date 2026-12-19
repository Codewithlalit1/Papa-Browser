const assert = require('node:assert/strict');
const test = require('node:test');
const { DownloadStore } = require('../dist/main/download-store');
const { openBrowserDatabase } = require('../dist/main/database');

test('restart preserves finished downloads and marks active ones interrupted', () => {
  const database = openBrowserDatabase(':memory:');
  try {
    const store = new DownloadStore(database);
    const entry = { id: 'complete', name: 'asset.txt', path: 'C:/Downloads/asset.txt', received: 64, total: 64,
      status: 'completed', startedAt: 1 };
    store.save(entry);
    store.save({ ...entry, id: 'active', startedAt: 2, received: 16, status: 'progressing' });
    assert.deepEqual(store.restore().map((row) => ({ ...row })), [
      entry, { ...entry, id: 'active', startedAt: 2, received: 16, status: 'interrupted' },
    ]);
  } finally {
    database.close();
  }
});

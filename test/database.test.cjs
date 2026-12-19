const assert = require('node:assert/strict');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const test = require('node:test');
const { openBrowserDatabase, migrateDatabase } = require('../dist/main/database');

test('SQLite initializes and reopens existing app data', async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'papa-database-test-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  const file = join(folder, 'browser.sqlite');
  let database = openBrowserDatabase(file);
  try {
    database.prepare('INSERT INTO settings VALUES (?, ?)').run('example', 'persisted');
    database.close();
    database = openBrowserDatabase(file);
    assert.equal(database.prepare('SELECT value FROM settings WHERE key = ?').get('example').value, 'persisted');
  } finally {
    if (database.isOpen) database.close();
  }
});

test('failed SQLite migrations roll back all schema changes', () => {
  const database = openBrowserDatabase(':memory:');
  try {
    const oldVersion = database.prepare('PRAGMA user_version').get().user_version;
    assert.throws(() => migrateDatabase(database, [
      ...Array(oldVersion).fill(''),
      'CREATE TABLE migration_fixture (name TEXT);',
      'INSERT INTO absent_table VALUES (1);',
    ]));
    assert.equal(database.prepare('PRAGMA user_version').get().user_version, oldVersion);
    assert.equal(database.prepare('SELECT name FROM sqlite_schema WHERE name = ?').get('migration_fixture'), undefined);
  } finally {
    database.close();
  }
});

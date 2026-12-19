import { DatabaseSync } from 'node:sqlite';

const migrations = [
  `CREATE TABLE settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  ) STRICT;`,
  `CREATE TABLE visits (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    url TEXT NOT NULL,
    title TEXT NOT NULL,
    visited_at INTEGER NOT NULL
  ) STRICT;`,
  `CREATE TABLE bookmarks (
    url TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    created_at INTEGER NOT NULL
  ) STRICT;`,
  `CREATE TABLE downloads (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    path TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('progressing', 'completed', 'cancelled', 'interrupted')),
    received INTEGER NOT NULL,
    total INTEGER NOT NULL,
    started_at INTEGER NOT NULL
  ) STRICT;
  CREATE INDEX downloads_date ON downloads(started_at);`,
  `CREATE TABLE provider_keys (
    provider TEXT PRIMARY KEY CHECK(provider IN ('openai', 'gemini')),
    encrypted BLOB NOT NULL
  ) STRICT;`,
  `CREATE TABLE conversations (
    id TEXT PRIMARY KEY,
    provider TEXT NOT NULL CHECK(provider IN ('openai', 'gemini')),
    title TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  ) STRICT;
  CREATE TABLE messages (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
    status TEXT NOT NULL CHECK(status IN ('complete', 'streaming', 'cancelled', 'failed', 'interrupted')),
    text TEXT NOT NULL,
    error TEXT,
    has_image INTEGER NOT NULL DEFAULT 0 CHECK(has_image IN (0, 1))
  ) STRICT;
  CREATE INDEX messages_conversation ON messages(conversation_id);`,
];

export function migrateDatabase(database: DatabaseSync, versions: readonly string[] = migrations): void {
  const row = database.prepare('PRAGMA user_version').get();
  const previousVersion = Number(row?.user_version ?? 0);
  if (previousVersion > versions.length) throw new Error('This data was created by a newer Papa Browser version.');
  if (previousVersion === versions.length) return;

  database.exec('BEGIN IMMEDIATE');
  try {
    for (const sql of versions.slice(previousVersion)) database.exec(sql);
    database.exec(`PRAGMA user_version = ${versions.length}; COMMIT;`);
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function openBrowserDatabase(path: string): DatabaseSync {
  const database = new DatabaseSync(path, { enableForeignKeyConstraints: true, allowExtension: false });
  try {
    database.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;');
    migrateDatabase(database);
    return database;
  } catch (error) {
    database.close();
    throw error;
  }
}

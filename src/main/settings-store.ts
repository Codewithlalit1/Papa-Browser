import type { DatabaseSync } from 'node:sqlite';

export class SettingsStore {
  constructor(private readonly database: DatabaseSync) {}

  get(key: string): string | undefined {
    const value = this.database.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value;
    return typeof value === 'string' ? value : undefined;
  }

  set(key: string, value: string): void {
    this.database.prepare(`
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `).run(key, value);
  }
}

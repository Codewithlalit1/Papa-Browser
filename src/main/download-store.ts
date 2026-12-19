import type { DatabaseSync } from 'node:sqlite';
import type { DownloadEntry } from '../shared/library';

export class DownloadStore {
  constructor(private readonly database: DatabaseSync) {}

  restore(): DownloadEntry[] {
    this.database.exec("UPDATE downloads SET status = 'interrupted' WHERE status = 'progressing'");
    return this.database.prepare(`
      SELECT id, name, path, status, received, total, started_at AS startedAt
      FROM downloads ORDER BY started_at, rowid
    `).all() as DownloadEntry[];
  }

  save(entry: DownloadEntry): void {
    this.database.prepare(`
      INSERT INTO downloads (id, name, path, status, received, total, started_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        path = excluded.path, status = excluded.status, received = excluded.received, total = excluded.total
    `).run(entry.id, entry.name, entry.path, entry.status, entry.received, entry.total, entry.startedAt);
  }
}

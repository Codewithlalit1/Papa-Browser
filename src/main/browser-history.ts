import type { WebContents } from 'electron';
import type { DatabaseSync } from 'node:sqlite';
import type { HistoryEntry } from '../shared/library';
import { websiteUrl } from './address';

export class BrowserHistory {
  constructor(private readonly database: DatabaseSync) {}

  record(address: string, title: string): number | undefined {
    const url = websiteUrl(address);
    if (!url) return;
    const row = this.database.prepare('INSERT INTO visits (url, title, visited_at) VALUES (?, ?, ?)')
      .run(url.href, title || url.hostname, Date.now());
    return Number(row.lastInsertRowid);
  }

  list(query = '', offset = 0): HistoryEntry[] {
    return this.database.prepare(`
      SELECT id, url, title, visited_at AS visitedAt FROM visits
      WHERE instr(lower(url), lower(?)) > 0 OR instr(lower(title), lower(?)) > 0
      ORDER BY id DESC LIMIT 100 OFFSET ?
    `).all(query, query, offset) as HistoryEntry[];
  }

  remove(id: number): void {
    this.database.prepare('DELETE FROM visits WHERE id = ?').run(id);
  }

  clear(): void {
    this.database.exec('DELETE FROM visits');
  }

  observe(contents: WebContents): void {
    let previous = '';
    let rowId: number | undefined;
    const visit = (url: string) => {
      if (!websiteUrl(url) || url === previous) return;
      rowId = this.record(url, contents.getTitle());
      previous = url;
    };
    contents.on('did-navigate', (_event, url, status) => {
      if (status < 400) visit(url);
    });
    contents.on('did-navigate-in-page', (_event, url, mainFrame) => { if (mainFrame) visit(url); });
    contents.on('page-title-updated', (_event, title) => {
      if (rowId !== undefined && title && contents.getURL() === previous) {
        this.database.prepare('UPDATE visits SET title = ? WHERE id = ?').run(title, rowId);
      }
    });
  }
}

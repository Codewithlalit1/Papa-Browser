import type { DatabaseSync } from 'node:sqlite';
import type { Bookmark } from '../shared/library';
import { websiteUrl } from './address';

export class Bookmarks {
  constructor(private readonly database: DatabaseSync) {}

  list(): Bookmark[] {
    return this.database.prepare('SELECT url, title FROM bookmarks ORDER BY created_at DESC, title').all() as Bookmark[];
  }

  has(address: string): boolean {
    const url = websiteUrl(address);
    return Boolean(url && this.database.prepare('SELECT url FROM bookmarks WHERE url = ?').get(url.href));
  }

  toggle(address: string, title: string): boolean {
    const url = websiteUrl(address);
    if (!url) throw new Error('Enter an HTTP or HTTPS bookmark URL.');
    if (this.remove(url.href)) return false;
    this.database.prepare('INSERT INTO bookmarks (url, title, created_at) VALUES (?, ?, ?)')
      .run(url.href, title.trim().slice(0, 512) || url.hostname, Date.now());
    return true;
  }

  edit(previous: string, address: string, title: string): void {
    const url = websiteUrl(address);
    if (!url) throw new Error('Enter an HTTP or HTTPS bookmark URL.');
    if (previous !== url.href && this.has(url.href)) throw new Error('This website is already bookmarked.');
    this.database.prepare('UPDATE bookmarks SET url = ?, title = ? WHERE url = ?')
      .run(url.href, title.trim().slice(0, 512) || url.hostname, previous);
  }

  remove(address: string): boolean {
    const url = websiteUrl(address);
    if (!url) return false;
    return Number(this.database.prepare('DELETE FROM bookmarks WHERE url = ?').run(url.href).changes) > 0;
  }
}

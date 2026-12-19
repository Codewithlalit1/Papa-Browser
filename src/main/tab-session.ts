import type { BrowserSnapshot, BrowserTab } from '../shared/shell-api';
import { websiteUrl } from './address';
import type { SettingsStore } from './settings-store';

export type SavedTab = Pick<BrowserTab, 'id' | 'url' | 'title'>;
export type SavedSession = { tabs: SavedTab[]; activeId: string };
const KEY = 'browser.tabs';

function decodeSession(value: string | undefined): SavedSession | undefined {
  if (!value) return;
  let parsed: unknown;
  try { parsed = JSON.parse(value); } catch { return; }
  if (typeof parsed !== 'object' || parsed === null || !('tabs' in parsed) || !Array.isArray(parsed.tabs)) return;
  const tabs: SavedTab[] = [];
  const ids = new Set<string>();
  for (const item of parsed.tabs as unknown[]) {
    if (typeof item !== 'object' || item === null || !('id' in item) || typeof item.id !== 'string'
      || !item.id || item.id.length > 64 || ids.has(item.id)) continue;
    if (!('title' in item) || typeof item.title !== 'string' || !('url' in item) || typeof item.url !== 'string') continue;
    ids.add(item.id);
    tabs.push({ id: item.id, title: item.title, url: websiteUrl(item.url)?.href ?? '' });
  }
  const first = tabs[0];
  if (!first) return;
  const stored = 'activeId' in parsed ? parsed.activeId : undefined;
  return { tabs, activeId: typeof stored === 'string' && ids.has(stored) ? stored : first.id };
}

export class TabSession {
  private last: string | undefined;

  constructor(private readonly settings: SettingsStore) {
    this.last = settings.get(KEY);
  }

  read(): SavedSession | undefined {
    return decodeSession(this.settings.get(KEY));
  }

  save(snapshot: BrowserSnapshot): void {
    const value: SavedSession = {
      tabs: snapshot.tabs.map(({ id, title, url }) => ({ id, title, url: websiteUrl(url)?.href ?? '' })),
      activeId: snapshot.activeId,
    };
    const serialized = JSON.stringify(value);
    if (serialized !== this.last) {
      this.settings.set(KEY, serialized);
      this.last = serialized;
    }
  }
}

import type { BrowserSnapshot, BrowserTab } from '../shared/shell-api';
import { websiteUrl } from './address';
import type { SettingsStore } from './settings-store';

export type SavedTab = Pick<BrowserTab, 'id' | 'url' | 'title'>;
export type SavedSession = { tabs: SavedTab[]; activeId: string };
const KEY = 'browser.tabs';

export class TabSession {
  private last: string | undefined;

  constructor(private readonly settings: SettingsStore) {
    this.last = settings.get(KEY);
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

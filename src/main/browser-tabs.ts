import { randomUUID } from 'node:crypto';
import type { BrowserSnapshot, BrowserTab, NavigationState } from '../shared/shell-api';
import type { SavedSession } from './tab-session';

function makeTab(): BrowserTab {
  return { id: randomUUID(), title: 'New tab', url: '', canGoBack: false, canGoForward: false, loading: false };
}

export class BrowserTabs {
  private readonly tabs: BrowserTab[];
  private activeId: string;
  private revision = 0;
  private readonly closed: Pick<BrowserTab, 'url' | 'title'>[] = [];

  constructor(private readonly onChange: (snapshot: BrowserSnapshot) => void, saved?: SavedSession) {
    this.tabs = saved?.tabs.length ? saved.tabs.map((tab) => ({ ...makeTab(), ...tab })) : [makeTab()];
    this.activeId = saved?.activeId ?? this.tabs[0]!.id;
  }

  snapshot(): BrowserSnapshot {
    return {
      tabs: this.tabs.map((tab) => ({ ...tab })), activeId: this.activeId, revision: this.revision,
      canReopen: this.closed.length > 0,
    };
  }

  open(activate = true): string {
    const tab = makeTab();
    this.tabs.push(tab);
    if (activate) this.activeId = tab.id;
    this.changed();
    return tab.id;
  }

  get active(): string {
    return this.activeId;
  }

  select(id: string): void {
    if (id === this.activeId || !this.tabs.some((tab) => tab.id === id)) return;
    this.activeId = id;
    this.changed();
  }

  reorder(id: string, destination: number): void {
    const source = this.tabs.findIndex((tab) => tab.id === id);
    if (source < 0 || !Number.isInteger(destination) || destination < 0 || destination >= this.tabs.length
      || source === destination) return;
    const [tab] = this.tabs.splice(source, 1);
    if (!tab) return;
    this.tabs.splice(destination, 0, tab);
    this.changed();
  }

  close(id: string): boolean {
    const index = this.tabs.findIndex((tab) => tab.id === id);
    if (index < 0) return false;
    const removed = this.tabs.splice(index, 1)[0];
    if (!removed) return false;
    this.closed.push({ url: removed.url, title: removed.title });
    if (this.closed.length > 20) this.closed.shift();
    if (!this.tabs.length) this.tabs.push(makeTab());
    if (this.activeId === id) this.activeId = this.tabs[Math.min(index, this.tabs.length - 1)]!.id;
    this.changed();
    return true;
  }

  reopen(): BrowserTab | undefined {
    const previous = this.closed.pop();
    if (!previous) return;
    const tab = { ...makeTab(), ...previous };
    this.tabs.push(tab);
    this.activeId = tab.id;
    this.changed();
    return { ...tab };
  }

  setLocation(id: string, url: string, title: string): void {
    const tab = this.tabs.find((item) => item.id === id);
    if (!tab || !url) return;
    tab.url = url;
    tab.title = title || new URL(url).hostname || 'New tab';
    this.changed();
  }

  setNavigationState(id: string, state: NavigationState): void {
    const tab = this.tabs.find((item) => item.id === id);
    if (!tab) return;
    Object.assign(tab, state);
    this.changed();
  }

  setPageError(id: string, error?: string): void {
    const tab = this.tabs.find((item) => item.id === id);
    if (!tab || tab.error === error) return;
    tab.error = error;
    this.changed();
  }

  private changed(): void {
    this.revision++;
    this.onChange(this.snapshot());
  }
}

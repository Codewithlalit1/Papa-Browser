import { randomUUID } from 'node:crypto';
import type { BrowserSnapshot, BrowserTab, NavigationState } from '../shared/shell-api';

function makeTab(): BrowserTab {
  return { id: randomUUID(), title: 'New tab', url: '', canGoBack: false, canGoForward: false, loading: false };
}

export class BrowserTabs {
  private readonly tabs = [makeTab()];
  private activeId = this.tabs[0]!.id;
  private revision = 0;

  constructor(private readonly onChange: (snapshot: BrowserSnapshot) => void) {}

  snapshot(): BrowserSnapshot {
    return { tabs: this.tabs.map((tab) => ({ ...tab })), activeId: this.activeId, revision: this.revision };
  }

  open(): void {
    const tab = makeTab();
    this.tabs.push(tab);
    this.activeId = tab.id;
    this.changed();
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

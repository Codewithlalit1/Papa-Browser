import { randomUUID } from 'node:crypto';
import type { BrowserSnapshot, BrowserTab } from '../shared/shell-api';

function makeTab(): BrowserTab {
  return { id: randomUUID(), title: 'New tab', url: '' };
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

  private changed(): void {
    this.revision++;
    this.onChange(this.snapshot());
  }
}

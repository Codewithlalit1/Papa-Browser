import type { ShortcutAction, ShortcutMap, ShortcutResult } from './shortcuts';
import type { Bookmark, HistoryEntry } from './library';

export type PageBounds = { x: number; y: number; width: number; height: number };
export type NavigationState = { canGoBack: boolean; canGoForward: boolean; loading: boolean };
export type NavigationAction = 'back' | 'forward' | 'reload' | 'stop' | 'retry';
export type BrowserTab = NavigationState & { id: string; title: string; url: string; error?: string };
export type BrowserSnapshot = { tabs: BrowserTab[]; activeId: string; revision: number; canReopen: boolean };

export type ShellApi = {
  appVersion(): Promise<string>;
  setPageBounds(bounds: PageBounds): Promise<void>;
  getTabs(): Promise<BrowserSnapshot>;
  openTab(): Promise<void>;
  selectTab(id: string): Promise<void>;
  reorderTab(id: string, destination: number): Promise<void>;
  closeTab(id: string): Promise<void>;
  reopenTab(): Promise<void>;
  openInDefaultBrowser(): Promise<void>;
  setPageVisible(visible: boolean): Promise<void>;
  clearSiteData(): Promise<void>;
  history(query: string, offset: number): Promise<HistoryEntry[]>;
  removeVisit(id: number): Promise<void>;
  clearHistory(): Promise<void>;
  getBookmarks(): Promise<Bookmark[]>;
  isBookmarked(url: string): Promise<boolean>;
  toggleBookmark(): Promise<boolean>;
  editBookmark(previous: string, url: string, title: string): Promise<string | undefined>;
  removeBookmark(url: string): Promise<void>;
  onShortcut(listener: (action: ShortcutAction) => void): () => void;
  getShortcuts(): Promise<ShortcutMap>;
  saveShortcuts(shortcuts: ShortcutMap): Promise<ShortcutResult>;
  resetShortcuts(): Promise<ShortcutResult>;
  navigate(input: string): Promise<string | undefined>;
  navigation(action: NavigationAction): Promise<void>;
  onTabsChanged(listener: (snapshot: BrowserSnapshot) => void): () => void;
};

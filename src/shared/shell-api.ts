export type PageBounds = { x: number; y: number; width: number; height: number };
export type BrowserTab = { id: string; title: string; url: string };
export type BrowserSnapshot = { tabs: BrowserTab[]; activeId: string; revision: number };

export type ShellApi = {
  appVersion(): Promise<string>;
  setPageBounds(bounds: PageBounds): Promise<void>;
  getTabs(): Promise<BrowserSnapshot>;
  openTab(): Promise<void>;
  navigate(input: string): Promise<string | undefined>;
  onTabsChanged(listener: (snapshot: BrowserSnapshot) => void): () => void;
};

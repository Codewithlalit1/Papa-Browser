export type PageBounds = { x: number; y: number; width: number; height: number };

export type ShellApi = {
  appVersion(): Promise<string>;
  setPageBounds(bounds: PageBounds): Promise<void>;
};

import type { BrowserWindowConstructorOptions, Session, WebContents, WebContentsView } from 'electron';
import { createBrowsingView, guestPreferences } from './browsing-profile';
import type { PageSurface } from './page-surface';
import { websiteUrl } from './address';
import type { NavigationAction, NavigationState } from '../shared/shell-api';
import type { CaptureSource } from './page-capture';

export class TabPages {
  private readonly pages = new Map<string, WebContentsView>();
  private readonly failedAddresses = new Map<string, string>();
  private readonly documentRevisions = new Map<string, number>();

  constructor(
    private readonly profile: Session,
    private readonly surface: PageSurface,
    private readonly onLocation: (id: string, url: string, title: string) => void,
    private readonly onNavigation: (id: string, state: NavigationState) => void,
    private readonly onError: (id: string, error?: string) => void,
    private readonly onOpenTab: (activate: boolean) => string,
    private readonly onClosedTab: (id: string) => void,
    private readonly onCreatePage: (contents: WebContents) => void,
  ) {}

  show(id?: string): void {
    this.surface.setView(id ? this.pages.get(id) : undefined);
  }

  get(id: string): WebContentsView | undefined {
    return this.pages.get(id);
  }

  owns(contents: WebContents): boolean {
    return [...this.pages.values()].some((page) => page.webContents === contents);
  }

  captureSource(id: string): CaptureSource | undefined {
    const view = this.pages.get(id);
    if (view && !view.webContents.isDestroyed() && this.surface.presents(view) && websiteUrl(view.webContents.getURL())) {
      return { contents: view.webContents, revision: this.documentRevisions.get(id) ?? 0 };
    }
  }

  scrollPage(id: string, keyCode: 'PageUp' | 'PageDown'): void {
    const view = this.pages.get(id);
    if (!view || view.webContents.isDestroyed() || !this.surface.presents(view)) return;
    const contents = view.webContents;
    contents.focus();
    contents.sendInputEvent({ type: 'keyDown', keyCode });
    contents.sendInputEvent({ type: 'keyUp', keyCode });
  }

  async navigate(id: string, address: string): Promise<void> {
    const page = this.get(id) ?? this.create(id);
    this.show(id);
    await page.webContents.loadURL(address).catch(() => {
      // Chromium reports the main-frame failure through did-fail-load.
    });
  }

  control(id: string, action: NavigationAction): void {
    const contents = this.get(id)?.webContents;
    if (!contents || contents.isDestroyed()) return;
    const history = contents.navigationHistory;
    switch (action) {
      case 'back': if (history.canGoBack()) history.goBack(); break;
      case 'forward': if (history.canGoForward()) history.goForward(); break;
      case 'reload': contents.reload(); break;
      case 'stop': contents.stop(); break;
      case 'retry': {
        const last = this.failedAddresses.get(id) ?? contents.getURL();
        if (websiteUrl(last)) void this.navigate(id, last);
        break;
      }
    }
  }

  dispose(): void {
    this.surface.setView();
    for (const id of [...this.pages.keys()]) this.close(id);
  }

  close(id: string): void {
    const page = this.get(id);
    this.pages.delete(id);
    this.failedAddresses.delete(id);
    this.documentRevisions.delete(id);
    if (page && !page.webContents.isDestroyed()) page.webContents.close();
  }

  private create(id: string, popup?: BrowserWindowConstructorOptions): WebContentsView {
    const page = createBrowsingView(this.profile, popup);
    const contents = page.webContents;
    this.onCreatePage(contents);
    this.pages.set(id, page);
    contents.setWindowOpenHandler((details) => {
      if (details.url !== 'about:blank' && !websiteUrl(details.url)) return { action: 'deny' };
      const activate = details.disposition !== 'background-tab';
      return {
        action: 'allow',
        outlivesOpener: true,
        overrideBrowserWindowOptions: { webPreferences: guestPreferences(this.profile) },
        createWindow: (options) => {
          const newId = this.onOpenTab(activate);
          const child = this.create(newId, options);
          if (activate) this.show(newId);
          return child.webContents;
        },
      };
    });
    contents.once('destroyed', () => {
      if (!this.pages.delete(id)) return;
      this.failedAddresses.delete(id);
      this.documentRevisions.delete(id);
      this.onClosedTab(id);
    });
    const navigation = () => this.onNavigation(id, {
      loading: contents.isLoadingMainFrame(),
      canGoBack: contents.navigationHistory.canGoBack(),
      canGoForward: contents.navigationHistory.canGoForward(),
    });
    const report = () => {
      const url = contents.getURL();
      if (websiteUrl(url)) this.onLocation(id, url, contents.getTitle());
      navigation();
    };
    contents.on('did-navigate', report);
    contents.on('did-navigate-in-page', (_event, _url, mainFrame) => { if (mainFrame) report(); });
    contents.on('page-title-updated', report);
    contents.on('did-start-loading', navigation);
    contents.on('did-stop-loading', navigation);
    contents.on('did-start-navigation', (details) => {
      if (details.isMainFrame) this.documentRevisions.set(id, (this.documentRevisions.get(id) ?? 0) + 1);
      if (details.isMainFrame && !details.isSameDocument) {
        this.failedAddresses.delete(id);
        this.onError(id);
      }
    });
    contents.on('did-fail-load', (_event, code, _description, url, mainFrame) => {
      if (!mainFrame || code === -3) return;
      this.failedAddresses.set(id, url);
      this.onError(id, 'The site could not be reached. Check the address and try again.');
    });
    contents.on('render-process-gone', () => {
      this.onError(id, 'The page stopped responding.');
    });
    contents.on('will-navigate', (event, url) => { if (!websiteUrl(url)) event.preventDefault(); });
    contents.on('will-redirect', (event, url) => { if (!websiteUrl(url)) event.preventDefault(); });
    return page;
  }
}

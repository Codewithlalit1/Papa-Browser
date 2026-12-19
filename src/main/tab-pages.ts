import type { Session, WebContentsView } from 'electron';
import { createBrowsingView } from './browsing-profile';
import type { PageSurface } from './page-surface';
import { websiteUrl } from './address';
import type { NavigationAction, NavigationState } from '../shared/shell-api';

export class TabPages {
  private readonly pages = new Map<string, WebContentsView>();

  constructor(
    private readonly profile: Session,
    private readonly surface: PageSurface,
    private readonly onLocation: (id: string, url: string, title: string) => void,
    private readonly onNavigation: (id: string, state: NavigationState) => void,
  ) {}

  show(id: string): void {
    this.surface.setView(this.pages.get(id));
  }

  get(id: string): WebContentsView | undefined {
    return this.pages.get(id);
  }

  async navigate(id: string, address: string): Promise<void> {
    const page = this.get(id) ?? this.create(id);
    this.show(id);
    await page.webContents.loadURL(address);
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
    }
  }

  dispose(): void {
    this.surface.setView();
    for (const page of this.pages.values()) page.webContents.close();
    this.pages.clear();
  }

  private create(id: string): WebContentsView {
    const page = createBrowsingView(this.profile);
    const contents = page.webContents;
    this.pages.set(id, page);
    const navigation = () => this.onNavigation(id, {
      loading: contents.isLoadingMainFrame(),
      canGoBack: contents.navigationHistory.canGoBack(),
      canGoForward: contents.navigationHistory.canGoForward(),
    });
    const report = () => {
      this.onLocation(id, contents.getURL(), contents.getTitle());
      navigation();
    };
    contents.on('did-navigate', report);
    contents.on('did-navigate-in-page', (_event, _url, mainFrame) => { if (mainFrame) report(); });
    contents.on('page-title-updated', report);
    contents.on('did-start-loading', navigation);
    contents.on('did-stop-loading', navigation);
    contents.on('will-navigate', (event, url) => { if (!websiteUrl(url)) event.preventDefault(); });
    contents.on('will-redirect', (event, url) => { if (!websiteUrl(url)) event.preventDefault(); });
    return page;
  }
}

import type { Session, WebContentsView } from 'electron';
import { createBrowsingView } from './browsing-profile';
import type { PageSurface } from './page-surface';
import { websiteUrl } from './address';

export class TabPages {
  private readonly pages = new Map<string, WebContentsView>();

  constructor(
    private readonly profile: Session,
    private readonly surface: PageSurface,
    private readonly onLocation: (id: string, url: string, title: string) => void,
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

  dispose(): void {
    this.surface.setView();
    for (const page of this.pages.values()) page.webContents.close();
    this.pages.clear();
  }

  private create(id: string): WebContentsView {
    const page = createBrowsingView(this.profile);
    const contents = page.webContents;
    this.pages.set(id, page);
    const report = () => this.onLocation(id, contents.getURL(), contents.getTitle());
    contents.on('did-navigate', report);
    contents.on('did-navigate-in-page', (_event, _url, mainFrame) => { if (mainFrame) report(); });
    contents.on('page-title-updated', report);
    contents.on('will-navigate', (event, url) => { if (!websiteUrl(url)) event.preventDefault(); });
    contents.on('will-redirect', (event, url) => { if (!websiteUrl(url)) event.preventDefault(); });
    return page;
  }
}

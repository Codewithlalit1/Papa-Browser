import type { BrowserWindow, WebContentsView } from 'electron';
import type { PageBounds } from '../shared/shell-api';

export function isPageBounds(value: unknown): value is PageBounds {
  if (typeof value !== 'object' || value === null) return false;
  const bounds = value as Partial<PageBounds>;
  return [bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite)
    && Number(bounds.width) >= 0 && Number(bounds.height) >= 0;
}

export function clampPageBounds(bounds: PageBounds, width: number, height: number): PageBounds {
  const x = Math.min(width, Math.max(0, Math.round(bounds.x)));
  const y = Math.min(height, Math.max(0, Math.round(bounds.y)));
  const right = Math.max(x, Math.min(width, Math.round(bounds.x + bounds.width)));
  const bottom = Math.max(y, Math.min(height, Math.round(bounds.y + bounds.height)));
  return { x, y, width: right - x, height: bottom - y };
}

export class PageSurface {
  private view: WebContentsView | undefined;
  private visible = true;
  private bounds: PageBounds = { x: 0, y: 0, width: 0, height: 0 };

  constructor(private readonly window: BrowserWindow) {
    window.on('resize', () => this.layout());
  }

  setView(view?: WebContentsView): void {
    if (view === this.view) return;
    if (this.view) this.window.contentView.removeChildView(this.view);
    this.view = view;
    this.layout();
    if (view) {
      view.setVisible(this.visible);
      this.window.contentView.addChildView(view);
    }
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.view?.setVisible(visible);
  }

  presents(view: WebContentsView): boolean {
    return this.visible && this.view === view && !this.window.isMinimized();
  }

  setBounds(bounds: PageBounds): void {
    this.bounds = bounds;
    this.layout();
  }

  private layout(): void {
    if (this.window.isDestroyed()) return;
    const [width, height] = this.window.getContentSize();
    if (width !== undefined && height !== undefined) {
      this.view?.setBounds(clampPageBounds(this.bounds, width, height));
    }
  }
}

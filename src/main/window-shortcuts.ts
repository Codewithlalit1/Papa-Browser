import { globalShortcut, screen, type BrowserWindow } from 'electron';
import type { ShortcutAction } from '../shared/shortcuts';

const visibilityAccelerator = 'Ctrl+\\';

export function revealBrowserWindow(window: BrowserWindow): void {
  if (window.isDestroyed()) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

export function toggleBrowserVisibility(window: BrowserWindow): void {
  if (window.isDestroyed()) return;
  if (window.isVisible() && !window.isMinimized()) window.hide();
  else revealBrowserWindow(window);
}

export function registerVisibilityShortcut(window: BrowserWindow): boolean {
  if (!globalShortcut.register(visibilityAccelerator, () => toggleBrowserVisibility(window))) return false;
  window.once('closed', () => globalShortcut.unregister(visibilityAccelerator));
  return true;
}

const step = 32;
const movement = {
  'move-window-left': [-step, 0],
  'move-window-right': [step, 0],
  'move-window-up': [0, -step],
  'move-window-down': [0, step],
} as const;

export function moveWindowShortcut(window: BrowserWindow, action: ShortcutAction): boolean {
  if (!Object.hasOwn(movement, action)) return false;
  if (window.isMaximized() || window.isFullScreen()) return true;
  const [dx, dy] = movement[action as keyof typeof movement];
  const bounds = window.getBounds();
  const x = bounds.x + dx;
  const y = bounds.y + dy;
  const displays = screen.getAllDisplays();
  // Keep the title bar reachable even when the window straddles monitors.
  const reachable = displays.some(({ workArea }) =>
    y >= workArea.y && y + 32 <= workArea.y + workArea.height
    && x + 96 <= workArea.x + workArea.width && x + bounds.width - 96 >= workArea.x);
  if (reachable) window.setPosition(x, y);
  return true;
}

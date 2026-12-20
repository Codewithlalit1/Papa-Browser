import type { BrowserWindow } from 'electron';
import { DEFAULT_APPEARANCE, isAppearance, type Appearance } from '../shared/appearance';
import type { SettingsStore } from './settings-store';
import type { ShellHandler } from './shell-ipc';

export function registerAppearance(window: BrowserWindow, settings: SettingsStore, handle: ShellHandler): void {
  let appearance = DEFAULT_APPEARANCE;
  const stored = settings.get('browser.appearance');
  if (stored) {
    try {
      const value: unknown = JSON.parse(stored);
      if (isAppearance(value)) appearance = value;
    } catch { console.warn('Unable to read saved appearance.'); }
  }
  window.setOpacity(appearance.opacity / 100);
  handle('papa:appearance', 0, () => appearance);
  handle('papa:save-appearance', 1, (value) => {
    if (!isAppearance(value)) throw new Error('Invalid appearance settings.');
    const next: Appearance = { theme: value.theme, opacity: value.opacity, responseFontSize: value.responseFontSize };
    settings.set('browser.appearance', JSON.stringify(next));
    window.setOpacity(next.opacity / 100);
    appearance = next;
    return next;
  });
}

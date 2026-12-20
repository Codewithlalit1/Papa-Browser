import type { BrowserWindow } from 'electron';
import { DEFAULT_APPEARANCE, isAppearance, MAX_OPACITY, MIN_OPACITY, type Appearance } from '../shared/appearance';
import type { ShortcutAction } from '../shared/shortcuts';
import type { SettingsStore } from './settings-store';

export function createAppearanceSettings(window: BrowserWindow, settings: SettingsStore) {
  let appearance = DEFAULT_APPEARANCE;
  const stored = settings.get('browser.appearance');
  if (stored) {
    try {
      const value: unknown = JSON.parse(stored);
      if (isAppearance(value)) appearance = value;
    } catch { console.warn('Unable to read saved appearance.'); }
  }
  window.setOpacity(appearance.opacity / 100);
  function save(value: unknown): Appearance {
    if (!isAppearance(value)) throw new Error('Invalid appearance settings.');
    const next: Appearance = { theme: value.theme, opacity: value.opacity, responseFontSize: value.responseFontSize };
    settings.set('browser.appearance', JSON.stringify(next));
    window.setOpacity(next.opacity / 100);
    appearance = next;
    return next;
  }

  function handleShortcut(action: ShortcutAction): boolean {
    if (action !== 'increase-opacity' && action !== 'decrease-opacity') return false;
    const step = action === 'increase-opacity' ? 5 : -5;
    const opacity = Math.min(MAX_OPACITY, Math.max(MIN_OPACITY, appearance.opacity + step));
    if (opacity !== appearance.opacity) {
      save({ ...appearance, opacity });
      window.webContents.send('papa:appearance-changed', appearance);
    }
    return true;
  }

  return { get: () => appearance, save, handleShortcut };
}

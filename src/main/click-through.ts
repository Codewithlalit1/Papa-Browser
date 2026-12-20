import { globalShortcut, type BrowserWindow } from 'electron';

const accelerator = 'Ctrl+M';
const activeTitle = 'Papa Browser (click-through on, Ctrl+M to exit)';

export function installClickThrough(window: BrowserWindow) {
  let enabled = false;
  let registered = false;
  let originalTitle = '';

  function unregister(): void {
    if (!registered) return;
    globalShortcut.unregister(accelerator);
    registered = false;
  }

  function register(): boolean {
    if (!registered) registered = globalShortcut.register(accelerator, toggle);
    return registered;
  }

  function reset(): void {
    if (!enabled || window.isDestroyed()) return;
    window.setIgnoreMouseEvents(false);
    window.setTitle(originalTitle);
    enabled = false;
    if (!window.isFocused() || !window.isVisible() || window.isMinimized()) unregister();
  }

  function toggle(): void {
    if (enabled) {
      reset();
      window.focus();
    } else if (window.isVisible() && !window.isMinimized() && register()) {
      originalTitle = window.getTitle();
      window.setIgnoreMouseEvents(true);
      window.setTitle(activeTitle);
      enabled = true;
    }
  }

  function suspend(): void {
    reset();
    unregister();
  }

  function onFocus(): void {
    if (!register()) console.warn('Ctrl+M is unavailable. Windows could not register the click-through shortcut.');
  }

  window.on('focus', onFocus);
  window.on('blur', () => { if (!enabled) unregister(); });
  window.on('hide', suspend);
  window.on('minimize', suspend);
  window.once('closed', unregister);
  if (window.isFocused()) onFocus();
  return { reset, toggle, isEnabled: () => enabled };
}

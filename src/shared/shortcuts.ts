export const DEFAULT_SHORTCUTS = {
  'focus-address': 'Ctrl+L',
  'new-tab': 'Ctrl+T',
  'close-tab': 'Ctrl+W',
  'reopen-tab': 'Ctrl+Shift+T',
  'next-tab': 'Ctrl+Tab',
  'previous-tab': 'Ctrl+Shift+Tab',
  back: 'Alt+ArrowLeft',
  forward: 'Alt+ArrowRight',
  reload: 'Ctrl+R',
  assistant: 'Ctrl+Shift+Y',
  screenshot: 'Ctrl+Shift+U',
};

export type ShortcutAction = keyof typeof DEFAULT_SHORTCUTS;
export type ShortcutMap = Record<ShortcutAction, string>;
export type ShortcutResult = { shortcuts: ShortcutMap } | { error: string };

export const SHORTCUT_LABELS: Record<ShortcutAction, string> = {
  'focus-address': 'Focus address bar',
  'new-tab': 'New tab',
  'close-tab': 'Close tab',
  'reopen-tab': 'Reopen closed tab',
  'next-tab': 'Next tab',
  'previous-tab': 'Previous tab',
  back: 'Go back',
  forward: 'Go forward',
  reload: 'Reload page',
  assistant: 'Toggle assistant',
  screenshot: 'Capture active page',
};

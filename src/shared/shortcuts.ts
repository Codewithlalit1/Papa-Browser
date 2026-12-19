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
};

export type ShortcutAction = keyof typeof DEFAULT_SHORTCUTS;
export type ShortcutMap = Record<ShortcutAction, string>;

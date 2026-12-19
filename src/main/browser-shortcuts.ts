import type { Input, WebContents } from 'electron';
import { DEFAULT_SHORTCUTS, type ShortcutAction, type ShortcutMap } from '../shared/shortcuts';

type KeyInput = Pick<Input, 'type' | 'key' | 'control' | 'alt' | 'shift' | 'meta' | 'isAutoRepeat'>;

export function shortcutAction(input: KeyInput, shortcuts: ShortcutMap): ShortcutAction | undefined {
  if (input.type !== 'keyDown' || input.meta || input.isAutoRepeat) return;
  const key = input.key.length === 1 ? input.key.toUpperCase() : input.key;
  const chord = [input.control && 'Ctrl', input.alt && 'Alt', input.shift && 'Shift', key].filter(Boolean).join('+');
  return (Object.keys(shortcuts) as ShortcutAction[]).find((action) => shortcuts[action] === chord);
}

export class BrowserShortcuts {
  private shortcuts: ShortcutMap = { ...DEFAULT_SHORTCUTS };

  constructor(private readonly shell: WebContents) {}

  attach(contents: WebContents): void {
    contents.on('before-input-event', (event, input) => {
      const action = shortcutAction(input, this.shortcuts);
      if (!action || this.shell.isDestroyed()) return;
      event.preventDefault();
      if (action === 'focus-address' || action === 'new-tab') this.shell.focus();
      this.shell.send('papa:shortcut', action);
    });
  }
}

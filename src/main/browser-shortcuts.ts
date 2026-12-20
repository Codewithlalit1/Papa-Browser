import type { Input, WebContents } from 'electron';
import { DEFAULT_SHORTCUTS, SHORTCUT_LABELS, type ShortcutAction, type ShortcutMap, type ShortcutResult } from '../shared/shortcuts';
import type { SettingsStore } from './settings-store';

type KeyInput = Pick<Input, 'type' | 'key' | 'control' | 'alt' | 'shift' | 'meta' | 'isAutoRepeat'>
  & Partial<Pick<Input, 'code'>>;
const KEY = 'browser.shortcuts';
const modifiers = ['Ctrl', 'Alt', 'Shift'];
const formerPageDefaults: Partial<ShortcutMap> = {
  'increase-opacity': 'Ctrl+Shift+PageUp',
  'decrease-opacity': 'Ctrl+Shift+PageDown',
  'scroll-page-up': 'Alt+PageUp',
  'scroll-page-down': 'Alt+PageDown',
};

function normalizeChord(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.length > 48) return;
  if (!value.trim()) return '';
  const tokens = value.toUpperCase().split('+').map((token) => token.trim());
  const last = tokens.pop();
  const named = ['Tab', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Escape', 'Enter', '[', ']'];
  const namedKey = named.find((key) => key.toUpperCase() === last);
  const key = namedKey ?? (last && /^(?:[A-Z0-9]|F(?:[1-9]|1[0-2]))$/.test(last) ? last : undefined);
  if (!key || new Set(tokens).size !== tokens.length
    || tokens.some((token) => !modifiers.some((modifier) => modifier.toUpperCase() === token))) return;
  if (!tokens.includes('CTRL') && !tokens.includes('ALT') && !/^F\d+$/.test(key)) return;
  return [...modifiers.filter((modifier) => tokens.includes(modifier.toUpperCase())), key].join('+');
}

export function validateShortcuts(input: unknown, migrate = false): ShortcutResult {
  if (!input || typeof input !== 'object') return { error: 'Invalid shortcut settings.' };
  const chords = { ...input } as Partial<ShortcutMap>;
  if (migrate) {
    for (const action of Object.keys(formerPageDefaults) as ShortcutAction[]) {
      if (chords[action] === formerPageDefaults[action]) delete chords[action];
    }
  }
  const shortcuts = { ...DEFAULT_SHORTCUTS };
  const used = new Map<string, ShortcutAction>();
  const actions = Object.keys(DEFAULT_SHORTCUTS) as ShortcutAction[];
  const ordered = migrate ? [...actions.filter((action) => Object.hasOwn(chords, action)),
    ...actions.filter((action) => !Object.hasOwn(chords, action))] : actions;
  for (const action of ordered) {
    const chord = normalizeChord(chords[action] ?? DEFAULT_SHORTCUTS[action]);
    if (chord === undefined) return { error: `Invalid shortcut for ${SHORTCUT_LABELS[action]}.` };
    const duplicate = used.get(chord);
    if (duplicate && !Object.hasOwn(chords, action)) {
      shortcuts[action] = '';
      continue;
    }
    if (duplicate) return { error: `${chord} is already assigned to ${SHORTCUT_LABELS[duplicate]}.` };
    if (chord) used.set(chord, action);
    shortcuts[action] = chord;
  }
  return { shortcuts };
}

export function shortcutAction(input: KeyInput, shortcuts: ShortcutMap): ShortcutAction | undefined {
  if (input.type !== 'keyDown' || input.meta || input.isAutoRepeat) return;
  const punctuation = input.code === 'BracketLeft' ? '[' : input.code === 'BracketRight' ? ']' : undefined;
  const pageKey = input.code === 'PageUp' || input.code === 'PageDown' ? input.code : undefined;
  const key = pageKey ?? punctuation ?? (input.key.length === 1 ? input.key.toUpperCase() : input.key);
  const chord = [input.control && 'Ctrl', input.alt && 'Alt', input.shift && 'Shift', key].filter(Boolean).join('+');
  const actions = Object.keys(shortcuts) as ShortcutAction[];
  return actions.find((action) => shortcuts[action] === chord)
    ?? actions.find((action) => shortcuts[action] === DEFAULT_SHORTCUTS[action] && formerPageDefaults[action] === chord);
}

export class BrowserShortcuts {
  private shortcuts: ShortcutMap = { ...DEFAULT_SHORTCUTS };

  constructor(private readonly shell: WebContents, private readonly settings: SettingsStore,
    private readonly handleMainAction?: (action: ShortcutAction) => boolean) {
    const previous = settings.get(KEY);
    if (!previous) return;
    try {
      const result = validateShortcuts(JSON.parse(previous), true);
      if ('shortcuts' in result) this.shortcuts = result.shortcuts;
    } catch {
      console.warn('Unable to read saved keyboard shortcuts.');
    }
  }

  get(): ShortcutMap {
    return { ...this.shortcuts };
  }

  save(input: unknown): ShortcutResult {
    const result = validateShortcuts(input);
    if ('shortcuts' in result) {
      this.settings.set(KEY, JSON.stringify(result.shortcuts));
      this.shortcuts = result.shortcuts;
    }
    return result;
  }

  reset(): ShortcutResult {
    return this.save(DEFAULT_SHORTCUTS);
  }

  attach(contents: WebContents): void {
    contents.on('before-input-event', (event, input) => {
      const action = shortcutAction(input, this.shortcuts);
      if (!action || this.shell.isDestroyed()) return;
      event.preventDefault();
      if (this.handleMainAction?.(action)) return;
      if (action === 'focus-address' || action === 'new-tab') this.shell.focus();
      this.shell.send('papa:shortcut', action);
    });
  }
}

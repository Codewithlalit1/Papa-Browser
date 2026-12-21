import { useEffect, useState } from 'react';
import { SHORTCUT_LABELS, type ShortcutAction, type ShortcutMap, type ShortcutResult } from '../shared/shortcuts';

const shortcutGroups = [
  { name: 'Window controls', actions: [
    'increase-opacity', 'decrease-opacity', 'move-window-left', 'move-window-right', 'move-window-up', 'move-window-down',
  ] },
  { name: 'Browsing', actions: [
    'scroll-page-up', 'scroll-page-down', 'focus-address', 'new-tab', 'close-tab', 'reopen-tab',
    'next-tab', 'previous-tab', 'back', 'forward', 'reload',
  ] },
  { name: 'Assistant and screenshots', actions: [
    'assistant', 'screenshot', 'send-prompt', 'previous-response', 'next-response',
    'scroll-response-up', 'scroll-response-down', 'delete-conversation',
    'larger-replies', 'smaller-replies', 'meet-listener',
  ] },
] as const satisfies ReadonlyArray<{ name: string; actions: readonly ShortcutAction[] }>;

export function ShortcutSettings() {
  const [draft, setDraft] = useState<ShortcutMap>();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    void window.papa.getShortcuts().then(setDraft).catch(() => setStatus('Unable to load shortcuts.'));
  }, []);

  async function apply(operation: () => Promise<ShortcutResult>, success: string) {
    setBusy(true);
    setStatus('');
    try {
      const result = await operation();
      if ('error' in result) setStatus(result.error);
      else {
        setDraft(result.shortcuts);
        setStatus(success);
      }
    } catch {
      setStatus('Unable to save shortcut settings.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="mt-8 border-t border-stone-200 pt-5" onSubmit={(event) => {
      event.preventDefault();
      if (draft) void apply(() => window.papa.saveShortcuts(draft), 'Shortcuts saved.');
    }}>
      <h2 className="mb-2 font-medium">Keyboard shortcuts</h2>
      <p className="mb-4 text-sm text-stone-600">
        Editable shortcuts work while Papa Browser is focused. Enter a combination like Ctrl+Shift+T, or leave it blank to disable it.
      </p>
      {shortcutGroups.map(({ name, actions }) => (
        <fieldset key={name} className="mb-4 space-y-2 border-t border-stone-200 pt-2">
          <legend className="pr-2 text-sm font-semibold">{name}</legend>
          {name === 'Window controls' && (
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between gap-3"><dt>Hide or restore browser (fixed)</dt><dd><kbd>Ctrl+&#92;</kbd></dd></div>
              <div className="flex justify-between gap-3"><dt>Toggle click-through (fixed)</dt><dd><kbd>Ctrl+M</kbd></dd></div>
            </dl>
          )}
          {name === 'Assistant and screenshots' && (
            <p className="text-sm text-stone-600">Open a conversation in the sidebar to use the response shortcuts.</p>
          )}
          {draft && actions.map((action) => (
            <label key={action} className="flex items-center justify-between gap-3 text-sm">
              {SHORTCUT_LABELS[action]}
              <input name={action} value={draft[action]} disabled={busy} spellCheck={false} maxLength={48}
                className="w-36 rounded border border-stone-300 px-2 py-1 font-mono"
                onChange={(event) => setDraft({ ...draft, [action]: event.target.value })} />
            </label>
          ))}
        </fieldset>
      ))}
      <div className="mt-4 flex gap-2">
        <button type="submit" disabled={!draft || busy} className="rounded-md bg-stone-900 px-3 py-2 text-sm text-white">
          Save shortcuts
        </button>
        <button type="button" disabled={busy} className="rounded-md border border-stone-300 px-3 py-2 text-sm"
          onClick={() => { void apply(() => window.papa.resetShortcuts(), 'Default shortcuts restored.'); }}>Reset defaults</button>
      </div>
      {status && <p className="mt-3 text-sm" role="status">{status}</p>}
    </form>
  );
}

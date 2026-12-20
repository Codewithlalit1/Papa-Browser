import { useEffect, useState } from 'react';
import { SHORTCUT_LABELS, type ShortcutAction, type ShortcutMap, type ShortcutResult } from '../shared/shortcuts';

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
        Press <kbd>Ctrl+&#92;</kbd> on Windows to hide or restore the entire browser. This system-wide shortcut has a fixed binding.
      </p>
      <p className="mb-4 text-sm text-stone-600">
        Press <kbd>Ctrl+M</kbd> on Windows to let clicks reach the window underneath. Press it again to restore mouse control.
      </p>
      <p className="mb-4 text-sm text-stone-600">Enter a combination like Ctrl+Shift+T, or leave it blank to disable it.</p>
      <p className="mb-4 text-sm text-stone-600">
        Shortcuts work while Papa Browser is focused. Open the sidebar and select a conversation to use its response shortcuts.
      </p>
      {draft && (Object.keys(SHORTCUT_LABELS) as ShortcutAction[]).map((action) => (
        <label key={action} className="mb-2 flex items-center justify-between gap-3 text-sm">
          {SHORTCUT_LABELS[action]}
          <input value={draft[action]} disabled={busy} spellCheck={false} maxLength={48}
            className="w-36 rounded border border-stone-300 px-2 py-1 font-mono"
            onChange={(event) => setDraft({ ...draft, [action]: event.target.value })} />
        </label>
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

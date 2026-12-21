import { useEffect, useState } from 'react';
import { DEFAULT_APPEARANCE, MAX_OPACITY, MIN_OPACITY, THEMES, type Appearance } from '../shared/appearance';

export function AppearanceSettings({ value, onSave }: { value: Appearance; onSave: (value: Appearance) => void }) {
  const [draft, setDraft] = useState(value);
  const [status, setStatus] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => setDraft((previous) => ({ ...previous, opacity: value.opacity })), [value.opacity]);
  useEffect(() => setDraft((previous) => ({ ...previous, responseFontSize: value.responseFontSize })), [value.responseFontSize]);

  async function save(next: Appearance) {
    setSaving(true);
    try {
      const appearance = await window.papa.saveAppearance(next);
      setDraft(appearance);
      onSave(appearance);
      setStatus('Appearance saved.');
    } catch {
      setStatus('Unable to save appearance.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="mb-6 space-y-3 border-b border-stone-200 pb-6" onSubmit={(event) => {
      event.preventDefault();
      void save(draft);
    }}>
      <h2 className="font-medium">Appearance</h2>
      <label className="flex items-center justify-between gap-3 text-sm">
        Theme
        <select className="rounded border border-stone-300 bg-white px-2 py-1 capitalize" value={draft.theme}
          disabled={saving} onChange={(event) => {
            const theme = THEMES.find((item) => item === event.target.value);
            if (theme) setDraft({ ...draft, theme });
          }}>
          {THEMES.map((theme) => <option key={theme} value={theme}>{theme}</option>)}
        </select>
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        Window opacity ({draft.opacity}%)
        <input type="range" min={MIN_OPACITY} max={MAX_OPACITY} value={draft.opacity} disabled={saving}
          onChange={(event) => setDraft({ ...draft, opacity: event.target.valueAsNumber })} />
      </label>
      <label className="flex items-center justify-between gap-3 text-sm">
        AI response font size ({draft.responseFontSize} px)
        <input type="range" min={12} max={28} value={draft.responseFontSize} disabled={saving}
          onChange={(event) => setDraft({ ...draft, responseFontSize: event.target.valueAsNumber })} />
      </label>
      <p className="text-xs text-stone-600">Lower opacity shows windows behind Papa Browser. Font size applies to Gemini and OpenAI replies.</p>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={draft.hideFromTaskbar} disabled={saving}
          onChange={(event) => setDraft({ ...draft, hideFromTaskbar: event.target.checked })} />
        Hide from the Windows taskbar
      </label>
      <p className="text-xs text-stone-600">Use the Start menu to bring Papa Browser back into focus.</p>
      <div className="flex gap-2">
        <button type="submit" disabled={saving} className="rounded border border-stone-300 px-3 py-1 text-sm">Save appearance</button>
        <button type="button" disabled={saving} className="rounded px-3 py-1 text-sm" onClick={() => { void save(DEFAULT_APPEARANCE); }}>Reset</button>
      </div>
      {status && <p role="status" className="text-sm">{status}</p>}
    </form>
  );
}

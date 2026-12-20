import { useState } from 'react';
import type { Appearance } from '../shared/appearance';
import { AppearanceSettings } from './AppearanceSettings';

export function SettingsPanel({ onClose, appearance, onAppearance }: {
  onClose: () => void; appearance?: Appearance; onAppearance: (value: Appearance) => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  async function clear() {
    setBusy(true);
    try {
      await window.papa.clearSiteData();
      setStatus('Website cookies and site data cleared.');
    } catch {
      setStatus('Unable to clear website data.');
    } finally {
      setBusy(false);
      setConfirm(false);
    }
  }

  return (
    <section className="h-full w-full max-w-xl self-start overflow-auto p-8" aria-label="Settings">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Settings</h1>
        <button type="button" className="rounded-md border border-stone-300 px-3 py-1 text-sm" onClick={onClose}>Done</button>
      </div>
      {appearance && <AppearanceSettings value={appearance} onSave={onAppearance} />}
      <h2 className="mb-2 font-medium">Website data</h2>
      {confirm ? (
        <div>
          <p className="mb-3 text-sm text-stone-600">Clearing website data signs you out of websites in Papa Browser.</p>
          <button type="button" disabled={busy} className="rounded-md bg-stone-900 px-3 py-2 text-sm text-white"
            onClick={() => { void clear(); }}>{busy ? 'Clearing…' : 'Clear website data'}</button>
          <button type="button" disabled={busy} className="ml-3 rounded-md px-2 py-1 text-sm"
            onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      ) : (
        <button type="button" className="rounded-md border border-stone-300 px-3 py-2 text-sm"
          onClick={() => { setStatus(''); setConfirm(true); }}>Clear cookies and site data</button>
      )}
      {status && <p className="mt-3 text-sm" role="status">{status}</p>}
    </section>
  );
}

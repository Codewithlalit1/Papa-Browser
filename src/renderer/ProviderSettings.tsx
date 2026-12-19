import { useEffect, useState } from 'react';
import { PROVIDER_NAMES, PROVIDERS, type Provider, type ProviderStatus } from '../shared/providers';

function KeyForm({ provider, configured, onUpdate }: {
  provider: Provider; configured?: boolean; onUpdate: (next: ProviderStatus) => void;
}) {
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function change(remove: boolean) {
    setBusy(true);
    setMessage('');
    const key = draft;
    setDraft('');
    try {
      const status = remove ? await window.papa.removeProviderKey(provider) : await window.papa.saveProviderKey(provider, key);
      onUpdate(status);
      setMessage(remove ? 'API key removed.' : 'API key saved.');
    } catch {
      setMessage('Unable to update the API key. Check the key and Windows secure storage.');
    } finally {
      setBusy(false);
    }
  }

  const name = PROVIDER_NAMES[provider];
  return (
    <form className="mt-4" onSubmit={(event) => { event.preventDefault(); if (draft.trim()) void change(false); }}>
      <label className="mb-1 flex justify-between gap-2 text-sm font-medium" htmlFor={`key-${provider}`}>
        {name} API key
        {configured !== undefined && <span className="font-normal text-stone-600">{configured ? 'Saved' : 'Missing'}</span>}
      </label>
      <div className="flex gap-2">
        <input id={`key-${provider}`} className="min-w-0 grow rounded border border-stone-300 px-2 py-1.5"
          type="password" autoComplete="new-password" spellCheck={false} maxLength={2048}
          value={draft} onChange={(event) => setDraft(event.target.value)} disabled={busy} />
        <button type="submit" disabled={busy || !draft.trim()}
          className="rounded border border-stone-300 px-3 text-sm disabled:text-stone-400">{configured ? 'Replace' : 'Save'}</button>
        {configured && <button type="button" disabled={busy} onClick={() => { void change(true); }}
          className="rounded border border-stone-300 px-3 text-sm">Remove</button>}
      </div>
      {message && <p role="status" className="mt-1 text-sm">{message}</p>}
    </form>
  );
}

export function ProviderSettings() {
  const [status, setStatus] = useState<ProviderStatus>();
  const [error, setError] = useState('');
  useEffect(() => {
    void window.papa.providerStatus().then(setStatus, () => setError('Unable to read AI provider settings.'));
  }, []);

  return (
    <section className="mt-8 border-t border-stone-200 pt-5">
      <h2 className="font-medium">AI providers</h2>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {PROVIDERS.map((provider) => (
        <KeyForm key={provider} provider={provider} configured={status?.[provider]} onUpdate={setStatus} />
      ))}
    </section>
  );
}

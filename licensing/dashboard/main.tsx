import { createRoot } from 'react-dom/client';
import { useEffect, useState, type FormEvent } from 'react';
import { LicenseList, type License } from './LicenseList.js';
import './style.css';

function Admin() {
  const [loggedIn, setLoggedIn] = useState<boolean>();
  const [items, setItems] = useState<License[]>([]);
  const [key, setKey] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState(false);

  function clear() {
    setLoggedIn(false);
    setKey('');
    setItems([]);
    setCreating(false);
  }

  async function request<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const response = await fetch('/api/admin/' + path, {
      method, headers: { 'Content-Type': 'application/json', 'X-Papa-CSRF': '1' },
      body: JSON.stringify(body),
    });
    if (response.status === 401) {
      clear();
      throw new Error(path === 'login' ? 'Check your username and password.' : 'Sign in to continue.');
    }
    if (response.status === 429) throw new Error('Too many login attempts. Try again in 15 minutes.');
    if (response.status === 400) throw new Error('Check the client name and expiration date.');
    if (!response.ok) throw new Error('Request failed. Refresh to check the latest status.');
    return response.status === 204 ? undefined as T : response.json();
  }

  async function refresh() {
    setItems(await request<License[]>('licenses'));
    setLoggedIn(true);
  }

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await work(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Unable to reach the service.'); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    void run(async () => {
      try { await request('session'); await refresh(); }
      catch (cause) {
        clear();
        if (!(cause instanceof Error && cause.message === 'Sign in to continue.')) throw cause;
      }
    });
  }, []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(async () => {
      if (loggedIn) {
        const result = await request<{key: string}>('licenses', 'POST',
          { client: data.get('client'), expires: data.get('expires') || null });
        setCopied(false);
        setKey(result.key);
        setCreating(false);
      } else {
        await request('login', 'POST', Object.fromEntries(data));
      }
      await refresh();
    });
  }

  if (loggedIn === undefined) return <main className="p-8">Checking session…</main>;
  if (!loggedIn) return (
    <main className="grid min-h-screen place-items-center p-5">
      <form className="panel w-full max-w-sm space-y-5" onSubmit={submit}>
        <div><small>Papa Browser</small><h1>Administrator sign in</h1></div>
        <label className="block">Username<input name="username" autoComplete="username" required /></label>
        <label className="block">Password<input name="password" type="password" autoComplete="current-password" required /></label>
        <button className="primary w-full" disabled={busy}>Sign in</button>
        {error && <p role="alert">{error}</p>}
      </form>
    </main>
  );

  return (
    <main className="mx-auto max-w-6xl space-y-5 p-4 md:p-9">
      <header className="flex items-center justify-between">
        <div><small>Papa Browser</small><h1>Licenses</h1></div>
        <button disabled={busy} onClick={() => void run(async () => { await request('logout','POST'); clear(); })}>Sign out</button>
      </header>
      <section className="grid grid-cols-3 gap-2 md:gap-5">
        {['Total','Active','Revoked'].map(label => <div key={label} className="panel">
          <small>{label}</small><strong className="text-3xl">{label === 'Total' ? items.length :
            items.filter(item => item.status === label.toLowerCase()).length}</strong>
        </div>)}
      </section>
      {error && <p role="alert">{error}</p>}
      {key && <section className="panel space-y-3">
        <strong>Save this key now. It will only be shown once.</strong>
        <code className="block break-all rounded bg-emerald-50 p-3">{key}</code>
        <button className="primary mr-2" onClick={() => void run(async () => {
          await navigator.clipboard.writeText(key);
          setCopied(true);
        })}>{copied ? 'Copied' : 'Copy key'}</button>
        <button onClick={() => setKey('')}>Done</button>
      </section>}
      {creating && <form onSubmit={submit} className="panel grid items-end gap-4 sm:grid-cols-2">
        <label>Client name<input name="client" required maxLength={120} /></label>
        <label>Valid through (UTC, optional)<input type="date" min={new Date().toISOString().slice(0,10)} name="expires" /></label>
        <div className="flex gap-2"><button disabled={busy} className="primary">Generate key</button>
          <button type="button" onClick={() => setCreating(false)}>Cancel</button></div>
      </form>}
      <LicenseList items={items} busy={busy} refresh={() => void run(refresh)}
        create={creating || key ? undefined : () => setCreating(true)}
        update={(id, action) => void run(async () => {
          await request('licenses/' + id + '/' + action, 'PATCH');
          await refresh();
        })} />
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<Admin />);

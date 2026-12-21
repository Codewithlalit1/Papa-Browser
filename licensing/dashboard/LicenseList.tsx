import { useState } from 'react';

export type License = {
  id: string; client_name: string; license_key_prefix: string; bound: boolean;
  status: 'active' | 'revoked' | 'expired'; created_at: string;
  last_verified_at: string | null; expires_at: string | null;
};

export function LicenseList({ items, busy, create, update, refresh }: {
  items: License[]; busy: boolean; create?: () => void;
  update: (id: string, action: string) => void; refresh: () => void;
}) {
  const [query, setQuery] = useState('');
  const matches = items.filter(row => row.client_name.toLowerCase().includes(query.trim().toLowerCase()));
  return <>
    <div className="flex flex-wrap items-end gap-2">
      <label className="grow"><span className="sr-only">Search clients</span>
        <input type="search" placeholder="Search by client name" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <button disabled={busy} onClick={refresh}>Refresh</button>
      {create && <button disabled={busy} className="primary" onClick={create}>Generate new license</button>}
    </div>
    <section className="panel divide-y divide-stone-200">
      {!matches.length && <p>{items.length ? 'No matching clients.' : 'No licenses yet.'}</p>}
      {matches.map(row => <article key={row.id} className="grid items-center gap-4 py-4 md:grid-cols-[1.4fr_1fr_1.5fr_auto]">
        <div className="min-w-0"><strong className="break-words">{row.client_name}</strong>
          <small className="font-mono">{row.license_key_prefix}••••</small>
          <small>Created {new Date(row.created_at).toLocaleDateString()}</small>
        </div>
        <div><span className={row.status === 'active' ? 'text-emerald-800' : 'text-red-800'}>{row.status}</span>
          <small>{row.bound ? 'Device bound' : 'Unbound'}</small></div>
        <div><small>{row.expires_at ? 'Expires ' + new Date(row.expires_at).toLocaleString() : 'No expiration'}</small>
          <small>Last verified {row.last_verified_at ? new Date(row.last_verified_at).toLocaleString() : 'never'}</small></div>
        <div className="flex flex-wrap gap-2 text-sm">
          {row.bound && <button disabled={busy} onClick={() => {
            if (confirm('Disconnect the current device for ' + row.client_name + '?')) update(row.id, 'reset-device');
          }}>Reset device</button>}
          {row.status === 'revoked' ?
            <button disabled={busy} onClick={() => update(row.id, 'reactivate')}>Reactivate</button> :
            <button className="text-red-800" disabled={busy} onClick={() => {
              if (confirm('Revoke access for ' + row.client_name + '?')) update(row.id, 'revoke');
            }}>Revoke</button>}
        </div>
      </article>)}
    </section>
  </>;
}

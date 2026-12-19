import { useEffect, useState } from 'react';
import type { HistoryEntry } from '../shared/library';

const FEED_SIZE = 100;
const BUTTON = 'rounded-md border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100';

export function HistoryPanel({ onClose, onOpen }: { onClose: () => void; onOpen: (url: string) => Promise<void> }) {
  const [query, setQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [entries, setEntries] = useState<HistoryEntry[]>();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void window.papa.history(query, offset).then((rows) => {
      if (active) setEntries(rows);
    }, () => { if (active) setError('Unable to read browser history.'); });
    return () => { active = false; };
  }, [query, offset, revision]);

  function change(operation: Promise<void>) {
    void operation.then(() => {
      setRevision((value) => value + 1);
      setConfirm(false);
    }).catch(() => setError('Unable to update browser history.'));
  }

  return (
    <section className="h-full w-full max-w-3xl overflow-auto p-8">
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">History</h1>
        <button type="button" className={BUTTON} onClick={onClose}>Done</button>
      </div>
      <div className="flex items-center gap-3">
        <input aria-label="Search history" placeholder="Search history" value={query}
          maxLength={512} className="min-w-0 grow rounded border border-stone-300 px-3 py-2 text-sm"
          onChange={(event) => { setQuery(event.target.value); setOffset(0); }} />
        {confirm ? (
          <>
            <button type="button" className={BUTTON} onClick={() => { setOffset(0); change(window.papa.clearHistory()); }}>Clear all visits</button>
            <button type="button" className={BUTTON} onClick={() => setConfirm(false)}>Cancel</button>
          </>
        ) : <button type="button" className={BUTTON} onClick={() => setConfirm(true)}>Clear history</button>}
      </div>
      {error && <p className="py-3 text-sm text-red-700" role="alert">{error}</p>}
      {entries?.length === 0 && <p className="py-5 text-sm text-stone-600">No visits found.</p>}
      <ul className="mt-3 divide-y divide-stone-200">
        {entries?.map((entry) => (
          <li key={entry.id} className="flex items-center gap-4 py-3">
            <button type="button" className="min-w-0 grow text-left" onClick={() => {
              void onOpen(entry.url).catch(() => setError('Unable to open this visit.'));
            }}>
              <span className="block truncate text-sm font-medium">{entry.title}</span>
              <span className="block truncate text-xs text-stone-600">{entry.url}</span>
            </button>
            <time dateTime={new Date(entry.visitedAt).toISOString()} className="shrink-0 text-xs text-stone-600">
              {new Date(entry.visitedAt).toLocaleString()}
            </time>
            <button type="button" className={BUTTON} aria-label={`Remove ${entry.title} from history`}
              onClick={() => change(window.papa.removeVisit(entry.id))}>Remove</button>
          </li>
        ))}
      </ul>
      {(offset > 0 || entries?.length === FEED_SIZE) && (
        <nav aria-label="History pages" className="mt-4 flex gap-2">
          <button type="button" className={BUTTON} disabled={!offset}
            onClick={() => setOffset(Math.max(0, offset - FEED_SIZE))}>Previous</button>
          <button type="button" className={BUTTON} disabled={entries?.length !== FEED_SIZE}
            onClick={() => setOffset(offset + FEED_SIZE)}>Next</button>
        </nav>
      )}
    </section>
  );
}

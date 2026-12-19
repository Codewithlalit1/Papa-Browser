import { useEffect, useState } from 'react';
import type { DownloadEntry } from '../shared/library';

const BUTTON = 'rounded-md border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100';

export function DownloadsPanel({ onClose }: { onClose: () => void }) {
  const [entries, setEntries] = useState<DownloadEntry[]>();
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    let receivedEvent = false;
    const release = window.papa.onDownloadsChanged((items) => {
      receivedEvent = true;
      setEntries(items);
    });
    void window.papa.getDownloads().then(
      (items) => { if (active && !receivedEvent) setEntries(items); },
      () => { if (active) setError('Unable to list downloads.'); },
    );
    return () => { active = false; release(); };
  }, []);
  return (
    <section className="h-full w-full max-w-3xl overflow-auto p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Downloads</h1>
        <button type="button" className={BUTTON} onClick={onClose}>Done</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {entries?.length === 0 && <p className="text-sm text-stone-600">No downloads yet.</p>}
      <ul className="divide-y divide-stone-200">
        {entries?.map((entry) => (
          <li key={entry.id} className="flex items-center gap-4 py-3">
            <div className="min-w-0 grow">
              <span className="block truncate text-sm font-medium">{entry.name}</span>
              <span className="block truncate text-xs capitalize text-stone-600">{entry.status}</span>
              {entry.status === 'progressing' && (
                <progress aria-label={`Download progress for ${entry.name}`} className="mt-2 w-full accent-emerald-700"
                  value={entry.total > 0 ? entry.received : undefined} max={entry.total > 0 ? entry.total : undefined} />
              )}
            </div>
            {entry.status === 'progressing' && (
              <button type="button" className={BUTTON} onClick={() => {
                void window.papa.cancelDownload(entry.id).catch(() => setError('Unable to cancel this download.'));
              }}>Cancel</button>
            )}
            {entry.status === 'completed' && (
              <button type="button" className={BUTTON} onClick={() => {
                void window.papa.revealDownload(entry.id).then((found) => {
                  if (!found) setError('The downloaded file could not be found.');
                }).catch(() => setError('Unable to open the download location.'));
              }}>Show in folder</button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

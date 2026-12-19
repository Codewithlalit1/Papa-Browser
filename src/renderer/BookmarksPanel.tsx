import { useEffect, useState } from 'react';
import type { Bookmark } from '../shared/library';

const BUTTON = 'rounded-md border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-100';

export function BookmarksPanel({ onClose, onOpen, revision, onChange }: {
  onClose: () => void;
  onOpen: (url: string) => Promise<void>;
  revision: number;
  onChange: () => void;
}) {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>();
  const [edit, setEdit] = useState<{ original: string; url: string; title: string }>();
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void window.papa.getBookmarks().then((items) => { if (active) setBookmarks(items); },
      () => { if (active) setError('Unable to read bookmarks.'); });
    return () => { active = false; };
  }, [revision]);

  async function save() {
    if (!edit) return;
    try {
      const message = await window.papa.editBookmark(edit.original, edit.url, edit.title);
      if (message) setError(message);
      else {
        setEdit(undefined);
        onChange();
      }
    } catch { setError('Unable to save this bookmark.'); }
  }

  return (
    <section className="h-full w-full max-w-3xl overflow-auto p-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Bookmarks</h1>
        <button type="button" className={BUTTON} onClick={onClose}>Done</button>
      </div>
      {error && <p className="mb-4 text-sm text-red-700" role="alert">{error}</p>}
      {bookmarks?.length === 0 && <p className="text-sm text-stone-600">Save a website with the star in the address bar.</p>}
      <ul className="divide-y divide-stone-200">
        {bookmarks?.map(({ url, title }) => (
          <li key={url} className="py-3">
            {edit?.original === url ? (
              <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); void save(); }}>
                <label className="grid grow gap-1 text-sm">Name
                  <input className="rounded border border-stone-300 px-2 py-1" maxLength={512} value={edit.title}
                    onChange={(event) => setEdit({ ...edit, title: event.target.value })} />
                </label>
                <label className="grid grow gap-1 text-sm">URL
                  <input type="url" className="rounded border border-stone-300 px-2 py-1" required value={edit.url}
                    onChange={(event) => setEdit({ ...edit, url: event.target.value })} />
                </label>
                <button type="submit" className={BUTTON}>Save</button>
                <button type="button" className={BUTTON} onClick={() => setEdit(undefined)}>Cancel</button>
              </form>
            ) : (
              <div className="flex items-center gap-2">
                <button type="button" className="min-w-0 grow text-left" onClick={() => {
                  void onOpen(url).catch(() => setError('Unable to open this bookmark.'));
                }}>
                  <span className="block truncate text-sm font-medium">{title}</span>
                  <span className="block truncate text-xs text-stone-600">{url}</span>
                </button>
                <button type="button" className={BUTTON} aria-label={`Edit ${title}`}
                  onClick={() => { setError(''); setEdit({ original: url, url, title }); }}>Edit</button>
                <button type="button" className={BUTTON} aria-label={`Remove ${title}`} onClick={() => {
                  void window.papa.removeBookmark(url).then(onChange, () => setError('Unable to remove this bookmark.'));
                }}>Remove</button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

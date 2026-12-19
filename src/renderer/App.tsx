import { useEffect, useRef, useState } from 'react';
import { usePageBounds } from './usePageBounds';
import { useBrowserTabs } from './useBrowserTabs';
import { NavigationControls } from './NavigationControls';

export function App() {
  const address = useRef<HTMLInputElement>(null);
  const page = useRef<HTMLElement>(null);
  usePageBounds(page);
  const browser = useBrowserTabs();
  const active = browser?.tabs.find((tab) => tab.id === browser.activeId);
  const [addressDraft, setAddressDraft] = useState<string | null>(null);
  const [navigationError, setNavigationError] = useState('');
  const [version, setVersion] = useState('');
  useEffect(() => address.current?.focus(), []);
  useEffect(() => {
    void window.papa.appVersion().then(setVersion).catch(() => setVersion(''));
  }, []);

  return (
    <div className="flex h-dvh flex-col">
      <header className="border-b border-stone-200 bg-stone-100 px-4 py-3">
        <div className="mb-2 flex items-center gap-1" role="tablist" aria-label="Browser tabs">
          {browser?.tabs.map((tab) => (
            <div key={tab.id} role="tab" aria-selected={tab.id === browser.activeId}
              className="min-w-24 rounded-md px-3 py-1.5 text-sm aria-selected:bg-white">
              {tab.title}
            </div>
          ))}
          <button type="button" aria-label="New tab" className="rounded-md px-2 py-1 text-lg hover:bg-stone-200"
            onClick={() => {
              setAddressDraft(null);
              setNavigationError('');
              void window.papa.openTab().then(() => address.current?.focus());
            }}>+</button>
        </div>
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <NavigationControls tab={active} />
          <span className="whitespace-nowrap text-sm font-semibold" title={version ? `Version ${version}` : undefined}>
            Papa Browser
          </span>
          <form className="min-w-0 grow" onSubmit={(event) => {
            event.preventDefault();
            const value = address.current?.value ?? '';
            if (!value.trim()) return;
            setNavigationError('');
            void window.papa.navigate(value).then((error) => {
              if (error) setNavigationError(error);
              else setAddressDraft(null);
            }).catch(() => setNavigationError('Unable to load this page.'));
          }}>
            <div className="flex items-center gap-2">
              {active?.url.startsWith('http:') && (
                <span className="shrink-0 text-xs font-medium text-amber-800">Not secure</span>
              )}
              <input
              ref={address}
              aria-label="Search Google or enter a URL"
              className="w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm"
              placeholder="Search Google or enter a URL"
              spellCheck={false}
              autoComplete="off"
              value={addressDraft ?? active?.url ?? ''}
              onChange={(event) => setAddressDraft(event.target.value)}
              />
            </div>
          </form>
        </div>
        {navigationError && <p role="alert" className="mt-2 text-sm text-red-700">{navigationError}</p>}
      </header>
      {active?.loading && <progress aria-label="Loading page" className="h-1 w-full accent-emerald-700" />}
      <main ref={page} className="grid grow place-items-center bg-white" aria-label="Browser content">
        {active?.error
          ? <section className="max-w-md px-6">
              <h1 className="mb-2 text-xl font-semibold">Page unavailable</h1>
              <p role="alert" className="mb-4 text-sm text-stone-600">{active.error}</p>
              <button type="button" onClick={() => { void window.papa.navigation('retry'); }}
                className="rounded-md bg-stone-900 px-3 py-2 text-sm text-white">Try again</button>
            </section>
          : !active?.url && <h1 className="text-3xl font-semibold">New tab</h1>}
      </main>
    </div>
  );
}

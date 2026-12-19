import { useEffect, useRef, useState } from 'react';
import { usePageBounds } from './usePageBounds';
import { useBrowserTabs } from './useBrowserTabs';

export function App() {
  const address = useRef<HTMLInputElement>(null);
  const page = useRef<HTMLElement>(null);
  usePageBounds(page);
  const browser = useBrowserTabs();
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
            onClick={() => { void window.papa.openTab().then(() => address.current?.focus()); }}>+</button>
        </div>
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <span className="whitespace-nowrap text-sm font-semibold" title={version ? `Version ${version}` : undefined}>
            Papa Browser
          </span>
          <input
            ref={address}
            aria-label="Search Google or enter a URL"
            className="min-w-0 grow rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm"
            placeholder="Search Google or enter a URL"
            spellCheck={false}
            autoComplete="off"
          />
        </div>
      </header>
      <main ref={page} className="grid grow place-items-center bg-white" aria-label="Browser content">
        <h1 className="text-3xl font-semibold">New tab</h1>
      </main>
    </div>
  );
}

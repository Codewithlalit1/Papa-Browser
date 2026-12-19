import { useEffect, useRef, useState } from 'react';
import { usePageBounds } from './usePageBounds';

export function App() {
  const address = useRef<HTMLInputElement>(null);
  const page = useRef<HTMLElement>(null);
  usePageBounds(page);
  const [version, setVersion] = useState('');
  useEffect(() => address.current?.focus(), []);
  useEffect(() => {
    void window.papa.appVersion().then(setVersion).catch(() => setVersion(''));
  }, []);

  return (
    <div className="flex h-dvh flex-col">
      <header className="border-b border-stone-200 bg-stone-100 px-4 py-3">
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
      <main ref={page} className="grow bg-white" aria-label="Browser content" />
    </div>
  );
}

import { useEffect, useRef } from 'react';

export function App() {
  const address = useRef<HTMLInputElement>(null);
  useEffect(() => address.current?.focus(), []);

  return (
    <div className="flex h-dvh flex-col">
      <header className="border-b border-stone-200 bg-stone-100 px-4 py-3">
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <span className="whitespace-nowrap text-sm font-semibold">Papa Browser</span>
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
      <main className="grow bg-white" aria-label="Browser content" />
    </div>
  );
}

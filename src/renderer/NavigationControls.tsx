import type { BrowserTab, NavigationAction } from '../shared/shell-api';

export function NavigationControls({ tab }: { tab?: BrowserTab }) {
  function control(action: NavigationAction) {
    void window.papa.navigation(action);
  }
  const style = 'size-8 rounded-md text-lg enabled:hover:bg-stone-200 disabled:text-stone-400';
  return (
    <nav aria-label="Website navigation" className="flex gap-1">
      <button type="button" className={style} title="Back" aria-label="Back" disabled={!tab?.canGoBack}
        onClick={() => control('back')}>‹</button>
      <button type="button" className={style} title="Forward" aria-label="Forward" disabled={!tab?.canGoForward}
        onClick={() => control('forward')}>›</button>
      {tab?.loading
        ? <button type="button" className={style} title="Stop" aria-label="Stop" onClick={() => control('stop')}>×</button>
        : <button type="button" className={style} title="Reload" aria-label="Reload" disabled={!tab?.url}
          onClick={() => control('reload')}>↻</button>}
    </nav>
  );
}

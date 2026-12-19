import type { BrowserSnapshot } from '../shared/shell-api';

const TAB_DRAG_TYPE = 'application/x-papa-tab';

export function TabStrip({ browser, onCreate, onSelect, onClose, onReopen }: {
  browser?: BrowserSnapshot;
  onCreate: () => void;
  onSelect: (id: string) => Promise<void>;
  onClose: (id: string) => Promise<void>;
  onReopen: () => Promise<void>;
}) {
  return (
    <div className="mb-2 flex items-center gap-1">
      <div className="flex min-w-0 items-center gap-1 overflow-x-auto" role="tablist" aria-label="Browser tabs">
        {browser?.tabs.map((tab, index) => (
          <div key={tab.id} className={`flex w-44 shrink-0 items-center rounded-md ${tab.id === browser.activeId ? 'bg-white' : ''}`}>
          <button id={`tab-${tab.id}`} type="button" role="tab"
            draggable
            onDragStart={(event) => {
              event.dataTransfer.setData(TAB_DRAG_TYPE, tab.id);
              event.dataTransfer.effectAllowed = 'move';
            }}
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes(TAB_DRAG_TYPE)) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = 'move';
            }}
            onDrop={(event) => {
              const id = event.dataTransfer.getData(TAB_DRAG_TYPE);
              if (!id) return;
              event.preventDefault();
              void window.papa.reorderTab(id, index);
            }}
            aria-selected={tab.id === browser.activeId} aria-controls="page-region"
            aria-keyshortcuts="Alt+ArrowLeft Alt+ArrowRight"
            tabIndex={tab.id === browser.activeId ? 0 : -1} title={tab.title}
            className="min-w-0 grow truncate rounded-md px-3 py-1.5 text-left text-sm hover:bg-stone-200 aria-selected:bg-white"
            onClick={() => { void onSelect(tab.id); }}
            onKeyDown={(event) => {
              const direction = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0;
              if (!direction) return;
              if (event.altKey) {
                event.preventDefault();
                void window.papa.reorderTab(tab.id, index + direction);
                return;
              }
              const next = browser.tabs[(index + direction + browser.tabs.length) % browser.tabs.length];
              if (!next) return;
              event.preventDefault();
              void onSelect(next.id).then(() => document.getElementById(`tab-${next.id}`)?.focus());
            }}>
            {tab.title}
          </button>
          <button type="button" aria-label={`Close ${tab.title}`} title="Close tab"
            className="mr-1 size-6 shrink-0 rounded hover:bg-stone-200"
            onClick={() => { void onClose(tab.id); }}>×</button>
          </div>
        ))}
      </div>
      <button type="button" aria-label="New tab" title="New tab"
        className="rounded-md px-2 py-1 text-lg hover:bg-stone-200" onClick={onCreate}>+</button>
      {browser?.canReopen && (
        <button type="button" aria-label="Reopen closed tab" title="Reopen closed tab"
          className="rounded-md px-2 py-1 text-lg hover:bg-stone-200" onClick={() => { void onReopen(); }}>↶</button>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { usePageBounds } from './usePageBounds';
import { useBrowserTabs } from './useBrowserTabs';
import { NavigationControls } from './NavigationControls';
import { TabStrip } from './TabStrip';
import { SettingsPanel } from './SettingsPanel';
import { useShortcuts } from './useShortcuts';
import { HistoryPanel } from './HistoryPanel';
import { BookmarksPanel } from './BookmarksPanel';
import { DownloadsPanel } from './DownloadsPanel';
import { AssistantSidebar } from './AssistantSidebar';
import { AssistantSettingsPage } from './AssistantSettingsPage';
import type { Appearance } from '../shared/appearance';

type Panel = 'settings' | 'history' | 'bookmarks' | 'downloads' | 'assistant-settings';

export function App() {
  const address = useRef<HTMLInputElement>(null);
  const page = useRef<HTMLElement>(null);
  usePageBounds(page);
  const browser = useBrowserTabs();
  const active = browser?.tabs.find((tab) => tab.id === browser.activeId);
  const [addressDraft, setAddressDraft] = useState<string | null>(null);
  const [navigationError, setNavigationError] = useState('');
  const [panel, setPanel] = useState<Panel>();
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [appearance, setAppearance] = useState<Appearance>();
  const [appearanceNotice, setAppearanceNotice] = useState<string>();
  const captureForAssistant = useRef<(() => boolean) | null>(null);
  const copyingPage = useRef(false);
  const [captureStatus, setCaptureStatus] = useState('');
  const [bookmarked, setBookmarked] = useState(false);
  const [bookmarkRevision, setBookmarkRevision] = useState(0);
  const settings = panel === 'settings';
  function showPanel(next?: Panel) {
    setPanel(next);
    void window.papa.setPageVisible(next === undefined);
  }
  function showSettings(open: boolean) {
    showPanel(open ? 'settings' : undefined);
  }
  const activeUrl = active?.url;
  useEffect(() => {
    let activeRequest = true;
    setBookmarked(false);
    if (activeUrl) void window.papa.isBookmarked(activeUrl).then((value) => {
      if (activeRequest) setBookmarked(value);
    });
    return () => { activeRequest = false; };
  }, [activeUrl, bookmarkRevision]);
  function refreshBookmarks() {
    setBookmarkRevision((revision) => revision + 1);
  }
  async function openFromLibrary(url: string) {
    await window.papa.openTab();
    await window.papa.navigate(url);
    setAddressDraft(null);
    showPanel();
  }
  useShortcuts(browser, address, () => { if (panel) showPanel(); }, () => {
    setAddressDraft(null);
    setNavigationError('');
  }, () => setAssistantOpen((open) => !open));
  const [version, setVersion] = useState('');
  useEffect(() => window.papa.onShortcut((action) => {
    if (action === 'send-prompt' || action === 'meet-listener') {
      if (!captureForAssistant.current) {
        setAssistantOpen(true);
        setCaptureStatus('Select a conversation and press the shortcut again. Meet listening requires Gemini.');
      } else setCaptureStatus('');
      return;
    }
    if (action !== 'screenshot' || copyingPage.current) return;
    setCaptureStatus('');
    if (captureForAssistant.current?.()) return;
    copyingPage.current = true;
    void window.papa.copyPage().then((result) => {
      if (!('cancelled' in result)) setCaptureStatus('error' in result ? result.error : 'Window screenshot copied to the clipboard.');
    }, () => setCaptureStatus('Unable to copy the window screenshot.')).finally(() => {
      copyingPage.current = false;
    });
  }), []);
  useEffect(() => address.current?.focus(), []);
  useEffect(() => {
    void window.papa.appVersion().then(setVersion).catch(() => setVersion(''));
    void window.papa.getAppearance().then(setAppearance, () => setNavigationError('Unable to load appearance settings.'));
    let timer: number | undefined;
    const release = window.papa.onAppearanceChanged((next, kind) => {
      setAppearance(next);
      setAppearanceNotice(kind === 'font' ? `Replies ${next.responseFontSize}px` : `Opacity ${next.opacity}%`);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setAppearanceNotice(undefined), 2200);
    });
    return () => {
      release();
      window.clearTimeout(timer);
    };
  }, []);
  useEffect(() => {
    const system = matchMedia('(prefers-color-scheme: dark)');
    const applyTheme = () => {
      const theme = appearance?.theme ?? 'system';
      document.documentElement.dataset.theme = theme === 'system' ? (system.matches ? 'dark' : 'light') : theme;
    };
    applyTheme();
    system.addEventListener('change', applyTheme);
    return () => system.removeEventListener('change', applyTheme);
  }, [appearance]);

  return (
    <div className="flex h-dvh flex-col">
      <header className="border-b border-stone-200 bg-stone-100 px-4 py-3">
        <TabStrip browser={browser} onCreate={() => {
          if (panel) showPanel();
          setAddressDraft(null);
          setNavigationError('');
          void window.papa.openTab().then(() => address.current?.focus());
        }} onSelect={async (id) => {
          if (panel) showPanel();
          setAddressDraft(null);
          setNavigationError('');
          await window.papa.selectTab(id);
        }} onClose={async (id) => {
          if (id === active?.id) {
            setAddressDraft(null);
            setNavigationError('');
          }
          await window.papa.closeTab(id);
        }} onReopen={async () => {
          setAddressDraft(null);
          setNavigationError('');
          await window.papa.reopenTab();
        }} />
        <div className="mx-auto flex max-w-6xl items-center gap-4">
          <NavigationControls tab={active} />
          <span className="whitespace-nowrap text-sm font-semibold" title={version ? `Version ${version}` : undefined}>
            Papa Browser
          </span>
          <form className="min-w-0 grow" onSubmit={(event) => {
            event.preventDefault();
            const value = address.current?.value ?? '';
            if (!value.trim()) return;
            if (panel) showPanel();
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
          <button type="button" className="size-8 rounded-md enabled:hover:bg-stone-200 disabled:text-stone-400"
            aria-label={bookmarked ? 'Remove bookmark' : 'Save bookmark'} title={bookmarked ? 'Remove bookmark' : 'Save bookmark'}
            aria-pressed={bookmarked} disabled={!active?.url}
            onClick={() => {
              void window.papa.toggleBookmark().then(refreshBookmarks, () => setNavigationError('Unable to update bookmarks.'));
            }}>{bookmarked ? '★' : '☆'}</button>
          <button type="button" className="size-8 rounded-md enabled:hover:bg-stone-200 disabled:text-stone-400"
            aria-label="Open in default browser" title="Open in default browser" disabled={!active?.url}
            onClick={() => {
              void window.papa.openInDefaultBrowser().catch(() => setNavigationError('Unable to open your default browser.'));
            }}>↗</button>
          <button type="button" className="size-8 rounded-md hover:bg-stone-200"
            aria-label="Downloads" title="Downloads" aria-pressed={panel === 'downloads'}
            onClick={() => showPanel(panel === 'downloads' ? undefined : 'downloads')}>↓</button>
          <button type="button" className="size-8 rounded-md hover:bg-stone-200"
            aria-label="Bookmarks" title="Bookmarks" aria-pressed={panel === 'bookmarks'}
            onClick={() => showPanel(panel === 'bookmarks' ? undefined : 'bookmarks')}>☷</button>
          <button type="button" className="size-8 rounded-md hover:bg-stone-200"
            aria-label="History" title="History" aria-pressed={panel === 'history'}
            onClick={() => showPanel(panel === 'history' ? undefined : 'history')}>◷</button>
          <button type="button" className="size-8 rounded-md hover:bg-stone-200"
            aria-label="Settings" title="Settings" aria-pressed={settings} onClick={() => showSettings(!settings)}>⚙</button>
          <button type="button" aria-pressed={assistantOpen} onClick={() => setAssistantOpen(!assistantOpen)}
            className="shrink-0 rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm hover:bg-stone-200">Assistant</button>
          <button type="button" aria-pressed={panel === 'assistant-settings'}
            onClick={() => showPanel(panel === 'assistant-settings' ? undefined : 'assistant-settings')}
            className="shrink-0 rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm hover:bg-stone-200">AI settings</button>
          {appearanceNotice && <span role="status" className="shrink-0 text-xs">{appearanceNotice}</span>}
        </div>
        {navigationError && <p role="alert" className="mt-2 text-sm text-red-700">{navigationError}</p>}
        {captureStatus && <p role="status" className="mt-2 text-sm">{captureStatus}</p>}
      </header>
      {active?.loading && <progress aria-label="Loading page" className="h-1 w-full accent-emerald-700" />}
      <div className="flex min-h-0 grow">
      <main id="page-region" ref={page} className="grid min-h-0 min-w-0 grow place-items-center overflow-auto bg-white" aria-label="Browser content">
        {panel === 'assistant-settings' ? <AssistantSettingsPage onClose={() => showPanel()} />
          : settings ? <SettingsPanel onClose={() => showSettings(false)} appearance={appearance} onAppearance={setAppearance} /> : panel === 'history'
          ? <HistoryPanel onClose={() => showPanel()} onOpen={openFromLibrary} />
          : panel === 'bookmarks' ? <BookmarksPanel onClose={() => showPanel()} onOpen={openFromLibrary}
              revision={bookmarkRevision} onChange={refreshBookmarks} />
          : panel === 'downloads' ? <DownloadsPanel onClose={() => showPanel()} />
          : active?.error
          ? <section className="max-w-md px-6">
              <h1 className="mb-2 text-xl font-semibold">Page unavailable</h1>
              <p role="alert" className="mb-4 text-sm text-stone-600">{active.error}</p>
              <button type="button" onClick={() => { void window.papa.navigation('retry'); }}
                className="rounded-md bg-stone-900 px-3 py-2 text-sm text-white">Try again</button>
            </section>
          : !active?.url && <h1 className="text-3xl font-semibold">New tab</h1>}
      </main>
      {assistantOpen && <AssistantSidebar responseFontSize={appearance?.responseFontSize} captureShortcut={captureForAssistant}
        onClose={() => setAssistantOpen(false)} />}
      </div>
    </div>
  );
}

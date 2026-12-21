import { app, BrowserWindow, clipboard, ClipboardItem, ipcMain, nativeImage, shell as systemShell, type IpcMainInvokeEvent, type Session, type WebContents } from 'electron';
import { chooseWindowImage } from './window-capture';
import { globalShortcut } from 'electron';
import type { createAppearanceSettings } from './appearance-settings';
import { SHELL_URL } from './shell-protocol';
import { isPageBounds, type PageSurface } from './page-surface';
import type { BrowserTabs } from './browser-tabs';
import type { TabPages } from './tab-pages';
import { resolveAddress, websiteUrl } from './address';
import { clearSiteData } from './browsing-profile';
import type { BrowserShortcuts } from './browser-shortcuts';
import type { BrowserHistory } from './browser-history';
import type { Bookmarks } from './bookmarks';
import { registerBookmarks } from './bookmark-ipc';
import type { Downloads } from './downloads';
import type { ProviderKeys } from './provider-keys';
import { isProvider } from '../shared/providers';
import type { Conversations } from './conversations';
import type { AssistantService } from './assistant-service';
import type { PageCapture } from './page-capture';
import type { AssistantMicrophone } from './assistant-microphone';
import type { Transcription } from './transcription';

export type ShellHandler = (channel: string, argc: number, call: (...args: unknown[]) => unknown) => void;

export function isTrustedShell(event: IpcMainInvokeEvent, shell: WebContents): boolean {
  return event.sender === shell
    && event.senderFrame === shell.mainFrame
    && event.senderFrame?.url === SHELL_URL;
}

type ShellServices = {
  surface: PageSurface;
  tabs: BrowserTabs;
  pages: TabPages;
  profile: Session;
  shortcuts: BrowserShortcuts;
  history: BrowserHistory;
  bookmarks: Bookmarks;
  downloads: Downloads;
  keys: ProviderKeys;
  conversations: Conversations;
  assistant: AssistantService;
  capture: PageCapture;
  microphone: AssistantMicrophone;
  transcription: Transcription;
  appearance: ReturnType<typeof createAppearanceSettings>;
  showActive(): void;
};

export function registerShellIpc(shell: WebContents, services: ShellServices): void {
  const { surface, tabs, pages, profile, shortcuts, history, bookmarks, downloads, keys, conversations,
    assistant, capture, microphone, transcription, showActive } = services;
  const channels: string[] = [];
  const handle: ShellHandler = (channel, argc, call) => {
    channels.push(channel);
    ipcMain.handle(channel, (event, ...args: unknown[]) => {
      if (!isTrustedShell(event, shell) || args.length !== argc) throw new Error('Invalid browser request.');
      return call(...args);
    });
  };
  handle('papa:appearance', 0, services.appearance.get);
  handle('papa:save-appearance', 1, services.appearance.save);
  registerBookmarks(handle, bookmarks, tabs);
  const owner = BrowserWindow.fromWebContents(shell);
  let external = false;
  const releaseExternal = () => {
    if (external) globalShortcut.unregister('Ctrl+Enter');
    external = false;
  };
  handle('papa:external-question', 1, (enable) => {
    if (typeof enable !== 'boolean') throw new Error('Invalid shortcut request.');
    if (!enable) releaseExternal();
    else if (!external && owner?.isVisible() && !owner.isMinimized()) {
      external = globalShortcut.register('Ctrl+Enter', () => {
        if (!external || owner.isDestroyed() || !owner.isVisible() || owner.isMinimized()) return;
        owner.focus();
        shell.send('papa:shortcut', 'send-prompt');
      });
    }
    return external;
  });
  owner?.once('closed', releaseExternal);
  owner?.on('hide', releaseExternal);
  owner?.on('minimize', releaseExternal);
  shell.on('did-start-loading', releaseExternal);
  shell.on('render-process-gone', releaseExternal);
  handle('papa:arm-microphone', 0, () => microphone.arm());
  handle('papa:arm-output', 0, () => microphone.armOutput());
  handle('papa:disarm-microphone', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid microphone request.');
    microphone.disarm(id);
  });
  handle('papa:transcribe-microphone', 2, (id, wav) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid conversation ID.');
    return transcription.send(id, wav);
  });
  handle('papa:stop-transcription', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid conversation ID.');
    transcription.stop(id);
  });
  handle('papa:conversations', 0, () => conversations.list());
  handle('papa:selected-conversation', 0, () => conversations.selected());
  handle('papa:select-conversation', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid conversation ID.');
    conversations.select(id);
  });
  handle('papa:delete-conversation', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid conversation ID.');
    assistant.stop(id);
    transcription.stop(id);
    capture.discard(id);
    conversations.remove(id);
    return conversations.selected();
  });
  handle('papa:capture-page', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64 || !conversations.get(id)) throw new Error('Invalid conversation ID.');
    return capture.capture(id);
  });
  handle('papa:copy-page', 2, async (id, mode) => {
    if (mode !== 'copy' && mode !== 'send') throw new Error('Invalid screenshot action.');
    if (id !== undefined && (typeof id !== 'string' || id.length > 64 || !conversations.get(id))) {
      throw new Error('Invalid conversation ID.');
    }
    const window = BrowserWindow.fromWebContents(shell);
    if (!window) return { error: 'The browser window is unavailable.' };
    let result;
    try {
      const image = await chooseWindowImage(window, mode === 'send');
      if (!image) return { cancelled: true };
      if (typeof id === 'string' && !conversations.get(id)) return { error: 'The conversation is no longer available.' };
      if (image === 'tab') return capture.capture(id);
      result = capture.previewImage(image, id);
    } catch (error) {
      return { error: error instanceof Error ? error.message : 'Unable to capture that window.' };
    }
    if (mode === 'copy' && 'dataUrl' in result) {
      const png = nativeImage.createFromDataURL(result.dataUrl).toPNG();
      await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(png)], { type: 'image/png' }) })]);
    }
    return result;
  });
  handle('papa:discard-capture', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid conversation ID.');
    capture.discard(id);
  });
  handle('papa:create-conversation', 1, (provider) => {
    if (!isProvider(provider)) throw new Error('Invalid AI provider.');
    return conversations.create(provider);
  });
  handle('papa:messages', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid conversation ID.');
    return conversations.messages(id);
  });
  handle('papa:assistant-send', 3, async (id, prompt, attachment) => {
    if (typeof id !== 'string' || id.length > 64 || typeof prompt !== 'string' || prompt.length > 16000) {
      throw new Error('Invalid assistant request.');
    }
    if (attachment !== undefined && (typeof attachment !== 'string' || attachment.length > 64)) {
      throw new Error('Invalid page attachment.');
    }
    const image = typeof attachment === 'string' ? capture.read(id, attachment) : undefined;
    if (attachment && !image) return 'This screenshot is no longer available. Capture the page again.';
    const error = await assistant.start(id, prompt, image);
    if (!error && image) capture.discard(id);
    return error;
  });
  handle('papa:assistant-stop', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid conversation ID.');
    assistant.stop(id);
  });
  handle('papa:assistant-retry', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid conversation ID.');
    return assistant.retry(id);
  });
  handle('papa:provider-status', 0, () => keys.status());
  handle('papa:save-provider-key', 2, async (provider, input) => {
    if (!isProvider(provider) || typeof input !== 'string' || input.length > 2048) throw new Error('Invalid provider key.');
    await keys.save(provider, input);
    return keys.status();
  });
  handle('papa:remove-provider-key', 1, (provider) => {
    if (!isProvider(provider)) throw new Error('Invalid provider.');
    keys.remove(provider);
    return keys.status();
  });
  handle('papa:downloads', 0, () => downloads.list());
  handle('papa:download-cancel', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid download ID.');
    downloads.cancel(id);
  });
  handle('papa:download-reveal', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid download ID.');
    return downloads.reveal(id);
  });
  handle('papa:app-version', 0, () => app.getVersion());
  handle('papa:history-list', 2, (query, offset) => {
    if (typeof query !== 'string' || query.length > 512 || typeof offset !== 'number'
      || !Number.isSafeInteger(offset) || offset < 0) throw new Error('Invalid history query.');
    return history.list(query, offset);
  });
  handle('papa:history-remove', 1, (id) => {
    if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) throw new Error('Invalid visit ID.');
    history.remove(id);
  });
  handle('papa:history-clear', 0, () => history.clear());
  handle('papa:get-shortcuts', 0, () => shortcuts.get());
  handle('papa:save-shortcuts', 1, (values) => shortcuts.save(values));
  handle('papa:reset-shortcuts', 0, () => shortcuts.reset());
  handle('papa:page-bounds', 1, (bounds) => {
    if (!isPageBounds(bounds)) throw new Error('Invalid page bounds.');
    surface.setBounds(bounds);
  });
  handle('papa:get-tabs', 0, () => tabs.snapshot());
  handle('papa:open-tab', 0, () => { tabs.open(); });
  handle('papa:select-tab', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid tab ID.');
    tabs.select(id);
  });
  handle('papa:reorder-tab', 2, (id, destination) => {
    if (typeof id !== 'string' || id.length > 64 || typeof destination !== 'number') {
      throw new Error('Invalid tab reorder request.');
    }
    tabs.reorder(id, destination);
  });
  handle('papa:close-tab', 1, (id) => {
    if (typeof id !== 'string' || id.length > 64) throw new Error('Invalid tab ID.');
    if (tabs.close(id)) pages.close(id);
  });
  handle('papa:reopen-tab', 0, async () => {
    const tab = tabs.reopen();
    if (tab?.url && !pages.get(tab.id)) await pages.navigate(tab.id, tab.url);
  });
  handle('papa:open-default-browser', 0, async () => {
    const destination = websiteUrl(pages.get(tabs.active)?.webContents.getURL() ?? '');
    if (destination) await systemShell.openExternal(destination.href);
  });
  handle('papa:page-visible', 1, (visible) => {
    if (typeof visible !== 'boolean') throw new Error('Invalid page visibility request.');
    surface.setVisible(visible);
    if (visible) showActive();
  });
  handle('papa:clear-site-data', 0, async () => {
    pages.dispose();
    await clearSiteData(profile);
  });
  handle('papa:navigation', 1, (action) => {
    if (action !== 'back' && action !== 'forward' && action !== 'reload' && action !== 'stop' && action !== 'retry') {
      throw new Error('Invalid navigation action.');
    }
    pages.control(tabs.active, action);
  });
  handle('papa:navigate', 1, async (input) => {
    if (typeof input !== 'string' || input.length > 8192) throw new Error('Invalid address.');
    const destination = resolveAddress(input);
    if (!destination) return 'Enter a website address or a search term.';
    try {
      await pages.navigate(tabs.active, destination);
    } catch {
      return 'Unable to load this page.';
    }
  });
  shell.once('destroyed', () => {
    for (const channel of channels) ipcMain.removeHandler(channel);
  });
}

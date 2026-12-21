import { app, BrowserWindow, desktopCapturer, session } from 'electron';
import squirrelStartup from 'electron-squirrel-startup';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browserWindowOptions } from './window-options';
import { registerShellScheme, serveShell, SHELL_PARTITION, SHELL_URL } from './shell-protocol';
import { registerShellIpc } from './shell-ipc';
import { openBrowsingProfile } from './browsing-profile';
import { verifyDesktopSmoke, verifyProfileCookies } from './smoke-test';
import { openBrowserDatabase } from './database';
import { PageSurface } from './page-surface';
import { BrowserTabs } from './browser-tabs';
import { TabPages } from './tab-pages';
import { installSitePermissions } from './site-permissions';
import { SettingsStore } from './settings-store';
import { TabSession } from './tab-session';
import type { BrowserSnapshot } from '../shared/shell-api';
import { BrowserShortcuts } from './browser-shortcuts';
import { createAppearanceSettings } from './appearance-settings';
import { installClickThrough } from './click-through';
import { moveWindowShortcut, registerVisibilityShortcut, revealBrowserWindow, toggleBrowserVisibility } from './window-shortcuts';
import { BrowserHistory } from './browser-history';
import { Bookmarks } from './bookmarks';
import { installDownloadDialog } from './download-dialog';
import { Downloads } from './downloads';
import { DownloadStore } from './download-store';
import { ProviderKeys } from './provider-keys';
import { Conversations } from './conversations';
import { AssistantService } from './assistant-service';
import { streamOpenAI, transcribeOpenAI } from './openai';
import { streamGemini, transcribeGemini } from './gemini';
import { PageCapture } from './page-capture';
import { AssistantMicrophone } from './assistant-microphone';
import { Transcription } from './transcription';
import { verifyUpgrade } from './upgrade-smoke';
import { verifyPublicSites } from './public-site-smoke';
import { startLicensed } from './license-gate';

registerShellScheme();
if (process.platform === 'win32') app.setAppUserModelId('com.squirrel.PapaBrowser.PapaBrowser');

const smokeTest = !app.isPackaged && app.commandLine.hasSwitch('smoke-test');
if (smokeTest) {
  app.commandLine.appendSwitch('use-fake-device-for-media-stream');
  app.setPath('userData', app.commandLine.getSwitchValue('smoke-profile')
    || mkdtempSync(join(tmpdir(), 'papa-browser-smoke-')));
  setTimeout(() => {
    console.error('Papa Browser smoke check exceeded 35 seconds.');
    process.exit(1);
  }, 35000).unref();
}

async function openWindow(): Promise<() => void> {
  const userData = app.getPath('userData');
  mkdirSync(userData, { recursive: true });
  const databasePath = join(userData, 'browser.sqlite');
  const database = openBrowserDatabase(databasePath);
  const settings = new SettingsStore(database);
  const history = new BrowserHistory(database);
  const bookmarks = new Bookmarks(database);
  const keys = new ProviderKeys(database);
  const conversations = new Conversations(database);
  const transcription = new Transcription(conversations, keys, { openai: transcribeOpenAI, gemini: transcribeGemini });
  conversations.restoreInterrupted();
  const tabSession = new TabSession(settings);
  app.once('will-quit', () => { if (database.isOpen) database.close(); });
  const shellSession = session.fromPartition(SHELL_PARTITION);
  serveShell(shellSession);
  const profile = openBrowsingProfile();
  const upgradePhase = app.commandLine.getSwitchValue('smoke-upgrade');
  if (smokeTest && (upgradePhase === 'seed' || upgradePhase === 'verify')) {
    const expectedVersion = app.commandLine.getSwitchValue('smoke-version');
    if (app.getVersion() !== expectedVersion) throw new Error('The upgrade check launched an unexpected version.');
    await verifyUpgrade(upgradePhase, profile, tabSession, bookmarks, conversations, keys);
    database.close();
    app.exit(0);
    return () => {};
  }
  const cookiePhase = app.commandLine.getSwitchValue('smoke-cookies');
  if (smokeTest && (cookiePhase === 'seed' || cookiePhase === 'verify')) {
    await verifyProfileCookies(profile, cookiePhase);
    database.close();
    app.exit(0);
    return () => {};
  }
  const window = new BrowserWindow(browserWindowOptions(smokeTest));
  if (process.platform === 'win32') window.setContentProtection(true);
  const microphone = new AssistantMicrophone(shellSession, window.webContents);
  const assistant = new AssistantService(conversations, keys, { openai: streamOpenAI, gemini: streamGemini }, (event) => {
    if (!window.webContents.isDestroyed()) window.webContents.send('papa:assistant-event', event);
  });
  const downloads = new Downloads(new DownloadStore(database), (entries) => {
    if (!window.webContents.isDestroyed()) window.webContents.send('papa:downloads-changed', entries);
  });
  const appearance = createAppearanceSettings(window, settings);
  const shortcuts = new BrowserShortcuts(window.webContents, settings, (action) => {
    if (action === 'scroll-page-up' || action === 'scroll-page-down') {
      pages.scrollPage(tabs.active, action === 'scroll-page-up' ? 'PageUp' : 'PageDown');
      return true;
    }
    return appearance.handleShortcut(action) || moveWindowShortcut(window, action);
  });
  shortcuts.attach(window.webContents);
  const surface = new PageSurface(window);
  function showActive(snapshot: BrowserSnapshot): void {
    const active = snapshot.tabs.find((tab) => tab.id === snapshot.activeId);
    pages.show(active?.error ? undefined : active?.id);
    if (active?.url && !active.error && !pages.get(active.id)) void pages.navigate(active.id, active.url);
  }
  const tabs = new BrowserTabs((snapshot) => {
    try {
      tabSession.save(snapshot);
    } catch {
      console.warn('Unable to save the current browser tabs.');
    }
    showActive(snapshot);
    if (!window.webContents.isDestroyed()) window.webContents.send('papa:tabs-changed', snapshot);
  }, smokeTest ? undefined : tabSession.read());
  const pages = new TabPages(
    profile, surface, (id, url, title) => tabs.setLocation(id, url, title),
    (id, state) => tabs.setNavigationState(id, state),
    (id, error) => tabs.setPageError(id, error),
    (activate) => tabs.open(activate),
    (id) => { tabs.close(id); },
    (contents) => {
      shortcuts.attach(contents);
      history.observe(contents);
    },
  );
  const capture = new PageCapture(() => pages.captureSource(tabs.active));
  shellSession.setDisplayMediaRequestHandler((request, grant) => {
    const output = microphone.consumeOutput();
    if (!request.userGesture || !request.audioRequested || request.frame !== window.webContents.mainFrame
        || request.frame.url !== SHELL_URL || !window.isVisible() || window.isMinimized()) {
      grant({});
      return;
    }
    if (output) {
      if (process.platform !== 'win32') return grant({});
      void desktopCapturer.getSources({ types: ['screen'], thumbnailSize: { width: 0, height: 0 } }).then((sources) => {
        const screen = sources[0];
        if (!screen || window.isDestroyed() || !window.isVisible() || request.frame !== window.webContents.mainFrame) {
          grant({});
          return;
        }
        grant({ video: screen, audio: 'loopback' });
      }, () => grant({}));
      return;
    }
    const target = pages.captureSource(tabs.active)?.contents;
    if (!target || !(new URL(target.getURL()).origin === 'https://meet.google.com'
          || (smokeTest && new URL(target.getURL()).hostname === '127.0.0.1'))) {
      grant({});
      return;
    }
    // Chromium requires a video track for getDisplayMedia. The listener immediately stops it.
    grant({ video: target.mainFrame, audio: target.mainFrame, enableLocalEcho: true });
  });
  tabSession.save(tabs.snapshot());
  window.once('close', () => pages.dispose());
  window.once('close', () => {
    assistant.interruptAll();
    transcription.stopAll();
  });
  const clickThrough = process.platform === 'win32' && (!smokeTest || app.commandLine.hasSwitch('smoke-click-through'))
    ? installClickThrough(window) : undefined;
  const restoreWindow = () => {
    clickThrough?.reset();
    revealBrowserWindow(window);
  };
  app.on('second-instance', restoreWindow);
  window.once('closed', () => app.off('second-instance', restoreWindow));
  installSitePermissions(profile, window, (contents) => pages.get(tabs.active)?.webContents === contents);
  installDownloadDialog(profile, (contents) => pages.owns(contents), (item) => downloads.start(item));
  registerShellIpc(window.webContents, {
    surface, tabs, pages, profile, shortcuts, history, bookmarks, downloads, keys, conversations,
    assistant, capture, microphone, transcription, appearance,
    showActive: () => showActive(tabs.snapshot()),
  });
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  await window.loadURL(SHELL_URL);
  if (!smokeTest) {
    showActive(tabs.snapshot());
    if (process.platform === 'win32' && !registerVisibilityShortcut(window)) {
      console.warn('Ctrl+\\ is unavailable. Windows could not register the visibility shortcut.');
    }
  }
  if (smokeTest) {
    if (app.commandLine.hasSwitch('smoke-public-sites')) {
      await verifyPublicSites(window, tabs, pages);
      pages.dispose();
      database.close();
      app.exit(0);
      return () => {};
    }
    await verifyDesktopSmoke(window, { profile, surface, tabs, pages, downloads, conversations });
    if (clickThrough) {
      revealBrowserWindow(window);
      clickThrough.toggle();
      if (!clickThrough.isEnabled() || !window.getTitle().includes('click-through on')) {
        throw new Error('Click-through did not turn on or its shortcut is already in use.');
      }
      window.blur();
      if (!window.isAlwaysOnTop() || !window.isVisible() || window.isMinimized() || !clickThrough.isEnabled()) {
        throw new Error('The click-through window did not stay visible and on top after losing focus.');
      }
      clickThrough.toggle();
      if (clickThrough.isEnabled() || window.isAlwaysOnTop() || window.getTitle().includes('click-through on')) {
        throw new Error('Click-through did not turn off.');
      }
      window.setAlwaysOnTop(true);
      clickThrough.toggle();
      clickThrough.toggle();
      if (!window.isAlwaysOnTop()) throw new Error('Click-through did not preserve an existing always-on-top state.');
      window.setAlwaysOnTop(false);
      clickThrough.toggle();
      window.hide();
      if (clickThrough.isEnabled() || window.isAlwaysOnTop()) {
        throw new Error('Hiding Papa Browser did not reset click-through and window stacking.');
      }
    }
    if (process.platform === 'win32' && app.commandLine.hasSwitch('smoke-visibility')) {
      if (!registerVisibilityShortcut(window)) console.warn('Windows could not register Ctrl+\\ during the smoke test.');
      const before = tabs.active;
      revealBrowserWindow(window);
      toggleBrowserVisibility(window);
      if (window.isVisible()) throw new Error('The visibility toggle did not hide the browser.');
      toggleBrowserVisibility(window);
      if (!window.isVisible() || tabs.active !== before) {
        throw new Error('The visibility toggle did not restore the existing browser.');
      }
      window.hide();
    }
    pages.dispose();
    const testKey = 'windows-storage-fixture';
    await keys.save('openai', testKey);
    database.prepare('INSERT OR REPLACE INTO settings VALUES (?, ?)').run('packaged-smoke', 'saved');
    database.close();
    const reopened = openBrowserDatabase(databasePath);
    try {
      if (reopened.prepare('SELECT value FROM settings WHERE key = ?').get('packaged-smoke')?.value !== 'saved') {
        throw new Error('The packaged application could not reopen its SQLite data.');
      }
      const keys = new ProviderKeys(reopened);
      const encrypted = reopened.prepare('SELECT encrypted FROM provider_keys WHERE provider = ?').get('openai')?.encrypted;
      if (!(encrypted instanceof Uint8Array) || Buffer.from(encrypted).includes(Buffer.from(testKey))
        || await keys.read('openai') !== testKey || keys.status().gemini) {
        throw new Error('Windows-backed provider key storage did not round-trip correctly.');
      }
      keys.remove('openai');
      if (keys.status().openai) throw new Error('Provider key removal did not persist.');
    } finally {
      reopened.close();
    }
    app.exit(0);
  }
  return () => {
    assistant.interruptAll();
    transcription.stopAll();
    for (const download of downloads.list()) downloads.cancel(download.id);
    pages.dispose();
    if (!window.isDestroyed()) window.destroy();
  };
}

if (squirrelStartup) {
  app.quit();
} else if (smokeTest || app.requestSingleInstanceLock()) {
  void app.whenReady().then(async () => {
    if (smokeTest) await openWindow();
    else await startLicensed(openWindow);
  }).catch((error: unknown) => {
    console.error('Papa Browser failed to start.', error);
    app.exit(1);
  });
} else {
  app.quit();
}

app.on('window-all-closed', () => app.quit());

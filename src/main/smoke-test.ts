import { createServer } from 'node:http';
import { verifyAssistantControls } from './assistant-smoke';
import { createServer as createTlsServer } from 'node:https';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { app, type BrowserWindow, type DownloadItem, type Session, type WebContents } from 'electron';
import { clearSiteData, createBrowsingView } from './browsing-profile';
import type { PageSurface } from './page-surface';
import type { BrowserTabs } from './browser-tabs';
import type { TabPages } from './tab-pages';
import type { Downloads } from './downloads';
import type { Conversations } from './conversations';

type SmokeServices = {
  profile: Session;
  surface: PageSurface;
  tabs: BrowserTabs;
  pages: TabPages;
  downloads: Downloads;
  conversations: Conversations;
};

async function verifyCertificateRejection(contents: WebContents, fixture: string): Promise<void> {
  const pfx = await readFile(fixture);
  await using server = createTlsServer({ pfx }, (_request, response) => { response.end('Local certificate fixture'); });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('TLS fixture server has no port.');
  const rejected = await contents.loadURL(`https://127.0.0.1:${address.port}/`).then(
    () => false, (error: unknown) => String(error).includes('ERR_CERT_'),
  );
  if (!rejected) throw new Error('Chromium accepted an untrusted certificate.');
}

export async function verifyProfileCookies(profile: Session, phase: 'seed' | 'verify'): Promise<void> {
  const url = 'https://cookie-fixture.invalid/';
  const name = 'session';
  if (phase === 'seed') {
    await profile.cookies.set({
      url, name, value: 'fixture', secure: true, httpOnly: true, expirationDate: Date.now() / 1000 + 3600,
    });
    await profile.cookies.flushStore();
    return;
  }
  const restored = await profile.cookies.get({ url, name });
  if (restored[0]?.value !== 'fixture') throw new Error('Persistent site cookie missing after restart.');
  await clearSiteData(profile);
  if ((await profile.cookies.get({ url, name })).length) throw new Error('Site-data clearing left a cookie behind.');
}

async function verifyDownload(profile: Session, contents: WebContents, url: string): Promise<void> {
  const destination = join(app.getPath('userData'), 'papa-fixture.txt');
  profile.once('will-download', (_event, item) => {
    // The smoke test supplies the path that the user would choose in the native save dialog.
    if (item.getSaveDialogOptions().title === 'Save download') item.setSavePath(destination);
    else item.cancel();
  });
  const started = once(profile, 'will-download', { signal: AbortSignal.timeout(8000) });
  contents.downloadURL(url);
  const [, raw] = await started;
  const item = raw as DownloadItem;
  const outcome = item.getState() === 'progressing'
    ? (await once(item, 'done', { signal: AbortSignal.timeout(8000) }))[1] : item.getState();
  if (outcome !== 'completed' || await readFile(destination, 'utf8') !== 'Papa Browser fixture download') {
    throw new Error('The browser did not save the fixture file to the selected destination.');
  }
}

export async function verifyDesktopSmoke(window: BrowserWindow, services: SmokeServices): Promise<void> {
  const { profile, surface, tabs, pages, downloads, conversations } = services;
  const shellReady: unknown = await window.webContents.executeJavaScript(
    `(async () => isSecureContext
      && Boolean(document.querySelector('input[aria-label="Search Google or enter a URL"]'))
      && typeof require === 'undefined'
      && typeof (await window.papa.appVersion()) === 'string')()`,
  );
  if (shellReady !== true) throw new Error('Browser shell did not load in its trusted context.');
  const keyStatus: unknown = await window.webContents.executeJavaScript(`(async () => {
    const saved = await window.papa.saveProviderKey('gemini', 'settings-ipc-fixture');
    const removed = await window.papa.removeProviderKey('gemini');
    return saved.gemini && !removed.gemini && Object.keys(saved).sort().join(',') === 'gemini,openai';
  })()`);
  if (keyStatus !== true) throw new Error('AI key settings IPC did not preserve the status-only contract.');
  const assistantSettingsReady: unknown = await window.webContents.executeJavaScript(`(async () => {
    const button = (label) => Array.from(document.querySelectorAll('button'))
      .find((element) => element.textContent.trim() === label);
    button('AI settings').click();
    for (let ticks = 0; ticks < 100; ticks++) {
      const keys = ['openai', 'gemini'].every((provider) =>
        document.querySelector('input[type="password"]#key-' + provider));
      const bindings = await window.papa.getShortcuts();
      const shortcuts = Object.entries(bindings).every(([action, chord]) =>
        document.querySelector('input[name="' + action + '"]')?.value === chord);
      if (keys && shortcuts) {
        button('Back to browser').click();
        return true;
      }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    return false;
  })()`);
  if (assistantSettingsReady !== true) throw new Error('AI settings did not load keys and shortcut controls.');
  const appearanceReady: unknown = await window.webContents.executeJavaScript(`(async () => {
    try {
      const saved = await window.papa.saveAppearance({ theme: 'dark', opacity: 75, responseFontSize: 22, hideFromTaskbar: true });
      const read = await window.papa.getAppearance();
      return saved.theme === 'dark' && read.responseFontSize === 22 && read.opacity === 75 && read.hideFromTaskbar;
    } catch { return false; }
  })()`);
  if (appearanceReady !== true || Math.abs(window.getOpacity() - 0.75) > 0.01) {
    throw new Error('Appearance settings did not persist or apply to the window.');
  }
  for (const [key, expected] of [['J', 0.70], ['K', 0.75]] as const) {
    window.webContents.emit('before-input-event', { preventDefault() {} }, {
      type: 'keyDown', key, control: true, shift: true, alt: false, meta: false, isAutoRepeat: false,
    });
    if (Math.abs(window.getOpacity() - expected) > 0.01) throw new Error(`The ${key} opacity shortcut failed.`);
  }
  const taskbarReset: unknown = await window.webContents.executeJavaScript(`(async () => {
    const current = await window.papa.getAppearance();
    const reset = await window.papa.saveAppearance({ theme: 'system', opacity: 100, responseFontSize: 14, hideFromTaskbar: false });
    return current.hideFromTaskbar && !reset.hideFromTaskbar;
  })()`);
  if (taskbarReset !== true) throw new Error('Appearance reset did not restore the taskbar setting.');
  const conversationReady: unknown = await window.webContents.executeJavaScript(`(async () => {
    const created = await window.papa.createConversation('gemini');
    const list = await window.papa.getConversations();
    return list.some((item) => item.id === created.id && item.provider === 'gemini')
      && (await window.papa.getMessages(created.id)).length === 0;
  })()`);
  if (conversationReady !== true) throw new Error('Sidebar conversation operations failed.');
  const conversationId = conversations.selected();
  if (!conversationId) throw new Error('The test conversation was not selected.');
  const { reply } = conversations.beginTurn(conversationId, 'Show formatting as text.');
  conversations.saveReply(reply.id, '<em>Formatting fixture</em>', 'complete');
  const microphoneReady: unknown = await window.webContents.executeJavaScript(`(async () => {
    let denied = false;
    try {
      const unexpected = await navigator.mediaDevices.getUserMedia({ audio: true });
      unexpected.getTracks().forEach((track) => track.stop());
    } catch { denied = true; }
    const lease = await window.papa.armMicrophone();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      const tracks = stream.getTracks();
      tracks.forEach((track) => track.stop());
      return denied && tracks.length === 1 && tracks[0].kind === 'audio' && tracks[0].readyState === 'ended';
    } finally { await window.papa.disarmMicrophone(lease); }
  })()`);
  if (microphoneReady !== true) throw new Error('Assistant microphone did not enforce per-recording permission.');
  const recordedAndDiscarded: unknown = await window.webContents.executeJavaScript(`(async () => {
    const button = (label) => Array.from(document.querySelectorAll('button'))
      .find((element) => (element.getAttribute('aria-label') || element.textContent).trim().startsWith(label));
    const wait = async (find) => {
      for (let ticks = 0; ticks < 100; ticks++) {
        const found = find();
        if (found) return found;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error('Microphone UI did not reach its expected state.');
    };
    button('Assistant').click();
    await wait(() => Array.from(document.querySelectorAll('aside p'))
      .some((paragraph) => paragraph.textContent === '<em>Formatting fixture</em>' && !paragraph.querySelector('em')));
    (await wait(() => button('Record mic'))).click();
    const stop = await wait(() => button('Stop microphone'));
    await new Promise((resolve) => setTimeout(resolve, 700));
    stop.click();
    (await wait(() => button('Transcribe with Gemini')));
    button('Discard recording').click();
    await wait(() => !button('Transcribe with Gemini'));
    button('Close assistant').click();
    return true;
  })()`);
  if (recordedAndDiscarded !== true) throw new Error('The microphone clip was not discarded.');
  const tabsReady: unknown = await window.webContents.executeJavaScript(
    `(async () => {
      const first = await window.papa.getTabs();
      await window.papa.openTab();
      const second = await window.papa.getTabs();
      return first.tabs.length === 1 && second.tabs.length === 2 && first.activeId !== second.activeId;
    })()`,
  );
  if (tabsReady !== true) throw new Error('Opening a new tab failed.');

  await using server = createServer((request, response) => {
    if (request.url === '/download') {
      response.writeHead(200, {
        'Content-Type': 'text/plain',
        'Content-Disposition': 'attachment; filename="papa-fixture.txt"',
      });
      response.end('Papa Browser fixture download');
      return;
    }
    if (request.url === '/missing') {
      response.destroy();
      return;
    }
    response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    response.end('<!doctype html><title>Papa Browser fixture</title>');
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server has no HTTP address.');

  const view = createBrowsingView(profile);
  surface.setView(view);
  try {
    await window.webContents.executeJavaScript('window.papa.setPageBounds({ x: 0, y: 50, width: 400, height: 300 })');
    const bounds = view.getBounds();
    if (bounds.width !== 400 || bounds.height !== 300 || bounds.y !== 50) {
      throw new Error('Website view did not match the requested content bounds.');
    }
    await view.webContents.loadURL(`http://127.0.0.1:${address.port}/`);
    const siteReady: unknown = await view.webContents.executeJavaScript(
      `document.title === 'Papa Browser fixture'
        && typeof require === 'undefined'
        && typeof process === 'undefined'
        && typeof window.papa === 'undefined'`,
    );
    if (siteReady !== true || !profile.storagePath) throw new Error('Website isolation check failed.');
  } finally {
    surface.setView();
    view.webContents.close();
  }

  const url = `http://127.0.0.1:${address.port}/`;
  const navigationError: unknown = await window.webContents.executeJavaScript(
    `window.papa.navigate(${JSON.stringify(url)})`,
  );
  const activePage = pages.get(tabs.active);
  if (navigationError || activePage?.webContents.getURL() !== url) {
    throw new Error('Address-bar navigation to the fixture failed.');
  }
  const loadedTab = tabs.active;
  const previousTab = tabs.snapshot().tabs[0]!.id;
  await window.webContents.executeJavaScript(`window.papa.selectTab(${JSON.stringify(previousTab)})`);
  await window.webContents.executeJavaScript(`window.papa.selectTab(${JSON.stringify(loadedTab)})`);
  if (tabs.active !== loadedTab || pages.get(loadedTab) !== activePage || activePage.webContents.getURL() !== url) {
    throw new Error('Switching tabs failed to preserve the existing page.');
  }
  await window.webContents.executeJavaScript(`window.papa.navigate(${JSON.stringify(new URL('/second', url).href)})`);
  const back = once(activePage.webContents, 'did-navigate', { signal: AbortSignal.timeout(5000) });
  await window.webContents.executeJavaScript("window.papa.navigation('back')");
  await back;
  if (activePage.webContents.getURL() !== url || !activePage.webContents.navigationHistory.canGoForward()) {
    throw new Error('Chromium back and forward state did not match the visited pages.');
  }
  const popupUrl = new URL('/popup', url).href;
  await activePage.webContents.executeJavaScript(
    `Boolean(window.open(${JSON.stringify(popupUrl)}, '_blank'))`,
    true,
  );
  const popup = pages.get(tabs.active)?.webContents;
  if (!popup || popup === activePage.webContents || popup.session !== profile) {
    throw new Error('Website popup did not open in a managed browser tab.');
  }
  if (popup.getURL() !== popupUrl || popup.isLoading()) {
    await once(popup, 'did-finish-load', { signal: AbortSignal.timeout(5000) });
  }
  const isolated: unknown = await popup.executeJavaScript(
    "Boolean(window.opener) && typeof window.papa === 'undefined' && typeof require === 'undefined'",
  );
  if (popup.getURL() !== popupUrl || isolated !== true) {
    throw new Error('The managed popup did not keep the expected website context.');
  }
  const siteMediaDenied: unknown = await popup.executeJavaScript(`(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      return false;
    } catch { return true; }
  })()`);
  if (siteMediaDenied !== true) throw new Error('An HTTP website received microphone access.');
  await verifyDownload(profile, popup, new URL('/download', url).href);
  popup.backgroundThrottling = false;
  const pageCapture: unknown = await window.webContents.executeJavaScript(`(async () => {
    const conversation = (await window.papa.getConversations())[0];
    const shot = await window.papa.capturePage(conversation.id);
    await window.papa.discardCapture(conversation.id);
    return typeof shot.dataUrl === 'string' && shot.dataUrl.startsWith('data:image/jpeg;base64,');
  })()`);
  if (pageCapture !== true) throw new Error('Active-tab viewport capture failed.');
  if (app.commandLine.hasSwitch('smoke-assistant')) await verifyAssistantControls(window, popup);
  if (downloads.list()[0]?.status !== 'completed') throw new Error('Completed download was absent from the download list.');
  if (app.commandLine.hasSwitch('smoke-page-shortcuts')) {
    const contents = popup;
    window.show();
    window.focus();
    contents.focus();
    await contents.executeJavaScript("document.body.style.minHeight = '400vh';");
    contents.sendInputEvent({ type: 'keyDown', keyCode: 'J', modifiers: ['alt'] });
    contents.sendInputEvent({ type: 'keyUp', keyCode: 'J', modifiers: ['alt'] });
    await contents.executeJavaScript(`(async () => {
      for (let ticks = 0; ticks < 80; ticks++) {
        if (window.scrollY > 0) return;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      throw new Error('Alt+J did not scroll the website.');
    })()`);
    contents.sendInputEvent({ type: 'keyDown', keyCode: 'K', modifiers: ['alt'] });
    contents.sendInputEvent({ type: 'keyUp', keyCode: 'K', modifiers: ['alt'] });
    await contents.executeJavaScript(`(async () => {
      for (let ticks = 0; ticks < 80; ticks++) {
        if (window.scrollY === 0) return;
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      throw new Error('Alt+K did not scroll back to the top.');
    })()`);
    for (const [keyCode, opacity] of [['J', 0.95], ['K', 1]] as const) {
      contents.sendInputEvent({ type: 'keyDown', keyCode, modifiers: ['control', 'shift'] });
      contents.sendInputEvent({ type: 'keyUp', keyCode, modifiers: ['control', 'shift'] });
      for (let ticks = 0; ticks < 40 && Math.abs(window.getOpacity() - opacity) > 0.01; ticks++) {
        await new Promise((resolve) => setTimeout(resolve, 25));
      }
      if (Math.abs(window.getOpacity() - opacity) > 0.01) throw new Error(`Opacity did not change with Ctrl+Shift+${keyCode}.`);
    }
    window.hide();
  }
  const tlsFixture = app.commandLine.getSwitchValue('smoke-tls-pfx');
  if (tlsFixture) await verifyCertificateRejection(popup, tlsFixture);
  await window.webContents.executeJavaScript(`window.papa.navigate(${JSON.stringify(new URL('/missing', url).href)})`);
  if (!tabs.snapshot().tabs.find((tab) => tab.id === tabs.active)?.error) {
    throw new Error('A failed main-frame load did not reach the active tab.');
  }
}

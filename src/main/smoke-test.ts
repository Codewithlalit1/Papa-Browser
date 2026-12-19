import { createServer } from 'node:http';
import { once } from 'node:events';
import type { BrowserWindow, Session } from 'electron';
import { clearSiteData, createBrowsingView } from './browsing-profile';
import type { PageSurface } from './page-surface';
import type { BrowserTabs } from './browser-tabs';
import type { TabPages } from './tab-pages';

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

export async function verifyDesktopSmoke(
  window: BrowserWindow, profile: Session, surface: PageSurface, tabs: BrowserTabs, pages: TabPages,
): Promise<void> {
  const shellReady: unknown = await window.webContents.executeJavaScript(
    `(async () => isSecureContext
      && Boolean(document.querySelector('input[aria-label="Search Google or enter a URL"]'))
      && typeof require === 'undefined'
      && typeof (await window.papa.appVersion()) === 'string')()`,
  );
  if (shellReady !== true) throw new Error('Browser shell did not load in its trusted context.');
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
  await window.webContents.executeJavaScript(`window.papa.navigate(${JSON.stringify(new URL('/missing', url).href)})`);
  if (!tabs.snapshot().tabs.find((tab) => tab.id === tabs.active)?.error) {
    throw new Error('A failed main-frame load did not reach the active tab.');
  }
}

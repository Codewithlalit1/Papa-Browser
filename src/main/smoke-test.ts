import { createServer } from 'node:http';
import type { BrowserWindow, Session } from 'electron';
import { createBrowsingView } from './browsing-profile';

export async function verifyDesktopSmoke(window: BrowserWindow, profile: Session): Promise<void> {
  const shellReady: unknown = await window.webContents.executeJavaScript(
    `(async () => isSecureContext
      && Boolean(document.querySelector('input[aria-label="Search Google or enter a URL"]'))
      && typeof require === 'undefined'
      && typeof (await window.papa.appVersion()) === 'string')()`,
  );
  if (shellReady !== true) throw new Error('Browser shell did not load in its trusted context.');

  await using server = createServer((_req, response) => {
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
  window.contentView.addChildView(view);
  view.setBounds({ x: 0, y: 50, width: 400, height: 300 });
  try {
    await view.webContents.loadURL(`http://127.0.0.1:${address.port}/`);
    const siteReady: unknown = await view.webContents.executeJavaScript(
      `document.title === 'Papa Browser fixture'
        && typeof require === 'undefined'
        && typeof process === 'undefined'
        && typeof window.papa === 'undefined'`,
    );
    if (siteReady !== true || !profile.storagePath) throw new Error('Website isolation check failed.');
  } finally {
    window.contentView.removeChildView(view);
    view.webContents.close();
  }
}

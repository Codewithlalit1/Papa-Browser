import { app, BrowserWindow, session } from 'electron';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browserWindowOptions } from './window-options';
import { registerShellScheme, serveShell, SHELL_PARTITION, SHELL_URL } from './shell-protocol';
import { registerShellIpc } from './shell-ipc';
import { openBrowsingProfile } from './browsing-profile';
import { verifyDesktopSmoke } from './smoke-test';
import { openBrowserDatabase } from './database';

registerShellScheme();

const smokeTest = app.commandLine.hasSwitch('smoke-test');
if (smokeTest) app.setPath('userData', mkdtempSync(join(tmpdir(), 'papa-browser-smoke-')));

async function openWindow(): Promise<void> {
  const userData = app.getPath('userData');
  mkdirSync(userData, { recursive: true });
  const database = openBrowserDatabase(join(userData, 'browser.sqlite'));
  app.once('will-quit', () => database.close());
  serveShell(session.fromPartition(SHELL_PARTITION));
  const profile = openBrowsingProfile();
  const window = new BrowserWindow(browserWindowOptions(smokeTest));
  registerShellIpc(window.webContents);
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  await window.loadURL(SHELL_URL);
  if (smokeTest) {
    await verifyDesktopSmoke(window, profile);
    database.close();
    app.exit(0);
  }
}

void app.whenReady().then(openWindow).catch((error: unknown) => {
  console.error('Papa Browser failed to start.', error);
  app.exit(1);
});

app.on('window-all-closed', () => app.quit());

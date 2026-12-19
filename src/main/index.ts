import { app, BrowserWindow, session } from 'electron';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browserWindowOptions } from './window-options';
import { registerShellScheme, serveShell, SHELL_PARTITION, SHELL_URL } from './shell-protocol';
import { registerShellIpc } from './shell-ipc';
import { openBrowsingProfile } from './browsing-profile';
import { verifyDesktopSmoke } from './smoke-test';

registerShellScheme();

const smokeTest = app.commandLine.hasSwitch('smoke-test');
if (smokeTest) app.setPath('userData', mkdtempSync(join(tmpdir(), 'papa-browser-smoke-')));

async function openWindow(): Promise<void> {
  serveShell(session.fromPartition(SHELL_PARTITION));
  const profile = openBrowsingProfile();
  const window = new BrowserWindow(browserWindowOptions(smokeTest));
  registerShellIpc(window.webContents);
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  await window.loadURL(SHELL_URL);
  if (smokeTest) {
    await verifyDesktopSmoke(window, profile);
    app.exit(0);
  }
}

void app.whenReady().then(openWindow).catch((error: unknown) => {
  console.error('Papa Browser failed to start.', error);
  app.exit(1);
});

app.on('window-all-closed', () => app.quit());

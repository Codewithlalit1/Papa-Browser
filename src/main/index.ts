import { app, BrowserWindow, session } from 'electron';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browserWindowOptions } from './window-options';
import { registerShellScheme, serveShell, SHELL_PARTITION, SHELL_URL } from './shell-protocol';
import { registerShellIpc } from './shell-ipc';

registerShellScheme();

const smokeTest = app.commandLine.hasSwitch('smoke-test');
if (smokeTest) app.setPath('userData', mkdtempSync(join(tmpdir(), 'papa-browser-smoke-')));

async function openWindow(): Promise<void> {
  serveShell(session.fromPartition(SHELL_PARTITION));
  const window = new BrowserWindow(browserWindowOptions(smokeTest));
  registerShellIpc(window.webContents);
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  await window.loadURL(SHELL_URL);
  if (smokeTest) {
    const shellReady: unknown = await window.webContents.executeJavaScript(
      `(async () => isSecureContext
        && Boolean(document.querySelector('input[aria-label="Search Google or enter a URL"]'))
        && typeof require === 'undefined'
        && typeof (await window.papa.appVersion()) === 'string')()`,
    );
    app.exit(shellReady ? 0 : 1);
  }
}

void app.whenReady().then(openWindow).catch((error: unknown) => {
  console.error('Papa Browser failed to start.', error);
  app.exit(1);
});

app.on('window-all-closed', () => app.quit());

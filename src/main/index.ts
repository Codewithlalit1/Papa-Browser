import { app, BrowserWindow, session } from 'electron';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browserWindowOptions } from './window-options';
import { registerShellScheme, serveShell, SHELL_PARTITION, SHELL_URL } from './shell-protocol';

registerShellScheme();

const smokeTest = app.commandLine.hasSwitch('smoke-test');
if (smokeTest) app.setPath('userData', mkdtempSync(join(tmpdir(), 'papa-browser-smoke-')));

async function openWindow(): Promise<void> {
  serveShell(session.fromPartition(SHELL_PARTITION));
  const window = new BrowserWindow(browserWindowOptions(smokeTest));
  window.webContents.on('will-navigate', (event) => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  await window.loadURL(SHELL_URL);
  if (smokeTest) {
    const shellReady: unknown = await window.webContents.executeJavaScript(
      "location.href === 'papa://app/' && isSecureContext && Boolean(document.querySelector('input[aria-label=\"Search Google or enter a URL\"]'))",
    );
    app.exit(shellReady ? 0 : 1);
  }
}

void app.whenReady().then(openWindow).catch((error: unknown) => {
  console.error('Papa Browser failed to start.', error);
  app.exit(1);
});

app.on('window-all-closed', () => app.quit());

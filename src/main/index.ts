import { app, BrowserWindow } from 'electron';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { browserWindowOptions } from './window-options';

const smokeTest = app.commandLine.hasSwitch('smoke-test');
if (smokeTest) app.setPath('userData', mkdtempSync(join(tmpdir(), 'papa-browser-smoke-')));

async function openWindow(): Promise<void> {
  const window = new BrowserWindow(browserWindowOptions(smokeTest));

  await window.loadFile(join(__dirname, '../renderer/index.html'));
  if (smokeTest) {
    const shellReady: unknown = await window.webContents.executeJavaScript(
      "Boolean(document.querySelector('input[aria-label=\"Search Google or enter a URL\"]'))",
    );
    app.exit(shellReady ? 0 : 1);
  }
}

void app.whenReady().then(openWindow).catch((error: unknown) => {
  console.error('Papa Browser failed to start.', error);
  app.exit(1);
});

app.on('window-all-closed', () => app.quit());

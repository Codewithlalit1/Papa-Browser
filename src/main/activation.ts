import { BrowserWindow, ipcMain } from 'electron';
import { join } from 'node:path';

export function activationWindow(reason: string, submit: (key?: string) => Promise<string>) {
  const window = new BrowserWindow({
    title: 'Activate Papa Browser', width: 480, height: 430, autoHideMenuBar: true,
    webPreferences: { preload: join(__dirname, '../preload/activation.js'), sandbox: true,
      partition: 'activation', nodeIntegration: false, contextIsolation: true },
  });
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  ipcMain.handle('license:submit', (event, key: unknown) => {
    if (event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) throw new Error('Denied');
    if (key !== undefined && (typeof key !== 'string' || !/^PB-[\w-]{43}$/.test(key))) return 'Check the complete license key.';
    return submit(key);
  });
  window.once('closed', () => ipcMain.removeHandler('license:submit'));
  // Only internal status strings are used here. The isolated preload exposes no browser APIs.
  const html = `<!doctype html><html lang="en"><meta charset="utf-8">
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; form-action 'none'">
    <style>body{font:15px/1.5 system-ui;color:#22352b;background:#fafbf9;margin:32px}
    fieldset{border:0;padding:0;margin:0}input,button{box-sizing:border-box;padding:11px;border:1px solid #b9c6bd;border-radius:8px;font:inherit}
    input{display:block;width:100%;margin:6px 0 16px}button{cursor:pointer;color:white;background:#174d39}
    #retry{background:white;color:#174d39}output{display:block;margin-top:14px}</style>
    <h1>Activate Papa Browser</h1><form><fieldset>
    <label>License key<input type="password" autocomplete="off" maxlength="46" required autofocus></label>
    <button>Activate</button> <button type="button" id="retry">Retry saved license</button>
    </fieldset><output role="status">${reason}</output></form></html>`;
  void window.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  return window;
}

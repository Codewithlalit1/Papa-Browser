import { app, ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron';
import { SHELL_URL } from './shell-protocol';

export function isTrustedShell(event: IpcMainInvokeEvent, shell: WebContents): boolean {
  return event.sender === shell
    && event.senderFrame === shell.mainFrame
    && event.senderFrame?.url === SHELL_URL;
}

export function registerShellIpc(shell: WebContents): void {
  ipcMain.handle('papa:app-version', (event, ...args: unknown[]) => {
    if (!isTrustedShell(event, shell) || args.length !== 0) {
      throw new Error('Invalid application version request.');
    }
    return app.getVersion();
  });
  shell.once('destroyed', () => ipcMain.removeHandler('papa:app-version'));
}

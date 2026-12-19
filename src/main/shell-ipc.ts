import { app, ipcMain, type IpcMainInvokeEvent, type WebContents } from 'electron';
import { SHELL_URL } from './shell-protocol';
import { isPageBounds, type PageSurface } from './page-surface';
import type { BrowserTabs } from './browser-tabs';

export function isTrustedShell(event: IpcMainInvokeEvent, shell: WebContents): boolean {
  return event.sender === shell
    && event.senderFrame === shell.mainFrame
    && event.senderFrame?.url === SHELL_URL;
}

export function registerShellIpc(shell: WebContents, surface: PageSurface, tabs: BrowserTabs): void {
  const channels: string[] = [];
  const handle = (channel: string, argc: number, call: (...args: unknown[]) => unknown) => {
    channels.push(channel);
    ipcMain.handle(channel, (event, ...args: unknown[]) => {
      if (!isTrustedShell(event, shell) || args.length !== argc) throw new Error('Invalid browser request.');
      return call(...args);
    });
  };
  handle('papa:app-version', 0, () => app.getVersion());
  handle('papa:page-bounds', 1, (bounds) => {
    if (!isPageBounds(bounds)) throw new Error('Invalid page bounds.');
    surface.setBounds(bounds);
  });
  handle('papa:get-tabs', 0, () => tabs.snapshot());
  handle('papa:open-tab', 0, () => tabs.open());
  shell.once('destroyed', () => {
    for (const channel of channels) ipcMain.removeHandler(channel);
  });
}

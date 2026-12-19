import { contextBridge, ipcRenderer } from 'electron';
import type { ShellApi } from '../shared/shell-api';

const api: ShellApi = {
  appVersion: () => ipcRenderer.invoke('papa:app-version'),
  setPageBounds: (bounds) => ipcRenderer.invoke('papa:page-bounds', bounds),
};

contextBridge.exposeInMainWorld('papa', api);

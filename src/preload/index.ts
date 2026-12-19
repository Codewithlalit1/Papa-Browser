import { contextBridge, ipcRenderer } from 'electron';
import type { ShellApi } from '../shared/shell-api';

const api: ShellApi = {
  appVersion: () => ipcRenderer.invoke('papa:app-version'),
};

contextBridge.exposeInMainWorld('papa', api);

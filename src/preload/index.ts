import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { BrowserSnapshot, ShellApi } from '../shared/shell-api';

const api: ShellApi = {
  appVersion: () => ipcRenderer.invoke('papa:app-version'),
  setPageBounds: (bounds) => ipcRenderer.invoke('papa:page-bounds', bounds),
  getTabs: () => ipcRenderer.invoke('papa:get-tabs'),
  openTab: () => ipcRenderer.invoke('papa:open-tab'),
  selectTab: (id) => ipcRenderer.invoke('papa:select-tab', id),
  reorderTab: (id, destination) => ipcRenderer.invoke('papa:reorder-tab', id, destination),
  closeTab: (id) => ipcRenderer.invoke('papa:close-tab', id),
  reopenTab: () => ipcRenderer.invoke('papa:reopen-tab'),
  openInDefaultBrowser: () => ipcRenderer.invoke('papa:open-default-browser'),
  setPageVisible: (visible) => ipcRenderer.invoke('papa:page-visible', visible),
  clearSiteData: () => ipcRenderer.invoke('papa:clear-site-data'),
  navigate: (input) => ipcRenderer.invoke('papa:navigate', input),
  navigation: (action) => ipcRenderer.invoke('papa:navigation', action),
  onTabsChanged: (listener) => {
    const onChange = (_event: IpcRendererEvent, snapshot: BrowserSnapshot) => listener(snapshot);
    ipcRenderer.on('papa:tabs-changed', onChange);
    return () => ipcRenderer.removeListener('papa:tabs-changed', onChange);
  },
};

contextBridge.exposeInMainWorld('papa', api);

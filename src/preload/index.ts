import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import type { BrowserSnapshot, ShellApi } from '../shared/shell-api';
import type { ShortcutAction } from '../shared/shortcuts';
import type { DownloadEntry } from '../shared/library';
import type { AssistantEvent } from '../shared/assistant';
import type { Appearance } from '../shared/appearance';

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
  providerStatus: () => ipcRenderer.invoke('papa:provider-status'),
  saveProviderKey: (provider, key) => ipcRenderer.invoke('papa:save-provider-key', provider, key),
  removeProviderKey: (provider) => ipcRenderer.invoke('papa:remove-provider-key', provider),
  getConversations: () => ipcRenderer.invoke('papa:conversations'),
  getSelectedConversation: () => ipcRenderer.invoke('papa:selected-conversation'),
  selectConversation: (id) => ipcRenderer.invoke('papa:select-conversation', id),
  deleteConversation: (id) => ipcRenderer.invoke('papa:delete-conversation', id),
  createConversation: (provider) => ipcRenderer.invoke('papa:create-conversation', provider),
  getMessages: (id) => ipcRenderer.invoke('papa:messages', id),
  sendMessage: (id, prompt, attachment) => ipcRenderer.invoke('papa:assistant-send', id, prompt, attachment),
  stopMessage: (id) => ipcRenderer.invoke('papa:assistant-stop', id),
  retryMessage: (id) => ipcRenderer.invoke('papa:assistant-retry', id),
  capturePage: (id) => ipcRenderer.invoke('papa:capture-page', id),
  copyPage: (id) => ipcRenderer.invoke('papa:copy-page', id, 'copy'),
  chooseScreenshot: (id) => ipcRenderer.invoke('papa:copy-page', id, 'send'),
  externalQuestion: (enable) => ipcRenderer.invoke('papa:external-question', enable),
  getAppearance: () => ipcRenderer.invoke('papa:appearance'),
  saveAppearance: (appearance) => ipcRenderer.invoke('papa:save-appearance', appearance),
  onAppearanceChanged: (listener) => {
    const handler = (_event: IpcRendererEvent, appearance: Appearance, kind?: 'font') => listener(appearance, kind);
    ipcRenderer.on('papa:appearance-changed', handler);
    return () => ipcRenderer.removeListener('papa:appearance-changed', handler);
  },
  discardCapture: (id) => ipcRenderer.invoke('papa:discard-capture', id),
  armMicrophone: () => ipcRenderer.invoke('papa:arm-microphone'),
  armOutput: () => ipcRenderer.invoke('papa:arm-output'),
  disarmMicrophone: (id) => ipcRenderer.invoke('papa:disarm-microphone', id),
  transcribeMicrophone: (id, wav) => ipcRenderer.invoke('papa:transcribe-microphone', id, wav),
  stopTranscription: (id) => ipcRenderer.invoke('papa:stop-transcription', id),
  onAssistantEvent: (listener) => {
    const handler = (_event: IpcRendererEvent, message: AssistantEvent) => listener(message);
    ipcRenderer.on('papa:assistant-event', handler);
    return () => ipcRenderer.removeListener('papa:assistant-event', handler);
  },
  history: (query, offset) => ipcRenderer.invoke('papa:history-list', query, offset),
  removeVisit: (id) => ipcRenderer.invoke('papa:history-remove', id),
  clearHistory: () => ipcRenderer.invoke('papa:history-clear'),
  getBookmarks: () => ipcRenderer.invoke('papa:bookmarks'),
  isBookmarked: (url) => ipcRenderer.invoke('papa:is-bookmarked', url),
  toggleBookmark: () => ipcRenderer.invoke('papa:toggle-bookmark'),
  editBookmark: (previous, url, title) => ipcRenderer.invoke('papa:edit-bookmark', previous, url, title),
  removeBookmark: (url) => ipcRenderer.invoke('papa:remove-bookmark', url),
  getDownloads: () => ipcRenderer.invoke('papa:downloads'),
  cancelDownload: (id) => ipcRenderer.invoke('papa:download-cancel', id),
  revealDownload: (id) => ipcRenderer.invoke('papa:download-reveal', id),
  onDownloadsChanged: (listener) => {
    const handler = (_event: IpcRendererEvent, entries: DownloadEntry[]) => listener(entries);
    ipcRenderer.on('papa:downloads-changed', handler);
    return () => ipcRenderer.removeListener('papa:downloads-changed', handler);
  },
  getShortcuts: () => ipcRenderer.invoke('papa:get-shortcuts'),
  saveShortcuts: (shortcuts) => ipcRenderer.invoke('papa:save-shortcuts', shortcuts),
  resetShortcuts: () => ipcRenderer.invoke('papa:reset-shortcuts'),
  onShortcut: (listener) => {
    const handler = (_event: IpcRendererEvent, action: ShortcutAction) => listener(action);
    ipcRenderer.on('papa:shortcut', handler);
    return () => ipcRenderer.removeListener('papa:shortcut', handler);
  },
  navigate: (input) => ipcRenderer.invoke('papa:navigate', input),
  navigation: (action) => ipcRenderer.invoke('papa:navigation', action),
  onTabsChanged: (listener) => {
    const onChange = (_event: IpcRendererEvent, snapshot: BrowserSnapshot) => listener(snapshot);
    ipcRenderer.on('papa:tabs-changed', onChange);
    return () => ipcRenderer.removeListener('papa:tabs-changed', onChange);
  },
};

contextBridge.exposeInMainWorld('papa', api);

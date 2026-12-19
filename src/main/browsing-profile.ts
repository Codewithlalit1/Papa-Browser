import { session, type BrowserWindowConstructorOptions, type Session, type WebPreferences, WebContentsView } from 'electron';

const BROWSING_PARTITION = 'persist:papa-browser';

export function openBrowsingProfile(): Session {
  const profile = session.fromPartition(BROWSING_PARTITION);
  profile.setPermissionCheckHandler(() => false);
  profile.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  profile.setDisplayMediaRequestHandler((_request, callback) => callback({}));
  profile.setDevicePermissionHandler(() => false);
  return profile;
}

export async function clearSiteData(profile: Session): Promise<void> {
  await profile.clearStorageData();
  await profile.clearCache();
  await profile.cookies.flushStore();
}

export function guestPreferences(profile: Session): WebPreferences {
  return {
    session: profile,
    sandbox: true,
    contextIsolation: true,
    nodeIntegration: false,
    webSecurity: true,
    webviewTag: false,
  };
}

export function createBrowsingView(profile: Session, popup?: BrowserWindowConstructorOptions): WebContentsView {
  const view = new WebContentsView({
    ...popup,
    webPreferences: { ...popup?.webPreferences, ...guestPreferences(profile), preload: undefined },
  });
  view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  return view;
}

import { session, type Session, type WebPreferences, WebContentsView } from 'electron';

const BROWSING_PARTITION = 'persist:papa-browser';

export function openBrowsingProfile(): Session {
  const profile = session.fromPartition(BROWSING_PARTITION);
  profile.setPermissionCheckHandler(() => false);
  profile.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  profile.setDisplayMediaRequestHandler((_request, callback) => callback({}));
  profile.setDevicePermissionHandler(() => false);
  return profile;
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

export function createBrowsingView(profile: Session): WebContentsView {
  const view = new WebContentsView({ webPreferences: guestPreferences(profile) });
  view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  return view;
}

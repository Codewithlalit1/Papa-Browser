import { dialog, type BrowserWindow, type Session, type WebContents } from 'electron';
import { websiteUrl } from './address';

type MediaDevice = 'audio' | 'video';

export function secureMediaOrigin(current: string, requesting: string, mainFrame: boolean): string | undefined {
  const top = websiteUrl(current);
  const request = websiteUrl(requesting);
  if (mainFrame && top?.protocol === 'https:' && request?.origin === top.origin) return top.origin;
}

export function installSitePermissions(
  profile: Session, window: BrowserWindow, isActive: (contents: WebContents) => boolean,
): void {
  const grants = new WeakMap<WebContents, Set<MediaDevice>>();
  const epochs = new WeakMap<WebContents, number>();
  const pending = new WeakSet<WebContents>();

  function trackNavigation(contents: WebContents): number {
    if (!epochs.has(contents)) {
      epochs.set(contents, 0);
      contents.on('did-start-navigation', (details) => {
        if (details.isMainFrame && !details.isSameDocument) {
          grants.delete(contents);
          epochs.set(contents, (epochs.get(contents) ?? 0) + 1);
        }
      });
    }
    return epochs.get(contents) ?? 0;
  }

  profile.setPermissionCheckHandler((contents, permission, origin, details) => {
    if (permission !== 'media' || !contents || contents.isDestroyed() || !isActive(contents)) return false;
    if (!secureMediaOrigin(contents.getURL(), details.securityOrigin ?? origin, details.isMainFrame)) return false;
    const devices = grants.get(contents);
    const kind = details.mediaType;
    return kind === 'audio' || kind === 'video'
      ? devices?.has(kind) === true
      : devices?.has('audio') === true && devices.has('video');
  });

  profile.setPermissionRequestHandler((contents, permission, callback, details) => {
    const origin = secureMediaOrigin(contents.getURL(), details.requestingUrl, details.isMainFrame);
    const devices = ('mediaTypes' in details ? details.mediaTypes : undefined) ?? [];
    if (permission !== 'media' || !origin || !isActive(contents) || pending.has(contents) || devices.length === 0) {
      callback(false);
      return;
    }
    const requested = devices.filter((device): device is MediaDevice => device === 'audio' || device === 'video');
    if (requested.length !== devices.length) {
      callback(false);
      return;
    }
    if (requested.every((device) => grants.get(contents)?.has(device))) {
      callback(true);
      return;
    }
    const epoch = trackNavigation(contents);
    const names = requested.map((device) => device === 'audio' ? 'microphone' : 'camera').join(' and ');
    pending.add(contents);
    void dialog.showMessageBox(window, {
      type: 'question',
      title: 'Website permission',
      message: `Allow ${origin} to use your ${names}?`,
      buttons: ['Deny', 'Allow for this page'],
      defaultId: 0,
      cancelId: 0,
    }).then(({ response }) => {
      const allowed = response === 1 && !contents.isDestroyed() && isActive(contents)
        && epochs.get(contents) === epoch;
      if (allowed) grants.set(contents, new Set([...(grants.get(contents) ?? []), ...requested]));
      callback(allowed);
    }, () => callback(false)).finally(() => pending.delete(contents));
  });
}

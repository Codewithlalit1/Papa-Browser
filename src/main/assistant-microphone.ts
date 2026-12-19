import type { Session, WebContents } from 'electron';
import { randomUUID } from 'node:crypto';
import { SHELL_URL } from './shell-protocol';

export class AssistantMicrophone {
  private lease?: { id: string; expires: number };

  constructor(profile: Session, shell: WebContents) {
    const isArmed = () => Boolean(this.lease && this.lease.expires > Date.now());
    profile.setPermissionCheckHandler((contents, permission, _origin, details) =>
      isArmed() && contents === shell && permission === 'media' && details.isMainFrame && details.mediaType === 'audio');
    profile.setPermissionRequestHandler((contents, permission, callback, details) => {
      const types = 'mediaTypes' in details ? details.mediaTypes : undefined;
      callback(isArmed() && contents === shell && permission === 'media' && details.isMainFrame
        && details.requestingUrl === SHELL_URL && types?.length === 1 && types[0] === 'audio');
    });
    profile.setDisplayMediaRequestHandler((_request, callback) => callback({}));
    profile.setDevicePermissionHandler(() => false);
  }

  arm(): string {
    const id = randomUUID();
    this.lease = { id, expires: Date.now() + 10000 };
    return id;
  }

  disarm(id: string): void {
    if (this.lease?.id === id) this.lease = undefined;
  }
}

import type { Session, WebContents } from 'electron';
import { randomUUID } from 'node:crypto';
import { SHELL_URL } from './shell-protocol';

export class AssistantMicrophone {
  private outputUntil = 0;

  armOutput(): void {
    this.outputUntil = Date.now() + 3000;
  }

  consumeOutput(): boolean {
    const allowed = Date.now() < this.outputUntil;
    this.outputUntil = 0;
    return allowed;
  }
  private lease?: { id: string; expires: number };

  constructor(profile: Session, shell: WebContents) {
    const isArmed = () => Boolean(this.lease && this.lease.expires > Date.now());
    profile.setPermissionCheckHandler((contents, permission, _origin, details) => {
      if (contents !== shell || !details.isMainFrame) return false;
      if (permission === 'display-capture') return shell.getURL() === SHELL_URL;
      return isArmed() && permission === 'media' && details.mediaType === 'audio';
    });
    profile.setPermissionRequestHandler((contents, permission, callback, details) => {
      if (permission === 'display-capture') {
        callback(contents === shell && details.isMainFrame && details.requestingUrl === SHELL_URL);
        return;
      }
      const types = 'mediaTypes' in details ? details.mediaTypes : undefined;
      callback(isArmed() && contents === shell && permission === 'media' && details.isMainFrame
        && details.requestingUrl === SHELL_URL && types?.length === 1 && types[0] === 'audio');
    });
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

import { app, BrowserWindow, powerMonitor } from 'electron';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { activationWindow } from './activation';
import { checkLicense, interval, offlineDeadline, type LicenseConfig } from './license-client';
import { loadCredential, saveCredential } from './license-store';

const denied = 'License invalid, expired, revoked or bound to another device. Contact the administrator.';
const offline = 'License server unavailable. Connect to the network and retry.';

export async function startLicensed(open: () => Promise<() => void>) {
  const config: LicenseConfig = JSON.parse(readFileSync(join(__dirname, 'license-config.json'), 'utf8'));
  if (app.isPackaged && !config.origin.startsWith('https://')) {
    throw new Error('Set an HTTPS PAPA_LICENSE_URL before packaging.');
  }
  const folder = app.getPath('userData');
  let state = await loadCredential(folder, config.origin);
  let screen: BrowserWindow | undefined;
  let shutdown: (() => void) | undefined;
  let pending = false;
  let timer: NodeJS.Timeout | undefined;
  let deadline: NodeJS.Timeout | undefined;
  let stopped = false;

  function lock(reason: string) {
    clearTimeout(timer);
    clearTimeout(deadline);
    if (screen || stopped) return;
    screen = activationWindow(reason, async key => {
      if (pending) return 'Verification is in progress.';
      return verify(key);
    });
    // Destroy the shell and site views so renderer code, streams and downloads cannot continue.
    shutdown?.();
  }

  function schedule(delay: number, offlineMode = false) {
    clearTimeout(timer);
    clearTimeout(deadline);
    timer = setTimeout(() => { void verify(); }, delay);
    const expires = state.expires ?? Infinity;
    // Allow the first scheduled request to finish even with zero grace.
    // Once offline, retries must never extend the saved deadline.
    const grace = offlineDeadline(state, config);
    const hardStop = Math.min(expires, offlineMode ? grace : Math.max(grace, (state.checked ?? 0) + interval + 10000));
    if (Number.isFinite(hardStop)) {
      deadline = setTimeout(() => lock(expires === hardStop ? denied : offline), Math.max(0, hardStop - Date.now()));
    }
  }

  async function verify(key?: string): Promise<string> {
    if (pending || stopped) return '';
    if (!key && !state.id) {
      lock('Enter the license key provided by your administrator.');
      return 'Enter a license key first.';
    }
    pending = true;
    try {
      const result = await checkLicense(state, key);
      if (stopped) return '';
      if (result === 'denied') {
        if (!key) {
          state = { ...state, checked: undefined };
          await saveCredential(folder, state);
        }
        lock(denied);
        return denied;
      }
      if (result === 'offline') {
        const remaining = offlineDeadline(state, config) - Date.now();
        if (remaining <= 0 || key || screen) {
          lock(offline);
          return offline;
        }
        schedule(Math.min(interval, remaining), true);
      } else {
        state = result;
        await saveCredential(folder, state);
        schedule(interval);
      }
      if (screen && shutdown) {
        // Recreate the trusted shell in a fresh process after revocation.
        app.relaunch();
        app.exit(0);
        return '';
      }
      if (!shutdown) {
        const previous = screen;
        shutdown = await open();
        if (screen !== previous || (state.expires && Date.now() >= state.expires)) {
          shutdown();
          app.relaunch();
          app.exit(0);
          return '';
        }
        screen?.destroy();
        screen = undefined;
      }
      return '';
    } catch {
      lock('Unable to save activation. Check Windows secure storage and try again.');
      return 'Unable to verify or save activation.';
    } finally { pending = false; }
  }

  app.once('before-quit', () => {
    stopped = true;
    clearTimeout(timer);
    clearTimeout(deadline);
  });
  powerMonitor.on('resume', () => {
    if (!screen && !stopped) {
      if (state.expires && state.expires <= Date.now()) lock(denied);
      else void verify();
    }
  });
  await verify();
}

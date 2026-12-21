import { randomBytes } from 'node:crypto';

export type Credential = {
  origin: string;
  device: string;
  id?: string;
  checked?: number;
  expires?: number;
};
export type LicenseConfig = { origin: string; graceSeconds: number };
export const interval = 60000;

export function freshCredential(origin: string): Credential {
  return { origin, device: randomBytes(32).toString('base64url') };
}

export function offlineDeadline(state: Credential, config: LicenseConfig): number {
  if (!state.checked || state.origin !== config.origin || !state.id || state.checked > Date.now()) return 0;
  return Math.min(state.checked + config.graceSeconds * 1000, state.expires ?? Infinity);
}

export async function checkLicense(state: Credential, key?: string, fetcher = fetch) {
  const activated = Boolean(key);
  const body = activated ? { key, device: state.device } : { id: state.id, device: state.device };
  try {
    const response = await fetcher(state.origin + '/api/license/' + (activated ? 'activate' : 'verify'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      signal: AbortSignal.timeout(10000), redirect: 'error',
    });
    if (response.status >= 500 || response.status === 429) return 'offline';
    if (response.status !== 200) return 'denied';
    const result = await response.json();
    if (typeof result?.id !== 'string' || !result.id || (!activated && result.id !== state.id)) return 'denied';
    const server = Date.parse(result.serverTime);
    const remaining = result.expiresAt === null ? undefined : Date.parse(result.expiresAt) - server;
    if (!Number.isFinite(server) || (remaining !== undefined && (!Number.isFinite(remaining) || remaining <= 0))) return 'denied';
    const checked = Date.now();
    return { ...state, id: result.id as string, checked, expires: remaining === undefined ? undefined : checked + remaining };
  } catch { return 'offline'; }
}

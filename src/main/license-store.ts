import { safeStorage } from 'electron';
import { readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { freshCredential, type Credential } from './license-client';

export async function saveCredential(folder: string, state: Credential) {
  if (!await safeStorage.isAsyncEncryptionAvailable()) throw new Error('Secure storage unavailable.');
  const data = await safeStorage.encryptStringAsync(JSON.stringify(state));
  const file = join(folder, 'activation.bin');
  await writeFile(file + '.tmp', data, { mode: 0o600 });
  await rename(file + '.tmp', file);
}

export async function loadCredential(folder: string, origin: string): Promise<Credential> {
  const stored = await readFile(join(folder, 'activation.bin')).catch((error) => {
    if (error.code !== 'ENOENT') throw error;
    return undefined;
  });
  if (stored) {
    const { result } = await safeStorage.decryptStringAsync(stored);
    const value = JSON.parse(result);
    if (value.origin === origin && typeof value.device === 'string' && /^[\w-]{43}$/.test(value.device)) return value;
  }
  // Persist before binding so a lost activation response can be retried by the same installation.
  const state = freshCredential(origin);
  await saveCredential(folder, state);
  return state;
}

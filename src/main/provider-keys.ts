import { safeStorage } from 'electron';
import type { DatabaseSync } from 'node:sqlite';
import type { Provider, ProviderStatus } from '../shared/providers';

export class ProviderKeys {
  private readonly revisions: ProviderStatusRevisions = { openai: 0, gemini: 0 };

  constructor(private readonly database: DatabaseSync) {}

  status(): ProviderStatus {
    const read = this.database.prepare('SELECT 1 FROM provider_keys WHERE provider = ?');
    return { openai: Boolean(read.get('openai')), gemini: Boolean(read.get('gemini')) };
  }

  async save(provider: Provider, input: string): Promise<void> {
    const key = input.trim();
    if (!key || key.length > 2048 || /\s/.test(key)) throw new Error('Enter a valid API key.');
    const revision = ++this.revisions[provider];
    if (process.platform !== 'win32' || !await safeStorage.isAsyncEncryptionAvailable()) {
      throw new Error('Windows secure storage is unavailable.');
    }
    const encrypted = await safeStorage.encryptStringAsync(key);
    if (revision === this.revisions[provider]) this.write(provider, encrypted);
  }

  remove(provider: Provider): void {
    this.revisions[provider]++;
    this.database.prepare('DELETE FROM provider_keys WHERE provider = ?').run(provider);
  }

  async read(provider: Provider): Promise<string | undefined> {
    const revision = this.revisions[provider];
    const row = this.database.prepare('SELECT encrypted FROM provider_keys WHERE provider = ?').get(provider);
    if (!(row?.encrypted instanceof Uint8Array)) return;
    if (process.platform !== 'win32' || !await safeStorage.isAsyncEncryptionAvailable()) {
      throw new Error('Windows secure storage is unavailable.');
    }
    const { result, shouldReEncrypt } = await safeStorage.decryptStringAsync(Buffer.from(row.encrypted));
    const updated = shouldReEncrypt ? await safeStorage.encryptStringAsync(result) : undefined;
    if (revision !== this.revisions[provider]) return;
    if (updated) this.write(provider, updated);
    return result;
  }

  private write(provider: Provider, encrypted: Buffer): void {
    this.database.prepare(`
      INSERT INTO provider_keys (provider, encrypted) VALUES (?, ?)
      ON CONFLICT(provider) DO UPDATE SET encrypted = excluded.encrypted
    `).run(provider, encrypted);
  }
}

type ProviderStatusRevisions = Record<Provider, number>;

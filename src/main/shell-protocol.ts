import { protocol, type Session } from 'electron';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const SHELL_URL = 'papa://app/';
export const SHELL_PARTITION = 'papa-shell';

const MIME_TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
};

const CSP = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "media-src blob:",
  "base-uri 'none'",
  "frame-ancestors 'none'",
  "form-action 'none'",
].join('; ');

export function registerShellScheme(): void {
  protocol.registerSchemesAsPrivileged([
    { scheme: 'papa', privileges: { standard: true, secure: true, supportFetchAPI: true } },
  ]);
}

export function resolveShellAsset(address: string): { file: string; mimeType: string } | undefined {
  const url = URL.parse(address);
  if (url?.protocol !== 'papa:' || url.host !== 'app' || url.username || url.password) return;
  if (url.pathname === '/') return { file: 'index.html', mimeType: MIME_TYPES.html! };
  const match = /^\/assets\/[\w-]+\.(css|js)$/.exec(url.pathname);
  const mimeType = match?.[1] && MIME_TYPES[match[1]];
  if (mimeType) return { file: url.pathname.slice(1), mimeType };
}

export function serveShell(shellSession: Session): void {
  shellSession.protocol.handle('papa', async (request) => {
    const asset = request.method === 'GET' && resolveShellAsset(request.url);
    if (!asset) return new Response(null, { status: 404 });
    try {
      const bytes = await readFile(join(__dirname, '../renderer', asset.file));
      return new Response(new Uint8Array(bytes), {
        headers: {
          'Content-Type': asset.mimeType,
          'Content-Security-Policy': CSP,
          'X-Content-Type-Options': 'nosniff',
        },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  });
}

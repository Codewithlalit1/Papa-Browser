export function websiteUrl(address: string): URL | undefined {
  const url = URL.parse(address);
  if (url && (url.protocol === 'https:' || url.protocol === 'http:') && !url.username && !url.password) return url;
}

export function resolveAddress(input: string): string | undefined {
  const address = input.trim();
  if (!address) return;

  if (/^https?:/i.test(address)) return websiteUrl(address)?.href;
  const host = /^(?:localhost|(?:[^\s/:?#]+\.)+[^\s/:?#]+|\[[\da-f:]+\])(?::\d+)?(?:[/?#]|$)/i;
  if (host.test(address)) return websiteUrl(`https://${address}`)?.href;
  if (/^[a-z][a-z\d+.-]*:/i.test(address)) return;

  const search = new URL('https://www.google.com/search');
  search.searchParams.set('q', address);
  return search.href;
}

export class ProviderError extends Error {}

export async function postJson(
  fetcher: typeof fetch, url: string, headers: Record<string, string>, body: object, signal: AbortSignal,
): Promise<Response> {
  const response = await fetcher(url, {
    method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify(body), signal, redirect: 'error',
  });
  return checkProviderResponse(response);
}

export async function checkProviderResponse(response: Response): Promise<Response> {
  if (response.ok) return response;
  await response.body?.cancel().catch(() => {});
  if (response.status === 401 || response.status === 403) throw new ProviderError('The provider rejected this API key or its permissions.');
  if (response.status === 429) throw new ProviderError('The provider rate limit or quota was reached. Try again later.');
  if (response.status === 404) throw new ProviderError('The configured provider model is unavailable.');
  throw new ProviderError('The provider could not complete the request.');
}

export async function* streamEvents(response: Response): AsyncGenerator<unknown> {
  if (!response.body) throw new ProviderError('The provider returned no response body.');
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let eventLines: string[] = [];
  let eventLength = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      if (done && (buffer || eventLines.length)) buffer += '\n\n';
      let newline = buffer.indexOf('\n');
      while (newline >= 0) {
        const line = buffer.slice(0, newline).replace(/\r$/, '');
        buffer = buffer.slice(newline + 1);
        if (line.startsWith('data:')) {
          const data = line.slice(5).replace(/^ /, '');
          eventLength += data.length;
          if (eventLength > 1048576) throw new ProviderError('The provider returned an oversized stream event.');
          eventLines.push(data);
        } else if (!line && eventLines.length) {
          const data = eventLines.join('\n');
          eventLines = [];
          eventLength = 0;
          if (data === '[DONE]') return;
          if (data) yield JSON.parse(data) as unknown;
        }
        newline = buffer.indexOf('\n');
      }
      if (buffer.length > 1048576) throw new ProviderError('The provider returned an oversized stream event.');
      if (done) return;
    }
  } finally {
    await reader.cancel().catch(() => {});
    reader.releaseLock();
  }
}

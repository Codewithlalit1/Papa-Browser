import type { ChatRequest } from './provider-adapter';
import { postJson, ProviderError, streamEvents } from './provider-http';

export const OPENAI_CHAT_MODEL = 'gpt-5.4-mini';

export async function* streamOpenAI(request: ChatRequest, fetcher: typeof fetch = fetch): AsyncGenerator<string> {
  const response = await postJson(fetcher, 'https://api.openai.com/v1/responses',
    { Authorization: `Bearer ${request.key}` }, {
      model: OPENAI_CHAT_MODEL,
      input: request.turns.map(({ role, text }, index) => ({
        role,
        content: request.image && index === request.turns.length - 1 && role === 'user'
          ? [{ type: 'input_text', text }, { type: 'input_image', image_url: request.image, detail: 'auto' }]
          : text,
      })),
      stream: true,
      store: false,
      max_output_tokens: 4096,
    }, request.signal);
  for await (const event of streamEvents(response)) {
    if (!event || typeof event !== 'object' || !('type' in event)) continue;
    if (event.type === 'response.output_text.delta' && 'delta' in event && typeof event.delta === 'string') {
      yield event.delta;
    } else if (event.type === 'response.completed') {
      return;
    } else if (event.type === 'response.failed' || event.type === 'error' || event.type === 'response.incomplete') {
      throw new ProviderError('OpenAI ended the response early.');
    }
  }
  throw new ProviderError('The OpenAI stream ended before completion.');
}

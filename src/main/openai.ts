import type { ChatRequest, SpeechRequest } from './provider-adapter';
import { checkProviderResponse, postJson, ProviderError, streamEvents } from './provider-http';

export const OPENAI_CHAT_MODEL = 'gpt-5.4-mini';
export const OPENAI_SPEECH_MODEL = 'gpt-transcribe';

export async function transcribeOpenAI(request: SpeechRequest, fetcher: typeof fetch = fetch): Promise<string> {
  const body = new FormData();
  body.set('model', OPENAI_SPEECH_MODEL);
  body.set('file', new Blob([request.wav], { type: 'audio/wav' }), 'microphone.wav');
  const response = await checkProviderResponse(await fetcher('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST', headers: { Authorization: `Bearer ${request.key}` },
    body, signal: request.signal, redirect: 'error',
  }));
  const result: unknown = await response.json();
  if (!result || typeof result !== 'object' || !('text' in result) || typeof result.text !== 'string') {
    throw new ProviderError('OpenAI returned an invalid transcript.');
  }
  return result.text;
}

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

import type { ChatRequest } from './provider-adapter';
import { postJson, ProviderError, streamEvents } from './provider-http';

export const GEMINI_CHAT_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_CHAT_MODEL}`;

type GeminiPart = { text?: unknown; thought?: boolean };
type GeminiEvent = {
  error?: unknown;
  promptFeedback?: { blockReason?: string };
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
};

export async function* streamGemini(request: ChatRequest, fetcher: typeof fetch = fetch): AsyncGenerator<string> {
  const response = await postJson(fetcher, `${GEMINI_ENDPOINT}:streamGenerateContent?alt=sse`,
    { 'x-goog-api-key': request.key }, {
      contents: request.turns.map(({ role, text }) => ({
        role: role === 'assistant' ? 'model' : 'user',
        parts: [{ text }],
      })),
      generationConfig: { maxOutputTokens: 4096 },
    }, request.signal);
  for await (const event of streamEvents(response)) {
    if (!event || typeof event !== 'object') continue;
    const content = event as GeminiEvent;
    if (content.error || content.promptFeedback?.blockReason) throw new ProviderError('Gemini could not respond to this request.');
    const candidate = content.candidates?.[0];
    for (const part of candidate?.content?.parts ?? []) {
      if (typeof part.text === 'string' && !part.thought) yield part.text;
    }
    if (candidate?.finishReason === 'STOP') return;
    if (candidate?.finishReason) throw new ProviderError('Gemini ended the response early.');
  }
  throw new ProviderError('The Gemini stream ended before completion.');
}

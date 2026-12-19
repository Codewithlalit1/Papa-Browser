export const PROVIDERS = ['openai', 'gemini'] as const;
export type Provider = typeof PROVIDERS[number];
export type ProviderStatus = Record<Provider, boolean>;
export const PROVIDER_NAMES: Record<Provider, string> = { openai: 'OpenAI', gemini: 'Gemini' };

export function isProvider(value: unknown): value is Provider {
  return value === 'openai' || value === 'gemini';
}

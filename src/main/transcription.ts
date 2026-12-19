import type { TranscriptResult } from '../shared/assistant';
import { PROVIDER_NAMES, type Provider } from '../shared/providers';
import { isMonoWav } from '../shared/wav';
import type { Conversations } from './conversations';
import type { ProviderKeys } from './provider-keys';
import type { SpeechAdapter } from './provider-adapter';
import { ProviderError } from './provider-http';

export class Transcription {
  private readonly active = new Map<string, AbortController>();

  constructor(
    private readonly conversations: Pick<Conversations, 'get'>,
    private readonly keys: Pick<ProviderKeys, 'read'>,
    private readonly providers: Partial<Record<Provider, SpeechAdapter>>,
  ) {}

  async send(id: string, audio: unknown): Promise<TranscriptResult> {
    if (!isMonoWav(audio)) return { error: 'The microphone recording is invalid.' };
    if (this.active.has(id)) return { error: 'Transcription already in progress.' };
    const conversation = this.conversations.get(id);
    if (!conversation) return { error: 'This conversation is unavailable.' };
    const transcribe = this.providers[conversation.provider];
    if (!transcribe) return { error: 'Transcription is unavailable for this provider.' };
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(90000)]);
    this.active.set(id, controller);
    try {
      const key = await this.keys.read(conversation.provider);
      if (signal.aborted) return { error: 'Transcription stopped.' };
      if (!key) return { error: `Add the ${PROVIDER_NAMES[conversation.provider]} API key in Settings.` };
      const text = (await transcribe({ key, wav: audio, signal })).trim();
      if (signal.aborted) return { error: 'Transcription stopped.' };
      if (!text) return { error: 'The provider did not recognize speech in this recording.' };
      return { text: text.slice(0, 16000) };
    } catch (error) {
      if (controller.signal.aborted) return { error: 'Transcription stopped.' };
      return { error: error instanceof ProviderError ? error.message : signal.aborted
        ? 'The transcription request timed out.' : 'Unable to transcribe this recording. Check the provider and network.' };
    } finally {
      if (this.active.get(id) === controller) this.active.delete(id);
    }
  }

  stop(id: string): void {
    this.active.get(id)?.abort();
    this.active.delete(id);
  }

  stopAll(): void {
    for (const id of this.active.keys()) this.stop(id);
  }
}

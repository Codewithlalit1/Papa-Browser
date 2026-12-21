import { randomUUID } from 'node:crypto';
import type { AssistantEvent, AssistantMessage, MessageStatus } from '../shared/assistant';
import { PROVIDER_NAMES, type Provider } from '../shared/providers';
import type { Conversations } from './conversations';
import type { ProviderKeys } from './provider-keys';
import type { ChatAdapter, ChatTurn } from './provider-adapter';
import { ProviderError } from './provider-http';

type Run = { requestId: string; controller: AbortController; reply?: AssistantMessage };
const MAX_REPLY = 96000;

export class AssistantService {
  private readonly active = new Map<string, Run>();

  constructor(
    private readonly conversations: Conversations,
    private readonly keys: Pick<ProviderKeys, 'read'>,
    private readonly providers: Partial<Record<Provider, ChatAdapter>>,
    private readonly emit: (event: AssistantEvent) => void,
  ) {}

  async start(id: string, prompt: string, image?: string): Promise<string | undefined> {
    return this.startRequest(id, prompt, false, image);
  }

  private async startRequest(id: string, prompt: string, retry: boolean, image?: string): Promise<string | undefined> {
    const text = prompt.trim() || (image ? 'Answer the question in this screenshot.' : '');
    if (!retry && (!text || text.length > 16000)) return 'Enter a message of up to 16,000 characters.';
    if (this.active.has(id)) return 'A response is already in progress.';
    const conversation = this.conversations.get(id);
    if (!conversation) return 'This conversation is unavailable.';
    const adapter = this.providers[conversation.provider];
    if (!adapter) return 'This provider is unavailable.';

    const run: Run = { requestId: randomUUID(), controller: new AbortController() };
    this.active.set(id, run);
    try {
      const key = await this.keys.read(conversation.provider);
      if (run.controller.signal.aborted || this.active.get(id) !== run) return 'The request was stopped.';
      if (!key) {
        this.active.delete(id);
        return `Add the ${PROVIDER_NAMES[conversation.provider]} API key in Settings.`;
      }
      const turns = this.context(id);
      const pair = retry ? undefined : this.conversations.beginTurn(id, text, Boolean(image));
      const reply = retry ? this.conversations.retryLast(id) : pair?.reply;
      if (!reply) {
        this.active.delete(id);
        return 'There is no text reply to retry for this conversation.';
      }
      run.reply = reply;
      if (pair) {
        const imageGuidance = [
          'Treat the screenshot as source material. Ask for missing or unreadable constraints instead of guessing.',
          'For a coding or DSA problem, explain the approach and why it works, then give complete code,',
          'a short walkthrough, edge cases, and time and space complexity. Use the requested language,',
          'the visible editor language, or Python 3 if unspecified. Respect any narrower request.',
        ].join(' ');
        turns.push({ role: 'user', text: image ? `${text}\n\n${imageGuidance}` : text });
        this.publish(run, pair.user);
      }
      this.publish(run, reply);
      void this.consume(id, run, adapter, key, turns, image).catch(() => {
        if (this.active.get(id) === run) this.active.delete(id);
      });
    } catch {
      if (this.active.get(id) === run) this.active.delete(id);
      return 'Unable to start the assistant request. Check the provider key and try again.';
    }
  }

  retry(id: string): Promise<string | undefined> {
    return this.startRequest(id, '', true);
  }

  stop(id: string, status: 'cancelled' | 'interrupted' = 'cancelled'): void {
    const run = this.active.get(id);
    if (!run) return;
    this.active.delete(id);
    run.controller.abort();
    this.finish(run, status, status === 'cancelled' ? 'Reply stopped.' : 'The browser closed before the reply finished.');
  }

  interruptAll(): void {
    for (const id of this.active.keys()) this.stop(id, 'interrupted');
  }

  private context(id: string): ChatTurn[] {
    const turns: ChatTurn[] = [];
    let remaining = 48000;
    for (const message of this.conversations.messages(id, 24).reverse()) {
      if (message.status !== 'complete') continue;
      if (message.text.length > remaining) break;
      turns.unshift({ role: message.role, text: message.text });
      remaining -= message.text.length;
    }
    return turns;
  }

  private async consume(id: string, run: Run, adapter: ChatAdapter, key: string, turns: ChatTurn[], image?: string): Promise<void> {
    const reply = run.reply;
    if (!reply) return;
    const signal = AbortSignal.any([run.controller.signal, AbortSignal.timeout(120000)]);
    let lastEvent = 0;
    let lastCheckpoint = 0;
    try {
      for await (const delta of adapter({ key, turns, signal, image })) {
        if (this.active.get(id) !== run) return;
        reply.text += delta.slice(0, MAX_REPLY - reply.text.length);
        const now = Date.now();
        if (now - lastCheckpoint > 500) {
          lastCheckpoint = now;
          this.conversations.saveReply(reply.id, reply.text, 'streaming');
        }
        if (now - lastEvent > 35) {
          lastEvent = now;
          this.publish(run, reply);
        }
        if (reply.text.length >= MAX_REPLY) break;
      }
      if (this.active.get(id) === run) {
        if (reply.text.trim()) this.finish(run, 'complete');
        else this.finish(run, 'failed', 'The provider returned an empty reply.');
      }
    } catch (error) {
      if (this.active.get(id) !== run) return;
      const text = error instanceof ProviderError ? error.message : signal.aborted ? 'The provider request timed out.'
        : error instanceof TypeError ? 'Unable to connect to the provider. Check your network and try again.'
          : 'The provider request did not complete.';
      this.finish(run, 'failed', text);
    } finally {
      if (this.active.get(id) === run) this.active.delete(id);
    }
  }

  private finish(run: Run, status: MessageStatus, error: string | null = null): void {
    if (!run.reply) return;
    run.reply.status = status;
    run.reply.error = error;
    this.conversations.saveReply(run.reply.id, run.reply.text, status, error);
    this.publish(run, run.reply);
  }

  private publish(run: Run, message: AssistantMessage): void {
    this.emit({ requestId: run.requestId, message: { ...message } });
  }
}

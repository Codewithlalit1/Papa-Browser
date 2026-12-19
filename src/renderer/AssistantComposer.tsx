import { useState } from 'react';
import type { Conversation } from '../shared/assistant';
import { PROVIDER_NAMES } from '../shared/providers';

export function AssistantComposer({ conversation, busy, canRetry, onSent }: {
  conversation: Conversation; busy: boolean; canRetry: boolean; onSent: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function send(retry = false) {
    if (busy || sending || (!retry && !draft.trim())) return;
    setSending(true);
    setError('');
    try {
      const result = retry ? await window.papa.retryMessage(conversation.id) : await window.papa.sendMessage(conversation.id, draft);
      if (result) setError(result);
      else {
        if (!retry) setDraft('');
        onSent();
      }
    } catch { setError('Unable to send the message.'); }
    finally { setSending(false); }
  }

  const provider = PROVIDER_NAMES[conversation.provider];
  return (
    <form className="border-t border-stone-200 p-3" onSubmit={(event) => { event.preventDefault(); void send(); }}>
      <textarea aria-label={`Message to ${provider}`} placeholder={`Message ${provider}`} value={draft} maxLength={16000}
        className="min-h-20 w-full resize-y rounded-md border border-stone-300 bg-white px-3 py-2 text-sm"
        onChange={(event) => setDraft(event.target.value)} />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {busy || sending ? (
          <button type="button" className="rounded-md border border-stone-300 px-3 py-1.5 text-sm"
            onClick={() => { void window.papa.stopMessage(conversation.id); }}>Stop reply</button>
        ) : (
          <button type="submit" disabled={!draft.trim()}
            className="rounded-md bg-stone-900 px-3 py-1.5 text-sm text-white disabled:opacity-50">Send to {provider}</button>
        )}
        {canRetry && !busy && !sending && (
          <button type="button" className="rounded-md border border-stone-300 px-3 py-1.5 text-sm"
            onClick={() => { void send(true); }}>Retry last reply</button>
        )}
      </div>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </form>
  );
}

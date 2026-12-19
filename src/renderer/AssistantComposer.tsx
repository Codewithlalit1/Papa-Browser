import { useState } from 'react';
import type { Conversation } from '../shared/assistant';
import { PROVIDER_NAMES } from '../shared/providers';

export function AssistantComposer({ conversation, busy, onSent }: {
  conversation: Conversation; busy: boolean; onSent: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  async function send() {
    if (!draft.trim() || busy || sending) return;
    setSending(true);
    setError('');
    try {
      const result = await window.papa.sendMessage(conversation.id, draft);
      if (result) setError(result);
      else {
        setDraft('');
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
      <button type="submit" disabled={!draft.trim() || busy || sending}
        className="mt-2 rounded-md bg-stone-900 px-3 py-1.5 text-sm text-white disabled:opacity-50">Send to {provider}</button>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
    </form>
  );
}

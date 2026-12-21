import { useEffect, useRef, useState, type Ref } from 'react';
import type { AssistantMessage, Conversation } from '../shared/assistant';
import { isProvider, PROVIDER_NAMES, PROVIDERS, type Provider } from '../shared/providers';
import { AssistantComposer } from './AssistantComposer';

export function AssistantSidebar({ onClose, captureShortcut, responseFontSize }: {
  onClose: () => void; captureShortcut: Ref<() => boolean>; responseFontSize?: number;
}) {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<string>();
  const [provider, setProvider] = useState<Provider>('openai');
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const responseList = useRef<HTMLDivElement>(null);
  const currentResponse = useRef<HTMLElement | null>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const current = conversations.find((item) => item.id === selected);
  const visible = messages.filter((message) => message.conversationId === selected);
  const last = visible.at(-1);

  useEffect(() => {
    const list = responseList.current;
    if (list && last?.role === 'assistant') list.scrollTop = list.scrollHeight;
  }, [last?.id, last?.role]);

  useEffect(() => {
    if (confirmDelete) confirmButton.current?.focus();
  }, [confirmDelete]);

  useEffect(() => window.papa.onShortcut((action) => {
    if (action === 'delete-conversation' && selected) setConfirmDelete(true);
    const list = responseList.current;
    if (!list) return;
    if (action === 'scroll-response-up' || action === 'scroll-response-down') {
      list.scrollBy({ top: action === 'scroll-response-up' ? -160 : 160 });
    }
    if (action === 'previous-response' || action === 'next-response') {
      const replies = [...list.querySelectorAll<HTMLElement>('[data-assistant-response]')];
      const position = currentResponse.current ? replies.indexOf(currentResponse.current) : -1;
      const next = position < 0 ? action === 'previous-response' ? replies.length - 1 : 0
        : position + (action === 'previous-response' ? -1 : 1);
      const reply = replies[next];
      if (!reply) return;
      currentResponse.current = reply;
      reply.focus({ preventScroll: true });
      reply.scrollIntoView({ block: 'nearest' });
    }
  }), [selected]);

  useEffect(() => {
    let active = true;
    void Promise.all([window.papa.getConversations(), window.papa.getSelectedConversation()]).then(([items, selection]) => {
      if (active) {
        setConversations(items);
        setSelected(selection);
        setReady(true);
      }
    }, () => { if (active) setError('Unable to read conversations.'); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setConfirmDelete(false);
    currentResponse.current = null;
    setMessages([]);
    if (!selected) return;
    let active = true;
    const updates = new Map<string, AssistantMessage>();
    const release = window.papa.onAssistantEvent(({ message }) => {
      if (message.conversationId !== selected) return;
      updates.set(message.id, message);
      setMessages((items) => items.some(({ id }) => id === message.id)
        ? items.map((item) => item.id === message.id ? message : item) : [...items, message]);
    });
    void window.papa.getMessages(selected).then(
      (items) => {
        if (!active) return;
        const merged = new Map(items.map((item) => [item.id, item]));
        for (const [id, item] of updates) merged.set(id, item);
        setMessages([...merged.values()]);
      },
      () => { if (active) setError('Unable to read messages.'); },
    );
    return () => { active = false; release(); };
  }, [selected]);

  async function create() {
    setError('');
    try {
      const next = await window.papa.createConversation(provider);
      setConversations((items) => [next, ...items]);
      setSelected(next.id);
    } catch { setError('Unable to create a conversation.'); }
  }

  async function remove(id: string) {
    try {
      const next = await window.papa.deleteConversation(id);
      setConversations((items) => items.filter((item) => item.id !== id));
      setSelected(next);
      setConfirmDelete(false);
    } catch { setError('Unable to delete this conversation.'); }
  }

  return (
    <aside aria-label="AI assistant"
      className="flex w-[min(26rem,42vw)] shrink-0 flex-col border-l border-stone-200 bg-stone-50">
      <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
        <h1 className="font-semibold">Assistant</h1>
        <button type="button" className="size-7 rounded hover:bg-stone-200" aria-label="Close assistant" onClick={onClose}>×</button>
      </div>
      <div className="space-y-2 border-b border-stone-200 p-3">
        <div className="flex gap-2">
          <select aria-label="Provider for new conversation" value={provider} className="min-w-0 grow rounded border border-stone-300 bg-white px-2 text-sm"
            onChange={(event) => { if (isProvider(event.target.value)) setProvider(event.target.value); }}>
            {PROVIDERS.map((item) => <option key={item} value={item}>{PROVIDER_NAMES[item]}</option>)}
          </select>
          <button type="button" disabled={!ready} className="rounded bg-stone-900 px-2 py-1.5 text-sm text-white disabled:opacity-50"
            onClick={() => { void create(); }}>New conversation</button>
        </div>
        {conversations.length > 0 && (
          <select aria-label="Conversation" value={selected ?? ''}
            className="w-full rounded border border-stone-300 bg-white px-2 py-1.5 text-sm"
            onChange={(event) => {
              const id = event.target.value;
              setSelected(id);
              void window.papa.selectConversation(id).catch(() => setError('Unable to save the selected conversation.'));
            }}>
            {conversations.map((item) => (
              <option key={item.id} value={item.id}>{item.title} · {PROVIDER_NAMES[item.provider]}</option>
            ))}
          </select>
        )}
        {current && (confirmDelete ? (
          <div className="flex flex-wrap items-center gap-2">
            <button ref={confirmButton} type="button" className="rounded border border-red-300 px-2 py-1 text-xs text-red-800"
              onClick={() => { void remove(current.id); }}>Delete this conversation</button>
            <button type="button" className="rounded px-2 py-1 text-xs" onClick={() => setConfirmDelete(false)}>Cancel</button>
          </div>
        ) : <button type="button" className="rounded px-2 py-1 text-xs text-stone-600 hover:bg-stone-200"
          onClick={() => setConfirmDelete(true)}>Delete conversation</button>)}
      </div>
      {error && <p role="alert" className="px-3 pt-3 text-sm text-red-700">{error}</p>}
      <div ref={responseList} className="min-h-0 grow overflow-auto p-3">
        {visible.map((message) => (
          <div key={message.id} data-assistant-response={message.role === 'assistant' ? '' : undefined}
            tabIndex={message.role === 'assistant' ? -1 : undefined}
            className={`mb-3 rounded-lg p-3 text-sm ${message.role === 'user' ? 'bg-stone-200' : 'bg-white'}`}>
            <p className="mb-1 text-xs font-semibold">{message.role === 'user' ? 'You' : current && PROVIDER_NAMES[current.provider]}</p>
            {message.hasImage && <p className="mb-1 text-xs text-stone-600">Screenshot attachment</p>}
            <p className="whitespace-pre-wrap break-words" style={message.role === 'assistant' ? { fontSize: responseFontSize, lineHeight: 1.5 } : undefined}>
              {message.text || (message.status === 'streaming' && 'Generating…')}
            </p>
            {message.error && <p role="status" className="mt-1 text-xs text-red-700">{message.error}</p>}
          </div>
        ))}
      </div>
      {current && <AssistantComposer key={current.id} conversation={current} captureShortcut={captureShortcut}
        busy={visible.some((message) => message.status === 'streaming')}
        canRetry={last?.role === 'assistant' && ['failed', 'cancelled', 'interrupted'].includes(last.status)
          && visible.at(-2)?.hasImage !== true}
        onSent={() => { void window.papa.getConversations().then(setConversations); }} />}
    </aside>
  );
}

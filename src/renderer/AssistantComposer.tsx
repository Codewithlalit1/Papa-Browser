import { useCallback, useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import type { CapturePreview, Conversation } from '../shared/assistant';
import { PROVIDER_NAMES } from '../shared/providers';
import { useMicrophone } from './useMicrophone';
import { useMeetListener } from './useMeetListener';
import { audioSources, type AudioSource } from './meetAudio';
import { ExternalQuestion } from './ExternalQuestion';

export function AssistantComposer({ conversation, busy, canRetry, onSent, captureShortcut }: {
  conversation: Conversation; busy: boolean; canRetry: boolean; onSent: () => void; captureShortcut: Ref<() => boolean>;
}) {
  const [draft, setDraft] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [preview, setPreview] = useState<Exclude<CapturePreview, { error: string }>>();
  const microphone = useMicrophone();
  const [transcribing, setTranscribing] = useState(false);
  const transcriptionAttempt = useRef(0);
  const listener = useMeetListener(conversation.id, conversation.provider === 'gemini' && !busy && !sending
    && !capturing && microphone.phase === 'idle' && !microphone.clip, onSent);
  const submitting = useRef(false);

  function discardRecording() {
    transcriptionAttempt.current++;
    void window.papa.stopTranscription(conversation.id).catch(() => {});
    setTranscribing(false);
    microphone.discard();
  }

  async function transcribe() {
    if (!microphone.clip || transcribing) return;
    setError('');
    setTranscribing(true);
    const attempt = ++transcriptionAttempt.current;
    try {
      const result = await window.papa.transcribeMicrophone(conversation.id, microphone.clip);
      if (attempt !== transcriptionAttempt.current) return;
      if ('error' in result) setError(result.error);
      else {
        setDraft((previous) => [previous.trim(), result.text].filter(Boolean).join('\n').slice(0, 16000));
        microphone.discard();
      }
    } catch { if (attempt === transcriptionAttempt.current) setError('Unable to transcribe this recording.'); }
    finally { if (attempt === transcriptionAttempt.current) setTranscribing(false); }
  }

  useEffect(() => () => {
    transcriptionAttempt.current++;
    void window.papa.stopTranscription(conversation.id).catch(() => {});
  }, [conversation.id]);

  const capture = useCallback(async (copy = false) => {
    if (busy || sending || capturing) return;
    setCapturing(true);
    setCopied(false);
    setError('');
    if (!copy) setPreview(undefined);
    try {
      const result = await (copy ? window.papa.copyPage(conversation.id) : window.papa.capturePage(conversation.id));
      if ('cancelled' in result) return;
      if ('error' in result) setError(result.error);
      else {
        setPreview(result);
        setCopied(copy);
      }
    } catch { setError('Unable to capture the active page.'); }
    finally { setCapturing(false); }
  }, [busy, capturing, conversation.id, sending]);

  useImperativeHandle(captureShortcut, () => () => {
    if (capturing || listener.active) return true;
    if (busy || sending) return false;
    void capture(true);
    return true;
  }, [busy, capture, capturing, sending, listener.active]);

  useEffect(() => window.papa.onShortcut((action) => {
    if (action === 'meet-listener') listener.toggle();
    if (action === 'send-prompt') void send(false, true);
  }));
  useEffect(() => () => { void window.papa.discardCapture(conversation.id); }, [conversation.id]);

  async function send(retry = false, includeTab = false) {
    if (listener.active || submitting.current || busy || sending || capturing || (!includeTab && !retry && !draft.trim() && !preview)) return;
    submitting.current = true;
    setSending(true);
    setError('');
    try {
      let attachment = preview;
      if (includeTab && !attachment) {
        const shot = await window.papa.chooseScreenshot(conversation.id);
        if ('cancelled' in shot) return;
        if ('error' in shot) return setError(shot.error);
        attachment = shot;
        setPreview(shot);
        setCopied(false);
      }
      const result = retry ? await window.papa.retryMessage(conversation.id)
        : await window.papa.sendMessage(conversation.id, draft, attachment?.id);
      if (result) setError(result);
      else {
        if (!retry) {
          setDraft('');
          setPreview(undefined);
        }
        onSent();
      }
    } catch { setError('Unable to send the message.'); }
    finally { submitting.current = false; setSending(false); }
  }

  const provider = PROVIDER_NAMES[conversation.provider];
  return (
    <form className="max-h-[60%] overflow-auto border-t border-stone-200 p-3" onSubmit={(event) => { event.preventDefault(); void send(); }}>
      {conversation.provider === 'gemini' && <div className="mb-2 text-sm">
        <button type="button" className="rounded border border-stone-300 px-2 py-1" onClick={listener.toggle}>
          {listener.phase === 'off' ? 'AI listener' : listener.phase === 'consent' ? 'Cancel' : 'Stop listener'}
        </button>
        {listener.phase === 'consent' ? (
          <div className="mt-2">
            <label className="mb-2 block">Audio input
              <select aria-label="Audio input" className="mt-1 block w-full rounded border border-stone-300 bg-white p-1"
                value={listener.source} onChange={(event) => listener.setSource(event.target.value as AudioSource)}>
                {Object.entries(audioSources).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            </label>
            {['speakers', 'both'].includes(listener.source) && <p>Windows speakers include sound from all applications.</p>}
            With everyone’s permission, send speech from the selected input to Gemini for transcription and automatic replies.
            Conversations are saved locally. Closing this panel stops listening.
            <button type="button" className="mt-2 block rounded bg-stone-900 px-2 py-1 text-white"
              onClick={() => { void listener.start(); }}>Start with consent</button>
          </div>
        ) : listener.active && <span role="status" className="ml-2 font-semibold text-red-700">{audioSources[listener.source]} · {listener.phase}</span>}
      </div>}
      {listener.error && <p role="alert" className="text-sm text-red-700">{listener.error}</p>}
      <fieldset disabled={listener.active} hidden={listener.active}>
      {!listener.active && <ExternalQuestion />}
      <p className="mb-1 text-xs text-stone-600">The send shortcut submits the preview or lets you choose a window to send.</p>
      {preview && (
        <div className="mb-2 rounded border border-stone-200 bg-white p-2">
          <img src={preview.dataUrl} alt="Screenshot attachment preview" className="max-h-28 w-full rounded object-contain" />
          {copied && <p role="status" className="mt-1 text-xs">Window screenshot copied to the clipboard.</p>}
          <button type="button" className="mt-1 rounded border border-stone-300 px-2 py-1 text-xs"
            onClick={() => { setPreview(undefined); void window.papa.discardCapture(conversation.id); }}>Discard screenshot</button>
        </div>
      )}
      <textarea aria-label={`Message to ${provider}`} placeholder={`Message ${provider}`} value={draft} maxLength={16000}
        className="min-h-20 w-full resize-y rounded-md border border-stone-300 bg-white px-3 py-2 text-sm"
        onChange={(event) => setDraft(event.target.value)} />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {microphone.phase === 'recording' ? (
          <button type="button" className="rounded-md border border-red-300 bg-red-50 px-2 py-1.5 text-sm text-red-800"
            onClick={microphone.stop}>Stop microphone · {microphone.seconds}s</button>
        ) : microphone.phase === 'idle' && !microphone.clip ? (
          <button type="button" className="rounded-md border border-stone-300 px-2 py-1.5 text-sm"
            onClick={() => { void microphone.start(); }}>Record mic</button>
        ) : (
          <button type="button" className="rounded-md border border-stone-300 px-2 py-1.5 text-sm"
            onClick={discardRecording}>{transcribing ? 'Cancel transcription' : 'Discard recording'}</button>
        )}
        {microphone.clip && <button type="button" disabled={transcribing}
          className="rounded-md border border-stone-300 px-2 py-1.5 text-sm disabled:opacity-50"
          onClick={() => { void transcribe(); }}>{transcribing ? 'Transcribing…' : `Transcribe with ${provider}`}</button>}
        <button type="button" disabled={busy || capturing || sending}
          className="rounded-md border border-stone-300 px-2 py-1.5 text-sm disabled:opacity-50"
          onClick={() => { void capture(); }}>{capturing ? 'Capturing…' : 'Capture page'}</button>
        {busy || sending ? (
          <button type="button" className="rounded-md border border-stone-300 px-3 py-1.5 text-sm"
            onClick={() => { void window.papa.stopMessage(conversation.id); }}>Stop reply</button>
        ) : (
          <button type="submit" disabled={capturing || (!draft.trim() && !preview)}
            className="rounded-md bg-stone-900 px-3 py-1.5 text-sm text-white disabled:opacity-50">Send to {provider}</button>
        )}
        {canRetry && !preview && !busy && !sending && (
          <button type="button" className="rounded-md border border-stone-300 px-3 py-1.5 text-sm"
            onClick={() => { void send(true); }}>Retry last reply</button>
        )}
      </div>
      {microphone.phase === 'requesting' && <p role="status" className="mt-2 text-xs">Waiting for microphone access…</p>}
      {microphone.clip && <p role="status" className="mt-2 text-xs">Microphone recording ready.</p>}
      {microphone.error && <p role="alert" className="mt-2 text-sm text-red-700">{microphone.error}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      </fieldset>
    </form>
  );
}

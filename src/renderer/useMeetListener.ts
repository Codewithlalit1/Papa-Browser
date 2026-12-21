import { useCallback, useEffect, useRef, useState } from 'react';
import { listenToMeet, type AudioSource } from './meetAudio';

type Session = { controller: AbortController; phase: 'starting' | 'listening' | 'transcribing' | 'replying' };

export function useMeetListener(id: string, available: boolean, onSent: () => void) {
  const session = useRef<Session | undefined>(undefined);
  const [phase, setPhase] = useState<Session['phase'] | 'off' | 'consent'>('off');
  const [error, setError] = useState('');
  const [source, setSource] = useState<AudioSource>('meet');

  const stop = useCallback((message = '') => {
    const active = session.current;
    session.current = undefined;
    active?.controller.abort();
    if (active?.phase === 'transcribing') void window.papa.stopTranscription(id);
    if (active?.phase === 'replying') void window.papa.stopMessage(id);
    setPhase('off');
    setError(message);
  }, [id]);

  useEffect(() => {
    const hide = () => { if (document.hidden) stop(); };
    document.addEventListener('visibilitychange', hide);
    const unsubscribe = window.papa.onAssistantEvent(({ message }) => {
      const active = session.current;
      if (active?.phase !== 'replying' || message.conversationId !== id || message.role !== 'assistant'
          || message.status === 'streaming') return;
      if (message.status !== 'complete') return stop(message.error || 'Meet reply stopped.');
      active.phase = 'listening';
      setPhase('listening');
    });
    return () => {
      unsubscribe();
      document.removeEventListener('visibilitychange', hide);
      stop();
    };
  }, [id, stop]);

  function toggle() {
    if (phase !== 'off') return stop();
    setError('');
    if (!available) return setError('Select an idle Gemini conversation and finish manual recording first.');
    setPhase('consent');
  }

  async function start() {
    if (session.current || phase !== 'consent' || !available) return;
    const active: Session = { controller: new AbortController(), phase: 'starting' };
    session.current = active;
    setPhase('starting');
    const { signal } = active.controller;
    if (source === 'meet') {
      const tabs = window.papa.getTabs();
      const release = window.papa.onTabsChanged((snapshot) => {
        void tabs.then((initial) => {
          const original = initial.tabs.find((tab) => tab.id === initial.activeId);
          const bound = snapshot.tabs.find((tab) => tab.id === initial.activeId);
          if (!signal.aborted && (!bound || bound.url !== original?.url || bound.loading)) stop('Meet tab closed or navigated.');
        });
      });
      signal.addEventListener('abort', release, { once: true });
    }

    async function respond(wav: ArrayBuffer) {
      if (signal.aborted || active.phase !== 'listening') return;
      active.phase = 'transcribing';
      setPhase('transcribing');
      try {
        const transcript = await window.papa.transcribeMicrophone(id, wav);
        if (signal.aborted) return;
        if ('error' in transcript) return stop(transcript.error);
        active.phase = 'replying';
        setPhase('replying');
        const result = await window.papa.sendMessage(id, transcript.text);
        if (signal.aborted) return;
        if (result) return stop(result);
        onSent();
      } catch { if (!signal.aborted) stop('Unable to process Meet audio. Check your connection.'); }
    }

    try {
      await listenToMeet(source, signal, (wav) => { void respond(wav); },
        () => { if (!signal.aborted) stop('Audio input ended.'); }, () => active.phase !== 'listening');
      if (signal.aborted) return;
      active.phase = 'listening';
      setPhase('listening');
    } catch (cause) {
      if (!signal.aborted) stop((source === 'meet' ? 'Open the Google Meet tab in Papa Browser. ' : 'Check Windows audio permissions and devices. ')
        + (cause instanceof Error ? cause.message : ''));
    }
  }
  return { phase, error, toggle, start, source, setSource, active: phase !== 'off' };
}

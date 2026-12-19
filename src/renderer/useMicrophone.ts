import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_RECORDING_SECONDS } from '../shared/wav';
import { prepareRecording } from './prepareRecording';

const LIMIT_BYTES = 8_000_000;
type Phase = 'idle' | 'requesting' | 'recording' | 'finishing';
type Recording = {
  stream: MediaStream;
  recorder: MediaRecorder;
  chunks: Blob[];
  bytes: number;
  keep: boolean;
  clock: number;
  deadline: number;
};

function closeTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop();
}

function release(recording: Recording): void {
  window.clearInterval(recording.clock);
  window.clearTimeout(recording.deadline);
  if (recording.recorder.state !== 'inactive') recording.recorder.stop();
  closeTracks(recording.stream);
}

export function useMicrophone() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [seconds, setSeconds] = useState(0);
  const [clip, setClip] = useState<ArrayBuffer>();
  const [error, setError] = useState('');
  const active = useRef<Recording | undefined>(undefined);
  const attempt = useRef(0);

  const dispose = useCallback(() => {
    attempt.current++;
    const previous = active.current;
    active.current = undefined;
    if (previous) {
      previous.keep = false;
      release(previous);
    }
  }, []);

  const discard = useCallback(() => {
    dispose();
    setPhase('idle');
    setClip(undefined);
  }, [dispose]);

  useEffect(() => {
    const onVisibility = () => { if (document.hidden) discard(); };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      dispose();
    };
  }, [discard, dispose]);

  function stop() {
    const current = active.current;
    if (!current) return;
    setPhase('finishing');
    release(current);
  }

  async function start() {
    if (phase !== 'idle' || active.current) return;
    const id = ++attempt.current;
    setPhase('requesting');
    setSeconds(0);
    setClip(undefined);
    setError('');
    let stream: MediaStream | undefined;
    try {
      const lease = await window.papa.armMicrophone();
      try {
        if (attempt.current !== id) return;
        stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1 }, video: false });
      } finally { void window.papa.disarmMicrophone(lease).catch(() => {}); }
      if (attempt.current !== id) {
        closeTracks(stream);
        return;
      }
      const recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 64000 });
      const recording: Recording = { stream, recorder, chunks: [], bytes: 0, keep: true, clock: 0, deadline: 0 };
      active.current = recording;
      recorder.ondataavailable = ({ data }) => {
        if (!recording.keep || !data.size) return;
        if (recording.bytes + data.size > LIMIT_BYTES) {
          discard();
          setError('The recording exceeded the allowed size.');
          return;
        }
        recording.chunks.push(data);
        recording.bytes += data.size;
      };
      recorder.onstop = () => {
        if (active.current !== recording) return;
        closeTracks(recording.stream);
        window.clearInterval(recording.clock);
        window.clearTimeout(recording.deadline);
        if (!recording.keep || !recording.bytes) {
          active.current = undefined;
          setPhase('idle');
          return;
        }
        const captured = new Blob(recording.chunks, { type: recorder.mimeType });
        recording.chunks = [];
        void prepareRecording(captured).then((wav) => {
          if (active.current === recording) setClip(wav);
        }, () => {
          if (active.current === recording) setError('Unable to prepare this microphone recording.');
        }).finally(() => {
          if (active.current === recording) {
            active.current = undefined;
            setPhase('idle');
          }
        });
      };
      const deviceError = () => {
        if (active.current !== recording) return;
        discard();
        setError('The microphone disconnected.');
      };
      recorder.onerror = deviceError;
      for (const track of stream.getAudioTracks()) track.addEventListener('ended', deviceError, { once: true });
      const started = performance.now();
      recording.clock = window.setInterval(() => setSeconds(Math.min(MAX_RECORDING_SECONDS, Math.floor((performance.now() - started) / 1000))), 250);
      recording.deadline = window.setTimeout(stop, MAX_RECORDING_SECONDS * 1000);
      recorder.start(500);
      setPhase('recording');
    } catch {
      if (stream) closeTracks(stream);
      if (attempt.current === id) {
        discard();
        setError('Microphone access failed. Check Windows microphone permissions and the input device.');
      }
    }
  }

  return { phase, seconds, clip, error, start, stop, discard };
}

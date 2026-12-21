import { SpeechDetector } from '../shared/speech-detector';
import { WAV_SAMPLE_RATE } from '../shared/wav';

export const audioSources = {
  meet: 'Meet audio',
  speakers: 'Windows speakers',
  microphone: 'Microphone',
  both: 'Speakers and microphone',
};
export type AudioSource = keyof typeof audioSources;

export async function listenToMeet(mode: AudioSource, signal: AbortSignal, onSpeech: (wav: ArrayBuffer) => void,
  onLoss: () => void, paused: () => boolean) {
  const streams: MediaStream[] = [];
  function add(stream: MediaStream) {
    for (const video of stream.getVideoTracks()) video.stop();
    const release = () => stream.getTracks().forEach((track) => track.stop());
    if (signal.aborted) {
      release();
      signal.throwIfAborted();
    }
    signal.addEventListener('abort', release, { once: true });
    const audio = stream.getAudioTracks()[0];
    if (!audio || audio.readyState !== 'live') throw new Error('Selected audio input is unavailable.');
    audio.addEventListener('ended', onLoss, { once: true });
    streams.push(stream);
  }
  if (mode !== 'microphone') {
    if (mode !== 'meet') await window.papa.armOutput();
    signal.throwIfAborted();
    add(await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true }));
  }
  if (mode === 'microphone' || mode === 'both') {
    const lease = await window.papa.armMicrophone();
    try {
      signal.throwIfAborted();
      add(await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true }, video: false }));
    } finally { await window.papa.disarmMicrophone(lease); }
  }
  signal.throwIfAborted();
  const context = new AudioContext({ sampleRate: WAV_SAMPLE_RATE });
  signal.addEventListener('abort', () => { void context.close(); }, { once: true });
  const processor = context.createScriptProcessor(2048, 1, 1);
  const detector = new SpeechDetector();
  processor.onaudioprocess = (event) => {
    if (signal.aborted || paused()) return;
    const wav = detector.push(event.inputBuffer.getChannelData(0));
    if (wav) onSpeech(wav);
  };
  for (const stream of streams) {
    const gain = context.createGain();
    gain.gain.value = 1 / streams.length;
    context.createMediaStreamSource(stream).connect(gain).connect(processor);
  }
  // Keep the output silent to avoid playing captured speech back into the capture.
  processor.connect(context.destination);
  await context.resume();
}

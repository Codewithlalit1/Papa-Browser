import { SpeechDetector } from '../shared/speech-detector';
import { WAV_SAMPLE_RATE } from '../shared/wav';

export async function listenToMeet(signal: AbortSignal, onSpeech: (wav: ArrayBuffer) => void,
  onLoss: () => void, paused: () => boolean) {
  const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
  for (const video of stream.getVideoTracks()) video.stop();
  const release = () => stream.getTracks().forEach((track) => track.stop());
  if (signal.aborted) return release();
  signal.addEventListener('abort', release, { once: true });
  const audio = stream.getAudioTracks()[0];
  if (!audio || audio.readyState !== 'live') throw new Error('Meet tab audio is unavailable.');
  audio.addEventListener('ended', onLoss, { once: true });
  const context = new AudioContext({ sampleRate: WAV_SAMPLE_RATE });
  signal.addEventListener('abort', () => { void context.close(); }, { once: true });
  const source = context.createMediaStreamSource(stream);
  const processor = context.createScriptProcessor(2048, 1, 1);
  const detector = new SpeechDetector();
  processor.onaudioprocess = (event) => {
    if (signal.aborted || paused()) return;
    const wav = detector.push(event.inputBuffer.getChannelData(0));
    if (wav) onSpeech(wav);
  };
  source.connect(processor);
  // Leave the output buffer silent. Meet provides the local playback.
  processor.connect(context.destination);
  await context.resume();
}

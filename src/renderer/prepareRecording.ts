import { encodeMonoWav, WAV_SAMPLE_RATE } from '../shared/wav';

export async function prepareRecording(clip: Blob): Promise<ArrayBuffer> {
  const audio = new OfflineAudioContext(1, 1, WAV_SAMPLE_RATE);
  const decoded = await audio.decodeAudioData(await clip.arrayBuffer());
  const channels = Array.from({ length: decoded.numberOfChannels }, (_, channel) => decoded.getChannelData(channel));
  return encodeMonoWav(channels);
}

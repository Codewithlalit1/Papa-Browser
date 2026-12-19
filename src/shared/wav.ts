export const WAV_SAMPLE_RATE = 16000;
export const MAX_RECORDING_SECONDS = 120;
const HEADER_BYTES = 44;
const MAX_SAMPLES = WAV_SAMPLE_RATE * MAX_RECORDING_SECONDS;
export const MAX_WAV_BYTES = HEADER_BYTES + MAX_SAMPLES * 2;

function writeTag(view: DataView, offset: number, tag: string): void {
  for (let index = 0; index < tag.length; index++) view.setUint8(offset + index, tag.charCodeAt(index));
}

export function encodeMonoWav(channels: readonly Float32Array[]): ArrayBuffer {
  const first = channels[0];
  if (!first?.length || channels.some((channel) => channel.length !== first.length)) throw new Error('No recorded audio.');
  const count = Math.min(first.length, MAX_SAMPLES);
  const output = new ArrayBuffer(HEADER_BYTES + count * 2);
  const view = new DataView(output);
  writeTag(view, 0, 'RIFF');
  view.setUint32(4, output.byteLength - 8, true);
  writeTag(view, 8, 'WAVE');
  writeTag(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, WAV_SAMPLE_RATE, true);
  view.setUint32(28, WAV_SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeTag(view, 36, 'data');
  view.setUint32(40, count * 2, true);
  for (let index = 0; index < count; index++) {
    const sum = channels.reduce((total, channel) => total + (channel[index] ?? 0), 0);
    const sample = Number.isFinite(sum) ? Math.max(-1, Math.min(1, sum / channels.length)) : 0;
    view.setInt16(HEADER_BYTES + index * 2, Math.round(sample < 0 ? sample * 32768 : sample * 32767), true);
  }
  return output;
}

export function isMonoWav(input: unknown): input is ArrayBuffer {
  if (!(input instanceof ArrayBuffer) || input.byteLength <= HEADER_BYTES || input.byteLength > MAX_WAV_BYTES
    || input.byteLength % 2 !== 0) return false;
  const view = new DataView(input);
  return view.getUint32(0) === 0x52494646 && view.getUint32(8) === 0x57415645
    && view.getUint32(12) === 0x666d7420 && view.getUint32(16, true) === 16
    && view.getUint32(4, true) === input.byteLength - 8
    && view.getUint16(20, true) === 1 && view.getUint16(22, true) === 1
    && view.getUint32(24, true) === WAV_SAMPLE_RATE && view.getUint32(28, true) === WAV_SAMPLE_RATE * 2
    && view.getUint16(32, true) === 2 && view.getUint16(34, true) === 16
    && view.getUint32(36) === 0x64617461 && view.getUint32(40, true) === input.byteLength - HEADER_BYTES;
}

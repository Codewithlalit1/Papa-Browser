import { encodeMonoWav, WAV_SAMPLE_RATE } from './wav';

export class SpeechDetector {
  private chunks: Float32Array[] = [];
  private samples = 0;
  private voiced = 0;
  private quiet = 0;

  push(frame: Float32Array): ArrayBuffer | undefined {
    let energy = 0;
    for (const sample of frame) energy += sample * sample;
    const speech = energy > frame.length * 0.0001;
    if (!speech && !this.voiced) {
      this.chunks = [frame.slice()];
      this.samples = frame.length;
      return;
    }
    this.chunks.push(frame.slice());
    this.samples += frame.length;
    if (speech) this.voiced += frame.length;
    this.quiet = speech ? 0 : this.quiet + frame.length;
    if (this.quiet < WAV_SAMPLE_RATE * 0.9 && this.samples < WAV_SAMPLE_RATE * 45) return;
    const output = this.voiced >= WAV_SAMPLE_RATE * 0.25 ? new Float32Array(this.samples) : undefined;
    let offset = 0;
    for (const chunk of this.chunks) {
      output?.set(chunk, offset);
      offset += chunk.length;
    }
    this.chunks = [];
    this.samples = this.voiced = this.quiet = 0;
    if (output) return encodeMonoWav([output]);
  }
}

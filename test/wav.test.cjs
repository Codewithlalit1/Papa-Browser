const assert = require('node:assert/strict');
const test = require('node:test');
const { encodeMonoWav, isMonoWav, MAX_WAV_BYTES, WAV_SAMPLE_RATE } = require('../dist/shared/wav');

test('WAV encoding downmixes, clips and writes little-endian 16 kHz mono PCM', () => {
  const wav = encodeMonoWav([Float32Array.from([1, -2, 0.5]), Float32Array.from([0, -2, -0.5])]);
  const view = new DataView(wav);
  assert.equal(isMonoWav(wav), true);
  assert.equal(view.getUint32(24, true), WAV_SAMPLE_RATE);
  assert.equal(view.getInt16(44, true), 16384);
  assert.equal(view.getInt16(46, true), -32768);
  assert.equal(view.getInt16(48, true), 0);
  view.setUint16(22, 2, true);
  assert.equal(isMonoWav(wav), false);
});

test('WAV files cannot exceed the recording limit', () => {
  const wav = encodeMonoWav([new Float32Array(WAV_SAMPLE_RATE * 121)]);
  assert.equal(wav.byteLength, MAX_WAV_BYTES);
  assert.throws(() => encodeMonoWav([]));
  assert.equal(isMonoWav(new ArrayBuffer(MAX_WAV_BYTES + 2)), false);
});

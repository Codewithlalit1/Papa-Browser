const assert = require('node:assert/strict');
const test = require('node:test');
const { SpeechDetector } = require('../dist/shared/speech-detector');
const { isMonoWav } = require('../dist/shared/wav');

test('silence and a single short sound do not submit a turn', () => {
  const detector = new SpeechDetector();
  const silence = new Float32Array(1600);
  detector.push(silence.slice().fill(0.1));
  for (let i = 0; i < 100; i++) assert.equal(detector.push(silence), undefined);
});

test('a pause produces exactly one valid recording per utterance', () => {
  const detector = new SpeechDetector();
  for (let turn = 0; turn < 2; turn++) {
    for (let i = 0; i < 5; i++) assert.equal(detector.push(new Float32Array(1600).fill(0.08)), undefined);
    for (let i = 0; i < 8; i++) assert.equal(detector.push(new Float32Array(1600)), undefined);
    assert.ok(isMonoWav(detector.push(new Float32Array(1600))));
    assert.equal(detector.push(new Float32Array(1600)), undefined);
  }
});

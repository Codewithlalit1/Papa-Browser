const assert = require('node:assert/strict');
const test = require('node:test');
const { Transcription } = require('../dist/main/transcription');
const { encodeMonoWav } = require('../dist/shared/wav');

test('invalid audio and cancellation during key lookup do not contact the provider', async () => {
  const key = Promise.withResolvers();
  let requests = 0;
  const service = new Transcription({ get: () => ({ provider: 'gemini' }) }, { read: () => key.promise }, {
    gemini: async () => { requests++; return 'hello'; },
  });
  const valid = encodeMonoWav([Float32Array.from([0.1, 0.2])]);
  assert.match((await service.send('conversation', new Uint8Array(100))).error, /invalid/);
  const pending = service.send('conversation', valid);
  service.stop('conversation');
  key.resolve('fixture');
  assert.match((await pending).error, /stopped/);
  assert.equal(requests, 0);
  assert.deepEqual(await service.send('conversation', valid), { text: 'hello' });
  assert.equal(requests, 1);
});

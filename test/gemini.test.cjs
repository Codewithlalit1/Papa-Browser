const assert = require('node:assert/strict');
const test = require('node:test');
const { streamGemini, transcribeGemini, GEMINI_CHAT_MODEL } = require('../dist/main/gemini');
const { encodeMonoWav } = require('../dist/shared/wav');

test('Gemini converts message roles and streams only visible answer text', async () => {
  const fetcher = async (url, init) => {
    assert.equal(url, `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_CHAT_MODEL}:streamGenerateContent?alt=sse`);
    assert.equal(init.headers['x-goog-api-key'], 'fixture');
    assert.deepEqual(JSON.parse(init.body).contents, [
      { role: 'user', parts: [{ text: 'One' }] }, { role: 'model', parts: [{ text: 'Two' }] },
    ]);
    return new Response(
      'data: {"candidates":[{"content":{"parts":[{"text":"internal","thought":true},{"text":"Answer"}]}}]}\n\n' +
      'data: {"candidates":[{"finishReason":"STOP"}]}\n',
    );
  };
  const output = [];
  const turns = [{ role: 'user', text: 'One' }, { role: 'assistant', text: 'Two' }];
  for await (const delta of streamGemini({ key: 'fixture', turns, signal: new AbortController().signal }, fetcher)) {
    output.push(delta);
  }
  assert.deepEqual(output, ['Answer']);
});

test('Gemini transcription submits the WAV inline and returns the visible transcript', async () => {
  const wav = encodeMonoWav([Float32Array.from([0, 0.2, -0.2])]);
  const fetcher = async (url, init) => {
    assert.match(url, /:generateContent$/);
    assert.equal(init.headers['x-goog-api-key'], 'fixture');
    const audio = JSON.parse(init.body).contents[0].parts[1].inlineData;
    assert.equal(audio.mimeType, 'audio/wav');
    assert.deepEqual(Buffer.from(audio.data, 'base64'), Buffer.from(wav));
    return Response.json({ candidates: [{ content: { parts: [
      { text: 'internal', thought: true }, { text: 'Editable transcript' },
    ] } }] });
  };
  assert.equal(await transcribeGemini({ wav, key: 'fixture', signal: new AbortController().signal }, fetcher), 'Editable transcript');
});

test('Gemini receives the screenshot as one inline image on the final user turn', async () => {
  const fetcher = async (_url, init) => {
    assert.deepEqual(JSON.parse(init.body).contents, [
      { role: 'user', parts: [{ text: 'Earlier' }] },
      { role: 'user', parts: [{ text: 'Summarize' }, { inlineData: { mimeType: 'image/jpeg', data: 'Zml4dHVyZQ==' } }] },
    ]);
    return new Response('data: {"candidates":[{"finishReason":"STOP"}]}\n\n');
  };
  const turns = [{ role: 'user', text: 'Earlier' }, { role: 'user', text: 'Summarize' }];
  for await (const delta of streamGemini({
    key: 'fixture', turns, image: 'data:image/jpeg;base64,Zml4dHVyZQ==', signal: new AbortController().signal,
  }, fetcher)) assert.fail(delta);
});

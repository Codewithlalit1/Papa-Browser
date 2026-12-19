const assert = require('node:assert/strict');
const test = require('node:test');
const { streamOpenAI, OPENAI_CHAT_MODEL, OPENAI_SPEECH_MODEL, transcribeOpenAI } = require('../dist/main/openai');
const { encodeMonoWav } = require('../dist/shared/wav');

test('OpenAI streams a split UTF-8 response and skips unrelated events', async () => {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(
    'data: {"type":"response.created"}\r\n\r\n' +
    'data: {"type":"response.output_text.delta","delta":"café"}\r\n\r\n' +
    'data: {"type":"response.completed"}\r\n\r\n',
  );
  const split = bytes.indexOf(0xc3) + 1;
  const fetcher = async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/responses');
    assert.equal(init.headers.Authorization, 'Bearer fixture');
    const body = JSON.parse(init.body);
    assert.equal(body.model, OPENAI_CHAT_MODEL);
    assert.equal(body.store, false);
    assert.deepEqual(body.input, [{ role: 'user', content: 'Hello' }]);
    return new Response(new ReadableStream({ start(controller) {
      controller.enqueue(bytes.slice(0, split));
      controller.enqueue(bytes.slice(split));
      controller.close();
    } }));
  };
  const output = [];
  for await (const delta of streamOpenAI({
    key: 'fixture', turns: [{ role: 'user', text: 'Hello' }], signal: new AbortController().signal,
  }, fetcher)) output.push(delta);
  assert.deepEqual(output, ['café']);
});

test('OpenAI transcription uploads the confirmed WAV as a multipart file', async () => {
  const wav = encodeMonoWav([Float32Array.from([0, 0.1, -0.1])]);
  const fetcher = async (url, init) => {
    assert.equal(url, 'https://api.openai.com/v1/audio/transcriptions');
    assert.equal(init.body.get('model'), OPENAI_SPEECH_MODEL);
    assert.deepEqual(await init.body.get('file').arrayBuffer(), wav);
    return Response.json({ text: 'Editable transcript' });
  };
  assert.equal(await transcribeOpenAI({ wav, key: 'fixture', signal: new AbortController().signal }, fetcher), 'Editable transcript');
});

test('OpenAI receives the explicitly selected screenshot on the final user turn only', async () => {
  const image = 'data:image/jpeg;base64,Zml4dHVyZQ==';
  const fetcher = async (_url, init) => {
    assert.deepEqual(JSON.parse(init.body).input, [
      { role: 'assistant', content: 'Earlier' },
      { role: 'user', content: [
        { type: 'input_text', text: 'Summarize' },
        { type: 'input_image', image_url: image, detail: 'auto' },
      ] },
    ]);
    return new Response('data: {"type":"response.completed"}\n\n');
  };
  const turns = [{ role: 'assistant', text: 'Earlier' }, { role: 'user', text: 'Summarize' }];
  for await (const delta of streamOpenAI({ key: 'fixture', turns, image, signal: new AbortController().signal }, fetcher)) {
    assert.fail(delta);
  }
});

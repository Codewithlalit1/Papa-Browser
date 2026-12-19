const assert = require('node:assert/strict');
const test = require('node:test');
const { streamOpenAI, OPENAI_CHAT_MODEL } = require('../dist/main/openai');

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

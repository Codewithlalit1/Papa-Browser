const assert = require('node:assert/strict');
const test = require('node:test');
const { streamGemini, GEMINI_CHAT_MODEL } = require('../dist/main/gemini');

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

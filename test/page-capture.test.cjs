const assert = require('node:assert/strict');
const test = require('node:test');
const { PageCapture } = require('../dist/main/page-capture');

test('discarding an in-flight screenshot or navigating invalidates it', async () => {
  const pending = Promise.withResolvers();
  const contents = { capturePage: () => pending.promise };
  let revision = 1;
  const capture = new PageCapture(() => ({ contents, revision }));
  const first = capture.capture('conversation-1');
  const second = capture.capture('conversation-2');
  capture.discard('conversation-2');
  const third = capture.capture('conversation-3');
  revision++;
  pending.resolve({});
  for (const result of await Promise.all([first, second, third])) assert.match(result.error, /page changed/);
});

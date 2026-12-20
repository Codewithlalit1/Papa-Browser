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

test('a captured image belongs to one conversation and can be discarded in memory', async () => {
  const contents = { capturePage: async () => ({
    isEmpty: () => false, getSize: () => ({ width: 40, height: 30 }), toJPEG: () => Buffer.from('fixture'),
  }) };
  const capture = new PageCapture(() => ({ contents, revision: 1 }));
  const preview = await capture.capture('one');
  assert.equal(capture.read('two', preview.id), undefined);
  assert.equal(capture.read('one', preview.id), preview.dataUrl);
  const clipboardPreview = await capture.capture();
  assert.equal(clipboardPreview.dataUrl, preview.dataUrl);
  assert.equal(capture.read('one', clipboardPreview.id), undefined);
  assert.equal(capture.read('one', preview.id), preview.dataUrl);
  capture.discard('one');
  assert.equal(capture.read('one', preview.id), undefined);
});

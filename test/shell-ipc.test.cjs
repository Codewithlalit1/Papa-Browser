const assert = require('node:assert/strict');
const test = require('node:test');
const { isTrustedShell } = require('../dist/main/shell-ipc');

test('only the trusted main frame receives access to shell IPC', () => {
  const frame = { url: 'papa://app/' };
  const shell = { mainFrame: frame };
  assert.equal(isTrustedShell({ sender: shell, senderFrame: frame }, shell), true);
  assert.equal(isTrustedShell({ sender: {}, senderFrame: frame }, shell), false);
  assert.equal(isTrustedShell({ sender: shell, senderFrame: { ...frame } }, shell), false);
  assert.equal(isTrustedShell({ sender: shell, senderFrame: null }, shell), false);
  frame.url = 'https://example.com/';
  assert.equal(isTrustedShell({ sender: shell, senderFrame: frame }, shell), false);
});

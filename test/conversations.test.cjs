const assert = require('node:assert/strict');
const test = require('node:test');
const { Conversations } = require('../dist/main/conversations');
const { openBrowserDatabase } = require('../dist/main/database');

test('conversation turns preserve their provider and ordering transactionally', () => {
  const database = openBrowserDatabase(':memory:');
  try {
    const store = new Conversations(database);
    const first = store.create('openai');
    const second = store.create('gemini');
    const { user, reply } = store.beginTurn(first.id, 'Summarize these notes');
    store.saveReply(reply.id, 'A summary.', 'complete');
    assert.equal(store.get(first.id).provider, 'openai');
    assert.equal(store.get(first.id).title, 'Summarize these notes');
    assert.deepEqual(store.messages(first.id).map(({ id, text, status }) => ({ id, text, status })), [
      { id: user.id, text: 'Summarize these notes', status: 'complete' },
      { id: reply.id, text: 'A summary.', status: 'complete' },
    ]);
    assert.deepEqual(store.messages(second.id), []);
    assert.throws(() => store.beginTurn('absent', 'This cannot be attached'));
    assert.equal(store.list().length, 2);
  } finally { database.close(); }
});

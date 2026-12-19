const assert = require('node:assert/strict');
const test = require('node:test');
const { AssistantService } = require('../dist/main/assistant-service');
const { Conversations } = require('../dist/main/conversations');
const { openBrowserDatabase } = require('../dist/main/database');

test('streamed replies are routed by request and checkpointed to the same conversation', async () => {
  const database = openBrowserDatabase(':memory:');
  try {
    const store = new Conversations(database);
    const first = store.create('openai');
    const second = store.create('gemini');
    const release = Promise.withResolvers();
    const finished = Promise.withResolvers();
    const events = [];
    const response = (name) => async function* ({ turns }) {
      yield name + ': ' + turns.at(-1).text;
      await release.promise;
      yield '!';
    };
    const service = new AssistantService(store, { read: async () => 'fixture' }, {
      openai: response('OpenAI'), gemini: response('Gemini'),
    }, (event) => {
      events.push(event);
      if (events.filter(({ message }) => message.role === 'assistant' && message.status === 'complete').length === 2) {
        finished.resolve();
      }
    });
    assert.equal(await service.start(first.id, 'one'), undefined);
    assert.match(await service.start(first.id, 'duplicate'), /already/);
    assert.equal(await service.start(second.id, 'two'), undefined);
    release.resolve();
    await finished.promise;
    assert.equal(store.messages(first.id)[1].text, 'OpenAI: one!');
    assert.equal(store.messages(second.id)[1].text, 'Gemini: two!');
    const firstEvents = events.filter(({ message }) => message.conversationId === first.id);
    assert.equal(new Set(firstEvents.map(({ requestId }) => requestId)).size, 1);
    assert.deepEqual(firstEvents.slice(0, 2).map(({ message }) => message.role), ['user', 'assistant']);
  } finally { database.close(); }
});

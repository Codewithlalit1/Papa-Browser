const test = require('node:test');
const assert = require('node:assert/strict');
const { freshCredential, checkLicense, offlineDeadline } = require('../dist/main/license-client');

test('offline allowance is bounded by last success and expiry and never renewed by errors', async () => {
  const config = { origin: 'https://example.invalid', graceSeconds: 300 };
  const state = freshCredential(config.origin);
  assert.equal(offlineDeadline(state, config), 0);
  const now = Date.now();
  const saved = { ...state, id: 'one', checked: now };
  assert.equal(offlineDeadline(saved, config), now + 300000);
  assert.equal(offlineDeadline({ ...saved, expires: now + 60000 }, config), now + 60000);
  assert.equal(offlineDeadline({ ...saved, checked: now + 60000 }, config), 0);
  assert.equal(await checkLicense(saved, undefined, async () => new Response(null, { status: 403 })), 'denied');
  assert.equal(await checkLicense(saved, undefined, async () => { throw Error(); }), 'offline');
  assert.equal(offlineDeadline(saved, config), now + 300000);
});

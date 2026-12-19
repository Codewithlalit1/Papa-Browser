const assert = require('node:assert/strict');
const test = require('node:test');
const { guestPreferences } = require('../dist/main/browsing-profile');

test('website views share their profile without the privileged preload', () => {
  const profile = {};
  const settings = guestPreferences(profile);
  assert.equal(settings.session, profile);
  assert.equal(settings.preload, undefined);
  assert.equal(settings.nodeIntegration, false);
  assert.equal(settings.contextIsolation, true);
  assert.equal(settings.sandbox, true);
  assert.equal(settings.webSecurity, true);
});

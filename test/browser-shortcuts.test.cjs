const assert = require('node:assert/strict');
const test = require('node:test');
const { shortcutAction } = require('../dist/main/browser-shortcuts');
const { DEFAULT_SHORTCUTS } = require('../dist/shared/shortcuts');

function key(input) {
  return shortcutAction({
    type: 'keyDown', key: 't', control: false, alt: false, shift: false, meta: false, isAutoRepeat: false, ...input,
  }, DEFAULT_SHORTCUTS);
}

test('shortcuts match the exact configured Windows key chord', () => {
  assert.equal(key({ control: true }), 'new-tab');
  assert.equal(key({ control: true, shift: true, key: 'T' }), 'reopen-tab');
  assert.equal(key({ key: 'Tab', control: true, shift: true }), 'previous-tab');
  assert.equal(key({ key: 'ArrowLeft', alt: true }), 'back');
  assert.equal(key({ control: true, alt: true }), undefined);
  assert.equal(key({ type: 'keyUp', control: true }), undefined);
  assert.equal(key({ control: true, isAutoRepeat: true }), undefined);
});

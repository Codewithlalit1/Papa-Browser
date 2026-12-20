const assert = require('node:assert/strict');
const test = require('node:test');
const { BrowserShortcuts, shortcutAction, validateShortcuts } = require('../dist/main/browser-shortcuts');
const { DEFAULT_SHORTCUTS } = require('../dist/shared/shortcuts');
const { SettingsStore } = require('../dist/main/settings-store');
const { openBrowserDatabase } = require('../dist/main/database');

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
  assert.equal(key({ key: '[', code: 'BracketLeft', control: true }), 'previous-response');
  assert.equal(key({ key: '}', code: 'BracketRight', control: true, shift: true }), undefined);
  assert.equal(key({ key: 'Enter', control: true }), 'send-prompt');
  assert.equal(key({ key: 'Unidentified', code: 'PageUp', control: true, shift: true }), 'increase-opacity');
  assert.equal(key({ key: 'PageDown', control: true, shift: true }), 'decrease-opacity');
  assert.equal(key({ key: 'PageUp', alt: true }), 'scroll-page-up');
  assert.equal(key({ key: 'PageDown', alt: true }), 'scroll-page-down');
  assert.equal(key({ key: 'K', control: true, shift: true }), 'increase-opacity');
  assert.equal(key({ key: 'j', alt: true }), 'scroll-page-down');
});

test('older custom bindings take priority over new defaults', () => {
  const { shortcuts } = validateShortcuts({ 'new-tab': 'Ctrl+Enter' }, true);
  assert.equal(shortcuts['new-tab'], 'Ctrl+Enter');
  assert.equal(shortcuts['send-prompt'], '');
});

test('saved Page-key defaults migrate while custom and disabled bindings remain intact', () => {
  const { shortcuts } = validateShortcuts({
    'increase-opacity': 'Ctrl+Shift+PageUp',
    'decrease-opacity': '',
    'scroll-page-up': 'Alt+F8',
    'scroll-page-down': 'Alt+PageDown',
  }, true);
  assert.equal(shortcuts['increase-opacity'], 'Ctrl+Shift+K');
  assert.equal(shortcuts['decrease-opacity'], '');
  assert.equal(shortcuts['scroll-page-up'], 'Alt+F8');
  assert.equal(shortcuts['scroll-page-down'], 'Alt+J');
});

test('validates conflicts, normalizes custom combinations, and persists resets', () => {
  assert.match(validateShortcuts({ 'new-tab': 'Ctrl+L' }).error, /already assigned/);
  assert.match(validateShortcuts({ 'new-tab': 't' }).error, /Invalid/);
  const database = openBrowserDatabase(':memory:');
  try {
    const settings = new SettingsStore(database);
    const first = new BrowserShortcuts({}, settings);
    assert.equal(first.save({ 'new-tab': 'shift + ctrl + k' }).shortcuts['new-tab'], 'Ctrl+Shift+K');
    const second = new BrowserShortcuts({}, settings);
    assert.equal(second.get()['new-tab'], 'Ctrl+Shift+K');
    assert.deepEqual(second.reset().shortcuts, DEFAULT_SHORTCUTS);
  } finally {
    database.close();
  }
});

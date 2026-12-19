const assert = require('node:assert/strict');
const test = require('node:test');
const { clampPageBounds, isPageBounds } = require('../dist/main/page-surface');

test('guest view bounds respect the available window dimensions', () => {
  assert.deepEqual(clampPageBounds({ x: -2, y: 50.4, width: 999, height: 900 }, 800, 600), {
    x: 0, y: 50, width: 800, height: 550,
  });
  assert.deepEqual(clampPageBounds({ x: 1200, y: 60, width: 40, height: 20 }, 800, 600), {
    x: 800, y: 60, width: 0, height: 20,
  });
});

test('IPC layout payloads must be finite rectangles', () => {
  assert.equal(isPageBounds({ x: 0, y: 45, width: 1000, height: 600 }), true);
  for (const candidate of [null, {}, { x: 0, y: 0, width: -1, height: 1 }, { x: 0, y: 0, width: Infinity, height: 1 }]) {
    assert.equal(isPageBounds(candidate), false);
  }
});

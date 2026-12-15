import assert from 'node:assert/strict';
import { test } from 'node:test';
import { landscape } from './field.mjs';
import { arena } from './movement.mjs';

test('scenery is deterministic and stays outside combat and pickup space', () => {
  const layout = landscape();
  assert.deepEqual(layout, landscape());
  const clearance = ({ x, z }) => Math.hypot(Math.max(0, Math.abs(x) - arena.halfWidth),
    Math.max(0, Math.abs(z) - arena.halfDepth));
  assert.ok(layout.trees.length && layout.hills.length);
  for (const tree of layout.trees) assert.ok(clearance(tree) > tree.height * 0.26);
  for (const hill of layout.hills) assert.ok(clearance(hill) > hill.radius);
});

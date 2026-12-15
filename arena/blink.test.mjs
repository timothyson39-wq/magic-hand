import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arena } from './movement.mjs';
import { blinkPreview, castBlink, createRun, cycleSlot, storeSpell } from './survival.mjs';
import { duel } from './swordsman.mjs';

const origin = { x: 0, z: 0 };
const ready = () => storeSpell(createRun(), 'Blink');

test('Blink preview tracks live landing constraints without spending the slot', () => {
  const run = ready();
  assert.equal(blinkPreview(cycleSlot(run, 1), origin, 0), null);
  assert.equal(blinkPreview({ ...run, health: 0 }, origin, 0), null);
  const edge = { x: 0, z: arena.halfDepth - arena.playerRadius };
  assert.equal(blinkPreview(run, edge, 0), edge);
  for (const position of [origin, edge, { x: 0, z: -1.5, height: 1.2, vy: 1 }]) {
    for (const yaw of [0, 0.5, -1, Math.PI]) {
      const preview = blinkPreview(run, position, yaw);
      assert.deepEqual(castBlink(run, position, yaw).position, { ...position, ...preview });
      assert.equal(run.slots[0], 'Blink');
    }
  }
});

test('Blink passes through enemies and spends one copy with no cooldown', () => {
  const run = storeSpell(ready(), 'Blink');
  const first = castBlink(run, origin, 0);
  assert.deepEqual(first.position, { x: 0, z: 5 });
  assert.equal(first.run.slots[0], null);
  assert.equal(first.run.slots[1], 'Blink');
  assert.equal(first.run.enemies, run.enemies);
  const second = castBlink(cycleSlot(first.run, 1), first.position, Math.PI / 2);
  assert.deepEqual(second.position, { x: 5, z: 5 });
  assert.equal(second.run.slots[1], null);
});

test('Blink keeps its heading at a wall and retains a blocked cast', () => {
  const run = { ...ready(), phase: 'prepare', enemies: [] };
  const start = { x: 0, z: 9 };
  const edge = arena.halfDepth - arena.playerRadius;
  const next = castBlink(run, start, -Math.PI / 4);
  assert.equal(next.position.z, edge);
  assert.ok(Math.abs(next.position.x + edge - start.z) < 1e-8);
  assert.equal(next.run.slots[0], null);
  assert.equal(castBlink(run, next.position, 0).run, run);
});

test('Blink backs up from an occupied landing through overlapping enemy clearances', () => {
  const enemies = [{ x: 0, z: 4 }, { x: 0, z: 5 }, { x: 0, z: 1 }];
  const next = castBlink({ ...ready(), enemies }, origin, 0);
  assert.equal(next.position.z, 4 - duel.bodyClearance);
  const packed = Array.from({ length: 4 }, (_, i) => ({ x: 0, z: 0.9 + i * 1.4 }));
  const blocked = { ...ready(), enemies: packed };
  assert.equal(castBlink(blocked, origin, 0).run, blocked);
});

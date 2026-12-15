import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceEncounter, burstPreview, castBurst, createSwordsman, duel } from './swordsman.mjs';
import { createRun, storeSpell } from './survival.mjs';
import { arena } from './movement.mjs';

const player = { x: 0, z: 0 };

test('armed preview follows the player and counts exactly the bodies Burst can reach', () => {
  const edge = duel.burstRadius + duel.bodyClearance / 2;
  const run = { ...createRun(), enemies: [1, edge, edge + 0.01, -2].map(z => createSwordsman(0, z, 0)) };
  assert.equal(burstPreview(run, player, true), 3);
  for (const z of [0, 0.1, 2, -3, -9]) {
    const position = { x: 0, z };
    assert.equal(burstPreview(run, position, true), castBurst(run, position).burst.hits);
  }
  assert.equal(burstPreview(run, { x: 9, z: 0 }, true), 0);
  assert.equal(burstPreview(run, player, false), null);
  assert.equal(burstPreview(castBurst(run, player), player, true), null);
  assert.equal(burstPreview({ ...run, health: 0 }, player, true), null);
  assert.equal(burstPreview({ ...run, phase: 'prepare' }, player, true), null);
});

test('Burst interrupts close swings in every direction and leaves distant enemies and slots alone', () => {
  const run = storeSpell(createRun(), 'Heal');
  const attacker = { ...createSwordsman(0, 2, Math.PI), phase: 'wind-up', elapsed: 0.79 };
  const far = createSwordsman(duel.burstRadius + duel.bodyClearance / 2 + 0.01, 0, 0);
  run.enemies = [attacker, createSwordsman(0, -3, 0), far];
  let next = castBurst(run, player);
  assert.equal(next.enemies[2], far);
  assert.equal(next.slots, run.slots);
  for (let i = 0; i < 6; i++) next = advanceEncounter(next, player, 0.04);
  assert.equal(next.health, 100);
  assert.equal(next.defeated, 0);
  assert.ok(Math.abs(next.enemies[0].z - 8) < 1e-8);
  assert.ok(Math.abs(next.enemies[1].z + 9) < 1e-8);
});

test('a front enemy cannot shield a rear body overlapping the edge of the disk', () => {
  const front = createSwordsman(0, 2, Math.PI);
  const rear = createSwordsman(0, 3.3, Math.PI);
  const side = createSwordsman(-2, 0, 0);
  const behind = createSwordsman(0, -2, 0);
  const run = { ...createRun(), enemies: [rear, front, side, behind] };
  const cast = castBurst(run, player);
  assert.deepEqual(cast.burst, { x: 0, z: 0, hits: 4 });
  const next = advanceEncounter(cast, player, duel.burstDuration);
  assert.deepEqual(next.enemies.map(e => [e.x, e.z]), [[0, 9.3], [0, 8], [-8, 0], [0, -8]]);
});

test('an out-of-range cast reports zero hits and the wave stays at its cast position', () => {
  const cast = castBurst(createRun(), { x: 0, z: -5 });
  assert.deepEqual(cast.burst, { x: 0, z: -5, hits: 0 });
  assert.equal(advanceEncounter(cast, player, 0.05).burst.z, -5);
});

test('three aligned enemies remain distinct when Burst pins them against any wall', () => {
  for (const axis of ['x', 'z']) {
    for (const side of [-1, 1]) {
      const edge = axis === 'x' ? arena.halfWidth : arena.halfDepth;
      const p = { x: 0, z: 0, [axis]: side * (edge - 4) };
      const enemies = [1, 2, 3].map(offset => ({
        ...createSwordsman(0, 0, 0), [axis]: p[axis] + side * offset,
      }));
      let run = castBurst({ ...createRun(), enemies }, p);
      for (let step = 0; step < 6; step++) run = advanceEncounter(run, p, 0.04);
      for (const enemy of run.enemies) {
        assert.ok(Math.abs(enemy[axis]) <= edge - duel.bodyClearance / 2);
        for (const other of run.enemies) {
          if (enemy === other) continue;
          assert.ok(Math.hypot(enemy.x - other.x, enemy.z - other.z) > duel.bodyClearance - 0.005);
        }
      }
    }
  }
});

test('knockback stops at walls and cooldown ends after three seconds of active play', () => {
  const nearWall = { x: 0, z: 7 };
  const run = { ...createRun(), enemies: [createSwordsman(0, 9, Math.PI)] };
  let next = castBurst(run, nearWall);
  assert.equal(next.burstLeft, 3);
  for (let i = 0; i < 5; i++) next = advanceEncounter(next, nearWall, 0.05);
  assert.equal(next.enemies[0].z, arena.halfDepth - duel.bodyClearance / 2);
  next = { ...next, phase: 'prepare', enemies: [] };
  for (let i = 0; i < 54; i++) next = advanceEncounter(next, nearWall, 0.05);
  const combat = { ...next, phase: 'combat', enemies: run.enemies };
  assert.equal(castBurst(combat, nearWall), combat);
  next = advanceEncounter(next, nearWall, 0.05);
  assert.equal(next.burstLeft, 0);
  assert.equal(castBurst(next, nearWall), next);
  assert.equal(castBurst({ ...next, phase: 'combat', enemies: run.enemies }, nearWall).burstLeft, 3);
});

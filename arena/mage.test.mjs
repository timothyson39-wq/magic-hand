import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arena } from './movement.mjs';
import { advanceEncounter, battleMage, castBarrier, castBurst, createEnemy, duel } from './swordsman.mjs';
import { createRun, startNextWave, defeatEnemy, collectCoins } from './survival.mjs';

const origin = { x: 0, z: 0 };
const mageRun = z => ({ ...createRun(), enemies: [createEnemy('mage', 0, z, Math.PI)] });
const charging = () => advanceEncounter(mageRun(6), origin, 0.05);
const fire = (target = origin) => advanceEncounter(charging(), target, battleMage.windUpSeconds);

test('wave three introduces one mage that closes from afar and retreats up close', () => {
  const wave = startNextWave({ ...createRun(), wave: 2, phase: 'prepare' }, origin);
  assert.deepEqual(wave.enemies.map(e => e.kind), ['swordsman', 'mage']);
  assert.ok(advanceEncounter(mageRun(8), origin, 0.1).enemies[0].z < 8);
  assert.ok(advanceEncounter(mageRun(3), origin, 0.1).enemies[0].z > 3);
  const edge = arena.halfDepth - duel.bodyClearance / 2;
  const trapped = advanceEncounter(mageRun(edge), { x: 0, z: edge - 2 }, 0.05);
  assert.equal(trapped.enemies[0].phase, 'wind-up');
});

test('mage locks aim before firing, can be interrupted and misses a sidestep', () => {
  assert.equal(charging().enemies[0].phase, 'wind-up');
  assert.equal(advanceEncounter(charging(), origin, 1.1).orbs.length, 0);
  const close = { x: 0, z: 4 };
  assert.equal(advanceEncounter(castBurst(charging(), close), close, 0.05).orbs.length, 0);
  const aside = { x: 2, z: 0 };
  const fired = fire(aside);
  assert.equal(fired.enemies[0].phase, 'recovery');
  assert.equal(fired.orbs.length, 1);
  const missed = advanceEncounter(fired, aside, 1.2);
  assert.equal(missed.health, 100);
  assert.ok(missed.orbs[0].position.z < 0);
  assert.equal(advanceEncounter(missed, aside, 5).orbs.length, 0);
});

test('orb sweep hits once, respects Leap and shares the single Barrier charge', () => {
  const fired = fire();
  const hit = advanceEncounter(fired, origin, 1.2);
  assert.equal(hit.health, 80);
  assert.equal(hit.orbs.length, 0);
  assert.equal(advanceEncounter(fired, { ...origin, height: 2 }, 1.2).health, 100);
  const blocked = advanceEncounter(castBarrier(fired), origin, 0.99);
  assert.equal(blocked.health, 100);
  assert.ok(blocked.blockLeft > 0);
  assert.equal(blocked.blockKind, 'mage');
  assert.equal(blocked.barrierLeft, 0);
  const pair = { ...fired, orbs: [...fired.orbs, ...fired.orbs] };
  assert.equal(advanceEncounter(castBarrier(pair), origin, 0.99).health, 80);
});

test('orb contact follows both moving bodies and the height at their intersection', () => {
  const run = { ...createRun(), orbs: [{ position: { x: 0, z: 0 }, x: 0, z: 1 }] };
  const step = (a, b) => advanceEncounter(run, b, 0.05, a);
  // Moving away at the same speed cannot create a collision.
  assert.equal(step({ x: 0, z: 0.6 }, { x: 0, z: 0.9 }).health, 100);
  // The player reaches a point the orb has already passed.
  assert.equal(step({ x: 0.8, z: -0.4 }, { x: 0.35, z: -0.4 }).health, 100);
  // Rising above the orb after contact does not retroactively dodge it.
  assert.equal(step({ ...origin, height: 1.3 }, { ...origin, height: 1.55 }).health, 80);
  // Descending after the orb passes safely clears the shot.
  assert.equal(step({ x: 0, z: -0.5, height: 1.6 }, { x: 0, z: -0.5, height: 1.4 }).health, 100);
});

test('defeating the last mage clears incoming orbs and leaves two collectible coins', () => {
  const fired = fire();
  const cleared = defeatEnemy(fired, fired.enemies[0]);
  assert.equal(cleared.phase, 'prepare');
  assert.equal(cleared.orbs.length, 0);
  assert.equal(cleared.score, 0);
  assert.equal(collectCoins(cleared, { x: 0, z: 6 }).score, 2);
});

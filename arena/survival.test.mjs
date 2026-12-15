import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEncounter } from './swordsman.mjs';
import { clearWave, collectCoins, createRun, startNextWave } from './survival.mjs';

const drop = { x: 3, z: 2 };

test('clearing a wave drops one coin and scoring requires picking it up', () => {
  const cleared = clearWave(createRun(), drop);
  assert.equal(cleared.phase, 'prepare');
  assert.equal(cleared.score, 0);
  assert.deepEqual(cleared.coins, [{ id: 1, ...drop }]);
  assert.equal(clearWave(cleared, drop), cleared);
  assert.equal(collectCoins(cleared, { x: 0, z: 0 }), cleared);

  const pickedUp = collectCoins(cleared, { x: 3.4, z: 2 });
  assert.equal(pickedUp.score, 1);
  assert.deepEqual(pickedUp.coins, []);
  assert.equal(collectCoins(pickedUp, drop), pickedUp);
});

test('waves start only during preparation and keep health, score, and uncollected coins', () => {
  const enemy = { ...createEncounter(), health: 75, phase: 'recovery', elapsed: 0.4, blocked: true };
  const active = createRun();
  assert.deepEqual(startNextWave(active, drop, enemy), { run: active, enemy });

  const collected = collectCoins(clearWave(active, drop), drop);
  const second = startNextWave(collected, drop, enemy);
  assert.equal(second.run.wave, 2);
  assert.equal(second.run.score, 1);
  assert.equal(second.enemy.health, 75);
  assert.equal(second.enemy.phase, 'approach');
  assert.equal(second.enemy.blocked, false);
  assert.ok(second.enemy.z < 0);

  const cleared = clearWave(second.run, { x: 1, z: -2 });
  const third = startNextWave(cleared, { x: 1, z: -2 }, second.enemy);
  assert.equal(third.run.wave, 3);
  assert.deepEqual(third.run.coins, [{ id: 2, x: 1, z: -2 }]);
  assert.ok(third.enemy.z > 0);
  assert.equal(collectCoins(third.run, { x: 1, z: -2 }).score, 2);
});

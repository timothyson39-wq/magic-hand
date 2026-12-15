import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceEncounter, duel } from './swordsman.mjs';
import { collectCoins, createRun, defeatEnemy, startNextWave } from './survival.mjs';

test('each enemy drops one coin and scoring requires picking it up', () => {
  const run = createRun();
  const [enemy] = run.enemies;
  const cleared = defeatEnemy(run, enemy);
  assert.equal(cleared.phase, 'prepare');
  assert.equal(cleared.score, 0);
  assert.deepEqual(cleared.coins, [{ id: 1, wave: 1, x: enemy.x, z: enemy.z }]);
  assert.equal(defeatEnemy(cleared, enemy), cleared);
  assert.equal(collectCoins(cleared, { x: 0, z: 0 }), cleared);
  const pickedUp = collectCoins(cleared, enemy);
  assert.equal(pickedUp.score, 1);
  assert.equal(collectCoins(pickedUp, enemy), pickedUp);
});

test('wave two starts together and the surviving enemy keeps its position and attack', () => {
  const run = { ...createRun(), health: 75 };
  const player = run.enemies[0];
  const cleared = collectCoins(defeatEnemy(run, player), player);
  let second = startNextWave(cleared, player);
  assert.equal(second.enemies.length, 2);
  assert.ok(second.enemies.every(e => e.z < 0));
  for (let i = 0; i < 62; i++) second = advanceEncounter(second, player, 0.05);
  const [first, other] = second.enemies;
  assert.ok(second.enemies.every(e => e.phase === 'wind-up'));
  const remaining = defeatEnemy(second, first);
  assert.equal(remaining.phase, 'combat');
  assert.deepEqual(remaining.enemies, [other]);
  assert.equal(startNextWave(remaining, player), remaining);
  const third = startNextWave(defeatEnemy(remaining, other), first);
  assert.equal(third.wave, 3);
  assert.equal(third.health, 75);
  assert.equal(third.score, 1);
  assert.equal(third.coins.length, 2);
  assert.equal(collectCoins(collectCoins(third, first), other).score, 3);
});

test('all enemies spawn and approach together with space between them, capped at four', () => {
  const player = { x: 0, z: -5 };
  let run = createRun();
  for (const count of [1, 2, 2, 3, 3, 4, 4, 4]) {
    assert.equal(run.enemies.length, count);
    for (let i = 0; i < 80; i++) run = advanceEncounter(run, player, 0.05);
    for (const enemy of run.enemies) {
      assert.ok(enemy.distanceWalked > (enemy.kind === 'mage' ? 2 : 5));
      for (const other of run.enemies) {
        if (enemy !== other) assert.ok(Math.hypot(enemy.x - other.x, enemy.z - other.z) >= duel.bodyClearance - 0.01);
      }
      run = defeatEnemy(run, enemy);
    }
    run = startNextWave(run, player);
  }
});

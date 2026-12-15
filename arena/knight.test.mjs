import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceEncounter, barrierFeedback, castBarrier, castBurst, createEnemy, heavyKnight } from './swordsman.mjs';
import { collectCoins, createRun, startNextWave, storeSpell } from './survival.mjs';
import { advanceFireballs, castFireball } from './fireball.mjs';

const player = { x: 0, z: 0 };
const knightRun = () => ({ ...createRun(), enemies: [createEnemy('knight', 0, 2, Math.PI)] });

test('wave five adds one Heavy Knight within the existing three-enemy cap', () => {
  const run = startNextWave({ ...createRun(), wave: 4, phase: 'prepare' }, player);
  assert.equal(run.enemies.length, 3);
  const knight = run.enemies.find(e => e.kind === 'knight');
  assert.equal(knight.health, 200);
  const moved = advanceEncounter(run, player, 0.1);
  assert.ok(moved.enemies[0].distanceWalked < moved.enemies[1].distanceWalked);
});

test('Barrier identifies a slam even after interruption and clears the notice on expiry or recast', () => {
  const charging = advanceEncounter(knightRun(), player, 0.05);
  const shield = castBarrier(advanceEncounter(charging, player, 1));
  assert.equal(barrierFeedback(shield), 'Barrier active');
  const blocked = advanceEncounter(shield, player, 0.4);
  assert.equal(barrierFeedback(castBurst(blocked, player)), 'Barrier blocked the slam');
  assert.equal(barrierFeedback(advanceEncounter(blocked, player, 0.7)), '');
  assert.equal(castBarrier(blocked).blockKind, null);
  assert.equal(barrierFeedback(castBarrier(blocked)), 'Barrier active');
});

test('slam telegraphs, hits all directions and respects height, range, Barrier and Burst', () => {
  let ready = advanceEncounter(knightRun(), player, 0.05);
  assert.equal(ready.enemies[0].phase, 'wind-up');
  ready = advanceEncounter(ready, player, heavyKnight.windUpSeconds - 0.04);
  assert.equal(ready.health, 100);
  const struck = advanceEncounter(ready, { x: 0, z: 4 }, 0.05);
  assert.equal(struck.health, 60);
  assert.equal(struck.enemies[0].phase, 'recovery');
  assert.equal(advanceEncounter(ready, { x: 0, z: -1.3 }, 0.05).health, 100);
  assert.equal(advanceEncounter(ready, { ...player, height: 1 }, 0.05).health, 100);
  assert.equal(advanceEncounter(castBarrier(ready), player, 0.05).health, 100);
  assert.equal(advanceEncounter(castBurst(ready, player), player, 0.05).health, 100);
});

test('a nonlethal hit counts even if a second fireball misses later in the volley', () => {
  const shoot = (run, yaw) => castFireball(storeSpell(run, 'Fireball'), player, { yaw, pitch: 0 });
  const pair = shoot(shoot(knightRun(), 0), Math.PI);
  const wounded = advanceFireballs(pair, 0.2);
  assert.equal(wounded.fireballs.length, 1);
  assert.equal(wounded.defeated, 0);
  const done = advanceFireballs(wounded, 1.5);
  assert.equal(done.volleyHit, true);
  assert.equal(advanceFireballs(shoot(done, Math.PI), 1.5).volleyHit, false);
});

test('two Fireballs defeat a knight and pickup of all three coins awards three points', () => {
  const hit = run => advanceFireballs(castFireball(storeSpell(run, 'Fireball'), player,
    { yaw: 0, pitch: 0 }), 0.2);
  const wounded = hit(knightRun());
  assert.equal(wounded.enemies[0].health, 100);
  assert.equal(wounded.coins.length, 0);
  const cleared = hit(wounded);
  assert.equal(cleared.defeated, 1);
  assert.equal(cleared.score, 0);
  assert.equal(new Set(cleared.coins.map(c => c.id)).size, 3);
  assert.equal(collectCoins(cleared, { x: 0, z: 2 }).score, 3);
});

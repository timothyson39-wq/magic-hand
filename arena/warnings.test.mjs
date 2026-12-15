import assert from 'node:assert/strict';
import { test } from 'node:test';
import { attackWarnings, createEnemy, castBurst, enemyStats } from './swordsman.mjs';
import { createRun } from './survival.mjs';

const player = { x: 0, z: 0 };
function attack(kind, x, z) {
  return { ...createEnemy(kind, x, z, 0), phase: 'wind-up', elapsed: enemyStats(kind).windUpSeconds / 2 };
}

test('attack bearings rotate relative to the player and use each attack duration', () => {
  const run = { ...createRun(), enemies: [
    attack('mage', 0, 6), attack('knight', 2, 0), attack('swordsman', 0, -1),
  ] };
  const cues = attackWarnings(run, player, 0);
  assert.deepEqual(cues.map(c => c.bearing), [0, Math.PI / 2, Math.PI]);
  assert.ok(cues.every(c => c.progress === 0.5));
  const turned = attackWarnings(run, player, Math.PI / 2);
  assert.deepEqual(turned.map(c => c.bearing), [-Math.PI / 2, 0, Math.PI / 2]);
  assert.deepEqual(attackWarnings(castBurst(run, player), player, 0).map(c => c.kind), ['mage']);
  assert.deepEqual(attackWarnings({ ...run, health: 0 }, player, 0), []);
  assert.deepEqual(attackWarnings({ ...run, phase: 'prepare' }, player, 0), []);
});

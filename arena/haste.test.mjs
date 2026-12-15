import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLabDetector } from '../lab/gesture.mjs';
import { movePlayer } from './movement.mjs';
import { advanceEncounter } from './swordsman.mjs';
import { createRun, cycleSlot, defeatSwordsman, spendSelectedSpell, startNextWave, storeSpell } from './survival.mjs';

test('right-facing chevrons store Haste without instant casts', () => {
  for (const points of [
    [[0.2, 0.2], [0.3, 0.3], [0.4, 0.4], [0.3, 0.5], [0.2, 0.6]],
    [[0.3, 0.2], [0.41, 0.28], [0.47, 0.35], [0.46, 0.4], [0.32, 0.57]],
  ]) {
    const detect = createLabDetector();
    detect('fist', 0);
    detect('fist', 100);
    detect('point', 150, { x: points[0][0], y: points[0][1] });
    points.forEach(([x, y], i) => detect('point', 300 + 40 * i, { x, y }));
    detect('fist', 560);
    const result = detect('fist', 660);
    assert.equal(result.spell, 'Haste');
    assert.equal(result.barrier.cast, false);
    assert.ok(!result.burst);
  }
});

test('Haste carries into combat without stacking or wasting another copy', () => {
  let run = createRun();
  run = defeatSwordsman(run, run.enemies[0]);
  run = spendSelectedSpell(storeSpell(storeSpell(run, 'Haste'), 'Haste'));
  assert.equal(run.hasteLeft, 5);
  const player = { x: 0, z: 0 };
  run = cycleSlot(startNextWave(advanceEncounter(run, player, 2), player), 1);
  assert.equal(run.hasteLeft, 3);
  assert.equal(spendSelectedSpell(run), run);
  run = advanceEncounter(run, player, 3);
  assert.equal(run.hasteLeft, 0);
  assert.equal(spendSelectedSpell(run).hasteLeft, 5);
});

test('a partial frame of Haste increases only the boosted part of a step', () => {
  const pos = { x: 0, z: 0 };
  const step = movePlayer(pos, 0, 1, 1, 0.05, 0.02);
  assert.ok(Math.abs(Math.hypot(step.x, step.z) - 0.315) < 1e-8);
});

test('sprint normalizes diagonals, adds to Haste and respects walls', () => {
  const origin = { x: 0, z: 0 };
  const sprint = movePlayer(origin, 0, 1, 1, 0.05, 0, true);
  assert.ok(Math.abs(Math.hypot(sprint.x, sprint.z) - 0.35) < 1e-8);
  assert.ok(Math.abs(movePlayer(origin, 0, 1, 0, 0.05, 5, true).z - 0.5125) < 1e-8);
  assert.equal(movePlayer({ x: 0, z: 9.5 }, 0, 1, 0, 0.05, 5, true).z, 10 - 0.38);
  assert.equal(movePlayer(origin, 0, 0, 0, 0.05, 0, true), origin);
});

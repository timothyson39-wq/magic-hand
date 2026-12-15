import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completedRun, restartAction, runSummary, saveCompletedRun } from './run-history.mjs';
import { advanceEncounter, castBarrier, createEnemy, enemyStats } from './swordsman.mjs';

test('only the first lethal unblocked hit determines the local retry tip', () => {
  const player = { x: 0, z: 0 };
  const charging = (kind, delay) => ({
    ...createEnemy(kind, 0, 1.5, Math.PI), phase: 'wind-up', elapsed: enemyStats(kind).windUpSeconds - delay,
  });
  const run = { ...createRun(), health: 10,
    enemies: [charging('knight', 0.04), charging('swordsman', 0.02)],
    orbs: [{ position: { x: 0, z: 0.6 }, x: 0, z: -1 }],
  };
  const orb = advanceEncounter(run, player, 0.05);
  assert.match(runSummary(orb), /Battle Mage orb/);
  const swing = advanceEncounter(castBarrier(run), player, 0.05);
  assert.match(runSummary(swing), /Swordsman/);
  const slam = advanceEncounter(castBarrier({ ...run, orbs: [] }), player, 0.05);
  assert.match(runSummary(slam), /Heavy Knight/);
  assert.equal('fatalAttack' in completedRun('sample', slam), false);
  assert.equal(advanceEncounter(run, player, 0.001).fatalAttack, null);
});

test('post-run summary shows combat minutes and seconds separately from score and kills', () => {
  assert.equal(runSummary({ score: 51, wave: 11, defeated: 31, combatMs: 125999 }),
    'Run ended at wave 11. Final score: 51.\n31 defeated · 2:05 in combat');
});

test('a failed save needs an explicit discard or a successful retry with the same payload', async t => {
  const bodies = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/runs');
    bodies.push(options.body);
    return { ok: bodies.length > 1, status: bodies.length > 1 ? 200 : 503 };
  });
  const payload = completedRun('test', createRun());
  assert.equal(restartAction('saving'), 'wait');
  assert.equal(restartAction(await saveCompletedRun(payload, 'test')), 'confirm-discard');
  assert.equal(restartAction(await saveCompletedRun(payload, 'test')), 'restart');
  assert.equal(bodies[0], bodies[1]);
});
import { collectCoins, createRun, defeatEnemy, recordCombatTime, startNextWave } from './survival.mjs';

test('a completed result includes combat time only and counts kills and pickups separately', () => {
  let run = recordCombatTime(createRun(), 1.1);
  const enemy = run.enemies[0];
  run = defeatEnemy(run, enemy);
  run = recordCombatTime(run, 20);
  run = collectCoins(run, enemy);
  run = startNextWave(run, enemy);
  run = recordCombatTime(run, 1.505);
  run = defeatEnemy(run, run.enemies[0]);
  assert.deepEqual(completedRun('round-id', run), {
    runId: 'round-id', score: 1, wave: 2, defeated: 2, combatMs: 2605,
  });
});

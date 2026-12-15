import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completedRun, restartAction, runSummary, saveCompletedRun } from './run-history.mjs';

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

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { completedRun } from './run-history.mjs';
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

// Deterministic synthetic inputs. No camera, network or account access.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRun, storeSpell, collectCoins, startNextWave, recordCombatTime } from './survival.mjs';
import { advanceFireballs, castFireball } from './fireball.mjs';
import { advanceEncounter } from './swordsman.mjs';
import { completedRun } from './run-history.mjs';

let run = createRun();
const player = { x: 0, z: -5 };
function tick() {
  run = advanceEncounter(recordCombatTime(run, 0.05), player, 0.05);
  if (run.health) run = advanceFireballs(run, 0.05);
}
for (let wave = 1; wave <= 10; wave++) {
  const score = run.score;
  // Aim at spawn positions, then let projectiles and enemies move in real time.
  for (const enemy of run.enemies) {
    const yaw = Math.atan2(enemy.x - player.x, enemy.z - player.z);
    for (let hp = enemy.health; hp > 0; hp -= 100) {
      run = castFireball(storeSpell(run, 'Fireball'), player, { yaw, pitch: 0 });
    }
  }
  for (let i = 0; i < 40 && run.phase === 'combat'; i++) tick();
  assert.equal(run.phase, 'prepare');
  assert.equal(run.score, score);
  assert.equal(run.orbs.length, 0);
  assert.equal(run.fireballs.length, 0);
  // Sample each pickup position, then return to the starting point.
  for (const coin of run.coins) run = collectCoins(run, coin);
  assert.equal(run.coins.length, 0);
  run = startNextWave(run, player);
}
assert.equal(run.score, 51);
assert.equal(run.defeated, 31);
for (let i = 0; i < 400 && run.health; i++) tick();
assert.equal(run.health, 0);
console.log(JSON.stringify(completedRun(randomUUID(), run)));

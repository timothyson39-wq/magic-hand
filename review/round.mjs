import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRun, storeSpell, collectCoins, startNextWave, recordCombatTime } from '../arena/survival.mjs';
import { advanceFireballs, castFireball } from '../arena/fireball.mjs';
import { advanceEncounter } from '../arena/swordsman.mjs';
import { completedRun } from '../arena/run-history.mjs';

// Synthetic input replaces camera and keyboard. Use the arena's real simulation.
const player = { x: 0, z: -5 };
let run = castFireball(storeSpell(createRun(), 'Fireball'), player, { yaw: 0, pitch: 0 });
function tick() {
  run = recordCombatTime(run, 0.05);
  run = advanceEncounter(run, player, 0.05);
  run = advanceFireballs(run, 0.05);
}
for (let i = 0; i < 30 && run.phase === 'combat'; i++) tick();
assert.equal(run.phase, 'prepare');
assert.equal(run.score, 0);
Object.assign(player, { x: run.coins[0].x, z: run.coins[0].z });
run = collectCoins(run, player);
assert.equal(run.score, 1);
const before = run.combatMs;
run = recordCombatTime(run, 30);
assert.equal(run.combatMs, before);
run = startNextWave(run, player);
for (let i = 0; i < 400 && run.health > 0; i++) tick();
assert.equal(run.health, 0);
console.log(JSON.stringify(completedRun(randomUUID(), run)));

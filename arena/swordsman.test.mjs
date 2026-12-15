import { createRun } from './survival.mjs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceEncounter, castBarrier, duel, keepPlayerClear } from './swordsman.mjs';
import { createBarrierDetector } from '../lab/gesture.mjs';

const player = { x: 0, z: -5 };

function reachWindUp() {
  let encounter = createRun();
  for (let step = 0; step < 200 && encounter.enemies[0].phase === 'approach'; step++) {
    encounter = advanceEncounter(encounter, player, 0.05);
  }
  assert.equal(encounter.enemies[0].phase, 'wind-up');
  return encounter;
}

test('the swordsman walks up to striking distance before raising its sword', () => {
  const start = createRun();
  const approached = advanceEncounter(start, player, 0.05);
  assert.ok(approached.enemies[0].z < start.enemies[0].z);
  assert.equal(approached.health, duel.health);
  const windUp = reachWindUp();
  assert.ok(Math.hypot(windUp.enemies[0].x - player.x, windUp.enemies[0].z - player.z) <= duel.approachDistance + 1e-10);
  assert.equal(windUp.enemies[0].elapsed, 0);
});

test('a dodge is evaluated at contact even when the strike occurs early in a frame', () => {
  const run = reachWindUp();
  const enemy = run.enemies[0];
  enemy.elapsed = duel.windUpSeconds - 0.01;
  const near = { x: enemy.x, z: enemy.z - 2.25 };
  const far = { x: enemy.x, z: enemy.z - 2.55 };
  assert.equal(advanceEncounter(run, far, 0.05, near).health, 75);
  assert.equal(advanceEncounter(run, near, 0.05, far).health, 100);
  const high = { ...near, height: 1.54 };
  const low = { ...near, height: 1.32 };
  assert.equal(advanceEncounter(run, low, 0.05, high).health, 100);
  assert.equal(advanceEncounter(run, high, 0.05, low).health, 75);
});

test('a player still in range takes one hit after a full wind-up', () => {
  assert.equal(duel.windUpSeconds, 0.8);
  const windUp = reachWindUp();
  const charging = advanceEncounter(windUp, player, duel.windUpSeconds - 0.05);
  assert.equal(charging.health, duel.health);
  const struck = advanceEncounter(charging, player, 0.06);
  assert.equal(struck.enemies[0].phase, 'recovery');
  assert.equal(struck.health, duel.health - duel.damage);
  const recovering = advanceEncounter(struck, player, duel.recoverySeconds / 2);
  assert.equal(recovering.health, struck.health);
  assert.equal(advanceEncounter(recovering, player, duel.recoverySeconds).enemies[0].phase, 'approach');
});

test('the palm-to-fist gesture blocks one sword strike and preserves health', () => {
  const detect = createBarrierDetector();
  detect('palm', 0);
  detect('palm', 100);
  detect('fist', 200);
  const action = detect('fist', 300);
  assert.equal(action.cast, true);
  const shielded = castBarrier(reachWindUp());
  const blocked = advanceEncounter(shielded, player, duel.windUpSeconds);
  assert.equal(blocked.enemies[0].blocked, true);
  assert.equal(blocked.health, duel.health);
  assert.equal(blocked.barrierLeft, 0);

  const recovered = advanceEncounter(blocked, player, duel.recoverySeconds);
  assert.equal(recovered.enemies[0].blocked, false);
  const nextAttack = advanceEncounter(recovered, player, 0.05);
  assert.equal(advanceEncounter(nextAttack, player, duel.windUpSeconds).health, duel.health - duel.damage);
});

test('an expired Barrier cannot block and a dodge does not spend a live Barrier', () => {
  const windUp = reachWindUp();
  const expired = { ...castBarrier(windUp), barrierLeft: duel.windUpSeconds - 0.02 };
  assert.equal(advanceEncounter(expired, player, duel.windUpSeconds).health, duel.health - duel.damage);

  const shielded = castBarrier(windUp);
  const missed = advanceEncounter(shielded, { x: player.x, z: player.z - 2 }, duel.windUpSeconds);
  assert.equal(missed.enemies[0].blocked, false);
  assert.ok(missed.barrierLeft > 0);
});

test('backing up or stepping behind the locked swing avoids damage', () => {
  const windUp = reachWindUp();
  for (const dodged of [
    { x: player.x, z: player.z - 2 },
    { x: windUp.enemies[0].x + 1.2, z: windUp.enemies[0].z + 0.5 },
  ]) {
    const strike = advanceEncounter(windUp, dodged, duel.windUpSeconds);
    assert.equal(strike.enemies[0].phase, 'recovery');
    assert.equal(strike.enemies[0].yaw, windUp.enemies[0].yaw);
    assert.equal(strike.health, duel.health);
  }
});

test('defeat stops further attacks at zero health', () => {
  const windUp = { ...reachWindUp(), health: 10 };
  const defeated = advanceEncounter(windUp, player, duel.windUpSeconds);
  assert.equal(defeated.health, 0);
  assert.equal(advanceEncounter(defeated, player, 0.05), defeated);
});

test('the player slides around the swordsman without entering its body', () => {
  const enemy = createRun().enemies[0];
  const previous = { x: enemy.x, z: enemy.z - duel.bodyClearance };
  const result = keepPlayerClear(previous, { x: 0.2, z: enemy.z - 0.7 }, enemy);
  assert.ok(result.x > previous.x);
  assert.ok(Math.abs(Math.hypot(result.x - enemy.x, result.z - enemy.z) - duel.bodyClearance) < 1e-10);
  assert.equal(keepPlayerClear(previous, enemy, enemy), previous);
});

test('two swings share a single Barrier and its timer runs once per frame', () => {
  const run = castBarrier(reachWindUp());
  const attacker = run.enemies[0];
  run.enemies = [{ ...attacker, x: -0.6 }, { ...attacker, x: 0.6 }];
  const charging = advanceEncounter(run, player, 0.5);
  assert.equal(charging.barrierLeft, 0.5);
  const result = advanceEncounter(charging, player, 0.31);
  assert.equal(result.enemies.filter(e => e.blocked).length, 1);
  assert.equal(result.health, duel.health - duel.damage);
  assert.equal(result.barrierLeft, 0);
});

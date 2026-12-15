import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceEncounter, castBarrier, createEncounter, duel, keepPlayerClear } from './swordsman.mjs';
import { createBarrierDetector } from '../lab/gesture.mjs';

const player = { x: 0, z: -5 };

function reachWindUp() {
  let encounter = createEncounter();
  for (let step = 0; step < 200 && encounter.phase === 'approach'; step++) {
    encounter = advanceEncounter(encounter, player, 0.05);
  }
  assert.equal(encounter.phase, 'wind-up');
  return encounter;
}

test('the swordsman walks up to striking distance before raising its sword', () => {
  const start = createEncounter();
  const approached = advanceEncounter(start, player, 0.05);
  assert.ok(approached.z < start.z);
  assert.equal(approached.health, duel.health);
  const windUp = reachWindUp();
  assert.ok(Math.hypot(windUp.x - player.x, windUp.z - player.z) <= duel.approachDistance + 1e-10);
  assert.equal(windUp.elapsed, 0);
});

test('a player still in range takes one hit after a full wind-up', () => {
  assert.equal(duel.windUpSeconds, 0.8);
  const windUp = reachWindUp();
  const charging = advanceEncounter(windUp, player, duel.windUpSeconds - 0.05);
  assert.equal(charging.health, duel.health);
  const struck = advanceEncounter(charging, player, 0.06);
  assert.equal(struck.phase, 'recovery');
  assert.equal(struck.health, duel.health - duel.damage);
  const recovering = advanceEncounter(struck, player, duel.recoverySeconds / 2);
  assert.equal(recovering.health, struck.health);
  assert.equal(advanceEncounter(recovering, player, duel.recoverySeconds).phase, 'approach');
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
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.health, duel.health);
  assert.equal(blocked.barrierLeft, 0);

  const recovered = advanceEncounter(blocked, player, duel.recoverySeconds);
  assert.equal(recovered.blocked, false);
  const nextAttack = advanceEncounter(recovered, player, 0.05);
  assert.equal(advanceEncounter(nextAttack, player, duel.windUpSeconds).health, duel.health - duel.damage);
});

test('an expired Barrier cannot block and a dodge does not spend a live Barrier', () => {
  const windUp = reachWindUp();
  const expired = { ...castBarrier(windUp), barrierLeft: duel.windUpSeconds - 0.02 };
  assert.equal(advanceEncounter(expired, player, duel.windUpSeconds).health, duel.health - duel.damage);

  const shielded = castBarrier(windUp);
  const missed = advanceEncounter(shielded, { x: player.x, z: player.z - 2 }, duel.windUpSeconds);
  assert.equal(missed.blocked, false);
  assert.ok(missed.barrierLeft > 0);
});

test('backing up or stepping behind the locked swing avoids damage', () => {
  const windUp = reachWindUp();
  for (const dodged of [
    { x: player.x, z: player.z - 2 },
    { x: windUp.x + 1.2, z: windUp.z + 0.5 },
  ]) {
    const strike = advanceEncounter(windUp, dodged, duel.windUpSeconds);
    assert.equal(strike.phase, 'recovery');
    assert.equal(strike.yaw, windUp.yaw);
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
  const enemy = createEncounter();
  const previous = { x: enemy.x, z: enemy.z - duel.bodyClearance };
  const result = keepPlayerClear(previous, { x: 0.2, z: enemy.z - 0.7 }, enemy);
  assert.ok(result.x > previous.x);
  assert.ok(Math.abs(Math.hypot(result.x - enemy.x, result.z - enemy.z) - duel.bodyClearance) < 1e-10);
  assert.equal(keepPlayerClear(previous, enemy, enemy), previous);
});

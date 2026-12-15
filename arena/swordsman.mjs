import { arena } from './movement.mjs';

export const duel = Object.freeze({
  health: 100,
  damage: 25,
  speed: 2.25,
  approachDistance: 2,
  bodyClearance: 0.9,
  reach: 2.35,
  facingThreshold: Math.cos(Math.PI / 4),
  windUpSeconds: 0.8,
  recoverySeconds: 0.8,
  barrierSeconds: 1,
});

export function keepPlayerClear(previous, proposed, enemy) {
  const dx = proposed.x - enemy.x;
  const dz = proposed.z - enemy.z;
  const distance = Math.hypot(dx, dz);
  if (distance >= duel.bodyClearance) return proposed;
  if (!distance) return previous;

  const x = enemy.x + dx / distance * duel.bodyClearance;
  const z = enemy.z + dz / distance * duel.bodyClearance;
  if (Math.abs(x) > arena.halfWidth - arena.playerRadius || Math.abs(z) > arena.halfDepth - arena.playerRadius) return previous;
  return { x, z };
}

export function createEncounter() {
  return {
    x: 0, z: 3.5, yaw: Math.PI, phase: 'approach', elapsed: 0, distanceWalked: 0,
    health: duel.health, barrierLeft: 0, blocked: false,
  };
}

export function castBarrier(enemy) {
  return { ...enemy, barrierLeft: duel.barrierSeconds };
}

export function advanceEncounter(enemy, player, seconds) {
  if (!enemy.health) return enemy;
  const dx = player.x - enemy.x;
  const dz = player.z - enemy.z;
  const distance = Math.hypot(dx, dz);
  const elapsed = enemy.elapsed + seconds;
  const barrierLeft = Math.max(0, enemy.barrierLeft - seconds);

  if (enemy.phase === 'wind-up') {
    if (elapsed < duel.windUpSeconds) return { ...enemy, elapsed, barrierLeft };
    const facing = Math.sin(enemy.yaw) * dx + Math.cos(enemy.yaw) * dz;
    const hit = distance <= duel.reach && facing >= distance * duel.facingThreshold;
    const blocked = hit && enemy.barrierLeft > duel.windUpSeconds - enemy.elapsed;
    return {
      ...enemy, phase: 'recovery', elapsed: 0, blocked,
      barrierLeft: blocked ? 0 : barrierLeft,
      health: Math.max(0, enemy.health - (hit && !blocked ? duel.damage : 0)),
    };
  }

  if (enemy.phase === 'recovery') {
    if (elapsed < duel.recoverySeconds) return { ...enemy, elapsed, barrierLeft };
    return { ...enemy, phase: 'approach', elapsed: 0, barrierLeft, blocked: false };
  }

  const yaw = distance ? Math.atan2(dx, dz) : enemy.yaw;
  if (distance <= duel.approachDistance) return { ...enemy, yaw, phase: 'wind-up', elapsed: 0, barrierLeft };

  const remaining = distance - duel.approachDistance;
  const step = Math.min(duel.speed * seconds, remaining);
  return {
    ...enemy, yaw, barrierLeft, phase: step === remaining ? 'wind-up' : 'approach',
    x: enemy.x + dx / distance * step,
    z: enemy.z + dz / distance * step,
    distanceWalked: enemy.distanceWalked + step,
  };
}

import { arena } from './movement.mjs';

export const duel = Object.freeze({
  health: 100,
  enemyHealth: 100,
  coins: 1,
  damage: 25,
  speed: 2.25,
  approachDistance: 2,
  bodyClearance: 0.9,
  reach: 2.35,
  swingHeight: 1.4,
  facingThreshold: Math.cos(Math.PI / 4),
  windUpSeconds: 0.8,
  recoverySeconds: 0.8,
  barrierSeconds: 1,
  burstCooldown: 3,
  burstRadius: 3,
  burstDistance: 6,
  burstDuration: 0.24,
});

export const heavyKnight = Object.freeze({
  enemyHealth: 200,
  coins: 3,
  damage: 40,
  speed: 1.5,
  approachDistance: 2.4,
  reach: 3.2,
  swingHeight: 0.65,
  windUpSeconds: 1.35,
  recoverySeconds: 1.3,
});

export function enemyStats(kind) {
  return kind === 'knight' ? heavyKnight : duel;
}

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

export function createEnemy(kind, x, z, yaw) {
  return {
    id: Symbol(kind), kind, health: enemyStats(kind).enemyHealth, x, z, yaw,
    phase: 'approach', elapsed: 0, distanceWalked: 0, blocked: false,
  };
}

export function createSwordsman(x, z, yaw) {
  return createEnemy('swordsman', x, z, yaw);
}

export function castBarrier(run) {
  return { ...run, barrierLeft: duel.barrierSeconds };
}

export function castBurst(run, player) {
  if (!run.health || run.phase !== 'combat' || run.burstLeft > 0) return run;
  const burst = { x: player.x, z: player.z, hits: 0 };
  const enemies = run.enemies.map(enemy => {
    const dx = enemy.x - player.x;
    const dz = enemy.z - player.z;
    const distance = Math.hypot(dx, dz);
    // Test each body against the same disk, independent of facing or occlusion.
    if (distance > duel.burstRadius + duel.bodyClearance / 2) return enemy;
    burst.hits++;
    return {
      ...enemy, phase: 'knockback', elapsed: 0, blocked: false,
      pushX: distance ? dx / distance : 0, pushZ: distance ? dz / distance : 1,
    };
  });
  return { ...run, enemies, burst, burstLeft: duel.burstCooldown };
}

export function moveAroundEnemies(previous, proposed, enemies) {
  for (const enemy of enemies) proposed = keepPlayerClear(previous, proposed, enemy);
  // A second collision can push the player back into the first body.
  return enemies.some(e => Math.hypot(proposed.x - e.x, proposed.z - e.z) < duel.bodyClearance - 1e-8)
    ? previous : proposed;
}

function spreadEnemies(enemies, player) {
  // Resolve crowded groups without rotating locked swings.
  const limitX = arena.halfWidth - duel.bodyClearance / 2;
  const limitZ = arena.halfDepth - duel.bodyClearance / 2;
  for (let pass = 0; pass < 5; pass++) {
    let crowded = false;
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= duel.bodyClearance) continue;
        crowded = true;
        const shift = (duel.bodyClearance - distance) / 2;
        const x = distance ? shift * dx / distance : shift;
        const z = distance ? shift * dz / distance : 0;
        a.x -= x;
        a.z -= z;
        b.x += x;
        b.z += z;
      }
    }
    if (!crowded) break;
    for (const enemy of enemies) {
      const clear = keepPlayerClear(enemy, enemy, player);
      enemy.x = Math.max(-limitX, Math.min(limitX, clear.x));
      enemy.z = Math.max(-limitZ, Math.min(limitZ, clear.z));
    }
  }
}

export function advanceEncounter(run, player, seconds) {
  if (!run.health) return run;
  const hits = [];
  const enemies = run.enemies.map(enemy => advanceEnemy(enemy, player, seconds, hits));
  spreadEnemies(enemies, player);
  let { health, barrierLeft } = run;
  for (const hit of hits.sort((a, b) => a.time - b.time)) {
    if (barrierLeft > hit.time) {
      hit.enemy.blocked = true;
      barrierLeft = 0;
    } else {
      health = Math.max(0, health - hit.damage);
    }
  }
  const burstLeft = Math.max(0, run.burstLeft - seconds);
  return { ...run, enemies, health, hasteLeft: Math.max(0, run.hasteLeft - seconds),
    barrierLeft: Math.max(0, barrierLeft - seconds),
    burstLeft: burstLeft < 1e-9 ? 0 : burstLeft };
}

function advanceEnemy(enemy, player, seconds, hits) {
  const stats = enemyStats(enemy.kind);
  const dx = player.x - enemy.x;
  const dz = player.z - enemy.z;
  const distance = Math.hypot(dx, dz);
  const elapsed = enemy.elapsed + seconds;

  if (enemy.phase === 'knockback') {
    const step = duel.burstDistance * Math.min(seconds, duel.burstDuration - enemy.elapsed) / duel.burstDuration;
    const clamp = (value, halfSize) => Math.max(-halfSize + duel.bodyClearance / 2,
      Math.min(halfSize - duel.bodyClearance / 2, value));
    const done = elapsed >= duel.burstDuration;
    return {
      ...enemy, phase: done ? 'approach' : 'knockback', elapsed: done ? 0 : elapsed,
      x: clamp(enemy.x + enemy.pushX * step, arena.halfWidth),
      z: clamp(enemy.z + enemy.pushZ * step, arena.halfDepth),
    };
  }

  if (enemy.phase === 'wind-up') {
    if (elapsed < stats.windUpSeconds) return { ...enemy, elapsed };
    const facing = Math.sin(enemy.yaw) * dx + Math.cos(enemy.yaw) * dz;
    const hit = distance <= stats.reach && (enemy.kind === 'knight' || facing >= distance * duel.facingThreshold)
      && (player.height ?? 0) <= stats.swingHeight;
    const swinging = { ...enemy, phase: 'recovery', elapsed: 0 };
    if (hit) hits.push({ time: stats.windUpSeconds - enemy.elapsed, enemy: swinging, damage: stats.damage });
    return swinging;
  }

  if (enemy.phase === 'recovery') {
    if (elapsed < stats.recoverySeconds) return { ...enemy, elapsed };
    return { ...enemy, phase: 'approach', elapsed: 0, blocked: false };
  }

  const yaw = distance ? Math.atan2(dx, dz) : enemy.yaw;
  if (distance <= stats.approachDistance) return { ...enemy, yaw, phase: 'wind-up', elapsed: 0 };

  const remaining = distance - stats.approachDistance;
  const step = Math.min(stats.speed * seconds, remaining);
  return {
    ...enemy, yaw, phase: step === remaining ? 'wind-up' : 'approach',
    x: enemy.x + dx / distance * step,
    z: enemy.z + dz / distance * step,
    distanceWalked: enemy.distanceWalked + step,
  };
}

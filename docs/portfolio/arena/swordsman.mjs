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
  blockNoticeSeconds: 0.65,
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

export const battleMage = Object.freeze({
  enemyHealth: 100,
  coins: 2,
  damage: 20,
  speed: 1.8,
  approachDistance: 7,
  retreatDistance: 4.5,
  windUpSeconds: 1.15,
  recoverySeconds: 1.5,
  orbSpeed: 6,
  orbHeight: 1.25,
  orbRadius: 0.19,
});

export function enemyStats(kind) {
  if (kind === 'mage') return battleMage;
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
  return { ...run, barrierLeft: duel.barrierSeconds, blockLeft: 0, blockKind: null };
}

export function barrierFeedback(run) {
  if (run.barrierLeft > 0) return 'Barrier active';
  if (run.blockLeft <= 0) return '';
  if (run.blockKind === 'mage') return 'Barrier blocked a magic orb';
  if (run.blockKind === 'knight') return 'Barrier blocked the slam';
  return 'Barrier blocked the swing';
}

function overlapsBurst(distance) {
  return distance <= duel.burstRadius + duel.bodyClearance / 2;
}

// null hides the preview. Zero means armed with no bodies in the disk.
export function burstPreview(run, player, armed) {
  if (!armed || !run.health || run.phase !== 'combat' || run.burstLeft > 0) return null;
  let count = 0;
  for (const enemy of run.enemies) {
    if (overlapsBurst(Math.hypot(enemy.x - player.x, enemy.z - player.z))) count++;
  }
  return count;
}

export function castBurst(run, player) {
  if (!run.health || run.phase !== 'combat' || run.burstLeft > 0) return run;
  const burst = { x: player.x, z: player.z, hits: 0 };
  const enemies = run.enemies.map(enemy => {
    const dx = enemy.x - player.x;
    const dz = enemy.z - player.z;
    const distance = Math.hypot(dx, dz);
    // Test each body against the same disk, independent of facing or occlusion.
    if (!overlapsBurst(distance)) return enemy;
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
  // At most four bodies. Stop as soon as no meaningful overlaps remain.
  for (let pass = 0; pass < 20; pass++) {
    let crowded = false;
    for (let i = 0; i < enemies.length; i++) {
      const a = enemies[i];
      for (let j = i + 1; j < enemies.length; j++) {
        const b = enemies[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= duel.bodyClearance - 1e-6) continue;
        crowded = true;
        const shift = (duel.bodyClearance - distance) / 2;
        // Two bodies pushed to the same wall point separate along the wall.
        // Pushing perpendicular to it would immediately clamp one body back.
        const verticalWall = Math.abs(a.x) >= limitX - 1e-6;
        const x = distance ? shift * dx / distance : verticalWall ? 0 : shift;
        const z = distance ? shift * dz / distance : verticalWall ? shift : 0;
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

// Intersect the orb and player paths in relative space, including vertical clearance.
function orbContact(orb, start, end, travel) {
  const radius = arena.playerRadius + battleMage.orbRadius;
  const x = start.x - orb.position.x;
  const z = start.z - orb.position.z;
  const dx = end.x - start.x - travel * orb.x;
  const dz = end.z - start.z - travel * orb.z;
  const a = dx * dx + dz * dz;
  const b = x * dx + z * dz;
  const c = x * x + z * z - radius * radius;
  let enter = 0, leave = 1;
  if (a < 1e-12) {
    if (c > 0) return null;
  } else {
    const discriminant = b * b - a * c;
    if (discriminant < 0) return null;
    const root = Math.sqrt(discriminant);
    enter = Math.max(enter, (-b - root) / a);
    leave = Math.min(leave, (-b + root) / a);
  }
  const height = start.height ?? 0;
  const rise = (end.height ?? 0) - height;
  const gap = battleMage.orbHeight + battleMage.orbRadius - height;
  if (rise > 0) leave = Math.min(leave, gap / rise);
  else if (rise < 0) enter = Math.max(enter, gap / rise);
  else if (gap < 0) return null;
  return enter <= leave ? enter : null;
}

function advanceOrbs(orbs, start, player, seconds, hits) {
  const flying = [];
  for (const orb of orbs) {
    const travel = battleMage.orbSpeed * seconds;
    const contact = orbContact(orb, start, player, travel);
    if (contact !== null) {
      hits.push({ time: contact * seconds, damage: battleMage.damage });
      continue;
    }
    const x = orb.position.x + travel * orb.x;
    const z = orb.position.z + travel * orb.z;
    if (Math.abs(x) < arena.halfWidth && Math.abs(z) < arena.halfDepth) {
      flying.push({ ...orb, position: { x, y: battleMage.orbHeight, z } });
    }
  }
  return flying;
}

const paceTuning = Object.freeze({ baseThrough: 6, halfGainAfter: 8, maxGain: 0.4 });

// Leave every attack warning, projectile and recovery window unchanged.
export function enemyPace(wave = 1) {
  const extra = Math.max(0, wave - paceTuning.baseThrough);
  return 1 + paceTuning.maxGain * extra / (extra + paceTuning.halfGainAfter);
}

export function attackWarnings(run, player, yaw) {
  if (!run.health || run.phase !== 'combat') return [];
  return run.enemies.filter(enemy => enemy.phase === 'wind-up').map(enemy => {
    const bearing = Math.atan2(enemy.x - player.x, enemy.z - player.z) - yaw;
    const duration = enemyStats(enemy.kind).windUpSeconds;
    return {
      kind: enemy.kind, bearing: Math.atan2(Math.sin(bearing), Math.cos(bearing)),
      progress: Math.min(1, enemy.elapsed / duration),
    };
  });
}

export function advanceEncounter(run, player, seconds, start = player) {
  if (!run.health) return run;
  const hits = [];
  const orbs = advanceOrbs(run.orbs, start, player, seconds, hits);
  const pace = enemyPace(run.wave);
  const enemies = run.enemies.map(enemy => advanceEnemy(enemy, player, seconds, hits, orbs, pace, start));
  spreadEnemies(enemies, player);
  let { health, barrierLeft } = run;
  let blockLeft = Math.max(0, run.blockLeft - seconds);
  let blockKind = blockLeft ? run.blockKind : null;
  let fatalAttack = null;
  for (const hit of hits.sort((a, b) => a.time - b.time)) {
    if (barrierLeft > hit.time) {
      if (hit.enemy) hit.enemy.blocked = true;
      blockKind = hit.enemy?.kind ?? 'mage';
      blockLeft = duel.blockNoticeSeconds;
      barrierLeft = 0;
    } else {
      health = Math.max(0, health - hit.damage);
      if (health === 0) {
        fatalAttack = hit.enemy?.kind ?? 'mage';
        break;
      }
    }
  }
  const burstLeft = Math.max(0, run.burstLeft - seconds);
  return { ...run, enemies, health, orbs, blockLeft, blockKind, fatalAttack, hasteLeft: Math.max(0, run.hasteLeft - seconds),
    barrierLeft: Math.max(0, barrierLeft - seconds),
    burstLeft: burstLeft < 1e-9 ? 0 : burstLeft };
}

function advanceEnemy(enemy, player, seconds, hits, orbs, pace, start) {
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
    if (enemy.kind === 'mage') {
      orbs.push({
        position: { x: enemy.x, y: stats.orbHeight, z: enemy.z },
        x: Math.sin(enemy.yaw), z: Math.cos(enemy.yaw),
      });
      return { ...enemy, phase: 'recovery', elapsed: 0 };
    }
    // Sample the dodge at the same instant used for Barrier expiry and hit order.
    const time = Math.max(0, stats.windUpSeconds - enemy.elapsed);
    const fraction = seconds > 0 ? Math.min(1, time / seconds) : 1;
    const offsetX = start.x + (player.x - start.x) * fraction - enemy.x;
    const offsetZ = start.z + (player.z - start.z) * fraction - enemy.z;
    const separation = Math.hypot(offsetX, offsetZ);
    const height = (start.height ?? 0) * (1 - fraction) + (player.height ?? 0) * fraction;
    const facing = Math.sin(enemy.yaw) * offsetX + Math.cos(enemy.yaw) * offsetZ;
    const hit = separation <= stats.reach && (enemy.kind === 'knight' || facing >= separation * duel.facingThreshold)
      && height <= stats.swingHeight;
    const swinging = { ...enemy, phase: 'recovery', elapsed: 0 };
    if (hit) hits.push({ time, enemy: swinging, damage: stats.damage });
    return swinging;
  }

  if (enemy.phase === 'recovery') {
    if (elapsed < stats.recoverySeconds) return { ...enemy, elapsed };
    return { ...enemy, phase: 'approach', elapsed: 0, blocked: false };
  }

  const yaw = distance ? Math.atan2(dx, dz) : enemy.yaw;
  if (enemy.kind === 'mage' && distance > 0 && distance < stats.retreatDistance - 0.01) {
    const step = Math.min(stats.speed * pace * seconds, stats.retreatDistance - distance);
    const constrain = (value, edge) => Math.max(-edge + duel.bodyClearance / 2,
      Math.min(edge - duel.bodyClearance / 2, value));
    const x = constrain(enemy.x - dx / distance * step, arena.halfWidth);
    const z = constrain(enemy.z - dz / distance * step, arena.halfDepth);
    const moved = Math.hypot(x - enemy.x, z - enemy.z);
    // A cornered mage must still be able to attack.
    if (moved > 0.001) return { ...enemy, x, z, yaw, distanceWalked: enemy.distanceWalked + moved };
  }
  if (distance <= stats.approachDistance) return { ...enemy, yaw, phase: 'wind-up', elapsed: 0 };

  const remaining = distance - stats.approachDistance;
  const step = Math.min(stats.speed * pace * seconds, remaining);
  return {
    ...enemy, yaw, phase: step === remaining ? 'wind-up' : 'approach',
    x: enemy.x + dx / distance * step,
    z: enemy.z + dz / distance * step,
    distanceWalked: enemy.distanceWalked + step,
  };
}

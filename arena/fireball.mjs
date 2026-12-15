import { arena, eyeLevel } from './movement.mjs';
import { damageEnemy, spendSelectedSpell } from './survival.mjs';

const radius = 0.16;
const speed = 12;
const lifetime = 1.5;
const fireballDamage = 100;
const bolt = Object.freeze({ damage: 50, range: 4, targets: 4, delay: 0.12 });
const axes = ['x', 'y', 'z'];

// Diff a single damage step, never a spawn or restart. Identity survives movement.
export function spellImpacts(before, after) {
  if (before.enemies === after.enemies) return [];
  const hits = [];
  for (const enemy of before.enemies) {
    const remaining = after.enemies.find(other => other.id === enemy.id);
    const lost = enemy.health - (remaining?.health ?? 0);
    if (lost > 0) hits.push({ x: enemy.x, z: enemy.z, lost, defeated: !remaining });
  }
  return hits;
}

export function castFireball(run, position, aim) {
  if (!run.health || run.phase !== 'combat') return run;
  const shot = releaseFireball(run.slots[run.selected] === 'Fireball', position, aim);
  if (!shot) return run;
  return { ...spendSelectedSpell(run), fireballs: [...run.fireballs, shot], volleyHit: run.fireballs.length > 0 && run.volleyHit };
}

export function advanceFireballs(run, seconds) {
  if (!run.fireballs.length) return run;
  const flying = [];
  for (const shot of run.fireballs) {
    const { hit, projectile } = advanceFireball(shot, run.enemies, seconds);
    if (projectile) flying.push(projectile);
    if (hit) {
      // Remove the target before resolving the next shot, even in the same frame.
      run = { ...damageEnemy(run, hit, fireballDamage), volleyHit: true };
      if (run.phase === 'prepare') return run;
    }
  }
  return { ...run, fireballs: flying };
}

// Reconstruct each ember from the current shot so pooled views cannot inherit
// a previous projectile's trail. Keep near-eye geometry small while sprinting.
export function emberSample(shot, viewer, index) {
  const lag = index * 0.014;
  if (shot.age < lag) return null;
  const x = shot.position.x - shot.direction.x * speed * lag;
  const y = shot.position.y - shot.direction.y * speed * lag;
  const z = shot.position.z - shot.direction.z * speed * lag;
  const distance = Math.hypot(x - viewer.x, y - eyeLevel(viewer), z - viewer.z);
  if (distance < 0.3) return null;
  const scale = Math.min(1, distance * 0.42) * (1 - index * 0.18);
  return { x, y, z, scale };
}

export function releaseFireball(stored, position, aim) {
  if (!stored) return null;
  return { position: { x: position.x, z: position.z, y: eyeLevel(position) }, direction: aimDirection(aim), age: 0 };
}

function aimDirection({ yaw, pitch }) {
  return {
    x: Math.sin(yaw) * Math.cos(pitch),
    y: -Math.sin(pitch),
    z: Math.cos(yaw) * Math.cos(pitch),
  };
}

function entryFraction(start, end, enemy, radius) {
  const min = { x: enemy.x - 0.45 - radius, y: 0, z: enemy.z - 0.32 - radius };
  const max = { x: enemy.x + 0.45 + radius, y: 2.14 + radius, z: enemy.z + 0.32 + radius };
  let entry = 0;
  let exit = 1;

  for (const axis of axes) {
    const delta = end[axis] - start[axis];
    if (Math.abs(delta) < 1e-8) {
      if (start[axis] < min[axis] || start[axis] > max[axis]) return Infinity;
      continue;
    }
    const near = (min[axis] - start[axis]) / delta;
    const far = (max[axis] - start[axis]) / delta;
    entry = Math.max(entry, Math.min(near, far));
    exit = Math.min(exit, Math.max(near, far));
    if (entry > exit) return Infinity;
  }
  return entry;
}

function firstImpact(start, end, enemies, padding) {
  let nearest = Infinity;
  let hit = null;
  for (const enemy of enemies) {
    const entry = entryFraction(start, end, enemy, padding);
    if (entry < nearest) {
      nearest = entry;
      hit = enemy;
    }
  }
  return { hit, nearest };
}

function boltRay(run, position, aim) {
  const origin = { x: position.x, z: position.z, y: eyeLevel(position) };
  const direction = aimDirection(aim);
  const wall = (axis, limit) => direction[axis] === 0 ? Infinity
    : (Math.sign(direction[axis]) * limit - origin[axis]) / direction[axis];
  const range = Math.min(wall('x', arena.halfWidth), wall('z', arena.halfDepth),
    direction.y < 0 ? -origin.y / direction.y : Infinity, 2 * Math.hypot(arena.halfWidth, arena.halfDepth));
  const pointAt = distance => ({
    x: origin.x + direction.x * distance,
    y: origin.y + direction.y * distance,
    z: origin.z + direction.z * distance,
  });
  const end = pointAt(range);
  const { hit, nearest } = firstImpact(origin, end, run.enemies, 0);
  return { hit, end: hit ? pointAt(range * nearest) : end };
}

function nearestJump(enemies, source, visited) {
  let target;
  let nearest = Infinity;
  for (const enemy of enemies) {
    if (visited.includes(enemy.id)) continue;
    const distance = Math.hypot(source.x - enemy.x, source.z - enemy.z);
    if (distance <= bolt.range && distance < nearest) {
      nearest = distance;
      target = enemy;
    }
  }
  return target;
}

function boltSelected(run) {
  return run.health > 0 && run.phase === 'combat' && run.slots[run.selected] === 'Lightning Bolt';
}

// Estimate the chain at the current instant. Actual jumps still track moving enemies.
export function lightningPreview(run, position, aim) {
  if (!boltSelected(run)) return null;
  const visited = [];
  let target = boltRay(run, position, aim).hit;
  while (target) {
    visited.push(target.id);
    if (visited.length >= bolt.targets) break;
    target = nearestJump(run.enemies, target, visited);
  }
  return visited.length;
}

export function castLightning(run, position, aim) {
  if (!boltSelected(run)) return { run };
  const { hit, end } = boltRay(run, position, aim);
  let next = spendSelectedSpell(run);
  if (hit) {
    next = damageEnemy(next, hit, bolt.damage);
    const chain = { visited: [hit.id], source: hit, remaining: bolt.delay };
    if (next.enemies.some(enemy => enemy.id !== hit.id)) {
      next = { ...next, chains: [...next.chains, chain] };
    }
  }
  return { run: next, hit, end };
}

export function advanceLightning(run, seconds) {
  const arcs = [];
  const pending = [];
  for (const chain of run.chains) {
    let { source, visited } = chain;
    let remaining = chain.remaining - seconds;
    while (remaining <= 1e-9 && visited.length < bolt.targets) {
      // Follow moving enemies by ID. A lethal strike can still jump from its impact point.
      source = run.enemies.find(enemy => enemy.id === source.id) ?? source;
      const target = nearestJump(run.enemies, source, visited);
      if (!target) break;
      arcs.push({ source, target });
      run = damageEnemy(run, target, bolt.damage);
      if (run.phase === 'prepare') return { run, arcs };
      visited = [...visited, target.id];
      source = target;
      remaining += bolt.delay;
    }
    if (remaining > 1e-9 && visited.length < bolt.targets) pending.push({ source, visited, remaining });
  }
  return { run: { ...run, chains: pending }, arcs };
}

export function advanceFireball(projectile, enemies, seconds) {
  const { position, direction, age } = projectile;
  const step = Math.min(seconds, lifetime - age);
  const end = {
    x: position.x + direction.x * speed * step,
    y: position.y + direction.y * speed * step,
    z: position.z + direction.z * speed * step,
  };
  const { hit } = firstImpact(position, end, enemies, radius);
  if (hit) return { projectile: null, hit };
  const expired = age + step >= lifetime;
  const outOfBounds = end.y < 0 || Math.abs(end.x) >= arena.halfWidth || Math.abs(end.z) >= arena.halfDepth;
  return {
    projectile: expired || outOfBounds ? null : { position: end, direction, age: age + step },
    hit,
  };
}

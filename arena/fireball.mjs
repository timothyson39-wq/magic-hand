import { arena } from './movement.mjs';
import { defeatSwordsman, spendSelectedSpell } from './survival.mjs';

const radius = 0.16;
const speed = 12;
const lifetime = 1.5;
const axes = ['x', 'y', 'z'];

export function castFireball(run, position, aim) {
  if (!run.health || run.phase !== 'combat') return run;
  const shot = releaseFireball(run.slots[run.selected] === 'Fireball', position, aim);
  if (!shot) return run;
  return { ...spendSelectedSpell(run), fireballs: [...run.fireballs, shot] };
}

export function advanceFireballs(run, seconds) {
  if (!run.fireballs.length) return run;
  const flying = [];
  for (const shot of run.fireballs) {
    const { hit, projectile } = advanceFireball(shot, run.enemies, seconds);
    if (projectile) flying.push(projectile);
    if (hit) {
      // Remove the target before resolving the next shot, even in the same frame.
      run = defeatSwordsman(run, hit);
      if (run.phase === 'prepare') return { ...run, fireballs: [] };
    }
  }
  return { ...run, fireballs: flying };
}

export function releaseFireball(stored, position, aim) {
  if (!stored) return null;
  return { position: { ...position, y: arena.eyeHeight }, direction: aimDirection(aim), age: 0 };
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

export function castLightning(run, position, aim) {
  if (!run.health || run.phase !== 'combat' || run.slots[run.selected] !== 'Lightning Bolt') return { run };
  const origin = { ...position, y: arena.eyeHeight };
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
  let next = spendSelectedSpell(run);
  if (hit) next = defeatSwordsman(next, hit);
  if (next.phase === 'prepare') next = { ...next, fireballs: [] };
  return { run: next, hit, end: hit ? pointAt(range * nearest) : end };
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

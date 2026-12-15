import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceFireball, releaseFireball } from './fireball.mjs';
import { createLabDetector } from '../lab/gesture.mjs';
import { createEncounter } from './swordsman.mjs';

const player = { x: 0, z: -5 };
const aim = { yaw: 0, pitch: 0 };

test('the captured L can supply a Fireball and finishing it suppresses Barrier', () => {
  const gesture = createLabDetector();
  gesture('fist', 0);
  gesture('fist', 100);
  gesture('point', 150, { x: 0.2, y: 0.2 });
  const path = [[0.2, 0.2], [0.2, 0.3], [0.2, 0.4], [0.2, 0.5], [0.3, 0.5], [0.4, 0.5]];
  path.forEach(([x, y], index) => gesture('point', 300 + index * 40, { x, y }));
  gesture('fist', 550);
  const completed = gesture('fist', 650);
  assert.equal(completed.result, 'matched');
  assert.equal(completed.barrier.cast, false);
  const projectile = releaseFireball(completed.result === 'matched', player, aim);
  assert.deepEqual(advanceFireball(projectile, createEncounter(), 0.9), { projectile: null, hit: true });
});

test('an empty slot cannot fire, and firing follows horizontal and vertical aim', () => {
  assert.equal(releaseFireball(false, player, aim), null);
  const projectile = releaseFireball(true, player, { yaw: Math.PI / 2, pitch: -0.2 });
  assert.ok(projectile.direction.x > 0.9);
  assert.ok(projectile.direction.y > 0);
  assert.ok(Math.abs(projectile.direction.z) < 1e-10);
});

test('a shot past the swordsman misses and stops at the arena boundary', () => {
  const projectile = releaseFireball(true, { x: 2, z: -5 }, aim);
  const inFlight = advanceFireball(projectile, createEncounter(), 0.8);
  assert.equal(inFlight.hit, false);
  assert.ok(inFlight.projectile);
  assert.deepEqual(advanceFireball(inFlight.projectile, createEncounter(), 0.6), { projectile: null, hit: false });
});

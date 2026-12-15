import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arena, lookWithMouse, movePlayer } from './movement.mjs';

const origin = { x: 0, z: 0 };
const frame = 0.04;
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} should be near ${expected}`);

test('forward movement follows yaw and strafing stays perpendicular', () => {
  const forward = movePlayer(origin, Math.PI / 2, 1, 0, frame);
  const right = movePlayer(origin, Math.PI / 2, 0, 1, frame);
  close(forward.x, arena.speed * frame);
  close(forward.z, 0);
  close(right.x, 0);
  close(right.z, -arena.speed * frame);
});

test('diagonal movement covers the same distance as straight movement', () => {
  const diagonal = movePlayer(origin, 0, 1, 1, frame);
  close(Math.hypot(diagonal.x, diagonal.z), arena.speed * frame);
});

test('walls stop movement while allowing the player to slide along them', () => {
  const wallX = arena.halfWidth - arena.playerRadius;
  const alongWall = movePlayer({ x: wallX - 0.03, z: 0 }, 0, 1, 1, frame);
  close(alongWall.x, wallX);
  assert.ok(alongWall.z > 0);
  const corner = movePlayer({ x: wallX, z: -arena.halfDepth + arena.playerRadius }, 0, -1, 1, 1);
  close(corner.x, wallX);
  close(corner.z, -arena.halfDepth + arena.playerRadius);
});

test('mouse look turns in the requested direction and stops short of flipping', () => {
  const mouse = lookWithMouse({ yaw: 0, pitch: 0 }, 30, -25);
  assert.ok(mouse.yaw > 0 && mouse.pitch < 0);
  const down = lookWithMouse(mouse, 0, 100000);
  assert.ok(down.pitch > 0 && down.pitch < Math.PI / 2);
});

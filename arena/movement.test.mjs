import assert from 'node:assert/strict';
import { test } from 'node:test';
import { arena, createMouseLook, lookWithMouse, movePlayer, simulationFrame } from './movement.mjs';

const origin = { x: 0, z: 0 };
const frame = 0.04;
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, `${actual} should be near ${expected}`);

test('slow rendering preserves one second of walking with bounded collision steps', () => {
  for (const fps of [8, 10, 15, 20, 30, 60, 144]) {
    let position = origin;
    const { steps, dt } = simulationFrame(1000 / fps);
    assert.ok(dt <= 0.05);
    for (let i = 0; i < fps * steps; i++) position = movePlayer(position, 0, 1, 0, dt);
    close(position.z, arena.speed);
  }
  assert.equal(simulationFrame(5000).steps, 3);
  assert.equal(simulationFrame(-1).steps, 0);
  assert.equal(simulationFrame(NaN).dt, 0);
});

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

test('mouse tuning scales ordinary turns but preserves the maximum turn and drops queued input', () => {
  const mouse = createMouseLook();
  const rotation = { yaw: 0, pitch: 0 };
  mouse.queue(20, 10);
  assert.equal(mouse.setSensitivity(10), 50);
  assert.equal(mouse.apply(rotation, frame), rotation);
  mouse.queue(20, 10);
  assert.deepEqual(mouse.apply(rotation, frame), lookWithMouse(rotation, 10, 5));
  assert.equal(mouse.setSensitivity(200), 150);
  mouse.queue(20, 10);
  assert.deepEqual(mouse.apply(rotation, frame), lookWithMouse(rotation, 30, 15));
  mouse.queue(180, 0);
  close(mouse.apply(rotation, frame).yaw, 0.14);
  assert.equal(mouse.setSensitivity(NaN), 100);
});

test('ordinary mouse inputs combine once per frame without delayed drift', () => {
  const mouse = createMouseLook();
  const rotation = { yaw: 0, pitch: 0 };
  mouse.queue(15, -4);
  mouse.queue(5, -6);
  const rotated = mouse.apply(rotation, frame);
  assert.deepEqual(rotated, lookWithMouse(rotation, 20, -10));
  assert.equal(mouse.apply(rotated, frame), rotated);
});

test('pointer capture and focus changes discard the first movement and stale input', () => {
  const mouse = createMouseLook();
  const rotation = { yaw: 0, pitch: 0 };
  mouse.queue(30, 0);
  mouse.reset(true);
  mouse.queue(0, 0);
  mouse.queue(144, -20);
  mouse.queue(12, 0);
  assert.deepEqual(mouse.apply(rotation, frame), lookWithMouse(rotation, 12, 0));
});

test('outlier events and queued bursts cannot snap the camera across the arena', () => {
  const mouse = createMouseLook();
  const rotation = { yaw: 0, pitch: 0 };
  mouse.queue(1800, -900);
  assert.equal(mouse.apply(rotation, frame), rotation);

  for (let index = 0; index < 12; index++) mouse.queue(150, 75);
  const turned = mouse.apply(rotation, 0.2);
  close(Math.hypot(turned.yaw, turned.pitch), 0.14);
  close(turned.yaw, turned.pitch * 2);
  assert.equal(mouse.apply(turned, frame), turned);
});

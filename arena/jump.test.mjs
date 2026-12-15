import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advancePlayer, arena, eyeLevel, takeOff } from './movement.mjs';
import { castBlink, collectCoins, createRun, storeSpell } from './survival.mjs';
import { castLightning, releaseFireball } from './fireball.mjs';

const idle = { forward: 0, right: 0, yaw: 0 };
const forward = { ...idle, forward: 1 };
const origin = { x: 0, z: 0 };

test('jump reaches its apex, preserves sprint momentum and lands at different frame rates', () => {
  for (const fps of [20, 60, 144]) {
    let pos = takeOff(origin, { ...forward, sprint: true });
    let peak = 0;
    for (let i = 0; i < fps && pos.vy !== undefined; i++) {
      assert.equal(takeOff(pos, idle), pos);
      pos = advancePlayer(pos, idle, 1 / fps);
      peak = Math.max(peak, pos.height ?? 0);
    }
    assert.ok(Math.abs(peak - 1.1) < 0.01);
    assert.equal(pos.vy, undefined);
    assert.ok(pos.z >= 4.6 && pos.z < 5);
    assert.equal(eyeLevel(pos), arena.eyeHeight);
  }
});

test('steering is limited in flight and collision stops horizontal drift at walls', () => {
  const turn = advancePlayer(takeOff(origin, forward), { ...forward, yaw: Math.PI }, 0.05);
  assert.ok(turn.vz > 4 && turn.vz < 5);
  const wall = advancePlayer(takeOff({ x: 0, z: 9.6 }, forward), idle, 0.05);
  assert.equal(wall.z, arena.halfDepth - arena.playerRadius);
  assert.equal(wall.vz, 0);
});

test('airborne casts start at eye level and Blink preserves flight', () => {
  let pos = takeOff(origin, idle);
  for (let frame = 0; frame < 6; frame++) pos = advancePlayer(pos, idle, 0.05);
  const aim = { yaw: 0, pitch: 0 };
  assert.equal(releaseFireball(true, pos, aim).position.y, eyeLevel(pos));
  assert.equal(castLightning(storeSpell(createRun(), 'Lightning Bolt'), pos, aim).hit, null);
  const blink = castBlink(storeSpell(createRun(), 'Blink'), pos, 0);
  assert.equal(blink.position.vy, pos.vy);
  assert.equal(blink.position.height, pos.height);
  assert.equal(blink.position.z, 5);
  const run = { ...createRun(), coins: [origin] };
  assert.equal(collectCoins(run, pos).score, 0);
  assert.equal(collectCoins(run, origin).score, 1);
});

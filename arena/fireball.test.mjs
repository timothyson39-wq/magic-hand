import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceFireball, advanceFireballs, castFireball, emberSample, releaseFireball, spellImpacts } from './fireball.mjs';
import { createLabDetector } from '../lab/gesture.mjs';
import { createRun, cycleSlot, storeSpell } from './survival.mjs';
import { createSwordsman } from './swordsman.mjs';
const { enemies } = createRun();

const player = { x: 0, z: -5 };
const aim = { yaw: 0, pitch: 0 };

test('spell impacts distinguish damage, defeat, movement and a miss across simultaneous targets', () => {
  const a = createSwordsman(0, 1, 0);
  const b = createSwordsman(1, 2, 0);
  const c = createSwordsman(2, 3, 0);
  const before = { enemies: [a, b, c] };
  assert.deepEqual(spellImpacts(before, before), []);
  const after = { enemies: [{ ...c, z: 4 }, { ...a, health: 50 }] };
  assert.deepEqual(spellImpacts(before, after), [
    { x: 0, z: 1, lost: 50, defeated: false },
    { x: 1, z: 2, lost: 100, defeated: true },
  ]);
});

test('embers taper behind their own projectile and never spawn behind its origin or inside the camera', () => {
  const shot = releaseFireball(true, player, aim);
  assert.equal(emberSample(shot, player, 0), null);
  const fresh = advanceFireball(shot, [], 0.04).projectile;
  assert.equal(emberSample(fresh, { x: 5, z: 5 }, 4), null);
  assert.ok(emberSample(fresh, player, 0).scale < 0.25);
  for (const yaw of [0, Math.PI / 2, -Math.PI / 3]) {
    const angled = releaseFireball(true, player, { yaw, pitch: -0.2 });
    const moving = advanceFireball(angled, [], 0.4).projectile;
    const head = emberSample(moving, player, 0);
    const tail = emberSample(moving, player, 4);
    assert.equal(head.scale, 1);
    assert.ok(tail.scale < head.scale && tail.scale > 0);
    for (const axis of ['x', 'y', 'z']) {
      assert.ok(Math.abs(head[axis] - tail[axis] - moving.direction[axis] * 0.672) < 1e-8);
    }
  }
});

test('two stored Fireballs fly independently and defeat different enemies in one frame', () => {
  let run = storeSpell(storeSpell(createRun(), 'Fireball'), 'Fireball');
  run.enemies = [createSwordsman(0, 1, 0), createSwordsman(6, -5, 0)];
  run = castFireball(run, player, aim);
  assert.equal(castFireball(run, player, aim), run);
  run = advanceFireballs(run, 0.02);
  run = castFireball(cycleSlot(run, 1), player, { yaw: Math.PI / 2, pitch: 0 });
  assert.equal(run.fireballs.length, 2);
  assert.ok(run.slots.every(slot => slot === null));
  run = advanceFireballs(run, 0.42);
  assert.ok(run.fireballs[0].position.z > 0);
  assert.ok(run.fireballs[1].position.x > 5);
  run = advanceFireballs(run, 0.05);
  assert.equal(run.defeated, 2);
  assert.equal(run.coins.length, 2);
  assert.equal(run.phase, 'prepare');
  assert.deepEqual(run.fireballs, []);
});

test('overlapping shots never double-count a defeat, and leftover shots clear at wave end', () => {
  const shot = releaseFireball(true, player, aim);
  let run = { ...createRun(), enemies: [createSwordsman(0, -2, 0), createSwordsman(0, 1, 0)], fireballs: [shot, shot, shot] };
  run = advanceFireballs(run, 0.25);
  assert.equal(run.coins.length, 1);
  assert.equal(run.fireballs.length, 2);
  run = advanceFireballs(run, 0.25);
  assert.equal(run.coins.length, 2);
  assert.equal(run.fireballs.length, 0);
});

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
  assert.deepEqual(advanceFireball(projectile, enemies, 0.9), { projectile: null, hit: enemies[0] });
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
  const inFlight = advanceFireball(projectile, enemies, 0.8);
  assert.equal(inFlight.hit, null);
  assert.ok(inFlight.projectile);
  assert.deepEqual(advanceFireball(inFlight.projectile, enemies, 0.6), { projectile: null, hit: null });
});

test('a Fireball hits only the closest enemy along its path regardless of array order', () => {
  const near = { x: 0, z: -1 };
  const targets = [{ x: 0, z: 2 }, near, { x: 3, z: -2 }];
  const shot = releaseFireball(true, player, aim);
  assert.equal(advanceFireball(shot, targets, 0.9).hit, near);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { castLightning, castFireball } from './fireball.mjs';
import { createRun, cycleSlot, storeSpell } from './survival.mjs';
import { createLabDetector } from '../lab/gesture.mjs';

const player = { x: 0, z: -5 };
const aim = { yaw: 0, pitch: 0 };
const load = run => storeSpell(run, 'Lightning Bolt');

function draw(path) {
  const detect = createLabDetector();
  detect('fist', 0);
  detect('fist', 100);
  detect('point', 150, { x: path[0][0], y: path[0][1] });
  path.forEach(([x, y], i) => detect('point', 300 + i * 40, { x, y }));
  detect('fist', 800);
  return detect('fist', 900);
}

test('quick and rounded Z strokes store Lightning Bolt without firing instant spells', () => {
  for (const path of [
    [[0.2, 0.2], [0.6, 0.2], [0.2, 0.6], [0.6, 0.6]],
    [[0.2, 0.2], [0.4, 0.18], [0.55, 0.21], [0.54, 0.25], [0.42, 0.36],
      [0.28, 0.49], [0.25, 0.53], [0.3, 0.55], [0.47, 0.56], [0.6, 0.54]],
  ]) {
    const result = draw(path);
    assert.equal(result.spell, 'Lightning Bolt');
    assert.equal(result.barrier.cast, false);
    assert.ok(!result.burst);
    const cast = castLightning(storeSpell(createRun(), result.spell), player, aim);
    assert.equal(cast.run.phase, 'prepare');
    assert.equal(cast.run.slots[0], null);
    assert.equal(cast.run.coins.length, 1);
    assert.equal(cast.run.score, 0);
  }
});

test('mirrored, incomplete and tiny Z strokes do not give Lightning Bolt', () => {
  for (const path of [
    [[0.6, 0.2], [0.2, 0.2], [0.6, 0.6], [0.2, 0.6]],
    [[0.2, 0.2], [0.6, 0.2], [0.4, 0.4], [0.2, 0.6]],
    [[0.2, 0.2], [0.23, 0.2], [0.2, 0.23], [0.23, 0.23]],
  ]) assert.notEqual(draw(path).spell, 'Lightning Bolt');
});

test('a bolt instantly hits only the nearest target and permits a second cast immediately', () => {
  const near = { x: 0, z: -2 };
  const far = { x: 0, z: 9 };
  const run = load(load({ ...createRun(), enemies: [far, near] }));
  const first = castLightning(run, player, aim);
  assert.equal(first.hit, near);
  assert.deepEqual(first.run.enemies, [far]);
  assert.equal(first.run.slots[1], 'Lightning Bolt');
  assert.equal(castLightning(first.run, player, aim).run, first.run);
  const second = castLightning(cycleSlot(first.run, 1), player, aim);
  assert.equal(second.hit, far);
  assert.equal(second.run.defeated, 2);
});

test('horizontal and vertical misses consume a copy and stop at the wall or floor', () => {
  const run = load(createRun());
  const wide = castLightning(run, { x: 0.46, z: -5 }, aim);
  assert.equal(wide.hit, null);
  assert.equal(wide.run.slots[0], null);
  assert.equal(wide.end.z, 10);
  const low = castLightning(run, player, { yaw: 0, pitch: 0.7 });
  assert.equal(low.hit, null);
  assert.ok(Math.abs(low.end.y) < 1e-8);
  assert.equal(low.run.slots[0], null);
});

test('final hit clears flying Fireballs and preparation protects stored bolts', () => {
  const run = load(load(storeSpell(createRun(), 'Fireball')));
  const shot = castFireball(run, player, aim);
  assert.equal(shot.fireballs.length, 1);
  const cleared = castLightning(cycleSlot(shot, 1), player, aim).run;
  assert.deepEqual(cleared.fireballs, []);
  const ready = cycleSlot(cleared, 1);
  assert.equal(castLightning(ready, player, aim).run, ready);
});

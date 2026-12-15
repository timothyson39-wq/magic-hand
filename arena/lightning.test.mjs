import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceLightning, advanceFireballs, castLightning, castFireball, lightningPreview } from './fireball.mjs';
import { advanceEncounter, createSwordsman } from './swordsman.mjs';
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
    assert.equal(cast.run.phase, 'combat');
    assert.equal(cast.run.enemies[0].health, 50);
    assert.equal(cast.run.slots[0], null);
    assert.equal(cast.run.coins.length, 0);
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

test('Bolt preview counts reachable targets without firing and actual jumps can change after release', () => {
  const run = load(createRun());
  run.enemies = [-4, 0, 3, 6, 9].map(z => createSwordsman(0, z, 0));
  assert.equal(lightningPreview(run, player, aim), 4);
  assert.equal(lightningPreview(run, player, { yaw: Math.PI, pitch: 0 }), 0);
  assert.equal(lightningPreview(run, { ...player, height: 2 }, aim), 0);
  assert.equal(lightningPreview(cycleSlot(run, 1), player, aim), null);
  assert.equal(lightningPreview({ ...run, phase: 'prepare' }, player, aim), null);
  assert.equal(run.slots[0], 'Lightning Bolt');
  assert.ok(run.enemies.every(e => e.health === 100));
  const cast = castLightning(run, player, aim).run;
  assert.equal(advanceLightning(cast, 0.4).arcs.length, 3);
  const moved = { ...cast, enemies: cast.enemies.map((e, i) => i === 1 ? { ...e, x: 2 } : e) };
  assert.equal(advanceLightning(moved, 0.4).arcs.length, 0);
});

test('a bolt instantly hits only the nearest target and permits a second cast immediately', () => {
  const near = createSwordsman(0, -2, 0);
  const far = createSwordsman(0, 9, 0);
  const run = load(load({ ...createRun(), enemies: [far, near] }));
  const first = castLightning(run, player, aim);
  assert.equal(first.hit, near);
  assert.deepEqual(first.run.enemies, [far, { ...near, health: 50 }]);
  assert.equal(first.run.slots[1], 'Lightning Bolt');
  assert.equal(castLightning(first.run, player, aim).run, first.run);
  const second = castLightning(cycleSlot(first.run, 1), player, aim);
  assert.equal(second.hit.id, near.id);
  assert.equal(second.run.defeated, 1);
  assert.deepEqual(advanceLightning(second.run, 1).run.enemies, [far]);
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
  run.enemies[0].health = 50;
  const shot = castFireball(run, player, aim);
  assert.equal(shot.fireballs.length, 1);
  const cleared = castLightning(cycleSlot(shot, 1), player, aim).run;
  assert.deepEqual(cleared.fireballs, []);
  const ready = cycleSlot(cleared, 1);
  assert.equal(castLightning(ready, player, aim).run, ready);
});

test('chains jump every 120 ms to the nearest unhit enemy, up to four including the first', () => {
  const enemies = [0, 6, 2, 10, 8].map(x => createSwordsman(x, 0, 0));
  const cast = castLightning(load({ ...createRun(), enemies }), player, aim);
  const early = advanceLightning(cast.run, 0.11);
  assert.equal(early.arcs.length, 0);
  const first = advanceLightning(early.run, 0.01);
  assert.equal(first.arcs[0].target.x, 2);
  const rest = advanceLightning(first.run, 0.24);
  assert.deepEqual(rest.arcs.map(a => a.target.x), [6, 8]);
  assert.deepEqual(rest.run.enemies.map(e => e.health), [50, 50, 50, 100, 50]);
  assert.equal(rest.run.chains.length, 0);
  assert.equal(rest.run.coins.length, 0);
});

test('two overlapping casts can clear four moving enemies and drop exactly four coins', () => {
  const enemies = [0, 2, 4, 6].map(x => createSwordsman(x, 0, 0));
  const first = castLightning(load(load({ ...createRun(), enemies })), player, aim);
  let run = castLightning(cycleSlot(first.run, 1), player, aim).run;
  assert.equal(run.coins.length, 1);
  for (let i = 0; i < 10; i++) {
    run = advanceEncounter(run, player, 0.04);
    run = advanceLightning(run, 0.04).run;
  }
  assert.equal(run.phase, 'prepare');
  assert.equal(run.defeated, 4);
  assert.equal(run.coins.length, 4);
  assert.equal(run.score, 0);
  assert.equal(run.chains.length, 0);
});

test('a target beyond four meters breaks the chain and Fireball can finish the damaged enemy', () => {
  const enemies = [0, 4.01].map(x => createSwordsman(x, 0, 0));
  const run = storeSpell(load({ ...createRun(), enemies }), 'Fireball');
  const cast = castLightning(run, player, aim);
  const result = advanceLightning(cast.run, 0.12);
  assert.equal(result.arcs.length, 0);
  const shot = castFireball(cycleSlot(result.run, 1), player, aim);
  const after = advanceFireballs(shot, 0.5);
  assert.deepEqual(after.enemies, [enemies[1]]);
  assert.equal(after.coins.length, 1);
});

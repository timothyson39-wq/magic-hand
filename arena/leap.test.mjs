import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createLabDetector } from '../lab/gesture.mjs';
import { advancePlayer, takeOff } from './movement.mjs';
import { advanceEncounter } from './swordsman.mjs';
import { castLeap, createRun, cycleSlot, defeatEnemy, storeSpell } from './survival.mjs';

const idle = { yaw: 0, forward: 0, right: 0 };
const origin = { x: 0, z: 0 };

test('only deliberate upward travel stores Leap', () => {
  for (const [start, end, spell] of [[0.7, 0.35, 'Leap'], [0.5, 0.43, null], [0.3, 0.7, null]]) {
    const detect = createLabDetector();
    detect('fist', 0);
    detect('fist', 100);
    detect('point', 150, { x: 0.5, y: start });
    for (let i = 0; i <= 5; i++) {
      detect('point', 300 + i * 40, { x: 0.5 + i * 0.004, y: start + (end - start) * i / 5 });
    }
    detect('fist', 560);
    const result = detect('fist', 660);
    assert.equal(result.spell, spell);
    assert.equal(result.barrier.cast, false);
    assert.ok(!result.burst);
  }
});

test('Leap in preparation spends one copy and preserves a second one in flight', () => {
  const run = createRun();
  const prep = defeatEnemy(run, run.enemies[0]);
  const first = castLeap(storeSpell(storeSpell(prep, 'Leap'), 'Leap'), origin, idle);
  assert.equal(first.run.slots[0], null);
  const next = cycleSlot(first.run, 1);
  assert.equal(castLeap(next, first.position, idle).run, next);
  let pos = first.position;
  for (let i = 0; i < 47; i++) pos = advancePlayer(pos, idle, 0.01);
  assert.ok(Math.abs(pos.height - 2.2) < 0.001);
});

test('Leap adds a second jump during ascent, at the apex or during descent and resets on landing', () => {
  const forward = { ...idle, forward: 1 };
  for (const frames of [8, 33, 56]) {
    let pos = takeOff(origin, forward);
    for (let i = 0; i < frames; i++) pos = advancePlayer(pos, idle, 0.01);
    const ready = storeSpell(storeSpell(createRun(), 'Leap'), 'Leap');
    const leap = castLeap(ready, pos, idle);
    assert.equal(leap.position.vz, pos.vz);
    assert.equal(leap.position.height, pos.height);
    assert.ok(leap.position.vy > 0);
    assert.equal(leap.run.slots[0], null);
    const spare = cycleSlot(leap.run, 1);
    let flight = leap.position;
    for (let i = 0; i < 47; i++) flight = advancePlayer(flight, idle, 0.01);
    assert.ok(Math.abs(flight.height - pos.height - 2.2) < 0.001);
    assert.equal(takeOff(flight, forward), flight);
    assert.equal(castLeap(spare, flight, idle).run, spare);
    for (let i = 0; i < 68; i++) flight = advancePlayer(flight, idle, 0.01);
    assert.equal(flight.vy, undefined);
    assert.equal(castLeap(spare, flight, idle).run.slots[1], null);
  }
});

test('only a high enough leap dodges a committed sword swing', () => {
  const run = createRun();
  Object.assign(run.enemies[0], { z: 2, phase: 'wind-up', elapsed: 0.79 });
  const leap = castLeap(storeSpell(run, 'Leap'), origin, idle).position;
  for (const [initial, health] of [[takeOff(origin, idle), 75], [leap, 100]]) {
    let pos = initial;
    for (let i = 0; i < 8; i++) pos = advancePlayer(pos, idle, 0.05);
    assert.equal(advanceEncounter(run, pos, 0.02).health, health);
  }
});

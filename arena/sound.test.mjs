import assert from 'node:assert/strict';
import { test } from 'node:test';
import { combatSounds, createSound } from './sound.mjs';
import { createRun } from './survival.mjs';
import { createEnemy } from './swordsman.mjs';

test('one warning per attack type on wind-up, no repeats while charging', () => {
  const run = { ...createRun(), enemies: ['mage', 'knight', 'swordsman', 'swordsman']
    .map((kind, i) => createEnemy(kind, i, 0, 0)) };
  const ready = { ...run, enemies: run.enemies.map(e => ({ ...e, phase: 'wind-up' })) };
  assert.deepEqual(combatSounds(run, ready), ['charge', 'slam', 'swing']);
  assert.deepEqual(combatSounds(ready, ready), []);
  assert.deepEqual(combatSounds(ready, { ...ready, health: 75, orbBlockLeft: 0.5 }), ['hurt', 'block']);
  assert.deepEqual(combatSounds(ready, { ...ready, phase: 'prepare', enemies: [], score: 3 }), ['pickup', 'clear']);
});

test('sound is opt-in, rate limited and can be switched off without microphone access', async () => {
  let starts = 0, contexts = 0;
  const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {} };
  class Audio {
    constructor() { contexts++; this.currentTime = 1; }
    resume() { this.state = 'running'; }
    close() { this.state = 'closed'; }
    createOscillator() { return { frequency: param, connect() {}, start() { starts++; }, stop() {} }; }
    createGain() { return { gain: param, connect() {} }; }
  }
  const sound = createSound(Audio);
  sound.play('pickup');
  assert.equal(contexts, 0);
  assert.equal(await sound.toggle(), true);
  sound.play('pickup');
  sound.play('pickup');
  assert.equal(starts, 1);
  assert.equal(await sound.toggle(), false);
  sound.play('hurt');
  assert.equal(starts, 1);
  assert.equal(await createSound(undefined).toggle(), false);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createRun, cycleSlot, defeatEnemy, healPreview, spellKey, spendSelectedSpell, startNextWave, storeSpell,
} from './survival.mjs';

test('scroll cycles through all five slots including gaps, in both directions', () => {
  let run = storeSpell(createRun(), 'Fireball');
  for (const expected of [1, 2, 3, 4, 0]) {
    run = cycleSlot(run, 120);
    assert.equal(run.selected, expected);
  }
  assert.equal(cycleSlot(run, -1).selected, 4);
});

test('number keys select directly and holding E sends only one cast', () => {
  for (let n = 1; n <= 5; n++) assert.equal(spellKey({ code: 'Digit' + n }), n - 1);
  assert.equal(spellKey({ code: 'Digit6' }), null);
  assert.equal(spellKey({ code: 'Space' }), null);
  assert.equal(spellKey({ code: 'KeyE' }), 'cast');
  assert.equal(spellKey({ code: 'KeyE', repeat: true }), 'ignore');
});

test('five duplicates fit, casting leaves a gap and the next rune refills it', () => {
  let run = createRun();
  for (let i = 0; i < 5; i++) run = storeSpell(run, 'Fireball');
  assert.deepEqual(run.slots, Array(5).fill('Fireball'));
  assert.equal(storeSpell(run, 'extra'), run);
  run = spendSelectedSpell(cycleSlot(run, 1));
  assert.deepEqual(run.slots, ['Fireball', null, 'Fireball', 'Fireball', 'Fireball']);
  assert.equal(spendSelectedSpell(run), run);
  assert.equal(storeSpell(run, 'Fireball').slots[1], 'Fireball');
});

test('selected Heal preview always equals the restored amount, including partial healing', () => {
  for (const health of [1, 25, 75, 76, 93, 100]) {
    const ready = storeSpell({ ...createRun(), health }, 'Heal');
    const gain = healPreview(ready);
    assert.equal(gain, Math.min(25, 100 - health));
    assert.equal(spendSelectedSpell(ready).health - health, gain);
    assert.equal(healPreview(cycleSlot(ready, 1)), null);
    assert.equal(healPreview({ ...ready, health: 0 }), null);
  }
});

test('Heal caps at 100, preserves a full-health copy and leaves Fireball alone', () => {
  let run = storeSpell({ ...createRun(), health: 90 }, 'Fireball');
  run = cycleSlot(storeSpell(run, 'Heal'), 1);
  run = spendSelectedSpell(run);
  assert.equal(run.health, 100);
  assert.deepEqual(run.slots, ['Fireball', null, null, null, null]);
  run = storeSpell(run, 'Heal');
  assert.equal(spendSelectedSpell(run), run);
});

test('Heal can be stored and cast repeatedly during combat and preparation', () => {
  let run = { ...createRun(), health: 10 };
  run = spendSelectedSpell(storeSpell(run, 'Heal'));
  assert.equal(run.health, 35);
  run = defeatEnemy(run, run.enemies[0]);
  for (const expected of [60, 85, 100]) {
    run = spendSelectedSpell(storeSpell(run, 'Heal'));
    assert.equal(run.health, expected);
    assert.equal(run.slots[0], null);
  }
  assert.equal(startNextWave(run, { x: 0, z: 0 }).health, 100);
});

test('preparation permits Fireball storage but no firing, and a new run starts empty', () => {
  const run = createRun();
  const cleared = defeatEnemy(run, run.enemies[0]);
  const ready = cycleSlot(storeSpell(storeSpell(cleared, 'Fireball'), 'Fireball'), 1);
  assert.equal(spendSelectedSpell(ready), ready);
  const next = startNextWave(ready, { x: 0, z: 0 });
  assert.equal(next.selected, 1);
  assert.deepEqual(next.slots, ready.slots);
  assert.deepEqual(createRun().slots, Array(5).fill(null));
});

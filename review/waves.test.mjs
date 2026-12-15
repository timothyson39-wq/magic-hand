import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRun, defeatSwordsman, startNextWave } from '../arena/survival.mjs';

// Experiment only. The shipped game uses the inline rule in startNextWave.
function direct(wave) {
  return Math.min(4, 1 + Math.floor(wave / 2));
}

function createWavePlanner(strategy) {
  return wave => Math.min(4, strategy(wave));
}

const survival = createWavePlanner(wave => 1 + Math.floor(wave / 2));
const practice = createWavePlanner(() => 1);

test('inline and Strategy agree with the intended wave schedule and the game', () => {
  const expected = [1, 2, 2, 3, 3, 4, 4, 4];
  let run = createRun();
  for (const count of expected) {
    assert.equal(direct(run.wave), count);
    assert.equal(survival(run.wave), count);
    assert.equal(run.enemies.length, count);
    for (const enemy of run.enemies) run = defeatSwordsman(run, enemy);
    run = startNextWave(run, { x: 0, z: 0 });
  }
});

test('adding a practice mode needs a branch in the simple version or a separate strategy', () => {
  function directWithPractice(wave, isPractice) {
    return isPractice ? 1 : direct(wave);
  }
  for (let wave = 1; wave <= 8; wave++) {
    assert.equal(directWithPractice(wave, true), 1);
    assert.equal(practice(wave), 1);
    assert.equal(directWithPractice(wave, false), survival(wave));
  }
  assert.equal(createWavePlanner(() => 10)(8), 4);
});

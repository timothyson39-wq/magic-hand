import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceEncounter, createEnemy, duel, enemyPace } from './swordsman.mjs';

test('enemy movement escalates after wave six without shortening the warning', () => {
  const player = { x: 0, z: 0 };
  assert.equal(enemyPace(6), 1);
  assert.equal(enemyPace(14), 1.2);
  assert.ok(enemyPace(1000000) < 1.4);
  assert.ok(enemyPace(100) > enemyPace(99));
  assert.match(preparationPrompt({ ...createRun(), wave: 13 }), /Speed \+20%/);
  for (const kind of ['swordsman', 'mage', 'knight']) {
    const run = { ...createRun(), enemies: [createEnemy(kind, 0, 9, Math.PI)] };
    const distance = wave => advanceEncounter({ ...run, wave }, player, 0.05).enemies[0].distanceWalked;
    assert.ok(Math.abs(distance(14) - 1.2 * distance(6)) < 1e-8);
  }
  const enemy = createEnemy('swordsman', 0, 1, Math.PI);
  const ready = advanceEncounter({ ...createRun(), enemies: [enemy], wave: 100 }, player, 0.01);
  const warning = advanceEncounter(ready, player, 0.79);
  assert.equal(warning.health, 100);
  assert.equal(advanceEncounter(warning, player, 0.02).health, 75);
});
import { spawnPracticeEnemy, collectCoins, createRun, defeatEnemy, pickupHint, pickupNotice, preparationPrompt, spawnPreview, startNextWave } from './survival.mjs';

test('manual enemies require practice, clear ground and a free slot, and never start waves', () => {
  const player = { x: 0, z: 0 };
  const normal = createRun();
  assert.equal(spawnPracticeEnemy(normal, player, 0, 'mage'), normal);
  let run = createRun({ practice: true });
  assert.equal(spawnPracticeEnemy(run, { x: 0, z: 9 }, 0, 'mage'), run);
  const kinds = ['mage', 'knight', 'swordsman', 'mage'];
  for (const kind of kinds) run = spawnPracticeEnemy(run, player, Math.PI / 2, kind);
  assert.deepEqual(run.enemies.map(e => e.kind), kinds);
  assert.equal(run.enemies[0].x, 6);
  assert.equal(new Set(run.enemies.map(e => e.x + ',' + e.z)).size, 4);
  assert.equal(spawnPracticeEnemy(run, player, 0, 'mage'), run);
  for (const enemy of run.enemies) run = defeatEnemy(run, enemy);
  assert.equal(run.phase, 'combat');
  assert.equal(run.coins.length, 0);
  assert.equal(run.enemies.length, 0);
  assert.equal(spawnPracticeEnemy(run, player, 0, 'mage').enemies.length, 1);
});

test('pickup notice groups consecutive coins without counting drops or modifying score', () => {
  const run = createRun();
  const cleared = defeatEnemy(run, run.enemies[0]);
  assert.equal(pickupNotice(null, cleared.score - run.score, 0.05), null);
  const one = collectCoins(cleared, cleared.coins[0]);
  const first = pickupNotice(null, one.score - cleared.score, 0.05);
  assert.equal(first.points, 1);
  const group = pickupNotice(first, 2, 0.25);
  assert.equal(group.points, 3);
  assert.equal(pickupNotice(group, 0, 1.2), null);
  assert.equal(pickupNotice(group, 1, 1.2).points, 1);
  assert.equal(pickupNotice(group, -3, 0), null);
  assert.equal(one.score, 1);
});

test('preparation marks the exact live spawn row and tracks the viewing direction', () => {
  const run = { ...createRun(), phase: 'prepare', enemies: [] };
  const player = { x: 0, z: -1 };
  assert.equal(spawnPreview(run, player).direction, '↑');
  assert.equal(spawnPreview(run, player, Math.PI / 2).direction, '←');
  assert.equal(spawnPreview(run, { x: 0, z: 1 }).direction, '↓');
  for (const wave of [1, 2, 4, 5, 20]) {
    const ready = { ...run, wave };
    const preview = spawnPreview(ready, player);
    const active = startNextWave(ready, player);
    assert.deepEqual(preview.points, active.enemies.map(({ kind, x, z }) => ({ kind, x, z })));
    assert.equal(spawnPreview(active, player), null);
  }
  assert.equal(spawnPreview({ ...run, health: 0 }, player), null);
});

test('coin guidance follows the closest pickup and rotates with view only during preparation', () => {
  const player = { x: 0, z: 0 };
  const run = { ...createRun(), coins: [{ x: 4, z: 0 }, { x: 0, z: -2 }] };
  assert.equal(pickupHint(run, player, 0), '');
  const setup = { ...run, phase: 'prepare' };
  assert.equal(pickupHint(setup, player, 0), '↓ Nearest coin · 2.0 m');
  assert.equal(pickupHint(setup, player, -5 * Math.PI), '↑ Nearest coin · 2.0 m');
  const one = collectCoins(setup, setup.coins[1]);
  assert.equal(pickupHint(one, player, 0), '→ Nearest coin · 4.0 m');
  assert.equal(pickupHint(one, { x: 4, z: 0, height: 1 }, 0), 'Land to collect');
  assert.equal(pickupHint(collectCoins(one, one.coins[0]), player, 0), '');
});

test('preview matches the spawned lineup and counts uncollected coins across ten waves', () => {
  let run = createRun();
  for (let wave = 1; wave <= 10; wave++) {
    for (const enemy of run.enemies) run = defeatEnemy(run, enemy);
    const prompt = preparationPrompt(run);
    assert.ok(prompt.includes(run.coins.length + (wave === 1 ? ' coin left' : ' coins left')));
    assert.ok(prompt.includes('Start wave ' + (wave + 1)));
    run = startNextWave(run, { x: 0, z: 0 });
    const kinds = run.enemies.map(e => e.kind);
    assert.equal(prompt.includes('Battle Mage'), kinds.includes('mage'));
    assert.equal(prompt.includes('Heavy Knight'), kinds.includes('knight'));
    assert.ok(prompt.includes(kinds.filter(k => k === 'swordsman').length + ' Sword'));
  }
  assert.equal(run.score, 0);
  assert.equal(run.defeated, 31);
  assert.equal(run.coins.length, 31 + 8 + 2 * 6); // Eight mages and six knights add bonus coins.
});

test('a swordsman drops one coin and scoring requires picking it up', () => {
  const run = createRun();
  const [enemy] = run.enemies;
  const cleared = defeatEnemy(run, enemy);
  assert.equal(cleared.phase, 'prepare');
  assert.equal(cleared.score, 0);
  assert.deepEqual(cleared.coins, [{ id: 1, wave: 1, x: enemy.x, z: enemy.z }]);
  assert.equal(defeatEnemy(cleared, enemy), cleared);
  assert.equal(collectCoins(cleared, { x: 0, z: 0 }), cleared);
  const pickedUp = collectCoins(cleared, enemy);
  assert.equal(pickedUp.score, 1);
  assert.equal(collectCoins(pickedUp, enemy), pickedUp);
});

test('wave two starts together and the surviving enemy keeps its position and attack', () => {
  const run = { ...createRun(), health: 75 };
  const player = run.enemies[0];
  const cleared = collectCoins(defeatEnemy(run, player), player);
  let second = startNextWave(cleared, player);
  assert.equal(second.enemies.length, 2);
  assert.ok(second.enemies.every(e => e.z < 0));
  for (let i = 0; i < 62; i++) second = advanceEncounter(second, player, 0.05);
  const [first, other] = second.enemies;
  assert.ok(second.enemies.every(e => e.phase === 'wind-up'));
  const remaining = defeatEnemy(second, first);
  assert.equal(remaining.phase, 'combat');
  assert.deepEqual(remaining.enemies, [other]);
  assert.equal(startNextWave(remaining, player), remaining);
  const third = startNextWave(defeatEnemy(remaining, other), first);
  assert.equal(third.wave, 3);
  assert.equal(third.health, 75);
  assert.equal(third.score, 1);
  assert.equal(third.coins.length, 2);
  assert.equal(collectCoins(collectCoins(third, first), other).score, 3);
});

test('all enemies spawn and approach together with space between them, capped at four', () => {
  const player = { x: 0, z: -5 };
  let run = createRun();
  for (const count of [1, 2, 2, 3, 3, 4, 4, 4]) {
    assert.equal(run.enemies.length, count);
    for (let i = 0; i < 80; i++) run = advanceEncounter(run, player, 0.05);
    for (const enemy of run.enemies) {
      assert.ok(enemy.distanceWalked > (enemy.kind === 'mage' ? 2 : 5));
      for (const other of run.enemies) {
        if (enemy !== other) assert.ok(Math.hypot(enemy.x - other.x, enemy.z - other.z) >= duel.bodyClearance - 0.01);
      }
      run = defeatEnemy(run, enemy);
    }
    run = startNextWave(run, player);
  }
});

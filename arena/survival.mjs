import { createEnemy, createSwordsman, duel, enemyPace, enemyStats } from './swordsman.mjs';
import { arena, blinkDestination, launchLeap } from './movement.mjs';

const pickupRadius = 0.75;
export const maxEnemiesPerWave = 4;
const firstKnightWave = 5;
const firstMageWave = 3;
const slotCount = 5;
const healAmount = 25;

export function createRun({ practice = false } = {}) {
  return {
    practice, wave: 1, phase: 'combat', score: 0, defeated: 0, health: practice ? duel.health / 2 : duel.health,
    barrierLeft: 0, burstLeft: 0, enemies: practice ? [] : [createSwordsman(0, 3.5, Math.PI)], combatMs: 0, coins: [],
    slots: Array(slotCount).fill(null), selected: 0,
    fireballs: [], chains: [], orbs: [], blockLeft: 0, blockKind: null, burst: null, hasteLeft: 0,
  };
}

export function storeSpell(run, spell) {
  const index = run.slots.indexOf(null);
  if (index < 0) return run;
  const slots = run.slots.slice();
  slots[index] = spell;
  return { ...run, slots };
}

export function cycleSlot(run, deltaY) {
  return { ...run, selected: (run.selected + Math.sign(deltaY) + slotCount) % slotCount };
}

export function spellKey({ code, repeat }) {
  if (code === 'KeyE') return repeat ? 'ignore' : 'cast';
  if (/^(Digit|Numpad)[1-5]$/.test(code)) return Number(code.at(-1)) - 1;
  return null;
}

export function healPreview(run) {
  if (run.slots[run.selected] !== 'Heal' || run.health <= 0) return null;
  return Math.max(0, Math.min(healAmount, duel.health - run.health));
}

export function spendSelectedSpell(run) {
  const spell = run.slots[run.selected];
  if (!spell || !run.health) return run;
  let health = run.health;
  if (spell === 'Heal') {
    const gain = healPreview(run);
    if (!gain) return run;
    health += gain;
  } else if (spell === 'Haste') {
    if (run.hasteLeft > 0) return run;
    run = { ...run, hasteLeft: arena.hasteDuration };
  } else if (spell !== 'Blink' && spell !== 'Leap' && run.phase !== 'combat') return run;
  const slots = run.slots.slice();
  slots[run.selected] = null;
  return { ...run, slots, health };
}

export function castLeap(run, position, input) {
  if (!run.health || run.slots[run.selected] !== 'Leap') return { run, position };
  const launched = launchLeap(position, input);
  if (launched === position) return { run, position };
  return { run: spendSelectedSpell(run), position: launched };
}

export function blinkPreview(run, position, yaw) {
  if (!run.health || run.slots[run.selected] !== 'Blink') return null;
  return blinkDestination(position, yaw, run.enemies, duel.bodyClearance);
}

export function castBlink(run, position, yaw) {
  const landing = blinkPreview(run, position, yaw);
  if (!landing || landing === position) return { run, position };
  return { run: spendSelectedSpell(run), position: { ...position, ...landing } };
}

export function recordCombatTime(run, seconds) {
  if (run.practice || run.phase !== 'combat') return run;
  return { ...run, combatMs: run.combatMs + seconds * 1000 };
}

export function damageEnemy(run, enemy, damage) {
  if (damage >= enemy.health) return defeatEnemy(run, enemy);
  const enemies = run.enemies.map(target => target === enemy
    ? { ...target, health: target.health - damage } : target);
  return { ...run, enemies };
}

export function defeatEnemy(run, enemy) {
  if (!run.enemies.includes(enemy)) return run;
  const enemies = run.enemies.filter(other => other !== enemy);
  if (run.practice) return { ...run, enemies };
  const defeated = run.defeated + 1;
  // Keep the pile within one pickup radius, with a distinct ID for every coin.
  const count = enemyStats(enemy.kind).coins;
  const drops = Array.from({ length: count }, (_, index) => {
    const angle = index * 2 * Math.PI / count;
    const offset = count === 1 ? 0 : 0.32;
    return {
      id: index ? defeated + '-' + index : defeated, wave: run.wave,
      x: enemy.x + Math.cos(angle) * offset, z: enemy.z + Math.sin(angle) * offset,
    };
  });
  return {
    ...run, enemies, phase: enemies.length ? 'combat' : 'prepare',
    ...(enemies.length ? {} : { fireballs: [], chains: [], orbs: [] }),
    defeated, coins: [...run.coins, ...drops],
  };
}

const directions = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
function bearingArrow(bearing) {
  const index = Math.round(bearing * 4 / Math.PI);
  return directions[((index % 8) + 8) % 8];
}
export function pickupHint(run, player, yaw) {
  if (run.phase !== 'prepare' || !run.coins.length) return '';
  let nearest = Infinity;
  let bearing;
  for (const coin of run.coins) {
    const x = coin.x - player.x;
    const z = coin.z - player.z;
    const squared = x * x + z * z;
    if (squared < nearest) {
      nearest = squared;
      bearing = Math.atan2(x, z) - yaw;
    }
  }
  if (nearest <= pickupRadius ** 2) return 'Land to collect';
  return bearingArrow(bearing) + ' Nearest coin · ' + Math.sqrt(nearest).toFixed(1) + ' m';
}

const pickupNoticeSeconds = 1.15;

// Only collected points enter this short HUD tally. It never changes run.score.
export function pickupNotice(previous, gained, seconds) {
  const remaining = (previous?.remaining ?? 0) - seconds;
  if (gained > 0) {
    return { points: gained + (remaining > 0 ? previous.points : 0), remaining: pickupNoticeSeconds };
  }
  if (remaining <= 0 || gained < 0) return null;
  return { points: previous.points, remaining };
}

export function collectCoins(run, player) {
  if (!run.coins.length || (player.height ?? 0) > pickupRadius) return run;
  const outside = coin => (coin.x - player.x) ** 2 + (coin.z - player.z) ** 2 > pickupRadius ** 2;
  const first = run.coins.findIndex(coin => !outside(coin));
  if (first < 0) return run;
  const coins = run.coins.slice(0, first);
  for (let i = first + 1; i < run.coins.length; i++) {
    if (outside(run.coins[i])) coins.push(run.coins[i]);
  }
  return { ...run, coins, score: run.score + run.coins.length - coins.length };
}

export const practiceEnemies = [
  { kind: 'swordsman', name: 'Swordsman' },
  { kind: 'mage', name: 'Battle Mage' },
  { kind: 'knight', name: 'Heavy Knight' },
];

export function spawnPracticeEnemy(run, player, yaw, kind) {
  if (!run.practice || !run.health || run.enemies.length >= maxEnemiesPerWave ||
      !practiceEnemies.some(enemy => enemy.kind === kind)) return run;
  // Prefer the crosshair direction, then nearby clear ground within view.
  for (const distance of [6, 4, 8, 3]) {
    for (const angle of [0, -0.32, 0.32, -0.6, 0.6]) {
      const x = player.x + Math.sin(yaw + angle) * distance;
      const z = player.z + Math.cos(yaw + angle) * distance;
      if (Math.abs(x) > arena.halfWidth - 1 || Math.abs(z) > arena.halfDepth - 1) continue;
      if (run.enemies.some(e => Math.hypot(e.x - x, e.z - z) < 2 * duel.bodyClearance)) continue;
      const enemy = createEnemy(kind, x, z, Math.atan2(player.x - x, player.z - z));
      return { ...run, enemies: [...run.enemies, enemy] };
    }
  }
  return run;
}

export function waveRoster(wave) {
  const count = Math.min(maxEnemiesPerWave, 1 + Math.floor(wave / 2));
  const kinds = Array(count).fill('swordsman');
  if (wave >= firstMageWave) kinds[count - 1] = 'mage';
  if (wave >= firstKnightWave) kinds[0] = 'knight';
  return kinds;
}

export function preparationPrompt(run) {
  const next = run.wave + 1;
  const kinds = waveRoster(next);
  const swords = kinds.filter(kind => kind === 'swordsman').length;
  const lineup = [swords + (swords === 1 ? ' Swordsman' : ' Swordsmen')];
  if (kinds.includes('mage')) lineup.push('Battle Mage');
  if (kinds.includes('knight')) lineup.push('Heavy Knight');
  const coins = run.coins.length;
  const remaining = coins ? ' · ' + coins + (coins === 1 ? ' coin left' : ' coins left') : '';
  const gain = Math.round((enemyPace(next) - 1) * 100);
  const pace = gain ? ' · Speed +' + gain + '%' : '';
  return 'Wave cleared' + remaining + '\nN · Start wave ' + next + pace + '\n' + lineup.join(' + ');
}

export function spawnPreview(run, player, yaw = 0) {
  if (run.practice || run.phase !== 'prepare' || !run.health) return null;
  const z = player.z >= 0 ? -5 : 5;
  const spawnSpacing = 3.5;
  const points = waveRoster(run.wave + 1).map((kind, index, roster) => {
    const x = (index - (roster.length - 1) / 2) * spawnSpacing;
    return { kind, x, z };
  });
  return { points, direction: bearingArrow(Math.atan2(-player.x, z - player.z) - yaw) };
}

export function startNextWave(run, player) {
  const preview = spawnPreview(run, player);
  if (!preview) return run;
  const enemies = preview.points.map(({ kind, x, z }) =>
    createEnemy(kind, x, z, Math.atan2(player.x - x, player.z - z)));
  return { ...run, wave: run.wave + 1, phase: 'combat', enemies };
}

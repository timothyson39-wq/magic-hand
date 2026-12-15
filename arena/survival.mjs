const pickupRadius = 0.75;

export function createRun() {
  return { wave: 1, phase: 'combat', score: 0, coins: [] };
}

export function clearWave(run, enemyPosition) {
  if (run.phase !== 'combat') return run;
  const coin = { id: run.wave, x: enemyPosition.x, z: enemyPosition.z };
  return { ...run, phase: 'prepare', coins: [...run.coins, coin] };
}

export function collectCoins(run, player) {
  if (!run.coins.length) return run;
  const coins = run.coins.filter(coin => Math.hypot(coin.x - player.x, coin.z - player.z) > pickupRadius);
  if (coins.length === run.coins.length) return run;
  return { ...run, coins, score: run.score + run.coins.length - coins.length };
}

export function startNextWave(run, player, previousEnemy) {
  if (run.phase !== 'prepare') return { run, enemy: previousEnemy };
  const facingNorth = player.z >= 0;
  return {
    run: { ...run, wave: run.wave + 1, phase: 'combat' },
    enemy: {
      ...previousEnemy, x: 0, z: facingNorth ? -5 : 5, yaw: facingNorth ? 0 : Math.PI,
      phase: 'approach', elapsed: 0, distanceWalked: 0, blocked: false,
    },
  };
}

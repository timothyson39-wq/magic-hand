const retryTips = {
  swordsman: 'A Swordsman landed the final hit. Sidestep when the sword rises or block with Barrier.',
  knight: 'A Heavy Knight ended the run. Leave the red circle or jump just before the slam.',
  mage: 'A Battle Mage orb ended the run. Move sideways when the pink charge appears.',
};

export function runSummary({ wave, score, defeated, combatMs, fatalAttack }) {
  const seconds = Math.floor(combatMs / 1000);
  const clock = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  return 'Run ended at wave ' + wave + '. Final score: ' + score
    + '.\n' + defeated + ' defeated · ' + clock + ' in combat'
    + (retryTips[fatalAttack] ? '\n' + retryTips[fatalAttack] : '');
}

export function restartAction(saveState) {
  if (saveState === 'saving') return 'wait';
  if (saveState === 'retry') return 'confirm-discard';
  return 'restart';
}

export async function arenaAccount() {
  try {
    const response = await fetch('/api/session', { signal: AbortSignal.timeout(5000) });
    if (response.ok) return await response.json();
  } catch {
    return null;
  }
  return null;
}

export function completedRun(runId, { score, wave, defeated, combatMs }) {
  return { runId, score, wave, defeated, combatMs: Math.round(combatMs) };
}

export async function saveCompletedRun(payload, csrf) {
  const response = await fetch('/api/runs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify(payload),
    keepalive: true,
    signal: AbortSignal.timeout(5000),
  });
  if (response.status === 401 || response.status === 403) return 'signed-out';
  return response.ok ? 'saved' : 'retry';
}

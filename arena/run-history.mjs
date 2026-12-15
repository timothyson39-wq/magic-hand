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

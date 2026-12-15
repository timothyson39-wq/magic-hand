// Short original synthesized cues. No microphone, samples or external requests.
const notes = {
  pickup: [880, 1320, 0.12], stored: [440, 660, 0.15],
  clear: [523, 1046, 0.32], hurt: [150, 55, 0.18], block: [760, 380, 0.19],
  swing: [260, 190, 0.13], slam: [110, 70, 0.34], charge: [360, 620, 0.35],
  cast: [330, 180, 0.13], heal: [330, 660, 0.26], burst: [190, 50, 0.24],
};

export function combatSounds(before, after) {
  const events = new Set();
  if (after.health < before.health) events.add('hurt');
  if (!after.health) return [...events];
  if (after.score > before.score) events.add('pickup');
  if (before.phase === 'combat' && after.phase === 'prepare') events.add('clear');
  if (after.orbBlockLeft > before.orbBlockLeft) events.add('block');
  for (const enemy of after.enemies) {
    if (enemy.phase !== 'wind-up' && !enemy.blocked) continue;
    const prev = before.enemies.find(other => other.id === enemy.id);
    if (enemy.blocked && !prev?.blocked) events.add('block');
    if (enemy.phase === 'wind-up' && prev?.phase !== 'wind-up') {
      events.add(enemy.kind === 'mage' ? 'charge' : enemy.kind === 'knight' ? 'slam' : 'swing');
    }
  }
  return [...events];
}

export function createSound(Context) {
  let context;
  let enabled = false;
  const recent = new Map();
  return {
    async toggle() {
      if (!Context) return false;
      try {
        context ??= new Context();
        if (enabled) {
          enabled = false;
          recent.clear();
          await context.close();
          context = undefined;
        } else {
          await context.resume();
          enabled = context.state === 'running';
        }
      } catch {
        enabled = false;
      }
      return enabled;
    },
    play(name) {
      if (!enabled || context.state !== 'running' || !notes[name]) return;
      const time = context.currentTime;
      if (time - (recent.get(name) ?? -Infinity) < 0.08) return;
      recent.set(name, time);
      const [from, to, duration] = notes[name];
      const voice = context.createOscillator();
      const gain = context.createGain();
      voice.type = 'triangle';
      voice.frequency.setValueAtTime(from, time);
      voice.frequency.exponentialRampToValueAtTime(to, time + duration);
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(0.065, time + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);
      voice.connect(gain);
      gain.connect(context.destination);
      voice.start(time);
      voice.stop(time + duration);
    },
  };
}

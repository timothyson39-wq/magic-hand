// Only the 3D backing buffer changes. HUD, camera input and gesture
// coordinates remain at their original resolution.
const scales = [1, 0.9, 0.8];

export function createPacing() {
  let level = 0, slow = 0, stable = 0;
  let elapsed = 0, frames = 0, late = 0, scans = 0;
  function reset() {
    elapsed = frames = late = scans = 0;
  }
  return {
    reset() { reset(); slow = stable = 0; },
    get underLoad() { return level > 0; },
    scan() { scans++; },
    sample(ms, tracking) {
      if (!tracking && level) {
        level = slow = stable = 0;
        reset();
        return { scale: 1 };
      }
      if (!(ms > 0 && ms < 250)) return null;
      elapsed += ms;
      frames++;
      if (ms > 25) late++;
      if (elapsed < 1000) return null;
      const fps = 1000 * frames / elapsed;
      const stats = { fps: Math.round(fps), scans: Math.round(1000 * scans / elapsed) };
      slow = tracking && (fps < 51 || late > frames * 0.15) ? slow + 1 : 0;
      stable = tracking && fps >= 58 && late < frames * 0.04 ? stable + 1 : 0;
      // Require multiple windows, especially before raising resolution.
      if ((slow >= 2 && level < scales.length - 1) || (stable >= 8 && level > 0)) {
        level += slow >= 2 ? 1 : -1;
        stats.scale = scales[level];
        slow = stable = 0;
      }
      reset();
      return stats;
    },
  };
}

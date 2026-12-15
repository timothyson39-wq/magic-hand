const fingers = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const straightThreshold = 0.86;
const curledThreshold = 0.76;
const stableDurationMs = 90;
const burstHoldMs = 220;
const rearmAfterCastMs = 500;
const transitionWindowMs = 650;
const aimDurationMs = 140;
const aimRadius = 0.025;
const trackingGraceMs = 230;
const resumeRadius = 0.12;
const drawTimeoutMs = 4500;
const minimumRuneLeg = 0.04;
const maximumLegDrift = 0.72;
const minimumLegEfficiency = 0.68;
const jitterCorrectionLimit = 0.008;
const minimumDenseSamples = 12;
const quietBarrier = { ready: false, cast: false };

function distance(start, end) {
  return Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z);
}

function fingerStraightness(base, knuckle, joint, tip) {
  const fingerLength = distance(base, knuckle) + distance(knuckle, joint) + distance(joint, tip);
  return distance(base, tip) / fingerLength;
}

export function classifyPose(landmarks) {
  if (!landmarks || landmarks.length !== 21) return 'missing';

  const straightness = fingers.map(finger => fingerStraightness(...finger.map(index => landmarks[index])));
  if (straightness.some(value => !Number.isFinite(value))) return 'other';

  const extended = straightness.filter(value => value >= straightThreshold).length;
  const curled = straightness.filter(value => value <= curledThreshold).length;
  if (extended >= 3 && curled === 0) return 'palm';
  if (curled >= 3 && extended === 0) return 'fist';
  if (extended === 1 && straightness[0] >= straightThreshold && curled >= 2) return 'point';
  return 'other';
}

// Aggregate counts only. No landmarks, strokes or camera images are retained.
export function createPracticeStats(target = '') {
  let attempts = 0;
  let matched = 0;
  let canceled = 0;
  return (result, spell) => {
    if (result === 'canceled') canceled++;
    if (result === 'matched' || result === 'unrecognized') {
      attempts++;
      if (result === 'matched' && (!target || target === spell)) matched++;
    }
    return { attempts, matched, canceled };
  };
}

export function createLabDetector() {
  const detectBarrier = createBarrierDetector();
  let poseSince;
  let previousPose;
  let lastFistAt = -Infinity;
  let burstUntil = -Infinity;
  let nextBurstArm = -Infinity;
  let nextBarrierArm = -Infinity;
  let runeSince;
  let aimAnchor;
  let aimSince;
  let missingSince;
  let stroke = [];

  return (pose, now, fingertip, burstEnabled = true) => {
    if (pose !== previousPose) {
      previousPose = pose;
      poseSince = now;
    }
    const stableFist = pose === 'fist' && now - poseSince >= stableDurationMs;
    if (!burstEnabled || pose === 'missing') burstUntil = -Infinity;

    if (pose === 'missing' || pose === 'palm') lastFistAt = -Infinity;
    // A hand opening into a palm can briefly look like a pointing finger.
    if (runeSince === undefined && pose === 'point' && fingertip && now - lastFistAt <= transitionWindowMs
        && (now > burstUntil || now - poseSince >= stableDurationMs)) {
      runeSince = now;
      burstUntil = -Infinity;
      lastFistAt = -Infinity;
      detectBarrier('missing', now);
    }

    if (runeSince !== undefined) {
      const hasTip = pose === 'point' && Number.isFinite(fingertip?.x) && Number.isFinite(fingertip?.y);
      if (pose === 'missing' || (pose === 'point' && !hasTip)) missingSince ??= now;
      // A partially tracked hand is not evidence that the fingertip returned near the trail.
      const recovering = missingSince !== undefined;
      const jumped = recovering && hasTip && stroke.length && screenDistance(stroke.at(-1), fingertip) > resumeRadius;
      const canceled = now - runeSince >= drawTimeoutMs || (recovering && now - missingSince >= trackingGraceMs) || jumped;
      if (canceled || stableFist) {
        const spell = canceled ? null : recognizeRune(stroke);
        const result = canceled ? 'canceled' : spell ? 'matched' : 'unrecognized';
        runeSince = undefined;
        missingSince = undefined;
        aimAnchor = undefined;
        stroke = [];
        if (stableFist) lastFistAt = now;
        nextBurstArm = now + rearmAfterCastMs;
        return { barrier: quietBarrier, stroke: null, result, spell };
      }
      if (recovering && !hasTip) {
        aimAnchor = undefined;
        return { barrier: quietBarrier, stroke, phase: 'paused' };
      }
      missingSince = undefined;

      if (hasTip) {
        if (stroke.length) {
          stroke.push(fingertip);
        } else if (!aimAnchor || screenDistance(aimAnchor, fingertip) > aimRadius) {
          aimAnchor = fingertip;
          aimSince = now;
        } else if (now - aimSince >= aimDurationMs) {
          stroke.push(fingertip);
        }
      } else if (!stroke.length) {
        aimAnchor = undefined;
      }
      return { barrier: quietBarrier, stroke, phase: stroke.length ? 'drawing' : 'aiming' };
    }

    if (stableFist) lastFistAt = now;
    if (pose === 'palm' && now - poseSince >= stableDurationMs && now <= burstUntil) {
      burstUntil = -Infinity;
      nextBarrierArm = now + rearmAfterCastMs;
      detectBarrier('missing', now);
      return { barrier: quietBarrier, stroke: null, burst: true };
    }
    const barrier = detectBarrier(now < nextBarrierArm ? 'missing' : pose, now);
    if (barrier.cast) {
      burstUntil = -Infinity;
      nextBurstArm = now + rearmAfterCastMs;
    }
    if (burstEnabled && stableFist && now >= nextBurstArm && now - poseSince >= burstHoldMs) {
      burstUntil = now + transitionWindowMs;
    }
    return { barrier, stroke: null, burstArmed: now <= burstUntil };
  };
}

function screenDistance(start, end) {
  return Math.hypot(end.x - start.x, end.y - start.y);
}

function matchesHeal(stroke, distances) {
  const bottom = stroke.reduce((low, point, i) => point.y > stroke[low].y ? i : low, 0);
  const total = distances.at(-1);
  // Ignore short downward hooks as the index finger extends or curls back in.
  let first = 0;
  let last = stroke.length - 1;
  for (let i = 1; i < bottom && distances[i] <= total * 0.18; i++) {
    if (stroke[i].y < stroke[first].y) first = i;
  }
  for (let i = last - 1; i > bottom && total - distances[i] <= total * 0.18; i--) {
    if (stroke[i].y < stroke[last].y) last = i;
  }
  const start = stroke[first];
  const end = stroke[last];
  const depth = stroke[bottom].y - Math.min(start.y, end.y);
  // On a rounded V, the lowest sample may sit to one side of the turn.
  for (let i = first + 1; i < last; i++) {
    const tip = stroke[i];
    if (stroke[bottom].y - tip.y > depth * 0.12) continue;
    const drop = tip.y - start.y;
    const rise = tip.y - end.y;
    const left = tip.x - start.x;
    const right = end.x - tip.x;
    // Require a real climb on the right so an L with a small flick stays an L.
    if (Math.min(drop, rise) < Math.max(minimumRuneLeg, depth * 0.38)) continue;
    if (end.x - start.x < depth * 0.28) continue;
    if (left < drop * 0.07 || right < rise * 0.07 || left > drop * 2 || right > rise * 2) continue;
    if (screenDistance(start, tip) < (distances[i] - distances[first]) * 0.6) continue;
    if (screenDistance(tip, end) < (distances[last] - distances[i]) * 0.6) continue;
    return true;
  }
  return false;
}

function matchesHaste(stroke, distances) {
  // A right-facing chevron has two downward legs and returns near its initial x.
  const start = stroke[0];
  const end = stroke.at(-1);
  const height = end.y - start.y;
  if (height < 0.14 || Math.abs(start.x - end.x) > height * 0.4) return false;
  for (let i = 1; i < stroke.length - 1; i++) {
    const tip = stroke[i];
    const first = tip.y - start.y;
    const second = end.y - tip.y;
    if (Math.min(first, second) < height * 0.25) continue;
    const reach = tip.x - Math.max(start.x, end.x);
    if (reach < height * 0.25 || reach > height * 1.6) continue;
    if (screenDistance(start, tip) < distances[i] * 0.8) continue;
    if (screenDistance(tip, end) < (distances.at(-1) - distances[i]) * 0.8) continue;
    return true;
  }
  return false;
}

function matchesLeap(stroke, distances) {
  const start = stroke[0];
  // A small downward hook can occur as the index finger curls into a fist.
  const peak = stroke.reduce((best, p, i) => p.y < stroke[best].y ? i : best, 0);
  const end = stroke[peak];
  const rise = start.y - end.y;
  if (rise < 0.14 || rise < distances[peak] * 0.73) return false;
  if (distances.at(-1) - distances[peak] > rise * 0.26) return false;
  const slope = (end.x - start.x) / rise;
  if (Math.abs(slope) > 0.46) return false;
  return stroke.every((point, i) => i > peak ||
    Math.abs(point.x - start.x - slope * (start.y - point.y)) <= rise * 0.21);
}

function matchesBlink(stroke, length) {
  const start = stroke[0];
  const end = stroke.at(-1);
  const width = end.x - start.x;
  // Require deliberate rightward travel with little curvature or backtracking.
  if (width < 0.16 || width < length * 0.82) return false;
  const slope = (end.y - start.y) / width;
  if (Math.abs(slope) > 0.28) return false;
  return stroke.every(point =>
    Math.abs(point.y - start.y - slope * (point.x - start.x)) <= width * 0.14);
}

function matchesBolt(stroke, distances) {
  const start = stroke[0];
  const end = stroke.at(-1);
  const height = end.y - start.y;
  if (height < 0.08) return false;
  // Try samples around both turns so rounded corners still count.
  const minWidth = Math.max(0.075, height * 0.32);
  for (let i = 1; i < stroke.length - 2; i++) {
    const top = stroke[i];
    const first = top.x - start.x;
    if (first < minWidth || Math.abs(top.y - start.y) > first * 0.45) continue;
    if (first < distances[i] * 0.68) continue;
    for (let j = i + 1; j < stroke.length - 1; j++) {
      const bottom = stroke[j];
      const last = end.x - bottom.x;
      const back = top.x - bottom.x;
      const drop = bottom.y - top.y;
      if (last < minWidth || Math.abs(end.y - bottom.y) > last * 0.45) continue;
      if (back < minWidth || drop < height * 0.6 || drop < 0.28 * back) continue;
      if (Math.min(first, back, last) < Math.max(first, back, last) * 0.36) continue;
      if (last < (distances.at(-1) - distances[j]) * 0.68) continue;
      if (Math.hypot(back, drop) < (distances[j] - distances[i]) * 0.76) continue;
      return true;
    }
  }
  return false;
}

function recognizeRune(stroke) {
  const raw = matchStroke(stroke);
  if (raw || stroke.length < minimumDenseSamples) return raw;
  // Alternating small tracking errors inflate path length on a slow stroke.
  // Only retry rejected input, preserving endpoints and substantial turns.
  const filtered = stroke.map((point, index) => {
    if (!index || index === stroke.length - 1) return point;
    const a = stroke[index - 1], b = stroke[index + 1];
    const candidate = {
      x: (a.x + 2 * point.x + b.x) / 4,
      y: (a.y + 2 * point.y + b.y) / 4,
    };
    return screenDistance(candidate, point) <= jitterCorrectionLimit ? candidate : point;
  });
  return matchStroke(filtered);
}

function matchStroke(stroke) {
  if (stroke.length < 4) return null;

  const start = stroke[0];
  const end = stroke.at(-1);
  const distances = [0];
  for (let index = 1; index < stroke.length; index++) {
    const length = screenDistance(stroke[index - 1], stroke[index]);
    distances.push(distances[index - 1] + length);
  }

  if (matchesBolt(stroke, distances)) return 'Lightning Bolt';
  if (matchesHaste(stroke, distances)) return 'Haste';
  if (matchesHeal(stroke, distances)) return 'Heal';
  const totalLength = distances.at(-1);
  if (matchesLeap(stroke, distances)) return 'Leap';
  // Reflect a peaked stroke to reuse Heal's rounded-turn and leg checks.
  if (end.x - start.x >= 0.1 && matchesHeal(stroke.map(p => ({ x: p.x, y: -p.y })), distances)) return 'Blink';
  if (stroke.length < 5) return matchesBlink(stroke, totalLength) ? 'Blink' : null;
  for (let index = 1; index < stroke.length - 1; index++) {
    const corner = stroke[index];
    const down = corner.y - start.y;
    const right = end.x - corner.x;
    if (down < minimumRuneLeg || right < minimumRuneLeg) continue;
    if (Math.abs(corner.x - start.x) > down * maximumLegDrift) continue;
    if (Math.abs(end.y - corner.y) > right * maximumLegDrift) continue;
    if (screenDistance(start, corner) < distances[index] * minimumLegEfficiency) continue;
    if (screenDistance(corner, end) < (totalLength - distances[index]) * minimumLegEfficiency) continue;
    return 'Fireball';
  }
  return matchesBlink(stroke, totalLength) ? 'Blink' : null;
}

export function createBarrierDetector() {
  let candidate;
  let candidateSince;
  let armedUntil = -Infinity;

  return (pose, now) => {
    if (pose === 'missing') {
      candidate = undefined;
      armedUntil = -Infinity;
      return { ready: false, cast: false };
    }

    if (pose !== candidate) {
      candidate = pose;
      candidateSince = now;
    }

    const stable = now - candidateSince >= stableDurationMs;
    if (stable && pose === 'palm') armedUntil = now + transitionWindowMs;
    const ready = now <= armedUntil;
    if (stable && pose === 'fist' && ready) {
      armedUntil = -Infinity;
      return { ready: false, cast: true };
    }
    return { ready, cast: false };
  };
}

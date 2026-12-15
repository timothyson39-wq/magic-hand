const fingers = [[5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]];
const straightThreshold = 0.86;
const curledThreshold = 0.76;
const stableDurationMs = 90;
const transitionWindowMs = 650;
const aimDurationMs = 140;
const aimRadius = 0.025;
const trackingGraceMs = 230;
const resumeRadius = 0.12;
const drawTimeoutMs = 4500;
const minimumRuneLeg = 0.04;
const maximumLegDrift = 0.72;
const minimumLegEfficiency = 0.68;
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

export function createLabDetector() {
  const detectBarrier = createBarrierDetector();
  let poseSince;
  let previousPose;
  let lastFistAt = -Infinity;
  let runeSince;
  let aimAnchor;
  let aimSince;
  let missingSince;
  let stroke = [];

  return (pose, now, fingertip) => {
    if (pose !== previousPose) {
      previousPose = pose;
      poseSince = now;
    }
    const stableFist = pose === 'fist' && now - poseSince >= stableDurationMs;

    if (pose === 'missing' || pose === 'palm') lastFistAt = -Infinity;
    if (runeSince === undefined && pose === 'point' && fingertip && now - lastFistAt <= transitionWindowMs) {
      runeSince = now;
      lastFistAt = -Infinity;
      detectBarrier('missing', now);
    }

    if (runeSince !== undefined) {
      if (pose === 'missing') missingSince ??= now;
      const resuming = pose !== 'missing' && missingSince !== undefined;
      const jumped = resuming && fingertip && pose === 'point' && stroke.length
        && screenDistance(stroke.at(-1), fingertip) > resumeRadius;
      const canceled = now - runeSince >= drawTimeoutMs || now - missingSince >= trackingGraceMs || jumped;
      if (canceled || stableFist) {
        const result = !canceled && stableFist
          ? (matchesRune(stroke) ? 'matched' : 'unrecognized')
          : 'canceled';
        runeSince = undefined;
        missingSince = undefined;
        aimAnchor = undefined;
        stroke = [];
        if (stableFist) lastFistAt = now;
        return { barrier: quietBarrier, stroke: null, result };
      }
      if (pose === 'missing') {
        aimAnchor = undefined;
        return { barrier: quietBarrier, stroke, phase: 'paused' };
      }
      missingSince = undefined;

      if (pose === 'point' && fingertip) {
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
    return { barrier: detectBarrier(pose, now), stroke: null };
  };
}

function screenDistance(start, end) {
  return Math.hypot(end.x - start.x, end.y - start.y);
}

function matchesRune(stroke) {
  if (stroke.length < 5) return false;

  const start = stroke[0];
  const end = stroke.at(-1);
  const distances = [0];
  for (let index = 1; index < stroke.length; index++) {
    const length = screenDistance(stroke[index - 1], stroke[index]);
    distances.push(distances[index - 1] + length);
  }

  const totalLength = distances.at(-1);
  for (let index = 1; index < stroke.length - 1; index++) {
    const corner = stroke[index];
    const down = corner.y - start.y;
    const right = end.x - corner.x;
    if (down < minimumRuneLeg || right < minimumRuneLeg) continue;
    if (Math.abs(corner.x - start.x) > down * maximumLegDrift) continue;
    if (Math.abs(end.y - corner.y) > right * maximumLegDrift) continue;
    if (screenDistance(start, corner) < distances[index] * minimumLegEfficiency) continue;
    if (screenDistance(corner, end) < (totalLength - distances[index]) * minimumLegEfficiency) continue;
    return true;
  }
  return false;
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

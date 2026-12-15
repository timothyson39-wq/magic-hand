export const arena = Object.freeze({
  halfWidth: 12,
  halfDepth: 10,
  playerRadius: 0.38,
  eyeHeight: 1.65,
  speed: 5,
  sprintMultiplier: 1.4,
  hasteMultiplier: 1.65,
  hasteDuration: 5,
  blinkDistance: 5,
  mouseSensitivity: 0.0016,
});

const pitchLimit = Math.PI / 2 - 0.06;
const maxFrameSeconds = 0.05;
const maxMouseEventPixels = 200;
const maxLookRadiansPerFrame = 0.14;
const maxLookRadiansPerSecond = 8;
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

export function blinkDestination(position, yaw, enemies, clearance) {
  const x = Math.sin(yaw);
  const z = Math.cos(yaw);
  const wallDistance = (origin, direction, halfSize) => Math.abs(direction) < 1e-8
    ? Infinity : (halfSize - arena.playerRadius - Math.sign(direction) * origin) / Math.abs(direction);
  let distance = Math.min(arena.blinkDistance,
    wallDistance(position.x, x, arena.halfWidth), wallDistance(position.z, z, arena.halfDepth));

  // Only the landing point must be clear. Walk back through overlapping
  // blocked intervals, starting with the one farthest along the aim line.
  const blocked = [];
  for (const enemy of enemies) {
    const dx = enemy.x - position.x;
    const dz = enemy.z - position.z;
    const along = dx * x + dz * z;
    const across = dx * z - dz * x;
    if (Math.abs(across) >= clearance) continue;
    const half = Math.sqrt(clearance ** 2 - across ** 2);
    blocked.push({ near: along - half, far: along + half });
  }
  for (const { near, far } of blocked.sort((a, b) => b.near - a.near)) {
    if (near < distance && distance < far) distance = near;
  }
  if (distance < 0.05) return position;
  return {
    x: clamp(position.x + x * distance, arena.halfWidth - arena.playerRadius),
    z: clamp(position.z + z * distance, arena.halfDepth - arena.playerRadius),
  };
}

export function movePlayer(position, yaw, forward, right, seconds, hasteLeft = 0, sprint = false) {
  const inputLength = Math.hypot(forward, right);
  if (!inputLength) return position;

  const dt = Math.min(seconds, maxFrameSeconds);
  const boosted = Math.min(dt, hasteLeft);
  // Add the two bonuses so sprinting under Haste stays controllable.
  const pace = sprint ? arena.sprintMultiplier : 1;
  const stride = arena.speed * (dt * pace + boosted * (arena.hasteMultiplier - 1)) / inputLength;
  const sine = Math.sin(yaw);
  const cosine = Math.cos(yaw);
  return {
    x: clamp(position.x + (right * cosine + forward * sine) * stride, arena.halfWidth - arena.playerRadius),
    z: clamp(position.z + (forward * cosine - right * sine) * stride, arena.halfDepth - arena.playerRadius),
  };
}

export function lookWithMouse(rotation, movementX, movementY) {
  return {
    yaw: rotation.yaw + movementX * arena.mouseSensitivity,
    pitch: clamp(rotation.pitch + movementY * arena.mouseSensitivity, pitchLimit),
  };
}

export function createMouseLook() {
  let pendingX = 0;
  let pendingY = 0;
  let skipNext = false;

  return {
    reset(skipFirstMovement = false) {
      pendingX = 0;
      pendingY = 0;
      skipNext = skipFirstMovement;
    },
    queue(dx, dy) {
      const distance = Math.hypot(dx, dy);
      if (!distance || !Number.isFinite(distance)) return;
      if (skipNext) {
        skipNext = false;
        return;
      }
      if (distance > maxMouseEventPixels) return;
      pendingX += dx;
      pendingY += dy;
    },
    apply(rotation, seconds) {
      const dx = pendingX;
      const dy = pendingY;
      pendingX = 0;
      pendingY = 0;
      const distance = Math.hypot(dx, dy);
      if (!distance || seconds <= 0) return rotation;

      const angleLimit = Math.min(maxLookRadiansPerFrame, seconds * maxLookRadiansPerSecond);
      const scale = Math.min(1, angleLimit / (arena.mouseSensitivity * distance));
      return lookWithMouse(rotation, dx * scale, dy * scale);
    },
  };
}

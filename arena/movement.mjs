export const arena = Object.freeze({
  halfWidth: 12,
  halfDepth: 10,
  playerRadius: 0.38,
  eyeHeight: 1.65,
  speed: 5,
  sprintMultiplier: 1.4,
  hasteMultiplier: 1.65,
  hasteDuration: 5,
  gravity: 20,
  jumpHeight: 1.1,
  leapHeight: 2.2,
  airAcceleration: 4,
  blinkDistance: 5,
  mouseSensitivity: 0.0016,
});

const pitchLimit = Math.PI / 2 - 0.06;
const maxFrameSeconds = 0.05;
const maxCatchUpSteps = 3;

// Preserve elapsed play time on slower laptops without replaying a tab suspension.
export function simulationFrame(milliseconds) {
  const seconds = Number.isFinite(milliseconds)
    ? Math.max(0, Math.min(milliseconds / 1000, maxFrameSeconds * maxCatchUpSteps)) : 0;
  const steps = Math.min(maxCatchUpSteps, Math.ceil(seconds / maxFrameSeconds));
  return { seconds, steps, dt: steps ? Math.min(maxFrameSeconds, seconds / steps) : 0 };
}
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

function groundVelocity({ yaw, forward, right, sprint, hasteLeft = 0 }, dt) {
  const inputLength = Math.hypot(forward, right);
  if (!inputLength) return { vx: 0, vz: 0 };
  const boosted = dt ? Math.min(dt, hasteLeft) / dt : Number(hasteLeft > 0);
  // Add the two bonuses so sprinting under Haste stays controllable.
  const pace = sprint ? arena.sprintMultiplier : 1;
  const speed = arena.speed * (pace + boosted * (arena.hasteMultiplier - 1)) / inputLength;
  const sine = Math.sin(yaw);
  const cosine = Math.cos(yaw);
  return {
    vx: (right * cosine + forward * sine) * speed,
    vz: (forward * cosine - right * sine) * speed,
  };
}

function travel(position, { vx, vz }, dt) {
  return {
    x: clamp(position.x + vx * dt, arena.halfWidth - arena.playerRadius),
    z: clamp(position.z + vz * dt, arena.halfDepth - arena.playerRadius),
  };
}

export function movePlayer(position, yaw, forward, right, seconds, hasteLeft = 0, sprint = false) {
  if (!forward && !right) return position;
  const dt = Math.min(seconds, maxFrameSeconds);
  return travel(position, groundVelocity({ yaw, forward, right, hasteLeft, sprint }, dt), dt);
}

export function takeOff(position, input, height = arena.jumpHeight) {
  if (position.vy !== undefined) return position;
  return {
    ...position, ...groundVelocity(input, 0), height: 0,
    vy: Math.sqrt(2 * arena.gravity * height),
  };
}

export function launchLeap(position, input) {
  if (position.leapUsed) return position;
  const launch = position.vy === undefined
    ? takeOff(position, input, arena.leapHeight)
    : { ...position, vy: Math.sqrt(2 * arena.gravity * arena.leapHeight) };
  return { ...launch, leapUsed: true };
}

export function advancePlayer(position, input, seconds) {
  const dt = Math.min(seconds, maxFrameSeconds);
  if (position.vy === undefined) {
    return movePlayer(position, input.yaw, input.forward, input.right, dt, input.hasteLeft, input.sprint);
  }
  // Air steering approaches the requested velocity gradually. Releasing keys preserves momentum.
  let { vx, vz, vy } = position;
  if (input.forward || input.right) {
    const desired = groundVelocity(input, dt);
    const dx = desired.vx - vx;
    const dz = desired.vz - vz;
    const delta = Math.hypot(dx, dz);
    if (delta > 0) {
      const fraction = Math.min(1, arena.airAcceleration * dt / delta);
      vx += dx * fraction;
      vz += dz * fraction;
    }
  }
  const next = travel(position, { vx, vz }, dt);
  const height = position.height + vy * dt - arena.gravity * dt * dt / 2;
  if (height <= 0 && vy <= 0) return next;
  if (Math.abs(next.x) >= arena.halfWidth - arena.playerRadius) vx = 0;
  if (Math.abs(next.z) >= arena.halfDepth - arena.playerRadius) vz = 0;
  return { ...next, height, vx, vz, vy: vy - arena.gravity * dt, leapUsed: Boolean(position.leapUsed) };
}

export function eyeLevel(position) {
  return arena.eyeHeight + (position.height ?? 0);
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
  let sensitivity = 1;

  return {
    setSensitivity(percent) {
      const safe = Number.isFinite(percent) ? Math.min(150, Math.max(50, percent)) : 100;
      sensitivity = safe / 100;
      pendingX = pendingY = 0;
      return safe;
    },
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
      // Apply tuning before the safety cap, so faster settings cannot reintroduce snaps.
      const scale = Math.min(sensitivity, angleLimit / (arena.mouseSensitivity * distance));
      return lookWithMouse(rotation, dx * scale, dy * scale);
    },
  };
}

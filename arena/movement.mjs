export const arena = Object.freeze({
  halfWidth: 12,
  halfDepth: 10,
  playerRadius: 0.38,
  eyeHeight: 1.65,
  speed: 5,
  mouseSensitivity: 0.0024,
});

const pitchLimit = Math.PI / 2 - 0.06;
const maxFrameSeconds = 0.05;
const clamp = (value, limit) => Math.max(-limit, Math.min(limit, value));

export function movePlayer(position, yaw, forward, right, seconds) {
  const inputLength = Math.hypot(forward, right);
  if (!inputLength) return position;

  const stride = arena.speed * Math.min(seconds, maxFrameSeconds) / inputLength;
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

import { classifyPose, createLabDetector } from './gesture.mjs';
import { createHandCamera } from './hand-camera.mjs';
import { createRuneTrail } from './rune-trail.mjs';

const video = document.querySelector('video');
const drawTrail = createRuneTrail(document.querySelector('canvas'), video);
const placeholder = document.querySelector('#camera-placeholder');
const startButton = document.querySelector('#start');
const stopButton = document.querySelector('#stop');
const status = document.querySelector('#status');
const feedback = document.querySelector('#feedback');
const runeStatus = document.querySelector('#rune-status');
const castRuneButton = document.querySelector('#cast-rune');
const poseLabels = { missing: 'Looking for a hand', palm: 'Open palm detected', fist: 'Fist detected', point: 'Index finger detected. Start from a fist to draw.', other: 'Hand detected' };
const runePhaseLabels = { aiming: 'Hold your fingertip still at the start', drawing: 'Drawing Fireball rune', paused: 'Tracking paused. Return to the end of the stroke.' };

let detect = createLabDetector();
let casts = 0;

function showStatus(message) {
  if (status.textContent !== message) status.textContent = message;
}

const handCamera = createHandCamera(video, {
  onStatus(state, message) {
    placeholder.hidden = state === 'loading' || state === 'ready';
    startButton.disabled = state !== 'off';
    stopButton.disabled = state === 'off';
    if (state === 'off') drawTrail(null);
    showStatus(message);
  },
  onFrame(result, now) {
    const pose = classifyPose(result.worldLandmarks[0]);
    const tip = result.landmarks[0]?.[8];
    const { barrier, stroke, phase, result: rune } = detect(pose, now, tip && { x: 1 - tip.x, y: tip.y });
    drawTrail(stroke);
    showStatus(phase ? runePhaseLabels[phase] : barrier.ready ? 'Barrier ready' : poseLabels[pose]);
    if (barrier.cast) feedback.textContent = 'Barrier cast! Total: ' + ++casts;
    if (rune) reportRune(rune);
  },
});

function startCamera() {
  detect = createLabDetector();
  casts = 0;
  feedback.textContent = 'Barrier casts: 0';
  castRuneButton.disabled = true;
  runeStatus.textContent = 'Rune slot empty';
  handCamera.start();
}

function reportRune(result) {
  if (result === 'matched') {
    runeStatus.textContent = castRuneButton.disabled ? 'Fireball stored' : 'Rune slot full. Fireball is still stored.';
    castRuneButton.disabled = false;
  } else {
    const slot = castRuneButton.disabled ? 'Slot empty.' : 'Fireball is still stored.';
    runeStatus.textContent = (result === 'canceled' ? 'Drawing canceled. ' : 'Rune not recognized. ') + slot;
  }
}

castRuneButton.addEventListener('click', () => {
  castRuneButton.disabled = true;
  runeStatus.textContent = 'Fireball cast. Rune slot empty.';
});
startButton.addEventListener('click', startCamera);
stopButton.addEventListener('click', () => handCamera.stop());

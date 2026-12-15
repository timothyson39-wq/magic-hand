import { classifyPose, createLabDetector, createPracticeStats } from './gesture.mjs';
import { createRun, cycleSlot, spellKey, storeSpell } from '../arena/survival.mjs';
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
const runePhaseLabels = { aiming: 'Hold your fingertip still at the start', drawing: 'Drawing rune', paused: 'Tracking paused. Return to the end of the stroke.' };

let detect = createLabDetector();
let casts = 0;
let bursts = 0;
let practice = createRun();
let tally = createPracticeStats();
let since, frames = 0, processing = 0;
const markers = document.querySelector('#markers');
const timing = document.querySelector('#performance');
const slots = document.querySelector('#slots');
const target = document.querySelector('#target');
const results = document.querySelector('#results');
const buttons = practice.slots.map((_, index) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.addEventListener('click', () => select(index));
  slots.append(button);
  return button;
});

function select(index) {
  practice.selected = index;
  buttons.forEach((button, i) => {
    const name = practice.slots[i] || 'Empty';
    const number = document.createElement('span');
    number.textContent = i + 1;
    button.replaceChildren(number, name === 'Lightning Bolt' ? 'Bolt' : name);
    button.setAttribute('aria-label', 'Slot ' + (i + 1) + ' ' + name);
    button.setAttribute('aria-pressed', String(i === index));
  });
  castRuneButton.disabled = !practice.slots[index];
}

function reportStats(result, spell) {
  const { attempts, matched, canceled } = tally(result, spell);
  results.textContent = matched + ' / ' + attempts + (target.value ? ' on target' : ' recognized') + ' · ' + canceled + ' canceled';
}

function updateFeedback() {
  feedback.textContent = 'Barrier casts: ' + casts + ' · Arcane Bursts: ' + bursts;
}

function showStatus(message) {
  if (status.textContent !== message) status.textContent = message;
}

const handCamera = createHandCamera(video, {
  onStatus(state, message) {
    placeholder.hidden = state === 'loading' || state === 'ready';
    startButton.disabled = state !== 'off';
    stopButton.disabled = state === 'off';
    if (state === 'off') {
      drawTrail(null);
      timing.textContent = 'Tracking paused';
    }
    showStatus(message);
  },
  onFrame(result, now) {
    const pose = classifyPose(result.worldLandmarks[0]);
    const tip = result.landmarks[0]?.[8];
    const { barrier, stroke, phase, result: rune, spell, burst, burstArmed } = detect(pose, now, tip && { x: 1 - tip.x, y: tip.y });
    drawTrail(stroke, markers.checked ? result.landmarks[0] : null, phase, tip);
    since ??= now;
    frames++;
    processing += Math.max(0, performance.now() - now);
    if (now - since >= 1000) {
      timing.textContent = Math.round(frames * 1000 / (now - since)) + ' tracked FPS · '
        + Math.round(processing / frames) + ' ms average frame delay';
      frames = processing = 0;
      since = now;
    }
    showStatus(phase ? runePhaseLabels[phase] : burstArmed ? 'Open palm for Arcane Burst' : barrier.ready ? 'Barrier ready' : poseLabels[pose]);
    if (burst) bursts++;
    if (barrier.cast) casts++;
    if (burst || barrier.cast) updateFeedback();
    if (rune) reportRune(rune, spell);
  },
});

function resetPractice() {
  detect = createLabDetector();
  casts = bursts = frames = processing = 0;
  since = undefined;
  practice = createRun();
  select(0);
  updateFeedback();
  tally = createPracticeStats(target.value);
  reportStats();
  drawTrail(null);
  runeStatus.textContent = 'Five empty slots';
}

function reportRune(result, spell) {
  reportStats(result, spell);
  if (result === 'matched') {
    const index = practice.slots.indexOf(null);
    practice = storeSpell(practice, spell);
    runeStatus.textContent = spell + (index < 0 ? ' recognized · slots full' : ' stored in slot ' + (index + 1));
    select(practice.selected);
  } else {
    runeStatus.textContent = result === 'canceled' ? 'Drawing canceled' : 'Rune not recognized';
  }
}

castRuneButton.addEventListener('click', () => {
  runeStatus.textContent = practice.slots[practice.selected] + ' cast';
  practice.slots[practice.selected] = null;
  select(practice.selected);
});
slots.addEventListener('wheel', event => {
  if (event.ctrlKey || !event.deltaY) return;
  event.preventDefault();
  select(cycleSlot(practice, event.deltaY).selected);
}, { passive: false });
window.addEventListener('keydown', event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target === target) return;
  const index = spellKey(event);
  if (typeof index === 'number') select(index);
});
target.addEventListener('change', () => {
  tally = createPracticeStats(target.value);
  reportStats();
});
document.querySelector('#reset').addEventListener('click', resetPractice);
resetPractice();
startButton.addEventListener('click', () => {
  resetPractice();
  handCamera.start();
});
stopButton.addEventListener('click', () => handCamera.stop());

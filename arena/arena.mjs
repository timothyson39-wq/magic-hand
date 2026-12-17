import { createMagic } from './magic.mjs';
import { createPacing } from './pacing.mjs';
import { combatSounds, createSound } from './sound.mjs';
import { buildField } from './field.mjs';
import { advancePlayer, arena, createMouseLook, eyeLevel, simulationFrame, takeOff } from './movement.mjs';
import { advanceEncounter, attackWarnings, barrierFeedback, burstPreview, castBarrier, castBurst, duel, moveAroundEnemies } from './swordsman.mjs';
import { createEnemyView } from './swordsman-model.mjs';
import { createHandCamera } from '../hand-camera.mjs';
import { classifyPose, createLabDetector } from '../gesture.mjs';
import { createRuneTrail } from '../rune-trail.mjs';
import { advanceFireballs, advanceLightning, castFireball, castLightning, lightningPreview, spellImpacts } from './fireball.mjs';
import {
  practiceEnemies, spawnPracticeEnemy, maxEnemiesPerWave,
  collectCoins, createRun, pickupHint, pickupNotice, preparationPrompt, recordCombatTime, spawnPreview, startNextWave,
  blinkPreview, castBlink, castLeap, cycleSlot, healPreview, spellKey, spendSelectedSpell, storeSpell,
} from './survival.mjs';
import { arenaAccount, completedRun, restartAction, runSummary, saveCompletedRun } from './run-history.mjs';

const pacing = createPacing();
const statsLabel = document.querySelector('#frame-stats');
const showStats = document.querySelector('#show-stats');
function hide(element, hidden) {
  if (element.hidden !== hidden) element.hidden = hidden;
}
const canvas = document.querySelector('#arena');
const reducedEffects = document.querySelector('#reduce-effects');
const motionPreference = window.matchMedia?.('(prefers-reduced-motion: reduce)');
reducedEffects.checked = Boolean(motionPreference?.matches);
let effectsOverride = false;
reducedEffects.addEventListener('change', () => { effectsOverride = true; });
motionPreference?.addEventListener?.('change', event => {
  if (!effectsOverride) reducedEffects.checked = event.matches;
});
const enter = document.querySelector('#enter');
const entry = document.querySelector('#entry');
const status = document.querySelector('#status');
const saveStatus = document.querySelector('#save-status');
const retrySave = document.querySelector('#retry-save');
const accountLink = document.querySelector('#account-link');
const controls = document.querySelector('#controls');
const reticle = document.querySelector('#reticle');
const warnings = document.querySelector('#warnings');
const damage = document.querySelector('#damage');
let damageLeft = 0;
const hitCueDuration = 0.32;

function renderWarnings(seconds, tookDamage) {
  const cues = attackWarnings(run, position, rotation.yaw);
  while (warnings.childElementCount < cues.length) warnings.append(document.createElement('i'));
  for (let index = 0; index < warnings.childElementCount; index++) {
    const marker = warnings.children[index];
    const cue = cues[index];
    hide(marker, !cue);
    if (!cue) continue;
    if (marker.dataset.kind !== cue.kind) marker.dataset.kind = cue.kind;
    marker.style.transform = 'rotate(' + cue.bearing + 'rad) translateY(-12vmin)';
    marker.style.setProperty('--fill', Math.round(cue.progress * 100) + '%');
  }
  damageLeft = tookDamage ? hitCueDuration : Math.max(0, damageLeft - seconds);
  hide(damage, !damageLeft || !run.health);
  if (!damage.hidden) damage.style.opacity = damageLeft / hitCueDuration;
}
const health = document.querySelector('#health');
const hasteStatus = document.querySelector('#haste');
const hasteEdges = document.querySelector('#haste-edges');
const hud = document.querySelector('#hud');
const runScore = document.querySelector('#run-score');
let recentCoins = null;
const wavePrompt = document.querySelector('#wave-prompt');
const coinHint = document.querySelector('#coin-hint');
const shield = document.querySelector('#shield');
const blinkFlash = document.querySelector('#blink-flash');
const barrierStatus = document.querySelector('#barrier');
const burstIcon = document.querySelector('#burst');
const burstTime = document.querySelector('#burst-time');
const burstRing = document.querySelector('#burst-ring');
const burstResult = document.querySelector('#burst-result');
const runeStatus = document.querySelector('#rune');
const cameraButton = document.querySelector('#camera-toggle');
const sound = createSound(window.AudioContext);
const soundButton = document.querySelector('#sound-toggle');
soundButton.hidden = !window.AudioContext;
soundButton.addEventListener('click', async () => {
  soundButton.disabled = true;
  const enabled = await sound.toggle();
  soundButton.setAttribute('aria-pressed', String(enabled));
  soundButton.textContent = enabled ? 'Sound on' : 'Sound off';
  soundButton.disabled = false;
  if (enabled) sound.play('stored');
});
const cameraStatus = document.querySelector('#camera-status');
const handPreview = document.querySelector('#hand-preview');
const handView = document.querySelector('#hand-view');
const drawTrail = createRuneTrail(document.querySelector('#rune-trail'), handPreview, 320);
const lookHint = document.querySelector('#look-hint');
const exitHint = document.querySelector('#exit-hint');
const practice = new URLSearchParams(window.location.search).get('mode') === 'practice';
let enemyIndex = 0;
const spawnInfo = document.querySelector('#spawn-info');
const modeLink = document.querySelector('#mode-link');
if (practice) {
  document.title = 'Magic Hand | Test Grounds';
  document.querySelector('#title').textContent = 'Test Grounds';
  document.querySelector('#enemy-guide').hidden = true;
  modeLink.href = './';
  modeLink.textContent = 'Back to survival';
  enter.textContent = 'Enter Test Grounds';
  cameraStatus.textContent = 'Optional webcam for drawing runes, Barrier and Arcane Burst. Frames stay on this device.';
}
const readyText = practice
  ? 'Start empty. Press P to choose an enemy and right-click to spawn it. Draw a rune or cycle spells with F. E casts. R clears the room and resets health to 50. Scores are off.'
  : 'Use WASD to dodge when the Swordsman raises its sword. Press Esc to pause.';
const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft', 'ShiftRight']);
const pressed = new Set();
const releaseKeys = () => pressed.clear();
const mouseLook = createMouseLook();
const sensitivity = document.querySelector('#sensitivity');
const sensitivityValue = document.querySelector('#sensitivity-value');
function setLookSpeed(percent) {
  const applied = mouseLook.setSensitivity(percent);
  sensitivity.value = String(applied);
  sensitivityValue.textContent = applied + '%';
  sensitivity.setAttribute('aria-valuetext', applied + ' percent');
}
sensitivity.addEventListener('input', () => setLookSpeed(Number(sensitivity.value)));
document.querySelector('#sensitivity-reset').addEventListener('click', () => setLookSpeed(100));
setLookSpeed(100);
let position = { x: 0, z: -5 };
let rotation = { yaw: 0, pitch: 0 };
let run = createRun({ practice });
let magic;
let impacts;
let account;
let runId;
let pendingRun;
let saveState = 'idle';
const discard = document.querySelector('#discard');
const slotBar = document.querySelector('#slots');
const runeSymbols = Object.freeze({
  Fireball: 'L', Heal: 'V', Blink: '→', 'Lightning Bolt': 'Z', Haste: '>', Leap: '∧',
});
const practiceSpells = Object.keys(runeSymbols);
const slotViews = run.slots.map((_, index) => {
  const item = document.createElement('li');
  const number = document.createElement('kbd');
  number.textContent = index + 1;
  const label = document.createElement('span');
  const symbol = document.createElement('b');
  symbol.setAttribute('aria-hidden', 'true');
  item.append(number, symbol, label);
  slotBar.append(item);
  return { item, label, symbol };
});

function updateHealth() {
  const gain = healPreview(run);
  const preview = gain === null ? '' : gain ? ' · Heal +' + gain : ' · Full';
  const low = run.health <= duel.health / 4;
  const label = 'Health ' + run.health + ' / ' + duel.health + preview + (low ? ' · Low' : '');
  if (health.textContent !== label) health.textContent = label;
  health.dataset.level = low ? 'low' : 'normal';
  health.style.setProperty('--hp', 100 * run.health / duel.health + '%');
  health.style.setProperty('--potential', 100 * (run.health + (gain ?? 0)) / duel.health + '%');
}

function updateSlots() {
  updateHealth();
  const next = run.slots.indexOf(null);
  slotBar.dataset.full = String(next < 0);
  slotViews.forEach(({ item, label, symbol }, index) => {
    const spell = run.slots[index];
    const bolt = spell === 'Lightning Bolt';
    label.textContent = bolt ? 'Bolt' : spell || 'Empty';
    symbol.textContent = runeSymbols[spell] ?? (index === next ? '+' : '');
    item.dataset.next = String(index === next);
    item.setAttribute('aria-label', 'Slot ' + (index + 1) + ', ' + (spell || 'empty')
      + (index === next ? ', next rune goes here' : ''));
    item.classList.toggle('lightning', bolt);
    item.classList.toggle('filled', Boolean(run.slots[index]));
    item.classList.toggle('heal', run.slots[index] === 'Heal');
    item.classList.toggle('blink', run.slots[index] === 'Blink');
    item.classList.toggle('haste', run.slots[index] === 'Haste');
    item.classList.toggle('leap', run.slots[index] === 'Leap');
    item.setAttribute('aria-current', String(index === run.selected));
  });
}
updateSlots();
let dragMode = false;
let dragPointer;
const dragThreshold = 5;
function releaseDrag() {
  const pointer = dragPointer;
  dragPointer = undefined;
  if (pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id);
}
const isLocked = () => document.pointerLockElement === canvas;
let paused = false;
const isPlaying = () => !paused && !document.hidden && run.health > 0 && (isLocked() || dragMode);
const cameraInstructions = 'Enable the webcam for spells. Camera frames stay on this device.';
const runePhaseLabels = {
  aiming: 'Hold still to start the rune',
  drawing: Object.entries(runeSymbols).map(([name, symbol]) =>
    symbol + ' ' + (name === 'Lightning Bolt' ? 'Bolt' : name)).join(' · '),
  paused: 'Tracking paused · return to the trail',
};
let webcamState = 'off';
let barrierReady = false;
let burstArmed = false;
let handVisible = false;
let detectGesture = createLabDetector();
let runePhase;
let runeNotice = '';
let noticeLeft = 0;
const noticeSeconds = 2;
function notifyRune(message) {
  runeNotice = message;
  noticeLeft = message ? noticeSeconds : 0;
}
const handCamera = createHandCamera(handPreview, {
  shouldTrack: isPlaying,
  conserveWhenIdle: () => pacing.underLoad,
  onStatus(state, message, mode) {
    const lostCamera = state === 'off' && webcamState === 'ready' && isPlaying();
    webcamState = state;
    cameraButton.textContent = state === 'off' ? 'Enable webcam' : 'Disable webcam';
    cameraStatus.textContent = mode === 'fallback' ? 'Webcam ready · compatibility mode (15 FPS tracking).'
      : state === 'ready' ? 'Webcam ready for gestures and runes.'
      : message === 'Camera off' && !practice ? cameraInstructions : message;
    if (lostCamera) pauseRun();
    else if (state === 'off') resetGesture();
    updateBarrierHud();
  },
  onFrame(result, now) {
    if (!isPlaying()) return;
    pacing.scan();
    const pose = classifyPose(result.worldLandmarks[0]);
    const tip = result.landmarks[0]?.[8];
    const gesture = detectGesture(pose, now, tip && { x: 1 - tip.x, y: tip.y },
      run.phase === 'combat' && run.burstLeft === 0);
    handVisible = pose !== 'missing';
    barrierReady = gesture.barrier.ready;
    burstArmed = Boolean(gesture.burstArmed);
    if (gesture.burst) {
      const previous = run;
      run = castBurst(run, position);
      if (run !== previous) { sound.play('burst'); magic.cast('Burst'); }
    }
    if (gesture.barrier.cast) { run = castBarrier(run); magic.cast('Barrier'); }
    runePhase = gesture.phase;
    drawTrail(gesture.stroke, null, gesture.phase, tip);
    if (gesture.result === 'matched') {
      const index = run.slots.indexOf(null);
      run = storeSpell(run, gesture.spell);
      if (index >= 0) sound.play('stored');
      notifyRune(index < 0 ? gesture.spell + ' recognized · slots full' : gesture.spell + ' stored in slot ' + (index + 1));
      updateSlots();
    } else if (gesture.result) {
      notifyRune(gesture.result === 'canceled' ? 'Rune canceled' : 'Rune not recognized');
    }
  },
});

function resetGesture() {
  handCamera.discardPending();
  detectGesture = createLabDetector();
  barrierReady = false;
  burstArmed = false;
  handVisible = false;
  runePhase = undefined;
  drawTrail(null);
}

function updateBurstHud(preview) {
  const showResult = preview !== null || (run.burst && duel.burstCooldown - run.burstLeft < 1.4);
  hide(burstResult, !showResult);
  if (preview !== null) {
    const message = 'Arcane Burst · ' + preview + ' in range';
    if (burstResult.textContent !== message) burstResult.textContent = message;
  } else if (showResult) {
    const hits = run.burst.hits;
    const message = hits === 0 ? 'Arcane Burst · No enemies in range'
      : 'Arcane Burst · ' + hits + (hits === 1 ? ' enemy hit' : ' enemies hit');
    if (burstResult.textContent !== message) burstResult.textContent = message;
  }
  const state = run.burstLeft > 0 ? 'cooling' : webcamState !== 'ready' || run.phase !== 'combat'
    ? 'inactive' : burstArmed ? 'armed' : 'ready';
  const label = state === 'cooling' ? (Math.ceil(run.burstLeft * 10) / 10).toFixed(1) + 's'
    : state === 'inactive' ? 'Burst' : state === 'armed' ? 'Open' : 'Ready';
  if (burstIcon.dataset.state !== state) burstIcon.dataset.state = state;
  if (burstTime.textContent !== label) burstTime.textContent = label;
  const offset = String(Math.round(100 * run.burstLeft / duel.burstCooldown));
  if (burstRing.getAttribute('stroke-dashoffset') !== offset) burstRing.setAttribute('stroke-dashoffset', offset);
}

function updateBarrierHud() {
  const playing = isPlaying();
  if (playing) updateBurstHud(burstPreview(run, position, burstArmed));
  const feedback = barrierFeedback(run);
  hide(shield, !playing || run.barrierLeft <= 0);
  if (!shield.hidden) barrierStatus.style.setProperty('--remaining', 100 * run.barrierLeft / duel.barrierSeconds + '%');
  barrierStatus.classList.toggle('active', !shield.hidden);
  hide(handView, !playing || webcamState !== 'ready');
  const cameraHint = webcamState === 'off' ? 'Webcam off · Press Esc to enable gestures'
    : webcamState === 'loading' ? 'Loading hand tracking…'
    : webcamState === 'permission' ? 'Waiting for webcam permission…' : '';
  hide(barrierStatus, !playing || (Boolean(runePhase) && !feedback));
  hide(runeStatus, !playing || (!runePhase && !runeNotice));
  const message = feedback || cameraHint || (
    burstArmed && run.burstLeft === 0 && run.phase === 'combat' ? 'Open your palm for Arcane Burst'
    : barrierReady ? 'Barrier ready · close your fist'
    : handVisible ? 'Open your palm to ready Barrier'
    : 'Show one hand to the camera');
  if (barrierStatus.textContent !== message) barrierStatus.textContent = message;
  const runeMessage = runePhase && slotBar.dataset.full === 'true'
    ? 'All slots full · Finish this gesture, then cast a spell'
    : runePhaseLabels[runePhase] || runeNotice;
  if (runeStatus.textContent !== runeMessage) runeStatus.textContent = runeMessage;
}

function movementInput() {
  return {
    yaw: rotation.yaw,
    forward: Number(pressed.has('KeyW')) - Number(pressed.has('KeyS')),
    right: Number(pressed.has('KeyD')) - Number(pressed.has('KeyA')),
    sprint: pressed.has('ShiftLeft') || pressed.has('ShiftRight'),
    hasteLeft: run.hasteLeft,
  };
}

function fireStoredSpell() {
  if (!isPlaying() || runePhase) return;
  const selected = run.selected;
  const spell = run.slots[selected];
  if (!spell) return notifyRune('Slot ' + (selected + 1) + ' is empty');
  if (run.phase === 'prepare' && (spell === 'Lightning Bolt' || spell === 'Fireball')) {
    return notifyRune(spell + ' kept · Press N to start combat');
  }
  releaseSelectedSpell();
  if (!run.slots[selected]) {
    magic.cast(spell);
    sound.play(spell === 'Heal' ? 'heal' : 'cast');
  }
}

function releaseSelectedSpell() {
  if (run.slots[run.selected] === 'Leap') {
    const next = castLeap(run, position, movementInput());
    notifyRune(next.run === run ? 'Leap kept · Land first' : position.vy === undefined ? 'Leap cast' : 'Double jump');
    run = next.run;
    position = next.position;
    updateSlots();
    return;
  }
  if (run.slots[run.selected] === 'Haste') {
    const next = spendSelectedSpell(run);
    notifyRune(next === run ? 'Already fast · Haste kept' : 'Haste cast');
    run = next;
    updateSlots();
    return;
  }
  if (run.slots[run.selected] === 'Blink') {
    const next = castBlink(run, position, rotation.yaw);
    if (next.run === run) {
      notifyRune('Path blocked · Blink kept');
      return;
    }
    run = next.run;
    position = next.position;
    updateSlots();
    notifyRune('Blink cast');
    if (!reducedEffects.checked) {
      blinkFlash.animate([{ opacity: 1 }, { opacity: 0 }], 240);
      canvas.animate([{ transform: 'scale(1.07)' }, { transform: 'scale(1)' }],
        { duration: 180, easing: 'ease-out' });
    }
    return;
  }
  if (run.slots[run.selected] === 'Heal') {
    const before = run.health;
    run = spendSelectedSpell(run);
    notifyRune(run.health === before ? 'Full health · Heal kept' : 'Heal +' + (run.health - before) + ' HP');
    updateSlots();
    return;
  }
  if (run.phase !== 'combat') return;
  if (run.slots[run.selected] === 'Lightning Bolt') {
    const strike = castLightning(run, position, rotation);
    const hits = spellImpacts(run, strike.run);
    impacts.show(hits, 'bolt');
    run = strike.run;
    magic.flash(position, rotation, strike.end);
    notifyRune(hits.length ? 'Lightning Bolt · ' + hits[0].lost + ' damage' : practice ? 'Lightning Bolt cast' : 'Lightning Bolt missed');
    updateSlots();
    updateRunHud();
    return;
  }
  const next = castFireball(run, position, rotation);
  if (next === run) return;
  run = next;
  updateSlots();
  notifyRune('Fireball cast');
}

function updateRunHud() {
  const count = runePhase ? null : lightningPreview(run, position, rotation);
  const chainHint = count ? '⚡ ×' + count : '';
  if (reticle.dataset.chain !== chainHint) reticle.dataset.chain = chainHint;
  hide(hasteStatus, run.hasteLeft <= 0 || !isPlaying());
  hide(hasteEdges, hasteStatus.hidden);
  if (!hasteStatus.hidden) {
    const motion = reducedEffects.checked ? 'off' : 'on';
    if (hasteEdges.dataset.motion !== motion) hasteEdges.dataset.motion = motion;
    hasteEdges.style.opacity = Math.min(1, run.hasteLeft / 0.45);
    const hasteText = 'Haste · ' + (Math.ceil(run.hasteLeft * 10) / 10).toFixed(1) + 's';
    if (hasteStatus.textContent !== hasteText) hasteStatus.textContent = hasteText;
  }
  const bonus = recentCoins ? ' (+' + recentCoins.points + ')' : '';
  if (practice) {
    const label = 'P · ' + practiceEnemies[enemyIndex].name + ' · ' + run.enemies.length + '/' + maxEnemiesPerWave + ' · Right-click';
    if (spawnInfo.textContent !== label) spawnInfo.textContent = label;
    hide(spawnInfo, false);
  }
  const score = practice ? 'Test Grounds · F cycle · E cast · R reset'
    : 'Wave ' + run.wave + ' · Score ' + run.score + bonus + ' · Enemies left ' + run.enemies.length;
  if (runScore.dataset.pickup !== String(Boolean(recentCoins))) runScore.dataset.pickup = String(Boolean(recentCoins));
  if (runScore.textContent !== score) runScore.textContent = score;
  hide(wavePrompt, run.phase !== 'prepare');
  const hint = pickupHint(run, position, rotation.yaw);
  hide(coinHint, !hint);
  if (coinHint.textContent !== hint) coinHint.textContent = hint;
  if (wavePrompt.hidden) return;
  const prompt = preparationPrompt(run);
  if (wavePrompt.textContent !== prompt) wavePrompt.textContent = prompt;
}

function finishEncounter(message) {
  if (isLocked()) document.exitPointerLock();
  releaseDrag();
  dragMode = false;
  status.textContent = message;
  modeLink.hidden = false;
  enter.textContent = practice ? 'Restart practice' : 'Restart arena';
  updateControls();
  if (account?.signedIn) {
    pendingRun = completedRun(runId, run);
    saveResult();
  }
}

async function saveResult() {
  if (!pendingRun || saveState === 'saving') return;
  saveState = 'saving';
  discard.hidden = true;
  modeLink.hidden = true;
  enter.disabled = true;
  retrySave.hidden = true;
  saveStatus.hidden = false;
  saveStatus.textContent = 'Saving run…';

  let outcome;
  try {
    outcome = await saveCompletedRun(pendingRun, account.csrf);
  } catch {
    outcome = 'retry';
  }

  saveState = outcome;
  if (outcome === 'saved') {
    saveStatus.textContent = 'Run saved to your private history.';
    pendingRun = undefined;
  } else if (outcome === 'signed-out') {
    saveStatus.textContent = 'Your session changed. Sign in again before starting another saved run.';
    account = { signedIn: false };
    updateAccountLink();
  } else {
    saveStatus.textContent = 'Save unconfirmed. Retry with the same run ID or start over without saving.';
    retrySave.hidden = false;
    discard.hidden = false;
  }
  enter.disabled = restartAction(saveState) !== 'restart';
  modeLink.hidden = enter.disabled;
  if (outcome === 'retry') retrySave.focus();
}

function updateAccountLink() {
  accountLink.hidden = !account;
  accountLink.href = account?.signedIn ? '/history' : '/login';
  accountLink.textContent = account?.signedIn ? 'Private run history' : 'Sign in to save runs';
}


function createSpawnGuide(B, scene) {
  const markers = [];
  const label = document.querySelector('#spawn-guide');
  const surface = new B.StandardMaterial('spawn guide', scene);
  surface.disableLighting = true;
  surface.emissiveColor = B.Color3.FromHexString('#ffcc77');
  surface.alpha = 0.85;
  return () => {
    const preview = isPlaying() ? spawnPreview(run, position, rotation.yaw) : null;
    if (!preview && label.hidden) return;
    hide(label, !preview);
    if (preview) {
      const text = preview.direction + ' Enemy arrival';
      if (label.textContent !== text) label.textContent = text;
      while (markers.length < preview.points.length) {
        const mesh = B.MeshBuilder.CreateTorus('arrival marker', {
          diameter: 1.1, thickness: 0.05, tessellation: 8,
        }, scene);
        mesh.material = surface;
        mesh.isPickable = false;
        markers.push(mesh);
      }
    }
    markers.forEach((mesh, i) => {
      const point = preview?.points[i];
      mesh.setEnabled(Boolean(point));
      if (point) mesh.position.set(point.x, 0.04, point.z);
    });
  };
}

function createBlinkGuide(B, scene) {
  const text = document.querySelector('#blink-guide');
  const ring = B.MeshBuilder.CreateTorus('blink destination', {
    diameter: 2 * arena.playerRadius, thickness: 0.045, tessellation: 32,
  }, scene);
  const blue = new B.StandardMaterial('blink marker', scene);
  blue.emissiveColor = B.Color3.FromHexString('#87dcff');
  blue.disableLighting = true;
  ring.material = blue;
  ring.isPickable = false;
  return () => {
    const destination = isPlaying() && !runePhase ? blinkPreview(run, position, rotation.yaw) : null;
    hide(text, !destination);
    ring.setEnabled(Boolean(destination && destination !== position));
    if (!destination) return;
    const distance = Math.hypot(destination.x - position.x, destination.z - position.z);
    const label = destination === position ? 'Blink blocked' : 'Blink · ' + distance.toFixed(1) + ' m';
    if (text.textContent !== label) text.textContent = label;
    ring.position.set(destination.x, 0.055, destination.z);
  };
}

function createBurstView(babylon, scene) {
  const preview = babylon.MeshBuilder.CreateTorus('burst range', {
    diameter: duel.burstRadius * 2, thickness: 0.036, tessellation: 64,
  }, scene);
  preview.isPickable = false;
  const guide = new babylon.StandardMaterial('burst guide', scene);
  guide.disableLighting = true;
  guide.emissiveColor = babylon.Color3.FromHexString('#ce9aff');
  preview.material = guide;
  // Ripples at different heights keep the wave visible when aiming straight ahead.
  const rings = [1.12, 0.76, 0.08].map((height, index) => {
    const mesh = babylon.MeshBuilder.CreateTorus('burst ripple', {
      diameter: 2, thickness: index === 0 ? 0.038 : 0.022, tessellation: 48,
    }, scene);
    const glow = new babylon.StandardMaterial('arcane light', scene);
    glow.disableLighting = true;
    glow.emissiveColor = babylon.Color3.FromHexString(index === 0 ? '#e2c2ff' : '#b780ff');
    mesh.material = glow;
    mesh.isPickable = false;
    return { mesh, glow, height, delay: index * 0.055 };
  });
  return (run) => {
    const count = burstPreview(run, position, isPlaying() && burstArmed);
    preview.setEnabled(count !== null);
    if (count !== null) {
      preview.position.set(position.x, 0.05, position.z);
      guide.alpha = count ? 0.95 : 0.45;
    }
    const age = duel.burstCooldown - run.burstLeft;
    for (const { mesh, glow, height, delay } of rings) {
      const time = age - delay;
      const visible = Boolean(run.health && run.burst && time >= 0 && time < 0.56
        && (!reducedEffects.checked || height < 0.1));
      mesh.setEnabled(visible);
      if (!visible) continue;
      const radius = reducedEffects.checked ? duel.burstRadius
        : duel.burstRadius * (1 - (1 - Math.min(1, time / 0.36)) ** 2);
      mesh.position.set(run.burst.x, height, run.burst.z);
      mesh.scaling.set(radius, 1, radius);
      glow.alpha = Math.min(1, (0.56 - time) / 0.26);
    }
  };
}

function createImpactView() {
  const marker = document.querySelector('#hit-marker');
  let left = 0;
  return {
    show(hits, kind) {
      if (!hits.length) return;
      marker.dataset.result = hits.some(hit => hit.defeated) ? 'defeat' : 'hit';
      left = .27;
      magic.impact(hits, kind);
    },
    update(seconds) {
      left = Math.max(0, left - seconds);
      hide(marker, !left || !isPlaying());
    },
    clear() { left = 0; marker.hidden = true; },
  };
}

function createCoinView(babylon, scene) {
  const coins = new Map();
  let previousDrops;
  const gold = new babylon.StandardMaterial('coin gold', scene);
  gold.diffuseColor = babylon.Color3.FromHexString('#e6ac36');
  gold.emissiveColor = babylon.Color3.FromHexString('#926118');

  return (drops, seconds) => {
    if (previousDrops !== drops) {
      previousDrops = drops;
      const remaining = new Set(drops.map(coin => coin.id));
      for (const [id, mesh] of coins) {
        if (remaining.has(id)) continue;
        mesh.dispose();
        coins.delete(id);
      }
    }
    for (const coin of drops) {
      let mesh = coins.get(coin.id);
      if (!mesh) {
        mesh = babylon.MeshBuilder.CreateCylinder('coin', { diameter: 0.44, height: 0.078, tessellation: 12 }, scene);
        mesh.position.set(coin.x, 0.35, coin.z);
        mesh.rotation.x = Math.PI / 2;
        mesh.material = gold;
        coins.set(coin.id, mesh);
      }
      mesh.rotation.y += seconds * 2.5;
    }
  };
}

function loadBabylon() {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/babylonjs@9.39.0/babylon.js';
    script.onload = () => window.BABYLON ? resolve(window.BABYLON) : reject(new Error('Babylon.js unavailable'));
    script.onerror = reject;
    document.head.append(script);
  });
}

function pauseRun() {
  if (!run.health || (!dragMode && !isLocked())) return;
  paused = true;
  if (isLocked()) document.exitPointerLock();
  releaseDrag();
  dragMode = false;
  updateControls();
}

function updateControls() {
  const playing = isPlaying();
  pacing.reset();
  statsLabel.hidden = true;
  entry.hidden = playing;
  controls.hidden = !playing;
  reticle.hidden = !playing;
  if (!playing) hasteEdges.hidden = true;
  if (!playing) { impacts?.clear(); magic?.clear(); }
  warnings.hidden = !playing;
  if (!playing) {
    if (run.health && !enter.disabled) {
      modeLink.hidden = !practice;
      enter.textContent = practice ? 'Resume practice' : 'Resume arena';
      status.textContent = practice ? readyText : 'Paused · Wave ' + run.wave + ' · Health ' + run.health + ' · Score ' + run.score;
    }
    damageLeft = 0;
    hide(damage, true);
    for (const marker of warnings.children) marker.hidden = true;
  }
  hud.hidden = !playing;
  lookHint.textContent = dragMode ? 'Drag to look' : 'Mouse Look';
  exitHint.textContent = dragMode ? 'Pause' : 'Release mouse';
  if (!playing) {
    releaseKeys();
    mouseLook.reset();
    resetGesture();
    enter.focus();
  }
  updateBarrierHud();
}

function enableDragLook() {
  if (isLocked() || paused || document.hidden || !run.health) return;
  mouseLook.reset();
  dragMode = true;
  updateControls();
}

async function requestPointerLock() {
  if (restartAction(saveState) !== 'restart') return;
  paused = false;
  if (!run.health) {
    saveState = 'idle';
    run = createRun({ practice });
    recentCoins = null;
    updateSlots();
    notifyRune('');
    pendingRun = undefined;
    runId = undefined;
    saveStatus.hidden = true;
    retrySave.hidden = true;
    position = { x: 0, z: -5 };
    rotation = { yaw: 0, pitch: 0 };
    status.textContent = readyText;
    updateRunHud();
    enter.textContent = practice ? 'Enter Test Grounds' : 'Enter arena';
  }
  if (account?.signedIn && !runId) runId = crypto.randomUUID();
  if (typeof canvas.requestPointerLock !== 'function') {
    enableDragLook();
    return;
  }
  try {
    await canvas.requestPointerLock();
  } catch {
    enableDragLook();
  }
}

async function start() {
  const accountRequest = practice || document.documentElement?.hasAttribute('data-guest') ? null : arenaAccount();
  try {
    const babylon = await loadBabylon();
    if (!babylon.Engine.isSupported()) {
      status.textContent = 'This browser needs WebGL enabled to open the arena.';
      return;
    }

    const engine = new babylon.Engine(canvas, true);
    const scene = new babylon.Scene(engine);
    scene.skipPointerMovePicking = true;
    scene.skipPointerDownPicking = true;
    scene.skipPointerUpPicking = true;
    scene.clearColor = new babylon.Color4(0.68, 0.82, 0.86, 1);
    const light = new babylon.HemisphericLight('sky light', new babylon.Vector3(-0.45, 1, -0.45), scene);
    light.intensity = 0.95;
    light.groundColor = babylon.Color3.FromHexString('#6d7971');
    const camera = new babylon.UniversalCamera('player view', new babylon.Vector3(position.x, arena.eyeHeight, position.z), scene);
    camera.minZ = 0.08;
    buildField(babylon, scene);
    const renderEnemies = createEnemyView(babylon, scene);
    const renderCoins = createCoinView(babylon, scene);
    magic = createMagic(babylon, scene, reducedEffects, canvas);
    impacts = createImpactView();
    const renderBurst = createBurstView(babylon, scene);
    const renderBlinkGuide = createBlinkGuide(babylon, scene);
    const renderSpawnGuide = createSpawnGuide(babylon, scene);

    enter.addEventListener('click', requestPointerLock);
    retrySave.addEventListener('click', saveResult);
    discard.addEventListener('click', () => {
      if (restartAction(saveState) !== 'confirm-discard') return;
      saveState = 'idle';
      discard.hidden = true;
      enter.disabled = false;
      requestPointerLock();
    });
    cameraButton.addEventListener('click', () => {
      if (webcamState === 'off') handCamera.start();
      else handCamera.stop();
    });
    document.addEventListener('pointerlockchange', () => {
      mouseLook.reset(isLocked());
      if (isLocked()) {
        releaseDrag();
        dragMode = false;
      }
      updateControls();
    });
    document.addEventListener('pointerlockerror', enableDragLook);
    document.addEventListener('mousemove', event => {
      if (isLocked()) mouseLook.queue(event.movementX, event.movementY);
    });
    if (practice) {
      canvas.addEventListener('contextmenu', event => {
        if (isPlaying()) event.preventDefault();
      });
    }
    canvas.addEventListener('pointerdown', event => {
      if (practice && event.button === 2 && isPlaying()) {
        event.preventDefault();
        const enemy = practiceEnemies[enemyIndex];
        const next = spawnPracticeEnemy(run, position, rotation.yaw, enemy.kind);
        if (next === run) {
          notifyRune(run.enemies.length >= maxEnemiesPerWave ? 'Enemy limit reached · R to clear' : 'Look toward open ground');
        } else {
          run = next;
          updateRunHud();
        }
        return;
      }
      if (event.button !== 0) return;
      if (isLocked()) {
        fireStoredSpell();
        return;
      }
      if (!dragMode || dragPointer || event.isPrimary === false) return;
      dragPointer = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
      canvas.setPointerCapture(event.pointerId);
    });
    function trackDrag(event) {
      if (!dragMode || dragPointer?.id !== event.pointerId) return;
      const dx = event.clientX - dragPointer.x;
      const dy = event.clientY - dragPointer.y;
      if (!dragPointer.dragging && Math.hypot(dx, dy) < dragThreshold) return;
      dragPointer.dragging = true;
      mouseLook.queue(dx, dy);
      dragPointer.x = event.clientX;
      dragPointer.y = event.clientY;
    }
    canvas.addEventListener('pointermove', trackDrag);
    canvas.addEventListener('pointerup', event => {
      if (!dragMode || dragPointer?.id !== event.pointerId) return;
      trackDrag(event);
      const click = !dragPointer.dragging && event.button === 0;
      releaseDrag();
      if (click) fireStoredSpell();
    });
    for (const type of ['pointercancel', 'lostpointercapture']) {
      canvas.addEventListener(type, event => {
        if (dragPointer?.id === event.pointerId) dragPointer = undefined;
      });
    }
    window.addEventListener('wheel', event => {
      if (!isPlaying() || event.ctrlKey || event.metaKey || event.altKey || !event.deltaY) return;
      event.preventDefault();
      run = cycleSlot(run, event.deltaY);
      notifyRune('');
      updateSlots();
    }, { passive: false });
    window.addEventListener('keydown', event => {
      if (!isPlaying() || event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
      if (practice && ['KeyF', 'KeyR', 'KeyP'].includes(event.code)) {
        event.preventDefault();
        if (event.repeat) return;
        if (event.code === 'KeyP') {
          enemyIndex = (enemyIndex + 1) % practiceEnemies.length;
          updateRunHud();
          return;
        }
        if (event.code === 'KeyR') {
          run = createRun({ practice });
          position = { x: 0, z: -5 };
          rotation = { yaw: 0, pitch: 0 };
          magic.clear();
          impacts.clear();
          resetGesture();
          notifyRune('Practice reset');
        } else {
          const slots = run.slots.slice();
          const next = practiceSpells.indexOf(slots[run.selected]) + 1;
          slots[run.selected] = practiceSpells[next % practiceSpells.length];
          run = { ...run, slots };
          notifyRune(slots[run.selected] + ' · E to cast');
        }
        updateSlots();
        updateRunHud();
        return;
      }
      if (event.code === 'Space') {
        event.preventDefault();
        if (!event.repeat) position = takeOff(position, movementInput());
        return;
      }
      const action = spellKey(event);
      if (action !== null) {
        event.preventDefault();
        if (action === 'cast') fireStoredSpell();
        else if (typeof action === 'number' && !event.repeat) {
          run = { ...run, selected: action };
          notifyRune('');
          updateSlots();
        }
        return;
      }
      if (dragMode && event.code === 'Escape') {
        pauseRun();
        return;
      }
      if (event.code === 'KeyN' && !event.repeat && run.phase === 'prepare') {
        event.preventDefault();
        run = startNextWave(run, position);
        notifyRune('');
        updateRunHud();
        return;
      }
      if (!movementKeys.has(event.code)) return;
      event.preventDefault();
      pressed.add(event.code);
    });
    window.addEventListener('keyup', event => pressed.delete(event.code));
    window.addEventListener('blur', () => {
      pauseRun();
      releaseKeys();
      mouseLook.reset(isLocked());
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) pauseRun();
    });
    window.addEventListener('focus', () => mouseLook.reset(isLocked()));
    window.addEventListener('resize', () => engine.resize());

    function simulateStep(seconds) {
      const startPosition = position;
      const moved = advancePlayer(position, movementInput(), seconds);
      const clear = moveAroundEnemies(position, moved, run.enemies);
      position = { ...moved, x: clear.x, z: clear.z };
      run = recordCombatTime(run, seconds);
      run = advanceEncounter(run, position, seconds, startPosition);
      if (noticeLeft > 0) {
        noticeLeft -= seconds;
        if (noticeLeft <= 0) notifyRune('');
      }
      if (!run.health) {
        magic.clear();
        run = { ...run, fireballs: [], chains: [], orbs: [] };
        finishEncounter(practice ? 'Practice ended. Restart with an empty room and 50 health.' : runSummary(run));
      } else if (run.fireballs.length) {
        const before = run;
        run = advanceFireballs(run, seconds);
        impacts.show(spellImpacts(before, run), 'fire');
        if (!practice && !run.fireballs.length && runeNotice === 'Fireball cast') {
          notifyRune(run.volleyHit ? 'Fireball hit' : 'Fireball missed');
        }
      }
      if (run.chains.length) {
        const result = advanceLightning(run, seconds);
        impacts.show(spellImpacts(run, result.run), 'bolt');
        run = result.run;
        for (const { source, target } of result.arcs) magic.jump(source, target);
      }
      if (run.health) run = collectCoins(run, position);
    }

    engine.runRenderLoop(() => {
      if (isPlaying()) {
        const ms = engine.getDeltaTime();
        const stats = pacing.sample(ms, webcamState === 'ready');
        if (stats?.scale) engine.setHardwareScalingLevel(1 / stats.scale);
        if (stats?.fps && showStats.checked) {
          statsLabel.hidden = false;
          statsLabel.textContent = stats.fps + ' FPS' +
            (webcamState === 'ready' ? ' · Hand tracking ' + stats.scans + '/s' : '');
        }
        const { seconds, steps, dt } = simulationFrame(ms);
        const beforeStep = run;
        rotation = mouseLook.apply(rotation, seconds);
        for (let i = 0; i < steps && run.health; i++) simulateStep(dt);
        camera.position.set(position.x, eyeLevel(position), position.z);
        camera.rotation.set(rotation.pitch, rotation.yaw, 0);
        if (run.health !== beforeStep.health) updateHealth();
        recentCoins = pickupNotice(recentCoins, run.score - beforeStep.score, seconds);
        updateBarrierHud();
        renderWarnings(seconds, run.health < beforeStep.health);
        impacts.update(seconds);
        if (run.health) magic.render(run, position, rotation, seconds);
        if (soundButton.getAttribute('aria-pressed') === 'true') {
          for (const cue of combatSounds(beforeStep, run)) sound.play(cue);
        }
        updateRunHud();
        renderCoins(run.coins, seconds);
      }
      renderEnemies(run.enemies);
      renderBurst(run);
      renderBlinkGuide();
      renderSpawnGuide();
      scene.render();
    });
    await scene.whenReadyAsync();
    account = await accountRequest;
    updateAccountLink();
    status.textContent = readyText;
    enter.disabled = false;
  } catch {
    status.textContent = 'Could not load the arena. Check your internet connection and reload.';
  }
}

start();

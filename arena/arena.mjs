import { arena, lookWithMouse, movePlayer } from './movement.mjs';
import { advanceEncounter, castBarrier, createEncounter, duel, keepPlayerClear } from './swordsman.mjs';
import { createSwordsmanModel } from './swordsman-model.mjs';
import { createHandCamera } from '../hand-camera.mjs';
import { classifyPose, createLabDetector } from '../gesture.mjs';
import { createRuneTrail } from '../rune-trail.mjs';
import { advanceFireball, releaseFireball } from './fireball.mjs';
import { clearWave, collectCoins, createRun, startNextWave } from './survival.mjs';

const canvas = document.querySelector('#arena');
const enter = document.querySelector('#enter');
const entry = document.querySelector('#entry');
const status = document.querySelector('#status');
const controls = document.querySelector('#controls');
const reticle = document.querySelector('#reticle');
const health = document.querySelector('#health');
const hud = document.querySelector('#hud');
const runScore = document.querySelector('#run-score');
const wavePrompt = document.querySelector('#wave-prompt');
const shield = document.querySelector('#shield');
const barrierStatus = document.querySelector('#barrier');
const runeStatus = document.querySelector('#rune');
const cameraButton = document.querySelector('#camera-toggle');
const cameraStatus = document.querySelector('#camera-status');
const handPreview = document.querySelector('#hand-preview');
const handView = document.querySelector('#hand-view');
const drawTrail = createRuneTrail(document.querySelector('#rune-trail'), handPreview);
const lookHint = document.querySelector('#look-hint');
const exitHint = document.querySelector('#exit-hint');
const readyText = 'Use WASD to dodge when the Swordsman raises its sword. Press Esc to pause.';
const movementKeys = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD']);
const pressed = new Set();
const releaseKeys = () => pressed.clear();
let position = { x: 0, z: -5 };
let rotation = { yaw: 0, pitch: 0 };
let enemy = createEncounter();
let run = createRun();
let storedFireball = false;
let fireball;
let dragMode = false;
let dragPointer;
const isLocked = () => document.pointerLockElement === canvas;
const isPlaying = () => enemy.health > 0 && (isLocked() || dragMode);
const cameraInstructions = 'Enable the webcam for spells. Camera frames stay on this device.';
const runePhaseLabels = { aiming: 'Hold still to start the rune', drawing: 'Draw down, then right', paused: 'Tracking paused · return to the trail' };
let webcamState = 'off';
let barrierReady = false;
let handVisible = false;
let detectGesture = createLabDetector();
let runePhase;
let runeNotice = '';
const handCamera = createHandCamera(handPreview, {
  onStatus(state, message) {
    webcamState = state;
    cameraButton.textContent = state === 'off' ? 'Enable webcam' : 'Disable webcam';
    cameraStatus.textContent = state === 'ready' ? 'Webcam ready for Barrier and Fireball.'
      : message === 'Camera off' ? cameraInstructions : message;
    if (state === 'off') resetGesture();
    updateBarrierHud();
  },
  onFrame(result, now) {
    if (!isPlaying()) return;
    const pose = classifyPose(result.worldLandmarks[0]);
    const tip = result.landmarks[0]?.[8];
    const gesture = detectGesture(pose, now, tip && { x: 1 - tip.x, y: tip.y });
    handVisible = pose !== 'missing';
    barrierReady = gesture.barrier.ready;
    if (gesture.barrier.cast) enemy = castBarrier(enemy);
    runePhase = gesture.phase;
    drawTrail(gesture.stroke);
    if (gesture.result === 'matched') {
      runeNotice = '';
      storedFireball = true;
    } else if (gesture.result) {
      runeNotice = gesture.result === 'canceled' ? 'Rune canceled' : 'Rune not recognized';
    }
  },
});

function resetGesture() {
  detectGesture = createLabDetector();
  barrierReady = false;
  handVisible = false;
  runePhase = undefined;
  drawTrail(null);
}

function updateBarrierHud() {
  const playing = isPlaying();
  shield.hidden = !playing || enemy.barrierLeft <= 0;
  handView.hidden = !playing || webcamState !== 'ready';
  barrierStatus.hidden = !playing || (webcamState !== 'ready' && shield.hidden && !enemy.blocked);
  runeStatus.hidden = !playing || (webcamState !== 'ready' && !storedFireball && !fireball && !runeNotice);
  const message = enemy.barrierLeft > 0 ? 'Barrier active'
    : enemy.blocked ? 'Barrier blocked the swing'
    : barrierReady ? 'Barrier ready · close your fist'
    : handVisible ? 'Open your palm to ready Barrier'
    : 'Show one hand to the camera';
  if (barrierStatus.textContent !== message) barrierStatus.textContent = message;
  const slot = storedFireball ? 'Fireball stored · left-click' : 'Fireball slot empty';
  const runeMessage = runePhaseLabels[runePhase] || (runeNotice ? runeNotice + ' · ' + slot : slot);
  if (runeStatus.textContent !== runeMessage) runeStatus.textContent = runeMessage;
}

function fireStoredSpell() {
  if (!isPlaying() || run.phase !== 'combat' || fireball || runePhase) return;
  const released = releaseFireball(storedFireball, position, rotation);
  if (!released) return;
  fireball = released;
  storedFireball = false;
  runeNotice = 'Fireball cast';
}

function updateRunHud() {
  const score = 'Wave ' + run.wave + ' · Score ' + run.score;
  if (runScore.textContent !== score) runScore.textContent = score;
  wavePrompt.hidden = run.phase !== 'prepare';
  if (wavePrompt.hidden) return;
  const coinPending = run.coins.some(coin => coin.id === run.wave);
  const prompt = (coinPending ? 'Wave cleared. Walk over the coin. ' : 'Wave cleared. ')
    + 'Press N when ready for wave ' + (run.wave + 1) + '.';
  if (wavePrompt.textContent !== prompt) wavePrompt.textContent = prompt;
}

function finishEncounter(message) {
  if (isLocked()) document.exitPointerLock();
  if (dragPointer) canvas.releasePointerCapture(dragPointer.id);
  dragMode = false;
  status.textContent = message;
  enter.textContent = 'Restart arena';
  updateControls();
}

function buildRoom(babylon, scene) {
  const stone = new babylon.StandardMaterial('floor stone', scene);
  stone.diffuseColor = babylon.Color3.FromHexString('#737c69');
  stone.specularColor = babylon.Color3.Black();
  const limestone = new babylon.StandardMaterial('wall stone', scene);
  limestone.diffuseColor = babylon.Color3.FromHexString('#a69d82');
  limestone.specularColor = babylon.Color3.Black();
  const darkStone = new babylon.StandardMaterial('stone trim', scene);
  darkStone.diffuseColor = babylon.Color3.FromHexString('#535c51');
  darkStone.specularColor = babylon.Color3.Black();

  const width = arena.halfWidth * 2;
  const depth = arena.halfDepth * 2;
  const wallHeight = 4;
  const thickness = 0.55;
  const floor = babylon.MeshBuilder.CreateGround('floor', { width, height: depth }, scene);
  floor.material = stone;
  const walls = [
    { x: 0, z: arena.halfDepth + thickness / 2, width: width + thickness * 2, depth: thickness },
    { x: 0, z: -arena.halfDepth - thickness / 2, width: width + thickness * 2, depth: thickness },
    { x: arena.halfWidth + thickness / 2, z: 0, width: thickness, depth },
    { x: -arena.halfWidth - thickness / 2, z: 0, width: thickness, depth },
  ];
  for (const wall of walls) {
    const block = babylon.MeshBuilder.CreateBox('wall', { width: wall.width, depth: wall.depth, height: wallHeight }, scene);
    block.position.set(wall.x, wallHeight / 2, wall.z);
    block.material = limestone;
    const cap = babylon.MeshBuilder.CreateBox('wall cap', { width: wall.width, depth: wall.depth, height: 0.25 }, scene);
    cap.position.set(wall.x, wallHeight, wall.z);
    cap.material = darkStone;
  }

  const lines = [];
  for (let x = -arena.halfWidth + 2; x < arena.halfWidth; x += 2) {
    lines.push([new babylon.Vector3(x, 0.012, -arena.halfDepth), new babylon.Vector3(x, 0.012, arena.halfDepth)]);
  }
  for (let z = -arena.halfDepth + 2; z < arena.halfDepth; z += 2) {
    lines.push([new babylon.Vector3(-arena.halfWidth, 0.012, z), new babylon.Vector3(arena.halfWidth, 0.012, z)]);
  }
  const joints = babylon.MeshBuilder.CreateLineSystem('floor joints', { lines }, scene);
  joints.color = babylon.Color3.FromHexString('#596453');
}

function createCoinView(babylon, scene) {
  const coins = new Map();
  const gold = new babylon.StandardMaterial('coin gold', scene);
  gold.diffuseColor = babylon.Color3.FromHexString('#e6ac36');
  gold.emissiveColor = babylon.Color3.FromHexString('#926118');

  return (drops, seconds) => {
    for (const [id, mesh] of coins) {
      if (!drops.some(coin => coin.id === id)) {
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

function updateControls() {
  const playing = isPlaying();
  entry.hidden = playing;
  controls.hidden = !playing;
  reticle.hidden = !playing;
  hud.hidden = !playing;
  lookHint.textContent = dragMode ? 'Drag to look' : 'Mouse Look';
  exitHint.textContent = dragMode ? 'Pause' : 'Release mouse';
  if (!playing) {
    releaseKeys();
    resetGesture();
    enter.focus();
  }
  updateBarrierHud();
}

function enableDragLook() {
  if (isLocked()) return;
  dragMode = true;
  updateControls();
}

async function requestPointerLock() {
  if (!enemy.health) {
    enemy = createEncounter();
    run = createRun();
    fireball = null;
    storedFireball = false;
    runeNotice = '';
    position = { x: 0, z: -5 };
    rotation = { yaw: 0, pitch: 0 };
    status.textContent = readyText;
    health.textContent = 'Health ' + enemy.health + ' / ' + duel.health;
    updateRunHud();
    enter.textContent = 'Enter arena';
  }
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
  try {
    const babylon = await loadBabylon();
    if (!babylon.Engine.isSupported()) {
      status.textContent = 'This browser needs WebGL enabled to open the arena.';
      return;
    }

    const engine = new babylon.Engine(canvas, true);
    const scene = new babylon.Scene(engine);
    scene.clearColor = new babylon.Color4(0.29, 0.37, 0.37, 1);
    const light = new babylon.HemisphericLight('sky light', new babylon.Vector3(-0.45, 1, -0.45), scene);
    light.intensity = 0.95;
    light.groundColor = babylon.Color3.FromHexString('#6d7971');
    const camera = new babylon.UniversalCamera('player view', new babylon.Vector3(position.x, arena.eyeHeight, position.z), scene);
    camera.minZ = 0.08;
    buildRoom(babylon, scene);
    const renderSwordsman = createSwordsmanModel(babylon, scene);
    const renderCoins = createCoinView(babylon, scene);
    renderSwordsman(enemy);
    const fireballMesh = babylon.MeshBuilder.CreateSphere('fireball', { diameter: 0.32, segments: 8 }, scene);
    const ember = new babylon.StandardMaterial('fireball glow', scene);
    ember.emissiveColor = babylon.Color3.FromHexString('#ff7724');
    ember.diffuseColor = babylon.Color3.FromHexString('#ffbd56');
    fireballMesh.material = ember;
    fireballMesh.setEnabled(false);

    enter.addEventListener('click', requestPointerLock);
    cameraButton.addEventListener('click', () => {
      if (webcamState === 'off') handCamera.start();
      else handCamera.stop();
    });
    document.addEventListener('pointerlockchange', () => {
      if (isLocked()) dragMode = false;
      updateControls();
    });
    document.addEventListener('pointerlockerror', enableDragLook);
    document.addEventListener('mousemove', event => {
      if (isLocked()) rotation = lookWithMouse(rotation, event.movementX, event.movementY);
    });
    canvas.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      if (isLocked()) {
        fireStoredSpell();
        return;
      }
      if (!dragMode) return;
      dragPointer = { id: event.pointerId, x: event.clientX, y: event.clientY, travel: 0 };
      canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (!dragMode || dragPointer?.id !== event.pointerId) return;
      const dx = event.clientX - dragPointer.x;
      const dy = event.clientY - dragPointer.y;
      rotation = lookWithMouse(rotation, dx, dy);
      dragPointer = { id: event.pointerId, x: event.clientX, y: event.clientY, travel: dragPointer.travel + Math.hypot(dx, dy) };
    });
    canvas.addEventListener('pointerup', event => {
      if (dragMode && dragPointer?.id === event.pointerId && dragPointer.travel < 5) fireStoredSpell();
    });
    canvas.addEventListener('lostpointercapture', () => {
      dragPointer = undefined;
    });
    window.addEventListener('keydown', event => {
      if (dragMode && event.code === 'Escape') {
        if (dragPointer) canvas.releasePointerCapture(dragPointer.id);
        dragMode = false;
        updateControls();
        return;
      }
      if (isPlaying() && event.code === 'KeyN' && !event.repeat && run.phase === 'prepare') {
        event.preventDefault();
        ({ run, enemy } = startNextWave(run, position, enemy));
        updateRunHud();
        return;
      }
      if (!isPlaying() || !movementKeys.has(event.code)) return;
      event.preventDefault();
      pressed.add(event.code);
    });
    window.addEventListener('keyup', event => pressed.delete(event.code));
    window.addEventListener('blur', releaseKeys);
    window.addEventListener('resize', () => engine.resize());

    engine.runRenderLoop(() => {
      if (isPlaying()) {
        const forward = Number(pressed.has('KeyW')) - Number(pressed.has('KeyS'));
        const right = Number(pressed.has('KeyD')) - Number(pressed.has('KeyA'));
        const seconds = Math.min(engine.getDeltaTime() / 1000, 0.05);
        const moved = movePlayer(position, rotation.yaw, forward, right, seconds);
        position = run.phase === 'combat' ? keepPlayerClear(position, moved, enemy) : moved;
        camera.position.set(position.x, arena.eyeHeight, position.z);
        camera.rotation.set(rotation.pitch, rotation.yaw, 0);
        const previousHealth = enemy.health;
        if (run.phase === 'combat') enemy = advanceEncounter(enemy, position, seconds);
        else if (enemy.barrierLeft > 0) enemy = { ...enemy, barrierLeft: Math.max(0, enemy.barrierLeft - seconds) };
        updateBarrierHud();
        if (enemy.health !== previousHealth) health.textContent = 'Health ' + enemy.health + ' / ' + duel.health;
        if (!enemy.health) {
          fireball = null;
          finishEncounter('Run ended at wave ' + run.wave + '. Final score: ' + run.score + '.');
        } else if (fireball) {
          const impact = advanceFireball(fireball, enemy, seconds);
          fireball = impact.projectile;
          if (impact.hit) {
            run = clearWave(run, enemy);
            runeNotice = '';
          } else if (!fireball) {
            runeNotice = 'Fireball missed';
          }
        }
        if (enemy.health) run = collectCoins(run, position);
        updateRunHud();
        renderCoins(run.coins, seconds);
      }
      renderSwordsman(enemy, run.phase === 'combat');
      fireballMesh.setEnabled(Boolean(fireball));
      if (fireball) {
        const { x, y, z } = fireball.position;
        fireballMesh.position.set(x, y, z);
      }
      scene.render();
    });
    await scene.whenReadyAsync();
    status.textContent = readyText;
    enter.disabled = false;
  } catch {
    status.textContent = 'Could not load the arena. Check your internet connection and reload.';
  }
}

start();

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyPose, createBarrierDetector, createLabDetector, createPracticeStats } from './gesture.mjs';

test('practice counts incorrect matches and rejected strokes but separates cancellations', () => {
  const tally = createPracticeStats('Leap');
  tally('matched', 'Blink');
  tally('unrecognized', null);
  tally('matched', 'Leap');
  tally('canceled', null);
  assert.deepEqual(tally(), { attempts: 3, matched: 1, canceled: 1 });
  const fresh = createPracticeStats();
  assert.deepEqual(fresh(), { attempts: 0, matched: 0, canceled: 0 });
  assert.equal(fresh('matched', 'Haste').matched, 1);
});

const extended = [[0, 0], [1, 0], [2, 0], [3, 0.65]];
const partiallyExtended = [[0, 0], [1, 0], [1.7, 0.5], [1.7, 1.36]];
const curled = [[0, 0], [1, 0], [1, 1], [0.1, 1.1]];

function handFromFingers(fingers) {
  const palm = Array.from({ length: 5 }, () => ({ x: 0, y: 0, z: 0 }));
  return palm.concat(fingers.flatMap((finger, index) =>
    finger.map(([y, z]) => ({ x: index, y, z })),
  ));
}

test('recognizes an open palm with flexed fingertips and one less extended finger', () => {
  const hand = handFromFingers([extended, extended, extended, partiallyExtended]);
  assert.equal(classifyPose(hand), 'palm');
});

test('distinguishes a fist from a pointing hand', () => {
  assert.equal(classifyPose(handFromFingers([curled, curled, curled, curled])), 'fist');
  assert.equal(classifyPose(handFromFingers([extended, curled, curled, curled])), 'point');
  assert.equal(classifyPose(handFromFingers([curled, extended, curled, curled])), 'other');
});

const lPath = [[0.2, 0.2], [0.2, 0.3], [0.2, 0.4], [0.2, 0.5], [0.3, 0.5], [0.4, 0.5], [0.5, 0.5]];

function drawRune(detect, path) {
  detect('fist', 0);
  detect('fist', 100);
  const [x, y] = path[0];
  const rising = detect('point', 110, { x, y: y + 0.15 });
  assert.equal(rising.phase, 'aiming');
  assert.deepEqual(rising.stroke, []);
  assert.equal(detect('point', 150, { x, y }).phase, 'aiming');
  path.forEach(([x, y], index) => {
    const frame = detect('point', 300 + index * 40, { x, y });
    assert.equal(frame.phase, 'drawing');
    assert.deepEqual(frame.stroke[0], { x: path[0][0], y: path[0][1] });
    assert.deepEqual(frame.barrier, { ready: false, cast: false });
  });
}

function finishDensePath(path) {
  const detect = createLabDetector();
  drawRune(detect, path);
  const closeAt = 300 + path.length * 40;
  detect('fist', closeAt);
  return detect('fist', closeAt + 100);
}

test('fine camera jitter does not reject deliberately slow straight and corner strokes', () => {
  const line = Array.from({ length: 41 }, (_, i) => [0.25 + i * 0.006, 0.6 + (i % 2 ? 0.005 : -0.005)]);
  const upward = line.map(([x, y]) => [y, 1 - x]);
  const corner = [...upward.toReversed(), ...line.map(([x, y]) => [x + 0.35, y + 0.15])];
  assert.equal(finishDensePath(line).spell, 'Blink');
  assert.equal(finishDensePath(upward).spell, 'Leap');
  assert.equal(finishDensePath(corner).spell, 'Fireball');
});

test('fine jitter cannot make stationary, reversed or backtracking movements into spells', () => {
  const line = Array.from({ length: 41 }, (_, i) => [0.25 + i * 0.006, 0.6 + (i % 2 ? 0.005 : -0.005)]);
  for (const path of [line.map(([, y]) => [0.3, y]), line.toReversed(), [...line, ...line.toReversed()]]) {
    assert.equal(finishDensePath(path).result, 'unrecognized');
  }
});

test('an L stores a rune and a palm followed by a fist during drawing cannot cast Barrier', () => {
  const detect = createLabDetector();
  drawRune(detect, lPath);
  detect('palm', 560);
  assert.equal(detect('palm', 660).barrier.ready, false);
  detect('fist', 680);
  assert.deepEqual(detect('fist', 780), {
    barrier: { ready: false, cast: false }, stroke: null, result: 'matched', spell: 'Fireball',
  });
  assert.equal(detect('fist', 850).barrier.cast, false);
  detect('palm', 900);
  assert.equal(detect('palm', 1000).barrier.ready, true);
  detect('fist', 1050);
  assert.equal(detect('fist', 1150).barrier.cast, true);
});

test('a reversed rune is rejected and tracking loss cancels a drawing', () => {
  const reject = createLabDetector();
  drawRune(reject, [...lPath].reverse());
  reject('fist', 560);
  assert.deepEqual(reject('fist', 660), {
    barrier: { ready: false, cast: false }, stroke: null, result: 'unrecognized', spell: null,
  });

  const cancel = createLabDetector();
  drawRune(cancel, lPath);
  assert.equal(cancel('missing', 560).phase, 'paused');
  assert.equal(cancel('missing', 810).result, 'canceled');
  cancel('fist', 850);
  assert.equal(cancel('fist', 950).barrier.cast, false);
});

test('a smaller, rounded L survives a brief loss when the index returns near the trail', () => {
  const detect = createLabDetector();
  const firstLeg = [[0.55, 0.35], [0.546, 0.38], [0.55, 0.42], [0.56, 0.45]];
  drawRune(detect, firstLeg);
  const paused = detect('missing', 440);
  assert.equal(paused.phase, 'paused');
  assert.equal(paused.stroke.length, firstLeg.length);
  assert.equal(detect('point', 560, { x: 0.58, y: 0.47 }).phase, 'drawing');
  detect('point', 610, { x: 0.62, y: 0.48 });
  detect('point', 660, { x: 0.66, y: 0.477 });
  detect('fist', 700);
  assert.equal(detect('fist', 800).result, 'matched');
});

test('uncertain poses cannot bypass the resume radius or extend the tracking grace period', () => {
  for (const [time, x] of [[690, 0.89], [800, 0.51]]) {
    const detect = createLabDetector();
    drawRune(detect, lPath);
    detect('missing', 560);
    assert.equal(detect('other', 600).phase, 'paused');
    assert.equal(detect('point', 640).phase, 'paused');
    const result = detect('point', time, { x, y: 0.5 });
    assert.equal(result.result, 'canceled');
    assert.equal(result.spell, null);
    assert.equal(result.barrier.cast, false);
  }
});

test('brief uncertainty after lost tracking allows a nearby point or intentional fist finish', () => {
  for (const resume of [true, false]) {
    const detect = createLabDetector();
    drawRune(detect, lPath);
    detect('missing', 560);
    detect('other', 580);
    if (resume) assert.equal(detect('point', 620, { x: 0.51, y: 0.5 }).phase, 'drawing');
    detect('fist', 650);
    assert.equal(detect('fist', 750).spell, 'Fireball');
  }
});

test('a fingertip that jumps after tracking loss cancels the stroke', () => {
  const detect = createLabDetector();
  drawRune(detect, lPath);
  detect('missing', 560);
  assert.equal(detect('point', 660, { x: 0.89, y: 0.9 }).result, 'canceled');
});

test('accepts a tilted L with a short bottom leg and a rounded turn', () => {
  const detect = createLabDetector();
  drawRune(detect, [[0.28, 0.2], [0.31, 0.28], [0.34, 0.36], [0.38, 0.44], [0.41, 0.46], [0.45, 0.458], [0.5, 0.46]]);
  detect('fist', 560);
  assert.deepEqual(detect('fist', 660), {
    barrier: { ready: false, cast: false }, stroke: null, result: 'matched', spell: 'Fireball',
  });
});

test('a V and a rounded uneven V store Heal without triggering Barrier', () => {
  for (const path of [
    [[0.2, 0.2], [0.3, 0.35], [0.4, 0.5], [0.5, 0.35], [0.6, 0.2]],
    [[0.2, 0.2], [0.26, 0.34], [0.32, 0.47], [0.36, 0.49], [0.41, 0.46], [0.53, 0.3]],
  ]) {
    const detect = createLabDetector();
    drawRune(detect, path);
    detect('fist', 560);
    assert.deepEqual(detect('fist', 660), {
      barrier: { ready: false, cast: false }, stroke: null, result: 'matched', spell: 'Heal',
    });
  }
});

test('Heal tolerates a short return, a wide V, a rounded tip and a closing-fist dip', () => {
  for (const path of [
    [[0.2, 0.2], [0.29, 0.36], [0.38, 0.5], [0.44, 0.44], [0.5, 0.37]],
    [[0.1, 0.3], [0.28, 0.4], [0.45, 0.5], [0.63, 0.4], [0.8, 0.3]],
    [[0.2, 0.2], [0.21, 0.35], [0.22, 0.5], [0.27, 0.495], [0.36, 0.39], [0.45, 0.22]],
    [[0.2, 0.2], [0.3, 0.35], [0.4, 0.5], [0.5, 0.35], [0.6, 0.2], [0.57, 0.32]],
    [[0.2, 0.2], [0.35, 0.5], [0.43, 0.36], [0.52, 0.22]],
  ]) {
    const detect = createLabDetector();
    drawRune(detect, path);
    detect('fist', 560);
    assert.equal(detect('fist', 660).spell, 'Heal', JSON.stringify(path));
  }
});

test('a tilted L with a small upward flick remains Fireball', () => {
  const detect = createLabDetector();
  drawRune(detect, [[0.2, 0.2], [0.23, 0.35], [0.26, 0.5], [0.4, 0.49], [0.56, 0.43]]);
  detect('fist', 560);
  assert.equal(detect('fist', 660).spell, 'Fireball');
});

test('Blink accepts an inverted V with a sharp or rounded peak and stays distinct from Heal', () => {
  for (const path of [
    [[0.2, 0.5], [0.3, 0.35], [0.4, 0.2], [0.5, 0.35], [0.6, 0.5]],
    [[0.25, 0.6], [0.32, 0.48], [0.4, 0.34], [0.44, 0.33], [0.5, 0.4], [0.56, 0.55]],
  ]) {
    const result = finishDensePath(path);
    assert.equal(result.spell, 'Blink');
    assert.equal(result.barrier.cast, false);
    assert.equal(finishDensePath(path.map(([x, y]) => [x, 1 - y])).spell, 'Heal');
  }
});

test('Leap accepts shorter, tilted and curved upward strokes with a closing dip', () => {
  for (const path of [
    [[0.5, 0.61], [0.48, 0.55], [0.46, 0.51], [0.44, 0.46]],
    [[0.4, 0.7], [0.44, 0.6], [0.48, 0.52], [0.5, 0.41], [0.49, 0.46]],
    [[0.5, 0.6], [0.46, 0.51], [0.45, 0.43], [0.5, 0.32]],
  ]) assert.equal(finishDensePath(path).spell, 'Leap');
  assert.equal(finishDensePath([[0.5, 0.7], [0.5, 0.5], [0.5, 0.4], [0.5, 0.6]]).spell, null);
});

test('a deliberate rightward stroke stores Blink without casting Barrier or Burst', () => {
  for (const path of [
    [[0.2, 0.4], [0.3, 0.4], [0.4, 0.4], [0.5, 0.4]],
    [[0.2, 0.4], [0.29, 0.385], [0.4, 0.415], [0.49, 0.43], [0.56, 0.45]],
  ]) {
    const detect = createLabDetector();
    drawRune(detect, path);
    detect('fist', 560);
    assert.deepEqual(detect('fist', 660), {
      barrier: { ready: false, cast: false }, stroke: null, result: 'matched', spell: 'Blink',
    });
  }
});

test('short drift, reversed and backtracking lines do not store Blink', () => {
  for (const xs of [[0.2, 0.23, 0.25, 0.29], [0.8, 0.6, 0.5, 0.3], [0.2, 0.45, 0.25, 0.55]]) {
    const detect = createLabDetector();
    drawRune(detect, xs.map(x => [x, 0.5]));
    detect('fist', 560);
    assert.equal(detect('fist', 660).result, 'unrecognized');
  }
});

test('rejects a diagonal and a backtracking scribble', () => {
  const invalidPaths = [
    [[0.4, 0.2], [0.41, 0.35], [0.4, 0.5], [0.41, 0.35], [0.4, 0.2]],
    [[0.6, 0.5], [0.5, 0.35], [0.4, 0.2], [0.3, 0.35], [0.2, 0.5]],
    [[0.2, 0.2], [0.25, 0.25], [0.3, 0.3], [0.35, 0.35], [0.4, 0.4]],
    [[0.2, 0.2], [0.2, 0.4], [0.2, 0.25], [0.2, 0.45], [0.33, 0.45], [0.22, 0.45], [0.4, 0.45]],
  ];
  for (const path of invalidPaths) {
    const detect = createLabDetector();
    drawRune(detect, path);
    detect('fist', 560);
    assert.equal(detect('fist', 660).result, 'unrecognized');
  }
});

test('an open palm followed by a fist casts once, even with a short transition', () => {
  const detect = createBarrierDetector();
  assert.deepEqual(detect('palm', 0), { ready: false, cast: false });
  assert.deepEqual(detect('palm', 100), { ready: true, cast: false });
  detect('other', 300);
  detect('fist', 480);
  assert.deepEqual(detect('fist', 580), { ready: false, cast: true });
  assert.deepEqual(detect('fist', 700), { ready: false, cast: false });
});

test('a held fist opens into one Burst, even through a brief pointing pose', () => {
  const detect = createLabDetector();
  detect('fist', 0);
  assert.equal(detect('fist', 250).burstArmed, true);
  detect('point', 300, { x: 0.5, y: 0.5 });
  detect('palm', 350);
  assert.equal(detect('palm', 450).burst, true);
  assert.ok(!detect('palm', 550).burst);
  detect('fist', 620);
  assert.equal(detect('fist', 750).barrier.cast, false);
});

test('reopening immediately after Barrier or finishing a rune does not cast Burst', () => {
  const shield = createLabDetector();
  shield('palm', 0);
  shield('palm', 100);
  shield('fist', 200);
  assert.equal(shield('fist', 300).barrier.cast, true);
  const rune = createLabDetector();
  drawRune(rune, lPath);
  rune('fist', 560);
  assert.equal(rune('fist', 660).spell, 'Fireball');
  for (const [detect, time] of [[shield, 300], [rune, 660]]) {
    assert.ok(!detect('fist', time + 200).burstArmed);
    detect('palm', time + 250);
    assert.ok(!detect('palm', time + 350).burst);
  }
});

test('losing tracking or entering cooldown disarms Burst and allows Barrier', () => {
  for (const lost of [true, false]) {
    const detect = createLabDetector();
    detect('fist', 0);
    detect('fist', 250);
    detect(lost ? 'missing' : 'fist', 300, undefined, lost);
    detect('palm', 350);
    const frame = detect('palm', 450);
    assert.ok(!frame.burst);
    assert.ok(frame.barrier.ready);
  }
});

test('losing the hand or waiting too long cancels the gesture', () => {
  for (const [pose, time] of [['missing', 200], ['other', 800]]) {
    const detect = createBarrierDetector();
    detect('palm', 0);
    detect('palm', 100);
    detect(pose, time);
    detect('fist', time + 50);
    assert.deepEqual(detect('fist', time + 150), { ready: false, cast: false });
  }
});

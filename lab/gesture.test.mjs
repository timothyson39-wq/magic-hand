import assert from 'node:assert/strict';
import { test } from 'node:test';
import { classifyPose, createBarrierDetector, createLabDetector } from './gesture.mjs';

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

test('an L stores a rune and a palm followed by a fist during drawing cannot cast Barrier', () => {
  const detect = createLabDetector();
  drawRune(detect, lPath);
  detect('palm', 560);
  assert.equal(detect('palm', 660).barrier.ready, false);
  detect('fist', 680);
  assert.deepEqual(detect('fist', 780), {
    barrier: { ready: false, cast: false }, stroke: null, result: 'matched',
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
    barrier: { ready: false, cast: false }, stroke: null, result: 'unrecognized',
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
    barrier: { ready: false, cast: false }, stroke: null, result: 'matched',
  });
});

test('rejects a diagonal and a backtracking scribble', () => {
  const invalidPaths = [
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

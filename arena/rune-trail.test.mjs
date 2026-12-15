import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createRuneTrail } from '../lab/rune-trail.mjs';

test('aiming mirrors the raw finger once, then drawing and recovery follow the same endpoint', () => {
  const rings = [];
  const brush = {
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
    clearRect() { rings.length = 0; },
    arc(x, y, r) { rings.push([x, y, r]); },
  };
  const video = { videoWidth: 640, videoHeight: 480 };
  const draw = createRuneTrail({ getContext: () => brush }, video);
  const stroke = [{ x: 0.75, y: 0.5 }];
  draw([], null, 'aiming', { x: 0.25, y: 0.5 });
  assert.deepEqual(rings, [[480, 240, 13]]);
  draw(stroke, null, 'drawing');
  assert.deepEqual(rings, [[480, 240, 8]]);
  draw(stroke, null, 'paused');
  assert.deepEqual(rings, [[480, 240, 21]]);
  video.videoWidth *= 2;
  video.videoHeight *= 2;
  draw(stroke, null, 'drawing');
  assert.deepEqual(rings, [[960, 480, 16]]);
  draw(null);
  assert.deepEqual(rings, []);
});

test('idle tracking leaves an empty overlay untouched after clearing the last stroke', () => {
  let clears = 0;
  const brush = { clearRect() { clears++; }, beginPath() {}, stroke() {}, arc() {} };
  const draw = createRuneTrail({ getContext: () => brush }, { videoWidth: 640, videoHeight: 480 });
  draw(null);
  assert.equal(clears, 0);
  draw([], null, 'aiming', { x: 0.5, y: 0.5 });
  draw(null);
  draw(null);
  assert.equal(clears, 2);
});

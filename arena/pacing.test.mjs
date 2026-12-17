import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPacing } from './pacing.mjs';

function second(meter, ms, tracking = true) {
  let result;
  for (let t = 0; t < 1000; t += ms) {
    if (t % 40 === 0) meter.scan();
    result = meter.sample(ms, tracking) ?? result;
  }
  return result;
}
test('slow tracking windows lower only render resolution and recover gradually', () => {
  const meter = createPacing();
  assert.deepEqual(second(meter, 40), { fps: 25, scans: 25 });
  assert.equal(second(meter, 40).scale, 0.9);
  second(meter, 40);
  assert.equal(second(meter, 40).scale, 0.8);
  for (let i = 0; i < 7; i++) assert.equal(second(meter, 10).scale, undefined);
  assert.equal(second(meter, 10).scale, 0.9);
  assert.equal(meter.sample(10, false).scale, 1);
});
test('pause, camera off and isolated stalls do not trigger a resize', () => {
  const meter = createPacing();
  second(meter, 40);
  meter.reset();
  assert.equal(second(meter, 40).scale, undefined);
  assert.equal(meter.sample(500, true), null);
  for (let i = 0; i < 5; i++) assert.equal(second(meter, 40, false).scale, undefined);
});

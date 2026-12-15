import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFrameGate, createHandCamera } from '../lab/hand-camera.mjs';

test('a frozen feed is detected without treating a paused arena or duplicate frames as a failure', () => {
  const gate = createFrameGate();
  assert.equal(gate(0, true, 0), 'process');
  assert.equal(gate(20, true, 0), 'wait');
  assert.equal(gate(40, true, 0.04), 'process');
  assert.equal(gate(100, false, 0.04), 'wait');
  assert.equal(gate(30000, false, 0.04), 'wait');
  assert.equal(gate(31000, true, 0.04), 'wait');
  assert.equal(gate(32999, true, 0.04), 'wait');
  assert.equal(gate(33000, true, 0.04), 'stalled');
});

test('a recovering stream resets the timeout and a missing first frame cannot hang forever', () => {
  const gate = createFrameGate();
  assert.equal(gate(0, true, undefined), 'wait');
  assert.equal(gate(2000, true, undefined), 'stalled');
  assert.equal(gate(2200, true, 1), 'process');
  assert.equal(gate(4000, true, 1), 'wait');
  assert.equal(gate(4100, true, 2), 'process');
  assert.equal(gate(4200, true, undefined), 'wait');
});

test('hiding the tab cancels pending camera permission and releases a late stream', async () => {
  const originals = new Map();
  function replace(name, value) {
    originals.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
    Object.defineProperty(globalThis, name, { configurable: true, value });
  }
  try {
    const page = new EventTarget();
    replace('document', page);
    replace('window', new EventTarget());
    replace('cancelAnimationFrame', () => {});
    let open, stopped = 0, requests = 0;
    replace('navigator', { mediaDevices: { getUserMedia(options) {
      assert.equal(options.audio, false);
      requests++;
      return new Promise(resolve => { open = resolve; });
    } } });
    const states = [];
    const video = {};
    const camera = createHandCamera(video, { onStatus: state => states.push(state) });
    const pending = camera.start();
    await camera.start();
    page.hidden = true;
    page.dispatchEvent(new Event('visibilitychange'));
    await camera.start();
    open({ getTracks: () => [{ stop() { stopped++; } }] });
    await pending;
    page.hidden = false;
    page.dispatchEvent(new Event('visibilitychange'));
    assert.deepEqual(states, ['permission', 'off']);
    assert.equal(requests, 1);
    assert.equal(stopped, 1);
    assert.equal(video.srcObject, null);
  } finally {
    for (const [name, descriptor] of originals) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});

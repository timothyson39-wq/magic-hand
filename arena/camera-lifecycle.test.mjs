import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHandCamera } from '../lab/hand-camera.mjs';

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

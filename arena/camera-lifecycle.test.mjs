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

function cameraFixture(t, frameType, conserveWhenIdle) {
  t.after(() => camera.stop());
  function stub(name, value) {
    const original = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (original) Object.defineProperty(globalThis, name, original);
      else delete globalThis[name];
    });
  }
  let clock = 0, frame, presented, worker, stopped = 0, closed = 0;
  const messages = [], results = [];
  const track = new EventTarget();
  track.stop = () => stopped++;
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  const video = {
    readyState: 2, play: async () => {},
    requestVideoFrameCallback(callback) { presented = callback; return 1; },
    cancelVideoFrameCallback() { presented = undefined; },
  };
  stub('navigator', { mediaDevices: { getUserMedia: async () => stream } });
  stub('document', new EventTarget());
  stub('window', new EventTarget());
  stub('HTMLMediaElement', { HAVE_CURRENT_DATA: 2 });
  stub('performance', { now: () => clock });
  stub('requestAnimationFrame', callback => { frame = callback; });
  stub('cancelAnimationFrame', () => { frame = undefined; });
  stub('VideoFrame', frameType);
  stub('OffscreenCanvas', class {});
  stub('createImageBitmap', async () => ({ close() { closed++; } }));
  stub('Worker', class {
    constructor(url) {
      assert.ok(url.pathname.endsWith('/hand-worker.mjs'));
      worker = this;
    }
    postMessage(data, transfer) {
      assert.deepEqual(transfer, [data.bitmap]);
      messages.push(data.now);
    }
    terminate() { this.terminated = true; }
    reply(data = { landmarks: [], worldLandmarks: [] }) { this.onmessage({ data }); }
  });
  const camera = createHandCamera(video, {
    conserveWhenIdle, onStatus() {}, onFrame: (_, now) => results.push(now),
  });
  return {
    camera, messages, results,
    get closed() { return closed; },
    get stopped() { return stopped; },
    async start() { await camera.start(); worker.reply({ ready: true }); return worker; },
    tick(time, fresh = true) {
      clock = time;
      if (fresh) presented(time, { mediaTime: time / 1000 });
      frame?.(time);
    },
  };
}

test('only fresh frames are transferred, one at a time, with capture timestamps', async t => {
  const f = cameraFixture(t);
  const worker = await f.start();
  await f.tick(0);
  await f.tick(40);
  await f.tick(80);
  assert.deepEqual(f.messages, [0]);
  worker.reply();
  await f.tick(100, false);
  await f.tick(120);
  worker.reply();
  await f.tick(135);
  assert.deepEqual(f.messages, [0, 120]);
  assert.deepEqual(f.results, [0, 120]);
});

test('late detections cannot cast after a pause, slow frame or camera restart', async t => {
  const f = cameraFixture(t);
  const first = await f.start();
  await f.tick(0);
  f.camera.discardPending();
  first.reply();
  await f.tick(100);
  await f.tick(400);
  first.reply();
  await f.tick(500);
  f.camera.stop();
  assert.equal(first.terminated, true);
  assert.equal(f.stopped, 1);
  const next = await f.start();
  await f.tick(600);
  first.reply();
  next.reply();
  assert.deepEqual(f.results, [600]);
});

test('stopping during bitmap capture releases the frame without posting it', async t => {
  const f = cameraFixture(t);
  await f.start();
  f.tick(0);
  f.camera.stop();
  await Promise.resolve();
  assert.equal(f.closed, 1);
  assert.deepEqual(f.messages, []);
});

test('direct frames avoid bitmap conversion and fall back inside the same worker', async t => {
  let captures = 0;
  const f = cameraFixture(t, class { constructor() { captures++; } });
  const worker = await f.start();
  await f.tick(0);
  worker.reply();
  await f.tick(29);
  worker.reply({ failed: true });
  await f.tick(70);
  worker.reply();
  assert.equal(captures, 2);
  assert.deepEqual(f.messages, [0, 29, 70]);
  assert.deepEqual(f.results, [0, 70]);
  assert.ok(!worker.terminated);
});

test('idle savings end with the first hand and stay off through a short tracking gap', async t => {
  const f = cameraFixture(t, undefined, () => true);
  const worker = await f.start();
  await f.tick(0);
  worker.reply();
  await f.tick(33);
  await f.tick(66);
  worker.reply({ landmarks: [[]] });
  await f.tick(99);
  worker.reply();
  await f.tick(132);
  worker.reply();
  assert.deepEqual(f.messages, [0,66,99,132]);
});

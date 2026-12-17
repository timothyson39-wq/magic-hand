import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';

// Exercise the real entry point in an isolated Node test process. No browser,
// GPU, webcam, account or downloads. Test only UI wiring and simulation state.
class Element extends EventTarget {
  children = [];
  dataset = {};
  style = { setProperty() {} };
  classList = { toggle() {} };
  attrs = new Map();
  get childElementCount() { return this.children.length; }
  append(...items) { this.children.push(...items); }
  setAttribute(key, value) { this.attrs.set(key, value); }
  getAttribute(key) { return this.attrs.get(key); }
  getContext() { return { clearRect() {} }; }
  focus() {}
  setPointerCapture(id) { this.pointer = id; }
  hasPointerCapture(id) { return this.pointer === id; }
  releasePointerCapture() { this.pointer = undefined; }
  click() { if (!this.disabled) this.dispatchEvent(new Event('click')); }
}

class Model {
  position = { set() {} };
  rotation = { set() {} };
  scaling = { set() {} };
  emissiveColor = { set() {} };
  convertToFlatShadedMesh() {}
  subMeshes = [{}];
  setVerticesData() {}
  setIndices() {}
  getVertexBuffer() { return { updateDirectly() {} }; }
  freezeWorldMatrix() {}
  freeze() {}
  setEnabled() {}
  static MergeMeshes(parts) { assert.ok(parts.length); return new Model(); }
}

async function boot(t, search = '') {
  const html = await readFile(new URL('index.html', import.meta.url), 'utf8');
  const elements = new Map([...html.matchAll(/id="([^"]+)"/g)].map(m => ['#' + m[1], new Element()]));
  const get = selector => {
    assert.ok(elements.has(selector), 'Missing element ' + selector);
    return elements.get(selector);
  };
  get('#enter').disabled = true;
  const page = Object.assign(new EventTarget(), {
    querySelector: get, createElement: () => new Element(),
    head: { append(script) { script.onload(); } },
  });
  let frame;
  class Engine {
    static isSupported() { return true; }
    runRenderLoop(step) { frame = step; }
    getDeltaTime() { return 50; }
  }
  class Scene { render() {} async whenReadyAsync() {} }
  const build = () => new Model();
  const B = {
    Engine, Scene, ShaderMaterial: Model, Color4: Model, Vector3: Model, StandardMaterial: Model,
    UniversalCamera: Model, HemisphericLight: Model, Mesh: Model, TransformNode: Model,
    Color3: { FromHexString: build, Black: build },
    MeshBuilder: { CreateDisc: build, CreateSphere: build, CreateBox: build, CreateGround: build, CreateCylinder: build, CreateTorus: build },
  };
  const preference = Object.assign(new EventTarget(), { matches: true });
  const win = Object.assign(new EventTarget(), { BABYLON: B, matchMedia: () => preference });
  win.location = { search };
  globalThis.window = win;
  globalThis.document = page;
  t.after(() => { delete globalThis.document; delete globalThis.window; });
  const request = t.mock.method(globalThis, 'fetch', async () => ({ ok: false }));
  // Both local servers route shared modules from the URL root into lab/.
  const aliases = new Set(['../gesture.mjs', '../hand-camera.mjs', '../rune-trail.mjs']);
  const hook = registerHooks({
    resolve(name, context, next) {
      return next(aliases.has(name) ? name.replace('../', '../lab/') : name, context);
    },
  });
  t.after(() => hook.deregister());
  await import('./arena.mjs' + search);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(get('#enter').disabled, false, get('#status').textContent);
  assert.equal(get('#slots').childElementCount, 5);
  return { win, get, frame, preference, request };
}

test('Test Grounds starts empty and supports casting, manual enemies, reset and restart without an account', async t => {
  const { get, win, frame, request } = await boot(t, '?mode=practice');
  assert.equal(get('#title').textContent, 'Test Grounds');
  get('#enter').click();
  const press = code => win.dispatchEvent(Object.assign(new Event('keydown'), { code }));
  press('KeyN');
  for (let i = 0; i < 400; i++) frame();
  assert.match(get('#run-score').textContent, /Test Grounds/);
  assert.equal(get('#health').textContent, 'Health 50 / 100');
  assert.equal(get('#wave-prompt').hidden, true);
  press('Digit3');
  press('KeyF');
  press('KeyF');
  press('KeyE');
  frame();
  assert.equal(get('#health').textContent, 'Health 75 / 100');
  const spawn = () => get('#arena').dispatchEvent(Object.assign(new Event('pointerdown'), { button: 2 }));
  press('KeyP');
  spawn();
  frame();
  assert.match(get('#spawn-info').textContent, /Battle Mage.*1\/4/);
  press('KeyP');
  spawn();
  frame();
  assert.match(get('#spawn-info').textContent, /Heavy Knight.*2\/4/);
  press('KeyP');
  press('KeyR');
  assert.match(get('#spawn-info').textContent, /Swordsman.*0\/4/);
  frame();
  assert.equal(get('#health').textContent, 'Health 50 / 100');
  win.dispatchEvent(new Event('blur'));
  assert.equal(get('#enter').textContent, 'Resume practice');
  get('#enter').click();
  spawn();
  for (let i = 0; i < 300; i++) frame();
  assert.equal(get('#enter').textContent, 'Restart practice');
  get('#enter').click();
  frame();
  assert.match(get('#spawn-info').textContent, /0\/4/);
  assert.equal(get('#health').textContent, 'Health 50 / 100');
  assert.equal(request.mock.callCount(), 0);
});

test('arena boots, shows an incoming attack, pauses on blur and restarts a guest run', async t => {
  const { get, win, frame, preference, request } = await boot(t);
  const effects = get('#reduce-effects');
  assert.equal(effects.checked, true);
  preference.dispatchEvent(Object.assign(new Event('change'), { matches: false }));
  assert.equal(effects.checked, false);
  effects.checked = true;
  effects.dispatchEvent(new Event('change'));
  preference.dispatchEvent(Object.assign(new Event('change'), { matches: false }));
  assert.equal(effects.checked, true);
  get('#sensitivity').value = '75';
  get('#sensitivity').dispatchEvent(new Event('input'));
  assert.equal(get('#sensitivity-value').textContent, '75%');
  get('#enter').click();
  assert.equal(get('#entry').hidden, true);
  assert.equal(get('#barrier').hidden, false);
  assert.match(get('#barrier').textContent, /Webcam off.*Esc/);
  assert.equal(get('#hand-view').hidden, true);
  const press = code => win.dispatchEvent(Object.assign(new Event('keydown'), { code }));
  press('Digit4');
  const slots = get('#slots').children;
  assert.equal(slots[0].children[1].textContent, '+');
  assert.equal(slots[0].dataset.next, 'true');
  assert.equal(slots[3].getAttribute('aria-current'), 'true');
  assert.equal(slots[3].dataset.next, 'false');
  assert.match(slots[0].getAttribute('aria-label'), /next rune/);
  const shortcut = (code, keys) => win.dispatchEvent(Object.assign(
    new Event('keydown', { cancelable: true }), { code, ...keys }));
  assert.equal(shortcut('KeyW', { ctrlKey: true }), true);
  assert.equal(shortcut('KeyE', { metaKey: true }), true);
  assert.equal(shortcut('Digit1', { altKey: true }), true);
  assert.equal(shortcut('Space', { isComposing: true }), true);
  assert.equal(shortcut('KeyW', { shiftKey: true }), false);
  win.dispatchEvent(Object.assign(new Event('keyup'), { code: 'KeyW' }));
  win.dispatchEvent(Object.assign(new Event('wheel'), { deltaY: 100 }));
  assert.equal(slots[4].getAttribute('aria-current'), 'true');
  shortcut('Digit4', { repeat: true });
  assert.equal(slots[4].getAttribute('aria-current'), 'true');
  press('Digit4');
  const pointer = (type, x, pointerId = 1) => get('#arena').dispatchEvent(Object.assign(
    new Event(type), { pointerId, button: 0, clientX: x, clientY: 50 }));
  pointer('pointerdown', 10);
  pointer('pointerup', 22);
  pointer('pointerdown', 10);
  pointer('pointermove', 30);
  pointer('pointerup', 10);
  pointer('pointerdown', 10);
  pointer('pointercancel', 10);
  pointer('pointerup', 10);
  frame();
  assert.equal(get('#rune').hidden, true);
  pointer('pointerdown', 10);
  pointer('lostpointercapture', 10, 2);
  pointer('pointerup', 12);
  frame();
  assert.equal(get('#rune').textContent, 'Slot 4 is empty');
  press('Digit4');
  press('Space');
  frame();
  assert.equal(get('#rune').hidden, true);
  press('KeyE');
  frame();
  assert.equal(get('#rune').textContent, 'Slot 4 is empty');
  assert.equal(get('#rune').hidden, false);
  for (let i = 0; i < 60; i++) frame();
  assert.equal(get('#rune').hidden, true);
  assert.equal(get('#warnings').children[0].hidden, false);
  assert.equal(get('#haste-edges').hidden, true);
  win.dispatchEvent(new Event('blur'));
  assert.equal(get('#entry').hidden, false);
  assert.equal(get('#barrier').hidden, true);
  assert.equal(get('#enter').textContent, 'Resume arena');
  assert.equal(get('#haste-edges').hidden, true);
  assert.equal(get('#sensitivity').value, '75');
  get('#sensitivity-reset').click();
  assert.equal(get('#sensitivity-value').textContent, '100%');
  for (let i = 0; i < 240; i++) frame();
  assert.match(get('#status').textContent, /Health 100/);
  get('#enter').click();
  for (let i = 0; i < 90; i++) frame();
  assert.equal(get('#health').dataset.level, 'low');
  assert.match(get('#health').textContent, /25 .*Low/);
  for (let i = 0; i < 150; i++) frame();
  assert.match(get('#status').textContent, /Run ended at wave 1/);
  assert.equal(get('#warnings').hidden, true);
  assert.equal(get('#enter').textContent, 'Restart arena');
  get('#enter').click();
  frame();
  assert.equal(get('#health').textContent, 'Health 100 / 100');
  assert.equal(get('#health').dataset.level, 'normal');
  assert.equal(get('#warnings').children[0].hidden, true);
  assert.equal(request.mock.callCount(), 1);
  assert.equal(request.mock.calls[0].arguments[0], '/api/session');
});

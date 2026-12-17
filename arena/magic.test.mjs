import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createMagic } from './magic.mjs';
import { createRun } from './survival.mjs';
import { releaseFireball } from './fireball.mjs';
import { castBurst } from './swordsman.mjs';

const player = { x:0, z:0 }, aim = { yaw:0, pitch:0 };
const start = {x:0,z:3}, end = {x:1,y:1.5,z:5};

function view(reduced = false) {
  let mesh, creations = 0;
  class Mesh {
    subMeshes = [{}];
    constructor() { mesh = this; creations++; }
    setVerticesData() {}
    setIndices(indices) { this.capacity = indices.length; }
    freezeWorldMatrix() {}
    setEnabled(value) { this.enabled = value; }
    getVertexBuffer() {
      return { updateDirectly(buffer) {
        assert.ok(buffer.every(Number.isFinite));
        assert.ok(mesh.subMeshes[0].indexCount <= mesh.capacity);
      }};
    }
  }
  const magic = createMagic({ Mesh, ShaderMaterial: class {}, Engine:{} }, {}, { checked:reduced });
  return {
    magic,
    get draws() { return mesh.enabled ? mesh.subMeshes[0].indexCount/6 : 0; },
    get creations() { return creations; },
  };
}

test('overlapping spell effects reuse one bounded mesh, expire and clear immediately on reset', () => {
  const v = view(), run = createRun({ practice:true });
  const shot = releaseFireball(true, player, aim);
  shot.age = .3;
  shot.position.z = 3.6;
  run.fireballs = [shot, shot];
  run.orbs = [{position:end,x:0,z:-1}];
  v.magic.flash(player,aim,end);
  for (let i = 0; i<20; i++) v.magic.jump(start,end);
  v.magic.impact([start,end], 'fire');
  v.magic.render(castBurst(run,player),player,aim,.05);
  assert.ok(v.draws > 50);
  v.magic.clear();
  assert.equal(v.draws, 0);
  const empty = createRun({ practice:true });
  for (const name of ['Fireball','Lightning Bolt','Heal','Blink','Leap','Haste','Barrier','Burst']) {
    v.magic.cast(name);
    v.magic.render(empty,player,aim,.05);
    assert.ok(v.draws > 0);
  }
  for (let i = 0; i<15; i++) v.magic.render(empty,player,aim,.05);
  assert.equal(v.draws, 0);
  assert.equal(v.creations, 1);
});

test('reduced motion keeps projectile cores and simple bolts without decorative effects', () => {
  const v = view(true), run = createRun({ practice:true });
  v.magic.flash(player,aim,end);
  v.magic.impact([start], 'bolt');
  v.magic.cast('Heal');
  run.orbs = [{position:end,x:0,z:-1}];
  v.magic.render(castBurst(run,player),player,aim,.05);
  assert.equal(v.draws, 2);
});

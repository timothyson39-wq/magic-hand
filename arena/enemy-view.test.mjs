import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createEnemy } from './swordsman.mjs';
import { createEnemyView, meleePose } from './swordsman-model.mjs';
import { enemyStats } from './swordsman.mjs';

test('both melee animations reach contact at damage time and recover continuously', () => {
  for (const kind of ['knight', 'swordsman']) {
    const { windUpSeconds, recoverySeconds } = enemyStats(kind);
    const angle = t => meleePose(kind, 'wind-up', t);
    assert.ok(angle(windUpSeconds / 2) < -2.5);
    assert.ok(angle(windUpSeconds - 0.075) > angle(windUpSeconds / 2));
    assert.ok(Math.abs(angle(windUpSeconds) - meleePose(kind, 'recovery', 0)) < 1e-8);
    assert.ok(Math.abs(angle(0) - meleePose(kind, 'recovery', recoverySeconds)) < 1e-8);
  }
});

// Observe the render adapter's node state without opening a browser or GPU context.
function modelHarness() {
  const nodes = [];
  const vector = () => ({ set(x, y, z) { Object.assign(this, { x, y, z }); } });
  class Node {
    constructor(name) {
      this.name = name;
      this.position = vector();
      this.rotation = vector();
      this.scaling = vector();
      nodes.push(this);
    }
    setEnabled(enabled) { this.enabled = enabled; }
  }
  class Material {
    constructor() { this.emissiveColor = vector(); }
  }
  const build = name => new Node(name);
  const render = createEnemyView({
    Mesh: Node, TransformNode: Node, StandardMaterial: Material,
    Color3: { FromHexString: vector },
    MeshBuilder: { CreateBox: build, CreateCylinder: build, CreateDisc: build, CreateSphere: build },
  }, {});
  return { render, nodes, find: name => nodes.filter(node => node.name === name) };
}

test('mixed enemy models release warning areas and health bars when pooled', () => {
  const { render, nodes, find } = modelHarness();
  const group = ['knight', 'mage', 'swordsman', 'swordsman'].map((kind, x) => ({
    ...createEnemy(kind, x, 1, 0), phase: 'wind-up', elapsed: 0.5,
  }));
  group[0].health = 100;
  group[1].health = 50;
  render(group);
  const count = nodes.length;
  assert.equal(find('slam area')[0].enabled, true);
  assert.equal(find('charging magic')[0].enabled, true);
  assert.deepEqual(find('enemy health').map(node => node.enabled), [true, true, false, false]);
  assert.deepEqual(find('health fill').map(node => node.scaling.x), [0.5, 0.5, 1, 1]);
  render([]);
  for (const name of ['enemy health', 'slam area', 'mage', 'knight', 'swordsman']) {
    assert.ok(find(name).every(node => !node.enabled));
  }
  render(group.map(enemy => createEnemy(enemy.kind, 2, 3, 0)));
  assert.equal(nodes.length, count);
  assert.equal(find('charging magic')[0].enabled, false);
  assert.equal(find('slam area')[0].enabled, false);
  assert.ok(find('enemy health').every(node => !node.enabled));
});

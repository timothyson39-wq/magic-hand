import { duel, enemyStats } from './swordsman.mjs';

const ease = value => {
  const t = Math.max(0, Math.min(1, value));
  return t * t * (3 - 2 * t);
};

// Align the contact pose with the instant the simulation resolves the hit.
export function meleePose(kind, phase, elapsed) {
  const stats = enemyStats(kind);
  const heavy = kind === 'knight';
  const rest = -0.35;
  const raised = heavy ? -2.96 : -2.7;
  const contact = heavy ? -0.52 : -1.42;
  const follow = heavy ? -0.18 : -0.65;
  const strike = heavy ? 0.24 : 0.15;
  if (phase === 'wind-up') {
    const lift = ease(elapsed / (stats.windUpSeconds * 0.38));
    const drop = ease((elapsed - stats.windUpSeconds + strike) / strike);
    return rest + (raised - rest) * lift + (contact - raised) * drop;
  }
  if (phase === 'recovery') {
    const down = ease(elapsed / 0.14);
    const reset = ease((elapsed - 0.14) / (stats.recoverySeconds - 0.14));
    return contact + (follow - contact) * down + (rest - follow) * reset;
  }
  return rest;
}

export function createEnemyView(babylon, scene) {
  const pools = new Map();
  return enemies => {
    for (const pool of pools.values()) pool.used = 0;
    for (const enemy of enemies) {
      if (!pools.has(enemy.kind)) pools.set(enemy.kind, { used: 0, models: [] });
      const pool = pools.get(enemy.kind);
      const render = pool.models[pool.used++] ??= createEnemyModel(babylon, scene, enemy.kind);
      render(enemy);
    }
    for (const pool of pools.values()) {
      for (let i = pool.used; i < pool.models.length; i++) pool.models[i](null, false);
    }
  };
}

function createEnemyModel(babylon, scene, kind) {
  const stats = enemyStats(kind);
  const knight = kind === 'knight';
  const mage = kind === 'mage';
  const root = new babylon.TransformNode(kind, scene);
  const material = (name, color) => {
    const result = new babylon.StandardMaterial(name, scene);
    result.diffuseColor = babylon.Color3.FromHexString(color);
    return result;
  };
  const armor = material('iron armor', knight ? '#322f43' : '#384c56');
  const tunic = material('tunic', mage ? '#67428a' : '#884733');
  const steel = material('blade steel', '#c4d3da');
  const leather = material('leather', '#302a2a');
  const brass = material('sword guard', '#c79954');
  const skin = material('face', '#c39871');

  function box(name, width, height, depth, x, y, z, surface, parent = root) {
    const mesh = babylon.MeshBuilder.CreateBox(name, { width, height, depth }, scene);
    mesh.parent = parent;
    mesh.position.set(x, y, z);
    mesh.material = surface;
    return mesh;
  }

  function pivot(name, x, y) {
    const node = new babylon.TransformNode(name, scene);
    node.parent = root;
    node.position.set(x, y, 0);
    return node;
  }

  box('chest', 0.62, 0.56, 0.37, 0, 1.42, 0, mage ? tunic : armor);
  box('tunic', 0.54, 0.29, 0.39, 0, 1.14, 0, tunic);
  box('belt', 0.55, 0.09, 0.42, 0, 1.2, 0, leather);
  box('helmet', 0.37, 0.38, 0.35, 0, 1.92, 0, mage ? tunic : armor);
  box('face', 0.25, 0.13, 0.08, 0, 1.84, 0.17, skin);
  const swordArm = pivot('sword arm pivot', 0.4, 1.64);
  const offArm = pivot('off arm pivot', -0.4, 1.64);
  box('sword arm', 0.2, 0.55, 0.22, 0, -0.25, 0, armor, swordArm);
  box('off arm', 0.2, 0.55, 0.22, 0, -0.25, 0, armor, offArm);
  box('grip', 0.065, 0.24, 0.065, 0, -0.51, 0.17, leather, swordArm);
  let warning;
  let charge;
  if (mage) {
    const robe = babylon.MeshBuilder.CreateCylinder('robe', {
      diameterTop: 0.56, diameterBottom: 0.93, height: 0.85, tessellation: 8,
    }, scene);
    robe.parent = root;
    robe.position.y = 0.66;
    robe.material = tunic;
    box('hood', 0.52, 0.18, 0.48, 0, 2.03, 0, tunic);
    box('mantle', 0.81, 0.09, 0.47, 0, 1.64, 0, brass);
    charge = babylon.MeshBuilder.CreateSphere('charging magic', { diameter: 0.55, segments: 10 }, scene);
    charge.parent = root;
    charge.position.set(0, stats.orbHeight, 0.5);
    charge.material = material('charging orb', '#ff5eb7');
    charge.material.disableLighting = true;
    charge.material.emissiveColor = charge.material.diffuseColor;
  } else if (knight) {
    for (const side of [-1, 1]) {
      box('pauldron', 0.36, 0.32, 0.48, side * 0.38, 1.58, 0, armor);
      box('gilt edge', 0.37, 0.055, 0.49, side * 0.38, 1.46, 0, brass);
    }
    box('visor', 0.42, 0.11, 0.09, 0, 1.84, 0.2, brass);
    box('crest', 0.095, 0.16, 0.39, 0, 2.14, 0, tunic);
    box('hammer shaft', 0.085, 0.78, 0.085, 0, -0.93, 0.17, leather, swordArm);
    box('hammer head', 0.62, 0.32, 0.32, 0, -1.29, 0.17, steel, swordArm);
    warning = babylon.MeshBuilder.CreateDisc('slam area', {
      radius: stats.reach, tessellation: 64, sideOrientation: babylon.Mesh.DOUBLESIDE,
    }, scene);
    warning.rotation.x = Math.PI / 2;
    warning.material = material('slam warning', '#e83526');
    warning.material.emissiveColor = warning.material.diffuseColor;
    warning.material.disableLighting = true;
    warning.isPickable = false;
  } else {
    box('crossguard', 0.28, 0.065, 0.09, 0, -0.63, 0.17, brass, swordArm);
    box('blade', 0.105, 0.83, 0.045, 0, -1.06, 0.17, steel, swordArm);
    const tip = box('blade tip', 0.075, 0.075, 0.045, 0, -1.48, 0.17, steel, swordArm);
    tip.rotation.z = Math.PI / 4;
  }

  const rightLeg = pivot('right leg pivot', 0.16, 1);
  const leftLeg = pivot('left leg pivot', -0.16, 1);
  for (const leg of [rightLeg, leftLeg]) {
    box('leg', 0.24, 0.72, 0.24, 0, -0.38, 0, tunic, leg);
    box('boot', 0.24, 0.23, 0.34, 0, -0.83, 0.04, leather, leg);
  }

  // Keep the bar facing the camera independently of the character's attack yaw.
  const bar = new babylon.Mesh('enemy health', scene);
  bar.billboardMode = babylon.Mesh.BILLBOARDMODE_ALL;
  const frame = material('health frame', '#211617');
  const red = material('remaining health', '#ff6451');
  red.emissiveColor = red.diffuseColor;
  red.disableLighting = true;
  box('health track', 1.04, 0.13, 0.016, 0, 0, 0, frame, bar);
  const fill = box('health fill', 1, 0.085, 0.026, 0, 0, 0, red, bar);

  return (enemy, visible = true) => {
    root.setEnabled(visible);
    bar.setEnabled(visible && enemy.health > 0 && enemy.health < stats.enemyHealth);
    if (warning) {
      const raised = visible && enemy.phase === 'wind-up';
      warning.setEnabled(raised);
      if (raised) {
        warning.position.set(enemy.x, 0.026, enemy.z);
        warning.material.alpha = 0.13 + 0.36 * enemy.elapsed / stats.windUpSeconds;
      }
    }
    if (!visible) return;
    bar.position.set(enemy.x, 2.37, enemy.z);
    fill.scaling.x = enemy.health / stats.enemyHealth;
    fill.position.x = (fill.scaling.x - 1) / 2;
    root.position.set(enemy.x, 0, enemy.z);
    root.rotation.y = enemy.yaw;
    const flash = enemy.phase === 'knockback' ? 1 - enemy.elapsed / duel.burstDuration : 0;
    armor.emissiveColor.set(0.65 * flash, 0.32 * flash, flash);
    tunic.emissiveColor.set(0.45 * flash, 0.18 * flash, 0.85 * flash);
    const stride = enemy.phase === 'approach' ? Math.sin(enemy.distanceWalked * (knight ? 4.5 : 4)) * 0.42 : 0;
    rightLeg.rotation.x = stride;
    leftLeg.rotation.x = -stride;
    rightLeg.position.y = 0.95 + Math.max(0, -stride) * 0.12;
    leftLeg.position.y = 0.95 + Math.max(0, stride) * 0.12;
    offArm.rotation.x = stride * 0.6 - flash * 0.85;
    swordArm.rotation.x = meleePose(kind, enemy.phase, enemy.elapsed) - stride * 0.3 - flash * 0.8;
    if (mage) {
      const channeling = enemy.phase === 'wind-up';
      charge.setEnabled(channeling);
      const size = channeling ? 0.25 + 0.75 * enemy.elapsed / stats.windUpSeconds : 0;
      charge.scaling.set(size, size, size);
      swordArm.rotation.x = offArm.rotation.x = channeling ? -1.15 : -0.24;
    }
  };
}

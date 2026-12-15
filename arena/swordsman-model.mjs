import { duel } from './swordsman.mjs';

export function createSwordsmanModel(babylon, scene) {
  const root = new babylon.TransformNode('swordsman', scene);
  const material = (name, color) => {
    const result = new babylon.StandardMaterial(name, scene);
    result.diffuseColor = babylon.Color3.FromHexString(color);
    return result;
  };
  const armor = material('iron armor', '#384c56');
  const tunic = material('rust tunic', '#884733');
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

  box('chest', 0.62, 0.56, 0.37, 0, 1.42, 0, armor);
  box('tunic', 0.54, 0.29, 0.39, 0, 1.14, 0, tunic);
  box('belt', 0.55, 0.09, 0.42, 0, 1.2, 0, leather);
  box('helmet', 0.37, 0.38, 0.35, 0, 1.92, 0, armor);
  box('face', 0.25, 0.13, 0.08, 0, 1.84, 0.17, skin);
  const swordArm = pivot('sword arm pivot', 0.4, 1.64);
  const offArm = pivot('off arm pivot', -0.4, 1.64);
  box('sword arm', 0.2, 0.55, 0.22, 0, -0.25, 0, armor, swordArm);
  box('off arm', 0.2, 0.55, 0.22, 0, -0.25, 0, armor, offArm);
  box('grip', 0.065, 0.24, 0.065, 0, -0.51, 0.17, leather, swordArm);
  box('crossguard', 0.28, 0.065, 0.09, 0, -0.63, 0.17, brass, swordArm);
  box('blade', 0.105, 0.83, 0.045, 0, -1.06, 0.17, steel, swordArm);
  const tip = box('blade tip', 0.075, 0.075, 0.045, 0, -1.48, 0.17, steel, swordArm);
  tip.rotation.z = Math.PI / 4;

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
    bar.setEnabled(visible && enemy.health > 0 && enemy.health < duel.enemyHealth);
    if (!visible) return;
    bar.position.set(enemy.x, 2.37, enemy.z);
    fill.scaling.x = enemy.health / duel.enemyHealth;
    fill.position.x = (fill.scaling.x - 1) / 2;
    root.position.set(enemy.x, 0, enemy.z);
    root.rotation.y = enemy.yaw;
    const flash = enemy.phase === 'knockback' ? 1 - enemy.elapsed / duel.burstDuration : 0;
    armor.emissiveColor.set(0.65 * flash, 0.32 * flash, flash);
    tunic.emissiveColor.set(0.45 * flash, 0.18 * flash, 0.85 * flash);
    const stride = enemy.phase === 'approach' ? Math.sin(enemy.distanceWalked * 9) * 0.42 : 0;
    rightLeg.rotation.x = stride;
    leftLeg.rotation.x = -stride;
    offArm.rotation.x = stride * 0.6;
    swordArm.rotation.x = -0.35 - stride * 0.3;

    if (enemy.phase === 'wind-up') {
      const raise = Math.min(1, enemy.elapsed / (duel.windUpSeconds * 0.3));
      swordArm.rotation.x = -0.35 - 2.35 * raise;
    } else if (enemy.phase === 'recovery') {
      const swing = Math.min(1, enemy.elapsed / 0.16);
      const settle = Math.max(0, (enemy.elapsed - 0.16) / (duel.recoverySeconds - 0.16));
      swordArm.rotation.x = -2.7 + 2.65 * swing - 0.3 * settle;
    }
  };
}

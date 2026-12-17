import { arena } from './movement.mjs';

// Static scenery stays outside the flat simulation rectangle.
export function landscape() {
  const trees = [], hills = [];
  for (let i = 0; i < 18; i++) {
    const angle = (i + 0.3) * Math.PI / 9;
    const radius = 32 + (i * 7 % 6);
    hills.push({ x: radius * Math.cos(angle), z: radius * Math.sin(angle),
      radius: 10 + i % 4, height: 5 + i * 5 % 9 });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const along = -14 + i * 3.6 + Math.sin(i * 7 + side);
      const back = 4 + (i * 3 % 5);
      const height = 3.5 + (i * 7 % 8) * 0.47;
      trees.push({ x: along, z: side * (arena.halfDepth + back), height });
      trees.push({ z: along, x: side * (arena.halfWidth + back), height: 10 - height });
    }
  }
  return { trees, hills };
}

// A single sky draw, fixed at infinity so the sun stays put during a leap.
function buildSky(B, scene) {
  const sky = B.MeshBuilder.CreateBox('morning sky', {size: 180}, scene);
  sky.infiniteDistance = true;
  sky.isPickable = false;
  sky.material = new B.ShaderMaterial('sunrise', scene, {
    vertexSource: `
      precision highp float;
      attribute vec3 position;
      uniform mat4 worldViewProjection;
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = worldViewProjection * vec4(position,1.);
      }`,
    fragmentSource: `
      precision highp float;
      varying vec3 direction;
      void main() {
        vec3 d = normalize(direction);
        float h = smoothstep(0.,.68,d.y);
        vec3 sky = mix(vec3(.97,.86,.68),vec3(.21,.51,.73),sqrt(h));
        float dist = distance(d,normalize(vec3(-.49,.34,1.)));
        sky += vec3(1.,.67,.29)*(.44*exp(-dist*5.)+.35*exp(-dist*15.));
        sky = mix(sky,vec3(1.,.99,.83),1.-smoothstep(.042,.044,dist));
        gl_FragColor = vec4(sky,1.);
      }`,
  }, { attributes:['position'], uniforms:['worldViewProjection'] });
  sky.material.backFaceCulling = false;
  scene.fogMode = B.Scene.FOGMODE_LINEAR;
  scene.fogStart = 13;
  scene.fogEnd = 52;
  scene.fogColor = B.Color3.FromHexString('#fae2c9');
}

export function buildField(B, scene) {
  buildSky(B, scene);
  const batches = new Map();
  function place(mesh, color, x, y, z) {
    mesh.position.set(x, y, z);
    if (!batches.has(color)) batches.set(color, []);
    batches.get(color).push(mesh);
    return mesh;
  }
  const box = (name, x, y, z, width, height, depth, color) =>
    place(B.MeshBuilder.CreateBox(name, { width, height, depth }, scene), color, x, y, z);
  const cone = (name, x, y, z, height, base, top, color) =>
    place(B.MeshBuilder.CreateCylinder(name, {
      diameterBottom: base, diameterTop: top, height, tessellation: 7,
    }, scene), color, x, y, z);
  const w = arena.halfWidth, d = arena.halfDepth;
  place(B.MeshBuilder.CreateGround('meadow', { width: 114, height: 114 }, scene),
    '#628367', 0, 0, 0);
  // A subtle inset path and central compass give orientation while strafing.
  for (const side of [-1, 1]) {
    box('path', 0, -0.024, side * (d - 1), 2*w, 0.06, 2, '#a49b72');
    box('path', side * (w - 1), -0.024, 0, 2, 0.06, 2*d - 4, '#a49b72');
    for (const eastWest of [true, false]) {
      const boundary = eastWest ? w : d;
      const span = eastWest ? d : w;
      function along(name, offset, y, depth, width, height, color) {
        const inset = name === 'crest' || name === 'hem' ? .035 : name === 'mortar' || name === 'frieze' ? .012 : 0;
        const edge = side * (boundary + depth / 2 - inset);
        return box(name, eastWest ? edge : offset, y, eastWest ? offset : edge,
          eastWest ? depth : width, height, eastWest ? width : depth, color);
      }
      along('stone', 0, 0.43, 0.58, 2 * span, 0.86, '#687172');
      along('foundation', 0, .11, .62, 2 * span, .22, '#465159');
      along('frieze', 0, .77, .63, 2 * span, .08, '#465159');
      for (let i = -7; i <= 7; i++) {
        along('mortar', i * span / 8, .46, .6, .026, .56, '#465159');
      }
      along('coping', 0, 0.91, 0.66, 2 * span, 0.1, '#bdb398');
      for (let i = -2; i <= 2; i++) {
        along('post', span * i / 2, 0.59, 0.76, 0.76, 1.18, '#615f54');
        along('cap', span * i / 2, 1.22, 0.84, 0.84, 0.1, '#bdb398');
      }
      const banner = eastWest ? (side > 0 ? '#547895' : '#935342')
        : (side > 0 ? '#bb8134' : '#5e537f');
      along('standard', 0, 1.9, 0.15, 0.12, 3.8, '#594437');
      along('banner', 0.53, 3.16, 0.12, 0.98, 1.14, banner);
      along('crossbar', .52, 3.76, .18, 1.36, .075, '#f5d994');
      along('crest', .53, 3.22, .17, .32, .32, '#f5d994').rotation[eastWest ? 'x' : 'z'] = Math.PI / 4;
      along('hem', 0.53, 2.68, 0.13, 1, 0.07, '#f5d994');
    }
  }
  for (let i = 0; i < 16; i++) {
    const angle = i * Math.PI / 8;
    box('compass', 3 * Math.sin(angle), 0.005, 3 * Math.cos(angle), 1.12, 0.01,
      i % 4 === 0 ? 0.26 : 0.08, '#b8b680').rotation.y = angle;
  }
  for (const r of [2.68, 3.28]) {
    place(B.MeshBuilder.CreateTorus('compass trim', {
      diameter: r*2, thickness: .027, tessellation: 64,
    }, scene), '#b8b680', 0, .008, 0);
  }
  // Static low grass tufts, merged into the field batches below.
  for (let i=0; i<104; i++) {
    const x = Math.sin(i*42.41)*(w-2.1), z = Math.cos(i*8.48)*(d-2.1);
    if (x*x+z*z < 13) continue;
    const color = i%3 ? '#799462' : '#52755e';
    for (let j=-1; j<=1; j++) {
      const blade = cone('grass',x+j*.05,.04,z,.08+(i%5)*.017,.054,0,color);
      blade.rotation.z = -.48*j;
    }
  }
  const { hills, trees } = landscape();
  for (const [i, hill] of hills.entries()) {
    const { x, z, radius, height } = hill;
    const ridge = cone('ridge', x, height / 2 - 0.2, z, height, radius * 2,
      radius * 0.38, ['#386074', '#355476', '#487475'][i % 3]);
    ridge.rotation.y = i;
    ridge.convertToFlatShadedMesh();
  }
  for (const { x, z, height: h } of trees) {
    cone('trunk', x, h * 0.22, z, h * 0.44, 0.48, 0.32, '#594437');
    cone('pine', x, h * 0.48, z, h * 0.58, h * 0.52, 0, '#24594d').convertToFlatShadedMesh();
    cone('pine', x, h * 0.73, z, h * 0.54, h * 0.4, 0, '#39705a').convertToFlatShadedMesh();
  }
  for (const [color, parts] of batches) {
    const mesh = parts.length === 1 ? parts[0] : B.Mesh.MergeMeshes(parts, true);
    const material = new B.StandardMaterial('field ' + color, scene);
    material.diffuseColor = B.Color3.FromHexString(color);
    material.specularColor = B.Color3.Black();
    mesh.material = material;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    material.freeze();
  }
}

import { emberSample } from './fireball.mjs';
import { eyeLevel } from './movement.mjs';
import { duel } from './swordsman.mjs';

// All luminous geometry shares one depth-tested transparent draw. Each quad
// carries local coordinates, a brush number and animation phase in 'brush'.
const vertexSource = `
precision highp float;
attribute vec3 position;
attribute vec4 color;
attribute vec4 brush;
uniform mat4 worldViewProjection;
varying vec4 ink;
varying vec4 stroke;
void main() {
  ink = color;
  stroke = brush;
  gl_Position = worldViewProjection * vec4(position, 1.);
}`;

const fragmentSource = `
precision highp float;
varying vec4 ink;
varying vec4 stroke;
float line(float d, float width) {
  return 1. - smoothstep(width * .35, width, abs(d));
}
void main() {
  vec2 p = stroke.xy;
  float r = length(p);
  float kind = stroke.z;
  float t = stroke.w;
  vec3 tint = ink.rgb;
  float light = 0., core = 0., opacity = 0.;
  if (kind < .5) {
    // Diffuse light pool
    light = max(0., 1. - r*r);
    light *= light*light;
    opacity = light * .5;
  } else if (kind < 1.5) {
    // Plasma with a white-hot centre, braided currents and a soft corona
    float a = atan(p.y, p.x + .00001);
    float spin = sin(a*3. + 14.*r - t*9. + 0.8*sin(5.*a+t*3.));
    float edge = .47 + .05*spin + .035*cos(a*7. + t*11.);
    float heat = 1. - smoothstep(.02, edge, r);
    float curl = line(r - edge + .09, .05);
    float halo = max(0.,1.-r);
    light = 1.7*halo*halo + .8*curl + .45*(1.-smoothstep(edge-.1,edge,r));
    core = heat*heat*1.3 + curl*.42;
    tint = mix(tint, sqrt(tint), heat);
    opacity = max(halo*halo, 1.-smoothstep(edge-.06,edge,r));
  } else if (kind < 2.5) {
    // Lightning filament with a broad coloured falloff
    float d = abs(p.y);
    light = pow(max(0.,1.-d),3.) * 1.35;
    core = line(d,.19);
    opacity = min(1., light);
  } else if (kind < 3.5) {
    // Faceted four-point sparks
    float star = abs(p.x)+abs(p.y)+abs(p.x*p.y)*11.;
    core = line(star,.54);
    light = line(star,1.) + .7*line(r,.9);
    opacity = min(1.,light);
  } else {
    // A split outer ring, compass ticks, interlocking triangles and diamonds.
    float a = atan(p.y,p.x+.00001) + t;
    float sector = mod(a + .523599,1.047198)-.523599;
    float spoke = mod(a - t*2.3 + .06545,.1309)-.06545;
    float diamond = abs(r-.77)+abs(sector)*.55;
    float tri = r*cos(sector)-.56;
    float detail = line(diamond-.074,.019) + line(tri,.014)*smoothstep(.48,.55,r);
    detail += line(spoke,.018) * line(r-.847,.048);
    detail += line(r-.81,.009)*step(.14,abs(sector)) + line(r-.70,.012);
    float rim = line(r-.90,.016) + line(r-.45,.012);
    light = .55*line(r-.72,.28) + detail + rim;
    core = .48*rim + .25*detail;
    opacity = min(1., .9*(detail+rim)+.23*line(r-.72,.26));
  }
  // Premultiplied blending lets the corona add light around an opaque core.
  gl_FragColor = vec4(tint * light + vec3(core), opacity) * ink.a;
}`;

const pool = 0, plasma = 1, ray = 2, star = 3, seal = 4;
const fire = [1, .18, .014], gold = [1, .62, .07], ice = [.06, .48, 1];
const violet = [.57, .12, 1], pink = [1, .035, .38], mint = [.05, 1, .4];
// Normalized strokes, with positive Y up, matching the rune guide.
const glyphs = {
  Fireball: [[-.18,.28],[-.18,-.23],[.2,-.23]],
  'Lightning Bolt': [[-.21,.23],[.21,.23],[-.21,-.23],[.21,-.23]],
  Heal: [[-.22,.21],[0,-.26],[.22,.21]],
  Haste: [[-.15,.23],[.18,0],[-.15,-.23]],
  Blink: [[-.29,0],[.29,0]],
  Leap: [[-.22,-.21],[0,.26],[.22,-.21]],
  Barrier: [[0,.28],[.22,.16],[.16,-.12],[0,-.29],[-.16,-.12],[-.22,.16],[0,.28]],
};
const school = {
  Fireball: fire, 'Lightning Bolt': ice, Heal: mint, Haste: [.06, .94, .96],
  Blink: [.14, .52, 1], Leap: gold, Barrier: [.14, .8, 1], Burst: violet,
};

// Bounded storage even during overlapping chain strikes. Keep the indices
// static and draw only the populated prefix of the vertex buffers.
const capacity = 640;
function createBatch(B, scene) {
  const mesh = new B.Mesh('spell light', scene);
  const material = new B.ShaderMaterial('spell ink', scene, { vertexSource, fragmentSource }, {
    attributes: ['position', 'color', 'brush'], uniforms: ['worldViewProjection'],
    needAlphaBlending: true,
  });
  material.backFaceCulling = false;
  material.disableDepthWrite = true;
  material.alphaMode = B.Engine.ALPHA_PREMULTIPLIED;
  mesh.material = material;
  mesh.isPickable = false;
  mesh.alwaysSelectAsActiveMesh = true;
  const positions = new Float32Array(capacity * 12);
  const colors = new Float32Array(capacity * 16);
  const brushes = new Float32Array(capacity * 16);
  const indices = new Uint16Array(capacity * 6);
  for (let i = 0; i < capacity; i++) {
    const k = i*4;
    indices.set([k,k+1,k+2,k,k+2,k+3], i*6);
  }
  mesh.setVerticesData('position', positions, true, 3);
  mesh.setVerticesData('color', colors, true, 4);
  mesh.setVerticesData('brush', brushes, true, 4);
  mesh.setIndices(indices);
  mesh.freezeWorldMatrix();
  let count = 0;
  function quad(x,y,z, ax,ay,az, bx,by,bz, kind,tint,alpha,phase = 0) {
    if (count === capacity || alpha <= 0) return;
    for (let i = 0; i < 4; i++) {
      const u = i === 0 || i === 3 ? -1 : 1, v = i < 2 ? -1 : 1;
      const k = count*4 + i, j = k*3, l = k*4;
      positions[j] = x + ax*u + bx*v;
      positions[j+1] = y + ay*u + by*v;
      positions[j+2] = z + az*u + bz*v;
      colors[l] = tint[0]; colors[l+1] = tint[1]; colors[l+2] = tint[2]; colors[l+3] = alpha;
      brushes[l] = u; brushes[l+1] = v; brushes[l+2] = kind; brushes[l+3] = phase;
    }
    count++;
  }
  function flush() {
    mesh.setEnabled(count > 0);
    if (!count) return;
    mesh.subMeshes[0].indexCount = count * 6;
    mesh.getVertexBuffer('position').updateDirectly(positions.subarray(0, count*12), 0);
    mesh.getVertexBuffer('color').updateDirectly(colors.subarray(0, count*16), 0);
    mesh.getVertexBuffer('brush').updateDirectly(brushes.subarray(0, count*16), 0);
    count = 0;
  }
  return { quad, flush };
}

function fork(start, end, steps, width) {
  const points = [start];
  const spread = Math.min(.31, Math.hypot(end.x-start.x, end.y-start.y, end.z-start.z)*.06);
  for (let i = 1; i < steps; i++) {
    const t = i/steps, amplitude = spread * Math.sin(t*Math.PI);
    const lerp = (a,b) => a+(b-a)*t + (Math.random()*2-1)*amplitude;
    points.push({ x:lerp(start.x,end.x), y:lerp(start.y,end.y), z:lerp(start.z,end.z) });
  }
  points.push(end);
  return { points, width };
}

export function createMagic(B, scene, reduced, canvas) {
  // The camera uses a fixed vertical field of view. Pull the seal inward
  // on narrow screens so the complete rune stays visible.
  const sealScale = () => canvas?.height ? Math.min(1, .86 * canvas.width / canvas.height) : 1;
  const { quad, flush } = createBatch(B, scene);
  const bolts = [], impacts = [];
  let cast, clock = 0;
  let rx = 1, rz = 0, ux = 0, uy = 1, uz = 0;
  function sprite(x,y,z,w,h,kind,tint,alpha,time) {
    quad(x,y,z,rx*w,0,rz*w,ux*h,uy*h,uz*h,kind,tint,alpha,time);
  }
  function ground(x,y,z,size,kind,tint,alpha,time) {
    quad(x,y,z,size,0,0,0,0,size,kind,tint,alpha,time);
  }
  function strike(start, end, jump) {
    if (bolts.length >= 10) bolts.shift();
    const main = fork(start, end, reduced.checked ? 1 : 18, jump ? .14 : .104);
    const paths = [main];
    if (!reduced.checked) {
      for (const i of [3, 7, 10, 13]) {
        const p = main.points[i+4];
        const side = i===3 || i===10 ? 1 : -1;
        const tip = { x:p.x + side*rx*.48, y:p.y + (i%3-1)*.41, z:p.z + side*rz*.48 };
        paths.push(fork(main.points[i], tip, 5, .043));
      }
    }
    bolts.push({ paths, age:0 });
  }
  function drawBolt(bolt, eye) {
    const fade = Math.min(1, (.24-bolt.age)*7);
    for (const { points, width } of bolt.paths) {
      for (let i = 1; i < points.length; i++) {
        const a = points[i-1], b = points[i];
        const dx = (b.x-a.x)*.5, dy = (b.y-a.y)*.5, dz = (b.z-a.z)*.5;
        const x = a.x-eye.x, y = a.y-eye.y, z = a.z-eye.z;
        // A ribbon perpendicular to the eye ray keeps its width while turning.
        const nx = dy*z-dz*y, ny = dz*x-dx*z, nz = dx*y-dy*x;
        const scale = width * Math.min(1, Math.hypot(x,y,z)*.42) / Math.max(.00001, Math.hypot(nx,ny,nz));
        quad(a.x+dx,a.y+dy,a.z+dz,dx*1.08,dy*1.08,dz*1.08,
          nx*scale,ny*scale,nz*scale,ray,ice,fade);
        if (!reduced.checked && i%3 === 0) sprite(b.x,b.y,b.z,width*2,width*2,star,ice,fade*.7);
      }
    }
  }

  function projectile(shot, viewer, mage) {
    const head = mage ? shot.position : emberSample(shot, viewer, 0);
    if (!head) return;
    const { x,y,z } = head;
    const distance = Math.hypot(x-viewer.x,y-eyeLevel(viewer),z-viewer.z);
    const scale = Math.min(1, distance * (mage ? 1.4 : .26));
    const tint = mage ? pink : fire;
    const size = (mage ? .42 : .36) * scale;
    if (!reduced.checked) {
      ground(x,.032,z,1.35,pool,tint,Math.max(0,.59-y*.17));
      const angle = clock * 9;
      for (let i = 10; i > 0; i--) {
        const t = i/10;
        const sample = mage ? null : emberSample(shot, viewer, i*.46);
        if (!mage && !sample) continue;
        const curl = angle-i*.58;
        const radius = (.1+t*.19)*scale*(mage ? 1 : Math.min(1,shot.age*5));
        const a = (sample?.x ?? x-shot.x*t*.8) + rx*Math.cos(curl)*radius;
        const b = (sample?.y ?? y) + Math.sin(curl)*radius + (mage ? 0 : t*.13);
        const c = (sample?.z ?? z-shot.z*t*.8) + rz*Math.cos(curl)*radius;
        const s = size*(1-.78*t)*(mage ? 1 : Math.min(1,shot.age*6));
        sprite(a,b,c,s*.86,s,pool,tint,.68*(1-t*.8));
        sprite(a,b,c,s*.26,s*.44,star,mage ? pink : gold,.9-t*.5);
      }
      sprite(x,y,z,size*1.62,size*1.62,pool,tint,.36);
    }
    sprite(x,y,z,size,size,plasma,tint,1,reduced.checked ? 0 : clock);
  }

  function drawImpact({ x,z,age,tint }) {
    const t = age/.4;
    const size = .44 + t*.98;
    sprite(x,1.32,z,size,size,pool,tint,(1-t)**2);
    ground(x,.034,z,size*1.6,pool,tint,.62*(1-t));
    for (let i = 0; i < 17; i++) {
      const angle = i*2.4;
      const radius = (.15 + t*(.72 + i%4*.23));
      const y = 1.3 + t*((i*7)%11*.34-1) - t*t;
      const w = (.074 + i%3*.045)*(1-t);
      sprite(x+Math.sin(angle)*radius,y,z+Math.cos(angle)*radius,w,w*1.6,star,tint,1-t*t);
    }
  }

  function drawCast(eye, pitch) {
    const { spell,age } = cast;
    const t = age/.66, fade = 1-t*t;
    const tint = school[spell];
    // Place the seal below the sight line on the dominant side of the view.
    const fit = sealScale();
    const x = eye.x-rz*uy+rx*.32*fit-ux*.166;
    const y = eye.y-Math.sin(pitch)-uy*.166;
    const z = eye.z+rx*uy+rz*.32*fit-uz*.166;
    const size = fit*(.077+.047*(1-(1-t)**4));
    sprite(x,y,z,size,size,seal,tint,fade,t*.6);
    const glyph = glyphs[spell];
    if (glyph) {
      for (let i=1; i<glyph.length; i++) {
        const [a,b] = glyph[i-1], [c,d] = glyph[i];
        const u = (c+a)*size*.5, v = (b+d)*size*.5;
        const dx = (c-a)*size*.5, dy = (d-b)*size*.5;
        const w = size*.116/Math.hypot(dx,dy);
        quad(x+rx*u+ux*v,y+uy*v,z+rz*u+uz*v,
          rx*dx+ux*dy,uy*dy,rz*dx+uz*dy,
          (ux*dx-rx*dy)*w,uy*dx*w,(uz*dx-rz*dy)*w,ray,tint,fade);
      }
    } else sprite(x,y,z,size*.5,size*.5,star,tint,fade);
    for (let i=0; i<12; i++) {
      const a = i*2.4 + t*.45, radius = size*(.52+t*(.8+i%3*.18));
      const u = Math.cos(a)*radius, v = Math.sin(a)*radius;
      sprite(x+rx*u+ux*v,y+uy*v,z+rz*u+uz*v,.009,.014,star,tint,fade);
    }
    if (['Heal','Leap','Haste','Blink'].includes(spell)) {
      const rise = spell === 'Heal';
      for (let i=0; i<24; i++) {
        const u = (i%2 ? -1 : 1)*(.19+.38*((i*13)%23)/23);
        const v = ((i*7)%24)/24*.78-.49 + (rise ? t*.48 : -.31*t);
        const w = (.006 + (i%4)*.003)*fade;
        sprite(eye.x-rz*uy+rx*u+ux*v,eye.y-Math.sin(pitch)+uy*v,
          eye.z+rx*uy+rz*u+uz*v,w,w*(rise ? 1.6 : 4),star,tint,fade);
      }
    }
  }

  function render(run, viewer, {yaw,pitch}, seconds) {
    clock += seconds;
    rx = Math.cos(yaw); rz = -Math.sin(yaw);
    ux = -rz*Math.sin(pitch); uy = Math.cos(pitch); uz = rx*Math.sin(pitch);
    const eye = {x:viewer.x,y:eyeLevel(viewer),z:viewer.z};
    for (const enemy of run.enemies) {
      ground(enemy.x,.022,enemy.z,.86,pool,[0,0,0],.84);
    }
    // Draw the hostile projectiles first, even if a large volley fills the batch.
    for (const orb of run.orbs) projectile(orb,viewer,true);
    for (const shot of run.fireballs) projectile(shot,viewer,false);
    for (let i=bolts.length-1; i>=0; i--) {
      const bolt = bolts[i];
      if (bolt.age >= .24) bolts.splice(i,1);
      else { drawBolt(bolt, eye); bolt.age += seconds; }
    }
    for (let i=impacts.length-1; i>=0; i--) {
      const hit = impacts[i];
      if (hit.age >= .4 || reduced.checked) impacts.splice(i,1);
      else { drawImpact(hit); hit.age += seconds; }
    }
    if (cast && (cast.age >= .66 || reduced.checked)) cast = null;
    if (cast) {
      drawCast(eye, pitch);
      cast.age += seconds;
    }
    const age = duel.burstCooldown - run.burstLeft;
    if (run.burst && age < .62 && !reduced.checked) {
      const {x,z} = run.burst;
      const r = duel.burstRadius * (1-(1-Math.min(1,age/.36))**2);
      ground(x,.045,z,r/.9,seal,violet,1-age/.62,age);
      for (let i=0; i<32; i++) {
        const a = i*Math.PI/16;
        sprite(x+r*Math.cos(a),.12+age*(1+i%5),z+r*Math.sin(a),.12,.42,star,violet,1-age/.62);
      }
    }
    flush();
  }

  return {
    render,
    cast(spell) { if (!reduced.checked) cast = {spell,age:0}; },
    impact(hits, kind) {
      if (reduced.checked) return;
      for (const hit of hits) {
        if (impacts.length >= 8) impacts.shift();
        impacts.push({x:hit.x,z:hit.z,age:0,tint:kind === 'bolt' ? ice : fire});
      }
    },
    flash(player, {yaw,pitch}, end) {
      const sin = Math.sin(yaw), cos = Math.cos(yaw);
      const forward = Math.cos(pitch)-.166*Math.sin(pitch);
      const offset = .32 * sealScale();
      strike({
        x:player.x+sin*forward+cos*offset,
        y:eyeLevel(player)-Math.sin(pitch)-.166*Math.cos(pitch),
        z:player.z+cos*forward-sin*offset,
      },end,false);
    },
    jump(source,target) {
      strike({x:source.x,y:1.4,z:source.z},{x:target.x,y:1.4,z:target.z},true);
    },
    clear() { cast = null; bolts.length = impacts.length = 0; flush(); },
  };
}

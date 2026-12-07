// scenes/3d/lib/gpu.js -- the GPU Short's actors on the "Cut-away" look (cut.js keeps the shared helpers): the studio,
// a graphics card of our own design whose cover opens like two doors, the GPU die with its 16,384 cores, a 16-core
// CPU die, a game screen that breaks into pixels, CUDA threads in warps of 32, grids of numbers, a tensor core,
// server racks and the small gaming cards of 2012.
//
// Everything is a pure function of time: nothing here reads a clock or Math.random (rng(seed) is deterministic).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { rng, ramp, ease, clamp01, lerp } from '/scenes/web/runtime.js';
import { canvasTex, glowTex, radialTex, vec } from './cut.js';

export { vec };
const col = (h) => new THREE.Color(h);
export const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export function makeCam(fov = 34) {
  return new THREE.PerspectiveCamera(fov, 1080 / 1920, 0.005, 300);
}
export function setCam(camera, a, b, u) {
  camera.position.lerpVectors(a.p, b.p, u);
  const t = a.t.clone().lerp(b.t, u);
  camera.lookAt(t);
  camera.updateMatrixWorld();
  return t;
}
export function camPath(camera, t, keys, fn = ease.inOut) {
  if (t <= keys[0][0]) return setCam(camera, keys[0][1], keys[0][1], 0);
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) {
      const f = keys[i][2] || fn;
      return setCam(camera, keys[i - 1][1], keys[i][1], f(clamp01((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]))));
    }
  }
  const last = keys[keys.length - 1][1];
  return setCam(camera, last, last, 0);
}

// ---------------------------------------------------------------- the studio
export function techStage(renderer, pal) {
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  scene.add(new THREE.HemisphereLight(0xdfe6f5, 0x1b1512, 0.35));
  const key = new THREE.DirectionalLight(0xfff0e0, 2.3);
  key.position.set(-4, 6, 5);
  const rim = new THREE.DirectionalLight(0x9cc2ff, 2.6);
  rim.position.set(5, 3, -5);
  const fill = new THREE.DirectionalLight(0xffd8bd, 0.45);
  fill.position.set(4, -2, 6);
  scene.add(key, rim, fill);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: radialTex(pal.bg_glow, pal.bg), depthWrite: false, fog: false }));
  glow.renderOrder = -10;
  scene.add(glow);
  return {
    scene, key, rim, fill,
    frame(camera, target, size = 26) {
      const dir = target.clone().sub(camera.position).normalize();
      glow.position.copy(target).addScaledVector(dir, 9);
      glow.scale.setScalar(size);
      glow.quaternion.copy(camera.quaternion);
    },
    /** A slow light sweep across metal: the key light swings round the subject and back (phase u, period 1). It is
     *  smooth across u = 0, so a scene can run it on negative time (S05 ends at 0 for the loop). */
    sweep(u) {
      const a = -0.9 * Math.cos(2 * Math.PI * u);
      key.position.set(6 * Math.sin(a), 6, 6 * Math.cos(a));
    },
  };
}

// ---------------------------------------------------------------- textures
export function pcbTexture(pal, seed = 3) {
  return canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = pal.pcb;
    g.fillRect(0, 0, w, h);
    const R = rng(seed);
    g.strokeStyle = 'rgba(120,200,160,0.22)';
    g.lineCap = 'round';
    for (let i = 0; i < 220; i++) {                       // copper traces under the solder mask
      let x = R() * w, y = R() * h;
      g.lineWidth = 1 + R() * 2.5;
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 4; k++) {
        if (R() < 0.5) x += (R() - 0.5) * 160; else y += (R() - 0.5) * 120;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = 'rgba(224,178,92,0.75)';               // vias
    for (let i = 0; i < 500; i++) { g.beginPath(); g.arc(R() * w, R() * h, 1.6, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = 'rgba(240,240,230,0.35)';             // silkscreen outlines
    g.lineWidth = 2;
    for (let i = 0; i < 40; i++) g.strokeRect(R() * w, R() * h, 10 + R() * 40, 6 + R() * 20);
  });
}

function brushedTexture(base, seed = 9) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const R = rng(seed);
    for (let i = 0; i < 1400; i++) {
      const y = R() * h, a = 0.03 + R() * 0.05;
      g.strokeStyle = R() < 0.5 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`;
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y + (R() - 0.5) * 4); g.stroke();
    }
  }, { wrap: true });
}

/** Our own game frame: a night road toward a striped sun, a red racer on it (the picture the screen and die show). */
export function gameFrame(w = 960, h = 540, phase = 0) {
  return (g) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.62);
    sky.addColorStop(0, '#120b2e');
    sky.addColorStop(0.55, '#5b1d63');
    sky.addColorStop(1, '#ff7a3d');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    // the sun, cut by stripes
    const sx = w * 0.5, sy = h * 0.5, sr = h * 0.27;
    const sun = g.createLinearGradient(0, sy - sr, 0, sy + sr);
    sun.addColorStop(0, '#ffe36e');
    sun.addColorStop(1, '#ff4e7a');
    g.fillStyle = sun;
    g.beginPath(); g.arc(sx, sy, sr, Math.PI, 0); g.fill();
    g.fillStyle = '#5b1d63';
    for (let k = 0; k < 5; k++) g.fillRect(sx - sr, sy - sr * 0.45 + k * sr * 0.12, 2 * sr, sr * (0.02 + 0.012 * k));
    // mountains
    g.fillStyle = '#2a1240';
    g.beginPath(); g.moveTo(0, h * 0.62);
    const R = rng(4);
    for (let x = 0; x <= w; x += w / 16) g.lineTo(x, h * (0.46 + 0.12 * R()));
    g.lineTo(w, h * 0.62); g.fill();
    // ground and the road
    g.fillStyle = '#0d0820';
    g.fillRect(0, h * 0.62, w, h);
    g.strokeStyle = '#ff3fa4';
    g.lineWidth = 2;
    for (let k = 0; k < 9; k++) {                     // the grid (it scrolls toward us with phase)
      const y = h * 0.62 + (h * 0.38) * ((((k + phase) % 8) / 8) ** 2);
      g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke();
    }
    for (let k = -10; k <= 10; k++) { g.beginPath(); g.moveTo(sx + k * 14, h * 0.62); g.lineTo(sx + k * 150, h); g.stroke(); }
    g.fillStyle = '#1b1530';
    g.beginPath(); g.moveTo(sx - 18, h * 0.62); g.lineTo(sx + 18, h * 0.62); g.lineTo(sx + w * 0.34, h); g.lineTo(sx - w * 0.34, h); g.fill();
    g.fillStyle = '#ffd36e';
    for (let k = 0; k < 6; k++) {                     // centre line dashes
      const kk = (k + phase * 0.75) % 6;
      const y0 = h * 0.62 + (h * 0.38) * ((kk / 6) ** 1.6), y1 = h * 0.62 + (h * 0.38) * ((Math.min(kk + 0.5, 6) / 6) ** 1.6);
      const w0 = 2 + 10 * (y0 - h * 0.62) / (h * 0.38), w1 = 2 + 10 * (y1 - h * 0.62) / (h * 0.38);
      g.beginPath(); g.moveTo(sx - w0, y0); g.lineTo(sx + w0, y0); g.lineTo(sx + w1, y1); g.lineTo(sx - w1, y1); g.fill();
    }
    // the racer (seen from behind)
    const cx = w * 0.5, cy = h * 0.86, cw = w * 0.2;
    g.fillStyle = '#e8322f';
    g.beginPath();
    g.moveTo(cx - cw * 0.5, cy + cw * 0.12);
    g.lineTo(cx - cw * 0.46, cy - cw * 0.08);
    g.lineTo(cx - cw * 0.28, cy - cw * 0.2);
    g.lineTo(cx + cw * 0.28, cy - cw * 0.2);
    g.lineTo(cx + cw * 0.46, cy - cw * 0.08);
    g.lineTo(cx + cw * 0.5, cy + cw * 0.12);
    g.closePath(); g.fill();
    g.fillStyle = '#3a1b3a';
    g.fillRect(cx - cw * 0.26, cy - cw * 0.17, cw * 0.52, cw * 0.08);                 // rear window
    g.fillStyle = '#ff5a5a';
    g.fillRect(cx - cw * 0.44, cy - cw * 0.04, cw * 0.18, cw * 0.05);                 // tail lights
    g.fillRect(cx + cw * 0.26, cy - cw * 0.04, cw * 0.18, cw * 0.05);
    g.fillStyle = '#100a18';
    g.fillRect(cx - cw * 0.47, cy + cw * 0.1, cw * 0.14, cw * 0.08);                  // tyres
    g.fillRect(cx + cw * 0.33, cy + cw * 0.1, cw * 0.14, cw * 0.08);
  };
}

/** Pixel colours of the game frame at n x m (row-major, top row first), as linear THREE.Colors. */
export function gamePixels(n, m, phase = 0) {
  const c = document.createElement('canvas');
  c.width = 960; c.height = 540;
  gameFrame(960, 540, phase)(c.getContext('2d'));
  const s = document.createElement('canvas');
  s.width = n; s.height = m;
  const sg = s.getContext('2d');
  sg.imageSmoothingEnabled = true;
  sg.imageSmoothingQuality = 'high';
  sg.drawImage(c, 0, 0, n, m);
  const d = sg.getImageData(0, 0, n, m).data;
  const out = [];
  for (let i = 0; i < n * m; i++) out.push(new THREE.Color().setRGB(d[4 * i] / 255, d[4 * i + 1] / 255, d[4 * i + 2] / 255, THREE.SRGBColorSpace));
  return out;
}

// ---------------------------------------------------------------- the graphics card (our own design)
export const CARD = { L: 3.0, H: 1.22, fans: [-0.74, 0.74], fanR: 0.43 };

function roundedRect(x0, y0, x1, y1, r) {
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}

function makeFan(pal, mats) {
  const g = new THREE.Group();
  const spin = new THREE.Group();
  g.add(spin);
  const bs = new THREE.Shape();
  bs.moveTo(0.075, -0.035);
  bs.quadraticCurveTo(0.22, -0.1, 0.39, -0.035);
  bs.quadraticCurveTo(0.405, 0.05, 0.37, 0.1);
  bs.quadraticCurveTo(0.22, 0.06, 0.075, 0.035);
  bs.closePath();
  const bg = new THREE.ExtrudeGeometry(bs, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 12 });
  const n = 11;
  for (let k = 0; k < n; k++) {
    const holder = new THREE.Group();
    holder.rotation.z = (k / n) * Math.PI * 2;
    const blade = new THREE.Mesh(bg, mats.blade);
    blade.rotation.x = 0.38;                      // pitch
    holder.add(blade);
    spin.add(holder);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.05, 48), mats.hub);
  hub.rotation.x = Math.PI / 2;
  hub.position.z = 0.01;
  spin.add(hub);
  const cap = new THREE.Mesh(new THREE.CircleGeometry(0.07, 48), mats.cap);
  cap.position.z = 0.036;
  spin.add(cap);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(CARD.fanR - 0.015, 0.012, 12, 96), mats.ring);
  g.add(ring);
  return { g, spin };
}

/** The card: PCB, gold fingers, chip package, memory, heatsink, heat pipes, and a cover (shroud + fans + fins) that
 *  opens as two doors. lite = a small, closed version (the 2012 cards). */
export function makeCard(pal, { lite = false } = {}) {
  const { L, H } = CARD;
  const group = new THREE.Group();
  const mats = {
    shroud: new THREE.MeshPhysicalMaterial({ color: col(pal.shroud), map: brushedTexture('#80858c'), metalness: 0.75,
      roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 }),
    edge: new THREE.MeshPhysicalMaterial({ color: col(pal.shroud_edge), metalness: 0.9, roughness: 0.22 }),
    blade: new THREE.MeshPhysicalMaterial({ color: col('#121417'), roughness: 0.5, metalness: 0.0, clearcoat: 0.4, side: THREE.DoubleSide }),
    hub: new THREE.MeshPhysicalMaterial({ color: col('#1b1e22'), roughness: 0.35, metalness: 0.4 }),
    cap: new THREE.MeshPhysicalMaterial({ color: col('#2c3138'), roughness: 0.25, metalness: 0.85 }),
    ring: new THREE.MeshPhysicalMaterial({ color: col('#0f1113'), roughness: 0.4, metalness: 0.3 }),
    led: new THREE.MeshBasicMaterial({ color: col(pal.accent).multiplyScalar(2.2) }),
    fin: new THREE.MeshStandardMaterial({ color: col(pal.fin), metalness: 0.9, roughness: 0.3 }),
    copper: new THREE.MeshStandardMaterial({ color: col(pal.copper), metalness: 0.95, roughness: 0.25 }),
    pcb: new THREE.MeshStandardMaterial({ map: pcbTexture(pal), roughness: 0.5, metalness: 0.15 }),
    gold: new THREE.MeshStandardMaterial({ color: col(pal.gold), metalness: 1.0, roughness: 0.25 }),
    chip: new THREE.MeshStandardMaterial({ color: col('#121316'), roughness: 0.45, metalness: 0.2 }),
    sub: new THREE.MeshStandardMaterial({ color: col('#2a3a22'), roughness: 0.5, metalness: 0.3 }),
  };
  // PCB with gold fingers and the power connector
  const pcb = new THREE.Mesh(new RoundedBoxGeometry(L - 0.04, H - 0.06, 0.04, 2, 0.01), mats.pcb);
  pcb.position.z = -0.24;
  group.add(pcb);
  const fingers = new THREE.InstancedMesh(new THREE.BoxGeometry(0.018, 0.08, 0.045), mats.gold, 46);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 46; i++) { m4.makeTranslation(-1.1 + i * 0.032, -H / 2 - 0.02, -0.24); fingers.setMatrixAt(i, m4); }
  group.add(fingers);
  const power = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.12, 0.1, 2, 0.015), mats.chip);
  power.position.set(1.05, H / 2 - 0.02, -0.17);
  group.add(power);

  // chip package (substrate, die, memory chips) at the centre, under the cover
  const pkg = new THREE.Group();
  pkg.position.set(0, 0, -0.215);
  const sub = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.62, 0.025, 2, 0.006), mats.sub);
  pkg.add(sub);
  const mems = [];
  for (const [x, y] of [[-0.48, 0.26], [-0.48, -0.26], [0.48, 0.26], [0.48, -0.26], [-0.26, 0.48], [0.26, 0.48], [-0.26, -0.48], [0.26, -0.48]]) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(0.17, 0.12, 0.02, 2, 0.004), mats.chip);
    m.position.set(x, y, 0.0);
    pkg.add(m);
    mems.push(m);
  }
  group.add(pkg);

  // the cover: two doors, hinged at the card's two ends
  const doors = [];
  const fans = [];
  if (!lite) {
    for (const side of [-1, 1]) {
      const hinge = new THREE.Group();
      hinge.position.set(side * L / 2, 0, 0.1);
      group.add(hinge);
      const door = new THREE.Group();
      door.position.set(-side * L / 2, 0, -0.1);   // door coords = card coords
      hinge.add(door);
      // shroud plate with a fan hole
      const x0 = side < 0 ? -L / 2 : 0.004, x1 = side < 0 ? -0.004 : L / 2;
      const shape = roundedRect(x0, -H / 2, x1, H / 2, 0.09);
      const fx = CARD.fans[side < 0 ? 0 : 1];
      const hole = new THREE.Path();
      hole.absarc(fx, 0, CARD.fanR, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      const sg = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.025, bevelSize: 0.025, bevelSegments: 4, curveSegments: 48 });
      sg.translate(0, 0, 0.17);
      const uv = sg.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / L + 0.5, uv.getY(i) / H + 0.5);
      door.add(new THREE.Mesh(sg, mats.shroud));
      // a brushed rim round the hole and the cinnabar light bar along the top edge
      const rim = new THREE.Mesh(new THREE.TorusGeometry(CARD.fanR + 0.012, 0.016, 12, 96), mats.edge);
      rim.position.set(fx, 0, 0.246);
      door.add(rim);
      const led = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0) - 0.25, 0.018, 0.01), mats.led);
      led.position.set((x0 + x1) / 2 + side * 0.04, H / 2 - 0.07, 0.25);
      door.add(led);
      // side skirt
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x1 - x0) - 0.06, 0.03, 0.36), mats.shroud);
      skirt.position.set((x0 + x1) / 2, H / 2 - 0.02, 0.02);
      door.add(skirt);
      const skirt2 = skirt.clone();
      skirt2.position.y = -H / 2 + 0.02;
      door.add(skirt2);
      // the fan
      const fan = makeFan(pal, mats);
      fan.g.position.set(fx, 0, 0.19);
      door.add(fan.g);
      fans.push(fan);
      // the fin stack under this half
      const nf = 38;
      const fins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.01, H - 0.16, 0.26), mats.fin, nf);
      for (let i = 0; i < nf; i++) {
        m4.makeTranslation(x0 + 0.08 + i * (Math.abs(x1 - x0) - 0.16) / (nf - 1), 0, -0.03);
        fins.setMatrixAt(i, m4);
      }
      door.add(fins);
      // heat pipes along this half
      for (let k = 0; k < 3; k++) {
        const y = -0.3 + k * 0.3;
        const xa = side < 0 ? x0 + 0.1 : x1 - 0.1;
        const curve = new THREE.CatmullRomCurve3([vec(0.0, y * 0.4, -0.16), vec(xa * 0.5, y, -0.14), vec(xa, y, -0.12), vec(xa + side * 0.02, y + 0.05, 0.02)]);
        door.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.022, 10, false), mats.copper));
      }
      doors.push(hinge);
    }
  } else {
    const shape = roundedRect(-L / 2, -H / 2, L / 2, H / 2, 0.09);
    for (const fx of CARD.fans) { const hole = new THREE.Path(); hole.absarc(fx, 0, CARD.fanR, 0, Math.PI * 2, true); shape.holes.push(hole); }
    const sg = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 3, curveSegments: 32 });
    sg.translate(0, 0, 0.17);
    group.add(new THREE.Mesh(sg, mats.shroud));
    for (const fx of CARD.fans) {
      const fan = makeFan(pal, mats);
      fan.g.position.set(fx, 0, 0.19);
      group.add(fan.g);
      fans.push(fan);
    }
    const body = new THREE.Mesh(new THREE.BoxGeometry(L - 0.1, H - 0.1, 0.36), mats.fin);
    body.position.z = -0.03;
    group.add(body);
  }
  return {
    group, pkg, doors, fans, mats,
    /** open 0..1 swings the doors out; spin = fan angle (rad) */
    set({ open = 0, spin = 0 } = {}) {
      const a = ease.inOut(clamp01(open)) * 1.75;
      if (doors.length) { doors[0].rotation.y = -a; doors[1].rotation.y = a; }
      for (const [i, f] of fans.entries()) f.spin.rotation.z = spin * (i ? -1 : 1) + i * 0.7;
      for (const d of doors) d.visible = open < 0.995;
    },
  };
}

// ---------------------------------------------------------------- the GPU die: 128 SMs x 128 cores = 16,384 cores
// Core grid in "core units": an SM is 8 x 16 cores; 16 x 8 SMs with 2-unit gutters; an L2 band across the middle.
export const DIE = (() => {
  const SMW = 8, SMH = 16, NX = 16, NY = 8, GX = 2, GY = 2, L2 = 8;
  const W = NX * SMW + (NX - 1) * GX, Hh = NY * SMH + (NY - 1) * GY + L2;
  return { SMW, SMH, NX, NY, GX, GY, L2, W, H: Hh, N: NX * NY * SMW * SMH, cols: NX * SMW, rows: NY * SMH };
})();

const CORE_VS = `
attribute vec3 aCol; attribute float aGlow;
varying vec3 vCol; varying float vGlow; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main(){
  vCol = aCol; vGlow = aGlow; vUv = uv;
  vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  vN = normalize(normalMatrix * mat3(instanceMatrix) * normal); vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const CORE_FS = `
uniform vec3 uOff; uniform float uBoost;
varying vec3 vCol; varying float vGlow; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main(){
  vec3 n = normalize(vN);
  float lit = 0.55 + 0.45 * max(dot(n, normalize(vec3(-0.3, 0.5, 0.8))), 0.0);
  float spec = pow(max(dot(n, normalize(vec3(-0.3, 0.5, 0.8) + vV)), 0.0), 40.0);
  vec2 d = abs(vUv - 0.5);
  float inner = 1.0 - smoothstep(0.3, 0.5, max(d.x, d.y));
  vec3 off = uOff * lit + vec3(0.25) * spec;
  vec3 on = vCol * uBoost * (0.55 + 0.45 * inner);
  gl_FragColor = vec4(mix(off, on, clamp(vGlow, 0.0, 1.0)) + vCol * max(vGlow - 1.0, 0.0) * uBoost, 1.0);
}`;

function dieTexture(pal, size, layout) {
  return canvasTex(1024, 1024, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#20263d');
    gr.addColorStop(0.5, '#151a2c');
    gr.addColorStop(1, '#232a44');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    const R = rng(21);
    g.strokeStyle = 'rgba(110,130,210,0.16)';
    g.lineWidth = 1;
    for (let i = 0; i < 900; i++) {                       // fine wiring
      const x = R() * w, y = R() * h, horiz = R() < 0.5, l = 10 + R() * 60;
      g.beginPath(); g.moveTo(x, y); g.lineTo(horiz ? x + l : x, horiz ? y : y + l); g.stroke();
    }
    // the SM blocks, the L2 band and the memory interfaces round the edge
    const s = w / layout.extent;
    g.strokeStyle = 'rgba(140,160,230,0.45)';
    g.lineWidth = 2;
    for (const b of layout.blocks) g.strokeRect(b.x0 * s, b.y0 * s, (b.x1 - b.x0) * s, (b.y1 - b.y0) * s);
    g.fillStyle = 'rgba(87,103,168,0.28)';
    g.fillRect(layout.l2.x0 * s, layout.l2.y0 * s, (layout.l2.x1 - layout.l2.x0) * s, (layout.l2.y1 - layout.l2.y0) * s);
    g.fillStyle = 'rgba(180,190,230,0.12)';
    for (let k = 0; k < 64; k++) g.fillRect((layout.l2.x0 + k * (layout.l2.x1 - layout.l2.x0) / 64) * s, layout.l2.y0 * s + 4, 3, (layout.l2.y1 - layout.l2.y0) * s - 8);
    g.fillStyle = 'rgba(224,178,92,0.35)';
    for (let k = 0; k < 24; k++) {
      g.fillRect(8 + k * (w - 16) / 24, 4, (w - 16) / 24 - 6, 10);
      g.fillRect(8 + k * (w - 16) / 24, h - 14, (w - 16) / 24 - 6, 10);
    }
  });
}

/** The GPU die, centred at the origin, face +z. size = edge length (world units). */
export function makeDie(pal, { size = 0.44 } = {}) {
  const group = new THREE.Group();
  const M = 8;                                        // margin, core units
  const extent = Math.max(DIE.W, DIE.H) + 2 * M;
  const p = size / extent;                            // core pitch
  const x0 = -DIE.W / 2, y0 = DIE.H / 2;
  const pos = [];                                     // core centres (core units, y up), index = r * cols + c
  const blocks = [];
  for (let sy = 0; sy < DIE.NY; sy++) {
    for (let sx = 0; sx < DIE.NX; sx++) {
      const bx = x0 + sx * (DIE.SMW + DIE.GX);
      const by = y0 - sy * (DIE.SMH + DIE.GY) - (sy >= DIE.NY / 2 ? DIE.L2 : 0);
      blocks.push({ x0: bx + extent / 2 - 0.5, y0: extent / 2 - by - 0.5, x1: bx + DIE.SMW + extent / 2 - 0.5, y1: extent / 2 - by + DIE.SMH - 0.5 });
    }
  }
  const l2top = y0 - (DIE.NY / 2) * (DIE.SMH + DIE.GY) + DIE.GY;
  const layout = { extent, blocks, l2: { x0: extent / 2 + x0, x1: extent / 2 - x0, y0: extent / 2 - l2top + 1, y1: extent / 2 - l2top + DIE.L2 - 1 } };
  for (let r = 0; r < DIE.rows; r++) {
    for (let c = 0; c < DIE.cols; c++) {
      const sx = Math.floor(c / DIE.SMW), sy = Math.floor(r / DIE.SMH);
      const x = x0 + c + sx * DIE.GX + 0.5;
      const y = y0 - r - sy * DIE.GY - (sy >= DIE.NY / 2 ? DIE.L2 : 0) - 0.5;
      pos.push([x, y]);
    }
  }
  // the die body
  const body = new THREE.Mesh(new RoundedBoxGeometry(size, size, size * 0.03, 2, size * 0.004),
    new THREE.MeshPhysicalMaterial({ color: col('#1a1f33'), metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }));
  group.add(body);
  const top = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.985, size * 0.985),
    new THREE.MeshPhysicalMaterial({ map: dieTexture(pal, size, layout), metalness: 0.5, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.0 }));
  top.position.z = size * 0.0151;
  group.add(top);
  // the cores
  const geo = new THREE.BoxGeometry(p * 0.78, p * 0.78, p * 0.35);
  const aCol = new Float32Array(DIE.N * 3), aGlow = new Float32Array(DIE.N);
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 3));
  geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(aGlow, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uOff: { value: col('#2f3756') }, uBoost: { value: 2.6 } },
    vertexShader: CORE_VS, fragmentShader: CORE_FS,
  });
  const cores = new THREE.InstancedMesh(geo, mat, DIE.N);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < DIE.N; i++) {
    m4.makeTranslation(pos[i][0] * p, pos[i][1] * p, size * 0.0151 + p * 0.18);
    cores.setMatrixAt(i, m4);
  }
  cores.frustumCulled = false;
  group.add(cores);
  const mint = col(pal.core);
  // the game picture, sampled at one colour per core (its own grid, so the SM gutters show as gaps)
  let picture = null;
  return {
    group, cores, size, p, pos, N: DIE.N, mint,
    /** fn(i, x, y) -> glow (0..2), colour into c (THREE.Color, preset to mint) */
    paint(fn) {
      const c = new THREE.Color();
      for (let i = 0; i < DIE.N; i++) {
        c.copy(mint);
        const gl = fn(i, pos[i][0] / (extent / 2), pos[i][1] / (extent / 2), c);
        aGlow[i] = gl;
        aCol[3 * i] = c.r; aCol[3 * i + 1] = c.g; aCol[3 * i + 2] = c.b;
      }
      geo.attributes.aCol.needsUpdate = true;
      geo.attributes.aGlow.needsUpdate = true;
    },
    picture() {
      if (!picture) {
        const px = gamePixels(DIE.cols, DIE.rows);
        picture = px;
      }
      return picture;
    },
    /** world position of a core */
    coreWorld(i) { group.updateMatrixWorld(true); return group.localToWorld(vec(pos[i][0] * p, pos[i][1] * p, size * 0.02)); },
  };
}

// ---------------------------------------------------------------- the CPU die: 16 big cores in two rows round an L3 band
export function makeCPU(pal, { size = 0.44 } = {}) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(size, size * 0.8, size * 0.03, 2, size * 0.004),
    new THREE.MeshPhysicalMaterial({ color: col('#20232d'), metalness: 0.6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.08 }));
  group.add(body);
  const l3 = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.92, size * 0.14), new THREE.MeshPhysicalMaterial({
    map: canvasTex(512, 80, (g, w, h) => { g.fillStyle = '#2b2f3e'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(200,190,170,0.18)'; for (let k = 0; k < 48; k++) g.fillRect(k * w / 48 + 2, 6, w / 48 - 4, h - 12); }),
    metalness: 0.4, roughness: 0.35 }));
  l3.position.z = size * 0.0152;
  group.add(l3);
  const coreTex = canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3a3324'; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgba(255,220,170,0.12)';
    g.fillRect(14, 14, w * 0.55, h * 0.45);                         // execution units
    g.fillRect(w * 0.62, 14, w * 0.32, h * 0.7);                    // L2
    g.fillRect(14, h * 0.55, w * 0.55, h * 0.38);                   // decoders
    g.strokeStyle = 'rgba(255,230,190,0.35)'; g.lineWidth = 3; g.strokeRect(6, 6, w - 12, h - 12);
    const R = rng(5);
    g.strokeStyle = 'rgba(255,230,190,0.14)'; g.lineWidth = 1;
    for (let i = 0; i < 120; i++) { const x = R() * w, y = R() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (R() - 0.5) * 50, y); g.stroke(); }
  });
  const cores = [];
  const cw = size * 0.105, ch = size * 0.27;
  for (let row = 0; row < 2; row++) {
    for (let k = 0; k < 8; k++) {
      const mat = new THREE.MeshPhysicalMaterial({ map: coreTex, color: col('#ffffff'), emissive: col(pal.cpu_core), emissiveIntensity: 0,
        metalness: 0.3, roughness: 0.35, clearcoat: 0.8 });
      const m = new THREE.Mesh(new RoundedBoxGeometry(cw, ch, size * 0.02, 2, size * 0.004), mat);
      m.position.set(-size * 0.4 + k * size * 0.114, (row ? -1 : 1) * size * 0.215, size * 0.02);
      group.add(m);
      cores.push(m);
    }
  }
  return {
    group, cores, size,
    /** glow per core (0..1.5) */
    set(glows) { for (const [i, c] of cores.entries()) c.material.emissiveIntensity = 3.2 * (glows[i] ?? 0); },
  };
}

// ---------------------------------------------------------------- the game screen and its pixels
export const SCR = { n: 64, m: 36, w: 1.6 };
export function makeScreen(pal) {
  const group = new THREE.Group();
  const { n, m, w } = SCR;
  const h = w * m / n, p = w / n;
  const px = gamePixels(n, m);
  const geo = new THREE.PlaneGeometry(p * 0.9, p * 0.9);
  const aCol = new Float32Array(n * m * 3), aGlow = new Float32Array(n * m);
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 3));
  geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(aGlow, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uFlash: { value: col('#ffffff') } },
    vertexShader: `attribute vec3 aCol; attribute float aGlow; varying vec3 vCol; varying float vG; varying vec2 vUv;
      void main(){ vCol = aCol; vG = aGlow; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vCol; varying float vG; varying vec2 vUv; uniform vec3 uFlash;
      void main(){ vec2 d = abs(vUv - 0.5); float e = smoothstep(0.5, 0.36, max(d.x, d.y));
        vec3 c = vCol * (1.15 + 0.25 * e) + uFlash * vG * 1.6;
        gl_FragColor = vec4(c, 1.0); }`,
    side: THREE.DoubleSide,
  });
  const tiles = new THREE.InstancedMesh(geo, mat, n * m);
  tiles.frustumCulled = false;
  for (let i = 0; i < n * m; i++) { aCol[3 * i] = px[i].r; aCol[3 * i + 1] = px[i].g; aCol[3 * i + 2] = px[i].b; }
  geo.attributes.aCol.needsUpdate = true;
  group.add(tiles);
  // the monitor round it
  const bezel = new THREE.Mesh(new RoundedBoxGeometry(w + 0.08, h + 0.08, 0.05, 3, 0.02),
    new THREE.MeshPhysicalMaterial({ color: col('#0d0e10'), metalness: 0.4, roughness: 0.35, clearcoat: 0.6 }));
  bezel.position.z = -0.03;
  group.add(bezel);
  const R = rng(66);
  const jit = [];
  for (let i = 0; i < n * m; i++) jit.push([R(), R(), R()]);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), e = new THREE.Euler();
  return {
    group, tiles, bezel, n, m, w, h, p,
    /** burst 0..1 pulls the pixels apart in depth; flash(i) -> 0..1 */
    set(burst, flashFn = () => 0) {
      for (let i = 0; i < n * m; i++) {
        const c = i % n, r = Math.floor(i / n);
        const x = -w / 2 + (c + 0.5) * p, y = h / 2 - (r + 0.5) * p;
        const [a, b, d] = jit[i];
        const z = burst * (0.15 + 0.9 * a);
        e.set(burst * (b - 0.5) * 1.2, burst * (d - 0.5) * 1.2, 0);
        q.setFromEuler(e);
        m4.compose(vec(x * (1 + 0.25 * burst), y * (1 + 0.25 * burst), 0.01 + z), q, s);
        tiles.setMatrixAt(i, m4);
        aGlow[i] = flashFn(i, c / n, r / m);
      }
      tiles.instanceMatrix.needsUpdate = true;
      geo.attributes.aGlow.needsUpdate = true;
      bezel.visible = burst < 0.02;
    },
  };
}

// ---------------------------------------------------------------- CUDA threads in warps of 32
export function makeThreads(pal, { rows = 26, per = 32 } = {}) {
  const N = rows * per;
  const geo = new THREE.CapsuleGeometry(0.012, 0.03, 4, 10);
  geo.rotateX(Math.PI / 2);
  const aCol = new Float32Array(N * 3), aGlow = new Float32Array(N);
  geo.setAttribute('aCol', new THREE.InstancedBufferAttribute(aCol, 3));
  geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(aGlow, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uOff: { value: col('#28334a') }, uBoost: { value: 2.4 } },
    vertexShader: CORE_VS, fragmentShader: CORE_FS,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.frustumCulled = false;
  const tc = col(pal.thread);
  for (let i = 0; i < N; i++) { aCol[3 * i] = tc.r; aCol[3 * i + 1] = tc.g; aCol[3 * i + 2] = tc.b; }
  const m4 = new THREE.Matrix4();
  const gap = 0.05, rowGap = 0.11;
  return {
    mesh, rows, per, N, gap, rowGap,
    /** step(r) -> forward distance of row r; glow(r, k) -> 0..1.5; show(r, k) -> 0..1 (appear) */
    set({ step = () => 0, glow = () => 0.6, show = () => 1 } = {}) {
      for (let r = 0; r < rows; r++) {
        const z = -r * rowGap + step(r);
        for (let k = 0; k < per; k++) {
          const i = r * per + k;
          const sc = Math.max(1e-4, show(r, k));
          m4.makeScale(sc, sc, sc);
          m4.setPosition((k - (per - 1) / 2) * gap, 0, z);
          mesh.setMatrixAt(i, m4);
          aGlow[i] = glow(r, k);
        }
      }
      mesh.instanceMatrix.needsUpdate = true;
      geo.attributes.aGlow.needsUpdate = true;
    },
  };
}

// ---------------------------------------------------------------- grids of numbers (matrices)
function digitsTex(n, seed, colr) {
  const R = rng(seed);
  return canvasTex(512, 512, (g, w) => {
    g.fillStyle = 'rgba(20,16,34,0.92)';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = 'rgba(180,140,255,0.25)';
    g.lineWidth = 2;
    for (let k = 0; k <= n; k++) { g.beginPath(); g.moveTo(k * w / n, 0); g.lineTo(k * w / n, w); g.moveTo(0, k * w / n); g.lineTo(w, k * w / n); g.stroke(); }
    g.fillStyle = colr;
    g.font = `600 ${Math.round(w / n * 0.42)}px "JetBrains Mono", "DejaVu Sans Mono", monospace`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) g.fillText(String(Math.floor(R() * 10)), (c + 0.5) * w / n, (r + 0.52) * w / n);
  });
}

export function makeMatrix(pal, { n = 10, size = 0.62, seed = 1 } = {}) {
  const group = new THREE.Group();
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: digitsTex(n, seed, '#d9c6ff'), transparent: true }));
  group.add(panel);
  // highlight cells (instanced quads over the panel)
  const geo = new THREE.PlaneGeometry(size / n * 0.94, size / n * 0.94);
  const aGlow = new Float32Array(n * n);
  geo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(aGlow, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: col(pal.matrix) } },
    vertexShader: 'attribute float aGlow; varying float vG; void main(){ vG = aGlow; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; varying float vG; void main(){ gl_FragColor = vec4(uCol * 2.2, 0.75 * clamp(vG, 0.0, 1.0)); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const cells = new THREE.InstancedMesh(geo, mat, n * n);
  const m4 = new THREE.Matrix4();
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    m4.makeTranslation(-size / 2 + (c + 0.5) * size / n, size / 2 - (r + 0.5) * size / n, 0.002);
    cells.setMatrixAt(r * n + c, m4);
  }
  group.add(cells);
  const border = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(size, size)), new THREE.LineBasicMaterial({ color: col(pal.matrix) }));
  group.add(border);
  return {
    group, n, size,
    set(fn) { for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) aGlow[r * n + c] = fn(r, c); geo.attributes.aGlow.needsUpdate = true; },
  };
}

// ---------------------------------------------------------------- the tensor core: a whole 4 x 4 grid in one step
export function makeTensor(pal) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.5, 0.5, 4, 0.05),
    new THREE.MeshPhysicalMaterial({ color: col(pal.tensor), metalness: 0.85, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1,
      emissive: col(pal.tensor), emissiveIntensity: 0 }));
  group.add(body);
  const gridTex = canvasTex(256, 256, (g, w) => {
    g.fillStyle = 'rgba(0,0,0,0)'; g.clearRect(0, 0, w, w);
    g.strokeStyle = 'rgba(40,24,0,0.55)'; g.lineWidth = 6;
    for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(k * w / 4, 8); g.lineTo(k * w / 4, w - 8); g.moveTo(8, k * w / 4); g.lineTo(w - 8, k * w / 4); g.stroke(); }
  });
  for (const [ax, s] of [['z', 1], ['x', 1], ['y', 1]]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.44), new THREE.MeshBasicMaterial({ map: gridTex, transparent: true, depthWrite: false }));
    if (ax === 'z') f.position.z = 0.252;
    if (ax === 'x') { f.position.x = 0.252; f.rotation.y = Math.PI / 2; }
    if (ax === 'y') { f.position.y = 0.252; f.rotation.x = -Math.PI / 2; }
    group.add(f);
  }
  const tiles = [];
  for (const k of [0, 1, 2]) {
    const t = makeMatrix(pal, { n: 4, size: 0.4, seed: 30 + k });
    group.add(t.group);
    tiles.push(t);
  }
  return {
    group, body, tiles,
    /** u 0..1: A slides in from the left, B from the top, flash at 0.5, C pops out to the right */
    set(u, flash) {
      const a = ease.inOut(clamp01(u / 0.45)), c = ease.out(clamp01((u - 0.55) / 0.45));
      tiles[0].group.position.set(lerp(-1.0, -0.45, a), 0, 0.3);
      tiles[1].group.position.set(0, lerp(1.0, 0.45, a), 0.3);
      tiles[0].group.visible = tiles[1].group.visible = u < 0.52;
      tiles[2].group.position.set(lerp(0.0, 0.62, c), 0, 0.3);
      tiles[2].group.scale.setScalar(Math.max(1e-3, c));
      tiles[2].group.visible = c > 0.001;
      tiles[2].set(() => 1 - c * 0.5);
      body.material.emissiveIntensity = 2.5 * flash;
    },
  };
}

// ---------------------------------------------------------------- server racks (the AI boom)
export function makeRacks(pal, { rows = 2, perRow = 9 } = {}) {
  const group = new THREE.Group();
  const rackGeo = new RoundedBoxGeometry(0.6, 2.0, 1.0, 2, 0.02);
  const rackMat = new THREE.MeshPhysicalMaterial({ color: col(pal.server), metalness: 0.6, roughness: 0.35, clearcoat: 0.4 });
  const N = rows * perRow;
  const racks = new THREE.InstancedMesh(rackGeo, rackMat, N);
  const ledGeo = new THREE.PlaneGeometry(0.46, 0.035);
  const nLed = N * 14;
  const aGlow = new Float32Array(nLed);
  ledGeo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(aGlow, 1));
  const ledMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: col(pal.core) } },
    vertexShader: 'attribute float aGlow; varying float vG; varying vec2 vUv; void main(){ vG = aGlow; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; varying float vG; varying vec2 vUv; void main(){ float s = step(0.5, fract(vUv.x * 12.0)); gl_FragColor = vec4(uCol * (0.4 + 2.6 * vG) * (0.6 + 0.4 * s), 1.0); }',
  });
  const leds = new THREE.InstancedMesh(ledGeo, ledMat, nLed);
  const m4 = new THREE.Matrix4();
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < perRow; i++) {
      const x = (r ? 1 : -1) * 0.75, z = -i * 0.66;
      const yaw = (r ? -1 : 1) * Math.PI / 2;
      m4.makeRotationY(yaw); m4.setPosition(x, 0, z);
      racks.setMatrixAt(r * perRow + i, m4);
      for (let j = 0; j < 14; j++) {
        m4.makeRotationY(yaw);
        m4.setPosition(x + (r ? -1 : 1) * 0.506, -0.85 + j * 0.13, z);
        leds.setMatrixAt(k++, m4);
      }
    }
  }
  racks.frustumCulled = leds.frustumCulled = false;
  group.add(racks, leds);
  const R = rng(13);
  const ph = Array.from({ length: nLed }, () => [R(), 0.5 + R() * 2]);
  return {
    group,
    set(t, on) { for (let i = 0; i < nLed; i++) aGlow[i] = on * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(6.28 * (t * ph[i][1] + ph[i][0])))); ledGeo.attributes.aGlow.needsUpdate = true; },
  };
}

// ---------------------------------------------------------------- the hero layout, shared by S00 and S05 (the loop)
/** The card stands on its end (long side up), turned three-quarters to the camera. */
export function heroCard(card) {
  const pivot = new THREE.Group();
  card.group.rotation.set(0, 0, Math.PI / 2);
  pivot.add(card.group);
  pivot.rotation.set(-0.12, -0.42, 0.05);
  return pivot;
}
export const CAM0 = { p: vec(0.3, 0.12, 5.5), t: vec(0.02, -0.02, 0.0) };

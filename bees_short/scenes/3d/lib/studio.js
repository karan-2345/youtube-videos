// scenes/3d/lib/studio.js -- the dark warm studio and its props. Units: centimetres; the table top is y = 0.
//   waxStation   a pocket scale with a steel dish, 1,000 wax flakes that rain into it, eight honey cubes
//   shapeLab     four tiles of wax cells of equal area: circles, triangles, squares, hexagons (+ honey)
//   section      a comb cut in half (real wall thickness) with a hair across it
//   buildFront   the growing edge of a comb: finished cells, short new walls, and new cells as polyTubes
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { patch, mulberry } from './common.js';
import { MODE, buildComb, polyTubes, waxMaterial, fillMaterial, PITCH, SQ3, hexCenter } from './comb.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const THERM = (h) => `#include <dithering_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${h.toFixed(2)}), uTherm);`;

export function buildRoom() {
  const group = new THREE.Group();
  const back = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.ShaderMaterial({
    uniforms: { uTherm: MODE.uTherm, uCol: { value: new THREE.Color('#2A1A0E') }, uCol2: { value: new THREE.Color('#050302') } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 uCol, uCol2; uniform float uTherm; varying vec3 vD;
      void main(){ float g = smoothstep(-0.2, 0.5, vD.y) * 0.6 + 0.4 * smoothstep(0.6, -0.3, vD.z);
        vec3 c = mix(uCol, uCol2, g); gl_FragColor = vec4(mix(c, vec3(0.08), uTherm), 1.0); }`,
    side: THREE.BackSide, depthWrite: false,
  }));
  back.renderOrder = -10;
  group.add(back);
  // the table: dark slate with a soft warm pool of light
  const tm = new THREE.MeshStandardMaterial({ color: '#2A211A', roughness: 0.62, metalness: 0.0 });
  patch(tm, { uniforms: { ...MODE }, vHead: 'varying vec3 vWP;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;' },
    fHead: 'varying vec3 vWP; uniform float uTherm;', frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float n = fbm(vWP.xz * 0.08) * 0.6 + fbm(vWP.xz * 0.9) * 0.4;
        diffuseColor.rgb *= 0.7 + 0.5 * n;`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = 0.45 + 0.35 * fbm(vWP.xz * 0.3 + 4.0);',
      '#include <dithering_fragment>': THERM(0.18) } });
  const table = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), tm);
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true;
  group.add(table);
  return { group, table };
}

// ---------------------------------------------------------------- wax flakes, the scale and the honey cubes
export function flakeGeometry() {
  const s = new THREE.Shape(); const N = 7;
  for (let k = 0; k < N; k++) { const a = k / N * Math.PI * 2, r = k % 2 ? 0.9 : 1.0; k ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.75) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r * 0.75); }
  const g = new THREE.ShapeGeometry(s, 2);
  return g;
}
export function flakeMaterial(glow = 0.18, opacity = 0.88) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#FFF4D8', roughness: 0.25, transmission: 0.0, transparent: true, opacity, side: THREE.DoubleSide, sheen: 0.5, sheenColor: new THREE.Color('#FFFFFF') });
  return patch(m, { uniforms: { ...MODE }, fHead: 'uniform float uTherm;', frag: {
    '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
 totalEmissiveRadiance += vec3(1.0, 0.85, 0.55) * ${glow.toFixed(3)};`,
    '#include <dithering_fragment>': THERM(0.4) } });
}

export function waxStation() {
  const group = new THREE.Group();
  // the scale: a black rounded body, a steel dish, an LCD
  const body = new THREE.Mesh(new RoundedBoxGeometry(10, 1.6, 10.5, 4, 0.5), new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.35, metalness: 0.2 }));
  body.position.y = 0.8; group.add(body);
  const steel = new THREE.MeshStandardMaterial({ color: '#C9CCD0', roughness: 0.22, metalness: 1.0 });
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.4, 0.25, 64), steel); dish.position.set(0, 1.75, -0.8); group.add(dish);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.08, 8, 64), steel); lip.rotation.x = Math.PI / 2; lip.position.set(0, 1.9, -0.8); group.add(lip);
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
  const ctx = cv.getContext('2d');
  const lcdTex = new THREE.CanvasTexture(cv); lcdTex.colorSpace = THREE.SRGBColorSpace;
  const lcd = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 1.3), new THREE.MeshBasicMaterial({ map: lcdTex }));
  lcd.position.set(0, 0.85, 5.26); group.add(lcd);
  let lastTxt = null;
  function setLCD(txt) {
    if (txt === lastTxt) return; lastTxt = txt;
    ctx.fillStyle = '#0E1A12'; ctx.fillRect(0, 0, 512, 128);
    ctx.fillStyle = '#9CFFB8'; ctx.font = 'bold 92px Inter, monospace'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.shadowColor = '#5BE39A'; ctx.shadowBlur = 18;
    ctx.fillText(txt, 490, 68);
    lcdTex.needsUpdate = true;
  }
  setLCD('0.00 g');
  // 1,000 flakes: each falls in and settles on a heap in the dish
  const NF = 1000;
  const flakes = new THREE.InstancedMesh(flakeGeometry(), flakeMaterial(), NF);
  flakes.frustumCulled = false; group.add(flakes);
  const r = mulberry(77);
  const F = [];
  for (let k = 0; k < NF; k++) {
    const a = r() * Math.PI * 2, rr = Math.sqrt(r()) * 2.3;
    const hgt = 1.1 * (1 - (rr / 2.45) ** 2) * (0.25 + 0.75 * r());
    F.push({ x: Math.cos(a) * rr, z: -0.8 + Math.sin(a) * rr, y: 1.9 + Math.max(0.02, hgt), rx: r() * 6.28, ry: r() * 6.28, rz: r() * 6.28,
      u: r(), dx: (r() - 0.5) * 4, dz: (r() - 0.5) * 4, h0: 10 + r() * 8, sc: 0.07 + r() * 0.04, spin: 2 + r() * 6 });
  }
  F.sort((a, b) => a.y - b.y);              // the lowest land first
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = V3(1, 1, 1);
  function setFlakes(prog, t) {
    // prog 0..1: share of flakes landed; each takes 0.6 s to fall
    for (let k = 0; k < NF; k++) {
      const f = F[k];
      const land = k / NF;                     // its landing moment in prog units
      const fall = (prog - land) * 6 + 1;      // 0 = starts falling, 1 = landed
      if (fall <= 0) { flakes.setMatrixAt(k, m4.makeScale(0, 0, 0)); continue; }
      const u = Math.min(1, fall), g = u * u;
      const y = f.y + f.h0 * (1 - g), x = f.x + f.dx * (1 - u) * 0.3, z = f.z + f.dz * (1 - u) * 0.3;
      e.set(f.rx + (1 - u) * f.spin, f.ry, f.rz + (1 - u) * f.spin * 0.7); q.setFromEuler(e);
      m4.compose(V3(x, y, z), q, sc.set(f.sc, f.sc, f.sc)); flakes.setMatrixAt(k, m4);
    }
    flakes.instanceMatrix.needsUpdate = true;
  }
  setFlakes(0, 0);
  // eight honey cubes (1 g each), in two rows beside the scale
  const honeyM = new THREE.MeshPhysicalMaterial({ color: '#C2650C', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.5, emissive: new THREE.Color('#FF7A10'), emissiveIntensity: 0.25 });
  patch(honeyM, { uniforms: { ...MODE }, fHead: 'uniform float uTherm;', frag: { '#include <dithering_fragment>': THERM(0.4) } });
  const cubes = [];
  for (let k = 0; k < 8; k++) {
    const c = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.9, 0.9, 4, 0.12), honeyM);
    c.position.set(8.2 + (k % 4) * 1.35, 0.45, -1.6 + Math.floor(k / 4) * 1.6);
    group.add(c); cubes.push(c);
  }
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  flakes.castShadow = false;
  return { group, setLCD, setFlakes, cubes, dish, lcd };
}

// ---------------------------------------------------------------- the shape lab
export function polyFills(n) {
  // a prism whose cross-section is computed per instance (as polyTubes) with a concave top
  const seg = 72, pos = [], ph = [], kind = [], idx = [];
  const rings = [[1, 0], [1, 1], [0.7, 1.0], [0, 1]];
  for (let s = 0; s <= seg; s++) for (let k = 0; k < rings.length; k++) { pos.push(0, 0, 0); ph.push(s / seg * Math.PI * 2); kind.push(rings[k][0], rings[k][1], k); }
  const R = rings.length;
  for (let s = 0; s < seg; s++) for (let k = 0; k < R - 1; k++) { const a = s * R + k, b = (s + 1) * R + k; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0), 3));
  g.setAttribute('phi', new THREE.Float32BufferAttribute(ph, 1)); g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3)); g.setIndex(idx);
  g.setAttribute('aPoly', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  g.setAttribute('aH2', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  const m = new THREE.MeshPhysicalMaterial({ color: '#B8600E', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 3, emissive: new THREE.Color('#FF7A10'), emissiveIntensity: 0.3 });
  patch(m, { uniforms: { ...MODE },
    vHead: 'attribute float phi; attribute vec3 kind; attribute vec4 aPoly; attribute vec4 aH2;',
    vert: {
      '#include <beginnormal_vertex>': `
        float s = 6.2831853 / aPoly.x; float xx = mod(phi - aPoly.w, s) - s * 0.5;
        float rc = mix(aPoly.z, aPoly.z / cos(xx), aPoly.y) - aH2.y;
        float nAng = mix(phi, phi - xx, aPoly.y);
        vec3 objectNormal = kind.z < 0.5 ? vec3(cos(nAng), sin(nAng), 0.0) : normalize(vec3(-cos(nAng) * kind.x * 0.15, -sin(nAng) * kind.x * 0.15, 1.0));`,
      '#include <begin_vertex>': `
        float lvl = aH2.x;
        vec3 transformed = vec3(cos(phi) * rc * kind.x, sin(phi) * rc * kind.x, kind.y * lvl - (kind.z > 1.5 ? 0.06 * kind.z / 3.0 : 0.0));
        if (lvl < 0.005) transformed *= 0.0;`,
    },
    fHead: 'uniform float uTherm;', frag: { '#include <dithering_fragment>': THERM(0.4) } });
  const mesh = new THREE.InstancedMesh(g, m, n); mesh.frustumCulled = false;
  const A1 = g.attributes.aPoly, A2 = g.attributes.aH2, m4 = new THREE.Matrix4();
  return {
    mesh,
    set(k, { x = 0, y = 0, z = 0, sides = 6, morph = 1, ap = 0.25, rot = Math.PI / 6, level = 0, inset = 0.03 }) {
      A1.setXYZW(k, sides, morph, ap, rot); A2.setXYZW(k, level, inset, 0, 0);
      m4.makeTranslation(x, y, z); mesh.setMatrixAt(k, m4);
    },
    commit() { A1.needsUpdate = true; A2.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true; },
  };
}

/** Four tiles, all cells of equal area (1.25 cm^2): circles, triangles, squares, hexagons. Tile-local: x right, z toward the viewer. */
export function shapeLab() {
  const group = new THREE.Group();
  const AREA = 1.25, T = 0.05, H = 0.75;
  const apHex = Math.sqrt(AREA / (2 * SQ3)), sSq = Math.sqrt(AREA), sTri = Math.sqrt(4 * AREA / SQ3), rCir = Math.sqrt(AREA / Math.PI);
  const cells = { circle: [], triangle: [], square: [], hexagon: [] };
  const half = 3.1;
  // hexagons (pointy-top lattice)
  { const a = 2 * apHex; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = a * (i + 0.5 * (j & 1)), y = a * SQ3 / 2 * j; if (Math.abs(x) < half && Math.abs(y) < half) cells.hexagon.push({ x, y, sides: 6, ap: apHex, rot: Math.PI / 6 }); } }
  // squares
  { for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const x = (i + 0.5) * sSq, y = (j + 0.5) * sSq; if (Math.abs(x) < half && Math.abs(y) < half) cells.square.push({ x, y, sides: 4, ap: sSq / 2, rot: Math.PI / 4 }); } }
  // triangles: rows of alternating up / down
  { const h = sTri * SQ3 / 2, ap = sTri / (2 * SQ3);
    for (let j = -4; j <= 4; j++) for (let i = -7; i <= 7; i++) {
      const up = ((i + j) & 1) === 0;
      const x = i * sTri / 2, yb = j * h, y = up ? yb + ap : yb + h - ap;
      if (Math.abs(x) < half && Math.abs(y) < half) cells.triangle.push({ x, y, sides: 3, ap, rot: up ? Math.PI / 2 : -Math.PI / 2 });
    } }
  // circles: packed as tightly as possible (hex packing)
  { const a = 2 * rCir + T; for (let j = -5; j <= 5; j++) for (let i = -5; i <= 5; i++) { const x = a * (i + 0.5 * (j & 1)), y = a * SQ3 / 2 * j; if (Math.abs(x) < half && Math.abs(y) < half) cells.circle.push({ x, y, sides: 64, ap: rCir + T, rot: 0, morph: 0 }); } }
  const N = Object.values(cells).reduce((s, l) => s + l.length, 0);
  const tubes = polyTubes(N), fills = polyFills(N);
  group.add(tubes.mesh, fills.mesh);
  const TILE = { circle: [-3.9, -3.9], triangle: [3.9, -3.9], square: [-3.9, 3.9], hexagon: [3.9, 3.9] };
  // under each tile, a base plate; under the circles, a red glow that shows through the gaps
  const plateM = new THREE.MeshStandardMaterial({ color: '#7A4E1E', roughness: 0.6 });
  const gapM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FF3A1A'), transparent: true, opacity: 0 });
  const plates = {};
  for (const [k, [tx, tz]] of Object.entries(TILE)) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(2 * half + 0.4, 0.12, 2 * half + 0.4), plateM); p.position.set(tx, 0.06, tz); group.add(p); plates[k] = p;
  }
  const gap = new THREE.Mesh(new THREE.PlaneGeometry(2 * half, 2 * half), gapM); gap.rotation.x = -Math.PI / 2; gap.position.set(TILE.circle[0], 0.125, TILE.circle[1]); group.add(gap);
  // tubes stand on the plates: tube-local z is up -> rotate the group content so +z_local = +y_world
  tubes.mesh.rotation.x = -Math.PI / 2; fills.mesh.rotation.x = -Math.PI / 2;
  tubes.mesh.position.y = 0.12; fills.mesh.position.y = 0.12;
  const list = [];
  for (const [k, cs] of Object.entries(cells)) for (const c of cs) list.push({ ...c, tile: k, X: c.x + TILE[k][0], Y: -(c.y + TILE[k][1]) });
  // note: after rotation.x = -PI/2, local (x, y, z) -> world (x, z, -y): so local y = -world z
  list.forEach((c) => { c.Y = -(TILE[c.tile][1]) - c.y; });
  function set({ grow = 1, glow = {}, honey = {}, gapGlow = 0 }) {
    list.forEach((c, k) => {
      const g = glow[c.tile] || 0;
      tubes.set(k, { x: c.X, y: c.Y, z: 0, sides: c.sides, morph: c.morph ?? 1, ap: c.ap, rot: c.rot, h: H * grow, wall: T, glow: g });
      fills.set(k, { x: c.X, y: c.Y, z: 0.02, sides: c.sides, morph: c.morph ?? 1, ap: c.ap, rot: c.rot, level: (honey[c.tile] || 0) * H * 0.85 * grow, inset: T * 0.9 });
    });
    tubes.commit(); fills.commit();
    gapM.opacity = gapGlow;
  }
  set({});
  group.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group, set, TILE, half, H };
}

// ---------------------------------------------------------------- a comb cut in half, and a hair
export function section() {
  const group = new THREE.Group();
  const clip = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0.0);     // keeps x < 0: the cut face is the plane x = 0
  const inside = (x, y) => Math.min(3.2 - Math.abs(x), 3.2 - Math.abs(y));
  const wax = waxMaterial({ D: 1.15, glow: 0.18 });
  const fillM = fillMaterial({ D: 1.15 });
  for (const m of [wax, fillM]) { m.clippingPlanes = [clip]; m.side = THREE.DoubleSide; m.clipShadows = true; }
  // seen through the cut, the honey's inside is a solid amber body (its back faces would catch stray highlights)
  for (const [m, col] of [[fillM, 'vec3(0.34, 0.13, 0.015)']]) {
    const prev = m.onBeforeCompile;
    m.onBeforeCompile = (sh, r) => {
      prev(sh, r);
      const i = sh.fragmentShader.lastIndexOf('}');
      sh.fragmentShader = sh.fragmentShader.slice(0, i) + `  if (!gl_FrontFacing) gl_FragColor.rgb = ${col} * (0.85 + 0.3 * vnoise(gl_FragCoord.xy * 0.02));\n}`;
    };
  }
  const r = mulberry(5);
  const fill = () => ({ kind: 'honey', level: 0.9, cap: false });
  const mk = (seedOff) => buildComb({ cols: 16, rows: 18, i0: -8, j0: -9, inside, front: 0.01, D: 1.15, wall: 0.0073, bead: 0.016, fill, waxMat: wax, fillMat: fillM });
  const front = mk(0), backC = mk(1);
  // the back side: the same lattice shifted so each base sits on three cells, facing the other way
  backC.group.rotation.y = Math.PI; backC.group.position.set(0, PITCH / SQ3, 0);
  // the comb stands upright on its edge: local y up, face toward +z
  const comb = new THREE.Group(); comb.add(front.group, backC.group);
  // the midrib: a thin wall between the two sides
  group.add(comb);
  // the hair: a brown fibre with scales, lying across the cut rims
  const curve = new THREE.CatmullRomCurve3([V3(0.05, 2.0, 1.6), V3(0.04, 1.2, 1.18), V3(0.03, 0.2, 1.17), V3(0.04, -0.8, 1.19), V3(0.06, -2.2, 1.6)]);
  const hair = new THREE.Mesh(new THREE.TubeGeometry(curve, 200, 0.0036, 10), new THREE.MeshStandardMaterial({ color: '#3A2416', roughness: 0.35, transparent: true }));
  group.add(hair);
  return { group, front, back: backC, comb, clip, hair, wax, fillM };
}

// ---------------------------------------------------------------- the growing edge of a comb (myth shots)
export function buildFront() {
  const group = new THREE.Group();
  const inside = (x, y) => Math.min(7 - Math.abs(x), 8 - y, y + 1.0);
  const comb = buildComb({ cols: 28, rows: 22, i0: -14, j0: -2, inside, front: 2.6, D: 1.1,
    fill: (c) => (c.y > 4 ? { kind: 'honey', level: 0.85, cap: c.y > 6.5 } : { kind: 'empty' }) });
  group.add(comb.group);
  // the newest cells (below the comb's edge): tubes that can be circles or hexagons, short and growing
  const NEW = [];
  const a = PITCH;
  for (let j = -4; j <= -2; j++) for (let i = -7; i <= 6; i++) {
    const [x, y] = hexCenter(i, j, a);
    if (Math.abs(x) > 3.6 + (j + 4) * 0.6) continue;
    NEW.push({ x, y, j });
  }
  const tubes = polyTubes(NEW.length);
  group.add(tubes.mesh);
  function set({ morph = 1, grow = 1, glow = 0, warm = 0 }) {
    NEW.forEach((c, k) => {
      const row = c.j + 4;                         // 0 = lowest (newest)
      const h = 1.1 * Math.max(0.06, Math.min(1, (0.12 + 0.14 * row) * (0.6 + 0.6 * grow)));
      tubes.set(k, { x: c.x, y: c.y, z: 0, sides: 6, morph, ap: a / 2 - 0.004, rot: Math.PI / 6, h, wall: 0.032, glow });
    });
    tubes.commit();
    tubes.mesh.material.userData.U.uWarm.value = warm;
  }
  set({});
  return { group, comb, tubes, set, NEW };
}

// scenes/3d/Bees.js -- "Bees build better than engineers": one 3D world, cut on the words. Units: centimetres.
//   tree     a wild colony in a hollow tree, cut open like an illustration (golden hour); the hero comb with bees;
//            the comb turns into a blueprint (the honeycomb conjecture, Varro 36 BC -> Hales 1999).
//   studio   a dark warm studio (y = -3000): a bee making wax flakes over a scale, 1,000 flakes, eight grams of
//            honey; the shape lab (circles, triangles, squares, hexagons); a comb cut in half with a hair across it;
//            the build front (round cells melting into hexagons -- the theory -- then the heat camera, then the bees).
//   plane    an airliner above the clouds with its cabin cut open: the honeycomb core inside a floor panel.
//   space    the James Webb Space Telescope: 18 gold hexagons.
// Everything is a pure function of t. The last shot pulls back from a honey cell to the tree and pushes in again to
// the hook's own first frame, so the film loops.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry, patch } from '/scenes/3d/lib/common.js';
import { buildComb, slabComb, hexLines, MODE, hexCenter } from '/scenes/3d/lib/comb.js';
import { buildBees, wanderer } from '/scenes/3d/lib/bee.js';
import { buildTrunk, buildForest, motes, TREE } from '/scenes/3d/lib/tree.js';
import { buildRoom, waxStation, shapeLab, section, buildFront, flakeGeometry, flakeMaterial } from '/scenes/3d/lib/studio.js';
import { buildPlane, buildSky, PANEL, FLOOR_Y } from '/scenes/3d/lib/plane.js';
import { buildJWST, starfield } from '/scenes/3d/lib/space.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };
const backOut = (u) => { u = clamp01(u); const c = 1.9; return 1 + (c + 1) * (u - 1) ** 3 + c * (u - 1) ** 2; };

/** Monotone cubic through (t_i, i): smooth, never overshoots, zero speed only at the two ends (or free ends). */
function monoIndex(T, { freeStart = false, freeEnd = false } = {}) {
  const n = T.length, d = [], m = new Array(n).fill(0);
  for (let i = 0; i < n - 1; i++) d.push(1 / Math.max(1e-6, T[i + 1] - T[i]));
  for (let i = 1; i < n - 1; i++) m[i] = 2 / (1 / d[i - 1] + 1 / d[i]);
  if (freeStart) m[0] = d[0];
  if (freeEnd) m[n - 1] = d[n - 2];
  return (t) => {
    if (t <= T[0]) return freeStart ? (t - T[0]) * d[0] : 0;
    if (t >= T[n - 1]) return freeEnd ? n - 1 + (t - T[n - 1]) * d[n - 2] : n - 1;
    let i = 0; while (t > T[i + 1]) i++;
    const h = T[i + 1] - T[i], u = (t - T[i]) / h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * i + (u3 - 2 * u2 + u) * h * m[i] + (-2 * u3 + 3 * u2) * (i + 1) + (u3 - u2) * h * m[i + 1];
  };
}
/** A camera path: keys [t, pos, target, fov, roll]; positions on centripetal Catmull-Rom curves. */
function makePath(keys, opt = {}) {
  const n = keys.length, s = monoIndex(keys.map((k) => k[0]), opt);
  const P = new THREE.CatmullRomCurve3(keys.map((k) => k[1]), false, 'centripetal');
  const G = new THREE.CatmullRomCurve3(keys.map((k) => k[2]), false, 'centripetal');
  return (t) => {
    const si = Math.min(n - 1, Math.max(0, s(t))), u = si / (n - 1);
    const i = Math.min(n - 2, Math.floor(si)), f = si - i, fs = f * f * (3 - 2 * f);
    const fov = lerp(keys[i][3] ?? 40, keys[i + 1][3] ?? 40, fs), roll = lerp(keys[i][4] ?? 0, keys[i + 1][4] ?? 0, fs);
    return { pos: P.getPoint(u), tgt: G.getPoint(u), fov, roll };
  };
}
/** Monotone smooth interpolation of a scalar through keys [[t, v], ...] (log = geometric). */
function monoKeys(keys, { log = false } = {}) {
  const s = monoIndex(keys.map((k) => k[0]));
  const v = keys.map((k) => (log ? Math.log(k[1]) : k[1]));
  return (t) => {
    const si = Math.min(keys.length - 1, Math.max(0, s(t))), i = Math.min(keys.length - 2, Math.floor(si)), f = si - i;
    const x = lerp(v[i], v[i + 1], f);
    return log ? Math.exp(x) : x;
  };
}

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W / HH, 0.05, 20000);
  scene.add(camera);
  renderer.localClippingEnabled = true;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);                // continuous across the loop
  const W2 = (t, per = D, n = 1) => 2 * Math.PI * n * t / per; // periodic phase

  // ================================================================== sets
  const ORG = { tree: V3(0, 0, 0), studio: V3(0, -3000, 0), plane: V3(0, 30000, 0), space: V3(0, -30000, 0) };
  const SETS = {};
  for (const [k, o] of Object.entries(ORG)) { SETS[k] = new THREE.Group(); SETS[k].position.copy(o); scene.add(SETS[k]); }
  const st = (x, y, z) => V3(x, y, z).add(ORG.studio);
  const setOf = { hook: 'tree', end: 'tree', wax: 'studio', lab: 'studio', section: 'studio', theory: 'studio', thermal: 'studio', build: 'studio', plane: 'plane', jwst: 'space' };
  const therm = (h) => `#include <dithering_fragment>\n gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${h.toFixed(2)}), uTherm);`;

  // ---------------------------------------------------------------- shared lights (the same lights in every set, so
  // switching sets never changes the shader programs)
  const key = new THREE.DirectionalLight('#ffffff', 1);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 3;
  const rim = new THREE.DirectionalLight('#ffffff', 1);
  const hemi = new THREE.HemisphereLight('#ffffff', '#000000', 0.3);
  const pt = new THREE.PointLight('#ffffff', 0, 40, 2);
  scene.add(key, key.target, rim, rim.target, hemi, pt);
  const LIGHTS = {
    tree: { key: ['#FFC88A', 2.4, V3(-130, 120, 120)], rim: ['#FF9F55', 1.2, V3(150, 60, -80)], hemi: ['#B9C7B0', '#3A2614', 0.35], pt: ['#FF9A40', 120, 40, V3(-4, 2, 10)], S: 60 },
    studio: { key: ['#FFE4C4', 2.3, V3(-40, 70, 45)], rim: ['#FFB070', 1.5, V3(50, 30, -60)], hemi: ['#6A5644', '#140C06', 0.3], pt: ['#FFB060', 300, 60, V3(-8, 10, 12)], S: 14 },
    plane: { key: ['#FFC08A', 2.8, V3(-1200, 700, 1000)], rim: ['#FF8A40', 2.4, V3(-1720, 200, -1000)], hemi: ['#7F9CD8', '#E0A070', 0.8], pt: ['#FFE2B0', 40000, 1200, V3(0, 100, 0)], S: 1500 },
    space: { key: ['#FFF2DC', 3.2, V3(800, 1400, 1800)], rim: ['#9FB8FF', 1.2, V3(-1000, -300, -1500)], hemi: ['#2A3040', '#000000', 0.2], pt: ['#FFD890', 0, 10, V3(0, 0, 0)], S: 1500 },
  };
  function setLights(cfg, focus, S = cfg.S) {
    key.color.set(cfg.key[0]); key.intensity = cfg.key[1]; key.position.copy(focus).add(cfg.key[2]); key.target.position.copy(focus);
    const c = key.shadow.camera; c.left = -S; c.right = S; c.top = S; c.bottom = -S; c.near = 1; c.far = cfg.key[2].length() + S * 3; c.updateProjectionMatrix();
    rim.color.set(cfg.rim[0]); rim.intensity = cfg.rim[1]; rim.position.copy(focus).add(cfg.rim[2]); rim.target.position.copy(focus);
    hemi.color.set(cfg.hemi[0]); hemi.groundColor.set(cfg.hemi[1]); hemi.intensity = cfg.hemi[2];
    pt.color.set(cfg.pt[0]); pt.intensity = cfg.pt[1]; pt.distance = cfg.pt[2]; pt.position.copy(focus).add(cfg.pt[3]);
  }
  function makeEnv({ top, mid, bot, boxes = [] }) {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      uniforms: { a: { value: new THREE.Color(...top) }, b: { value: new THREE.Color(...mid) }, c: { value: new THREE.Color(...bot) } },
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 a, b, c; varying vec3 vD; void main(){ float y = vD.y; vec3 col = y > 0.0 ? mix(b, a, smoothstep(0.0, 0.7, y)) : mix(b, c, smoothstep(0.0, -0.5, y)); gl_FragColor = vec4(col, 1.0); }' })));
    for (const bx of boxes) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(bx.w, bx.h), new THREE.MeshBasicMaterial({ color: new THREE.Color(bx.c).multiplyScalar(bx.i), side: THREE.DoubleSide }));
      m.position.set(...bx.p); m.lookAt(0, 0, 0); s.add(m);
    }
    return pmrem.fromScene(s, 0.01).texture;
  }
  const ENV = {
    tree: makeEnv({ top: [0.14, 0.2, 0.18], mid: [1.0, 0.68, 0.38], bot: [0.1, 0.07, 0.04], boxes: [{ w: 60, h: 40, p: [-60, 50, 60], c: '#FFD6A0', i: 5 }, { w: 30, h: 60, p: [70, 10, -40], c: '#FF9A50', i: 2 }] }),
    studio: makeEnv({ top: [0.05, 0.035, 0.025], mid: [0.16, 0.1, 0.06], bot: [0.02, 0.015, 0.01], boxes: [{ w: 60, h: 40, p: [-50, 55, 45], c: '#FFE2C0', i: 6 }, { w: 20, h: 70, p: [65, 20, -35], c: '#FFB070', i: 3 }, { w: 50, h: 10, p: [0, 70, -40], c: '#FFFFFF', i: 2 }] }),
    plane: makeEnv({ top: [0.2, 0.32, 0.62], mid: [1.0, 0.62, 0.36], bot: [0.75, 0.58, 0.5], boxes: [{ w: 20, h: 12, p: [-86, 10, -50], c: '#FFD6A0', i: 10 }] }),
    space: makeEnv({ top: [0.0, 0.0, 0.004], mid: [0.01, 0.01, 0.015], bot: [0.22, 0.18, 0.3], boxes: [{ w: 150, h: 90, p: [0, 10, 95], c: '#FFE2B8', i: 1.0 }, { w: 30, h: 22, p: [40, 40, 80], c: '#FFF0DC', i: 3.0 }, { w: 14, h: 60, p: [-70, 10, 50], c: '#FFFFFF', i: 1.5 }] }),
  };
  const ENVI = { tree: 0.55, studio: 0.85, plane: 0.65, space: 1.35 };

  // ---------------------------------------------------------------- the tree
  const forest = buildForest(); SETS.tree.add(forest.group);
  const trunk = buildTrunk(); SETS.tree.add(trunk.group);
  const { Ri, zc, ceil } = TREE;
  const HERO_Z = zc - 1.55;
  const heroInside = (x, y) => {
    const halfW = 9.5, top = ceil - 0.2;
    const bottom = -20 + 14 * Math.pow(Math.min(1, Math.abs(x) / halfW), 2.2);
    return Math.min(halfW - Math.abs(x), top - y, y - bottom);
  };
  const rc = mulberry(11);
  const hero = buildComb({
    cols: 36, rows: 112, i0: -18, j0: -44, inside: heroInside, front: 2.6, D: 1.1,
    fill: (c) => {
      const y = c.y, n = rc();
      if (y > 17) return { kind: 'honey', level: 0.92, cap: y > 20.6 - 3.2 * (c.x / 9.5) ** 2 + 1.1 * Math.sin(c.x * 0.9 + 1) + (rc() - 0.5) * 1.4 || n < 0.12 };
      if (y > 9) return n < 0.55 ? { kind: 'honey', level: 0.4 + 0.5 * rc() } : n < 0.85 ? { kind: 'pollen', level: 0.35 + 0.3 * rc(), color: ['#E8A232', '#D9762A', '#F0C640', '#B8502A', '#E0B040'][Math.floor(rc() * 5)] } : { kind: 'empty' };
      if (y > 0) return n < 0.25 ? { kind: 'honey', level: 0.2 + 0.3 * rc() } : n < 0.4 ? { kind: 'pollen', level: 0.3, color: '#E39A30' } : { kind: 'empty' };
      return { kind: 'empty' };
    },
  });
  hero.group.position.set(0, 0, HERO_Z);
  SETS.tree.add(hero.group);
  for (const [k, z] of [[1, HERO_Z - 3.6], [2, HERO_Z - 7.2], [3, HERO_Z - 10.6]]) {
    const half = Math.sqrt(Math.max(1, Ri * Ri - z * z)) - 0.8 - k * 0.6;
    const bot = -24 + k * 2.5;
    const sl = slabComb(4, half + 1, 32, (x, y) => Math.min(half - Math.abs(x), ceil - 0.2 - y, y - (bot + (12 - k) * Math.pow(Math.abs(x) / half, 2))), { seed: k });
    sl.position.set(0, 0, z); SETS.tree.add(sl);
  }
  const heroBack = slabComb(4, 10.5, 32, heroInside, { seed: 9 }); heroBack.position.set(0, 0, HERO_Z - 0.6); heroBack.scale.z = 0.5; SETS.tree.add(heroBack);
  const treeMotes = motes(400, 60, { size: 0.35, seed: 5 }); treeMotes.position.set(0, 10, 20); SETS.tree.add(treeMotes);
  const lines = hexLines(40, 60, { color: '#FFC24A' });
  lines.position.set(0, 0, HERO_Z + 1.1 + 0.04);
  SETS.tree.add(lines);
  const HERO_FACE = HERO_Z + 1.1;
  // the honey cell the last shot opens on (it matches the telescope's gold hexagon)
  const endCell = hero.cells.filter((c) => c.kind === 'honey' && !c.cap && c.level > 0.85 && c.h > 0.99)
    .sort((a, b) => Math.hypot(a.x - 1.2, a.y - 18.6) - Math.hypot(b.x - 1.2, b.y - 18.6))[0];
  const END_CELL = V3(endCell.x, endCell.y, HERO_FACE);

  // ---------------------------------------------------------------- the studio
  const room = buildRoom(); SETS.studio.add(room.group);
  const woodM = new THREE.MeshStandardMaterial({ color: '#6E4628', roughness: 0.72 });
  patch(woodM, { uniforms: { ...MODE }, vHead: 'varying vec3 vWd;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vWd = position;' },
    fHead: 'varying vec3 vWd; uniform float uTherm;', frag: {
      '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.75 + 0.3 * vnoise3(vec3(vWd.x * 0.6, vWd.y * 9.0, vWd.z * 9.0)) + 0.1 * sin(vWd.x * 3.0 + vnoise3(vWd * 2.0) * 6.0);',
      '#include <dithering_fragment>': therm(0.5) } });
  // the wax station: the scale, and a wooden arm above its dish; the wax bee hangs from the arm
  const ws = waxStation(); SETS.studio.add(ws.group);
  const ARM_Y = 7.6;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(7.9, 0.7, 0.42), woodM); arm.position.set(-2.65, ARM_Y + 0.35 - 0.1, -1.1); SETS.studio.add(arm);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, ARM_Y + 0.7, 20), woodM); post.position.set(-6.6, (ARM_Y + 0.7) / 2, -0.8); SETS.studio.add(post);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, 0.5, 32), woodM); foot.position.set(-6.6, 0.25, -0.8); SETS.studio.add(foot);
  for (const m of [arm, post, foot]) { m.castShadow = true; m.receiveShadow = true; }
  const WAXBEE = st(0.0, ARM_Y - 0.7, -0.8);
  ws.cubes.forEach((c, k) => c.position.set(-2.0 + (k % 4) * 1.35, 0.45, 7.4 + Math.floor(k / 4) * 1.35));
  // eight wax flakes on the wax bee's belly (one of them drops)
  const bellyFlakes = new THREE.InstancedMesh(flakeGeometry(), flakeMaterial(0.05, 0.8), 8);
  bellyFlakes.frustumCulled = false; scene.add(bellyFlakes);
  // the shape lab, the comb cut in half, the build front
  const LAB = V3(40, 0, 0), SEC = V3(80, 3.35, 0), BF = V3(120, 5.5, 0);
  const lab = shapeLab(); lab.group.position.copy(LAB); SETS.studio.add(lab.group);
  const sec = section(); sec.group.position.copy(SEC); SETS.studio.add(sec.group);
  sec.comb.position.x = 0.13;                   // the cut runs obliquely through the cells, never along a wall
  sec.clip.constant = SEC.x + ORG.studio.x;    // keeps x < cut
  { // the hair lies across the rims of a few cells on the front face, near the cut
    const pts = []; for (let k = 0; k <= 24; k++) { const u = k / 24; pts.push(V3(lerp(-1.7, -0.05, u), lerp(1.3, -0.6, u), 1.172 - 0.004 * Math.sin(u * Math.PI * 5) ** 2 + 0.002 * Math.sin(u * 23))); }
    sec.hair.geometry.dispose(); sec.hair.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 600, 0.0036, 10);
  }
  const bf = buildFront(); bf.group.position.copy(BF); SETS.studio.add(bf.group);
  const bfBar = new THREE.Mesh(new THREE.BoxGeometry(17, 0.9, 2.6), woodM); bfBar.position.copy(BF).add(V3(0, 8.45, 0.5)); SETS.studio.add(bfBar);
  const BFW = st(BF.x, BF.y, BF.z);
  const BF_CELL = hexCenter(0, 2);              // the empty cell the build shot dives into
  const BF_CELLW = V3(BFW.x + BF_CELL[0], BFW.y + BF_CELL[1], BFW.z);

  // ---------------------------------------------------------------- the airliner and the telescope
  const pl = buildPlane(); SETS.plane.add(pl.root);
  const sky = buildSky(); SETS.plane.add(sky.sky);
  const jw = buildJWST(); SETS.space.add(jw.root);
  const stars = starfield(5000); SETS.space.add(stars);
  scene.updateMatrixWorld(true);
  const PLW = (x, y, z) => V3(x, y, z).multiplyScalar(100).add(ORG.plane);      // plane-local metres -> world
  const PANEL_TOP = V3(PANEL.x, FLOOR_Y - 0.002, PANEL.z);
  const segWorld = (k) => {
    const m = new THREE.Matrix4(); jw.segs.getMatrixAt(k, m); m.premultiply(jw.segs.matrixWorld);
    const p = V3(0, 0, 0).applyMatrix4(m), n = V3(0, 0, 1).transformDirection(m);
    return { p: p.add(n.clone().multiplyScalar(4)), n };
  };
  const firstSeg = segWorld(jw.order[0].i);
  const heroSegK = jw.C.findIndex(([x, y]) => Math.abs(x) < 0.01 && y > 2);
  const heroSeg = segWorld(heroSegK);
  const MIRROR_C = V3(0, 0, 0).applyMatrix4(jw.mirror.matrixWorld);

  // ---------------------------------------------------------------- bees
  const NB = 63;
  const bees = buildBees(NB + 12, { shadows: true });
  scene.add(bees.group);
  const rb = mulberry(31);
  const walkers = [];
  for (let k = 0; k < NB; k++) {
    const gx = k % 7, gy = Math.floor(k / 7);
    const cx = -9 + gx * 3 + (rb() - 0.5) * 1.6, cy = -6 + gy * 3.1 + (rb() - 0.5) * 1.6;
    walkers.push({ w: wanderer(k + 3, { cx, cy, rx: 0.8 + rb() * 1.0, ry: 0.7 + rb() * 1.0, period: D, laps: 1 + Math.floor(rb() * 2), pause: 0.6 }),
      pump: rb() * 6.28, ant: rb() * 6.28, pollen: rb() < 0.25, sc: 0.95 + rb() * 0.1 });
  }
  walkers[0] = { w: wanderer(101, { cx: 2.5, cy: 7.5, rx: 2.2, ry: 1.2, period: D, laps: 1, pause: 0.8 }), pump: 0, ant: 0, pollen: true, sc: 1.0 };
  const fliers = [];
  for (let k = 0; k < 12; k++) fliers.push({ c: V3((rb() - 0.5) * 30, rb() * 40 - 5, 8 + rb() * 30), r: 6 + rb() * 14, ph: rb() * 6.28, n: 1 + Math.floor(rb() * 3), m: 1 + Math.floor(rb() * 2) });
  const combFace = HERO_Z + 1.1 + 0.29;
  function updateTreeBees(t) {
    const up = V3(0, 0, 1);
    walkers.forEach((b, k) => {
      const s = b.w(t);
      const x = Math.max(-10.5, Math.min(10.5, s.x)), y = s.y;
      if (heroInside(x, y) < 0.4) { bees.set(k, { hide: true }); return; }
      bees.set(k, { pos: V3(x, y, combFace), fwd: V3(s.dx, s.dy, 0).normalize(), up, gait: s.gait, stride: Math.min(1, s.speed / 1.2),
        ant: t * 9 + b.ant, pump: Math.sin(t * 4 + b.pump), head: 0.1 * Math.sin(t * 3 + k), pollen: b.pollen, scale: b.sc });
    });
    fliers.forEach((f, k) => {
      const w = W2(t, D, f.n * 3) + f.ph;
      const at = (ww) => f.c.clone().add(V3(Math.sin(ww) * f.r, Math.sin(ww * f.m * 0.5 + 1) * f.r * 0.3, Math.cos(ww) * f.r * 0.5));
      const p = at(w), p2 = at(w + 0.05);
      bees.set(NB + k, { pos: p, fwd: p2.sub(p).normalize(), up: V3(0, 1, 0), fly: 1, flap: t * 2 * Math.PI * 230 + k, ant: t * 5, pump: 0, scale: 1 });
    });
  }
  // the bees at the build front (studio): walkers near the edge and a few hanging below it
  const bfBees = [];
  const rbf = mulberry(57);
  for (let k = 0; k < 11; k++) {
    const cx = -3.6 + (k % 6) * 1.45 + (rbf() - 0.5) * 0.6, cy = (k < 6 ? -0.2 : 1.5) + (rbf() - 0.5) * 0.8;
    bfBees.push({ hang: false, w: wanderer(300 + k, { cx, cy, rx: 0.45 + rbf() * 0.4, ry: 0.35 + rbf() * 0.3, period: D, laps: 2 + Math.floor(rbf() * 2), pause: 0.9 }), ph: rbf() * 6.28 });
  }
  for (let k = 0; k < 5; k++) bfBees.push({ hang: true, x: -2.4 + k * 1.2 + (rbf() - 0.5) * 0.4, ph: rbf() * 6.28 });
  const bfFace = 1.1 + 0.29;
  function updateBuildBees(t, busy) {
    bfBees.forEach((b, k) => {
      if (b.hang) {
        const sw = 0.05 * Math.sin(t * 1.3 + b.ph);
        bees.set(k, { pos: V3(BFW.x + b.x + sw, BFW.y - 2.78, BFW.z + 0.55), fwd: V3(sw * 0.8, 1, 0).normalize(), up: V3(0, 0, 1), hang: 1,
          ant: t * 6 + b.ph, pump: Math.sin(t * 5 + b.ph), head: 0.15 * Math.sin(t * 2 + b.ph), scale: 1 });
        return;
      }
      const s = b.w(t);
      const work = busy * (0.5 + 0.5 * Math.sin(t * 2.1 + b.ph));
      bees.set(k, { pos: V3(BFW.x + s.x, BFW.y + s.y, BFW.z + bfFace), fwd: V3(s.dx, s.dy, 0).normalize(), up: V3(0, 0, 1), gait: s.gait,
        stride: Math.min(1, s.speed / 1.2) * (1 - work), ant: t * 9 + b.ph, pump: Math.sin(t * 4 + b.ph), head: -0.25 * work + 0.2 * work * Math.sin(t * 16 + b.ph), scale: 1 });
    });
  }
  function hideBees(from = 0) { for (let k = from; k < NB + 12; k++) bees.set(k, { hide: true }); }
  // the wax bee: hanging from the arm, belly to the camera; its flakes in bee-local coordinates
  const WAXF = [];
  for (let p = 0; p < 4; p++) for (const sd of [-1, 1]) WAXF.push(V3(-0.25 - p * 0.09, -0.232 + p * 0.006, 0.068 * sd));
  const beeBasis = (pos, fwd, up) => {
    const f = fwd.clone().normalize(), r = f.clone().cross(up).normalize(), u = r.clone().cross(f).normalize();
    return new THREE.Matrix4().makeBasis(f, u, r).setPosition(pos);
  };
  const flakeQ = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + 0.25, 0, 0));
  const DROP = 7;                                // the flake that falls
  const dropT0 = A.flakes + 0.12, dropT1 = A.flakes + 1.05;
  const DROP_LAND = st(0.35, 2.75, -0.45);
  function updateWaxBee(t) {
    const sway = 0.04 * Math.sin(t * 1.1);
    const fwd = V3(sway, 1, 0).normalize(), up = V3(0, 0, -1);
    bees.set(0, { pos: WAXBEE, fwd, up, hang: 1, ant: t * 5, pump: Math.sin(t * 3.2), head: 0.1 * Math.sin(t * 1.7), scale: 1 });
    const B = beeBasis(WAXBEE, fwd, up), m4 = new THREE.Matrix4(), q = new THREE.Quaternion().setFromRotationMatrix(B).multiply(flakeQ);
    WAXF.forEach((lp, k) => {
      const p = lp.clone().applyMatrix4(B);
      let qq = q.clone(), s = 0.046;
      if (k === DROP && t > dropT0) {
        const u = clamp01((t - dropT0) / (dropT1 - dropT0)), uu = u * u * (3 - 2 * u) * 0.6 + u * 0.4;
        p.lerp(DROP_LAND, uu);
        p.x += 0.35 * Math.sin(u * 7.0) * (1 - u); p.z += 0.2 * Math.sin(u * 5.0 + 1) * (1 - u);
        qq = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2 + u * 5.0, u * 3.0, 0.4 + u * 2.0));
        s = 0.08;
      }
      m4.compose(p, qq, V3(s, s, s)); bellyFlakes.setMatrixAt(k, m4);
    });
    bellyFlakes.instanceMatrix.needsUpdate = true;
  }

  // ================================================================== cameras
  const HK = [
    [-6.136, END_CELL.clone().add(V3(0, 0, 1.2)), END_CELL.clone().add(V3(0, 0, -0.3)), 40],
    [-5.0, V3(3.2, 15.0, 34), V3(1.4, 12.5, HERO_FACE), 40],
    [-3.3, V3(28, -9, 150), V3(0, 8, 0), 40],
    [-1.4, V3(7.0, 3.2, 33), V3(2.6, 7.6, HERO_FACE), 40],
    [0.0, V3(6.2, 3.6, 21.5), V3(2.6, 7.6, HERO_FACE), 40],
    [2.9, V3(5.4, 4.2, 19.0), V3(2.3, 7.8, HERO_FACE), 40],
    [4.4, V3(9, 1, 40), V3(1.5, 7.5, HERO_FACE), 40],
    [5.6, V3(32, -12, 165), V3(0, 9, 0), 40],
    [6.3, V3(30, -8, 150), V3(0, 9, 0), 40],
    [7.0, V3(10, 2, 60), V3(0.5, 8, HERO_FACE), 40],
    [7.6, V3(1.5, 9.5, 24), V3(1.0, 9.0, HERO_FACE), 40],
    [12.6, V3(-0.6, 10.0, 18.5), V3(-0.4, 9.6, HERO_FACE), 40],
  ];
  const hookRaw = makePath(HK);
  // The loop point (tau 0) is a key where the push-in's speed halves; across +-SW seconds the camera follows a
  // Hermite curve between the raw path's ends (matching their velocities), so the replay never brakes at the seam.
  const SW = 0.5;
  const hermite = (a, va, b, vb, s, L) => {
    const s2 = s * s, s3 = s2 * s;
    return a.clone().multiplyScalar(2 * s3 - 3 * s2 + 1).addScaledVector(va, (s3 - 2 * s2 + s) * L)
      .addScaledVector(b, -2 * s3 + 3 * s2).addScaledVector(vb, (s3 - s2) * L);
  };
  const vel = (tt, k) => hookRaw(tt + 0.01)[k].clone().sub(hookRaw(tt - 0.01)[k]).multiplyScalar(50);
  const hookPath = (tt) => {
    const r = hookRaw(tt);
    if (Math.abs(tt) >= SW) return r;
    const s = (tt + SW) / (2 * SW), a = hookRaw(-SW), b = hookRaw(SW);
    r.pos = hermite(a.pos, vel(-SW, 'pos'), b.pos, vel(SW, 'pos'), s, 2 * SW);
    r.tgt = hermite(a.tgt, vel(-SW, 'tgt'), b.tgt, vel(SW, 'tgt'), s, 2 * SW);
    return r;
  };
  const PATHS = {
    wax: makePath([
      [12.609, st(2.6, 5.6, 4.2), st(0.12, 6.75, -0.6), 28],
      [14.2, st(1.9, 6.0, 3.3), st(0.05, 6.95, -0.6), 28],
      [15.75, st(1.25, 5.95, 2.3), st(0.0, 6.55, -0.6), 28],
      [16.3, st(1.6, 4.9, 3.4), st(0.1, 4.6, -0.6), 30],
      [17.0, st(2.7, 5.2, 8.0), st(0.1, 2.2, -0.6), 34],
      [18.6, st(4.0, 12.4, 23.8), st(0.3, 1.0, 3.0), 34],
      [19.6, st(3.6, 12.9, 25.0), st(0.3, 0.4, 3.4), 34],
      [21.2, st(2.6, 13.5, 27.5), st(0.2, -0.5, 3.9), 34],
      [23.137, st(2.2, 14.0, 28.5), st(0.2, -0.5, 4.1), 34],
    ]),
    lab: makePath([
      [23.137, st(41, 23, 21), st(40, 0, 0.5), 34],
      [24.35, st(37.5, 14, 13), st(38.5, 0, -1.5), 34],
      [25.2, st(34.8, 8.2, 3.6), st(36.1, 0.4, -3.6), 34],
      [25.9, st(35.2, 7.8, 2.8), st(36.1, 0.4, -3.9), 34],
      [26.75, st(45.2, 7.8, 3.0), st(43.9, 0.4, -3.9), 34],
      [27.6, st(34.8, 8.0, 11.6), st(36.1, 0.4, 3.9), 34],
      [28.4, st(35.3, 7.6, 11.0), st(36.1, 0.4, 3.9), 34],
      [29.4, st(45.3, 7.0, 10.8), st(43.9, 0.5, 3.9), 34],
      [30.9, st(44.6, 6.2, 9.6), st(43.9, 0.5, 3.9), 34],
      [32.582, st(41.5, 22, 17.5), st(40, 0, 0.6), 34],
    ]),
    section: makePath([
      [32.582, st(SEC.x - 0.4, SEC.y - 0.3, 3.7), st(SEC.x - 0.75, SEC.y + 0.05, 1.1), 30],
      [34.6, st(SEC.x - 0.5, SEC.y - 0.2, 3.3), st(SEC.x - 0.75, SEC.y + 0.05, 1.1), 30],
      [36.2, st(SEC.x + 8, SEC.y + 3.2, 9), st(SEC.x - 0.5, SEC.y, 0.2), 34],
      [38.645, st(SEC.x + 6.5, SEC.y + 5.2, 11.5), st(SEC.x - 0.4, SEC.y - 0.1, 0), 34],
    ]),
    theory: makePath([
      [38.645, st(122.8, 1.2, 9.5), st(120, 4.6, 0.6), 32],
      [41.0, st(121.8, 1.8, 7.6), st(120, 4.5, 0.6), 32],
      [43.633, st(121.0, 2.3, 6.3), st(120, 4.4, 0.6), 32],
    ]),
    thermal: makePath([
      [43.633, st(117.2, 2.4, 8.6), st(120, 4.8, 0.6), 34],
      [48.84, st(118.4, 2.9, 7.0), st(120, 4.7, 0.6), 34],
    ], { freeEnd: true }),
    build: makePath([
      [48.84, st(118.4, 2.9, 7.0), st(120, 4.7, 0.6), 34],
      [50.5, st(119.7, 5.6, 4.4), BF_CELLW.clone().add(V3(0, 0, 0.3)), 36],
      [51.451, BF_CELLW.clone().add(V3(0, 0, 1.55)), BF_CELLW.clone(), 40],
    ], { freeStart: true }),
    jwst: makePath([
      [57.377, firstSeg.p.clone().add(firstSeg.n.clone().multiplyScalar(260)), firstSeg.p, 40],
      [58.3, MIRROR_C.clone().add(V3(150, 60, 700)), MIRROR_C, 40],
      [59.7, ORG.space.clone().add(V3(900, 380, 1700)), ORG.space.clone(), 40],
      [60.9, ORG.space.clone().add(V3(1100, 520, 2000)), ORG.space.clone().add(V3(0, -40, 0)), 40],
      [62.564, heroSeg.p.clone().add(heroSeg.n.clone().multiplyScalar(285)), heroSeg.p, 40, 0],
    ]),
  };
  // the airliner: a logarithmic pull-back from one honeycomb cell in the floor to the whole plane
  const planeD = monoKeys([[51.451, 0.016], [52.4, 0.06], [53.3, 0.32], [54.3, 1.5], [55.3, 5.0], [56.4, 26], [57.377, 33]], { log: true });
  const D1 = V3(0.05, 1, 0.06).normalize(), D2 = V3(0.3, 0.5, 0.81).normalize(), D3 = V3(0.62, 0.2, 0.76).normalize();
  function planeCam(t) {
    const d = planeD(t), L = Math.log10(d);
    const dir = D1.clone().lerp(D2, smooth(Math.log10(1.2), Math.log10(4), L)).lerp(D3, smooth(Math.log10(4), Math.log10(30), L)).normalize();
    const tg = PANEL_TOP.clone().lerp(V3(-1.0, -0.2, 0), smooth(Math.log10(0.8), Math.log10(12), L));
    const pos = tg.clone().add(dir.clone().multiplyScalar(d));
    const up = V3(0, 0, -1).lerp(V3(0, 1, 0), smooth(Math.log10(0.9), Math.log10(2.6), L)).normalize();
    return { pos: PLW(pos.x, pos.y, pos.z), tgt: PLW(tg.x, tg.y, tg.z), fov: 40, up, near: Math.min(50, Math.max(0.04, d * 4)), far: 20000 + d * 3000 };
  }
  function cameraFor(name, t) {
    switch (name) {
      case 'hook': case 'end': return { ...hookPath(tau(t)), near: tau(t) < -5.6 ? 0.05 : 0.3 };
      case 'plane': return planeCam(t);
      case 'jwst': { const c = PATHS.jwst(t); c.roll = (Math.PI / 6) * smooth(61.3, 62.5, t); c.near = 5; c.far = 200000; return c; }
      case 'section': { const c = PATHS.section(t); c.near = t < 35.0 ? 0.02 : 0.1; c.far = 800; return c; }
      case 'wax': { const c = PATHS.wax(t); c.near = 0.05; c.far = 3000; return c; }
      case 'build': { const c = PATHS.build(t); c.near = 0.02; c.far = 3000; return c; }
      default: { const c = PATHS[name](t); c.near = 0.1; c.far = 3000; return c; }
    }
  }
  // transitions: whip pans (rotation + blur + colour fringe), dips, flashes, match cuts
  const WHIP = 0.2, WA = 0.85;
  const TR = [
    { t: startOf('wax'), k: 'whip', ax: 'y', s: 1 },
    { t: startOf('lab'), k: 'whip', ax: 'y', s: 1 },
    { t: startOf('section'), k: 'whip', ax: 'x', s: -1 },
    { t: startOf('theory'), k: 'dip' },
    { t: startOf('thermal'), k: 'flash' },
    { t: startOf('build'), k: 'flash' },
    { t: startOf('jwst'), k: 'whip', ax: 'x', s: 1, flash: '#FFF1D6' },
    { t: startOf('end'), k: 'match', flash: '#FFC24A' },
  ];
  function whipAt(t, ft) {
    for (const tr of TR) {
      if (tr.k !== 'whip') continue;
      if (ft < tr.t && ft > tr.t - WHIP - 0.05) return { ax: tr.ax, ang: -tr.s * WA * ease.in(clamp01((t - (tr.t - WHIP)) / WHIP)), amt: clamp01((t - (tr.t - WHIP)) / WHIP) };
      if (ft >= tr.t && ft < tr.t + WHIP + 0.05) return { ax: tr.ax, ang: tr.s * WA * (1 - ease.out(clamp01((t - tr.t) / WHIP))), amt: 1 - clamp01((t - tr.t) / WHIP) };
    }
    return null;
  }

  // ================================================================== overlays
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const win = (t, a, b, f = 0.28) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const pop = (t, a) => (t > a ? 1 + 0.2 * Math.exp(-(t - a) * 9) : 1);
  const put = (e, x, y, o, anchor = 'c', sc = 1) => { ov.place(e, x, y, { anchor, opacity: Math.max(0, Math.min(1, o)) }); if (sc !== 1 && o > 0) e.style.transform += ` scale(${sc.toFixed(3)})`; };
  const E = {
    plate: ov.el('', 'plate'),
    noRuler: ov.el('NO RULER', 't small'), sep: ov.el('·', 't small dim'), noPlan: ov.el('NO PLAN', 't small'),
    year: ov.el('36 BC', 't big gold'), yearLab: ov.el('VARRO GUESSES THE HEXAGON', 't label'),
    proven: ov.el('HALES PROVES IT', 't small mint'),
    best: ov.el('NO BETTER SHAPE', 't mid gold'),
    flakeTag: ov.el('WAX FLAKES', 't label'),
    count: ov.el('0', 't big'), countLab: ov.el('WAX FLAKES', 't label'), gram: ov.el('≈ 1 GRAM', 't small mint'),
    waxTag: ov.el('1 g WAX', 't small'), honeyTag: ov.el('8 g HONEY', 't small gold'),
    tiles: {
      circle: [ov.el('CIRCLES', 't small'), ov.el('GAPS', 't small red')],
      triangle: [ov.el('TRIANGLES', 't small'), ov.el('+22% WALL', 't small red')],
      square: [ov.el('SQUARES', 't small'), ov.el('+7% WALL', 't small red')],
      hexagon: [ov.el('HEXAGONS', 't small gold'), ov.el('LEAST WAX ✓', 't small mint')],
    },
    wallTag: ov.el('WAX WALL · 0.07 mm', 't label'), hairTag: ov.el('HUMAN HAIR · 0.07 mm', 't label'),
    x20: ov.el('×20', 't huge gold'), x20Lab: ov.el('ITS OWN WEIGHT IN HONEY', 't label'),
    theory: ov.el('THE MELTING THEORY', 't small strike'), theoryLab: ov.el('ROUND CELLS → HEXAGONS?', 't label'),
    heatTag: ov.el('BODY HEAT', 't label'),
    rec: ov.el('REC', 't hud rec'), thermT: ov.el('HEAT CAMERA', 't hud'), cbar: ov.el('', 'cbar'),
    c45: ov.el('45°', 't hud'), c20: ov.el('20°', 't hud'), c40: ov.el('40° WAX FLOWS', 't hud red'), tick: ov.el('', 'tick'),
    vf: ['tl', 'tr', 'bl', 'br'].map((c) => ov.el('', 'vfc ' + c)),
    waxT: ov.el('WAX 34–38 °C', 't small'),
    tooCool: ov.el('NEVER WARM ENOUGH', 't small red'),
    shapeIt: ov.el('THE BEES SHAPE THE WALLS', 't small'), check: ov.el('', 'check'),
    same: ov.el('THE SAME SHAPE', 't mid'),
    floorTag: ov.el('AIRLINER FLOOR PANEL', 't small'), floorLab: ov.el('HONEYCOMB CORE · ABOUT 1 cm', 't label'),
    n18: ov.el('1', 't huge gold'), n18Lab: ov.el('GOLD HEXAGONS', 't label'),
    jw: ov.el('JAMES WEBB', 't mid'), jwLab: ov.el('SPACE TELESCOPE · 6.5 m MIRROR', 't label'),
  };
  const LN = { flake: ov.line('#FBF4E6', 3), wax: ov.line('#FBF4E6', 3), honey: ov.line('#FFC24A', 3), wall: ov.line('#FBF4E6', 3), hair: ov.line('#FBF4E6', 3),
    heat: ov.line('#FBF4E6', 3), waxT: ov.line('#FBF4E6', 3), floor: ov.line('#FBF4E6', 3) };
  const DT = { flake: ov.dot('#FBF4E6', 7), wax: ov.dot('#FBF4E6', 7), honey: ov.dot('#FFC24A', 7), wall: ov.dot('#FBF4E6', 7), hair: ov.dot('#FBF4E6', 7),
    heat: ov.dot('#FBF4E6', 7), waxT: ov.dot('#FBF4E6', 7), floor: ov.dot('#FBF4E6', 7) };
  const TOP = 430, TOP2 = 545;
  /** a label off a 3D point with a leader line; keeps clear of the caption band (1300-1500) */
  function tag(name, e, wp, dx, dy, o, e2 = null) {
    const s = toScreen(wp, camera);
    if (!s.front || s.x < -50 || s.x > 1130 || s.y < -50 || s.y > 1970) o = 0;
    let x = s.x + dx, y = Math.max(330, Math.min(1640, s.y + dy));
    if (y > 1240 && y < 1540) y = y < 1390 ? 1240 : 1540;
    const w = Math.max(e.offsetWidth, e2 ? e2.offsetWidth : 0);
    x = dx >= 0 ? Math.max(50, Math.min(1030 - w, x)) : Math.max(50 + w, Math.min(1030, x));
    ov.place(e, x, y, { anchor: dx >= 0 ? 'l' : 'r', opacity: o });
    if (e2) ov.place(e2, x, y + 62, { anchor: dx >= 0 ? 'l' : 'r', opacity: o });
    const ln = LN[name], dt = DT[name];
    if (ln) { ln.setAttribute('points', o > 0.01 ? `${s.x.toFixed(1)},${s.y.toFixed(1)} ${(x - Math.sign(dx) * 16).toFixed(1)},${y.toFixed(1)}` : ''); ln.style.opacity = o; }
    if (dt) { dt.setAttribute('cx', s.x.toFixed(1)); dt.setAttribute('cy', s.y.toFixed(1)); dt.style.opacity = o; }
  }
  const fmt = (n) => n.toLocaleString('en-US');
  function overlays(t, name) {
    let plate = 0;
    // ---- hook
    const nr = name === 'hook' ? win(t, A.ruler - 0.05, A.and1 + 0.1) : 0, np = name === 'hook' ? win(t, A.plan - 0.05, A.and1 + 0.1) : 0;
    put(E.noRuler, 520, TOP, nr, 'r', pop(t, A.ruler)); put(E.sep, 540, TOP, np, 'c'); put(E.noPlan, 560, TOP, np, 'l', pop(t, A.plan));
    const yr = name === 'hook' ? win(t, A.maths - 0.05, A.better - 0.15) : 0;
    const yu = ramp(t, A.years2k - 0.2, A.prove - 0.05, ease.inOut);
    const y = Math.round(lerp(-36, 1999, yu));
    E.year.textContent = y < 0 ? `${-y} BC` : `AD ${y}`;
    if (yu >= 1) E.year.textContent = '1999';
    put(E.year, 540, TOP, yr, 'c', pop(t, A.prove));
    E.yearLab.textContent = t < A.years2k ? 'VARRO GUESSES THE HEXAGON' : '2,000 YEARS LATER…';
    put(E.yearLab, 540, TOP2 + 10, yr * (1 - ramp(t, A.prove - 0.2, A.prove, ease.linear)), 'c');
    put(E.proven, 540, TOP2 + 10, name === 'hook' ? win(t, A.prove, A.better - 0.15) : 0, 'c', pop(t, A.prove));
    const bs = name === 'hook' ? win(t, A.better - 0.1, endOf('hook') - 0.05, 0.25) : 0;
    put(E.best, 540, TOP + 20, bs, 'c', pop(t, A.better));
    plate = Math.max(plate, nr, np, yr, bs);
    // ---- wax
    const isWax = name === 'wax';
    const ft = isWax ? win(t, A.flakes - 0.05, A.flakes + 0.95) : 0;
    if (isWax) {
      const B = beeBasis(WAXBEE, V3(0.04 * Math.sin(t * 1.1), 1, 0).normalize(), V3(0, 0, -1));
      tag('flake', E.flakeTag, WAXF[2].clone().applyMatrix4(B), -230, 120, ft);
    } else tag('flake', E.flakeTag, V3(), -200, 0, 0);
    const prog = ramp(t, 16.45, A.gram1 + 0.15, ease.inOut);
    const landed = Math.min(1000, Math.floor(prog * 1000 + 1e-6));
    E.count.textContent = fmt(landed);
    const cw = isWax ? win(t, A.thousand - 0.25, A.every - 0.1) : 0;
    put(E.count, 540, TOP, cw, 'c', pop(t, A.thousand)); put(E.countLab, 540, TOP2, cw * (1 - ramp(t, A.gram1 - 0.1, A.gram1 + 0.1)), 'c');
    put(E.gram, 540, TOP2 + 10, isWax ? win(t, A.gram1, A.every - 0.1) : 0, 'c', pop(t, A.gram1));
    const wt = isWax ? win(t, A.every, endOf('wax') - 0.05) : 0, ht = isWax ? win(t, A.eight, endOf('wax') - 0.05) : 0;
    tag('wax', E.waxTag, st(0, 2.7, -0.8), -200, -200, wt);
    tag('honey', E.honeyTag, st(0.0, 0.9, 8.1), 230, 30, ht);
    plate = Math.max(plate, cw);
    // ---- the shape lab: a name and a verdict at each tile
    const isLab = name === 'lab';
    const tileT = { circle: [A.circles, A.gaps, A.triangles - 0.1], triangle: [A.triangles, A.triangles + 0.35, A.squares - 0.1], square: [A.squares, A.squares + 0.35, A.but2], hexagon: [A.but2 + 0.2, A.least, A.least + 0.6] };
    const over = isLab ? win(t, A.least + 0.55, endOf('lab') - 0.02, 0.3) : 0;
    for (const [k, [n0, n1, n2]] of Object.entries(tileT)) {
      const [tx, tz] = lab.TILE[k];
      const p = st(LAB.x + tx, 0.9, LAB.z + tz + lab.half);
      const s = toScreen(p, camera);
      const focusW = isLab ? win(t, n0 - 0.05, n2, 0.2) : 0;
      const ovk = k === 'hexagon' ? over : 0;
      const o1 = s.front ? Math.max(focusW, ovk) : 0, o2 = s.front ? Math.max(isLab ? win(t, n1 - 0.05, n2, 0.2) : 0, ovk) : 0;
      const yy = Math.min(1220, s.y + 60);
      put(E.tiles[k][0], s.x, yy, o1, 'c', pop(t, n0)); put(E.tiles[k][1], s.x, yy + 66, o2, 'c', pop(t, n1));
    }
    // ---- section
    const isSec = name === 'section';
    const sw = isSec ? win(t, A.thin - 0.1, A.yet + 0.1) : 0;
    tag('wall', E.wallTag, st(SEC.x - 0.695, SEC.y - 0.09, 1.16), 60, -250, sw);
    tag('hair', E.hairTag, st(SEC.x - 0.96, SEC.y + 0.445, 1.175), -60, 60, isSec ? win(t, A.hair - 0.05, A.yet + 0.1) : 0);
    const xw = isSec ? win(t, A.twenty - 0.1, endOf('section') - 0.1) : 0;
    put(E.x20, 540, TOP + 10, xw, 'c', pop(t, A.twenty)); put(E.x20Lab, 540, TOP2 + 70, xw, 'c');
    plate = Math.max(plate, xw);
    // ---- theory, thermal, build
    const th = name === 'theory' ? win(t, A.scientists - 0.05, endOf('theory') + 0.4) : name === 'thermal' ? 1 : 0;
    const thermalOn = name === 'thermal';
    put(E.theory, 540, thermalOn ? 360 : TOP, th * (thermalOn ? win(t, A.never - 0.2, endOf('thermal')) : 1), 'c');
    const strike = thermalOn ? ramp(t, A.flow - 0.05, A.flow + 0.45, ease.out) : 0;
    E.theory.style.setProperty('--sw', `${(E.theory.offsetWidth * strike).toFixed(0)}px`);
    put(E.theoryLab, 540, TOP2, name === 'theory' ? win(t, A.melted - 0.05, endOf('theory') - 0.05) : 0, 'c');
    tag('heat', E.heatTag, V3(BFW.x - 1.2, BFW.y - 2.0, BFW.z + 0.9), -160, 200, name === 'theory' ? win(t, A.bodyheat - 0.05, A.melted + 0.6) : 0);
    plate = Math.max(plate, name === 'theory' ? th : 0);
    // HUD
    const hud = thermalOn ? win(t, startOf('thermal') + 0.05, endOf('thermal'), 0.12) : 0;
    const blink = Math.floor(t * 2) % 2 === 0 ? 1 : 0.25;
    put(E.rec, 120, 250, hud * blink, 'l'); put(E.thermT, 960, 250, hud, 'r');
    E.vf.forEach((e, k) => put(e, k % 2 ? 1010 : 70, k < 2 ? 190 : 1250, hud, k % 2 ? (k < 2 ? 'tr' : 'br') : (k < 2 ? 'tl' : 'bl')));
    put(E.cbar, 990, 900, hud, 'r'); put(E.c45, 940, 560, hud, 'r'); put(E.c20, 940, 1240, hud, 'r');
    const y40 = 900 + 310 - 0.8 * 620;
    put(E.tick, 1000, y40, hud, 'r'); put(E.c40, 920, y40, hud * win(t, A.cameras, endOf('thermal')), 'r');
    tag('waxT', E.waxT, V3(BFW.x - 0.7, BFW.y - 1.3, BFW.z + 0.9), 60, -200, thermalOn ? win(t, A.never - 0.1, endOf('thermal') - 0.05) : 0, null);
    put(E.tooCool, 540, TOP2 - 70, thermalOn ? win(t, A.flow, endOf('thermal') - 0.05) : 0, 'c', pop(t, A.flow));
    const bw = name === 'build' ? win(t, A.shaping - 0.1, endOf('build') - 0.2) : 0;
    put(E.shapeIt, 540, TOP, bw, 'c'); put(E.check, 540, TOP2 + 40, bw * fadeIn(t, A.walls3 - 0.1), 'c', pop(t, A.walls3));
    plate = Math.max(plate, bw, thermalOn ? 0.6 : 0);
    // ---- plane
    const isPl = name === 'plane';
    const sm = isPl ? win(t, A.same - 0.1, A.from + 0.4) : 0;
    put(E.same, 540, TOP, sm, 'c', pop(t, A.same));
    const fl = isPl ? win(t, A.airplane - 0.15, endOf('plane') - 0.02, 0.2) : 0;
    tag('floor', E.floorTag, PLW(PANEL.x, FLOOR_Y, PANEL.z), 90, -300, fl, E.floorLab);
    plate = Math.max(plate, sm);
    // ---- the telescope
    const isJ = name === 'jwst';
    const lit = Math.min(18, Math.floor(jw.gold.userData.U.uFlash.value + 1e-6));
    E.n18.textContent = String(Math.max(1, lit));
    const nw = isJ ? win(t, A.eighteen - 0.05, A.james - 0.1) : 0;
    put(E.n18, 540, TOP, nw, 'c', 1 + 0.12 * Math.exp(-((jw.gold.userData.U.uFlash.value % 1) * 6))); put(E.n18Lab, 540, TOP2 + 70, nw, 'c');
    const jn = isJ ? win(t, A.james - 0.05, endOf('jwst') - 0.25) : 0;
    put(E.jw, 540, TOP, jn, 'c', pop(t, A.james)); put(E.jwLab, 540, TOP2, jn, 'c');
    plate = Math.max(plate, nw, jn);
    put(E.plate, 0, 0, plate * 0.9, 'tl');
  }

  // ================================================================== update
  let LOOK = {};
  const tmpQ = new THREE.Quaternion();
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const [name] = shotAt(ft);
    const set = setOf[name];
    for (const [k, g] of Object.entries(SETS)) g.visible = k === set;
    bellyFlakes.visible = name === 'wax';
    bees.group.visible = !Q.has('nobees');
    scene.environment = ENV[set]; scene.environmentIntensity = ENVI[set];
    MODE.uBlue.value = name === 'hook' ? ramp(t, A.and1 + 0.1, A.maths + 0.2, ease.inOut) * (1 - ramp(t, A.better + 0.3, endOf('hook') - 0.05, ease.inOut)) : 0;
    MODE.uTherm.value = name === 'thermal' ? 1 : 0;
    MODE.uHeatC.value.set(BFW.x, BFW.y - 1.5, BFW.z + 0.8); MODE.uHeatR.value = 2.4; MODE.uHeatAmt.value = name === 'thermal' ? 0.16 : 0;

    // ---- per set
    let focus = V3(0, 0, 0);
    if (set === 'tree') {
      updateTreeBees(t);
      forest.shaftM.uniforms.uT.value = t;
      treeMotes.material.uniforms.uT.value = t; treeMotes.material.uniforms.uPer.value = D;
      const LU = lines.material.uniforms;
      const gold = name === 'hook' ? win(t, A.perfect - 0.1, A.hexa + 1.0, 0.45) : 0;
      const blue = MODE.uBlue.value;
      LU.uOp.value = Math.max(gold, blue);
      LU.uC.value.set(2.4, 7.6);
      LU.uWave.value = gold > 0 && blue < 0.01 ? 0.5 + 14 * ramp(t, A.perfect - 0.1, A.hexa + 0.5, ease.out) : 2 + 30 * ramp(t, A.and1 + 0.1, A.maths + 0.6, ease.inOut);
      LU.uCol.value.set(blue > 0.5 ? '#FFC24A' : '#FFB838');
      LU.uGlow.value = blue > 0.5 ? 2.6 : 1.7;
      LU.uOne.value.set(0, 9.5);
      LU.uOneAmt.value = name === 'hook' ? win(t, A.engineer - 0.2, endOf('hook'), 0.3) : 0;
    } else if (set === 'studio') {
      if (name === 'wax') {
        hideBees(1); updateWaxBee(t);
        const prog = ramp(t, 16.45, A.gram1 + 0.15, ease.inOut);
        ws.setFlakes(lerp(-1 / 6, 1, ramp(t, 16.1, A.gram1 + 0.15, ease.inOut)), t);
        ws.setLCD((0.91 * Math.min(1000, Math.floor(prog * 1000 + 1e-6)) / 1000).toFixed(2) + ' g');
        ws.cubes.forEach((c, k) => { const s = Math.max(0.0001, backOut((t - (20.45 + k * 0.15)) / 0.35)) * (t > 20.45 + k * 0.15 ? 1 : 0); c.scale.setScalar(Math.max(1e-4, s)); });
        focus = st(3, 2, -0.5);
      } else if (name === 'lab') {
        hideBees(0);
        const grow = 0.04 + 0.96 * ramp(t, startOf('lab') + 0.05, A.counts + 0.35, ease.out);
        const end = ramp(t, A.least + 0.3, endOf('lab'), ease.inOut);
        lab.set({ grow,
          glow: { triangle: 0.9 * fadeIn(t, A.triangles, A.triangles + 0.4) * (1 - 0.5 * end), square: 0.9 * fadeIn(t, A.squares, A.squares + 0.4) * (1 - 0.5 * end) },
          honey: { hexagon: ramp(t, A.but2 + 0.5, A.most + 0.6, ease.inOut) },
          gapGlow: 0.85 * fadeIn(t, A.gaps - 0.1, A.gaps + 0.35) * (1 - 0.4 * end) });
        focus = st(LAB.x, 0, LAB.z);
      } else if (name === 'section') {
        hideBees(0);
        const lv = 0.9 * ramp(t, A.yet - 0.1, A.twenty + 0.4, ease.inOut);
        sec.front.apply(undefined, () => lv, () => 0); sec.back.apply(undefined, () => lv, () => 0);
        sec.hair.material.opacity = 1 - ramp(t, A.yet + 0.2, A.yet + 1.0, ease.inOut); sec.hair.visible = sec.hair.material.opacity > 0.01;
        focus = st(SEC.x, SEC.y, SEC.z);
      } else {
        hideBees(16);
        updateBuildBees(t, name === 'build' ? 1 : name === 'thermal' ? 0.6 : 0.2);
        const morph = name === 'theory' ? ramp(t, A.melted + 0.1, A.into + 0.6, ease.inOut) : 1;
        const warm = name === 'theory' ? ramp(t, A.bodyheat - 0.2, A.bodyheat + 0.6) * (1 - 0.6 * ramp(t, A.into + 0.6, endOf('theory'))) : 0;
        bf.set({ morph, grow: 0.55 + 0.45 * ramp(t, startOf('thermal'), endOf('build'), ease.linear), glow: 0, warm });
        focus = st(BF.x, BF.y, BF.z);
      }
    } else if (set === 'plane') {
      hideBees(0);
      sky.m.uniforms.uT.value = t;
      focus = PLW(0, 0, 0);
    } else {
      hideBees(0);
      const lit = 18 * ramp(t, A.eighteen - 0.05, A.golden + 1.0, ease.linear);
      jw.gold.userData.U.uFlash.value = lit + (t > A.golden + 1.0 ? (t - A.golden - 1.0) * 0.6 : 0);
      focus = ORG.space.clone();
    }
    bees.commit();
    setLights(LIGHTS[set], focus);

    // ---- camera
    const c = window.camOverride ? { ...window.camOverride, pos: V3(...window.camOverride.pos).add(ORG[set]), tgt: V3(...window.camOverride.tgt).add(ORG[set]) } : cameraFor(name, t);
    camera.position.copy(c.pos); camera.up.copy(c.up ?? V3(0, 1, 0)); camera.lookAt(c.tgt);
    if (c.roll) camera.rotateZ(c.roll);
    const wh = whipAt(t, ft);
    if (wh) camera.rotateOnAxis(wh.ax === 'y' ? V3(0, 1, 0) : V3(1, 0, 0), wh.ang);
    camera.fov = c.fov ?? 40; camera.near = c.near ?? 0.3; camera.far = c.far ?? 20000; camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    // domes that follow the camera
    if (set === 'plane') { sky.sky.position.copy(camera.position).sub(ORG.plane); sky.sky.updateMatrixWorld(); }
    if (set === 'space') { stars.position.copy(camera.position).sub(ORG.space); stars.updateMatrixWorld(); }

    // ---- the film look for this frame
    const L = {};
    if (wh) { L.ca = 1.4 * Math.sin(Math.PI * Math.min(1, wh.amt)) + 0.6 * wh.amt; L.caDir = wh.ax === 'y' ? [1, 0] : [0, 1]; }
    if (name === 'theory') { L.mono = 0.45; L.fade = 0.1; L.fadeColor = '#6A4418'; }
    if (name === 'thermal') { L.thermal = 1; L.bloom = 0.03; L.grain = 0.04; }
    for (const tr of TR) {
      const d = ft - tr.t;
      if (tr.k === 'dip' && Math.abs(d) < 0.4) { L.fade = Math.max(L.fade ?? 0, d < 0 ? ramp(d, -0.25, 0, ease.in) : 1 - ramp(d, 0, 0.35, ease.out)); L.fadeColor = '#0E0804'; }
      if ((tr.k === 'flash' || tr.flash) && d > -0.1 && d < 0.45) {
        const a = d < 0 ? 0.35 * ramp(d, -0.1, 0, ease.in) : (tr.k === 'flash' ? 0.85 : 0.55) * (1 - ramp(d, 0, 0.4, ease.out));
        if (a > (L.fade ?? 0)) { L.fade = a; L.fadeColor = tr.flash || '#FFFFFF'; }
        L.bloom = 0.16 + 0.4 * a;
      }
    }
    if (set === 'space') L.exposure = 1.05;
    if (set === 'plane') L.exposure = 0.92;
    LOOK = L;
    if (!opt.sub) overlays(t, name);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 600)); } }); return out; };
  window.__scene = scene; window.__sets = SETS;
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; },
    counts: () => ({ cells: hero.cells.length, walls: hero.edges.length, posts: hero.verts.length }),
    endCell: () => END_CELL.toArray(), heroSeg: () => heroSeg.p.toArray(),
  };
  const BLUR = [[4.2, 7.8, 3], [15.9, 17.1, 3], [51.45, 53.6, 3], [57.377, 58.3, 3], [61.0, 62.564, 3], [62.564, 65.6, 3], [-1, 0.6, 2], [D - 0.6, D + 1, 2]];
  for (const tr of TR) if (tr.k === 'whip') BLUR.push([tr.t - WHIP - 0.02, tr.t + WHIP + 0.02, 5]);
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.024, vignette: 0.32, exposure: 1.0, bloom: 0.16, bloomThreshold: 1.0, bg: '#0A0705' },
    blurSamples(t) {
      if (Q.get('blur') === '0') return 1;
      let k = 1; for (const [a, b, n] of BLUR) if (t > a && t < b) k = Math.max(k, n);
      return k;
    },
    look() { return LOOK; },
  };
}

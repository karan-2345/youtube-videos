// scenes/3d/lib/figures.js -- people (from the molasses Short's figurines) dressed for Cappadocia: villagers in wool
// tunics, long dresses and head scarves, felt caps and cloth wraps; the man of 1963 in a flat cap and jacket; raiders in
// pointed helmets and cloaks. Instanced body parts posed by a small forward-kinematics rig each frame.
//
// Local frame of a figure: forward = +x, up = +y, its left side = -z. yaw = -PI/2 faces +z (the camera side of the cut).
//   buildPeople(N, U) -> { group, dress(i, d), set(i, pose), begin(), commit(), handM }
import * as THREE from 'three';
import { tint, mulberry } from './common.js';
import { underLit } from './lamplight.js';

export function mergeGeos(list) {
  const arrs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of arrs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of arrs) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + g.attributes.position.count) * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}
function cap(r, len, segs = 10) { const g = new THREE.CapsuleGeometry(r, len, 4, segs); g.translate(0, -len / 2 - r * 0.2, 0); return g; }
const W = '#ffffff';
function wobble(g, amt, freq, yk = 1) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), y = p.getY(i); const k = 1 + amt * Math.sin(a * freq + y * 3) * yk; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
  g.computeVertexNormals(); return g;
}

function geometries() {
  const M = (list) => mergeGeos(list);
  // tunic / jacket body: a tapered capsule, broad at the shoulders, a belt
  const torso = new THREE.CapsuleGeometry(0.155, 0.36, 4, 14); torso.scale(1, 1, 1.3); torso.translate(0, 0.33, 0);
  const tp = torso.attributes.position;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); const k = 0.86 + 0.14 * Math.min(1, Math.max(0, (y - 0.1) / 0.45)); tp.setX(i, tp.getX(i) * k); tp.setZ(i, tp.getZ(i) * k); }
  torso.computeVertexNormals();
  const chest = new THREE.SphereGeometry(0.16, 14, 10); chest.scale(0.82, 0.72, 1.3); chest.translate(0.02, 0.5, 0);
  const belt = new THREE.TorusGeometry(0.15, 0.022, 6, 20); belt.rotateX(Math.PI / 2); belt.scale(0.95, 1, 1.25); belt.translate(0, 0.14, 0);
  const torsoG = M([tint(torso, W), tint(chest, W), tint(belt, '#5A4A3A')]);
  // 1963: open jacket lapels over a white shirt
  const lapL = new THREE.BoxGeometry(0.02, 0.26, 0.07); lapL.rotateX(0.35); lapL.translate(0.15, 0.52, -0.06);
  const lapR = new THREE.BoxGeometry(0.02, 0.26, 0.07); lapR.rotateX(-0.35); lapR.translate(0.15, 0.52, 0.06);
  const shirtV = new THREE.BoxGeometry(0.02, 0.2, 0.08); shirtV.translate(0.155, 0.52, 0);
  const crav = new THREE.CylinderGeometry(0.075, 0.09, 0.08, 12); crav.translate(0.01, 0.65, 0);
  const collarG = M([tint(lapL, '#AAAAAA'), tint(lapR, '#AAAAAA'), tint(shirtV, '#F2EEE6'), tint(crav, '#F2EEE6')]);
  // a long dress / robe: a flared cone to the ankle, gathered folds
  const sk = new THREE.CylinderGeometry(0.2, 0.42, 0.88, 22, 4, true);
  wobble(sk, 0.06, 9); sk.translate(0, -0.36, 0); sk.computeVertexNormals();
  const skirtG = tint(sk, W);
  // a knee-length tunic skirt for the men (and the raiders' mail)
  const ts = new THREE.CylinderGeometry(0.19, 0.29, 0.5, 18, 2, true); wobble(ts, 0.05, 7); ts.translate(0, -0.15, 0);
  const tunskG = tint(ts, W);
  // a cloak (raiders): open at the front, to the calf
  const oc = new THREE.CylinderGeometry(0.21, 0.36, 0.95, 18, 3, true, 0.5, Math.PI * 2 - 1.0);
  wobble(oc, 0.05, 6); oc.rotateY(Math.PI); oc.translate(0, 0.08, 0); oc.computeVertexNormals();
  const shoulders = new THREE.SphereGeometry(0.24, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.42); shoulders.scale(0.9, 0.7, 1.15); shoulders.translate(0, 0.47, 0);
  const cloakG = M([tint(oc, W), tint(shoulders, W)]);
  // head: face with eyes and brows, ears, nose, neck
  const head = new THREE.SphereGeometry(0.105, 18, 14); head.scale(0.98, 1.15, 0.92); head.translate(0.01, 0.16, 0);
  const jaw = new THREE.SphereGeometry(0.08, 12, 8); jaw.scale(1.05, 0.8, 1.0); jaw.translate(0.03, 0.09, 0);
  const nose = new THREE.ConeGeometry(0.02, 0.055, 6); nose.rotateZ(-Math.PI / 2 - 0.4); nose.translate(0.112, 0.155, 0);
  const earL = new THREE.SphereGeometry(0.025, 6, 6); earL.scale(0.6, 1.2, 0.4); earL.translate(0.0, 0.16, -0.098);
  const earR = earL.clone(); earR.translate(0, 0, 0.196);
  const parts = [tint(head, W), tint(jaw, W), tint(nose, W), tint(earL, W), tint(earR, W)];
  for (const s of [-1, 1]) {
    const eye = new THREE.SphereGeometry(0.014, 8, 6); eye.scale(0.6, 1, 1); eye.translate(0.098, 0.185, s * 0.036); parts.push(tint(eye, '#141010'));
    const brow = new THREE.BoxGeometry(0.012, 0.012, 0.045); brow.rotateX(s * 0.15); brow.translate(0.1, 0.215, s * 0.038); parts.push(tint(brow, '#3A2A20'));
  }
  const neck = new THREE.CylinderGeometry(0.05, 0.06, 0.12, 8); neck.translate(0, 0.04, 0); parts.push(tint(neck, W));
  const headG = M(parts);
  const mouth = new THREE.SphereGeometry(0.022, 10, 6); mouth.scale(0.4, 0.5, 1.3);
  const mouthG = tint(mouth, '#3A1612');
  // hair, beard, moustache
  const hairC = new THREE.SphereGeometry(0.115, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52); hairC.scale(1.0, 1.05, 0.98); hairC.rotateZ(0.42); hairC.translate(-0.016, 0.175, 0);
  const hairG = tint(hairC, W);
  const bd = new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI * 2, Math.PI * 0.35, Math.PI * 0.65); bd.scale(1.0, 1.1, 1.05); bd.translate(0.035, 0.12, 0);
  const beardG = tint(bd, W);
  const mo = new THREE.CapsuleGeometry(0.012, 0.06, 3, 6); mo.rotateX(Math.PI / 2); mo.translate(0.104, 0.122, 0);
  const moustG = tint(mo, W);
  // headwear: a felt cap, a cloth wrap, a woman's scarf (over the hair, down to the shoulders), a flat cap, a helmet
  const felt = new THREE.CylinderGeometry(0.1, 0.108, 0.11, 18); felt.translate(0, 0.27, 0);
  const feltT = new THREE.SphereGeometry(0.1, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2); feltT.scale(1, 0.35, 1); feltT.translate(0, 0.325, 0);
  const feltG = M([tint(felt, W), tint(feltT, W)]);
  const wrap = new THREE.SphereGeometry(0.122, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55); wrap.scale(1.02, 1.15, 1.0); wrap.rotateZ(0.3); wrap.translate(-0.01, 0.19, 0);
  const wr2 = new THREE.TorusGeometry(0.105, 0.028, 8, 18); wr2.rotateX(Math.PI / 2); wr2.rotateZ(0.25); wr2.translate(0.0, 0.24, 0);
  const wrapG = M([tint(wrap, W), tint(wr2, W)]);
  const sc1 = new THREE.SphereGeometry(0.128, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62); sc1.scale(1.0, 1.12, 1.02); sc1.rotateZ(0.42); sc1.translate(-0.012, 0.18, 0);
  const sc2 = new THREE.CylinderGeometry(0.115, 0.22, 0.3, 18, 2, true, Math.PI * 0.25, Math.PI * 1.5); wobble(sc2, 0.05, 7); sc2.rotateY(Math.PI / 2 + Math.PI * 0.5); sc2.translate(-0.02, -0.02, 0);
  const scarfG = M([tint(sc1, W), tint(sc2, W)]);
  const fc1 = new THREE.SphereGeometry(0.118, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42); fc1.scale(1.12, 0.62, 1.02); fc1.translate(0.012, 0.215, 0);
  const fc2 = new THREE.CylinderGeometry(0.075, 0.075, 0.012, 14, 1, false, -Math.PI / 2, Math.PI); fc2.scale(1.0, 1, 1.25); fc2.translate(0.09, 0.235, 0); fc2.rotateZ(-0.12);
  const flatcapG = M([tint(fc1, W), tint(fc2, W)]);
  const hm = new THREE.ConeGeometry(0.13, 0.26, 18, 2); hm.translate(0, 0.37, 0);
  const hmR = new THREE.TorusGeometry(0.125, 0.014, 6, 18); hmR.rotateX(Math.PI / 2); hmR.translate(0, 0.245, 0);
  const hmN = new THREE.BoxGeometry(0.014, 0.1, 0.025); hmN.translate(0.125, 0.19, 0);
  const helmG = M([tint(hm, W), tint(hmR, '#C8C8C8'), tint(hmN, W)]);
  // arms (sleeve) and hands
  const uarmG = tint(cap(0.05, 0.24), W);
  const farm = cap(0.043, 0.21); const cuff = new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10); cuff.translate(0, -0.28, 0);
  const farmG = M([tint(farm, W), tint(cuff, '#D8D8D8')]);
  const hand = new THREE.SphereGeometry(0.047, 10, 8); hand.scale(0.9, 1.3, 0.75); hand.translate(0, -0.34, 0);
  const thumb = new THREE.SphereGeometry(0.02, 6, 5); thumb.scale(1, 1.6, 1); thumb.translate(0.03, -0.32, 0.03);
  const handG = M([tint(hand, W), tint(thumb, W)]);
  // legs (baggy trousers) and boots
  const th = cap(0.082, 0.34); wobble(th, 0.04, 5);
  const thighG = tint(th, W);
  const shinG = tint(cap(0.062, 0.32), W);
  const boot = new THREE.BoxGeometry(0.23, 0.07, 0.1); boot.translate(0.05, -0.47, 0);
  const ankle = new THREE.CylinderGeometry(0.064, 0.068, 0.14, 10); ankle.translate(0, -0.41, 0);
  const toe = new THREE.SphereGeometry(0.05, 8, 6); toe.scale(1.2, 0.7, 1); toe.translate(0.15, -0.47, 0);
  const bootG = M([tint(boot, W), tint(ankle, W), tint(toe, W)]);
  return { torso: torsoG, collar: collarG, skirt: skirtG, tunsk: tunskG, cloak: cloakG, head: headG, mouth: mouthG, hair: hairG,
    beard: beardG, moust: moustG, felt: feltG, wrap: wrapG, scarf: scarfG, flatcap: flatcapG, helm: helmG,
    uarm: uarmG, farm: farmG, hand: handG, thigh: thighG, shin: shinG, boot: bootG };
}

const PER = { torso: 1, collar: 1, skirt: 1, tunsk: 1, cloak: 1, head: 1, mouth: 1, hair: 1, beard: 1, moust: 1,
  felt: 1, wrap: 1, scarf: 1, flatcap: 1, helm: 1, uarm: 2, farm: 2, hand: 2, thigh: 2, shin: 2, boot: 2 };
const PARTS = Object.keys(PER);
const HATS = ['felt', 'wrap', 'scarf', 'flatcap', 'helm'];

export const SKIN = ['#E6BE9A', '#D8AA84', '#C79470', '#B07D5A', '#94643F'];
/** Wardrobes: plant-dyed wool and linen (madder red, indigo, walnut brown, weld yellow, undyed cream). */
export function dressFor(kind, r) {
  const pick = (a) => a[Math.floor(r() * a.length) % a.length];
  const skin = pick(SKIN);
  if (kind === 'woman') {
    return { coat: pick(['#7A2C22', '#2F3F5E', '#8A5A2E', '#5E6A3A', '#D9CDB4', '#6A3A4A', '#9A3A2A']), skirt: pick(['#5A2A22', '#26324A', '#6A4A2E', '#4A4A32', '#3A2E2A', '#7A3428']),
      trousers: '#000', boot: '#3A2A1E', skin, hair: '#1E140E', hat: 'scarf', hatC: pick(['#EDE6D6', '#E8E0CC', '#B8402E', '#3A4A6A', '#D8B04A', '#F2EEE4']) };
  }
  if (kind === 'child') {
    return { coat: pick(['#B8402E', '#D9CDB4', '#4A5A7A', '#C89A4A']), trousers: pick(['#5A4A3A', '#3A3A40']), boot: pick(['#3A2A1E', 'skin']), skin, hair: pick(['#1E140E', '#3A2618']),
      hat: pick(['none', 'none', 'felt']), hatC: '#6A5A48', tunsk: true };
  }
  if (kind === 'man1963') return { coat: '#4A4640', trousers: '#2E2C2A', boot: '#1A1410', skin: '#C79470', hair: '#1E140E', hat: 'flatcap', hatC: '#3A3632', collar: true, moust: true };
  if (kind === 'town') {      // 1923-1963 townsfolk walking the street
    const w = r() < 0.45;
    return w
      ? { coat: pick(['#6A3A30', '#3A4258', '#5A5040', '#7A6A50']), skirt: pick(['#3A3430', '#4A3E34', '#2E3040']), trousers: '#000', boot: '#1A1410', skin, hair: '#1E140E', hat: 'scarf', hatC: pick(['#EDE6D6', '#E8E0CC', '#8A3A2A', '#D8C8A0']) }
      : { coat: pick(['#4A4640', '#3A3A3E', '#5A4A3A', '#2E3440']), trousers: pick(['#2E2C2A', '#3A3632']), boot: '#1A1410', skin, hair: '#1E140E', hat: pick(['flatcap', 'flatcap', 'felt']), hatC: pick(['#3A3632', '#4A4038']), collar: r() < 0.5, moust: r() < 0.6 };
  }
  if (kind === 'raider') {
    return { coat: pick(['#5A3428', '#4A4038', '#3A3430']), trousers: pick(['#3A3028', '#2E2A26']), boot: '#1A120E', skin, hair: '#1A120C',
      hat: 'helm', hatC: pick(['#8A8C90', '#9A9890', '#7A7670']), cloak: pick(['#6A1E18', '#3A2E26', '#7A2A1C', '#2E2A30']), tunsk: true, beard: r() < 0.7 };
  }
  // villager man
  return { coat: pick(['#8A6A4A', '#D9CDB4', '#6A4A32', '#7A2C22', '#4A5068', '#9A8A68', '#5A4A3A']), trousers: pick(['#3A3028', '#4A4038', '#2E2A30', '#5A4A38']),
    boot: pick(['#3A2A1E', '#2A1E16']), skin, hair: pick(['#1E140E', '#2A1A10', '#4A3020', '#8A8078']),
    hat: pick(['felt', 'wrap', 'wrap', 'none']), hatC: pick(['#7A6A58', '#E8E0CC', '#5A4A3A', '#B8A888', '#8A3A2A']), tunsk: true, beard: r() < 0.55 };
}

export function buildPeople(N, U, seed = 7) {
  const G = geometries();
  const group = new THREE.Group(); group.name = 'people';
  const meshes = {}, fades = {};
  for (const k of PARTS) {
    const cnt = N * PER[k];
    const fade = new THREE.InstancedBufferAttribute(new Float32Array(cnt), 1);
    G[k].setAttribute('aFade', fade);
    const rough = { skirt: 0.95, torso: 0.9, cloak: 0.92, helm: 0.35, boot: 0.6, hair: 0.75, head: 0.6, hand: 0.6, scarf: 0.95 }[k] ?? 0.85;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: rough, metalness: k === 'helm' ? 0.55 : 0 });
    underLit(mat, U, {
      vHead: 'attribute float aFade; varying float vFade; varying vec3 vOP;',
      vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvFade = aFade; vOP = position;' },
      fHead: 'varying float vFade; varying vec3 vOP;',
      frag: { '#include <color_fragment>': `#include <color_fragment>
        if (vFade > 0.001 && vnoise3(vOP * 30.) < vFade) discard;
        // homespun cloth: a coarse weave and soft folds
        diffuseColor.rgb *= 0.9 + 0.14 * vnoise3(vOP * vec3(70., 20., 70.)) + 0.05 * sin(vOP.y * 140. + vOP.x * 30.);` },
    });
    const m = new THREE.InstancedMesh(G[k], mat, cnt);
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < cnt; i++) m.setColorAt(i, new THREE.Color(1, 1, 1));
    meshes[k] = m; fades[k] = fade;
    group.add(m);
  }
  const dressOf = new Array(N).fill(null);
  function dress(i, d) {
    dressOf[i] = d;
    const C = (h) => new THREE.Color(h);
    const setC = (k, c) => { for (let j = 0; j < PER[k]; j++) meshes[k].setColorAt(i * PER[k] + j, c); };
    const skin = C(d.skin);
    setC('torso', C(d.coat)); setC('uarm', C(d.coat)); setC('farm', C(d.coat));
    setC('collar', C(d.coat)); setC('skirt', C(d.skirt || '#000')); setC('tunsk', C(d.coat)); setC('cloak', C(d.cloak || d.coat));
    setC('head', skin); setC('hand', skin); setC('mouth', C('#ffffff'));
    setC('hair', C(d.hair)); setC('beard', C(d.hair)); setC('moust', C(d.hair));
    setC('thigh', C(d.trousers)); setC('shin', d.skirt ? skin : C(d.trousers));
    setC('boot', d.boot === 'skin' ? skin : C(d.boot));
    for (const h of HATS) setC(h, C(d.hatC || '#222'));
    for (const k of PARTS) meshes[k].instanceColor.needsUpdate = true;
  }

  // ---------------------------------------------------------------- the rig
  const used = new Uint8Array(N);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const tr = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z);
  const rz = (a) => new THREE.Matrix4().makeRotationZ(a);
  const rx = (a) => new THREE.Matrix4().makeRotationX(a);
  const ry = (a) => new THREE.Matrix4().makeRotationY(a);
  const mul = (a, b) => new THREE.Matrix4().multiplyMatrices(a, b);
  const sc = (x, y, z) => new THREE.Matrix4().makeScale(x, y, z);
  const handM = Array.from({ length: N * 2 }, () => new THREE.Matrix4());

  /** pose: { x, y, z, yaw, scale, phase, walk, lean, twist, side, arms: [shL, elL, shR, elR, sprL, sprR], thigh, knee,
   *  headTilt, headTurn, mouth, fade, sit, kneel, splay, crouch } */
  function set(i, s) {
    used[i] = 1;
    const d = dressOf[i] || {};
    const fade = s.fade ?? 0;
    for (const k of PARTS) for (let j = 0; j < PER[k]; j++) fades[k].array[i * PER[k] + j] = fade;
    const hide = (k) => { for (let j = 0; j < PER[k]; j++) meshes[k].setMatrixAt(i * PER[k] + j, zero); };
    if (fade >= 0.999) { for (const k of PARTS) hide(k); return; }
    const S = s.scale ?? 0.94;
    const ph = s.phase ?? 0, wk = s.walk ?? 0;
    const bob = -0.035 * wk * Math.abs(Math.cos(ph));
    const root = mul(mul(tr(s.x, s.y ?? 0, s.z), ry(s.yaw ?? 0)), sc(S, S, S));
    const cr = s.crouch ?? 0;
    const pelvisY = s.sit ? 0.48 : s.kneel ? 0.5 + 0.08 * (1 - s.kneel) : 0.93 - 0.3 * cr;
    const pelvis = mul(root, tr(0, pelvisY + bob + (s.hop ?? 0), 0));
    for (const side of [-1, 1]) {
      const j = side < 0 ? 0 : 1;
      const p = side < 0 ? ph : ph + Math.PI;
      let th = (s.sit ? 1.45 : 0) + (s.thigh ?? 0) + wk * 0.42 * Math.sin(p) + cr * 0.9;
      let kn = (s.sit ? 1.5 : 0) + (s.knee ?? 0) + wk * (0.12 + 0.6 * Math.max(0, Math.cos(p)) ** 1.5) + cr * 1.6;
      if (s.kneel) { th = 0.15; kn = 1.62; }
      const spl = (s.splay ?? 0) * side;
      const hip = mul(mul(mul(pelvis, tr(0, -0.02, side * 0.095)), rx(-spl)), rz(th));
      meshes.thigh.setMatrixAt(i * 2 + j, hip);
      const knee = mul(mul(hip, tr(0, -0.44, 0)), rz(-kn));
      meshes.shin.setMatrixAt(i * 2 + j, knee);
      meshes.boot.setMatrixAt(i * 2 + j, knee);
    }
    const lean = s.lean ?? 0;
    const torso = mul(mul(mul(pelvis, rz(-lean)), rx(s.side ?? 0)), ry(s.twist ?? 0));
    meshes.torso.setMatrixAt(i, torso);
    meshes.collar.setMatrixAt(i, d.collar ? torso : zero);
    if (d.skirt) meshes.skirt.setMatrixAt(i, mul(pelvis, rz(-lean * 0.2 + (s.sit || s.kneel ? 0.5 : 0)))); else hide('skirt');
    if (d.tunsk && !d.skirt) meshes.tunsk.setMatrixAt(i, mul(pelvis, rz(-0.03 * wk * Math.sin(2 * ph) + (s.sit ? 0.9 : 0)))); else hide('tunsk');
    if (d.cloak) meshes.cloak.setMatrixAt(i, mul(mul(torso, rz(0.08 + 0.05 * wk + (s.cloakK ?? 0))), sc(1, s.sit ? 0.8 : 1, 1 + 0.1 * wk))); else hide('cloak');
    const headM = mul(mul(mul(torso, tr(0.0, 0.66, 0)), ry(s.headTurn ?? 0)), rz(s.headTilt ?? lean * 0.5));
    meshes.head.setMatrixAt(i, headM);
    meshes.hair.setMatrixAt(i, d.hat === 'scarf' ? zero : headM);
    meshes.beard.setMatrixAt(i, d.beard ? headM : zero);
    meshes.moust.setMatrixAt(i, d.moust ? headM : zero);
    const mo = s.mouth ?? 0.12;
    meshes.mouth.setMatrixAt(i, mul(mul(headM, tr(0.103, 0.105 - 0.008 * mo, 0)), sc(1, 0.4 + 2.6 * mo, 1)));
    for (const h of HATS) meshes[h].setMatrixAt(i, d.hat === h ? headM : zero);
    const a = s.arms || [0.08, 0.2, 0.08, 0.22, 0.06, 0.06];
    for (const side of [-1, 1]) {
      const o = side < 0 ? 0 : 2, j = side < 0 ? 0 : 1;
      const sh = mul(mul(mul(torso, tr(0, 0.55, side * 0.21)), rx(-side * (a[4 + j] ?? 0))), rz(a[o]));
      meshes.uarm.setMatrixAt(i * 2 + j, sh);
      const el = mul(mul(sh, tr(0, -0.3, 0)), rz(a[o + 1]));
      meshes.farm.setMatrixAt(i * 2 + j, el);
      meshes.hand.setMatrixAt(i * 2 + j, el);
      handM[i * 2 + j].copy(el).multiply(tr(0, -0.34, 0));
    }
  }
  function begin() { used.fill(0); }
  function commit() {
    for (let i = 0; i < N; i++) if (!used[i]) for (const k of PARTS) for (let j = 0; j < PER[k]; j++) meshes[k].setMatrixAt(i * PER[k] + j, zero);
    for (const k of PARTS) { meshes[k].instanceMatrix.needsUpdate = true; fades[k].needsUpdate = true; }
  }
  return { group, set, dress, begin, commit, N, meshes, handM, dressOf };
}

// ---------------------------------------------------------------- poses
export const stand = (k = 0) => ({ arms: [0.08 + 0.03 * Math.sin(k), 0.2, 0.08, 0.22, 0.06, 0.06], lean: 0.02, headTilt: 0.02 });
export function idle(t, k = 0) {
  const b = Math.sin(t * 1.3 + k * 2.3);
  return { arms: [0.1 + 0.05 * b, 0.25 + 0.1 * Math.sin(t * 0.9 + k), 0.1 - 0.04 * b, 0.3, 0.06, 0.06], lean: 0.03 + 0.02 * b, headTilt: 0.02, headTurn: 0.25 * Math.sin(t * 0.4 + k * 1.7), twist: 0.05 * b };
}
export function walkPose(phase, amt = 1) {
  return { phase, walk: amt, arms: [0.1 + 0.32 * Math.sin(phase + Math.PI) * amt, 0.25, 0.1 + 0.32 * Math.sin(phase) * amt, 0.25, 0.05, 0.05], lean: 0.06 };
}
export function runPose(phase, amt = 1) {
  return { phase, walk: 1.6 * amt, arms: [0.1 + 0.9 * Math.sin(phase + Math.PI) * amt, 1.3, 0.1 + 0.9 * Math.sin(phase) * amt, 1.3, 0.12, 0.12],
    lean: 0.3 * amt, headTilt: -0.12 * amt, hop: 0.05 * amt * Math.abs(Math.sin(phase)), mouth: 0.3 };
}
/** Two-handed overhead swing (sledgehammer): u 0 = raised behind the head, 1 = struck forward and down. */
export function swingPose(u) {
  const sh = 3.0 - 2.1 * u, el = 0.6 - 0.55 * u;
  return { arms: [sh, el, sh + 0.05, el, -0.22, -0.22], lean: -0.12 + 0.45 * u, headTilt: -0.1 + 0.2 * u, thigh: 0.1, knee: 0.15 + 0.1 * u, twist: 0.1 - 0.2 * u };
}
/** A pick at a rock face: right arm high, the strike forward. */
export function pickPose(u, k = 0) {
  return { arms: [0.9 + 0.3 * u, 0.9, 2.7 - 1.6 * u, 0.5 - 0.3 * u, 0.1, -0.1], lean: 0.05 + 0.25 * u, headTilt: 0.05, twist: -0.15 + 0.2 * u, thigh: 0.12, knee: 0.2 };
}
/** Leaning into something heavy (the rolling stone). */
export function pushPose(t, k = 0) {
  const s = Math.sin(t * 6 + k) * 0.05;
  return { arms: [1.35 + s, 0.35, 1.3 - s, 0.4, 0.15, 0.15], lean: 0.42, headTilt: -0.15, thigh: 0.45, knee: 0.55, mouth: 0.3 };
}
/** Kneeling at the oven, reaching in with dough or bread. u = reach. */
export function bakePose(t, u) {
  return { kneel: 1, arms: [0.7 + 0.9 * u, 0.9 - 0.6 * u, 0.6 + 0.9 * u, 0.9 - 0.6 * u, 0.15, 0.15], lean: 0.25 + 0.25 * u, headTilt: 0.15 };
}
/** Holding a lamp or lantern up in the right hand. */
export function lanternPose(t, k = 0, up = 1) {
  return { arms: [0.08, 0.25, 0.4 + 0.9 * up, 0.7 - 0.3 * up, 0.06, -0.1], lean: 0.04 };
}
/** Hauling on a rope hand over hand (the well). */
export function haulPose(t) {
  const a = Math.sin(t * 5), b = Math.sin(t * 5 + Math.PI);
  return { arms: [1.6 + 0.6 * a, 0.4 + 0.4 * b, 1.6 + 0.6 * b, 0.4 + 0.4 * a, 0.1, 0.1], lean: -0.1 + 0.08 * a, thigh: 0.2, knee: 0.3 };
}
/** Sitting astride (the raiders on horseback). */
export function ridePose(t, k = 0) {
  const g = Math.sin(t * 9 + k);
  return { sit: 1, splay: 0.35, thigh: -0.2, knee: -0.6, arms: [0.9, 1.2, 1.0 + 0.6 * Math.max(0, g), 1.0, 0.15, 0.15], lean: 0.25 + 0.05 * g, headTilt: -0.1 };
}
/** Beckoning people on (a hand waving them in). */
export function beckon(t, k = 0) {
  const w = Math.sin(t * 7 + k);
  return { arms: [0.1, 0.2, 1.9 + 0.4 * w, 1.0 + 0.5 * w, 0.05, 0.2], lean: 0.05, headTurn: 0.3 * Math.sin(t * 2 + k), mouth: 0.35 };
}

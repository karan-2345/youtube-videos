// scenes/3d/lib/human.js -- (the figures of the Ice King / molasses Shorts, re-sculpted for the Tunguska Short: shaped torso and limbs, hands with fingers, boots,
// a modelled face with eyes, lips, brows and an optional beard; cloth weave, folds and skin shading) people: a coat or shirt, trousers or a skirt, boots
// or bare feet, a hat (top hat, straw hat, turban, head wrap), a face with eyes, brows and a mouth that opens to laugh.
// Instanced body parts posed by a small forward-kinematics rig each frame (one draw call per part for the whole crowd).
//
// Local frame of a figure: forward = +x, up = +y, its left side = -z. Limbs hang along -y from their joint; a positive
// angle about z swings a limb forward (+x).
//   buildPeople(N, seed) -> { group, dress(i, d), set(i, pose), begin(), commit(), meshes }
//   poses: stand(), laugh(t, k), point(t), sit(), amazed(t, k), walk(phase)
import * as THREE from 'three';
import { patch, tint, mulberry } from './common.js';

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

const W = '#ffffff';
// ---------------------------------------------------------------- sculpted geometry (metres; forward = +x, left = -z)
const V2 = (x, y) => new THREE.Vector2(x, y);
function lathe(prof, segs = 28, depth = 1, noise = 0, seed = 1) {
  if (prof[0][1] > prof[prof.length - 1][1]) prof = prof.slice().reverse();   // bottom-up, so the faces point out
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => V2(Math.max(r, 1e-4), y)), segs);
  const p = g.attributes.position;
  const rr = mulberry(seed);
  const ph = [rr() * 6, rr() * 6, rr() * 6];
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    x *= depth;
    if (noise > 0) {                       // cloth folds: soft creases around the limb, a little sag
      const a = Math.atan2(z, x);
      const k = 1 + noise * (Math.sin(a * 3 + y * 23 + ph[0]) * 0.5 + Math.sin(a * 7 - y * 41 + ph[1]) * 0.3 + Math.sin(y * 67 + a * 2 + ph[2]) * 0.2);
      x *= k; z *= k;
    }
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}
function sph(r, ws = 14, hs = 10) { return new THREE.SphereGeometry(r, ws, hs); }
function capsule(r, len, segs = 8) { const g = new THREE.CapsuleGeometry(r, len, 3, segs); g.translate(0, -len / 2 - r, 0); return g; }
function sculptHead() {
  // a skull-and-face shape from a dense sphere: jaw and chin, cheekbones, brow ridge, eye sockets, a rounder back
  const g = new THREE.SphereGeometry(0.1, 56, 40);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const ny = y / 0.1, nx = x / 0.1, nz = z / 0.1;
    y *= 1.2; x *= 1.04; z *= 0.88;
    const low = Math.max(0, -ny);                                  // the lower half: jaw
    z *= 1 - 0.32 * low * low;
    x *= 1 - 0.18 * low * low + 0.12 * low * Math.max(nx, 0);
    if (nx > 0) {
      const front = nx;
      // chin forward, brow ridge, eye sockets, cheekbones
      x += 0.012 * front * Math.exp(-((ny + 0.85) ** 2) / 0.02) ;
      x += 0.008 * front * Math.exp(-((ny - 0.32) ** 2) / 0.01) * (1 - 0.5 * Math.abs(nz));
      x -= 0.011 * front * Math.exp(-((ny - 0.14) ** 2) / 0.012 - ((Math.abs(nz) - 0.34) ** 2) / 0.02);
      z *= 1 + 0.06 * Math.exp(-((ny + 0.05) ** 2) / 0.03) * Math.abs(nz);
      // the mouth line, a hint of the philtrum
      x -= 0.004 * front * Math.exp(-((ny + 0.47) ** 2) / 0.002) * Math.exp(-(nz * nz) / 0.08);
    } else {
      x *= 1.05 + 0.08 * Math.max(0, ny);                          // the back of the skull
    }
    p.setXYZ(i, x + 0.008, y + 0.165, z);
  }
  g.computeVertexNormals();
  return g;
}
function nose() {
  const parts = [];
  const bridge = new THREE.CylinderGeometry(0.008, 0.016, 0.05, 8, 3); bridge.scale(1, 1, 0.8);
  const bp = bridge.attributes.position; for (let i = 0; i < bp.count; i++) { if (bp.getX(i) < 0) bp.setX(i, bp.getX(i) * 0.3); }
  bridge.rotateZ(0.32); bridge.translate(0.107, 0.168, 0); parts.push(bridge);
  const tip = sph(0.0115, 10, 8); tip.scale(1.1, 0.9, 1.15); tip.translate(0.116, 0.143, 0); parts.push(tip);
  for (const s of [-1, 1]) { const w = sph(0.008, 8, 6); w.scale(1.1, 0.8, 1); w.translate(0.106, 0.142, s * 0.011); parts.push(w); }
  return parts;
}
function handGeo(curl = 0.5) {
  const parts = [];
  const palm = new THREE.BoxGeometry(0.075, 0.085, 0.028, 2, 2, 1);
  const pp = palm.attributes.position; for (let i = 0; i < pp.count; i++) { pp.setX(i, pp.getX(i) * (1 - 0.15 * (pp.getY(i) / 0.0425))); }
  palm.translate(0, -0.315, 0); palm.computeVertexNormals();
  parts.push(tint(palm, '#ffffff'));
  const knuck = capsule(0.016, 0.05, 8); knuck.rotateZ(Math.PI / 2); knuck.translate(0.028, -0.357, 0); parts.push(tint(knuck, '#ffffff'));
  const L = [0.068, 0.078, 0.074, 0.058];
  for (let f = 0; f < 4; f++) {
    const x = -0.027 + f * 0.018;
    const g1 = capsule(0.0085, L[f] * 0.5, 6), g2 = capsule(0.0078, L[f] * 0.45, 6);
    g2.rotateZ(0); g2.translate(0, -L[f] * 0.5 - 0.004, 0); g2.rotateX(-0.6 * curl); // the end joint curls in
    const fin = mergeGeos([tint(g1, '#ffffff'), tint(g2, '#ffffff')]);
    fin.rotateX(-0.35 * curl); fin.translate(x, -0.355, 0.004);
    parts.push(fin);
    const nail = sph(0.006, 6, 4); nail.scale(1, 1.4, 0.4); nail.translate(x, -0.355 - L[f] * 0.95, -0.006 - 0.03 * curl); parts.push(tint(nail, '#F0D8D0'));
  }
  const th = capsule(0.0105, 0.03, 6); th.rotateZ(0.25); th.rotateX(0.5); th.translate(0.03, -0.3, -0.014); parts.push(tint(th, '#ffffff'));
  return mergeGeos(parts);
}

function geometries() {
  const M = (list) => mergeGeos(list);
  // torso: hips, waist, chest and shoulders; a shirt with folds, a belt, a placket and buttons
  const torso = lathe([[0.0, -0.08], [0.13, -0.075], [0.158, -0.02], [0.165, 0.06], [0.152, 0.17], [0.147, 0.24], [0.162, 0.33], [0.185, 0.42], [0.196, 0.49], [0.19, 0.545], [0.15, 0.585], [0.085, 0.618], [0.055, 0.64], [0.0, 0.645]], 32, 0.64, 0.018, 3);
  const tp = torso.attributes.position;
  for (let i = 0; i < tp.count; i++) {
    const x = tp.getX(i), y = tp.getY(i), z = tp.getZ(i);
    // chest forward, shoulder blades back, a slight belly
    const chest = Math.exp(-((y - 0.42) ** 2) / 0.006) * Math.max(0, x) * 0.28;
    const blades = Math.exp(-((y - 0.45) ** 2) / 0.008) * Math.max(0, -x) * 0.12 * (Math.abs(z) > 0.05 ? 1 : 0.3);
    tp.setX(i, x + chest * Math.sign(x || 1) - blades + Math.exp(-((y - 0.12) ** 2) / 0.004) * Math.max(0, x) * 0.1);
  }
  torso.computeVertexNormals();
  const parts = [tint(torso, W)];
  for (const s of [-1, 1]) { const d = sph(0.06, 16, 12); d.scale(0.95, 0.8, 1); d.translate(0, 0.53, s * 0.175); parts.push(tint(d, W)); }   // shoulders
  const belt = new THREE.TorusGeometry(0.152, 0.018, 6, 36); belt.rotateX(Math.PI / 2); belt.scale(0.66, 1, 1); belt.translate(0, 0.1, 0); parts.push(tint(belt, '#5A4030'));
  const buckle = new THREE.BoxGeometry(0.01, 0.035, 0.04); buckle.translate(0.103, 0.1, 0); parts.push(tint(buckle, '#8A7A50'));
  // placket (side-buttoned Russian shirt / waistcoat front) and buttons
  const plk = new THREE.BoxGeometry(0.006, 0.17, 0.022); plk.translate(0.112, 0.5, 0.03); plk.rotateZ(-0.05); parts.push(tint(plk, '#D8D8D8'));
  for (let k = 0; k < 4; k++) { const b = sph(0.006, 6, 4); b.translate(0.118, 0.44 + k * 0.042, 0.03); parts.push(tint(b, '#6A6058')); }
  const torsoG = M(parts);
  // collar band and an open neck
  const col = new THREE.CylinderGeometry(0.058, 0.072, 0.06, 16, 1, true); col.translate(0.004, 0.64, 0);
  const collarG = M([tint(col, W)]);
  // coat tails / a waistcoat back (kept for the London man's frock)
  const tl = new THREE.BoxGeometry(0.04, 0.55, 0.15); tl.translate(-0.13, -0.2, -0.08); tl.rotateZ(-0.12);
  const tr2 = new THREE.BoxGeometry(0.04, 0.55, 0.15); tr2.translate(-0.13, -0.2, 0.08); tr2.rotateZ(-0.12);
  const tailsG = M([tint(tl, W), tint(tr2, W)]);
  const sk = lathe([[0.2, 0.0], [0.26, -0.3], [0.34, -0.6], [0.36, -0.86]], 28, 1, 0.04, 5); sk.translate(0, -0.0, 0);
  const skirtG = tint(sk, W);
  // head: sculpted skull and face, nose, ears, lips; the neck
  const hp = [tint(sculptHead(), W)];
  for (const n of nose()) hp.push(tint(n, W));
  for (const s of [-1, 1]) {
    const ear = sph(0.022, 10, 8); ear.scale(0.55, 1.25, 0.35); ear.translate(0.004, 0.165, s * 0.09); hp.push(tint(ear, W));
    const inner = sph(0.012, 6, 5); inner.scale(0.5, 1.1, 0.3); inner.translate(0.006, 0.165, s * 0.094); hp.push(tint(inner, '#B08070'));
    const lid = sph(0.0125, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); lid.scale(0.8, 0.32, 1.15); lid.translate(0.092, 0.1865, s * 0.031); hp.push(tint(lid, W));
  }
  const lipU = capsule(0.0055, 0.026, 6); lipU.rotateX(Math.PI / 2); lipU.translate(0.106, 0.112, 0.013); hp.push(tint(lipU, '#B87A6A'));
  const lipL = capsule(0.0065, 0.022, 6); lipL.rotateX(Math.PI / 2); lipL.translate(0.104, 0.102, 0.011); hp.push(tint(lipL, '#B87A6A'));
  const neck = new THREE.CylinderGeometry(0.047, 0.056, 0.13, 14); neck.translate(-0.004, 0.035, 0); hp.push(tint(neck, W));
  const adam = sph(0.01, 6, 5); adam.translate(0.045, 0.05, 0); hp.push(tint(adam, W));
  const headG = M(hp);
  // eyes (white, own part): sclera with an iris and a pupil
  const ep = [];
  for (const s of [-1, 1]) {
    const e = sph(0.0105, 14, 10); e.translate(0.088, 0.176, s * 0.031); ep.push(tint(e, '#F2EEE8'));
    const ir = sph(0.0058, 10, 8); ir.scale(0.35, 1, 1); ir.translate(0.0982, 0.176, s * 0.0305); ep.push(tint(ir, '#4A3424'));
    const pu = sph(0.0029, 8, 6); pu.scale(0.3, 1, 1); pu.translate(0.1002, 0.176, s * 0.0305); ep.push(tint(pu, '#050505'));
  }
  const eyesG = M(ep);
  const mouth = sph(0.02, 10, 6); mouth.scale(0.35, 0.45, 1.25);
  const mouthG = tint(mouth, '#3A1612');
  // hair: a cap of short hair with a strand texture, sideburns, eyebrows
  const hairC = new THREE.SphereGeometry(0.108, 32, 18, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const hcp = hairC.attributes.position;
  for (let i = 0; i < hcp.count; i++) { const x = hcp.getX(i), y = hcp.getY(i), z = hcp.getZ(i); const a = Math.atan2(z, x); hcp.setXYZ(i, x * (1 + 0.03 * Math.sin(a * 11)), y * 1.18 * (1 + 0.04 * Math.sin(a * 9 + y * 40)), z * 0.92); }
  hairC.computeVertexNormals(); hairC.rotateZ(0.5); hairC.translate(-0.006, 0.178, 0);
  const hpz = [tint(hairC, W)];
  const back = sph(0.104, 20, 12); back.scale(1.06, 1.0, 0.93); back.translate(-0.022, 0.165, 0); hpz.push(tint(back, W));
  for (const s of [-1, 1]) {
    const sb = new THREE.BoxGeometry(0.03, 0.055, 0.012); sb.translate(0.03, 0.14, s * 0.087); hpz.push(tint(sb, W));
    const brow = capsule(0.0052, 0.026, 5); brow.rotateX(Math.PI / 2); brow.rotateY(s * 0.15); brow.translate(0.1, 0.198, s * 0.031 - 0.013); hpz.push(tint(brow, W));
  }
  const hairG = M(hpz);
  // beard and moustache (own part: only some wear them)
  const bd = [];
  const must = capsule(0.0085, 0.036, 6); must.rotateX(Math.PI / 2); must.translate(0.109, 0.124, 0.018);
  const mp = must.attributes.position; for (let i = 0; i < mp.count; i++) { const z = mp.getZ(i); mp.setY(i, mp.getY(i) - 18 * z * z); }
  must.computeVertexNormals(); bd.push(tint(must, W));
  // a short full beard: the jaw and chin of the head shape pushed out a few millimetres, the mouth left clear
  const bh = sculptHead().toNonIndexed(); const bpp = bh.attributes.position, bnn = bh.attributes.normal;
  const keepP = [];
  for (let i = 0; i < bpp.count; i += 3) {
    let cx = 0, cy = 0, cz = 0; for (let j = 0; j < 3; j++) { cx += bpp.getX(i + j) / 3; cy += bpp.getY(i + j) / 3; cz += bpp.getZ(i + j) / 3; }
    const jaw = cy < 0.122 && cx > -0.03;
    const side = cy < 0.16 && cx > -0.02 && cx < 0.05 && Math.abs(cz) > 0.06;
    const lips = cx > 0.07 && Math.abs(cz) < 0.028 && cy > 0.088 && cy < 0.122;
    if ((jaw || side) && !lips) for (let j = 0; j < 3; j++) {
      const k = i + j, n = 0.006 + 0.004 * Math.sin(bpp.getX(k) * 400) * Math.sin(bpp.getZ(k) * 380) + (bpp.getY(k) < 0.07 ? 0.006 : 0);
      keepP.push(bpp.getX(k) + bnn.getX(k) * n, bpp.getY(k) + bnn.getY(k) * n - (bpp.getY(k) < 0.06 ? 0.008 : 0), bpp.getZ(k) + bnn.getZ(k) * n);
    }
  }
  const beard = new THREE.BufferGeometry(); beard.setAttribute('position', new THREE.Float32BufferAttribute(keepP, 3)); beard.computeVertexNormals();
  bd.push(tint(beard, W));
  const beardG = M(bd);
  // hats
  const th1 = new THREE.CylinderGeometry(0.098, 0.088, 0.2, 18); th1.translate(0, 0.37, 0);
  const th2 = new THREE.CylinderGeometry(0.16, 0.16, 0.012, 22); th2.scale(1.1, 1, 0.92); th2.translate(0, 0.27, 0);
  const thb = new THREE.CylinderGeometry(0.0995, 0.0995, 0.03, 18); thb.translate(0, 0.295, 0);
  const tophatG = M([tint(th1, W), tint(th2, W), tint(thb, '#555555')]);
  const st1 = new THREE.CylinderGeometry(0.09, 0.1, 0.08, 16); st1.translate(0, 0.315, 0);
  const st2 = new THREE.CylinderGeometry(0.26, 0.24, 0.012, 24); st2.translate(0, 0.28, 0);
  const strawG = M([tint(st1, W), tint(st2, '#E8E0C8')]);
  const turban = [];
  for (let k = 0; k < 9; k++) { const u = k / 8, tt = new THREE.TorusGeometry(0.104 - 0.050 * u * u, 0.026 - 0.004 * u, 8, 28); tt.rotateX(Math.PI / 2); tt.scale(1.10, 1, 0.94); tt.rotateX(0.20 * (k % 2 ? 1 : -1) * (1 - 0.4 * u)); tt.rotateZ(0.10 * ((k % 3) - 1) + 0.10); tt.translate(-0.004 - 0.018 * u, 0.235 + 0.098 * u, 0); turban.push(tint(tt, W)); }
  { const cr = new THREE.SphereGeometry(0.098, 20, 12); cr.scale(1.08, 0.86, 0.95); cr.translate(-0.012, 0.268, 0); turban.push(tint(cr, W)); const tl = new THREE.SphereGeometry(0.03, 10, 8); tl.scale(0.8, 2.4, 1.1); tl.rotateZ(-0.25); tl.translate(-0.112, 0.17, 0.02); turban.push(tint(tl, W)); }
  const turbanG = M(turban);
  const wrap = new THREE.SphereGeometry(0.122, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55); wrap.scale(1.02, 1.15, 1.0); wrap.rotateZ(0.3); wrap.translate(-0.01, 0.19, 0);
  const wrapG = M([tint(wrap, W)]);
  // flat cap with a stitched crown and a stiff peak; a bowler; a cloche
  const fc1 = new THREE.SphereGeometry(0.122, 28, 12, 0, Math.PI * 2, 0, Math.PI * 0.42);
  const fcp = fc1.attributes.position; for (let i = 0; i < fcp.count; i++) { const a = Math.atan2(fcp.getZ(i), fcp.getX(i)); fcp.setY(i, fcp.getY(i) * (1 + 0.04 * Math.cos(a * 8))); }
  fc1.computeVertexNormals(); fc1.scale(1.16, 0.6, 1.03); fc1.translate(0.016, 0.228, 0); fc1.rotateZ(-0.08);
  const fcb = new THREE.TorusGeometry(0.106, 0.008, 6, 32); fcb.rotateX(Math.PI / 2); fcb.scale(1.08, 1, 0.98); fcb.translate(0.004, 0.23, 0);
  const fc2 = new THREE.CylinderGeometry(0.08, 0.08, 0.01, 18, 1, false, -Math.PI / 2, Math.PI); fc2.scale(1.0, 1, 1.25); fc2.translate(0.1, 0.236, 0); fc2.rotateZ(-0.16);
  const fbtn = sph(0.008, 6, 4); fbtn.translate(0.0, 0.3, 0);
  const flatcapG = M([tint(fc1, W), tint(fcb, '#CCCCCC'), tint(fc2, W), tint(fbtn, W)]);
  const bw1 = new THREE.SphereGeometry(0.104, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5); bw1.scale(1.0, 0.95, 0.95); bw1.translate(0, 0.255, 0);
  const bw2 = lathe([[0.104, 0.0], [0.14, 0.004], [0.158, 0.014], [0.16, 0.02]], 28, 1.1); bw2.translate(0, 0.25, 0);
  const bw3 = new THREE.CylinderGeometry(0.106, 0.106, 0.022, 24); bw3.translate(0, 0.27, 0);
  const bowlerG = M([tint(bw1, W), tint(bw2, W), tint(bw3, '#444444')]);
  const cl1 = new THREE.SphereGeometry(0.12, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6); cl1.scale(1.04, 1.05, 1.0); cl1.translate(0, 0.2, 0);
  const cl2 = new THREE.TorusGeometry(0.12, 0.02, 6, 20); cl2.rotateX(Math.PI / 2); cl2.translate(0, 0.17, 0);
  const clocheG = M([tint(cl1, W), tint(cl2, '#666666')]);
  // sleeves (with folds at the elbow), forearms with turned-back cuffs, hands with fingers
  const uarmG = tint(lathe([[0.0, 0.03], [0.05, 0.02], [0.06, -0.02], [0.057, -0.1], [0.05, -0.22], [0.046, -0.3], [0.0, -0.33]], 20, 0.95, 0.06, 7), W);
  const farmL = lathe([[0.0, 0.02], [0.047, 0.01], [0.046, -0.06], [0.041, -0.18], [0.036, -0.24], [0.0, -0.25]], 18, 0.9, 0.05, 9);
  const cuff = lathe([[0.04, -0.2], [0.046, -0.21], [0.046, -0.25], [0.04, -0.26]], 18, 0.92);
  const wrist = new THREE.CylinderGeometry(0.024, 0.027, 0.05, 10); wrist.translate(0, -0.27, 0);
  const farmG = M([tint(farmL, W), tint(cuff, '#D8D8D8'), tint(wrist, '#E9C3A0')]);
  const handG = handGeo(0.3);
  // trousers (thighs and shins with knees and folds)
  const thighG = tint(lathe([[0.0, 0.05], [0.082, 0.03], [0.09, -0.04], [0.082, -0.2], [0.068, -0.36], [0.06, -0.44], [0.0, -0.47]], 22, 0.95, 0.05, 11), W);
  const shinG = tint(lathe([[0.0, 0.03], [0.062, 0.01], [0.064, -0.06], [0.06, -0.2], [0.053, -0.36], [0.05, -0.42], [0.0, -0.45]], 20, 0.95, 0.06, 13), W);
  // boots: a tall shaft over the trousers, a shaped foot, sole and heel
  const shaft = lathe([[0.066, -0.13], [0.062, -0.2], [0.058, -0.33], [0.055, -0.43]], 20, 0.95, 0.04, 15);
  const foot = new THREE.BoxGeometry(0.24, 0.075, 0.095, 6, 2, 2);
  const fp = foot.attributes.position; for (let i = 0; i < fp.count; i++) { const x = fp.getX(i), y = fp.getY(i); const k = x > 0 ? 1 - 0.35 * (x / 0.12) ** 2 : 1; fp.setZ(i, fp.getZ(i) * k); fp.setY(i, y * (x > 0.05 ? 1 - 0.4 * (x - 0.05) / 0.07 : 1) + (y > 0 ? -0.01 * Math.max(0, x / 0.12) : 0)); }
  foot.computeVertexNormals(); foot.translate(0.05, -0.465, 0);
  const ankle = new THREE.CylinderGeometry(0.056, 0.062, 0.1, 14); ankle.translate(0, -0.44, 0);
  const sole = new THREE.BoxGeometry(0.25, 0.014, 0.1); sole.translate(0.05, -0.506, 0);
  const heel = new THREE.BoxGeometry(0.06, 0.03, 0.085); heel.translate(-0.045, -0.5, 0);
  const bootG = M([tint(shaft, W), tint(foot, W), tint(ankle, W), tint(sole, '#555555'), tint(heel, '#555555')]);
  // a knee-length overcoat with lapels opening at the front
  const oc = lathe([[0.2, 0.05], [0.24, -0.15], [0.29, -0.45], [0.31, -0.6]], 30, 0.7, 0.05, 17);
  const op = oc.attributes.position; const keep = [];
  const ocI = oc.index.array; const newIdx = [];
  for (let i = 0; i < ocI.length; i += 3) { const a = ocI[i], b = ocI[i + 1], c = ocI[i + 2]; const cx = (op.getX(a) + op.getX(b) + op.getX(c)) / 3, cz = (op.getZ(a) + op.getZ(b) + op.getZ(c)) / 3; if (!(cx > 0 && Math.abs(cz) < 0.035)) newIdx.push(a, b, c); }
  oc.setIndex(newIdx); oc.translate(0, -0.05, 0);
  const ocoatG = tint(oc, W);
  return { torso: torsoG, collar: collarG, tails: tailsG, skirt: skirtG, head: headG, eyes: eyesG, mouth: mouthG, hair: hairG, beard: beardG,
    tophat: tophatG, straw: strawG, turban: turbanG, wrap: wrapG, uarm: uarmG, farm: farmG, hand: handG, thigh: thighG, shin: shinG, boot: bootG,
    flatcap: flatcapG, bowler: bowlerG, cloche: clocheG, ocoat: ocoatG };
}

const PER = { torso: 1, collar: 1, tails: 1, skirt: 1, head: 1, eyes: 1, beard: 1, mouth: 1, hair: 1, tophat: 1, straw: 1, turban: 1, wrap: 1,
  flatcap: 1, bowler: 1, cloche: 1, ocoat: 1,
  uarm: 2, farm: 2, hand: 2, thigh: 2, shin: 2, boot: 2 };
const PARTS = Object.keys(PER);
const HATS = ['tophat', 'straw', 'turban', 'wrap', 'flatcap', 'bowler', 'cloche'];

/** Wardrobes. */
export const SKIN = ['#E9C3A0', '#D9A982', '#B97E57', '#8E5A3A', '#6B4029', '#4E2E1D'];
export function dressFor(kind, r) {
  const pick = (a) => a[Math.floor(r() * a.length) % a.length];
  if (kind === 'tudor') return { coat: '#1D2330', trousers: '#C9BFA8', boot: '#151110', skin: '#E2B795', hair: '#5A3A22', hat: 'tophat', hatC: '#16161A', collar: '#F4F1EA', tails: true };
  if (kind === 'merchant') return { coat: pick(['#3A2A22', '#24324A', '#4A3A2A', '#2E3B2E']), trousers: pick(['#CFC5AE', '#B7AA8E', '#8C7F6A']), boot: '#18120E', skin: pick(SKIN.slice(0, 2)), hair: pick(['#3A2618', '#6A4A2A', '#9A9088']), hat: pick(['tophat', 'tophat', 'none']), hatC: pick(['#1A1818', '#3A2E24']), collar: '#EEE9DC', tails: true };
  if (kind === 'islander') {
    const woman = r() < 0.45;
    return woman
      ? { coat: pick(['#F1E9D6', '#E7C74A', '#D9573C', '#F2EEE6']), skirt: pick(['#C3402F', '#2E6FA0', '#E0A63A', '#5E8C3A', '#F2EEE6']), trousers: '#000000', boot: 'skin', skin: pick(SKIN.slice(2)), hair: '#120C08', hat: 'wrap', hatC: pick(['#D9573C', '#E7C74A', '#2E6FA0', '#F2EEE6']), collar: null }
      : { coat: pick(['#F1E9D6', '#E9E2D0', '#CDB79A', '#8FA7C0']), trousers: pick(['#CDBB98', '#E8E0CC', '#6E6A5E']), boot: pick(['skin', '#2A1E16']), skin: pick(SKIN.slice(2)), hair: '#120C08', hat: pick(['straw', 'straw', 'none']), hatC: '#D8C28C', collar: null };
  }
  if (kind === 'sailor') return { coat: pick(['#E9E4D8', '#2C3E5C', '#B8432E']), trousers: pick(['#E2DCCB', '#2C3E5C']), boot: pick(['skin', '#1E1612']), skin: pick(SKIN.slice(0, 4)), hair: pick(['#2A1A10', '#6A4A2A']), hat: pick(['straw', 'none', 'none']), hatC: '#D2BC88', collar: null };
  if (kind === 'calcutta') {
    const brit = r() < 0.4;
    return brit
      ? { coat: pick(['#F2EEE4', '#E4DCC8', '#24324A']), trousers: '#EDE8DC', boot: '#1A1410', skin: pick(SKIN.slice(0, 2)), hair: '#5A3A22', hat: pick(['tophat', 'straw']), hatC: pick(['#1A1818', '#E9E0C8']), collar: '#F4F1EA', tails: r() < 0.5 }
      : { coat: pick(['#F4F0E6', '#EFE6CF', '#E9DCC0']), trousers: pick(['#F4F0E6', '#EDE5D2']), boot: 'skin', skin: pick(SKIN.slice(2, 5)), hair: '#120C08', hat: pick(['turban', 'turban', 'none']), hatC: pick(['#F4F0E6', '#D9573C', '#E7C74A', '#B8432E']), collar: null };
  }
  if (kind === 'cutter') return { coat: pick(['#4A3A2E', '#3A3F48', '#5A2E28']), trousers: pick(['#3E3A34', '#5A5248']), boot: '#18120E', skin: pick(SKIN.slice(0, 2)), hair: '#3A2618', hat: pick(['wrap', 'none']), hatC: pick(['#6A2A22', '#3A3F48']), collar: null };
  if (kind === 'man1919') {
    return { coat: pick(['#2B2A2E', '#3A3028', '#2E3440', '#4A4038', '#352B26', '#55483C']), trousers: pick(['#2E2C2A', '#45403A', '#3A3A40']),
      boot: '#141010', skin: pick(SKIN.slice(0, 3)), hair: pick(['#2A1A10', '#4A3020', '#151010', '#7A6A5A']),
      hat: pick(['flatcap', 'flatcap', 'bowler', 'bowler', 'none']), hatC: pick(['#3A3530', '#22201E', '#4A4038', '#2A2A30']),
      collar: '#E9E4D8', ocoat: r() < 0.7 };
  }
  if (kind === 'woman1919') {
    return { coat: pick(['#3E2A30', '#2C3546', '#5A4636', '#2F3A30', '#6A3A30']), skirt: pick(['#2A2626', '#3A3036', '#463C34', '#2A3040']),
      trousers: '#000000', boot: '#141010', skin: pick(SKIN.slice(0, 3)), hair: pick(['#2A1A10', '#5A3A22', '#151010']),
      hat: 'cloche', hatC: pick(['#5A2E2E', '#2A2A36', '#6A5A48', '#3A4A3A']), collar: null };
  }
  if (kind === 'worker1919') {
    return { coat: pick(['#3A4250', '#4A3E34', '#5A5048', '#2E3A48']), trousers: pick(['#3A3A42', '#4A4238', '#2E3440']), boot: '#18120E',
      skin: pick(SKIN.slice(0, 4)), hair: pick(['#2A1A10', '#3A2618']), hat: pick(['flatcap', 'flatcap', 'none']), hatC: pick(['#3A3530', '#4A4440']), collar: null };
  }
  if (kind === 'summer') {
    const woman = r() < 0.5;
    return woman
      ? { coat: pick(['#F2EEE4', '#E6D8C0', '#DCE4EC', '#F0E2C8']), skirt: pick(['#D8CCB4', '#9AA8B8', '#C8B898', '#E8E0D0']), trousers: '#000', boot: '#3A2A20', skin: pick(SKIN.slice(0, 3)), hair: pick(['#2A1A10', '#5A3A22']), hat: pick(['straw', 'cloche', 'none']), hatC: pick(['#E8DCC0', '#C8A878', '#8A4A3A']), collar: null }
      : { coat: pick(['#F0ECE2', '#E8E2D4', '#D8D2C4']), trousers: pick(['#5A5248', '#C8BEA8', '#3A3A40']), boot: '#2A1E16', skin: pick(SKIN.slice(0, 3)), hair: pick(['#2A1A10', '#4A3020']), hat: pick(['straw', 'flatcap', 'none']), hatC: pick(['#E0D2A8', '#6A6050']), collar: null };
  }
  return { coat: '#888888', trousers: '#666666', boot: '#222222', skin: SKIN[1], hair: '#222', hat: 'none', hatC: '#222', collar: null };
}

export function buildPeople(N, seed = 7) {
  const G = geometries();
  const group = new THREE.Group();
  const meshes = {};
  const fades = {};
  const mols = {};
  for (const k of PARTS) {
    const cnt = N * PER[k];
    const fade = new THREE.InstancedBufferAttribute(new Float32Array(cnt), 1);
    G[k].setAttribute('aFade', fade);
    const mol = new THREE.InstancedBufferAttribute(new Float32Array(cnt).fill(-99), 1);
    G[k].setAttribute('aMol', mol); mols[k] = mol;
    const rough = { skirt: 0.9, torso: 0.86, tails: 0.86, tophat: 0.45, boot: 0.32, hair: 0.75, beard: 0.8, head: 0.5, hand: 0.55, eyes: 0.08, bowler: 0.5 }[k] ?? 0.82;
    const kind = ['head', 'hand'].includes(k) ? 1 : ['hair', 'beard'].includes(k) ? 2 : k === 'eyes' ? 3 : k === 'boot' ? 4 : 0;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: rough, metalness: 0 });
    patch(mat, {
      vHead: 'attribute float aFade; attribute float aMol; varying float vFade; varying float vMol; varying vec3 vOP; varying vec3 vWP;',
      vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvFade = aFade; vMol = aMol; vOP = position;',
        '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;' },
      fHead: 'varying float vFade; varying float vMol; varying vec3 vOP; varying vec3 vWP; float molK = 0.;',
      frag: { '#include <color_fragment>': `#include <color_fragment>
        if (vFade > 0.001 && vnoise3(vOP * 30.) < vFade) discard;
        // cloth: a woven texture, wear and soft creases; skin: pores, flush and warmth; hair: strands; boots: leather
        { float kind = ${kind}.;
          if (kind < 0.5) {
            float weave = 0.5 + 0.5 * sin(vOP.y * 2400.) * sin((vOP.x + vOP.z) * 2400.);
            float crease = vnoise3(vOP * vec3(30., 90., 30.));
            float wear = vnoise3(vOP * 12.);
            diffuseColor.rgb *= (0.86 + 0.1 * weave) * (0.78 + 0.32 * crease) * (0.9 + 0.2 * wear);
          } else if (kind < 1.5) {
            float pores = vnoise3(vOP * 900.), mott = vnoise3(vOP * 60.);
            diffuseColor.rgb *= 0.94 + 0.08 * pores;
            diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 0.86, 0.82), 0.35 * mott);
          } else if (kind < 2.5) {
            float strands = vnoise3(vec3(vOP.x * 40., vOP.y * 600., vOP.z * 600.));
            diffuseColor.rgb *= 0.55 + 0.75 * strands;
          } else if (kind > 3.5) {
            float scuff = vnoise3(vOP * 80.), cr = vnoise3(vOP * vec3(20., 200., 20.));
            diffuseColor.rgb *= (0.7 + 0.45 * scuff) * (0.85 + 0.25 * cr);
          }
        }
        // molasses coating up to the level the syrup reached, with runs dripping below a ragged line
        { float lv = vMol + 0.06 * (vnoise3(vWP * vec3(9., 0., 9.)) - 0.5) - 0.12 * smoothstep(0.55, 0.95, vnoise3(vec3(vWP.xz * 26., 0.)));
          molK = smoothstep(lv + 0.012, lv - 0.012, vWP.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.045, 0.016, 0.004), molK * 0.97); }`,
        '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.12, molK);' },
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
    setC('torso', C(d.coat)); setC('uarm', C(d.coat)); setC('farm', C(d.coat)); setC('tails', C(d.coat));
    setC('collar', C(d.collar || d.coat)); setC('skirt', C(d.skirt || '#000'));
    setC('head', skin); setC('hand', skin); setC('mouth', C('#ffffff')); setC('eyes', C('#ffffff')); setC('beard', C(d.beard || d.hair || '#222'));
    setC('hair', C(d.hair));
    setC('thigh', C(d.trousers)); setC('shin', d.skirt ? skin : C(d.trousers));
    setC('boot', d.boot === 'skin' ? skin : C(d.boot));
    for (const h of HATS) setC(h, C(d.hatC || '#222'));
    setC('ocoat', C(d.coat));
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
  const handPos = [], headMat = [];

  /** pose: { x, y, z, yaw, scale, phase, walk, lean, twist, side (lean sideways), arms: [shL, elL, shR, elR, sprL, sprR],
   *  thigh, knee, headTilt, headTurn, mouth (0..1), fade, sit } */
  function set(i, s) {
    used[i] = 1;
    const d = dressOf[i] || {};
    const fade = s.fade ?? 0;
    for (const k of PARTS) for (let j = 0; j < PER[k]; j++) { fades[k].array[i * PER[k] + j] = fade; mols[k].array[i * PER[k] + j] = s.mol ?? -99; }
    const hide = (k) => { for (let j = 0; j < PER[k]; j++) meshes[k].setMatrixAt(i * PER[k] + j, zero); };
    if (fade >= 0.999) { for (const k of PARTS) hide(k); return; }
    const S = s.scale ?? 1;
    const ph = s.phase ?? 0, wk = s.walk ?? 0;
    const bob = -0.035 * wk * Math.abs(Math.cos(ph));
    const root = mul(mul(tr(s.x, s.y ?? 0, s.z), ry(s.yaw ?? 0)), sc(S, S, S));
    const pelvis = mul(root, tr(0, (s.sit ? 0.48 : 0.93) + bob + (s.hop ?? 0), 0));
    for (const side of [-1, 1]) {
      const j = side < 0 ? 0 : 1;
      const p = side < 0 ? ph : ph + Math.PI;
      const th = (s.sit ? 1.45 : 0) + (s.thigh ?? 0) + wk * 0.42 * Math.sin(p);
      const kn = (s.sit ? 1.5 : 0) + (s.knee ?? 0) + wk * (0.12 + 0.6 * Math.max(0, Math.cos(p)) ** 1.5);
      const hip = mul(mul(pelvis, tr(0, -0.02, side * 0.095)), rz(th));
      meshes.thigh.setMatrixAt(i * 2 + j, hip);
      const knee = mul(mul(hip, tr(0, -0.44, 0)), rz(-kn));
      meshes.shin.setMatrixAt(i * 2 + j, knee);
      meshes.boot.setMatrixAt(i * 2 + j, mul(knee, rz(s.sit ? 0 : 0)));
    }
    const lean = s.lean ?? 0;
    const torso = mul(mul(mul(pelvis, rz(-lean)), rx(s.side ?? 0)), ry(s.twist ?? 0));
    meshes.torso.setMatrixAt(i, torso);
    meshes.collar.setMatrixAt(i, d.collar ? torso : zero);
    if (d.tails && !d.skirt) meshes.tails.setMatrixAt(i, mul(pelvis, rz(s.sit ? 1.2 : -0.02 * wk * Math.sin(2 * ph)))); else hide('tails');
    if (d.skirt) meshes.skirt.setMatrixAt(i, mul(pelvis, rz(-lean * 0.2))); else hide('skirt');
    if (d.ocoat && !d.skirt) meshes.ocoat.setMatrixAt(i, mul(mul(pelvis, rz(-lean * 0.35 - 0.04 * wk * Math.sin(2 * ph))), sc(1, 1, 1 + 0.15 * wk))); else hide('ocoat');
    const headM = mul(mul(mul(torso, tr(0.0, 0.645, 0)), ry(s.headTurn ?? 0)), rz(s.headTilt ?? lean * 0.5));
    headMat[i] = headM;
    // a hero wears a sculpted head of its own (lib/head.js, from the Tesla Short) on headMat[i]: hide the figure's
    const hero = !!d.hero;
    meshes.head.setMatrixAt(i, hero ? zero : headM);
    meshes.hair.setMatrixAt(i, d.bald || hero ? zero : headM);
    meshes.eyes.setMatrixAt(i, hero ? zero : headM);
    meshes.beard.setMatrixAt(i, d.beard && !hero ? headM : zero);
    const mo = s.mouth ?? 0.15;
    meshes.mouth.setMatrixAt(i, d.hero ? zero : mul(mul(headM, tr(0.1, 0.106 - 0.006 * mo, 0)), sc(1, 0.15 + 2.2 * mo, 1)));
    for (const h of HATS) meshes[h].setMatrixAt(i, d.hat === h && !s.noHat ? headM : zero);
    const a = s.arms || [0.12, 0.18, 0.12, 0.18, 0.05, 0.05];
    for (const side of [-1, 1]) {
      const o = side < 0 ? 0 : 2, j = side < 0 ? 0 : 1;
      const sh = mul(mul(mul(torso, tr(0, 0.55, side * 0.21)), rx(-side * (a[4 + j] ?? 0))), rz(a[o]));
      meshes.uarm.setMatrixAt(i * 2 + j, sh);
      const el = mul(mul(sh, tr(0, -0.3, 0)), rz(a[o + 1]));
      meshes.farm.setMatrixAt(i * 2 + j, el);
      meshes.hand.setMatrixAt(i * 2 + j, el);
      if (j === 1) handPos[i] = new THREE.Vector3(0, -0.34, 0).applyMatrix4(el);
    }
  }
  function begin() { used.fill(0); }
  function commit() {
    for (let i = 0; i < N; i++) if (!used[i]) for (const k of PARTS) for (let j = 0; j < PER[k]; j++) meshes[k].setMatrixAt(i * PER[k] + j, zero);
    for (const k of PARTS) { meshes[k].instanceMatrix.needsUpdate = true; fades[k].needsUpdate = true; mols[k].needsUpdate = true; }
  }
  return { group, set, dress, begin, commit, N, meshes, handPos, headMat };
}

// ---------------------------------------------------------------- poses
export const stand = (k = 0) => ({ arms: [0.08 + 0.03 * Math.sin(k), 0.2, 0.08, 0.22, 0.06, 0.06], lean: 0.02, headTilt: 0.02 });
/** Laughing: head back, shoulders shaking, a hand on the belly or slapping a knee, mouth open. */
export function laugh(t, k = 0, amt = 1) {
  const sh = Math.sin(t * 22 + k * 2.1) * 0.5 + 0.5, slow = Math.sin(t * 3.1 + k);
  const style = k % 3;
  const arms = style === 0 ? [0.5, 1.6, 0.5, 1.6, 0.15, 0.15]          // hands on the belly
    : style === 1 ? [-0.1, 0.3, 2.0 + 0.2 * sh, 0.5, 0.1, 0.25]          // pointing / waving
      : [0.6, 1.2, 0.15, 0.25, 0.1, 0.1];                                 // a hand to the mouth-ish
  const L = (a, b) => a + (b - a) * amt;
  const base = stand(k);
  return {
    arms: base.arms.map((v, i) => L(v, arms[i])),
    lean: L(0.02, -0.18 + 0.06 * sh + (style === 0 ? 0.35 * Math.max(0, slow) : 0)),
    headTilt: L(0.02, -0.35 + 0.1 * sh), mouth: L(0.12, 0.65 + 0.35 * sh), hop: amt * 0.012 * sh, side: amt * 0.05 * slow,
  };
}
export function amazed(t, k = 0, amt = 1) {
  const s = Math.sin(t * 2 + k) * 0.5 + 0.5;
  const base = stand(k);
  const arms = k % 2 ? [1.2 + 0.2 * s, 1.4, 1.2 + 0.2 * s, 1.4, 0.3, 0.3] : [0.4, 0.6, 2.4 + 0.15 * s, 0.4, 0.1, 0.2];
  return { arms: base.arms.map((v, i) => v + (arms[i] - v) * amt), lean: 0.02 - 0.1 * amt, headTilt: -0.1 * amt, mouth: 0.12 + 0.5 * amt };
}
export function walkPose(phase, amt = 1) {
  return { phase, walk: amt, arms: [0.1 + 0.3 * Math.sin(phase + Math.PI) * amt, 0.25, 0.1 + 0.3 * Math.sin(phase) * amt, 0.25, 0.05, 0.05], lean: 0.06 };
}

/** Running flat out (arms pumping, leaning into it). */
export function runPose(phase, amt = 1) {
  return { phase, walk: 1.7 * amt, arms: [0.1 + 0.9 * Math.sin(phase + Math.PI) * amt, 1.3, 0.1 + 0.9 * Math.sin(phase) * amt, 1.3, 0.12, 0.12],
    lean: 0.32 * amt, headTilt: -0.15 * amt, hop: 0.05 * amt * Math.abs(Math.sin(phase)), mouth: 0.4 };
}
/** Stuck in the syrup and fighting it: arms thrashing, twisting, leaning. */
export function struggle(t, k = 0, amt = 1) {
  const a = Math.sin(t * 3.1 + k * 1.7), b = Math.sin(t * 2.3 + k * 2.9 + 1), c = Math.sin(t * 1.3 + k);
  return { arms: [1.6 + 0.9 * a * amt, 0.6 + 0.5 * b, 2.2 + 0.8 * b * amt, 0.4 + 0.6 * a, 0.5 + 0.3 * c, 0.6 + 0.3 * a],
    lean: 0.15 + 0.2 * c * amt, twist: 0.35 * b * amt, side: 0.12 * a * amt, headTilt: -0.25 + 0.15 * b, mouth: 0.5 + 0.3 * a };
}
/** Reaching up / out for help. */
export function reach(t, k = 0) {
  const a = Math.sin(t * 1.9 + k);
  return { arms: [2.6 + 0.2 * a, 0.2, 2.4 - 0.2 * a, 0.35, 0.2, 0.2], lean: -0.1, headTilt: -0.35, mouth: 0.55 };
}

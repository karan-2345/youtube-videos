// scenes/3d/lib/figures.js -- (from the Ice King and Molasses Shorts; here with 1898 police caps, Tesla's parted hair and
// moustache, a slim build and hand matrices for props) people as painted figurines: a coat or shirt, trousers or a skirt, boots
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

function cap(r, len, segs = 10) {
  const g = new THREE.CapsuleGeometry(r, len, 4, segs);
  g.translate(0, -len / 2 - r * 0.2, 0);
  return g;
}
const W = '#ffffff';

function geometries() {
  const M = (list) => mergeGeos(list);
  // coat / shirt body: a tapered capsule, broad at the shoulders; buttons and lapels for the coat
  const torso = new THREE.CapsuleGeometry(0.155, 0.36, 4, 14); torso.scale(1, 1, 1.3); torso.translate(0, 0.33, 0);
  const tp = torso.attributes.position;
  for (let i = 0; i < tp.count; i++) { const y = tp.getY(i); const k = 0.86 + 0.14 * Math.min(1, Math.max(0, (y - 0.1) / 0.45)); tp.setX(i, tp.getX(i) * k); tp.setZ(i, tp.getZ(i) * k); }
  torso.computeVertexNormals();
  const chest = new THREE.SphereGeometry(0.16, 14, 10); chest.scale(0.82, 0.72, 1.3); chest.translate(0.02, 0.5, 0);
  const lapL = new THREE.BoxGeometry(0.02, 0.26, 0.07); lapL.rotateX(0.35); lapL.translate(0.15, 0.52, -0.06);
  const lapR = new THREE.BoxGeometry(0.02, 0.26, 0.07); lapR.rotateX(-0.35); lapR.translate(0.15, 0.52, 0.06);
  const torsoG = M([tint(torso, W), tint(chest, W), tint(lapL, '#BBBBBB'), tint(lapR, '#BBBBBB')]);
  // collar / cravat (white)
  const crav = new THREE.CylinderGeometry(0.075, 0.09, 0.1, 12); crav.translate(0.01, 0.66, 0);
  const knot = new THREE.SphereGeometry(0.045, 8, 6); knot.scale(0.8, 1.1, 1.2); knot.translate(0.09, 0.6, 0);
  const shirtV = new THREE.BoxGeometry(0.02, 0.2, 0.08); shirtV.translate(0.155, 0.5, 0);
  const collarG = M([tint(crav, W), tint(knot, W), tint(shirtV, W)]);
  // coat tails (behind, to the knee)
  const tl = new THREE.BoxGeometry(0.05, 0.55, 0.15); tl.translate(-0.15, -0.2, -0.08); tl.rotateZ(-0.12);
  const tr = new THREE.BoxGeometry(0.05, 0.55, 0.15); tr.translate(-0.15, -0.2, 0.08); tr.rotateZ(-0.12);
  const tailsG = M([tint(tl, W), tint(tr, W)]);
  // skirt: a flared cone to the ankle
  const sk = new THREE.CylinderGeometry(0.2, 0.42, 0.88, 18, 3, true);
  const sp = sk.attributes.position;
  for (let i = 0; i < sp.count; i++) { const a = Math.atan2(sp.getZ(i), sp.getX(i)); const y = sp.getY(i); const k = 1 + 0.05 * Math.sin(a * 8) * (0.5 - y / 0.88); sp.setX(i, sp.getX(i) * k); sp.setZ(i, sp.getZ(i) * k); }
  sk.translate(0, -0.36, 0); sk.computeVertexNormals();
  const skirtG = tint(sk, W);
  // head: face with eyes and brows (dark, so the skin tint leaves them dark), ears, nose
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
  // mouth: a dark lens on the face, scaled open when laughing
  const mouth = new THREE.SphereGeometry(0.022, 10, 6); mouth.scale(0.4, 0.5, 1.3);
  const mouthG = tint(mouth, '#3A1612');
  // hair: a cap with sideburns
  const hairC = new THREE.SphereGeometry(0.115, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52); hairC.scale(1.0, 1.05, 0.98); hairC.rotateZ(0.42); hairC.translate(-0.016, 0.175, 0);
  const sbL = new THREE.BoxGeometry(0.03, 0.06, 0.012); sbL.translate(0.035, 0.13, -0.098);
  const sbR = sbL.clone(); sbR.translate(0, 0, 0.196);
  const hairG = M([tint(hairC, W), tint(sbL, W), tint(sbR, W)]);
  // hats
  const th1 = new THREE.CylinderGeometry(0.098, 0.088, 0.2, 18); th1.translate(0, 0.37, 0);
  const th2 = new THREE.CylinderGeometry(0.16, 0.16, 0.012, 22); th2.scale(1.1, 1, 0.92); th2.translate(0, 0.27, 0);
  const thb = new THREE.CylinderGeometry(0.0995, 0.0995, 0.03, 18); thb.translate(0, 0.295, 0);
  const tophatG = M([tint(th1, W), tint(th2, W), tint(thb, '#555555')]);
  const st1 = new THREE.CylinderGeometry(0.09, 0.1, 0.08, 16); st1.translate(0, 0.315, 0);
  const st2 = new THREE.CylinderGeometry(0.26, 0.24, 0.012, 24); st2.translate(0, 0.28, 0);
  const strawG = M([tint(st1, W), tint(st2, '#E8E0C8')]);
  const turban = [];
  for (let k = 0; k < 3; k++) { const tt = new THREE.TorusGeometry(0.09 - k * 0.012, 0.035, 8, 18); tt.rotateX(Math.PI / 2); tt.rotateZ(0.12 * (k % 2 ? 1 : -1)); tt.translate(0, 0.27 + k * 0.04, 0); turban.push(tint(tt, W)); }
  const tcap = new THREE.SphereGeometry(0.085, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2); tcap.translate(0, 0.3, 0); turban.push(tint(tcap, W));
  const turbanG = M(turban);
  const wrap = new THREE.SphereGeometry(0.122, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55); wrap.scale(1.02, 1.15, 1.0); wrap.rotateZ(0.3); wrap.translate(-0.01, 0.19, 0);
  const knot2 = new THREE.SphereGeometry(0.05, 8, 6); knot2.translate(0.0, 0.3, 0.06);
  const wrapG = M([tint(wrap, W), tint(knot2, W)]);
  // arms (sleeve) and hands
  const uarmG = tint(cap(0.05, 0.24), W);
  const farm = cap(0.043, 0.21); const cuff = new THREE.CylinderGeometry(0.05, 0.05, 0.03, 10); cuff.translate(0, -0.28, 0);
  const farmG = M([tint(farm, W), tint(cuff, '#D0D0D0')]);
  const hand = new THREE.SphereGeometry(0.047, 10, 8); hand.scale(0.9, 1.3, 0.75); hand.translate(0, -0.34, 0);
  const thumb = new THREE.SphereGeometry(0.02, 6, 5); thumb.scale(1, 1.6, 1); thumb.translate(0.03, -0.32, 0.03);
  const handG = M([tint(hand, W), tint(thumb, W)]);
  // legs (trousers) and boots
  const thighG = tint(cap(0.078, 0.34), W);
  const shinG = tint(cap(0.06, 0.32), W);
  const boot = new THREE.BoxGeometry(0.24, 0.07, 0.1); boot.translate(0.05, -0.47, 0);
  const ankle = new THREE.CylinderGeometry(0.062, 0.066, 0.12, 10); ankle.translate(0, -0.41, 0);
  const toe = new THREE.SphereGeometry(0.05, 8, 6); toe.scale(1.2, 0.7, 1); toe.translate(0.15, -0.47, 0);
  const bootG = M([tint(boot, W), tint(ankle, W), tint(toe, W)]);
  // 1919: a flat cap, a bowler, a cloche; a knee-length overcoat (a flared skirt that opens a little at the front)
  const fc1 = new THREE.SphereGeometry(0.118, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.42); fc1.scale(1.12, 0.62, 1.02); fc1.translate(0.012, 0.215, 0);
  const fc2 = new THREE.CylinderGeometry(0.075, 0.075, 0.012, 14, 1, false, -Math.PI / 2, Math.PI); fc2.scale(1.0, 1, 1.25); fc2.translate(0.09, 0.235, 0); fc2.rotateZ(-0.12);
  const flatcapG = M([tint(fc1, W), tint(fc2, W)]);
  const bw1 = new THREE.SphereGeometry(0.104, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5); bw1.scale(1.0, 0.95, 0.95); bw1.translate(0, 0.255, 0);
  const bw2 = new THREE.CylinderGeometry(0.15, 0.15, 0.01, 22); bw2.scale(1.12, 1, 0.95); bw2.translate(0, 0.258, 0);
  const bw3 = new THREE.CylinderGeometry(0.105, 0.105, 0.022, 18); bw3.translate(0, 0.272, 0);
  const bowlerG = M([tint(bw1, W), tint(bw2, W), tint(bw3, '#444444')]);
  const cl1 = new THREE.SphereGeometry(0.12, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.6); cl1.scale(1.04, 1.05, 1.0); cl1.translate(0, 0.2, 0);
  const cl2 = new THREE.TorusGeometry(0.12, 0.02, 6, 20); cl2.rotateX(Math.PI / 2); cl2.translate(0, 0.17, 0);
  const clocheG = M([tint(cl1, W), tint(cl2, '#666666')]);
  const oc = new THREE.CylinderGeometry(0.19, 0.3, 0.62, 18, 3, true, 0.35, Math.PI * 2 - 0.7);
  const op = oc.attributes.position;
  for (let i = 0; i < op.count; i++) { const a2 = Math.atan2(op.getZ(i), op.getX(i)); const y = op.getY(i); const k = 1 + 0.04 * Math.sin(a2 * 7) * (0.3 - y / 0.62); op.setX(i, op.getX(i) * k); op.setZ(i, op.getZ(i) * k * 1.12); }
  oc.rotateY(Math.PI); oc.translate(0, -0.22, 0); oc.computeVertexNormals();
  const ocoatG = tint(oc, W);
  // Tesla: slicked dark hair parted in the middle, a trim moustache
  const ph1 = new THREE.SphereGeometry(0.114, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5); ph1.scale(1.04, 0.9, 1.0); ph1.rotateZ(0.3); ph1.translate(-0.02, 0.19, 0);
  const pp = ph1.attributes.position;
  for (let i = 0; i < pp.count; i++) { const z = pp.getZ(i), y = pp.getY(i); const part = Math.exp(-(z * z) / 0.0006); pp.setY(i, y - 0.012 * part * Math.max(0, pp.getX(i) + 0.05) * 8); }
  ph1.computeVertexNormals();
  const ph2 = new THREE.SphereGeometry(0.022, 10, 8); ph2.scale(0.8, 1.5, 0.3); ph2.translate(0.03, 0.175, -0.094);   // short sideburns
  const ph3 = ph2.clone(); ph3.translate(0, 0, 0.188);
  const parthairG = M([tint(ph1, W), tint(ph2, W), tint(ph3, W)]);
  const mu = [];
  for (const sd of [-1, 1]) { const m1 = new THREE.CapsuleGeometry(0.009, 0.03, 3, 6); m1.rotateX(Math.PI / 2 + sd * 0.35); m1.translate(0.118, 0.118, sd * 0.016); mu.push(tint(m1, W)); }
  const moustG = M(mu);
  // a police officer's peaked cap with a badge
  const pc1 = new THREE.CylinderGeometry(0.118, 0.106, 0.085, 18); pc1.translate(0, 0.27, 0);
  const pc2 = new THREE.CylinderGeometry(0.125, 0.125, 0.018, 18); pc2.translate(0, 0.315, 0);
  const pc3 = new THREE.CylinderGeometry(0.085, 0.085, 0.01, 14, 1, false, -Math.PI / 2, Math.PI); pc3.scale(1.0, 1, 1.15); pc3.translate(0.085, 0.235, 0); pc3.rotateZ(-0.18);
  const pc4 = new THREE.BoxGeometry(0.01, 0.03, 0.03); pc4.translate(0.12, 0.275, 0);
  const pcapG = M([tint(pc1, W), tint(pc2, W), tint(pc3, '#222222'), tint(pc4, '#FFE7A0')]);
  return { parthair: parthairG, moust: moustG, pcap: pcapG, torso: torsoG, collar: collarG, tails: tailsG, skirt: skirtG, head: headG, mouth: mouthG, hair: hairG,
    tophat: tophatG, straw: strawG, turban: turbanG, wrap: wrapG, uarm: uarmG, farm: farmG, hand: handG, thigh: thighG, shin: shinG, boot: bootG,
    flatcap: flatcapG, bowler: bowlerG, cloche: clocheG, ocoat: ocoatG };
}

const PER = { parthair: 1, moust: 1, pcap: 1, torso: 1, collar: 1, tails: 1, skirt: 1, head: 1, mouth: 1, hair: 1, tophat: 1, straw: 1, turban: 1, wrap: 1,
  flatcap: 1, bowler: 1, cloche: 1, ocoat: 1,
  uarm: 2, farm: 2, hand: 2, thigh: 2, shin: 2, boot: 2 };
const PARTS = Object.keys(PER);
const HATS = ['tophat', 'straw', 'turban', 'wrap', 'flatcap', 'bowler', 'cloche', 'pcap'];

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
  if (kind === 'tesla') return { coat: '#1A1C22', trousers: '#1E2026', boot: '#0E0C0C', skin: '#E2BC9A', hair: '#17120F', moust: '#17120F', part: true, hero: true,
    hat: 'none', hatC: '#111', collar: '#F4F1EA', tails: true };
  if (kind === 'police') return { coat: '#1A2238', trousers: '#1A2032', boot: '#0E0C0C', skin: pick(SKIN.slice(0, 3)), hair: '#2A1A10', moust: r() < 0.6 ? '#2A1A10' : null,
    hat: 'pcap', hatC: '#141A2C', collar: null, ocoat: true };
  if (kind === 'night1898') {
    const k = r();
    if (k < 0.3) return { coat: '#E8E2D4', skirt: '#E2DCCD', trousers: '#000', boot: 'skin', skin: pick(SKIN.slice(0, 4)), hair: pick(['#2A1A10', '#5A3A22', '#7A6A5A']), hat: pick(['none', 'wrap']), hatC: '#EDE6D6', collar: null };
    if (k < 0.55) return { coat: pick(['#3E2A30', '#2C3546', '#5A4636', '#4A2A2A']), skirt: pick(['#2A2626', '#3A3036', '#463C34']), trousers: '#000', boot: '#141010', skin: pick(SKIN.slice(0, 4)), hair: pick(['#2A1A10', '#5A3A22', '#151010']), hat: pick(['wrap', 'none']), hatC: pick(['#5A3A3A', '#3A3A4A', '#6A5A48']), collar: null };
    return { coat: pick(['#2B2A2E', '#3A3028', '#2E3440', '#4A4038', '#D8D0C0']), trousers: pick(['#2E2C2A', '#45403A', '#3A3A40']), boot: '#141010', skin: pick(SKIN.slice(0, 4)),
      hair: pick(['#2A1A10', '#4A3020', '#151010', '#7A6A5A']), moust: r() < 0.5 ? '#2A1A10' : null, hat: pick(['bowler', 'flatcap', 'none', 'none']), hatC: pick(['#22201E', '#3A3530']), collar: r() < 0.4 ? '#E9E4D8' : null, ocoat: r() < 0.4 };
  }
  if (kind === 'child') return { coat: pick(['#B8432E', '#2E6FA0', '#E0C070']), trousers: '#3A3A42', boot: '#18120E', skin: pick(SKIN.slice(0, 3)), hair: pick(['#5A3A22', '#2A1A10', '#B08050']), hat: 'none', hatC: '#222', collar: null };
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
    const mol = new THREE.InstancedBufferAttribute(new Float32Array(cnt).fill(-5000), 1);
    G[k].setAttribute('aMol', mol); mols[k] = mol;
    const rough = { skirt: 0.9, torso: 0.78, tails: 0.78, tophat: 0.45, boot: 0.4, hair: 0.7, head: 0.55, hand: 0.55 }[k] ?? 0.75;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: rough, metalness: 0 });
    patch(mat, {
      vHead: 'attribute float aFade; attribute float aMol; varying float vFade; varying float vMol; varying vec3 vOP; varying vec3 vWP;',
      vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvFade = aFade; vMol = aMol; vOP = position;',
        '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;' },
      fHead: 'varying float vFade; varying float vMol; varying vec3 vOP; varying vec3 vWP; float molK = 0.;',
      frag: { '#include <color_fragment>': `#include <color_fragment>
        if (vFade > 0.001 && vnoise3(vOP * 30.) < vFade) discard;
        // cloth: a fine weave and soft folds; skin: a little warmth in the shadows
        diffuseColor.rgb *= 0.92 + 0.12 * vnoise3(vOP * vec3(60., 18., 60.));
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
    setC('head', skin); setC('hand', skin); setC('mouth', C('#ffffff'));
    setC('hair', C(d.hair)); setC('parthair', C(d.hair)); setC('moust', C(d.moust || d.hair));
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
  const handPos = [], handMat = [], headMat = [];

  /** pose: { x, y, z, yaw, scale, phase, walk, lean, twist, side (lean sideways), arms: [shL, elL, shR, elR, sprL, sprR],
   *  thigh, knee, headTilt, headTurn, mouth (0..1), fade, sit } */
  function set(i, s) {
    used[i] = 1;
    const d = dressOf[i] || {};
    const fade = s.fade ?? 0;
    for (const k of PARTS) for (let j = 0; j < PER[k]; j++) { fades[k].array[i * PER[k] + j] = fade; mols[k].array[i * PER[k] + j] = s.mol ?? -5000; }
    const hide = (k) => { for (let j = 0; j < PER[k]; j++) meshes[k].setMatrixAt(i * PER[k] + j, zero); };
    if (fade >= 0.999) { for (const k of PARTS) hide(k); return; }
    const S = s.scale ?? 1;
    const ph = s.phase ?? 0, wk = s.walk ?? 0;
    const bob = -0.035 * wk * Math.abs(Math.cos(ph));
    const sl = s.slim ?? 1;
    const root = mul(mul(tr(s.x, s.y ?? 0, s.z), ry(s.yaw ?? 0)), sc(S * sl, S, S * sl));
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
    const headM = mul(mul(mul(torso, tr(0.0, 0.66, 0)), ry(s.headTurn ?? 0)), rz(s.headTilt ?? lean * 0.5));
    headMat[i] = headM;
    // a hero (Tesla) wears a sculpted head of his own (lib/head.js) on this matrix: hide the figurine's
    const hero = !!d.hero;
    meshes.head.setMatrixAt(i, hero ? zero : headM);
    meshes.hair.setMatrixAt(i, d.part || hero ? zero : headM);
    meshes.parthair.setMatrixAt(i, d.part && !hero ? headM : zero);
    meshes.moust.setMatrixAt(i, d.moust && !hero ? headM : zero);
    const mo = s.mouth ?? 0.15;
    meshes.mouth.setMatrixAt(i, hero ? zero : mul(mul(headM, tr(0.103, 0.105 - 0.008 * mo, 0)), sc(1, 0.4 + 2.6 * mo, 1)));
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
      (handMat[i] ||= [null, null])[j] = el;
    }
  }
  function begin() { used.fill(0); }
  function commit() {
    for (let i = 0; i < N; i++) if (!used[i]) for (const k of PARTS) for (let j = 0; j < PER[k]; j++) meshes[k].setMatrixAt(i * PER[k] + j, zero);
    for (const k of PARTS) { meshes[k].instanceMatrix.needsUpdate = true; fades[k].needsUpdate = true; mols[k].needsUpdate = true; }
  }
  return { group, set, dress, begin, commit, N, meshes, handPos, handMat, headMat };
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

// scenes/3d/lib/gecko.js -- the hero: a tokay gecko, sculpted as one signed-distance field, meshed once (the body at
// 0.4 mm, each foot at 0.14 mm in its own mesh), skinned to an 88-bone skeleton and posed every sub-frame with a
// small forward/inverse kinematics solver: a trot on the ceiling with feet planted by IK, toes that peel up from the
// tips when a foot lifts (digital hyperextension) and roll back down when it lands, the drop from a run into hanging
// by one toe of one hind foot, swinging, with the free legs and the tail dangling.
//
// Units: model units of 10 cm (the group is scaled by 0.1 into a room in metres). Rest pose: standing on the plane
// y = 0 (belly and feet down), head toward +x, the animal's left side toward +z. Everything the poser takes is in
// this "surface frame": the surface is y = 0 and +y points away from it (on a ceiling, +y is down).
//   buildGecko() -> { group, meshes, rig, pose(state), footInfo, toeTip(l, k), palmAt(l) }
import * as THREE from 'three';
import { meshSparse } from './mesh.js';
import { patch } from './common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function smin(a, b, k) { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
function smax(a, b, k) { return -smin(-a, -b, k); }

// ---------------------------------------------------------------- the axial profile (tail, trunk, neck, head)
// x, half-width (z), half-height (y), centre height
const PROF = [
  [-1.40, 0.004, 0.004, 0.034], [-1.30, 0.012, 0.011, 0.037], [-1.10, 0.022, 0.020, 0.044], [-0.85, 0.034, 0.030, 0.054],
  [-0.60, 0.046, 0.040, 0.064], [-0.35, 0.060, 0.050, 0.076], [-0.15, 0.076, 0.061, 0.088], [-0.02, 0.098, 0.072, 0.098],
  [0.10, 0.136, 0.086, 0.106], [0.30, 0.160, 0.096, 0.112], [0.50, 0.158, 0.094, 0.114], [0.66, 0.138, 0.088, 0.117],
  [0.80, 0.112, 0.077, 0.121], [0.90, 0.140, 0.083, 0.125], [0.98, 0.158, 0.088, 0.127], [1.06, 0.146, 0.083, 0.126],
  [1.15, 0.118, 0.071, 0.120], [1.23, 0.094, 0.058, 0.112], [1.29, 0.068, 0.046, 0.106], [1.325, 0.040, 0.032, 0.102], [1.345, 0.012, 0.012, 0.100],
];
const PX = PROF.map((r) => r[0]);
function prof(x, out) {
  // cubic Hermite through the keys (finite-difference tangents): smooth radii, no ripples at the keys
  const n = PROF.length;
  if (x <= PX[0]) { out[0] = PROF[0][1]; out[1] = PROF[0][2]; out[2] = PROF[0][3]; return; }
  if (x >= PX[n - 1]) { out[0] = PROF[n - 1][1]; out[1] = PROF[n - 1][2]; out[2] = PROF[n - 1][3]; return; }
  let i = 0; while (x > PX[i + 1]) i++;
  const x0 = PX[i], x1 = PX[i + 1], dx = x1 - x0, t = (x - x0) / dx;
  const t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2;
  for (let c = 0; c < 3; c++) {
    const p0 = PROF[i][c + 1], p1 = PROF[i + 1][c + 1];
    const m0 = i > 0 ? (PROF[i + 1][c + 1] - PROF[i - 1][c + 1]) / (PX[i + 1] - PX[i - 1]) : (p1 - p0) / dx;
    const m1 = i + 2 < n ? (PROF[i + 2][c + 1] - PROF[i][c + 1]) / (PX[i + 2] - PX[i]) : (p1 - p0) / dx;
    out[c] = h00 * p0 + h10 * dx * m0 + h01 * p1 + h11 * dx * m1;
  }
}
const _pr = [0, 0, 0];
function ellD(u, v, a, b) {
  const px = u / a, py = v / b, k0 = Math.sqrt(px * px + py * py);
  const qx = px / a, qy = py / b, k1 = Math.sqrt(qx * qx + qy * qy);
  return k1 < 1e-9 ? -Math.min(a, b) : k0 * (k0 - 1) / k1;
}
export const EYE = [V(1.062, 0.163, 0.097), V(1.062, 0.163, -0.097)], EYE_R = 0.044;
function axial(x, y, z) {
  const xc = Math.min(Math.max(x, PX[0]), PX[PX.length - 1]);
  prof(xc, _pr);
  const w = _pr[0], hh = _pr[1], yc = _pr[2];
  let d = ellD(z, y - yc, w, hh);
  const dx = x < PX[0] ? PX[0] - x : x > PX[PX.length - 1] ? x - PX[PX.length - 1] : 0;
  if (dx > 0) d = Math.sqrt(Math.max(d, 0) ** 2 + dx * dx) + Math.min(d, 0);
  // a flatter belly and jaw
  if (x > -0.25) d = smax(d, (yc - hh * (x > 0.86 ? 0.8 : 0.78)) - y, 0.03);
  // the head: bulges over the eyes, sockets, mouth line, nostrils, ears
  if (x > 0.82) {
    for (const E of EYE) {
      const ex = x - E.x, ey = y - E.y + 0.004, ez = z - E.z;
      d = smin(d, Math.sqrt(ex * ex + ey * ey + ez * ez) - 0.052, 0.03);
      d = smax(d, -(Math.sqrt(ex * ex + (y - E.y) ** 2 + ez * ez) - (EYE_R + 0.0035)), 0.006);
    }
    // mouth line: a groove along the side of the head from the snout to the corner of the jaw
    if (x > 0.9 && x < 1.34) {
      const ym = yc - hh * 0.36 + 0.010 * (x - 0.9) - 0.03 * (x - 1.12) * (x - 1.12);
      const side = sstep(0.45, 0.85, Math.abs(z) / Math.max(w, 0.01)) + (x > 1.28 ? 1 : 0);
      const g = (y - ym) / 0.0045;
      d += 0.0032 * Math.exp(-g * g) * Math.min(side, 1) * sstep(0.9, 0.95, x);
    }
    for (const s of [1, -1]) {
      const nx = x - 1.305, ny = y - 0.113, nz = z - s * 0.021;
      d = smax(d, -(Math.sqrt(nx * nx + ny * ny + nz * nz) - 0.0065), 0.004);
      const ax = (x - 0.905) / 0.011, ay = (y - 0.128) / 0.016, az = (z - s * 0.128) / 0.012;
      const ea = Math.sqrt(ax * ax + ay * ay + az * az);
      if (ea < 3) d = smax(d, -(ea - 1) * 0.011, 0.004);
    }
  }
  return d;
}

// ---------------------------------------------------------------- limbs, palms, toes
function cone(a, b, ra, rb) {
  const bax = b.x - a.x, bay = b.y - a.y, baz = b.z - a.z;
  const l2 = bax * bax + bay * bay + baz * baz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const pax = x - a.x, pay = y - a.y, paz = z - a.z;
    const yv = pax * bax + pay * bay + paz * baz, z0 = yv - l2;
    const xx = pax * l2 - bax * yv, xy = pay * l2 - bay * yv, xz = paz * l2 - baz * yv;
    const x2 = xx * xx + xy * xy + xz * xz, y2 = yv * yv * l2, z2 = z0 * z0 * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(z0) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - ra;
  };
}
// legs: LF, RF, LH, RH. S shoulder/hip, E elbow/knee, W wrist/ankle, P palm centre, heading of the palm, toe angles
// (degrees from +x toward the animal's own side) and lengths
const LEGDEF = [
  { S: V(0.70, 0.100, 0.100), E: V(0.712, 0.104, 0.292), W: V(0.792, 0.026, 0.338), P: V(0.815, 0.012, 0.362), r: [0.050, 0.039, 0.036, 0.026],
    head: 28, toes: [[-46, 0.098], [-6, 0.134], [32, 0.150], [69, 0.146], [107, 0.122]], front: true },
  { S: V(0.08, 0.094, 0.108), E: V(0.03, 0.102, 0.312), W: V(-0.058, 0.026, 0.352), P: V(-0.074, 0.012, 0.381), r: [0.066, 0.047, 0.042, 0.029],
    head: 95, toes: [[0, 0.104], [42, 0.146], [84, 0.170], [126, 0.176], [168, 0.140]], front: false },
];
export const LEGS = [];
for (const [li, side] of [[0, 1], [0, -1], [1, 1], [1, -1]]) {
  const D = LEGDEF[li], m = (v) => V(v.x, v.y, v.z * side);
  const L = { side, front: D.front, S: m(D.S), E: m(D.E), W: m(D.W), P: m(D.P), r: D.r, head: D.head * side * Math.PI / 180, toes: [] };
  const hdir = V(Math.cos(L.head), 0, Math.sin(L.head));
  for (const [ang, len] of D.toes) {
    const a = ang * side * Math.PI / 180, dir = V(Math.cos(a), 0, Math.sin(a));
    const B = L.P.clone().addScaledVector(dir, 0.027); B.y = 0.0095;
    L.toes.push({ dir, lat: V(-dir.z, 0, dir.x), B, len, axis: V(dir.z, 0, -dir.x) });   // axis = dir x up: + lifts the tip
  }
  L.hdir = hdir;
  L.cut = L.E.clone().lerp(L.W, 0.42); L.cutN = L.W.clone().sub(L.E).normalize();
  L.upper = cone(L.S, L.E, L.r[0], L.r[1]); L.fore = cone(L.E, L.W, L.r[2], L.r[3]);
  // the palm: a flattened ellipsoid along the heading
  L.palm = (x, y, z) => {
    const dx = x - L.P.x, dy = y - L.P.y, dz = z - L.P.z;
    const u = dx * hdir.x + dz * hdir.z, w = -dx * hdir.z + dz * hdir.x;
    const px = u / 0.029, py = dy / 0.0115, pz = w / 0.027, k0 = Math.sqrt(px * px + py * py + pz * pz);
    const qx = px / 0.029, qy = py / 0.0115, qz = pz / 0.027, k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    return k0 * (k0 - 1) / k1;
  };
  LEGS.push(L);
}
// one toe in its own frame: s along the toe, u across, v up from the surface. A broad pad with lamellae underneath,
// a narrow raised last joint and a claw.
function toeShape(T, x, y, z, info) {
  const dx = x - T.B.x, dz = z - T.B.z;
  const s = dx * T.dir.x + dz * T.dir.z, u = dx * T.lat.x + dz * T.lat.z, L = T.len, sg = s / L;
  if (sg < -0.4 || sg > 1.35 || Math.abs(u) > 0.06 || y > 0.06) return 1;
  const sc = Math.min(Math.max(sg, 0), 1);
  const a = sc < 0.12 ? 0.0088 + 0.008 * sc : sc < 0.55 ? 0.0098 + 0.0122 * sstep(0.12, 0.55, sc) : sc < 0.76 ? 0.022 - 0.0135 * sstep(0.55, 0.76, sc) : 0.0085 - 0.002 * sstep(0.74, 1, sc);
  const b = sc < 0.6 ? 0.0088 : 0.0088 - 0.0024 * sstep(0.6, 0.85, sc);
  const c = 0.0094 - 0.0008 * sstep(0.1, 0.4, sc) + 0.0052 * sstep(0.62, 1.0, sc);
  let d = ellD(u, y - c, a, b);
  if (sg < 0) d = Math.sqrt(Math.max(d, 0) ** 2 + (sg * L) ** 2) + Math.min(d, 0);
  if (sg > 1) d = Math.sqrt(Math.max(d, 0) ** 2 + ((sg - 1) * L) ** 2) + Math.min(d, 0);
  // the flat underside of the pad and its lamellae (shingled plates across the pad)
  const pad = sstep(0.06, 0.14, sg) * (1 - sstep(0.62, 0.7, sg));
  if (pad > 0) {
    d = smax(d, 0.0004 - y, 0.004 * pad + 1e-4);
    const ph = (sg - 0.1 + 0.9 * (u / 0.022) ** 2 * 0.012) * 30, f = ph - Math.floor(ph);
    const under = 1 - sstep(0.002, 0.006, y);
    d += 0.00085 * pad * under * (f * f * (3 - 2 * f) - 0.5);
  }
  // the claw: a small hooked cone at the tip
  const tip = T.B.clone().addScaledVector(T.dir, L * 0.97); tip.y = c + 0.003;
  const cx = x - tip.x, cz = z - tip.z, cs = cx * T.dir.x + cz * T.dir.z, cu = cx * T.lat.x + cz * T.lat.z, cy = y - tip.y;
  if (cs > -0.01 && cs < 0.03) {
    const k = Math.min(Math.max(cs / 0.016, 0), 1), r = 0.0034 * (1 - k) + 0.0004;
    const yy = cy + 0.006 * k * k;
    const dc = Math.sqrt(cu * cu + yy * yy) - r;
    const dcl = Math.max(dc, -cs - 0.002, cs - 0.016);
    if (info && dcl < d) info.claw = 1;
    d = smin(d, dcl, 0.0015);
  }
  if (info) { info.sg = sg; info.pad = pad; info.u = u / a; }
  return d;
}

// ---------------------------------------------------------------- the whole field (body mesh or one foot)
const _info = { sg: 0, pad: 0, u: 0, claw: 0 };
function limbD(L, x, y, z, part) {
  // part: 'body' (upper limb + forearm up to the cut), 'foot' (forearm from the cut, palm, toes), 'all'
  let d = L.upper(x, y, z);
  if (part !== 'foot') {
    let f = L.fore(x, y, z);
    if (part === 'body') f = Math.max(f, (x - L.cut.x) * L.cutN.x + (y - L.cut.y) * L.cutN.y + (z - L.cut.z) * L.cutN.z);
    d = smin(d, f, 0.018);
  }
  if (part === 'body') return d;
  let f = L.fore(x, y, z);
  if (part === 'foot') { f = Math.max(f, -((x - L.cut.x) * L.cutN.x + (y - L.cut.y) * L.cutN.y + (z - L.cut.z) * L.cutN.z) - 0.004); d = 1e9; }
  let ft = smin(f, L.palm(x, y, z), 0.016), tm = 1e9;
  for (const T of L.toes) tm = Math.min(tm, toeShape(T, x, y, z, null));
  ft = smin(ft, tm, 0.010);
  return part === 'foot' ? ft - 0.0006 : smin(d, ft, 0.018);
}
function bodyField(x, y, z) {
  let d = axial(x, y, z);
  for (const L of LEGS) {
    const dx = x - (L.S.x + L.cut.x) * 0.5, dz = z - (L.S.z + L.cut.z) * 0.5;
    if (dx * dx + dz * dz > 0.09) continue;
    d = smin(d, limbD(L, x, y, z, 'body'), 0.034);
  }
  return d;
}
function footField(L) {
  return (x, y, z) => limbD(L, x, y, z, 'foot');
}

// ---------------------------------------------------------------- the skeleton
const BONES = [];
const bone = (name, parent, p) => { BONES.push({ name, parent, rest: p.clone() }); return BONES.length - 1; };
const yAt = (x) => { prof(x, _pr); return _pr[2]; };
const ROOT = bone('root', -1, V(0, yAt(0), 0));
const SPX = [0.16, 0.32, 0.48, 0.64, 0.80, 0.92];
const SPINE = []; { let p = ROOT; for (const x of SPX) { p = bone('sp' + x, p, V(x, yAt(x), 0)); SPINE.push(p); } }
const CHEST = SPINE[3], HEAD = SPINE[5], NECK = SPINE[4];
const TX = [-0.14, -0.26, -0.38, -0.50, -0.62, -0.76, -0.90, -1.05, -1.20];
const TAIL = []; { let p = ROOT; for (const x of TX) { p = bone('tl' + x, p, V(x, yAt(x), 0)); TAIL.push(p); } }
for (const L of LEGS) {
  L.bU = bone('up', L.front ? CHEST : ROOT, L.S);
  L.bL = bone('lo', L.bU, L.E);
  L.bH = bone('hand', L.bL, L.W);
  L.bT = L.toes.map((T) => {
    const a = bone('tA', L.bH, T.B), b = bone('tB', a, T.B.clone().addScaledVector(T.dir, T.len * 0.36)),
      c = bone('tC', b, T.B.clone().addScaledVector(T.dir, T.len * 0.70));
    return [a, b, c];
  });
}

// skin weights: a smooth partition along the spine/tail, along each limb, along each toe; limb and body blended by
// which surface is nearer (so the armpit bends softly)
function chainW(x, joints, bonesK, r, out, scale = 1) {
  // forward chain: bone k owns [J_k, J_k+1); smooth steps of half-width r at each joint
  let prev = 1;
  for (let k = 0; k < joints.length; k++) {
    const s = sstep(joints[k] - r, joints[k] + r, x);
    const owner = k === 0 ? bonesK[0] : bonesK[k];
    void owner;
    out.push([bonesK[k], (prev - s) * scale]);
    prev = s;
  }
  out.push([bonesK[joints.length], prev * scale]);
}
function axialWeights(x, out, scale) {
  if (x >= 0) chainW(x, SPX, [ROOT, ...SPINE], 0.05, out, scale);
  else chainW(-x, TX.map((v) => -v), [ROOT, ...TAIL], 0.045, out, scale);
}
function segParam(p, a, b) {
  const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, l2 = abx * abx + aby * aby + abz * abz;
  const t = ((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / l2;
  const tc = Math.min(Math.max(t, 0), 1), qx = a.x + abx * tc - p.x, qy = a.y + aby * tc - p.y, qz = a.z + abz * tc - p.z;
  return [t, Math.sqrt(qx * qx + qy * qy + qz * qz)];
}
const _p = V(0, 0, 0);
function limbWeights(L, x, y, z, out, scale) {
  _p.set(x, y, z);
  // toes first
  let best = 1e9, bt = -1;
  for (let k = 0; k < 5; k++) { const d = toeShape(L.toes[k], x, y, z, null); if (d < best) { best = d; bt = k; } }
  const dp = L.palm(x, y, z);
  if (bt >= 0 && best < dp + 0.002) {
    toeShape(L.toes[bt], x, y, z, _info);
    const sg = _info.sg, [a, b, c] = L.bT[bt];
    const s0 = sstep(-0.12, 0.08, sg), s1 = sstep(0.28, 0.44, sg), s2 = sstep(0.62, 0.76, sg);
    out.push([L.bH, (1 - s0) * scale], [a, (s0 - s1) * scale], [b, (s1 - s2) * scale], [c, s2 * scale]);
    return;
  }
  // the limb chain S -> E -> W -> P
  const [t1, d1] = segParam(_p, L.S, L.E), [t2, d2] = segParam(_p, L.E, L.W);
  const girdle = L.front ? CHEST : ROOT;
  if (dp < Math.min(d1, d2) - 0.02 || (t2 > 1.0 && d2 > 0.0)) {
    const sW = sstep(0.82, 1.12, t2);
    out.push([L.bL, (1 - sW) * scale], [L.bH, sW * scale]);
    return;
  }
  if (d1 < d2 && t1 < 0.92) {
    const sS = sstep(-0.15, 0.3, t1);
    out.push([girdle, (1 - sS) * scale], [L.bU, sS * scale]);
    return;
  }
  const sE = sstep(-0.18, 0.18, t2 - (d1 < d2 ? 0 : 0)), sW = sstep(0.82, 1.1, t2);
  out.push([L.bU, (1 - sE) * scale], [L.bL, (sE - sW) * scale], [L.bH, sW * scale]);
}
function skinAt(x, y, z, part, legIdx) {
  const out = [];
  if (part === 'foot') limbWeights(LEGS[legIdx], x, y, z, out, 1);
  else {
    const da = axial(x, y, z);
    let bl = -1, dl = 1e9;
    for (let i = 0; i < 4; i++) {
      const L = LEGS[i], dx = x - (L.S.x + L.cut.x) * 0.5, dz = z - (L.S.z + L.cut.z) * 0.5;
      if (dx * dx + dz * dz > 0.09) continue;
      const d = limbD(L, x, y, z, 'body'); if (d < dl) { dl = d; bl = i; }
    }
    const al = bl < 0 ? 0 : sstep(-0.014, 0.014, da - dl);
    if (al < 0.999) axialWeights(x, out, 1 - al);
    if (al > 0.001) limbWeights(LEGS[bl], x, y, z, out, al);
  }
  const acc = new Map();
  for (const [b, w] of out) if (w > 1e-4) acc.set(b, (acc.get(b) || 0) + w);
  const top = [...acc.entries()].sort((p, q) => q[1] - p[1]).slice(0, 4);
  const s = top.reduce((a, e) => a + e[1], 0) || 1;
  while (top.length < 4) top.push([0, 0]);
  return top.map(([b, w]) => [b, w / s]);
}
// regions for the shader: x = 0 skin, 1 pad (underside of a toe), 2 claw; y = belly-ness; z = lamella phase; w = toe sg
function regionAt(x, y, z, part, legIdx) {
  if (part !== 'foot') {
    prof(Math.min(Math.max(x, PX[0]), PX[PX.length - 1]), _pr);
    const belly = sstep(_pr[2] - _pr[1] * 0.25, _pr[2] - _pr[1] * 0.75, y) * (x > -0.5 ? 1 : 0.4);
    return [0, belly, 0, -1];
  }
  const L = LEGS[legIdx];
  let best = 1e9, bt = -1;
  for (let k = 0; k < 5; k++) { const d = toeShape(L.toes[k], x, y, z, null); if (d < best) { best = d; bt = k; } }
  const dp = L.palm(x, y, z);
  if (bt >= 0 && best < dp + 0.003) {
    _info.claw = 0; toeShape(L.toes[bt], x, y, z, _info);
    if (_info.claw) return [2, 0, 0, _info.sg];
    const under = 1 - sstep(0.004, 0.009, y);
    return [_info.pad * under > 0.3 ? 1 : 0, under, (_info.sg - 0.1 + 0.9 * _info.u * _info.u * 0.012) * 30, _info.sg];
  }
  return [0, 1 - sstep(0.004, 0.012, y), 0, -1];
}

// ---------------------------------------------------------------- the skin shader
const SKIN_GLSL = `
  uniform float uGlow, uDust, uWet, uScale; uniform vec3 uGlowCol;
  varying vec3 vRest; varying vec4 vReg; varying vec3 vRestN;
  vec3 S2L(vec3 c){ return pow(c, vec3(2.2)); }
  vec3 hash33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  // 3D cellular: x = distance to nearest feature, y = to second, z = cell id hash
  vec3 cell3(vec3 p){
    vec3 i = floor(p), f = fract(p); float d1 = 8., d2 = 8., id = 0.;
    for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec3 g = vec3(float(x), float(y), float(z)), o = hash33(i + g), r = g + o * 0.85 + 0.075 - f; float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; id = h31(i + g); } else if (d < d2) d2 = d;
    }
    return vec3(sqrt(d1), sqrt(d2), id);
  }
  float scaleH(vec3 p, out float tub, out float spotO, out float spotW, out float edge){
    // granules (0.6 mm) everywhere; tubercles (2 mm) in rows on the back and flanks; the tail's whorls
    vec3 c1 = cell3(p * 165.);
    float g = 1. - smoothstep(0., 0.62, c1.x);
    edge = smoothstep(0.03, 0.16, c1.y - c1.x);
    vec3 c2 = cell3(p * vec3(38., 46., 46.) + vec3(0., 0., 3.1));
    float dors = smoothstep(-0.1, 0.4, normalize(vRestN).y);
    tub = (1. - smoothstep(0.0, 0.42, c2.x)) * step(0.55, c2.z) * dors * step(vReg.w, -0.5);
    // spots: orange and pale blue, in loose transverse rows (cells stretched along the body)
    vec3 c3 = cell3(p * vec3(11., 15., 15.) + vec3(4.2, 1.3, 0.) + 0.35 * vec3(vnoise3(p * 60.), vnoise3(p * 60. + 9.), 0.));
    float sp = 1. - smoothstep(0.26, 0.40, c3.x + 0.08 * vnoise3(p * 140.));
    spotO = sp * step(c3.z, 0.42) * smoothstep(-0.55, -0.1, normalize(vRestN).y);
    spotW = sp * step(0.62, c3.z) * step(c3.z, 0.86) * smoothstep(-0.55, -0.1, normalize(vRestN).y);
    return g * 0.55 * edge + tub * 1.4;
  }
`;
export function geckoMaterial(opts = {}) {
  const U = { uScale: { value: 0.1 }, uGlow: { value: 0 }, uGlowCol: { value: new THREE.Color('#7FE0FF') }, uDust: { value: 0 }, uWet: { value: 0 } };
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.62, metalness: 0, sheen: 0.12, sheenRoughness: 0.5, sheenColor: new THREE.Color('#8FA6C8'),
    clearcoat: 0.18, clearcoatRoughness: 0.42, envMapIntensity: opts.env ?? 0.7,
  });
  patch(m, {
    uniforms: U,
    vHead: 'attribute vec4 reg; varying vec3 vRest; varying vec4 vReg; varying vec3 vRestN;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vRest = position; vReg = reg; vRestN = normal;' },
    fHead: SKIN_GLSL,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float tub = 0., spO = 0., spW = 0., edge = 1.;
        float region = vReg.x;
        float bellyK = smoothstep(-0.15, -0.75, normalize(vRestN).y) * (vRest.x > -0.6 ? 1. : 0.5);
        float hgt = 0.;
        vec3 base;
        float fw = length(fwidth(vRest));
        float detail = 1. - smoothstep(0.0012, 0.004, fw);           // fade the 0.6 mm granules when they get sub-pixel
        if (region < 0.5) {
          hgt = scaleH(vRest, tub, spO, spW, edge) * detail;
          float mott = fbm(vRest.xz * 9. + vRest.y * 3.);
          vec3 blue = mix(S2L(vec3(0.24, 0.34, 0.50)), S2L(vec3(0.36, 0.48, 0.64)), mott);
          blue = mix(blue, S2L(vec3(0.16, 0.21, 0.30)), 0.5 * smoothstep(0.5, 0.85, fbm(vRest.xz * 3.1 + 7.)));
          vec3 orange = mix(S2L(vec3(0.92, 0.36, 0.12)), S2L(vec3(0.98, 0.52, 0.18)), mott);
          vec3 pale = S2L(vec3(0.66, 0.76, 0.88));
          base = blue;
          base = mix(base, orange, spO);
          base = mix(base, pale, spW * 0.6);
          base = mix(base, base * 1.25 + 0.015, tub * 0.55);
          // tail: pale rings
          if (vRest.x < -0.05) { float ring = smoothstep(0.6, 0.8, sin(vRest.x * 46.) * 0.5 + 0.5); base = mix(base, pale * 0.8, ring * 0.3 * (1. - bellyK)); }
          // the belly: pale cream with a blush
          vec3 belly = mix(S2L(vec3(0.84, 0.82, 0.76)), S2L(vec3(0.90, 0.78, 0.72)), fbm(vRest.xz * 14.));
          base = mix(base, belly, bellyK);
          // lips: pale labial scales along the mouth
          if (vRest.x > 0.92) {
            float ym = 0.093 + 0.01 * (vRest.x - 0.9);
            float lip = smoothstep(0.024, 0.006, abs(vRest.y - ym)) * smoothstep(0.5, 0.85, abs(vRest.z) / max(0.17 - (vRest.x - 0.98) * 0.55, 0.02));
            base = mix(base, S2L(vec3(0.84, 0.84, 0.78)), lip * 0.75);
            base *= 1. - 0.45 * smoothstep(0.0035, 0.0, abs(vRest.y - ym + 0.004)) * step(0.3, lip);
          }
          // darker grain between scales
          base *= 0.86 + 0.14 * mix(1., edge, detail);
        } else if (region < 1.5) {
          // toe pad: the lamellae, pale grey-ivory velvet (the setae), each plate's free edge a little brighter
          float ph = fract(vReg.z);
          base = mix(S2L(vec3(0.66, 0.66, 0.64)), S2L(vec3(0.88, 0.87, 0.82)), smoothstep(0.1, 0.9, ph));
          base *= 0.86 + 0.14 * fbm(vRest.xz * 900.);
          hgt = smoothstep(0.0, 0.85, ph) * 0.6 - smoothstep(0.85, 1.0, ph) * 0.6;
        } else {
          base = S2L(vec3(0.22, 0.18, 0.15));                    // claws
        }
        base = mix(base, vec3(0.55, 0.50, 0.44), uDust * step(region, 1.5) * vReg.y);
        diffuseColor.rgb = base;
        float hgtOut = hgt;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = region < 0.5 ? mix(0.66, 0.5, tub) - 0.12 * edge : region < 1.5 ? 0.78 : 0.3;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        {
          float hh = hgtOut * (region < 0.5 ? 0.0009 : 0.0004) * uScale;
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          vec2 dh = vec2(dFdx(hh), dFdy(hh));
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
          normal = normalize(abs(det) * normal - grad);
        }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlowCol * uGlow * (step(0.5, region) * (0.6 + 0.4 * vReg.y) + 0.3 * step(0., vReg.w) * step(region, 0.5));`,
    },
  });
  m.userData.U = U;
  return m;
}
export function eyeMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.2 });
  patch(m, {
    vHead: 'varying vec3 vP;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vP = position;' },
    fHead: 'varying vec3 vP;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        // the eye looks out along +x of its own sphere; a vertical slit pupil with scalloped edges, gold-orange iris
        vec3 q = normalize(vP);
        float r = length(q.yz); float ang = atan(q.z, q.y);
        float front = smoothstep(-0.2, 0.3, q.x);
        float slitW = 0.045 + 0.03 * smoothstep(0.75, 0.2, abs(q.y)) * (0.6 + 0.4 * abs(sin(q.y * 16.)));
        float pupil = (1. - smoothstep(slitW * 0.75, slitW, abs(q.z))) * step(abs(q.y), 0.82);
        float fib = vnoise(vec2(ang * 22., r * 9.)) * 0.6 + vnoise(vec2(ang * 60., r * 30.)) * 0.4;
        vec3 iris = mix(vec3(0.85, 0.52, 0.12), vec3(1.0, 0.80, 0.35), fib);
        iris = mix(iris, vec3(0.55, 0.25, 0.08), smoothstep(0.55, 0.95, fbm(q.yz * 9.)) * 0.6);
        iris *= 0.75 + 0.35 * smoothstep(0.95, 0.3, r);
        iris = mix(iris, vec3(0.25, 0.20, 0.12), smoothstep(0.86, 1.0, r));        // dark limbal ring
        vec3 c = mix(iris, vec3(0.012), pupil * front);
        diffuseColor.rgb = mix(vec3(0.16, 0.14, 0.12), c, front);`,
    },
  });
  return m;
}

// ---------------------------------------------------------------- build
export function buildGecko({ hBody = 0.0042, hFoot = 0.0015 } = {}) {
  const group = new THREE.Group();
  const mat = geckoMaterial();
  const bonesObj = BONES.map(() => new THREE.Bone());
  BONES.forEach((b, i) => {
    const o = bonesObj[i];
    if (b.parent < 0) o.position.copy(b.rest); else { o.position.copy(b.rest).sub(BONES[b.parent].rest); bonesObj[b.parent].add(o); }
  });
  const skeleton = new THREE.Skeleton(bonesObj);
  const meshes = [];
  function makeSkinned(fn, box, h, part, legIdx) {
    const { geo, extra, nv } = meshSparse(fn, box, h, {
      attrSize: 12,
      attrs: (x, y, z, out, o) => {
        const sk = skinAt(x, y, z, part, legIdx), rg = regionAt(x, y, z, part, legIdx);
        for (let k = 0; k < 4; k++) { out[o + k] = sk[k][0]; out[o + 4 + k] = sk[k][1]; out[o + 8 + k] = rg[k]; }
      },
    });
    const si = new Uint16Array(nv * 4), sw = new Float32Array(nv * 4), rg = new Float32Array(nv * 4);
    for (let v = 0; v < nv; v++) for (let k = 0; k < 4; k++) { si[v * 4 + k] = extra[v * 12 + k]; sw[v * 4 + k] = extra[v * 12 + 4 + k]; rg[v * 4 + k] = extra[v * 12 + 8 + k]; }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    geo.setAttribute('reg', new THREE.Float32BufferAttribute(rg, 4));
    const m = new THREE.SkinnedMesh(geo, mat);
    m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
    meshes.push(m);
    return m;
  }
  const t0 = performance.now();
  const body = makeSkinned(bodyField, [[-1.45, -0.02, -0.40], [1.38, 0.26, 0.40]], hBody, 'body', -1);
  body.add(bonesObj[0]);
  group.add(body);
  LEGS.forEach((L, i) => {
    const c = L.P, r = 0.2;
    const f = makeSkinned(footField(L), [[c.x - r, -0.01, c.z - r], [c.x + r, 0.12, c.z + r]], hFoot, 'foot', i);
    group.add(f);
  });
  group.updateMatrixWorld(true);
  skeleton.calculateInverses();                  // the bones' rest world matrices exist only now
  for (const m of meshes) m.bind(skeleton, m.matrixWorld);
  const tBuild = performance.now() - t0;
  // eyes on the head bone
  const eyeMat = eyeMaterial();
  const eyes = EYE.map((E, i) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(EYE_R, 48, 32), eyeMat);
    e.position.copy(E).sub(BONES[HEAD].rest);
    // look outward, a little forward and up
    const dir = V(0.35, 0.42, i === 0 ? 1 : -1).normalize();
    e.quaternion.setFromUnitVectors(V(1, 0, 0), dir);
    e.castShadow = true;
    bonesObj[HEAD].add(e);
    return e;
  });

  // ---------------------------------------------------------------- the poser (FK + IK in the surface frame)
  const n = BONES.length;
  const lpos = BONES.map((b) => (b.parent < 0 ? b.rest.clone() : b.rest.clone().sub(BONES[b.parent].rest)));
  const lq = BONES.map(() => new THREE.Quaternion());
  const mp = BONES.map(() => V(0, 0, 0)), mq = BONES.map(() => new THREE.Quaternion());
  const rootPos = BONES[ROOT].rest.clone();
  function fk() {
    for (let i = 0; i < n; i++) {
      const p = BONES[i].parent;
      if (p < 0) { mq[i].copy(lq[i]); mp[i].copy(rootPos); } else { mq[i].multiplyQuaternions(mq[p], lq[i]); mp[i].copy(lpos[i]).applyQuaternion(mq[p]).add(mp[p]); }
    }
  }
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = V(0, 0, 0), _w = V(0, 0, 0), _u = V(0, 0, 0);
  const restDir = (a, b) => BONES[b].rest.clone().sub(BONES[a].rest).normalize();
  for (const L of LEGS) {
    L.dU = restDir(L.bU, L.bL); L.dL = restDir(L.bL, L.bH);
    L.a = BONES[L.bL].rest.distanceTo(BONES[L.bU].rest); L.b = BONES[L.bH].rest.distanceTo(BONES[L.bL].rest);
    L.wristFromPalm = BONES[L.bH].rest.clone().sub(L.P);        // in the hand's frame (rest = model frame)
  }
  // aim bone i (whose child is j) so that its rest direction d points along want (model frame), keeping the twist
  function aim(i, d, want) {
    const p = BONES[i].parent;
    _v.copy(d).applyQuaternion(mq[i]);                            // current model-space direction (fk() is current)
    _q.setFromUnitVectors(_v.normalize(), _w.copy(want).normalize());
    // new model orientation = _q * mq[p] * lq[i]  ->  lq[i] = mq[p]^-1 * _q * mq[p] * lq[i]
    _q2.copy(mq[p]).invert().multiply(_q).multiply(mq[p]).multiply(lq[i]);
    lq[i].copy(_q2);
  }
  const fkFrom = () => fk();
  /** Solve one leg: the palm centre at P (model frame), the hand oriented by Qh (model frame), elbow toward pole. */
  function solveLeg(L, P, Qh, pole) {
    fk();
    const S = mp[L.bU];
    const W = _u.copy(L.wristFromPalm).applyQuaternion(Qh).add(P);
    const dv = W.clone().sub(S); let d = dv.length();
    const a = L.a, b = L.b; d = Math.min(Math.max(d, Math.abs(a - b) + 1e-4), a + b - 1e-4);
    const dh = dv.normalize();
    const ph = pole.clone().sub(S); ph.addScaledVector(dh, -ph.dot(dh)).normalize();
    const ca = (a * a + d * d - b * b) / (2 * a * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    const E = S.clone().addScaledVector(dh, a * ca).addScaledVector(ph, a * sa);
    lq[L.bU].identity(); lq[L.bL].identity();
    fk();
    aim(L.bU, L.dU, E.clone().sub(S)); fk();
    aim(L.bL, L.dL, W.clone().sub(E)); fk();
    lq[L.bH].copy(mq[L.bL]).invert().multiply(Qh);
  }
  const AX = { x: V(1, 0, 0), y: V(0, 1, 0), z: V(0, 0, 1) };
  /**
   * state = { root: {pos, quat}, spine: [yaw...6], pitch: [..6], tail: [[yaw, pitch]...9],
   *           legs: [{ P, Q, pole, curl: [c0..c4] (0 flat .. 1 tips up), spread }] }
   */
  function pose(st) {
    rootPos.copy(st.root.pos); lq[ROOT].copy(st.root.quat);
    for (let k = 0; k < SPINE.length; k++) {
      const yaw = st.spine?.[k] ?? 0, pit = st.pitch?.[k] ?? 0, rol = st.roll?.[k] ?? 0;
      lq[SPINE[k]].setFromEuler(new THREE.Euler(rol, yaw, pit, 'YZX'));
    }
    for (let k = 0; k < TAIL.length; k++) {
      const [yaw, pit] = st.tail?.[k] ?? [0, 0];
      lq[TAIL[k]].setFromEuler(new THREE.Euler(0, yaw, -pit, 'YZX'));
    }
    fk();
    st.legs.forEach((lg, i) => {
      const L = LEGS[i];
      solveLeg(L, lg.P, lg.Q, lg.pole);
      // toes: curl each joint about the toe's own axis (hyperextension lifts the tips first)
      for (let k = 0; k < 5; k++) {
        const c = lg.curl ? lg.curl[k] : 0, [ba, bb, bc] = L.bT[k], ax = L.toes[k].axis;
        const flex = lg.flex ? lg.flex[k] : 0;              // per-toe extra bend at the base (the gripping toe)
        const c0 = Math.max(0, c * 1.6 - 0.6), c1 = Math.min(1, Math.max(0, c * 1.5 - 0.25)), c2 = Math.min(1, c * 1.6);
        lq[ba].setFromAxisAngle(ax, -c0 * 0.55 + flex);     // -: the tips lift away from the surface
        lq[bb].setFromAxisAngle(ax, -c1 * 0.9);
        lq[bc].setFromAxisAngle(ax, -c2 * 1.1);
        if (lg.spread) lq[ba].premultiply(_q.setFromAxisAngle(AX.y, lg.spread * (k - 2) * 0.12 * L.side));
      }
    });
    fk();
    for (let i = 0; i < n; i++) {
      bonesObj[i].quaternion.copy(lq[i]);
      if (BONES[i].parent < 0) bonesObj[i].position.copy(rootPos);
    }
  }
  /** Where a point given in the rest pose of bone i ends up now (model frame). */
  function follow(i, restPoint, out = V(0, 0, 0)) { return out.copy(restPoint).sub(BONES[i].rest).applyQuaternion(mq[i]).add(mp[i]); }

  return {
    group, meshes, mat, eyes, bones: bonesObj, BONES, LEGS, ROOT, SPINE, TAIL, CHEST, HEAD, NECK, pose, fk, mp, mq, follow, tBuild,
    nverts: meshes.reduce((a, m) => a + m.geometry.attributes.position.count, 0),
  };
}

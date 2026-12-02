// scenes/3d/lib/liberty_sdf.js -- the Statue of Liberty as one signed distance field (pure JS, no imports: the
// offline baker (tools/bake_statue.mjs) and the browser both use it).
//
// Metres; origin at her feet on the pedestal; y up; she faces +z; her right hand (the torch) is at -x.
// Proportions from the NPS "Statue Statistics": heel to top of head 33.9 m, torch tip 46.0 m, chin to cranium 5.26 m,
// head 3.05 m ear to ear, nose 1.37 m, mouth 0.91 m wide, right arm 12.8 m, hand 5.0 m, tablet 7.19 x 4.14 x 0.61 m.
//
// Built like a sculptor would: a lofted body with the knee and bust under the cloth, the stola falling in deep
// meandering vertical folds, the palla pinned at her left shoulder and wrapped diagonally across her body with folds
// fanning from the clasp and a rolled edge, the palla's end hanging under the tablet, the right sleeve slid down the
// raised arm and bunched at the shoulder, a classical face (brow, lidded eyes, straight nose, lips, chin), hair in
// waves to a bun, the diadem with 25 windows and seven diamond-section rays, the fist round the torch, the torch with
// its fluted cup and balcony, the gilded flame, the keystone tablet with a raised border, her left fingers under it,
// her left foot out under the hem and the broken shackle and chain at her feet.

const { sqrt, abs, sin, cos, atan2, max, min, pow, exp, PI } = Math;
const sq = (v) => v * v;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const sst = (e0, e1, x) => { const u = clamp((x - e0) / (e1 - e0), 0, 1); return u * u * (3 - 2 * u); };

// ---------------------------------------------------------------- primitives
export function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = sqrt(px * px + py * py + pz * pz);
  const k1 = sqrt(px * px / (rx * rx) + py * py / (ry * ry) + pz * pz / (rz * rz));
  return k1 < 1e-9 ? -min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
export function cone(x, y, z, a, b, ra, rb) {      // round cone (iq)
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = x - a[0], pay = y - a[1], paz = z - a[2];
  const yv = pax * bax + pay * bay + paz * baz, z0 = yv - l2;
  const xx = pax * l2 - bax * yv, xy = pay * l2 - bay * yv, xz = paz * l2 - baz * yv;
  const x2 = xx * xx + xy * xy + xz * xz, y2 = yv * yv * l2, z2 = z0 * z0 * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z0) * a2 * z2 > k) return sqrt(x2 + z2) * il2 - rb;
  if (Math.sign(yv) * a2 * y2 < k) return sqrt(x2 + y2) * il2 - ra;
  return (sqrt(x2 * a2 * il2) + yv * rr) * il2 - ra;
}
const cap = (x, y, z, a, b, r) => cone(x, y, z, a, b, r, r);
export function smin(a, b, k) { if (k <= 0) return min(a, b); const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; }
export function smax(a, b, k) { return -smin(-a, -b, k); }
function torus(x, y, z, R, r) { const q = sqrt(x * x + z * z) - R; return sqrt(q * q + y * y) - r; }
function rbox(px, py, pz, bx, by, bz, r) {
  const qx = abs(px) - bx + r, qy = abs(py) - by + r, qz = abs(pz) - bz + r;
  return sqrt(sq(max(qx, 0)) + sq(max(qy, 0)) + sq(max(qz, 0))) + min(max(qx, max(qy, qz)), 0) - r;
}
// orthonormal frame from an axis (w) and a hint (u)
function frame(w, hint) {
  let l = sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]); w = [w[0] / l, w[1] / l, w[2] / l];
  let d = hint[0] * w[0] + hint[1] * w[1] + hint[2] * w[2];
  let u = [hint[0] - d * w[0], hint[1] - d * w[1], hint[2] - d * w[2]]; l = sqrt(u[0] * u[0] + u[1] * u[1] + u[2] * u[2]); u = [u[0] / l, u[1] / l, u[2] / l];
  const v = [w[1] * u[2] - w[2] * u[1], w[2] * u[0] - w[0] * u[2], w[0] * u[1] - w[1] * u[0]];
  return { u, v, w };
}
const dot3 = (a, x, y, z) => a[0] * x + a[1] * y + a[2] * z;

// value noise (deterministic) for meandering folds
function h3(i, j, k) { let h = (i * 374761393 + j * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function vn3(x, y, z) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z);
  let fx = x - i, fy = y - j, fz = z - k; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = h3(i, j, k), b = h3(i + 1, j, k), c = h3(i, j + 1, k), d = h3(i + 1, j + 1, k);
  const e = h3(i, j, k + 1), f = h3(i + 1, j, k + 1), g = h3(i, j + 1, k + 1), hh = h3(i + 1, j + 1, k + 1);
  const l0 = a + (b - a) * fx, l1 = c + (d - c) * fx, l2 = e + (f - e) * fx, l3 = g + (hh - g) * fx;
  const m0 = l0 + (l1 - l0) * fy, m1 = l2 + (l3 - l2) * fy;
  return m0 + (m1 - m0) * fz;
}
// a cloth ridge: rounded crests, deep narrow valleys; 0..1
const ridge = (phi, p) => pow(abs(sin(phi)), p);

// ---------------------------------------------------------------- her measurements
export const S = {
  top: 46.0, headTop: 33.86, chin: 28.6,
  head: [0, 31.25, 0.45],
  rShoulder: [-3.15, 26.0, 0.1], rElbow: [-4.35, 31.8, 0.6], rWrist: [-4.68, 37.4, 1.0], rFist: [-4.72, 38.75, 1.02],
  torchAxis: [-4.72, 0, 1.03],
  cupBot: 40.45, cupTop: 42.0, balcony: 42.05, rail: 42.8,
  flameBase: [-4.72, 42.15, 1.03],
  lShoulder: [3.15, 25.8, 0.0], lElbow: [4.05, 20.9, -0.25], lWrist: [4.1, 20.3, 1.65],
};
const RX = [[0, 4.5], [2.5, 4.3], [6, 4.05], [10, 3.85], [14, 3.8], [17.5, 3.9], [20, 3.8], [22.5, 3.55], [24.8, 3.7], [26.8, 3.2]];
const RZ = [[0, 4.0], [2.5, 3.65], [6, 3.25], [10, 3.0], [14, 2.85], [17.5, 2.8], [20, 2.7], [22.5, 2.5], [24.8, 2.65], [26.8, 2.2]];
const CZ = [[0, 0.35], [8, 0.3], [16, 0.12], [22, 0.0], [27, 0.05]];
const lerpK = (keys, y) => {
  if (y <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (y <= keys[i][0]) {
    const [y0, v0] = keys[i - 1], [y1, v1] = keys[i]; let u = (y - y0) / (y1 - y0); u = u * u * (3 - 2 * u); return v0 + (v1 - v0) * u;
  }
  return keys[keys.length - 1][1];
};

// the palla's front edge (from the clasp on her left shoulder down to her right hip) and its lower hem, in the x-y plane
const L1A = [3.2, 26.9], L1B = [-4.3, 15.0];
const L2A = [-4.6, 15.4], L2B = [4.7, 7.6];
const nrm2 = (a, b, sx, sy) => { let dx = b[0] - a[0], dy = b[1] - a[1]; const l = sqrt(dx * dx + dy * dy); dx /= l; dy /= l; let n = [dy, -dx]; if (n[0] * (sx - a[0]) + n[1] * (sy - a[1]) < 0) n = [-n[0], -n[1]]; return { d: [dx, dy], n }; };
const E1 = nrm2(L1A, L1B, 0, 10);          // n points below the sash line
const E2 = nrm2(L2A, L2B, 0, 20);          // n points above the hem line
const CLASP = [3.05, 26.6];

// the tablet (keystone: wider at the top), held against her left side
const TAB = (() => {
  const c = [4.3, 23.95, 1.5];
  const f = frame([-0.13, 0.985, -0.06], [0.0, 0.0, 1.0]);   // w = long axis (up), u ~ forward
  // face normal: rotate so the inscribed face looks front-right
  const yaw = -0.42;                                          // radians round the long axis
  const u = f.u.map((a, i) => cos(yaw) * a + sin(yaw) * f.v[i]);
  const v = f.v.map((a, i) => -sin(yaw) * f.u[i] + cos(yaw) * a);
  return { c, w: f.w, u, v, L: 3.6, W: 2.07, T: 0.3 };      // half sizes: long, wide (top), thick
})();
export const TABLET = TAB;
function tabletSDF(x, y, z) {
  const px = x - TAB.c[0], py = y - TAB.c[1], pz = z - TAB.c[2];
  const a = dot3(TAB.w, px, py, pz), b = dot3(TAB.v, px, py, pz), c = dot3(TAB.u, px, py, pz);
  // keystone: the half width grows from 1.8 at the bottom to 2.07 at the top
  const hw = 1.8 + (2.07 - 1.8) * clamp((a + TAB.L) / (2 * TAB.L), 0, 1);
  let d = rbox(a, b * (2.07 / hw), c, TAB.L, 2.07, TAB.T, 0.09);
  // the face (+u side) is sunk a little inside a raised border
  const inner = rbox(a, b * (2.07 / hw), c - TAB.T, TAB.L - 0.28, 2.07 - 0.28, 0.06, 0.04);
  d = smax(d, -inner, 0.03);
  return d;
}

// diadem windows (25 round the front of the crown) and the seven rays
const RAYS = Array.from({ length: 7 }, (_, i) => {
  const a = (-72 + i * 24) * PI / 180;
  const ox = sin(a), oz = cos(a);
  const elev = (18 + 52 * pow(cos(a * 1.1), 1.6)) * PI / 180;
  const base = [ox * 2.05, 33.55, 0.45 + oz * 2.3];
  const dir = [ox * cos(elev), sin(elev), oz * cos(elev) * 0.85 + 0.12];
  const L = 2.75;
  const f = frame(dir, [ox * 0.2 - oz, 0, ox + oz * 0.2]);
  return { base, f, L };
});
function raySDF(x, y, z, r) {
  const px = x - r.base[0], py = y - r.base[1], pz = z - r.base[2];
  const w = dot3(r.f.w, px, py, pz), u = dot3(r.f.u, px, py, pz), v = dot3(r.f.v, px, py, pz);
  const t = clamp(w / r.L, 0, 1);
  const a = 0.3 * (1 - t) + 0.02, b = 0.17 * (1 - t) + 0.015;   // diamond cross-section, tapering
  const dd = (abs(u) / a + abs(v) / b - 1) * min(a, b) * 0.75;
  return max(dd, max(-w - 0.2, w - r.L));
}

// ---------------------------------------------------------------- the parts
function body(x, y, z) {
  const yy = clamp(y, 0, 26.8);
  const rx = lerpK(RX, yy), rz = lerpK(RZ, yy), cz = lerpK(CZ, yy);
  const e = sqrt(sq(x / rx) + sq((z - cz) / rz));
  let d = (e - 1) * min(rx, rz) * 0.95;
  if (d > 3.5) return { d, cz };
  // what is under the cloth: the forward left knee, the hips, the bust, the shoulders
  d = smin(d, ell(x, y, z, 1.55, 9.6, 2.55, 1.35, 3.3, 1.05), 1.6);
  d = smin(d, ell(x, y, z, -1.4, 5.0, -2.6, 1.3, 3.0, 1.0), 1.4);              // the right leg stepping back
  if (y > 19) {
    d = smin(d, ell(x, y, z, -1.42, 23.5, 1.95, 1.2, 1.05, 0.78), 1.0);
    d = smin(d, ell(x, y, z, 1.42, 23.5, 1.95, 1.2, 1.05, 0.78), 1.0);
    d = smin(d, cap(x, y, z, [-3.05, 25.65, 0.05], [3.05, 25.4, 0.0], 1.42), 1.1);
    d = smax(d, y - 27.3, 0.7);
  }
  d = smax(d, -y, 0.2);
  return { d, cz };
}

// the stola: vertical folds that meander, split and deepen towards the hem
function stolaFolds(x, y, z, cz) {
  const th = atan2(x, z - cz);
  const m = 0.16 * (vn3(th * 1.3 + 4, y * 0.12, 1.7) - 0.5) * 2 + 0.07 * sin(y * 0.55 + th * 3);
  const tw = th + m;
  const r1 = ridge(9 * tw + 0.35 * sin(y * 0.21), 0.55), r2 = ridge(15 * tw + 1.7 + 0.5 * sin(y * 0.33 + th), 0.7);
  const r3 = ridge(27 * tw + 0.4 * y * 0.2, 0.9);
  const lower = sst(18.5, 1.5, y);
  const amp = 0.1 + 0.42 * lower;
  const va = 0.55 + 0.9 * vn3(tw * 1.43 + 7, y * 0.06, 2.0);
  let f = amp * va * (0.62 * (r1 - 0.58) + 0.28 * (r2 - 0.62)) + amp * 0.1 * (r3 - 0.66);
  // the hem flares and breaks on the pedestal
  if (y < 1.6) f += (1.6 - y) * 0.12 * (0.6 + 0.4 * r1);
  // fine folds radiating down the right side of her chest (above the palla's edge)
  if (y > 18) f += 0.07 * sst(19, 22, y) * (ridge(30 * th + 0.5 * y, 0.7) - 0.55);
  return f;
}

// the palla: a layer over the body below the sash line and above its hem, folds fanning from the clasp
function palla(x, y, z, dBody, cz) {
  const s1 = (x - L1A[0]) * E1.n[0] + (y - L1A[1]) * E1.n[1];     // >0 below the sash edge
  const s2 = (x - L2A[0]) * E2.n[0] + (y - L2A[1]) * E2.n[1];     // >0 above the lower hem
  if (s1 < -0.8 || s2 < -0.8) return 1e9;
  const rx = x - CLASP[0], ry = y - CLASP[1];
  const rho = sqrt(rx * rx + ry * ry), psi = atan2(ry, rx);
  const back = z < cz - 0.3 ? 1 : 0;
  const k = back ? 11 : 15;
  const fan = ridge(psi * k + 0.35 * sin(rho * 0.55) + 0.9 * (vn3(rho * 0.25, psi * 2, 3.3) - 0.5), 0.6);
  const fan2 = ridge(psi * 31 + 0.5 * sin(rho * 0.9), 0.8);
  const amp = (0.05 + 0.42 * sst(1.2, 9, rho)) * (0.7 + 0.6 * vn3(psi * 4 + 2, rho * 0.3, 6.6));
  const t = 0.32 + 0.2 * exp(-sq(s1 / 0.32)) + 0.12 * exp(-sq(s2 / 0.3));     // rolled edges
  const layer = dBody - t - amp * (0.75 * (fan - 0.6) + 0.25 * (fan2 - 0.6));
  const region = -min(s1, s2);
  return smax(layer, region, 0.12);
}

// the palla's end, hanging from her left forearm under the tablet in long folds
function hanging(x, y, z) {
  if (x < 1.8 || y > 22.5 || y < 2.5) return 1e9;
  const u = clamp((21.2 - y) / 17.0, 0, 1);
  const cx = 4.05 + 0.4 * u, czz = 0.75 + 0.35 * u;
  const rx = 1.05 + 0.55 * u, rz = 0.85 + 0.5 * u;
  const dx = x - cx, dz = z - czz;
  const e = sqrt(sq(dx / rx) + sq(dz / rz));
  const th = atan2(dx, dz);
  const f = (0.1 + 0.22 * u) * (ridge(5.5 * th + 0.25 * sin(y * 0.4) + 0.5 * (vn3(th, y * 0.15, 8) - 0.5), 0.55) - 0.55);
  let d = (e - 1) * min(rx, rz) * 0.9 - f;
  // a pointed, zigzag hem
  const hem = 3.2 + 1.2 * abs(sin(th * 1.5 + 0.6));
  d = smax(d, hem - y, 0.25);
  d = smax(d, y - 21.6, 0.5);
  return d;
}

function head(x, y, z) {
  const hx = S.head[0], hy = S.head[1], hz = S.head[2];
  const qx = x - hx, qy = y - hy, qz = z - hz;
  if (qy < -4.8 || qy > 5.5 || abs(qx) > 5.5 || abs(qz) > 5) return 1e9;
  // skull and jaw: a classical head in thirds (hairline-brow, brow-nose, nose-chin, 1.2 m each), the face an oval
  // narrowing to a firm chin; eyes at the middle of the head
  let h = ell(x, y, z, hx, hy + 0.2, hz - 0.1, 1.46, 2.42, 1.85);
  h = smin(h, ell(x, y, z, hx, hy - 1.05, hz + 0.45, 1.0, 1.3, 1.28), 0.55);        // jaw
  h = smin(h, ell(x, y, z, hx, hy - 1.95, hz + 1.25, 0.48, 0.42, 0.5), 0.42);        // chin
  for (const s of [-1, 1]) h = smin(h, ell(x, y, z, hx + s * 0.7, hy - 0.45, hz + 1.22, 0.5, 0.55, 0.5), 0.45);   // cheekbones
  h = smin(h, ell(x, y, z, hx, hy + 0.4, hz + 1.38, 1.1, 0.22, 0.46), 0.4);         // brow ridge
  h = smin(h, ell(x, y, z, hx, hy + 1.05, hz + 1.22, 1.12, 0.62, 0.55), 0.6);       // forehead
  // eyes: sockets under the brow, the eyeballs nearly flush (no pupils, as on the statue), soft lids
  for (const s of [-1, 1]) {
    const ex = hx + s * 0.44, ey = hy + 0.02, ez = hz + 1.5;
    h = smax(h, -ell(x, y, z, ex, ey + 0.04, hz + 1.96, 0.42, 0.27, 0.27), 0.16);
    h = smin(h, ell(x, y, z, ex, ey, ez, 0.3, 0.19, 0.28), 0.05);
    const lid = ell(x, y, z, ex, ey + 0.01, ez + 0.005, 0.32, 0.215, 0.3);
    h = smin(h, smax(lid, (ey + 0.07 - 0.1 * sq((x - ex) / 0.3)) - y, 0.035), 0.05);
  }
  // the nose: a straight Greek bridge from the brow, widening to the wings
  h = smin(h, cone(x, y, z, [hx, hy + 0.38, hz + 1.74], [hx, hy - 0.82, hz + 2.0], 0.14, 0.2), 0.16);
  h = smin(h, ell(x, y, z, hx, hy - 0.9, hz + 1.98, 0.19, 0.16, 0.15), 0.1);
  for (const s of [-1, 1]) h = smin(h, ell(x, y, z, hx + s * 0.18, hy - 0.98, hz + 1.86, 0.14, 0.11, 0.12), 0.09);
  h = smax(h, -ell(x, y, z, hx, hy - 1.07, hz + 1.92, 0.2, 0.04, 0.08), 0.03);        // the shadow under the nose
  // mouth: firm and closed
  h = smin(h, ell(x, y, z, hx, hy - 1.38, hz + 1.74, 0.38, 0.075, 0.11), 0.09);       // upper lip
  h = smin(h, ell(x, y, z, hx, hy - 1.54, hz + 1.71, 0.3, 0.085, 0.11), 0.1);         // lower lip
  h = smax(h, -ell(x, y, z, hx, hy - 1.455, hz + 1.84, 0.35, 0.014, 0.08), 0.01);     // the line between them
  h = smax(h, -ell(x, y, z, hx, hy - 1.68, hz + 1.74, 0.24, 0.045, 0.07), 0.07);       // under the lower lip
  // the neck
  h = smin(h, cone(x, y, z, [0, 26.4, 0.1], [0, 29.4, 0.55], 1.38, 1.12), 0.7);
  // hair: parted in the middle, in waves swept back over the ears to a bun at the nape
  const hair0 = ell(x, y, z, hx, hy + 0.55, hz - 0.3, 1.66, 2.05, 2.02);
  // only behind the hairline (a sloping plane: the forehead and the face stay bare)
  const line = (qz - 0.95) * 0.86 - (qy - 1.5) * 0.5;
  const ang = atan2(qx, qz);
  const wave = 0.07 * ridge(ang * 7 + qy * 2.4 + 2.0 * abs(qx) * 0.6, 0.6) + 0.035 * ridge(ang * 15 - qy * 3, 0.8);
  let hair = smax(hair0 - wave, line, 0.25);
  hair = smin(hair, ell(x, y, z, hx, hy - 0.05, hz - 2.05, 0.95, 0.88, 0.78) - 0.06 * ridge(atan2(qy + 0.05, qx) * 6 + (qz + 2.05) * 4, 0.6), 0.45);   // bun
  h = smin(h, hair, 0.18);
  // the crown: the diadem band with 25 windows, a rim above, seven rays
  if (qy > 1.0) {
    const bx = qx / 1.98, bz = (qz + 0.05) / 2.28;
    const rr = sqrt(bx * bx + bz * bz);
    const ring = (rr - 1) * 2.1;
    const by = y - 33.05;
    let c = sqrt(sq(max(abs(ring) - 0.14, 0)) + sq(max(abs(by) - 0.42, 0))) - 0.06;
    c = min(c, sqrt(sq(max(abs((rr - 1.04) * 2.1) - 0.12, 0)) + sq(by - 0.52)) - 0.07);   // upper rim
    c = min(c, sqrt(sq(max(abs((rr - 1.03) * 2.1) - 0.1, 0)) + sq(by + 0.5)) - 0.06);    // lower rim
    const a = atan2(bx, bz);
    if (abs(a) < 1.62 && abs(by) < 0.6) {
      const step = 3.24 / 25, k = Math.round(a / step), la = (a - k * step) * 2.15;
      const win = rbox(la, by - 0.02, ring - 0.2, 0.075, 0.24, 0.25, 0.03);
      c = smax(c, -win, 0.02);
    }
    h = smin(h, c, 0.06);
  }
  return h;
}

function rightArm(x, y, z) {
  if (x > 0 || y < 21.5 || y > 40.6) return 1e9;
  let a = cone(x, y, z, S.rShoulder, S.rElbow, 1.2, 1.0);
  a = smin(a, cone(x, y, z, S.rElbow, S.rWrist, 0.98, 0.72), 0.55);
  a = smin(a, ell(x, y, z, -4.4, 33.6, 0.72, 0.85, 1.6, 0.8), 0.6);                  // the forearm's muscle
  // the sleeve, slid down the raised arm, bunched from the elbow to the armpit with radial folds
  {
    const A0 = [-4.25, 31.3, 0.52], A1 = [-3.35, 26.4, -0.1];
    const ax = [A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]];
    const L = sqrt(ax[0] * ax[0] + ax[1] * ax[1] + ax[2] * ax[2]);
    const f = frame(ax, [0, 0, 1]);
    const px = x - A0[0], py = y - A0[1], pz = z - A0[2];
    const w = dot3(f.w, px, py, pz), u = dot3(f.u, px, py, pz), v = dot3(f.v, px, py, pz);
    const t = clamp(w / L, 0, 1);
    const R = 1.12 + 0.75 * t;
    const ang = atan2(v, u);
    const fold = (0.08 + 0.26 * t) * (ridge(ang * 3.5 + t * 2.6 + 0.9 * (vn3(ang * 0.8, w * 0.5, 5.1) - 0.5) * 3, 0.55) - 0.55) + 0.03 * (ridge(w * 1.9 + ang * 2, 0.6) - 0.5);
    let sl = sqrt(u * u + v * v) - R - fold;
    sl = smax(sl, max(-w - 0.2, w - L - 0.3), 0.4);
    a = smin(a, sl, 0.55);
  }
  // the fist round the torch handle: palm, knuckles and the four curled fingers
  if (y > 36.6) {
    const F = S.rFist;
    let h = ell(x, y, z, F[0] - 0.25, F[1] - 0.05, F[2] - 0.05, 0.78, 1.25, 0.85);
    for (let i = 0; i < 4; i++) {
      const fy = F[1] + 0.62 - i * 0.48;
      h = smin(h, torus(x - S.torchAxis[0], (y - fy), z - S.torchAxis[2], 0.62, 0.25), 0.12);
      h = smin(h, ell(x, y, z, F[0] + 0.15, fy, F[2] + 0.66, 0.26, 0.23, 0.22), 0.1);   // knuckle
    }
    h = smin(h, cap(x, y, z, [F[0] - 0.45, F[1] + 0.95, F[2] + 0.35], [F[0] + 0.15, F[1] + 0.85, F[2] + 0.62], 0.24), 0.15);   // thumb
    a = smin(a, h, 0.35);
  }
  return a;
}

/** The torch below the cup (the handle and its mouldings) belongs to the body mesh; the cup, balcony and flame to the fine one. */
function handle(x, y, z) {
  const T = S.torchAxis;
  if (abs(x - T[0]) > 2.2 || abs(z - T[2]) > 2.2 || y < 37.0 || y > 40.7) return 1e9;
  const r = sqrt(sq(x - T[0]) + sq(z - T[2]));
  let d = max(r - 0.42, max(36.9 - y, y - 40.7));
  d = min(d, torus(x - T[0], y - 40.0, z - T[2], 0.46, 0.08));
  d = min(d, torus(x - T[0], y - 37.1, z - T[2], 0.5, 0.12));
  return d;
}
export function torchTop(x, y, z) {
  const T = S.torchAxis;
  const dx = x - T[0], dz = z - T[2];
  const r = sqrt(dx * dx + dz * dz);
  if (r > 2.4 || y < 40.0 || y > 42.95) return 1e9;
  const a = atan2(dx, dz);
  // the cup: flared, fluted, with a moulding band and a lip
  const u = clamp((y - S.cupBot) / (S.cupTop - S.cupBot), 0, 1);
  const R = 0.55 + 0.95 * pow(u, 1.4);
  const flute = 0.035 * (ridge(a * 8, 0.5) - 0.5) * sst(0.15, 0.6, u);
  let d = max(r - R - flute, max(S.cupBot - 0.1 - y, y - S.cupTop));
  d = min(d, torus(dx, y - 40.45, dz, 0.62, 0.1));
  d = min(d, torus(dx, y - 41.15, dz, 0.83, 0.09));
  // a ring of leaves under the lip
  const leaf = 0.1 * pow(abs(cos(a * 8)), 3) * sst(41.5, 41.9, y) * (1 - sst(41.9, 42.0, y));
  d = min(d, max(r - R - 0.06 - leaf, max(41.45 - y, y - 42.0)));
  // the balcony: a deck ring, the posts and the rail
  d = min(d, max(abs(r - 1.55) - 0.32, abs(y - S.balcony) - 0.07));
  const nP = 28, step = 2 * PI / nP, k = Math.round(a / step), ap = k * step;
  const px = dx - sin(ap) * 1.78, pz = dz - cos(ap) * 1.78;
  d = min(d, max(sqrt(px * px + pz * pz) - 0.045, max(S.balcony - y, y - S.rail)));
  d = min(d, torus(dx, y - S.rail, dz, 1.78, 0.055));
  d = min(d, torus(dx, y - (S.balcony + S.rail) / 2, dz, 1.78, 0.03));
  d = min(d, max(r - 0.47, max(40.0 - y, y - 40.6)));   // handle stub into the cup (overlaps the body mesh's handle)
  d = min(d, torus(dx, y - 40.15, dz, 0.5, 0.09));       // moulding that hides the seam between the two meshes
  return d;
}
/** The gilded flame: a teardrop of tongues twisting upward. */
export function flameSDF(x, y, z) {
  const c = S.flameBase;
  if (y < c[1] - 0.3 || y > 46.3) return 1e9;
  const dx = x - c[0], dz = z - c[2], h = clamp((y - c[1]) / 3.85, 0, 1);
  // the core: a teardrop leaning a little
  let d = cone(x, y, z, [c[0], c[1] + 0.5, c[2]], [c[0] + 0.15, c[1] + 3.85, c[2] - 0.05], 1.05, 0.03);
  // tongues of flame like the petals of a bud: thin leaves round the core, curling in and twisting as they rise
  for (let i = 0; i < 7; i++) {
    const a0 = i / 7 * 2 * PI + 0.3, len = 2.2 + 0.9 * ((i * 5) % 3) / 2;
    const tw = 0.55 + 0.1 * (i % 2);
    const b = [c[0] + 0.62 * sin(a0), c[1] + 0.3, c[2] + 0.62 * cos(a0)];
    const tip = [c[0] + 0.12 * sin(a0 + tw * 2), c[1] + 0.3 + len, c[2] + 0.12 * cos(a0 + tw * 2)];
    const mid = [c[0] + 0.95 * sin(a0 + tw), c[1] + 0.3 + len * 0.45, c[2] + 0.95 * cos(a0 + tw)];
    // a leaf: two cones (base -> belly -> tip), flattened by taking it as a thin shell round the core direction
    let leaf = smin(cone(x, y, z, b, mid, 0.42, 0.36), cone(x, y, z, mid, tip, 0.36, 0.02), 0.3);
    const rx = x - c[0], rz = z - c[2], rr = sqrt(rx * rx + rz * rz) + 1e-6;
    const radial = (rx * sin(a0 + tw * h * 2) + rz * cos(a0 + tw * h * 2)) / rr;
    leaf = max(leaf, abs(rr - (0.55 + 0.45 * sin(PI * clamp((y - c[1] - 0.3) / len, 0, 1)) * (1 - 0.6 * h))) - 0.13);
    void radial;
    d = smin(d, leaf, 0.12);
  }
  d -= 0.05 * sin(atan2(dx, dz) * 9 + h * 12) * (1 - h);
  d = smax(d, c[1] - 0.25 - y, 0.1);
  return d;
}

function leftArm(x, y, z) {
  if (x < 1 || y < 18.5 || y > 29) return 1e9;
  let a = cone(x, y, z, S.lShoulder, S.lElbow, 1.18, 0.98);
  a = smin(a, cone(x, y, z, S.lElbow, S.lWrist, 0.95, 0.7), 0.5);
  // the palla over the upper arm: an extra fold layer
  a = smin(a, cone(x, y, z, [3.4, 26.4, 0.0], [4.25, 21.2, -0.2], 1.35, 1.22) - 0.06 * ridge(y * 2.6 + atan2(z, x - 3.8) * 2, 0.6), 0.5);
  a = smin(a, tabletSDF(x, y, z), 0.12);
  // the hand: the palm under the tablet's lower edge, the fingers curled up over its front face
  const L = TAB.L, bc = [TAB.c[0] - TAB.w[0] * L, TAB.c[1] - TAB.w[1] * L, TAB.c[2] - TAB.w[2] * L];
  const at = (o, du, dw, dv) => [bc[0] + TAB.u[0] * du + TAB.w[0] * dw + TAB.v[0] * dv, bc[1] + TAB.u[1] * du + TAB.w[1] * dw + TAB.v[1] * dv, bc[2] + TAB.u[2] * du + TAB.w[2] * dw + TAB.v[2] * dv];
  a = smin(a, cap(x, y, z, S.lWrist, at(0, 0.05, -0.32, -0.2), 0.62), 0.35);                       // the hand
  for (let i = 0; i < 4; i++) {
    const o = -0.85 + i * 0.47;
    a = smin(a, cone(x, y, z, at(0, 0.3, -0.28, o), at(0, 0.44, 0.42, o * 0.95), 0.22, 0.18), 0.08);
  }
  a = smin(a, cap(x, y, z, at(0, 0.0, -0.3, -1.25), at(0, 0.36, 0.25, -1.45), 0.22), 0.1);   // thumb
  return a;
}

function feet(x, y, z) {
  if (y > 2.4) return 1e9;
  // her left foot, forward, the toes in a sandal; the right heel raised behind
  let f = ell(x, y, z, 1.55, 0.42, 4.05, 0.7, 0.45, 1.25);
  for (let i = 0; i < 5; i++) f = smin(f, ell(x, y, z, 1.2 + i * 0.19, 0.25, 5.05 - abs(i - 1) * 0.1, 0.11, 0.15, 0.2), 0.08);
  f = min(f, ell(x, y, z, -1.6, 1.2, -3.7, 0.6, 0.55, 1.1));
  return f;
}

/** The broken shackle and chain at her feet (separate: it lies on the pedestal in front of the hem). */
function chain(x, y, z) {
  if (y > 1.2 || z < 2.2 || x < -3.5 || x > 0.8) return 1e9;
  let d = 1e9;
  for (let i = 0; i < 6; i++) {
    const cx = -2.9 + i * 0.58, cz = 3.95 + 0.18 * sin(i * 1.3), cy = 0.14;
    const rot = i % 2 ? PI / 2 : 0;
    let lx = x - cx, ly = y - cy, lz = z - cz;
    if (rot) { const t = ly; ly = lz; lz = -t; }
    // an elongated link: a torus stretched along x
    const qx = max(abs(lx) - 0.16, 0);
    const q = sqrt(qx * qx + lz * lz) - 0.22;
    d = min(d, sqrt(q * q + ly * ly) - 0.085);
  }
  return d;
}

/** Her whole shape except the cup, the balcony and the flame. Negative inside. */
export function statueSDF(x, y, z) {
  const B = body(x, y, z);
  let d = B.d;
  if (d < 2.0) {
    const st = B.d - stolaFolds(x, y, z, B.cz);
    const pa = palla(x, y, z, B.d, B.cz);
    d = smin(st, pa, 0.07);
  }
  d = smin(d, hanging(x, y, z), 0.6);
  d = smin(d, head(x, y, z), 0.6);
  d = smin(d, rightArm(x, y, z), 0.7);
  d = min(d, handle(x, y, z));
  d = smin(d, leftArm(x, y, z), 0.55);
  d = smin(d, feet(x, y, z), 0.25);
  d = min(d, chain(x, y, z));
  return d;
}
/** The seven rays of the crown (meshed on a finer grid). */
export function raysSDF(x, y, z) {
  if (y < 32.8 || y > 37.2 || z < -1.6) return 1e9;
  let d = 1e9;
  for (const r of RAYS) d = min(d, raySDF(x, y, z, r));
  return d;
}
/** The interior surface used for the armature (the body without the small parts). */
export function hullSDF(x, y, z) { return statueSDF(x, y, z); }

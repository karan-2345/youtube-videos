// scenes/3d/lib/jet.js -- a 1960s-type twin jet (engines at the tail, T-tail), white with a crimson stripe, no name on it. The hull is
// one function, HULL(z, angle), whose nose is cut by the flat planes of the windscreens; the windows are real holes in the mesh, with
// frames, bolts and glass. x: to port (the pilot's left), y up, z forward; cm; the cabin's axis is y = 0; the pilots' hips are at z = 0.
import * as THREE from 'three';
import { NOISE, patch } from './common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// ---------------------------------------------------------------- shape
function pchip(xs, ys) { // monotone cubic
  const n = xs.length, h = [], d = [], m = new Array(n); for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; } m[0] = d[0]; m[n - 1] = d[n - 2]; for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
  return (x) => { if (x <= xs[0]) return ys[0]; if (x >= xs[n - 1]) return ys[n - 1]; let i = 0; while (x > xs[i + 1]) i++; const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t; return ys[i] * (2 * t3 - 3 * t2 + 1) + h[i] * m[i] * (t3 - 2 * t2 + t) + ys[i + 1] * (3 * t2 - 2 * t3) + h[i] * m[i + 1] * (t3 - t2); };
}
const Z = [-2930, -2700, -2400, -2050, -1500, -150, 22, 62, 88, 120, 200, 270, 312, 330], sq = (a) => a.map((v) => v * v);
const yc = pchip(Z, [98, 62, 22, 3, 0, 0, -8, -11, -13, -16, -25, -31, -34, -35]);
const aw = pchip(Z, sq([16, 62, 118, 160, 167, 167, 134, 122, 113, 100, 74, 46, 21, 0])), tp = pchip(Z, sq([16, 82, 132, 161, 167, 167, 133, 122, 104, 76, 56, 36, 17, 0])), bt = pchip(Z, sq([16, 68, 122, 160, 167, 167, 150, 141, 134, 122, 90, 56, 26, 0]));
const tn = pchip([-400, -60, 22, 60, 88, 120, 200, 270, 312, 330], sq([90, 90, 86, 80, 73.5, 60.5, 49, 33, 16, 0]));   // the nose in front of the windscreens, a second body joined to the first
export const PANES = [1, -1].flatMap((s) => { // planes n . p = d
  const f = V(0.319 * s, 0.682, 0.658).normalize(), g = V(0.7175 * s, 0.590, 0.3697).normalize(); return [{ n: f, d: f.dot(V(4 * s, 52, 120)), s, k: 'front' }, { n: g, d: g.dot(V(70 * s, 52, 88)), s, k: 'side' }]; });
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/** a point of the hull; off > 0: that far inside */
export function hull(z, th, off = 0, out = V()) {
  const s = Math.sin(th), c = Math.cos(th), A = Math.sqrt(aw(z)), B = Math.sqrt(c > 0 ? tp(z) : bt(z)); let r = 1 / Math.sqrt((s * s) / (A * A + 1e-6) + (c * c) / (B * B + 1e-6)); const y0 = yc(z);
  const r0 = r; if (z > -60) for (const p of PANES) { const nd = p.n.x * s + p.n.y * c; if (nd < 0.05) continue; const q = (p.d - p.n.y * y0 - p.n.z * z) / nd; if (q > 0) r = smin(r, q, 5); }
  if (z > -60) { const Bn = c > 0 ? Math.sqrt(tn(z)) : B, rn = Math.min(r0, 1 / Math.sqrt((s * s) / (A * A + 1e-6) + (c * c) / (Bn * Bn + 1e-6))); r = -smin(-r, -rn, 4); }
  r = Math.max(0, r - off); return out.set(s * r, y0 + c * r, z);
}
/** how far a point is from the skin along its radius (> 0 inside) */
export function depthIn(x, y, z) { const c = yc(z), p = hull(z, Math.atan2(x, y - c)); return Math.hypot(p.x, p.y - c) - Math.hypot(x, y - c); }
/** drop the triangles of a mesh that would stick out through the skin */
export function trim(m, off = 5) { m.updateWorldMatrix(true, false); const g = m.geometry, P = g.attributes.position, v = V(), ok = new Uint8Array(P.count); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m.matrixWorld); ok[i] = depthIn(v.x, v.y, v.z) > off ? 1 : 0; } const I = g.index.array, o = []; for (let i = 0; i < I.length; i += 3) if (ok[I[i]] && ok[I[i + 1]] && ok[I[i + 2]]) o.push(I[i], I[i + 1], I[i + 2]); g.setIndex(o); return m; }
/** the height of the roof at (x, z), outside */
export function roofY(x, z) { let th = Math.asin(Math.max(-0.95, Math.min(0.95, x / 150))); const p = V(); for (let i = 0; i < 12; i++) { hull(z, th, 0, p); th += (x - p.x) / Math.max(40, p.y - yc(z)); } return p.y; }

// ---------------------------------------------------------------- windows: rounded polygons lying in their planes
function pane(p, corners, r) { // corners: world points on the plane, in order; -> { o, u, v, n, sd(q), pts }
  const n = p.n, o = corners.reduce((a, c) => a.add(c), V()).multiplyScalar(1 / corners.length), u = corners[1].clone().sub(corners[0]); u.addScaledVector(n, -u.dot(n)).normalize(); const v = V().crossVectors(n, u); const P = corners.map((c) => { const q = c.clone().sub(o); return [q.dot(u), q.dot(v)]; });
  const sdp = (x, y, P) => { let d = 1e18, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i, i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey))), bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by); const c1 = y >= P[i][1], c2 = y < P[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * Math.sqrt(d); };
  // shrink the polygon by r, then grow it round
  const m = P.length, area = P.reduce((a, q, i) => a + q[0] * P[(i + 1) % m][1] - q[1] * P[(i + 1) % m][0], 0), S = P.map((q, i) => { const a = P[(i + m - 1) % m], b = P[(i + 1) % m]; const e1 = [q[0] - a[0], q[1] - a[1]], e2 = [b[0] - q[0], b[1] - q[1]], l1 = Math.hypot(...e1), l2 = Math.hypot(...e2), k = Math.sign(area); const n1 = [-e1[1] / l1 * k, e1[0] / l1 * k], n2 = [-e2[1] / l2 * k, e2[0] / l2 * k], den = 1 + n1[0] * n2[0] + n1[1] * n2[1]; return [q[0] + (n1[0] + n2[0]) / den * r, q[1] + (n1[1] + n2[1]) / den * r]; });
  const sd = (x, y) => sdp(x, y, S) - r; const W = (x, y, h = 0) => o.clone().addScaledVector(u, x).addScaledVector(v, y).addScaledVector(n, h);
  /** the outline moved out by e, as evenly spaced [x, y, nx, ny] */
  const outline = (e, k) => { const L = [], M = 720; for (let i = 0; i < M; i++) { const a = (i / M) * 2 * Math.PI, dx = Math.cos(a), dy = Math.sin(a); let t = 0; for (let j = 0; j < 60; j++) { const d = sd(dx * t, dy * t) - e; t += -d * 0.9; if (Math.abs(d) < 1e-3) break; } L.push([dx * t, dy * t]); } const D = [0]; for (let i = 0; i < M; i++) { const a = L[i], b = L[(i + 1) % M]; D.push(D[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const out = []; let j = 0; for (let i = 0; i < k; i++) { const s = (i / k) * D[M]; while (D[j + 1] < s) j++; const f = (s - D[j]) / (D[j + 1] - D[j]), a = L[j], b = L[(j + 1) % M]; const x = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, h = 0.05, gx = sd(x + h, y) - sd(x - h, y), gy = sd(x, y + h) - sd(x, y - h), l = Math.hypot(gx, gy) || 1; out.push([x, y, gx / l, gy / l]); } return out; };
  return { p, o, u, v, n, sd, W, outline, P };
}
const on = (p, x, y) => V(x, y, (p.d - p.n.x * x - p.n.y * y) / p.n.z);
export const WINDOWS = PANES.flatMap((p) => { const s = p.s, ord = (a) => (s > 0 ? a : a.slice().reverse());
  if (p.k === 'front') return [{ ...pane(p, ord([on(p, 7.5 * s, 55), on(p, 66 * s, 55.5), on(p, 49 * s, 101), on(p, 7.5 * s, 104)]), 7), name: s > 0 ? 'left' : 'right', bolts: 90 }];
  const q = (z, y) => V((p.d - p.n.y * y - p.n.z * z) / p.n.x, y, z); return [{ ...pane(p, ord([q(80, 57), q(47, 57), q(28, 96), q(46, 99)]), 6), name: s > 0 ? 'sideL' : 'sideR', bolts: 0 }, { ...pane(p, ord([q(39, 57), q(8, 58), q(2, 90), q(20, 95)]), 6), name: 'rear', bolts: 0 }]; });
export const LEFT = WINDOWS.find((w) => w.name === 'left');

/** cut holes into an indexed mesh: f(p) < 0 is removed, new points on the edge */
function cutHoles(P, I, f) {
  const pos = Array.from(P), d = new Float32Array(P.length / 3); for (let i = 0; i < d.length; i++) d[i] = f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); const out = [], E = new Map(); const mid = (a, b) => { const k = a < b ? a * 1e7 + b : b * 1e7 + a; if (E.has(k)) return E.get(k); const t = d[a] / (d[a] - d[b]), i = pos.length / 3; for (let c = 0; c < 3; c++) pos.push(P[a * 3 + c] + (P[b * 3 + c] - P[a * 3 + c]) * t); E.set(k, i); return i; };
  for (let t = 0; t < I.length; t += 3) { const v = [I[t], I[t + 1], I[t + 2]], n = v.filter((i) => d[i] >= 0).length; if (n === 3) out.push(...v); else if (n) { const q = []; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if (d[a] >= 0) q.push(a); if (d[a] >= 0 !== d[b] >= 0) q.push(mid(a, b)); } for (let k = 1; k < q.length - 1; k++) out.push(q[0], q[k], q[k + 1]); } }
  return { pos: new Float32Array(pos), idx: new Uint32Array(out) };
}
function holes(off) { return (x, y, z) => { if (z < -20 || z > 135 || y < 40) return 1; let m = 1e3; for (const w of WINDOWS) { const dx = x - w.o.x, dy = y - w.o.y, dz = z - w.o.z, h = dx * w.n.x + dy * w.n.y + dz * w.n.z + off; if (Math.abs(h) > 5) continue; m = Math.min(m, w.sd(dx * w.u.x + dy * w.u.y + dz * w.u.z, dx * w.v.x + dy * w.v.y + dz * w.v.z)); } return m; }; }
function stations(z0, z1) { const L = []; let z = z1; while (z > z0) { L.push(z); const e = 330 - z; z -= z > 300 ? Math.max(0.15, e * 0.22) : z > 135 ? 6 : z > -25 ? 2.4 : z > -160 ? 8 : z > -2000 ? 60 : 24; } L.push(z0); return L; }
function hullMesh(off, z0, z1, NT = 320, flip = false) {
  const zs = stations(z0, z1), P = new Float32Array(zs.length * (NT + 1) * 3), I = [], p = V(); zs.forEach((z, i) => { for (let j = 0; j <= NT; j++) { hull(z, (j / NT) * 2 * Math.PI - Math.PI, off, p); P.set([p.x, p.y, p.z], (i * (NT + 1) + j) * 3); if (i < zs.length - 1 && j < NT) { const a = i * (NT + 1) + j, b = a + NT + 1; I.push(a, a + 1, b + 1, a, b + 1, b); } } });
  const c = cutHoles(P, I, holes(off)), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(c.pos, 3)); g.setIndex(new THREE.BufferAttribute(c.idx, 1));
  // normals from the function itself, so that nothing shows the grid
  const n = c.pos.length / 3, N = new Float32Array(n * 3), a = V(), b = V(), q = V(), e = V(); for (let i = 0; i < n; i++) { const x = c.pos[i * 3], y = c.pos[i * 3 + 1], z = Math.min(329.6, c.pos[i * 3 + 2]), th = Math.atan2(x, y - yc(z)); hull(z, th + 0.004, off, a); hull(z, th - 0.004, off, b); a.sub(b); hull(Math.min(329.9, z + 0.3), th, off, q); hull(z - 0.3, th, off, e); q.sub(e); b.crossVectors(q, a).normalize(); if (b.x * x + b.y * (y - yc(z)) < 0 && z < 300) b.negate(); if (z >= 300 && b.z < 0) b.negate(); if (flip) b.negate(); N.set([b.x, b.y, b.z], i * 3); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (flip) { const I2 = g.index.array; for (let i = 0; i < I2.length; i += 3) { const t = I2[i]; I2[i] = I2[i + 1]; I2[i + 1] = t; } } return g;
}

// ---------------------------------------------------------------- paint
export const JU = { uSpeed: { value: 0 }, uSlot: { value: 1 } };
const PAINT = `vec3 cr = vec3(.42, .010, .022); float fw = length(fwidth(vP)); float aa = max(fw * .7, .05);
  float ys = mix(-6., -34., smoothstep(-120., 300., vP.z)); float hw = mix(13., 5., smoothstep(-60., 300., vP.z)); float sd = abs(vP.y - ys) - hw; float st = 1. - smoothstep(-aa, aa, sd); st = max(st, 1. - smoothstep(-aa, aa, abs(vP.y - ys + hw + 6.) - 1.6)); st *= step(-2650., vP.z);
  vec3 wh = vec3(.80, .795, .785); wh = mix(vec3(.47, .485, .50), wh, smoothstep(-aa, aa, vP.y + 62. + (vP.z > 100. ? (vP.z - 100.) * .10 : 0.))); vec3 pc = mix(wh, cr, st);
  // cabin windows
  float gl = 0.; { float zz = vP.z + 190.; float k = floor(zz / 51.) ; float cz = (fract(zz / 51.) - .5) * 51.; if (vP.z < -190. && vP.z > -2040. && abs(vP.x) > 100.) { vec2 q = abs(vec2(cz, vP.y - 38.)) - vec2(11.5, 16.5) + 8.; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 8.; gl = 1. - smoothstep(-aa, aa, d); pc = mix(pc, vec3(.58), (1. - smoothstep(0., aa, d - 2.4)) * (1. - gl)); } }
  // panel joints and rows of rivets
  float an = atan(vP.x, vP.y) * 160.; float jz = abs(fract(vP.z / 96. + .5) - .5) * 96., ja = abs(fract(an / 84. + .5) - .5) * 84.; float jl = max(1. - smoothstep(.10, .24 + fw, jz), 1. - smoothstep(.10, .24 + fw, ja)) * smoothstep(1.4, .3, fw); if (vP.z > 40. && vP.y > 40.) jl = 0.;
  float rv = 0.; { float s1 = 2.8; vec2 a = vec2(abs(jz - 1.6), (fract(an / s1) - .5) * s1), b = vec2(abs(ja - 1.6), (fract(vP.z / s1) - .5) * s1); rv = max(1. - smoothstep(.24, .36, length(a)), 1. - smoothstep(.24, .36, length(b))) * smoothstep(.22, .07, fw); if (vP.z > 40. && vP.y > 40.) rv = 0.; }
  pc *= 1. - .42 * jl - .14 * rv; pc *= .94 + .06 * vnoise3(vP * vec3(.05, .05, .012)); { float gr = vnoise3(vP * vec3(.13, .13, .010)) * vnoise3(vP * vec3(.5, .5, .02)); pc *= 1. - .16 * smoothstep(.28, .62, gr) * (1. - gl); }
  // the front door on the port side
  if (vP.x > 90.) { vec2 q = abs(vec2(vP.z + 128., vP.y - 18.)) - vec2(38., 78.) + 14.; float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 14.; pc *= 1. - .55 * (1. - smoothstep(.15, .45 + fw, abs(d))); }
  diffuseColor.rgb = pc * pc * .25 + pc * .75; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012, .015, .020), gl); gGl = gl; gRv = rv; gJl = jl;`;
export function paintMat() {
  return patch(new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.34, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.16, envMapIntensity: 1 }), { vHead: 'varying vec3 vP;', fHead: 'varying vec3 vP; float gGl, gRv, gJl;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vP = position;' },
    frag: { '#include <color_fragment>': `{ ${PAINT} }`, '#include <roughnessmap_fragment>': 'float roughnessFactor = mix(roughness + .10 * vnoise3(vP * .06), .06, gGl);' } });
}
export const metal = (c = '#b9bdc2', r = 0.34, o = {}) => new THREE.MeshPhysicalMaterial({ color: c, roughness: r, metalness: 1, ...o });
const redPaint = () => new THREE.MeshPhysicalMaterial({ color: '#96060f', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.15 });

/** loft: rings [{ c: V3, ...fn(k) }] */
function loft(rings, closed = true) { const m = rings[0].length, P = [], I = []; rings.forEach((R, i) => R.forEach((p, j) => { P.push(p.x, p.y, p.z); if (i < rings.length - 1 && (closed || j < m - 1)) { const a = i * m + j, b = i * m + ((j + 1) % m), c = a + m, d = b + m; I.push(a, c, d, a, d, b); } })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
const airfoil = (n, th) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, x = 0.5 + 0.5 * Math.cos(a), y = 5 * th * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1036 * x ** 4); return [x, a < Math.PI ? y : -y * 0.75]; });
/** a wing from sections [{ x, y, z (leading edge), c (chord), t }]; vert: a fin */
function wing(S, vert = false, n = 48) { return loft(S.flatMap((s) => [airfoil(n, s.t).map(([u, w]) => (vert ? V(w * s.c, s.y, s.z - u * s.c) : V(s.x, s.y + w * s.c, s.z - u * s.c)))])); }
export function flip(g) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } g.computeVertexNormals(); return g; }
/** sweep a small profile [[out, up], ...] round a window's outline */
export function frameRing(w, prof, k = 260, e = 0) { const O = w.outline(e, k), m = prof.length, P = [], I = []; O.forEach(([x, y, nx, ny], i) => prof.forEach(([a, h], j) => { const p = w.W(x + nx * a, y + ny * a, h); P.push(p.x, p.y, p.z); const i2 = (i + 1) % k; if (j < m - 1) I.push(i * m + j, i2 * m + j, i2 * m + j + 1, i * m + j, i2 * m + j + 1, i * m + j + 1); })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
/** a flat glass plate filling a window's outline */
export function plate(w, e = 0, h = 0, k = 200) { const O = w.outline(e, k), P = [], N = [], I = []; const c = w.W(0, 0, h); P.push(c.x, c.y, c.z); N.push(w.n.x, w.n.y, w.n.z); O.forEach(([x, y], i) => { const p = w.W(x, y, h); P.push(p.x, p.y, p.z); N.push(w.n.x, w.n.y, w.n.z); I.push(0, i + 1, ((i + 1) % k) + 1); }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(N), 3)); g.setIndex(I); return g; }

export function buildJet() {
  const g = new THREE.Group(), add = (geo, mat, o = {}) => { const m = new THREE.Mesh(geo, mat); m.castShadow = o.cast ?? true; m.receiveShadow = true; (o.to || g).add(m); return m; };
  const paint = paintMat(); const skin = add(hullMesh(0, -2930, 329.9), paint); const far = new THREE.Group(); g.add(far);
  // glass and frames. The left windscreen is its own group: it leaves
  const glassM = new THREE.MeshPhysicalMaterial({ color: '#0b1014', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.30, envMapIntensity: 1.5, side: THREE.DoubleSide, depthWrite: false }), frameM = metal('#a7a9ab', 0.46), black = new THREE.MeshStandardMaterial({ color: '#0c0d0f', roughness: 0.7 }), boltM = metal('#cfd2d5', 0.26), panes = {}; const holeM = new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.9 });
  for (const w of WINDOWS) {
    const G = new THREE.Group(); g.add(G); panes[w.name + w.p.s] = G; const L = w.name === 'left' || w.name === 'right';
    // the seat in the hull: a step and the wall of the opening
    add(frameRing(w, [[L ? 5.6 : 3.6, -0.5], [L ? 5.4 : 3.4, 0.32], [0.3, 0.36], [0.0, 0.1], [0.0, -2.2], [-1.4, -2.3], [-1.5, -7.5], [2.5, -8.2]]), L ? frameM : metal('#a9adb1', 0.42), { to: g });
    if (L) { // the pane with its own metal edge, held by bolts from outside
      add(plate(w, -0.2, 0.15), glassM, { to: G, cast: false }).renderOrder = 5; add(frameRing(w, [[4.6, 0.36], [4.5, 0.85], [-1.6, 0.95], [-1.9, 0.6], [-2.0, 0.1], [-2.0, -2.0]]), frameM, { to: G }); add(plate(w, -1.6, -1.9), glassM, { to: G, cast: false }).renderOrder = 4;
      const O = w.outline(1.6, w.bolts), hd = new THREE.CylinderGeometry(0.62, 0.62, 0.16, 18), B = new THREE.InstancedMesh(hd, boltM, w.bolts), hs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.05, 0.15), holeM, w.bolts), hl = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.40, 0.40, 0.05, 14), holeM, w.bolts), q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), w.n), M = new THREE.Matrix4(); O.forEach(([x, y], i) => { M.compose(w.W(x, y, 0.96), q, V(1, 1, 1)); B.setMatrixAt(i, M); const r = new THREE.Quaternion().setFromAxisAngle(w.n, i * 2.4); M.compose(w.W(x, y, 1.03), r.multiply(q), V(1, 1, 1)); hs.setMatrixAt(i, M); M.compose(w.W(x, y, 0.37), q, V(1, 1, 1)); hl.setMatrixAt(i, M); }); G.add(B, hs); g.add(hl); G.userData.bolts = O;
    } else { add(plate(w, -0.1, -0.5), glassM, { to: G, cast: false }).renderOrder = 5; add(frameRing(w, [[1.2, 0.36], [1.1, 0.62], [-0.7, 0.62], [-0.9, -0.4]]), black, { to: G }); }
  }
  // wings, tail, engines
  const wm = patch(new THREE.MeshPhysicalMaterial({ color: '#b4b8bc', roughness: 0.38, metalness: 0.55, clearcoat: 0.2 }), { vHead: 'varying vec3 vP;', fHead: 'varying vec3 vP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vP = position;' }, frag: { '#include <color_fragment>': '{ float fw = length(fwidth(vP)); float j = abs(fract(vP.x / 118. + .5) - .5) * 118.; diffuseColor.rgb *= 1. - .35 * (1. - smoothstep(.3, .8 + fw, j)) * smoothstep(6., 1., fw); diffuseColor.rgb *= .92 + .12 * vnoise3(vP * vec3(.02, .02, .05)); }' } });
  for (const s of [1, -1]) {
    const S = [{ x: 60 * s, y: -112, z: -1120, c: 560, t: 0.12 }, { x: 170 * s, y: -108, z: -1165, c: 520, t: 0.12 }, { x: 520 * s, y: -88, z: -1330, c: 350, t: 0.115 }, { x: 1400 * s, y: -36, z: -1720, c: 175, t: 0.10 }, { x: 1424 * s, y: -34, z: -1745, c: 120, t: 0.05 }], W = wing(S); add(s > 0 ? flip(W) : W, wm, { to: far });
    const T = [{ x: 0, y: 588, z: -2760, c: 260, t: 0.10 }, { x: 40 * s, y: 588, z: -2775, c: 250, t: 0.10 }, { x: 440 * s, y: 592, z: -2925, c: 130, t: 0.09 }, { x: 452 * s, y: 592, z: -2935, c: 90, t: 0.04 }], H = wing(T); add(s > 0 ? flip(H) : H, wm, { to: far });
    // engine: a nacelle on a short pylon
    const pr = [[-2590, 34], [-2560, 41], [-2450, 58], [-2300, 66], [-2180, 66], [-2120, 60], [-2106, 54], [-2112, 48], [-2140, 45], [-2210, 45]].map(([z, r]) => new THREE.Vector2(r, z)); const n = new THREE.LatheGeometry(new THREE.SplineCurve(pr).getPoints(70), 56); n.rotateX(Math.PI / 2); n.translate(238 * s, 62, 0); const nm = add(n, new THREE.MeshPhysicalMaterial({ color: '#d8d8d6', roughness: 0.32, clearcoat: 0.5, side: THREE.DoubleSide }), { to: far });
    const lip = new THREE.TorusGeometry(54, 5.5, 14, 64); lip.translate(238 * s, 62, -2110); add(lip, metal('#d5d8da', 0.2), { to: far }); const fan = new THREE.CircleGeometry(46, 48); fan.translate(238 * s, 62, -2170); add(fan, new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.6, metalness: 0.6 }), { to: far }); const cone = new THREE.ConeGeometry(16, 34, 32); cone.rotateX(Math.PI / 2); cone.translate(238 * s, 62, -2152); add(cone, metal('#8b8f94', 0.3), { to: far });
    const ex = new THREE.CircleGeometry(33, 40); ex.rotateY(Math.PI); ex.translate(238 * s, 62, -2560); add(ex, new THREE.MeshStandardMaterial({ color: '#070707' }), { to: far });
    const py = wing([{ x: 120 * s, y: 58, z: -2170, c: 350, t: 0.09 }, { x: 196 * s, y: 60, z: -2190, c: 320, t: 0.09 }]); add(s > 0 ? flip(py) : py, wm, { to: far });
  }
  add(wing([{ x: 0, y: 120, z: -2230, c: 640, t: 0.09 }, { x: 0, y: 190, z: -2350, c: 520, t: 0.10 }, { x: 0, y: 560, z: -2680, c: 320, t: 0.10 }, { x: 0, y: 588, z: -2720, c: 300, t: 0.08 }], true), redPaint(), { to: far }); const bl = new THREE.CapsuleGeometry(17, 260, 8, 20); bl.rotateX(Math.PI / 2); bl.translate(0, 590, -2880); add(bl, redPaint(), { to: far });
  // small things on the nose: wipers, pitot probes, an aerial
  for (const s of [1, -1]) { const w = WINDOWS.find((q) => q.name === (s > 0 ? 'left' : 'right')); const c = new THREE.CatmullRomCurve3([w.W(26 * s * 0.2 - 4, -29, 1.8), w.W(2, -14, 2.6), w.W(10, 6, 2.2)]); if (s < 0) add(new THREE.TubeGeometry(c, 20, 0.5, 8), black); const pt = new THREE.CapsuleGeometry(1.1, 22, 6, 12); pt.rotateX(Math.PI / 2); const q = hull(214, 1.45 * s, -7); pt.translate(q.x, q.y, q.z + 8); add(pt, metal('#9da1a5', 0.3)); const f = new THREE.BoxGeometry(1.2, 2, 5); f.translate(hull(214, 1.45 * s, -3).x, q.y, q.z); add(f, metal('#9da1a5', 0.3)); }
  const ant = loft([0, 1].map((k) => airfoil(20, 0.12).map(([u, w]) => V(w * (16 - 6 * k), 164 + 24 * k, -330 - u * (26 - 12 * k) - 14 * k)))); add(ant, paintMat());
  // landing gear (shown only near the ground)
  const gear = new THREE.Group(); g.add(gear); gear.visible = false; const tyre = new THREE.MeshStandardMaterial({ color: '#101113', roughness: 0.85 }), leg = metal('#c9ccd0', 0.3), wheel = (x, y, z, r, w) => { const a = new THREE.Group(); a.position.set(x, y, z); const t = new THREE.Mesh(new THREE.TorusGeometry(r - w * 0.5, w * 0.5, 20, 44), tyre); t.rotation.y = Math.PI / 2; t.scale.z = 1.25; t.castShadow = true; const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.52, r * 0.52, w * 0.9, 28), leg); h.rotation.z = Math.PI / 2; a.add(t, h); gear.add(a); return a; };
  const strut = (a, b, r) => { const d = b.clone().sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 18), leg); m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); m.castShadow = true; gear.add(m); }; const GY = -305; gear.userData.wheels = [];
  for (const s of [1, -1]) { gear.userData.wheels.push(wheel(14 * s, GY + 34, 40, 34, 20)); strut(V(215 * s, -100, -1480), V(215 * s, GY + 50, -1480), 9); strut(V(150 * s, -110, -1430), V(212 * s, GY + 110, -1476), 5); for (const k of [1, -1]) gear.userData.wheels.push(wheel((215 + 24 * k) * s, GY + 50, -1480, 50, 30)); const d = new THREE.Mesh(new THREE.BoxGeometry(3, 80, 90), paint); }
  strut(V(0, -150, 40), V(0, GY + 34, 40), 7); strut(V(0, -150, 95), V(0, GY + 90, 42), 4); const ax = new THREE.Mesh(new THREE.CylinderGeometry(4, 4, 44, 14), leg); ax.rotation.z = Math.PI / 2; ax.position.set(0, GY + 34, 40); gear.add(ax);
  return { group: g, skin, far, panes, left: panes['left1'], gear, GY, glassM, paint };
}
export function innerHull(off = 8, z0 = -700, z1 = 150) { return hullMesh(off, z0, z1, 240, true); }

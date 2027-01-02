// scenes/3d/lib/geo.js -- machine parts as geometry. Every machine in the film turns about z; its front faces +z.
import * as THREE from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const TAU = Math.PI * 2;
export const merge = (L) => mergeGeometries(L.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; }));
export const rbox = (w, h, d, r = .03, s = 3) => new RoundedBoxGeometry(w, h, d, s, r);

/** a turned part: profile points [r, z] run round the solid with the solid on their left (up the outside, in along the front) */
export function turnedZ(pts, n = 128, a0 = 0, aL = TAU) {
  const L = []; for (let i = 0; i + 1 < pts.length; i++) { const [[r0, z0], [r1, z1]] = [pts[i], pts[i + 1]]; if (Math.abs(r0 - r1) + Math.abs(z0 - z1) < 1e-6) continue; const l = Math.sqrt((r1 - r0) ** 2 + (z1 - z0) ** 2), nr = (z1 - z0) / l, nz = -(r1 - r0) / l, P = [], N = [], I = [], U = [];
    for (let k = 0; k <= n; k++) { const a = a0 + aL * k / n, c = Math.cos(a), s = Math.sin(a); P.push(c * r0, s * r0, z0, c * r1, s * r1, z1); N.push(c * nr, s * nr, nz, c * nr, s * nr, nz); U.push(k / n, 0, k / n, 1); if (k < n) { const q = k * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); L.push(g); }
  return merge(L);
}
/** a ring r0..r1, z0..z1 with small chamfers */
export const ringZ = (r0, r1, z0, z1, c = .012, n = 128) => turnedZ([[r0 + c, z0], [r1 - c, z0], [r1, z0 + c], [r1, z1 - c], [r1 - c, z1], [r0 + c, z1], [r0, z1 - c], [r0, z0 + c], [r0 + c, z0]], n);

const extrude = (s, depth, b, cs = 24, bs = 2) => { const g = new THREE.ExtrudeGeometry(s, { depth: depth - 2 * b, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: bs, curveSegments: cs }); g.translate(0, 0, -depth / 2 + b); return toCreasedNormals(g, .33); };      // under the first bevel facet (.39), or flat faces take on its normal and show their long thin triangles
/** an arc-shaped tile centred on the +x axis: radii r0..r1, width a (radians), z from -T/2 to T/2 */
export function tileGeo(r0, r1, a, T, b = .010) { const s = new THREE.Shape(); s.absarc(0, 0, r1, -a / 2, a / 2, false); s.absarc(0, 0, r0, a / 2, -a / 2, true); s.closePath(); return extrude(s, T, b, Math.max(4, Math.ceil(a / .06)), 2); }
/** a disc r0..r1 with round holes [[x, y, r], ...] */
export function plateGeo(r0, r1, T, holes = [], b = .008, cs = 48) { const s = new THREE.Shape(); s.moveTo(r1, 0); s.absarc(0, 0, r1, 0, TAU, false); const hs = r0 > 0 ? [[0, 0, r0], ...holes] : holes; for (const [x, y, r] of hs) { const h = new THREE.Path(); h.moveTo(x + r, y); h.absarc(x, y, r, 0, TAU, true); s.holes.push(h); } return extrude(s, T, b, cs, 2); }
export const ringHoles = (n, R, r, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + i * TAU / n) * R, Math.sin(a0 + i * TAU / n) * R, r]);

/** a cap screw standing on z = 0, head up +z */
export function screwGeo(r = .03) { const g = merge([turnedZ([[0, 0], [r, 0], [r, r * 1.05], [r * .86, r * 1.22], [r * .58, r * 1.22]], 20), (() => { const c = new THREE.CylinderGeometry(r * .56, r * .56, r * .7, 6, 1, true).toNonIndexed(); c.scale(-1, 1, 1); c.rotateX(Math.PI / 2); c.translate(0, 0, r * .88); c.computeVertexNormals(); return c; })(), new THREE.CircleGeometry(r * .56, 6).translate(0, 0, r * .54)]); return g; }
export const screwRing = (n, R, z, r, a0 = 0) => { const s = screwGeo(r); return merge(ringHoles(n, R, 0, a0).map(([x, y], i) => s.clone().rotateZ(i * 1.7).translate(x, y, z))); };

// ---------------------------------------------------------------- involute gear, 20 degrees, module 0.1, pitch radius 1
export const TEETH = 20, PA = 20 * Math.PI / 180, RB = Math.cos(PA), RTIP = 1.095, RROOT = .878, BACK = .006, FIL = .040;
const inv = (a) => Math.tan(a) - a;
/** half the angle a tooth fills at radius r */
export const halfTooth = (r) => Math.PI / (2 * TEETH) - BACK + inv(PA) - inv(Math.acos(Math.min(1, RB / Math.max(r, RB))));
export function toothRing(T = .42, r0 = .792) {
  const C = [], nf = 14, W = [];                                            // the outline, and how much each point of it wears
  for (let k = 0; k < TEETH; k++) { const a = k * TAU / TEETH, put = (r, d, w) => { C.push(new THREE.Vector2(Math.cos(a + d) * r, Math.sin(a + d) * r)); W.push(w); }, ht = halfTooth;
    const h0 = ht(RB), gap = Math.PI / TEETH; put(RROOT, -gap, 0); for (let j = 6; j >= 0; j--) put(RROOT + FIL * (1 - Math.sin(j / 6 * Math.PI / 2)), -h0 - FIL / RROOT * (1 - Math.cos(j / 6 * Math.PI / 2)), 0);
    for (let i = 0; i <= nf; i++) { const r = RB + (RTIP - RB) * (i / nf); put(r, -ht(r), Math.sin(Math.PI * Math.min(1, .12 + i / nf * .92)) ** .7 + (i === nf ? .35 : 0)); }
    for (let i = 1; i < 4; i++) put(RTIP, -ht(RTIP) * (1 - i / 2), .35);
    for (let i = nf; i >= 0; i--) { const r = RB + (RTIP - RB) * (i / nf); put(r, ht(r), Math.sin(Math.PI * Math.min(1, .12 + i / nf * .92)) ** .7 + (i === nf ? .35 : 0)); }
    for (let j = 0; j <= 6; j++) put(RROOT + FIL * (1 - Math.sin(j / 6 * Math.PI / 2)), h0 + FIL / RROOT * (1 - Math.cos(j / 6 * Math.PI / 2)), 0); }
  const n = C.length, nz = 14, cb = .008, P = [], N = [], F = [], I = [], nm = C.map((p, i) => { const a = C[(i + n - 1) % n], b = C[(i + 1) % n], d = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize(); return new THREE.Vector2(d.y, -d.x); });
  // flat normals per segment where the outline turns sharply (tip edges), smooth along the flanks
  const seg = C.map((p, i) => { const b = C[(i + 1) % n], d = new THREE.Vector2(b.x - p.x, b.y - p.y).normalize(); return new THREE.Vector2(d.y, -d.x); }), nAt = (i, s) => (nm[i].dot(seg[s]) > .93 ? nm[i] : seg[s]);
  const row = (inset, z) => (i, s, zn, out) => { const m = nm[i], q = nAt(i, s); P.push(C[i].x - m.x * inset, C[i].y - m.y * inset, z); const l = Math.sqrt(zn * zn + 1); N.push(q.x / l, q.y / l, zn / l); F.push(W[i], m.x, m.y); };
  const strip = (A, B, zn) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n, v = P.length / 3; A(i, i, zn); A(j, i, zn); B(i, i, zn); B(j, i, zn); I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); } };
  strip(row(cb, -T / 2), row(0, -T / 2 + cb), -1); for (let k = 0; k < nz; k++) strip(row(0, -T / 2 + cb + (T - 2 * cb) * k / nz), row(0, -T / 2 + cb + (T - 2 * cb) * (k + 1) / nz), 0); strip(row(0, T / 2 - cb), row(cb, T / 2), 1);
  const nh = 120, H = Array.from({ length: nh }, (_, i) => new THREE.Vector2(Math.cos(i / nh * TAU) * r0, Math.sin(i / nh * TAU) * r0)), CI = C.map((p, i) => new THREE.Vector2(p.x - nm[i].x * cb, p.y - nm[i].y * cb));
  const tri = THREE.ShapeUtils.triangulateShape(CI, [H.slice().reverse()]), all = [...CI, ...H.slice().reverse()]; for (const s of [1, -1]) { const v = P.length / 3; all.forEach((p, i) => { P.push(p.x, p.y, s * T / 2); N.push(0, 0, s); F.push(i < n ? W[i] : 0, i < n ? nm[i].x : 0, i < n ? nm[i].y : 0); }); for (const [a, b, c] of tri) s > 0 ? I.push(v + a, v + b, v + c) : I.push(v + a, v + c, v + b); }
  { const v = P.length / 3; for (let i = 0; i <= nh; i++) { const c = Math.cos(i / nh * TAU), q = Math.sin(i / nh * TAU); P.push(c * r0, q * r0, -T / 2, c * r0, q * r0, T / 2); N.push(-c, -q, 0, -c, -q, 0); F.push(0, 0, 0, 0, 0, 0); if (i < nh) I.push(v + 2 * i, v + 2 * i + 1, v + 2 * i + 2, v + 2 * i + 2, v + 2 * i + 1, v + 2 * i + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aW', new THREE.Float32BufferAttribute(F, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); g.setIndex(I); return g;
}
/** where the lower gear (centre 0, -1, turned by a, driving counter-clockwise) touches the upper one: points on the line of action, seen from the pitch point */
export function contacts(a) { const pb = TAU * RB / TEETH, q = [], s0 = RB * (a - Math.PI / 2) + RB * (Math.PI / (2 * TEETH) - BACK); for (let k = -30; k < 30; k++) { const s = s0 + k * pb; if (Math.abs(s) < .235) q.push([-Math.cos(PA) * s, Math.sin(PA) * s, s]); } return q; }

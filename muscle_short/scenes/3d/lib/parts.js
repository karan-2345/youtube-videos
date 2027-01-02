// scenes/3d/lib/parts.js -- small geometry helpers that every set shares. Units in this film: 1 = 10 cm.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { V3, cl, mix, hsh, mesh, lin, sm } from './common.js';
import { merge } from './geo.js';

export const box = (w, h, d, x = 0, y = 0, z = 0, r = 0) => (r > 0 ? new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w * .49, h * .49, d * .49)) : new THREE.BoxGeometry(w, h, d)).translate(x, y, z);
export const cyl = (r, h, x = 0, y = 0, z = 0, ax = 'y', seg = 40, r2 = r) => { const g = new THREE.CylinderGeometry(r2, r, h, seg); if (ax === 'x') g.rotateZ(-Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); return g.translate(x, y, z); };
export const curve = (P, ten = .5) => new THREE.CatmullRomCurve3(P.map((p) => V3(...p)), false, 'catmullrom', ten);
export const tubeG = (c, r, n = 120, k = 16) => new THREE.TubeGeometry(c, n, r, k, false);
/** a turned part round y: points [r, y] from the bottom up the outside, every facet with its own edge */
export const lathe = (pts, seg = 64, a0 = 0, aL = Math.PI * 2) => { const G = []; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1]; if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-7) continue; G.push(new THREE.LatheGeometry([new THREE.Vector2(...a), new THREE.Vector2(...b)], seg, a0, aL)); } return merge(G); };
/** a turned part with small chamfers: [r, y] corners, c = chamfer */
export const turned = (pts, c = .012, seg = 64) => { const o = []; pts.forEach((p, i) => { const a = pts[i - 1], b = pts[i + 1]; if (!a || !b) { o.push(p); return; } const la = Math.sqrt((a[0] - p[0]) ** 2 + (a[1] - p[1]) ** 2), lb = Math.sqrt((b[0] - p[0]) ** 2 + (b[1] - p[1]) ** 2), q = Math.min(c, la * .4, lb * .4); o.push([p[0] + (a[0] - p[0]) / la * q, p[1] + (a[1] - p[1]) / la * q], [p[0] + (b[0] - p[0]) / lb * q, p[1] + (b[1] - p[1]) / lb * q]); }); return lathe(o, seg); };
/** a flat plate from an outline in xy (round corners: put [x, y, r]), d thick, centred on z = 0, with round holes [x, y, r] */
export const plate = (P, d, { holes = [], b = 0, cs = 24 } = {}) => { const s = new THREE.Shape(), n = P.length; P.forEach((p, i) => { const r = p[2] || 0, a = P[(i + n - 1) % n], c = P[(i + 1) % n]; if (!r) { i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]); return; } const la = Math.sqrt((a[0] - p[0]) ** 2 + (a[1] - p[1]) ** 2), lc = Math.sqrt((c[0] - p[0]) ** 2 + (c[1] - p[1]) ** 2), x0 = p[0] + (a[0] - p[0]) / la * r, y0 = p[1] + (a[1] - p[1]) / la * r; i ? s.lineTo(x0, y0) : s.moveTo(x0, y0); s.quadraticCurveTo(p[0], p[1], p[0] + (c[0] - p[0]) / lc * r, p[1] + (c[1] - p[1]) / lc * r); }); s.closePath();
  for (const [x, y, r] of holes) { const h = new THREE.Path(); h.moveTo(x + r, y); h.absarc(x, y, r, 0, Math.PI * 2, true); s.holes.push(h); } return new THREE.ExtrudeGeometry(s, { depth: d - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 2, curveSegments: cs }).translate(0, 0, b - d / 2); };
/** the outline of a link: two discs of radius ra at (0, 0) and rb at (len, 0) and their common tangents */
export const linkShape = (len, ra, rb, n = 26) => { const P = [], a = Math.acos((ra - rb) / len); for (let i = 0; i <= n; i++) { const t = a + (2 * Math.PI - 2 * a) * i / n; P.push([ra * Math.cos(t), ra * Math.sin(t)]); } for (let i = 0; i <= n; i++) { const t = -a + 2 * a * i / n; P.push([len + rb * Math.cos(t), rb * Math.sin(t)]); } return P; };
export const hexNut = (r, h) => merge([cyl(r, h, 0, 0, 0, 'y', 6), cyl(r * .62, h * 1.25, 0, 0, 0, 'y', 24)]);
/** a flexible hose or a rope whose line changes: set(points) */
export function buildHose(r, mat, { n = 90, k = 14 } = {}) {
  const g = new THREE.BufferGeometry(), nv = (n + 1) * (k + 1), P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), U = new Float32Array(nv * 2), I = []; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) { const a = i * (k + 1) + j, b = a + k + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } for (let i = 0; i <= n; i++) for (let j = 0; j <= k; j++) { U[(i * (k + 1) + j) * 2] = i / n; U[(i * (k + 1) + j) * 2 + 1] = j / k; }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(I); const m = mesh(g, mat); m.frustumCulled = false; let key = '';
  return { mesh: m, set(pts, ten = .5) { const q = pts.flat().map((v) => v.toFixed(4)).join(); if (q === key) return; key = q; const c = curve(pts, ten), T = V3(), A = V3(), B = V3(), p = V3(), T0 = V3(); c.arcLengthDivisions = 200; c.getTangentAt(0, T0); A.set(Math.abs(T0.y) < .9 ? 0 : 1, Math.abs(T0.y) < .9 ? 1 : 0, .01).cross(T0).normalize();
    for (let i = 0; i <= n; i++) { c.getPointAt(i / n, p); c.getTangentAt(i / n, T); A.addScaledVector(T, -A.dot(T)).normalize(); B.crossVectors(T, A); for (let j = 0; j <= k; j++) { const a = j / k * Math.PI * 2, x = Math.cos(a), y = Math.sin(a), o = (i * (k + 1) + j) * 3; N[o] = A.x * x + B.x * y; N[o + 1] = A.y * x + B.y * y; N[o + 2] = A.z * x + B.z * y; P[o] = p.x + N[o] * r; P[o + 1] = p.y + N[o + 1] * r; P[o + 2] = p.z + N[o + 2] * r; } } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; } };
}
export { merge, mesh, hsh, mix, cl, V3, lin, sm };

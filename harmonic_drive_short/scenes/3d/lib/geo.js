// scenes/3d/lib/geo.js -- machine parts as geometry. Every machine in the film turns about z; its front faces +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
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

/** a cap screw standing on z = 0, head up +z */
export function screwGeo(r = .03) { const g = merge([turnedZ([[0, 0], [r, 0], [r, r * 1.05], [r * .86, r * 1.22], [r * .58, r * 1.22]], 20), (() => { const c = new THREE.CylinderGeometry(r * .56, r * .56, r * .7, 6, 1, true).toNonIndexed(); c.scale(-1, 1, 1); c.rotateX(Math.PI / 2); c.translate(0, 0, r * .88); c.computeVertexNormals(); return c; })(), new THREE.CircleGeometry(r * .56, 6).translate(0, 0, r * .54)]); return g; }
export const ringHoles = (n, R, r, a0 = 0) => Array.from({ length: n }, (_, i) => [Math.cos(a0 + i * TAU / n) * R, Math.sin(a0 + i * TAU / n) * R, r]);
export const screwRing = (n, R, z, r, a0 = 0) => { const s = screwGeo(r); return merge(ringHoles(n, R, 0, a0).map(([x, y], i) => s.clone().rotateZ(i * 1.7).translate(x, y, z))); };

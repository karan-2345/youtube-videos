// scenes/3d/lib/bolt.js -- the two bolts, to scale (1 unit = 1 mm): the right one, 4.81 mm across, and the one fitted, 4.15 mm (0.026 inch
// thinner), 32 threads to the inch; and the nut they go into, cut open. Head up (+y), axis at x = z = 0.
import * as THREE from 'three';
import { patch } from './common.js';
import { metal } from './jet.js';
export const PITCH = 0.794, R_OK = 2.407, R_THIN = 2.077;
const tri = (p) => { const f = p - Math.floor(p), a = Math.abs(f - 0.5) * 2; return Math.min(1, Math.max(0, (a - 0.10) / 0.78)); };   // 0 in the groove, 1 on the crest
const phase = (th, y) => y / PITCH - th / (2 * Math.PI);
/** a threaded surface: radius rad(tri) from y0 to y1, over angles a0..a1 */
function thread(rad, y0, y1, a0, a1, nt = 72, k = 12, out = 1) { const ny = Math.round((y1 - y0) / PITCH * k), P = [], I = []; for (let i = 0; i <= ny; i++) for (let j = 0; j <= nt; j++) { const y = y0 + (y1 - y0) * i / ny, a = a0 + (a1 - a0) * j / nt, r = rad(tri(phase(a, y)), y); P.push(r * Math.cos(a), y, r * Math.sin(a)); if (i < ny && j < nt) { const q = i * (nt + 1) + j, b = q + nt + 1; out > 0 ? I.push(q, b, b + 1, q, b + 1, q + 1) : I.push(q, b + 1, b, q, q + 1, b + 1); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
const scratch = (c, r) => patch(metal(c, r), { vHead: 'varying vec3 vP;', fHead: 'varying vec3 vP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vP = position;' }, frag: { '#include <roughnessmap_fragment>': 'float roughnessFactor = clamp(roughness + .22 * (vnoise3(vP * vec3(3., 9., 3.)) - .5) + .12 * (vnoise3(vP * 23.) - .5), .08, 1.);', '#include <color_fragment>': 'diffuseColor.rgb *= .84 + .22 * vnoise3(vP * 2.1);' } });
export function makeBolt(R, { len = 20, color = '#c8c6c0' } = {}) {
  const g = new THREE.Group(), m = scratch(color, 0.27), d = 0.49, add = (q, mt = m) => { const o = new THREE.Mesh(q, mt); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const y1 = -len * 0.42, y0 = -len; add(thread((k, y) => { const e = Math.min(1, (y - y0) / 0.9), f = Math.min(1, (y1 - y) / 0.7); return (R - d * (1 - k * f) - 0.35 * (1 - e)) * 1; }, y0, y1, 0, 2 * Math.PI)); const cap = new THREE.CircleGeometry(R - d - 0.1, 40); cap.rotateX(Math.PI / 2); add(cap).position.y = y0 + 0.02;
  const hr = R * 2.02, pf = [[R - d + 0.02, y1 - 0.02], [R - 0.05, y1 + 0.35], [R, y1 + 0.6], [R, -hr * 0.60], [R + 0.12, -hr * 0.55], [hr - 0.12, -0.50], [hr, -0.36], [hr, -0.12], [hr - 0.12, 0], [0.001, 0.02]].map((p) => new THREE.Vector2(...p)); const L = new THREE.LatheGeometry(pf, 72); const q = L.toNonIndexed(); q.computeVertexNormals(); L.computeVertexNormals(); add(L);
  const dk = new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.5, metalness: 0.6 }); for (const a of [0, Math.PI / 2]) { const b = new THREE.BoxGeometry(hr * 1.05, 0.10, R * 0.34); const o = add(b, dk); o.rotation.y = a + 0.4; o.position.y = 0.0; o.castShadow = false; } return g;
}
/** the nut, cut open along z = 0: its back half */
export function makeNut({ h = 9, y = -13, red }) {
  const g = new THREE.Group(), steel = scratch('#a9abad', 0.34), add = (q, mt) => { const o = new THREE.Mesh(q, mt); o.castShadow = o.receiveShadow = true; g.add(o); return o; }; const y0 = y - h / 2, y1 = y + h / 2, rn = (k) => R_OK - 0.49 * (1 - k) + 0.06, W = 5.0;
  steel.side = THREE.DoubleSide; add(thread(rn, y0, y1, Math.PI, 2 * Math.PI, 80, 12, -1), steel); for (const s of [1, -1]) { const th = s > 0 ? 0 : Math.PI, sh = new THREE.Shape(); sh.moveTo(s * W, y0); const n = Math.round(h / PITCH * 24); for (let i = 0; i <= n; i++) { const yy = y0 + h * i / n; sh.lineTo(s * rn(tri(phase(th === 0 ? 2 * Math.PI : th, yy))), yy); } sh.lineTo(s * W, y1); add(new THREE.ShapeGeometry(sh), red); }
  const box = new THREE.Shape(); box.moveTo(-W, 0); box.lineTo(-W, 5.6); box.lineTo(W, 5.6); box.lineTo(W, 0); const hole = new THREE.Path(); hole.moveTo(R_OK, 0.0); hole.absarc(0, 0, R_OK + 0.05, 0, Math.PI, false); hole.lineTo(-W + 0.01, 0); for (const yy of [y0, y1]) { const s2 = new THREE.Shape(); s2.moveTo(-W, 0); s2.lineTo(-W, 5.6); s2.lineTo(W, 5.6); s2.lineTo(W, 0); s2.lineTo(R_OK + 0.05, 0); s2.absarc(0, 0, R_OK + 0.05, 0, Math.PI, false); s2.lineTo(-W, 0); const q = new THREE.ShapeGeometry(s2, 30); q.rotateX(-Math.PI / 2); add(q, steel).position.y = yy; }
  for (const s of [1, -1]) { const p = new THREE.PlaneGeometry(5.6, h); p.rotateY(s * Math.PI / 2); add(p, steel).position.set(s * W, y, -2.8); } return g;
}

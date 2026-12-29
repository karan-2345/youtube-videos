// scenes/3d/lib/shape.js -- the film's solids in JavaScript: the same implicit function as tools/rattle.py and stone.js, and a way to turn the skin of one
// solid into the skin of another (every point is carried over in proportion, then pulled onto the new surface), so a base can swell, twist or grow in the shot.
import * as THREE from 'three';

const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * h * k / 6; };
export function field(S, KB, KT) {
  const c = Math.cos(S.skew), s = Math.sin(S.skew), { L, W, TOP, DOME, i1, i2, tp, x0 } = S;
  return (x, y, z) => { const u = c * x + s * y, v = -s * x + c * y, gu = u * i1, gv = v * i2, base = (.5 * (u * gu + v * gv) - z) / Math.sqrt(1 + gu * gu + gv * gv); const X = x + x0, Y = y / (1 + tp * X / L), ax = Math.max(Math.abs(X) / L, 1e-4), ay = Math.max(Math.abs(Y) / W, 1e-4);
    const q = Math.pow(ax, 2.2) + Math.pow(ay, 1.9) + 1e-9, gx = 2.2 * Math.pow(ax, 1.2) / L, gy = 1.9 * Math.pow(ay, .9) / W, r = Math.sqrt(q), side = (r - 1) * 2 * r / Math.sqrt(gx * gx + gy * gy + 1e-4); return smax(smax(side, z - TOP + DOME * (ax * ax + ay * ay), KT), base, KB); };
}
const bowl = (S, x, y) => { const c = Math.cos(S.skew), s = Math.sin(S.skew), u = c * x + s * y, v = -s * x + c * y; return .5 * (u * u * S.i1 + v * v * S.i2); };
/** P (Float32Array of points on solid A) -> points on solid B, written into out */
export function carry(P, A, B, KB, KT, out, it = 4) {
  const f = field(B, KB, KT), n = P.length / 3, e = .002, kx = B.L / A.L, kw = B.W / A.W;
  for (let i = 0; i < n; i++) {
    const x0 = P[3 * i], y0 = P[3 * i + 1], z0 = P[3 * i + 2], X = (x0 + A.x0) * kx; let x = X - B.x0, y = y0 / (1 + A.tp * (x0 + A.x0) / A.L) * kw * (1 + B.tp * X / B.L), a = Math.min(bowl(A, x0, y0), A.TOP * .9), b = Math.min(bowl(B, x, y), B.TOP * .9), z = b + (z0 - a) * (B.TOP - b) / (A.TOP - a);
    for (let k = 0; k < it; k++) { const v = f(x, y, z), gx = (f(x + e, y, z) - v) / e, gy = (f(x, y + e, z) - v) / e, gz = (f(x, y, z + e) - v) / e, m = v / Math.max(gx * gx + gy * gy + gz * gz, .05); x -= gx * m; y -= gy * m; z -= gz * m; if (Math.abs(v) < 2e-5) break; }
    out[3 * i] = x; out[3 * i + 1] = y; out[3 * i + 2] = z; }
  return out;
}
export const blend = (A, B, u) => { const o = {}; for (const k in A) o[k] = A[k] + (B[k] - A[k]) * u; return o; };
/** a geometry whose skin can be changed to any solid like the one it was made from */
export function skin(geo0, A, KB, KT) {
  const P = geo0.attributes.position.array, make = (S) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(carry(P, A, S, KB, KT, new Float32Array(P.length)), 3)); g.setIndex(geo0.index); return g; };
  return { make, set(g, S) { const key = JSON.stringify(S); if (g.userData.key === key) return; g.userData.key = key; carry(P, A, S, KB, KT, g.attributes.position.array, 3); g.attributes.position.needsUpdate = true; } };
}

// scenes/3d/lib/common.js -- small shared pieces: GLSL noise, a JS value noise that matches it in spirit, a PRNG,
// and helpers for patching three.js standard materials.
import * as THREE from 'three';

export const NOISE = `
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
  float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float vnoise3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    float a = mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y);
    float b = mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y);
    return mix(a, b, f.z); }
`;

export function mulberry(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// JS value noise (for geometry: dunes, grain shapes)
function hash2(x, y) {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function fbm(x, y, oct = 4) {
  let a = 0.5, s = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x, y); x = x * 2.03 + 17.1; y = y * 2.03 + 17.1; a *= 0.5; }
  return s;
}

/** Patch a standard material: add `head` to both shaders' common section and replace chunks. */
export function patch(mat, { uniforms = {}, vHead = '', fHead = '', vert = {}, frag = {} }) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${vHead}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${fHead}`);
    for (const [k, v] of Object.entries(vert)) sh.vertexShader = sh.vertexShader.replace(k, v);
    for (const [k, v] of Object.entries(frag)) sh.fragmentShader = sh.fragmentShader.replace(k, v);
    // a non-finite or absurd pixel (a rare shading singularity) becomes a plain highlight, not a black dot in a halo
    sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>',
      '#include <dithering_fragment>\n  if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(1.1, 1.05, 0.95);');
  };
  const key = 'patch' + (++patchId);
  mat.customProgramCacheKey = () => key;
  return mat;
}
let patchId = 0;

/** Bake a flat vertex colour into a geometry (so several parts can share one vertex-coloured material). */
export function tint(geo, hex) {
  const c = new THREE.Color(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

export const DEG = Math.PI / 180;

// ---------------------------------------------------------------- small helpers used by every part of the ink sticker film
export const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const cl = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, u) => a + (b - a) * u, lin = (t, a, b) => cl((t - a) / (b - a)), sm = (t, a, b) => { const u = cl((t - a) / (b - a)); return u * u * (3 - 2 * u); };
export const fadeWin = (t, a, b, f = .12) => Math.min(sm(t, a, a + f), 1 - sm(t, b - f, b)), decay = (t, t0, k) => (t < t0 ? 0 : Math.exp(-(t - t0) * k));
export const hsh = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
export const mesh = (g, m, cast = true, recv = true) => { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = recv; return q; };

/** a flat sheet with rounded corners, fine enough to bend: top, bottom and edge. uv runs over its bounding box */
export function sheet(w, h, r, z0, z1, { nx = 24, ny = 32, cx = 0, cy = 0, sides = true, bottom = true } = {}) {
  const ys = [], hw = (y) => { const d = Math.max(0, Math.abs(y) - (h / 2 - r)); return w / 2 - r + Math.sqrt(Math.max(0, r * r - d * d)); }; const nc = 9;
  for (let i = 0; i < nc; i++) ys.push(-h / 2 + r - r * Math.cos(i / nc * Math.PI / 2)); for (let i = 0; i <= ny; i++) ys.push(-h / 2 + r + (h - 2 * r) * i / ny); for (let i = nc - 1; i >= 0; i--) ys.push(h / 2 - r + r * Math.cos(i / nc * Math.PI / 2));
  const P = [], N = [], U = [], I = [], v = (x, y, z, a, b, c) => { P.push(x + cx, y + cy, z); N.push(a, b, c); U.push(x / w + .5, y / h + .5); return P.length / 3 - 1; }, m = ys.length;
  const face = (z, s) => { const o = P.length / 3; for (const y of ys) { const q = hw(y); for (let i = 0; i <= nx; i++) v(-q + 2 * q * i / nx, y, z, 0, 0, s); } for (let j = 0; j + 1 < m; j++) for (let i = 0; i < nx; i++) { const a = o + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; s > 0 ? I.push(a, b, d, a, d, c) : I.push(a, d, b, a, c, d); } };
  face(z1, 1); if (bottom) face(z0, -1);
  if (sides) { const L = []; for (let j = 0; j < m; j++) L.push([hw(ys[j]), ys[j]]); for (let i = 1; i < nx; i++) L.push([hw(ys[m - 1]) * (1 - 2 * i / nx), ys[m - 1]]); for (let j = m - 1; j >= 0; j--) L.push([-hw(ys[j]), ys[j]]); for (let i = 1; i < nx; i++) L.push([-hw(ys[0]) * (1 - 2 * i / nx), ys[0]]);
    const o = P.length / 3, n = L.length; for (let i = 0; i <= n; i++) { const a = L[(i - 1 + n) % n], b = L[(i + 1) % n], p = L[i % n]; let nx_ = b[1] - a[1], ny_ = a[0] - b[0]; const l = Math.sqrt(nx_ * nx_ + ny_ * ny_) || 1; v(p[0], p[1], z0, nx_ / l, ny_ / l, 0); v(p[0], p[1], z1, nx_ / l, ny_ / l, 0); }
    for (let i = 0; i < n; i++) { const a = o + 2 * i; I.push(a, a + 2, a + 3, a, a + 3, a + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}

/** a flat trace (copper, silver) along a 2D path: w wide, from z0 up to z1, with bevelled top edges. uv.x = length along it */
export function trace(P, w, z0, z1) {
  const n = P.length, Q = [[-.5, 0], [-.5, .55], [-.36, 1], [.36, 1], [.5, .55], [.5, 0]], pos = [], uv = [], I = []; let s = 0;
  for (let i = 0; i < n; i++) { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; let tx = b[0] - a[0], ty = b[1] - a[1]; const l = Math.sqrt(tx * tx + ty * ty) || 1; tx /= l; ty /= l; if (i) s += Math.sqrt((P[i][0] - P[i - 1][0]) ** 2 + (P[i][1] - P[i - 1][1]) ** 2);
    for (let k = 0; k < Q.length; k++) { pos.push(P[i][0] - ty * Q[k][0] * w, P[i][1] + tx * Q[k][0] * w, z0 + (z1 - z0) * Q[k][1]); uv.push(s, k / (Q.length - 1)); } }
  // its own vertices for every facet, so the bevel stays a crisp line of light
  const m = Q.length, pp = [], uu = [], nn = []; const A = V3(), B = V3(), C = V3();
  for (let k = 0; k + 1 < m; k++) { const o = pp.length / 3; for (let i = 0; i < n; i++) { const a = (i * m + k) * 3, b = a + 3, i2 = i + 1 < n ? i + 1 : i - 1; A.set(pos[a], pos[a + 1], pos[a + 2]); B.set(pos[b], pos[b + 1], pos[b + 2]).sub(A); C.set(pos[(i2 * m + k) * 3], pos[(i2 * m + k) * 3 + 1], pos[(i2 * m + k) * 3 + 2]).sub(A); if (i + 1 >= n) C.negate(); B.cross(C).normalize().negate(); for (const q of [a, b]) { pp.push(pos[q], pos[q + 1], pos[q + 2]); nn.push(B.x, B.y, B.z); uu.push(uv[q / 3 * 2], uv[q / 3 * 2 + 1]); } }
    for (let i = 0; i + 1 < n; i++) { const a = o + i * 2; I.push(a, a + 3, a + 1, a, a + 2, a + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uu, 2)); g.setIndex(I); g.userData.length = s; return g;
}

/** a rectangular spiral of `turns` turns wound inwards from the outline (hx, hy, corner r): [[x, y], ...] starting at the bottom */
export function spiral(hx, hy, r, turns, pitch, { gap = .22, start = 0 } = {}) {
  const P = []; const ring = (d) => { const a = hx - d, b = hy - d, q = Math.max(.02, r - d), L = [[gap, -b]]; const arc = (x, y, t0) => { for (let i = 0; i <= 10; i++) { const t = t0 + i / 10 * Math.PI / 2; L.push([x + q * Math.cos(t), y + q * Math.sin(t)]); } }, line = (p, n) => { const s = L[L.length - 1]; for (let i = 1; i < n; i++) L.push([mix(s[0], p[0], i / n), mix(s[1], p[1], i / n)]); };
    line([a - q, -b], 12); arc(a - q, -b + q, -Math.PI / 2); line([a, b - q], 26); arc(a - q, b - q, 0); line([-a + q, b], 18); arc(-a + q, b - q, Math.PI / 2); line([-a, -b + q], 26); arc(-a + q, -b + q, Math.PI); line([-gap, -b], 12); L.push([-gap, -b]); return L; };
  for (let k = 0; k < turns; k++) P.push(...ring(start + k * pitch)); return P;
}

/** strands: curves of points drawn as ribbons that always face the camera and are shaded as round threads (chains) or as light (field lines) */
export function strands(count, pts, { mat }) {
  const n = count * pts, P = new Float32Array(n * 6), A = new Float32Array(n * 6), B = new Float32Array(n * 6), S = new Float32Array(n * 2 * 4), I = new Uint32Array(count * (pts - 1) * 6); let q = 0;
  for (let c = 0; c < count; c++) for (let i = 0; i < pts; i++) { const v = (c * pts + i) * 2; for (let s = 0; s < 2; s++) { S.set([s ? 1 : -1, i / (pts - 1), hsh(c, 5), c], (v + s) * 4); } if (i + 1 < pts) { I[q++] = v; I[q++] = v + 1; I[q++] = v + 3; I[q++] = v; I[q++] = v + 3; I[q++] = v + 2; } }
  const g = new THREE.BufferGeometry(), at = (k, a, m) => { const b = new THREE.BufferAttribute(a, m); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, b); return b; }, aP = at('position', P, 3), aA = at('aA', A, 3), aB = at('aB', B, 3); at('aS', S, 4); g.setIndex(new THREE.BufferAttribute(I, 1));
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = m.receiveShadow = false;
  return { mesh: m, /** F: Float32Array of count * pts * 3 */ set(F) { for (let c = 0; c < count; c++) for (let i = 0; i < pts; i++) { const o = (c * pts + i) * 3, a = (c * pts + Math.max(0, i - 1)) * 3, b = (c * pts + Math.min(pts - 1, i + 1)) * 3, v = (c * pts + i) * 6; for (let k = 0; k < 3; k++) { P[v + k] = P[v + 3 + k] = F[o + k]; A[v + k] = A[v + 3 + k] = F[a + k]; B[v + k] = B[v + 3 + k] = F[b + k]; } } aP.needsUpdate = aA.needsUpdate = aB.needsUpdate = true; } };
}
export const STRAND_VERT = `attribute vec3 aA, aB; attribute vec4 aS; uniform float uW, uPx; varying vec4 vS; varying vec3 vSide, vTo; varying float vFw;
  void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vec3 a = (modelViewMatrix * vec4(aA, 1.)).xyz, b = (modelViewMatrix * vec4(aB, 1.)).xyz; vec3 T = normalize(b - a + 1e-7), E = normalize(-mv.xyz); vec3 sd = normalize(cross(T, E) + 1e-6); float px = -mv.z * uPx; float w = max(uW, px * .62); vFw = uW / w; mv.xyz += sd * aS.x * w; vS = aS; vSide = sd; vTo = normalize(cross(sd, T)); if (dot(vTo, E) < 0.) vTo = -vTo; gl_Position = projectionMatrix * mv; }`;

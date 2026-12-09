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

// ---------------------------------------------------------------- additions for the termite Short
/** GLSL: bump-map a normal from a scalar height with screen-space derivatives (three.js perturbNormalArb). */
export const BUMP = `
  vec3 bumpN(vec3 surfPos, vec3 surfNorm, float hgt, float scale){
    vec3 sx = dFdx(surfPos), sy = dFdy(surfPos);
    vec3 r1 = cross(sy, surfNorm), r2 = cross(surfNorm, sx);
    float det = dot(sx, r1);
    vec2 dh = vec2(dFdx(hgt), dFdy(hgt)) * scale;
    vec3 g = sign(det) * (dh.x * r1 + dh.y * r2);
    return normalize(abs(det) * surfNorm - g);
  }
  // 2D cellular noise: x = distance to the nearest cell point, y = the cell's random id
  vec2 cell2(vec2 p){
    vec2 i = floor(p), f = fract(p); float d = 8.; float id = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
      vec2 g = vec2(float(x), float(y)); vec2 o = vec2(h21(i + g), h21(i + g + 17.3));
      vec2 r = g + o - f; float dd = dot(r, r);
      if (dd < d){ d = dd; id = h21(i + g + 41.7); }
    }
    return vec2(sqrt(d), id);
  }
`;

/** A tube along points with a radius per point (rings of `seg` vertices, capped). Returns a BufferGeometry. */
export function tube(points, radii, seg = 8, caps = true) {
  const pos = [], nrm = [], idx = [];
  const n = points.length;
  const T = [], N = [], B = [];
  for (let i = 0; i < n; i++) {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
    T.push(b.clone().sub(a).normalize());
  }
  // parallel transport frames
  let up = Math.abs(T[0].y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  let nn = new THREE.Vector3().crossVectors(T[0], up).normalize();
  for (let i = 0; i < n; i++) {
    if (i > 0) { const bb = new THREE.Vector3().crossVectors(T[i], nn); nn = bb.cross(T[i]).normalize(); }
    N.push(nn.clone()); B.push(new THREE.Vector3().crossVectors(T[i], nn).normalize());
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) {
    const a = k / seg * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
    const d = N[i].clone().multiplyScalar(c).addScaledVector(B[i], s);
    pos.push(points[i].x + d.x * radii[i], points[i].y + d.y * radii[i], points[i].z + d.z * radii[i]);
    nrm.push(d.x, d.y, d.z);
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) {
    const a = i * seg + k, b = i * seg + (k + 1) % seg, c = (i + 1) * seg + k, d = (i + 1) * seg + (k + 1) % seg;
    idx.push(a, c, b, b, c, d);
  }
  if (caps) {
    for (const [i, sgn] of [[0, -1], [n - 1, 1]]) {
      const ci = pos.length / 3; pos.push(points[i].x + T[i].x * radii[i] * 0.5 * sgn, points[i].y + T[i].y * radii[i] * 0.5 * sgn, points[i].z + T[i].z * radii[i] * 0.5 * sgn);
      nrm.push(T[i].x * sgn, T[i].y * sgn, T[i].z * sgn);
      for (let k = 0; k < seg; k++) {
        const a = i * seg + k, b = i * seg + (k + 1) % seg;
        if (sgn < 0) idx.push(ci, a, b); else idx.push(ci, b, a);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setIndex(idx);
  return g;
}

/** Add constant per-vertex float attributes (name -> value or [values]) to a geometry. */
export function stamp(geo, attrs) {
  const n = geo.attributes.position.count;
  for (const [k, v] of Object.entries(attrs)) {
    const sz = Array.isArray(v) ? v.length : 1, a = new Float32Array(n * sz);
    for (let i = 0; i < n; i++) for (let j = 0; j < sz; j++) a[i * sz + j] = Array.isArray(v) ? v[j] : v;
    geo.setAttribute(k, new THREE.BufferAttribute(a, sz));
  }
  return geo;
}

/** Merge non-indexed or indexed geometries that share the same attribute names. */
export function merge(geos) {
  const names = Object.keys(geos[0].attributes);
  const out = new THREE.BufferGeometry();
  let total = 0; for (const g of geos) total += g.attributes.position.count;
  for (const nm of names) {
    const sz = geos[0].attributes[nm].itemSize, a = new Float32Array(total * sz);
    let o = 0; for (const g of geos) { a.set(g.attributes[nm].array, o); o += g.attributes[nm].count * sz; }
    out.setAttribute(nm, new THREE.BufferAttribute(a, sz));
  }
  const idx = []; let base = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    if (g.index) for (const i of g.index.array) idx.push(i + base); else for (let i = 0; i < n; i++) idx.push(i + base);
    base += n;
  }
  out.setIndex(idx);
  return out;
}

export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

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

// ---------------------------------------------------------------- canvas textures
export function canvasTex(w, h, draw, { srgb = true, repeat = false, aniso = 8 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.needsUpdate = true;
  t.userData = { canvas: c, ctx: g };
  return t;
}

/** Brushed-metal roughness map (fine streaks along x). */
export function brushedTex(seed = 1, w = 512, h = 512) {
  const r = mulberry(seed);
  return canvasTex(w, h, (g) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const y = r() * h, x = r() * w, len = 60 + r() * 300, v = 100 + r() * 70;
      g.strokeStyle = `rgba(${v},${v},${v},${0.18 + r() * 0.3})`; g.lineWidth = 0.6 + r() * 1.2;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + len, y + (r() - 0.5) * 1.5); g.stroke();
    }
  }, { srgb: false, repeat: true });
}

export function roundRectShape(x0, y0, x1, y1, r) {
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0); s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1); s.lineTo(x0 + r, y1);
  s.quadraticCurveTo(x0, y1, x0, y1 - r); s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}
export function circlePath(cx, cy, r, n = 64, cw = true) {
  const p = new THREE.Path();
  for (let i = 0; i <= n; i++) {
    const a = (cw ? -1 : 1) * i / n * Math.PI * 2;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) p.moveTo(x, y); else p.lineTo(x, y);
  }
  return p;
}

// ---------------------------------------------------------------- 3D text from a canvas (marching squares -> shapes)
// No font files needed: the text is drawn with the page's own fonts, traced, simplified, and extruded.
export function textShapes(text, { font = '800 200px Inter', height = 1, res = 4 } = {}) {
  const c = document.createElement('canvas');
  const g0 = c.getContext('2d'); g0.font = font;
  const m = g0.measureText(text);
  const pad = 24;
  const asc = m.actualBoundingBoxAscent, desc = m.actualBoundingBoxDescent;
  c.width = Math.ceil(m.width + pad * 2); c.height = Math.ceil(asc + desc + pad * 2);
  const g = c.getContext('2d'); g.font = font; g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  g.fillText(text, pad, pad + asc);
  const img = g.getImageData(0, 0, c.width, c.height).data;
  const W = Math.ceil(c.width / res) + 1, H = Math.ceil(c.height / res) + 1;
  const val = new Float32Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let s = 0, n = 0;
    for (let dy = 0; dy < res; dy++) for (let dx = 0; dx < res; dx++) {
      const h0 = Math.floor(res / 2), X = x * res + dx - h0, Y = y * res + dy - h0;   // whole pixels (an odd res once wrapped the word round)
      if (X < 0 || Y < 0 || X >= c.width || Y >= c.height) { n++; continue; }
      s += img[(Y * c.width + X) * 4 + 3] / 255; n++;
    }
    val[y * W + x] = s / n;
  }
  // marching squares: segments between edge midpoints (interpolated at 0.5)
  const segs = [];
  const P = (x, y) => val[y * W + x];
  const lerpPt = (x0, y0, x1, y1) => { const a = P(x0, y0), b = P(x1, y1); const u = (0.5 - a) / (b - a); return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u]; };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const a = P(x, y) > 0.5, b = P(x + 1, y) > 0.5, cc = P(x + 1, y + 1) > 0.5, d = P(x, y + 1) > 0.5;
    const idx = (a ? 8 : 0) | (b ? 4 : 0) | (cc ? 2 : 0) | (d ? 1 : 0);
    if (idx === 0 || idx === 15) continue;
    const T = () => lerpPt(x, y, x + 1, y), R = () => lerpPt(x + 1, y, x + 1, y + 1), B = () => lerpPt(x, y + 1, x + 1, y + 1), L = () => lerpPt(x, y, x, y + 1);
    const table = { 1: [[L, B]], 2: [[B, R]], 3: [[L, R]], 4: [[T, R]], 5: [[L, T], [B, R]], 6: [[T, B]], 7: [[L, T]], 8: [[L, T]], 9: [[T, B]], 10: [[L, B], [T, R]], 11: [[T, R]], 12: [[L, R]], 13: [[B, R]], 14: [[L, B]] };
    for (const [p, q] of table[idx]) segs.push([p(), q()]);
  }
  // link segments into loops
  const key = (p) => `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`;
  const adj = new Map();
  segs.forEach((s, i) => { for (const e of [0, 1]) { const k = key(s[e]); if (!adj.has(k)) adj.set(k, []); adj.get(k).push(i); } });
  const used = new Uint8Array(segs.length), loops = [];
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const loop = [segs[i][0], segs[i][1]];
    for (let guard = 0; guard < 100000; guard++) {
      const k = key(loop[loop.length - 1]);
      const nxt = (adj.get(k) || []).find((j) => !used[j]);
      if (nxt === undefined) break;
      used[nxt] = 1;
      const s = segs[nxt];
      loop.push(key(s[0]) === k ? s[1] : s[0]);
    }
    if (loop.length > 6) loops.push(loop);
  }
  // simplify (Douglas-Peucker), scale: canvas px -> units (cap height = height)
  const dp = (pts, eps) => {
    if (pts.length < 3) return pts;
    let dmax = 0, idx = 0; const [a, b] = [pts[0], pts[pts.length - 1]];
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy) || 1e-9;
    for (let i = 1; i < pts.length - 1; i++) { const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / L; if (d > dmax) { dmax = d; idx = i; } }
    if (dmax > eps) return dp(pts.slice(0, idx + 1), eps).slice(0, -1).concat(dp(pts.slice(idx), eps));
    return [a, b];
  };
  const sc = height / (asc / res), ox = (c.width / res) / 2, oy = (pad + asc) / res;
  const polys = loops.map((l) => {
    const half = Math.floor(l.length / 2);
    const s = dp(l.slice(0, half + 1), 0.25).slice(0, -1).concat(dp(l.slice(half), 0.25).slice(0, -1));
    return s.map(([x, y]) => new THREE.Vector2((x - ox) * sc, (oy - y) * sc));
  }).filter((p) => p.length >= 3);
  const area = (p) => { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; a += p[i].x * q.y - q.x * p[i].y; } return a / 2; };
  const inside = (pt, poly) => { let c2 = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > pt.y) !== (b.y > pt.y) && pt.x < (b.x - a.x) * (pt.y - a.y) / (b.y - a.y) + a.x) c2 = !c2; } return c2; };
  // outer loops: not inside any other loop an odd number of times
  const depth = polys.map((p, i) => polys.reduce((n, q, j) => n + (i !== j && inside(p[0], q) ? 1 : 0), 0));
  const shapes = [];
  polys.forEach((p, i) => { if (depth[i] % 2 === 0) { const pts = area(p) < 0 ? p.slice().reverse() : p; const s = new THREE.Shape(pts); s.userData = { poly: p }; shapes.push(s); } });
  polys.forEach((p, i) => {
    if (depth[i] % 2 === 1) {
      const host = shapes.find((s) => inside(p[0], s.userData.poly));
      if (host) host.holes.push(new THREE.Path(area(p) > 0 ? p.slice().reverse() : p));
    }
  });
  return { shapes, width: m.width * sc / res };
}

export function textMesh(text, mat, { font = '800 220px Inter', height = 1, depth = 0.25, bevel = 0.03, res = 3 } = {}) {
  const { shapes, width } = textShapes(text, { font, height, res });
  const geo = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 4 });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.width = width;
  return mesh;
}

// ---------------------------------------------------------------- a studio environment for reflections
export function studioEnv(renderer, { key = '#FFFFFF', left = '#3FD8FF', right = '#FF4FA0', top = 3.0, side = 2.2, floor = '#0A0C12' } = {}) {
  const s = new THREE.Scene();
  s.background = new THREE.Color('#05060A');
  const box = new THREE.Mesh(new THREE.BoxGeometry(40, 20, 40), new THREE.MeshBasicMaterial({ color: '#07080C', side: THREE.BackSide }));
  s.add(box);
  const em = (c, k) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide });
  const soft = new THREE.Mesh(new THREE.PlaneGeometry(14, 8), em(key, top)); soft.position.set(0, 9.5, 0); soft.rotation.x = Math.PI / 2; s.add(soft);
  const l = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 12), em(left, side)); l.position.set(-12, 3, 4); l.rotation.y = Math.PI / 2.4; s.add(l);
  const r2 = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 12), em(right, side)); r2.position.set(12, 3, 4); r2.rotation.y = -Math.PI / 2.4; s.add(r2);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(26, 5), em('#7A4BFF', 0.5)); back.position.set(0, 2, -18); s.add(back);
  const rim = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.6), em(key, 1.6)); rim.position.set(0, 6, 18); rim.rotation.y = Math.PI; s.add(rim);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: floor })); fl.rotation.x = -Math.PI / 2; fl.position.y = -9.5; s.add(fl);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return tex;
}

export const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

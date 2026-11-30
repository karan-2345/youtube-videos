// scenes/3d/lib/statue.js -- the Statue of Liberty as a cut-away model (metres, origin at her feet on the pedestal,
// y up, she faces +z, her right hand (the torch) is at -x).
//   statueSDF(x, y, z)   her shape as one signed distance field: robe with folds, toga, arms, torch, tablet, head,
//                        crown with seven rays (a stylised model, not a scan)
//   buildStatue(P, env)  the copper skin (surface nets of the field, baked crevice shading), Eiffel's iron pylon with
//                        the arm truss, the armature of thin bars that follows the skin (rings and verticals found by
//                        marching rays out to the skin), the strap points, the gilded flame, and a 3D texture of the
//                        field (for the sand that fills her in the first plan).
// All statue materials share one uniform block U: the cut (a plane through her and a wipe height), the sway bend,
// the slump, the build-up of the frame, rust and the stainless replacement.
import * as THREE from 'three';
import { surfaceNets } from './sdf.js';
import { NOISE } from './common.js';

// ---------------------------------------------------------------- distance primitives (no Math.hypot: hot loop)
const sq = (v) => v * v;
function ell(x, y, z, cx, cy, cz, rx, ry, rz) {
  const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
  const k0 = Math.sqrt(px * px + py * py + pz * pz);
  const k1 = Math.sqrt(px * px / (rx * rx) + py * py / (ry * ry) + pz * pz / (rz * rz));
  return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
}
function cone(x, y, z, a, b, ra, rb) {          // round cone (iq)
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  const pax = x - a[0], pay = y - a[1], paz = z - a[2];
  const yv = pax * bax + pay * bay + paz * baz, z0 = yv - l2;
  const xx = pax * l2 - bax * yv, xy = pay * l2 - bay * yv, xz = paz * l2 - baz * yv;
  const x2 = xx * xx + xy * xy + xz * xz, y2 = yv * yv * l2, z2 = z0 * z0 * l2;
  const k = Math.sign(rr) * rr * rr * x2;
  if (Math.sign(z0) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
  if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
  return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - ra;
}
function smin(a, b, k) { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; }
function smax(a, b, k) { return -smin(-a, -b, k); }
const lerpK = (keys, y) => {
  if (y <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) if (y <= keys[i][0]) {
    const [y0, v0] = keys[i - 1], [y1, v1] = keys[i]; let u = (y - y0) / (y1 - y0); u = u * u * (3 - 2 * u); return v0 + (v1 - v0) * u;
  }
  return keys[keys.length - 1][1];
};

// ---------------------------------------------------------------- her proportions
export const S = {
  top: 46.0,                                      // torch tip (151 ft 1 in)
  head: [0, 31.3, 0.35],
  rShoulder: [-3.2, 26.0, 0.1], rElbow: [-4.25, 31.6, 0.55], rWrist: [-4.6, 37.3, 0.95], rHand: [-4.62, 38.2, 1.0],
  torchCup: [-4.72, 42.1, 1.05], flameBase: [-4.72, 42.25, 1.05],
  lShoulder: [3.2, 25.6, 0.0], lElbow: [4.15, 20.4, 0.9], lWrist: [3.2, 22.6, 2.5],
};
const RX = [[0, 4.75], [4, 4.45], [9, 4.05], [14, 3.7], [17, 3.6], [20.5, 3.85], [23.5, 3.95], [26.5, 3.4]];
const RZ = [[0, 4.15], [4, 3.7], [9, 3.15], [14, 2.75], [17, 2.6], [20.5, 2.8], [23.5, 2.85], [26.5, 2.2]];

// the tablet's frame: yaw -22 deg, lean 12 deg
const TAB = (() => {
  const m = new THREE.Matrix4().makeRotationY(-22 * Math.PI / 180).multiply(new THREE.Matrix4().makeRotationZ(12 * Math.PI / 180));
  const inv = m.clone().invert().elements;
  return { c: [4.6, 24.0, 1.55], inv, b: [0.3, 3.6, 2.05] };
})();
function tablet(x, y, z) {
  const e = TAB.inv, px = x - TAB.c[0], py = y - TAB.c[1], pz = z - TAB.c[2];
  const lx = e[0] * px + e[4] * py + e[8] * pz, ly = e[1] * px + e[5] * py + e[9] * pz, lz = e[2] * px + e[6] * py + e[10] * pz;
  const r = 0.08;
  const qx = Math.abs(lx) - TAB.b[0] + r, qy = Math.abs(ly) - TAB.b[1] + r, qz = Math.abs(lz) - TAB.b[2] + r;
  const o = Math.sqrt(sq(Math.max(qx, 0)) + sq(Math.max(qy, 0)) + sq(Math.max(qz, 0)));
  // a raised border on the face (+x side) and the date lines would be the inscription: a shallow frame only
  return o + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - r;
}
const RAYS = Array.from({ length: 7 }, (_, i) => {
  const a = (-78 + i * 26) * Math.PI / 180;      // round the front of the head
  const ox = Math.sin(a), oz = Math.cos(a);
  const b = [S.head[0] + ox * 2.35, 33.35, S.head[2] + oz * 2.45];
  const up = 0.62 + 0.12 * Math.cos(a * 1.4);    // the middle rays rise more steeply
  const L = 2.9;
  return { a: b, b: [b[0] + ox * L * Math.cos(up), b[1] + L * Math.sin(up), b[2] + oz * L * Math.cos(up)] };
});

/** Her shape: negative inside. */
export function statueSDF(x, y, z) {
  // ---- robe: a lofted ellipse with folds
  const yy = Math.min(Math.max(y, 0), 26.5);
  const rx = lerpK(RX, yy), rz = lerpK(RZ, yy);
  const th = Math.atan2(x, z);
  const e = Math.sqrt(sq(x / rx) + sq(z / rz));
  const skirt = 1 - smooth01((y - 9) / 9);
  const fold = (0.5 * skirt + 0.12) * (0.55 * Math.sin(9 * th + 0.17 * y + 0.9 * Math.sin(0.31 * y + th)) + 0.3 * Math.sin(17 * th - 0.11 * y + 1.3) + 0.15 * Math.sin(29 * th + 0.5 * y))
    + (1 - skirt) * 0.14 * Math.sin(5 * th + 0.85 * y + 1.0) * smooth01((y - 14) / 4);
  let d = (e - 1) * Math.min(rx, rz) * 0.92 - fold * Math.max(0, 1 - Math.abs(e - 1) * 1.5);
  d = smax(d, -y, 0.25);
  d = smax(d, y - 26.4, 0.6);
  // shoulders, the toga band over her left shoulder, the bust
  if (y > 17) {
    d = smin(d, cone(x, y, z, [-3.1, 25.4, 0.1], [3.1, 25.2, 0.0], 1.55, 1.5), 1.0);
    d = smin(d, cone(x, y, z, [2.9, 26.4, 0.9], [-2.8, 16.2, 2.6], 0.85, 0.7), 1.1);
    d = smin(d, cone(x, y, z, [3.2, 26.0, -0.6], [-1.5, 12.0, -2.9], 0.9, 0.8), 1.2);
    d = smin(d, ell(x, y, z, -1.5, 22.5, 2.0, 1.3, 1.1, 0.8), 0.9);
    d = smin(d, ell(x, y, z, 1.5, 22.5, 2.0, 1.3, 1.1, 0.8), 0.9);
  }
  // her left foot under the hem
  if (y < 2.5 && z > 2) d = smin(d, ell(x, y, z, 1.35, 0.35, 4.25, 0.62, 0.42, 1.0), 0.25);
  // ---- head, neck, hair
  if (y > 26) {
    const hx = S.head[0], hy = S.head[1], hz = S.head[2];
    let h = ell(x, y, z, hx, hy, hz, 1.95, 2.6, 2.15);
    h = smin(h, ell(x, y, z, 0, 30.95, 2.42, 0.3, 0.72, 0.45), 0.35);          // nose
    h = smin(h, ell(x, y, z, 0, 31.85, 2.05, 1.35, 0.32, 0.5), 0.4);           // brow
    h = smin(h, ell(x, y, z, 0, 29.25, 1.85, 0.75, 0.55, 0.6), 0.5);           // chin
    h = smax(h, -ell(x, y, z, -0.68, 31.45, 2.4, 0.42, 0.24, 0.3), 0.18);       // eyes
    h = smax(h, -ell(x, y, z, 0.68, 31.45, 2.4, 0.42, 0.24, 0.3), 0.18);
    h = smax(h, -ell(x, y, z, 0, 29.95, 2.32, 0.42, 0.08, 0.25), 0.1);          // the line of the lips
    const hair = ell(x, y, z, 0, 32.15, -0.15, 2.12, 1.95, 2.35) - 0.06 * Math.sin(th * 14 + y * 3.0);
    h = smin(h, hair, 0.35);
    h = smin(h, ell(x, y, z, 0, 31.2, -2.05, 1.15, 1.05, 0.9), 0.5);            // bun
    h = smin(h, cone(x, y, z, [0, 26.6, 0.1], [0, 29.4, 0.55], 1.3, 1.15), 0.7); // neck
    d = smin(d, h, 0.9);
    // ---- crown: a band and seven rays
    if (y > 31.5) {
      const qx = x / 2.3, qz = (z - hz) / 2.5;
      const q = (Math.sqrt(qx * qx + qz * qz) - 1) * 2.35;
      const dy = Math.max(Math.abs(y - 33.05) - 0.38, 0);
      let c = Math.sqrt(q * q + dy * dy) - 0.27;
      for (const r of RAYS) c = Math.min(c, cone(x, y, z, r.a, r.b, 0.36, 0.05));
      d = smin(d, c, 0.12);
    }
  }
  // ---- right arm, the torch
  if (x < -1 && y > 22) {
    let a = cone(x, y, z, S.rShoulder, S.rElbow, 1.25, 1.05);
    a = smin(a, cone(x, y, z, S.rElbow, S.rWrist, 1.02, 0.72), 0.5);
    a = smin(a, ell(x, y, z, -3.75, 27.4, -0.25, 1.55, 2.5, 1.55), 1.0);          // the sleeve hanging from the arm
    a = smin(a, ell(x, y, z, -4.3, 31.2, 0.4, 1.3, 1.5, 1.25), 0.6);              // gathered at the elbow
    a = smin(a, ell(x, y, z, S.rHand[0], S.rHand[1], S.rHand[2], 0.85, 1.05, 0.8), 0.4);
    if (y > 37) {
      let tc = cone(x, y, z, [-4.62, 37.9, 1.0], [-4.7, 40.6, 1.05], 0.4, 0.46);
      tc = smin(tc, cone(x, y, z, [-4.7, 40.4, 1.05], [-4.72, 41.95, 1.05], 0.55, 1.42), 0.35);
      const rq = Math.sqrt(sq(x + 4.72) + sq(z - 1.05)) - 1.45, ry = y - 42.0;
      tc = smin(tc, Math.sqrt(rq * rq + ry * ry) - 0.16, 0.1);
      tc = smax(tc, y - 42.15, 0.08);
      a = smin(a, tc, 0.3);
    }
    d = smin(d, a, 0.8);
  }
  // ---- left arm, the tablet
  if (x > 1 && y > 17 && y < 29) {
    let a = cone(x, y, z, S.lShoulder, S.lElbow, 1.15, 0.95);
    a = smin(a, cone(x, y, z, S.lElbow, S.lWrist, 0.92, 0.7), 0.45);
    a = smin(a, ell(x, y, z, 3.5, 22.6, -0.35, 1.3, 2.9, 1.35), 0.9);            // sleeve under the arm
    a = smin(a, ell(x, y, z, 2.95, 23.0, 2.85, 0.75, 0.8, 0.65), 0.35);          // hand
    a = smin(a, tablet(x, y, z), 0.15);
    d = smin(d, a, 0.7);
  }
  return d;
}
function smooth01(u) { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); }

/** The flame (gilded): a teardrop with a twist. */
export function flameSDF(x, y, z) {
  const c = S.flameBase, h = (y - c[1]) / 3.6;
  const tw = 0.25 * Math.sin(h * 5.0 + Math.atan2(x - c[0], z - c[2]) * 2);
  let d = cone(x, y, z, [c[0], c[1] + 0.6, c[2]], [c[0] + 0.25, c[1] + 3.7, c[2] - 0.1], 1.2, 0.05);
  d = smin(d, cone(x, y, z, [c[0] + 0.3, c[1] + 0.9, c[2] + 0.3], [c[0] - 0.55, c[1] + 2.6, c[2] + 0.35], 0.6, 0.04), 0.4);
  d = smin(d, cone(x, y, z, [c[0] - 0.3, c[1] + 0.8, c[2] - 0.3], [c[0] + 0.75, c[1] + 2.3, c[2] - 0.35], 0.55, 0.04), 0.4);
  d -= 0.16 * Math.sin(Math.atan2(x - c[0], z - c[2]) * 4 + h * 7) * Math.max(0, 1 - h) + tw * 0.15;
  return Math.max(d, c[1] - y);
}

// ---------------------------------------------------------------- shared GLSL
export const STATUE_GLSL = `
  uniform vec3 uCutN; uniform float uCutC, uWipe, uCutOn, uSlump, uStT, uEdge, uWinW, uWinTop;
  uniform vec2 uSway;
  vec3 bendStatue(vec3 p){
    float h = max(p.y, 0.) / 46.;
    p.xz += uSway * h * h;
    return p;
  }
  // the cut: a window in the side facing the camera (through her middle), from uWipe up to uWinTop
  float winW(float y){ return uWinW * (0.85 + 0.15 * smoothstep(0., 12., y)) * (1. - 0.45 * smoothstep(uWinTop - 3., uWinTop, y)); }
  bool statueCut(vec3 p, float off){
    if (uCutOn < 0.5) return false;
    vec3 tg = normalize(cross(vec3(0., 1., 0.), uCutN));
    return dot(p, uCutN) > uCutC + off && p.y > uWipe && p.y < uWinTop && abs(dot(p, tg)) < winW(p.y) - off; }
  // 0 far from the cut's edges, 1 on them
  float cutEdge(vec3 p, float w){
    if (uCutOn < 0.5) return 0.;
    // distance (inside the kept skin) to the window's border
    vec3 tg = normalize(cross(vec3(0., 1., 0.), uCutN));
    float s = dot(p, uCutN) - uCutC;
    if (s < 0.) return 0.;
    float dx = abs(dot(p, tg)) - winW(p.y);
    float dy = max(uWipe - p.y, p.y - uWinTop);
    float d = max(dx, dy);
    return smoothstep(w, 0., d) * step(-0.001, d);
  }`;

export function statueUniforms() {
  return {
    uCutN: { value: new THREE.Vector3(0, 0, 1) }, uCutC: { value: 0 }, uWipe: { value: -10 }, uCutOn: { value: 0 }, uWinW: { value: 2.7 }, uWinTop: { value: 28.5 },
    uSlump: { value: 0 }, uStT: { value: 0 }, uSway: { value: new THREE.Vector2() }, uEdge: { value: 1 },
    uSeam: { value: 0 }, uNew: { value: 0 }, uFlash: { value: 0 },
    uGrow: { value: 99 }, uPylon: { value: 99 }, uRust: { value: 0 }, uSteel: { value: 0 }, uFrameOp: { value: 1 },
    uDots: { value: 0 }, uField: { value: null }, uFieldO: { value: new THREE.Vector3() }, uFieldS: { value: new THREE.Vector3() },
    uSand: { value: -5 }, uSandOn: { value: 0 }, uOrigin: { value: new THREE.Vector3() }, uPx: { value: 1000 },
  };
}

let pid = 0;
/** Patch a standard material with the statue's shared uniforms: bend in the vertex shader, cut in the fragment. */
function statuePatch(mat, U, { vert = '', vHead = '', fHead = '', frag = {}, cutOff = 0, cut = true, slump = false } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${STATUE_GLSL}\nvarying vec3 vObj;\n${vHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vObj = transformed;
        ${slump ? `{ float s = uSlump, h = clamp(transformed.y / 43., 0., 1.);
          float cr = sin(transformed.y * 1.3 + transformed.x * 1.9) * sin(transformed.z * 1.7 - transformed.y * 0.7);
          transformed.y *= 1. - s * (0.36 + 0.22 * h);
          transformed.xz *= 1. + s * 0.55 * (1. - h) * (1. - h);
          transformed += objectNormal * cr * 0.55 * s;
          transformed.x += -5.5 * s * h * h; }` : ''}
        ${vert}
        transformed = bendStatue(transformed);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\n${STATUE_GLSL}\nvarying vec3 vObj;\n${fHead}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${cut ? `if (statueCut(vObj, ${cutOff.toFixed(3)})) discard;` : ''}`);
    for (const [k, v] of Object.entries(frag)) sh.fragmentShader = sh.fragmentShader.replace(k, v);
  };
  const key = 'statue' + (++pid);
  mat.customProgramCacheKey = () => key;
  return mat;
}

// ---------------------------------------------------------------- geometry helpers: bars as boxes along polylines
class Bars {
  constructor() { this.p = []; this.n = []; this.g = []; this.o = []; this.i = []; }
  /** a box beam from a to b, w x t section; side = a unit vector for the width; grow, order per vertex */
  beam(a, b, w, t, side, grow = 0, order = 0) {
    const ax = new THREE.Vector3().subVectors(b, a); const L = ax.length(); if (L < 1e-4) return;
    ax.divideScalar(L);
    const s = side.clone().addScaledVector(ax, -side.dot(ax)); if (s.lengthSq() < 1e-6) s.set(ax.y, -ax.x, 0.3);
    s.normalize(); const u = new THREE.Vector3().crossVectors(ax, s).normalize();
    const hw = w / 2, ht = t / 2;
    const corners = [[-hw, -ht], [hw, -ht], [hw, ht], [-hw, ht]];
    const faces = [[0, 1, s.clone().negate().cross(ax).negate()], [1, 2, s], [2, 3, u], [3, 0, s.clone().negate()]];
    // four side faces with flat normals (u direction faces: -u for 0-1, +s for 1-2, +u for 2-3, -s for 3-0)
    const nrm = [u.clone().negate(), s.clone(), u.clone(), s.clone().negate()];
    for (let f = 0; f < 4; f++) {
      const c0 = corners[f], c1 = corners[(f + 1) % 4], base = this.p.length / 3;
      for (const [end, c] of [[a, c0], [a, c1], [b, c1], [b, c0]]) {
        const v = end.clone().addScaledVector(s, c[0]).addScaledVector(u, c[1]);
        this.p.push(v.x, v.y, v.z); this.n.push(nrm[f].x, nrm[f].y, nrm[f].z); this.g.push(grow); this.o.push(order);
      }
      this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    void faces;
  }
  polyline(pts, w, t, sides, closed, grow, order) {
    const n = pts.length, m = closed ? n : n - 1;
    for (let k = 0; k < m; k++) {
      const a = pts[k], b = pts[(k + 1) % n];
      // extend a little so the segments overlap at the joints
      const d = new THREE.Vector3().subVectors(b, a).normalize().multiplyScalar(t * 0.5);
      this.beam(a.clone().sub(d), b.clone().add(d), w, t, sides[k], typeof grow === 'function' ? grow(k) : grow, typeof order === 'function' ? order(k) : order);
    }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aGrow', new THREE.Float32BufferAttribute(this.g, 1));
    g.setAttribute('aOrder', new THREE.Float32BufferAttribute(this.o, 1));
    g.setIndex(this.i); g.computeBoundingSphere();
    return g;
  }
}

/** March from `o` along `dir` to the skin; returns the distance (or -1). */
function toSkin(o, dir, max = 8) {
  let r = 0.05, prev = statueSDF(o.x, o.y, o.z);
  if (prev > 0) return -1;
  for (; r < max; r += 0.06) {
    const v = statueSDF(o.x + dir.x * r, o.y + dir.y * r, o.z + dir.z * r);
    if (v > 0) {
      let lo = r - 0.06, hi = r;
      for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (statueSDF(o.x + dir.x * m, o.y + dir.y * m, o.z + dir.z * m) > 0) hi = m; else lo = m; }
      return (lo + hi) / 2;
    }
  }
  return -1;
}

// ---------------------------------------------------------------- build
export function buildStatue(P, { h = 0.11, rnd = Math.random } = {}) {
  const group = new THREE.Group();
  const U = statueUniforms();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // ---- the skin
  const box = [[-6.6, -0.4, -4.9], [6.6, 43.0, 5.7]];
  const r = surfaceNets(statueSDF, box, h);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(r.pos.slice(0, r.nv * 3), 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(r.nrm, 3));
  geo.setIndex(r.idx.slice(0, r.ni));
  // crevice shading (the field a little way out along the normal)
  const ao = new Float32Array(r.nv);
  for (let v = 0; v < r.nv; v++) {
    const x = r.pos[v * 3], y = r.pos[v * 3 + 1], z = r.pos[v * 3 + 2], nx = r.nrm[v * 3], ny = r.nrm[v * 3 + 1], nz = r.nrm[v * 3 + 2];
    const a1 = statueSDF(x + nx * 0.3, y + ny * 0.3, z + nz * 0.3) / 0.3, a2 = statueSDF(x + nx * 0.9, y + ny * 0.9, z + nz * 0.9) / 0.9;
    ao[v] = Math.min(1, Math.max(0, 0.45 * a1 + 0.55 * a2));
  }
  geo.setAttribute('aAO', new THREE.BufferAttribute(ao, 1));
  geo.computeBoundingSphere();

  // ---- the field as a 3D texture (half resolution, +-2 m mapped to 0..255)
  {
    const nx = Math.ceil((box[1][0] - box[0][0]) / h) + 1, ny = Math.ceil((box[1][1] - box[0][1]) / h) + 1, nz = Math.ceil((box[1][2] - box[0][2]) / h) + 1;
    const mx = Math.floor(nx / 2), my = Math.floor(ny / 2), mz = Math.floor(nz / 2);
    const data = new Uint8Array(mx * my * mz);
    for (let k = 0; k < mz; k++) for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) {
      const v = r.field[i * 2 + nx * (j * 2 + ny * (k * 2))];
      data[i + mx * (j + my * k)] = Math.max(0, Math.min(255, Math.round((v / 2 * 0.5 + 0.5) * 255)));
    }
    const tex = new THREE.Data3DTexture(data, mx, my, mz);
    tex.format = THREE.RedFormat; tex.type = THREE.UnsignedByteType; tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.unpackAlignment = 1; tex.needsUpdate = true;
    U.uField.value = tex; U.uFieldO.value.set(box[0][0], box[0][1], box[0][2]);
    U.uFieldS.value.set((mx * 2 - 1) * h, (my * 2 - 1) * h, (mz * 2 - 1) * h);
  }

  const skinMat = statuePatch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.25, side: THREE.DoubleSide }), U, {
    slump: true,
    vHead: 'attribute float aAO; varying float vAO;',
    vert: 'vAO = aAO;',
    fHead: `varying float vAO; uniform float uSeam, uNew, uFlash;
      float seamDist(vec3 p){
        float row = p.y / 2.25; float ri = floor(row);
        float ang = atan(p.x, p.z) * 4.0 / 2.4 + ri * 0.5;
        float a = abs(fract(row) - 0.5) * 2.25, b = abs(fract(ang) - 0.5) * 2.4;
        return min(2.25 * 0.5 - a, 2.4 * 0.5 - b);
      }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec3 po = vObj;
        float n1 = fbm(po.xy * vec2(0.9, 0.35) + po.z * 0.3), n2 = vnoise3(po * 2.6), n3 = fbm(vec2(po.x * 3.1 + po.z * 2.3, po.y * 0.22));
        vec3 pat = mix(vec3(0.17, 0.40, 0.31), vec3(0.36, 0.62, 0.50), smoothstep(0.25, 0.75, n1));
        pat = mix(pat, vec3(0.52, 0.72, 0.62), smoothstep(0.62, 0.9, n2) * 0.35);
        pat = mix(pat, vec3(0.10, 0.22, 0.18), smoothstep(0.5, 0.85, n3) * 0.6);   // streaks where rain runs
        float ao = mix(0.35, 1.0, vAO);
        vec3 cop = mix(vec3(0.72, 0.36, 0.18), vec3(0.88, 0.52, 0.30), n2);
        vec3 outside = mix(pat, cop, uNew) * ao;
        float sd = seamDist(po);
        float seam = 1. - smoothstep(0.015, 0.05, sd);
        outside *= 1. - 0.12 * seam;
        vec3 inside = mix(vec3(0.20, 0.10, 0.055), vec3(0.34, 0.17, 0.09), n2) * (0.55 + 0.45 * vAO);
        diffuseColor.rgb = gl_FrontFacing ? outside : inside;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = gl_FrontFacing ? mix(0.66, 0.32, uNew) : 0.7;`,
      '#include <metalnessmap_fragment>': `#include <metalnessmap_fragment>
        metalnessFactor = gl_FrontFacing ? mix(0.12, 0.85, uNew) : 0.35;`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float e = cutEdge(vObj, 0.09) * uEdge;
          totalEmissiveRadiance += vec3(1.0, 0.48, 0.18) * e * 2.6;
          float sd2 = seamDist(vObj);
          totalEmissiveRadiance += vec3(1.0, 0.62, 0.3) * (1. - smoothstep(0.01, 0.06, sd2)) * uSeam * 2.2 * (gl_FrontFacing ? 1. : 0.6);
          totalEmissiveRadiance += vec3(0.9, 0.95, 1.0) * uFlash; }`,
    },
  });
  const skin = new THREE.Mesh(geo, skinMat);
  skin.castShadow = true; skin.receiveShadow = true;
  group.add(skin);

  // ---- the flame (gilded copper)
  const fr = surfaceNets(flameSDF, [[-6.4, 41.9, -0.8], [-3.0, 46.4, 2.9]], 0.06);
  const fgeo = new THREE.BufferGeometry();
  fgeo.setAttribute('position', new THREE.Float32BufferAttribute(fr.pos.slice(0, fr.nv * 3), 3));
  fgeo.setAttribute('normal', new THREE.Float32BufferAttribute(fr.nrm, 3));
  fgeo.setIndex(fr.idx.slice(0, fr.ni));
  const flameMat = statuePatch(new THREE.MeshStandardMaterial({ color: '#F0C060', metalness: 1.0, roughness: 0.18, emissive: '#FF9F2A', emissiveIntensity: 0.55 }), U, { cut: false });
  const flame = new THREE.Mesh(fgeo, flameMat); flame.castShadow = true;
  group.add(flame);

  // ---- Eiffel's pylon: four posts, ties, X-bracing; the arm truss; the head frame
  const pyl = new Bars();
  const side = (y) => 1.7 - 0.45 * Math.max(0, y) / 27;
  const post = (sx, sz, y) => V(sx * side(y), y, 0.15 + sz * side(y));
  const Y0 = -6, Y1 = 27.2, NL = 15;
  const lev = (k) => Y0 + (Y1 - Y0) * k / NL;
  const gN = (y) => (y - Y0) / (S.top - Y0);           // grow parameter: 0 at the bottom, 1 at the torch
  const CS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < NL; k++) {
    const y0 = lev(k), y1 = lev(k + 1);
    for (let c = 0; c < 4; c++) {
      const [sx, sz] = CS[c], [tx, tz] = CS[(c + 1) % 4];
      pyl.beam(post(sx, sz, y0), post(sx, sz, y1), 0.34, 0.34, V(1, 0, 1), gN(y0));                 // post
      pyl.beam(post(sx, sz, y1), post(tx, tz, y1), 0.2, 0.26, V(0, 1, 0), gN(y1));                  // tie
      pyl.beam(post(sx, sz, y0), post(tx, tz, y1), 0.12, 0.1, V(0, 0, 1).cross(V(sx - tx, 0, sz - tz)).normalize(), gN(y0));  // X
      pyl.beam(post(tx, tz, y0), post(sx, sz, y1), 0.12, 0.1, V(0, 0, 1).cross(V(sx - tx, 0, sz - tz)).normalize(), gN(y0));
    }
  }
  // arm truss: four chords from the pylon top up the arm to the torch
  {
    // the truss follows the arm's axis (shoulder, elbow, wrist, torch) so it stays inside the skin
    const curve = new THREE.CatmullRomCurve3([V(-1.4, 25.2, 0.15), V(-3.05, 26.9, 0.12), V(S.rElbow[0], S.rElbow[1], S.rElbow[2]),
      V(S.rWrist[0], S.rWrist[1], S.rWrist[2]), V(-4.64, 39.6, 1.0)], false, 'centripetal');
    const NS = 18;
    const frameAt = (u) => { const ax = curve.getTangent(u).normalize(); const s1 = V(0, 0, 1).cross(ax).normalize(); return { o: curve.getPoint(u), ax, s1, s2: ax.clone().cross(s1).normalize() }; };
    const chord = (k, i) => { const u = k / NS, w = 0.5 - 0.3 * u; const f = frameAt(u); const [p, q] = CS[i]; return f.o.clone().addScaledVector(f.s1, p * w).addScaledVector(f.s2, q * w); };
    for (let k = 0; k < NS; k++) for (let i = 0; i < 4; i++) {
      const f = frameAt(k / NS), g = gN(f.o.y);
      pyl.beam(chord(k, i), chord(k + 1, i), 0.18, 0.18, f.s1, g);
      pyl.beam(chord(k + 1, i), chord(k + 1, (i + 1) % 4), 0.09, 0.09, f.ax, g);
      pyl.beam(chord(k, i), chord(k + 1, (i + 1) % 4), 0.07, 0.07, f.ax, g);
    }
    // braces from the pylon to the arm
    for (const [sx, sz] of CS) pyl.beam(post(sx, sz, 22.8), chord(2, sx < 0 ? 0 : 1), 0.16, 0.16, V(0, 1, 0), gN(23));
  }
  // head frame
  for (const [sx, sz] of CS) pyl.beam(post(sx, sz, Y1), V(sx * 0.7, 31.6, 0.35 + sz * 0.7), 0.18, 0.18, V(1, 0, 0), gN(28));
  for (let c = 0; c < 4; c++) { const [sx, sz] = CS[c], [tx, tz] = CS[(c + 1) % 4]; pyl.beam(V(sx * 0.7, 31.6, 0.35 + sz * 0.7), V(tx * 0.7, 31.6, 0.35 + tz * 0.7), 0.14, 0.14, V(0, 1, 0), gN(31.6)); }

  // ---- the armature: rings and verticals, offset in from the skin; the secondary frame to the pylon
  const arm = new Bars();
  const dots = [];
  const IN = 0.32, ringsBody = [];
  const NT = 64;
  for (let y = 0.7; y < 26.3; y += 0.9) {
    const o = V(0, y, 0.15), ring = [];
    for (let j = 0; j < NT; j++) {
      const a = j / NT * Math.PI * 2, dir = V(Math.sin(a), 0, Math.cos(a));
      const R = toSkin(o, dir, 7.5);
      ring.push(R > 0 ? { p: o.clone().addScaledVector(dir, R - IN), s: o.clone().addScaledVector(dir, R - 0.03), dir } : null);
    }
    ringsBody.push(ring);
  }
  const grow = (y) => gN(y) + 0.02;
  const order = () => rnd();
  ringsBody.forEach((ring, k) => {
    for (let j = 0; j < NT; j++) {
      const a = ring[j], b = ring[(j + 1) % NT];
      if (!a || !b || a.p.distanceTo(b.p) > 1.4) continue;
      arm.beam(a.p, b.p, 0.13, 0.05, a.dir.clone().cross(V(0, 1, 0)).cross(a.dir).negate(), grow(a.p.y), order());
    }
    const nb = ringsBody[k + 1];
    if (nb) for (let j = 0; j < NT; j += 2) {
      const a = ring[j], b = nb[j];
      if (!a || !b || a.p.distanceTo(b.p) > 1.6) continue;
      arm.beam(a.p, b.p, 0.13, 0.05, a.dir.clone().cross(V(0, 1, 0)), grow(a.p.y), order());
    }
    for (let j = 0; j < NT; j += 2) if (ring[j]) dots.push(ring[j].s);
    // secondary frame: struts out from the pylon every third ring
    if (k % 3 === 1) for (let j = 0; j < NT; j += 8) {
      const a = ring[j]; if (!a) continue;
      const sx = a.dir.x >= 0 ? 1 : -1, sz = a.dir.z >= 0 ? 1 : -1;
      const pc = post(sx, sz, a.p.y);
      pyl.beam(pc, a.p, 0.14, 0.14, V(0, 1, 0), gN(a.p.y) + 0.04);
    }
  });
  // rings round the right arm and the head
  const armRings = (A0, A1, n, rmax) => {
    const ax = A1.clone().sub(A0); const L = ax.length(); ax.normalize();
    const s1 = V(0, 0, 1).cross(ax).normalize(), s2 = ax.clone().cross(s1).normalize();
    const N2 = 28, rings = [];
    for (let k = 0; k <= n; k++) {
      const o = A0.clone().addScaledVector(ax, L * k / n), ring = [];
      for (let j = 0; j < N2; j++) {
        const a = j / N2 * Math.PI * 2, dir = s1.clone().multiplyScalar(Math.cos(a)).addScaledVector(s2, Math.sin(a));
        const R = toSkin(o, dir, rmax);
        ring.push(R > 0 ? { p: o.clone().addScaledVector(dir, R - IN * 0.8), s: o.clone().addScaledVector(dir, R - 0.03), dir } : null);
      }
      rings.push(ring);
    }
    rings.forEach((ring, k) => {
      for (let j = 0; j < N2; j++) {
        const a = ring[j], b = ring[(j + 1) % N2]; if (!a || !b || a.p.distanceTo(b.p) > 1.2) continue;
        arm.beam(a.p, b.p, 0.11, 0.045, ax, grow(a.p.y), order());
        if (j % 2 === 0) dots.push(a.s);
      }
      const nb = rings[k + 1];
      if (nb) for (let j = 0; j < N2; j += 2) { const a = ring[j], b = nb[j]; if (a && b && a.p.distanceTo(b.p) < 1.6) arm.beam(a.p, b.p, 0.11, 0.045, a.dir, grow(a.p.y), order()); }
    });
  };
  armRings(V(-3.0, 26.8, 0.05), V(-4.6, 37.6, 0.95), 14, 3.0);
  armRings(V(0, 28.0, 0.25), V(0, 33.6, 0.3), 7, 3.2);

  const ironMat = (cutOff) => statuePatch(new THREE.MeshStandardMaterial({ color: '#3D3B3E', roughness: 0.5, metalness: 0.65 }), U, {
    cut: cutOff !== null, cutOff: cutOff ?? 0,
    vHead: 'attribute float aGrow; attribute float aOrder; varying float vGrow; varying float vOrder;',
    vert: 'vGrow = aGrow; vOrder = aOrder;',
    fHead: 'varying float vGrow; varying float vOrder; uniform float uGrow, uPylon, uRust, uSteel, uFrameOp;',
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (vGrow > ${cutOff === null ? 'uPylon' : 'uGrow'}) discard;`,
      '#include <color_fragment>': `#include <color_fragment>
        float rn = fbm(vObj.xy * 7.0 + vObj.z * 5.0), rn2 = vnoise3(vObj * 18.);
        vec3 iron = mix(vec3(0.16, 0.155, 0.16), vec3(0.24, 0.22, 0.21), rn2);
        vec3 rustC = mix(vec3(0.42, 0.15, 0.05), vec3(0.62, 0.30, 0.10), rn2);
        float rr = smoothstep(0.75 - uRust * 0.9, 0.95 - uRust * 0.9, rn);
        vec3 c = mix(iron, rustC, rr * min(1., uRust * 1.6) * ${cutOff === null ? '0.0' : '1.0'});
        float isSteel = ${cutOff === null ? '0.' : 'step(vOrder, uSteel)'};
        c = mix(c, vec3(0.78, 0.82, 0.86), isSteel);
        diffuseColor.rgb = c;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.55 + 0.35 * uRust * ${cutOff === null ? '0.0' : '1.0'}, 0.22, ${cutOff === null ? '0.' : 'step(vOrder, uSteel)'});`,
      '#include <metalnessmap_fragment>': `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.6 - 0.5 * uRust * ${cutOff === null ? '0.0' : '1.0'}, 1.0, ${cutOff === null ? '0.' : 'step(vOrder, uSteel)'});`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float g = ${cutOff === null ? 'uPylon' : 'uGrow'};
          totalEmissiveRadiance += vec3(1.0, 0.55, 0.22) * smoothstep(0.035, 0.0, g - vGrow) * step(vGrow, g) * (g < 1.2 ? 3.0 : 0.);
          ${cutOff === null ? '' : 'totalEmissiveRadiance += vec3(0.7, 0.85, 1.0) * 3.0 * smoothstep(0.05, 0.0, abs(vOrder - uSteel)) * step(0.001, uSteel) * step(uSteel, 0.999);'} }`,
    },
  });
  const pylon = new THREE.Mesh(pyl.geometry(), ironMat(null));
  pylon.castShadow = true; pylon.receiveShadow = true;
  const armature = new THREE.Mesh(arm.geometry(), ironMat(0.12));
  armature.castShadow = true; armature.receiveShadow = true;
  group.add(pylon, armature);

  // ---- strap points (the 1,500 saddles), glowing dots
  const dg = new THREE.BufferGeometry();
  const dp = new Float32Array(dots.length * 3), dr = new Float32Array(dots.length);
  dots.forEach((v, i) => { dp[i * 3] = v.x; dp[i * 3 + 1] = v.y; dp[i * 3 + 2] = v.z; dr[i] = rnd(); });
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); dg.setAttribute('aR', new THREE.BufferAttribute(dr, 1));
  const dotMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `${STATUE_GLSL}\n attribute float aR; varying float vR; varying vec3 vObj; uniform float uDots, uPx;
      void main(){ vR = aR; vObj = position; vec4 mv = modelViewMatrix * vec4(bendStatue(position), 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = (uDots > 0.001 ? 1. : 0.) * uPx * 0.55 / -mv.z; }`,
    fragmentShader: `${STATUE_GLSL}\n varying float vR; varying vec3 vObj; uniform float uDots;
      void main(){ if (statueCut(vObj, 0.05)) discard; vec2 q = gl_PointCoord - .5; float r = dot(q, q) * 4.;
        float on = smoothstep(vR, vR + 0.05, uDots);
        float a = exp(-r * 4.) * on; if (a < 0.01) discard; gl_FragColor = vec4(vec3(1.0, 0.72, 0.38) * a * 3.0, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const dotPts = new THREE.Points(dg, dotMat); dotPts.frustumCulled = false; dotPts.renderOrder = 5;
  group.add(dotPts);

  // ---- sand (the first plan): a level surface inside her and the face where the cut slices it
  const sandMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'uniform vec3 uOrigin; varying vec3 vObj; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vObj = w.xyz - uOrigin; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE}\n${STATUE_GLSL}
      uniform sampler3D uField; uniform vec3 uFieldO, uFieldS; uniform float uSand, uSandOn;
      varying vec3 vObj;
      float field(vec3 p){ vec3 uv = (p - uFieldO) / uFieldS; if (any(lessThan(uv, vec3(0.))) || any(greaterThan(uv, vec3(1.)))) return 1.; return (texture(uField, uv).r - 0.5) * 4.0; }
      void main(){
        if (uSandOn < 0.5) discard;
        vec3 p = vObj;
        if (p.y > uSand + 0.001) discard;
        if (field(p) > -0.03) discard;
        bool cutFace = abs(dot(p, uCutN) - uCutC) < 0.02;
        if (!cutFace && statueCut(p, 0.)) discard;
        float g = vnoise(p.xz * 40.) * 0.5 + vnoise(p.xy * 60. + p.z * 30.) * 0.5;
        vec3 c = mix(vec3(0.26, 0.17, 0.08), vec3(0.42, 0.30, 0.15), g);
        // masonry walls between the compartments
        vec2 q = cutFace ? vec2(dot(p, normalize(cross(uCutN, vec3(0., 1., 0.)))), p.y) : p.xz;
        float wall = cutFace ? 1. - step(0.28, abs(fract(q.x / 2.6) - 0.5) * 2.6) : 1. - step(0.25, min(abs(fract(q.x / 2.6) - 0.5) * 2.6, abs(fract(q.y / 2.6) - 0.5) * 2.6));
        vec2 bq = vec2(q.x * 3.0 + floor(q.y * 5.0) * 0.5, q.y * 5.0);
        float mortar = step(0.9, fract(bq.x)) + step(0.85, fract(bq.y));
        vec3 brick = mix(vec3(0.24, 0.08, 0.04), vec3(0.38, 0.35, 0.30), clamp(mortar, 0., 1.)) * (0.8 + 0.2 * vnoise(bq * 3.));
        c = mix(c, brick, wall);
        float top = smoothstep(0.08, 0.0, uSand - p.y);
        c *= 0.62 + 0.38 * (cutFace ? 0.75 : 1.0) + 0.1 * top;
        gl_FragColor = vec4(c, 1.);
      }`,
    side: THREE.DoubleSide,
  });
  const sandTop = new THREE.Mesh(new THREE.PlaneGeometry(14, 12).rotateX(-Math.PI / 2), sandMat);
  sandTop.position.set(0, 0, 0.4);
  const sandFace = new THREE.Mesh(new THREE.PlaneGeometry(16, 28), sandMat);
  sandTop.frustumCulled = false; sandFace.frustumCulled = false;
  group.add(sandTop, sandFace);

  return {
    group, U, skin, flame, pylon, armature, dots: dotPts, nDots: dots.length, sandTop, sandFace,
    /** keep the sand pieces on the current level and cut plane */
    placeSand(level) {
      sandTop.position.y = level;
      const n = U.uCutN.value;
      sandFace.position.copy(n).multiplyScalar(U.uCutC.value).setY(13.5);
      sandFace.rotation.set(0, Math.atan2(n.x, n.z), 0);
    },
  };
}
const lerp = (a, b, u) => a + (b - a) * u;

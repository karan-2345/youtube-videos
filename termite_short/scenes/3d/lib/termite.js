// scenes/3d/lib/termite.js -- a worker termite (Macrotermes-like), built in millimetres and placed in metres.
//
//   termiteGeometry()   head capsule, sickle mandibles, beaded antennae, pronotum, thorax, a soft segmented abdomen
//                       with the dark gut showing through, six three-jointed legs. Per-vertex: colour, aPart (which
//                       limb), aPivot (its joint), aTrans (how translucent).
//   new Termites(n)     an InstancedMesh crowd. The legs walk in a tripod gait, the antennae feel about and the
//                       mandibles work, all in the vertex shader from a per-instance (phase, walk, seed, jaw).
//   new MudBalls(n)     instanced pellets of mud (wet = dark and glossy, dry = pale and matte).
// Time-based motion uses whole multiples of 2*pi/D (uW), so it is periodic over the video (seamless loop).
import * as THREE from 'three';
import { NOISE, BUMP, tube, stamp, merge } from './common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);

function ellipsoid(c, r, ws = 20, hs = 14) {
  const g = new THREE.SphereGeometry(1, ws, hs);
  g.deleteAttribute('uv');
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, c[0] + x * r[0], c[1] + y * r[1], c[2] + z * r[2]);
    const nx = x / r[0], ny = y / r[1], nz = z / r[2], l = Math.hypot(nx, ny, nz);
    n.setXYZ(i, nx / l, ny / l, nz / l);
  }
  return g;
}

function colorize(g, fn) {
  const p = g.attributes.position, a = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { fn(p.getX(i), p.getY(i), p.getZ(i), c); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

function part(g, id, pivot, trans, col) {
  if (typeof col === 'string') { const cc = C(col); colorize(g, (x, y, z, c) => c.copy(cc)); } else colorize(g, col);
  return stamp(g, { aPart: id, aPivot: pivot, aTrans: trans });
}

/** The worker in millimetres: +x forward, +y up, feet at y = 0; about 5.6 mm long. */
export function termiteGeometry(hi = true) {
  const S = hi ? 1 : 0.6;
  const seg = (n) => Math.max(5, Math.round(n * S));
  const parts = [];
  // ---- head: an amber capsule, darker towards the mouth
  const head = ellipsoid([1.95, 0.58, 0], [0.9, 0.52, 0.78], seg(26), seg(18));
  parts.push(part(head, 0, [0, 0, 0], 0.18, (x, y, z, c) => {
    const f = Math.min(1, Math.max(0, (x - 1.9) / 0.9));
    c.set('#B97C40').lerp(C('#6E3A18'), f * 0.7);
    c.lerp(C('#D9A868'), Math.max(0, 0.35 - Math.abs(z) * 0.5) * Math.max(0, y - 0.9) * 1.6);
    c.multiplyScalar(0.9 + 0.12 * Math.max(0, y - 0.6));
  }));
  // clypeus / labrum: a little pale lip
  parts.push(part(ellipsoid([2.6, 0.66, 0], [0.24, 0.22, 0.4], seg(14), seg(10)), 0, [0, 0, 0], 0.25, '#A8662E'));   // postclypeus
  parts.push(part(ellipsoid([2.78, 0.42, 0], [0.2, 0.13, 0.28], seg(12), seg(8)), 0, [0, 0, 0], 0.4, '#D2A06A'));   // labrum
  // ---- mandibles: dark sickles, slightly crossed
  for (const s of [1, -1]) {
    const pts = [V(2.55, 0.36, 0.3 * s), V(2.95, 0.3, 0.32 * s), V(3.28, 0.26, 0.2 * s), V(3.42, 0.24, 0.02 * s), V(3.38, 0.23, -0.1 * s)];
    const curve = new THREE.CatmullRomCurve3(pts);
    const pp = curve.getPoints(seg(10));
    const g = tube(pp, pp.map((_, i) => 0.13 * (1 - i / pp.length) + 0.025), seg(7));
    parts.push(part(g, 9, [2.6, 0.34, 0.28 * s], 0.0, (x, y, z, c) => c.set('#6A2C10').lerp(C('#1E0C05'), Math.min(1, Math.max(0, (x - 2.7) / 0.6)))));
  }
  // ---- antennae: beaded, from the sides of the head, curving forward and out
  for (const s of [1, -1]) {
    const base = V(2.42, 0.96, 0.5 * s);
    const curve = new THREE.CatmullRomCurve3([base, V(2.65, 1.35, 0.85 * s), V(3.05, 1.5, 1.25 * s), V(3.6, 1.35, 1.55 * s), V(4.1, 1.05, 1.7 * s)]);
    const n = 19;
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, p = curve.getPointAt(u), tg = curve.getTangentAt(u);
      const r = (k === 0 ? 0.1 : k === 1 ? 0.075 : 0.068 - 0.008 * u) * (k === n - 1 ? 1.05 : 1);
      const b = ellipsoid([0, 0, 0], [r * 1.55, r, r], seg(9), seg(6));
      b.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), tg)); b.translate(p.x, p.y, p.z);
      const cc = C(k === 0 ? '#A8662E' : '#D4A468').lerp(C('#9A6030'), u * 0.6);
      parts.push(part(b, s > 0 ? 7 : 8, [base.x, base.y, base.z], 0.45, (x, y, z, c) => c.copy(cc)));
    }
  }
  // ---- pronotum (saddle) and the two thorax segments
  parts.push(part(ellipsoid([1.02, 0.7, 0], [0.42, 0.26, 0.66], seg(18), seg(10)), 0, [0, 0, 0], 0.45, (x, y, z, c) => c.set('#D99A52').lerp(C('#F0DDB8'), Math.min(1, Math.abs(z) * 1.2))));
  parts.push(part(ellipsoid([0.45, 0.6, 0], [0.36, 0.33, 0.55], seg(16), seg(10)), 0, [0, 0, 0], 0.7, '#EEDDBB'));
  parts.push(part(ellipsoid([-0.08, 0.6, 0], [0.38, 0.35, 0.6], seg(16), seg(10)), 0, [0, 0, 0], 0.7, '#EEDCB8'));
  // ---- abdomen: a soft lathe, ten segments, the gut (dark soil inside) showing through on top
  {
    const nx = Math.round(46 * S), nr = Math.round(30 * S);
    const x0 = -0.25, x1 = -3.55, pos = [], idx = [];
    for (let i = 0; i <= nx; i++) {
      const u = i / nx, x = x0 + (x1 - x0) * u;
      const prof = Math.sin(Math.PI * Math.pow(u, 0.82)) ** 0.62 * 1.0;
      const band = 1 - 0.035 * Math.pow(Math.abs(Math.sin(u * 10 * Math.PI)), 6);
      const r = Math.max(0.02, prof * band * (0.36 + 0.64 * Math.min(1, u * 3.2)));
      for (let k = 0; k < nr; k++) {
        const a = k / nr * Math.PI * 2;
        pos.push(x, 0.64 + Math.sin(a) * r * 0.84 + 0.06 * Math.sin(u * Math.PI), Math.cos(a) * r);
      }
    }
    for (let i = 0; i < nx; i++) for (let k = 0; k < nr; k++) {
      const a = i * nr + k, b = i * nr + (k + 1) % nr, c = (i + 1) * nr + k, d = (i + 1) * nr + (k + 1) % nr;
      idx.push(a, b, c, b, d, c);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    parts.push(part(g, 10, [-0.25, 0.64, 0], 1.0, (x, y, z, c) => {
      const u = (x - x0) / (x1 - x0);
      const gut = Math.max(0, (y - 0.85)) * 1.6 * (1 - Math.abs(z) * 0.9) * Math.sin(Math.PI * Math.min(1, u * 1.15));
      const band = Math.pow(Math.abs(Math.sin(u * 10 * Math.PI)), 10);
      c.set('#E6D2AE').lerp(C('#4E3626'), Math.min(0.85, gut * 1.25)).lerp(C('#BFA27A'), band * 0.6);
    }));
  }
  // ---- legs: coxa, femur, tibia, tarsus. Order L1 R1 L2 R2 L3 R3 (part ids 1..6)
  const HIPS = [0.82, 0.38, -0.12], FWD = [1, 0.15, -1];
  let id = 1;
  for (let pr = 0; pr < 3; pr++) for (const s of [1, -1]) {
    const x = HIPS[pr], f = FWD[pr];
    const hip = V(x, 0.42, 0.34 * s);
    const pts = [hip, V(x + 0.12 * f, 0.38, 0.6 * s), V(x + 0.38 * f, 0.92, 1.18 * s), V(x + 0.62 * f, 0.62, 1.55 * s),
      V(x + 0.9 * f, 0.12, 1.86 * s), V(x + 1.12 * f, 0.02, 1.98 * s), V(x + 1.32 * f, 0.0, 2.02 * s)];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const pp = curve.getPoints(seg(22));
    const rad = pp.map((_, i) => { const u = i / (pp.length - 1); return u < 0.15 ? 0.16 : u < 0.45 ? 0.14 - 0.03 * u : u < 0.8 ? 0.085 : 0.055; });
    // joint rings: femur/tibia (the knee, highest point) and the tarsus darken
    parts.push(part(tube(pp, rad, seg(8)), id++, [hip.x, hip.y, hip.z], 0.8, (xx, yy, zz, c) => {
      const knee = Math.exp(-(((xx - pts[2].x) ** 2 + (yy - pts[2].y) ** 2 + (zz - pts[2].z) ** 2) / 0.012));
      const foot = Math.max(0, 0.3 - yy) / 0.3;
      c.set('#E8D3A8').lerp(C('#B07A40'), Math.min(1, knee * 0.8 + foot * 0.7));
    }));
  }
  // ---- setae: short pale hairs that catch the back light (they make it read as a real insect in close-up)
  {
    const rh = ((a) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; })(77);
    const hairs = [];
    const addHair = (p, n, len, id, pv) => {
      const tip = p.clone().addScaledVector(n, len).add(V(-len * 0.35, len * 0.1, 0));
      const mid = p.clone().lerp(tip, 0.5).addScaledVector(n, len * 0.12);
      const g = tube([p, mid, tip], [0.012, 0.008, 0.002], 3, false);
      hairs.push(part(g, id, pv, 0.6, '#F3DDB0'));
    };
    const onEll = (c, r, count, id, pv, filt) => {
      for (let i = 0; i < count; i++) {
        const u = rh() * 2 - 1, a = rh() * Math.PI * 2, q = Math.sqrt(1 - u * u);
        const d = V(q * Math.cos(a), u, q * Math.sin(a));
        if (filt && !filt(d)) { i--; continue; }
        const p = V(c[0] + d.x * r[0], c[1] + d.y * r[1], c[2] + d.z * r[2]);
        const n = V(d.x / r[0], d.y / r[1], d.z / r[2]).normalize();
        addHair(p, n, 0.12 + 0.12 * rh(), id, pv);
      }
    };
    onEll([1.95, 0.6, 0], [0.88, 0.58, 0.74], Math.round(46 * S), 0, [0, 0, 0], (d) => d.y > -0.2);
    onEll([1.02, 0.7, 0], [0.42, 0.26, 0.66], Math.round(14 * S), 0, [0, 0, 0], (d) => d.y > 0);
    // abdomen: rows along the segments
    for (let i = 0; i < Math.round(110 * S); i++) {
      const u = 0.08 + 0.86 * rh(), x = -0.25 + (-3.3) * u;
      const prof = Math.sin(Math.PI * Math.pow(u, 0.82)) ** 0.62 * (0.36 + 0.64 * Math.min(1, u * 3.2));
      const a = (rh() * 1.3 - 0.15) * Math.PI;
      const p = V(x, 0.64 + Math.sin(a) * prof * 0.84 + 0.06 * Math.sin(u * Math.PI), Math.cos(a) * prof);
      const n = V(0, Math.sin(a), Math.cos(a)).normalize();
      addHair(p, n, 0.14 + 0.14 * rh(), 10, [-0.25, 0.64, 0]);
    }
    parts.push(...hairs);
  }
  return merge(parts);
}

const VERT_HEAD = `
  attribute float aPart; attribute vec3 aPivot; attribute float aTrans;
  attribute vec4 iAnim;
  uniform float uTime, uW;
  varying float vTrans;
  vec2 rot2(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }
`;
const VERT_BODY = `
  vec3 transformed = position * 1000.0;     // the animation works in millimetres
  vec3 aPv = aPivot * 1000.0;
  vTrans = aTrans;
  float part = aPart;
  float W = uW;
  if (part > 0.5 && part < 6.5) {
    float li = part - 1.;
    float side = mod(li, 2.) < 0.5 ? 1. : -1.;
    float pair = floor(li / 2. + 0.01);
    float tri = mod(pair + (side > 0. ? 0. : 1.), 2.);
    float ph = iAnim.x + tri * 3.14159 + pair * 0.25;
    float sw = sin(ph) * 0.4 * iAnim.y;
    float lift = max(0., cos(ph)) * iAnim.y;
    vec3 d = transformed - aPv;
    d.xz = rot2(d.xz, sw * side);
    float reach = length(d.xz);
    d.y += lift * 0.42 * smoothstep(0.4, 1.7, reach);
    // idle: a slow shuffle so a standing termite is never frozen
    d.y += 0.04 * sin(uTime * W * 41. + li * 1.7 + iAnim.z * 9.) * smoothstep(0.4, 1.7, reach) * (1. - iAnim.y);
    transformed = aPv + d;
  } else if (part > 6.5 && part < 8.5) {
    float side = part < 7.5 ? 1. : -1.;
    vec3 d = transformed - aPv;
    float a1 = 0.26 * sin(uTime * W * 29. + iAnim.z * 6.3 + side * 1.3) + 0.1 * sin(uTime * W * 67. + iAnim.z * 3.1);
    float a2 = 0.2 * sin(uTime * W * 23. + iAnim.z * 4.1 + side * 2.) - 0.1;
    d.xz = rot2(d.xz, a1 * side);
    d.xy = rot2(d.xy, a2);
    transformed = aPv + d;
  } else if (part > 8.5 && part < 9.5) {
    float side = sign(aPv.z);
    vec3 d = transformed - aPv;
    float a = side * (0.06 + 0.24 * iAnim.w * (0.5 + 0.5 * sin(uTime * W * 97. + iAnim.z * 5.)));
    d.xz = rot2(d.xz, a);
    transformed = aPv + d;
  } else if (part > 9.5) {
    // the abdomen breathes and sways a little behind the walk
    vec3 d = transformed - aPv;
    float b = 1. + 0.03 * sin(uTime * W * 53. + iAnim.z * 7.);
    d.yz *= b;
    d.xz = rot2(d.xz, 0.05 * sin(iAnim.x * 2.) * iAnim.y);
    transformed = aPv + d;
  }
  transformed.y += 0.035 * sin(iAnim.x * 2.) * iAnim.y;
  transformed *= 0.001;
`;

/** The termite material: glossy chitin, a soft translucent abdomen that glows when backlit. */
export function termiteMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.42, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.28,
    sheen: 0.35, sheenColor: C('#FFE2B8'), sheenRoughness: 0.5, envMapIntensity: 0.4 });
  const U = { uTime: { value: 0 }, uW: { value: 1 }, uSunV: { value: V(0, 1, 0) }, uTransCol: { value: C('#FFB46A') }, uTransAmt: { value: 1 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <begin_vertex>', VERT_BODY + '\n vObjP = transformed;');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vObjP;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n ' + NOISE + ' ' + BUMP + '\n uniform vec3 uSunV, uTransCol; uniform float uTransAmt; varying float vTrans; varying vec3 vObjP;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float fw = length(fwidth(vObjP));
          float hh = (vnoise3(vObjP * 9000.) - 0.5) * 0.000012 * smoothstep(0.00045, 0.00012, fw)
                   + (vnoise3(vObjP * 2600.) - 0.5) * 0.00002 * smoothstep(0.0012, 0.0003, fw);
          normal = bumpN(-vViewPosition, normal, hh, 1.0); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.45, 0.55, smoothstep(0.2, 0.7, vTrans));')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat = mix(0.32, 0.1, smoothstep(0.2, 0.7, vTrans));')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float fwc = length(fwidth(vObjP));
          float mot = vnoise3(vObjP * 3000.) * 0.6 + vnoise3(vObjP * 9000.) * 0.4;
          diffuseColor.rgb *= mix(1., 0.84 + 0.3 * mot, smoothstep(0.0006, 0.0002, fwc)); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 Vv = normalize(vViewPosition); vec3 L = normalize(uSunV);
          float back = max(0., dot(-Vv, L)); float wrap = max(0., dot(-normal, L));
          totalEmissiveRadiance += diffuseColor.rgb * uTransCol * vTrans * uTransAmt * (0.38 * pow(back, 4.) + 0.1 * wrap); }`);
  };
  m.customProgramCacheKey = () => 'termite';
  m.userData.U = U;
  return m;
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
const _e = new THREE.Euler();

/** A crowd of n termites. set(i, {p, q | yaw, s, phase, walk, seed, jaw}) then commit(). */
export class Termites {
  constructor(n, { hi = true, material = null, shadows = true } = {}) {
    this.n = n;
    this.geo = termiteGeometry(hi);
    this.geo.scale(0.001, 0.001, 0.001);                 // mm -> m
    // pivots are in mm in the attribute: scale them too
    const pv = this.geo.attributes.aPivot; for (let i = 0; i < pv.count; i++) pv.setXYZ(i, pv.getX(i) * 0.001, pv.getY(i) * 0.001, pv.getZ(i) * 0.001);
    this.anim = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    this.geo.setAttribute('iAnim', this.anim);
    this.mat = material || termiteMaterial();
    this.mesh = new THREE.InstancedMesh(this.geo, this.mat, n);
    this.mesh.castShadow = shadows; this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.count = 0;
  }
  begin() { this.count = 0; }
  /** p: position (feet), q: orientation quaternion (or yaw about +y), s: size multiplier (1 = 5.6 mm). */
  add({ p, q = null, yaw = 0, s = 1, phase = 0, walk = 0, seed = 0, jaw = 0 }) {
    const i = this.count++;
    if (i >= this.n) return -1;
    if (!q) { _e.set(0, yaw, 0); _q.setFromEuler(_e); } else _q.copy(q);
    _s.set(s, s, s);
    _m.compose(p, _q, _s);
    this.mesh.setMatrixAt(i, _m);
    this.anim.setXYZW(i, phase, walk, seed, jaw);
    return i;
  }
  commit(t, W, sunView) {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.anim.needsUpdate = true;
    const U = this.mat.userData.U; U.uTime.value = t; U.uW.value = W; if (sunView) U.uSunV.value.copy(sunView);
  }
}

/** Where the mandibles hold a pellet, in the termite's local frame (metres, at s = 1). */
export const JAW = V(0.0036, 0.00034, 0);

/** Mud pellets: instanced spheres, per-instance wetness (fresh mud is dark and shines). */
export class MudBalls {
  constructor(n, { detail = 2 } = {}) {
    this.n = n;
    const g = new THREE.IcosahedronGeometry(1, detail);
    this.wet = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    g.setAttribute('iWet', this.wet);
    const U = { uDry: { value: C('#9E6238') }, uWet: { value: C('#4E2812') } };
    const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.8, clearcoat: 1, clearcoatRoughness: 0.12 });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n attribute float iWet; varying float vWet; varying vec3 vObj;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vWet = iWet; vObj = position;
          float lump = 0.1 * sin(position.x * 5.1 + iWet * 3.) * sin(position.y * 4.3) * sin(position.z * 6.2 + 1.);
          transformed *= 1. + lump; transformed.y *= 0.86;`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n uniform vec3 uDry, uWet; varying float vWet; varying vec3 vObj;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          float gr = vnoise3(vObj * 7.) * 0.6 + vnoise3(vObj * 19.) * 0.4;
          diffuseColor.rgb = mix(uDry, uWet, vWet) * (0.66 + 0.6 * gr);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.86, 0.22, vWet);')
        .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat = vWet * 0.9;');
    };
    m.customProgramCacheKey = () => 'mudballs';
    this.mesh = new THREE.InstancedMesh(g, m, n);
    this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.count = 0;
  }
  begin() { this.count = 0; }
  add(p, r, wet = 0, rotSeed = 0) {
    const i = this.count++;
    if (i >= this.n) return;
    _e.set(rotSeed * 3.1, rotSeed * 7.7, rotSeed * 1.3); _q.setFromEuler(_e);
    _s.set(r, r, r); _m.compose(p, _q, _s);
    this.mesh.setMatrixAt(i, _m); this.wet.setX(i, wet);
  }
  commit() { this.mesh.count = this.count; this.mesh.instanceMatrix.needsUpdate = true; this.wet.needsUpdate = true; }
}

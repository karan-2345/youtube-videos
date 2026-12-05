// scenes/3d/lib/banana.js -- the banana itself.
//   fingerGeometry(seg, rad)     one finger (a banana), Cavendish shape, with the Gros Michel shape as a second set of
//                                positions/normals (aPos2/aNor2) so a uniform can morph one into the other
//   bananaMaterial(opts)         the peel: ripe yellow, green near the ends, five ridges, fine streaks, the brown sugar
//                                spots (the SAME spots on every clone), the black tip, the cut stem; a scan band and a
//                                per-instance rim glow (aGlow) for the cloning
//   handLayout(n)                where each finger of a hand (a bunch) sits relative to its crown
//   crownGeometry()              the woody crown that joins a hand
//   sectionTexture()             the cut face: peel ring, cream flesh, the three-part core with tiny black specks
// Units: metres. A finger starts at the origin (stem end) along +X and curves up towards +Y.
import * as THREE from 'three';
import { NOISE } from './common.js';

export const SHAPE = {
  cav: { L: 0.205, R: 0.0182, bend: 1.2, ridge: 0.3, neck: 0.12, bulge: 0.05 },
  gm:  { L: 0.235, R: 0.0208, bend: 0.75, ridge: 0.14, neck: 0.09, bulge: 0.08 },
};

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Radius factor along the finger (s in [-0.012, 1]): stem neck, full body, tapering tip, closed ends. */
function profile(s, P) {
  if (s < 0) return Math.sqrt(Math.max(0, 1 - (s / 0.012) ** 2)) * 0.33;           // the cut stem end, rounded shut
  const neck = 0.33 + 0.08 * smooth(0, P.neck, s);
  const body = smooth(P.neck * 0.6, P.neck + 0.2, s) * (1 + P.bulge * Math.sin(Math.PI * Math.min(1, s)));
  let r = Math.max(neck * (1 - smooth(P.neck + 0.05, P.neck + 0.2, s)), body);
  const tip = 1 - smooth(0.74, 0.985, s);
  r *= 0.28 + 0.72 * Math.pow(tip, 0.8);
  if (s > 0.975) r *= Math.sqrt(Math.max(0, 1 - ((s - 0.975) / 0.025) ** 2));     // the blossom-end nub, closed
  return r;
}

/** Centreline: arc length s*L, angle bend*w(s) (the neck is straighter). Returns {p, t, n}. */
function spine(s, P) {
  const N = 64; let x = 0, y = 0;
  const ang = (u) => P.bend * (0.15 * u + 0.85 * smooth(0.04, 1.0, u) * u * 1.0);
  const ss = Math.max(0, s);
  for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N * ss, a = ang(u);
    x += Math.cos(a) * ss * P.L / N; y += Math.sin(a) * ss * P.L / N;
  }
  const a = ang(ss);
  const t = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
  const p = new THREE.Vector3(x, y, 0).addScaledVector(t, Math.min(0, s) * P.L);
  return { p, t, n: new THREE.Vector3(-Math.sin(a), Math.cos(a), 0) };
}

/** Pentagonal cross-section with rounded corners, ridges at phi = k * 72 deg + 36 deg (a corner on top). */
function section(phi, ridge) {
  const k = 2 * Math.PI / 5;
  const f = ((phi % k) + k) % k - k / 2;
  const poly = Math.cos(Math.PI / 5) / Math.cos(f);
  return 1 + ridge * (poly / 0.905 - 1);
}

const ridgeEnvAt = (s, P) => smooth(P.neck * 0.5, P.neck + 0.15, s) * (1 - smooth(0.85, 0.99, s)) * 0.9 + 0.1;
function ringPoints(P, seg, rad, sMin, sMax = 1) {
  const pos = [], nrm = [];
  for (let i = 0; i <= seg; i++) {
    const s = sMin + (sMax - sMin) * i / seg;
    const { p, t, n } = spine(s, P);
    const b = new THREE.Vector3(0, 0, 1);
    const r = P.R * profile(s, P);
    const ridgeEnv = ridgeEnvAt(s, P);
    for (let j = 0; j <= rad; j++) {
      const phi = j / rad * Math.PI * 2;
      const k = section(phi + Math.PI / 5, P.ridge * ridgeEnv);
      const d = n.clone().multiplyScalar(Math.cos(phi)).addScaledVector(b, Math.sin(phi));
      pos.push(p.clone().addScaledVector(d, r * k));
    }
  }
  return pos;
}

export function fingerGeometry(seg = 96, rad = 40, sMin = -0.012, sMax = 1) {
  const geo = new THREE.BufferGeometry();
  const build = (P) => {
    const pts = ringPoints(P, seg, rad, sMin, sMax);
    const a = new Float32Array(pts.length * 3);
    pts.forEach((p, i) => a.set([p.x, p.y, p.z], i * 3));
    return a;
  };
  const p1 = build(SHAPE.cav), p2 = build(SHAPE.gm);
  const uv = new Float32Array((seg + 1) * (rad + 1) * 2);
  const idx = [];
  for (let i = 0; i <= seg; i++) for (let j = 0; j <= rad; j++) {
    uv.set([sMin + (sMax - sMin) * i / seg, j / rad], (i * (rad + 1) + j) * 2);
    if (i < seg && j < rad) {
      const a = i * (rad + 1) + j, b = a + rad + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  geo.setIndex(idx);
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const normalsOf = (arr) => {
    const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    g.computeVertexNormals();
    const n = g.attributes.normal.array;
    for (let i = 0; i <= seg; i++) {                                   // weld the seam (j = 0 and j = rad)
      const a = (i * (rad + 1)) * 3, b = (i * (rad + 1) + rad) * 3;
      for (let c = 0; c < 3; c++) { const m = (n[a + c] + n[b + c]) / 2; n[a + c] = m; n[b + c] = m; }
    }
    for (let i = 0; i < n.length; i += 3) { const l = Math.hypot(n[i], n[i + 1], n[i + 2]) || 1; n[i] /= l; n[i + 1] /= l; n[i + 2] /= l; }
    return n;
  };
  geo.setAttribute('position', new THREE.BufferAttribute(p1, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normalsOf(p1), 3));
  geo.setAttribute('aPos2', new THREE.BufferAttribute(p2, 3));
  geo.setAttribute('aNor2', new THREE.BufferAttribute(normalsOf(p2), 3));
  geo.computeBoundingSphere();
  geo.boundingSphere.radius += 0.05;
  return geo;
}

/** Where the cross-section ring sits at s (for the cut face): centre, tangent, radius, for a given morph. */
export function sectionAt(s, morph = 0) {
  const a = spine(s, SHAPE.cav), b = spine(s, SHAPE.gm);
  const P = SHAPE.cav;
  return { p: a.p.lerp(b.p, morph), t: a.t.lerp(b.t, morph).normalize(), r: P.R * profile(s, P), ridge: P.ridge };
}
export { section, profile, spine };

/** The flat cut face at s (Cavendish shape), a fan mapped onto sectionTexture(); facing +t (dir 1) or -t (dir -1). */
export function capGeometry(sc, dir = 1, n = 72) {
  const P = SHAPE.cav, { p, t, n: nn } = spine(sc, P);
  const b = new THREE.Vector3(0, 0, 1), r = P.R * profile(sc, P), ridge = P.ridge * ridgeEnvAt(sc, P);
  const pos = [p.x, p.y, p.z], uv = [0.5, 0.5], nor = [t.x * dir, t.y * dir, 0], idx = [];
  for (let j = 0; j <= n; j++) {
    const phi = j / n * Math.PI * 2, k = section(phi + Math.PI / 5, ridge);
    const d = nn.clone().multiplyScalar(Math.cos(phi)).addScaledVector(b, Math.sin(phi));
    const q = p.clone().addScaledVector(d, r * k * 1.002);
    pos.push(q.x, q.y, q.z); nor.push(t.x * dir, t.y * dir, 0);
    const kt = section(phi + Math.PI / 5, 0.42);
    uv.push(0.5 + Math.cos(phi) * 0.47 * kt, 0.5 + Math.sin(phi) * 0.47 * kt);
    if (j < n) dir > 0 ? idx.push(0, j + 1, j + 2) : idx.push(0, j + 2, j + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/**
 * The peel. opts: { instanced, morph, ripe, seed, scan }. Uniforms are returned in mat.userData.U.
 * Spots are a function of (s, v) and uSeed only, so every clone carries exactly the same freckles.
 */
export function bananaMaterial({ instanced = false, clip = false } = {}) {
  const U = {
    uMorph: { value: 0 }, uRipe: { value: 1.25 }, uSeed: { value: 3.0 }, uScan: { value: -1 }, uScanCol: { value: new THREE.Color('#6FE8FF') },
    uGlow: { value: new THREE.Vector4(0, 0, 0, 0) }, uSick: { value: 0 }, uGMCol: { value: 0 },
  };
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.48, metalness: 0, clearcoat: 0.18, clearcoatRoughness: 0.4,
    sheen: 0.25, sheenRoughness: 0.6, sheenColor: new THREE.Color('#F5D860'), envMapIntensity: 0.8,
  });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec3 aPos2; attribute vec3 aNor2; uniform float uMorph;
        ${instanced ? 'attribute vec4 aGlow; attribute float aMorphI;' : ''}
        varying vec2 vBan; varying vec4 vGlow; varying vec3 vWN; varying vec3 vWP;`)
      .replace('#include <beginnormal_vertex>', `
        float mph = uMorph${instanced ? ' + aMorphI' : ''};
        vec3 objectNormal = normalize(mix(normal, aNor2, clamp(mph, 0., 1.)));
        #ifdef USE_TANGENT
          vec3 objectTangent = vec3( tangent.xyz );
        #endif`)
      .replace('#include <begin_vertex>', `vec3 transformed = mix(position, aPos2, clamp(mph, 0., 1.)); vBan = uv;
        ${instanced ? 'vGlow = aGlow;' : 'vGlow = vec4(0.);'}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vec4 wp4 = modelMatrix * ${instanced ? 'instanceMatrix *' : ''} vec4(transformed, 1.); vWP = wp4.xyz;
        vWN = normalize(mat3(modelMatrix) * ${instanced ? 'mat3(instanceMatrix) *' : ''} objectNormal);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        ${NOISE}
        uniform float uMorph, uRipe, uSeed, uScan, uSick, uGMCol; uniform vec3 uScanCol; uniform vec4 uGlow;
        varying vec2 vBan; varying vec4 vGlow; varying vec3 vWN; varying vec3 vWP;
        vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
        vec2 h22(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
        // freckles: one jittered dot per cell, present with probability dens; returns darkness 0..1
        float spots(vec2 q, float dens, float rmax){
          vec2 i = floor(q), f = fract(q); float best = 0.;
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
            vec2 g = vec2(float(x), float(y)); vec2 o = h22(i + g + uSeed * 17.3);
            vec2 o2 = h22(i + g + uSeed * 5.1 + 3.7);
            if (o2.x > dens) continue;
            float r = rmax * (0.35 + 0.65 * o2.y * o2.y);
            vec2 d = (g + o - f) * vec2(1., 1.25);
            float dist = length(d);
            best = max(best, 1. - smoothstep(r * 0.55, r, dist));
          }
          return best;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float s = vBan.x, v = vBan.y;
        float circ = 0.115;                                             // around the finger, metres
        vec2 m = vec2(s * 0.205, v * circ);                             // metres on the peel
        float gm = clamp(max(uMorph, uGMCol), 0., 1.);
        vec3 yel = mix(lin(vec3(0.96, 0.76, 0.1)), lin(vec3(0.95, 0.74, 0.2)), gm);
        vec3 grn = lin(vec3(0.52, 0.66, 0.16));
        float green = clamp(1.05 - uRipe, 0., 1.) + smoothstep(0.17, 0.03, s) * 0.85 + smoothstep(0.86, 0.97, s) * 0.45;
        vec3 c = mix(yel, grn, clamp(green, 0., 1.));
        // the five ridges: a slightly greener, darker line
        float dr = abs(fract(v * 5. + 0.5) - 0.5);
        c = mix(c, c * vec3(0.78, 0.86, 0.6), exp(-dr * dr / 0.0018) * 0.55);
        // fine lengthwise streaks and a soft mottling
        c *= 0.93 + 0.1 * fbm(vec2(s * 9., v * 70.)) + 0.05 * vnoise(vec2(s * 30., v * 220.));
        // sugar spots (ripeness > 1): small brown freckles with a paler halo, plus a few larger soft patches
        float sp = smoothstep(1.0, 1.5, uRipe);
        float f1 = spots(m * 330., 0.32 * sp, 0.42) ;
        float f2 = spots(m * 140. + 7.3, 0.12 * sp, 0.36);
        float blot = smoothstep(0.62, 0.8, fbm(m * 60. + uSeed)) * sp * 0.6;
        vec3 brown = lin(vec3(0.33, 0.2, 0.08)), dark = lin(vec3(0.16, 0.09, 0.04));
        c = mix(c, mix(c, brown, 0.55), blot);
        c = mix(c, brown, max(f1, f2) * 0.92);
        c = mix(c, dark, max(f1, f2) * smoothstep(0.6, 1., max(f1, f2)) * 0.6);
        // the blossom-end nub and the cut stem
        c = mix(c, lin(vec3(0.13, 0.09, 0.05)), smoothstep(0.962, 0.978, s));
        c = mix(c, mix(lin(vec3(0.42, 0.42, 0.16)), lin(vec3(0.36, 0.27, 0.13)), smoothstep(0.03, -0.004, s)), smoothstep(0.05, 0.015, s));
        // disease (only for the 'sick' look): bruised brown-black blotches
        c = mix(c, lin(vec3(0.12, 0.08, 0.05)), uSick * smoothstep(0.35, 0.7, fbm(m * 25. + 3.)));
        float redF = clamp((vGlow.r - vGlow.g) * vGlow.a * 0.3 + (uGlow.r - uGlow.g) * uGlow.a * 0.3, 0., 0.85);
        c *= mix(vec3(1.), vec3(1.0, 0.22, 0.15), redF);
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.75, smoothstep(0.05, 0.015, vBan.x) + smoothstep(0.962, 0.978, vBan.x));`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec3 V = normalize(cameraPosition - vWP);
        float fres = pow(1. - abs(dot(normalize(vWN), V)), 2.5);
        // the scan: a thin bright band along the finger
        float band = exp(-pow((vBan.x - uScan) / 0.012, 2.)) * step(-0.5, uScan);
        totalEmissiveRadiance += uScanCol * band * 3.0 + uScanCol * band * fres * 4.;
        vec4 G = vGlow + uGlow;
        totalEmissiveRadiance += G.rgb * G.a * (0.06 + 2.2 * fres * fres + 0.35 * fres) + G.rgb * max(0., G.a - 1.2) * 0.45;`);
  };
  mat.customProgramCacheKey = () => 'banana' + (instanced ? 'I' : '') + (clip ? 'C' : '');
  mat.userData.U = U;
  return mat;
}

/** A hand of n fingers (two rows), as finger matrices relative to the crown (crown at origin, fingers along +X). */
export function handLayout(n = 6, seed = 1) {
  const out = [];
  const lower = Math.ceil(n * 0.55), upper = n - lower;
  for (let k = 0; k < n; k++) {
    const row = k < lower ? 0 : 1, i = row ? k - lower : k, cnt = row ? upper : lower;
    const w = cnt > 1 ? i / (cnt - 1) - 0.5 : 0;
    const fan = w * (row ? 0.5 : 0.8);
    const j = Math.sin(k * 7.1 + seed * 3.3);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(j * 0.05 + fan * 0.3, -fan, (row ? 0.16 : 0.02) + j * 0.03, 'YZX'));
    const pos = new THREE.Vector3(0.006 + Math.abs(w) * 0.004, row ? 0.026 : 0.002, w * (row ? 0.034 : 0.05));
    out.push(new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1).multiplyScalar(0.97 + 0.06 * Math.abs(Math.sin(k * 3.3 + seed)))));
  }
  return out;
}

export function crownGeometry() {
  // a fleshy cushion that the finger necks grow out of, flattened, wider than deep, with the cut stalk behind it
  const g = new THREE.SphereGeometry(1, 28, 18);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const bump = 1 + 0.06 * Math.sin(z * 9 + y * 4) ;
    x = x * 0.02 * bump - 0.006; y = y * 0.022 + 0.013; z = z * 0.034 * (1 - 0.25 * Math.max(0, -x * 30));
    p.setXYZ(i, Math.max(x, -0.03), y, z);
  }
  const stub = new THREE.CylinderGeometry(0.012, 0.016, 0.045, 16, 1, false);
  stub.rotateZ(Math.PI / 2 + 0.35); stub.translate(-0.034, 0.024, 0);
  const merged = mergeTwo(g, stub);
  merged.computeVertexNormals();
  return merged;
}

export function mergeTwo(a, b) {
  const A = a.toNonIndexed(), B = b.toNonIndexed();
  const pa = A.attributes.position.array, pb = B.attributes.position.array;
  const pos = new Float32Array(pa.length + pb.length); pos.set(pa); pos.set(pb, pa.length);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  return g;
}

export function crownMaterial() {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vOP;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float n = fbm(vOP.yz * 220.);
        vec3 c = mix(pow(vec3(0.62, 0.6, 0.24), vec3(2.2)), pow(vec3(0.42, 0.33, 0.16), vec3(2.2)), clamp(smoothstep(-0.012, -0.03, vOP.x) + n * 0.5, 0., 1.));
        c = mix(c, pow(vec3(0.2, 0.14, 0.08), vec3(2.2)), smoothstep(-0.05, -0.056, vOP.x));
        diffuseColor.rgb = c * (0.8 + 0.35 * n);`);
  };
  mat.customProgramCacheKey = () => 'crown';
  return mat;
}

/** The cut face of a banana: peel ring, cream flesh, the three-part core with the tiny black specks (ovules). */
export function sectionTexture() {
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d');
  const C = S / 2, R = S * 0.47;
  const poly = (r, ridge) => {
    g.beginPath();
    for (let j = 0; j <= 200; j++) {
      const phi = j / 200 * Math.PI * 2;
      const k = section(phi + Math.PI / 5, ridge);
      const x = C + Math.cos(phi) * r * k, y = C - Math.sin(phi) * r * k;
      j ? g.lineTo(x, y) : g.moveTo(x, y);
    }
    g.closePath();
  };
  g.clearRect(0, 0, S, S);
  poly(R, 0.42); g.fillStyle = '#E8C83A'; g.fill();                       // outer peel (yellow)
  poly(R * 0.94, 0.42); g.fillStyle = '#EFE6C2'; g.fill();               // inner peel (white pith)
  poly(R * 0.8, 0.3);                                                     // flesh
  const fg = g.createRadialGradient(C, C, R * 0.1, C, C, R * 0.8);
  fg.addColorStop(0, '#F6EBC6'); fg.addColorStop(0.6, '#F3E2B0'); fg.addColorStop(1, '#EAD49A');
  g.fillStyle = fg; g.fill();
  // the faint peel-to-flesh line and the three segments
  g.strokeStyle = 'rgba(170, 140, 70, 0.35)'; g.lineWidth = 3; poly(R * 0.8, 0.3); g.stroke();
  g.strokeStyle = 'rgba(190, 160, 90, 0.35)'; g.lineWidth = 4;
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + k * Math.PI * 2 / 3;
    g.beginPath(); g.moveTo(C, C); g.lineTo(C + Math.cos(a) * R * 0.62, C - Math.sin(a) * R * 0.62); g.stroke();
  }
  // the core: a soft darker three-lobed star
  g.fillStyle = 'rgba(214, 186, 120, 0.55)';
  g.beginPath();
  for (let j = 0; j <= 120; j++) {
    const phi = j / 120 * Math.PI * 2, r = R * (0.2 + 0.1 * Math.cos(3 * (phi - Math.PI / 2)));
    const x = C + Math.cos(phi) * r, y = C - Math.sin(phi) * r; j ? g.lineTo(x, y) : g.moveTo(x, y);
  }
  g.fill();
  // the specks: tiny dark ovules in two rows along each of the three seams
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const specks = [];
  for (let k = 0; k < 3; k++) {
    const a = Math.PI / 2 + k * Math.PI * 2 / 3;
    for (let side = -1; side <= 1; side += 2) for (let j = 0; j < 4; j++) {
      const r = R * (0.1 + 0.07 * j + 0.025 * rnd()), b = a + side * (0.2 + 0.1 * rnd()) / (0.6 + j * 0.4);
      specks.push([C + Math.cos(b) * r, C - Math.sin(b) * r, 8 + rnd() * 6]);
    }
  }
  for (const [x, y, r] of specks) {
    g.fillStyle = 'rgba(40, 26, 14, 0.95)'; g.beginPath(); g.ellipse(x, y, r, r * 0.8, rnd() * 3, 0, Math.PI * 2); g.fill();
    g.fillStyle = 'rgba(120, 90, 50, 0.35)'; g.beginPath(); g.arc(x, y, r * 1.8, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  tex.userData = { specks: specks.map(([x, y]) => [(x - C) / R, -(y - C) / R]) };
  return tex;
}

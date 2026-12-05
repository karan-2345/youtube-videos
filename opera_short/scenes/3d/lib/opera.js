// scenes/3d/lib/opera.js -- the Sydney Opera House, built the way Utzon's "spherical solution" builds it.
//
// Every shell is two mirror-image halves, and every half is a patch cut from a sphere of the same radius (75.2 m):
// a fan of great-circle ribs from the shell's foot (pedestal) up to the ridge, where the two halves meet in the hall's
// centre plane. A half is drawn in its own sphere's frame (origin = that sphere's centre), so the very same mesh can
// sit on the building (position = its centre, in the hall's frame) or on one giant sphere (rotated about its centre):
// that is the whole trick of the Short.
//
//   buildOpera(P) -> { group, halves, podium, glass, setGlass(o), setNight(k), hallOf, PT }
//   half: { group, outer, inner, home: {pos, quat}, planes (n1, n2, n3, d3 in its sphere frame), centroid, samples,
//           U: per-half uniforms { uBuild, uTile, uGlow, uFade, uLift } }
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

export const R_SPHERE = 75.2;          // m, the radius of every shell's sphere (Wikipedia; Arup: 246 ft)
export const PT = 12;                  // podium top above the water (m)
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

function circum(a, b, c) {
  const ab = b.clone().sub(a), ac = c.clone().sub(a);
  const n = ab.clone().cross(ac);
  const t1 = n.clone().cross(ab).multiplyScalar(ac.lengthSq());
  const t2 = ac.clone().cross(n).multiplyScalar(ab.lengthSq());
  return a.clone().add(t1.add(t2).multiplyScalar(1 / (2 * n.lengthSq())));
}
export function slerpDir(a, b, t) {
  const w = Math.acos(clamp(a.dot(b), -1, 1));
  if (w < 1e-6) return a.clone();
  const s = Math.sin(w);
  return a.clone().multiplyScalar(Math.sin((1 - t) * w) / s).add(b.clone().multiplyScalar(Math.sin(t * w) / s));
}

/** The right half (x > 0) of a front-facing shell: apex T, back ridge point B, foot F (all hall-local, y up from
 *  the podium). Returns the sphere centre and the ridge as a function of u. */
function solveHalf(T, B, F, R) {
  const cc = circum(T, B, F), r = cc.distanceTo(T);
  if (r >= R) throw new Error(`shell too big for the sphere: circumradius ${r.toFixed(1)}`);
  const h = Math.sqrt(R * R - r * r);
  const nh = B.clone().sub(T).cross(F.clone().sub(T)).normalize();
  const c1 = cc.clone().addScaledVector(nh, h), c2 = cc.clone().addScaledVector(nh, -h);
  const C = (c1.x + c1.y < c2.x + c2.y) ? c1 : c2;            // the centre sits inward and below
  const rr = Math.sqrt(R * R - C.x * C.x);
  const th = (P) => Math.atan2(P.y - C.y, P.z - C.z);
  const tT = th(T);
  let d = th(B) - tT;
  while (d > Math.PI) d -= 2 * Math.PI;
  while (d < -Math.PI) d += 2 * Math.PI;
  const at = (dd) => (u) => V3(0, C.y + rr * Math.sin(tT + dd * u), C.z + rr * Math.cos(tT + dd * u));
  let ridge = at(d);
  const mid = ridge(0.5), chord = T.clone().add(B).multiplyScalar(0.5);
  if (mid.y < chord.y) ridge = at(d - Math.sign(d) * 2 * Math.PI);   // the ridge arches over the top
  return { C, ridge };
}

// ------------------------------------------------------------------ materials
// Tiles: 120 mm squares on chevron "tile lids" between the ribs; the lids' edge tiles are matte buff, the rest
// glossy white (the real roof's two Höganäs tiles). Per-fragment: lid index from the fan angle, chevron rows along
// the rib, a hash per tile for a tiny tilt (the sparkle), all faded out with the pixel footprint (fwidth).
const TILE_V = `
  attribute vec4 aSh;            // rho (m from the foot along the rib), phi (fan angle), len (rib length), u
  varying vec4 vSh; varying vec3 vWP; varying vec3 vLP;
`;
const TILE_F = `
  uniform float uBuild, uTile, uGlow, uFade, uPhiMax, uNRib, uTime, uWarm, uNight, uSeed, uSeg;
  uniform vec3 uGlowCol;
  varying vec4 vSh; varying vec3 vWP; varying vec3 vLP;
  float aaStep(float e, float x){ float w = fwidth(x) * 0.75 + 1e-4; return smoothstep(e - w, e + w, x); }
  // 0 = joint, 1 = tile face, softened by the pixel footprint
  float grid(vec2 p, float joint){ vec2 f = abs(fract(p) - 0.5); vec2 w = fwidth(p) + 1e-4;
    vec2 g = smoothstep(vec2(0.5 - joint) - w, vec2(0.5 - joint) + w, f); return 1. - max(g.x, g.y); }
`;
function tileMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, metalness: 0.0, side: THREE.FrontSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${TILE_V}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSh = aSh; vLP = position;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${TILE_F}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float rho = vSh.x, phi = vSh.y, len = vSh.z, uu = vSh.w;
        // construction: ribs appear front to back, each grows from the foot; then the tiles sweep over
        float ribI = floor(phi / uPhiMax * uNRib);
        float grow = clamp(uBuild * (uNRib + 6.) - ribI * (uNRib + 6.) / uNRib, 0., 1.);
        if (rho > grow * len + 0.01 || uFade > 0.999) discard;
        if (uFade > 0.001 && vnoise3(vLP * 0.35) < uFade) discard;
        float tiled = step(rho / max(len, 1.) * 0.7 + uu * 0.3, uTile * 1.02);
        float lidW = max(sin(rho / ${R_SPHERE.toFixed(2)}) * ${R_SPHERE.toFixed(2)} * uPhiMax / uNRib, 0.2);
        float lidF = phi / uPhiMax * uNRib;                       // lids across
        float xl = fract(lidF) - 0.5;                              // -0.5..0.5 across the lid
        vec2 tp = vec2(xl * lidW / 0.124, (rho - abs(xl) * lidW * 0.85) / 0.124);
        vec2 tid = floor(tp);
        float face = grid(tp, 0.045);
        float lidEdge = 1. - smoothstep(0.0, fwidth(lidF) * 1.5 + 0.004, 0.5 - abs(xl));   // the joint between lids
        float matte = step(0.36, abs(xl));
        float th = h21(tid + floor(lidF) * 13.1 + uSeed);
        vec3 gloss = vec3(0.955, 0.952, 0.935) * (0.97 + 0.05 * th);
        vec3 buff = vec3(0.90, 0.86, 0.76) * (0.97 + 0.04 * th);
        vec3 tileC = mix(gloss, buff, matte);
        vec3 jointC = vec3(0.80, 0.78, 0.74);
        vec3 tileCol = mix(jointC, tileC, face * (1. - lidEdge * 0.5));
        // weathering: faint streaks running down the slope, a little grime toward the feet
        tileCol *= 1. - 0.05 * smoothstep(8., 0., rho) - 0.025 * vnoise(vec2(phi * 40., rho * 0.08));
        // bare concrete ribs before the tiles go on: grey, a deep groove between ribs
        float ribG = 1. - smoothstep(0.0, fwidth(lidF) * 2.5 + 0.02, 0.5 - abs(xl));
        vec3 conc = vec3(0.62, 0.6, 0.56) * (0.86 + 0.14 * vnoise3(vLP * 1.7)) * (1. - 0.45 * ribG);
        // the precast segments along each rib (about 4.5 m each, all cast in the same few moulds)
        float sq = rho / 4.5; float sjw = fwidth(sq) * 1.5 + 0.004;
        float segJ = 1. - smoothstep(0., sjw, 0.5 - abs(fract(sq) - 0.5) - 0.012);
        conc *= 1. - 0.4 * segJ;
        float segD = 0.5 - abs(fract(sq) - 0.5);
        float segLine = 1. - smoothstep(0.035, 0.035 + sjw, segD);
        vSegGlow = uSeg * (1. - tiled) * (segLine + 0.45 * ribG) * (0.55 + 0.45 * sin(sq * 1.3 - uTime * 7.));
        // the sweep edge glints as the tiles arrive
        float edge = smoothstep(0.035, 0., abs(rho / max(len, 1.) * 0.7 + uu * 0.3 - uTile * 1.02)) * step(0.001, uTile) * step(uTile, 0.999);
        diffuseColor.rgb = mix(conc, tileCol, tiled) * mix(vec3(1.), vec3(1.02, 0.99, 0.95), uWarm);
        vTileGloss = tiled * (1. - matte) * face;
        vSweep = edge;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.86, mix(0.5, 0.13, vTileGloss), step(0.5, vTileGloss + 0.5 * step(0.001, vTileGloss)));`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec2 tq = floor(vec2(vSh.y * 900., vSh.x / 0.124));
          vec3 jit = vec3(h21(tq), h21(tq + 7.3), h21(tq + 3.1)) - 0.5;
          normal = normalize(normal + jit * 0.05 * vTileGloss); }`)
      .replace('void main() {', 'float vTileGloss = 0.; float vSweep = 0.; float vSegGlow = 0.;\nvoid main() {')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlowCol * uGlow + vec3(1.0, 0.9, 0.7) * vSweep * 6. + vec3(1.0, 0.62, 0.28) * vSegGlow * 5.;`);
  };
  m.customProgramCacheKey = () => 'opera-tiles';
  return m;
}
function concreteMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ color: 0xC9BBA6, roughness: 0.9, side: THREE.DoubleSide, envMapIntensity: 0.55 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${TILE_V}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vSh = aSh; vLP = position;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${TILE_F}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float rho = vSh.x, phi = vSh.y, len = vSh.z;
        float ribI = floor(phi / uPhiMax * uNRib);
        float grow = clamp(uBuild * (uNRib + 6.) - ribI * (uNRib + 6.) / uNRib, 0., 1.);
        if (rho > grow * len + 0.01 || uFade > 0.999) discard;
        if (uFade > 0.001 && vnoise3(vLP * 0.35) < uFade) discard;
        float lidF = phi / uPhiMax * uNRib; float xl = fract(lidF) - 0.5;
        float rib = 1. - smoothstep(0.0, fwidth(lidF) * 2. + 0.06, 0.5 - abs(xl));
        float seg = grid(vec2(0., rho / 4.5), 0.03);            // precast segments, 4.5 m
        diffuseColor.rgb = vec3(0.78, 0.71, 0.62) * (0.82 + 0.18 * vnoise3(vLP * 1.3)) * (1. - 0.35 * rib) * (0.85 + 0.15 * seg);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlowCol * uGlow * 0.3;`);
  };
  m.customProgramCacheKey = () => 'opera-concrete';
  return m;
}

// ------------------------------------------------------------------ one half
function halfGeometry(S, mirror, NU, NV, TH) {
  const { C, ridge, F, R } = S;
  const Fh = F.clone().sub(C).divideScalar(R);
  const tan = (q) => q.clone().sub(Fh.clone().multiplyScalar(Fh.dot(q))).normalize();
  const tT = tan(ridge(0).sub(C).divideScalar(R));
  const pos = [], nor = [], sh = [], ipos = [], inor = [], ish = [];
  let phiMax = 0;
  const rows = [];
  for (let i = 0; i <= NU; i++) {
    const u = i / NU, Q = ridge(u), Qh = Q.clone().sub(C).divideScalar(R);
    const ang = Math.acos(clamp(Fh.dot(Qh), -1, 1)), len = ang * R;
    const phi = Math.acos(clamp(tT.dot(tan(Qh)), -1, 1));
    phiMax = Math.max(phiMax, phi);
    const row = [];
    for (let j = 0; j <= NV; j++) {
      const v = j / NV, d = slerpDir(Fh, Qh, v);
      const sx = mirror ? -1 : 1;
      pos.push(sx * d.x * R, d.y * R, d.z * R); nor.push(sx * d.x, d.y, d.z);
      ipos.push(sx * d.x * (R - TH), d.y * (R - TH), d.z * (R - TH)); inor.push(-sx * d.x, -d.y, -d.z);
      sh.push(v * len, phi, len, u); ish.push(v * len, phi, len, u);
      row.push(V3(sx * d.x, d.y, d.z));
    }
    rows.push(row);
  }
  const idx = [], iidx = [];
  const W = NV + 1;
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) {
    const a = i * W + j, b = (i + 1) * W + j, c = a + 1, d = b + 1;
    // outward winding (flipped for the mirror image)
    if (!mirror) { idx.push(a, c, b, b, c, d); iidx.push(a, b, c, b, d, c); } else { idx.push(a, b, c, b, d, c); iidx.push(a, c, b, b, c, d); }
  }
  const mk = (p, n, s, ix) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('aSh', new THREE.Float32BufferAttribute(s, 4));
    g.setIndex(ix);
    return g;
  };
  const outer = mk(pos, nor, sh, idx);
  // the inner skin plus the two cut edges (front = u 0, back = u 1): one concrete mesh
  const ep = [...ipos], en = [...inor], es = [...ish], ei = [...iidx];
  for (const i of [0, NU]) {
    const base = ep.length / 3;
    for (let j = 0; j <= NV; j++) {
      const d = rows[i][j];
      ep.push(d.x * R, d.y * R, d.z * R, d.x * (R - TH), d.y * (R - TH), d.z * (R - TH));
      const s = sh.slice(((i * W) + j) * 4, ((i * W) + j) * 4 + 4);
      es.push(...s, ...s);
      // the edge's face normal: perpendicular to the rib's plane, away from the patch
      const other = rows[i === 0 ? 1 : NU - 1][j];
      const n = d.clone().cross(rows[i][Math.min(NV, j + 1)].clone().sub(rows[i][Math.max(0, j - 1)])).normalize();
      if (n.dot(other.clone().sub(d)) > 0) n.negate();
      en.push(n.x, n.y, n.z, n.x, n.y, n.z);
    }
    for (let j = 0; j < NV; j++) { const a = base + j * 2; ei.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const inner = mk(ep, en, es, ei);
  return { outer, inner, rows, phiMax };
}

/** A shell (both halves). spec: { name, hall, zF, w, T: [y, z], B: [y, z], back (faces backwards), nRib } */
function makeShell(spec, hallFrame, R) {
  const T = V3(0, spec.T[0], spec.T[1]), B = V3(0, spec.B[0], spec.B[1]), F = V3(spec.w, 0, spec.zF);
  const S = solveHalf(T, B, F, R);
  S.F = F; S.R = R;
  const out = [];
  for (const mirror of [false, true]) {
    const NU = 44, NV = 40;
    const geo = halfGeometry(S, mirror, NU, NV, 1.25);
    const sx = mirror ? -1 : 1;
    const C = V3(sx * S.C.x, S.C.y, S.C.z);
    // the patch in its sphere frame: planes through the centre for the two cut edges, the ridge plane
    const Fh = V3(sx * (F.x - S.C.x), F.y - S.C.y, F.z - S.C.z).divideScalar(R);
    const Th = V3(sx * (T.x - S.C.x), T.y - S.C.y, T.z - S.C.z).divideScalar(R);
    const Bh = V3(sx * (B.x - S.C.x), B.y - S.C.y, B.z - S.C.z).divideScalar(R);
    const cen = V3(0, 0, 0); for (const row of geo.rows) for (const d of row) cen.add(d); cen.normalize();
    const n1 = Fh.clone().cross(Th).normalize(); if (n1.dot(cen) < 0) n1.negate();
    const n2 = Fh.clone().cross(Bh).normalize(); if (n2.dot(cen) < 0) n2.negate();
    const n3 = V3(sx, 0, 0), d3 = -S.C.x / R;
    const samples = [];
    for (let i = 0; i < geo.rows.length; i += 4) for (let j = 0; j < geo.rows[i].length; j += 5) samples.push(geo.rows[i][j]);
    for (let j = 0; j < geo.rows[0].length; j += 2) { samples.push(geo.rows[0][j]); samples.push(geo.rows[geo.rows.length - 1][j]); }
    for (let i = 0; i < geo.rows.length; i += 2) samples.push(geo.rows[i][geo.rows[i].length - 1]);
    // home: hall frame (and a half turn for the backward-facing shells)
    const q = hallFrame.quat.clone();
    if (spec.back) q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI));
    const pos = C.clone().applyQuaternion(q).add(hallFrame.origin);
    out.push({ name: spec.name + (mirror ? 'L' : 'R'), shell: spec.name, hall: spec.hall, mirror, geo, C, home: { pos, quat: q },
      planes: { n1, n2, n3, d3 }, centroid: cen, samples, F: Fh.clone(), size: Math.max(T.distanceTo(F), B.distanceTo(F)),
      nRib: spec.nRib ?? Math.round(geo.phiMax * 30), spec, apexLocal: Th.clone().multiplyScalar(R), footLocal: Fh.clone().multiplyScalar(R) });
  }
  return out;
}

// ------------------------------------------------------------------ the building
// Hall frames (x east, z north, y up; podium top at PT). The Concert Hall is the western hall, the Joan Sutherland
// Theatre the eastern one; the two splay a little toward the harbour. Shell specs are hall-local (z = the hall's axis,
// facing the harbour): foot z and half-width, apex [height, z], back ridge point [height, z].
export const SHELLS = [
  { name: 'A1', hall: 'major', zF: 38, w: 22, T: [42, 62], B: [18, 8], glass: true },
  { name: 'A2', hall: 'major', zF: 14, w: 25, T: [55, 39], B: [20, -17] },
  { name: 'A3', hall: 'major', zF: -12, w: 24, T: [47, 12], B: [17, -40] },
  { name: 'A4', hall: 'major', zF: 37, w: 19, T: [31, 60], B: [13, 18], back: true, glass: true },
  { name: 'B1', hall: 'minor', zF: 32, w: 18.5, T: [36, 53], B: [15, 6], glass: true },
  { name: 'B2', hall: 'minor', zF: 11, w: 21, T: [47, 32], B: [17, -15] },
  { name: 'B3', hall: 'minor', zF: -10, w: 20, T: [40, 9], B: [14, -34] },
  { name: 'B4', hall: 'minor', zF: 33, w: 16, T: [26, 52], B: [11, 16], back: true, glass: true },
  { name: 'C1', hall: 'rest', zF: 4, w: 11, T: [19, 17], B: [7, -12], glass: true },
  { name: 'C2', hall: 'rest', zF: 6, w: 9.5, T: [15, 18], B: [6, -6], back: true, glass: true },
];

export function buildOpera(P) {
  const R = R_SPHERE;
  const group = new THREE.Group();
  const hallFrames = {
    major: { origin: V3(-28, PT, 2), quat: new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), 0.07) },
    minor: { origin: V3(28, PT, -4), quat: new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -0.07) },
    rest: { origin: V3(-48, PT - 5, -76), quat: new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), 0.05) },
  };
  const halves = [];
  const shared = { uTime: { value: 0 }, uNight: { value: 0 }, uWarm: { value: 0 } };
  for (const spec of SHELLS) {
    for (const h of makeShell(spec, hallFrames[spec.hall], R)) {
      const U = { uBuild: { value: 1 }, uTile: { value: 1 }, uGlow: { value: 0 }, uFade: { value: 0 }, uSeg: { value: 0 }, uPhiMax: { value: h.geo.phiMax },
        uNRib: { value: h.nRib }, uGlowCol: { value: new THREE.Color('#FFB46A') }, uSeed: { value: halves.length * 7.7 }, ...shared };
      const g = new THREE.Group();
      const outer = new THREE.Mesh(h.geo.outer, tileMaterial(U)); outer.castShadow = true; outer.receiveShadow = true;
      const inner = new THREE.Mesh(h.geo.inner, concreteMaterial(U)); inner.castShadow = true; inner.receiveShadow = true;
      g.add(outer, inner);
      g.position.copy(h.home.pos); g.quaternion.copy(h.home.quat);
      group.add(g);
      halves.push(Object.assign(h, { group: g, outer, inner, U }));
    }
  }

  // ---------------------------------------------------------------- glass walls (bronze mullions, dark glass)
  const glassU = { uNight: shared.uNight, uOn: { value: 1 } };
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x2A2118, roughness: 0.05, metalness: 0.8, envMapIntensity: 1.1, side: THREE.DoubleSide, transparent: true });
  glassMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, glassU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aGl; varying vec2 vGl;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGl = aGl;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nuniform float uNight, uOn; varying vec2 vGl;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 g = vGl / vec2(2.6, 3.2); vec2 f = abs(fract(g) - 0.5); vec2 w = fwidth(g) * 1.2 + 0.003;
        float mull = max(smoothstep(0.5 - 0.035 - w.x, 0.5 - 0.035 + w.x, f.x), smoothstep(0.5 - 0.03 - w.y, 0.5 - 0.03 + w.y, f.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.12, 0.08), mull * 0.85);
        diffuseColor.a = uOn;
        float lit = uNight * (1. - mull) * (0.55 + 0.45 * vnoise(floor(g) * 0.7));`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.06, 0.45, mull);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.68, 0.36) * lit * 0.85;');
  };
  glassMat.customProgramCacheKey = () => 'opera-glass';
  const glass = new THREE.Group();
  const curtain = (pts, bottom) => {
    // a ruled surface from an edge (pts, hall-local) down to the podium (bottom(i) gives the foot of each line)
    const n = pts.length, pos = [], gl = [], ix = [];
    let s = 0;
    for (let i = 0; i < n; i++) {
      if (i > 0) s += pts[i].distanceTo(pts[i - 1]);
      const b = bottom(pts[i], i);
      pos.push(pts[i].x, pts[i].y, pts[i].z, b.x, b.y, b.z);
      gl.push(s, pts[i].y, s, b.y);
    }
    for (let i = 0; i < n - 1; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aGl', new THREE.Float32BufferAttribute(gl, 2));
    g.setIndex(ix); g.computeVertexNormals();
    return g;
  };
  const glassOf = {};
  for (const spec of SHELLS) {
    if (!spec.glass) continue;
    const [hr, hl] = halves.filter((h) => h.shell === spec.name);
    const frame = hallFrames[spec.hall];
    const q = frame.quat.clone(); if (spec.back) q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI));
    // edge points in the shell's (unrotated) hall-local frame: C + R d
    const edge = (h, i) => h.geo.rows[i].map((d) => d.clone().multiplyScalar(R).add(h.C));
    const g = new THREE.Group();
    const front = [...edge(hl, 0), ...edge(hr, 0).reverse().slice(1)];                 // F_L .. T .. F_R
    const zFoot = spec.zF + (spec.hall === 'rest' ? 2 : 5);
    const mFront = new THREE.Mesh(curtain(front, (p) => V3(p.x * 0.98, 0, Math.min(p.z, zFoot))), glassMat);
    g.add(mFront);
    g.position.copy(frame.origin); g.quaternion.copy(q);
    g.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    glass.add(g);
    glassOf[spec.name] = g;
  }
  group.add(glass);
  // the halls' cores under the shells (dark: only seen in the gaps between the shells)
  const coreM = new THREE.MeshStandardMaterial({ color: 0x4A423B, roughness: 0.85 });
  const cores = [];
  for (const [k, hw, z0, z1, h] of [['major', 17, -38, 34, 15], ['minor', 14, -33, 29, 13], ['rest', 7, -10, 14, 6]]) {
    const f = hallFrames[k];
    const g = new THREE.BoxGeometry(hw * 2, h, z1 - z0); g.translate(0, h / 2 - 0.3, 0);    // base at the podium: scale.y lowers it into the podium
    const core = new THREE.Mesh(g, coreM);
    core.position.copy(V3(0, 0, (z0 + z1) / 2).applyQuaternion(f.quat).add(f.origin)); core.quaternion.copy(f.quat);
    core.receiveShadow = true; group.add(core); cores.push(core);
  }

  // ---------------------------------------------------------------- the podium, the steps, the broadwalk
  const podium = buildPodium(P);
  group.add(podium.group);

  return {
    group, halves, glass, glassOf, glassMat, glassU, podium, hallFrames, shared, R, cores,
    setNight(k) { shared.uNight.value = k; },
  };
}

// The podium: granite-faced walls (pink-brown reconstituted granite panels), a paved top, the Monumental Steps on
// the south side, the broadwalk round the point at the water's edge.
function buildPodium() {
  const group = new THREE.Group();
  const smooth = (pts, n = 160) => new THREE.CatmullRomCurve3(pts.map(([x, z]) => V3(x, 0, z)), true, 'catmullrom', 0.3).getPoints(n);
  const shapeOf = (pts) => new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, -p.z)));
  const PODIUM = smooth([[-62, -86], [0, -88], [62, -86], [64, -30], [65, 10], [60, 52], [46, 86], [22, 102], [0, 105], [-24, 102], [-49, 86], [-63, 52], [-67, 10], [-65, -30]]);
  const WALK = smooth([[-80, -150], [0, -152], [80, -150], [80, -60], [79, 10], [74, 62], [58, 100], [28, 119], [0, 123], [-30, 119], [-62, 100], [-80, 62], [-84, 10], [-84, -60]]);
  const graniteU = { uRaw: { value: 0 } };          // 1 = the bare concrete podium of 1959-62
  const granite = (kind, rough = 0.85) => {
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: rough });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uRaw = graniteU.uRaw;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP2 = (modelMatrix * vec4(transformed, 1.)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vWP2; uniform float uRaw;`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 p = vWP2;
          ${kind === 'wall' ? `
          // vertical panels 3.6 x 1.2 m with recessed joints, warm pink-brown aggregate
          vec2 g = vec2((p.x + p.z) / 3.6, p.y / 1.2); vec2 f = abs(fract(g) - 0.5); vec2 w = fwidth(g) + 1e-3;
          float j = max(smoothstep(0.47 - w.x, 0.47 + w.x, f.x), smoothstep(0.45 - w.y, 0.45 + w.y, f.y));
          vec3 c = vec3(0.46, 0.33, 0.25) * (0.88 + 0.16 * vnoise3(p * 3.1) + 0.05 * h21(floor(g)));
          diffuseColor.rgb = mix(c, c * 0.7, j);`
          : kind === 'top' ? `
          // paving: 1.2 m granite slabs in courses, lighter pink-grey
          vec2 g = p.xz / vec2(1.2, 0.6); g.x += floor(g.y) * 0.5; vec2 f = abs(fract(g) - 0.5); vec2 w = fwidth(g) + 1e-3;
          float j = max(smoothstep(0.47 - w.x, 0.47 + w.x, f.x), smoothstep(0.44 - w.y, 0.44 + w.y, f.y));
          vec3 c = vec3(0.60, 0.47, 0.36) * (0.9 + 0.12 * vnoise3(p * 2.3) + 0.05 * h21(floor(g)));
          diffuseColor.rgb = mix(c, c * 0.7, j * 0.8);`
          : `
          vec3 c = vec3(0.58, 0.47, 0.38) * (0.88 + 0.14 * vnoise3(p * 2.7));
          diffuseColor.rgb = c;`}
          // 1959: raw grey concrete, formwork marks, wet patches
          vec3 raw = vec3(0.47, 0.46, 0.44) * (0.8 + 0.25 * vnoise3(p * 0.9) + 0.08 * vnoise3(p * 9.));
          raw *= 1. - 0.18 * smoothstep(0.46, 0.5, abs(fract(p.y / 1.5) - 0.5));
          diffuseColor.rgb = mix(diffuseColor.rgb, raw, uRaw);`);
    };
    m.customProgramCacheKey = () => 'granite-' + kind;
    return m;
  };
  const wallM = granite('wall'), topM = granite('top', 0.75), stepM = granite('step', 0.8);
  // podium block: from the broadwalk (y 3) to the top (PT)
  const pod = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeOf(PODIUM), { depth: PT - 3, bevelEnabled: false, curveSegments: 1 }), [topM, wallM]);
  pod.rotation.x = -Math.PI / 2; pod.position.y = 3;
  pod.castShadow = true; pod.receiveShadow = true;
  group.add(pod);
  // the broadwalk at the water: a slab from below the water up to y 3, with a seawall
  const walk = new THREE.Mesh(new THREE.ExtrudeGeometry(shapeOf(WALK), { depth: 7, bevelEnabled: false, curveSegments: 1 }), [topM, wallM]);
  walk.rotation.x = -Math.PI / 2; walk.position.y = -4; walk.receiveShadow = true;
  group.add(walk);
  // the Monumental Steps: 36 steps from the forecourt (y 3) up to the podium (PT), 92 m wide
  const steps = new THREE.Group();
  const NST = 36, rise = (PT - 3) / NST, run = 0.62;
  for (let k = 0; k < NST; k++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(92, rise * (k + 1), run * (NST - k)), stepM);
    b.position.set(0, 3 + rise * (k + 1) / 2, -86 - run * (NST - k) / 2);
    b.castShadow = true; b.receiveShadow = true;
    steps.add(b);
  }
  group.add(steps);
  // the forecourt and the land to the south (Bennelong Point joins the city)
  const fore = new THREE.Mesh(new THREE.BoxGeometry(220, 7, 140), topM);
  fore.position.set(0, -0.5, -205); fore.receiveShadow = true; group.add(fore);
  return { group, PODIUM, WALK, steps, graniteU };
}

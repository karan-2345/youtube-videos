// scenes/3d/lib/pantheon.js -- the Pantheon in Rome as a cutaway model (metres; floor at y = 0, the rotunda's axis on y).
//
//   The rotunda: an interior 43.3 m across and as tall (a sphere fits inside), the dome springing at 21.65 m from a
//   drum wall 6.25 m thick; outside, the drum with three cornices, six step rings and the shallow lead-covered cap; the
//   oculus 8.7 m across at the crown, its rim about 1.2 m thick. Inside: 140 coffers (5 rings of 28), the attic zone,
//   the entablature, niches with columns, aediculae, the opus sectile floor. In front: the intermediate block and the
//   portico (16 columns, the AGRIPPA inscription, the pediment).
//
//   A quarter of the rotunda (the wedge facing the camera, azimuth 337.5 -> 67.5 deg, between niches) is cut away. The
//   two section faces carry the concrete: mortar with aggregate graded by height (heavy stone low, tuff and broken
//   brick in the middle, pumice at the top), with shader controls for filling each band, highlights, the heavy-all-the-
//   way-up variant, a stress map, ghost rebar and force arrows.
//
// Lathe convention: a profile point (r, y) at angle phi sits at (r sin phi, y, r cos phi); phi = 0 is +z, 90 deg +x.
import * as THREE from 'three';
import { patch, mulberry } from './common.js';

export const PAN = {
  R: 21.65,              // interior radius = springing height = dome radius
  RO: 27.9,              // drum outer radius (wall 6.25 m)
  OC: 4.35,              // oculus radius (8.7 m)
  PHI0: 67.5 * Math.PI / 180,      // the kept part starts here...
  PHIL: 270 * Math.PI / 180,       // ...and runs 270 deg (the cut wedge is centred on phi = 22.5 deg)
  CAP_C: 16.36, CAP_R: 28.08,      // outer cap: a sphere through the last step ring and the oculus rim
  BAND: [26.0, 36.6],              // aggregate band boundaries (y): heavy stone | tuff + brick | pumice
};
const { R, RO, OC } = PAN;
const DEG = Math.PI / 180;

export const innerY = (r) => R + Math.sqrt(Math.max(0, R * R - r * r));
export const outerY = (r) => PAN.CAP_C + Math.sqrt(Math.max(0, PAN.CAP_R * PAN.CAP_R - r * r));
export const polar = (r, y, phi) => new THREE.Vector3(r * Math.sin(phi), y, r * Math.cos(phi));
export const CUT_A = PAN.PHI0, CUT_B = PAN.PHI0 + PAN.PHIL;        // the two section planes

// ---------------------------------------------------------------- profiles
export function outerProfile() {
  const p = [[RO, 0]];
  for (const [y0, y1, d] of [[12.2, 13.0, 0.45], [20.1, 20.9, 0.4], [28.8, 29.6, 0.6]]) {
    p.push([RO, y0], [RO + d * 0.6, y0 + 0.08], [RO + d, y0 + 0.25], [RO + d, y1 - 0.1], [RO + d * 0.3, y1], [RO, y1]);
  }
  let r = RO - 0.6, y = 29.6;
  p.push([r, y]);
  for (let i = 0; i < 6; i++) { p.push([r, y + 0.9]); r -= 1.05; y += 0.9; p.push([r, y]); }
  // the cap, from (21.0, 35.0) to the oculus rim
  const a0 = Math.asin(21.0 / PAN.CAP_R), a1 = Math.asin(OC / PAN.CAP_R);
  for (let i = 1; i <= 40; i++) { const a = a0 + (a1 - a0) * i / 40; p.push([PAN.CAP_R * Math.sin(a), PAN.CAP_C + PAN.CAP_R * Math.cos(a)]); }
  return p;
}
export function innerProfile() {
  // from the oculus' inner rim down the dome, the attic, the entablature, to the floor
  const p = [];
  const e1 = Math.acos(OC / R);
  for (let i = 0; i <= 60; i++) { const e = e1 * (1 - i / 60); p.push([R * Math.cos(e), R + R * Math.sin(e)]); }
  p.push([R - 0.35, 21.65], [R - 0.35, 21.1], [R, 21.0]);           // springing cornice
  p.push([R, 12.6], [R - 0.5, 12.6], [R - 0.5, 10.9], [R, 10.9]);    // entablature
  p.push([R, 0]);
  return p;
}

// ---------------------------------------------------------------- geometry helpers
function lathe(points, phi0, phiL, segs) {
  const g = new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), segs, phi0, phiL);
  return g;
}
/** A horizontal ring sector (up-facing), r0 -> r1. */
export function sector(r0, r1, phi0, phiL, y, segs = 96, rings = 1) {
  const pos = [], idx = [];
  for (let j = 0; j <= rings; j++) {
    const r = r0 + (r1 - r0) * j / rings;
    for (let i = 0; i <= segs; i++) { const v = polar(r, y, phi0 + phiL * i / segs); pos.push(v.x, v.y, v.z); }
  }
  const W = segs + 1;
  for (let j = 0; j < rings; j++) for (let i = 0; i < segs; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx); g.computeVertexNormals();
  // make sure it faces up
  const n = g.attributes.normal; if (n.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]]; g.setIndex(idx); g.computeVertexNormals(); }
  return g;
}

/** A flat section face: the polygon (r, y) placed in the plane at angle phi; uv = (r, y) for the concrete shader. */
function sectionFace(poly, phi, facing) {
  const shape = new THREE.Shape(poly.map(([r, y]) => new THREE.Vector2(r, y)));
  const g = new THREE.ShapeGeometry(shape);
  const p = g.attributes.position, uv = g.attributes.uv;
  const n = new THREE.Vector3(Math.cos(phi), 0, -Math.sin(phi)).multiplyScalar(facing);
  const nor = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const r = p.getX(i), y = p.getY(i);
    uv.setXY(i, r, y);
    const v = polar(r, y, phi); p.setXYZ(i, v.x, v.y, v.z);
    nor[i * 3] = n.x; nor[i * 3 + 1] = n.y; nor[i * 3 + 2] = n.z;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  // winding: make the triangles face `n`
  const idx = g.index.array, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  a.fromBufferAttribute(p, idx[0]); b.fromBufferAttribute(p, idx[1]); c.fromBufferAttribute(p, idx[2]);
  const fn = b.clone().sub(a).cross(c.clone().sub(a));
  if (fn.dot(n) < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  return g;
}

// ---------------------------------------------------------------- GLSL
export const MARBLE = `
  vec3 marble(vec2 q, vec3 base, vec3 vein, float sc){
    float t = fbm(q * sc) * 2.0 + fbm(q * sc * 3.1 + 7.) * 0.6;
    float v = 1. - smoothstep(0.0, 0.09, abs(sin(q.x * sc * 0.7 + q.y * sc * 0.25 + t * 4.)));
    return mix(base * (0.92 + 0.12 * fbm(q * sc * 5.)), vein, v * 0.55);
  }`;

const SECTION_FRAG = `
  uniform vec3 uFill, uHi; uniform float uSweep, uHeavy, uStress, uStressK, uRebar, uFlow, uT, uFace, uBand0, uBand1, uTint, uSec;
  varying vec2 vProf;
  // nearest aggregate piece: x = edge distance (F2 - F1), y = id, z = appear amount
  vec3 agg(vec2 p, float cell, float seed, float fill, float y0, float y1, float roundness){
    vec2 g = floor(p / cell); vec2 f = p / cell - g;
    float F1 = 9., F2 = 9.; float id = 0.; float kk = 0.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j));
      float h = h21(g + o + seed);
      float h2 = h21(g + o + seed + 31.7);
      vec2 c0 = (g + o + 0.15 + 0.7 * vec2(h, h2)) * cell;       // the piece's centre, world units
      float rank = clamp((c0.y - y0) / max(y1 - y0, 1.), 0., 1.) * 0.75 + h2 * 0.25;
      float k = clamp((fill - rank) / 0.12, 0., 1.);
      vec2 pt = o + 0.15 + 0.7 * vec2(h, h2) + vec2(0., (1. - k) * 0.8);   // drops in from above
      vec2 d = pt - f; d.x *= 1. + 0.5 * (h - 0.5);
      float dd = length(d) / max(k, 0.001);
      if (dd < F1) { F2 = F1; F1 = dd; id = h * 0.7 + h2 * 0.3; kk = k; } else if (dd < F2) F2 = dd;
    }
    float edge = mix(F2 - F1, 0.62 - F1, roundness);
    return vec3(edge, id, kk);
  }
  vec3 heat(float s){
    s = clamp(s, 0., 1.2);
    vec3 c = mix(vec3(0.10, 0.35, 0.95), vec3(0.10, 0.85, 0.75), smoothstep(0.0, 0.3, s));
    c = mix(c, vec3(0.95, 0.88, 0.20), smoothstep(0.3, 0.62, s));
    c = mix(c, vec3(1.0, 0.25, 0.10), smoothstep(0.62, 0.95, s));
    return c;
  }`;

function sectionMaterial(face) {
  const U = {
    uFill: { value: new THREE.Vector3(1, 1, 1) }, uHi: { value: new THREE.Vector3(0, 0, 0) }, uSweep: { value: -10 },
    uHeavy: { value: 0 }, uStress: { value: 0 }, uStressK: { value: 1 }, uRebar: { value: 0 }, uFlow: { value: 0 },
    uT: { value: 0 }, uFace: { value: face }, uBand0: { value: PAN.BAND[0] }, uBand1: { value: PAN.BAND[1] }, uTint: { value: 1 },
    uSec: { value: 1 },
  };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.93, metalness: 0, side: THREE.DoubleSide });
  patch(m, {
    uniforms: U,
    vHead: 'varying vec2 vProf;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvProf = uv;' },
    fHead: SECTION_FRAG,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 q = vProf + vec2(uFace * 13.7, 0.);
        float y = vProf.y, r = vProf.x;
        // which band (soft edges); the heavy variant pushes band 0 up to uHeavy's height
        float hY = mix(-1., 48., uHeavy);
        float b0 = 1. - smoothstep(uBand0 - 0.25, uBand0 + 0.25, y);
        float b2 = smoothstep(uBand1 - 0.25, uBand1 + 0.25, y);
        float b1 = 1. - b0 - b2;
        float hv = 1. - smoothstep(hY - 0.4, hY + 0.4, y);           // 1 where the heavy variant has reached
        b0 = max(b0, hv); b1 *= 1. - hv; b2 *= 1. - hv;
        // mortar: lime and volcanic ash, a warm grey with fine sand
        vec3 mortar = vec3(0.74, 0.70, 0.63) * (0.88 + 0.16 * fbm(q * 9.)) * (0.94 + 0.08 * vnoise(q * 60.));
        vec3 col = mortar;
        // band 0: heavy stone, big angular pieces (dark, exaggerated)
        float f0 = max(uFill.x, hv);
        vec3 a0 = agg(q, 0.62, 1., f0, 0., uBand0 + (hY > uBand0 ? hY - uBand0 : 0.), 0.15);
        float s0 = smoothstep(0.05, 0.11, a0.x) * step(0.22, a0.y) * step(0.01, a0.z);
        vec3 c0 = mix(vec3(0.42, 0.40, 0.37), vec3(0.34, 0.30, 0.26), a0.y) * (0.8 + 0.3 * fbm(q * 14. + a0.y * 9.));
        c0 = mix(vec3(0.62, 0.58, 0.50) * (0.85 + 0.25 * fbm(q * 14.)), c0, uTint);
        // band 1: tuff (ochre, rounded) and broken brick (terracotta, flat)
        vec3 a1 = agg(q * vec2(1., 1.25), 0.48, 7., uFill.y, uBand0, uBand1, 0.35);
        float s1 = smoothstep(0.05, 0.1, a1.x) * step(0.18, a1.y) * step(0.01, a1.z);
        float brick = step(0.55, fract(a1.y * 7.3));
        vec3 c1 = mix(vec3(0.80, 0.64, 0.36) * (0.85 + 0.25 * fbm(q * 11.)), vec3(0.70, 0.33, 0.20) * (0.85 + 0.2 * vnoise(q * 40.)), brick);
        c1 = mix(mix(vec3(0.70, 0.64, 0.52), vec3(0.62, 0.42, 0.32), brick), c1, uTint);
        // band 2: pumice, pale and full of holes
        vec3 a2 = agg(q, 0.40, 13., uFill.z, uBand1, 46., 0.75);
        float s2 = smoothstep(0.03, 0.09, a2.x) * step(0.16, a2.y) * step(0.01, a2.z);
        float pits = smoothstep(0.55, 0.75, vnoise(q * 38. + a2.y * 13.));
        vec3 c2 = vec3(0.93, 0.91, 0.86) * (0.9 + 0.1 * fbm(q * 20.)) * (1. - 0.55 * pits);
        col = mix(col, c0, s0 * b0);
        col = mix(col, c1, s1 * b1);
        col = mix(col, c2, s2 * b2);
        // the band tint (exaggerated, labelled on screen) and highlights
        vec3 tint0 = vec3(0.55, 0.42, 0.36), tint1 = vec3(0.95, 0.66, 0.38), tint2 = vec3(0.86, 0.92, 1.0);
        vec3 tint = tint0 * b0 + tint1 * b1 + tint2 * b2;
        col *= mix(vec3(1.), tint * 1.25, 0.25 * uTint);
        float hi = uHi.x * b0 + uHi.y * b1 + uHi.z * b2;
        col = mix(col, col * 1.35 + tint * 0.12, hi);
        // ghost rebar (what it does NOT have)
        vec2 rg = abs(fract(vProf / 1.4) - 0.5) * 1.4;
        float bar = 1. - smoothstep(0.035, 0.07, min(rg.x, rg.y));
        col = mix(col, vec3(0.55, 0.30, 0.18), bar * uRebar * 0.9);
        // stress map
        float e = atan(max(y - ${PAN.R.toFixed(2)}, 0.), max(r, 0.01));
        float sReal = y > ${PAN.R.toFixed(2)} ? 0.18 + 0.42 * (1. - e / 1.37) : 0.60 + 0.12 * (${PAN.R.toFixed(2)} - y) / ${PAN.R.toFixed(2)};
        float sv = sReal * uStressK;
        float iso = 1. - smoothstep(0.0, 0.06, abs(fract(sv * 8.) - 0.5) * 2. - 0.88);
        col = mix(col, heat(sv) * (0.75 + 0.25 * iso), uStress * 0.82);
        diffuseColor.rgb = col;`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        // the sweep: a glowing line climbing the section (the hook)
        float sw = exp(-abs(vProf.y - uSweep) * 1.6) * step(-5., uSweep);
        totalEmissiveRadiance += vec3(1.0, 0.82, 0.55) * sw * 0.9;
        // force arrows: chevrons flowing down the middle of the wall, from the crown to the ground
        {
          float yy = vProf.y, rr = vProf.x;
          float across, sflow;
          if (yy > ${PAN.R.toFixed(2)}) {
            float ee = atan(yy - ${PAN.R.toFixed(2)}, rr);
            float dist = length(vec2(rr, yy - ${PAN.R.toFixed(2)}));
            float th = mix(6.25, 1.2, clamp(ee / 1.37, 0., 1.));
            across = (dist - ${PAN.R.toFixed(2)}) / th;
            sflow = (1.5708 - ee) * (${PAN.R.toFixed(2)} + th * 0.5);
          } else {
            across = (rr - ${PAN.R.toFixed(2)}) / 6.25;
            sflow = 1.5708 * 24.8 + (${PAN.R.toFixed(2)} - yy);
          }
          float f = fract(sflow / 2.6 - uT * 0.55);
          float ac = (across - 0.5);
          float chev = 1. - smoothstep(0.035, 0.075, abs(f - 0.5 + abs(ac) * 0.55));
          chev *= 1. - smoothstep(0.30, 0.36, abs(ac));
          totalEmissiveRadiance += vec3(1.0, 0.86, 0.5) * chev * uFlow * 2.2;
        }`,
    },
  });
  m.userData.U = U;
  return m;
}

// ---------------------------------------------------------------- coffers (5 rings of 28) on the inner dome
const RINGS = [[3.5, 16.5], [18.0, 28.6], [30.0, 39.6], [41.0, 49.6], [51.0, 58.6]];   // elevation (deg), bottom -> top
const RING_DEPTH = [1.15, 1.0, 0.85, 0.72, 0.6];
function innerDome(phi0, phiL) {
  const nA = Math.round(28 * 22 * phiL / (2 * Math.PI)), nE = 210;
  const e1 = Math.acos(OC / R);
  const pos = [], dir = [], disp = [], idx = [], ring = [], col = [];
  // elevation samples: denser where the coffers are
  const es = [];
  for (let j = 0; j <= nE; j++) { const u = j / nE; es.push(e1 * (u < 0.85 ? (u / 0.85) * (62 / (e1 / DEG)) : (62 / (e1 / DEG)) + (u - 0.85) / 0.15 * (1 - 62 / (e1 / DEG)))); }
  const colW = 2 * Math.PI / 28;
  for (let j = 0; j <= nE; j++) {
    const e = es[j], ed = e / DEG;
    let k = -1, v = 0;
    for (let q = 0; q < 5; q++) if (ed >= RINGS[q][0] && ed <= RINGS[q][1]) { k = q; v = (ed - RINGS[q][0]) / (RINGS[q][1] - RINGS[q][0]); }
    for (let i = 0; i <= nA; i++) {
      const phi = phi0 + phiL * i / nA;
      const o = new THREE.Vector3(Math.cos(e) * Math.sin(phi), Math.sin(e), Math.cos(e) * Math.cos(phi));
      pos.push(o.x * R, R + o.y * R, o.z * R); dir.push(o.x, o.y, o.z);
      let d = 0, c = 0;
      if (k >= 0) {
        const pc = ((phi % colW) + colW) % colW / colW;           // 0..1 across a column
        c = Math.floor(((phi / colW) % 28 + 28) % 28);
        const wM = R * Math.cos(e) * colW, hM = R * (RINGS[k][1] - RINGS[k][0]) * DEG;   // metres
        const mu = Math.min(pc - 0.13, 0.87 - pc) * wM, mv = Math.min(v, 1 - v) * hM;
        const m = Math.min(mu, mv);
        const st = (x, a) => Math.min(1, Math.max(0, (x - a) / 0.07));
        d = RING_DEPTH[k] * (0.34 * st(m, 0.0) + 0.33 * st(m, 0.26) + 0.33 * st(m, 0.52));
      }
      disp.push(d); ring.push(k); col.push(c);
    }
  }
  const W = nA + 1;
  for (let j = 0; j < nE; j++) for (let i = 0; i < nA; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // the fully carved surface, for its normals
  const g1 = g.clone();
  const p1 = g1.attributes.position;
  for (let i = 0; i < p1.count; i++) p1.setXYZ(i, pos[i * 3] + dir[i * 3] * disp[i], pos[i * 3 + 1] + dir[i * 3 + 1] * disp[i], pos[i * 3 + 2] + dir[i * 3 + 2] * disp[i]);
  g1.computeVertexNormals();
  g.setAttribute('aN1', new THREE.BufferAttribute(g1.attributes.normal.array.slice(), 3));
  g.setAttribute('aDir', new THREE.Float32BufferAttribute(dir, 3));
  g.setAttribute('aDisp', new THREE.Float32BufferAttribute(disp, 1));
  g.setAttribute('aRing', new THREE.Float32BufferAttribute(ring, 1));
  g.setAttribute('aCol', new THREE.Float32BufferAttribute(col, 1));
  // inward-facing check: the normal at a vertex should point to the axis/centre
  const nn = g.attributes.normal;
  if (nn.getX(W * 5 + 3) * dir[(W * 5 + 3) * 3] + nn.getY(W * 5 + 3) * dir[(W * 5 + 3) * 3 + 1] + nn.getZ(W * 5 + 3) * dir[(W * 5 + 3) * 3 + 2] > 0) {
    const ia = g.index.array; for (let i = 0; i < ia.length; i += 3) { const t = ia[i + 1]; ia[i + 1] = ia[i + 2]; ia[i + 2] = t; }
    g.computeVertexNormals(); g1.index.array.set(ia); g1.computeVertexNormals();
    g.setAttribute('aN1', new THREE.BufferAttribute(g1.attributes.normal.array.slice(), 3));
  }
  return g;
}

function cofferMaterial() {
  const U = { uCof: { value: 1 }, uRemove: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color('#C9C1B2'), roughness: 0.9, side: THREE.DoubleSide });
  patch(m, {
    uniforms: U,
    vHead: 'attribute vec3 aN1; attribute vec3 aDir; attribute float aDisp; attribute float aRing; attribute float aCol; uniform float uCof; varying float vD; varying float vRing; varying vec3 vOp; varying float vK;',
    vert: {
      '#include <beginnormal_vertex>': `
        float kc = aRing < 0. ? 1. : clamp(uCof * 6.2 - aRing - aCol * 0.012, 0., 1.);
        kc = kc * kc * (3. - 2. * kc);
        vec3 objectNormal = normalize(mix(normal, aN1, kc));
        #ifdef USE_TANGENT
        vec3 objectTangent = vec3( tangent.xyz );
        #endif`,
      '#include <begin_vertex>': `vec3 transformed = position + aDir * aDisp * kc; vD = aDisp * kc; vRing = aRing; vOp = position; vK = kc;`,
    },
    fHead: 'varying float vD; varying float vRing; varying vec3 vOp; varying float vK; uniform float uRemove;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float dd = vD;
        diffuseColor.rgb *= (0.86 + 0.14 * fbm(vOp.xz * 0.9 + vOp.y * 0.3)) * (0.95 + 0.05 * vnoise3(vOp * 6.));
        diffuseColor.rgb *= 1. - 0.18 * smoothstep(0.1, 1.0, dd);          // the recesses a shade darker
        // the stucco ribs between coffers stay a touch lighter
        diffuseColor.rgb *= 1.0 + 0.05 * (1. - smoothstep(0.0, 0.05, dd)) * step(0., vRing);`,
    },
  });
  m.userData.U = U;
  return m;
}

// ---------------------------------------------------------------- the other surfaces
function interiorWallMaterial() {
  // marble revetment: pavonazzetto panels in giallo antico frames on the lower order; the attic with porphyry panels
  // and blind windows; plain plaster above the springing cornice
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, side: THREE.DoubleSide });
  patch(m, {
    vHead: 'varying vec3 vWp;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: `varying vec3 vWp; ${MARBLE}`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float az = atan(vWp.x, vWp.z); float s = az * ${PAN.R.toFixed(2)}; float y = vWp.y;
        vec2 q = vec2(s, y);
        vec3 pav = marble(q, vec3(0.90, 0.87, 0.84), vec3(0.45, 0.30, 0.38), 0.9);
        vec3 gia = marble(q + 3., vec3(0.86, 0.70, 0.42), vec3(0.62, 0.44, 0.22), 1.3);
        vec3 por = vec3(0.45, 0.12, 0.12) * (0.85 + 0.25 * fbm(q * 6.)) + 0.06 * step(0.8, vnoise(q * 60.));
        vec3 grn = vec3(0.30, 0.36, 0.30) * (0.85 + 0.25 * fbm(q * 5.));
        vec3 c = pav;
        if (y < 10.9) {
          // panels 2.6 m wide, frames of giallo antico, a porphyry disc in every other panel
          float px = fract(s / 2.6), py = y / 10.9;
          float frame = step(px, 0.07) + step(0.93, px) + step(py, 0.06) + step(0.95, py) + step(abs(py - 0.42), 0.02);
          c = mix(pav, gia, clamp(frame, 0., 1.));
          vec2 dc = vec2((px - 0.5) * 2.6, (py - 0.7) * 10.9);
          float disc = (1. - step(0.65, length(dc))) * step(0.5, fract(s / 5.2));
          c = mix(c, por, disc);
          c = mix(c, vec3(0.25, 0.24, 0.23), step(y, 0.35));          // the skirting
        } else if (y < 12.6) {
          c = marble(q, vec3(0.92, 0.90, 0.86), vec3(0.6), 0.7) * (0.9 + 0.1 * step(0.5, fract(y * 3.)));
        } else if (y < 21.0) {
          // the attic: porphyry panels between pilasters, and blind windows
          float px = fract(s / 3.4), py = (y - 12.6) / 8.4;
          float pil = step(px, 0.12) + step(0.88, px);
          float win = step(0.22, px) * step(px, 0.78) * step(0.18, py) * step(py, 0.78) * step(0.5, fract(s / 6.8));
          c = mix(pav, por, step(0.2, px) * step(px, 0.8) * step(0.12, py) * step(py, 0.84) * (1. - win));
          c = mix(c, grn, step(0.27, px) * step(px, 0.73) * step(0.3, py) * step(py, 0.66) * (1. - win));
          c = mix(c, vec3(0.16, 0.14, 0.13), win);
          c = mix(c, marble(q, vec3(0.93, 0.92, 0.89), vec3(0.6), 1.), clamp(pil, 0., 1.));
          c = mix(c, vec3(0.9, 0.88, 0.84), step(0.95, py) + step(py, 0.04));
        } else {
          c = vec3(0.86, 0.83, 0.78);
        }
        diffuseColor.rgb = c;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = vWp.y < 12.6 ? 0.32 : 0.75;`,
    },
  });
  return m;
}

export function floorMaterial() {
  // opus sectile: a grid of squares, alternately holding a porphyry/granite disc and a smaller square of giallo antico,
  // in pavonazzetto bands; wet under the oculus when it rains
  const U = { uWet: { value: 0 }, uT: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0, side: THREE.DoubleSide });
  patch(m, {
    uniforms: U,
    vHead: 'varying vec3 vWp;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: `varying vec3 vWp; uniform float uWet, uT; ${MARBLE}`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 q = vWp.xz;
        float cs = 2.45;
        vec2 cell = floor(q / cs + 0.5); vec2 f = (q / cs + 0.5) - cell - 0.5;
        vec3 pav = marble(q, vec3(0.88, 0.85, 0.82), vec3(0.5, 0.38, 0.44), 0.8);
        vec3 gia = marble(q + 5., vec3(0.84, 0.68, 0.38), vec3(0.6, 0.42, 0.2), 1.2);
        vec3 por = vec3(0.42, 0.11, 0.11) * (0.85 + 0.25 * fbm(q * 8.)) + 0.05 * step(0.82, vnoise(q * 70.));
        vec3 gra = vec3(0.36, 0.38, 0.38) * (0.8 + 0.3 * vnoise(q * 40.));
        float alt = mod(cell.x + cell.y, 2.);
        float band = step(0.44, max(abs(f.x), abs(f.y)));
        vec3 c = pav;
        if (alt < 0.5) {
          float d = length(f);
          c = mix(gra, por, step(mod(cell.x, 4.) , 1.5));
          c = mix(pav * 0.96, c, 1. - step(0.36, d));
        } else {
          c = mix(pav * 0.96, gia, 1. - step(0.27, max(abs(f.x), abs(f.y))));
        }
        c = mix(c, pav, band);
        c *= 0.97 + 0.06 * fbm(q * 0.4);
        // dark joints
        vec2 jf = abs(fract(q / cs + 0.5) - 0.5);
        c *= 1. - 0.25 * (1. - smoothstep(0.0, 0.006, 0.5 - max(jf.x, jf.y)));
        float rr = length(q);
        float wet = uWet * (1. - smoothstep(4.0, 7.5, rr + 0.8 * fbm(q * 0.8)));
        c *= 1. - 0.28 * wet;
        diffuseColor.rgb = c;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        float rr2 = length(vWp.xz);
        float wet2 = uWet * (1. - smoothstep(4.0, 7.5, rr2 + 0.8 * fbm(vWp.xz * 0.8)));
        roughnessFactor = mix(0.28, 0.04, wet2);`,
    },
  });
  m.userData.U = U;
  return m;
}

function exteriorMaterial(block = false) {
  // the drum: Roman brick with patches of the old stucco; cornices of white stone; the step rings in lime render;
  // the cap in lead sheets with radial seams
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  patch(m, {
    vHead: 'varying vec3 vWp; varying vec3 vNw;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvWp = (modelMatrix * vec4(transformed, 1.)).xyz; vNw = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: 'varying vec3 vWp; varying vec3 vNw;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float rr = length(vWp.xz), y = vWp.y, az = atan(vWp.x, vWp.z);
        vec2 q = vec2(az * rr, y);
        vec3 c;
        bool blk = ${block ? 'true' : 'false'};
        if (blk) { float fy = y; q = vec2(vWp.z + vWp.x, y); rr = 0.; }
        if ((!blk && rr > ${(PAN.RO + 0.05).toFixed(2)} && y < 30.) || (blk && (abs(y - 12.6) < 0.4 || abs(y - 20.5) < 0.4 || y > 29.2))) {
          c = vec3(0.86, 0.83, 0.76) * (0.85 + 0.2 * fbm(q * 2.));                // cornices
          c *= 1. - 0.25 * smoothstep(0.4, 0.8, fbm(q * vec2(0.5, 3.)));          // weathering streaks
        } else if (y < 29.7 || blk) {
          // brick: thin Roman bricks, 4.5 cm courses in mortar; old stucco patches; blind relieving arches
          vec2 b = vec2(q.x / 0.6, y / 0.065); float row = floor(b.y);
          float bx = fract(b.x + 0.5 * mod(row, 2.));
          float mortar = step(0.8, fract(b.y)) + step(0.96, bx);
          vec3 brick = vec3(0.64, 0.42, 0.30) * (0.8 + 0.35 * h21(vec2(floor(b.x + 0.5 * mod(row, 2.)), row)));
          c = mix(brick, vec3(0.62, 0.58, 0.52), clamp(mortar, 0., 1.) * 0.7);
          float st = smoothstep(0.55, 0.62, fbm(q * 0.12 + 3.));
          c = mix(c, vec3(0.78, 0.72, 0.62) * (0.85 + 0.2 * fbm(q * 3.)), st * 0.8);
          float arch = abs(length(vec2(mod(q.x, 9.) - 4.5, (y - 22.)) * vec2(1., 1.)) - 4.2);
          c *= 1. - 0.18 * (1. - smoothstep(0.08, 0.18, arch)) * step(22., y);
          c *= 0.82 + 0.18 * smoothstep(0., 3., y);                               // grime at the foot
        } else if (!blk && rr > 20.95 && y < 35.05) {
          c = vec3(0.80, 0.78, 0.73) * (0.85 + 0.2 * fbm(q * 1.5));                // step rings, lime render
          c *= 1. - 0.3 * smoothstep(0.5, 0.85, fbm(q * vec2(0.3, 4.)));
        } else {
          // lead sheets: radial seams every 2.4 m at the base, rings every 2 m
          float seamA = abs(fract(az * 26. / 3.14159) - 0.5);
          float seamR = abs(fract(rr / 2.1) - 0.5);
          c = vec3(0.47, 0.49, 0.50) * (0.85 + 0.2 * fbm(q * 0.8)) * (0.9 + 0.1 * vnoise(q * 9.));
          c *= 1. - 0.25 * (1. - smoothstep(0.0, 0.035, seamA)) - 0.18 * (1. - smoothstep(0.0, 0.03, seamR));
          c = mix(c, vec3(0.62, 0.66, 0.64), 0.25 * smoothstep(0.5, 0.8, fbm(q * 0.3)));  // white lead bloom
        }
        diffuseColor.rgb = c;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = (length(vWp.xz) < 20.95 && vWp.y > 35.) ? 0.55 : 0.92;`,
      '#include <metalnessmap_fragment>': `#include <metalnessmap_fragment>
        metalnessFactor = (length(vWp.xz) < 20.95 && vWp.y > 35.) ? 0.35 : 0.0;`,
    },
  });
  return m;
}

function stoneMat(hex, rough = 0.75, veins = 0) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: rough, side: THREE.DoubleSide });
  patch(m, {
    vHead: 'varying vec3 vOp2;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\nvOp2 = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: `varying vec3 vOp2; ${MARBLE}`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
      diffuseColor.rgb *= 0.86 + 0.2 * fbm(vOp2.xy * 1.3 + vOp2.z * 0.7);
      ${veins ? 'diffuseColor.rgb = mix(diffuseColor.rgb, marble(vOp2.xy + vOp2.zz, diffuseColor.rgb, diffuseColor.rgb * 0.6, 1.4), 0.7);' : ''}
      diffuseColor.rgb *= 0.92 + 0.1 * vnoise3(vOp2 * 18.);` },
  });
  return m;
}

// ---------------------------------------------------------------- columns
function columnGeo(h, r, { flutes = 0 } = {}) {
  // shaft with entasis, base (plinth + two tori) and a Corinthian-ish capital (bell + volutes + abacus)
  const shaft = new THREE.CylinderGeometry(r * 0.86, r, h * 0.84, 28, 12);
  const sp = shaft.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const y = sp.getY(i) / (h * 0.84) + 0.5;
    const k = 1 + 0.03 * Math.sin(Math.PI * Math.min(1, y * 1.6));
    let x = sp.getX(i) * k, z = sp.getZ(i) * k;
    if (flutes) { const a = Math.atan2(z, x); const f = 1 - 0.035 * Math.max(0, Math.cos(a * flutes)) ** 2; x *= f; z *= f; }
    sp.setX(i, x); sp.setZ(i, z);
  }
  shaft.translate(0, h * 0.06 + h * 0.42, 0);
  shaft.computeVertexNormals();
  const base = [new THREE.BoxGeometry(r * 2.6, h * 0.025, r * 2.6).translate(0, h * 0.0125, 0),
    new THREE.TorusGeometry(r * 1.08, r * 0.16, 8, 28).rotateX(Math.PI / 2).translate(0, h * 0.033, 0),
    new THREE.TorusGeometry(r * 0.98, r * 0.11, 8, 28).rotateX(Math.PI / 2).translate(0, h * 0.052, 0)];
  const cap = [new THREE.CylinderGeometry(r * 1.25, r * 0.88, h * 0.09, 24, 3).translate(0, h * 0.945, 0),
    new THREE.BoxGeometry(r * 2.7, h * 0.018, r * 2.7).translate(0, h * 0.991, 0)];
  // two rows of acanthus leaves as bumps
  for (let row = 0; row < 2; row++) for (let k = 0; k < 8; k++) {
    const a = (k + row * 0.5) / 8 * Math.PI * 2;
    const leaf = new THREE.SphereGeometry(r * 0.32, 8, 6); leaf.scale(0.8, 1.4, 0.5);
    leaf.rotateY(-a); leaf.translate(Math.cos(a) * r * 0.98, h * (0.925 + row * 0.03), Math.sin(a) * r * 0.98); cap.push(leaf);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k + 0.5) / 4 * Math.PI * 2;
    const vol = new THREE.TorusGeometry(r * 0.2, r * 0.08, 6, 12); vol.rotateY(-a + Math.PI / 2);
    vol.translate(Math.cos(a) * r * 1.3, h * 0.97, Math.sin(a) * r * 1.3); cap.push(vol);
  }
  return { shaft, base, cap };
}

// ---------------------------------------------------------------- the building
export function buildPantheon(P) {
  const group = new THREE.Group();
  const add = (g, m, { cast = true, recv = true } = {}) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; group.add(o); return o; };
  const { PHI0, PHIL } = PAN;
  const SEG = 240;

  // exterior shell (drum, cornices, step rings, cap)
  const extMat = exteriorMaterial();
  const ext = add(lathe(outerProfile(), PHI0, PHIL, SEG), extMat);
  ext.name = 'exterior';
  // the oculus rim (the old bronze cornice) and its inner face
  const rim = add(lathe([[OC - 0.02, innerY(OC)], [OC - 0.18, innerY(OC) + 0.25], [OC - 0.18, outerY(OC) - 0.05], [OC - 0.05, outerY(OC) + 0.18], [OC + 0.35, outerY(OC) + 0.2], [OC + 0.5, outerY(OC) - 0.02]], PHI0, PHIL, 160),
    new THREE.MeshStandardMaterial({ color: new THREE.Color('#7A6A4A'), roughness: 0.45, metalness: 0.6 }));
  rim.name = 'rim';

  // inner dome with coffers
  const cofMat = cofferMaterial();
  const dome = add(innerDome(PHI0, PHIL), cofMat);
  dome.name = 'innerDome';

  // interior walls: the upper wall (entablature, attic, springing cornice) all round; the lower wall only as piers
  // between the niches
  const wallMat = interiorWallMaterial();
  const inner = innerProfile();
  const upper = inner.filter(([r, y]) => y >= 10.9 - 1e-6 && y <= 21.66 && !(r < R - 1 && y > 21.7));
  const upperG = lathe(upper.slice().reverse(), PHI0, PHIL, SEG);
  add(upperG, wallMat);
  const NICHES = [90, 135, 180, 225, 270, 315].map((d) => d * DEG);           // 270 = the entrance
  const NH = 11.7 * DEG;                                                     // half-width of a niche opening
  const piers = [];
  {
    // walk round the kept range and keep what is not a niche opening
    const lo = PHI0, hi = PHI0 + PHIL;
    let a = lo;
    const opens = NICHES.map((n) => [n - NH, n + NH]).sort((x, y) => x[0] - y[0]);
    for (const [o0, o1] of opens) { if (o0 > a) piers.push([a, o0]); a = Math.max(a, o1); }
    if (a < hi) piers.push([a, hi]);
    for (const [p0, p1] of piers) add(lathe([[R, 10.9], [R, 0]], p0, p1 - p0, Math.max(4, Math.round((p1 - p0) / DEG))), wallMat);
  }
  // niches: semicircular exedrae (135, 225, the apse at 90) and rectangular ones (180, 315); the entrance at 270
  const nicheMat = stoneMat('#E8E2D8', 0.45, 1);
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1A1612', roughness: 0.9 });
  const colMatG = stoneMat('#D8BD84', 0.4, 1);         // giallo antico shafts
  const colMatW = stoneMat('#ECE8E0', 0.5, 0);         // white marble capitals and bases
  const colMatP = stoneMat('#9C8C88', 0.4, 1);         // pavonazzetto
  const nicheGroup = new THREE.Group(); group.add(nicheGroup);
  const colG = columnGeo(10.9, 0.62, { flutes: 24 });
  const columnsAt = [];
  for (const n of NICHES) {
    const g = new THREE.Group(); g.rotation.y = n; nicheGroup.add(g);   // local +z = outward along the niche axis
    const w = 2 * R * Math.sin(NH), z0 = R * Math.cos(NH);
    if (n === 270 * DEG) {
      // the entrance: a deep passage with the bronze doors open
      // seen from inside: a hollow passage (back faces) with the daylight of the portico at its far end
      const passSide = new THREE.MeshStandardMaterial({ color: '#8C857A', roughness: 0.9, side: THREE.BackSide });
      const passEnd = new THREE.MeshStandardMaterial({ color: '#E8DCC4', emissive: new THREE.Color('#F4E4C6'), emissiveIntensity: 0.9, roughness: 1, side: THREE.BackSide });
      const pass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 12.2, 7), [passSide, passSide, passSide, passSide, passEnd, passSide]);
      pass.position.set(0, 6.1, z0 + 3.3); g.add(pass);
      for (const s of [-1, 1]) {
        const door = new THREE.Mesh(new THREE.BoxGeometry(0.2, 7.5, 3.6), new THREE.MeshStandardMaterial({ color: '#7A6440', roughness: 0.45, metalness: 0.45 }));
        door.position.set(s * w * 0.4, 3.75, z0 + 1.9); g.add(door);
      }
      continue;
    }
    const semi = [90, 135, 225].includes(Math.round(n / DEG));
    const depth = 4.3, H = 10.9;
    if (semi) {
      const back = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2, H, 32, 1, true, -Math.PI / 2, Math.PI), nicheMat);
      back.scale.z = depth / (w / 2); back.position.set(0, H / 2, z0); back.material.side = THREE.DoubleSide; g.add(back);
      const top = new THREE.Mesh(new THREE.CircleGeometry(w / 2, 32, 0, Math.PI), nicheMat); top.rotation.x = Math.PI / 2; top.scale.y = depth / (w / 2); top.position.set(0, H, z0); g.add(top);
    } else {
      const back = new THREE.Mesh(new THREE.PlaneGeometry(w, H), nicheMat); back.position.set(0, H / 2, z0 + depth); back.rotation.y = Math.PI; g.add(back);
      for (const s of [-1, 1]) { const side = new THREE.Mesh(new THREE.PlaneGeometry(depth, H), nicheMat); side.rotation.y = -s * Math.PI / 2; side.position.set(s * w / 2, H / 2, z0 + depth / 2); g.add(side); }
      const top = new THREE.Mesh(new THREE.PlaneGeometry(w, depth), nicheMat); top.rotation.x = Math.PI / 2; top.position.set(0, H, z0 + depth / 2); g.add(top);
    }
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, depth), floorMaterial()); fl.rotation.x = -Math.PI / 2; fl.position.set(0, 0.01, z0 + depth / 2); g.add(fl);
    // two columns in front
    for (const s of [-1, 1]) {
      const cg = new THREE.Group(); cg.position.set(s * w * 0.27, 0, z0 + 0.4); g.add(cg);
      const sh = new THREE.Mesh(colG.shaft, n === 90 * DEG ? colMatP : colMatG); cg.add(sh);
      for (const b of colG.base) cg.add(new THREE.Mesh(b, colMatW));
      for (const c of colG.cap) cg.add(new THREE.Mesh(c, colMatW));
      columnsAt.push(cg);
    }
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }
  // aediculae on the piers: a podium, two small columns, a pediment (alternately triangular and segmental)
  const aedMat = stoneMat('#E9E4DA', 0.5, 1);
  [112.5, 157.5, 202.5, 247.5, 292.5].forEach((d, k) => {
    const g = new THREE.Group(); g.rotation.y = d * DEG; group.add(g);
    const z = R - 0.9;
    const pod = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.6, 1.6), aedMat); pod.position.set(0, 0.8, z); g.add(pod);
    for (const s of [-1, 1]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.23, 3.6, 14), stoneMat(k % 2 ? '#8C2A2A' : '#C9A866', 0.35, 1)); c.position.set(s * 1.2, 3.4, z + 0.3); g.add(c);
    }
    const ent = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.5, 1.4), aedMat); ent.position.set(0, 5.45, z); g.add(ent);
    let ped;
    if (k % 2 === 0) { const s = new THREE.Shape([new THREE.Vector2(-1.85, 0), new THREE.Vector2(1.85, 0), new THREE.Vector2(0, 0.9)]); ped = new THREE.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: false }); }
    else { const s = new THREE.Shape(); s.moveTo(-1.85, 0); s.lineTo(1.85, 0); s.absarc(0, -2.2, 2.9, Math.asin(2.2 / 2.9), Math.PI - Math.asin(2.2 / 2.9), false); ped = new THREE.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: false }); }
    const pm = new THREE.Mesh(ped, aedMat); pm.position.set(0, 5.7, z - 0.65); g.add(pm);
    g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  });

  // the floor (the whole disc stays: only the walls and the dome are cut)
  const floorMat = floorMaterial();
  const floor = add(sector(0, R, 0, Math.PI * 2, 0.0, 180, 24), floorMat, { cast: false });
  floor.name = 'floor';
  // the cut wall's footprint on the ground: a low marble kerb, so the cut reads at floor level
  const kerb = add(lathe([[RO, 0.0], [RO, 0.16], [R, 0.16], [R, 0.0]], CUT_B, Math.PI * 2 - PAN.PHIL, 60), stoneMat('#BDB3A2', 0.8));
  kerb.name = 'kerb';

  // the two section faces
  const poly = [...outerProfile(), ...innerProfile()];
  const secMats = [sectionMaterial(0), sectionMaterial(1)];
  const secA = add(sectionFace(poly, CUT_A, -1), secMats[0]); secA.name = 'sectionA';
  const secB = add(sectionFace(poly, CUT_B, 1), secMats[1]); secB.name = 'sectionB';

  // ---------------------------------------------------------------- the intermediate block and the portico (toward -x)
  const front = new THREE.Group(); group.add(front);
  front.rotation.y = -Math.PI / 2;                     // local +z -> world -x
  const blockMat = exteriorMaterial(true);
  const marbleW = stoneMat('#E6DFD2', 0.7, 0);
  const granite = stoneMat('#8F8A86', 0.55, 0);
  const granR = stoneMat('#A08A82', 0.55, 0);
  {
    // block: z from 26 (in the drum) to 36.5, 34 m wide, 30 m high
    const blk = new THREE.Mesh(new THREE.BoxGeometry(34, 30, 11), blockMat); blk.position.set(0, 15, 31.2); front.add(blk);
    const ped2s = new THREE.Shape([new THREE.Vector2(-17.5, 0), new THREE.Vector2(17.5, 0), new THREE.Vector2(0, 5.6)]);
    const ped2 = new THREE.Mesh(new THREE.ExtrudeGeometry(ped2s, { depth: 10, bevelEnabled: false }), marbleW); ped2.position.set(0, 30, 26.6); front.add(ped2);
    const cor2 = new THREE.Mesh(new THREE.BoxGeometry(35.4, 1.0, 11.4), marbleW); cor2.position.set(0, 29.7, 31.2); front.add(cor2);
    // portico: 34 m wide, 16 m deep, columns 14.15 m with the base and capital
    const Z0 = 36.5, Z1 = 52;
    const pod = new THREE.Mesh(new THREE.BoxGeometry(35, 1.3, Z1 - Z0 + 1.5), marbleW); pod.position.set(0, 0.65, (Z0 + Z1) / 2 + 0.4); front.add(pod);
    for (let k = 0; k < 4; k++) { const st = new THREE.Mesh(new THREE.BoxGeometry(35, 0.3, 0.45), marbleW); st.position.set(0, 0.15 + k * 0.3 - 1.2 + 1.2 * (k / 3), Z1 + 1.6 - k * 0.45); }
    const H = 14.15, cg = columnGeo(H, 0.75);
    const cols = [];
    const xs8 = Array.from({ length: 8 }, (_, i) => (i - 3.5) * 4.45);
    for (const x of xs8) cols.push([x, Z1 - 0.9]);
    for (const x of [xs8[0], xs8[2], xs8[5], xs8[7]]) { cols.push([x, Z1 - 6.1]); cols.push([x, Z1 - 11.3]); }
    cols.forEach(([x, z], i) => {
      const g = new THREE.Group(); g.position.set(x, 1.3, z); front.add(g);
      g.add(new THREE.Mesh(cg.shaft, i < 8 ? granite : granR));
      for (const b of cg.base) g.add(new THREE.Mesh(b, marbleW));
      for (const c of cg.cap) g.add(new THREE.Mesh(c, marbleW));
    });
    // entablature with the inscription
    const ent = new THREE.Mesh(new THREE.BoxGeometry(35, 2.6, Z1 - Z0 + 0.6), marbleW); ent.position.set(0, 1.3 + H + 1.3, (Z0 + Z1) / 2); front.add(ent);
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = 128;
    const cx = cv.getContext('2d'); cx.fillStyle = '#D8D0C2'; cx.fillRect(0, 0, 2048, 128);
    cx.fillStyle = '#3A342C'; cx.font = '600 92px Georgia, serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText('M·AGRIPPA·L·F·COS·TERTIVM·FECIT', 1024, 68);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const ins = new THREE.Mesh(new THREE.PlaneGeometry(30, 1.6), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }));
    ins.position.set(0, 1.3 + H + 1.25, Z1 + 0.31); front.add(ins);
    const cor = new THREE.Mesh(new THREE.BoxGeometry(36, 0.6, Z1 - Z0 + 1.4), marbleW); cor.position.set(0, 1.3 + H + 2.9, (Z0 + Z1) / 2); front.add(cor);
    // pediment and roof
    const ps = new THREE.Shape([new THREE.Vector2(-17.8, 0), new THREE.Vector2(17.8, 0), new THREE.Vector2(0, 7.2)]);
    const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(ps, { depth: Z1 - Z0 + 0.8, bevelEnabled: false }), marbleW);
    ped.position.set(0, 1.3 + H + 3.2, Z0 - 0.2); front.add(ped);
    const tymp = new THREE.Mesh(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-15.6, 0.5), new THREE.Vector2(15.6, 0.5), new THREE.Vector2(0, 6.2)]), { depth: 0.2, bevelEnabled: false }),
      new THREE.MeshStandardMaterial({ color: '#C9BFAE', roughness: 0.9 }));
    tymp.position.set(0, 1.3 + H + 3.2, Z1 + 0.45); front.add(tymp);
    for (const s of [-1, 1]) {
      const roof = new THREE.Mesh(new THREE.BoxGeometry(19.8, 0.35, Z1 - Z0 + 1.8), new THREE.MeshStandardMaterial({ color: '#6E6E6A', roughness: 0.6, metalness: 0.3 }));
      roof.position.set(s * 8.6, 1.3 + H + 3.2 + 3.6 + 0.15, (Z0 + Z1) / 2 + 0.2); roof.rotation.z = -s * Math.atan2(7.2, 17.8); front.add(roof);
    }
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(34, 0.4, Z1 - Z0), new THREE.MeshStandardMaterial({ color: '#4A4440', roughness: 0.8 })); ceil.position.set(0, 1.3 + H + 0.1, (Z0 + Z1) / 2); front.add(ceil);
    // the great doors in the block's front
    const dr = new THREE.Mesh(new THREE.BoxGeometry(7.4, 12, 0.3), new THREE.MeshStandardMaterial({ color: '#5E4A2E', roughness: 0.35, metalness: 0.75 })); dr.position.set(0, 7.3, Z0 + 0.1); front.add(dr);
    front.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  }

  // handy world points
  const at = (r, y, phi) => polar(r, y, phi);
  return {
    group, secMats, cofMat, floorMat, ext, dome, columnsAt,
    U: { sec: secMats.map((m) => m.userData.U), cof: cofMat.userData.U, floor: floorMat.userData.U },
    at,
  };
}

/** The ghost cap that would close the oculus (shown red, "weakest"). */
export function buildCap() {
  const pts = [];
  const e1 = Math.acos(OC / R);
  for (let i = 0; i <= 16; i++) { const r = OC * (1 - i / 16); pts.push(new THREE.Vector2(r, outerY(r) + 0.0)); }
  const inn = [];
  for (let i = 0; i <= 16; i++) { const r = OC * i / 16; inn.push(new THREE.Vector2(r, innerY(r))); }
  const g = new THREE.LatheGeometry([...pts, ...inn], 64, PAN.PHI0, PAN.PHIL);
  void e1;
  const m = new THREE.MeshStandardMaterial({ color: '#E5482C', emissive: '#E5482C', emissiveIntensity: 0.6, transparent: true, opacity: 0, roughness: 0.6, depthWrite: false });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 4;
  return mesh;
}

export { RINGS, mulberry };

// scenes/3d/lib/micro.js -- the contact zone under a gecko toe at 10 um scale (1 unit = 10 um).
// The toe's skin (a lamella) is the floor below, y ~ 0, for z < 0; its edge rounds down toward the camera (z > 0).
// The ceiling is above, y ~ H, a rough mineral surface. Between them a forest of setae: each about 110 um long and
// 4.2 um thick, rising from the skin and leaning away (-z) until its tip brush lies flat on the ceiling.
// Shots: 'setae' (the forest, a human hair passes for scale), 'out' (pull back while every tip glows),
// 'tilt' (the skin peels away; each hair lets go once it tilts past 30 degrees; a protractor on one hair).
import * as THREE from 'three';
import { patch, NOISE, mulberry } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const H = 4.4;                         // ceiling height above the skin (44 um)
const NB = 9;                                 // branches in each hair's tip brush (the real ones split into hundreds)
const HERO = V3(0.4, 0, -1.2);                // the hair that gets the protractor

// shared GLSL: the ceiling's height, the skin's height and the peel (drop of the skin)
const FIELD = `
  uniform float uT, uXF0, uXV, uXT0, uK, uPeel;
  uniform vec3 uHero; uniform float uCutX, uCutZ;
  float ceilB(vec2 p){                        // how far the ceiling bulges down at p (>= 0)
    float m = smoothstep(1.2, 2.8, length(p - uHero.xz));
    float b = 0.55 * fbm(p * 0.22 + 3.) + 0.35 * vnoise(p * 0.9 + 7.) + 0.12 * vnoise(p * 2.7);
    return b * mix(0.25, 1., m);
  }
  float lamH(vec2 p){                         // the skin: flat under the forest, rounding down past its edge (z > 0)
    float e = max(p.y - 0.5, 0.);
    return 0.12 * (vnoise(p * 0.4) - 0.5) - 0.22 * e * e;
  }
  float peelX(){ return uXF0 + uXV * (uT - uXT0); }
  float dropAt(vec2 p){ return uPeel * max(0., peelX() - p.x) * uK; }
`;

function setaGeometry(N) {
  // a shaft (s in [0, 0.82]) and NB branches (u in [0, 1]); every vertex carries (s or u, theta, branch)
  const NS = 30, NR = 7, NU = 9, NRB = 4;
  const aS = [], aTh = [], aBr = [], idx = [];
  const ring = (s, br, nr) => { const base = aS.length; for (let k = 0; k < nr; k++) { aS.push(s); aTh.push((k / nr) * Math.PI * 2); aBr.push(br); } return base; };
  const tube = (rings, nr) => { for (let j = 0; j + 1 < rings.length; j++) for (let k = 0; k < nr; k++) { const a = rings[j] + k, b = rings[j] + (k + 1) % nr, c = rings[j + 1] + k, d = rings[j + 1] + (k + 1) % nr; idx.push(a, c, b, b, c, d); } };
  const rs = []; for (let j = 0; j <= NS; j++) rs.push(ring((j / NS) * 0.82, -1, NR)); tube(rs, NR);
  for (let b = 0; b < NB; b++) { const rb = []; for (let j = 0; j <= NU; j++) rb.push(ring(j / NU, b, NRB)); tube(rb, NRB); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(aS.length * 3), 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
  g.setAttribute('aTh', new THREE.Float32BufferAttribute(aTh, 1));
  g.setAttribute('aBr', new THREE.Float32BufferAttribute(aBr, 1));
  g.setIndex(idx);
  g.instanceCount = N;
  return g;
}

const SETA_VERT = `
  attribute float aS, aTh, aBr;
  attribute vec3 iBase;                      // x, z, yaw
  attribute vec4 iVar;                       // length scale, phase, brush seed, glow phase
  varying float vS, vBr, vRel, vFlash, vGlowPh;
  ${NOISE}
  ${FIELD}
  vec3 bez(vec3 a, vec3 b, vec3 c, vec3 d, float s){ float u = 1. - s; return u*u*u*a + 3.*u*u*s*b + 3.*u*s*s*c + s*s*s*d; }
  vec3 bezD(vec3 a, vec3 b, vec3 c, vec3 d, float s){ float u = 1. - s; return 3.*u*u*(b - a) + 6.*u*s*(c - b) + 3.*s*s*(d - c); }
`;
const SETA_MAIN = `
    float L = 11. * iVar.x;
    float yaw = iBase.z;
    vec2 hd = vec2(sin(yaw), -cos(yaw));                 // the direction the hair leans (mostly -z)
    vec2 bp = iBase.xy;
    float drop = dropAt(bp);
    float by = lamH(bp) - drop;
    // the tip lands about 0.9 L away along hd
    vec2 tp = bp + hd * (0.86 * L);
    float gap0 = (${H.toFixed(2)} - ceilB(tp) - 0.03) - lamH(bp);
    float Ht = gap0 + drop;                              // tip height above the base
    // released when the hair's overall angle passes 30 degrees: Ht > 0.469 L
    float dropR = 0.469 * L - gap0;
    float tR = uXT0 + (bp.x + dropR / uK - uXF0) / uXV;
    float tau = uPeel * (uT - tR);
    float rel = tau < 0. ? 0. : 1. - exp(-7. * tau) * cos(16. * tau);
    vRel = clamp(rel, 0., 1.); vFlash = tau < 0. ? 0. : exp(-5. * tau);
    float X = sqrt(max(L * L - Ht * Ht, 1.)) * 0.93;
    // attached: rising steeply, then lying along the ceiling; free: its natural curve, tip well below the ceiling
    vec3 A0 = vec3(0.), A1 = vec3(0.10 * X, 0.55 * Ht, 0.), A2 = vec3(0.55 * X, 0.985 * Ht, 0.), A3 = vec3(X, Ht, 0.);
    float fx = 0.70 * L, fy = 0.36 * L;
    vec3 F1 = vec3(0.12 * fx, 0.62 * fy, 0.), F2 = vec3(0.5 * fx, 0.98 * fy, 0.), F3 = vec3(fx, fy, 0.);
    float sway = 0.02 * sin(uT * 3.1 + iVar.y * 6.28);
    vec3 P1 = mix(A1, F1, rel), P2 = mix(A2, F2, rel), P3 = mix(A3, F3, rel) + vec3(0., sway * (1. - rel), 0.);
    vec3 pos, T; float r;
    float s = aS;
    if (aBr < 0.) {
      pos = bez(A0, P1, P2, P3, s); T = normalize(bezD(A0, P1, P2, P3, s));
      r = 0.21 * (1. - 0.4 * s);
      vS = s;
    } else {
      // a branch of the tip brush: from the split point to a spot fanned out around the tip
      vec3 S0 = bez(A0, P1, P2, P3, 0.8), TS = normalize(bezD(A0, P1, P2, P3, 0.8));
      float b = aBr, sd = iVar.z * 37. + b * 1.7;
      float ang = (b / ${(NB - 1).toFixed(1)} - 0.5) * 2.4 + 0.3 * sin(sd);
      vec3 off = vec3(0.55 + 0.35 * fract(sd * 3.1), 0., 0.) * 0.8;
      off = vec3(off.x * cos(ang), 0., off.x * sin(ang));
      vec3 E = P3 + off + vec3(0.12, 0., 0.);
      E.y = mix(Ht - 0.02, F3.y + off.x * 0.4 * sin(ang * 1.3), rel);
      float len = length(E - S0);
      vec3 flt = normalize(vec3(E.x - S0.x, 0., E.z - S0.z) + 1e-4);
      vec3 B1 = S0 + TS * 0.4 * len, B2 = E - mix(flt, normalize(E - S0), rel) * 0.3 * len;
      pos = bez(S0, B1, B2, E, aS); T = normalize(bezD(S0, B1, B2, E, aS) + 1e-5);
      r = mix(0.075, 0.032, aS);
      vS = 0.8 + 0.2 * aS;
    }
    vec3 N = normalize(cross(T, vec3(0., 0., 1.)) + 1e-5), Bn = cross(T, N);
    // flatten the very ends of the branches into little pads against the ceiling
    float pad = aBr < 0. ? 1. : mix(1., 0.35, smoothstep(0.8, 1., aS));
    vec3 radial = cos(aTh) * N * pad + sin(aTh) * Bn;
    // tilt shot: keep the hero's rank (and the far forest), collapse the rest to points
    float keep = step(iBase.x, uCutX) * max(step(abs(iBase.y - uHero.z), uCutZ), step(iBase.x, uCutX - 14.));
    vec3 lp = (pos + radial * r) * keep;
    // the curve was built along +x; turn it to hd and put it on its base
    vec3 wp = vec3(bp.x + lp.x * hd.x - lp.z * hd.y, by + lp.y, bp.y + lp.x * hd.y + lp.z * hd.x);
    vec3 wn = normalize(vec3(radial.x * hd.x - radial.z * hd.y, radial.y, radial.x * hd.y + radial.z * hd.x));
    vBr = aBr; vGlowPh = iVar.w;
`;

function setaMaterial() {
  const U = { uT: { value: 0 }, uXF0: { value: -60 }, uXV: { value: 12 }, uXT0: { value: 0 }, uK: { value: 0.55 }, uPeel: { value: 0 },
    uHero: { value: HERO.clone() }, uCutX: { value: 1e3 }, uCutZ: { value: 1e3 }, uGlow: { value: 0 }, uFog: { value: new THREE.Color(0.03, 0.022, 0.018) }, uFogD: { value: 0.05 }, uFogN: { value: 14 } };
  const m = new THREE.MeshPhysicalMaterial({ color: '#F2EADC', roughness: 0.3, metalness: 0, iridescence: 0.75, iridescenceIOR: 1.45,
    iridescenceThicknessRange: [250, 520], sheen: 0.35, sheenColor: new THREE.Color('#FFE8C8'), sheenRoughness: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.3 });
  patch(m, {
    uniforms: U,
    vHead: SETA_VERT,
    vert: {
      '#include <beginnormal_vertex>': `${SETA_MAIN}\n vec3 objectNormal = wn;`,
      '#include <begin_vertex>': 'vec3 transformed = wp;',
      '#include <defaultnormal_vertex>': '#include <defaultnormal_vertex>',
    },
    fHead: 'uniform float uGlow, uFogD, uFogN, uT; uniform vec3 uFog; varying float vS, vBr, vRel, vFlash, vGlowPh;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= mix(0.22, 1., smoothstep(0.0, 0.4, vS));            // darker in the depth of the forest
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.0, 0.93, 0.82), smoothstep(0.75, 0.95, vS));`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        float rim = pow(max(1. - abs(dot(normal, normalize(vViewPosition))), 0.), 2.);
        totalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * 0.12 * rim * smoothstep(0.2, 0.6, vS);
        float gl = uGlow * smoothstep(0.72, 0.95, vS) * (0.75 + 0.25 * sin(uT * 5. + vGlowPh * 6.28));
        totalEmissiveRadiance += vec3(0.45, 0.88, 1.0) * gl * 2.2;
        totalEmissiveRadiance += vec3(1.0, 0.36, 0.25) * vFlash * smoothstep(0.7, 0.95, vS) * 3.;`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        float fd = 1. - exp(-max(0., length(vViewPosition) - uFogN) * uFogD);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, fd);`,
    },
  });
  m.userData.U = U;
  return m;
}

// the cut faces of the tilt shot's cutaway: the ceiling's section above the gap, the skin's below
function cutMaterial(kind, U) {
  const ceil = kind === 'ceil';
  const m = new THREE.MeshPhysicalMaterial({ color: ceil ? '#AEB4BC' : '#C08A58', roughness: ceil ? 0.8 : 0.5, sheen: ceil ? 0 : 0.25,
    sheenColor: new THREE.Color('#FFE2C0'), side: THREE.DoubleSide });
  patch(m, {
    uniforms: U,
    vHead: `${NOISE} ${FIELD} uniform float H0; varying vec3 vP; varying float vDep;`,
    vert: {
      '#include <beginnormal_vertex>': `
        float zz = position.x, v = position.y + 0.5;
        vec2 q = vec2(uCutX + 0.2, zz);
        ${ceil ? 'float s0 = H0 - ceilB(q); float y = mix(s0, H0 + 16., v); vDep = y - s0;'
               : 'float s0 = lamH(q) - dropAt(q); float y = mix(s0, -16., v); vDep = s0 - y;'}
        vec3 objectNormal = vec3(1., 0., 0.);`,
      '#include <begin_vertex>': 'vec3 transformed = vec3(uCutX + 0.2, y, zz); vP = transformed;',
    },
    fHead: `varying vec3 vP; varying float vDep; uniform float uFogD, uFogN; uniform vec3 uFog;
      vec3 cell(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; float id = 0.;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(h21(i + g), h21(i + g + 7.3));
          float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; id = h21(i + g + 3.1); } else if (d < d2) d2 = d; }
        return vec3(d1, d2, id); }`,
    frag: {
      '#include <color_fragment>': ceil ? `#include <color_fragment>
        // paint over plaster: a pale paint film at the surface, then packed grains of filler
        vec2 pq = vec2(vP.z, vDep);
        vec3 c3 = cell(pq * 3.2 + 4.);
        float edge = smoothstep(0.0, 0.12, c3.y - c3.x);
        float film = 1. - smoothstep(0.35, 0.5, vDep);
        vec3 grain = diffuseColor.rgb * (0.7 + 0.35 * c3.z) * (0.72 + 0.28 * edge) * (0.8 + 0.3 * fbm(pq * 1.2));
        diffuseColor.rgb = mix(grain, vec3(0.86, 0.85, 0.82), film);
        diffuseColor.rgb *= 1. - 0.45 * smoothstep(1., 7., vDep);`
      : `#include <color_fragment>
        // skin: thin keratin sheets at the surface, living cells beneath, darker with depth
        vec2 pq = vec2(vP.z, vDep);
        float sheets = 1. - smoothstep(1.2, 1.5, vDep);
        float band = 0.5 + 0.5 * sin(vDep * 22. + 1.5 * fbm(pq * vec2(0.6, 2.)) * 3.);
        vec3 c3 = cell(pq * vec2(1.25, 1.6) + 9.);
        float edge = smoothstep(0.0, 0.14, c3.y - c3.x);
        vec3 cells = diffuseColor.rgb * (0.85 + 0.25 * c3.z) * (0.62 + 0.38 * edge) * (0.85 + 0.3 * fbm(pq * 1.5));
        cells = mix(cells, vec3(0.55, 0.22, 0.16), (1. - smoothstep(0.0, 0.18, c3.x)) * 0.45);      // nuclei
        vec3 ker = mix(vec3(0.78, 0.62, 0.42), vec3(0.93, 0.80, 0.60), band);
        diffuseColor.rgb = mix(cells, ker, sheets);
        diffuseColor.rgb *= 1. - 0.55 * smoothstep(1.5, 8., vDep);`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        float fd = 1. - exp(-max(0., length(vViewPosition) - uFogN) * uFogD);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, fd);`,
    },
  });
  return m;
}

function surfaceMaterial(kind, U) {
  const ceil = kind === 'ceil';
  const m = new THREE.MeshPhysicalMaterial({ color: ceil ? '#B9C0C8' : '#B88E62', roughness: ceil ? 0.66 : 0.42, sheen: ceil ? 0.1 : 0.3,
    sheenColor: new THREE.Color('#FFF1DC'), clearcoat: ceil ? 0 : 0.35, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
  patch(m, {
    uniforms: U,
    vHead: `${NOISE} ${FIELD} uniform float H0; varying vec3 vP;`,
    vert: {
      '#include <beginnormal_vertex>': `
        vec2 q = vec2(min(position.x, uCutX + 0.2), -position.y);   // the plane lies in xz; cut open at uCutX in the tilt shot
        float e = 0.08;
        ${ceil
          ? 'float h0 = H0 - ceilB(q), hx = H0 - ceilB(q + vec2(e, 0.)), hz = H0 - ceilB(q + vec2(0., e));'
          : 'float h0 = lamH(q) - dropAt(q), hx = lamH(q + vec2(e, 0.)) - dropAt(q + vec2(e, 0.)), hz = lamH(q + vec2(0., e)) - dropAt(q + vec2(0., e));'}
        vec3 objectNormal = normalize(vec3(-(hx - h0) / e, 1., -(hz - h0) / e)) * ${ceil ? '-1.' : '1.'};`,
      '#include <begin_vertex>': 'vec3 transformed = vec3(q.x, h0, q.y); vP = transformed;',
    },
    fHead: `varying vec3 vP; uniform float uFogD, uFogN; uniform vec3 uFog;
      vec3 cell(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; float id = 0.;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(h21(i + g), h21(i + g + 7.3));
          float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; id = h21(i + g + 3.1); } else if (d < d2) d2 = d; }
        return vec3(d1, d2, id); }`,
    frag: {
      '#include <color_fragment>': ceil ? `#include <color_fragment>
        vec3 c3 = cell(vP.xz * 1.6);
        float edge = smoothstep(0.0, 0.06, c3.y - c3.x);
        diffuseColor.rgb *= (0.8 + 0.3 * c3.z) * (0.88 + 0.12 * edge) * (0.85 + 0.25 * fbm(vP.xz * 3.));
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.12, 1.04, 0.92), smoothstep(0.55, 0.8, fbm(vP.xz * 0.4)));`
      : `#include <color_fragment>
        vec3 c3 = cell(vP.xz * vec2(0.9, 1.2) + 2.);
        float edge = smoothstep(0.0, 0.1, c3.y - c3.x);
        diffuseColor.rgb *= (0.9 + 0.12 * c3.z) * (0.8 + 0.2 * edge) * (0.9 + 0.14 * fbm(vP.xz * 2.));
        diffuseColor.rgb *= mix(1., 0.55, smoothstep(0.5, 6., vP.z));`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        float fd = 1. - exp(-max(0., length(vViewPosition) - uFogN) * uFogD);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, fd);`,
    },
  });
  return m;
}

/** A human hair (70 um thick: 7 units) with overlapping cuticle scales, lying along x. */
function hairMesh() {
  const g = new THREE.CylinderGeometry(3.5, 3.5, 90, 96, 120, true); g.rotateZ(Math.PI / 2);
  const m = new THREE.MeshPhysicalMaterial({ color: '#3A2418', roughness: 0.38, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.3, sheenColor: new THREE.Color('#B07850') });
  patch(m, {
    vHead: 'varying vec3 vL;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vL = position;' },
    fHead: 'varying vec3 vL;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float a = atan(vL.z, vL.y);
        float ph = vL.x * 1.6 + 0.35 * sin(a * 3. + vL.x * 0.3) + 0.25 * fbm(vec2(a * 4., vL.x * 0.5));
        float sc = fract(ph);
        diffuseColor.rgb *= 0.7 + 0.45 * smoothstep(0.0, 0.85, sc) - 0.35 * smoothstep(0.9, 1.0, sc);
        diffuseColor.rgb *= 0.85 + 0.3 * fbm(vec2(a * 9., vL.x * 2.));`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float a = atan(vL.z, vL.y); float ph = vL.x * 1.6 + 0.35 * sin(a * 3. + vL.x * 0.3) + 0.25 * fbm(vec2(a * 4., vL.x * 0.5));
          float hh = smoothstep(0.0, 0.85, fract(ph)) * 0.12;
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); vec2 dh = vec2(dFdx(hh), dFdy(hh));
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2)); }`,
    },
  });
  return new THREE.Mesh(g, m);
}

/** The angle marker on the hero hair: the ceiling line, the line to the hair's base and a filled arc. */
function protractor() {
  const g = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FF5A4A').multiplyScalar(2.2), transparent: true, opacity: 0, depthTest: false, side: THREE.DoubleSide });
  const fillMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#FF5A4A').multiplyScalar(1.2), transparent: true, opacity: 0, depthTest: false, side: THREE.DoubleSide });
  const bar = (len) => new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.07), mat);
  const a = bar(1), b = bar(1);
  const NA = 32, arc = new THREE.BufferGeometry(); arc.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((NA + 1) * 2 * 3), 3));
  const ia = []; for (let k = 0; k < NA; k++) { const p = k * 2; ia.push(p, p + 1, p + 2, p + 1, p + 3, p + 2); } arc.setIndex(ia);
  const fan = new THREE.BufferGeometry(); fan.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((NA + 2) * 3), 3));
  const ifn = []; for (let k = 0; k < NA; k++) ifn.push(0, k + 1, k + 2); fan.setIndex(ifn);
  const arcM = new THREE.Mesh(arc, mat), fanM = new THREE.Mesh(fan, fillMat);
  for (const o of [a, b, arcM, fanM]) { o.renderOrder = 10; g.add(o); }
  /** tip T, unit vectors u (along the ceiling, back toward the base) and w (to the base), radius R */
  g.userData.set = (T, u, w, R, op) => {
    mat.opacity = op; fillMat.opacity = op * 0.25;
    const put = (m, from, dir, len) => { m.scale.set(len, 1, 1); m.position.copy(from).addScaledVector(dir, len / 2); m.quaternion.setFromUnitVectors(V3(1, 0, 0), dir); };
    put(a, T, u, R * 1.6); put(b, T, w, R * 1.6);
    const ang = u.angleTo(w), ax = V3(0, 0, 0).crossVectors(u, w).normalize();
    const pa = arc.attributes.position.array, pf = fan.attributes.position.array;
    pf[0] = T.x; pf[1] = T.y; pf[2] = T.z;
    for (let k = 0; k <= NA; k++) {
      const d = u.clone().applyAxisAngle(ax, ang * k / NA);
      const p1 = T.clone().addScaledVector(d, R - 0.04), p2 = T.clone().addScaledVector(d, R + 0.04);
      pa.set([p1.x, p1.y, p1.z, p2.x, p2.y, p2.z], k * 6);
      pf.set([p1.x, p1.y, p1.z], (k + 1) * 3);
    }
    arc.attributes.position.needsUpdate = true; fan.attributes.position.needsUpdate = true;
    arc.computeBoundingSphere(); fan.computeBoundingSphere();
    return ang;
  };
  return g;
}

export function buildMicro({ D, A }) {
  const group = new THREE.Group();
  const rnd = mulberry(4242);
  // the forest: a jittered grid on the skin (z < 0.2), denser than it needs to look
  const bases = [];
  const sp = 1.0;
  for (let z = 0.2; z > -34; z -= sp * 0.87) for (let x = -40; x < 40; x += sp) {
    const jx = x + (rnd() - 0.5) * 0.6 + ((Math.round(z / (sp * 0.87)) & 1) ? sp / 2 : 0), jz = z + (rnd() - 0.5) * 0.5;
    bases.push([jx, jz, (rnd() - 0.5) * 0.3, 0.92 + 0.16 * rnd(), rnd(), rnd(), rnd()]);
  }
  // the hero hair sits exactly at HERO
  let best = 0, bd = 1e9; bases.forEach((b, i) => { const d = (b[0] - HERO.x) ** 2 + (b[1] - HERO.z) ** 2; if (d < bd) { bd = d; best = i; } });
  bases[best][0] = HERO.x; bases[best][1] = HERO.z; bases[best][2] = 0; bases[best][3] = 1;
  const N = bases.length;
  const geo = setaGeometry(N);
  const iBase = new Float32Array(N * 3), iVar = new Float32Array(N * 4);
  bases.forEach((b, i) => { iBase.set([b[0], b[1], b[2]], i * 3); iVar.set([b[3], b[4], b[5], b[6]], i * 4); });
  geo.setAttribute('iBase', new THREE.InstancedBufferAttribute(iBase, 3));
  geo.setAttribute('iVar', new THREE.InstancedBufferAttribute(iVar, 4));
  const smat = setaMaterial();
  const U = smat.userData.U;
  const setae = new THREE.Mesh(geo, smat); setae.frustumCulled = false; group.add(setae);
  // the ceiling above, the skin below
  const SU = { ...U, H0: { value: H } };
  const mkPlane = (kind) => { const m = surfaceMaterial(kind, SU); const p = new THREE.Mesh(new THREE.PlaneGeometry(140, 110, 280, 220), m); p.frustumCulled = false; p.position.set(0, 0, 0); return p; };
  for (const k of ['ceil', 'lam']) group.add(mkPlane(k));
  const cuts = ['ceil', 'lam'].map((k) => { const c = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 240, 1).translate(0, 0, 0), cutMaterial(k, SU));
    c.geometry = new THREE.PlaneGeometry(55, 1, 240, 1).translate(-22.5, 0, 0); c.frustumCulled = false; c.visible = false; group.add(c); return c; });
  // tilt: a warm glow far behind the gap, so the gap reads as depth, not a black slot
  const glowBack = new THREE.Mesh(new THREE.PlaneGeometry(260, 90), new THREE.ShaderMaterial({ depthWrite: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vU; void main(){ float y = (vU.y - 0.5) * 90. - 2.; float g = exp(-y * y / 30.); gl_FragColor = vec4(vec3(0.42, 0.27, 0.15) * g + vec3(0.05, 0.035, 0.025), 1.); }' }));
  glowBack.rotation.y = Math.PI / 2; glowBack.position.set(-75, 0, -15); glowBack.visible = false; group.add(glowBack);
  const side = new THREE.DirectionalLight('#FFE6C8', 0); side.position.set(1, 0.45, 0.5); group.add(side, side.target);
  // lights: warm light from beyond the forest (through the gap), a cool fill from our side, a soft sky
  const key = new THREE.DirectionalLight('#FFD6A0', 2.6); key.position.set(0.5, 0.35, -1); group.add(key, key.target);
  const fill = new THREE.DirectionalLight('#A8C8FF', 0.32); fill.position.set(-0.3, -0.25, 1); group.add(fill, fill.target);
  const top = new THREE.DirectionalLight('#FFF0DA', 0.3); top.position.set(0.2, -1, 0.3); group.add(top, top.target);
  group.add(new THREE.HemisphereLight('#FFE9CC', '#3A3028', 0.1));
  // a human hair, for scale
  const hair = hairMesh(); group.add(hair);
  const prot = protractor(); group.add(prot);

  // the hero hair's shape, in JS (same formulas as the shader, ceiling bump masked to 0 near it)
  function heroGeom(t) {
    const L = 11, gap0 = H - 0.03 - 0, drop = U.uPeel.value * Math.max(0, U.uXF0.value + U.uXV.value * (t - U.uXT0.value) - HERO.x) * U.uK.value;
    const Ht = gap0 + drop, by = -drop;
    const X = Math.sqrt(Math.max(L * L - Ht * Ht, 1)) * 0.93;
    const base = V3(HERO.x, by, HERO.z), tip = V3(HERO.x, by + Ht, HERO.z - X);
    return { base, tip, Ht, X, deg: Math.atan2(Ht, X) * 180 / Math.PI };
  }
  const Tr = { setae: 0, out: 0, tilt: 0 };
  function update(shot, t) {
    U.uT.value = t;
    // peel only in the tilt shot: the front sweeps along +x; the hero reaches 30 degrees on the word "30"
    if (shot === 'tilt') {
      U.uPeel.value = 1;
      const L = 11, dropR = 0.469 * L - (H - 0.03);
      U.uK.value = 0.55; U.uXV.value = 1.6; U.uXT0.value = A.deg30;
      U.uXF0.value = HERO.x + dropR / U.uK.value;            // at t = A.deg30 the hero's drop reaches its release value
      U.uCutX.value = HERO.x + 0.3; U.uCutZ.value = 0.42;
    } else { U.uPeel.value = 0; U.uCutX.value = 1e3; U.uCutZ.value = 1e3; }
    cuts.forEach((c) => (c.visible = shot === 'tilt')); side.intensity = shot === 'tilt' ? 1.1 : 0; glowBack.visible = shot === 'tilt';
    U.uFog.value.setRGB(...(shot === 'tilt' ? [0.11, 0.075, 0.05] : [0.03, 0.022, 0.018])); U.uFogD.value = shot === 'tilt' ? 0.04 : 0.05;
    U.uGlow.value = shot === 'out' ? sstep(A.but1, A.addup + 0.3, t) : 0;
    // the hair slides in under the forest's edge on "ten times thinner" and drifts out
    const hk = shot === 'setae' ? sstep(A.ten - 0.9, A.ten + 0.1, t) - sstep(A.yours + 0.2, A.yours + 1.4, t) : 0;
    hair.visible = hk > 0.001;
    hair.position.set(-60 + 60 * hk + 3 * (t - A.ten), -4.6, 7.5);
    hair.rotation.set(0, 0.12, 0.03);
    // the protractor
    if (shot === 'tilt') {
      const hg = heroGeom(Math.min(t, A.deg30));
      const u = V3(0, 0, 1), w = hg.base.clone().sub(hg.tip).normalize();
      const op = sstep(A.tilts - 0.6, A.tilts, t) * (1 - sstep(A.deg30 + 1.0, A.deg30 + 1.6, t));
      prot.visible = op > 0.001;
      prot.userData.set(hg.tip.clone().add(V3(0, -0.06, 0)), u, w, 2.6, op);
      prot.userData.deg = hg.deg;
    } else prot.visible = false;
  }
  // cameras (micro units, set-local)
  const P = (x, y, z) => V3(x, y, z);
  function camera(name, t) {
    const k = (a, b, x) => sstep(a, b, x);
    if (name === 'setae') {
      // from outside the toe's edge: the curtain of hairs between the skin and the ceiling; then in, and up to a tip
      const s1 = k(11.4, 14.2, t), s2 = k(14.6, 16.0, t) * (1 - k(16.9, 17.9, t)), s3 = k(16.9, 18.7, t);
      const pos = P(3, 2.0, 34).lerp(P(1.2, 1.6, 17), s1).lerp(P(-1.0, -1.2, 24), s2).lerp(P(0.6, 3.0, 3.2), s3);
      const tgt = P(0, 2.2, -4).lerp(P(0, 2.2, -4), s1).lerp(P(0, -1.0, 0), s2).lerp(P(0.6, 4.25, -8), s3);
      return { pos, tgt, fov: 34 };
    }
    if (name === 'out') {
      const s = k(38.4, 41.4, t);
      const e = s * s * (3 - 2 * s);
      const pos = P(0.6, 3.4, 2.5).lerp(P(2.5, 0.5, 60), Math.pow(e, 1.6)), tgt = P(0.6, 4.2, -6).lerp(P(0, 1.2, -12), e);
      return { pos, tgt, fov: 34 };
    }
    if (name === 'tilt') {
      // from the side and a little in front: the hero hair in profile against the ceiling
      // straight from the side: the whole hair in profile, then in on its tip as it reaches 30 degrees
      const s = k(50.0, A.deg30 - 0.1, t);
      const hg = heroGeom(Math.min(t, A.deg30));
      const mid = hg.base.clone().lerp(hg.tip, 0.5 + 0.08 * s);
      const pos = mid.clone().add(P(34, 0.6, 0.6).lerp(P(26, 0.4, 0.4), s)), tgt = mid.clone().add(P(0, 0.4, 0));
      return { pos, tgt, fov: 34 };
    }
    return { pos: P(0, 2, 20), tgt: P(0, 2, 0), fov: 34 };
  }
  function dof(name, t, f) { return { focus: f, range: name === 'out' ? 0.6 * f : name === 'tilt' ? 0.8 * f : 0.32 * f, max: 9 }; }
  const env = (renderer) => {
    const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec3 vD; void main(){ vec3 c = mix(vec3(0.05, 0.035, 0.03), vec3(0.45, 0.42, 0.40), smoothstep(-0.2, 0.9, vD.y)); c += vec3(2.2, 1.6, 1.0) * pow(max(dot(vD, normalize(vec3(0.5, 0.35, -1.))), 0.), 12.); gl_FragColor = vec4(c, 1.); }' })));
    return pm.fromScene(s, 0.04).texture;
  };
  return { group, update, camera, dof, env, heroGeom, U, nSetae: N };
}

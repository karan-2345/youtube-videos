// scenes/3d/lib/nano.js -- the end of one hair at about 100 nm scale (1 unit = 100 nm). NOT TO SCALE in detail.
// The ceiling is above (y ~ 0, bulging down in smooth bumps); one branch of a seta rises from below and splits, and
// splits again, into hundreds of thin stalks, each ending in a spade-shaped pad (a spatula, ~0.2 um wide).
// Shots: 'spat' (the branch splits into hundreds of tips; so soft they hug every bump until they almost touch),
// 'one' (a single pad on its bump: one tip alone pulls almost nothing).
import * as THREE from 'three';
import { patch, NOISE, mulberry } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;
const NBUMP = 40;

// shared GLSL: the ceiling (a sum of smooth bumps, same numbers in JS), a pad's surface
const FIELD = `
  uniform vec4 uBumps[${NBUMP}];
  uniform float uT, uHugT, uSoftT, uDim, uCutZ;
  float yc(vec2 p){ float y = 0.; for (int i = 0; i < ${NBUMP}; i++){ vec2 d = p - uBumps[i].xy; y -= uBumps[i].w * exp(-dot(d, d) / (uBumps[i].z * uBumps[i].z)); } return y; }
  // pad params: P = (x, z, yaw, size), K = (hug delay, phase, hero, cluster)
  float hugK(vec4 K){ float d = K.x; return smoothstep(uHugT - 0.25 + d, uHugT + 0.55 + d, uT); }
  vec3 padPos(float u, float v, vec4 P, vec4 K){
    vec2 dir = vec2(sin(P.z), -cos(P.z)), per = vec2(dir.y, -dir.x);
    float L = 2.3 * P.w, W = 1.05 * P.w;
    float w = W * (0.16 + 0.84 * pow(sin(1.5708 * min(u / 0.72, 1.)), 0.8));
    w *= u < 0.72 ? 1. : sqrt(max(1. - pow((u - 0.72) / 0.28, 2.), 0.));
    vec2 q = P.xy + dir * (u - 0.08) * L + per * v * w;
    float h = hugK(K);
    // hovering: a flat plate under the ceiling, fluttering (more so on "soft"); hugging: draped on the ceiling
    float soft = 1. + 1.6 * exp(-pow((uT - uSoftT - 0.35) / 0.45, 2.));
    float flut = (1. - h) * 0.13 * soft * sin(uT * 5.3 + K.y * 6.28 + u * 3.2 + v * 1.1) * (0.3 + u);
    float yh = yc(P.xy) - 0.95 - 0.35 * u * u + flut;
    float yg = yc(q) - 0.035;
    return vec3(q.x, mix(yh, yg, h), q.y);
  }
`;

const FOG = `uniform vec3 uFog; uniform float uFogD, uFogN;`;
const FOG_APPLY = `float fd = 1. - exp(-max(0., length(vViewPosition) - uFogN) * uFogD);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uFog, fd);`;

function keratin(U, opts = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#F0E6D4', roughness: 0.32, metalness: 0, iridescence: 0.7, iridescenceIOR: 1.45,
    iridescenceThicknessRange: [240, 520], sheen: 0.4, sheenColor: new THREE.Color('#FFE6C4'), sheenRoughness: 0.4, clearcoat: 0.25,
    clearcoatRoughness: 0.3, side: opts.side ?? THREE.FrontSide });
  return m;
}

// the branching stalks: instanced Hermite tubes
function stalkMaterial(U) {
  const m = keratin(U);
  patch(m, {
    uniforms: U,
    vHead: `${NOISE} ${FIELD}
      attribute float aS, aTh;
      attribute vec3 iA, iB, iTA, iTB; attribute vec2 iR; attribute vec4 iG, iP, iK;
      varying float vS, vHero, vLev;`,
    vert: {
      '#include <beginnormal_vertex>': `
        vec3 A = iA, B = iB, TA = iTA, TB = iTB;
        if (iG.w > 0.5) {                      // the last stalk ends at its pad's rear and turns into it
          B = padPos(0.02, 0., iP, iK);
          vec3 B2 = padPos(0.2, 0., iP, iK);
          TB = normalize(B2 - B) * length(B - A) * 1.1;
        }
        float g = clamp((uT - iG.y) / max(iG.z - iG.y, 1e-3), 0., 1.);
        g = g * g * (3. - 2. * g);
        float s = aS * g;
        float s2 = s * s, s3 = s2 * s;
        vec3 p = (2.*s3 - 3.*s2 + 1.) * A + (s3 - 2.*s2 + s) * TA + (-2.*s3 + 3.*s2) * B + (s3 - s2) * TB;
        vec3 T = normalize((6.*s2 - 6.*s) * A + (3.*s2 - 4.*s + 1.) * TA + (-6.*s2 + 6.*s) * B + (3.*s2 - 2.*s) * TB + 1e-5);
        vec3 ref = abs(T.y) < 0.9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.);
        vec3 N1 = normalize(cross(T, ref)), N2 = cross(T, N1);
        vec3 radial = cos(aTh) * N1 + sin(aTh) * N2;
        float r = mix(iR.x, iR.y, aS) * smoothstep(0., 0.04, g) * (1. - 0.6 * smoothstep(0.85, 1., aS) * (1. - g));
        vec3 objectNormal = radial;
        vS = aS; vHero = iK.z; vLev = iG.x;`,
      '#include <begin_vertex>': 'vec3 transformed = p + radial * r;',
    },
    fHead: `${FOG} uniform float uGlow, uDim; uniform vec3 uGlowCol; varying float vS, vHero, vLev;`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= 0.78 + 0.22 * fbm(vec2(vS * 9., vLev * 3.7));
        diffuseColor.rgb *= mix(1., 0.22, uDim * (1. - vHero));`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlowCol * uGlow * vHero * smoothstep(0.5, 1., vS) * 0.6;`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        ${FOG_APPLY}`,
    },
  });
  return m;
}

function padMaterial(U) {
  const m = keratin(U, { side: THREE.DoubleSide });
  patch(m, {
    uniforms: U,
    vHead: `${NOISE} ${FIELD}
      attribute vec2 aUV; attribute vec4 iP, iK;
      varying vec2 vUV; varying float vHero, vH;`,
    vert: {
      '#include <beginnormal_vertex>': `
        vec3 p0 = padPos(aUV.x, aUV.y, iP, iK);
        float e = 0.02;
        vec3 pu = padPos(min(aUV.x + e, 1.), aUV.y, iP, iK) - padPos(max(aUV.x - e, 0.), aUV.y, iP, iK);
        vec3 pv = padPos(aUV.x, clamp(aUV.y + e, -1., 1.), iP, iK) - padPos(aUV.x, clamp(aUV.y - e, -1., 1.), iP, iK);
        vec3 objectNormal = normalize(cross(pu, pv) + 1e-6);
        if (objectNormal.y > 0.) objectNormal = -objectNormal;   // face down, toward the light from below
        vUV = aUV; vHero = iK.z; vH = hugK(iK);`,
      '#include <begin_vertex>': 'vec3 transformed = p0;',
    },
    fHead: `${FOG} uniform float uGlow, uDim; uniform vec3 uGlowCol; varying vec2 vUV; varying float vHero, vH;`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float rim = smoothstep(0.75, 1., abs(vUV.y)) + smoothstep(0.9, 1., vUV.x);
        diffuseColor.rgb *= (0.86 + 0.14 * fbm(vUV * vec2(6., 3.))) * (1. + 0.25 * rim);
        diffuseColor.rgb *= mix(1., 0.22, uDim * (1. - vHero));`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += uGlowCol * uGlow * vHero * (0.22 + 0.25 * vH);`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        ${FOG_APPLY}`,
    },
  });
  return m;
}

function ceilingMaterial(U) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#B4BBC4', roughness: 0.62, metalness: 0, sheen: 0.15, sheenColor: new THREE.Color('#E8F0FF'),
    side: THREE.DoubleSide });
  patch(m, {
    uniforms: U,
    vHead: `${NOISE} ${FIELD} varying vec3 vP;`,
    vert: {
      '#include <beginnormal_vertex>': `
        vec2 q = vec2(position.x, min(-position.y, uCutZ));
        float e = 0.06, h0 = yc(q), hx = yc(q + vec2(e, 0.)), hz = yc(q + vec2(0., e));
        vec3 objectNormal = -normalize(vec3(-(hx - h0) / e, 1., -(hz - h0) / e));`,
      '#include <begin_vertex>': 'vec3 transformed = vec3(q.x, h0, q.y); vP = transformed;',
    },
    fHead: `${FOG} varying vec3 vP;`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float g = fbm(vP.xz * 1.7), g2 = vnoise(vP.xz * 7.3);
        diffuseColor.rgb *= (0.78 + 0.3 * g) * (0.92 + 0.12 * g2);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, 1.03, 0.92), smoothstep(0.55, 0.75, fbm(vP.xz * 0.35 + 5.)));`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        vec2 gq = vP.xz * 4.5;
        float n0 = vnoise(gq), nx = vnoise(gq + vec2(0.07, 0.)), nz = vnoise(gq + vec2(0., 0.07));
        normal = normalize(normal + (vec3(n0 - nx, 0., n0 - nz)) * 1.6 * mat3(viewMatrix));`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        ${FOG_APPLY}`,
    },
  });
  return m;
}

// the ceiling's cut face (a section through the mineral, facing the camera)
function sectionMaterial(U) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#A9B1BB', roughness: 0.8, side: THREE.DoubleSide });
  patch(m, {
    uniforms: U,
    vHead: `${NOISE} ${FIELD} varying vec3 vP; varying float vDep;`,
    vert: {
      '#include <beginnormal_vertex>': `
        float xx = position.x, v = position.y + 0.5;
        float s0 = yc(vec2(xx, uCutZ)), y = mix(s0, 16., v); vDep = y - s0;
        vec3 objectNormal = vec3(0., 0., 1.);`,
      '#include <begin_vertex>': 'vec3 transformed = vec3(xx, y, uCutZ); vP = transformed;',
    },
    fHead: `${FOG} varying vec3 vP; varying float vDep;
      vec3 cell(vec2 p){ vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; float id = 0.;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y), o = vec2(h21(i + g), h21(i + g + 7.3));
          float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; id = h21(i + g + 3.1); } else if (d < d2) d2 = d; }
        return vec3(d1, d2, id); }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 pq = vec2(vP.x, vDep);
        vec3 c3 = cell(pq * 2.6 + 3.);
        float edge = smoothstep(0.0, 0.14, c3.y - c3.x);
        diffuseColor.rgb *= (0.8 + 0.24 * c3.z) * (0.84 + 0.16 * edge) * (0.78 + 0.34 * fbm(pq * 0.9));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.82, 0.84), 1. - smoothstep(0.12, 0.3, vDep));   // the surface film
        diffuseColor.rgb *= 1. - 0.5 * smoothstep(1., 12., vDep);`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        ${FOG_APPLY}`,
    },
  });
  return m;
}

export function buildNano({ D, A }) {
  const rnd = mulberry(4242);
  const group = new THREE.Group();
  // the ceiling's bumps
  const bumps = [];
  for (let i = 0; i < 9; i++) bumps.push(new THREE.Vector4(-17 + i * 4.2 + (rnd() - 0.5) * 1.2, 7.4 + (rnd() - 0.5) * 1.6, 1.4 + rnd() * 0.8, 0.5 + rnd() * 0.45));
  for (let i = bumps.length; i < NBUMP; i++) {
    const big = i < 18;
    bumps.push(new THREE.Vector4((rnd() - 0.5) * 48, 9 - rnd() * 30, big ? 3.5 + rnd() * 3 : 1.3 + rnd() * 1.6, big ? 0.5 + rnd() * 0.8 : 0.35 + rnd() * 0.5));
  }
  const yc = (x, z) => { let y = 0; for (const b of bumps) { const dx = x - b.x, dz = z - b.y; y -= b.w * Math.exp(-(dx * dx + dz * dz) / (b.z * b.z)); } return y; };
  const U = {
    uBumps: { value: bumps }, uT: { value: 0 }, uHugT: { value: A.hug }, uSoftT: { value: A.soft }, uDim: { value: 0 }, uCutZ: { value: 9.6 },
    uGlow: { value: 0 }, uGlowCol: { value: new THREE.Color('#7FE0FF') },
    uFog: { value: new THREE.Color(0.05, 0.035, 0.028) }, uFogD: { value: 0.045 }, uFogN: { value: 16 },
  };

  // the tree: pads on a jittered grid under the ceiling; clusters of pads share a stalk, clusters share branches
  const pads = [];
  const sp = 1.75;
  for (let z = 7.6; z > -7; z -= sp * 0.87) for (let x = -16; x < 16; x += sp) {
    const px = x + (rnd() - 0.5) * 0.7 + ((Math.round(z / (sp * 0.87)) & 1) ? sp / 2 : 0), pz = z + (rnd() - 0.5) * 0.6;
    const r2 = (px / 16) ** 2 + ((pz - 0.4) / 7.4) ** 2 * 0.6;
    if (r2 > 1 + (rnd() - 0.5) * 0.25) continue;
    pads.push({ x: px, z: pz, size: 0.88 + 0.22 * rnd(), phase: rnd() });
  }
  const S0 = V3(0, -11, 0.8), R0 = V3(0.3, -34, 2.5);
  const kmeans = (pts, k, iters = 8) => {
    const cs = []; for (let i = 0; i < k; i++) { const p = pts[Math.floor((i + 0.5) / k * pts.length)]; cs.push({ x: p.x, z: p.z }); }
    for (let it = 0; it < iters; it++) {
      const acc = cs.map(() => ({ x: 0, z: 0, n: 0 }));
      for (const p of pts) { let bi = 0, bd = 1e9; cs.forEach((c, i) => { const d = (c.x - p.x) ** 2 + (c.z - p.z) ** 2; if (d < bd) { bd = d; bi = i; } }); p.c = bi; acc[bi].x += p.x; acc[bi].z += p.z; acc[bi].n++; }
      cs.forEach((c, i) => { if (acc[i].n) { c.x = acc[i].x / acc[i].n; c.z = acc[i].z / acc[i].n; } });
    }
    return cs;
  };
  const S2 = kmeans(pads, 26);                    // stalk clusters
  S2.forEach((c) => { c.y = yc(c.x, c.z) - 3.2; });
  const S1 = kmeans(S2.map((c) => ({ ...c })), 6);
  const s2p = S2.map((c) => { let bi = 0, bd = 1e9; S1.forEach((d, i) => { const e = (d.x - c.x) ** 2 + (d.z - c.z) ** 2; if (e < bd) { bd = e; bi = i; } }); return bi; });
  S1.forEach((c) => { c.x = lerp(c.x, S0.x, 0.35); c.z = lerp(c.z, S0.z, 0.35); c.y = -6.6; });
  // each pad points away from its stalk cluster's centre
  pads.forEach((p) => {
    const c = S2[p.c]; let dx = p.x - c.x, dz = p.z - c.z; const l = Math.sqrt(dx * dx + dz * dz);
    if (l < 0.3) { dx = 0.3; dz = 0; } p.yaw = (dx >= 0 ? 1 : -1) * (Math.PI / 2 - 0.45 * dz / Math.max(l, 0.3)) + (rnd() - 0.5) * 0.35;
  });
  // the hero pad (the close-up and "one tip alone"): near the middle, on a bump's flank
  let hero = 0, hd = -1e9; pads.forEach((p, i) => { const d = p.z - 0.5 * Math.abs(p.x - 2); if (d > hd && p.yaw > 0) { hd = d; hero = i; } });
  const tg = { l1: [A.splits - 0.15, A.splits + 0.45], l2: [A.splits + 0.25, A.hundreds1 + 0.2], l3: [A.hundreds1 - 0.25, A.tinier + 0.15] };
  // hug order: a wave from the middle outward
  const H0 = pads[hero];
  pads.forEach((p, i) => { p.delay = Math.min(0.9, Math.sqrt((p.x - H0.x) ** 2 + (p.z - H0.z) ** 2) * 0.05 + rnd() * 0.12); if (i === hero) p.delay = 0; });

  // instanced stalk segments
  const segs = [];
  const add = (a, b, ta, tb, r0, r1, lev, t0, t1, pad = null) => segs.push({ a, b, ta, tb, r0, r1, lev, t0, t1, pad });
  add(R0, S0, V3(0, 16, -1), V3(0, 12, -0.5), 1.5, 1.2, 0, -1e3, -999);
  S1.forEach((c, i) => {
    const b = V3(c.x, c.y, c.z), d = b.clone().sub(S0);
    add(S0, b, V3(d.x * 0.3, 4.5, d.z * 0.3), V3(d.x * 0.6, 3, d.z * 0.6), 0.85, 0.62, 1, tg.l1[0] + i * 0.03, tg.l1[1] + i * 0.03);
  });
  S2.forEach((c, i) => {
    const p = S1[s2p[i]], a = V3(p.x, p.y, p.z), b = V3(c.x, c.y, c.z), d = b.clone().sub(a);
    const dl = (i % 7) * 0.04;
    add(a, b, V3(d.x * 0.4, 3.2, d.z * 0.4), V3(d.x * 0.5, 2.2, d.z * 0.5), 0.5, 0.34, 2, tg.l2[0] + dl, tg.l2[1] + dl);
  });
  pads.forEach((p, i) => {
    const c = S2[p.c], a = V3(c.x, c.y, c.z);
    const dl = ((i * 7) % 11) * 0.03;
    add(a, a.clone(), V3((p.x - c.x) * 0.3, 2.2, (p.z - c.z) * 0.3), V3(0, 0, 0), 0.2, 0.11, 3, tg.l3[0] + dl, tg.l3[1] + dl, p);
    p.t0 = tg.l3[0] + dl + 0.25;
  });

  // tube geometry
  const NS = 22, NR = 14;
  const tube = new THREE.InstancedBufferGeometry();
  const aS = [], aTh = [], idx = [], pos = [];
  for (let j = 0; j <= NS; j++) for (let k = 0; k < NR; k++) { aS.push(j / NS); aTh.push((k / NR) * Math.PI * 2); pos.push(0, 0, 0); }
  for (let j = 0; j < NS; j++) for (let k = 0; k < NR; k++) { const a = j * NR + k, b = j * NR + (k + 1) % NR, c = a + NR, d = b + NR; idx.push(a, c, b, b, c, d); }
  tube.setIndex(idx);
  tube.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  tube.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1));
  tube.setAttribute('aTh', new THREE.Float32BufferAttribute(aTh, 1));
  const NSEG = segs.length;
  const fa = (n) => new Float32Array(NSEG * n);
  const iA = fa(3), iB = fa(3), iTA = fa(3), iTB = fa(3), iR = fa(2), iG = fa(4), iP = fa(4), iK = fa(4);
  segs.forEach((s, i) => {
    iA.set([s.a.x, s.a.y, s.a.z], i * 3); iB.set([s.b.x, s.b.y, s.b.z], i * 3); iTA.set([s.ta.x, s.ta.y, s.ta.z], i * 3); iTB.set([s.tb.x, s.tb.y, s.tb.z], i * 3);
    iR.set([s.r0, s.r1], i * 2); iG.set([s.lev, s.t0, s.t1, s.pad ? 1 : 0], i * 4);
    const p = s.pad; if (p) { iP.set([p.x, p.z, p.yaw, p.size], i * 4); iK.set([p.delay, p.phase, pads.indexOf(p) === hero ? 1 : 0, p.c], i * 4); }
  });
  for (const [n, arr, k] of [['iA', iA, 3], ['iB', iB, 3], ['iTA', iTA, 3], ['iTB', iTB, 3], ['iR', iR, 2], ['iG', iG, 4], ['iP', iP, 4], ['iK', iK, 4]])
    tube.setAttribute(n, new THREE.InstancedBufferAttribute(arr, k));
  tube.instanceCount = NSEG;
  const stalks = new THREE.Mesh(tube, stalkMaterial(U)); stalks.frustumCulled = false; group.add(stalks);

  // knuckles where a stalk splits (they hide the joints), growing in as each split happens
  const kn = [{ p: S0, r: 1.2, t: -1e3 }, ...S1.map((c, i) => ({ p: V3(c.x, c.y, c.z), r: 0.63, t: tg.l1[1] + i * 0.03 - 0.1 })),
    ...S2.map((c, i) => ({ p: V3(c.x, c.y, c.z), r: 0.36, t: tg.l2[1] + (i % 7) * 0.04 - 0.1 }))];
  const kmat = keratin(U);
  patch(kmat, { uniforms: U, fHead: `${FOG} uniform float uDim;`, frag: {
    '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= mix(1., 0.22, uDim);',
    '#include <dithering_fragment>': `#include <dithering_fragment>\n ${FOG_APPLY}` } });
  const knuckles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 24, 16), kmat, kn.length); knuckles.frustumCulled = false; group.add(knuckles);
  const kM = new THREE.Matrix4();
  const poseKnuckles = (t) => kn.forEach((k, i) => { const g = sstep(k.t, k.t + 0.25, t) * 0.999 + 0.001; kM.makeScale(k.r * g, k.r * 1.1 * g, k.r * g).setPosition(k.p); knuckles.setMatrixAt(i, kM); });
  poseKnuckles(0); knuckles.instanceMatrix.needsUpdate = true;

  // pads
  const NU = 14, NV = 9;
  const pg = new THREE.InstancedBufferGeometry();
  const aUV = [], ppos = [], pidx = [];
  for (let j = 0; j <= NU; j++) for (let k = 0; k <= NV; k++) { aUV.push(j / NU, (k / NV) * 2 - 1); ppos.push(0, 0, 0); }
  for (let j = 0; j < NU; j++) for (let k = 0; k < NV; k++) { const a = j * (NV + 1) + k, b = a + 1, c = a + NV + 1, d = c + 1; pidx.push(a, c, b, b, c, d); }
  pg.setIndex(pidx);
  pg.setAttribute('position', new THREE.Float32BufferAttribute(ppos, 3));
  pg.setAttribute('aUV', new THREE.Float32BufferAttribute(aUV, 2));
  const pP = new Float32Array(pads.length * 4), pK = new Float32Array(pads.length * 4), pT = [];
  pads.forEach((p, i) => { pP.set([p.x, p.z, p.yaw, p.size], i * 4); pK.set([p.delay, p.phase, i === hero ? 1 : 0, p.c], i * 4); });
  pg.setAttribute('iP', new THREE.InstancedBufferAttribute(pP, 4));
  pg.setAttribute('iK', new THREE.InstancedBufferAttribute(pK, 4));
  // pads appear as their stalks arrive: scale in through a per-instance start time
  const pS = new Float32Array(pads.length); pads.forEach((p, i) => (pS[i] = p.t0));
  pg.setAttribute('iT0', new THREE.InstancedBufferAttribute(pS, 1));
  pg.instanceCount = pads.length;
  const pmat = padMaterial(U);
  // grow each pad from its rear as its stalk arrives
  const prev = pmat.onBeforeCompile;
  pmat.onBeforeCompile = (sh) => {
    prev(sh);
    sh.vertexShader = sh.vertexShader.replace('attribute vec2 aUV;', 'attribute vec2 aUV; attribute float iT0;')
      .replace('vec3 p0 = padPos(aUV.x, aUV.y, iP, iK);', `float gr = smoothstep(iT0, iT0 + 0.35, uT);
        vec3 p0 = padPos(aUV.x * gr, aUV.y * (0.25 + 0.75 * gr), iP, iK);`);
  };
  const padMesh = new THREE.Mesh(pg, pmat); padMesh.frustumCulled = false; group.add(padMesh);

  // the ceiling
  const cg = new THREE.PlaneGeometry(110, 90, 330, 270);
  cg.translate(0, 8, 0);      // z = -position.y: covers z in [-53, 37]
  const ceil = new THREE.Mesh(cg, ceilingMaterial(U)); ceil.frustumCulled = false; group.add(ceil);
  const sec = new THREE.Mesh(new THREE.PlaneGeometry(110, 1, 440, 1), sectionMaterial(U)); sec.frustumCulled = false; group.add(sec);

  // a deep warm backdrop
  const back = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; void main(){ float g = exp(-pow((vD.y + 0.02) / 0.4, 2.)) * smoothstep(0.6, -0.9, vD.z);
      gl_FragColor = vec4(vec3(0.03, 0.024, 0.022) + vec3(0.1, 0.065, 0.04) * g, 1.); }` }));
  group.add(back);

  // lights: warm light through the gap from far away (-z), a cool fill from our side, a soft bounce
  const key = new THREE.DirectionalLight('#FFD6A0', 2.3); key.position.set(0.8, -0.35, -0.6); group.add(key, key.target);
  const fill = new THREE.DirectionalLight('#A8C8FF', 0.7); fill.position.set(-0.35, -0.5, 1); group.add(fill, fill.target);
  const under = new THREE.DirectionalLight('#FFE2C0', 0.35); under.position.set(0.1, -1, 0.1); group.add(under, under.target);
  group.add(new THREE.HemisphereLight('#3A3028', '#FFE9CC', 0.12));

  // JS mirrors of the shader pad (for cameras)
  const padAt = (p, u, h) => {
    const dir = [Math.sin(p.yaw), -Math.cos(p.yaw)], L = 2.3 * p.size;
    const x = p.x + dir[0] * (u - 0.08) * L, z = p.z + dir[1] * (u - 0.08) * L;
    return V3(x, lerp(yc(p.x, p.z) - 0.95 - 0.35 * u * u, yc(x, z) - 0.035, h), z);
  };
  const hp = pads[hero];
  const hugAt = (t, p) => sstep(A.hug - 0.25 + p.delay, A.hug + 0.55 + p.delay, t);

  function update(shot, t) {
    U.uT.value = t;
    poseKnuckles(t); knuckles.instanceMatrix.needsUpdate = true;
    U.uDim.value = shot === 'one' ? sstep(36.0, 36.9, t) : 0;
    U.uGlow.value = shot === 'one' ? sstep(A.onetip - 0.2, A.onetip + 0.5, t) * (0.7 + 0.3 * Math.sin(t * 7)) : 0;
  }
  const P = (x, y, z) => V3(x, y, z);
  function camera(name, t) {
    if (name === 'spat') {
      // in close on the split, back to see the whole fan, down to the ceiling to watch them hug, in on one pad's edge
      const k1 = sstep(17.9, 20.4, t), k2 = sstep(20.7, 22.5, t), k3 = sstep(22.9, 24.4, t);
      const tip = padAt(hp, 0.88, hugAt(t, hp));
      let pos = P(2.5, -13.5, 13).lerp(P(3, -8.5, 38), k1).lerp(P(hp.x - 1.2, -2.3, hp.z + 13), k2);
      let tgt = P(0, -9.5, 0.5).lerp(P(0, -3.6, 0), k1).lerp(P(hp.x + 0.3, -0.9, hp.z), k2);
      pos.lerp(tip.clone().add(P(0.9, -0.55, 3.6)), k3); tgt.lerp(tip.clone().add(P(0, 0.05, 0)), k3);
      return { pos, tgt, fov: 34 };
    }
    if (name === 'one') {
      const k = sstep(36.0, 38.9, t);
      const c = padAt(hp, 0.5, 1);
      const ang = lerp(0.45, 0.1, k);
      const pos = c.clone().add(P(Math.sin(ang) * 9, -2.2 - 0.5 * k, Math.cos(ang) * 9));
      return { pos, tgt: c.clone().add(P(0, -0.25, 0)), fov: 34 };
    }
    return { pos: P(0, -8, 20), tgt: P(0, -3, 0), fov: 34 };
  }
  function dof(name, t, f) { return { focus: f, range: name === 'one' ? 0.3 * f : 0.4 * f, max: 9 }; }
  const env = (renderer) => {
    const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec3 vD; void main(){ vec3 c = mix(vec3(0.42, 0.40, 0.40), vec3(0.06, 0.045, 0.035), smoothstep(-0.2, 0.9, -vD.y)); c += vec3(2.2, 1.6, 1.0) * pow(max(dot(vD, normalize(vec3(0.55, -0.3, -1.))), 0.), 12.); gl_FragColor = vec4(c, 1.); }' })));
    return pm.fromScene(s, 0.04).texture;
  };
  return { group, update, camera, dof, env, nPads: pads.length, hero: hp, padAt };
}

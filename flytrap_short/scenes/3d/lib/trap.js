// scenes/3d/lib/trap.js -- a Venus flytrap (Dionaea muscipula) at macro scale (1 unit = 1 cm).
//
// One trap = two lobes hinged on a midrib. Each lobe is a shell whose cross-section is a circular arc: it leaves the
// midrib at angle `alpha` above horizontal and turns through `K` radians to the rim (K < 0: flared out, the open
// trap's convex lobes; K > 0: cupped in, the closed trap). The snap is K flipping sign (snap-buckling, Forterre 2005).
// Around the rim: long interlocking teeth (cilia). On each inner face: three trigger hairs. The inner surface is
// red with digestive glands and a green nectar rim; the outside is green. Backlight shines through the lobes.
// Touches fire pulses: a cyan electric wave over both lobes, drawn in the shader from the touch point.
import * as THREE from 'three';
import { patch, mulberry, DEG, clamp, sstep, mix } from './common.js';

export const TRAP = { L: 3.0, W: 1.45, TH: 0.055, Z0: 0.022 };
export const STATES = {
  open:    { alpha: 46 * DEG, K: -40 * DEG, curl: 0.22 },
  snapped: { alpha: 49 * DEG, K: 68 * DEG, curl: 0.10 },
  sealed:  { alpha: 64 * DEG, K: 51 * DEG, curl: -0.25 },
};
// trigger hairs in lobe (u, v) coordinates: a triangle on each lobe
export const HAIRS = [[-0.42, 0.42], [0.04, 0.56], [0.44, 0.40]];

export function halfW(u, W) {
  const a = Math.max(0, 1 - u * u);
  return Math.max(W * Math.pow(a, 0.52) * (1 + 0.06 * u), 0.012);
}

/** Mid-surface point of lobe `sg` (+1 / -1 = +z / -z side) at (u, v), for a state {alpha, K}. */
export function lobePoint(st, sg, u, v, out = new THREE.Vector3()) {
  const L = st.L ?? TRAP.L, W = st.W ?? TRAP.W;
  const w = halfW(u, W);
  const K = st.K, th = K * v;
  let a, b;
  if (Math.abs(K) < 1e-4) { a = v * w; b = 0.5 * K * v * v * w; } else { a = w * Math.sin(th) / K; b = w * (1 - Math.cos(th)) / K; }
  // a little extra shape: the lobe ends tuck toward the midrib, the middle of the rim lifts a touch
  const ca = Math.cos(st.alpha), sa = Math.sin(st.alpha);
  const z0 = TRAP.Z0 * (0.4 + 0.6 * Math.sqrt(Math.max(0, 1 - u * u)));
  out.set(u * L / 2, a * sa + b * ca, sg * (a * ca - b * sa + z0));
  if (st.bulge) {
    const dx = (out.x - (st.bx ?? 0)) / 0.75, dy = (out.y - (st.by ?? 0.5)) / 0.5;
    out.z += sg * st.bulge * Math.exp(-dx * dx - dy * dy);
  }
  return out;
}

const _p = new THREE.Vector3(), _pu = new THREE.Vector3(), _pv = new THREE.Vector3();
/** Point and inner normal (toward the trap's inside) on the mid-surface. */
export function lobeFrame(st, sg, u, v, P = new THREE.Vector3(), N = new THREE.Vector3()) {
  const e = 0.004;
  lobePoint(st, sg, u, v, P);
  lobePoint(st, sg, clamp(u + e, -1, 1), v, _pu); lobePoint(st, sg, clamp(u - e, -1, 1), v, _p); _pu.sub(_p);
  lobePoint(st, sg, u, clamp(v + e, 0, 1), _pv); lobePoint(st, sg, u, clamp(v - e, 0, 1), _p); _pv.sub(_p);
  N.crossVectors(_pu, _pv).multiplyScalar(-sg).normalize();
  if (!isFinite(N.x) || N.lengthSq() < 0.5) N.set(0, 1, 0);
  return { P, N };
}

// ------------------------------------------------------------------------------------------------ shaders
const LOBE_HEAD = `
  uniform float uTime, uPulseAmt, uWet, uTransl, uAge, uSeed, uShell, uRed, uCut, uPulseSpeed, uPulseDecay;
  uniform vec4 uPulse[4];
  uniform vec3 uPulseCol, uSunV, uSunC, uTranslCol;
  varying vec3 vFlat; varying vec2 vUv2;
  float pulseGlow(vec3 f, out float cellE){
    vec4 c = cell(f.xy * 15. + uSeed);
    cellE = 1. - smoothstep(0.0, 0.09, c.y - c.x);
    float g = 0.;
    for (int i = 0; i < 4; i++) {
      vec4 p = uPulse[i];
      float dt = uTime - p.z;
      if (dt < 0. || dt * uPulseDecay > 2.2) continue;
      vec2 q = (f.z * p.w > 0.) ? f.xy - p.xy : vec2(f.x - p.x, f.y + p.y);
      float d = length(q);
      float r = dt * uPulseSpeed, dk = dt * uPulseDecay;
      float ring = exp(-pow((d - r) / (0.16 + r * 0.035), 2.)) * exp(-dk * 1.6);
      float flash = exp(-d * d / 0.05) * exp(-dk * 5.);
      float wash = smoothstep(r, r - 1.2, d) * exp(-dk * 2.2) * 0.25;
      g += ring + flash * 2.0 + wash;
    }
    return g;
  }
  float hBump;
`;

function lobeMaterial(side, U) {
  // side: 'in' (red face, glands), 'out' (green outside), 'rim' (edge)
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: side === 'in' ? 0.5 : 0.6, metalness: 0, clearcoat: side === 'in' ? 0.22 : 0.06,
    clearcoatRoughness: side === 'in' ? 0.3 : 0.45, sheen: side === 'out' ? 0.12 : 0.0, sheenColor: new THREE.Color('#b8e890'),
    sheenRoughness: 0.7, side: THREE.DoubleSide, envMapIntensity: side === 'in' ? 0.45 : 0.4, specularIntensity: side === 'in' ? 0.6 : 0.85,
  });
  const COLOR = {
    in: `
      // a glossy crimson face: deep at the centre, warmer toward the margin, fine glands and radial veins
      float vv = vUv2.y;
      vec4 gc = cell(vFlat.xy * 26. + uSeed * 3.1);
      float gland = 1. - smoothstep(0.08, 0.30, gc.x);
      float vein = smoothstep(0.86, 0.99, abs(sin(vUv2.x * 46. + fbm(vFlat.xy * 3.) * 2.)));
      float n = fbm(vFlat.xy * 1.6 + uSeed), n2 = fbm(vFlat.xy * 5. + uSeed * 2.);
      vec3 red = mix(vec3(0.20, 0.010, 0.016), vec3(0.46, 0.035, 0.03), n);
      red = mix(red, vec3(0.62, 0.11, 0.035), smoothstep(0.45, 0.92, vv) * 0.6);
      red *= 0.85 + 0.3 * n2;
      red = mix(red, red * vec3(0.6, 0.45, 0.5), gland * 0.35);
      red += vec3(0.05, 0.004, 0.0) * vein;
      vec3 rimc = mix(vec3(0.55, 0.32, 0.06), vec3(0.62, 0.55, 0.14), fbm(vFlat.xy * 8.));
      float band = smoothstep(0.90 - 0.03 * n, 0.985, vv);
      vec3 col = mix(red, rimc, band * 0.85);
      col = mix(col, vec3(0.16, 0.02, 0.02), smoothstep(0.10, 0.0, vv) * 0.5);
      col = mix(col, mix(vec3(0.30, 0.42, 0.08), col, uRed), 1. - smoothstep(0.0, 0.2, uRed));
      col = mix(col, vec3(0.08, 0.04, 0.025), uAge);
      diffuseColor.rgb = col;
      hBump = gland * 0.7 + vein * 0.2 + n2 * 0.3;`,
    out: `
      float vv = vUv2.y;
      float n = fbm(vFlat.xy * 2.0 + uSeed);
      float vein = smoothstep(0.86, 0.99, abs(sin(vUv2.x * 38. + fbm(vFlat.xy * 2.5) * 2.)));
      vec3 g = mix(vec3(0.16, 0.34, 0.06), vec3(0.32, 0.50, 0.10), n);
      g += vec3(0.08, 0.10, 0.02) * vein;
      g = mix(g, vec3(0.42, 0.12, 0.06), smoothstep(0.55, 1.0, vv) * 0.55 * uRed);
      g = mix(g, vec3(0.07, 0.04, 0.02), uAge);
      diffuseColor.rgb = g;
      hBump = vein * 0.4 + n * 0.4 + fbm(vFlat.xy * 30.) * 0.25;`,
    rim: `
      float n = fbm(vFlat.xy * 6. + uSeed);
      diffuseColor.rgb = mix(mix(vec3(0.45, 0.55, 0.12), vec3(0.62, 0.20, 0.08), uRed * 0.6), vec3(0.08, 0.04, 0.02), uAge) * (0.85 + 0.3 * n);
      hBump = n * 0.2;`,
  }[side];
  patch(m, {
    uniforms: U,
    vHead: `attribute vec3 aFlat; varying vec3 vFlat; varying vec2 vUv2;`,
    fHead: LOBE_HEAD,
    vert: { '#include <uv_vertex>': '#include <uv_vertex>\n vFlat = aFlat; vUv2 = uv;' },
    frag: {
      '#include <color_fragment>': '#include <color_fragment>\n' + COLOR,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.12, uWet);
        if (uCut > 0.5 && !gl_FrontFacing) { diffuseColor.rgb = vec3(0.55, 0.62, 0.30); roughnessFactor = 0.7; }`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        {
          vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition);
          float hx = dFdx(hBump), hy = dFdy(hBump);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx);
          float det = dot(dpdx, r1);
          vec3 grad = sign(det) * (hx * r1 + hy * r2);
          normal = normalize(abs(det) * normal - grad * 0.012);
        }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        float cellE; float pg = pulseGlow(vFlat, cellE) * uPulseAmt;
        totalEmissiveRadiance += uPulseCol * pg * (0.35 + 1.6 * cellE);`,
      '#include <opaque_fragment>': `
        {
          vec3 Vc = normalize(vViewPosition);
          float back = clamp(dot(-normal, uSunV), 0., 1.);
          float fwd = pow(clamp(dot(-Vc, uSunV), 0., 1.), 3.);
          outgoingLight += uTranslCol * diffuseColor.rgb * uSunC * uTransl * back * (0.6 + 3.0 * fwd) * (1. - uAge);
          // a wet film (digestive juice) catches glints
          outgoingLight += uWet * uSunC * 0.0;
        }
        #include <opaque_fragment>`,
    },
    key: 'lobe-' + side,
  });
  return m;
}

function makeUniforms(seed, red) {
  return {
    uTime: { value: 0 }, uPulseAmt: { value: 1 }, uWet: { value: 0 }, uTransl: { value: 1 }, uAge: { value: 0 },
    uSeed: { value: seed }, uShell: { value: 0 }, uRed: { value: red }, uCut: { value: 0 }, uPulseSpeed: { value: 7 }, uPulseDecay: { value: 1 },
    uPulse: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, -99, 1)) },
    uPulseCol: { value: new THREE.Color(0.25, 1.6, 3.2) },
    uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(1, 0.9, 0.7) },
    uTranslCol: { value: new THREE.Color(1.6, 0.9, 0.7) },
  };
}

// ------------------------------------------------------------------------------------------------ one trap
const NU = 48, NV = 20, NT = 17;

export function buildTrap({ seed = 1, scale = 1, red = 1, hairs = true, teethLen = 0.62 } = {}) {
  const rnd = mulberry(seed * 7 + 3);
  const group = new THREE.Group();
  const UIn = makeUniforms(seed * 1.7, red), UOut = { ...makeUniforms(seed * 1.7, red) };
  // share time/pulse/sun uniforms between the faces, keep the translucency colour per face
  for (const k of ['uTime', 'uPulseAmt', 'uWet', 'uAge', 'uSeed', 'uPulse', 'uPulseCol', 'uSunV', 'uSunC', 'uRed', 'uTransl', 'uCut', 'uPulseSpeed', 'uPulseDecay']) UOut[k] = UIn[k];
  UOut.uTranslCol = { value: new THREE.Color(1.2, 1.4, 0.8) };
  const URim = { ...UOut };
  const matIn = lobeMaterial('in', UIn), matOut = lobeMaterial('out', UOut), matRim = lobeMaterial('rim', URim);

  // ---- lobes: inner faces, outer faces, rims (both lobes in each geometry)
  const nGrid = (NU + 1) * (NV + 1);
  function gridGeo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nGrid * 2 * 3), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nGrid * 2 * 3), 3));
    const uv = new Float32Array(nGrid * 2 * 2), fl = new Float32Array(nGrid * 2 * 3), idx = [];
    for (let s = 0; s < 2; s++) {
      const sg = s ? -1 : 1, base = s * nGrid;
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const k = base + j * (NU + 1) + i, u = -1 + 2 * i / NU, v = j / NV;
        uv[k * 2] = u; uv[k * 2 + 1] = v;
        fl[k * 3] = u * TRAP.L / 2; fl[k * 3 + 1] = v * halfW(u, TRAP.W); fl[k * 3 + 2] = sg;
      }
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) {
        const a = base + j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
        if (sg > 0) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d);
      }
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('aFlat', new THREE.BufferAttribute(fl, 3));
    g.setIndex(idx);
    return g;
  }
  const geoIn = gridGeo(), geoOut = gridGeo();
  // rim: a rounded strip, 4 rows from the inner face over the edge to the outer face
  const RR = 4, nRim = (NU + 1) * RR;
  const geoRim = new THREE.BufferGeometry();
  {
    geoRim.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nRim * 2 * 3), 3));
    geoRim.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nRim * 2 * 3), 3));
    const uv = new Float32Array(nRim * 2 * 2), fl = new Float32Array(nRim * 2 * 3), idx = [];
    for (let s = 0; s < 2; s++) {
      const base = s * nRim;
      for (let r = 0; r < RR; r++) for (let i = 0; i <= NU; i++) {
        const k = base + r * (NU + 1) + i, u = -1 + 2 * i / NU;
        uv[k * 2] = u; uv[k * 2 + 1] = 1; fl[k * 3] = u * TRAP.L / 2; fl[k * 3 + 1] = halfW(u, TRAP.W); fl[k * 3 + 2] = s ? -1 : 1;
      }
      for (let r = 0; r < RR - 1; r++) for (let i = 0; i < NU; i++) {
        const a = base + r * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1;
        idx.push(a, b, d, a, d, c);
      }
    }
    geoRim.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geoRim.setAttribute('aFlat', new THREE.BufferAttribute(fl, 3));
    geoRim.setIndex(idx);
  }
  const meshIn = new THREE.Mesh(geoIn, matIn), meshOut = new THREE.Mesh(geoOut, matOut), meshRim = new THREE.Mesh(geoRim, matRim);
  for (const m of [meshIn, meshOut, meshRim]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; group.add(m); }

  // ---- midrib: a tapered tube along x under the hinge
  const MR = 12, MS = 24;
  const geoMid = new THREE.BufferGeometry();
  {
    const pos = [], nor = [], uv = [], fl = [], idx = [];
    for (let i = 0; i <= MS; i++) {
      const u = -1 + 2 * i / MS, r = (TRAP.Z0 + TRAP.TH * 0.7) * (0.35 + 0.65 * Math.pow(Math.max(0, 1 - u * u), 0.35));
      for (let k = 0; k <= MR; k++) {
        const a = Math.PI * 2 * k / MR + Math.PI * 0.5;             // full tube: top half red (inside), bottom green
        const ny = Math.sin(a), nz = Math.cos(a);
        pos.push(u * TRAP.L / 2 * 0.985, ny * r, nz * r); nor.push(0, ny, nz); uv.push(u, 0); fl.push(u * TRAP.L / 2, 0, 1);
      }
    }
    const top = [], bot = [];
    for (let i = 0; i < MS; i++) for (let k = 0; k < MR; k++) {
      const a = i * (MR + 1) + k, b = a + 1, c = a + MR + 1, d = c + 1;
      const am = Math.PI * 2 * (k + 0.5) / MR + Math.PI * 0.5;
      (Math.sin(am) > 0 ? top : bot).push(a, d, b, a, c, d);
    }
    idx.push(...top, ...bot);
    geoMid.userData.split = top.length;
    geoMid.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geoMid.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    geoMid.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geoMid.setAttribute('aFlat', new THREE.Float32BufferAttribute(fl, 3));
    geoMid.setIndex(idx);
  }
  geoMid.addGroup(0, geoMid.userData.split, 0); geoMid.addGroup(geoMid.userData.split, geoMid.index.count - geoMid.userData.split, 1);
  const midrib = new THREE.Mesh(geoMid, [matIn, matOut]); midrib.castShadow = true; midrib.receiveShadow = true; group.add(midrib);

  // ---- teeth (cilia): tapered curved tubes from the rim, the -z lobe's offset half a step to interlock
  const TS = 6, TR = 5;                       // segments along, sides around
  const teeth = [];
  for (let s = 0; s < 2; s++) for (let i = 0; i < NT; i++) {
    const f = (i + 0.5 + (s ? 0.5 : 0)) / (NT + 0.5);
    const u = -0.93 + 1.86 * f;
    teeth.push({ sg: s ? -1 : 1, u, len: teethLen * (0.5 + 0.5 * Math.pow(Math.max(0, 1 - u * u), 0.3)) * (0.88 + 0.24 * rnd()),
      tw: (rnd() - 0.5) * 0.25, red: rnd() });
  }
  const nTV = teeth.length * (TS + 1) * TR;
  const geoTeeth = new THREE.BufferGeometry();
  geoTeeth.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nTV * 3), 3));
  geoTeeth.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nTV * 3), 3));
  {
    const col = new Float32Array(nTV * 3), idx = [];
    teeth.forEach((th, ti) => {
      const base = ti * (TS + 1) * TR;
      for (let j = 0; j <= TS; j++) for (let k = 0; k < TR; k++) {
        const q = j / TS, c = new THREE.Color().setRGB(0.42 + 0.25 * q, 0.55 + 0.12 * q, 0.12 + 0.08 * q);
        if (th.red > 0.55 && red > 0.5) c.lerp(new THREE.Color(0.55, 0.12, 0.06), (1 - q) * 0.7);
        const o = (base + j * TR + k) * 3; col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
      }
      for (let j = 0; j < TS; j++) for (let k = 0; k < TR; k++) {
        const a = base + j * TR + k, b = base + j * TR + (k + 1) % TR, c = a + TR, d = b + TR;
        idx.push(a, b, d, a, d, c);
      }
    });
    geoTeeth.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geoTeeth.setIndex(idx);
  }
  const matTeeth = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.25, sheen: 0.3, sheenColor: new THREE.Color('#eaffc0') });
  const meshTeeth = new THREE.Mesh(geoTeeth, matTeeth); meshTeeth.castShadow = true; meshTeeth.receiveShadow = true; meshTeeth.frustumCulled = false;
  group.add(meshTeeth);

  // ---- trigger hairs: three per lobe, tapered, with a hinge swelling near the base
  const HS = 8, HR = 6, HLEN = 0.30;
  const hairList = [];
  if (hairs) for (let s = 0; s < 2; s++) HAIRS.forEach(([u, v], i) => hairList.push({ sg: s ? -1 : 1, u: u + (rnd() - 0.5) * 0.05, v: v + (rnd() - 0.5) * 0.05, id: s * 3 + i, lean: (rnd() - 0.5) * 0.3 }));
  const nHV = Math.max(1, hairList.length * (HS + 1) * HR);
  const geoHair = new THREE.BufferGeometry();
  geoHair.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nHV * 3), 3));
  geoHair.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(nHV * 3), 3));
  {
    const idx = [];
    hairList.forEach((h, hi) => {
      const base = hi * (HS + 1) * HR;
      for (let j = 0; j < HS; j++) for (let k = 0; k < HR; k++) {
        const a = base + j * HR + k, b = base + j * HR + (k + 1) % HR, c = a + HR, d = b + HR;
        idx.push(a, b, d, a, d, c);
      }
    });
    geoHair.setIndex(idx);
  }
  const matHair = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#e2d9a8'), roughness: 0.3, clearcoat: 0.8, sheen: 0.5, sheenColor: new THREE.Color('#fff4d0'), emissive: new THREE.Color(0, 0, 0) });
  const meshHair = new THREE.Mesh(geoHair, matHair); meshHair.castShadow = true; meshHair.frustumCulled = false;
  if (hairList.length) group.add(meshHair);

  // ------------------------------------------------------------------------------------------------ update
  const P = new THREE.Vector3(), N = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3();
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  const st = { alpha: STATES.open.alpha, K: STATES.open.K, curl: STATES.open.curl, L: TRAP.L, W: TRAP.W };
  let lastKey = '';
  const midP = new Float32Array(nGrid * 2 * 3), midN = new Float32Array(nGrid * 2 * 3);

  function computeGrid() {
    for (let s = 0; s < 2; s++) {
      const sg = s ? -1 : 1;
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
        const k = s * nGrid + j * (NU + 1) + i;
        lobeFrame(st, sg, -1 + 2 * i / NU, j / NV, P, N);
        midP[k * 3] = P.x; midP[k * 3 + 1] = P.y; midP[k * 3 + 2] = P.z;
        midN[k * 3] = N.x; midN[k * 3 + 1] = N.y; midN[k * 3 + 2] = N.z;
      }
    }
    const pi = geoIn.attributes.position.array, ni = geoIn.attributes.normal.array;
    const po = geoOut.attributes.position.array, no = geoOut.attributes.normal.array;
    const h = TRAP.TH / 2;
    for (let k = 0; k < nGrid * 2; k++) {
      const vj = Math.floor((k % nGrid) / (NU + 1)) / NV;
      const th = h * (1 - 0.35 * vj);              // thinner toward the rim
      for (let c = 0; c < 3; c++) {
        pi[k * 3 + c] = midP[k * 3 + c] + midN[k * 3 + c] * th; ni[k * 3 + c] = midN[k * 3 + c];
        po[k * 3 + c] = midP[k * 3 + c] - midN[k * 3 + c] * th; no[k * 3 + c] = -midN[k * 3 + c];
      }
    }
    geoIn.attributes.position.needsUpdate = geoIn.attributes.normal.needsUpdate = true;
    geoOut.attributes.position.needsUpdate = geoOut.attributes.normal.needsUpdate = true;
    // rim rows: inner edge, over the top (outward along the across-tangent), outer edge
    const pr = geoRim.attributes.position.array, nr = geoRim.attributes.normal.array;
    for (let s = 0; s < 2; s++) for (let i = 0; i <= NU; i++) {
      const k = s * nGrid + NV * (NU + 1) + i, k2 = s * nGrid + (NV - 1) * (NU + 1) + i;
      // across tangent at the rim
      T.set(midP[k * 3] - midP[k2 * 3], midP[k * 3 + 1] - midP[k2 * 3 + 1], midP[k * 3 + 2] - midP[k2 * 3 + 2]).normalize();
      N.set(midN[k * 3], midN[k * 3 + 1], midN[k * 3 + 2]);
      const th = h * 0.65;
      for (let r = 0; r < RR; r++) {
        const a = Math.PI * (0.5 - r / (RR - 1));          // +90 deg (inner) .. -90 deg (outer)
        const q = (s * RR + r) * (NU + 1) + i;
        const nx = N.x * Math.sin(a) + T.x * Math.cos(a), ny = N.y * Math.sin(a) + T.y * Math.cos(a), nz = N.z * Math.sin(a) + T.z * Math.cos(a);
        pr[q * 3] = midP[k * 3] + nx * th; pr[q * 3 + 1] = midP[k * 3 + 1] + ny * th; pr[q * 3 + 2] = midP[k * 3 + 2] + nz * th;
        nr[q * 3] = nx; nr[q * 3 + 1] = ny; nr[q * 3 + 2] = nz;
      }
    }
    geoRim.attributes.position.needsUpdate = geoRim.attributes.normal.needsUpdate = true;
    geoIn.computeBoundingSphere(); geoOut.computeBoundingSphere();
  }

  function rimFrame(sg, u) {
    // rim point, across tangent (outward), inner normal, along-rim tangent
    lobeFrame(st, sg, u, 1, P, N);
    lobePoint(st, sg, u, 0.985, tmpA); T.copy(P).sub(tmpA).normalize();
    lobePoint(st, sg, clamp(u + 0.01, -1, 1), 1, tmpA); lobePoint(st, sg, clamp(u - 0.01, -1, 1), 1, tmpB);
    B.copy(tmpA).sub(tmpB).normalize();
    return { P, N, T, B };
  }

  function computeTeeth(t) {
    const pa = geoTeeth.attributes.position.array, na = geoTeeth.attributes.normal.array;
    const dir = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Vector3();
    const prev = new THREE.Vector3(), cur = new THREE.Vector3(), tan = new THREE.Vector3();
    teeth.forEach((th, ti) => {
      const { P: rp, N: rn, T: rt, B: rb } = rimFrame(th.sg, th.u);
      // in the flat outline, teeth radiate along the outline normal (they fan out at the ends)
      const w = halfW(th.u, TRAP.W), dw = (halfW(th.u + 0.01, TRAP.W) - halfW(th.u - 0.01, TRAP.W)) / 0.02 / (TRAP.L / 2);
      const nx = -dw, ns = 1, nl = Math.hypot(nx, ns);
      dir.set(0, 0, 0).addScaledVector(new THREE.Vector3(1, 0, 0), nx / nl).addScaledVector(rt, ns / nl).normalize();
      dir.addScaledVector(rb, th.tw * 0.3).normalize();
      side.crossVectors(dir, rn).normalize();
      const base = ti * (TS + 1) * TR, L = th.len;
      for (let j = 0; j <= TS; j++) {
        const f = j / TS;
        // position along the tooth: straight + curl toward the inner normal
        cur.copy(rp).addScaledVector(dir, f * L).addScaledVector(rn, st.curl * f * f * L);
        const fn = Math.min(1, (j + 1) / TS);
        tan.copy(dir).addScaledVector(rn, 2 * st.curl * f).normalize();
        const r = 0.024 * (1 - 0.82 * f) + 0.003;
        up.crossVectors(side, tan).normalize();
        for (let k = 0; k < TR; k++) {
          const a = k / TR * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
          q.copy(side).multiplyScalar(ca).addScaledVector(up, sa);
          const o = (base + j * TR + k) * 3;
          pa[o] = cur.x + q.x * r; pa[o + 1] = cur.y + q.y * r; pa[o + 2] = cur.z + q.z * r;
          na[o] = q.x; na[o + 1] = q.y; na[o + 2] = q.z;
        }
      }
    });
    geoTeeth.attributes.position.needsUpdate = geoTeeth.attributes.normal.needsUpdate = true;
    geoTeeth.computeBoundingSphere();
  }

  // hair bends: list of { id, t0, amp, dir } impulses (set by the scene)
  const hairBend = new Map();
  function computeHairs(t) {
    if (!hairList.length) return;
    const pa = geoHair.attributes.position.array, na = geoHair.attributes.normal.array;
    const axis = new THREE.Vector3(), d = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Vector3(), cur = new THREE.Vector3();
    hairList.forEach((h, hi) => {
      lobeFrame(st, h.sg, h.u, h.v, P, N);
      // the hair leans a little toward the midrib side and along x
      d.copy(N).add(new THREE.Vector3(h.lean * 0.4, 0, 0)).normalize();
      // bend: sum of damped impulses (a touch pushes it over, then it springs back)
      let bend = 0;
      for (const b of (hairBend.get(h.id) || [])) {
        const s = t - b.t0;
        if (s < -b.lead) continue;
        if (s < 0) bend += b.amp * sstep(-b.lead, 0, s);
        else bend += b.amp * (Math.exp(-s * 7) * Math.cos(s * 26) * 0.6 + Math.exp(-s * 3.5) * 0.4);
      }
      side.set(1, 0, 0).sub(d.clone().multiplyScalar(d.x)).normalize();
      axis.crossVectors(d, side).normalize();
      const base = hi * (HS + 1) * HR;
      const pivot = 0.055;
      for (let j = 0; j <= HS; j++) {
        const f = j / HS, l = f * HLEN;
        // above the hinge the hair is rigid and rotates as a lever
        const ang = l > pivot ? bend : bend * (l / pivot);
        const dd = d.clone().applyAxisAngle(axis, ang);
        cur.copy(P).addScaledVector(N, TRAP.TH * 0.45);
        if (l <= pivot) cur.addScaledVector(d, l); else cur.addScaledVector(d, pivot).addScaledVector(dd, l - pivot);
        const swell = Math.exp(-Math.pow((l - pivot) / 0.03, 2)) * 0.008;
        const r = 0.011 * (1 - 0.85 * f) + 0.002 + swell * 0.8;
        side.crossVectors(dd, axis).normalize(); up.copy(axis);
        for (let k = 0; k < HR; k++) {
          const a = k / HR * Math.PI * 2;
          q.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a));
          const o = (base + j * HR + k) * 3;
          pa[o] = cur.x + q.x * r; pa[o + 1] = cur.y + q.y * r; pa[o + 2] = cur.z + q.z * r;
          na[o] = q.x; na[o + 1] = q.y; na[o + 2] = q.z;
        }
      }
    });
    geoHair.attributes.position.needsUpdate = geoHair.attributes.normal.needsUpdate = true;
    geoHair.computeBoundingSphere();
  }

  /** Set the trap's shape: {alpha, K, curl} (degrees not used: radians). */
  function setState(s, t = 0) {
    st.alpha = s.alpha; st.K = s.K; st.curl = s.curl ?? st.curl; st.bulge = s.bulge ?? 0; st.bx = s.bx ?? 0; st.by = s.by ?? 0.5;
    const key = `${s.alpha.toFixed(5)}|${s.K.toFixed(5)}|${st.curl.toFixed(4)}|${st.bulge.toFixed(4)}`;
    if (key !== lastKey) { computeGrid(); computeTeeth(t); lastKey = key; }
    computeHairs(t);
    UIn.uTime.value = t;
  }

  /** hair index (0-5), world-space tip and base */
  function hairInfo(id) {
    const h = hairList.find((x) => x.id === id);
    lobeFrame(st, h.sg, h.u, h.v, P, N);
    return { base: P.clone(), normal: N.clone(), tip: P.clone().addScaledVector(N, HLEN), u: h.u, v: h.v, sg: h.sg,
      flat: new THREE.Vector3(h.u * TRAP.L / 2, h.v * halfW(h.u, TRAP.W), h.sg) };
  }
  function touch(id, t0, { amp = 0.45, lead = 0.12, pulse = true, slot = null } = {}) {
    if (!hairBend.has(id)) hairBend.set(id, []);
    hairBend.get(id).push({ t0, amp, lead });
    if (pulse) {
      const h = hairList.find((x) => x.id === id);
      const arr = UIn.uPulse.value;
      let i = slot ?? arr.findIndex((p) => p.z < -50);
      if (i < 0) i = 0;
      arr[i].set(h.u * TRAP.L / 2, h.v * halfW(h.u, TRAP.W), t0, h.sg);
    }
  }
  function clearTouches() { hairBend.clear(); for (const p of UIn.uPulse.value) p.set(0, 0, -99, 1); }
  /** a pulse from any point (flat coords x, s, lobe sign) */
  function pulseAt(slot, x, s, sg, t0) { UIn.uPulse.value[slot].set(x, s, t0, sg); }

  setState(STATES.open, 0);
  return { group, st, setState, touch, pulseAt, clearTouches, hairInfo, hairList, U: UIn, mats: [matIn, matOut, matRim, matTeeth, matHair],
    meshes: { meshIn, meshOut, meshRim, meshTeeth, meshHair, midrib }, frame: (sg, u, v, P2, N2) => lobeFrame(st, sg, u, v, P2, N2) };
}

/** blend two shapes */
export function lerpState(a, b, u) {
  return { alpha: mix(a.alpha, b.alpha, u), K: mix(a.K, b.K, u), curl: mix(a.curl, b.curl, u),
    bulge: mix(a.bulge ?? 0, b.bulge ?? 0, u), bx: b.bx ?? a.bx ?? 0, by: b.by ?? a.by ?? 0.5 };
}

/** the snap: open -> snapped in `dur` seconds from t0, with a little overshoot and settle */
export function snapState(t, t0, dur = 0.1) {
  if (t <= t0) return STATES.open;
  const s = (t - t0) / dur;
  if (s >= 1) {
    const e = t - t0 - dur, wob = Math.exp(-e * 9) * Math.sin(e * 40) * 0.06;
    return { alpha: STATES.snapped.alpha + wob * 0.2, K: STATES.snapped.K + wob, curl: STATES.snapped.curl };
  }
  // buckling: slow start (the lobes tense), then the flip
  const e = s < 0.35 ? 0.12 * (s / 0.35) * (s / 0.35) : 0.12 + 0.88 * sstep(0.35, 1.0, s) ;
  return lerpState(STATES.open, STATES.snapped, e);
}

// ------------------------------------------------------------------------------------------------ the leaf (petiole)
export function buildPetiole({ length = 5.2, width = 0.8, rise = 0.6, seed = 1, red = 0.3 } = {}) {
  // a flat winged leaf stalk along +x from the rosette centre, ending in a narrow neck where the trap sits
  const NL = 40, NW = 10;
  const pos = [], nor = [], uv = [], idx = [];
  const rnd = mulberry(seed);
  const wob = rnd() * 6;
  const centre = (l) => new THREE.Vector3(l * length, rise * Math.pow(Math.sin(Math.min(1, l * 1.25) * Math.PI / 2), 1.3), Math.sin(l * 3 + wob) * 0.08 * l);
  const wid = (l) => width * (0.08 + 0.92 * sstep(0.0, 0.72, l) * (1 - 0.93 * sstep(0.80, 1.0, l)));
  const rows = [];
  for (let s = 0; s < 2; s++) {
    for (let i = 0; i <= NL; i++) {
      const l = i / NL, c = centre(l), w = wid(l);
      const c2 = centre(Math.min(1, l + 0.01)), tng = c2.sub(centre(Math.max(0, l - 0.01))).normalize();
      const side = new THREE.Vector3(0, 0, 1), up = new THREE.Vector3().crossVectors(side, tng).normalize();
      for (let j = 0; j <= NW; j++) {
        const q = -1 + 2 * j / NW;
        // a shallow channel: edges curl up; the top face is +up, the bottom -up
        const lift = q * q * w * 0.16 - 0.02 * (1 - q * q);
        const p = c.clone().addScaledVector(side, q * w).addScaledVector(up, lift + (s ? -0.022 : 0.022));
        pos.push(p.x, p.y, p.z);
        const nn = up.clone().addScaledVector(side, -q * 0.32).normalize().multiplyScalar(s ? -1 : 1);
        nor.push(nn.x, nn.y, nn.z); uv.push(l, q);
      }
    }
    const base = s * (NL + 1) * (NW + 1);
    for (let i = 0; i < NL; i++) for (let j = 0; j < NW; j++) {
      const a = base + i * (NW + 1) + j, b = a + 1, c = a + NW + 1, d = c + 1;
      if (s) idx.push(a, d, b, a, c, d); else idx.push(a, b, d, a, d, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.35, side: THREE.DoubleSide, envMapIntensity: 0.5 });
  patch(m, {
    uniforms: { uRed: { value: red }, uSeed: { value: seed * 1.3 } },
    fHead: 'uniform float uRed, uSeed; varying vec2 vUv2;',
    vHead: 'varying vec2 vUv2;',
    vert: { '#include <uv_vertex>': '#include <uv_vertex>\n vUv2 = uv;' },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float n = fbm(vUv2 * vec2(9., 3.) + uSeed);
        float mid = exp(-vUv2.y * vUv2.y * 60.);
        float veins = smoothstep(0.9, 1.0, abs(sin((vUv2.y * 7. - vUv2.x * 2.5) * 3.1416))) * (1. - mid);
        vec3 g = mix(vec3(0.10, 0.24, 0.035), vec3(0.22, 0.40, 0.07), n);
        g += vec3(0.10, 0.12, 0.03) * mid + vec3(0.04, 0.05, 0.01) * veins;
        g = mix(g, vec3(0.36, 0.14, 0.06), uRed * smoothstep(0.75, 1.0, vUv2.x) * 0.5);
        g = mix(g, vec3(0.22, 0.20, 0.08), smoothstep(0.12, 0.0, vUv2.x));
        diffuseColor.rgb = g;`,
    },
    key: 'petiole',
  });
  const mesh = new THREE.Mesh(g, m); mesh.castShadow = true; mesh.receiveShadow = true;
  const end = centre(1);
  const endT = centre(1).sub(centre(0.97)).normalize();
  return { mesh, end, endT };
}

/** one leaf = petiole + trap, in a group whose origin is the rosette centre; the leaf points along +x */
export function buildLeaf({ seed = 1, length = 5.2, width = 0.8, rise = 0.7, scale = 1, red = 1, pitch = 18, roll = 0, hairs = true } = {}) {
  const group = new THREE.Group();
  const pet = buildPetiole({ length, width, rise, seed, red: red * 0.4 });
  group.add(pet.mesh);
  const trap = buildTrap({ seed, red, hairs });
  const holder = new THREE.Group();
  // trap midrib along the leaf direction, its base end at the petiole tip (+ a short neck)
  holder.position.copy(pet.end).addScaledVector(pet.endT, 0.12);
  holder.rotation.z = Math.atan2(pet.endT.y, pet.endT.x) + pitch * DEG;
  holder.rotation.x = roll * DEG;
  trap.group.position.set(TRAP.L / 2 * 0.98, 0, 0);
  trap.group.scale.setScalar(scale);
  holder.add(trap.group);
  group.add(holder);
  // the neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 10), pet.mesh.material);
  neck.rotation.z = Math.PI / 2; neck.position.set(0.0, -0.02, 0); holder.add(neck);
  return { group, trap, holder, petiole: pet };
}

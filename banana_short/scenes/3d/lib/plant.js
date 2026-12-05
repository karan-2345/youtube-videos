// scenes/3d/lib/plant.js -- a banana plant, built once and drawn many times (instanced).
//   pseudostem (rolled leaf sheaths), nine paddle leaves with midribs and wind-torn edges, the hanging bunch (bare, or
//   in a blue plastic bag on modern farms) and the purple bell of the male flower.
// Per-instance state (aState = health, grow, glow, seed): health 0 -> 1 turns the leaves yellow then brown from the
// edges in and folds them down round the stem into the "skirt" of Fusarium wilt; grow scales the plant up from the
// ground (time-lapse); glow > 0 is a cyan rim (same genes), < 0 a red one (same weakness / infection).
//   plantGeometry(detail) -> BufferGeometry (attributes aPart, aLeaf, aPivot)
//   plantMaterial(U) / plantDepthMaterial(U)
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

export const PLANT = { stemH: 2.4, stemR0: 0.19, stemR1: 0.12, leafL: 2.2, leafW: 0.36, petiole: 0.4, leaves: 10 };

function pushQuadGrid(out, nu, nv, f) {
  const base = out.pos.length / 3;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
    const r = f(i / nu, j / nv);
    out.pos.push(...r.p); out.part.push(r.part); out.leaf.push(...(r.leaf || [0, 0, 0, 0])); out.piv.push(...(r.piv || [0, 0, 0]));
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const a = base + i * (nv + 1) + j, b = a + nv + 1;
    out.idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
}

export function plantGeometry(detail = 1) {
  const out = { pos: [], part: [], leaf: [], piv: [], idx: [] };
  const rnd = mulberry(9);
  const P = PLANT;
  const hi = detail >= 1;
  // ---- pseudostem: a slightly bulging tapered tube; aLeaf.x = height fraction, .y = around
  const stemAt = (u) => P.stemR0 + (P.stemR1 - P.stemR0) * Math.pow(u, 0.8) + 0.02 * Math.sin(u * 3.1);
  pushQuadGrid(out, hi ? 14 : 5, hi ? 18 : 7, (u, v) => {
    const a = v * Math.PI * 2, r = stemAt(u) * (1 + 0.03 * Math.sin(a * 5 + u * 9));
    return { p: [Math.cos(a) * r + 0.04 * u * u, u * P.stemH, Math.sin(a) * r], part: 0, leaf: [u, v, 0, 0] };
  });
  // ---- leaves, spiralling out of the top (golden angle); older (outer) leaves lower and more horizontal
  const NL = P.leaves;
  for (let k = 0; k < NL; k++) {
    const age = k / (NL - 1);                         // 0 = youngest (upright), 1 = oldest
    const az = k * 2.39996 + 0.4;
    const y0 = P.stemH - 0.05 - age * 0.35;
    const pitch = 1.25 - age * 0.7 + (rnd() - 0.5) * 0.12;   // rise angle at the base
    const sag = 0.3 + age * 0.4;                       // how much the blade arches down
    const L = P.leafL * (0.85 + 0.25 * (1 - Math.abs(age - 0.45))) , Wd = P.leafW * (0.9 + 0.2 * rnd());
    const piv = [Math.cos(az) * P.stemR1 * 0.8, y0, Math.sin(az) * P.stemR1 * 0.8];
    const dir = [Math.cos(az), Math.sin(az)];
    const nu = hi ? 16 : 5, nv = hi ? 6 : 2;
    pushQuadGrid(out, nu, nv, (u, v) => {
      // u along (petiole then blade), v across (-1 .. 1)
      const s = u * (P.petiole + L);
      const c = v * 2 - 1;
      const inBlade = s > P.petiole ? (s - P.petiole) / L : 0;
      const w = s < P.petiole ? 0.02 : Wd * Math.pow(Math.sin(Math.PI * Math.min(1, 0.04 + inBlade * 0.94)), 0.32) * (1 - 0.1 * inBlade);
      // the midrib: rises at `pitch`, curving down with `sag`
      const ang = pitch - sag * Math.pow(s / (P.petiole + L), 1.4) * 2.2;
      // integrate the midrib numerically (few steps)
      let x = 0, y = 0; const N = 10;
      for (let q = 0; q < N; q++) { const ss = (q + 0.5) / N * s; const a2 = pitch - sag * Math.pow(ss / (P.petiole + L), 1.4) * 2.2; x += Math.cos(a2) * s / N; y += Math.sin(a2) * s / N; }
      void ang;
      const fold = -Math.abs(c) * w * 0.16 + Math.sin(c * 3.14159 * 2.0 + u * 20.) * 0.012 * Math.abs(c);   // a shallow V and a ripple
      const side = c * w;
      const px = piv[0] + dir[0] * x - dir[1] * side, pz = piv[2] + dir[1] * x + dir[0] * side, py = piv[1] + y + fold;
      return { p: [px, py, pz], part: 1, leaf: [u, c, k / NL, age], piv };
    });
  }
  // ---- the bunch: a curved stalk out of the crown and down, hands of fingers (or a bag), and the purple bell
  const bAz = 0.9;
  const bx = Math.cos(bAz), bz = Math.sin(bAz);
  const stalk = (u) => {           // from the top of the stem, out and down
    const a = u * Math.PI * 0.62;
    return [bx * (0.08 + 0.42 * Math.sin(a)), P.stemH + 0.05 + 0.3 * Math.sin(a * 0.9) - 1.25 * u * u, bz * (0.08 + 0.42 * Math.sin(a))];
  };
  pushQuadGrid(out, hi ? 10 : 4, hi ? 6 : 4, (u, v) => {
    const c = stalk(u), a = v * Math.PI * 2, r = 0.035;
    return { p: [c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r], part: 2, leaf: [u, v, 0, 0] };
  });
  // the bunch body: a lumpy column around the lower stalk (fingers suggested in the shader), length 0.75
  const top = stalk(0.62), bot = stalk(1.0);
  pushQuadGrid(out, hi ? 12 : 4, hi ? 20 : 8, (u, v) => {
    const a = v * Math.PI * 2;
    const y = top[1] - 0.05 - u * 0.78;
    const r = 0.2 * Math.pow(Math.sin(Math.PI * (0.08 + u * 0.88)), 0.6) * (1 + 0.06 * Math.sin(a * 9) * Math.sin(u * 30));
    const cx = top[0] + (bot[0] - top[0]) * u * 0.5, cz = top[2] + (bot[2] - top[2]) * u * 0.5;
    return { p: [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r], part: 3, leaf: [u, v, 0, 0] };
  });
  // the bell (male bud) below the bunch
  pushQuadGrid(out, hi ? 8 : 3, hi ? 10 : 5, (u, v) => {
    const a = v * Math.PI * 2;
    const r = 0.075 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.05 + u * 0.95)), 0.8) * (1 - 0.4 * u);
    return { p: [bot[0] + Math.cos(a) * r, bot[1] - 0.1 - u * 0.26, bot[2] + Math.sin(a) * r], part: 4, leaf: [u, v, 0, 0] };
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(out.part, 1));
  g.setAttribute('aLeaf', new THREE.Float32BufferAttribute(out.leaf, 4));
  g.setAttribute('aPivot', new THREE.Float32BufferAttribute(out.piv, 3));
  g.setIndex(out.idx);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

// the vertex deformation shared by the colour and the depth material
const VERT_HEAD = `
  attribute float aPart; attribute vec4 aLeaf; attribute vec3 aPivot; attribute vec4 aState;
  uniform float uTime, uWind, uGM;
  varying float vPart; varying vec4 vLeaf; varying vec4 vState; varying vec3 vWP3;
  vec3 rotAx(vec3 p, vec3 ax, float a){ float c = cos(a), s = sin(a); return p * c + cross(ax, p) * s + ax * dot(ax, p) * (1. - c); }
`;
const VERT_BODY = `
  vPart = aPart; vLeaf = aLeaf; vState = aState;
  float health = aState.x, grow = aState.y, seed = aState.w;
  vec3 tp = transformed;
  if (aPart > 0.5 && aPart < 1.5) {
    // leaves: fold down round the stem as the plant wilts (older leaves first), and move in the wind
    vec3 d = tp - aPivot; vec3 hd = normalize(vec3(d.x, 0., d.z) + 1e-5);
    vec3 ax = normalize(cross(vec3(0., 1., 0.), hd));
    float old = aLeaf.w;
    float wilt = clamp(health * 1.6 - (1. - old) * 0.6, 0., 1.);
    float droop = wilt * (1.9 + 0.3 * old) + uWind * 0.05 * sin(uTime * 1.3 + seed * 6. + aLeaf.z * 9.);
    d = rotAx(d, ax, droop);
    // flutter: the blade rocks about its midrib, more at the tip
    float tip = aLeaf.x * aLeaf.x;
    d.y += uWind * tip * 0.06 * sin(uTime * 3.1 + aLeaf.x * 5. + seed * 11. + aLeaf.z * 4.) * (1. - wilt * 0.7);
    // a dead leaf hangs limp: crumple a little
    d += hd * wilt * aLeaf.x * -0.15;
    tp = aPivot + d;
  }
  // the whole plant sways a touch and leans as it dies
  float sway = uWind * 0.012 * sin(uTime * 0.9 + seed * 5.) * tp.y;
  tp.x += sway + health * health * 0.08 * tp.y * sin(seed * 20.); tp.z += health * health * 0.06 * tp.y * cos(seed * 20.);
  tp *= max(grow, 1e-3);
  tp.y *= mix(1., 1.18, uGM);                                  // the Gros Michel grew taller
  transformed = tp;
`;

export function plantUniforms() {
  return { uTime: { value: 0 }, uWind: { value: 1 }, uGM: { value: 0 }, uBag: { value: 0 }, uSun: { value: new THREE.Vector3(0.5, 0.6, 0.4).normalize() },
    uGlowA: { value: new THREE.Color('#5FE4FF') }, uGlowB: { value: new THREE.Color('#FF3A1E') } };
}

export function plantMaterial(U) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
        vWP3 = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        ${NOISE}
        uniform float uTime, uGM, uBag; uniform vec3 uSun, uGlowA, uGlowB;
        varying float vPart; varying vec4 vLeaf; varying vec4 vState; varying vec3 vWP3;
        vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float health = vState.x, seed = vState.w;
        vec3 c;
        float part = floor(vPart + 0.5);
        if (part == 0.) {
          // pseudostem: green with darker brown-purple blotches and dry sheath strips at the bottom
          float u = vLeaf.x, v = vLeaf.y;
          float n = fbm(vec2(v * 14., u * 4.) + seed * 7.);
          c = mix(lin(vec3(0.42, 0.52, 0.2)), lin(vec3(0.55, 0.6, 0.3)), n);
          c *= 0.85 + 0.25 * vnoise(vec2(v * 90., u * 3.));
          c = mix(c, lin(vec3(0.3, 0.18, 0.12)), smoothstep(0.62, 0.8, fbm(vec2(v * 9., u * 6.) + 3.)) * 0.7);
          c = mix(c, lin(vec3(0.45, 0.35, 0.2)), smoothstep(0.35, 0.0, u) * smoothstep(0.4, 0.7, vnoise(vec2(v * 30., u * 8.))));
          c = mix(c, lin(vec3(0.38, 0.27, 0.13)), health * 0.6);
        } else if (part == 1.) {
          float u = vLeaf.x, cc = vLeaf.y, age = vLeaf.w;
          // tears: the blade splits along its veins from the edge in (more on older leaves)
          float k = floor(u * 30.), h = fract(sin(k * 91.3 + vLeaf.z * 37.7 + seed * 13.) * 4375.8);
          float tearDepth = (0.3 + 0.6 * h) * step(0.78 - age * 0.3, h) * step(0.25, u);
          float edge = abs(cc);
          if (edge > 1. - tearDepth && fract(u * 30.) < 0.035 + 0.03 * h) discard;
          // green, a pale midrib, fine parallel veins at an angle
          float rib = exp(-cc * cc / 0.004) * step(0.17, u);
          float vein = 0.5 + 0.5 * sin((u * 160. + abs(cc) * 22.));
          vec3 g1 = mix(lin(vec3(0.2, 0.42, 0.09)), lin(vec3(0.33, 0.55, 0.14)), uGM * 0.6);
          c = g1 * (0.86 + 0.14 * vein) * (0.85 + 0.3 * fbm(vec2(u * 8., cc * 3.) + vLeaf.z * 20.));
          c = mix(c, lin(vec3(0.6, 0.68, 0.36)), rib * 0.75);
          c = mix(c, lin(vec3(0.38, 0.5, 0.2)), step(u, 0.17));                  // petiole
          // older leaves: dry brown edges
          c = mix(c, lin(vec3(0.45, 0.33, 0.18)), smoothstep(0.82, 0.98, edge) * age * 0.8);
          // disease: yellow from the edges inwards, then brown, then nearly black
          float yel = clamp(health * 2.2 - (1. - edge) * 0.9 - (1. - age) * 0.5, 0., 1.);
          float brn = clamp(health * 2.4 - 0.9 - (1. - edge) * 0.4, 0., 1.);
          c = mix(c, lin(vec3(0.78, 0.66, 0.16)), yel);
          c = mix(c, lin(vec3(0.36, 0.25, 0.12)), brn);
          c = mix(c, lin(vec3(0.2, 0.15, 0.09)), clamp(health * 3. - 2.4, 0., 1.) * 0.7);
        } else if (part == 2.) {
          c = lin(vec3(0.4, 0.45, 0.2));
        } else if (part == 3.) {
          // the bunch: rows of green fingers pointing up, or the blue bag
          float u = vLeaf.x, v = vLeaf.y;
          float f = 0.5 + 0.5 * cos(v * 6.2831 * 9.);
          float rowv = 0.5 + 0.5 * cos(u * 6.2831 * 6.);
          c = mix(lin(vec3(0.3, 0.42, 0.12)), lin(vec3(0.5, 0.62, 0.22)), f * 0.7 + rowv * 0.2);
          c = mix(c, lin(vec3(0.5, 0.68, 0.88)) * (0.8 + 0.3 * fbm(vec2(v * 20., u * 10.))), uBag);
          c = mix(c, lin(vec3(0.3, 0.22, 0.12)), health * 0.6 * (1. - uBag));
        } else {
          float u = vLeaf.x;
          c = mix(lin(vec3(0.42, 0.1, 0.2)), lin(vec3(0.25, 0.05, 0.12)), u) * (0.8 + 0.3 * vnoise(vec2(vLeaf.y * 30., u * 20.)));
        }
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        if (floor(vPart + 0.5) == 1.) roughnessFactor = 0.42 + 0.3 * vState.x;
        if (floor(vPart + 0.5) == 3.) roughnessFactor = mix(0.6, 0.3, uBag);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // leaves are thin: light shining through from behind
        if (floor(vPart + 0.5) == 1.) {
          vec3 nW = normalize(vNormal);
          float back = gl_FrontFacing ? 0. : 1.;
          vec3 Vd = normalize(cameraPosition - vWP3);
          float thru = pow(max(0., dot(-Vd, uSun)), 3.) * 0.6 + 0.08;
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.1, 1.25, 0.7) * thru * (0.4 + 0.6 * back) * (1. - vState.x * 0.6);
        }
        float gl = vState.z;
        if (abs(gl) > 0.001) {
          vec3 Vd = normalize(cameraPosition - vWP3);
          float fr = pow(1. - abs(dot(normalize(vNormal), normalize((viewMatrix * vec4(Vd, 0.)).xyz))), 2.);
          vec3 gc = gl > 0. ? uGlowA : uGlowB;
          totalEmissiveRadiance += gc * abs(gl) * (0.05 + 1.1 * fr * fr + 0.15 * fr);
        }`);
  };
  mat.customProgramCacheKey = () => 'plant';
  return mat;
}

export function plantDepthMaterial(U) {
  const mat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY);
  };
  mat.customProgramCacheKey = () => 'plantDepth';
  return mat;
}

/** A field of instanced plants. positions: [{x, z, rot, s}]. Returns {mesh, set(i, state), commit()} */
export function plantField(geo, U, positions, { shadow = true } = {}) {
  const g = geo.clone();
  const N = positions.length;
  const st = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); st.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('aState', st);
  const mesh = new THREE.InstancedMesh(g, plantMaterial(U), N);
  mesh.customDepthMaterial = plantDepthMaterial(U);
  mesh.castShadow = shadow; mesh.receiveShadow = true; mesh.frustumCulled = false;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion();
  positions.forEach((p, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), p.rot);
    m.compose(new THREE.Vector3(p.x, p.y ?? 0, p.z), q, new THREE.Vector3(p.s, p.s, p.s));
    mesh.setMatrixAt(i, m);
    st.setXYZW(i, 0, 1, 0, p.seed ?? Math.random());
  });
  return {
    mesh, N, positions,
    set(i, health, grow, glow) { st.setXYZW(i, health, grow, glow, positions[i].seed); },
    commit() { st.needsUpdate = true; },
  };
}

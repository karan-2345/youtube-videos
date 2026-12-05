// scenes/3d/lib/flood.js -- drawing the simulated molasses (sim.js): the surface, the droplets, the floating debris.
//   buildFlood(sim) -> { group, set(s, opts), field, probe(x, z), ground(x, z), U (uniforms), wetTex, hTex }
// The surface is a grid displaced in the vertex shader by the simulated depth (a half-float texture updated every
// frame from interpolated snapshots). It is shaded as a thick glossy syrup: black-brown where deep, amber where thin
// or lit from behind, with ropy folds that flow with the current, tan froth at the fast front, and a wrinkled skin
// once it cools (uStiff).
import * as THREE from 'three';
import { patch, NOISE, SYRUP_SPEC, syrupGloss } from './common.js';
import { sample, probe as probeF } from './sim.js';
import { PIER_Z } from './layout.js';

export const groundY = (x, z) => (z > PIER_Z ? -1.3 : 0);

const GLSL_FIELD = `
  uniform sampler2D uF; uniform vec4 uDom; uniform vec2 uTexel; uniform float uPier;
  float groundAt(vec2 xz){ return mix(0., -1.3, smoothstep(uPier - 0.4, uPier + 0.4, xz.y)); }
  vec4 fieldAt(vec2 xz){ return texture2D(uF, (xz - uDom.xy) / uDom.zw); }
  float surfAt(vec2 xz){ float d = fieldAt(xz).r; return groundAt(xz) + d; }
`;

export function buildFlood(sim, { segs = 1.6 } = {}) {
  const { nx, nz, x0, z0, l, N } = sim;
  const Wd = nx * l, Hd = nz * l;
  const field = new Float32Array(N * 4);
  const half = new Uint16Array(N * 4);
  const tex = new THREE.DataTexture(half, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  // static maps: when each cell first got wet, and the high-water mark (for stains on the ground and walls)
  const st = new Uint16Array(N * 4);
  for (let c = 0; c < N; c++) {
    st[c * 4] = THREE.DataUtils.toHalfFloat(Math.min(sim.wetT[c], 60000));
    st[c * 4 + 1] = THREE.DataUtils.toHalfFloat(sim.hMax[c]);
  }
  const stainTex = new THREE.DataTexture(st, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType);
  stainTex.magFilter = THREE.LinearFilter; stainTex.minFilter = THREE.LinearFilter; stainTex.needsUpdate = true;

  const U = {
    uF: { value: tex }, uDom: { value: new THREE.Vector4(x0, z0, Wd, Hd) }, uTexel: { value: new THREE.Vector2(1 / nx, 1 / nz) },
    uPier: { value: PIER_Z }, uT: { value: 0 }, uFlowT: { value: 0 }, uStiff: { value: 0 }, uGlow: { value: 1 },
    uSunV: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color('#FFE2B8') }, uGhost: { value: 0 },
    uDetail: { value: 1 },
  };
  const geo = new THREE.PlaneGeometry(Wd, Hd, Math.round(nx * segs), Math.round(nz * segs));
  geo.rotateX(-Math.PI / 2);
  geo.translate(x0 + Wd / 2, 0, z0 + Hd / 2);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.13, metalness: 0,
    envMapIntensity: 0.42, specularIntensity: 0.85, specularColor: new THREE.Color('#C08850'), ior: 1.49 });
  const vHead = `${GLSL_FIELD}
    varying float vD; varying vec2 vVel; varying vec2 vXZ; varying float vSlope; varying float vWY;`;
  patch(mat, {
    uniforms: U,
    vHead,
    vert: {
      '#include <beginnormal_vertex>': `
        vec2 xz0 = (modelMatrix * vec4(position, 1.)).xz;
        vec4 F0 = fieldAt(xz0);
        float e = uDom.z * uTexel.x;
        float hx = surfAt(xz0 + vec2(e, 0.)) - surfAt(xz0 - vec2(e, 0.));
        float hz = surfAt(xz0 + vec2(0., e)) - surfAt(xz0 - vec2(0., e));
        vec3 objectNormal = normalize(vec3(-hx, 2. * e, -hz));
        vSlope = length(vec2(hx, hz)) / (2. * e);
        vD = F0.r; vVel = F0.gb; vXZ = xz0;
        #ifdef USE_TANGENT
        vec3 objectTangent = vec3(1., 0., 0.);
        #endif`,
      '#include <begin_vertex>': `
        vec3 transformed = vec3(position);
        transformed.y = groundAt(xz0) + max(F0.r, 0.) + (F0.r < 0.006 ? -0.06 : 0.006);
        vWY = transformed.y;`,
    },
    fHead: `${GLSL_FIELD}
      uniform float uT, uFlowT, uStiff, uGlow, uGhost, uDetail; uniform vec3 uSunV, uSunC;
      varying float vD; varying vec2 vVel; varying vec2 vXZ; varying float vSlope; varying float vWY;
      float froth = 0., thin = 0.;
      // ropy folds: noise stretched along the flow, advected with it (two phases cross-faded)
      float folds(vec2 p, vec2 vel, float ph){
        float sp = length(vel) + 1e-4; vec2 dir = vel / sp;
        vec2 q = p - vel * ph * 0.55;
        vec2 r = vec2(dot(q, dir), dot(q, vec2(-dir.y, dir.x)));
        float st = 1. + min(sp, 8.) * 0.35;
        return fbm(vec2(r.x / st, r.y) * 1.6) * 0.65 + fbm(vec2(r.x / st, r.y) * 5.1 + 3.) * 0.35;
      }`,
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (vD < 0.008) discard;`,
      '#include <color_fragment>': `#include <color_fragment>
        thin = exp(-vD * 2.2);
        float sp = length(vVel);
        froth = smoothstep(3.5, 9., sp) * smoothstep(0.15, 0.6, vD) * smoothstep(0.45, 0.75, vnoise(vXZ * 2.3 - vVel * uFlowT * 0.4)) * (1. - uStiff);
        froth += smoothstep(1.2, 3.5, vSlope) * 0.25 * (1. - uStiff);
        vec3 deep = vec3(0.02, 0.0068, 0.002), amber = vec3(0.16, 0.048, 0.008);
        vec3 c = mix(deep, amber, thin * 0.85 * mix(1., 0.35, smoothstep(0.8, 2.5, vSlope)));
        c = mix(c, vec3(0.09, 0.04, 0.015), clamp(froth, 0., 1.) * 0.7);
        diffuseColor.rgb = c;
        diffuseColor.a = 1. - uGhost;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        {
          float ph = fract(uFlowT * 0.5), w = abs(ph * 2. - 1.);
          vec2 p = vXZ * 1.1;
          float e = 0.035;
          float a0 = folds(p, vVel, ph), a1 = folds(p + vec2(e, 0.), vVel, ph), a2 = folds(p + vec2(0., e), vVel, ph);
          float b0 = folds(p + 7.3, vVel, fract(ph + 0.5)), b1 = folds(p + 7.3 + vec2(e, 0.), vVel, fract(ph + 0.5)), b2 = folds(p + 7.3 + vec2(0., e), vVel, fract(ph + 0.5));
          vec2 gA = vec2(a1 - a0, a2 - a0) / e, gB = vec2(b1 - b0, b2 - b0) / e;
          vec2 gr = mix(gA, gB, w);
          // cooled: a wrinkled skin
          float k = 0.025;
          float s0 = fbm(vXZ * 7.), s1 = fbm(vXZ * 7. + vec2(k * 7., 0.)), s2 = fbm(vXZ * 7. + vec2(0., k * 7.));
          vec2 gs = vec2(s1 - s0, s2 - s0) / k;
          float amp = (0.09 + 0.05 * min(length(vVel), 6.) / 6.) * uDetail * smoothstep(2.2, 0.5, vSlope);
          vec2 g = gr * amp * (1. - uStiff * 0.6) + gs * 0.06 * uStiff;
          vec3 nW = normalize(vec3(-g.x, 1., -g.y));
          // the steep face of the wave: rolling ropes and sags that run down it
          float kw = smoothstep(0.7, 2.2, vSlope) * (1. - uStiff) * uDetail;
          if (kw > 0.) {
            float hh = (vXZ.x + vXZ.y) * 0.9, yy = vWY * 1.6 - uFlowT * 1.3;
            float w0 = fbm(vec2(hh, yy)), wx = fbm(vec2(hh + 0.05, yy)), wy = fbm(vec2(hh, yy + 0.05));
            vec2 gw = vec2(wx - w0, wy - w0) / 0.05;
            nW = normalize(nW + kw * vec3(gw.x * 0.35, gw.y * 0.35, gw.x * 0.35));
          }
          vec3 nV = normalize((viewMatrix * vec4(nW, 0.)).xyz);
          normal = normalize(normal + (nV - (viewMatrix * vec4(0., 1., 0., 0.)).xyz));
        }`,
      '#include <lights_physical_fragment>': SYRUP_SPEC,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.55, clamp(froth, 0., 1.)) + uStiff * 0.22;`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        {
          // light through the thin syrup and the wave's lip (a cheap subsurface): strongest looking toward the sun
          vec3 V = normalize(vViewPosition);
          float back = pow(max(dot(V, -normalize(uSunV)) * -1. + 0., 0.), 1.) ;
          float toward = pow(max(dot(-V, normalize(uSunV)), 0.), 3.);
          float lip = smoothstep(0.6, 2.2, vSlope) * smoothstep(0.3, 2.5, vD);
          totalEmissiveRadiance += uSunC * vec3(0.55, 0.16, 0.02) * uGlow * (thin * 0.08 + lip * 0.2 * (0.3 + toward)) * (1. - uStiff * 0.7);
          totalEmissiveRadiance += vec3(0.42, 0.13, 0.02) * uGhost * 0.6;
        }`,
    },
  });
  const surf = new THREE.Mesh(geo, mat);
  surf.frustumCulled = false; surf.receiveShadow = true; surf.castShadow = true;
  // shadow pass: the same displacement
  const dmat = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  dmat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${GLSL_FIELD}`)
      .replace('#include <begin_vertex>', `vec2 xz0 = (modelMatrix * vec4(position, 1.)).xz; vec4 F0 = fieldAt(xz0);
        vec3 transformed = vec3(position); transformed.y = groundAt(xz0) + max(F0.r, 0.) + (F0.r < 0.006 ? -0.06 : 0.006);`);
  };
  surf.customDepthMaterial = dmat;

  // ---------------------------------------------------------------- droplets (ballistic, from the sim's spawn list)
  const ND = 2600;
  const dropGeo = new THREE.IcosahedronGeometry(1, 2);
  const dropMat = new THREE.MeshPhysicalMaterial({ color: '#0E0502', roughness: 0.18, envMapIntensity: 0.3, specularColor: new THREE.Color('#B07040'), emissive: '#3A1403', emissiveIntensity: 0.3 });
  syrupGloss(dropMat);
  const drops = new THREE.InstancedMesh(dropGeo, dropMat, ND);
  drops.frustumCulled = false; drops.castShadow = true; drops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // ---------------------------------------------------------------- debris: barrels, carts, planks
  const barrelGeo = (() => {
    const g = new THREE.CylinderGeometry(0.29, 0.29, 0.86, 18, 6);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i); const k = 1 + 0.16 * (1 - (y / 0.43) ** 2); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); }
    g.computeVertexNormals(); return g;
  })();
  const woodMat = new THREE.MeshStandardMaterial({ color: '#6A4A2E', roughness: 0.82 });
  patch(woodMat, { vHead: 'varying vec3 vOP2;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvOP2 = position;' },
    fHead: 'varying vec3 vOP2;', frag: { '#include <color_fragment>': `#include <color_fragment>
      float gr = vnoise(vec2(atan(vOP2.z, vOP2.x) * 9., vOP2.y * 2.)) * 0.5 + vnoise(vOP2.xy * vec2(40., 3.)) * 0.5;
      diffuseColor.rgb *= 0.65 + 0.5 * gr;
      // iron hoops
      float hoop = step(abs(abs(vOP2.y) - 0.3), 0.025) + step(abs(vOP2.y), 0.02);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.06, 0.055, 0.05), clamp(hoop, 0., 1.));
      // coated with syrup below the waterline
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.01, 0.003), smoothstep(0.05, -0.15, vOP2.y) * 0.9);` } });
  const NB = 32;
  const barrels = new THREE.InstancedMesh(barrelGeo, woodMat, NB);
  const plankGeo = new THREE.BoxGeometry(2.4, 0.05, 0.22);
  const plankMat = new THREE.MeshStandardMaterial({ color: '#8A7A66', roughness: 0.85 });
  patch(plankMat, { vHead: 'varying vec3 vOP3;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvOP3 = position;' },
    fHead: 'varying vec3 vOP3;', frag: { '#include <color_fragment>': `#include <color_fragment>
      diffuseColor.rgb *= 0.7 + 0.4 * vnoise(vOP3.xz * vec2(3., 40.));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.035, 0.012, 0.004), 0.55 + 0.4 * vnoise(vOP3.xz * 6.));` } });
  const NP = 140;
  const planks = new THREE.InstancedMesh(plankGeo, plankMat, NP);
  const cartGeo = (() => {
    const parts = [];
    const bed = new THREE.BoxGeometry(2.6, 0.12, 1.3); bed.translate(0, 0.55, 0); parts.push(bed);
    for (const z of [-0.65, 0.65]) { const s = new THREE.BoxGeometry(2.6, 0.35, 0.06); s.translate(0, 0.78, z); parts.push(s); }
    for (const z of [-0.72, 0.72]) { const w = new THREE.TorusGeometry(0.5, 0.05, 6, 20); w.translate(0, 0.5, z); parts.push(w); }
    const sh = new THREE.BoxGeometry(2.2, 0.06, 0.06); sh.translate(2.2, 0.6, 0.35); parts.push(sh);
    const sh2 = sh.clone(); sh2.translate(0, 0, -0.7); parts.push(sh2);
    return mergeAll(parts);
  })();
  const NC = 3;
  const carts = new THREE.InstancedMesh(cartGeo, woodMat, NC);
  for (const m of [barrels, planks, carts]) { m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }

  const group = new THREE.Group();
  group.add(surf, drops, barrels, planks, carts);

  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3();
  let lastS = -1;
  function probe(x, z) { return probeF(sim, field, x, z); }
  function surfY(x, z) { return groundY(x, z) + Math.max(0, probe(x, z).d); }
  /** s: simulated time (s < 0: the tank still whole: no flood). opts: { flowT, stiff, glow, ghost, drops (0..1), debris } */
  function set(s, o = {}) {
    const on = s >= 0;
    surf.visible = on && o.surface !== false;
    if (on && s !== lastS) {
      sample(sim, s, field);
      for (let c = 0; c < N * 4; c++) half[c] = THREE.DataUtils.toHalfFloat(field[c]);
      tex.needsUpdate = true; lastS = s;
    }
    U.uFlowT.value = o.flowT ?? s; U.uStiff.value = o.stiff ?? 0; U.uGlow.value = o.glow ?? 1; U.uGhost.value = o.ghost ?? 0;
    U.uDetail.value = o.detail ?? 1;
    // droplets alive at s
    let k = 0;
    const g = 9.81, dScale = o.drops ?? 1;
    if (on && dScale > 0) {
      for (const D of sim.drops) {
        if (D[0] > s) break;
        const a = s - D[0];
        if (a > 2.2) continue;
        const x = D[1] + D[4] * a, y = D[2] + D[5] * a - 0.5 * g * a * a, z = D[3] + D[6] * a;
        if (y < -0.2) continue;
        const sy = surfY(x, z);
        if (y < sy - D[7] * 0.5 && a > 0.08) continue;
        if (k >= ND) break;
        const vx = D[4], vy = D[5] - g * a, vz = D[6];
        const sp = Math.sqrt(vx * vx + vy * vy + vz * vz);
        const r = Math.min(0.09, Math.max(0.03, D[7] * 0.5)) * dScale * Math.min(1, a * 12) * (1 - Math.max(0, a - 1.8) / 0.4);
        P3.set(x, y, z);
        Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(vx / sp, vy / sp, vz / sp));
        S3.set(r * 0.9, r * (1 + Math.min(0.3, sp * 0.03)), r * 0.9);
        M4.compose(P3, Q, S3); drops.setMatrixAt(k++, M4);
      }
    }
    drops.count = k; drops.instanceMatrix.needsUpdate = true;
    // debris along its recorded path
    const f = Math.max(0, Math.min(sim.nSnap - 1.001, Math.max(0, s) * sim.hz)), i0 = Math.floor(f), w = f - i0;
    let nb = 0, np = 0, nc = 0;
    for (const D of sim.debris) {
      if (D.kind === 'plank' && (!on || s < D.t0)) continue;
      const pa = D.path, o0 = i0 * 4, o1 = (i0 + 1) * 4;
      const x = pa[o0] + (pa[o1] - pa[o0]) * w, z = pa[o0 + 1] + (pa[o1 + 1] - pa[o0 + 1]) * w, yaw = pa[o0 + 2] + (pa[o1 + 2] - pa[o0 + 2]) * w;
      const free = pa[o0 + 3] > 0.5;
      const dep = on ? probe(x, z).d : 0;
      const bob = Math.sin(s * 2.3 + x) * 0.05;
      if (D.kind === 'barrel') {
        if (nb >= NB) continue;
        const floatY = free ? groundY(x, z) + dep - 0.12 + bob : 0.43 * (D.yaw > 3 ? 1 : 1);
        if (free) { E.set(Math.PI / 2 + Math.sin(s + x) * 0.2, yaw, Math.sin(s * 1.3 + z) * 0.15); P3.set(x, Math.max(0.28, floatY), z); }
        else { E.set(0, yaw, 0); P3.set(x, 0.43, z); }
        Q.setFromEuler(E); M4.compose(P3, Q, S3.set(1, 1, 1)); barrels.setMatrixAt(nb++, M4);
      } else if (D.kind === 'plank') {
        if (np >= NP) continue;
        const age = s - D.t0;
        const yy = groundY(x, z) + Math.max(dep, 0.05) - 0.01 + bob * 0.5 + Math.max(0, 3 - age * 4);
        E.set(Math.sin(s * 1.7 + x * 3) * 0.25, yaw, Math.sin(s * 1.1 + z * 2) * 0.3 + Math.max(0, 1 - age) * 2);
        Q.setFromEuler(E); M4.compose(P3.set(x, yy, z), Q, S3.set(0.7 + (D.yaw % 1) * 0.6, 1, 1)); planks.setMatrixAt(np++, M4);
      } else {
        if (nc >= NC) continue;
        const yy = free ? groundY(x, z) + dep - 0.45 + bob : 0;
        E.set(free ? Math.sin(s + x) * 0.25 : 0, yaw, free ? Math.sin(s * 0.8) * 0.2 : 0);
        Q.setFromEuler(E); M4.compose(P3.set(x, Math.max(0, yy), z), Q, S3.set(1, 1, 1)); carts.setMatrixAt(nc++, M4);
      }
    }
    barrels.count = nb; planks.count = np; carts.count = nc;
    for (const m of [barrels, planks, carts]) m.instanceMatrix.needsUpdate = true;
    barrels.visible = o.debris !== false; planks.visible = on && o.debris !== false; carts.visible = o.debris !== false;
  }
  return { group, surf, set, field, probe, surfY, U, stainTex, mat };
}

export function mergeAll(list) {
  const arrs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of arrs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  let o = 0;
  for (const g of arrs) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
}

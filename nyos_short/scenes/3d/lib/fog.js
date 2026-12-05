// scenes/3d/lib/fog.js -- the CO2 cloud, SHOWN as a heavy fog: it fills the crater ~46 m deep, spills through the
// notch and runs down the valleys as a layer ~45 m thick, following the ground.
//   A field on a 15 m grid: terrain height, the fog's top surface, and the distance the gas has to travel from the
//   eruption (Dijkstra over every cell the layer can cover), so one number, the front's progress fp (m), drives it all.
//   shell     3 stacked translucent surfaces (the layer's body, lit by the moon, noise rolling with the flow)
//   puffs     soft billboards that roll along the front and over the layer (volume, billowing)
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';
import { floorAt, valleyAt, lakeE } from './land.js';

export const FD = { x0: -1500, x1: 1500, z0: -4500, z1: 1100, step: 15 };

export function buildField(hAt, { top = 46, thick = 44 } = {}) {
  const nx = Math.round((FD.x1 - FD.x0) / FD.step) + 1, nz = Math.round((FD.z1 - FD.z0) / FD.step) + 1;
  const N = nx * nz;
  const Hh = new Float32Array(N), Top = new Float32Array(N), S = new Float32Array(N).fill(1e9);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = FD.x0 + i * FD.step, z = FD.z0 + j * FD.step, k = j * nx + i;
    const h = hAt(x, z);
    Hh[k] = h;
    const e = lakeE(x, z);
    let tp = -1e4;
    if (e < 1.5 && z > -1150) tp = top;
    if (z < -820) {
      const v = valleyAt(x, z);
      const vt = floorAt(v.s) + thick - 0.05 * Math.max(0, v.d - 120);
      const k2 = Math.min(1, Math.max(0, (-z - 820) / 200));
      tp = Math.max(tp * (1 - k2) + vt * k2, vt);
    }
    Top[k] = tp;
  }
  // Dijkstra (binary heap) from the eruption point over cells the layer covers
  const heap = [], push = (d, k) => { heap.push([d, k]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top0 = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top0; };
  const i0 = Math.round((0 - FD.x0) / FD.step), j0 = Math.round((0 - FD.z0) / FD.step);
  S[j0 * nx + i0] = 0; push(0, j0 * nx + i0);
  const nb = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (heap.length) {
    const [d, k] = pop();
    if (d > S[k]) continue;
    const i = k % nx, j = (k / nx) | 0;
    for (const [di, dj, c] of nb) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
      const kk = jj * nx + ii;
      if (Top[kk] - Hh[kk] < 1.5) continue;
      // downhill is quick, across is slower
      const dh = Hh[kk] - Hh[k];
      const cost = c * FD.step * (dh < 0 ? 0.85 : 1.15);
      if (d + cost < S[kk]) { S[kk] = d + cost; push(d + cost, kk); }
    }
  }
  const tex = new Float32Array(N * 4);
  for (let k = 0; k < N; k++) { tex[k * 4] = Hh[k]; tex[k * 4 + 1] = Top[k]; tex[k * 4 + 2] = Math.min(S[k], 1e5); tex[k * 4 + 3] = 1; }
  const dt = new THREE.DataTexture(tex, nx, nz, THREE.RGBAFormat, THREE.FloatType);
  dt.minFilter = dt.magFilter = THREE.LinearFilter; dt.needsUpdate = true;
  const at = (x, z) => {
    const i = Math.max(0, Math.min(nx - 1, Math.round((x - FD.x0) / FD.step))), j = Math.max(0, Math.min(nz - 1, Math.round((z - FD.z0) / FD.step)));
    const k = j * nx + i; return { h: Hh[k], top: Top[k], s: S[k] };
  };
  return { tex: dt, nx, nz, at, S, Hh, Top };
}

const COMMON = `
  uniform sampler2D uField; uniform vec4 uBox;   // x0, z0, w, d
  uniform float uFp, uFront, uTime, uMax, uGone, uDiag;
  vec4 field(vec2 xz){ return texture2D(uField, (xz - uBox.xy) / uBox.zw); }
  float depthAt(vec4 f){
    float full = max(f.y - f.x, 0.);
    float fill = smoothstep(0., uFront, uFp - f.z);
    // the nose: a little thicker just behind the front, thinner far behind (the gas keeps running on)
    float nose = 1. + 0.35 * exp(-pow((uFp - f.z - uFront * 1.3) / (uFront * 0.9), 2.));
    return min(full, uMax) * fill * nose * (1. - uGone);
  }`;

export function buildFog(field, { color = '#A9E4FF' } = {}) {
  const box = new THREE.Vector4(FD.x0, FD.z0, FD.x1 - FD.x0 + FD.step, FD.z1 - FD.z0 + FD.step);
  const uniforms = {
    uField: { value: field.tex }, uBox: { value: box }, uFp: { value: 0 }, uFront: { value: 140 }, uTime: { value: 0 },
    uMax: { value: 60 }, uGone: { value: 0 }, uDiag: { value: 0 },
    uCol: { value: new THREE.Color(color) }, uMoonDir: { value: new THREE.Vector3(0, 0.3, -1) }, uLight: { value: new THREE.Color(0.6, 0.7, 1) },
    uAmb: { value: new THREE.Color(0.05, 0.07, 0.12) }, uGlow: { value: 0.12 }, uAlpha: { value: 1 }, uFogCol: { value: new THREE.Color(0, 0, 0) }, uFogD: { value: 1e9 },
  };
  const group = new THREE.Group();
  // ---- shell layers
  const g = new THREE.PlaneGeometry(1, 1, field.nx - 1, field.nz - 1);
  g.rotateX(-Math.PI / 2); g.translate(0.5, 0, 0.5);           // 0..1 in x and z (z grows towards +z)
  const shellMat = (frac, alpha, seed) => new THREE.ShaderMaterial({
    uniforms: Object.assign({}, uniforms, { uFrac: { value: frac }, uLA: { value: alpha }, uSeed: { value: seed } }),
    vertexShader: `${COMMON}
      uniform float uFrac;
      varying vec3 vW; varying float vD; varying vec3 vN;
      void main(){
        vec2 xz = uBox.xy + vec2(position.x, position.z) * uBox.zw;
        vec4 f = field(xz);
        float d = depthAt(f);
        float y = d > 0.3 ? f.x + d * uFrac : f.x - 3.;
        // the top's slope (for a little surface shading)
        float e = 15.;
        vec4 fx = field(xz + vec2(e, 0.)), fz = field(xz + vec2(0., e));
        float yx = fx.x + depthAt(fx) * uFrac, yz = fz.x + depthAt(fz) * uFrac;
        vN = normalize(vec3(-(yx - y) / e, 1., -(yz - y) / e));
        vW = vec3(xz.x, y, xz.y); vD = d;
        gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.);
      }`,
    fragmentShader: `${NOISE}\n${COMMON}
      uniform vec3 uCol, uMoonDir, uLight, uAmb, uFogCol; uniform float uGlow, uAlpha, uLA, uSeed, uFrac, uFogD;
      varying vec3 vW; varying float vD; varying vec3 vN;
      void main(){
        if (vD < 0.3) discard;
        vec3 V = normalize(vW - cameraPosition);
        float dist = length(vW - cameraPosition);
        vec2 flow = vec2(0., -1.) * uTime * 9.;
        vec3 q = vW * 0.012 + vec3(uSeed * 7.1, uTime * 0.05, 0.);
        float n = vnoise3(q + vec3(flow.x, 0., flow.y) * 0.012) * 0.6 + vnoise3(q * 2.7 - uTime * 0.07) * 0.3 + vnoise3(q * 7.5) * 0.1;
        n = mix(n, 0.65, uDiag);
        float thick = vD / max(abs(V.y), 0.22);
        float n2 = vnoise3(vW * 0.004 + vec3(0., uTime * 0.03, uSeed));
        float a = (1. - exp(-thick * 0.025)) * smoothstep(0.32, 0.8, n) * (0.45 + 0.55 * n2) * uLA * uAlpha;
        a *= smoothstep(0.3, 6., vD);
        float fwd = pow(max(dot(V, normalize(uMoonDir)), 0.), 5.);
        float top = 0.6 + 0.4 * max(dot(vN, normalize(uMoonDir)), 0.);
        float lum = 0.5 + 0.75 * smoothstep(0.3, 0.9, n) * (0.6 + 0.4 * n2);
        vec3 col = uCol * (uAmb * 2.0 + uLight * (0.3 * top + 1.1 * fwd)) * lum + uCol * uGlow;
        col = mix(col, uCol * 0.6, uDiag * 0.5);
        col = mix(col, uFogCol, 1. - exp(-dist / uFogD));
        gl_FragColor = vec4(col * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const layers = [];
  for (const [frac, al, sd] of [[0.4, 0.5, 1], [0.72, 0.55, 2], [1.0, 0.6, 3]]) {
    const m = new THREE.Mesh(g, shellMat(frac, al, sd));
    m.frustumCulled = false; m.renderOrder = 5;
    group.add(m); layers.push(m);
  }
  // ---- puffs: soft billboards on the layer and along the front
  const rnd = mulberry(91);
  const cand = [];
  for (let k = 0; k < 60000 && cand.length < 4200; k++) {
    const x = FD.x0 + rnd() * (FD.x1 - FD.x0), z = FD.z0 + rnd() * (FD.z1 - FD.z0);
    const f = field.at(x, z);
    if (f.top - f.h < 12 || f.s > 9e4) continue;
    cand.push([x, z, f.s, 20 + rnd() * 40, rnd()]);
  }
  const pg = new THREE.InstancedBufferGeometry();
  pg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  pg.setIndex([0, 1, 2, 0, 2, 3]);
  const ia = new Float32Array(cand.length * 4), ib = new Float32Array(cand.length);
  cand.forEach((c, i) => { ia.set([c[0], c[1], c[2], c[3]], i * 4); ib[i] = c[4]; });
  pg.setAttribute('aP', new THREE.InstancedBufferAttribute(ia, 4));
  pg.setAttribute('aR', new THREE.InstancedBufferAttribute(ib, 1));
  pg.instanceCount = cand.length;
  const puffMat = new THREE.ShaderMaterial({
    uniforms: Object.assign({}, uniforms, { uPA: { value: 0.85 } }),
    vertexShader: `${COMMON}
      attribute vec4 aP; attribute float aR;
      varying vec2 vUv; varying float vA; varying vec3 vW; varying float vR;
      void main(){
        vec2 xz = aP.xy;
        float behind = uFp - aP.z;
        // puffs roll forward with the gas for a while after the front passes
        float roll = clamp(behind, 0., 400.);
        vec4 f = field(xz);
        float d = depthAt(f);
        float life = smoothstep(-30., 60., behind) * (1. - smoothstep(500., 900., behind) * 0.65);
        float s = aP.w * (0.6 + 0.6 * smoothstep(0., 200., behind)) * (0.8 + 0.4 * sin(uTime * 0.5 + aR * 30.));
        vec3 c = vec3(xz.x, f.x + d * (0.45 + 0.35 * aR) + s * 0.25, xz.y);
        c.y += sin(uTime * 0.7 + aR * 20.) * 2.;
        vA = life * smoothstep(1., 10., d);
        vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
        vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float rot = aR * 6.28 + uTime * 0.1 * (aR - 0.5);
        vec2 p = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * position.xy;
        vec3 w = c + (right * p.x + up * p.y * 0.7) * s;
        vUv = position.xy; vW = w; vR = aR;
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: `${NOISE}\n
      uniform vec3 uCol, uMoonDir, uLight, uAmb, uFogCol; uniform float uGlow, uAlpha, uPA, uTime, uFogD;
      varying vec2 vUv; varying float vA; varying vec3 vW; varying float vR;
      void main(){
        float r = length(vUv);
        if (r > 1. || vA < 0.002) discard;
        float n = fbm(vUv * 2.2 + vR * 13. + uTime * 0.08) * 0.75 + vnoise(vUv * 6. - uTime * 0.2) * 0.25;
        float a = smoothstep(1., 0.15, r) * smoothstep(0.3, 0.75, n) * vA * uPA * uAlpha;
        vec3 V = normalize(vW - cameraPosition);
        float fwd = pow(max(dot(V, normalize(uMoonDir)), 0.), 5.);
        float lit = 0.55 + 0.45 * (vUv.y * 0.5 + 0.5);
        vec3 col = uCol * (uAmb * 2.2 + uLight * (0.3 * lit + 1.0 * fwd)) + uCol * uGlow;
        col = mix(col, uFogCol, 1. - exp(-length(vW - cameraPosition) / uFogD));
        gl_FragColor = vec4(col * a, a);
      }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const puffs = new THREE.Mesh(pg, puffMat);
  puffs.frustumCulled = false; puffs.renderOrder = 6;
  group.add(puffs);
  const mats = [...layers.map((l) => l.material), puffMat];
  return {
    group, layers, puffs, mats,
    set(k, v) { for (const m of mats) if (m.uniforms[k]) { if (m.uniforms[k].value && m.uniforms[k].value.copy && v.copy) m.uniforms[k].value.copy(v); else m.uniforms[k].value = v; } },
  };
}

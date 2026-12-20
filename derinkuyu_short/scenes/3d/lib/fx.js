// scenes/3d/lib/fx.js -- soft particles (dust, smoke, air, chips, splashes), the ghost shafts of the x-ray view, the long
// tunnel to Kaymakli, and the depth ruler's 3D tick marks. Every emitter is a pure function of t (deterministic, loopable).
import * as THREE from 'three';
import { mulberry } from './common.js';
import { LV, SHAFTS } from './layout.js';

// ---------------------------------------------------------------- puffs: camera-facing soft sprites
export function buildPuffs(cap, { additive = false, name = 'puffs' } = {}) {
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position; g.attributes.uv = quad.attributes.uv;
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);   // xyz, size
  const aC = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4);   // rgb, alpha
  const aR = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2);   // rotation, seed
  g.setAttribute('aP', aP); g.setAttribute('aC', aC); g.setAttribute('aR', aR); g.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: `
      attribute vec4 aP; attribute vec4 aC; attribute vec2 aR; varying vec2 vUv; varying vec4 vC; varying float vS;
      void main(){
        vUv = uv; vC = aC; vS = aR.y;
        vec4 mv = viewMatrix * vec4(aP.xyz, 1.);
        float c = cos(aR.x), s = sin(aR.x);
        vec2 q = vec2(c * position.x - s * position.y, s * position.x + c * position.y) * aP.w;
        mv.xy += q;
        gl_Position = (aC.a <= 0.002 || mv.z > -0.15) ? vec4(0., 0., -2., 1.) : projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying vec2 vUv; varying vec4 vC; varying float vS;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
        return mix(mix(hh(i), hh(i + vec2(1, 0)), f.x), mix(hh(i + vec2(0, 1)), hh(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec2 d = vUv - 0.5; float r = length(d) * 2.;
        float n = vn(vUv * 4. + vS * 17.) * 0.6 + vn(vUv * 9. + vS * 7.) * 0.4;
        float a = smoothstep(1., 0.25, r + (n - 0.5) * 0.6);
        a *= vC.a; if (a <= 0.003) discard;
        ${additive ? 'gl_FragColor = vec4(vC.rgb * a, 1.);' : 'gl_FragColor = vec4(vC.rgb, a);'}
      }`,
  });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 6; mesh.name = name;
  let n = 0;
  return {
    mesh,
    begin() { n = 0; },
    add(x, y, z, size, r, gg, b, a, rot = 0, seed = 0) { if (a <= 0.002 || n >= cap) return; aP.setXYZW(n, x, y, z, size); aC.setXYZW(n, r, gg, b, a); aR.setXY(n, rot, seed); n++; },
    commit() { g.instanceCount = n; aP.needsUpdate = true; aC.needsUpdate = true; aR.needsUpdate = true; },
  };
}

// ---------------------------------------------------------------- the ghost shafts (x-ray): 54 shafts from the surface, behind the cut
export function buildGhostShafts() {
  const r = mulberry(54);
  const list = [];
  for (const s of SHAFTS) list.push({ x: s.x, z: s.z - 0.0, y1: s.y1, rr: s.r, real: true });
  while (list.length < 54) {
    const x = -33 + r() * 66, z = -1.2 - r() * 11, lvl = 1 + Math.floor(r() * 8);
    if (list.some((q) => Math.abs(q.x - x) < 1.6 && Math.abs(q.z - z) < 2)) continue;
    list.push({ x, z, y1: LV[lvl] + 0.3, rr: 0.35 + r() * 0.2, real: false });
  }
  const geo = new THREE.CylinderGeometry(1, 1, 1, 16, 1, true); geo.translate(0, -0.5, 0);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uTime: { value: 0 }, uFlow: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vW; varying vec3 vN; varying float vY; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vY = -position.y;
      vN = normalize(mat3(modelMatrix * instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uK, uTime, uFlow; varying vec3 vW; varying vec3 vN; varying float vY;
      void main(){
        vec3 v = normalize(cameraPosition - vW); float rim = 1. - abs(dot(normalize(vN), v)); rim = 0.25 + 0.75 * rim * rim;
        float grow = smoothstep(uK * 1.15 - 0.15, uK * 1.15 - 0.2, vY);       // drawn from the top down as uK goes 0 -> 1
        float flow = 0.6 + 0.4 * smoothstep(0.6, 1., fract(vW.y * 0.25 + uTime * 1.6 * uFlow));
        gl_FragColor = vec4(vec3(0.42, 0.75, 1.0) * rim * grow * flow * 0.55, 1.);
      }`,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.name = 'ghostShafts';
  const M = new THREE.Matrix4();
  list.forEach((q, i) => { M.makeScale(q.rr, 0.6 - q.y1, q.rr); M.setPosition(q.x, 0.6, q.z); mesh.setMatrixAt(i, M); });
  // u along the shaft (vY) is in world metres from the top because the instance scale is folded in: normalise in the shader
  mat.vertexShader = mat.vertexShader.replace('vY = -position.y;', 'vY = -position.y;');
  return { mesh, list, mat };
}

// ---------------------------------------------------------------- the long tunnel to Kaymakli: a glowing dotted line underground
export function buildLongTunnel(from, to, depth) {
  const pts = [];
  const N = 160;
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = from.x + (to.x - from.x) * u + Math.sin(u * 7.1) * 120 * Math.sin(u * Math.PI);
    const z = from.z + (to.z - from.z) * u + Math.sin(u * 4.3 + 1) * 90 * Math.sin(u * Math.PI);
    pts.push(new THREE.Vector3(x, depth(u), z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, 600, 6, 8, false);
  const mat = new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 }, uTime: { value: 0 }, uA: { value: 0 } },
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uK, uTime, uA; varying vec2 vUv;
      void main(){
        float u = vUv.x; if (u > uK) discard;
        float dash = smoothstep(0.35, 0.5, fract(u * 60. - uTime * 1.2)) * smoothstep(0.95, 0.8, fract(u * 60. - uTime * 1.2));
        float head = exp(-pow((uK - u) * 30., 2.));
        gl_FragColor = vec4(vec3(1.0, 0.7, 0.35) * (0.35 + 0.65 * dash + 2. * head) * uA, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.name = 'longTunnel';
  return { mesh, mat, curve };
}

// ---------------------------------------------------------------- a shaft of daylight down a well (soft additive column)
export function buildBeam(x, z, y0, y1, r) {
  const U = { uK: { value: 0 }, uTime: { value: 0 } };
  const geo = new THREE.CylinderGeometry(r, r, y0 - y1, 24, 40, true); geo.translate(x, (y0 + y1) / 2, z);
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vN, vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uK, uTime; varying vec3 vN, vW;
      float h(float n){ return fract(sin(n) * 43758.5453); }
      void main(){
        vec3 v = normalize(cameraPosition - vW);
        float f = abs(dot(normalize(vN), v)); f = f * f;
        float d = clamp((${y0.toFixed(1)} - vW.y) / ${(y0 - y1).toFixed(1)}, 0., 1.);
        float shim = 0.8 + 0.2 * sin(vW.y * 1.7 + uTime * 0.8) * sin(vW.y * 0.43 - uTime * 0.5 + atan(vN.z, vN.x) * 3.);
        float a = uK * f * shim * (0.16 - 0.08 * d) * smoothstep(0., 0.01, d) * smoothstep(0.6, 4.0, distance(cameraPosition, vW));
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.8) * a, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.renderOrder = 7; mesh.name = 'wellBeam';
  return { mesh, U };
}

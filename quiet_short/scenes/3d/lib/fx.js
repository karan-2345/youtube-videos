// scenes/3d/lib/fx.js -- small things: air rushing down to the lungs, phantom sounds round a head, the volume knob.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/** Breath as streaks of air: from in front of the nose, down the windpipe and out into the lungs (rest space). */
export function buildWind(lungSDF) {
  const r = mulberry(41), N = 150, K = 9, pos = [], aU = [], aS = [], idx = [], lobes = [lungSDF(1), lungSDF(-1)];
  for (let i = 0; i < N; i++) {
    const s = r() < 0.5 ? 1 : -1; let e; do { e = V3(s * (0.02 + 0.12 * r()), 1.13 + 0.26 * r(), -0.06 + 0.12 * r()); } while (lobes[s > 0 ? 0 : 1](e.x, e.y, e.z) > -0.008);
    const o = V3((r() - 0.5) * 0.16, 1.60 + (r() - 0.6) * 0.12, 0.30 + 0.12 * r()), j = () => (r() - 0.5) * 0.007;
    const c = new THREE.CatmullRomCurve3([o, V3(0.006 * s + j(), 1.585, 0.115), V3(j(), 1.572, 0.05), V3(j(), 1.52, 0.014), V3(j(), 1.4, 0.008), V3(j(), 1.325, 0.003), V3(0.045 * s + j(), 1.275 + j(), 0.0), e.clone().lerp(V3(0.05 * s, 1.27, 0), 0.35), e], false, 'centripetal');
    const sd = r(), st = pos.length / 3; void K;
    for (let k = 0; k < 34; k++) { const u = k / 33, p = c.getPointAt(u); for (const side of [-1, 1]) { pos.push(p.x, p.y, p.z); aU.push(u, side); aS.push(sd); } }
    for (let k = 0; k < 33; k++) { const a = st + k * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aU', new THREE.Float32BufferAttribute(aU, 2)); g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1)); g.setIndex(idx);
  const U = { uT: { value: 0 }, uA: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `attribute vec2 aU; attribute float aS; varying float vU, vS, vE; void main(){ vU = aU.x; vS = aS; vE = aU.y; vec4 mv = modelViewMatrix * vec4(position, 1.); mv.x += aU.y * 0.0011; mv.y += aU.y * 0.0006; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vU, vS, vE; uniform float uT, uA; void main(){ float w = fract(vU * 0.9 - uT * (0.75 + 0.4 * vS) + vS * 7.); float a = smoothstep(0.72, 0.97, w) * (1. - smoothstep(0.97, 1., w)); a *= smoothstep(0., 0.12, vU) * mix(0.07, 1., smoothstep(0.35, 0.72, vU)) * (1. - smoothstep(0.93, 1., vU)) * (1. - vE * vE); gl_FragColor = vec4(vec3(1., 0.92, 0.82) * a * uA * 1.7, 1.); }` }));
  m.renderOrder = 12; m.frustumCulled = false;
  return { mesh: m, U };
}

/** A sound that isn't there: broken rings that wander outwards from an ear. */
export function buildPhantom() {
  const U = { uT: { value: 0 }, uA: { value: 0 }, uSeed: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy; gl_Position = projectionMatrix * c; }',
    fragmentShader: `varying vec2 vP; uniform float uT, uA, uSeed; ${NOISE} void main(){ float r = length(vP), a = atan(vP.y, vP.x); float wob = 0.05 * (2. * vnoise(vec2(cos(a) * 1.6 + uSeed + uT * 0.5, sin(a) * 1.6 + uSeed)) - 1.); float q = (r + wob) / 0.085 - uT * 1.25;
      float line = pow(smoothstep(0.42, 0., abs(fract(q) - 0.5)), 1.6); float dash = smoothstep(0.30, 0.72, vnoise(vec2(cos(a) * 2.1 + floor(q) * 5.7 + uSeed * 3., sin(a) * 2.1 + uT * 0.5)));
      float side = smoothstep(0.15, 0.75, abs(cos(a))); float env = smoothstep(0.12, 0.17, r) * exp(-pow(max(r - 0.16, 0.) / 0.17, 2.)); gl_FragColor = vec4(mix(vec3(0.72, 0.46, 0.30), vec3(1., 0.90, 0.78), smoothstep(0.5, 0.15, r)) * line * dash * side * env * uA * 1.5, 1.); }` }));
  m.renderOrder = 40; m.frustumCulled = false; m.visible = false;
  return { mesh: m, U };
}

/** A walnut-brown volume knob with an ivory pointer and a ring of ticks that light up as it turns. */
export function buildKnob() {
  const g = new THREE.Group(), turn = new THREE.Group(); g.add(turn);
  const L = `vec3 lit(vec3 N, vec3 V, vec3 base, float gl){ vec3 K = normalize(vec3(-0.45, 0.75, 0.6)); float d = max(dot(N, K), 0.); vec3 H = normalize(K + V); float s = pow(max(dot(N, H), 0.), gl); float f = pow(1. - max(dot(N, V), 0.), 3.); return base * (0.10 + 1.0 * d) + vec3(1., 0.92, 0.82) * (s * 0.55 + f * 0.20); }`;
  const mk = (geo, col, gl, em = 0) => new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(col) }, uE: { value: em } }, vertexShader: 'varying vec3 vN, vV, vP; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vN, vV, vP; uniform vec3 uC; uniform float uE; ${NOISE} ${L} void main(){ vec3 b = uC * (0.8 + 0.35 * vnoise(vec2(vP.x * 9. + vnoise(vP.xy * 5.) * 3., vP.y * 90.))); gl_FragColor = vec4(lit(normalize(vN), normalize(vV), b, ${gl.toFixed(1)}) + uC * uE, 1.); }` }));
  // a knurled body, a dished face
  const N = 144, sh = []; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, r = 0.5 + 0.013 * Math.sin(a * 36); sh.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r)); }
  const body = new THREE.ExtrudeGeometry(new THREE.Shape(sh), { depth: 0.2, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 5, steps: 1 }); turn.add(mk(body, '#4A2E1E', 60));
  const face = new THREE.LatheGeometry([[0, 0.235], [0.3, 0.238], [0.4, 0.252], [0.44, 0.262], [0.47, 0.256], [0.5, 0.235]].map((p) => new THREE.Vector2(...p)), 80); face.rotateX(Math.PI / 2); face.scale(1, 1, 1); const fm = mk(face, '#5E3D29', 34); fm.material.side = THREE.BackSide; fm.material.vertexShader = fm.material.vertexShader.replace('normalMatrix * normal', 'normalMatrix * -normal'); turn.add(fm);
  const ptr = new THREE.CapsuleGeometry(0.024, 0.2, 6, 14); ptr.translate(0, 0.33, 0.275); turn.add(mk(ptr, '#F6EAD8', 50, 0.35));
  const plate = new THREE.CylinderGeometry(0.62, 0.64, 0.05, 80).rotateX(Math.PI / 2); plate.translate(0, 0, -0.045); g.add(mk(plate, '#2A1A11', 40));
  const ticks = []; for (let i = 0; i <= 14; i++) { const a = (225 - i * 270 / 14) * Math.PI / 180, t = new THREE.CapsuleGeometry(i % 7 ? 0.014 : 0.02, i % 7 ? 0.06 : 0.1, 4, 10); const m = mk(t, '#F3E4D0', 30, 0); m.position.set(Math.cos(a) * 0.79, Math.sin(a) * 0.79, 0); m.rotation.z = a - Math.PI / 2; g.add(m); ticks.push(m); }
  g.visible = false; g.traverse((o) => { o.frustumCulled = false; });
  return { group: g, set(v) { turn.rotation.z = (135 - v * 270) * Math.PI / 180; ticks.forEach((m, i) => { const on = Math.min(1, Math.max(0, v * 14.5 - i + 0.5)); m.material.uniforms.uE.value = 0.02 + 1.5 * on; m.material.uniforms.uC.value.setRGB(0.32 + 0.6 * on, 0.23 + 0.55 * on, 0.16 + 0.48 * on); }); } };
}

/** A reporter's notebook and pencil. */
export function buildNotebook() {
  const g = new THREE.Group(), add = (geo, c, x, y, z, rg = 0.8) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: rg })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(0.135, 0.004, 0.2), '#4A2E1E', 0, 0, 0, 0.6); add(new THREE.BoxGeometry(0.128, 0.008, 0.192), '#A89A86', 0, 0.006, 0);
  for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(0.1 - 0.03 * ((i * 7) % 3) / 2, 0.0004, 0.0018), '#6B5040', -0.004, 0.0103, -0.07 + i * 0.015);
  for (let i = 0; i < 11; i++) { const t = add(new THREE.TorusGeometry(0.0055, 0.0009, 6, 14), '#C9B59C', -0.055 + i * 0.011, 0.004, -0.1, 0.3); t.rotation.y = Math.PI / 2; }
  return g;
}

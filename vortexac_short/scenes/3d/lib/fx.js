// scenes/3d/lib/fx.js -- small things that happen on the machine: water drops that hit the hot end and boil away, the steam they make, and the wake of the bit of air.
import * as THREE from 'three';
import { NOISE, V3, cl, mix, lin, sm, hsh } from './common.js';
import { HEAT } from './air.js';

const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

/** drops that fall on the brass ring of the hot end, jump, spit and are gone */
const TOP = 10.5, G_ = 46, LIST = Array.from({ length: 11 }, (_, i) => { const a = [-.95, .55, -.15, 1.05, -.55, .25, .85, -.80, .0, .62, -.35][i]; return { t: -.62 + i * .235 + .05 * hsh(i, 71), a, r: 1.31 + .03 * (hsh(i, 72) - .5), s: .098 + .042 * hsh(i, 73), life: .62 + .30 * hsh(i, 74) }; });
export function buildDrops(envs) {
  const g = new THREE.SphereGeometry(1, 28, 18), n = LIST.length * 8, m = new THREE.ShaderMaterial({ ...PRE, depthWrite: true, vertexShader: 'varying vec3 vN, vV; void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.); vN = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * (normal / max(vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz)), 1e-7))); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'varying vec3 vN, vV; void main(){ vec3 n = normalize(vN); float nv = max(dot(n, normalize(vV)), 0.), e = pow(max(1. - nv, 0.), 2.); vec3 c = mix(vec3(.10, .115, .13), vec3(.66, .74, .82), e); c += vec3(.90, .94, 1.) * .35 * smoothstep(.1, -.75, n.y) ; c += vec3(1., 1., 1.) * 1.8 * smoothstep(.93, .975, dot(n, normalize(vec3(-.52, .62, .58)))); c += vec3(.9, .95, 1.) * .5 * smoothstep(.93, .98, dot(n, normalize(vec3(.7, .1, .6)))); float a = mix(.42, .95, e); gl_FragColor = vec4(c * a + vec3(1.) * 0., a); }' });
  const q = new THREE.InstancedMesh(g, m, n); q.frustumCulled = false; q.renderOrder = 45; const M = new THREE.Matrix4(), Z = new THREE.Quaternion();
  return { mesh: q, list: LIST, at: (d) => [d.r * Math.sin(d.a + .33), TOP, d.r * Math.cos(d.a + .33)], set(t, t0) { let k = 0; const put = (x, y, z, a, b) => { M.compose(V3(x, y, z), Z, V3(a, b, a)); q.setMatrixAt(k++, M); };
    LIST.forEach((d, i) => { const u = t - t0 - d.t, P = this.at(d); if (u < 0) { const h = .5 * G_ * u * u; if (h < 4) { const v = 1 + Math.min(.5, -u * 1.2); put(P[0], P[1] + d.s + h, P[2], d.s / Math.sqrt(v), d.s * v); } return; }
      const w = 1 - cl(u / d.life), z = d.s * Math.cbrt(w); if (w > 0) { const sq = 1 + .55 * Math.exp(-u * 9) * Math.cos(u * 46), jit = .012 * Math.sin(u * 61 + i) * cl(u * 5); put(P[0] + jit, P[1] + z * .62 / sq + .012 * Math.abs(Math.sin(u * 38 + i)), P[2], z * 1.12 * Math.sqrt(sq), z * .72 / sq); }
      for (let j = 0; j < 6; j++) { const s = u - .02 - .05 * j * hsh(i, 80 + j); if (s < 0 || s > .5) continue; const a = 6.283 * hsh(i * 7 + j, 81), v = .9 + 1.3 * hsh(i * 7 + j, 82), y = (2.6 + 2.4 * hsh(i * 7 + j, 83)) * s - .5 * 24 * s * s, r = .012 + .012 * hsh(i * 7 + j, 84), f = 1 - cl((s - .25) / .25); if (y < 0) continue; put(P[0] + Math.cos(a) * v * s, P[1] + .03 + y, P[2] + Math.sin(a) * v * s, r * f, r * f); } });
    q.count = k; q.instanceMatrix.needsUpdate = true; } };
}

/** one puff of steam or mist on a square card: gradient noise that is turned, warped and worn away with age. It must reach zero well inside the card (`smoothstep(.98, .55, r)`),
    or the card's straight edges show as flat-topped clouds. q: place on the card, vS: strength, seed, age */
const PUFF = `
  vec2 pH(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453) * 2. - 1.; }
  float pN(vec2 p){ vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(dot(pH(i), f), dot(pH(i + vec2(1., 0.)), f - vec2(1., 0.)), u.x), mix(dot(pH(i + vec2(0., 1.)), f - vec2(0., 1.)), dot(pH(i + vec2(1., 1.)), f - vec2(1., 1.)), u.x), u.y); }
  vec2 puff(vec2 q, vec3 s){ float r = length(q), t = s.y * 6.283 + s.z * (s.y > .5 ? 1.1 : -1.1), c = cos(t), d = sin(t); vec2 p = mat2(c, d, -d, c) * q * 1.25 + vec2(s.y * 37., s.y * 71.); p += .55 * vec2(pN(p * 1.3 + 5.), pN(p * 1.3 + 23.)) + vec2(0., .5 * s.z);
    float n = .5 + .62 * pN(p * 1.5) + .34 * pN(mat2(.8, .6, -.6, .8) * p * 3.1 + 7.) + .19 * pN(mat2(.28, .96, -.96, .28) * p * 6.4 + 3.) + .10 * pN(p * 13. + 9.);
    float a = smoothstep(.98, .55, r) * smoothstep(1.05, .10, r + (n - .5) * .9) * smoothstep(.22 + .22 * s.z, .86, n + .30 * (1. - r)); return vec2(a, n); }`;

/** steam: puffs of ragged noise that rise, spread and thin out */
export function buildSteam() {
  const K = 7, n = LIST.length * K, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('aP', A); g.setAttribute('aS', B);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PRE, vertexShader: 'attribute vec4 aP; attribute vec3 aS; varying vec2 vQ; varying vec3 vS; void main(){ vQ = position.xy; vS = aS; vec4 mv = modelViewMatrix * vec4(aP.xyz, 1.); mv.xy += position.xy * aP.w; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec2 vQ; varying vec3 vS; ${PUFF} void main(){ vec2 k = puff(vQ, vS); float a = k.x * vS.x; if (a < .002) discard; vec3 c = mix(vec3(.44, .47, .50), vec3(.93, .96, 1.), smoothstep(.25, .80, k.y + vQ.y * .18)); gl_FragColor = vec4(c * a, a); }` })); m.frustumCulled = false; m.renderOrder = 46;
  return { mesh: m, set(t, t0, drops) { let k = 0; LIST.forEach((d, i) => { const P = drops.at(d); for (let j = 0; j < K; j++, k++) { const u = t - t0 - d.t - j * d.life * .13, L = .95 + .4 * hsh(k, 91), q = cl(u / L); if (u <= 0 || q >= 1) { A.setXYZW(k, 0, -99, 0, .001); B.setXYZ(k, 0, 0, 0); continue; } const y = 1.9 * (1 - Math.exp(-u * 1.7)) + .25 * u; A.setXYZW(k, P[0] + (hsh(k, 92) - .5) * .5 * u + .10 * Math.sin(u * 4 + k), P[1] + .08 + y, P[2] + (hsh(k, 93) - .5) * .4 * u, .09 + .52 * Math.sqrt(q)); B.setXYZ(k, .78 * sm(q, 0, .10) * (1 - q) ** 1.4, hsh(k, 94), q); } }); A.needsUpdate = B.needsUpdate = true; } };
}

/** the wake of the bit of air: a ribbon through the places where it has just been */
export function buildTrail(n = 90) {
  const g = new THREE.BufferGeometry(), P = new THREE.Float32BufferAttribute(new Float32Array(n * 6), 3), D = new THREE.Float32BufferAttribute(new Float32Array(n * 6), 3), S = new Float32Array(n * 4), I = []; for (let i = 0; i < n; i++) { S.set([i / (n - 1), -1, i / (n - 1), 1], i * 4); if (i + 1 < n) { const a = i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } } g.setAttribute('position', P); g.setAttribute('aD', D); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 2)); g.setIndex(I);
  const U = { uW: { value: .06 }, uA: { value: 1 }, uX: { value: 0 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PRE, side: THREE.DoubleSide, uniforms: U, vertexShader: 'attribute vec3 aD; attribute vec2 aS; uniform float uW; varying vec2 vS; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vec3 d = (modelViewMatrix * vec4(aD, 0.)).xyz; mv.xyz += normalize(cross(normalize(d + 1e-6), normalize(-mv.xyz)) + 1e-6) * aS.y * uW * (1. - .6 * aS.x); vS = aS; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec2 vS; uniform float uA, uX; ${HEAT} void main(){ float v = max(1. - vS.y * vS.y, 0.), a = v * pow(max(1. - vS.x, 0.), 1.5) * uA; if (a < .003) discard; vec3 c = mix(vec3(.60, .76, .90), heat(uX), .55 * vS.x); gl_FragColor = vec4(c * 1.0 * a, a * .85); }` })); m.frustumCulled = false; m.renderOrder = 21;
  return { mesh: m, set(f, w, camera, { a = 1, x = 0 } = {}) { const L = []; for (let i = 0; i < n; i++) L.push(f(i / (n - 1))); for (let i = 0; i < n; i++) { const p = L[i], b = L[Math.max(0, i - 1)], c = L[Math.min(n - 1, i + 1)]; for (let s = 0; s < 2; s++) { P.setXYZ(i * 2 + s, ...p); D.setXYZ(i * 2 + s, b[0] - c[0], b[1] - c[1], b[2] - c[2]); } } P.needsUpdate = D.needsUpdate = true; U.uW.value = w; U.uA.value = a; U.uX.value = x; } };
}

/** cold mist that rolls out of the nozzle with the jet; it runs on whatever clock it is given, so it loops with it */
export function buildMist(n = 80) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), B = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('aP', A); g.setAttribute('aS', B);
  const U = { uS: { value: 1 }, uMute: { value: 0 }, /* how far it runs out over whatever it falls on */ uSpill: { value: 0 } }, m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...PRE, uniforms: U, vertexShader: 'uniform float uS; attribute vec4 aP; attribute vec3 aS; varying vec2 vQ; varying vec3 vS; void main(){ vQ = position.xy; vS = aS; vec4 mv = modelViewMatrix * vec4(aP.xyz, 1.); mv.xy += position.xy * aP.w * uS; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec2 vQ; varying vec3 vS; ${PUFF} void main(){ vec2 k = puff(vQ, vS); float a = k.x * vS.x; if (a < .002) discard; vec3 c = mix(vec3(.26, .38, .54), vec3(.78, .86, .94), smoothstep(.28, .80, k.y + vQ.y * .15)); gl_FragColor = vec4(c * a, a); }` })); m.frustumCulled = false; m.renderOrder = 9;
  return { mesh: m, U, set(u, a = 1) { for (let i = 0; i < n; i++) { const L = 1.7 + .7 * hsh(i, 101), k = u / L + hsh(i, 102), c = Math.floor(k), q = k - c, h = (j) => hsh(i * 13 + c * 7, j), th = 6.283 * h(103) + q * 5, r = .30 + .75 * q ** .8 * h(104), y = -1.5 - 4.6 * (1 - (1 - q) ** 1.6); const sp = U.uSpill.value, far = r + sp * 5.5 * sm(q, .22, 1) * (.5 + .5 * h(106)); A.setXYZW(i, far * Math.cos(th), mix(y, Math.max(y, -5.75), sp), far * Math.sin(th), .30 + .95 * q + sp * .8 * q); B.setXYZ(i, .32 * a * sm(q, 0, .08) * (1 - q) ** 1.5, h(105), q); } A.needsUpdate = B.needsUpdate = true; } };
}

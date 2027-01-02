// scenes/3d/lib/air.js -- moving air as fine streaks that run along given paths (from vortexac_short; the ribbons always face the camera). Air is white here, always.
//   buildStream(paths, { count, seg }): paths are lists of [x, y, z, speed]; set(t, camera); S.uW width, S.uTail length in time, S.uA strength, S.uLit brightness
import * as THREE from 'three';
import { hsh } from './common.js';

const PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
const flt = (a, w, h) => { const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
/** ribbons that always face the camera; `at(tau)` gives the place on the path tau time units along it */
const RIB = (head, at, body) => `precision highp float; attribute vec2 aQ; attribute vec4 aI; attribute float aL; uniform float uT, uTail, uW, uPx, uMin; varying vec2 vQ; varying float vA, vX; ${head} ${at}
  void main(){ float tail = uTail * (.45 + 1.1 * aI.w); float life = aL, kk = uT / life + aI.y, head = fract(kk) * life, u = head - aQ.x * tail, h = tail * .035; float cyc = floor(kk);
    float X, X2; vec3 p = at(u, cyc, X), a = at(u - h, cyc, X2), b = at(u + h, cyc, X2); vec4 mv = modelViewMatrix * vec4(p, 1.); vec3 d = (modelViewMatrix * vec4(b - a, 0.)).xyz; vec3 s = normalize(cross(normalize(d + 1e-6), normalize(-mv.xyz)) + 1e-6);
    float px = -mv.z * uPx, w = uW * (.55 + .9 * fract(aI.w * 7.31)), wm = max(w, px * uMin); mv.xyz += s * aQ.y * wm; vQ = aQ; vX = X; vA = min(1., w / wm) * step(0., u) * smoothstep(0., .02, head / life) * smoothstep(1., .975, head / life); ${body} gl_Position = projectionMatrix * mv; if (mv.z > -.05) gl_Position = vec4(2., 2., 2., 1.); }`;
const RIBF = (extra = '') => `precision highp float; varying vec2 vQ; varying float vA, vX; uniform float uA, uCov, uLit; uniform vec4 uTint; ${extra}
  void main(){ float v = max(1. - vQ.y * vQ.y, 0.), a = v * sqrt(v) * smoothstep(0., .42, vQ.x) * pow(max(1. - vQ.x, 0.), 1.2) * vA * uA; if (a < .003) discard; vec3 c = mix(vec3(.84, .865, .89), uTint.rgb, uTint.a); c = mix(c, vec3(1., 1., 1.), .16 * smoothstep(.35, .0, vQ.x) * v); gl_FragColor = vec4(c * uLit * min(a, 1.), min(a * uCov, .98)); }`;
function ribbons(n, seg, inst) {
  const g = new THREE.InstancedBufferGeometry(), Q = [], I = []; for (let i = 0; i <= seg; i++) { Q.push(i / seg, -1, i / seg, 1); if (i < seg) { const a = i * 2; I.push(a, a + 1, a + 3, a, a + 3, a + 2); } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((seg + 1) * 6), 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); const A = new Float32Array(n * 4), K = new Float32Array(n); for (let i = 0; i < n; i++) { const [q, l] = inst(i); A.set(q, i * 4); K[i] = l; } g.setAttribute('aI', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aL', new THREE.InstancedBufferAttribute(K, 1)); g.instanceCount = n; return g;
}
/** the lens blur reads the depth buffer, and see-through things leave nothing there: a twin that draws no colour, only its depth, after everything else */
export function depthTwin(mesh, cut = .30) { const o = mesh.material, m = new THREE.ShaderMaterial({ uniforms: o.uniforms, vertexShader: o.vertexShader, fragmentShader: o.fragmentShader.replace(/if \(a < \.003\) discard;/, `if (a < ${cut.toFixed(3)}) discard;`), side: o.side, transparent: true, depthWrite: true, colorWrite: false }), q = new THREE.Mesh(mesh.geometry, m); q.frustumCulled = false; q.renderOrder = 100; mesh.add(q); return q; }
const uni = (o) => ({ uT: { value: 0 }, uTail: { value: 3 }, uW: { value: .012 }, uPx: { value: .001 }, uMin: { value: .8 }, uA: { value: .8 }, uCov: { value: .8 }, uLit: { value: .76 }, uTint: { value: new THREE.Vector4(1, 1, 1, 0) }, ...o });

export function buildStream(paths, { count = 700, seg = 14, X = 0, cut = .30 } = {}) {
  const NS = 256, NP = paths.length, P = new Float32Array(NS * NP * 4), life = [];
  paths.forEach((pts, q) => { const T = [0]; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; T.push(T[i - 1] + Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2) / ((a[3] + b[3]) / 2)); } const D = T[T.length - 1]; life.push(D); for (let s = 0, i = 0; s < NS; s++) { const t = D * s / (NS - 1); while (i < T.length - 2 && T[i + 1] < t) i++; const u = (t - T[i]) / (T[i + 1] - T[i]), a = pts[i], b = pts[i + 1]; P.set([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, (a[4] || 0) + ((b[4] || 0) - (a[4] || 0)) * u], (q * NS + s) * 4); } });
  const S = uni({ tP: { value: flt(P, NS, NP) }, uX: { value: X }, uFr: { value: 1e4 }, uMix: { value: 0 }, uXm: { value: 0 }, uYm: { value: new THREE.Vector2(0, -3) } }), geo = ribbons(count, seg, (i) => { const q = i % NP; return [[q, hsh(i, 61), 0, hsh(i, 62)], life[q]]; });
  const vert = RIB('uniform sampler2D tP; uniform float uX, uFr, uMix, uXm; uniform vec2 uYm;', `vec3 at(float u, float cyc, out float X){ float x = clamp(u / aL, 0., 1.) * ${NS - 1}.; int i = int(min(floor(x), ${NS - 2}.)); vec4 q = mix(texelFetch(tP, ivec2(i, int(aI.x + .5)), 0), texelFetch(tP, ivec2(i + 1, int(aI.x + .5)), 0), x - float(i)); X = uX + q.w; return q.xyz; }`, 'vA *= smoothstep(uFr, uFr - .9, u); vX = mix(vX, uXm, uMix * smoothstep(uYm.x, uYm.y, p.y));');
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ ...PRE, side: THREE.DoubleSide, uniforms: S, vertexShader: vert, fragmentShader: RIBF() })); m.frustumCulled = false; m.renderOrder = 12; depthTwin(m, cut); return { mesh: m, S, set(T, camera) { S.uT.value = T; S.uPx.value = Math.tan(camera.fov * Math.PI / 360) / 960; } };
}

// scenes/3d/lib/dust.js -- dust and stone chips, both pure functions of time: every grain knows when it was born and flies on its own.
//   const d = await buildDust(4000);  d.puff({ t, p: [x,y,z], dir: [..], n, speed, spread, size, life, a, box: [..] }); d.done(); d.update(t, camera)
//   const c = buildChips(900, stoneTexture);  c.burst({ t, p, dir, n, speed, size, floor }); c.done(); c.update(t)
import * as THREE from 'three';
import { mulberry } from './common.js';
import { loadTex } from './stone.js';
import { WU } from './world.js';

export async function buildDust(max = 4000, seed = 3) {
  const at = await loadTex('dust'), r = mulberry(seed), q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  const A = new Float32Array(max * 4), B = new Float32Array(max * 4), C = new Float32Array(max * 4); let n = 0;
  const uni = { uT: { value: 0 }, at: { value: at }, uSunC: WU.uSunC, uMid: WU.uMid, uCol: { value: new THREE.Color('#CBBDAC') }, uAmt: { value: 1 }, uLit: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 iA, iB, iC; uniform float uT; varying vec2 vU; varying float vA, vS;
      void main(){ float u = uT - iA.w, life = iC.x; if (u <= 0. || u >= life) { gl_Position = vec4(2., 2., 2., 1.); return; } float k = u / life; float drag = iC.w;
        vec3 p = iA.xyz + iB.xyz * (1. - exp(-drag * u)) / drag; float seed = iB.w; p.y += .06 * u * (.5 + fract(seed * 7.1)) - .02 * u * u * fract(seed * 3.3); p.x += .05 * sin(u * 1.3 + seed * 40.) * u;
        float s = iC.y * (.35 + 1.5 * (1. - exp(-2.2 * u)) + .25 * u); float a = seed * 6.28 + (fract(seed * 13.) - .5) * u * .8; vec2 c = mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy;
        vec4 mv = viewMatrix * vec4(p, 1.); float near = smoothstep(.10, .5, -mv.z / max(s, .05)); mv.xy += c * s; gl_Position = projectionMatrix * mv; float f = floor(fract(seed * 91.7) * 16.); vU = (uv * .94 + .03 + vec2(mod(f, 4.), floor(f / 4.))) * .25; vS = seed; vA = iC.z * smoothstep(0., .06, k) * pow(1. - k, 1.6) * near; }`,
    fragmentShader: `uniform sampler2D at; uniform vec3 uSunC, uMid, uCol; uniform float uAmt, uLit; varying vec2 vU; varying float vA, vS;
      void main(){ vec3 t = texture2D(at, vU).rgb; float a = t.r * vA * uAmt; if (a < .003) discard; vec3 c = uCol * (uSunC * (.22 + .85 * t.g) + uMid * .42) * uLit * (.9 + .2 * fract(vS * 31.)); gl_FragColor = vec4(c, a); }` });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 5;
  return { mesh, uni,
    puff({ t, p, dir = [0, 0, 1], n: k = 10, speed = 0.8, spread = 0.5, size = 0.12, life = 1.6, a = 0.35, box = [0, 0, 0], drag = 2.6, dt = 0.04 }) {
      for (let i = 0; i < k && n < max; i++, n++) { const o = n * 4, j = () => r() * 2 - 1, v = speed * (0.35 + 0.9 * r()); A.set([p[0] + box[0] * j(), p[1] + box[1] * j(), p[2] + box[2] * j(), t + dt * r()], o); B.set([(dir[0] + spread * j()) * v, (dir[1] + spread * j()) * v, (dir[2] + spread * j()) * v, r()], o); C.set([life * (0.6 + 0.7 * r()), size * (0.55 + 0.9 * r()), a * (0.5 + 0.8 * r()), drag], o); } },
    clear() { n = 0; }, done() { g.setAttribute('iA', new THREE.InstancedBufferAttribute(A.slice(0, Math.max(n, 1) * 4), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B.slice(0, Math.max(n, 1) * 4), 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C.slice(0, Math.max(n, 1) * 4), 4)); g.instanceCount = n; return mesh; },
    update(t) { uni.uT.value = t; } };
}

/** sharp little flakes that fly, fall, hop once and lie still */
export function buildChips(max, mat, seed = 5) {
  const r = mulberry(seed), g0 = new THREE.IcosahedronGeometry(1, 0), p = g0.attributes.position, key = {}; for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(2)).join(); key[k] ||= 0.55 + 0.75 * r(); p.setXYZ(i, p.getX(i) * key[k], p.getY(i) * key[k] * 0.42, p.getZ(i) * key[k] * 0.8); } g0.computeVertexNormals();
  const m = new THREE.InstancedMesh(g0, mat, max); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); const L = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), ax = new THREE.Vector3();
  return { mesh: m, burst({ t, p: o, dir = [0, 0.5, 1], n = 6, speed = 2, spread = 0.7, size = 0.012, floor = 0, box = 0 }) { for (let i = 0; i < n && L.length < max; i++) { const j = () => r() * 2 - 1, v = speed * (0.4 + 0.8 * r()); L.push({ t, x: o[0] + box * j(), y: o[1] + box * j(), z: o[2] + box * j(), vx: (dir[0] + spread * j()) * v, vy: (dir[1] + spread * j()) * v, vz: (dir[2] + spread * j()) * v, s: size * (0.4 + 1.1 * r() ** 2), f: floor, w: 8 + 20 * r(), a: [j(), j(), j()], q: r() * 6 }); } },
    clear() { L.length = 0; },
    update(t, tEnd = 1e9) { let k = 0; for (const c of L) { const u = t - c.t; if (u < 0 || t > tEnd) continue; const G = 9.8, y0 = c.y - c.f - c.s * 0.3, th = (c.vy + Math.sqrt(Math.max(0, c.vy * c.vy + 2 * G * Math.max(y0, 0)))) / G; let x, y, z, w; const vb = 0.28 * (G * th - c.vy), tb = 2 * vb / G;
        if (u < th) { x = c.x + c.vx * u; z = c.z + c.vz * u; y = c.y + c.vy * u - G * u * u / 2; w = u; } else { const b = Math.min(u - th, tb); x = c.x + c.vx * (th + 0.35 * b); z = c.z + c.vz * (th + 0.35 * b); y = c.f + c.s * 0.3 + vb * b - G * b * b / 2; w = th + 0.5 * b; }
        ax.set(...c.a).normalize(); Q.setFromAxisAngle(ax, c.q + c.w * w); if (u >= th + tb) { Q.setFromAxisAngle(V.set(0, 1, 0), c.q); } M.compose(V.set(x, y, z), Q, S.setScalar(c.s)); m.setMatrixAt(k++, M); } m.count = k; m.instanceMatrix.needsUpdate = true; } };
}

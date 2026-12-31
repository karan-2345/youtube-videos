// scenes/3d/lib/streams.js -- water that has left the machine: ropes of water that remember how fast each bit of them came
// out, so a pulsing valve throws pulsing arcs, and that neck, thin and break into drops as they fall.
//   buildStreams(env) -> { mesh, begin(), stream({ emit(te) -> [x, y, z, vx, vy, vz, r] | null, t, life, rings, floor, seed }), commit() }
import * as THREE from 'three';
import { patch, vnoise } from './common.js';

export const G = 9.81;
export function buildStreams({ cap = 60000, order = 5, env = null } = {}) {
  const RAD = 9, g = new THREE.BufferGeometry(), P = new Float32Array(cap * 3), Nn = new Float32Array(cap * 3), T = new Float32Array(cap * 3), I = new Uint32Array(cap * 6);
  const aP = new THREE.BufferAttribute(P, 3), aN = new THREE.BufferAttribute(Nn, 3), aT = new THREE.BufferAttribute(T, 3), aI = new THREE.BufferAttribute(I, 1); for (const a of [aP, aN, aT, aI]) a.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', aP); g.setAttribute('normal', aN); g.setAttribute('aT', aT); g.setIndex(aI);
  const mat = patch(new THREE.MeshPhysicalMaterial({ color: '#bcd9ee', roughness: .07, metalness: 0, transparent: true, side: THREE.DoubleSide, envMapIntensity: 1.5, specularIntensity: 1, ior: 1.33 }), { vHead: 'attribute vec3 aT; varying vec3 vT;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vT = aT;' },
    fHead: 'varying vec3 vT; float gF = 0.;', frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { float n = vnoise(vec2(vT.x * 34. + vT.z * 9., vT.y * 5. + vT.z * 31.)), m = vnoise(vec2(vT.x * 90., vT.y * 13. + vT.z * 7.)); gF = smoothstep(.42, .80, n * .62 + m * .38 + .16 * vT.y);
          diffuseColor.rgb = mix(vec3(.16, .34, .55), vec3(.93, .97, 1.), gF); }`,
      '#include <normal_fragment_maps>': '#include <normal_fragment_maps>\n { float e = .6; vec2 q = vec2(vT.x * 60., vT.z * 11.); normal = normalize(normal + .35 * vec3(vnoise(q + vec2(e, 0.)) - vnoise(q - vec2(e, 0.)), vnoise(q + vec2(0., e)) - vnoise(q - vec2(0., e)), 0.)); }',
      '#include <opaque_fragment>': `{ float f = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.); diffuseColor.a *= clamp(mix(.46, .97, max(f, gF)), 0., 1.); outgoingLight += vec3(.10, .15, .20) * (1. - gF) + vec3(.16) * gF; }
        #include <opaque_fragment>` } });
  if (env) mat.envMap = env;
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = order; mesh.castShadow = false; let v = 0, ix = 0;
  const cen = [], CS = Array.from({ length: RAD + 1 }, (_, i) => [Math.cos(i / RAD * 2 * Math.PI), Math.sin(i / RAD * 2 * Math.PI)]);
  return { mesh, mat, begin() { v = 0; ix = 0; },
    stream({ emit, t, life = .8, rings = 30, floor = -9, seed = 0, grav = G, neck = 1, a0 = 0 }) {
      // every ring is one bit of water and falls with it (born on a fixed grid of moments), and there are finer ones where the water starts or
      // stops and where it lands: rings at fixed ages make a tail jump to and fro, or go down in steps
      cen.length = 0; const dt = life / rings, ages = [a0], ends = [a0 + life]; for (let te = Math.floor((t - a0) / dt) * dt; t - te < a0 + life; te -= dt) if (t - te > a0 + 1e-4) ages.push(t - te); ages.push(a0 + life);
      const M = ages.length, fall = (a) => { const e = emit(t - a); return e ? e[1] + e[4] * a - grav * a * a / 2 - floor + .012 : 1; }, cross = (f, lo, hi) => { const l = f(lo); for (let k = 0; k < 14; k++) { const m = (lo + hi) / 2; if (f(m) === l) lo = m; else hi = m; } return [lo, hi]; }, on = (a) => !!emit(t - a), dry = (a) => fall(a) > 0;
      for (let i = 1; i < M; i++) { const lo = ages[i - 1], hi = ages[i], o0 = on(lo), o1 = on(hi); if (o0 !== o1) { const [l, h] = cross(on, lo, hi), m = o0 ? l : h, sg = o0 ? -1 : 1; ends.push(m); for (const d of [0, .002, .005, .009, .014, .020]) { const q = m + sg * d; if (q > a0 && q < a0 + life) ages.push(q); } } else if (o0 && dry(lo) !== dry(hi)) ages.push(cross(dry, lo, hi)[0]); }
      ages.sort((x, y) => x - y);
      const N = ages.length - 1; for (let i = 0; i <= N; i++) { const a = ages[i], e = emit(t - a); if (!e) { cen.push(null); continue; } let y = e[1] + e[4] * a - grav * a * a / 2; let r = e[6]; const te = t - a, br = neck * Math.min(1, a / .32); r *= 1 + .25 * br; r *= 1 - .62 * br * vnoise(te * 46 + seed * 17.3, seed * 3.1) - .30 * br * vnoise(te * 120 + seed * 7, 5.5); if (y < floor - .012) { cen.push(null); continue; } for (const m of ends) r *= Math.min(1, .15 + Math.abs(a - m) / .03); cen.push(r > 2e-4 ? [e[0] + e[3] * a, y, e[2] + e[5] * a, r, a, te] : null); }
      let prev = -1; for (let i = 0; i <= N; i++) { const c = cen[i]; if (!c || v + RAD + 1 > cap) { prev = -1; continue; } const A = cen[i - 1] || c, B = cen[i + 1] || c; let tx = B[0] - A[0], ty = B[1] - A[1], tz = B[2] - A[2]; const l = Math.sqrt(tx * tx + ty * ty + tz * tz) || 1; tx /= l; ty /= l; tz /= l;
        // a frame round the tangent
        let ux = -tz, uy = 0, uz = tx; let ul = Math.sqrt(ux * ux + uz * uz); if (ul < 1e-3) { ux = 1; uz = 0; ul = 1; } ux /= ul; uz /= ul; const wx = ty * uz - tz * uy, wy = tz * ux - tx * uz, wz = tx * uy - ty * ux; const r = c[3], v0 = v;
        for (let k = 0; k <= RAD; k++) { const [cs, sn] = CS[k], nx = ux * cs + wx * sn, ny = uy * cs + wy * sn, nz = uz * cs + wz * sn; P[v * 3] = c[0] + nx * r; P[v * 3 + 1] = c[1] + ny * r; P[v * 3 + 2] = c[2] + nz * r; Nn[v * 3] = nx; Nn[v * 3 + 1] = ny; Nn[v * 3 + 2] = nz; T[v * 3] = c[5]; T[v * 3 + 1] = c[4]; T[v * 3 + 2] = k < RAD / 2 ? k / RAD : 1 - k / RAD; v++; }
        if (prev >= 0) for (let k = 0; k < RAD; k++) { I[ix++] = prev + k; I[ix++] = v0 + k; I[ix++] = prev + k + 1; I[ix++] = prev + k + 1; I[ix++] = v0 + k; I[ix++] = v0 + k + 1; } prev = v0; } },
    commit() { g.setDrawRange(0, ix); for (const [a, n] of [[aP, v * 3], [aN, v * 3], [aT, v * 3], [aI, ix]]) { a.clearUpdateRanges(); a.addUpdateRange(0, Math.max(n, 3)); a.needsUpdate = true; } mesh.visible = ix > 0; } };
}
const fr = (x) => x - Math.floor(x); export const hsh = (a, b = 0) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
/** drops thrown out along with a stream: rate per second, each remembers its own moment of birth */
export function spray(drops, { emit, t, rate, life, floor = -9, spread = .25, size = .0032, grav = G, seed = 0, alpha = 1, kind = 0, k = 1 / 130 }) {
  const j1 = Math.floor(t * rate), j0 = Math.ceil((t - life) * rate);
  for (let j = j0; j <= j1; j++) { const te = j / rate, a = t - te; if (a < 0 || a > life) continue; const e = emit(te, j); if (!e) continue; const h1 = hsh(j, seed), h2 = hsh(j, seed + 1.7), h3 = hsh(j, seed + 3.1), h4 = hsh(j, seed + 5.9), sp = Math.sqrt(e[3] * e[3] + e[4] * e[4] + e[5] * e[5]) * spread;
    const vx = e[3] + (h1 - .5) * 2 * sp, vy = e[4] + (h2 - .5) * 2 * sp, vz = e[5] + (h3 - .5) * 2 * sp, y = e[1] + vy * a - grav * a * a / 2; if (y < floor) { // a crown of small splashes where it lands
        const tl = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * grav * (e[1] - floor)))) / grav, q = a - tl; if (q > 0 && q < .16 && h4 > .5) { const an = h1 * 6.283, s = .5 + .5 * h2; drops.add(e[0] + vx * tl + Math.cos(an) * q * s, floor + 1.1 * h3 * q - 4.9 * q * q + .004, e[2] + vz * tl + Math.sin(an) * q * s, size * .55, Math.cos(an) * s * k, (1.1 * h3 - 9.8 * q) * k, Math.sin(an) * s * k, alpha * (1 - q / .16), 0); } continue; }
    drops.add(e[0] + vx * a, y, e[2] + vz * a, size * (.45 + 1.1 * h4 * h4), vx * k, (vy - grav * a) * k, vz * k, alpha * Math.min(1, a * 30) * Math.min(1, (life - a) * 8), kind); }
}

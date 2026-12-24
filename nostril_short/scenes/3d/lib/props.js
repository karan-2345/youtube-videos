// scenes/3d/lib/props.js -- a red rose, 700 party balloons (motion from tools/balloons.py), and a bed at night.
import * as THREE from 'three';
import { NOISE } from './common.js';
import { rng } from '/scenes/web/runtime.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, u) => a + (b - a) * u, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

/** a crimson rose, about 7 cm across, opening upwards (+y), the stem running down */
export function buildRose({ seed = 4 } = {}) {
  const G = new THREE.Group(), R = rng(seed), NU = 26, NW = 22, P = [], N = [], C = [], I = [];
  const petal = (k, n) => {
    const f = k / (n - 1), th0 = k * 2.39996 + 0.35 * (R() - 0.5), half = lerp(1.9, 0.92, Math.pow(f, 0.6)), H = lerp(3.0, 3.5, Math.sin(f * 2.6)) * (0.94 + 0.12 * R()), r0 = lerp(0.12, 0.75, f), r1 = lerp(0.30, 3.05, Math.pow(f, 1.25)), curlk = sm(0.25, 1, f), ph = R() * 6.28, base = P.length / 3, y0 = lerp(0.35, -0.25, f) , drop = 1.25 * Math.pow(f, 3);
    for (let j = 0; j <= NW; j++) for (let i = 0; i <= NU; i++) {
      const v = j / NW, u = i / NU * 2 - 1, shape = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (v - 0.55) / 0.45), 2.4) * Math.pow(Math.abs(u), 2.2))), hh = v * (1 - 0.18 * Math.pow(Math.abs(u), 3) * v);
      let r = r0 + (r1 - r0) * Math.pow(Math.sin(Math.min(1, hh * 1.02) * 1.5708), 0.85); let y = y0 + H * (hh - 0.16 * f * hh * hh) - drop * hh * hh;
      const lip = sm(0.70, 1, v); r += curlk * lip * (0.55 + 0.25 * Math.sin(u * 5 + ph)) * (0.6 + 0.7 * f); y -= curlk * lip * lip * (0.75 * f + 0.1); y += 0.07 * f * Math.sin(u * 9 + ph) * lip; r += 0.10 * f * Math.sin(u * 7 + ph * 2) * lip + 0.35 * f * Math.abs(u) * Math.abs(u) * (0.3 + v) * -0.4; const a = th0 + u * half * (0.35 + 0.65 * Math.sin(Math.min(1, v * 1.25) * 1.5708)) * (0.7 + 0.3 * shape);
      P.push(r * Math.sin(a), y, r * Math.cos(a)); C.push(f, v, u); }
    for (let j = 0; j < NW; j++) for (let i = 0; i < NU; i++) { const a = base + j * (NU + 1) + i, b = a + NU + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  };
  const n = 34; for (let k = 0; k < n; k++) petal(k, n);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); void N;
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.62, side: THREE.DoubleSide, sheen: 1, sheenRoughness: 0.35, sheenColor: new THREE.Color('#c8202c'), clearcoat: 0.12, clearcoatRoughness: 0.5 });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 aC; varying vec3 vC, vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vC = aC; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n varying vec3 vC, vP;`).replace('#include <map_fragment>', `{ float ve = vnoise(vec2(vC.z * 34. * (1.2 - .6 * vC.y), vC.y * 3. + vC.x * 40.)); vec3 c = mix(vec3(.26, .001, .008), vec3(.58, .004, .020), smoothstep(.15, .95, vC.y)); c *= .80 + .35 * ve; c = mix(c, vec3(.20, .0, .008), (1. - vC.x) * .55 * smoothstep(1., .5, vC.y)); c *= mix(.35, 1., smoothstep(.0, .75, vC.y)); diffuseColor.rgb = c; }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { float a = vC.z * 34.; float e = .3; float h = vnoise(vec2(a, vC.y * 3. + vC.x * 40.)), h2 = vnoise(vec2(a + e, vC.y * 3. + vC.x * 40.)); normal = normalize(normal + dFdx(vP).x * 0. + (h2 - h) * .35 * normalize(cross(normal, vec3(0., 1., 0.)) + 1e-4)); }')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.18, .04, .05);'); };
  const f = new THREE.Mesh(g, m); f.castShadow = f.receiveShadow = true; G.add(f);
  const green = new THREE.MeshPhysicalMaterial({ color: '#2c4a26', roughness: 0.6, side: THREE.DoubleSide, clearcoat: 0.2 });
  const stem = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0.1, 0), V(0.1, -4, 0.1), V(0.6, -11, 0.3), V(0.3, -22, 0.8)]), 60, 0.26, 12), green); stem.castShadow = true; G.add(stem);
  const leaf = (len, wid, bend) => { const p = new THREE.PlaneGeometry(1, 1, 12, 18), q = p.attributes.position; for (let i = 0; i < q.count; i++) { const u = q.getX(i) * 2, v = q.getY(i) + 0.5, w = Math.sin(Math.pow(v, 0.75) * Math.PI) * wid; q.setXYZ(i, u * w, v * len * Math.cos(bend * v), v * len * Math.sin(bend * v) + 0.25 * u * u * w); } p.computeVertexNormals(); return p; };
  for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(leaf(2.6, 0.45, 1.6), green); l.rotation.set(1.2, 0, 0); const h = new THREE.Group(); h.add(l); h.rotation.y = k * 1.2566; h.position.y = 0.15; l.castShadow = true; G.add(h); }
  for (const [y, a, l] of [[-7, 0.8, 6.5], [-10, 3.6, 7.5], [-14, 2.0, 7]]) { const m2 = new THREE.Mesh(leaf(l, 1.7, 0.6), green); const h = new THREE.Group(); m2.rotation.x = 0.9; h.add(m2); h.rotation.y = a; h.position.set(0.3, y, 0.2); m2.castShadow = m2.receiveShadow = true; G.add(h); }
  G.userData.flower = f; return G;
}

/** balloons: set(t) with t seconds from the first one; group in cm, the person's bust fits with its y = 0 at pile y = o */
export async function buildBalloons() {
  const J = await (await fetch('/assets/props/balloons.json')).json(), X = new Int16Array(await (await fetch('/assets/props/balloons.bin')).arrayBuffer()), G = new THREE.Group(), n = J.n, R = rng(77);
  const pr = []; for (let i = 0; i <= 40; i++) { const a = Math.PI * i / 40, s = Math.sin(a), c = -Math.cos(a); pr.push(new THREE.Vector2(Math.max(0, s * (1 - 0.10 * Math.max(0, -c)) * (1 - 0.5 * Math.pow(Math.max(0, -c), 9))), (c < 0 ? c * 1.10 : c) )); } pr[0].set(0.03, -1.13); const kn = [[0.0, -1.24], [0.075, -1.23], [0.085, -1.20], [0.03, -1.15]].map((a) => new THREE.Vector2(...a)); const g = new THREE.LatheGeometry([...kn, ...pr], 40);
  const mk = (color, sheen) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.09, envMapIntensity: 1.2 }); m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `{ float r = pow(1. - abs(dot(normal, normalize(vViewPosition))), 1.6); totalEmissiveRadiance += diffuseColor.rgb * ${sheen}; diffuseColor.rgb *= mix(1.15, .72, r); }`).replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(1.15));\n#include <tonemapping_fragment>'); }; m.customProgramCacheKey = () => 'balloon' + sheen; return m; };
  const red = [], white = []; for (let i = 0; i < n; i++) (R() < 0.24 ? white : red).push(i); const M = [[red, new THREE.InstancedMesh(g, mk('#cf0a1a', '(.10 + .16 * r)'), red.length)], [white, new THREE.InstancedMesh(g, mk('#f7f0ee', '(.08 + .10 * r)'), white.length)]];
  for (const [, m] of M) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m); } const Q0 = Array.from({ length: n }, () => new THREE.Quaternion().setFromEuler(new THREE.Euler((R() - 0.5) * 1.8, R() * 6.28, (R() - 0.5) * 1.8))), ax = Array.from({ length: n }, () => V(R() - 0.5, R() - 0.5, R() - 0.5).normalize()), sz = Array.from({ length: n }, () => 0.93 + 0.12 * R());
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), p = V(), s = V();
  const at = (f, i, k) => X[(f * n + i) * 3 + k] * J.scale;
  G.position.y = -J.o;
  // a balloon that would brush the lens turns the whole picture red for a few frames: such a one stays away until it has dropped below the frame
  const away = new Float32Array(n).fill(-1);
  const clearLens = (camAt, t1, near = 52) => { let c = 0; for (let i = 0; i < n; i++) { let hit = false; for (let f = 0; f < J.frames && f / J.fps < t1; f++) { const y = at(f, i, 1); if (y > 790) continue; const { pos, tgt, fov } = camAt(f / J.fps); p.set(at(f, i, 0), y - J.o, at(f, i, 2)).sub(pos);
    if (p.length() < near) { if (!hit) c++; hit = true; } if (hit) { const F = s.copy(tgt).sub(pos).normalize(), d = p.dot(F), up = p.dot(V(0, 1, 0).addScaledVector(F, -F.y).normalize()), below = d < -J.r || up < -Math.tan(fov * Math.PI / 360) * Math.max(d, 0) - J.r * 1.3; if (below) { away[i] = f / J.fps; break; } away[i] = (f + 1) / J.fps; } } } return c; };
  return { group: G, J, clearLens, set(t) { const u = Math.min(J.frames - 1.001, Math.max(0, t * J.fps)), f = Math.floor(u), w = u - f; for (const [L, m] of M) { L.forEach((i, j) => { const y0 = at(f, i, 1), y1 = at(f + 1, i, 1), on = y0 < 800 && y1 < 800 && t >= away[i]; p.set(lerp(at(f, i, 0), at(f + 1, i, 0), w), lerp(y0, y1, w), lerp(at(f, i, 2), at(f + 1, i, 2), w)); const age = Math.max(0, t - J.born[i]); q.setFromAxisAngle(ax[i], 0.9 * (1 - Math.exp(-age * 0.9))).multiply(Q0[i]); s.setScalar(on ? J.r * sz[i] : 1e-3); mx.compose(on ? p : p.set(0, 5000, 0), q, s); m.setMatrixAt(j, mx); }); m.instanceMatrix.needsUpdate = true; } } };
}

// ---------------------------------------------------------------- the bed, seen from above: head at +y, pillow, duvet
const h2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - g) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * g; };
const ridge = (x, y) => 1 - Math.abs(2 * vn(x, y) - 1);
/** z points up out of the mattress; the head lies round (0, 80, 0). Pieces are height fields with folds. */
export function buildBed() {
  const G = new THREE.Group();
  const cloth = (color, scale, rough = 0.9) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, side: THREE.DoubleSide, sheen: 0.5, sheenRoughness: 0.55, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#fff'), 0.5) }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE} varying vec3 vW;`).replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { vec2 p = vW.xy * ${scale.toFixed(1)}; float k = smoothstep(.30, .06, length(fwidth(p))) * .55; vec2 q = fract(p) - .5; normal = normalize(normal + (viewMatrix * vec4(q.x * .5, q.y * .5, 0., 0.)).xyz * k * .5); }`); }; m.customProgramCacheKey = () => 'cloth' + scale; return m; };
  const field = (x0, x1, y0, y1, nx, ny, f, mat) => { const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0, nx, ny); g.translate((x0 + x1) / 2, (y0 + y1) / 2, 0); const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const o = f(q.getX(i), q.getY(i)); q.setXYZ(i, o[0], o[1], o[2]); } g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m); return m; };
  const FLOOR = -13.5;
  field(-90, 90, -60, 130, 120, 120, (x, y) => [x, y, FLOOR + 0.9 * ridge(x * 0.05 + 3, y * 0.035) + 0.5 * ridge(x * 0.12, y * 0.06 + 7) - 0.8], cloth('#a39c9b', 6));
  // the pillow: a plump rounded box with a dent where the head lies
  const PX = 37, PY = 24, cy = 86; let RR = 0;
  const pil = (x, y, up) => { const u = x / PX, v = (y - cy) / PY, e = Math.max(0, 1 - Math.pow(Math.abs(u), 3.6)) * Math.max(0, 1 - Math.pow(Math.abs(v), 3.0)); let h = 11.5 * Math.pow(e, 0.42); const d0 = Math.exp(-(x * x) / 210 - (y - 84) * (y - 84) / 190), dx = x - 9, d1 = Math.exp(-(dx * dx) / (dx > 0 ? 900 : 260) - (y - 82) * (y - 82) / 250); h -= lerp(4.6 * d0, 8.8 * d1, RR); const cx = 7 * RR, cr = Math.exp(-Math.pow(Math.sqrt((x - cx) * (x - cx) + (y - 84) * (y - 84)) / 20 - 1, 2) * 5); h += e * (2.0 * cr * ridge(Math.atan2(y - 84, x - cx) * 2.6, 1.3) + 1.5 * (ridge(x * 0.09, y * 0.05) - 0.5) + 0.8 * (ridge(x * 0.2 + 5, y * 0.16) - 0.5)); return up ? h : -Math.abs(h) * 0.55; };
  const pc = cloth('#c9c3c2', 7), pf = (up) => (x, y) => [x * (1 - 0.05 * Math.pow(Math.abs((y - cy) / PY), 2)), y, FLOOR + 5.2 + pil(x, y, up)]; const live = [];
  const liveField = (x0, x1, y0, y1, nx, ny, f, mat) => { const m = field(x0, x1, y0, y1, nx, ny, f, mat), g = m.geometry, base = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) base.push([x0 + (x1 - x0) * i / nx, y1 - (y1 - y0) * j / ny]); live.push(() => { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const o = f(base[i][0], base[i][1]); q.setXYZ(i, o[0], o[1], o[2]); } q.needsUpdate = true; g.computeVertexNormals(); }); return m; };
  liveField(-PX, PX, cy - PY, cy + PY, 150, 110, pf(true), pc); field(-PX, PX, cy - PY, cy + PY, 60, 40, pf(false), pc);
  // the duvet over a body lying below the shoulders, its edge turned back in white; on its side the body is narrower and higher
  const body = (x, y) => { const w = lerp(lerp(25, 17, sm(50, -30, y)), lerp(16, 14, sm(50, -30, y)), RR), hh = lerp(lerp(30, 33, sm(52, 30, y)), lerp(41, 33, sm(52, 20, y)), RR), xx = x + 2 * RR; return hh * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(xx) / (w * lerp(1.42, 1.9, RR)), 2.4)), 0.6); };
  const edge = (x) => 56 + 2.4 * Math.sin(x * 0.06 + 0.6) + 1.2 * Math.sin(x * 0.17) - 0.004 * x * x * 0.6, dv = (x, y) => { const f = 2.6 * ridge(x * 0.045 + 0.02 * y, y * 0.028 + 3) + 1.9 * ridge(x * 0.10 - 0.05 * y, y * 0.05 + 9) + 0.9 * ridge(x * 0.22, y * 0.12); return FLOOR + 2.5 + body(x, y) + f * 1.5 - 1.8; };
  liveField(-88, 88, -60, 0, 170, 110, (x, v) => { const y = lerp(-60, edge(x), (v + 60) / 60), e = sm(edge(x) - 3.2, edge(x), y); return [x, y, dv(x, y) + 1.4 - 2.0 * e * e]; }, cloth('#8c0713', 5));
  liveField(-88, 88, 0, 1, 170, 22, (x, v) => { const s = v * 2 - 1, y = edge(x) - 6.5 + 8.2 * v + 0.6 * Math.sin(x * 0.3), b = Math.sqrt(Math.max(0, 1 - s * s * s * s)); return [x, y, dv(x, y) + 1.2 + 1.9 * b + 0.7 * ridge(x * 0.14, v * 1.4 + 3)]; }, cloth('#c4bdbc', 7));
  /** r: 0 on the back, 1 rolled onto the side */
  const duvet = (r) => { if (Math.abs(r - RR) < 1e-4) return; RR = r; for (const f of live) f(); };
  return { group: G, FLOOR, duvet };
}

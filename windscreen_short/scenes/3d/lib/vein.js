// scenes/3d/lib/vein.js -- one small vein, cut open along its length: smooth-muscle rings hold it narrow, then they let go,
// the vein opens from the top down and blood cells pour in. Units: arbitrary, the open vein has radius 1, it runs along y.
import * as THREE from 'three';
import { NOISE } from './common.js';
import { rng } from '/scenes/web/runtime.js';

const st = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
export function buildVein({ Y0 = -7, Y1 = 7, cells = 820 } = {}) {
  const G = new THREE.Group(), U = { uOpen: { value: 0 }, uTime: { value: 0 } }, RINGS = 1.05;
  const GL = `uniform float uOpen, uTime; float st(float a, float b, float x){ x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
    float openAt(float y){ return st(0., 1., uOpen * 2.0 - (${Y1.toFixed(1)} - y) / ${(Y1 - Y0).toFixed(1)}); }
    float ringAt(float y){ float f = fract(y / ${RINGS} + .5) - .5; return st(.42, .12, abs(f)); }
    float rIn(float y){ float o = openAt(y); return mix(.30 + .05 * sin(y * 1.3) - .10 * ringAt(y), 1.0 + .05 * sin(y * .9 + uTime * 1.3), o); }`;
  // the C-shaped wall: inner arc, cut edge, outer arc, cut edge
  const NY = 240, prof = [], a0 = 1.02, na = 56; for (let i = 0; i <= na; i++) prof.push([a0 + (2 * Math.PI - 2 * a0) * i / na, 0, 0]); for (let i = 1; i < 5; i++) prof.push([2 * Math.PI - a0, i / 5, 1]); for (let i = 0; i <= na; i++) prof.push([2 * Math.PI - a0 - (2 * Math.PI - 2 * a0) * i / na, 1, 2]); for (let i = 4; i > 0; i--) prof.push([a0, i / 5, 1]); prof.push(prof[0].slice());
  // split the corners so the edge stays crisp
  const Pf = []; for (let i = 0; i < prof.length; i++) { const a = prof[i], b = prof[(i + 1) % prof.length]; Pf.push(a); if (i < prof.length - 1 && a[2] !== b[2]) { const k = a[2] === 1 ? b.slice() : a.slice(); k[2] = 1; Pf.push(k); } }
  const M = Pf.length, P = new Float32Array(M * (NY + 1) * 3), I = []; for (let j = 0; j <= NY; j++) for (let i = 0; i < M; i++) P.set([Pf[i][0], Y0 + (Y1 - Y0) * j / NY, Pf[i][1] + 10 * Pf[i][2]], (j * M + i) * 3);
  for (let j = 0; j < NY; j++) for (let i = 0; i < M - 1; i++) { if (Pf[i][2] !== Pf[i + 1][2]) continue; const a = j * M + i, b = a + M; I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length).fill(0.577), 3)); g.setIndex(I);
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.12, side: THREE.DoubleSide });
  const POS = `${GL} vec3 wall(vec3 q){ float k = floor(q.z / 10. + .001), l = q.z - 10. * k; float r = rIn(q.y), o = openAt(q.y), rg = ringAt(q.y); float th = mix(.30, .17, o) + rg * mix(.42, .17, o); return vec3((r + th * l) * sin(q.x), q.y, (r + th * l) * cos(q.x)); }`;
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n ${POS} varying vec3 vQ; varying vec3 vW;`).replace('#include <beginnormal_vertex>', `float kk = floor(position.z / 10. + .001); vec3 o0 = wall(position), oy = wall(position + vec3(0., .02, 0.)) - o0, oa = wall(position + vec3(.02, 0., 0.)) - o0; vec3 objectNormal = kk == 1. ? normalize(cross(oy, vec3(sin(position.x), 0., cos(position.x)))) * (position.x < 3.14 ? 1. : -1.) : normalize(cross(oy, oa)) * (kk == 0. ? -1. : 1.);`).replace('#include <begin_vertex>', 'vec3 transformed = o0; vQ = position; vW = o0;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${GL} varying vec3 vQ, vW;`)
      .replace('#include <map_fragment>', `{ float k = floor(vQ.z / 10. + .001), l = vQ.z - 10. * k; float rg = ringAt(vQ.y), o = openAt(vQ.y); float n = vnoise3(vW * 3.), n2 = vnoise3(vW * 11.); vec3 c;
        if (k < .5) { c = mix(vec3(.80, .17, .16), vec3(.93, .40, .36), n * .6 + n2 * .3); vec2 q = vec2(vQ.x * 5., vQ.y * 2.2); q.x += .5 * mod(floor(q.y), 2.); vec2 f = abs(fract(q) - .5); c *= .86 + .14 * smoothstep(.5, .40, max(f.x, f.y)); }
        else if (k < 1.5) { c = mix(vec3(.97, .74, .70), vec3(.90, .50, .46), n2); float mu = smoothstep(.25, .55, l) * rg; c = mix(c, mix(vec3(.66, .06, .07), vec3(.82, .20, .18), vnoise(vec2(l * 26., vQ.y * 9.))), mu); c = mix(c, vec3(1., .86, .82), smoothstep(.10, .0, l)); }
        else { c = mix(vec3(.93, .60, .56), vec3(.98, .76, .72), n); float fb = vnoise(vec2(vQ.y * 26., vQ.x * 3.)); c = mix(c, mix(vec3(.62, .05, .06), vec3(.84, .20, .18), fb), smoothstep(.15, .6, rg)); }
        diffuseColor.rgb = c; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { float k = floor(vQ.z / 10. + .001); float e = .02; float h = k > 1.5 ? vnoise(vec2(vQ.y * 26., vQ.x * 3.)) * ringAt(vQ.y) : vnoise3(vW * 7.); float hy = k > 1.5 ? vnoise(vec2((vQ.y + e) * 26., vQ.x * 3.)) * ringAt(vQ.y) : vnoise3((vW + vec3(0., e, 0.)) * 7.); float hx = k > 1.5 ? h : vnoise3((vW + vec3(e, 0., 0.)) * 7.); normal = normalize(normal - (viewMatrix * vec4(hx - h, hy - h, 0., 0.)).xyz / e * .035); }`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vec3(.14, .035, .03);'); };
  const wall = new THREE.Mesh(g, m); wall.frustumCulled = false; wall.receiveShadow = true; G.add(wall);
  // blood cells: discs with a dimple on both sides
  const pr = []; for (let i = 0; i <= 14; i++) { const x = i / 14; const h = 0.5 * Math.sqrt(Math.max(0, 1 - x * x)) * (0.207 + 2.0 * x * x - 1.12 * x ** 4); pr.push(new THREE.Vector2(x, -h)); } for (let i = 14; i >= 0; i--) pr.push(new THREE.Vector2(i / 14, -pr[i].y));
  const cg = new THREE.LatheGeometry(pr, 30), cm = new THREE.MeshPhysicalMaterial({ color: '#c0101c', roughness: 0.34, clearcoat: 0.7, clearcoatRoughness: 0.2, sheen: 0.4, sheenColor: new THREE.Color('#ff6a5c'), sheenRoughness: 0.5 });
  cm.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'float rm = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.); totalEmissiveRadiance += vec3(.30, .012, .016) * (.25 + rm);'); };
  const C = new THREE.InstancedMesh(cg, cm, cells); C.castShadow = C.receiveShadow = true; C.frustumCulled = false; G.add(C); const R = rng(5), D = Array.from({ length: cells }, (_, i) => ({ s: i / cells, a: R() * 6.2832, r: Math.sqrt(R()), v: 0.8 + 0.5 * R(), ax: new THREE.Vector3(R() - 0.5, R() - 0.5, R() - 0.5).normalize(), w: 1.2 + 2.5 * R(), ph: R() * 6.28, z: 0.85 + 0.25 * R() }));
  const openAt = (y, o) => st(0, 1, o * 2 - (Y1 - y) / (Y1 - Y0)), ringAt = (y) => { let f = y / RINGS + 0.5; f = f - Math.floor(f) - 0.5; return st(0.42, 0.12, Math.abs(f)); };
  const Mx = new THREE.Matrix4(), Qt = new THREE.Quaternion(), Ps = new THREE.Vector3(), Sc = new THREE.Vector3();
  /** open 0..1, flow: how far the blood has run (vein lengths), trickle: the share of cells that already pass before it opens */
  function set(t, open, flow, dens) {
    U.uOpen.value = open; U.uTime.value = t; const H = Y1 - Y0 + 3;
    D.forEach((d, i) => { const u = d.s * 1.0 - 0 + flow * d.v; let y = Y1 + 1.5 - ((u % 1) + 1) % 1 * H, o = openAt(Math.min(Y1, Math.max(Y0, y)), open), rg = ringAt(y); const rin = (0.30 + 0.05 * Math.sin(y * 1.3) - 0.10 * rg) * (1 - o) + (1.0 + 0.05 * Math.sin(y * 0.9 + t * 1.3)) * o; const few = i % 9 === 0, vis = few ? 1 : st(0.25, 0.75, o) * (i / cells < dens || few ? 1 : 0); const size = 0.215 * d.z * (few ? 1 - 0.35 * (1 - o) : 1) * vis; const rr = Math.max(0, rin - size * 0.75) * d.r, a = d.a + 0.25 * Math.sin(t * d.w + d.ph) + flow * 0.8;
      Ps.set(rr * Math.sin(a), y, rr * Math.cos(a)); Qt.setFromAxisAngle(d.ax, d.ph + t * d.w * (0.6 + 1.2 * o)); Sc.setScalar(Math.max(1e-4, size)); Mx.compose(Ps, Qt, Sc); C.setMatrixAt(i, Mx); }); C.instanceMatrix.needsUpdate = true;
  }
  return { group: G, set, U, openAt };
}

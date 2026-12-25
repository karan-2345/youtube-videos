// scenes/3d/lib/rose.js -- a crimson rose, about 7 cm across, opening upwards, the stem running down (from nostril_short/scenes/3d/lib/props.js)
import * as THREE from 'three';
import { NOISE } from './common.js';
import { rng } from '/scenes/web/runtime.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), lerp = (a, b, u) => a + (b - a) * u, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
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

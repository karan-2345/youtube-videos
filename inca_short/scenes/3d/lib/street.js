// scenes/3d/lib/street.js -- the later town on top of the Inca stones: whitewashed plaster, timber balconies, clay-tiled eaves.
//   plaster({ tint, dirt })  a limewashed wall material;  timber(tint)  old wood;  eave(w, d)  a strip of clay tiles;  balcony(w), casement(w, h)
//   buildStreet(w, wall, paves)  the lane beside the twelve-angled stone, for the world w of world.js
import * as THREE from 'three';
import { patch, mulberry } from './common.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WU } from './world.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const WP = { vHead: 'varying vec3 vWp; varying vec3 vWn;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n { vec4 q = vec4(position, 1.); vec3 nn = normal;\n#ifdef USE_INSTANCING\n q = instanceMatrix * q; nn = mat3(instanceMatrix) * nn;\n#endif\n vWp = (modelMatrix * q).xyz; vWn = mat3(modelMatrix) * nn; }' } };
const BUMP = 'vec3 bumpN(vec3 sp, vec3 sn, float h) { vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 R1 = cross(sy, sn), R2 = cross(sn, sx); float det = dot(sx, R1); vec3 g = sign(det) * (dFdx(h) * R1 + dFdy(h) * R2); return normalize(abs(det) * sn - g); }';

/** limewash over adobe: brush marks, damp at the foot, stains under ledges, patches where the coat has come off */
export function plaster({ tint = '#EFE6D8', dirt = 1, under = '#B08A66', foot = 0, chipK = 0.5 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.93 }), U = { uM: WU.uTexM, uUnder: { value: new THREE.Color(under) }, uDirt: { value: dirt }, uFoot: { value: foot }, uChip: { value: chipK } }; m.userData.U = U;
  return patch(m, { uniforms: U, ...WP, fHead: `varying vec3 vWp, vWn; uniform sampler2D uM; uniform vec3 uUnder; uniform float uDirt, uFoot, uChip; float pH = 0.; ${BUMP}`, frag: {
    '#include <color_fragment>': `#include <color_fragment>
      { vec3 an = abs(vWn); vec2 q = an.x > an.z ? vWp.zy : vWp.xy; if (an.y > .7) q = vWp.xz; vec3 a = texture2D(uM, q * .11).rgb, b = texture2D(uM, q * .47 + .3).rgb, c = texture2D(uM, q * 2.3 + .7).rgb; float st = texture2D(uM, vec2(q.x * .9, q.y * .05)).r;
        float ch = smoothstep(.70, .73, b.r * .62 + c.r * .38) * uChip; vec3 k = diffuseColor.rgb * (.84 + .22 * a.r) * (.93 + .12 * c.r); k = mix(k, k * vec3(.70, .60, .48), uDirt * .55 * smoothstep(.5, .85, st) * (1. - ch)); k = mix(k, k * vec3(.62, .52, .42), uDirt * smoothstep(1.1, 0., vWp.y - uFoot + b.r * .8));
        diffuseColor.rgb = mix(k, uUnder * (.55 + .7 * c.r), ch); pH = .0035 * (c.r + .5 * b.r) - .012 * ch; }`,
    '#include <normal_fragment_maps>': 'normal = bumpN(-vViewPosition, normal, pH);' } });
}
export function timber(tint = '#5B3A24') {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.72 });
  return patch(m, { uniforms: { uM: WU.uTexM }, ...WP, fHead: `varying vec3 vWp, vWn; uniform sampler2D uM; float pH = 0.; ${BUMP}`, frag: {
    '#include <color_fragment>': `#include <color_fragment>\n { vec3 q = vWp; float g = texture2D(uM, vec2(q.x * 3. + q.z * 3.1, q.y * .35)).r, f = texture2D(uM, vec2(q.x * 17. + q.z * 13., q.y * 1.1)).r; diffuseColor.rgb *= .5 + .5 * g + .5 * f; pH = .003 * f; }`,
    '#include <normal_fragment_maps>': 'normal = bumpN(-vViewPosition, normal, pH);' } });
}
/** clay tiles: rows of half pipes, cover over channel, no two the same brown; the eave runs along x, falling toward +z */
export function eave(w, d, { pitch = 0.42, seed = 4, tint = '#A5613F' } = {}) {
  const r = mulberry(seed), P = 0.20, L = 0.42, cols = Math.ceil(w / P), rows = Math.ceil(d / (L * 0.8)), mk = (flip) => { const g = new THREE.CylinderGeometry(0.088, 0.105, L, 10, 1, true, -Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); if (flip) g.scale(1, -1, 1); return g; };
  const mat = patch(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.9, side: THREE.DoubleSide }), { uniforms: { uM: WU.uTexM }, ...WP, fHead: 'varying vec3 vWp, vWn; uniform sampler2D uM;', frag: { '#include <color_fragment>': `#include <color_fragment>\n { float a = texture2D(uM, vWp.xz * 1.7).r, b = texture2D(uM, vWp.xz * .31 + .2).r; diffuseColor.rgb *= .62 + .55 * a; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .14, .10), smoothstep(.6, .8, b) * .5); }` } });
  const G = new THREE.Group(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (const flip of [true, false]) { const im = new THREE.InstancedMesh(mk(flip), mat, cols * rows); let k = 0; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const z = (j + 0.5) * L * 0.8, x = -w / 2 + (i + (flip ? 0 : 0.5)) * P; e.set(pitch + 0.03 + 0.02 * r(), (r() - 0.5) * 0.06, (r() - 0.5) * 0.05); q.setFromEuler(e); M.compose(new THREE.Vector3(x + (r() - 0.5) * 0.012, -Math.sin(pitch) * z + (flip ? 0 : 0.055), Math.cos(pitch) * z), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(k, M); im.setColorAt(k++, c.set(tint).multiplyScalar(0.62 + 0.62 * r()).lerp(new THREE.Color('#C9A586'), 0.35 * r() ** 2)); } im.castShadow = im.receiveShadow = true; G.add(im); }
  const under = new THREE.Mesh(box(w, 0.04, d, 0, -0.10, d / 2), timber('#4A2F1E')); under.rotation.x = pitch; under.castShadow = true; G.add(under); return G;
}
/** a carved colonial balcony hanging from the upper floor: beams, floor, turned posts, shutters behind */
export function balcony(w, mat, dark) {
  const G = [], h = 2.25, d = 0.85; G.push(box(w, 0.09, d, 0, 0, d / 2), box(w + 0.1, 0.12, 0.10, 0, h, d - 0.05), box(w, 0.09, 0.09, 0, 0.92, d - 0.05), box(w, 0.07, 0.07, 0, 0.16, d - 0.05));
  for (let i = 0, n = Math.round(w / 0.75); i <= n; i++) G.push(box(0.12, 0.14, d + 0.12, -w / 2 + w * i / n, -0.11, d / 2 - 0.02), box(0.085, h, 0.085, -w / 2 + 0.05 + (w - 0.1) * i / n, h / 2, d - 0.05));
  const t = new THREE.LatheGeometry([[0.022, 0], [0.022, 0.08], [0.036, 0.16], [0.016, 0.34], [0.032, 0.46], [0.018, 0.60], [0.024, 0.74]].map((p) => new THREE.Vector2(...p)), 10); for (let i = 0, n = Math.round(w / 0.13); i < n; i++) { const q = t.clone(); q.translate(-w / 2 + w * (i + 0.5) / n, 0.17, d - 0.05); G.push(q); }
  for (const s of [-1, 1]) for (let k = 0; k < 6; k++) { const q = t.clone(); q.translate(s * (w / 2 - 0.04), 0.17, d * (k + 0.5) / 6.4); G.push(q); } for (const s of [-1, 1]) G.push(box(0.07, 0.08, d, s * (w / 2 - 0.04), 0.92, d / 2));
  const m = new THREE.Mesh(mergeGeometries(G.map((g) => g.toNonIndexed())), mat); m.castShadow = m.receiveShadow = true; const g = new THREE.Group(); g.add(m); for (const x of [-w / 4, w / 4]) { const c = casement(0.95, 2.0, mat, dark, true); c.position.set(x, 1.02, 0.02); g.add(c); } return g;
}
export function casement(w, h, mat, dark, door = false) {
  const g = new THREE.Group(), G = [box(0.10, h + 0.2, 0.12, -w / 2 - 0.05, 0, 0), box(0.10, h + 0.2, 0.12, w / 2 + 0.05, 0, 0), box(w + 0.2, 0.12, 0.14, 0, h / 2 + 0.05, 0)];
  for (const s of [-1, 1]) for (let j = 0; j < 3; j++) { const ph = h / 3 - 0.09; G.push(box(w / 2 - 0.02, 0.07, 0.05, s * w / 4, -h / 2 + 0.04 + j * h / 3, 0.0), box(0.06, h, 0.05, s * 0.035, 0, 0), box(0.06, h, 0.05, s * (w / 2 - 0.03), 0, 0), box(w / 2 - 0.12, ph, 0.025, s * w / 4, -h / 2 + (j + 0.5) * h / 3 + 0.03, 0)); }
  const m = new THREE.Mesh(mergeGeometries(G), mat); m.castShadow = m.receiveShadow = true; g.add(m); const b = new THREE.Mesh(new THREE.PlaneGeometry(w, h), dark); b.position.z = -0.03; g.add(b); return g;
}

export function buildStreet(w, wall, paves) {
  const G = new THREE.Group(), wood = timber('#5A3822'), dark = new THREE.MeshStandardMaterial({ color: '#17100B', roughness: 1 }), up = plaster({ foot: 5.2 }), opp = plaster({ tint: '#E9DDCB', foot: 0.9 }), H = 5.4, add = (o, x, y, z, ry = 0) => { o.position.set(x, y, z); o.rotation.y = ry; o.traverse((c) => { if (c.isMesh) { c.castShadow = c.receiveShadow = true; } }); G.add(o); return o; };
  wall.mesh.rotation.x = -0.045; wall.mesh.position.set(0, 0, 0.02); G.add(wall.mesh);
  paves.forEach((p, i) => { p.mesh.rotation.x = -Math.PI / 2; p.mesh.position.set(-13.2 + i * 8.8, -0.012, 6.72); G.add(p.mesh); });
  add(new THREE.Mesh(box(26.2, 4.2, 0.5, 0, 2.1, 0), up), 0, H - 0.05, -0.62); add(new THREE.Mesh(box(26.2, 0.16, 0.46, 0, 0, 0), up), 0, H + 0.0, -0.36);
  for (const [x, k] of [[-8.2, 'b'], [-3.2, 'w'], [0.6, 'b'], [5.4, 'w'], [8.6, 'b']]) if (k === 'b') add(balcony(3.1, wood, dark), x, H + 0.55, -0.36); else add(casement(1.0, 1.9, wood, dark), x, H + 1.75, -0.34);
  add(eave(26.4, 1.75, { seed: 7 }), 0, H + 4.55, -0.95);
  // the houses across the lane
  add(new THREE.Mesh(box(30, 7.2, 0.6, 0, 3.6, 0), opp), 0, 0, 4.9); add(new THREE.Mesh(box(30, 0.95, 0.12, 0, 0.47, 0), plaster({ tint: '#8A7460', dirt: 1.2, chipK: 0.9 })), 0, 0, 4.58);
  for (const [x, k] of [[-10.5, 'd'], [-7.2, 'w'], [-4.2, 'd'], [-0.8, 'w'], [2.6, 'd'], [6.4, 'w'], [9.8, 'd']]) { const c = k === 'd' ? casement(1.35, 2.5, wood, dark) : casement(1.0, 1.5, wood, dark); add(c, x, k === 'd' ? 1.27 : 2.2, 4.6, Math.PI); }
  for (const x of [-9, -3, 3.4, 9]) add(balcony(2.6, wood, dark), x, 4.0, 4.6, Math.PI);
  add(eave(30, 1.5, { seed: 11 }), 0, 7.75, 5.55, Math.PI);
  // the far end of the lane: a cross street with a white house and its roof
  for (const s of [-1, 1]) { add(new THREE.Mesh(box(0.6, 5.6, 12, 0, 2.8, 0), plaster({ foot: 0.2 })), s * 17.8, 0, 1.5); add(eave(12, 1.4, { seed: 20 + s }), s * 18.3, 6.2, 1.5, -s * Math.PI / 2); add(casement(1.1, 1.7, wood, dark), s * 17.46, 3.9, 0.9, -s * Math.PI / 2); add(casement(1.3, 2.4, wood, dark), s * 17.46, 1.2, 2.9, -s * Math.PI / 2); }
  const base = w.ground(120, 80, { rough: 0 }); base.position.y = -0.05; G.add(base); return G;
}

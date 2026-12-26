// scenes/3d/lib/shelf.js -- the tins that carry the stickers, a few coffee beans, and the light switch (two resting places, like the ink).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cast, tinGeo } from './studio.js';
import { mesh, hsh, V3 } from './common.js';

export function buildTins(G, list) {
  const g = new THREE.Group(), geo = tinGeo(), M = {}; const mat = (c) => M[c] || (M[c] = cast({ color: c, roughness: .42, metalness: .25 }, { tex: G, k: .09, bump: .05, rough: .12, dirt: .06 })); for (const [x, z, ry, c, s = 1] of list) { const q = mesh(geo, mat(c)); q.position.set(x, 0, z); q.rotation.y = ry; q.scale.setScalar(s); g.add(q); } return g;
}
export function buildBeans(G, n = 70, at = [0, 0, 0], spread = [9, 3]) {
  const p = [], N = 30, M = 18; const geo = new THREE.SphereGeometry(1, N, M); const a = geo.attributes.position; for (let i = 0; i < a.count; i++) { let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const groove = Math.exp(-((z - .10 * Math.sin(x * 3)) ** 2) / .012) * (y > 0 ? 1 : 0); y *= y > 0 ? .40 : .78; y -= groove * .26; a.setXYZ(i, x * .56, y * .42, z * .40); } geo.computeVertexNormals();
  const im = new THREE.InstancedMesh(geo, cast({ color: '#2c1810', roughness: .38 }, { tex: G, k: .8, bump: .2, rough: .15, dirt: .4 }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 0; i < n; i++) { const r = Math.sqrt(-2 * Math.log(1 - .98 * hsh(i, 1))), t = 6.283 * hsh(i, 2), up = hsh(i, 5) < .55; e.set(up ? 0 : Math.PI, 6.28 * hsh(i, 3), (hsh(i, 6) - .5) * .5); q.setFromEuler(e); m.compose(V3(at[0] + spread[0] * .42 * r * Math.cos(t), at[1] + (up ? .33 : .17), at[2] + spread[1] * .42 * r * Math.sin(t)), q, V3(1, 1, 1).multiplyScalar(.85 + .3 * hsh(i, 4))); im.setMatrixAt(i, m); } im.castShadow = im.receiveShadow = true; im.frustumCulled = false; return im;
}

/** a big steel toggle on an enamel plate: up = BLACK, down = WHITE. set(u): -1 down .. 1 up */
export function buildSwitch(G) {
  const g = new THREE.Group(), en = cast({ color: '#e9e7e1', roughness: .24 }, { tex: G, k: .06, bump: .06, rough: .10, dirt: .05 }), st = new THREE.MeshStandardMaterial({ color: '#cfd2d5', metalness: 1, roughness: .17 }), dk = new THREE.MeshStandardMaterial({ color: '#0c0d0f', roughness: .5 });
  g.add(mesh(new RoundedBoxGeometry(7.4, 12.2, .8, 6, .38), en)); const c = document.createElement('canvas'); c.width = 768; c.height = 1280; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 768, 1280); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 132px Gelasio, Georgia, serif'; x.letterSpacing = '8px'; x.fillText('BLACK', 384, 212); x.fillText('WHITE', 384, 1160); const tx = new THREE.CanvasTexture(c); tx.anisotropy = 8; const lab = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 12), new THREE.MeshStandardMaterial({ color: '#17181a', alphaMap: tx, transparent: true, roughness: .5 })); lab.position.z = .405; lab.receiveShadow = true; g.add(lab);
  for (const [a, b] of [[-3.1, 5.4], [3.1, 5.4], [-3.1, -5.4], [3.1, -5.4]]) { const s = mesh(new THREE.SphereGeometry(.30, 24, 12, 0, 6.3, 0, 1.3).rotateX(Math.PI / 2).scale(1, 1, .5).translate(a, b, .38), st); g.add(s); const q = mesh(new THREE.BoxGeometry(.44, .06, .04).rotateZ(a * b * .1).translate(a, b, .53), dk, false); g.add(q); }
  const nut = mesh(new THREE.CylinderGeometry(1.35, 1.42, .55, 6, 1).rotateX(Math.PI / 2).translate(0, 0, .66), st); nut.geometry = nut.geometry.toNonIndexed(); nut.geometry.computeVertexNormals(); g.add(nut); g.add(mesh(new THREE.LatheGeometry([[.62, 0], [.98, 0], [.98, .95], [.90, 1.05], [.62, 1.05]].map((p) => new THREE.Vector2(...p)), 60).rotateX(Math.PI / 2).translate(0, 0, .6), st)); g.add(mesh(new THREE.CircleGeometry(.64, 40).translate(0, 0, 1.2), dk, false));
  const lev = new THREE.Group(); lev.add(mesh(new THREE.LatheGeometry([[0, 0], [.46, .0], [.44, .6], [.38, 1.6], [.40, 2.6], [.52, 3.5], [.60, 4.0], [.56, 4.35], [.36, 4.58], [0, 4.64]].map((p) => new THREE.Vector2(...p)), 60).rotateX(Math.PI / 2), st)); lev.position.z = .95; g.add(lev);
  return { group: g, set(u) { lev.rotation.x = -.46 * u; } };
}

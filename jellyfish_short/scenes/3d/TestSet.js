// a bench for one set at a time: ?scene=TestSet&set=finger&x=..&y=..&z=..
import * as THREE from 'three';
import { WU } from './lib/water.js';
import { Medusa, REST, pulse } from './lib/medusa.js';
export async function setup({ renderer }) {
  const Q = new URLSearchParams(location.search), g = (k, d) => Number(Q.get(k) ?? d), cam = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.2, 500), n = Q.get('set'); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  let S, tick = () => {}, D = { p: [0, 0, 10], l: [0, 0, 0], f: 30, r: 6 };
  if (n === 'finger') { const { buildFinger } = await import('./lib/finger.js'); S = buildFinger(renderer); const m = new Medusa({ nt: 60, seed: 5, tl: 2.6 }); S.scene.add(m.group); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0, -0.5)); m.clip((t) => ({ pos: S.seat.clone().add(new THREE.Vector3(0.7, 0.1 * Math.sin(t * 2) - 0.5, 0.4)), quat: q, scale: 0.74, S: { ...REST, c: pulse(t), c2: pulse(t - 0.07) } }), 0, 3); tick = (t) => m.update(t); D = { p: [8, 36, 33], l: [0, 3, 3.5], f: 30, r: 26 }; }
  if (n === 'butterfly') { const { buildButterfly } = await import('./lib/butterfly.js'); S = await buildButterfly(renderer); D = { p: [0, 0, 150], l: [0, -14, 0], f: 30, r: 60 }; }
  if (n === 'cells') { const { buildCells } = await import('./lib/cells.js'); S = buildCells(renderer); D = { p: [0, 0, 60], l: [0, 0, 0], f: 30, r: 30 }; }
  if (n === 'dish') { const { buildDish } = await import('./lib/dish.js'); S = await buildDish(renderer); D = { p: [0, 60, 210], l: [0, 20, 0], f: 30, r: 70 }; }
  if (n === 'fish') { const { buildFish } = await import('./lib/fish.js'); S = buildFish(renderer); D = { p: [40, 10, 90], l: [0, 0, 0], f: 30, r: 60 }; }
  const P = {}; for (const [k, v] of Q) if (k.startsWith('_')) P[k.slice(1)] = Number(v);
  let foc = 1;
  return { scene: S.scene, camera: cam, update(t) { cam.fov = g('fov', D.f); cam.position.set(g('x', D.p[0]), g('y', D.p[1]), g('z', D.p[2])); cam.lookAt(g('lx', D.l[0]), g('ly', D.l[1]), g('lz', D.l[2])); foc = cam.position.distanceTo(new THREE.Vector3(g('lx', D.l[0]), g('ly', D.l[1]), g('lz', D.l[2]))) + g('df', 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); WU.uT.value = t; WU.uH.value = 1920 * g('ss', 1); S.update?.(t, P, cam); tick(t); },
    post: { dofTaps: 28, ss: g('ss', 1), msaa: 0, samples: 1, grain: 0.02, vignette: 0.3, bloom: 0.16, bloomThreshold: 0.9, exposure: g('ev', 1), bg: '#0B0806' }, look: () => ({ dof: Q.has('nodof') ? null : { focus: foc, range: g('rg', D.r), max: g('mx', 9) } }) };
}

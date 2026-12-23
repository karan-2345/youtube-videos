import * as THREE from 'three';
import { buildWater, WU } from './lib/water.js';
import { buildReef, Colony, ground } from './lib/reef.js';
export async function setup({ renderer }) {
  const Q = new URLSearchParams(location.search), g = (k, d) => Number(Q.get(k) ?? d), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.2, 500), w = buildWater(), rf = await buildReef(renderer);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const co = new Colony({ polyps: [{ x: 0, z: 0, h: 4.2, lean: 0.15, az: 0.5, buds: [{ s: 0.86, az: 2.6 }, { s: 0.7, az: 0.2 }] }, { x: -2.6, z: -1.6, h: 3.2, lean: 0.3, az: 2.9, buds: [{ s: 0.8, az: 0.4 }] }, { x: 2.7, z: -2.2, h: 3.6, lean: 0.25, az: 0.1, buds: [{ s: 0.84, az: 2.9 }] }],
    roots: [[[0, 0], [-1, -0.4], [-1.9, -0.9], [-2.6, -1.6], [-4, -2.2], [-5.5, -2]], [[0, 0], [1, -0.7], [1.9, -1.2], [2.7, -2.2], [3.6, -3.4], [5.5, -3.8]], [[0, 0], [0.4, 0.9], [1.4, 1.6], [2.6, 1.9], [3.4, 2.8]]] });
  sc.add(w.group, rf.group, co.group); WU.uHaze.value = 0.022; if (Q.has('norock')) rf.rock.visible = false; if (Q.has('noshadow')) rf.sun.castShadow = false; if (Q.has('only')) rf.group.children.forEach((o) => { if (!o.isLight && o !== rf.rock && o.type !== 'Object3D') o.visible = false; }); if (Q.has('nocol')) co.group.visible = false;
  return { scene: sc, camera: cam, update(t) { const y = ground(0, 0); cam.fov = g('fov', 30); cam.position.set(g('x', 1), y + g('y', 5), g('z', 17)); cam.lookAt(g('lx', 0), y + g('ly', 3.6), 0); cam.updateProjectionMatrix(); WU.uT.value = t; WU.uH.value = 1920 * g('ss', 1.5); WU.uFocus.value = 17; w.update(cam); co.update(t, () => g('g', 1), () => g('r', 1), () => g('b', 1)); },
    post: { dofTaps: 28, ss: g('ss', 1.5), msaa: 0, samples: 1, grain: 0.02, vignette: 0.3, bloom: 0.16, bloomThreshold: 0.9, bg: '#0B0806' }, look: () => ({ dof: Q.has('nodof') ? null : { focus: g('z', 17) , range: 9, max: 9 } }) };
}

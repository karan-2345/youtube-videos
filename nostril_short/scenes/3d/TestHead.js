// a bench for the person: ?scene=TestHead&x=&y=&z=&lx=&ly=&lz=&fov= & any morph as m_eyeBlinkLeft=1, yaw=, pitch=, gx=, gy=, press=
import * as THREE from 'three';
import { makeEnv, lamp } from './lib/env.js';
import { loadHuman, Human, hairLights, loadBody, makeShirt, makeHand } from './lib/human.js';
export async function setup({ renderer }) {
  const Q = new URLSearchParams(location.search), g = (k, d) => Number(Q.get(k) ?? d); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const D = await loadHuman(), H = new Human(D, {}), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1080 / 1920, 1, 500); scene.add(H.group); const B = await loadBody(); H.group.add(makeShirt(B)); const hand = makeHand(B, H.U, { mirror: g('press', 0) < 0 }); hand.visible = Q.has('press'); H.group.add(hand);
  scene.environment = makeEnv(renderer, { top: '#6d6a6a', mid: '#3a3434', low: '#241a1a', boxes: [[[0.8, 0.6, 0.7], 0.55, '#fff4ea', 3], [[-1, 0.25, 0.35], 0.35, '#ffe9e0', 1.4], [[0, 1, -0.4], 0.5, '#ffffff', 1.2]] }); scene.environmentIntensity = g('env', 0.75); scene.background = new THREE.Color(Q.get('bg') || '#8a1414');
  const key = lamp('#fff1e4', g('key', 4.6), [38, 118, 62], 24, 2048, 300); key.target.position.set(0, 78, 5); const rim = lamp('#ffe6dd', g('rim', 2.0), [-60, 100, -40], 24, 1024, 300); rim.target.position.set(0, 78, 5); const fill = new THREE.DirectionalLight('#ffe4dc', g('fill', 0.8)); fill.position.set(-50, 70, 60); fill.target.position.set(0, 78, 5);
  for (const l of [key, rim, fill]) scene.add(l, l.target); 
  return { scene, camera: cam, update(t) {
    cam.fov = g('fov', 22); cam.position.set(g('x', 22), g('y', 77), g('z', 92)); cam.lookAt(g('lx', 0), g('ly', 78), g('lz', 6)); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const w = {}; for (const [k, v] of Q) if (k.startsWith('m_')) w[k.slice(2)] = Number(v); H.pose({ w, yaw: g('yaw', 0), pitch: g('pitch', 0), roll: g('roll', 0), gx: g('gx', 0), gy: g('gy', 0), press: Q.has('press') ? [Math.sign(g('press', 0)), Math.abs(g('press', 0))] : null }); H.U.uGlowL.value = g('glow', 0);
    if (hand.visible) { const sd = Math.sign(g('press', 0)), a = Math.abs(g('press', 0)); hand.bend(a); hand.aim(new THREE.Vector3(sd * (2.05 - .8 * a + g('hx', 0)), 77.0 + g('hy', 0), 15.1 + g('hz', 0)), new THREE.Vector3(-sd, g('iy', -.45), g('iz', -.45)), new THREE.Vector3(-sd * g('tx', .8), 1, g('tz', -.2))); }
    scene.updateMatrixWorld(true); hairLights(scene, new THREE.Color(0.35, 0.32, 0.31)); },
    post: { dofTaps: 28, ss: g('ss', 1), msaa: 0, samples: 1, grain: 0.015, vignette: 0.25, bloom: 0.1, bloomThreshold: 1.0, exposure: g('ev', 1), bg: '#8a1414' }, look: () => ({}) };
}

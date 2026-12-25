// a bench for the inside of the nose: ?scene=TestNose&x..lz&fov&sec=1&sl=&sr=&dl=&dr=&fl=&fr=
import * as THREE from 'three';
import { makeEnv, lamp } from './lib/env.js';
import { buildNose, NU } from './lib/nose.js';
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
export async function setup({ renderer }) {
  const Q = new URLSearchParams(location.search), g = (k, d) => Number(Q.get(k) ?? d); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const N = await buildNose(), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.02, 60); scene.add(N.group);
  scene.environment = makeEnv(renderer, { top: '#5a3a3a', mid: '#2a1210', low: '#140405', boxes: [[[0.6, 0.7, 0.9], 0.4, '#fff4ee', 3.2], [[-1, 0.3, 0.6], 0.3, '#ffe9e4', 1.6]] }); scene.environmentIntensity = g('env', 0.6); scene.background = new THREE.Color('#1a0305');
  const key = lamp('#fff3ec', g('key', 3.2), [4, 9, 12], 7, 2048, 40); key.target.position.set(0, 2, -1); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; scene.add(key, key.target); const head = new THREE.PointLight('#fff0ea', g('hl', 0), 12, 1.6); scene.add(head);
  return { scene, camera: cam, update(t) { cam.fov = g('fov', 30); cam.position.set(g('x', 0), g('y', 2.2), g('z', 17)); cam.lookAt(g('lx', 0), g('ly', 2.2), g('lz', 0)); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); head.position.copy(cam.position).add(new THREE.Vector3(0.15, 0.25, 0)); N.section(g('sec', 1) > 0); NU.uSw.value.set(g('sl', 0), g('sr', 0)); NU.uDry.value.set(g('dl', 0), g('dr', 0)); NU.uFill.value.set(g('fl', 0.3), g('fr', 0.3)); NU.uTime.value = t; N.fit(); NU.uGlow.value.set(g('gl', 0), g('gr', 0)); NU.uFar.value = g('far', 1); },
    post: { dofTaps: 28, ss: g('ss', 1), msaa: 0, samples: 1, grain: 0.015, vignette: 0.25, bloom: 0.1, bloomThreshold: 1.0, exposure: g('ev', 1), bg: '#1a0305' }, look: () => ({}) };
}

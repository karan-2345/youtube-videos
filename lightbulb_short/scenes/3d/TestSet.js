// scenes/3d/TestSet.js -- a bench for single pieces: Q="scene=TestSet&what=men"
import * as THREE from 'three';
import { makeEnv, lamp } from './lib/env.js';
import { makeBulb, makeCounter, heatLum } from './lib/bulb.js';
import { loadMen } from './lib/men.js';
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
export async function setup({ renderer }) {
  await document.fonts.load('700 100px Gelasio'); const Q = new URLSearchParams(location.search), what = Q.get('what') || 'bulb', scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, 1, 1500); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  scene.background = new THREE.Color('#0d0304'); scene.environment = makeEnv(renderer, { top: '#3a1012', mid: '#160506', low: '#050101', boxes: [[[-0.75, 0.5, 0.6], 0.4, '#fff4ee', 2.2], [[1, 0.2, 0.2], 0.3, '#ff5a4a', 1.4]] });
  let up = () => {};
  if (what === 'bulb') { const b = makeBulb(), c = makeCounter(); scene.add(b.group, c.group); const p = new THREE.PointLight('#ffb387', 900, 0, 2); p.position.copy(b.lamp); scene.add(p); up = (t) => { const h = [1, 0.45, 1.3][Math.floor(t) % 3]; b.set({ heat: h, soot: 0.25 }); p.intensity = 500 * heatLum(h); c.set(996.0 + t * 1.27); camera.position.set(3, 4, 46); camera.lookAt(0, 1.5, 0); }; }
  else { const K = await loadMen(), m = K.man({ light: 1000 }), k = lamp('#ffe9e0', 1.2, [60, 120, 90], 60, 2048, 400); scene.add(m.group, k, k.target); k.target.position.set(0, 40, 0); const tb = new THREE.Mesh(new THREE.BoxGeometry(200, 4, 80), new THREE.MeshStandardMaterial({ color: '#4a0a10', roughness: 0.35 })); tb.position.set(0, 16.6, 60); tb.receiveShadow = true; scene.add(tb); up = (t) => { m.set({ heat: 1, turn: 0.2 * Math.sin(t) }); const a = t * 0.8; camera.position.set(150 * Math.sin(a), 75, 150 * Math.cos(a)); camera.lookAt(0, 52, 8); }; }
  window.shaderErrors = () => { const o = []; for (const p of renderer.info.programs) { const d = p.diagnostics; if (d && !d.runnable) o.push([p.name, (d.fragmentShader?.log || d.vertexShader?.log || d.programLog || '').slice(0, 600)]); } return o; };
  return { scene, camera, update: up, look: () => ({}), blurSamples: () => 1, post: { ss: 1.25, msaa: 0, samples: 1, grain: 0.02, vignette: 0.3, bloom: 0.16, bloomThreshold: 1.0, bg: '#0d0304' } };
}

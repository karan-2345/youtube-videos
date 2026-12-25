// a bench for single sets: ?scene=TestSet&what=vein|cilia|xray|rose|bed&x..lz&fov
import * as THREE from 'three';
import { makeEnv, lamp } from './lib/env.js';
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
export async function setup({ renderer }) {
  const Q = new URLSearchParams(location.search), g = (k, d) => Number(Q.get(k) ?? d), w = Q.get('what'); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1080 / 1920, g('near', 0.1), g('farc', 400)); scene.background = new THREE.Color(Q.get('bg') || '#7d0a14');
  scene.environment = makeEnv(renderer, { top: '#a58c8a', mid: '#5a2624', low: '#2a0808', boxes: [[[0.6, 0.8, 0.7], 0.45, '#fff6f0', 3], [[-1, 0.3, 0.5], 0.35, '#ffe6e0', 1.6]] }); scene.environmentIntensity = g('env', 0.7);
  const sz = g('sz', 12), key = lamp('#fff4ee', g('key', 3.4), [g('kx', 12), g('ky', 22), g('kz', 16)], sz, 2048, 200); key.position.multiplyScalar(sz / 12); scene.add(key, key.target); let set = null, dof = null;
  if (w === 'vein') { const v = (await import('./lib/vein.js')).buildVein(); scene.add(v.group); set = (t) => v.set(t, g('o', 0), g('fl', 0), 1); }
  if (w === 'cilia') { const v = (await import('./lib/cilia.js')).buildCilia(); scene.add(v.group); set = (t) => v.set(t, t, t * 6, g('dry', 0)); dof = { focus: g('foc', 20), range: 14, max: 9 }; }
  if (w === 'xray') { const { buildXray } = await import('./lib/xray.js'), { loadHuman, Human } = await import('./lib/human.js'); const H = new Human(await loadHuman(), {}); H.pose({}); const x = buildXray(H); scene.add(x.group); set = (t) => x.set(t, { sig: g('sig', 0.5), side: g('side', 0), glow: g('glow', 1) }); }
  if (w === 'rose') { const r = (await import('./lib/props.js')).buildRose(); scene.add(r); set = () => {}; }
  if (w === 'balloon') { const P = await import('./lib/props.js'); const b = await P.buildBalloons(); scene.add(b.group); set = (t) => b.set(g('bt', t)); }
  if (w === 'bed') { const P = await import('./lib/props.js'); const b = P.buildBed(); scene.add(b.group); set = (t) => {}; }
  return { scene, camera: cam, update(t) { cam.fov = g('fov', 30); cam.position.set(g('x', 0), g('y', 2), g('z', 17)); cam.lookAt(g('lx', 0), g('ly', 2), g('lz', 0)); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); set(t); },
    post: { dofTaps: 28, ss: g('ss', 1), msaa: 0, samples: 1, grain: 0.015, vignette: 0.25, bloom: 0.12, bloomThreshold: 1.0, exposure: g('ev', 1), bg: '#1a0305' }, look: () => (dof ? { dof } : {}) };
}

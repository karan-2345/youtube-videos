// a bench for single sets: Q="scene=TestSet&set=wall&x=..&y=..&z=..&tx=..&ty=..&tz=..&fov=.." node tools/capture.js stills 0
import * as THREE from 'three';
import { loadWall } from './lib/stone.js';
import { buildPersonKit, pose, reach } from './lib/people.js';
export async function setup({ renderer }) {
  const Q = new URLSearchParams(location.search), f = (k, d) => Number(Q.get(k) ?? d);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(f('fov', 40), 1080 / 1920, 0.05, 300); scene.background = new THREE.Color('#B9A78F');
  const sun = new THREE.DirectionalLight('#FFDDB4', f('sun', 5.2)); const sd = new THREE.Vector3(f('sx', -0.75), f('sy', 0.62), f('sz', 0.42)).normalize(); sun.position.copy(sd).multiplyScalar(20).add(new THREE.Vector3(0, 3, 0)); sun.target.position.set(0, 3, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); const S = 6; Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 50 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.012; sun.shadow.radius = 2;
  scene.add(sun, sun.target, new THREE.HemisphereLight('#D9CDBE', '#6B4E36', f('hemi', 1.5)));
  const w = await loadWall(Q.get('wall') || 'hero', { tint: Q.get('tint') || '#ffffff' }); scene.add(w.mesh); w.U.uDetail.value = f('detail', 0);
  if (Q.has('people')) { const mk = buildPersonKit(), ik = buildPersonKit({ inca: true }); const a = mk.make({ woman: true, sweater: '#B9977A', trousers: '#4E372A', shoe: '#2A1A11', skin: '#D9B093', hair: '#3A2416' }), b = ik.make({ sweater: '#E6D8C0', shoe: '#7A2F1E', soleC: '#3A2416', skin: '#8E6A53', hair: '#120C08', trousers: '#5A3A26' });
    a.root.visible = b.root.visible = true; a.root.position.set(-0.45, 0, 1.6); b.root.position.set(0.45, 0, 1.6); a.root.rotation.y = f('ry', 0.4); b.root.rotation.y = f('ry', -0.4); scene.add(a.root, b.root); pose(a, 0, {}); pose(b, 0, {}); b.bones.spine.rotateX(f('bend', 0.35)); b.root.updateMatrixWorld(true); const o = b.root.localToWorld(new THREE.Vector3(0, 1.0, 0.45)); reach(b, 'L', o.clone().add(new THREE.Vector3(0.09, 0, 0)), new THREE.Vector3(1, -0.6, -0.4)); reach(b, 'R', o.clone().add(new THREE.Vector3(-0.09, 0, 0)), new THREE.Vector3(-1, -0.6, -0.4)); }
  camera.position.set(f('x', 0), f('y', 2.6), f('z', 6)); camera.lookAt(f('tx', 0), f('ty', 2.9), f('tz', 0));
  return { scene, camera, update() {}, post: { ss: f('ss', 1.5), msaa: 0, grain: 0.02, vignette: 0.3, bloom: 0.1, samples: 1 }, look: () => ({ exposure: f('exp', 1) }) };
}

// scenes/3d/Test.js -- a turntable for the gecko model (development only): ?scene=Test&view=side|top|foot|head|under
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { buildGecko, LEGS } from '/scenes/3d/lib/gecko.js';

export async function setup({ renderer, data, W, H }) {
  const Q = new URLSearchParams(location.search);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#202428');
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.001, 100);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.35;
  renderer.shadowMap.enabled = true;
  const key = new THREE.DirectionalLight('#FFE2C0', 2.2); key.position.set(0.5, 1.2, 0.8); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); for (const k of ['left', 'bottom']) key.shadow.camera[k] = -0.3; for (const k of ['right', 'top']) key.shadow.camera[k] = 0.3;
  key.shadow.bias = -0.0003;
  scene.add(key, new THREE.HemisphereLight('#9FB8D8', '#3A3028', 0.25));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(3, 3), new THREE.MeshStandardMaterial({ color: '#8A8478', roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const g = buildGecko({});
  console.log(`gecko: ${g.nverts} verts, ${g.tBuild.toFixed(0)} ms`);
  window.geckoInfo = { verts: g.nverts, ms: g.tBuild };
  g.group.scale.setScalar(0.1); scene.add(g.group);
  function update(t) {
    // rest pose through the poser (exercises the IK): feet where they are in the rest pose
    const legs = LEGS.map((L, i) => ({ P: L.P.clone(), Q: new THREE.Quaternion(), pole: L.S.clone().add(new THREE.Vector3(0, 0.3, L.side * 0.5)),
      curl: [0, 0, 0, 0, 0].map(() => (Q.has('curl') ? Number(Q.get('curl')) : 0)) }));
    g.pose({ root: { pos: new THREE.Vector3(0, g.BONES[0].rest.y, 0), quat: new THREE.Quaternion() }, legs });
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const views = [
      [V(0.0, 0.035, 0.55), V(0, 0.012, 0), 50, V(0, 1, 0)], [V(0.0, 0.55, 0.0), V(0, 0, 0), 50, V(1, 0, 0)],
      [V(0.2, 0.065, 0.09), V(0.112, 0.014, 0), 40, V(0, 1, 0)], [V(0.13, 0.07, 0.11), V(0.08, 0.002, 0.036), 40, V(0, 1, 0)],
      [V(0.075, -0.06, 0.03), V(0.08, 0.0, 0.036), 40, V(1, 0, 0)], [V(0.06, 0.012, 0.11), V(0.085, 0.004, 0.04), 40, V(0, 1, 0)],
    ];
    const [p, tg, fov, up] = views[Math.round(t) % 6];
    camera.fov = fov; camera.updateProjectionMatrix(); camera.up.copy(up);
    camera.position.copy(p); camera.lookAt(tg);
    const view = Math.round(t) === 4 ? 'under' : '';
    floor.visible = view !== 'under';
  }
  return { scene, camera, update, post: { ss: 1, msaa: 0, samples: 1, grain: 0.0, vignette: 0.1, bloom: 0 } };
}

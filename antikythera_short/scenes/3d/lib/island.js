// scenes/3d/lib/island.js -- above water off Antikythera (metres): a grey squall over a dark sea, the island's cliffs
// on the horizon, and the sponge boat riding the swell with its single sail.
//   buildIsland(P) -> { group, update(t) , boat }
import * as THREE from 'three';
import { buildSky, buildOcean, waveAt } from './ocean.js';
import { buildShip } from './ship.js';
import { patch, fbm, vnoise } from './common.js';

export const ISLAND_LOOK = {
  top: '#2E3846', mid: '#66717E', low: '#8E959C', haze: '#7E878F', sun: '#E8D8C0', sunDir: new THREE.Vector3(0.75, 0.3, 0.55).normalize(),
  cloud: 1.4, sunSize: 0.6, deep: '#0A1E28', shallow: '#1F4650', foam: '#E8EEF0', amp: 1.6, fogDist: 1800, murk: 0,
};

function islandGeometry() {
  // a long rocky island: steep cliffs to the sea, a ridge, gullies (about 3 km long, 300 m high)
  const g = new THREE.PlaneGeometry(3400, 1400, 220, 90); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    const u = x / 1700, v = z / 700;
    const body = Math.max(0, 1 - u * u * 1.1 - v * v * 1.6);
    const ridge = Math.pow(body, 0.45) * (260 + 90 * (fbm(x * 0.002 + 3, z * 0.002, 4) - 0.5));
    const gully = (fbm(x * 0.012, z * 0.012 + 5, 4) - 0.5) * 60 * body;
    const cliff = body > 0.02 ? 1 : body / 0.02;
    p.setY(i, (ridge + gully) * cliff - 30 * (1 - cliff));
  }
  g.computeVertexNormals();
  return g;
}

export function buildIsland(P) {
  const group = new THREE.Group();
  const sky = buildSky(ISLAND_LOOK); group.add(sky);
  const ocean = buildOcean({ ...ISLAND_LOOK, land: null }); group.add(ocean);
  const rock = new THREE.MeshStandardMaterial({ color: new THREE.Color('#4E483E'), roughness: 0.95 });
  patch(rock, {
    vHead: 'varying vec3 vWi; varying vec3 vNi;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWi = (modelMatrix * vec4(transformed, 1.)).xyz; vNi = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: 'varying vec3 vWi; varying vec3 vNi;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float flat_ = smoothstep(0.6, 0.85, vNi.y);
      vec3 scrub = mix(vec3(0.24, 0.26, 0.17), vec3(0.36, 0.34, 0.24), vnoise(vWi.xz * 0.05));
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.7 + 0.5 * fbm(vWi.xy * 0.02 + vWi.z * 0.01)), scrub, flat_ * 0.8);
      diffuseColor.rgb *= 0.8 + 0.3 * vnoise(vec2(vWi.y * 0.15, vWi.x * 0.01));` },
  });
  const island = new THREE.Mesh(islandGeometry(), rock); island.position.set(-350, 0, -1000); island.rotation.y = 0.25; group.add(island);
  const sun = new THREE.DirectionalLight(new THREE.Color('#D8DCE0'), 1.6); sun.position.set(600, 300, 450); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); for (const k of ['left', 'bottom']) sun.shadow.camera[k] = -30; for (const k of ['right', 'top']) sun.shadow.camera[k] = 30;
  sun.shadow.camera.near = 100; sun.shadow.camera.far = 1500;
  const hemi = new THREE.HemisphereLight(new THREE.Color('#9AA6B4'), new THREE.Color('#2A3438'), 0.9);
  group.add(sun, sun.target, hemi);
  const boat = buildShip(P, { masts: 1, name: '', holdBlocks: false, seed: 11, flag: false });
  boat.group.scale.setScalar(0.42); group.add(boat.group);
  const OU = ocean.material.uniforms, SU = sky.material.uniforms;
  OU.uShipLen.value = 26 * 0.42; OU.uShipBeam.value = 7.2 * 0.42;
  function update(t, D) {
    OU.uT.value = t; SU.uTime.value = t;
    const x = 0, z = 0, hd = 0.6;
    boat.rideOn(waveAt, x, z, hd, t, ISLAND_LOOK.amp);
    boat.group.position.y -= 0.15;
    OU.uShip.value.set(x, z, hd, 0.4);
    boat.set(t, { wind: 1.4, gust: 0.4 });
  }
  return { group, update, boat, ocean, sky, sun };
}

// scenes/3d/lib/hall.js -- the AI boom: a data-centre aisle of GPU server racks that runs into the haze, switching on
// in a wave from the camera outward. Rack fronts are one shader: 42 rack units, perforated bezels, blinking status
// LEDs, and every few units a GPU server with a glowing lime light bar. A raised-tile floor reflects it all.
//   buildHall({ n }) -> { group, U }   U.uFront: distance (m) the wave of light has reached; U.uT: blink clock
import * as THREE from 'three';
import { NOISE } from './common.js';

export function buildHall({ n = 26, gap = 0.62, aisle = 1.9 } = {}) {
  const group = new THREE.Group();
  const U = { uFront: { value: -1 }, uT: { value: 0 } };
  const RH = 2.15, RD = 1.1, RWID = 0.6;
  const bodyM = new THREE.MeshStandardMaterial({ color: '#0B0D11', roughness: 0.45, metalness: 0.6 });
  const frontM = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec2 aId; varying vec2 vUv; varying vec2 vId; varying float vZ;
      void main(){ vUv = uv; vId = aId; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vZ = -w.z; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uFront, uT; varying vec2 vUv; varying vec2 vId; varying float vZ;
      ${NOISE}
      void main(){
        float on = smoothstep(0.0, 1.2, uFront - vId.x * ${gap.toFixed(3)});
        float u = vUv.y * 42.;
        float unit = floor(u), fu = fract(u);
        float rnd = h21(vec2(unit, vId.x * 3.1 + vId.y * 17.));
        float gpu = step(0.62, h21(vec2(floor(u / 4.), vId.x + vId.y * 9.)));
        vec2 p = vec2(vUv.x, fu);
        // bezel: dark plates with perforations
        vec2 hp = vec2(vUv.x * 60., u * 3.4);
        float hole = smoothstep(0.32, 0.22, length(fract(hp + vec2(0.5 * mod(floor(hp.y), 2.), 0.)) - 0.5));
        vec3 c = vec3(0.025, 0.028, 0.035) * (1. - 0.6 * hole);
        c *= 1. - 0.7 * smoothstep(0.06, 0.0, fu) - 0.5 * smoothstep(0.94, 1.0, fu);
        // the glow inside, seen through the holes
        c += vec3(0.05, 0.12, 0.2) * hole * on * (0.5 + 0.5 * rnd);
        // status LEDs at the left
        float led = smoothstep(0.012, 0.004, length((p - vec2(0.06, 0.5)) * vec2(1., 0.25)));
        float led2 = smoothstep(0.012, 0.004, length((p - vec2(0.09, 0.5)) * vec2(1., 0.25)));
        float blink = step(0.4, h21(vec2(unit + vId.x * 7., floor(uT * (3. + 9. * rnd)))));
        c += vec3(0.25, 1.6, 0.6) * led * on * 3.0;
        c += vec3(0.3, 0.8, 2.2) * led2 * on * blink * 3.0;
        // GPU servers: a lime light bar across the unit (every 4U block)
        float bar = step(0.5, mod(unit, 4.)) * step(mod(unit, 4.), 1.5) * smoothstep(0.42, 0.36, abs(fu - 0.5)) * smoothstep(0.86, 0.84, vUv.x) * step(0.18, vUv.x);
        c += vec3(0.55, 1.6, 0.2) * bar * gpu * on * 2.2 * (0.85 + 0.15 * sin(uT * 4. + vId.x));
        // top light
        c += vec3(0.4, 0.9, 1.6) * smoothstep(0.985, 1.0, vUv.y) * on * 2.0;
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  // racks on both sides of the aisle, fronts facing it
  const N = n * 2;
  const body = new THREE.InstancedMesh(new THREE.BoxGeometry(RD, RH, RWID - 0.02), bodyM, N);
  const fg = new THREE.PlaneGeometry(RWID - 0.04, RH - 0.06);
  const front = new THREE.InstancedMesh(fg, frontM, N);
  const aId = new Float32Array(N * 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  let i = 0;
  for (const side of [-1, 1]) for (let k = 0; k < n; k++) {
    const z = -k * gap - 0.3;
    p.set(side * (aisle / 2 + RD / 2), RH / 2, z); m4.makeTranslation(p.x, p.y, p.z); body.setMatrixAt(i, m4);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), -side * Math.PI / 2);
    p.set(side * (aisle / 2 - 0.002), RH / 2, z); m4.compose(p, q, s); front.setMatrixAt(i, m4);
    aId.set([k, side], i * 2); i++;
  }
  fg.setAttribute('aId', new THREE.InstancedBufferAttribute(aId, 2));
  front.frustumCulled = false; body.frustumCulled = false;
  group.add(body, front);
  // ceiling: cable trays over the racks and light strips over the aisle that switch on with the wave
  const trayM = new THREE.MeshStandardMaterial({ color: '#2A3038', roughness: 0.5, metalness: 0.8 });
  const L = n * gap + 2;
  for (const side of [-1, 1]) { const tr = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, L), trayM); tr.position.set(side * (aisle / 2 + RD / 2), RH + 0.45, -L / 2 + 1); group.add(tr); }
  const stripG = new THREE.BoxGeometry(0.12, 0.03, 1.0);
  const stripM = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying float vZ; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vZ = -(instanceMatrix[3].z) ; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uFront; varying float vZ; void main(){ float on = smoothstep(0., 0.8, uFront - vZ); gl_FragColor = vec4(vec3(0.75, 0.9, 1.0) * (0.03 + 3.2 * on), 1.); }`,
  });
  const NSTR = Math.ceil(L / 1.4);
  const strips = new THREE.InstancedMesh(stripG, stripM, NSTR * 2);
  let j = 0;
  for (const x of [-0.45, 0.45]) for (let k = 0; k < NSTR; k++) { m4.makeTranslation(x, RH + 0.75, -k * 1.4); strips.setMatrixAt(j++, m4); }
  strips.frustumCulled = false; group.add(strips);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(8, L + 4), new THREE.MeshStandardMaterial({ color: '#07080B', roughness: 0.9 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, RH + 0.8, -L / 2 + 1); group.add(ceil);
  // the mirror world (reflections in the polished floor)
  const mirror = new THREE.Group(); mirror.scale.y = -1;
  mirror.add(body.clone(), front.clone(), strips.clone());
  group.add(mirror);
  // raised floor tiles, polished, partly see-through to the mirror world
  const floorM = new THREE.MeshStandardMaterial({ color: '#0C0F14', roughness: 0.25, metalness: 0.3, transparent: true, opacity: 0.78 });
  floorM.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        vec2 tile = abs(fract(vL.xy / 0.6) - 0.5);
        float seam = smoothstep(0.47, 0.5, max(tile.x, tile.y));
        gl_FragColor.rgb *= 1. - seam * 0.6;
        gl_FragColor.a = clamp(0.8 + seam * 0.2, 0., 1.);
        float perf = step(0.5, fract(vL.x * 20.)) * step(0.5, fract(vL.y * 20.)) * step(abs(vL.x), 0.3);
        gl_FragColor.rgb *= 1. - perf * 0.25;`);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, L + 4), floorM);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -L / 2 + 1); group.add(floor);
  const hemi = new THREE.HemisphereLight('#4A6A9A', '#05060A', 0.4); group.add(hemi);
  return { group, U, length: L };
}

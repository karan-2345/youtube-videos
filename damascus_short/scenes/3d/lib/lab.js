// scenes/3d/lib/lab.js -- the 1990s, as one split set: on the left a metallurgist's bench under cool fluorescent light
// (a microscope, a beige CRT monitor showing the banded micrograph, a keyboard, a polished sample), on the right a
// blacksmith's anvil in the warm glow of a forge (a hot bar on the anvil, a hammer leaning on the stump).
// Lab space: floor y = 0; the lab bench top at y = 0.9 for x < 0; the anvil face at y = 0.62 around x = 0.9.
import * as THREE from 'three';
import { patch, mulberry } from '/scenes/3d/lib/common.js';
import { wood, plaster, brick, ground, hotIron } from '/scenes/3d/lib/materials.js';
import { forgedSteel, buildAnvil } from '/scenes/3d/lib/forge.js';

export function buildLab() {
  const group = new THREE.Group();
  const R = mulberry(23);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 6), ground({ color: 0x2A2622, scale: 2 })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; group.add(floor);
  // the back wall: painted lab wall on the left, brick on the right, meeting at x = 0.25
  const lw = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), plaster({ color: 0x55616A, stain: 0.2 })); lw.position.set(-1.75, 1.5, -0.6); lw.receiveShadow = true; group.add(lw);
  const bw = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), brick({ color: 0x4E2A1C, grime: 0.85 })); bw.position.set(2.25, 1.5, -0.6); bw.receiveShadow = true; group.add(bw);
  // lab bench: a laminate top on steel legs
  const lam = new THREE.MeshStandardMaterial({ color: 0x3E4448, roughness: 0.55 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 0.7), lam); top.position.set(-0.6, 0.88, -0.2); top.castShadow = true; top.receiveShadow = true; group.add(top);
  const legM = new THREE.MeshStandardMaterial({ color: 0x8C9196, metalness: 1, roughness: 0.4 });
  for (const [x, z] of [[-1.3, -0.5], [0.1, -0.5], [-1.3, 0.1], [0.1, 0.1]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.86, 0.04), legM); l.position.set(x, 0.43, z); l.castShadow = true; group.add(l); }
  // the microscope: black enamel and chrome
  const enamel = new THREE.MeshPhysicalMaterial({ color: 0x15171A, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xD8DCE0, metalness: 1, roughness: 0.12 });
  const scope = new THREE.Group(); scope.position.set(-0.32, 0.9, -0.25); scope.rotation.y = 0.45; group.add(scope);
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; scope.add(m); return m; };
  add(new THREE.BoxGeometry(0.2, 0.04, 0.26), enamel, 0, 0.02, 0);
  const armCurve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.04, -0.09), new THREE.Vector3(0, 0.2, -0.11), new THREE.Vector3(0, 0.34, -0.06), new THREE.Vector3(0, 0.38, 0.0)]);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 24, 0.026, 14), enamel); arm.castShadow = true; scope.add(arm);
  add(new THREE.BoxGeometry(0.15, 0.014, 0.13), enamel, 0, 0.16, 0.02);                      // stage
  add(new THREE.BoxGeometry(0.05, 0.004, 0.025), chrome, 0.0, 0.169, 0.03);                  // the sample on the stage
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.025, 24), chrome, 0, 0.27, 0.01);             // nosepiece
  for (let i = 0; i < 3; i++) { const a = i * 2.09; add(new THREE.CylinderGeometry(0.008, 0.011, 0.05, 16), chrome, Math.cos(a) * 0.017, 0.235, 0.01 + Math.sin(a) * 0.017, Math.sin(a) * 0.3, 0, -Math.cos(a) * 0.3); }
  add(new THREE.CylinderGeometry(0.02, 0.022, 0.16, 20), enamel, 0, 0.34, 0.03, -0.45, 0, 0);  // body tube
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.011, 0.011, 0.07, 16), chrome, s * 0.018, 0.43, 0.075, -0.6, 0, s * 0.12);
  for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.03, 0.03, 0.016, 24), chrome, s * 0.035, 0.12, -0.08, 0, 0, Math.PI / 2);
  // the CRT monitor (beige plastic) with the micrograph on its screen, and a keyboard
  const beige = new THREE.MeshStandardMaterial({ color: 0xCFC6B0, roughness: 0.6 });
  const crt = new THREE.Group(); crt.position.set(-0.95, 0.9, -0.32); crt.rotation.y = 0.35; group.add(crt);
  const cb = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.34, 0.36), beige); cb.position.set(0, 0.22, -0.02); cb.castShadow = true; crt.add(cb);
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.04), beige); bezel.position.set(0, 0.22, 0.17); crt.add(bezel);
  const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 24), beige); stand.position.y = 0.025; crt.add(stand);
  const SU = { uT: { value: 0 }, uOn: { value: 1 } };
  const screenMat = new THREE.ShaderMaterial({ uniforms: SU,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uT, uOn;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main(){
        vec2 p = vUv * vec2(4.2, 3.4);
        float b = p.y * 2.6 + 0.35 * sin(p.x * 2.1) + 0.2 * sin(p.x * 5.3 + p.y);
        float band = smoothstep(0.32, 0.0, abs(fract(b) - 0.5) - 0.16);
        vec2 g = floor(p * 26.); float dotp = step(0.55, h(g)) * smoothstep(0.42, 0.2, length(fract(p * 26.) - 0.5));
        float v = 0.12 + 0.75 * dotp * (0.25 + 0.75 * band) + 0.12 * band;
        vec3 c = vec3(v) * vec3(0.85, 0.95, 1.0);
        c *= 0.85 + 0.15 * sin(vUv.y * 900.);                         // scanlines
        vec2 q = vUv - 0.5; c *= 1. - 1.6 * dot(q * q, q * q) * 8.;    // dim corners
        c += vec3(0.04, 0.06, 0.05);
        gl_FragColor = vec4(c * 1.6 * uOn, 1.);
      }` });
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.33, 0.26), screenMat); scr.position.set(0, 0.225, 0.192); crt.add(scr);
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.15), beige); kb.position.set(-0.7, 0.915, 0.0); kb.rotation.y = 0.25; kb.castShadow = true; group.add(kb);
  const keys = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.01, 0.12), new THREE.MeshStandardMaterial({ color: 0xB9B09A, roughness: 0.7 })); keys.position.set(-0.7, 0.93, 0.0); keys.rotation.y = 0.25; group.add(keys);
  // a ring binder and a few polished sample pucks
  const binder = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.05, 0.3), new THREE.MeshStandardMaterial({ color: 0x24406A, roughness: 0.6 })); binder.position.set(-1.2, 0.925, 0.0); binder.rotation.y = -0.2; binder.castShadow = true; group.add(binder);
  const puckM = new THREE.MeshPhysicalMaterial({ color: 0x1A1A1A, roughness: 0.4 });
  const faceM = new THREE.MeshPhysicalMaterial({ color: 0xC8CCD0, metalness: 1, roughness: 0.08 });
  for (let i = 0; i < 3; i++) { const g = new THREE.Group(); const pk = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.02, 24), [puckM, faceM, puckM]); pk.castShadow = true; g.add(pk); g.position.set(-0.05 + i * 0.045, 0.91, 0.05 + (i % 2) * 0.03); group.add(g); }
  // the fluorescent tube overhead (a visible fixture + its light)
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.5, 3.6) })); tube.rotation.z = Math.PI / 2; tube.position.set(-0.6, 2.1, -0.1); group.add(tube);
  const cool = new THREE.SpotLight(0xD8F0FF, 14, 6, 0.75, 0.7, 1.4); cool.position.set(-0.7, 2.05, 0.2); cool.target.position.set(-0.6, 0.9, -0.2); cool.castShadow = true; cool.shadow.mapSize.set(1024, 1024); cool.shadow.bias = -0.0004; group.add(cool, cool.target);
  // ---- the smith's side
  const stump = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.24, 0.4, 28), wood({ dark: 0x24160C, light: 0x4A3220, scale: 3, varnish: 0 })); stump.position.set(0.95, 0.2, -0.05); stump.castShadow = true; stump.receiveShadow = true; group.add(stump);
  const steel = forgedSteel({});
  const anvil = new THREE.Group(); anvil.position.set(0.95, 0.4, -0.05); anvil.rotation.y = -0.35; group.add(anvil);
  anvil.add(buildAnvil(steel));
  const iron = hotIron(); iron.U.uHeat.value = 0.6;
  const bar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.012, 0.034), iron.mat); bar.position.set(-0.03, 0.226, 0.0); bar.castShadow = true; anvil.add(bar);
  const hammer = new THREE.Group(); hammer.position.set(1.22, 0.0, 0.16); hammer.rotation.set(0, 0.4, 0.2); group.add(hammer);
  const hh = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.12), steel); hh.position.y = 0.44; hh.castShadow = true; hammer.add(hh);
  const hd = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.015, 0.42, 12), wood({ dark: 0x3A2414, light: 0x7A5434, scale: 6, varnish: 0.1 })); hd.position.y = 0.21; hd.castShadow = true; hammer.add(hd);
  const glow = new THREE.PointLight(0xFF7A30, 7, 4, 1.5); glow.position.set(1.7, 0.7, 0.4); glow.castShadow = true; glow.shadow.mapSize.set(1024, 1024); group.add(glow);
  const barGlow = new THREE.PointLight(0xFF8A3A, 0.8, 1.2, 2); barGlow.position.set(0.95, 0.75, 0.0); group.add(barGlow);
  const amb = new THREE.HemisphereLight(0x405060, 0x1A1008, 0.35); group.add(amb);
  return { group, scope, crt, SU, anvil, iron, bar, glow, barGlow, cool, amb };
}

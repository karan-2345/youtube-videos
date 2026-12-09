// scenes/3d/lib/tower.js -- a tall glass skyscraper in the Burj Khalifa manner (a Y-shaped plan of three wings that
// step back in a spiral, a central core and a spire), modelled in real metres (828 m) and scaled to `height`.
import * as THREE from 'three';
import { NOISE } from './common.js';

const C = (h) => new THREE.Color(h);

export function buildTower(height = 2.44) {
  const REAL = 828, parts = [];
  const add = (g) => { g.deleteAttribute('uv'); parts.push(g); };
  const WING_W = 27, TIER = 26;
  // three wings, stepping back one after the other as they rise
  for (let k = 0; k < 3; k++) {
    const a = k / 3 * Math.PI * 2 + Math.PI / 2;
    for (let y = 0; y < 600; y += TIER) {
      const u = (y + k * TIER / 3) / 600;
      const L = 62 * Math.pow(Math.max(0, 1 - u), 0.85) + 4;
      if (L < 6) continue;
      const g = new THREE.BoxGeometry(L, TIER, WING_W);
      g.translate(L / 2, y + TIER / 2, 0);
      const cap = new THREE.CylinderGeometry(WING_W / 2, WING_W / 2, TIER, 16);
      cap.translate(L, y + TIER / 2, 0);
      for (const gg of [g, cap]) { gg.rotateY(a); add(gg.toNonIndexed()); }
    }
  }
  // core, top drum and spire
  const core = new THREE.CylinderGeometry(16, 22, 640, 12); core.translate(0, 320, 0); add(core.toNonIndexed());
  const drum = new THREE.CylinderGeometry(9, 15, 80, 12); drum.translate(0, 660, 0); add(drum.toNonIndexed());
  const spire = new THREE.CylinderGeometry(0.8, 8, 130, 10); spire.translate(0, 763, 0); add(spire.toNonIndexed());
  // merge
  let n = 0; for (const g of parts) n += g.attributes.position.count;
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3);
  let o = 0; for (const g of parts) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); o += g.attributes.position.count; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  const s = height / REAL;
  geo.scale(s, s, s);
  const U = { uS: { value: s }, uGlow: { value: 0.0 } };
  const mat = new THREE.MeshPhysicalMaterial({ color: C('#7E9CBC'), metalness: 0.9, roughness: 0.12, envMapIntensity: 1.3, clearcoat: 0.5 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n uniform float uS, uGlow; varying vec3 vO; float win;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 r = vO / uS;                                  // real metres
        float floorL = smoothstep(0.12, 0.0, abs(fract(r.y / 3.9) - 0.5) - 0.38);
        float fin = smoothstep(0.1, 0.0, abs(fract((r.x + r.z) / 1.6) - 0.5) - 0.42);
        win = h21(floor(vec2(r.y / 3.9, (r.x + r.z) / 1.6)));
        diffuseColor.rgb *= 0.75 + 0.35 * win;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.88, 0.9), max(floorL, fin) * 0.6);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(1.0, 0.78, 0.48) * step(0.72, win) * uGlow;');
  };
  mat.customProgramCacheKey = () => 'tower';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  return { mesh, mat, U, height };
}

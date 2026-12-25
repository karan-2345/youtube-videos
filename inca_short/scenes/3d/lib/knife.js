// scenes/3d/lib/knife.js -- a slim steel kitchen blade with a riveted walnut handle; it lies along +x (tip at x = 0, handle toward +x), its cutting edge
// down (-y), thin in z. uBend bows it sideways, as it does when the tip is stopped and the hand keeps pushing.
import * as THREE from 'three';
import { patch } from './common.js';
export function buildKnife() {
  const g = new THREE.Group(), U = { uBend: { value: 0 }, uLen: { value: 0.16 } }, L = 0.16, H = 0.026, T = 0.0011;
  const nx = 90, ny = 14, P = [], ix = []; const topY = (x) => H * 0.5 * Math.min(1, 0.10 + 1.5 * Math.pow(x / L, 0.55)), botY = (x) => -H * 0.5 * Math.min(1, 0.06 + 1.6 * Math.pow(x / L, 0.62));
  for (const s of [1, -1]) for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) { const x = L * (i / nx) ** 1.25, v = j / ny, y = botY(x) + (topY(x) - botY(x)) * v; const th = T * Math.min(1, v * 1.35 + 0.03) * Math.min(1, 0.25 + x / 0.02); P.push(x, y, s * th * 0.5); }
  const row = ny + 1, off = (nx + 1) * row; for (let s = 0; s < 2; s++) for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = s * off + i * row + j, b = a + 1, c = a + row, d = c + 1; if (!s) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); }
  for (let i = 0; i < nx; i++) { const a = i * row + ny, b = a + row; ix.push(a, b, a + off, b, b + off, a + off); }                       // the spine
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bg.setIndex(ix); bg.computeVertexNormals();
  const bend = { '#include <begin_vertex>': '#include <begin_vertex>\n vL = position; { float s = clamp(position.x / uLen, 0., 1.); transformed.z += uBend * sin(s * 3.14159) * (1. - .25 * s); }', '#include <beginnormal_vertex>': '#include <beginnormal_vertex>\n { float s = clamp(position.x / uLen, 0., 1.); float d = uBend * 3.14159 / uLen * cos(s * 3.14159); objectNormal = normalize(vec3(objectNormal.x - d * objectNormal.z, objectNormal.y, objectNormal.z)); }' };
  const steel = patch(new THREE.MeshStandardMaterial({ color: '#C9C4BC', metalness: 1, roughness: 0.26, side: THREE.DoubleSide }), { uniforms: U, vHead: 'uniform float uBend, uLen; varying vec3 vL;', vert: bend, fHead: 'varying vec3 vL;',
    frag: { '#include <roughnessmap_fragment>': `float br = vnoise(vec2(vL.x * 160., vL.y * 14000.)), sc = vnoise(vec2(vL.x * 900. + vL.y * 5000., vL.y * 700.)); float roughnessFactor = roughness + .16 * br + .10 * smoothstep(.75, .95, sc); float bev = smoothstep(-.0052, -.0056, vL.y + (.013 - .013) ); roughnessFactor = mix(roughnessFactor, .16, bev); diffuseColor.rgb *= .82 + .2 * br;`,
      // no environment map here: a soft window and a dark floor for the steel to reflect
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
 { vec3 rr = reflect(-normalize(vViewPosition), normal); float b = smoothstep(-.35, .75, rr.y + .35 * rr.x), st = smoothstep(.10, .0, abs(rr.y - .22)); totalEmissiveRadiance += (mix(vec3(.11, .095, .08), vec3(.60, .58, .54), b) + .35 * st) * (.72 + .4 * vnoise(vec2(vL.x * 90., vL.y * 9000.))); }` } });
  const blade = new THREE.Mesh(bg, steel); blade.castShadow = true; blade.receiveShadow = true;
  const wood = patch(new THREE.MeshStandardMaterial({ color: '#3E2616', roughness: 0.55 }), { vHead: 'varying vec3 vL;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vL = position;' }, fHead: 'varying vec3 vL;', frag: { '#include <color_fragment>': '#include <color_fragment>\n { float g = vnoise(vec2(vL.x * 60., vL.y * 900. + 3. * vnoise(vL.xy * 90.))); diffuseColor.rgb *= .6 + .75 * g; diffuseColor.rgb *= .9 + .2 * vnoise(vL.xz * 4000.); }' } });
  const hs = new THREE.Shape(); hs.moveTo(0, -0.012); hs.bezierCurveTo(0.02, -0.0165, 0.05, -0.010, 0.075, -0.013); hs.bezierCurveTo(0.10, -0.018, 0.115, -0.016, 0.116, -0.004); hs.bezierCurveTo(0.117, 0.010, 0.10, 0.013, 0.08, 0.0125); hs.bezierCurveTo(0.05, 0.0125, 0.02, 0.0125, 0, 0.0125); hs.lineTo(0, -0.012);
  const hg = new THREE.ExtrudeGeometry(hs, { depth: 0.010, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 5, curveSegments: 20 }); hg.translate(L, 0, -0.005); const handle = new THREE.Mesh(hg, wood); handle.castShadow = true;
  const bol = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.028, 0.013), new THREE.MeshStandardMaterial({ color: '#B8AE9E', metalness: 1, roughness: 0.3 })); bol.position.set(L - 0.004, 0, 0); g.add(blade, handle, bol);
  for (const x of [0.03, 0.06, 0.09]) { const rv = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 0.0192, 20), new THREE.MeshStandardMaterial({ color: '#C8A878', metalness: 1, roughness: 0.3 })); rv.rotation.x = Math.PI / 2; rv.position.set(L + x, 0, 0); g.add(rv); }
  return { group: g, U, steel };
}

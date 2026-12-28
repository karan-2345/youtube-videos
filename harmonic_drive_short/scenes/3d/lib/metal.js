// Turned finish adapted from Magnetic Gears. The cup adds a moving radial displacement in its local frame.
import * as THREE from 'three';
import { NOISE } from './common.js';

let id = 0;
const HEAD = `varying vec3 vOP, vON, vG; varying vec4 vFx;`;
/** kind: 'turn' (grooves run round z), 'brush' (grooves along x), '' (none) */
export function metal(o, { tex, k = 1.4, rough = .12, bump = .02, dirt = .06, kind = '', rings = 0, fx = false, uniforms = {}, vHead = '', vert = '', fHead = '', col = '', emit = '', nrm = '' } = {}) {
  const an = kind && (o.anisotropy ?? .72), m = an ? new THREE.MeshPhysicalMaterial({ metalness: 1, ...o, anisotropy: an }) : (o.clearcoat ? new THREE.MeshPhysicalMaterial(o) : new THREE.MeshStandardMaterial(o));
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { tG: { value: tex } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\n${fx ? 'attribute vec4 aFx;' : ''}\n${vHead}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + (uniforms.uBend ? 'objectNormal=flexN(position,normal);' : ''))
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vOP = position; vON = normal; vFx = ${fx ? 'aFx' : 'vec4(0., 0., 0., 1.)'};\n { vec3 g = ${kind === 'brush' ? 'vec3(1., .0001, 0.)' : 'cross(vec3(0., 0., 1.), position + vec3(1e-5, 2e-5, 0.))'};\n #ifdef USE_INSTANCING\n g = mat3(instanceMatrix) * g;\n #endif\n vG = normalMatrix * g; }\n ${vert}`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${HEAD}\n uniform sampler2D tG; vec4 gT;
      vec4 tri(vec3 p){ vec3 w = pow(abs(normalize(vON)), vec3(4.)); w /= w.x + w.y + w.z; return texture2D(tG, p.yz) * w.x + texture2D(tG, p.xz) * w.y + texture2D(tG, p.xy) * w.z; }\n${fHead}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n gT = tri(vOP * ${k.toFixed(3)}); diffuseColor.rgb *= (1. + (gT.r - .5) * ${(dirt * 2).toFixed(3)}) * vFx.w;\n ${col}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (gT.g * .6 + gT.b * .4 - .5) * ${(rough * 2).toFixed(3)}, .05, 1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${bump ? `{ float h = gT.b * .6 + gT.a * .4; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g * ${(bump * .06).toFixed(5)}); }` : ''}
        ${rings ? `{ float r = length(vOP.xy), fw = length(vec2(dFdx(r), dFdy(r))); float w = (1. - smoothstep(.0010, .0045, fw)) * step(.9, abs(vON.z)); vec3 rd = normalize(cross(vG, normal) + vec3(1e-6)); normal = normalize(normal + rd * w * ${rings.toFixed(3)} * (vnoise(vec2(r * 420., 3.)) + .5 * vnoise(vec2(r * 1100., 7.)) - .75)); }` : ''}\n ${nrm}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += vFx.rgb;\n ${emit}`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(1.1);');
    if (an) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n { vec3 gd = normalize(vG); material.anisotropyB = gd; material.anisotropyT = normalize(cross(gd, normal) + vec3(1e-5)); }');
    sh.fragmentShader = f;
  };
  const key = 'metal' + (++id); m.customProgramCacheKey = () => key; return m;
}

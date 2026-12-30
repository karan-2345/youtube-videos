// scenes/3d/lib/materials.js -- the house materials (kit/look, from the magnetic gears film): real things in their own quiet tones, matte to satin.
// Steel has a broad soft highlight that follows the tool marks, never a mirror; nothing is lacquered. `signal` is for the one or two parts whose colour
// means something. calm(set) keeps any other material to the same rule.
import * as THREE from 'three';
import { NOISE } from './common.js';

let id = 0;
const HEAD = `varying vec3 vOP, vON, vG; varying vec4 vFx;`;
/** kind: 'turn' (grooves run round the axis: 'y' or 'z'), 'brush' (grooves along x), '' (none); ext: GLSL that may change diffuseColor, roughnessFactor and metalnessFactor; hgt: the height h of the bump */
export function metal(o, { tex, k = 1.4, rough = .12, bump = .02, dirt = .06, kind = '', rings = 0, low = .26, fx = false, uniforms = {}, vHead = '', vert = '', fHead = '', col = '', emit = '', nrm = '', ext = '', hgt = '', axis = 'z' } = {}) {
  const an = kind && (o.anisotropy ?? .72), m = an ? new THREE.MeshPhysicalMaterial({ metalness: 1, ...o, anisotropy: an }) : (o.clearcoat ? new THREE.MeshPhysicalMaterial(o) : new THREE.MeshStandardMaterial(o));
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, { tG: { value: tex } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\n${fx ? 'attribute vec4 aFx;' : ''}\n${vHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vOP = position; vON = normal; vFx = ${fx ? 'aFx' : 'vec4(0., 0., 0., 1.)'};\n { vec3 g = ${kind === 'brush' ? 'vec3(1., .0001, 0.)' : `cross(vec3(${axis === 'y' ? '0., 1., 0.' : '0., 0., 1.'}), position + vec3(1e-5, 2e-5, 3e-5))`};\n #ifdef USE_INSTANCING\n g = mat3(instanceMatrix) * g;\n #endif\n vG = normalMatrix * g; }\n ${vert}`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${HEAD}\n uniform sampler2D tG; vec4 gT;
      vec4 tri(vec3 p){ vec3 w = pow(abs(normalize(vON)), vec3(4.)); w /= w.x + w.y + w.z; return texture2D(tG, p.yz) * w.x + texture2D(tG, p.xz) * w.y + texture2D(tG, p.xy) * w.z; }\n${fHead}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n gT = tri(vOP * ${k.toFixed(3)}); diffuseColor.rgb *= (1. + (gT.r - .5) * ${(dirt * 2).toFixed(3)}) * vFx.w;\n ${col}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (gT.g * .6 + gT.b * .4 - .5) * ${(rough * 2).toFixed(3)}, ${low.toFixed(2)}, 1.);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n ${ext}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${bump ? `{ float h = gT.b * .6 + gT.a * .4; ${hgt} vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g * ${(bump * .06).toFixed(5)}); }` : ''}
        ${rings ? `{ float r = length(vOP.${axis === 'y' ? 'xz' : 'xy'}), fw = length(vec2(dFdx(r), dFdy(r))); float w = smoothstep(.0045, .0010, fw) * step(.9, abs(vON.${axis})); vec3 rd = normalize(cross(vG, normal)); normal = normalize(normal + rd * w * ${rings.toFixed(3)} * (vnoise(vec2(r * 420., 3.)) + .5 * vnoise(vec2(r * 1100., 7.)) - .75)); }` : ''}\n ${nrm}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += vFx.rgb;\n ${emit}`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(1.1);');
    if (an) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n { vec3 gd = normalize(vG); material.anisotropyB = gd; material.anisotropyT = normalize(cross(gd, normal) + vec3(1e-5)); }');
    sh.fragmentShader = f;
  };
  const key = 'metal' + (++id); m.customProgramCacheKey = () => key; return m;
}

/** the set: G is grainTex() from studio.js */
export function buildMats(G) {
  const T = { tex: G }, paint = (color, o = {}, x = {}) => metal({ color, metalness: 0, roughness: .62, envMapIntensity: .7, ...o }, { ...T, k: 1.2, rough: .08, bump: 0, dirt: .06, low: .5, ...x });
  return { G,
    turned: metal({ color: '#b4b9bd', roughness: .36 }, { ...T, k: 3, kind: 'turn', rings: .08, rough: .018, dirt: .012, bump: 0 }), turnedDark: metal({ color: '#4c5257', roughness: .42 }, { ...T, k: 3, kind: 'turn', rings: .08, rough: .02, dirt: .02, bump: 0 }),
    brushed: metal({ color: '#aeb3b7', roughness: .38 }, { ...T, kind: 'brush', k: 2.4, rough: .02, dirt: .02, bump: 0 }), shaft: metal({ color: '#c4c8ca', roughness: .30, anisotropy: .6 }, { ...T, kind: 'turn', dirt: .02, rough: .04, bump: 0 }),
    cast: metal({ color: '#23272a', metalness: .35, roughness: .62 }, { ...T, k: 5, rough: .10, bump: .012, dirt: .10 }), plate: metal({ color: '#2a2f33', metalness: .5, roughness: .52 }, { ...T, k: .9, rough: .05, bump: 0, dirt: .06 }),
    screw: metal({ color: '#8d9296', roughness: .40 }, { ...T, k: 3 }), brass: metal({ color: '#b9a88a', roughness: .42 }, { ...T, kind: 'turn', dirt: .04, rough: .03, bump: 0 }), copper: metal({ color: '#b58a72', roughness: .44 }, { ...T, k: 3, dirt: .06, rough: .04, bump: 0 }),
    rubber: paint('#17191b', { roughness: .86 }), plaster: paint('#cfcbc3', { roughness: .92 }, { bump: .01, k: 3 }), dark: new THREE.MeshStandardMaterial({ color: '#08090a', roughness: .85 }),
    /** satin enamel for a part whose colour means something: signal(data.palette.accent) */
    signal: (color) => paint(color, { metalness: .15, roughness: .52, envMapIntensity: .6 }, { low: .42 }), paint };
}

/** run over every set before its first frame: no lacquer, no mirrors. A thing that really is wet or glass says so itself: material.userData.wet = true */
export function calm(root, { metalLow = .30, low = .50 } = {}) {
  root.traverse((o) => { for (const m of [o.material].flat()) { if (!m || m.userData.wet || m.roughness === undefined) continue; if (m.clearcoat) m.clearcoat = 0; m.roughness = Math.max(m.roughness, m.metalness > .5 ? metalLow : low); if (m.sheen) m.sheen = Math.min(m.sheen, .3); } });
  return root;
}

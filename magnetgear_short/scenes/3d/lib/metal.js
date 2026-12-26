// scenes/3d/lib/metal.js -- the film's materials: turned and brushed steel whose highlights stretch across the tool marks,
// enamelled magnets with their pole letter, dark castings. Instanced parts carry aFx = (glow r, g, b, brightness).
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
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n vOP = position; vON = normal; vFx = ${fx ? 'aFx' : 'vec4(0., 0., 0., 1.)'};\n { vec3 g = ${kind === 'brush' ? 'vec3(1., .0001, 0.)' : 'cross(vec3(0., 0., 1.), position + vec3(1e-5, 2e-5, 0.))'};\n #ifdef USE_INSTANCING\n g = mat3(instanceMatrix) * g;\n #endif\n vG = normalMatrix * g; }\n ${vert}`);
    let f = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${HEAD}\n uniform sampler2D tG; vec4 gT;
      vec4 tri(vec3 p){ vec3 w = pow(abs(normalize(vON)), vec3(4.)); w /= w.x + w.y + w.z; return texture2D(tG, p.yz) * w.x + texture2D(tG, p.xz) * w.y + texture2D(tG, p.xy) * w.z; }\n${fHead}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n gT = tri(vOP * ${k.toFixed(3)}); diffuseColor.rgb *= (1. + (gT.r - .5) * ${(dirt * 2).toFixed(3)}) * vFx.w;\n ${col}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + (gT.g * .6 + gT.b * .4 - .5) * ${(rough * 2).toFixed(3)}, .05, 1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        ${bump ? `{ float h = gT.b * .6 + gT.a * .4; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g * ${(bump * .06).toFixed(5)}); }` : ''}
        ${rings ? `{ float r = length(vOP.xy), fw = length(vec2(dFdx(r), dFdy(r))); float w = smoothstep(.0045, .0010, fw) * step(.9, abs(vON.z)); vec3 rd = normalize(cross(vG, normal)); normal = normalize(normal + rd * w * ${rings.toFixed(3)} * (vnoise(vec2(r * 420., 3.)) + .5 * vnoise(vec2(r * 1100., 7.)) - .75)); }` : ''}\n ${nrm}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n totalEmissiveRadiance += vFx.rgb;\n ${emit}`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(1.1);');
    if (an) f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n { vec3 gd = normalize(vG); material.anisotropyB = gd; material.anisotropyT = normalize(cross(gd, normal) + vec3(1e-5)); }');
    sh.fragmentShader = f;
  };
  const key = 'metal' + (++id); m.customProgramCacheKey = () => key; return m;
}

/** "N" and "S" cut into the front faces of the magnets: one small texture, sampled in the tile's own frame */
export function letterTex() { const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#fff'; x.font = '700 236px Gelasio, Georgia, serif'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillText('N', 128, 208); x.fillText('S', 384, 208); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }

export function buildMats(G, letters) {
  const T = { tex: G };
  // a magnet: hard enamel over metal; vertex colour (instance colour) says which pole faces the gap, uLet where the letter sits
  const magnet = (rm, size) => metal({ color: '#ffffff', metalness: .30, roughness: .34, clearcoat: .35, clearcoatRoughness: .22, envMapIntensity: .6 }, { ...T, k: 1.1, rough: .08, bump: 0, dirt: .05, fx: true, uniforms: { tL: { value: letters } }, fHead: 'uniform sampler2D tL; float gL;',
    vHead: 'varying float vPole;', vert: `vPole = instanceColor.r > instanceColor.b ? 0. : 1.;`,
    col: size ? `{ vec2 q = vec2(.5 - vOP.y / ${size.toFixed(4)}, .5 + (vOP.x - ${rm.toFixed(4)}) / ${size.toFixed(4)}); gL = 0.; if (vON.z > .9 && q.x > .02 && q.x < .98 && q.y > .02 && q.y < .98) gL = texture2D(tL, vec2((q.x + vPole) * .5, q.y)).r; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93) * vFx.w, gL); }` : 'gL = 0.;', emit: 'totalEmissiveRadiance += vec3(.06) * gL * vFx.w;' });
  const mag = (rm, s) => { const m = magnet(rm, s), f0 = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { f0(sh, r); sh.fragmentShader = sh.fragmentShader.replace('varying vec4 vFx;', 'varying vec4 vFx; varying float vPole;'); }; return m; };
  return { G,
    turned: metal({ color: '#b9bdc0', roughness: .29 }, { ...T, kind: 'turn', rings: .09, rough: .035, dirt: .015, bump: 0 }), turnedDark: metal({ color: '#4c5257', roughness: .35 }, { ...T, kind: 'turn', rings: .09, rough: .04, dirt: .03, bump: 0 }),
    brushed: metal({ color: '#b4b9bd', roughness: .32 }, { ...T, kind: 'brush', k: 1.1, rough: .04, dirt: .02, bump: 0 }), shaft: metal({ color: '#d3d6d8', roughness: .20, anisotropy: .6 }, { ...T, kind: 'turn', dirt: .01, rough: .04, bump: 0 }),
    plate: metal({ color: '#2a2f33', metalness: .55, roughness: .42 }, { ...T, k: .9, rough: .05, bump: 0, dirt: .05 }), cast: metal({ color: '#1d2124', metalness: .35, roughness: .50 }, { ...T, k: 5, rough: .10, bump: .012, dirt: .08 }),
    screw: metal({ color: '#9aa0a4', metalness: 1, roughness: .27 }, { ...T, k: 3 }), bronze: metal({ color: '#b98a5c', roughness: .27 }, { ...T, kind: 'turn', dirt: .05 }), dark: new THREE.MeshStandardMaterial({ color: '#08090a', roughness: .8 }),
    piece: metal({ color: '#d5d9dc', metalness: 1, roughness: .30 }, { ...T, k: 2.2, rough: .05, bump: 0, dirt: .02, fx: true, nrm: `{ float fw = abs(dFdx(vOP.z)) + abs(dFdy(vOP.z)); float w = (1. - step(.9, abs(vON.z))) * smoothstep(.0062, .0022, fw); normal = normalize(normal + vec3(0., .16, .0) * w * sin(vOP.z * 420.)); }` }),
    crimson: metal({ color: '#9c0d19', metalness: .15, roughness: .28, clearcoat: .6, clearcoatRoughness: .18 }, { ...T, k: 1.2, rough: .10, bump: 0 }), magnet: mag };
}
export const RED = new THREE.Color('#a10a17'), BLUE = new THREE.Color('#0b3a78');

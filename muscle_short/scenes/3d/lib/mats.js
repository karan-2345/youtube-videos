// scenes/3d/lib/mats.js -- the film's materials: the house set (materials.js) and what this film adds, all matte to satin. Crimson is the rubber that pulls, blue the
// thread we follow; nothing else has a colour of its own.
import * as THREE from 'three';
import { buildMats, metal } from './materials.js';

export function filmMats(G, P) {
  const m = buildMats(G), T = { tex: G }, paint = m.paint;
  m.turned.roughness = .47; m.turnedDark.roughness = .50; m.shaft.roughness = .40; for (const q of [m.turned, m.turnedDark, m.shaft, m.brushed]) q.envMapIntensity = .78;
  return Object.assign(m, {
    ferrule: metal({ color: '#90969a', roughness: .38 }, { ...T, k: 2.6, rough: .05, dirt: .05, bump: 0 }), nut: metal({ color: '#8f9498', roughness: .42 }, { ...T, k: 3, dirt: .05, rough: .05, bump: 0 }),
    alu: metal({ color: '#9aa0a3', roughness: .40, anisotropy: .55 }, { ...T, k: 2.0, kind: 'brush', rough: .05, dirt: .04, bump: 0, ext: 'if (abs(vON.z) < .85) roughnessFactor = .74;' /* the walls of drilled holes: no mirror dots */ }), aluDark: metal({ color: '#4b5054', roughness: .50, metalness: .8 }, { ...T, k: 1.6, rough: .06, dirt: .05, bump: 0 }),
    castIron: metal({ color: '#7b8082', metalness: .55, roughness: .64 }, { ...T, k: 2.6, rough: .12, bump: .012, dirt: .16 }), castAlu: metal({ color: '#a3a6a7', metalness: .85, roughness: .56 }, { ...T, k: 2.4, rough: .12, bump: .008, dirt: .12 }),
    coverGrey: paint('#4a5054', { roughness: .55, metalness: .25 }, { k: 3, bump: .006, rough: .1 }), black: paint('#2a2d30', { roughness: .66 }, { k: 2, rough: .08 }), rust: metal({ color: '#6b5f57', metalness: .5, roughness: .74 }, { ...T, k: 2.2, rough: .14, bump: .012, dirt: .22 }),
    frame: paint('#343b3e', { roughness: .62, metalness: .2 }, { k: .5, dirt: .10 }), grey: paint('#787c7c', { roughness: .68 }, { k: .6 }), white: paint('#c9c6bd', { roughness: .62 }, { k: .8, dirt: .05 }),
    oak: metal({ color: '#8a7459', metalness: 0, roughness: .72 }, { ...T, k: .7, rough: .08, bump: 0, dirt: .10, col: '{ vec2 q = vec2(vOP.x * .05, (abs(vON.y) > .5 ? vOP.z : vOP.y) * 1.3); float a = texture2D(tG, q).r, b = texture2D(tG, q * vec2(2.3, 5.1)).b; diffuseColor.rgb *= .70 + .38 * a + .22 * b; }' }),
    bone: paint('#cfc6b0', { roughness: .66 }, { k: 2.2, dirt: .10, rough: .08 }), crimson: paint(P.accent, { roughness: .58 }, { low: .46 }), blue: paint(P.accent2, { roughness: .58 }, { low: .46 }),
    rubberRed: paint('#8d1420', { roughness: .58 }, { low: .46 }), turnedFlat: metal({ color: '#868c90', roughness: .44 }, { ...T, k: 2, rough: .05, dirt: .05, bump: 0 }),
    ink: new THREE.MeshStandardMaterial({ color: '#15171a', roughness: .8 }), arrow: new THREE.MeshBasicMaterial({ color: '#f4f2ec' }),
  });
}

/** clear plastic (hose, tube): its edges are what you see */
export function clearMat({ tint = '#dfe8ea', edge = .55, a = .10 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: .30, metalness: 0, transparent: true, depthWrite: true, envMapIntensity: 1.1 }); m.userData.wet = true;
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `{ float nv = abs(dot(normalize(normal), normalize(vViewPosition))); diffuseColor.a = mix(${a.toFixed(3)}, ${edge.toFixed(3)}, pow(1. - nv, 2.2)) + .30 * smoothstep(.5, 1.6, max(outgoingLight.r, outgoingLight.b)); }\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'clear' + tint + edge + a; return m;
}

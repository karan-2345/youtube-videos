// scenes/3d/lib/lamplight.js -- lamp light for everything that moves underground (people, animals, doors, props).
//
// The rock carries its light baked per vertex; moving things can't, so their (standard) materials are patched: below the
// ground the sun, the sky and the environment are swapped for the 12 nearest light slots (oil lamps of the floors that are
// lit, the oven fire, a lantern, torches) chosen on the CPU every frame, with the same fall-off as the bake.
import * as THREE from 'three';
import { patch } from './common.js';

export const NL = 12;
export const LAMP_COL = new THREE.Color(1.0, 0.56, 0.24).multiplyScalar(1.35);

export function lampUniforms() {
  return {
    uLP: { value: Array.from({ length: NL }, () => new THREE.Vector4(0, -999, 0, 0)) },   // xyz, radius (0 = off)
    uLC: { value: Array.from({ length: NL }, () => new THREE.Color(0, 0, 0)) },            // colour x power
    uUFill: { value: new THREE.Color(0.05, 0.062, 0.085) },
    uSurfY: { value: -0.15 },
  };
}

const HEAD = `
  uniform vec4 uLP[${NL}]; uniform vec3 uLC[${NL}]; uniform vec3 uUFill; uniform float uSurfY;
  varying vec3 vUW;
`;
const BODY = `#include <lights_fragment_end>
  {
    float under = smoothstep(uSurfY, uSurfY - 0.45, vUW.y) * step(vUW.z, 1.2);
    if (under > 0.001) {
      vec3 irr = vec3(0.), spc = vec3(0.);
      vec3 Vv = normalize(vViewPosition);
      for (int i = 0; i < ${NL}; i++) {
        vec4 lp = uLP[i]; if (lp.w <= 0.) continue;
        vec3 d = lp.xyz - vUW; float d2 = dot(d, d); if (d2 > lp.w * lp.w) continue;
        vec3 lv = normalize((viewMatrix * vec4(d, 0.)).xyz);
        float ndl = dot(normal, lv);
        float wrap = max(0., (ndl + 0.35) / 1.35);
        float win = 1. - d2 / (lp.w * lp.w); win *= win;
        vec3 c = uLC[i] * win / (d2 + 0.35);
        irr += c * wrap;
        vec3 hv = normalize(lv + Vv);
        spc += c * max(ndl, 0.) * pow(max(dot(normal, hv), 0.), 18.) * 0.3 * (1. - 0.75 * roughnessFactor);
      }
      vec3 dif = material.diffuseColor;
      reflectedLight.directDiffuse = mix(reflectedLight.directDiffuse, irr * dif, under);
      reflectedLight.directSpecular = mix(reflectedLight.directSpecular, spc, under);
      reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, uUFill * dif * 0.85, under);
      reflectedLight.indirectSpecular *= 1. - under;
    }
  }`;

/** Patch a MeshStandardMaterial (instanced or not) to take lamp light underground. Pass extra patch parts to merge. */
export function underLit(mat, U, extra = {}) {
  const vert = { ...(extra.vert || {}) };
  const wp = `{ vec4 uw = vec4(transformed, 1.);
    #ifdef USE_INSTANCING
      uw = instanceMatrix * uw;
    #endif
    vUW = (modelMatrix * uw).xyz; }`;
  vert['#include <worldpos_vertex>'] = (vert['#include <worldpos_vertex>'] || '#include <worldpos_vertex>') + '\n' + wp;
  const frag = { ...(extra.frag || {}) };
  frag['#include <lights_fragment_end>'] = BODY;
  return patch(mat, {
    uniforms: { ...U, ...(extra.uniforms || {}) },
    vHead: 'varying vec3 vUW;\n' + (extra.vHead || ''),
    fHead: HEAD + (extra.fHead || ''),
    vert, frag,
  });
}

/**
 * Choose the light slots for this frame: the lit lamps nearest to `focus` (and to the camera), plus any extra lights
 * (fire, lantern, torches) which always get a slot. lamps: [{x,y,z,p,lvl}], lvlOn: per-level 0..1, flick(lamp, i) -> k.
 */
export function assignLamps(U, lamps, lvlOn, focus, extra = [], flick = () => 1) {
  const cand = [];
  for (let i = 0; i < lamps.length; i++) {
    const l = lamps[i], on = lvlOn[l.lvl] ?? 0;
    if (on <= 0.01) continue;
    const dx = l.x - focus.x, dy = l.y - focus.y, dz = l.z - focus.z;
    cand.push([dx * dx + dy * dy * 1.6 + dz * dz, i, on]);
  }
  cand.sort((a, b) => a[0] - b[0]);
  const slots = [];
  for (const e of extra) if (e.p > 0) slots.push({ x: e.x, y: e.y, z: e.z, r: e.r ?? 10.5, c: e.c, p: e.p });
  for (const [, i, on] of cand) {
    if (slots.length >= NL) break;
    const l = lamps[i];
    slots.push({ x: l.x, y: l.y, z: l.z + 0.18, r: 10.5, c: LAMP_COL, p: l.p * on * flick(l, i) });
  }
  for (let k = 0; k < NL; k++) {
    const s = slots[k];
    if (!s) { U.uLP.value[k].set(0, -999, 0, 0); U.uLC.value[k].setRGB(0, 0, 0); continue; }
    U.uLP.value[k].set(s.x, s.y, s.z, s.r);
    U.uLC.value[k].copy(s.c).multiplyScalar(s.p);
  }
}

// scenes/3d/lib/bronze.js -- the materials of the machine and its crust.
//   bronzeMat({color, rough, map, uni})  polished cast bronze with hand-finish streaks and tarnish in the recesses; the
//                                        shared uniforms `uni` turn it into sea-corroded bronze (verdigris crust, brown
//                                        sediment, white lime spots) with a glowing restoration edge, and clip it by
//                                        the x-ray scan plane.
//   ghostMat(uni)                        the x-ray look: an additive Fresnel glow (warm gold in the sea, cold white on
//                                        the radiograph), clipped by the same scan plane.
//   crustMat(uni)                        the lump: concreted green-brown crust with lime and shell grit, bronze glints and
//                                        glowing cracks; dissolves away (restore) or turns to glass (scan).
// All noise is in the object's own coordinates (centimetres), so the patterns stay on a turning gear.
import * as THREE from 'three';
import { patch, NOISE } from './common.js';

export function machineUniforms() {
  return {
    uCorr: { value: 0 },            // 0 clean bronze .. 1 fully corroded
    uEdge: { value: 0 },            // brightness of the restoration front
    uScan: { value: -1e4 },         // world y of the x-ray scan plane: x-ray look above it
    uScanOn: { value: 0 },          // 0: no scan clipping; 1: normal below / x-ray above; -1 the reverse
    uGhostCol: { value: new THREE.Color('#FFC067') },
    uGhost: { value: 1 },
    uT: { value: 0 },
    uDissolve: { value: 0 },        // the crust: 0 whole .. 1 gone
    uCrack: { value: 0 },           // the crust: cracks glowing / opening
    uGlass: { value: 0 },           // the crust turned to glass (x-ray)
    uHi: { value: 0 },              // highlight (picked gear) emissive
    uScanK: { value: 300 },         // 1 / width of the scan band (world units)
    uBumpK: { value: 0.012 },
    uVanish: { value: 0 },
    uDry: { value: 0 },
    uCrackGlow: { value: 0 },       // warm light leaking from the crust's cracks (the hook)
             // the crust out of the sea: paler, chalkier, less green
          // the machine turns to dust (0 whole .. 1 gone)
    uWood: { value: 1 },            // the wooden case: 0 rotted away .. 1 whole (noise dissolve)
       // crust bump strength (world units per noise unit)
  };
}

const CORR_HEAD = `
  uniform float uCorr, uEdge, uScan, uScanOn, uT, uHi, uVanish;
  float gVan;
  varying vec3 vLP; varying vec3 vWP;
  // corrosion amount at a point: patchy, so the clean metal shows through first where the crust is thin
  float corrField(vec3 p){ return vnoise3(p * 0.55) * 0.55 + vnoise3(p * 1.9 + 7.) * 0.3 + vnoise3(p * 6.1) * 0.15; }
`;

/** Polished bronze (or brass-like reconstruction bronze). opts: color, rough, map (engraving mask: white = surface). */
export function bronzeMat(uni, { color = '#C8924F', rough = 0.3, map = null, bump = 0.05, metal = 1, streak = 1, hi = 0 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), metalness: metal, roughness: rough, clearcoat: 0.0,
    bumpMap: map || null, bumpScale: map ? bump : 0 });
  const U = Object.assign({}, uni, { uMask: { value: map }, uHasMask: { value: map ? 1 : 0 }, uStreak: { value: streak }, uHiOwn: { value: hi } });
  m.userData.U = U;
  return patch(m, {
    uniforms: U,
    vHead: 'varying vec3 vLP; varying vec3 vWP;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vLP = position; vWP = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: CORR_HEAD + 'uniform sampler2D uMask; uniform float uHasMask, uStreak, uHiOwn; float gCorr; float gEngr;',
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (uScanOn > 0.5 && vWP.y > uScan) discard;
        if (uScanOn < -0.5 && vWP.y < uScan) discard;
        gVan = 0.;
        if (uVanish > 0.) { float vn = vnoise3(vLP * 0.3 + 11.) * 0.7 + vnoise3(vLP * 1.6) * 0.3; float th = uVanish * 1.25 - 0.12;
          if (vn < th) discard; gVan = 1. - smoothstep(0., 0.04, vn - th); }`,
      '#include <color_fragment>': `#include <color_fragment>
        #ifdef USE_BUMPMAP
        gEngr = 1. - texture2D(uMask, vBumpMapUv).r;
        #else
        gEngr = 0.;
        #endif
        // hand finish: fine streaks and soft blotches; tarnish darker and browner in engraved lines
        float st = vnoise(vec2(vLP.x * 1.3 + vLP.y * 0.4, vLP.y * 22. + vLP.z * 9.)) * 0.4 + vnoise3(vLP * 0.45 + 2.) * 0.6;
        diffuseColor.rgb *= 0.86 + 0.24 * st * uStreak;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.33, 0.24, 0.16), gEngr);
        float f = corrField(vLP);
        gCorr = smoothstep(f - 0.07, f + 0.07, uCorr * 1.18 - 0.09);
        float lime = smoothstep(0.62, 0.7, vnoise3(vLP * 3.3 + 2.));
        vec3 verd = mix(vec3(0.07, 0.13, 0.09), vec3(0.2, 0.33, 0.24), vnoise3(vLP * 2.4));
        verd = mix(verd, vec3(0.13, 0.1, 0.06), smoothstep(0.45, 0.75, vnoise3(vLP * 0.9 + 3.)) * 0.75);
        verd = mix(verd, vec3(0.36, 0.36, 0.31), lime * 0.25);
        diffuseColor.rgb = mix(diffuseColor.rgb, verd, gCorr);`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor * (0.92 + 0.16 * vnoise(vLP.xy * 0.21 + vLP.z * 0.13)) + gEngr * 0.35, 0.92, gCorr);`,
      '#include <metalnessmap_fragment>': `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.0, gCorr);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        float fr = corrField(vLP);
        float edge = 1. - smoothstep(0.0, 0.05, abs(uCorr * 1.18 - 0.09 - fr));
        totalEmissiveRadiance += vec3(1.0, 0.55, 0.18) * edge * uEdge * 3.0;
        float band = exp(-pow((vLP.x * 0.6 + vLP.y * 0.8) - (uT * 9. - floor(uT * 9. / 30.) * 30. - 15.), 2.) * 0.15);
        totalEmissiveRadiance += vec3(1.0, 0.7, 0.35) * (uHi * uHiOwn) * (0.06 + 0.5 * band);
        totalEmissiveRadiance += vec3(1.0, 0.55, 0.2) * gVan * 4.;`,
    },
  });
}

/** The x-ray look (additive). Shares the scan plane with bronzeMat (it shows where bronze is clipped away). */
export function ghostMat(uni, { inner = 0.08 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: Object.assign({}, uni, { uInner: { value: inner } }),
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vWP; varying vec3 vLP;
      void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vWP = wp.xyz; vLP = position; vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - wp.xyz); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `${NOISE} uniform vec3 uGhostCol; uniform float uGhost, uScan, uScanOn, uInner, uT;
      varying vec3 vN; varying vec3 vV; varying vec3 vWP; varying vec3 vLP;
      void main(){
        if (uScanOn > 0.5 && vWP.y < uScan) discard;
        if (uScanOn < -0.5 && vWP.y > uScan) discard;
        float ndv = abs(dot(normalize(vN), normalize(vV)));
        float rim = pow(max(1. - ndv, 0.), 3.0);
        float band = uScanOn != 0. ? exp(-abs(vWP.y - uScan) * 40.) : 0.;
        float a = (uInner + rim * 1.6) * (0.85 + 0.3 * vnoise3(vLP * 2.0));
        gl_FragColor = vec4(uGhostCol * (a + band * 2.) * uGhost, 1.);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}

/** The concreted lump (sea crust over bronze and wood). */
export function crustMat(uni) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color('#5C7259'), roughness: 0.95, metalness: 0, side: THREE.DoubleSide, transparent: true });
  m.userData.U = uni;
  return patch(m, {
    uniforms: uni,
    vHead: 'varying vec3 vLP; varying vec3 vWP; attribute float relief;  varying float vRel;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vLP = position; vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vRel = relief;' },
    fHead: CORR_HEAD + 'uniform vec3 uGhostCol; uniform float uDissolve, uCrack, uGlass, uScanK, uBumpK, uDry, uCrackGlow; varying float vRel; float gCr; float gGl;',
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        float dn = vnoise3(vLP * 0.35) * 0.6 + vnoise3(vLP * 1.4) * 0.4;
        if (dn < uDissolve * 1.15 - 0.08) discard;
        float burn = 1. - smoothstep(0.0, 0.06, dn - (uDissolve * 1.15 - 0.08));`,
      '#include <color_fragment>': `#include <color_fragment>
        vec3 p = vLP;
        float n1 = vnoise3(p * 0.3), n2 = vnoise3(p * 1.1 + 3.), n3 = vnoise3(p * 3.2 + 9.);
        vec3 olive = mix(vec3(0.075, 0.085, 0.06), vec3(0.15, 0.16, 0.11), n3);
        vec3 brown = mix(vec3(0.09, 0.07, 0.045), vec3(0.2, 0.15, 0.09), n3);
        vec3 c = mix(olive, brown, smoothstep(0.35, 0.7, n1));
        float verd = smoothstep(0.55, 0.75, vnoise3(p * 0.55 + 7.)) * (0.5 + 0.5 * n2);
        c = mix(c, mix(vec3(0.12, 0.27, 0.19), vec3(0.25, 0.42, 0.3), n3), verd * 0.85);                // verdigris patches
        vec3 pr = mat3(0.8, 0.36, -0.48, -0.6, 0.48, -0.64, 0., 0.8, 0.6) * p;
        c = mix(c, vec3(0.42, 0.42, 0.37), smoothstep(0.7, 0.82, vnoise3(pr * 1.7 + 5.) * 0.7 + vnoise3(pr * 5.3) * 0.3) * 0.45);           // lime
        c = mix(c, vec3(0.3, 0.12, 0.1), smoothstep(0.86, 0.9, vnoise3(p * 1.7 + 1.)) * 0.4);             // red algae
        // the wheel in relief (fragment A shows its four-spoked gear through the crust): greener, smoother
        c = mix(c, mix(vec3(0.14, 0.3, 0.22), vec3(0.36, 0.27, 0.13), smoothstep(0.55, 0.75, n2)), vRel * 0.85);
        float lum = dot(c, vec3(0.3, 0.55, 0.15));
        c = mix(c, mix(vec3(lum) * vec3(1.1, 1.06, 0.9) * 1.05, c * vec3(0.85, 1.0, 0.85), 0.5), uDry);
        c = mix(c, c * (0.85 + 0.3 * n1), uDry);
        if (!gl_FrontFacing) c = vec3(0.09, 0.08, 0.06) + n3 * 0.05;
        float cav = smoothstep(0.3, 0.7, vnoise3(p * 0.7 + 4.));
        diffuseColor.rgb = c * (0.8 + 0.4 * n3) * (0.75 + 0.4 * cav);
        // cracks: thin dark lines that open with uCrack
        float cr = abs(vnoise3(pr * 0.35 + vec3(0., 0., 3.)) * 0.75 + vnoise3(pr * 1.3) * 0.25 - 0.5);
        float cw = max(uCrack, uCrackGlow * 0.6);
        gCr = (1. - smoothstep(0.0, 0.004 + 0.012 * cw, cr)) * smoothstep(0.45, 0.75, vnoise3(p * 0.25 + 11.)) * (0.3 + 0.7 * cw);
        diffuseColor.rgb *= 1. - gCr * 0.9;
        gGl = max(uGlass, uScanOn > 0.5 ? smoothstep(uScan - 0.3 / uScanK, uScan + 0.3 / uScanK, vWP.y) : 0.);
        diffuseColor.a = 1.;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.97, 0.55, vRel * 0.5);`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        {
          float hh = vnoise3(vLP * 0.9) * 0.6 + vnoise3(vLP * 2.7 + 1.) * 0.28 + vnoise3(vLP * 8.) * 0.12;
          hh -= 0.35 * smoothstep(0.78, 0.86, vnoise3(vLP * 1.3 + 2.));            // pits
          hh *= 1. - vRel * 0.6;
          vec3 sp = -vViewPosition, sx = dFdx(sp), sy = dFdy(sp);
          vec3 r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1);
          vec2 dh = vec2(dFdx(hh), dFdy(hh)) * uBumpK;
          normal = normalize(abs(det) * normal - sign(det) * (dh.x * r1 + dh.y * r2));
        }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        // bronze glints and warm light from the cracks; the burning edge as the crust dissolves
        float gl = smoothstep(0.82, 0.86, vnoise3(vLP * 4.0 + 1.)) * 0.25;
        totalEmissiveRadiance += vec3(1.0, 0.62, 0.25) * (gCr * (0.03 + uCrack * 0.12 + uCrackGlow * 4.0) + gl * (0.05 + uCrackGlow * 1.2));
        totalEmissiveRadiance += vec3(1.0, 0.5, 0.15) * burn * uDissolve * (1. - uDissolve) * 12.;
        if (uScanOn > 0.5) totalEmissiveRadiance += vec3(1.0, 0.85, 0.55) * exp(-abs(vWP.y - uScan) * uScanK) * 6.;`,
      '#include <opaque_fragment>': `#include <opaque_fragment>
        if (gGl > 0.) { vec3 V = normalize(cameraPosition - vWP); float rim = pow(max(1. - abs(dot(normal, V)), 0.), 2.);
          vec3 gc = uGhostCol * (0.015 + rim * 0.35) * (0.7 + 0.6 * vnoise3(vLP * 1.3));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, gc, gGl); gl_FragColor.a = mix(1., 0.1 + rim * 0.5, gGl); }`,
    },
  });
}

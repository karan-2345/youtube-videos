// scenes/3d/lib/world.js -- the Siberian taiga at dawn: one ground for every shot over the forest.
//   units: 1 = 10 m. The burst point is above the origin (0, 800, 0); north is -z, east is +x.
//   heightAt(x, z)          rolling hills (a sum of sines, the same in JS and GLSL, so trees sit on the ground)
//   buildSky()              a dawn dome (sun, haze, thin high cloud) that follows the camera, + its fog colours
//   buildGround()           a warped grid (dense at its centre) displaced in the shader; canopy / fallen trees /
//                           charcoal / rivers / snow, all shaded per pixel from the blast state uniforms
//   FOG                     GLSL: height fog with sun and fireball in-scatter, used by every outdoor material
import * as THREE from 'three';
import { NOISE, patch } from './common.js';

// ---------------------------------------------------------------- terrain height (JS and GLSL agree)
const WAVES = [
  [0.00091, -0.00063, 26.0, 1.1], [-0.00047, -0.00118, 21.0, 3.3], [0.0013, 0.0012, 12.0, 0.2],
  // [kx, kz, amp, phase]   wavelengths 3200 .. 120 units (32 km .. 1.2 km)
  [0.00196, 0.00041, 9.0, 0.3], [-0.00083, 0.0021, 7.0, 1.7], [0.0037, -0.0019, 4.2, 2.4], [0.0021, 0.0049, 3.1, 4.1],
  [-0.0072, 0.0031, 1.7, 0.9], [0.0094, 0.0078, 1.0, 5.2], [-0.0151, -0.0112, 0.55, 2.2], [0.0233, -0.0187, 0.3, 3.7],
];
export function heightAt(x, z) {
  let h = 0;
  for (const [kx, kz, a, p] of WAVES) h += a * Math.sin(kx * x + kz * z + p);
  const r2 = x * x + z * z;
  h -= 7.0 * Math.exp(-r2 / (420 * 420));           // the "cauldron": a shallow basin at the centre (Kulik's marsh)
  return h;
}
const HEIGHT_GLSL = `
  float heightAt(vec2 p){
    float h = 0.;
    ${WAVES.map(([kx, kz, a, p]) => `h += ${a.toFixed(4)} * sin(${kx.toFixed(6)} * p.x + ${kz.toFixed(6)} * p.y + ${p.toFixed(4)});`).join('\n    ')}
    h -= 7.0 * exp(-dot(p, p) / (420. * 420.));
    return h;
  }`;

// the fallen-forest outline: a "butterfly" across the path of the object (it flew in from the east-south-east)
export const PATH_AZ = 115 * Math.PI / 180;                   // where it came from, clockwise from north
export function fallRadius(theta) {                           // theta = atan2(z, x)
  const axis = Math.atan2(Math.cos(PATH_AZ), Math.sin(PATH_AZ)); // the path direction in atan2(z, x) terms
  const d = theta - axis;
  return 2300 * (1 + 0.42 * Math.cos(2 * d + 0.0) - 0.14 * Math.cos(d) + 0.05 * Math.sin(5 * theta + 1.3));
}
const FALL_GLSL = `
  float fallRadius(float th){
    float axis = ${Math.atan2(Math.cos(PATH_AZ), Math.sin(PATH_AZ)).toFixed(6)};
    float d = th - axis;
    return 2300. * (1. + 0.42 * cos(2. * d) - 0.14 * cos(d) + 0.05 * sin(5. * th + 1.3));
  }`;
export const R_POLES = 55;     // the "telegraph-pole forest": standing, stripped trees within ~550 m of the centre
export const R_BURN = 900;     // charred ground (the fire after the flash)

// rivers: meandering channels (x(z) or z(x)), sampled in the shader and by the tree placement
export function riverDist(x, z) {
  const a = z - (-320 + 140 * Math.sin(x * 0.0021 + 0.7) + 60 * Math.sin(x * 0.0063 + 2.0) + 18 * Math.sin(x * 0.019));
  const b = x - (1150 + 160 * Math.sin(z * 0.0017 + 2.2) + 55 * Math.sin(z * 0.0071 + 0.4) + 15 * Math.sin(z * 0.023 + 1));
  return Math.min(Math.abs(a), Math.abs(b));
}
const RIVER_GLSL = `
  float riverDist(vec2 p){
    float a = p.y - (-320. + 140. * sin(p.x * 0.0021 + 0.7) + 60. * sin(p.x * 0.0063 + 2.0) + 18. * sin(p.x * 0.019));
    float b = p.x - (1150. + 160. * sin(p.y * 0.0017 + 2.2) + 55. * sin(p.y * 0.0071 + 0.4) + 15. * sin(p.y * 0.023 + 1.));
    return min(abs(a), abs(b));
  }`;
export const RIVER_W = 4.5;

// ---------------------------------------------------------------- fog (shared GLSL + uniforms)
export const fogU = {
  uSunDir: { value: new THREE.Vector3(0.75, 0.33, -0.57).normalize() },
  uFogCol: { value: new THREE.Color('#6F7C98') }, uSunFogCol: { value: new THREE.Color('#C8865A') },
  uFogDen: { value: 0.0001 }, uFogH: { value: 160 }, uFogBase: { value: 0 },
  uFlashPos: { value: new THREE.Vector3(0, 800, 0) }, uFlashCol: { value: new THREE.Color(0, 0, 0) },
  uMist: { value: 1 }, uDust: { value: 0 }, uDustCol: { value: new THREE.Color('#5A4A3C') },
};
export const FOG = `
  uniform vec3 uSunDir, uFogCol, uSunFogCol, uFlashPos, uFlashCol; uniform float uFogDen, uFogH, uFogBase, uMist, uDust; uniform vec3 uDustCol;
  vec3 fogIt(vec3 col, vec3 wp){
    vec3 d = wp - cameraPosition; float dist = length(d); vec3 dir = d / max(dist, 1e-4);
    // optical depth of an exponential height fog along the ray (+ a thin valley mist at the ground)
    float y0 = cameraPosition.y - uFogBase, y1 = wp.y - uFogBase;
    float dy = y1 - y0;
    float e0 = exp(-max(y0, -40.) / uFogH), e1 = exp(-max(y1, -40.) / uFogH);
    float od = uFogDen * dist * (abs(dy) > 0.01 ? (e0 - e1) * uFogH / (-dy) * -1. : e0);
    od = abs(od);
    float m0 = exp(-max(y0, 0.) / 6.), m1 = exp(-max(y1, 0.) / 6.);
    od += uMist * 0.0004 * dist * (abs(dy) > 0.01 ? abs((m0 - m1) * 6. / dy) : m0);
    float amt = 1. - exp(-od);
    float s = max(dot(dir, uSunDir), 0.);
    vec3 fc = mix(uFogCol, uSunFogCol, pow(s, 6.) * 0.85 + pow(s, 40.) * 0.6);
    vec3 fd = normalize(uFlashPos - cameraPosition);
    fc += uFlashCol * (0.12 + pow(max(dot(dir, fd), 0.), 5.) * 0.9);
    vec3 o = mix(col, fc, amt);
    float dk = uDust * (1. - exp(-dist * 0.006));
    return mix(o, uDustCol * (0.8 + 0.4 * max(dot(dir, uSunDir), 0.)), dk);
  }`;

// ---------------------------------------------------------------- sky dome
export function buildSky() {
  const u = {
    ...fogU,
    uZen: { value: new THREE.Color('#1B4A92') }, uHor: { value: new THREE.Color('#E9C6AA') },
    uSunCol: { value: new THREE.Color(28, 20, 12) }, uCloud: { value: 1 }, uT: { value: 0 }, uNight: { value: 0 },
    uSplit: { value: 0 }, uSplitDir: { value: new THREE.Vector3(0, 0.3, -1).normalize() },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, depthWrite: false, side: THREE.BackSide,
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100.0, 1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }`,
    fragmentShader: `uniform vec3 uZen, uHor, uSunCol, uSplitDir; uniform float uCloud, uT, uNight, uSplit;
      ${FOG}
      ${NOISE}
      float fbm5(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ s += a * vnoise(p); p = p * 2.07 + 13.1; a *= .5; } return s; }
      varying vec3 vDir;
      void main(){
        vec3 v = normalize(vDir);
        float el = v.y;
        float s = max(dot(v, uSunDir), 0.);
        float hs = max(dot(normalize(vec3(v.x, 0., v.z)), normalize(vec3(uSunDir.x, 0., uSunDir.z))), 0.);   // towards the sun's azimuth
        vec3 hor = mix(uHor, vec3(1.0, 0.72, 0.42), pow(hs, 3.) * 0.8);
        vec3 mid = mix(vec3(0.42, 0.55, 0.74), vec3(0.85, 0.66, 0.55), pow(hs, 4.) * 0.5);
        float e = clamp(el, 0., 1.);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.22, e));
        c = mix(c, uZen, smoothstep(0.15, 0.85, e));
        c = mix(uFogCol, c, smoothstep(-0.05, 0.02, el));
        c += uSunFogCol * pow(s, 10.) * 0.9 + vec3(1.0, 0.7, 0.4) * pow(s, 3.) * 0.25;
        c *= 0.5;
        c += uSunCol * pow(s, 2400.);
        // altocumulus: patchy, lit gold and pink on the sun side, blue-grey bases away from it
        if (el > 0.0) {
          vec2 q = v.xz / (el + 0.1) * 1.4 + vec2(uT * 0.004, 0.);
          float n = fbm5(q * 1.6);
          float streak = fbm5(vec2(q.x * 0.7, q.y * 2.6) + 7.);
          float cl = smoothstep(0.55, 0.8, n * 0.65 + streak * 0.5) * uCloud * smoothstep(0.02, 0.16, el);
          float thick = smoothstep(0.6, 0.95, n * 0.65 + streak * 0.5);
          vec3 lit = mix(vec3(1.0, 0.55, 0.42), vec3(1.0, 0.85, 0.66), smoothstep(0.05, 0.5, el)) * (1.1 + 2.2 * pow(s, 2.) + 0.8 * pow(hs, 2.));
          vec3 base = mix(vec3(0.36, 0.38, 0.5), vec3(0.62, 0.46, 0.44), pow(hs, 2.));
          c = mix(c, mix(lit, base, thick * 0.7) * 0.5, cl * 0.85);
        }
        // the sky split in two: a burning gash across the north
        if (uSplit > 0.) {
          vec3 sd = normalize(uSplitDir);
          float along = dot(v, sd);
          vec3 side = normalize(cross(sd, vec3(0., 1., 0.)));
          float off = dot(v, vec3(0., 1., 0.)) - (0.16 + 0.35 * dot(v, side) * 0.0);
          float gash = exp(-pow((v.y - 0.22 - 0.25 * dot(v, side)) / (0.012 + 0.05 * uSplit), 2.)) * smoothstep(0.2, 0.75, along);
          float fire = smoothstep(0.35, 0.9, along) * smoothstep(-0.02, 0.25, v.y) * (0.6 + 0.4 * fbm5(v.xy * 9. + uT * 0.6));
          c += vec3(8., 4.2, 1.4) * gash * uSplit + vec3(2.6, 1.0, 0.3) * fire * uSplit * uSplit * 1.4;
        }
        // night: dark blue with a silver-gold glow low in the north (the 1908 bright nights)
        {
          vec3 gd = normalize(vec3(uSplitDir.x, 0., uSplitDir.z));
          float toward = max(dot(normalize(vec3(v.x, 0., v.z)), gd), 0.);
          float low = pow(1. - clamp(el, 0., 1.), 3.);
          vec3 night = vec3(0.012, 0.018, 0.045) * (1. + 2. * low);
          night += vec3(0.42, 0.42, 0.46) * low * (0.35 + 1.4 * pow(toward, 2.)) + vec3(0.5, 0.32, 0.16) * pow(1. - clamp(el, 0., 1.), 10.) * pow(toward, 3.);
          // high silvery streaks (the glowing night clouds of 1908)
          if (el > 0.) { vec2 q = v.xz / (el + 0.15) * 2.; float st = smoothstep(0.55, 0.85, fbm5(vec2(q.x * 0.5, q.y * 2.5) + 3.)) * smoothstep(0.0, 0.1, el) * (1. - smoothstep(0.3, 0.7, el));
            night += vec3(0.5, 0.52, 0.6) * st * (0.4 + toward); }
          c = mix(c, night * 0.8, uNight);
        }
        c = mix(c, fogIt(c, cameraPosition + v * 9000.), 1. - smoothstep(0.0, 0.12, el));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), mat);
  dome.frustumCulled = false; dome.renderOrder = -10;
  return { dome, u };
}

// ---------------------------------------------------------------- ground
export const groundU = {
  uNow: { value: 100 },          // seconds since the burst on this shot's clock (< 0: before)
  uFront: { value: 1e9 },        // the blast front's ground radius now (units)
  uAge: { value: 0 },            // 0 = 1908, 1 = 1927 (grey, weathered, young growth)
  uSnow: { value: 0 },
  uBurn: { value: 1 },           // how much of the charring shows
  uGlowFire: { value: 0 },       // embers after the flash
  uCanopyK: { value: 1 },
};
export function buildGround({ N = 384, R = 9000, a = 0.012 } = {}) {
  const geo = new THREE.PlaneGeometry(2, 2, N, N); geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  const U = { ...groundU, ...fogU, uR: { value: R }, uA: { value: a } };
  patch(mat, {
    uniforms: U,
    vHead: `uniform float uR, uA; varying vec3 vWP; ${HEIGHT_GLSL}
      vec2 warp(vec2 p){ vec2 s = sign(p), q = abs(p); return s * (q * uA + q * q * q * (1. - uA)) * uR; }`,
    vert: {
      '#include <beginnormal_vertex>': `
        vec2 lxz = warp(position.xz);
        vec2 wxz = lxz + (modelMatrix * vec4(0., 0., 0., 1.)).xz;
        float e = 0.6 + length(lxz) * 0.004;
        float h0 = heightAt(wxz), hx = heightAt(wxz + vec2(e, 0.)), hz = heightAt(wxz + vec2(0., e));
        vec3 objectNormal = normalize(vec3(h0 - hx, e, h0 - hz));`,
      '#include <begin_vertex>': 'vec3 transformed = vec3(lxz.x, h0, lxz.y);',
      '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;',
    },
    fHead: `#define IS_GROUND
      varying vec3 vWP; uniform float uNow, uFront, uAge, uSnow, uBurn, uGlowFire, uCanopyK;
      ${FOG} ${FALL_GLSL} ${RIVER_GLSL}
      float fbm4(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
      float waterK = 0.; vec3 emis = vec3(0.);`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        {
          vec2 p = vWP.xz; float r = length(p); float th = atan(p.y, p.x);
          float dist = length(vWP - cameraPosition);
          float lod = clamp(dist / 900., 0., 1.);
          // standing taiga: dark spruce and pine crowns with lighter larch, gaps of moss and bog
          float n1 = vnoise(p * 1.7), n2 = vnoise(p * 0.43 + 3.), n3 = fbm4(p * 0.012);
          float crowns = mix(smoothstep(0.25, 0.75, n1), 0.45, lod);
          vec3 spruce = vec3(0.016, 0.034, 0.018), larch = vec3(0.050, 0.075, 0.030), bog = vec3(0.10, 0.095, 0.05);
          vec3 forest = mix(spruce, larch, smoothstep(0.35, 0.8, n2 * 0.6 + n3 * 0.6));
          forest *= 0.45 + 0.7 * crowns;
          float glade = smoothstep(0.68, 0.8, n3 + 0.15 * n2);
          forest = mix(forest, bog * (0.8 + 0.3 * n1), glade * 0.55);
          // fallen: grey trunks lying radially (streaks along r) on burnt needles and soil
          float fr = fallRadius(th);
          float fallen = (1. - smoothstep(fr * 0.92, fr * 1.04 + 60. * n3, r)) * step(r, uFront) * step(0., uNow);
          float arc = th * r;
          float trunk = smoothstep(0.62, 0.86, vnoise(vec2(arc * 1.35, r * 0.11)) * 0.8 + vnoise(vec2(arc * 3.1, r * 0.35)) * 0.35);
          float rays = smoothstep(0.35, 0.8, vnoise(vec2(th * 140., r * 0.004)) * 0.7 + vnoise(vec2(th * 420., r * 0.012)) * 0.5);
          trunk = mix(trunk, 0.2 + 0.5 * rays, lod);
          vec3 soil = mix(vec3(0.06, 0.05, 0.035), vec3(0.11, 0.09, 0.065), n1);
          float fine = (1. - smoothstep(20., 120., dist));
          soil *= mix(1., 0.6 + 0.5 * vnoise(p * 14.) + 0.3 * vnoise(p * 47.), fine);
          soil = mix(soil, vec3(0.13, 0.1, 0.06) * (0.7 + 0.6 * vnoise(p * 30.)), fine * smoothstep(0.55, 0.8, vnoise(p * 5.)) * 0.7);
          vec3 logs = mix(vec3(0.20, 0.17, 0.13), vec3(0.42, 0.38, 0.33), uAge);
          vec3 down = mix(soil, logs, trunk);
          // the centre: standing poles (small dots) over charcoal
          float pole = smoothstep(0.82, 0.9, vnoise(p * 2.6)) * smoothstep(60., 250., dist) * (1. - lod);
          float centre = 1. - smoothstep(${R_POLES.toFixed(1)} * 0.8, ${R_POLES.toFixed(1)} * 1.25 + 15. * n2, r);
          down = mix(down, mix(vec3(0.09, 0.075, 0.06), vec3(0.3, 0.28, 0.25), pole), centre);
          // charred by the flash: darker towards the centre
          float burnt = (1. - smoothstep(${R_BURN.toFixed(1)} * 0.6, ${R_BURN.toFixed(1)} * 1.2 + 200. * n3, r)) * uBurn * step(0., uNow);
          down = mix(down, down * vec3(0.55, 0.5, 0.47), burnt * (1. - uAge * 0.6));
          // 1927: greyed logs, green regrowth between them
          down = mix(down, mix(down, vec3(0.07, 0.12, 0.05) * (0.7 + 0.6 * n1) * (0.7 + 0.6 * vnoise(p * 22.)), max(smoothstep(0.45, 0.75, n2) * 0.55, smoothstep(0.6, 0.75, vnoise(p * 6.)) * 0.6)), uAge);
          vec3 col = mix(forest, down, fallen);
          // rivers and pools reflect the sky
          float rd = riverDist(p);
          waterK = 1. - smoothstep(${RIVER_W.toFixed(1)} * 0.7, ${RIVER_W.toFixed(1)} * 1.1 + 2. * n1, rd);
          col = mix(col, vec3(0.02, 0.03, 0.04), waterK);
          col = mix(col, mix(vec3(0.03, 0.06, 0.03), bog, 0.6), (1. - smoothstep(${RIVER_W.toFixed(1)}, ${RIVER_W.toFixed(1)} * 3.5, rd)) * (1. - waterK) * 0.5);
          // snow (the years passing)
          col = mix(col, vec3(0.78, 0.8, 0.84) * (0.85 + 0.2 * n1), uSnow * smoothstep(0.2, 0.5, n1 * 0.5 + 0.5 - trunk * fallen * 0.4));
          // embers in the burnt zone, just after the flash
          emis = vec3(2.4, 0.7, 0.12) * uGlowFire * burnt * fallen * smoothstep(0.9, 0.98, vnoise(p * 0.07 + 11.)) * smoothstep(0.5, 0.9, vnoise(p * 0.9));
          diffuseColor.rgb = col * uCanopyK;
        }`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.06, waterK);',
      '#include <emissivemap_fragment>': '#include <emissivemap_fragment>\n totalEmissiveRadiance += emis;',
      '#include <fog_fragment>': 'gl_FragColor.rgb = fogIt(gl_FragColor.rgb, vWP);',
      '#include <lights_physical_fragment>': MATTE,
    },
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true; mesh.frustumCulled = false;
  return { mesh, U };
}

// matte: no white grazing-angle sheen on forest and soil (three's F90 is 1, which turns a canopy into a mirror of
// the bright dawn sky when it is seen across the landscape); water (waterK, ground only) keeps its reflection
export const MATTE = `#include <lights_physical_fragment>
  { float wk = 0.;
#ifdef IS_GROUND
    wk = waterK;
#endif
    material.specularF90 = mix(0.04, 1.0, wk); material.specularColor *= mix(0.25, 1.0, wk); material.specularColorBlended *= mix(0.25, 1.0, wk); }`;
// a patched standard material that gets the shared fog (for trees, cabins, anything outdoors)
export function fogged(mat, extra = {}) {
  const f = extra.frag || {};
  return patch(mat, {
    uniforms: { ...fogU, ...(extra.uniforms || {}) },
    vHead: 'varying vec3 vWPf;' + (extra.vHead || ''),
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWPf = (modelMatrix * ' + (extra.instanced ? 'instanceMatrix * ' : '') + 'vec4(transformed, 1.)).xyz;', ...(extra.vert || {}) },
    fHead: 'varying vec3 vWPf;' + FOG + (extra.fHead || ''),
    frag: { '#include <fog_fragment>': 'gl_FragColor.rgb = fogIt(gl_FragColor.rgb, vWPf);', '#include <lights_physical_fragment>': MATTE, ...f },
  });
}

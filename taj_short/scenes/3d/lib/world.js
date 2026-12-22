// scenes/3d/lib/world.js -- the bank of the Yamuna at Agra (metres). x points away from the river (the garden side), the
// river runs along z at x < -66 with its surface at y = -9; the finished terrace is at y = 0.
//   WU  shared uniforms: uSoil (the ground is cut away in front of this z), uTerr (0 bare bank, 1 finished terrace),
//       uSink (depth, tilt): the ground follows the sinking tomb; uDig[7], uGarden, uT
//   buildBank   the ground itself (sand, grass) with the same height function in GLSL and JS
//   buildFace   the cut through the ground: dry sand, the water table, wet sand, firm clay, the river, seven well shafts
//   buildTerrace  paving and the red river wall, which breaks up when the tomb sinks
//   buildRiver  muddy water: ripples, sky, a mirror picture of the tomb, sun glitter
//   buildTrees  the garden and the far tree line
import * as THREE from 'three';
import { NOISE, mulberry, patch } from './common.js';
import { SKY_FN, skyUniforms } from './ocean.js';
import { buildWallBay } from './taj.js';

export const WATER = -9, WELL_R = 2.7, WELL_DX = 14, WELL_Z0 = 7, WELL_BOT = -31;
export const wellX = (i) => (i - 3) * WELL_DX;
export const WU = {
  uSoil: { value: 1e6 }, uTerr: { value: 1 }, uSink: { value: new THREE.Vector2(0, 0) }, uGarden: { value: 1 }, uT: { value: 0 },
  uShore: { value: 0 }, uDamp: { value: 0 }, uDig: { value: new Float32Array(7).fill(0) }, uShafts: { value: 0 }, uFaceL: { value: 1 },
};
const HEIGHT = `
  uniform vec2 uSink; uniform float uTerr, uGarden, uShore;
  float hn(vec2 p){ return vnoise(p) * 0.65 + vnoise(p * 2.7 + 5.) * 0.35; }
  // the river bank before anyone built on it
  float bankH(vec2 p){
    if (uShore > 0.5) { float xs = -70. + 0.6 * max(p.y - 212., 0.) + 3. * sin(p.y * 0.031 - 0.29) * smoothstep(212., 190., p.y); float nf = smoothstep(1.5, 6., length(p - vec2(-66., 212.)));
      return -9. + clamp((p.x - xs) * 0.13, -4., 3.4) + (hn(p * 0.35) - 0.5) * 0.5 * nf + (vnoise(p * 2.4) - 0.5) * 0.07 * nf; }
    float x = p.x + 5. * (vnoise(vec2(p.y * 0.013, 3.)) - 0.5);
    float s = smoothstep(-92., -44., x); float y = mix(-13.5, -1.05, s * s * (3. - 2. * s) * 0.35 + s * 0.65);
    float flatk = 1. - smoothstep(-52., -42., p.x);
    return y + (hn(p * 0.12) - 0.5) * mix(0.5, 1.3, flatk) * smoothstep(-90., -60., x) + (vnoise(p * 0.02) - 0.5) * 1.2 * smoothstep(60., 160., abs(p.x) + 0.4 * abs(p.y));
  }
  // the ground follows the plinth down and slumps toward it from all round
  float sinkY(vec2 p){
    vec2 q = max(abs(p) - 47.5, 0.); float d = length(q), dep = uSink.x; vec2 c = clamp(p, -47.5, 47.5);
    float b = -dep + c.x * sin(uSink.y); float w = 9. + dep * 0.42;
    return min(b, 0.) * exp(-d * d / (w * w)) ;
  }`;
/** The firm clay the wells stand on: a floor in the cut at their feet, with its own cut front. */
export function buildFloor() {
  const m = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), { vHead: 'varying vec3 vWP; varying vec3 vNl;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vWP = (modelMatrix * vec4(position, 1.)).xyz; vNl = normal;' }, fHead: 'varying vec3 vWP; varying vec3 vNl;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      bool top = vNl.y > 0.5; vec2 p = top ? vWP.xz : vWP.xy; float n = fbm(p * (top ? vec2(0.16) : vec2(0.05, 0.42))), g = vnoise(p * 1.9) * 0.6 + vnoise(p * 5.3) * 0.4;
      vec3 c = mix(vec3(0.225, 0.155, 0.10), vec3(0.37, 0.27, 0.175), n) * (0.80 + 0.36 * g);
      if (!top) { float bed = p.y + 2.2 * vnoise(vec2(p.x * 0.035, 1.)); float l = vnoise(vec2(p.x * 0.03, bed * 0.55)); c *= 0.72 + 0.5 * l; vec2 q = p / vec2(3.4, 2.1); vec2 id = floor(q), f = fract(q) - 0.5; float h = h21(id); float st = smoothstep(0.30, 0.24, length((f - (vec2(h, h21(id + 3.)) - 0.5) * 0.4) * vec2(1., 1.5)) + 0.12 * (vnoise(p * 2.) - 0.5) + 0.22 * step(0.32, h)); c = mix(c, vec3(0.40, 0.34, 0.27) * (0.75 + 0.4 * vnoise(p * 3.)), st * 0.8); c *= mix(1., 0.62, smoothstep(-34., -92., p.y)); }
      diffuseColor.rgb = c;` } });
  const g = new THREE.BoxGeometry(1200, 120, 120); g.translate(0, -60 - 31.0, 10.8); const f = new THREE.Mesh(g, m); f.receiveShadow = true; f.frustumCulled = false; f.name = 'floor'; return f;
}
/** JS mirror of the flat part of the bank (people and props stand on it). */
export function bankY(x) { const c = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); }; const s = c(-92, -44, x); return -13.5 + (13.5 - 1.05) * (s * s * (3 - 2 * s) * 0.35 + s * 0.65); }

function grid(xs, zs) {
  const p = [], ix = [], n = zs.length; for (const x of xs) for (const z of zs) p.push(x, 0, z);
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j; ix.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
const seq = (a, b, h) => { const o = []; const n = Math.round((b - a) / h); for (let i = 0; i <= n; i++) o.push(a + (b - a) * i / n); return o; };

export function buildBank() {
  const xs = [...seq(-150, -96, 6), ...seq(-94, 100, 1.6), ...seq(104, 200, 6), ...seq(220, 900, 34)];
  const zs = [...seq(-900, -220, 40), ...seq(-200, -104, 6), ...seq(-100, 100, 1.6), ...seq(104, 200, 6), ...seq(220, 900, 40)];
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  patch(m, { uniforms: WU,
    vHead: `${NOISE}\n${HEIGHT}\n varying vec3 vWP; varying float vSk;`,
    vert: { '#include <beginnormal_vertex>': `vec2 P0 = position.xz; float sk = sinkY(P0); vSk = sk; float e = 0.8;
        float h0 = bankH(P0) + sk; float hx = bankH(P0 + vec2(e, 0.)) + sinkY(P0 + vec2(e, 0.)), hz = bankH(P0 + vec2(0., e)) + sinkY(P0 + vec2(0., e));
        vec3 objectNormal = normalize(vec3(h0 - hx, e, h0 - hz));`,
      '#include <begin_vertex>': 'vec3 transformed = vec3(position.x, h0, position.z); vWP = transformed;' },
    fHead: 'uniform float uSoil, uTerr, uGarden, uT, uShore, uDamp; uniform vec2 uSink; varying vec3 vWP; varying float vSk; float wetK = 0.;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
        if (vWP.z > uSoil) discard;
        if (uTerr > 0.5 && abs(vWP.z) < 138. && vWP.x > -60. && vWP.x < 46. && uSink.x < 0.01) discard;
        vec2 p = vWP.xz; float n = fbm(p * 0.35), f = vnoise(p * 9.) * 0.6 + vnoise(p * 23.) * 0.4;
        vec3 dry = mix(vec3(0.56, 0.44, 0.29), vec3(0.68, 0.56, 0.39), n) * (0.86 + 0.25 * f);
        vec3 wet = vec3(0.23, 0.165, 0.10) * (0.8 + 0.4 * n);
        wetK = max(smoothstep(-6.0 + n * 2., -8.6, vWP.y), smoothstep(-0.6, -5., vSk) * 0.9); wetK = max(wetK, uDamp * 0.62 * smoothstep(34., 12., length(p - vec2(-52.5, 66.)) + 5. * n));
        vec3 c = mix(dry, wet, wetK);
        float grass = smoothstep(62., 84., p.x + 14. * (n - 0.5)) + smoothstep(152., 172., abs(p.y) + 14. * (n - 0.5)) * smoothstep(-52., -36., p.x);
        vec3 gr = mix(vec3(0.10, 0.17, 0.045), vec3(0.20, 0.27, 0.08), vnoise(p * 0.8)) * (0.7 + 0.5 * f);
        // the finished garden: mown lawns, red paths, the long pool
        float gx = p.x - 95., path = step(abs(p.y), 9.) * step(4., abs(p.y)) + step(abs(mod(gx, 74.) - 37.), 3.); vec3 gd = mix(gr, vec3(0.36, 0.15, 0.09), clamp(path, 0., 1.)); gd = mix(gd, vec3(0.10, 0.17, 0.19), step(abs(p.y), 3.4)); gr = mix(gr, gd, uGarden * step(84., p.x) * step(abs(p.y), 150.));
        c = mix(c, gr, clamp(grass, 0., 1.) * mix(0.75, 1., uGarden));
        diffuseColor.rgb = c;`,
      '#include <roughnessmap_fragment>': 'float roughnessFactor = mix(0.95, mix(0.32, 0.55, uShore), wetK);',
      '#include <lights_physical_fragment>': '#include <lights_physical_fragment>\n material.specularF90 = mix(1., 0.16, uShore);' } });
  const mesh = new THREE.Mesh(grid(xs, zs), m); mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'bank';
  return mesh;
}

/** The cut through the ground, a plane at z = uSoil. */
export function buildFace() {
  const g = new THREE.PlaneGeometry(900, 260, 1, 1); g.translate(0, -120, 0);
  const m = new THREE.ShaderMaterial({ uniforms: { ...WU }, side: THREE.DoubleSide,
    vertexShader: 'uniform float uSoil; varying vec3 vP; void main(){ vP = vec3(position.xy, uSoil); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
    fragmentShader: `${NOISE}\n${HEIGHT}\n uniform float uT, uShafts, uFaceL, uSoil; uniform float uDig[7]; varying vec3 vP;
      void main(){
        vec2 p = vP.xy; float top = bankH(vec2(p.x, vP.z)); bool terr = uTerr > 0.5 && p.x > -60. && p.x < 58. && abs(vP.z) < 150.;
        if (terr) top = 0.;
        float px = fwidth(p.y);
        float wy = ${WATER.toFixed(1)} + 0.05 * sin(p.x * 0.8 + uT * 1.7);
        if (p.y > max(top, p.x < -58. ? wy : -99.)) discard;
        if (uShafts > 0.5) for (int i = 0; i < 7; i++) { float dx = abs(p.x - (float(i) - 3.) * ${WELL_DX.toFixed(1)}); if (dx < ${(WELL_R - 0.09).toFixed(2)} + 0.12 * (vnoise(vec2(p.y * 1.3, float(i))) - 0.5) && p.y > uDig[i]) discard; }
        vec3 c;
        if (p.y > top) {                                       // the river, cut like glass
          float d = (wy - p.y); c = mix(vec3(0.16, 0.24, 0.21), vec3(0.055, 0.09, 0.085), smoothstep(0., 5., d));
          float ray = fbm(vec2(p.x * 0.35 + d * 0.25 + uT * 0.1, uT * 0.12)); c *= 0.8 + 0.7 * ray * exp(-d * 0.35);
          c += vec3(0.5, 0.55, 0.5) * exp(-d / (0.12 + px));
        } else {
          float n = fbm(p * vec2(0.10, 0.5)), g1 = vnoise(p * 7.) * 0.55 + vnoise(p * 17.) * 0.45, fl = clamp(1.5 - px * 5., 0., 1.);
          float bed = p.y + 1.6 * (vnoise(vec2(p.x * 0.05, 2.)) - 0.5) + 0.5 * vnoise(vec2(p.x * 0.2, p.y * 0.1));
          float lam = vnoise(vec2(p.x * 0.06, bed * 2.6)) * 0.6 + vnoise(vec2(p.x * 0.12, bed * 6.5)) * 0.4;       // thin beds of sand
          vec3 dry = mix(vec3(0.55, 0.41, 0.25), vec3(0.72, 0.57, 0.37), lam) * (0.9 + 0.2 * mix(0.5, g1, fl));
          vec3 wet = mix(vec3(0.20, 0.155, 0.105), vec3(0.32, 0.25, 0.17), lam) * (0.86 + 0.28 * mix(0.5, g1, fl));
          float wt = ${WATER.toFixed(1)} + 0.9 * smoothstep(-60., 60., p.x) + 0.25 * sin(p.x * 0.11 + uT * 0.35) + 0.12 * sin(p.x * 0.43 - uT * 0.6);   // ground water, fed by the river
          float w = smoothstep(wt + 1.6, wt - 0.5, p.y); c = mix(dry, wet, w);
          // water glinting between the grains, creeping in from the river
          vec2 q = p * 1.9; vec2 ci = floor(q); vec2 o = vec2(h21(ci), h21(ci + 7.)); float tw = 0.5 + 0.5 * sin(uT * 1.6 + 40. * o.x + p.x * 0.5); float dt = smoothstep(0.13 + px, 0.03, length(fract(q) - 0.2 - 0.6 * o));
          c += vec3(0.22, 0.36, 0.42) * dt * tw * w * smoothstep(-34., -20., p.y) * 0.85 * clamp(1.6 - px * 3., 0.2, 1.);
          c += vec3(0.24, 0.34, 0.36) * exp(-abs(p.y - wt) / (0.10 + px * 1.2)) * 0.55;
          float cl = smoothstep(-31.5, -34.5, p.y + 1.6 * (vnoise(vec2(p.x * 0.07, 9.)) - 0.5)); vec3 clay = mix(vec3(0.20, 0.135, 0.10), vec3(0.29, 0.20, 0.145), n) * (0.85 + 0.3 * vnoise(p * vec2(0.6, 2.)));
          c = mix(c, clay, cl);
          if (terr) { vec2 b = p / vec2(1.5, 0.75); b.x += 0.5 * mod(floor(b.y), 2.); vec2 f = fract(b); float e = step(0.05, f.x) * step(0.09, f.y);
            vec3 st = mix(vec3(0.34, 0.12, 0.07), vec3(0.47, 0.19, 0.11), h21(floor(b))) * mix(0.72, 1., e); c = mix(c, st, step(-1.5, p.y)); }
          c *= mix(1., 0.72, smoothstep(0.7, 0., top - p.y) * (terr ? 0. : 0.4));
        }
        c *= mix(1., 0.5, smoothstep(-34., -75., p.y));
        gl_FragColor = vec4(c * uFaceL, 1.);
      }` });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.name = 'face';
  return mesh;
}

/** The finished terrace: a paved floor that breaks into slabs as it follows the tomb down, and the river wall. */
export function buildTerrace() {
  const G = new THREE.Group(); G.name = 'terrace';
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, side: THREE.DoubleSide });
  patch(m, { uniforms: WU,
    vHead: `${NOISE}\n${HEIGHT}\n varying vec3 vWP; varying float vSk;`,
    vert: { '#include <beginnormal_vertex>': `vec2 P0 = position.xz; float sk = sinkY(P0); vSk = sk; float e = 1.2; vec3 objectNormal = normalize(vec3(sk - sinkY(P0 + vec2(e, 0.)), e, sk - sinkY(P0 + vec2(0., e))));`,
      '#include <begin_vertex>': 'vec3 transformed = vec3(position.x, sk, position.z); vWP = transformed;' },
    fHead: 'uniform float uSoil; varying vec3 vWP; varying float vSk;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
        if (vWP.z > uSoil) discard;
        vec2 p = vWP.xz; vec2 sl = floor(p / 2.6); float hh = h21(sl), k = -vSk;                 // slabs tear loose where the ground drops
        if (k > 0.4 + hh * 7.) discard;
        vec2 t2 = p / 5.2; vec2 a = abs(fract(t2) - 0.5); vec2 w = fwidth(t2); float st = max(max(a.x, a.y) - 0.26, (a.x + a.y) - 0.37);
        float ln = smoothstep(0.03 + w.x, 0.03, abs(st)) * clamp(1.4 - w.x * 4., 0., 1.); float n = fbm(p * 0.5);
        vec3 red = mix(vec3(0.33, 0.115, 0.068), vec3(0.46, 0.18, 0.105), vnoise(sl * 3.1) * 0.6 + n * 0.4) * (0.85 + 0.25 * vnoise(p * 5.));
        vec3 c = mix(red, vec3(0.66, 0.60, 0.52), ln * 0.75); vec2 f = fract(p / 2.6); c *= 1. - 0.35 * (1. - smoothstep(0.01, 0.01 + w.x * 2., min(min(f.x, 1. - f.x), min(f.y, 1. - f.y))));
        c = mix(c, vec3(0.25, 0.17, 0.10), smoothstep(0.2, 4., k) * 0.7);
        diffuseColor.rgb = c;` } });
  const fl = new THREE.Mesh(grid(seq(-60, 58, 1.6), seq(-150, 150, 1.6)), m); fl.receiveShadow = true; fl.frustumCulled = false; G.add(fl);
  const bay = buildWallBay(WU.uSoil), N = 40, bays = [];
  for (let i = 0; i < N; i++) { const b = new THREE.Mesh(bay.geo, bay.mat); b.castShadow = b.receiveShadow = true; b.customDepthMaterial = bay.mat.userData.depth; b.rotation.y = -Math.PI / 2; b.position.set(-60, 0, (i - (N - 1) / 2) * 7.5); b.frustumCulled = false; G.add(b); bays.push(b); }
  const r = mulberry(12), sd = bays.map(() => [r(), r(), r()]);
  /** k 0..1 with the sinking: bays near the tomb slide and topple into the river. */
  G.userData.set = (dep) => bays.forEach((b, i) => {
    const z = b.position.z, c = Math.exp(-((z / 52) ** 4)), late = sd[i][0] * 6, k = Math.max(0, Math.min(1, (dep * c * 1.15 - late) / 20)), e = k * k * (3 - 2 * k);
    b.position.y = -e * (9 + 5 * sd[i][1]); b.position.x = -60 - e * (7 + 5 * sd[i][2]); b.rotation.set(0, -Math.PI / 2, 0); b.rotateX(e * (0.75 + 0.5 * sd[i][1])); b.rotateZ(e * (sd[i][2] - 0.5) * 0.7);
  });
  return G;
}

export function buildRiver(cfg) {
  const U = Object.assign(skyUniforms(cfg), { uT: { value: 0 }, uSoil: WU.uSoil, tRef: { value: null }, uRefK: { value: 0 }, uRM: { value: new THREE.Matrix4() }, uBody: { value: new THREE.Color('#3A4234') }, uChurn: { value: new THREE.Vector4(0, 0, 0, 0) }, uFogC: { value: new THREE.Color('#E6D8C0') } });
  const m = new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: 'uniform mat4 uRM; varying vec3 vW; varying vec4 vR; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vR = uRM * w; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE}\n${SKY_FN}\n uniform float uT, uSoil, uRefK; uniform sampler2D tRef; uniform vec3 uBody, uFogC; uniform vec4 uChurn; varying vec3 vW; varying vec4 vR;
      float hgt(vec2 p){ return vnoise(p * vec2(0.55, 0.22) + vec2(uT * 0.25, uT * 0.42)) + 0.5 * vnoise(p * vec2(1.7, 0.8) - vec2(uT * 0.4, -uT * 0.6)) + 0.22 * vnoise(p * 4.3 + uT * vec2(0.7, 0.9)); }
      void main(){
        if (vW.z > uSoil) discard;
        vec3 V = cameraPosition - vW; float D = length(V); V /= D; vec2 p = vW.xz;
        float fade = 1. / (1. + D * 0.010); float e = 0.12 + D * 0.0012;
        float h0 = hgt(p); vec2 g = vec2(hgt(p + vec2(e, 0.)) - h0, hgt(p + vec2(0., e)) - h0) / e;
        // churn where the tomb goes down: rings and chop
        float ch = 0.; if (uChurn.w > 0.001) { vec2 r = p - uChurn.xy; float d = length(r); float a = uChurn.w * exp(-pow(max(d - uChurn.z, 0.) / 46., 2.)); ch = a; float c1 = vnoise(p * 0.5 + uT * vec2(1.7, -1.3)), c2 = vnoise(p * 0.5 + vec2(0.4, 0.) + uT * vec2(1.7, -1.3)), c3 = vnoise(p * 0.5 + vec2(0., 0.4) + uT * vec2(1.7, -1.3)); g += a * (vec2(c2 - c1, c3 - c1) * 4.5 + normalize(r + 1e-3) * 0.35 * sin(d * 0.55 - uT * 6.)); }
        vec3 N = normalize(vec3(-g.x * 0.16 * fade - g.x * ch * 0.1, 1., -g.y * 0.16 * fade - g.y * ch * 0.1));
        vec3 R = reflect(-V, N); R.y = abs(R.y); float F = 0.03 + 0.97 * pow(max(1. - max(dot(N, V), 0.), 0.), 5.); F = min(F * 1.05, 0.86);
        vec3 sky = skyCol(normalize(R + vec3(0., 0.02, 0.)));
        if (uRefK > 0.001) { vec2 uv = vR.xy / vR.w + N.xz * vec2(0.42, 0.9) * (0.35 + 0.65 * fade); vec4 t = texture2D(tRef, clamp(uv, 0.002, 0.998)); sky = mix(sky, t.rgb, uRefK * t.a); }
        vec3 L = normalize(uSunDir); vec3 body = uBody * (0.55 + 0.5 * max(dot(N, L), 0.)) * (0.85 + 0.3 * fbm(p * 0.05 + uT * 0.02));
        vec3 c = mix(body, sky, F); float s = max(dot(R, L), 0.); c += uSunCol * (pow(s, 500.) * 18. + pow(s, 60.) * 0.35) * (1. - 0.6 * ch);
        float fm = smoothstep(0.52, 0.8, fbm(p * 0.35 + uT * vec2(0.5, 0.3)) + ch * 0.32) * ch; c = mix(c, vec3(0.62, 0.55, 0.44) * (0.7 + 0.3 * uSunCol), clamp(fm, 0., 0.85));
        c = mix(c, uFogC, smoothstep(300., 2600., D) * 0.85);
        gl_FragColor = vec4(c, 1.);
      }` });
  const g = new THREE.PlaneGeometry(6000, 6000, 1, 1); g.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, m); mesh.position.y = WATER; mesh.frustumCulled = false; mesh.name = 'river';
  return mesh;
}
/** Renders the scene mirrored in the water into a half-size picture (oblique near plane at the water). */
export function makeMirror(renderer, w = 540, h = 960) {
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType }), cam = new THREE.PerspectiveCamera();
  const bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  return { rt, render(scene, camera, river, hide = []) {
    camera.updateMatrixWorld();
    const p = camera.position, f = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion), u = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    cam.position.set(p.x, 2 * WATER - p.y, p.z); cam.up.set(u.x, -u.y, u.z); cam.lookAt(p.x + f.x, 2 * WATER - (p.y + f.y), p.z + f.z);
    cam.near = camera.near; cam.far = camera.far; cam.projectionMatrix.copy(camera.projectionMatrix); cam.updateMatrixWorld();
    river.material.uniforms.uRM.value.copy(bias).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(WATER + 0.02)).applyMatrix4(cam.matrixWorldInverse), c = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = cam.projectionMatrix, e = P.elements;
    const q = new THREE.Vector4((Math.sign(c.x) + e[8]) / e[0], (Math.sign(c.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); c.multiplyScalar(2 / c.dot(q)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w;
    const vis = [river, ...hide].map((o) => { const v = o.visible; o.visible = false; return [o, v]; });
    const au = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = true;   // its own shadow pass: the main pass hasn't drawn one yet
    renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = au; for (const [o, v] of vis) o.visible = v;
    river.material.uniforms.tRef.value = rt.texture;
  } };
}

/** Round mango and neem crowns, slim cypresses; ragged blobs that read as leaves from 100 m and more. */
export function buildTrees() {
  const G = new THREE.Group(); G.name = 'trees'; const r = mulberry(77);
  const blob = new THREE.IcosahedronGeometry(1, 5), p = blob.attributes.position, v = new THREE.Vector3();
  const nz = (x, y, z) => Math.sin(x * 5.1 + y * 3.3) * Math.sin(y * 4.7 + z * 2.9) * Math.sin(z * 5.3 + x * 2.1);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = 1 + 0.22 * nz(v.x, v.y, v.z) + 0.12 * nz(v.x * 2.7, v.y * 2.7, v.z * 2.7) + 0.05 * nz(v.x * 6, v.y * 6, v.z * 6); p.setXYZ(i, v.x * k, v.y * k * 0.85, v.z * k); const e = 0.05, bump = (x, y, z) => 0.22 * nz(x, y, z) + 0.12 * nz(x * 2.7, y * 2.7, z * 2.7) + 0.05 * nz(x * 6, y * 6, z * 6), b0 = bump(v.x, v.y, v.z); v.set(v.x - 1.1 * (bump(v.x + e, v.y, v.z) - b0) / e, v.y - 1.1 * (bump(v.x, v.y + e, v.z) - b0) / e, v.z - 1.1 * (bump(v.x, v.y, v.z + e) - b0) / e).normalize(); blob.attributes.normal.setXYZ(i, v.x, v.y, v.z); }
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  patch(mat, { uniforms: WU, vHead: 'varying vec3 vWP, vO; varying float vS;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vO = position; vWP = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vS = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.071);' },
    fHead: 'uniform float uSoil; varying vec3 vWP, vO; varying float vS;', frag: { '#include <color_fragment>': `#include <color_fragment>
      if (vWP.z > uSoil) discard; float n = vnoise3(vWP * 1.1) * 0.55 + vnoise3(vWP * 2.9) * 0.45; if (n < 0.24 * smoothstep(0.5, 1.0, length(vO))) discard;
      diffuseColor.rgb = mix(vec3(0.030, 0.055, 0.016), mix(vec3(0.13, 0.19, 0.05), vec3(0.18, 0.20, 0.06), vS), smoothstep(0.25, 0.8, n)) * (0.65 + 0.5 * smoothstep(-0.7, 0.9, vO.y));` } });
  const L = [];
  const put = (x, z, s, h = 1) => { const base = x > 84 ? -1.2 : -1; for (let k = 0; k < (h > 1.5 ? 1 : 3); k++) L.push([x + (r() - 0.5) * s * (h > 1.5 ? 0 : 1.1), base + s * (h > 1.5 ? h * 0.8 : 0.75 + r() * 0.6), z + (r() - 0.5) * s * (h > 1.5 ? 0 : 1.1), s * (0.75 + r() * 0.4), h]); };
  const garden = [], wild = [];
  for (let i = 0; i < 70; i++) put(90 + r() * 190, (r() < 0.5 ? -1 : 1) * (22 + r() * 120), 4 + r() * 3.5);
  for (let i = 0; i < 40; i++) for (const s of [-1, 1]) put(92 + i * 6.5, s * 12.5, 1.1, 2.9);
  garden.push(...L.splice(0));
  for (let i = 0; i < 190; i++) { const z = (r() - 0.5) * 1500; put(300 + r() * 160, z, 7 + r() * 7); }
  for (let i = 0; i < 60; i++) { const x = -20 + r() * 300; put(x, (r() < 0.5 && x > 130 ? 1 : -1) * (175 + r() * 260), 6 + r() * 6); }
  wild.push(...L.splice(0));
  const mk = (list) => { const im = new THREE.InstancedMesh(blob, mat, list.length), M = new THREE.Matrix4(), Q = new THREE.Quaternion(); list.forEach(([x, y, z, s, h], i) => { Q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), r() * 6.28); M.compose(new THREE.Vector3(x, y, z), Q, new THREE.Vector3(s, s * h, s)); im.setMatrixAt(i, M); }); im.frustumCulled = false; im.receiveShadow = true; return im; };
  G.userData.garden = mk(garden); G.userData.wild = mk(wild); G.add(G.userData.garden, G.userData.wild);
  return G;
}

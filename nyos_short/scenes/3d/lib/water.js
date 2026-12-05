// scenes/3d/lib/water.js -- the crater lake: a planar mirror (the scene really reflected: rim, moon, fountain, fog)
// broken up by ripples, big gas bubbles bursting (domes that pop into rings), the upwelling dome before the
// eruption, the eruption's ring wave and churned foam; body colour from black-blue (night) to rust red (after) to
// blue-green (day).
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { NOISE } from './common.js';

export const NB = 40;

const SHADER = {
  name: 'LakeWater',
  uniforms: {
    color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null },
    uTime: { value: 0 }, uB: { value: Array.from({ length: NB }, () => new THREE.Vector4(0, 0, -99, 1)) },
    uDome: { value: new THREE.Vector4(0, 0, 0, 120) }, uRing: { value: new THREE.Vector4(0, 0, -99, 0) },
    uChurn: { value: 0 }, uFizzS: { value: 0 }, uRed: { value: 0 }, uDay: { value: 0 }, uWave: { value: 0.1 },
    uMoonDir: { value: new THREE.Vector3(0, 0.4, -1) }, uLightCol: { value: new THREE.Color(0.5, 0.6, 0.9) },
    uAmb: { value: new THREE.Color(0.02, 0.03, 0.06) }, uReflI: { value: 1 }, uFoamCol: { value: new THREE.Color(1, 1, 1) },
    uJet: { value: new THREE.Vector4(0, 0, 0, 0) }, uFogCol: { value: new THREE.Color(0, 0, 0) }, uFogD: { value: 1e9 },
    uEdge: { value: new THREE.Vector2(560, 900) },
  },
  vertexShader: `
    uniform float uTime, uChurn, uWave; uniform vec4 uDome, uRing, uJet;
    uniform mat4 textureMatrix;
    varying vec4 vUv; varying vec3 vW; varying vec2 vXZ;
    ${NOISE}
    float dispH(vec2 p){
      vec2 d = p - uDome.xy; float r2 = dot(d, d);
      float h = uDome.z * exp(-r2 / (uDome.w * uDome.w));
      float age = uTime - uRing.z;
      if (age > 0.) {
        float R = age * 22.; float r = length(p - uRing.xy);
        float k = (r - R) / (18. + age * 4.);
        h += uRing.w * exp(-k * k) * cos(k * 3.0) * exp(-age * 0.12);
      }
      h += uChurn * (fbm(p * 0.02 + uTime * 0.25) - 0.5) * 6. * exp(-dot(p, p) / (420. * 420.));
      return h;
    }
    void main(){
      vec3 P = position;
      vec2 xz = vec2(P.x, -P.y);
      P.z += dispH(xz);
      vXZ = xz;
      vUv = textureMatrix * vec4(position, 1.0);
      vec4 wp = modelMatrix * vec4(P, 1.);
      vW = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }`,
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform vec3 color;
    uniform float uTime, uChurn, uRed, uDay, uWave, uReflI, uFogD, uFizzS;
    float gDist = 0.;
    uniform vec4 uB[${NB}]; uniform vec4 uDome, uRing, uJet;
    uniform vec3 uMoonDir, uLightCol, uAmb, uFoamCol, uFogCol;
    uniform vec2 uEdge;
    varying vec4 vUv; varying vec3 vW; varying vec2 vXZ;
    ${NOISE}
    // height field of the small stuff (for normals): ripples + bubbles
    float small(vec2 p, out float foam){
      foam = 0.;
      float h = 0.;
      for (int i = 0; i < ${NB}; i++) {
        vec4 b = uB[i];
        float age = uTime - b.z;
        if (age < -0.8 || age > 6.) continue;
        float r = length(p - b.xy);
        if (age < 0.) {                       // the dome of a rising bubble
          float k = 1. + age / 0.8;
          h += b.w * 0.45 * k * k * exp(-r * r / (b.w * b.w));
          foam += k * 0.35 * exp(-r * r / (b.w * b.w * 0.5));
        } else {                              // popped: rings run outwards
          float R = b.w + age * 2.6;
          float q = (r - R) / (0.6 + age * 0.25);
          float a = exp(-age * 0.7) * b.w * 0.18;
          h += a * exp(-q * q) * sin(q * 4.0);
          foam += exp(-age * 1.6) * exp(-r * r / (b.w * b.w * 2.)) * 1.4 + exp(-age * 1.2) * exp(-q * q) * 0.5;
        }
      }
      // fizz: small bubbles popping all over (the gas starting to come out), faded out with distance
      if (uFizzS > 0.001) {
        vec2 g = p * 0.75, id = floor(g), f = fract(g);
        if (h21(id) < uFizzS * smoothstep(140., 25., gDist)) {
          float ph = fract(uTime * (0.45 + 0.4 * h21(id + 5.)) + h21(id + 9.));
          vec2 c = vec2(h21(id + 1.), h21(id + 2.)) * 0.6 + 0.2;
          float r = length(f - c) / 0.75;
          float q = (r - ph * 0.85) / 0.1;
          h += 0.06 * exp(-q * q) * (1. - ph);
          foam += exp(-q * q) * (1. - ph) * 0.7 + exp(-r * r / 0.012) * smoothstep(0.18, 0., ph) * 1.6;
        }
      }
      // wind ripples
      h += uWave * (vnoise(p * 0.55 + vec2(uTime * 0.4, uTime * 0.1)) + 0.5 * vnoise(p * 1.4 - vec2(uTime * 0.3, -uTime * 0.5)) + 0.25 * vnoise(p * 3.7 + uTime * 0.6));
      // churned water after the eruption
      h += uChurn * fbm(p * 0.09 - uTime * 0.6) * 1.6 * exp(-dot(p, p) / (520. * 520.));
      return h;
    }
    void main(){
      vec3 V = normalize(cameraPosition - vW);
      float dist = length(cameraPosition - vW);
      float e = 0.12 + dist * 0.0015;
      gDist = dist;
      float f0, f1, f2;
      float h0 = small(vXZ, f0), hx = small(vXZ + vec2(e, 0.), f1), hz = small(vXZ + vec2(0., e), f2);
      // the large displacement's slope (dome, ring)
      vec2 d = vXZ - uDome.xy; float r2 = dot(d, d);
      vec2 gDome = -2. * d / (uDome.w * uDome.w) * uDome.z * exp(-r2 / (uDome.w * uDome.w));
      vec3 N = normalize(vec3(-(hx - h0) / e - gDome.x, 1., -(hz - h0) / e - gDome.y));
      float fade = smoothstep(2500., 200., dist);
      N = normalize(mix(vec3(0., 1., 0.), N, 0.35 + 0.65 * fade));
      // reflection (the mirror), distorted by the normal
      vec2 off = N.xz * (0.02 + 0.02 * uChurn);
      vec4 uvq = vUv; uvq.xy += off * uvq.w;
      vec3 refl = texture2DProj(tDiffuse, uvq).rgb * uReflI;
      float F = 0.02 + 0.98 * pow(1. - max(dot(N, V), 0.), 5.);
      F = mix(F, 0.65, 0.12);
      // body colour
      vec3 night = vec3(0.004, 0.010, 0.016), rust = vec3(0.30, 0.10, 0.035), day = vec3(0.018, 0.07, 0.08);
      vec3 body = mix(night, day, uDay);
      body = mix(body, rust * (0.25 + 0.75 * uDay) + vec3(0.02, 0.006, 0.0), uRed);
      vec3 L = normalize(uMoonDir);
      body *= 0.6 + 0.6 * max(dot(N, L), 0.);
      body += uAmb * 0.4 * (1. - 0.75 * uDay);
      vec3 col = mix(body, refl, F);
      // moon / sun glitter
      vec3 R = reflect(-V, N);
      float sp = pow(max(dot(R, L), 0.), 1500.) * 9. + pow(max(dot(R, L), 0.), 160.) * 0.25;
      col += uLightCol * sp * (0.4 + 0.6 * fade);
      // foam: bubbles, churn, the column's base
      float jet = 0.;
      if (uJet.w > 0.) { float rj = length(vXZ - uJet.xy); jet = uJet.w * exp(-rj * rj / (uJet.z * uJet.z)) * (0.6 + 0.6 * vnoise(vXZ * 0.15 + uTime * 2.)); }
      float churnF = uChurn * smoothstep(0.55, 0.8, fbm(vXZ * 0.035 + vec2(uTime * 0.12, -uTime * 0.1))) * exp(-dot(vXZ, vXZ) / (600. * 600.));
      float foam = clamp(f0 * 0.8 + jet + churnF, 0., 1.) * (0.7 + 0.3 * vnoise(vXZ * 1.7));
      vec3 fcol = uFoamCol * (uLightCol * (0.35 + 0.65 * max(dot(N, L), 0.)) + uAmb * 1.5);
      col = mix(col, fcol, foam * 0.85);
      // shoreline fade (the bank swallows the edge of the mesh)
      float en = length(vXZ / uEdge);
      col = mix(col, body * 0.8, smoothstep(1.02, 1.1, en) * 0.5);
      col = mix(col, uFogCol, 1. - exp(-dist / uFogD));
      gl_FragColor = vec4(col, 1.);
    }`,
};

export function buildLake({ rx = 560, rz = 900, res = 0.5, W = 1080, H = 1920 } = {}) {
  // polar grid, dense in the middle (the bubbles, the dome and the column are there)
  const NR = 190, NT = 300;
  const pos = [], idx = [];
  for (let i = 0; i <= NR; i++) {
    const r = Math.pow(i / NR, 1.6) * 1.13;
    for (let j = 0; j < NT; j++) {
      const a = j / NT * Math.PI * 2;
      const wx = Math.cos(a) * r * rx, wz = Math.sin(a) * r * rz;
      pos.push(wx, -wz, 0);
    }
  }
  for (let i = 0; i < NR; i++) for (let j = 0; j < NT; j++) {
    const a = i * NT + j, b = i * NT + (j + 1) % NT, c = (i + 1) * NT + j, d = (i + 1) * NT + (j + 1) % NT;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((v, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setIndex(idx);
  const lake = new Reflector(g, { textureWidth: Math.round(W * res), textureHeight: Math.round(H * res), clipBias: 0.5, multisample: 0, shader: SHADER });
  lake.rotation.x = -Math.PI / 2;
  lake.frustumCulled = false;
  const U = lake.material.uniforms;
  for (const k of Object.keys(SHADER.uniforms)) if (!U[k]) U[k] = SHADER.uniforms[k];
  U.uEdge.value.set(rx, rz);
  return { mesh: lake, U };
}

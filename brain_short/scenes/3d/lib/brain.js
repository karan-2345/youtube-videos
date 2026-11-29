// scenes/3d/lib/brain.js -- a human brain as one distance field: two hemispheres split by the long fissure, temporal
// lobes, a finely ridged cerebellum and the brain stem; the folds (gyri and sulci) are carved by the zero lines of a
// warped 3D noise, so they meander like the real thing. Model units: about 1 long (front at +z), 0.8 wide.
//
// The material glows from inside: a warm "filament" mode (the brain as a bulb's filament) and a cool "neural" mode,
// with sparks of activity running along the folds.
import * as THREE from 'three';
import { ellipsoid, capsule, smin, smax, meshSDF } from './sdf.js';
import { NOISE } from './common.js';

// ---------------------------------------------------------------- JS 3D value noise (geometry only)
function h3(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 1440662683) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const L = (a, b, u) => a + (b - a) * u;
  const a = L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy);
  const b = L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy);
  return L(a, b, fz);
}

// ---------------------------------------------------------------- the field
const hemi = [1, -1].map((s) => ellipsoid([0.205 * s, 0.06, 0.0], [0.215, 0.31, 0.5]));
const front = [1, -1].map((s) => ellipsoid([0.17 * s, 0.02, 0.25], [0.18, 0.25, 0.26]));
const temporal = [1, -1].map((s) => ellipsoid([0.28 * s, -0.13, 0.08], [0.13, 0.13, 0.28]));
const cereb = [1, -1].map((s) => ellipsoid([0.13 * s, -0.22, -0.33], [0.16, 0.12, 0.15]));
const stem = capsule([0, -0.14, -0.14], [0, -0.52, -0.2], 0.065);

function folds(x, y, z) {
  // domain-warped noise; its 0.5 level set is a meandering maze of lines on the surface = sulci
  const f = 8.5;
  const wx = noise3(x * 2.1 + 7.3, y * 2.1, z * 2.1) - 0.5, wy = noise3(x * 2.1, y * 2.1 + 3.1, z * 2.1 - 5.2) - 0.5;
  const n = noise3(x * f + wx * 1.4 + 11.1, y * f + wy * 1.4, z * f * 0.85 + 2.7);
  const n2 = noise3(x * f * 1.9 + 4.4, y * f * 1.9, z * f * 1.7 + 9.9);
  const r = Math.abs(n - 0.5) * 2;                  // 0 on the sulcus line
  const r2 = Math.abs(n2 - 0.5) * 2;
  return Math.max(0, 1 - r / 0.2) + 0.4 * Math.max(0, 1 - r2 / 0.12);
}

function cerebrum(x, y, z) {
  let d = smin(hemi[0](x, y, z), hemi[1](x, y, z), 0.06);
  d = smin(d, smin(front[0](x, y, z), front[1](x, y, z), 0.05), 0.08);
  d = smin(d, smin(temporal[0](x, y, z), temporal[1](x, y, z), 0.05), 0.07);
  // flatten the underside a little
  d = smax(d, -0.3 - y + 0.06 * z * z, 0.06);
  // the long fissure between the hemispheres, from the top down
  const slab = Math.max(Math.abs(x) - 0.012, -(y + 0.02));
  d = smax(d, -slab, 0.025);
  // lateral (Sylvian) fissure: a groove above the temporal lobe
  for (const s of [1, -1]) {
    const gx = x * s - 0.3, gy = y + 0.02 - 0.25 * (z - 0.1);
    const g = Math.sqrt(gx * gx * 0.2 + gy * gy) - 0.012;
    if (z > -0.05) d = smax(d, -Math.max(g, -(x * s - 0.22)), 0.02);
  }
  return d;
}

export function brainSDF(x, y, z) {
  let d = cerebrum(x, y, z);
  if (d < 0.06 && d > -0.08) d += 0.022 * folds(x, y, z);
  let c = smin(cereb[0](x, y, z), cereb[1](x, y, z), 0.04);
  if (c < 0.05) c += 0.006 * (0.5 + 0.5 * Math.sin(y * 150 + Math.sin(z * 20) * 2));     // folia
  d = smin(d, c, 0.025);
  d = smin(d, stem(x, y, z), 0.04);
  return d;
}

// ---------------------------------------------------------------- material
const VS = /* glsl */`
  attribute float aFold;
  varying vec3 vN, vV, vP, vW; varying float vFold;
  void main(){
    vFold = aFold; vP = position;
    vec4 wp = modelMatrix * vec4(position, 1.);
    vW = wp.xyz;
    vN = normalize(mat3(modelMatrix) * normal);
    vV = cameraPosition - wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const FS = /* glsl */`
  uniform vec3 uWarmCol, uCoolCol, uSparkCol, uBase; uniform float uWarm, uCool, uSpark, uTime, uAlpha, uRim, uDiffuse;
  uniform vec3 uKey;
  varying vec3 vN, vV, vP, vW; varying float vFold;
  ${NOISE}
  void main(){
    vec3 N = normalize(vN), V = normalize(vV);
    float ndv = clamp(dot(N, V), 0., 1.);
    float f = pow(1. - ndv, 2.5);
    float groove = clamp(vFold, 0., 1.);          // 1 deep in a sulcus
    float ridge = 1. - groove;
    // diffuse studio light for the solid look (pinkish-grey tissue), occluded in the sulci
    float dif = max(dot(N, normalize(uKey)), 0.) * 0.8 + 0.2;
    vec3 c = uBase * dif * (0.35 + 0.65 * ridge) * uDiffuse;
    // warm filament glow: ridges glow, the sulci stay darker lines
    vec3 warm = uWarmCol * (0.35 + 1.1 * ridge + 0.6 * f) * (1. - 0.9 * groove);
    // cool neural glow: a translucent rim and inner light
    vec3 cool = uCoolCol * (0.18 + 1.6 * f) * (0.5 + 0.5 * ridge);
    // sparks: bright points that wander along the ridges
    float n1 = vnoise3(vP * 13. + vec3(0., uTime * 2.3, uTime * 1.1));
    float n2 = vnoise3(vP * 27. - vec3(uTime * 1.7, 0., uTime * 2.9));
    float sp = smoothstep(0.80, 0.9, n1) * smoothstep(0.45, 0.75, n2) * ridge;
    c += warm * uWarm + cool * uCool + uSparkCol * sp * uSpark * 6.;
    c += uCoolCol * f * uRim;
    gl_FragColor = vec4(c * uAlpha, 1.);
  }`;

export function buildBrain(P, { h = 0.0062 } = {}) {
  const geo = meshSDF(brainSDF, [[-0.47, -0.56, -0.56], [0.47, 0.42, 0.56]], h, {
    attrSize: 1,
    attrs: (x, y, z, out, o) => {
      // how deep this point sits in a fold: compare with the smooth (unfolded) surface
      const base = cerebrum(x, y, z);
      out[o] = base < 0.06 && y > -0.4 ? Math.min(1, Math.max(0, folds(x, y, z) - 0.15) * 1.2) : 0.3;
    },
  });
  geo.setAttribute('aFold', new THREE.BufferAttribute(geo.userData.extra, 1));
  const make = () => {
    const U = {
      uWarmCol: { value: new THREE.Color(P.tungsten) }, uCoolCol: { value: new THREE.Color(P.neuron) },
      uSparkCol: { value: new THREE.Color(P.spark) }, uBase: { value: new THREE.Color('#C9A3A0') },
      uWarm: { value: 1 }, uCool: { value: 0 }, uSpark: { value: 0.6 }, uTime: { value: 0 }, uAlpha: { value: 1 },
      uRim: { value: 0 }, uDiffuse: { value: 0 }, uKey: { value: new THREE.Vector3(-0.4, 0.8, 0.6) },
    };
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS }));
    return { mesh, U };
  };
  return { geo, make };
}

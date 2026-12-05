// scenes/3d/lib/sky.js -- one sky for night, dawn and day: a gradient dome, stars and the Milky Way, a moon with its
// halo, a sun, and moonlit / sunlit clouds. A look is a set of uniforms; looks are blended for the dawn.
import * as THREE from 'three';
import { NOISE } from './common.js';

export const SKY_FN = `
  uniform vec3 uTop, uMid, uLow, uSunCol, uSunDir, uMoonDir, uCloudLit, uCloudDark, uGlowCol;
  uniform float uStars, uMoonI, uSunI, uCloud, uTime, uCloudCover, uGlowDir;
  float starField(vec3 d){
    // stars on a fine lat/long grid (denser cells near the poles are harmless at this size)
    vec2 sp = vec2(atan(d.z, d.x), asin(clamp(d.y, -1., 1.)));
    vec2 g = sp * vec2(260., 260.);
    vec2 i = floor(g), f = fract(g) - 0.5;
    float h = h21(i);
    float s = 0.;
    if (h > 0.955) {
      vec2 o = vec2(h21(i + 7.1), h21(i + 3.3)) - 0.5;
      float r = length(f - o * 0.6);
      float b = pow((h - 0.955) / 0.045, 4.);
      s = smoothstep(0.16, 0.0, r) * (0.12 + 2.2 * b);
    }
    return s;
  }
  vec3 skyCol(vec3 d){
    float h = d.y;
    vec3 c = mix(uLow, uMid, smoothstep(-0.02, 0.22, h));
    c = mix(c, uTop, smoothstep(0.18, 0.85, h));
    c = mix(c, uLow * 0.7, smoothstep(0.0, -0.3, h));
    // a warm glow on one side of the horizon (dawn)
    float gaz = dot(normalize(vec2(d.x, d.z)), vec2(sin(uGlowDir), -cos(uGlowDir)));
    c += uGlowCol * pow(max(gaz, 0.), 3.) * exp(-max(h, 0.) * 6.) * 1.2;
    // stars + milky way
    if (uStars > 0.001 && h > -0.02) {
      float mw = fbm(vec2(atan(d.x, d.y + 1.6) * 3., d.z * 4.) + 3.) ;
      float band = exp(-pow(dot(d, normalize(vec3(0.6, 0.45, -0.66))) * 3.2, 2.));
      c += vec3(0.55, 0.62, 0.85) * smoothstep(0.4, 0.75, mw) * band * 0.10 * uStars;
      c += vec3(0.9, 0.93, 1.0) * starField(d) * uStars * smoothstep(-0.02, 0.15, h) * (0.6 + 0.4 * band);
    }
    // moon: halo, glow, disk with maria
    float m = max(dot(d, normalize(uMoonDir)), 0.);
    c += vec3(0.62, 0.72, 1.0) * (pow(m, 60.) * 0.06 + pow(m, 600.) * 0.25 + pow(m, 6000.) * 1.2) * uMoonI;
    float disk = smoothstep(0.99991, 0.99994, m);
    if (disk > 0.) {
      vec3 md = normalize(uMoonDir);
      vec3 ax = normalize(cross(md, vec3(0., 1., 0.))), ay = cross(ax, md);
      vec2 mp = vec2(dot(d - md, ax), dot(d - md, ay)) * 90.;
      float maria = smoothstep(0.45, 0.7, fbm(mp * 3.0 + 2.)) * 0.35;
      c = mix(c, vec3(1.0, 0.98, 0.94) * (6.5 - maria * 6.0) * uMoonI, disk);
    }
    // sun
    float s = max(dot(d, normalize(uSunDir)), 0.);
    c += uSunCol * (pow(s, 8.) * 0.25 + pow(s, 200.) * 0.8 + smoothstep(0.99985, 0.9999, s) * 30.) * uSunI;
    // clouds: soft banks above the horizon, silver-edged around the moon / sun
    vec2 uv = d.xz / (max(h, 0.0) + 0.1) * 0.7 + vec2(uTime * 0.004, uTime * 0.002);
    float n = fbm(uv * 1.1) * 0.7 + fbm(uv * 3.3 + 4.0) * 0.3;
    float cl = smoothstep(0.62 - 0.25 * uCloudCover, 0.86, n) * smoothstep(0.0, 0.08, h) * (1. - smoothstep(0.45, 0.9, h)) * uCloud;
    float edge = smoothstep(0.2, 0.0, abs(n - 0.7 + 0.12 * uCloudCover));
    vec3 ccol = mix(uCloudDark, uCloudLit, 0.35 + 0.65 * (pow(m, 12.) * uMoonI + pow(s, 6.) * uSunI) + 0.25 * (n - 0.6));
    ccol += uCloudLit * edge * (pow(m, 20.) * 1.6 * uMoonI);
    c = mix(c, ccol, cl * 0.92);
    return c;
  }`;

export const LOOKS = {
  night: {
    top: '#02050C', mid: '#07112A', low: '#16264A', sunCol: '#000000', sunI: 0, moonI: 1, stars: 1,
    cloudLit: '#7D8DB4', cloudDark: '#0A1226', cloud: 0.9, cover: 0.25, glow: '#000000', glowDir: 0,
  },
  dawn: {
    top: '#1B2C52', mid: '#5C6E94', low: '#E2A88A', sunCol: '#FFC9A0', sunI: 0.15, moonI: 0.25, stars: 0.08,
    cloudLit: '#F3C2A8', cloudDark: '#4A4E6E', cloud: 1, cover: 0.45, glow: '#FF9A6A', glowDir: 1.75,
  },
  day: {
    top: '#2E62B0', mid: '#86AEDD', low: '#D9E6F0', sunCol: '#FFF1DC', sunI: 1, moonI: 0, stars: 0,
    cloudLit: '#FFFFFF', cloudDark: '#9AA8BC', cloud: 1, cover: 0.55, glow: '#000000', glowDir: 0,
  },
  space: {
    top: '#000004', mid: '#01030A', low: '#020612', sunCol: '#000000', sunI: 0, moonI: 0, stars: 1.2,
    cloudLit: '#000000', cloudDark: '#000000', cloud: 0, cover: 0, glow: '#000000', glowDir: 0,
  },
};

export function skyUniforms() {
  const C = () => new THREE.Color();
  return {
    uTop: { value: C() }, uMid: { value: C() }, uLow: { value: C() }, uSunCol: { value: C() }, uSunDir: { value: new THREE.Vector3(0, 1, 0) },
    uMoonDir: { value: new THREE.Vector3(0, 0.4, -1).normalize() }, uCloudLit: { value: C() }, uCloudDark: { value: C() }, uGlowCol: { value: C() },
    uStars: { value: 1 }, uMoonI: { value: 1 }, uSunI: { value: 0 }, uCloud: { value: 1 }, uTime: { value: 0 }, uCloudCover: { value: 0.3 },
    uGlowDir: { value: 0 },
  };
}

/** Write a blend of two looks into sky uniforms (u = 0 -> a, 1 -> b). */
export function applySky(U, a, b = a, u = 0) {
  const A = LOOKS[a] || a, B = LOOKS[b] || b;
  const mixC = (k, ka, kb) => U[k].value.set(ka).lerp(new THREE.Color(kb), u);
  mixC('uTop', A.top, B.top); mixC('uMid', A.mid, B.mid); mixC('uLow', A.low, B.low); mixC('uSunCol', A.sunCol, B.sunCol);
  mixC('uCloudLit', A.cloudLit, B.cloudLit); mixC('uCloudDark', A.cloudDark, B.cloudDark); mixC('uGlowCol', A.glow, B.glow);
  const L = (x, y) => x + (y - x) * u;
  U.uStars.value = L(A.stars, B.stars); U.uMoonI.value = L(A.moonI, B.moonI); U.uSunI.value = L(A.sunI, B.sunI);
  U.uCloud.value = L(A.cloud, B.cloud); U.uCloudCover.value = L(A.cover, B.cover); U.uGlowDir.value = L(A.glowDir, B.glowDir);
}

export function buildSky() {
  const m = new THREE.ShaderMaterial({
    uniforms: skyUniforms(),
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }',
    fragmentShader: `${NOISE}\n${SKY_FN}\n varying vec3 vD; void main(){ gl_FragColor = vec4(skyCol(normalize(vD)), 1.); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(30000, 64, 32), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.onBeforeRender = (r, s, cam) => {
    mesh.position.copy(cam.position); mesh.updateMatrixWorld();
    mesh.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, mesh.matrixWorld);
  };
  return mesh;
}

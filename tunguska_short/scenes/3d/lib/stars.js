// scenes/3d/lib/sky.js -- the night sky as a moving observer sees it.
//   buildSky(renderer, opts) -> { group, stars, dome, uniforms, setMotion(beta, dirVec3), starDir(name) }
// Stars are points (sharp at any resolution) with blackbody colours; the Milky Way is baked once into an
// equirectangular HDR texture (band, bulge, dust lanes, pink nebulae) and drawn on a dome at infinity.
// Both apply special relativity when uBeta > 0: aberration crowds the sky toward the direction of motion, and the
// Doppler factor blueshifts and brightens what is ahead, reddens and dims what is behind.
// The dome and the stars are drawn at infinity (view rotation only), so they never need to follow the camera.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

export const SPECTRUM = `
  float lobe(float w, float m, float s1, float s2){ float s = w < m ? s1 : s2; float d = (w - m) / s; return exp(-0.5 * d * d); }
  // CIE 1931 multi-lobe fit (Wyman, Sloan, Shirley 2013) -> linear sRGB, normalised to its brightest channel
  vec3 wl2rgb(float wIn){
    float w = clamp(wIn, 400.0, 700.0);
    float X = 1.056 * lobe(w, 599.8, 37.9, 31.0) + 0.362 * lobe(w, 442.0, 16.0, 26.7) - 0.065 * lobe(w, 501.1, 20.4, 26.2);
    float Y = 0.821 * lobe(w, 568.8, 46.9, 40.5) + 0.286 * lobe(w, 530.9, 16.3, 31.1);
    float Z = 1.217 * lobe(w, 437.0, 11.8, 36.0) + 0.681 * lobe(w, 459.0, 26.0, 13.8);
    vec3 c = vec3(3.2406 * X - 1.5372 * Y - 0.4986 * Z, -0.9689 * X + 1.8758 * Y + 0.0415 * Z, 0.0557 * X - 0.2040 * Y + 1.0570 * Z);
    c = max(c, vec3(0.0));
    c = c / max(max(c.r, max(c.g, c.b)), 1e-4) * 0.97 + 0.03;
    // keep the hue saturated, but let the ends of the spectrum fade the way the eye sees them
    float vis = smoothstep(375.0, 430.0, wIn) * (0.22 + 0.78 * smoothstep(760.0, 640.0, wIn));
    return c * vis;
  }
  // blackbody colour (Planck at 610/550/465 nm), normalised to its brightest channel
  vec3 bbody(float T){
    vec3 w = vec3(0.61, 0.55, 0.465);
    vec3 e = 1.0 / (w * w * w * w * w * (exp(14388.0 / (w * max(T, 800.0))) - 1.0));
    return e / max(e.r, max(e.g, e.b));
  }
`;

// the galactic frame of the scene: the band passes through +Y (straight ahead of the sail, where Alpha Centauri is:
// it really lies within a degree of the galactic plane), and its bulge sits off to one side
export const GAL_N = new THREE.Vector3(0.82, 0.12, 0.56).normalize();
export const GAL_C = new THREE.Vector3(-0.56, 0.18, 0.81).projectOnPlane(GAL_N).normalize();
const _E = new THREE.Vector3().crossVectors(GAL_N, GAL_C);
export const ALPHA_CEN = GAL_C.clone().multiplyScalar(Math.cos(0.768)).addScaledVector(_E, Math.sin(0.768)).addScaledVector(GAL_N, -0.012).normalize();

function bakeMilkyWay(renderer) {
  const W = 4096, H = 2048;
  const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false });
  const mat = new THREE.ShaderMaterial({
    uniforms: { uN: { value: GAL_N }, uC: { value: GAL_C } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform vec3 uN, uC; varying vec2 vUv;
      ${NOISE}
      float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 6; i++){ s += a * vnoise3(p); p = p * 2.07 + 11.3; a *= .5; } return s; }
      float ridge(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++){ float n = 1. - abs(vnoise3(p) * 2. - 1.); s += a * n * n; p = p * 2.13 + 7.7; a *= .5; } return s; }
      void main(){
        float lon = (vUv.x - 0.5) * 6.2831853, lat = (vUv.y - 0.5) * 3.1415927;
        vec3 d = vec3(cos(lat) * sin(lon), sin(lat), cos(lat) * cos(lon));
        float b = asin(clamp(dot(d, uN), -1., 1.));
        vec3 e = cross(uN, uC);
        float l = atan(dot(d, e), dot(d, uC));                     // galactic longitude, 0 at the bulge
        float bulge = exp(-l * l / 0.42);
        float wid = 0.085 + 0.13 * bulge;
        float wave = 0.025 * sin(l * 3.0 + 1.0) + 0.015 * sin(l * 7.0);
        float bb = b - wave;
        float band = exp(-bb * bb / (wid * wid));
        float halo = exp(-bb * bb / (wid * wid * 6.0));
        float n1 = fbm3(d * 4.0), n2 = fbm3(d * 11.0 + 4.0), n3 = fbm3(d * 35.0 + 9.0), n4 = fbm3(d * 90.0 + 3.0);
        float cloud = band * (0.2 + 1.3 * n1 * n1) * (0.5 + 1.0 * n2) * (0.65 + 0.7 * n3) * (0.75 + 0.5 * n4) + halo * 0.12 * n2;
        float core = exp(-l * l / 0.07 - b * b / 0.010) * 1.4;
        // dust lanes: ridged filaments hugging the plane, thickest toward the bulge (the Great Rift look)
        float lanes = pow(ridge(d * 5.0 + 2.0), 2.5) * exp(-pow((bb + 0.012) / (wid * 0.5), 2.0));
        float lanes2 = pow(ridge(d * 14.0 + 7.0), 3.0) * band;
        float dust = clamp(lanes * 1.6 + lanes2 * 0.55, 0.0, 0.95);
        vec3 warm = vec3(1.0, 0.8, 0.58), cool = vec3(0.66, 0.76, 1.0);
        vec3 tint = mix(cool, warm, clamp(bulge * 1.2 + core * 0.4, 0., 1.));
        tint = mix(tint, vec3(1.0, 0.86, 0.7), 0.35 * n3);
        vec3 col = tint * (cloud * 0.17 + core * 0.36) * (1.0 - dust);
        // emission nebulae (pink) and reflection nebulae (teal), sparse, inside the band
        float neb = smoothstep(0.64, 0.8, fbm3(d * 7.0 + 21.0)) * band;
        col += vec3(1.0, 0.3, 0.42) * neb * 0.16 * (0.4 + n3) * (1.0 - dust * 0.6);
        float neb2 = smoothstep(0.7, 0.82, fbm3(d * 6.0 + 41.0)) * halo;
        col += vec3(0.25, 0.62, 0.78) * neb2 * 0.05;
        // unresolved faint stars: a fine speckle that follows the band
        float spk = pow(h31(floor(d * 2400.0)), 28.0) * (0.03 + band * 1.2 + core) * (1.0 - dust);
        col += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.85, 0.65), h31(floor(d * 2400.0) + 3.0)) * spk * 0.12;
        // airglow-free deep sky floor
        col += vec3(0.0016, 0.002, 0.0035);
        gl_FragColor = vec4(col, 1.);
      }`,
    depthTest: false, depthWrite: false,
  });
  const sc = new THREE.Scene(); sc.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(null);
  mat.dispose();
  rt.texture.wrapS = THREE.RepeatWrapping;
  return rt.texture;
}

const MOTION = `
  uniform float uBeta; uniform vec3 uVel;
  // observed direction (moving frame) -> rest-frame direction
  vec3 toRest(vec3 v){
    float c1 = dot(v, uVel);
    float c0 = (c1 - uBeta) / (1.0 - uBeta * c1);
    vec3 p = v - uVel * c1; float pl = length(p);
    p = pl > 1e-6 ? p / pl : vec3(1., 0., 0.);
    return uVel * c0 + p * sqrt(max(0., 1. - c0 * c0));
  }
  // rest-frame direction -> observed direction; Doppler factor in .w
  vec4 toMoving(vec3 n){
    float c0 = dot(n, uVel);
    float c1 = (c0 + uBeta) / (1.0 + uBeta * c0);
    vec3 p = n - uVel * c0; float pl = length(p);
    p = pl > 1e-6 ? p / pl : vec3(1., 0., 0.);
    float g = 1.0 / sqrt(1.0 - uBeta * uBeta);
    return vec4(uVel * c1 + p * sqrt(max(0., 1. - c1 * c1)), g * (1.0 + uBeta * c0));
  }
`;

export function buildSky(renderer, { nStars = 14000, seed = 7, gain = 1.0 } = {}) {
  const group = new THREE.Group();
  const mw = bakeMilkyWay(renderer);
  const uniforms = {
    uBeta: { value: 0 }, uVel: { value: new THREE.Vector3(0, 1, 0) }, uMW: { value: mw }, uGain: { value: gain },
    uStarGain: { value: 1 }, uPx: { value: 1.5 }, uTint: { value: new THREE.Color(1, 1, 1) },
  };
  // ---------------------------------------------------------------- the dome (Milky Way)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 48), new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `varying vec3 vDir;
      void main(){ vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * position * 100.0, 1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }`,
    fragmentShader: `uniform sampler2D uMW; uniform float uGain; uniform vec3 uTint; varying vec3 vDir;
      ${MOTION}
      void main(){
        vec3 v = normalize(vDir);
        vec3 n = toRest(v);
        float lon = atan(n.x, n.z), lat = asin(clamp(n.y, -1., 1.));
        vec3 c = texture2D(uMW, vec2(lon / 6.2831853 + 0.5, lat / 3.1415927 + 0.5)).rgb;
        if (uBeta > 0.0) {
          float D = 1.0 / (sqrt(1.0 - uBeta * uBeta) * (1.0 - uBeta * dot(v, uVel)));
          float s = log(D);
          c *= vec3(exp(-0.9 * s), 1.0, exp(0.9 * s)) * pow(D, 2.4);
        }
        gl_FragColor = vec4(c * uGain * uTint, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, depthTest: true,
  }));
  dome.frustumCulled = false; dome.renderOrder = -10;
  group.add(dome);

  // ---------------------------------------------------------------- the stars
  const rnd = mulberry(seed);
  const dir = new Float32Array(nStars * 3), mag = new Float32Array(nStars), temp = new Float32Array(nStars);
  const v = new THREE.Vector3();
  const e = new THREE.Vector3().crossVectors(GAL_N, GAL_C);
  for (let i = 0; i < nStars; i++) {
    if (rnd() < 0.42) {                     // the disc population: close to the galactic plane
      const l = rnd() * Math.PI * 2, b = (rnd() + rnd() + rnd() - 1.5) * 0.16;
      v.copy(GAL_C).multiplyScalar(Math.cos(l) * Math.cos(b)).addScaledVector(e, Math.sin(l) * Math.cos(b)).addScaledVector(GAL_N, Math.sin(b));
    } else {
      const z = rnd() * 2 - 1, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - z * z);
      v.set(r * Math.cos(a), z, r * Math.sin(a));
    }
    v.normalize(); dir.set([v.x, v.y, v.z], i * 3);
    mag[i] = 0.0025 + 0.05 * Math.pow(rnd(), 6.0) + 1.8 * Math.pow(rnd(), 16.0);
    const u = rnd();
    temp[i] = u < 0.08 ? 15000 + 15000 * rnd() : u < 0.3 ? 8000 + 4000 * rnd() : u < 0.7 ? 5200 + 2000 * rnd() : 3000 + 2000 * rnd();
  }
  // a few named bright stars (Alpha Centauri straight ahead)
  const named = { alphaCen: ALPHA_CEN.clone() };
  const extra = [[ALPHA_CEN, 1.9, 5800], [new THREE.Vector3(0.18, 0.95, 0.25).normalize(), 0.9, 25000],
    [new THREE.Vector3(-0.7, 0.3, -0.64).normalize(), 1.4, 9600], [new THREE.Vector3(0.5, -0.6, -0.62).normalize(), 1.2, 3500],
    [new THREE.Vector3(-0.3, -0.8, 0.52).normalize(), 1.0, 11000]];
  for (let k = 0; k < extra.length; k++) {
    const [d, m, T] = extra[k];
    dir.set([d.x, d.y, d.z], k * 3); mag[k] = m; temp[k] = T;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(dir, 3));
  geo.setAttribute('aMag', new THREE.BufferAttribute(mag, 1));
  geo.setAttribute('aTemp', new THREE.BufferAttribute(temp, 1));
  const stars = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `attribute float aMag, aTemp; uniform float uPx, uStarGain; varying vec3 vCol; varying float vI;
      ${MOTION}
      ${SPECTRUM}
      void main(){
        vec4 m = toMoving(normalize(position));
        float D = m.w;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * mat3(modelMatrix) * m.xyz * 100.0, 1.0);
        gl_Position = vec4(p.xy, p.w * 0.99999, p.w);
        float I = aMag * pow(D, 2.6) * uStarGain;
        vCol = bbody(aTemp * D);
        float s = (0.75 + 6.5 * sqrt(min(I, 3.0))) * uPx;
        gl_PointSize = clamp(s, 1.0, 64.0);
        vI = I * (0.75 + 6.5 * sqrt(min(I, 3.0))) * uPx / gl_PointSize;     // keep the energy when the size clamps
      }`,
    fragmentShader: `varying vec3 vCol; varying float vI;
      void main(){
        vec2 q = gl_PointCoord * 2.0 - 1.0; float r2 = dot(q, q);
        if (r2 > 1.0) discard;
        float core = exp(-r2 * 14.0), halo = exp(-r2 * 3.5) * 0.18;
        gl_FragColor = vec4(vCol * vI * (core * 2.2 + halo), 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, depthTest: true, transparent: true,
  }));
  stars.frustumCulled = false; stars.renderOrder = -9;
  group.add(stars);

  return {
    group, stars, dome, uniforms, named, mwTexture: mw,
    aim(centerDir, alongDir) {
      const p = centerDir.clone().normalize();
      const tg = alongDir.clone().projectOnPlane(p).normalize();
      const n = new THREE.Vector3().crossVectors(p, tg);
      const e = new THREE.Vector3().crossVectors(GAL_N, GAL_C);
      const Bw = new THREE.Matrix4().makeBasis(p, tg, n), Bo = new THREE.Matrix4().makeBasis(GAL_C, e, GAL_N);
      group.quaternion.setFromRotationMatrix(Bw.multiply(Bo.transpose()));
      group.updateMatrixWorld(true);
    },
    setMotion(beta, vel) {
      uniforms.uBeta.value = beta;
      if (vel) { group.updateMatrixWorld(); const q = group.getWorldQuaternion(new THREE.Quaternion()).invert(); uniforms.uVel.value.copy(vel).normalize().applyQuaternion(q); }
    },
  };
}

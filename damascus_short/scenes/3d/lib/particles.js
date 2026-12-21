// scenes/3d/lib/particles.js -- point-sprite particles that are a pure function of t and periodic over the film:
// every particle lives life = D / k (k whole) seconds, so the film loops seamlessly. Used for embers, dust, sparks.
import * as THREE from 'three';
import { mulberry } from '/scenes/3d/lib/common.js';

/** Drifting motes in a box. kind: 'ember' (hot, rising, flickering) or 'dust' (lit specks). */
export function motes({ n = 300, box = [2, 2, 2], center = [0, 0, 0], D = 60, kind = 'ember', size = 0.012, seed = 7, rise = 0.12, color = null, bright = 1 }) {
  const R = mulberry(seed);
  const pos = new Float32Array(n * 3), a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = center[0] + (R() - 0.5) * box[0]; pos[i * 3 + 1] = center[1] + (R() - 0.5) * box[1]; pos[i * 3 + 2] = center[2] + (R() - 0.5) * box[2];
    const k = 3 + Math.floor(R() * 9);              // whole lives per film
    a[i * 4] = D / k; a[i * 4 + 1] = R(); a[i * 4 + 2] = 0.4 + R() * 1.0; a[i * 4 + 3] = R();
    b[i * 4] = (R() - 0.5) * 0.08; b[i * 4 + 1] = rise * (0.5 + R()); b[i * 4 + 2] = (R() - 0.5) * 0.08; b[i * 4 + 3] = R() * 6.28;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aLife', new THREE.BufferAttribute(a, 4));
  g.setAttribute('aVel', new THREE.BufferAttribute(b, 4));
  const col = color ? new THREE.Color(color) : (kind === 'ember' ? new THREE.Color(4.0, 1.25, 0.25) : new THREE.Color(0.9, 0.85, 0.8));
  const U = { uT: { value: 0 }, uD: { value: D }, uCol: { value: col }, uSize: { value: size }, uPx: { value: 1920 }, uOp: { value: 1 }, uBright: { value: bright }, uEmber: { value: kind === 'ember' ? 1 : 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec4 aLife, aVel; uniform float uT, uSize, uPx, uEmber; varying float vA; varying float vF;
      void main(){
        float life = aLife.x, age = fract(uT / life + aLife.y);
        vec3 p = position + aVel.xyz * age * life;
        p.x += 0.03 * sin(uT * 6.2832 / life * 2. + aVel.w) * uEmber;
        p.z += 0.03 * cos(uT * 6.2832 / life * 3. + aVel.w) * uEmber;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float s = uSize * aLife.z * projectionMatrix[1][1] * uPx * 0.5 / max(-mv.z, 1e-3);
        gl_PointSize = mv.z > -0.05 ? 0. : clamp(s, 1.5, 90.);
        vA = sin(3.14159 * age) * (0.5 + 0.5 * aLife.w);
        vF = uEmber > 0.5 ? 0.6 + 0.4 * sin(uT * 23. * (0.5 + aLife.w) + aVel.w * 5.) : 1.;
        vA *= clamp(1.5 / max(s, 1.5), 0.15, 1.);   // big (near, blurry) sprites spread their light
      }`,
    fragmentShader: `
      uniform vec3 uCol; uniform float uOp, uBright; varying float vA; varying float vF;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.; float m = exp(-r * 3.5) * step(r, 1.);
        gl_FragColor = vec4(uCol * uBright * vF, 1.) * m * vA * uOp; }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false;
  return { points: pts, U };
}

/** Bursts of sparks (hammer blows): each burst at time tb from point p0, ballistic with drag, fading. */
export function sparks({ n = 900, seed = 11, size = 0.006 } = {}) {
  const R = mulberry(seed);
  const MAXB = 24, per = Math.floor(n / MAXB);
  const dir = new Float32Array(n * 4), meta = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const th = R() * Math.PI * 2, up = 0.15 + R() * 0.85;
    const sp = 1.2 + R() * 3.2;
    dir[i * 4] = Math.cos(th) * Math.sqrt(1 - up * up) * sp; dir[i * 4 + 1] = up * sp; dir[i * 4 + 2] = Math.sin(th) * Math.sqrt(1 - up * up) * sp; dir[i * 4 + 3] = 0.25 + R() * 0.7;
    meta[i * 2] = Math.floor(i / per); meta[i * 2 + 1] = R();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('aDir', new THREE.BufferAttribute(dir, 4));
  g.setAttribute('aMeta', new THREE.BufferAttribute(meta, 2));
  const U = { uT: { value: 0 }, uBurst: { value: Array.from({ length: MAXB }, () => new THREE.Vector4(0, 0, 0, -99)) }, uSize: { value: size }, uPx: { value: 1920 }, uScale: { value: 1 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute vec4 aDir; attribute vec2 aMeta; uniform float uT, uSize, uPx, uScale; uniform vec4 uBurst[${MAXB}]; varying float vA; varying float vK;
      void main(){
        vec4 B = uBurst[int(aMeta.x)];
        float age = uT - B.w;
        float life = aDir.w;
        vA = (age > 0. && age < life) ? 1. - age / life : 0.;
        vK = age / life;
        float dr = 2.2;
        vec3 v = aDir.xyz * uScale;
        vec3 p = B.xyz + v * (1. - exp(-dr * age)) / dr + vec3(0., -4.9, 0.) * age * age * uScale;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        float s = uSize * projectionMatrix[1][1] * uPx * 0.5 / max(-mv.z, 1e-3);
        gl_PointSize = (vA <= 0. || mv.z > -0.05) ? 0. : clamp(s, 1.5, 40.);
      }`,
    fragmentShader: `
      varying float vA; varying float vK;
      void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d) * 4.; float m = exp(-r * 4.) * step(r, 1.);
        vec3 c = mix(vec3(6., 4.2, 2.2), vec3(3.2, 0.9, 0.15), clamp(vK * 1.3, 0., 1.));
        gl_FragColor = vec4(c, 1.) * m * vA; }`,
  });
  const pts = new THREE.Points(g, mat); pts.frustumCulled = false;
  /** bursts: [[t, x, y, z], ...] (world or parent space) */
  function set(t, bursts) {
    U.uT.value = t;
    for (let i = 0; i < MAXB; i++) U.uBurst.value[i].set(0, 0, 0, -99);
    bursts.forEach((b, k) => { if (t - b[0] > -0.01 && t - b[0] < 1.2) U.uBurst.value[k % MAXB].set(b[1], b[2], b[3], b[0]); });
  }
  return { points: pts, U, set };
}

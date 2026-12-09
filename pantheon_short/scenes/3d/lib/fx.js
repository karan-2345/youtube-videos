// scenes/3d/lib/fx.js -- light and weather: the sunbeam through the oculus (a soft additive shaft with drifting dust),
// rain as view-facing streaks (a column through the oculus, and the city around), splash rings on the wet floor.
// Everything is a pure function of the time uniform, so frames can be rendered in any order.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

export function lightShaft(len, r0, r1, color = '#FFE2B0', strength = 0.35) {
  const g = new THREE.CylinderGeometry(r0, r1, len, 40, 1, true);
  g.translate(0, -len / 2, 0);
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uCol: { value: new THREE.Color(color) }, uS: { value: strength }, uLen: { value: len } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `${NOISE} uniform float uT, uS, uLen; uniform vec3 uCol; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){
        float along = clamp(-vP.y / uLen, 0., 1.);
        float side = abs(dot(normalize(vN), normalize(vV)));
        float a = uS * smoothstep(0.0, 0.7, side) * (1. - 0.55 * along) * smoothstep(0.0, 0.05, along) * (0.7 + 0.6 * vnoise3(vP * 0.5 + vec3(0., uT * 0.15, 0.)));
        gl_FragColor = vec4(uCol * a, 0.);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 5; mesh.frustumCulled = false;
  return mesh;
}

/** Dust motes drifting in a cylinder (lit by the shaft: brightness falls off away from the axis). */
export function motes(n, radius, len, color = '#FFE8C0') {
  const g = new THREE.BufferGeometry();
  const r = mulberry(n + 3);
  const p = new Float32Array(n * 3), s = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * radius;
    p[i * 3] = Math.cos(a) * d; p[i * 3 + 1] = -r() * len; p[i * 3 + 2] = Math.sin(a) * d; s[i] = r();
  }
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uScale: { value: 1000 }, uCol: { value: new THREE.Color(color) }, uA: { value: 0.6 }, uR: { value: radius } },
    vertexShader: `attribute float seed; uniform float uT, uScale, uR; varying float vA;
      void main(){
        // drift: a slow, periodic wander (the film loops)
        vec3 q = position + vec3(sin(uT * 0.31 + seed * 40.) * 0.5, sin(uT * 0.23 + seed * 17.) * 0.4, cos(uT * 0.27 + seed * 23.) * 0.5);
        vec4 mv = modelViewMatrix * vec4(q, 1.);
        gl_PointSize = clamp(uScale * (0.02 + 0.03 * seed) / -mv.z, 0., 7.);
        vA = (0.4 + 0.6 * fract(seed * 7.3)) * (1. - smoothstep(uR * 0.7, uR, length(q.xz)));
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'uniform vec3 uCol; uniform float uA; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float r = dot(q,q) * 4.; if (r > 1.) discard; gl_FragColor = vec4(uCol * uA * vA * (1. - r), 0.); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  return pts;
}

/** Rain streaks: n drops in a region; region = {kind: 'disc', r, y0, y1} or {kind: 'ring', r0, r1, y0, y1}. */
export function rain(n, region, seed = 1) {
  const quad = new THREE.PlaneGeometry(1, 1); quad.translate(0, -0.5, 0);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  const r = mulberry(seed);
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    let x, z;
    if (region.kind === 'disc') { const t = r() * Math.PI * 2, d = Math.sqrt(r()) * region.r; x = Math.cos(t) * d; z = Math.sin(t) * d; }
    else { for (;;) { x = (r() * 2 - 1) * region.r1; z = (r() * 2 - 1) * region.r1; const d = Math.sqrt(x * x + z * z); if (d > region.r0 && d < region.r1) break; } }
    a[i * 4] = x; a[i * 4 + 1] = z; a[i * 4 + 2] = r(); a[i * 4 + 3] = i / n;
  }
  g.setAttribute('aD', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uAmt: { value: 0 }, uY0: { value: region.y0 }, uY1: { value: region.y1 }, uCol: { value: new THREE.Color('#C8D2DC') },
      uBright: { value: 1 }, uLen: { value: 0.9 }, uW: { value: 0.018 } },
    vertexShader: `attribute vec4 aD; uniform float uT, uAmt, uY0, uY1, uLen, uW; varying float vA; varying vec2 vUv;
      void main(){
        float H = uY1 - uY0;
        float y = uY0 + H * fract(aD.z - uT * 9.0 / H);
        vec3 wp = vec3(aD.x + (y - uY0) * 0.04, y, aD.y);
        // a vertical streak, turned to face the camera
        vec3 toCam = normalize(cameraPosition - wp);
        vec3 side = normalize(cross(vec3(0.04, 1., 0.), toCam));
        vec3 p = wp + side * position.x * uW + vec3(0.04, 1., 0.) * position.y * uLen;
        vA = step(aD.w, uAmt) * smoothstep(uY0, uY0 + 0.3, y);
        vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uBright; varying float vA; varying vec2 vUv;
      void main(){ if (vA < 0.01) discard; float a = (1. - abs(vUv.x - 0.5) * 2.) * smoothstep(0., 0.3, vUv.y) * (1. - smoothstep(0.7, 1., vUv.y));
        gl_FragColor = vec4(uCol * uBright * a * vA * 0.55, a * vA * 0.55); }`,
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6;
  return mesh;
}

/** Splash rings on the floor under the oculus. */
export function splashes(n, radius, y, seed = 4) {
  const quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
  const g = new THREE.InstancedBufferGeometry();
  g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('uv', quad.attributes.uv);
  const r = mulberry(seed);
  const a = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const t = r() * Math.PI * 2, d = Math.sqrt(r()) * radius; a[i * 4] = Math.cos(t) * d; a[i * 4 + 1] = Math.sin(t) * d; a[i * 4 + 2] = r(); a[i * 4 + 3] = i / n; }
  g.setAttribute('aD', new THREE.InstancedBufferAttribute(a, 4));
  g.instanceCount = n;
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uAmt: { value: 0 }, uY: { value: y } },
    vertexShader: `attribute vec4 aD; uniform float uT, uAmt, uY; varying float vA; varying vec2 vUv; varying float vK;
      void main(){
        float k = fract(aD.z + uT * 1.7);
        float s = 0.05 + 0.32 * k;
        vec3 p = vec3(aD.x, uY, aD.y) + position * s;
        vA = step(aD.w, uAmt) * (1. - k); vK = k; vUv = uv;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: `varying float vA; varying vec2 vUv; varying float vK;
      void main(){ float d = length(vUv - 0.5) * 2.; float rx = (d - 0.8) * 9.; float ring = exp(-rx * rx); if (d > 1.) discard;
        gl_FragColor = vec4(vec3(0.85, 0.9, 0.95) * ring * vA * 0.5, ring * vA * 0.5); }`,
    transparent: true, depthWrite: false,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6;
  return mesh;
}

/** A loose flock of birds circling over the piazza: instanced bodies with flapping wings (vertex shader). Every bird's
 *  path, wobble and wingbeat is a whole number of cycles over the film, so the flock loops. */
export function birds(n, seed = 4) {
  const P = [0, 0, 0.17, -0.34, 0.0, -0.03, 0, 0, -0.07,  0, 0, 0.17, 0, 0, -0.07, 0.34, 0.0, -0.03,  0, 0, -0.05, -0.07, 0, -0.2, 0.07, 0, -0.2];
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  const rnd = mulberry(seed);
  const ph = new Float32Array(n); for (let i = 0; i < n; i++) ph[i] = rnd() * 6.283;
  g.setAttribute('aPh', new THREE.InstancedBufferAttribute(ph, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uW: { value: 11 }, uCol: { value: new THREE.Color('#2E2B29') } },
    vertexShader: `uniform float uT, uW; attribute float aPh;
      void main(){ vec3 p = position; float s = sin(uT * uW + aPh);
        p.y += s * 0.26 * abs(p.x) / 0.34; p.x *= 1. - 0.25 * abs(s) * step(0.01, abs(p.x));
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p * 1.9, 1.); }`,
    fragmentShader: 'uniform vec3 uCol; void main(){ gl_FragColor = vec4(uCol, 1.); }',
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.InstancedMesh(g, m, n); mesh.frustumCulled = false;
  const B = Array.from({ length: n }, () => ({ a: rnd() * 6.283, r: 26 + rnd() * 26, h: 50 + rnd() * 26, p1: rnd() * 6.283, p2: rnd() * 6.283, dir: rnd() < 0.8 ? 1 : -1, m: rnd() < 0.5 ? 2 : 3 }));
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  function set(t, D, cx = -18, cz = -4) {
    const w = 2 * Math.PI / D;
    m.uniforms.uT.value = t; m.uniforms.uW.value = w * Math.round(11 / w);
    B.forEach((b, i) => {
      const ang = b.a + b.dir * b.m * w * t;
      const r = b.r + 5 * Math.sin(3 * w * t + b.p1);
      v.set(cx + Math.sin(ang) * r, b.h + 4 * Math.sin(4 * w * t + b.p2), cz + Math.cos(ang) * r);
      const yaw = ang + b.dir * Math.PI / 2;
      e.set(0, yaw, -b.dir * 0.35, 'YXZ'); q.setFromEuler(e);
      M.compose(v, q, one); mesh.setMatrixAt(i, M);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, set };
}

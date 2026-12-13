// scenes/3d/lib/head.js -- a glass head (one smooth signed-distance surface) with the brain glowing inside it and the
// visual pathway lit up: from each eye along the optic nerves, crossing at the chiasm, through the thalamus and out
// along the optic radiations to the visual cortex at the very back of the brain, where the picture is really made.
//
// Units: centimetres. Head-local origin between the eyes, face toward +z; the eyeballs' centres sit at EYES.
import * as THREE from 'three';
import { NOISE } from './common.js';
import { ellipsoid, roundCone, capsule, sphere, smin, smax, meshSDF } from './sdf.js';

export const EYES = [new THREE.Vector3(-3.15, 0, -0.35), new THREE.Vector3(3.15, 0, -0.35)];   // [right eye, left eye]

function headSDF() {
  const parts = [
    [ellipsoid([0, 3.4, -7.6], [7.5, 9.4, 9.7]), 0],
    [ellipsoid([0, -2.6, -3.6], [6.0, 7.8, 7.0]), 2.5],
    [ellipsoid([0, -8.6, -1.6], [4.3, 3.3, 4.4]), 2.0],
    [ellipsoid([0, 2.1, 0.4], [5.8, 1.8, 3.1]), 1.5],
    [roundCone([0, 0.4, 1.7], [0, -3.7, 3.3], 0.8, 1.45), 1.2],
    [ellipsoid([3.7, -2.7, -0.4], [2.3, 1.9, 2.2]), 1.6], [ellipsoid([-3.7, -2.7, -0.4], [2.3, 1.9, 2.2]), 1.6],
    [ellipsoid([0, -5.9, 2.2], [2.2, 0.75, 1.1]), 0.6], [ellipsoid([0, -7.0, 2.0], [2.0, 0.75, 1.1]), 0.6],
    [ellipsoid([7.3, -0.6, -7.6], [1.1, 2.9, 1.9]), 0.9], [ellipsoid([-7.3, -0.6, -7.6], [1.1, 2.9, 1.9]), 0.9],
    [capsule([0, -9, -6.5], [0, -21, -7.5], 5.1), 2.5],
  ];
  return (x, y, z) => {
    let d = 1e9;
    for (const [f, k] of parts) d = smin(d, f(x, y, z), k);
    for (const e of EYES) d = smax(d, -sphere([e.x, e.y, e.z + 0.25], 1.75)(x, y, z), 0.8);       // eye sockets
    return d;
  };
}

function brainSDF() {
  const hemi = (s) => ellipsoid([2.7 * s, 4.0, -8.6], [3.75, 4.6, 7.9]);
  return (x, y, z) => {
    let d = smin(hemi(1)(x, y, z), hemi(-1)(x, y, z), 0.6);
    for (const s of [1, -1]) d = smin(d, ellipsoid([4.4 * s, 0.6, -7.2], [2.4, 2.3, 4.4])(x, y, z), 1.4);   // temporal lobes
    d = smax(d, -ellipsoid([0, 9.0, -8.4], [0.32, 5.2, 9])(x, y, z), 0.3);           // the groove between the halves
    for (const s of [1, -1]) d = smax(d, -capsule([4.8 * s, 2.3, -3.6], [6.2 * s, 1.6, -9.8], 0.28)(x, y, z), 0.3);   // the lateral fissure
    d = smin(d, ellipsoid([0, -0.6, -12.6], [4.1, 2.1, 2.7])(x, y, z), 0.8);        // cerebellum
    d = smin(d, capsule([0, 0.5, -8.6], [0, -6.0, -9.6], 1.2)(x, y, z), 1.0);       // brainstem
    return d;
  };
}

export function buildHead(lightUniforms) {
  const g = new THREE.Group();
  const U = { ...lightUniforms, uAmt: { value: 1 }, uGlow: { value: 1 }, uPulse: { value: 0 }, uPath: { value: 0 }, uBrain: { value: 1 } };
  const hg = new THREE.SphereGeometry(1, 8, 6);
  const glassV = 'varying vec3 vN, vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }';
  const glassF = (back) => `
    uniform vec3 uKeyDir, uKeyCol, uRim1Dir, uRim1Col, uRim2Dir, uRim2Col; uniform float uAmt; varying vec3 vN, vW;
    void main(){
      vec3 N = normalize(vN) * ${back ? '-1.' : '1.'}, V = normalize(cameraPosition - vW);
      float fr = pow(1. - abs(dot(N, V)), 3.);
      vec3 R = reflect(-V, N);
      vec3 c = vec3(0.35, 0.55, 0.65) * fr * 0.55;
      c += uKeyCol * pow(max(dot(R, uKeyDir), 0.), 60.) * 1.4;
      c += uRim1Col * pow(max(dot(N, uRim1Dir), 0.), 2.) * fr * 1.6 + uRim2Col * pow(max(dot(N, uRim2Dir), 0.), 2.) * fr * 1.6;
      gl_FragColor = vec4(c * uAmt * ${back ? '0.35' : '1.0'}, 1.);
    }`;
  const mkGlass = (back) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: glassV, fragmentShader: glassF(back),
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: back ? THREE.BackSide : THREE.FrontSide });
  const shellB = new THREE.Mesh(hg, mkGlass(true)); shellB.renderOrder = 8;
  const shellF = new THREE.Mesh(hg, mkGlass(false)); shellF.renderOrder = 12;   // (kept for reference; not shown)

  // the brain: folds displaced in the vertex shader, a warm translucent glow, brighter at the visual cortex
  const bg = meshSDF(brainSDF(), [[-7.5, -7.5, -18], [7.5, 9.5, 0]], 0.13);
  const FIELD = `${NOISE}
    float gyri(vec3 p){                                  // winding folds: contour lines of a smooth, warped noise field
      vec3 q = p * 0.26;
      q += vec3(vnoise3(q * 1.6), vnoise3(q * 1.6 + 5.2), vnoise3(q * 1.6 + 9.7)) * 1.3;
      float f = vnoise3(q) * 0.75 + vnoise3(q * 2.1 + 3.) * 0.25;
      return abs(sin(f * 3.14159 * 7.));               // 0 on a sulcus, 1 on the crown of a gyrus
    }`;
  const brain = new THREE.Mesh(bg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: `${FIELD}
      varying vec3 vN, vW, vL; varying float vG;
      void main(){
        vec3 p = position;
        float g = gyri(p); vG = g;
        float onTop = smoothstep(-6.5, -2.5, p.y);
        p += normal * (sqrt(g) - 1.) * 0.42 * onTop;
        vL = position; vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      uniform float uAmt, uGlow, uPulse, uBrain; varying vec3 vN, vW, vL; varying float vG;
      void main(){
        vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
        float fr = pow(1. - abs(dot(N, V)), 2.2);
        float sul = smoothstep(0.32, 0.0, vG);
        vec3 c = vec3(0.45, 0.68, 0.82) * (0.035 + 0.42 * fr) * (0.55 + 0.6 * vG);
        c += vec3(0.5, 0.78, 0.9) * sul * (0.06 + 0.25 * fr);
        float vis = smoothstep(-11.0, -15.5, vL.z) * smoothstep(-2.5, 3.5, vL.y);         // the visual cortex, at the back
        float wave = 0.65 + 0.35 * sin(uPulse * 6.2831 * 2. - vL.z * 0.7);
        c = mix(c, c * 0.4, vis * uGlow);
        c += vec3(1.7, 1.05, 0.3) * vis * uGlow * wave * (0.25 + 0.75 * vG) * (0.35 + 0.65 * fr);
        gl_FragColor = vec4(c * uAmt * uBrain, 1.);
      }`,
  }));
  brain.renderOrder = 10;
  g.add(brain);

  // the visual pathway: glowing tubes with pulses running from the eyes to the back of the brain
  const pathMat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    vertexShader: 'attribute float aSeed; varying vec2 vUv; varying float vS; void main(){ vUv = uv; vS = aSeed; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uAmt, uPulse, uPath; varying vec2 vUv; varying float vS;
      void main(){
        float along = vUv.x;
        float reach = smoothstep(uPath * 1.15, uPath * 1.15 - 0.15, along);
        float p = smoothstep(0.85, 1.0, fract(along * 3. - uPulse * 2. + vS));
        vec3 c = vec3(1.4, 1.1, 0.45) * (0.25 + 1.6 * p) * reach;
        gl_FragColor = vec4(c * uAmt, 1.);
      }`,
  });
  const P3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const routes = [];
  for (const s of [1, -1]) {
    const e = EYES[s > 0 ? 1 : 0];
    for (const cross of [0, 1]) {                // half the fibres cross to the other side at the chiasm
      const side = cross ? -s : s;
      routes.push([P3(e.x, e.y, e.z - 1.1), P3(e.x * 0.75, -0.4, -3.0), P3(0.35 * s, -1.0, -5.2), P3(1.6 * side, -0.6, -7.2),
        P3(2.3 * side, -0.3, -8.8), P3(3.2 * side, 1.4, -10.6), P3(2.4 * side, 3.0, -13.2), P3(1.2 * side, 3.4, -14.3)]);
    }
  }
  routes.forEach((pts, i) => {
    const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.2, 10, false);
    tg.setAttribute('aSeed', new THREE.Float32BufferAttribute(new Float32Array(tg.attributes.position.count).fill(i * 0.23), 1));
    const m = new THREE.Mesh(tg, pathMat); m.renderOrder = 11; g.add(m);
  });
  return { group: g, U, shellF, shellB, brain };
}

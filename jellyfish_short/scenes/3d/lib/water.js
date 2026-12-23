// scenes/3d/lib/water.js -- the sea the jellyfish lives in, at the scale of millimetres (1 unit = 1 mm).
//   WU                 shared uniforms: time, the light from above, the water's colours, haze
//   LIGHT              GLSL: envC(dir) = the water seen in a direction; used by the backdrop, by reflections and by haze
//   buildWater()       { group, update(cam, t) }: backdrop with slow shafts of light, drifting marine snow with bokeh
// Colours: ink-dark slate with ivory light from above and a brown floor. No turquoise, no indigo.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

const col = (h) => ({ value: new THREE.Color(h) });
export const WU = {
  uT: { value: 0 }, uSun: { value: new THREE.Vector3(0.35, 0.86, -0.37).normalize() }, uSunC: { value: new THREE.Color('#FFEBD2').multiplyScalar(2.6) },
  uUp: col('#9A9C96'), uMid: col('#222B2E'), uLow: col('#120E0B'), uGlowC: col('#F1DEC2'),
  uRays: { value: 1 }, uGlowK: { value: 1 }, uHaze: { value: 0.0 }, uSnowA: { value: 1 }, uH: { value: 1920 }, uFocus: { value: 12 }, uBok: { value: 1 }, uTilt: { value: 0 },
};
export const LIGHT = `
  uniform vec3 uSun, uSunC, uUp, uMid, uLow, uGlowC; uniform float uGlowK, uTilt;
  vec3 envC(vec3 d){
    float y = d.y + uTilt; vec3 c = mix(uMid, uUp, pow(smoothstep(-0.05, 1.05, y), 1.7)); c = mix(c, uLow, smoothstep(0.10, -0.75, y));
    float s = max(dot(d, uSun), 0.); return c + uGlowC * uGlowK * (0.10 * pow(s, 3.) + 0.32 * pow(s, 14.) + 0.55 * pow(s, 90.));
  }`;

export function buildWater({ snow = 1500, box = 46, seed = 5 } = {}) {
  const group = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: WU,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 900., 1.); gl_Position = p.xyww; gl_Position.z = p.w * 0.99999; }',
    fragmentShader: `uniform float uT, uRays; varying vec3 vD; ${NOISE} ${LIGHT}
      void main(){ vec3 d = normalize(vD); vec3 c = envC(d);
        // shafts of light: noise in the angle around the sun, slowly changing, strongest near the surface
        vec3 a = normalize(cross(uSun, vec3(0.31, 0.12, 0.94))), b = cross(uSun, a); float s = max(dot(d, uSun), 0.); vec2 q = vec2(dot(d, a), dot(d, b)); float an = atan(q.y, q.x), r = length(q);
        float w = vnoise(vec2(an * 5. + 11., uT * .16)) * vnoise(vec2(an * 13. - 4., 7. - uT * .23)) + .35 * vnoise(vec2(an * 31., uT * .3 + 3.)) * vnoise(vec2(an * 9., 3. + uT * .12));
        c += uGlowC * uRays * w * smoothstep(-.35, 1., d.y + uTilt) * (.55 * pow(s, 2.) + .40 * pow(s, 7.)) * smoothstep(0.02, .35, r);
        c *= .86 + .28 * fbm(d.xy * 2.3 + vec2(uT * .02, 4.) + d.z);
        gl_FragColor = vec4(c, 1.); }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -100; group.add(dome);
  // marine snow: soft specks and a few bigger flakes, wrapped in a box around the camera
  const r = mulberry(seed), P = new Float32Array(snow * 3), S = new Float32Array(snow * 3);
  for (let i = 0; i < snow; i++) { P.set([r(), r(), r()], i * 3); S.set([0.02 + 0.06 * r() ** 4 + (r() < 0.03 ? 0.09 : 0), r(), r()], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 3)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  const U = { ...WU, uBox: { value: box }, uC: { value: new THREE.Vector3() }, uDrift: { value: new THREE.Vector3(0.25, -0.35, 0.1) } };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: `attribute vec3 aS; uniform float uT, uBox, uH, uFocus, uBok; uniform vec3 uC, uDrift; varying float vA; varying vec2 vR;
      void main(){ vec3 p = position * uBox + uDrift * uT + .35 * vec3(sin(uT * .7 + aS.y * 40.), cos(uT * .5 + aS.z * 40.), sin(uT * .6 + aS.y * 17.));
        p = mod(p - uC + .5 * uBox, uBox) - .5 * uBox; vec3 e = smoothstep(.5, .40, abs(p) / uBox); p += uC;
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float z = max(-mv.z, 1e-3); float k = uH * projectionMatrix[1][1] * .5 / z;
        float s = aS.x * k * 2., coc = uBok * abs(z - uFocus) / z * uH * .006; float ps = clamp(sqrt(s * s + coc * coc), 0., 90.);
        vA = e.x * e.y * e.z * min(1., s * s / max(ps * ps, 1e-3)) * smoothstep(1.2, 3.5, z); vA = max(vA, 0.) * (.5 + .8 * aS.z); vR = aS.yz; gl_PointSize = mv.z > -.3 ? 0. : ps + 1.; }`,
    fragmentShader: `uniform float uSnowA; ${LIGHT} varying float vA; varying vec2 vR;
      void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = length(q), a = smoothstep(1., .55, r) * (.75 + .25 * smoothstep(.4, .9, r)); gl_FragColor = vec4(vec3(1., .93, .84) * a * vA * uSnowA * .40, 0.); }` }));
  pts.frustumCulled = false; pts.renderOrder = 60; group.add(pts);
  return { group, dome, pts, update(cam) { U.uC.value.copy(cam.position); } };
}

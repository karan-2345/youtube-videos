// scenes/3d/lib/studio.js -- the dark product studio: a graded backdrop with two coloured glows (teal and amber, the
// rim lights' colours), soft out-of-focus bokeh discs for depth, and a glossy floor that fades into the dark.
import * as THREE from 'three';
import { NOISE } from './common.js';

export function buildStudio(P, rnd) {
  const g = new THREE.Group();
  const U = {
    uTop: { value: new THREE.Color(P.studio_top) }, uLow: { value: new THREE.Color(P.studio_low) },
    uGlowA: { value: new THREE.Color(0.02, 0.22, 0.26) }, uDirA: { value: new THREE.Vector3(0.75, 0.25, -0.6).normalize() },
    uGlowB: { value: new THREE.Color(0.30, 0.14, 0.03) }, uDirB: { value: new THREE.Vector3(-0.8, -0.1, -0.55).normalize() },
    uAmt: { value: 1 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 64, 32), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE}
      uniform vec3 uTop, uLow, uGlowA, uGlowB, uDirA, uDirB; uniform float uAmt; varying vec3 vD;
      void main(){
        vec3 c = mix(uLow, uTop, smoothstep(-0.5, 0.7, vD.y));
        float a = max(dot(vD, uDirA), 0.), b = max(dot(vD, uDirB), 0.);
        c += uGlowA * (pow(a, 5.) * 1.4 + pow(a, 1.5) * 0.25);
        c += uGlowB * (pow(b, 5.) * 1.4 + pow(b, 1.5) * 0.25);
        c *= 0.92 + 0.08 * vnoise3(vD * 6.);
        gl_FragColor = vec4(c * uAmt, 1.);
      }`,
  }));
  sky.renderOrder = -10;
  g.add(sky);

  // bokeh: big soft discs far behind the subject (out-of-focus city lights in a dark studio)
  const N = 70, pos = new Float32Array(N * 3), sz = new Float32Array(N), hue = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2, r = 60 + rnd() * 160;
    pos.set([Math.cos(a) * r, (rnd() - 0.4) * 120, -80 - rnd() * 160], i * 3);
    sz[i] = 30 + rnd() * 90; hue[i] = rnd();
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  bg.setAttribute('aSize', new THREE.BufferAttribute(sz, 1));
  bg.setAttribute('aHue', new THREE.BufferAttribute(hue, 1));
  const BU = { uAmt: { value: 0.6 }, uTime: { value: 0 }, uScale: { value: 1 } };
  const bokeh = new THREE.Points(bg, new THREE.ShaderMaterial({
    uniforms: BU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSize, aHue; uniform float uTime, uScale; varying vec3 vC;
      void main(){
        vec3 p = position + vec3(sin(uTime + aHue * 30.) * 6., cos(uTime * 1.3 + aHue * 20.) * 4., 0.);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = aSize * uScale * (300. / -mv.z);
        vC = mix(vec3(0.15, 0.85, 0.9), vec3(1.0, 0.62, 0.22), step(0.55, aHue)) * (0.4 + 0.6 * fract(aHue * 7.3));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float uAmt; varying vec3 vC;
      void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) * 2.; if (d > 1.) discard;
        float a = smoothstep(1., 0.82, d) * (0.55 + 0.45 * smoothstep(0.5, 0.95, d));
        gl_FragColor = vec4(vC * a * 0.09 * uAmt, 1.); }`,
  }));
  bokeh.frustumCulled = false; bokeh.renderOrder = -9;
  g.add(bokeh);

  // floor: a dark mirror-ish disc with a soft pool of light, fading out at the edges
  const FU = { uAmt: { value: 1 }, uPool: { value: new THREE.Color(0.10, 0.13, 0.17) } };
  const floor = new THREE.Mesh(new THREE.CircleGeometry(60, 96), new THREE.ShaderMaterial({
    uniforms: FU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uAmt; uniform vec3 uPool; varying vec2 vP;
      void main(){ float r = length(vP); vec3 c = uPool * exp(-r * r / 90.);
        gl_FragColor = vec4(c, smoothstep(60., 10., r) * uAmt); }`,
  }));
  floor.rotation.x = -Math.PI / 2; floor.renderOrder = -8;
  g.add(floor);
  return { group: g, U, BU, FU, sky, bokeh, floor };
}

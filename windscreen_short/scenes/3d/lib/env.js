// scenes/3d/lib/env.js -- soft studio surroundings for reflections and ambient light: a warm gradient with softboxes.
//   makeEnv(renderer, { top, mid, low, boxes: [[dir, size, colour, strength], ...] }) -> PMREM texture
//   backdrop({ top, mid, low, blobs }) -> a big blurred background with out-of-focus lights
import * as THREE from 'three';
import { NOISE } from './common.js';

const FRAG = (n) => `varying vec3 vD; uniform vec3 uA, uB, uC; ${n ? `uniform vec4 uD[${n}]; uniform vec3 uE[${n}];` : ''} ${NOISE}
  void main(){ vec3 d = normalize(vD); vec3 c = mix(uB, uA, smoothstep(.0, .9, d.y)); c = mix(c, uC, smoothstep(.05, -.7, d.y));
  ${n ? `for (int i = 0; i < ${n}; i++) { float a = acos(clamp(dot(d, normalize(uD[i].xyz)), -1., 1.)); c += uE[i] * smoothstep(uD[i].w, uD[i].w * .72, a); }` : ''} gl_FragColor = vec4(c, 1.); }`;
function sky({ top, mid, low, boxes = [] }) {
  const n = boxes.length, m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { uA: { value: new THREE.Color(top) }, uB: { value: new THREE.Color(mid) }, uC: { value: new THREE.Color(low) },
    uD: { value: boxes.map(([d, s]) => new THREE.Vector4(...d, s)) }, uE: { value: boxes.map(([, , c, k]) => new THREE.Color(c).multiplyScalar(k)) } },
  vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(modelViewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .99999; }', fragmentShader: FRAG(n) });
  const o = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), m); o.frustumCulled = false; o.renderOrder = -100; return o;
}
export function makeEnv(renderer, spec) { const p = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(); s.add(sky(spec)); const t = p.fromScene(s, 0.01, 0.1, 100).texture; p.dispose(); return t; }
export const backdrop = (spec) => sky(spec);
/** a lamp with a soft shadow */
export function lamp(color, k, pos, size, map = 2048, far = 200) { const l = new THREE.DirectionalLight(color, k); l.position.set(...pos); l.castShadow = true; l.shadow.mapSize.set(map, map); const c = l.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 0.5; c.far = far; l.shadow.bias = -0.0005; l.shadow.normalBias = size * 0.002; l.shadow.radius = 5; return l; }

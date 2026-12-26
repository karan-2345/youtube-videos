// scenes/3d/lib/tube.js -- the opening the ring comes from: a glass tube with the solver's own lip, a clamp that holds it, and the piston
// that gives the push. Units: tube bore = 1, lip at y = 0, the tube runs down.
import * as THREE from 'three';
import { WU, LIGHT } from './water.js';

const V2 = (x, y) => new THREE.Vector2(x, y);
export const T_P = 2.15, T_R = .25, P0 = -2.95;
const s = (x) => .5 - .5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
export const push = (t) => s(t / T_R) * (1 - s((t - T_P) / T_R));                 // the piston's speed, as in tools/ring2d.py
export function stroke(t) { let a = 0; const n = 240, h = Math.max(0, Math.min(t, T_P + T_R)) / n; for (let i = 0; i < n; i++) a += push((i + .5) * h) * h; return a; }

function glass(side) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...WU, uG: { value: 1 } },
    vertexShader: 'varying vec3 vN, vW; varying float vY; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vY = position.y; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uG; varying vec3 vN, vW; varying float vY; ${LIGHT}
      void main(){ vec3 v = normalize(vW - cameraPosition), n = normalize(vN); if (dot(n, v) > 0.) n = -n; float nv = max(-dot(n, v), 0.), F = .02 + .98 * pow(max(1. - nv, 0.), 4.);
        vec3 r = reflect(v, n); vec3 env = envC(r) * 1.5; float sp = pow(max(dot(r, uSun), 0.), 220.) * 5. + pow(max(dot(r, normalize(vec3(.75, .35, .55))), 0.), 500.) * 2.5;
        float edge = pow(max(1. - nv, 0.), 2.2); vec3 c = env * F + vec3(1., .97, .92) * sp * .55 + vec3(.42, .60, .72) * edge * .20 * uDim; float a = clamp(.03 + .30 * edge, 0., 1.);
        float f = smoothstep(-5.2, -3.6, vY); gl_FragColor = vec4(c * uG * f, a * uG * f); }` });
}

export function buildTube(env) {
  const g = new THREE.Group(), prof = [], out = (y) => .512 + Math.min(.045, .012 + Math.max(-y, 0) * .16);
  for (let i = 0; i <= 60; i++) { const y = -5.2 * (1 - i / 60) ** 1.8; prof.push(V2(out(y), y)); }
  const lip = []; for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10; lip.push(V2(.512 + .012 * Math.cos(a), .012 * Math.sin(a) * .8)); }
  const inner = [V2(.5, 0), V2(.5, -5.2)], geo = new THREE.LatheGeometry([...prof.slice(0, -1), ...lip, ...inner], 160); geo.computeVertexNormals();
  const back = new THREE.Mesh(geo, glass(THREE.BackSide)), front = new THREE.Mesh(geo, glass(THREE.FrontSide)); back.renderOrder = 8; front.renderOrder = 40; g.add(back, front);
  const steel = new THREE.MeshStandardMaterial({ color: '#aeb6bb', metalness: 1, roughness: .28, envMap: env, envMapIntensity: 1.6 }), dark = new THREE.MeshStandardMaterial({ color: '#1b2024', metalness: .4, roughness: .45, envMap: env, envMapIntensity: 1.2 }), rubber = new THREE.MeshStandardMaterial({ color: '#d9dcdc', metalness: 0, roughness: .55, envMap: env, envMapIntensity: 1 });
  const lathe = (pts, m, seg = 96) => { const q = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => V2(x, y)), seg), m); return q; };
  // the piston: a steel head with two pale seals, on a rod
  const pis = new THREE.Group(); pis.add(lathe([[.0, -.26], [.40, -.26], [.47, -.23], [.485, -.20], [.485, -.02], [.47, 0], [0, 0]], steel), lathe([[.484, -.185], [.4965, -.175], [.4965, -.145], [.484, -.135]], rubber), lathe([[.484, -.085], [.4965, -.075], [.4965, -.045], [.484, -.035]], rubber), lathe([[.09, -5], [.09, -.25]], steel)); g.add(pis);
  // the clamp that holds the tube, with its screws
  const cl = new THREE.Group(), c = lathe([[.562, -.13], [.70, -.13], [.725, -.10], [.725, .10], [.70, .13], [.562, .13]], dark); cl.add(c, lathe([[.560, -.15], [.585, -.15], [.585, .15], [.560, .15]], rubber)); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + .2, b = new THREE.Mesh(new THREE.CylinderGeometry(.036, .036, .03, 6), steel); b.rotation.z = Math.PI / 2; const h = new THREE.Group(); h.add(b); b.position.x = .735; h.rotation.y = a; cl.add(h); }
  const arm = new THREE.Mesh(new THREE.BoxGeometry(5, .16, .22), dark); arm.position.set(3.2, 0, 0); const a2 = arm.clone(); a2.position.x = -3.2; cl.add(arm, a2); cl.position.y = -2.35; g.add(cl);
  return { group: g, clamp: cl, glass: [back, front], set(t) { const y = P0 + stroke(t); pis.position.y = y - .004; this.y = y; return y; } };
}

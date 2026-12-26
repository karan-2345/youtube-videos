// scenes/3d/lib/noir.js -- the film's black rooms: lacquer, plaster, panelling, brick, paper, a snowy window, dust in the lamplight, soft spotlights.
// Units: cm. Every texture is worked out from the surface's own position, and fades before it gets finer than a pixel.
import * as THREE from 'three';
import { NOISE, patch } from './common.js';

export const V3 = (x, y, z) => new THREE.Vector3(x, y, z), COL = (c) => new THREE.Color(c);
export const mesh = (geo, mat, x = 0, y = 0, z = 0, o = {}) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = o.cast ?? true; m.receiveShadow = o.recv ?? true; if (o.ro) m.renderOrder = o.ro; return m; };
const POS = { vHead: 'varying vec3 vQ; varying vec3 vQn;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vQ = position; vQn = normal;' }, fHead: 'varying vec3 vQ; varying vec3 vQn; float gRo = 1.; float gHt = 0.;' };
const BUMP = `#include <normal_fragment_maps>
  { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition); vec3 R1 = cross(sy, normal), R2 = cross(normal, sx); float dt = dot(sx, R1); vec3 g = sign(dt) * (dFdx(gHt) * R1 + dFdy(gHt) * R2); normal = normalize(abs(dt) * normal - g); }`;
/** a standard material whose colour, roughness (gRo multiplies it) and bump (gHt, cm) are written in GLSL from the local position vQ */
export function proc(opts, body, { uniforms = {}, head = '' } = {}) {
  return patch(new THREE.MeshPhysicalMaterial(opts), { uniforms, vHead: POS.vHead, vert: POS.vert, fHead: POS.fHead + head, frag: {
    '#include <color_fragment>': `#include <color_fragment>\n { vec3 p = vQ; vec3 c = diffuseColor.rgb; float fw = length(fwidth(p)); vec3 an = abs(vQn); vec2 q = an.y > .6 ? p.xz : an.z > .6 ? p.xy : p.zy; ${body} diffuseColor.rgb = c; }`,
    '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor *= gRo;', '#include <normal_fragment_maps>': BUMP } });
}
/** black piano lacquer over wood */
export const lacquer = (color = '#120406', o = {}) => proc({ color, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.06, ...o }, `float g = fbm(vec2(q.x * .05, q.y * .9)); c *= .55 + .9 * g; gRo = .8 + .5 * g; float d = vnoise(q * 3.1); gRo += .25 * smoothstep(.72, .9, d);`);
/** old plaster: blotches, fine trowel marks */
export const plaster = (color = '#2a1214', o = {}) => proc({ color, roughness: 0.92, ...o }, `float a = fbm(q * .035), b = fbm(q * .22 + 9.); c *= .55 + .75 * a + .25 * b; gHt = .22 * b + .05 * vnoise(q * 1.7) * (1. - smoothstep(.2, .7, fw));`);
export const brick = (color = '#5c1a18', { w = 21, h = 6.8, ...o } = {}) => proc({ color, roughness: 0.9, ...o }, `vec2 s = vec2(${w}.0, float(${h})); vec2 u = q / s; float row = floor(u.y); u.x += .5 * mod(row, 2.); vec2 id = vec2(floor(u.x), row), f = fract(u) * s; float m = min(min(f.x, s.x - f.x), min(f.y, s.y - f.y)); float e = 1. - smoothstep(.25, .55 + fw, m + .16 * (vnoise(q * 1.3) - .5));
  float n = h21(id + 3.), a = fbm(q * .30 + id), b = fbm(q * .02); c *= (.55 + .7 * n) * (.65 + .6 * a); c = mix(c, vec3(.16, .145, .14) * (.7 + .5 * a), e); c *= .7 + .6 * b; gHt = .5 * (1. - e) + .16 * a;`);
export const paper = (o = {}) => proc({ color: '#e9dfd6', roughness: 0.94, ...o }, `float a = fbm(q * .6), b = fbm(q * .11 + 3.); c *= .84 + .14 * a + .12 * b;`);
export const flat = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.6, ...o });

/** text or drawings on a canvas, as a texture: draw(x, W, H) */
export function canvasTex(W, H, draw) { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); draw(x, W, H); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t; }
export const type = (x, s, px, py, size, color = '#fff', o = {}) => { x.font = `700 ${size}px Gelasio`; x.textAlign = o.align || 'center'; x.textBaseline = 'middle'; x.letterSpacing = o.sp || '0px'; x.fillStyle = color; x.fillText(s, px, py); };

/** a spotlight with a soft shadow, aimed */
export function spot(color, k, pos, tgt, { angle = 0.5, pen = 0.7, map = 1024, near = 2, far = 600, decay = 2, cast = true, radius = 4 } = {}) {
  const l = new THREE.SpotLight(color, k, 0, angle, pen, decay); l.position.set(...pos); l.target.position.set(...tgt); l.castShadow = cast; l.shadow.mapSize.set(map, map); l.shadow.camera.near = near; l.shadow.camera.far = far; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.12; l.shadow.radius = radius; return l;
}
/** dust in the light: n points in a box, drifting; brighter near `lamp` */
export function motes(n, box, { size = 0.05, seed = 3, color = '#ffd9c4', reach = 14 } = {}) {
  const P = new Float32Array(n * 3), S = new Float32Array(n); let s = seed * 7919 + 1; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < n; i++) { P[i * 3] = r(); P[i * 3 + 1] = r(); P[i * 3 + 2] = r(); S[i] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1));
  const U = { uT: { value: 0 }, uLo: { value: V3(...box[0]) }, uHi: { value: V3(...box[1]) }, uSz: { value: size }, uC: { value: COL(color) }, uK: { value: 1 }, uLamp: { value: V3(0, 15, 0) }, uR: { value: reach }, uPx: { value: 1920 }, uWind: { value: V3(0.12, 0.35, 0.05) } };
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `attribute float aS; varying float vA; uniform vec3 uLo, uHi, uLamp, uWind; uniform float uT, uSz, uR, uPx; void main(){ vec3 q = fract(position + uWind * uT * (.4 + aS) / (uHi - uLo)); vec3 e = min(q, 1. - q); vec3 p = mix(uLo, uHi, q); p += .35 * vec3(sin(uT * (.5 + aS) + aS * 40.), 0., cos(uT * (.4 + aS) + aS * 71.)); vec4 w = modelMatrix * vec4(p, 1.);
    vec4 mv = viewMatrix * w; gl_Position = projectionMatrix * mv; float d = length(w.xyz - uLamp); vA = uR * uR / (uR * uR + d * d * 4.) * smoothstep(0., .08, min(e.x, min(e.y, e.z))); float s = uSz * (.4 + aS * aS * 1.4) * projectionMatrix[1][1] * uPx * .5 / max(-mv.z, .1); vA *= min(1., s * s / 4.); gl_PointSize = mv.z > -1. ? 0. : clamp(s, 2., 26.); }`,
  fragmentShader: 'varying float vA; uniform vec3 uC; uniform float uK; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uC * uK, vA * smoothstep(1., .1, r)); }' })); m.frustumCulled = false; m.renderOrder = 40; m.userData.U = U; return m;
}
/** a soft glow behind things (a wall that catches a lamp): additive card facing +z */
export function glow(color, w, h, k = 1) { const U = { uC: { value: COL(color) }, uK: { value: k } }; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vU; uniform vec3 uC; uniform float uK; void main(){ float r = length(vU); float a = max(0., 1. - r); gl_FragColor = vec4(uC * uK * a * a * (3. - 2. * a), 1.); }' })); m.userData.U = U; return m; }
/** what is outside a window at night: snow falling through a street lamp's light, three depths of it. day 0..1 brightens the sky */
export function snowPane(w, h) { const U = { uT: { value: 0 }, uDay: { value: 0 }, uA: { value: w / h }, uSnow: { value: 1 }, uK: { value: 1 } }; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vU; uniform float uT, uDay, uA, uSnow, uK; ${NOISE}
  void main(){ vec2 p = vec2(vU.x * uA, vU.y); vec3 nt = mix(vec3(.055, .060, .075), vec3(.012, .013, .020), vU.y), dy = mix(vec3(.95, .80, .72), vec3(.62, .66, .74), smoothstep(0., .8, vU.y)); vec3 c = mix(nt, dy, uDay);
    float roof = .20 + .10 * step(.5, fract(p.x * 1.3 + .2)) + .05 * step(.6, fract(p.x * 2.7)); c = mix(c, mix(vec3(.010, .009, .012), vec3(.20, .17, .17), uDay), smoothstep(roof + .004, roof - .004, vU.y)); vec2 wq = fract(p * vec2(9., 11.)); float win = step(.35, wq.x) * step(wq.x, .7) * step(.3, wq.y) * step(wq.y, .75) * step(.62, h21(floor(p * vec2(9., 11.)))) * step(vU.y, roof - .03); c += win * vec3(.9, .42, .22) * (1. - uDay) * .55;
    float s = 0.; for (int i = 0; i < 4; i++) { float f = float(i), z = 11. + 7. * f; vec2 q = p * z + vec2(sin(uT * .6 + f * 2.) * .35 + f * 3.7, uT * (2.6 - .25 * f)); vec2 id = floor(q); vec2 o = vec2(h21(id + f * 17.), h21(id + 51. + f)) * .6 + .2; float r = length(fract(q) - o); s += smoothstep(.075 + .035 * h21(id + 9.), .01, r) * step(.55, h21(id + 77.)) * (.85 - .16 * f); }
    c += s * uSnow * mix(vec3(.55, .56, .62), vec3(.5), uDay); gl_FragColor = vec4(c * uK, 1.); }` })); m.userData.U = U; return m; }

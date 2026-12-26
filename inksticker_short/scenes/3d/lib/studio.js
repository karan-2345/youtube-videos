// scenes/3d/lib/studio.js -- the shop counter by the window: slate in daylight, tins far behind it (always out of focus), and the
// same counter with the lights out. Also what everything reflects: `day` (a room with one great window) and `night` (a black
// studio with two long soft lights, in which copper and silicon shine).
import * as THREE from 'three';
import { mulberry, tint, mesh, NOISE } from './common.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const basic = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
export function buildEnvs(renderer) {
  const box = (s) => (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); s.add(q); return q; };
  const room = (lo, hi) => new THREE.Mesh(new THREE.BoxGeometry(30, 22, 30), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vP; void main(){ float h = vP.y / 11.; gl_FragColor = vec4(mix(vec3(${lo}), vec3(${hi}), smoothstep(-.9, .9, h)), 1.); }` }));
  const a = new THREE.Scene(), A = box(a); a.add(room('.10, .10, .105', '.40, .42, .45')); const day = basic('#f3f6ff', 11), bar = basic('#14171a');
  for (let i = 0; i < 2; i++) { A(.1, 13, 6, -14.6, 2.5, -4 + i * 8, day); for (let k = 0; k < 4; k++) A(.2, .24, 6.2, -14.45, -2 + k * 3.0, -4 + i * 8, bar); A(.2, 13, .22, -14.45, 2.5, -4 + i * 8, bar); }
  A(10, .1, 5, 2, 10.6, 2, basic('#fff8ee', 3.2)); A(.1, 7, 4, 14.6, 1, 4, basic('#ffeeda', 1.6)); A(8, 8, .1, 0, 3, 14.6, basic('#e9edf2', .9));
  const n = new THREE.Scene(), B = box(n); n.add(room('.004, .004, .005', '.014, .015, .017')); B(1.0, .1, 16, -5.5, 10.5, 0, basic('#ffffff', 16)); B(.1, 10, .9, 14.5, 2, -6, basic('#fff1ea', 12)); B(.1, 6, .5, -14.5, 1, 6, basic('#ffffff', 6)); B(9, .8, .1, 1, 5.5, -14.5, basic('#ffffff', 5)); B(5, 5, .1, 6, 7, 14.5, basic('#ffd9d2', .5));
  const g = new THREE.PMREMGenerator(renderer), r = { day: g.fromScene(a, .02, .1, 100).texture, night: g.fromScene(n, .012, .1, 100).texture }; g.dispose(); return r;
}

/** noise as a small tiling texture */
export function grainTex(seed = 4, n = 256, oct = [6, 14, 40, 96]) {
  const R = mulberry(seed), a = new Uint8Array(n * n * 4), L = oct.map((m) => { const g = Float32Array.from({ length: m * m }, R); return (x, y) => { const fx = x * m, fy = y * m, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p, r) => g[(r % m) * m + p % m]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, x = i / n, y = j / n; for (let c = 0; c < 4; c++) a[k + c] = 255 * L[c](x, y); }
  const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** a standard material with a noise bump and a noise in its roughness, sampled by the object's own position */
export function cast(o, { tex, k = 1.6, bump = .25, rough = .2, dirt = 0, ext = '' } = {}) {
  const m = new THREE.MeshStandardMaterial(o); m.onBeforeCompile = (sh) => {
    sh.uniforms.tG = { value: tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOP; varying vec3 vON; uniform sampler2D tG; vec4 gT;
      vec4 tri(vec3 p){ vec3 w = pow(abs(normalize(vON)), vec3(4.)); w /= w.x + w.y + w.z; return texture2D(tG, p.yz) * w.x + texture2D(tG, p.xz) * w.y + texture2D(tG, p.xy) * w.z; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n gT = tri(vOP * ${k.toFixed(4)}); roughnessFactor = clamp(roughnessFactor + (gT.g * .6 + gT.b * .4 - .5) * ${rough.toFixed(3)} * 2., .04, 1.); diffuseColor.rgb *= 1. + (gT.r - .5) * ${(dirt * 2).toFixed(3)}; ${ext}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { float h = gT.b * .6 + gT.a * .4; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g * ${(bump * .06).toFixed(4)}); }`);
  }; const key = 'cast' + [k, bump, rough, dirt, ext.length].join('_'); m.customProgramCacheKey = () => key; return m;
}

/** a tea or coffee tin: a square body with soft edges and a lid; its front face is at z = d/2 */
export function tinGeo(w = 8.6, h = 12.6, d = 6.4) {
  const body = new RoundedBoxGeometry(w, h, d, 6, .55).translate(0, h / 2, 0), lid = new RoundedBoxGeometry(w + .16, 1.9, d + .16, 6, .5).translate(0, h + .35, 0), bead = new RoundedBoxGeometry(w + .30, .22, d + .30, 3, .1).translate(0, h - .55, 0), foot = new RoundedBoxGeometry(w + .10, .3, d + .10, 3, .12).translate(0, .16, 0);
  return mergeGeometries([body, lid, bead, foot].map((g) => (g.index ? g.toNonIndexed() : g)));
}

/** the room behind the counter: soft, dark, with a glow of windows; drawn already out of focus */
export function buildRoom(G) {
  const U = { uDay: { value: 1 }, tG: { value: G } };
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(260, 150), new THREE.ShaderMaterial({ uniforms: U, depthWrite: true, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uDay; uniform sampler2D tG; float bx(vec2 p, vec2 c, vec2 h, float s){ vec2 d = abs(p - c) - h; return smoothstep(s, -s, max(d.x, d.y)); }
      void main(){ vec3 c = mix(vec3(.085, .090, .095), vec3(.21, .22, .235), smoothstep(-20., 60., vP.y)); c *= .85 + .3 * texture2D(tG, vP * .004).r;
        for (int i = 0; i < 4; i++) { float y = 4. + 19. * float(i); c = mix(c, vec3(.05, .052, .056), bx(vP, vec2(20., y), vec2(62., .8), 1.6)); for (int k = 0; k < 9; k++) { float h = fract(sin(float(i * 9 + k) * 12.98) * 43758.5); vec3 q = h < .34 ? vec3(.34, .028, .036) : h < .62 ? vec3(.44, .43, .41) : h < .82 ? vec3(.13, .15, .16) : vec3(.25, .26, .27); float x = -36. + 13.6 * float(k) + 3. * h; c = mix(c, q * (.7 + .4 * smoothstep(-6., 6., x - vP.x)), bx(vP, vec2(x, y + 6.2 + h), vec2(3.6 + h, 5.0 + 1.2 * h), 1.7) * .9); } }
        c += vec3(1.05, 1.12, 1.22) * (bx(vP, vec2(-62., 34.), vec2(17., 40.), 5.) * 1.3 + .22 * exp(-abs(vP.x + 62.) * .035)); gl_FragColor = vec4(c * uDay, 1.); }` })); wall.position.set(0, 20, -62);
  return { mesh: wall, U };
}

// honed stone: round and long mineral grains of three sizes, each fading out before it gets smaller than a pixel
const STONE = `vec4 g2 = tri(vOP * .021); vec2 sq = abs(vON.y) > .5 ? vOP.xz : vOP.xy; float fw = max(length(dFdx(sq)), length(dFdy(sq))); vec3 grain = vec3(0.);
  for (int o = 0; o < 3; o++) { float sc = o == 0 ? 4.1 : o == 1 ? 9.3 : 21.; vec2 p = sq * sc + float(o) * 7.31, id = floor(p); float px = fw * sc;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 c = id + vec2(float(x), float(y)); vec3 q = fract(vec3(c.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); q = fract((q.xxy + q.yzz) * q.zyx);
      float an = q.z * 6.28, r = .05 + .26 * q.x * q.x; vec2 d = p - c - .15 - .7 * q.xy; d = vec2(d.x * cos(an) + d.y * sin(an), d.y * cos(an) - d.x * sin(an)) * vec2(1., 1.25 + .9 * q.y); float k = length(d);
      float a = smoothstep(r + max(px, .03), r - max(px, .03), k) * step(.42, fract(q.z * 7.7)) * min(1., r / max(px, 1e-4)); grain += a * mix(vec3(-.010), mix(vec3(.040, .041, .043), vec3(.066, .062, .057), q.y), step(.3, fract(q.x * 9.1))) * (o == 0 ? .8 : o == 1 ? .9 : .7); } }
  diffuseColor.rgb = max(diffuseColor.rgb * (.84 + .32 * g2.b) + grain, vec3(.006));`;
export function buildCounter(G) {
  const m = cast({ color: '#2a2a2c', roughness: .52, metalness: 0 }, { tex: G, k: .030, bump: .5, rough: .22, dirt: .16, ext: STONE });
  const q = mesh(new THREE.BoxGeometry(150, 4, 90, 30, 1, 18), m, false, true); q.position.set(0, -2.0, -14); return q;
}

/** what the key light throws: a plain soft window, or a window with leaves in front of it */
export function gobo(kind, n = 512) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), R = mulberry(kind === 'leaves' ? 5 : 2); x.fillStyle = kind === 'leaves' ? '#2b2b2b' : '#fff'; x.fillRect(0, 0, n, n);
  if (kind === 'leaves') { x.filter = 'blur(5px)'; x.fillStyle = '#fff'; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) x.fillRect(-30 + i * 200, -20 + j * 190, 176, 166); x.filter = 'blur(3px)'; x.fillStyle = '#3a3a3a'; for (let i = 0; i < 44; i++) { const px = n * R(), py = n * R(), a = R() * 6.28, L = 38 + 46 * R(); x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * .5, -L * .26, L, 0); x.quadraticCurveTo(L * .5, L * .26, 0, 0); x.fill(); x.restore(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

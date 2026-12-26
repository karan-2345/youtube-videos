// scenes/3d/lib/studio.js -- the test hall: daylight from tall windows, dark machines far behind (always out of focus), a
// slate bench, and the reflections (env map) every piece of steel, brass and glass in the film lives from.
import * as THREE from 'three';
import { mulberry, tint } from './common.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BENCH = -6.05;                                        // the bench top (world units: one unit = ten channel widths)
const basic = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });

/** what the metal reflects: a dim room, one great window on the left, a soft ceiling light, a gradient card behind the camera */
export function buildEnv(renderer) {
  const s = new THREE.Scene(), add = (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); s.add(q); return q; };
  const room = new THREE.Mesh(new THREE.BoxGeometry(30, 22, 30), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vP; void main(){ float h = vP.y / 11.; vec3 c = mix(vec3(.030, .036, .042), vec3(.20, .235, .27), smoothstep(-.9, .9, h)); if (vP.z > 14.9) c = mix(vec3(.055, .062, .07), vec3(1.05, 1.10, 1.16), smoothstep(-.35, .75, h + .10 * vP.x / 15.)); if (vP.y < -10.9) c = vec3(.045, .046, .05); gl_FragColor = vec4(c, 1.); }` })); s.add(room);
  const day = basic('#eaf2ff', 10), bar = basic('#101316');
  for (let i = 0; i < 2; i++) { add(.1, 13, 5, -14.6, 1.5, -3 + i * 8.5, day); for (let k = 0; k < 5; k++) add(.2, .28, 5.2, -14.45, -4 + k * 2.8, -3 + i * 8.5, bar); for (let k = 0; k < 2; k++) add(.2, 13, .22, -14.45, 1.5, -4 + i * 8.5 + k * 2, bar); }
  add(9, .1, 1.6, 1, 10.6, 6, basic('#fff6ea', 9)); add(.1, 6, 2.2, 14.6, 2, 4, basic('#ffe9d0', 2.6)); add(1.1, 9, .1, 8.5, 1, 14.6, basic('#f3f7ff', 5));
  add(7, 7, .1, -9.5, -5.2, 13.6, basic('#dfe8f2', 1.15)); add(6, 5, .1, 7.5, -6.5, 13.6, basic('#dfe8f2', .8));     // low cards: what a face seen from above and from the side reflects
  // env: for brass, glass and iron; steel: the same room, blurred first, or a flat satin face shows the coarse map as squares
  const g = new THREE.PMREMGenerator(renderer), env = g.fromScene(s, 0.012, .1, 100).texture, steel = g.fromScene(s, 0.13, .1, 100).texture; g.dispose(); return { env, steel };
}

/** noise as a small tiling texture, for cast iron, slate and plaster */
export function grainTex(seed = 4, n = 256, oct = [6, 14, 40, 96]) {
  const R = mulberry(seed), a = new Uint8Array(n * n * 4), L = oct.map((m) => { const g = Float32Array.from({ length: m * m }, R); return (x, y) => { const fx = x * m, fy = y * m, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p, r) => g[(r % m) * m + p % m]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, x = i / n, y = j / n; a[k] = 255 * L[0](x, y); a[k + 1] = 255 * L[1](x, y); a[k + 2] = 255 * L[2](x, y); a[k + 3] = 255 * L[3](x, y); }
  const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** a standard material with a noise bump and a noise in its roughness, sampled by the object's own position (no uv needed) */
export function cast(o, { tex, k = 1.6, bump = .25, rough = .2, dirt = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial(o); m.onBeforeCompile = (sh) => {
    sh.uniforms.tG = { value: tex };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOP; varying vec3 vON; uniform sampler2D tG; vec4 gT;
      vec4 tri(vec3 p){ vec3 w = pow(abs(normalize(vON)), vec3(4.)); w /= w.x + w.y + w.z; return texture2D(tG, p.yz) * w.x + texture2D(tG, p.xz) * w.y + texture2D(tG, p.xy) * w.z; }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n gT = tri(vOP * ${k.toFixed(3)}); roughnessFactor = clamp(roughnessFactor + (gT.g * .6 + gT.b * .4 - .5) * ${rough.toFixed(3)} * 2., .04, 1.); diffuseColor.rgb *= 1. + (gT.r - .5) * ${(dirt * 2).toFixed(3)};`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { float h = gT.b * .6 + gT.a * .4; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g * ${(bump * .06).toFixed(4)}); }`);
  }; const key = 'cast' + [k, bump, rough, dirt].join('_'); m.customProgramCacheKey = () => key; return m;
}

export function buildHall(G) {
  const g = new THREE.Group(), R = mulberry(12);
  // the wall and its windows glow by themselves: they are far out of focus
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(90, 50), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform sampler2D tG; float win(vec2 p, float w, float h){ vec2 q = abs(p) - vec2(w, h); float r = length(vec2(p.x, max(p.y - h, 0.))) - w; return p.y > h ? r : max(q.x, q.y); }
      void main(){ vec3 c = mix(vec3(.050, .064, .074), vec3(.135, .160, .178), smoothstep(-14., 12., vP.y)); c *= .8 + .4 * texture2D(tG, vP * .03).r; if (vP.y < -6.) c = mix(c, vec3(.040, .048, .054), .85);
        for (int i = 0; i < 5; i++) { vec2 p = vP - vec2(-24. + 11.5 * float(i), 4.5); float d = win(p, 2.9, 6.4); c += vec3(.30, .37, .44) * .55 * exp(-max(d, 0.) * .55); if (d < 0.) { float b = min(abs(fract(p.x / 1.93 + .5) - .5) * 1.93, abs(fract(p.y / 2.1) - .5) * 2.1); c = mix(vec3(.05, .06, .07), vec3(.92, 1.07, 1.24) * (.62 + .5 * smoothstep(-7., 9., p.y)), smoothstep(.09, .16, b) * smoothstep(0., -.25, d)); } }
        gl_FragColor = vec4(c, 1.); }`, uniforms: { tG: { value: G } } })); wall.position.set(0, 2, -27); g.add(wall);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 40).rotateX(-Math.PI / 2), basic('#2a3136', .55)); floor.position.set(0, -12.5, -10); g.add(floor);
  // machines of the hall: lathes, a drill, shelves of pipes, lamps. Flat dark shapes with a lit edge are enough at this blur
  const B = [], bx = (w, h, d, x, y, z, c) => { const q = new THREE.BoxGeometry(w, h, d).translate(x, y, z); B.push(tint(q, c)); }, cy = (r, h, x, y, z, c, ax = 'y') => { const q = new THREE.CylinderGeometry(r, r, h, 14); if (ax === 'x') q.rotateZ(Math.PI / 2); q.translate(x, y, z); B.push(tint(q, c)); };
  for (const [x, s] of [[-13, 1], [12.5, .92]]) { bx(9 * s, 1.1, 2.4, x, -7.6, -17, '#1f2c2b'); bx(2.6 * s, 3.2, 2.6, x - 3.1 * s, -5.7, -17, '#263634'); cy(1.15 * s, .7, x - 1.4 * s, -5.0, -16.4, '#8d9499', 'x'); bx(1.5 * s, 1.5, 2.2, x + 2.8 * s, -6.2, -17, '#263634'); bx(1.4, 4, 2, x - 3.2 * s, -10.2, -17, '#1a2423'); bx(1.4, 4, 2, x + 3 * s, -10.2, -17, '#1a2423'); cy(.07, 5.6 * s, x + .7 * s, -6.5, -15.7, '#a9afb3', 'x'); }
  bx(1.2, 13, 1.4, 7.0, -6, -20, '#24302f'); bx(3, 2.6, 2.4, 7.0, .3, -19.4, '#31413f'); cy(.32, 3, 7.0, -2.4, -18.6, '#b3b9bd'); bx(3.4, .5, 3, 7.0, -5.9, -19, '#2b3735');
  for (let k = 0; k < 4; k++) { bx(8, .18, 1.6, -21, -8 + k * 3.1, -22, '#2f3a40'); for (let i = 0; i < 9; i++) cy(.18 + .2 * R(), .9 + R(), -24.4 + i * .85, -7.2 + k * 3.1, -21.6, R() < .3 ? '#8a2a26' : R() < .5 ? '#93806a' : '#6f7a80'); }
  const props = new THREE.Mesh(mergeGeometries(B), new THREE.MeshLambertMaterial({ vertexColors: true, emissive: '#0a0e10' })); g.add(props);
  // enamel lamps hanging in a row
  for (let i = 0; i < 4; i++) { const x = -17 + i * 11.5, m = new THREE.Mesh(new THREE.SphereGeometry(.55, 16, 10), basic('#fff0d8', 7)); m.position.set(x, 9.2, -15); g.add(m); const c = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.0, 24, 1, true), basic('#e9e4da', .35)); c.material.side = THREE.DoubleSide; c.position.set(x, 9.8, -15); g.add(c); const w = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 12), basic('#0c0f10')); w.position.set(x, 16, -15); g.add(w); }
  return g;
}

export function buildBench(G) {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(22, .34, 7.4), cast({ color: '#39434a', roughness: .46, metalness: .1 }, { tex: G, k: .11, bump: .5, rough: .35, dirt: .5 })); top.position.set(0, BENCH - .17, -.9); top.receiveShadow = true; g.add(top);
  const edge = new THREE.Mesh(new THREE.BoxGeometry(22.02, .10, .08), new THREE.MeshStandardMaterial({ color: '#c9ced2', metalness: 1, roughness: .32 })); edge.position.set(0, BENCH - .05, 2.83); g.add(edge);
  const front = new THREE.Mesh(new THREE.BoxGeometry(22, 5, .3), cast({ color: '#20282c', roughness: .6 }, { tex: G, k: .2 })); front.position.set(0, BENCH - 2.9, 2.5); g.add(front);
  return g;
}

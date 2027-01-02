// scenes/3d/lib/rock.js -- what every underground picture shares: the rock textures, a tiling noise texture, and the colour of heat in rock and in water.
// Blue is cold water, crimson is hot water, and rock turns from its own grey towards ember as it gets hotter. Nothing else in the film is coloured.
import * as THREE from 'three';
import { mulberry } from './common.js';

/** a tiling noise texture (r: broad, g: fine, b: streaky, a: blobs) */
let nt = null;
export function noiseTex() {
  if (nt) return nt; const N = 256, a = new Uint8Array(N * N * 4), R = mulberry(9);
  const lat = (n) => { const g = Array.from({ length: n * n }, () => R()); return (x, y) => { const fx = x * n, fy = y * n, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p, r) => g[((r % n + n) % n) * n + (p % n + n) % n]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const o1 = [4, 9, 18, 37].map(lat), o2 = [22, 45, 90].map(lat), rid = [8, 17, 35].map(lat), dots = lat(64);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N, k = (j * N + i) * 4; a[k] = 255 * (o1[0](x, y) * .5 + o1[1](x, y) * .27 + o1[2](x, y) * .15 + o1[3](x, y) * .08); a[k + 1] = 255 * (o2[0](x, y) * .5 + o2[1](x, y) * .3 + o2[2](x, y) * .2);
    let r = 0, w = .5; for (const f of rid) { r += w * (1 - Math.abs(f(x, y) * 2 - 1)); w *= .5; } a[k + 2] = 255 * Math.min(1, r * r * 1.35); a[k + 3] = 255 * dots(x, y); }
  nt = new THREE.DataTexture(a, N, N); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.minFilter = THREE.LinearMipmapLinearFilter; nt.magFilter = THREE.LinearFilter; nt.generateMipmaps = true; nt.anisotropy = 4; nt.needsUpdate = true; return nt;
}

export async function loadRock() {
  const L = new THREE.TextureLoader(), t = {}; await Promise.all([['tR', 'rock_face_04'], ['tC', 'cliff_side']].flatMap(([k, n]) => [[k, n, true], [k + 'n', n + '_n', false]]).map(async ([k, n, srgb]) => { const x = await L.loadAsync(`/assets/materials/${n}.webp`); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 4; if (srgb) x.colorSpace = THREE.SRGBColorSpace; t[k] = { value: x }; })); t.tN = { value: noiseTex() }; return t;
}
/** a half-float picture baked by tools/seep.py */
export async function halfTex(url, w, h) { const t = new THREE.DataTexture(new Uint16Array(await (await fetch(url)).arrayBuffer()), w, h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

/** rock(p, dn, sc): photographed rock on a flat cut face, colour near grey and its slope; crystals(p): the grains of a granite; heat(c, T): what a temperature 0..1 does to it */
export const ROCK = `uniform sampler2D tR, tRn, tC, tCn, tN;
  float h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float lumR(vec3 c){ return dot(c, vec3(.3, .5, .2)); }
  vec3 rock(vec2 p, float sc, out vec3 dn){ vec2 P = p * .55 * sc, Q = p * .16 * sc + .3; vec3 a = texture2D(tR, P).rgb, b = texture2D(tC, Q).rgb, na = texture2D(tRn, P).rgb, nb = texture2D(tCn, Q).rgb; dn = vec3((na.rg - .5) * 1.5 + (nb.rg - .5) * 1.3, 0.);
    float l = lumR(a) * .82 + lumR(b) * .75; return vec3(.300, .300, .304) * (.24 + 2.5 * l); }
  vec3 crystals(vec2 p, float px, out float e){ vec2 i = floor(p), f = fract(p); float d1 = 9., d2 = 9.; vec2 id = vec2(0.); for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(float(x), float(y)), c = i + o; vec2 q = o + .5 + .42 * vec2(h22(c) * 2. - 1., h22(c + 17.3) * 2. - 1.) - f; q.x += q.y * (h22(c + 5.) - .5) * .8; float d = dot(q, q); if (d < d1) { d2 = d1; d1 = d; id = c; } else if (d < d2) d2 = d; }
    e = smoothstep(.0, .05 + px, sqrt(d2) - sqrt(d1)); float k = h22(id + 31.7), s = h22(id + 3.1); vec3 c = k < .15 ? vec3(.105, .106, .110) : k < .56 ? vec3(.34, .332, .322) : vec3(.235, .240, .250); return c * (.72 + .5 * s); }
  #define KHEAT .60
  vec3 heat(vec3 c, float T){ float l = dot(c, vec3(.213, .715, .072)); vec3 cold = vec3(.88, .98, 1.12) * l, warm = vec3(1.22, .93, .82) * l, emb = vec3(1.27, .71, .57) * l; vec3 q = mix(mix(cold, c, .55), c, smoothstep(.0, .30, T)); q = mix(q, warm, smoothstep(.25, .72, T)); q = mix(q, emb, smoothstep(.62, 1., T)) + vec3(.008, .0022, .0014) * smoothstep(.55, 1., T); return mix(vec3(dot(q, vec3(.213, .715, .072))), q, KHEAT); }`;
/** water(h): the colour of water from cold (0) to hot (1) */
export const WATERC = `vec3 waterC(float h){ vec3 a = vec3(.012, .070, .215), b = vec3(.125, .060, .125), c = vec3(.275, .0170, .0240); return h < .5 ? mix(a, b, smoothstep(.12, .5, h)) : mix(b, c, smoothstep(.5, .84, h)); }`;

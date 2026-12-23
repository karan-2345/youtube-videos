// scenes/3d/lib/reef.js -- a hand's breadth of rocky sea floor at the scale of millimetres (1 unit = 1 mm).
//   buildReef()          { group, sun, update(t) }: rock with pink-brown coralline crust, sand grains, coiled worm tubes,
//                        brown turf and banded peacock's-tail fans (Padina) far behind, everything hazing into the water
//   ground(x, z)         the height of the rock (the jellyfish lands on it, the roots creep over it)
//   class Colony         polyps that grow (g 0..1), sway and swell buds, joined by creeping roots (stolons)
//   class Tubes          many soft tubes in one mesh, each given by points and a radius function
import * as THREE from 'three';
import { NOISE, mulberry, fbm, vnoise, patch } from './common.js';
import { WU, LIGHT } from './water.js';
import { VERT, SOLID, COMMON } from './medusa.js';

const TAU = Math.PI * 2, cl = (x) => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); }, mix = (a, b, u) => a + (b - a) * u;
export function ground(x, z) {
  const d = Math.sqrt(x * x + z * z), far = ss(6, 40, d);
  let h = (fbm(x * 0.055 + 3.1, z * 0.055 + 7.7, 4) - 0.47) * 7.5 * (0.25 + 1.1 * far) + (fbm(x * 0.24 + 11, z * 0.24 + 2, 4) - 0.47) * 1.9;
  const r = Math.abs(fbm(x * 0.13 + 31, z * 0.13 + 5, 3) - 0.44); h -= 0.9 * Math.exp(-r * r * 900) * (0.4 + far);            // cracks
  h += 5.5 * ss(14, 46, -z + 0.25 * Math.abs(x)) * (0.5 + 0.9 * vnoise(x * 0.09 + 4, z * 0.09)) - 2.2 * ss(4, 16, z) ;
  return h;
}

export const RU = { uCau: { value: 1 }, uRkA: { value: null }, uRkN: { value: null } };
const warp = (s) => Math.sign(s) * (Math.abs(s) * 12 + Math.abs(s) ** 3 * 62);
/** paint the rock once into two textures (albedo, and slope + crust): node tools/bake_rock.js -> assets/rock_*.webp */
export function bakeRock(renderer, size = 4096) {
  const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false }), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), out = [];
  for (const mode of [0, 1]) {
    const m = new THREE.ShaderMaterial({ depthTest: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `varying vec2 vU; ${NOISE} ${ROCK}
      vec2 wp(vec2 q){ vec2 s = q * 2. - 1., a = abs(s); return sign(s) * (a * 12. + a * a * a * 62.); }
      void main(){ vec2 p = wp(vU); vec2 a2 = abs(vU * 2. - 1.); float fw = max(12. + 186. * a2.x * a2.x, 12. + 186. * a2.y * a2.y) * 2. / ${size}.; float cr, sa, pl, c2, s2, p2; float hB = rockH(p, fw, cr, sa, pl), e = max(.008, fw);
        ${mode ? 'vec2 g = vec2(rockH(p + vec2(e, 0.), fw, c2, s2, p2), rockH(p + vec2(0., e), fw, c2, s2, p2)) - hB; g /= e; float l = length(g); g *= min(1., 1.6 / max(l, 1e-4)); gl_FragColor = vec4(g * .25 + .5, cr, 1.);' : 'vec3 a = rockC(p, hB, cr, sa, pl); gl_FragColor = vec4(sqrt(clamp(a, 0., 1.)), 1.);'} }` });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); sc.add(q); renderer.setRenderTarget(rt); renderer.render(sc, cam); renderer.setRenderTarget(null); sc.remove(q);
    const px = new Uint8ClampedArray(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px); const c = document.createElement('canvas'); c.width = c.height = size; const im = new ImageData(size, size); for (let y = 0; y < size; y++) im.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4); c.getContext('2d').putImageData(im, 0, 0); out.push(c.toDataURL('image/webp', mode ? 0.93 : 0.92));
  }
  rt.dispose(); return out;
}
const ROCK = `vec3 vor(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(float(x), float(y)); vec2 k = i + o; vec2 q = o + vec2(h21(k), h21(k + 31.7)) - f; float d = dot(q, q); if (d < a) { b = a; a = d; id = h21(k + 7.7); } else if (d < b) b = d; } return vec3(sqrt(a), sqrt(b) - sqrt(a), id); }
      float oct(float f, float fw){ return 1. - smoothstep(.25, .7, f * fw); }
      float rockH(vec2 p, float fw, out float crust, out float sand, out float plate){
        float big = fbm(p * .16 + 40.); vec3 v = vor(p * .42 + .5 * vec2(vnoise(p * .9), vnoise(p * .9 + 9.))); crust = smoothstep(.40, .50, big + .12 * (v.z - .5)); plate = v.y; sand = smoothstep(.56, .66, fbm(p * .22 + 90.) + .10 * vnoise(p * 1.3)) * (1. - crust);
        float h = .16 * fbm(p * 1.7) ; h += .060 * (vnoise(p * 6.1) - .5) * oct(6.1, fw) + .034 * (vnoise(p * 13.7 + 3.) - .5) * oct(13.7, fw) + .016 * (vnoise(p * 31. + 8.) - .5) * oct(31., fw) + .008 * (vnoise(p * 67.) - .5) * oct(67., fw);
        float kn = 0.; { vec3 u = vor(p * 2.6 + 4.); kn = smoothstep(.62, .05, u.x) * .17 * oct(2.6, fw); } h += crust * (kn + .05 * smoothstep(0., .12, v.y)); vec3 pit = vor(p * 3.3 + 20.); h -= (1. - crust) * smoothstep(.26, .06, pit.x) * .07 * step(.55, pit.z); return h; }
  vec3 rockC(vec2 p, float hB, float cr, float sa, float pl){ float n1 = fbm(p * .7 + 3.), n2 = vnoise(p * 9.), n3 = vnoise(p * 31.); vec3 lime = mix(vec3(.185, .140, .100), vec3(.40, .325, .245), n1 * .85 + .25 * (n2 - .5)); lime = mix(lime, vec3(.13, .085, .050), smoothstep(.55, .75, fbm(p * .5 + 60.)) * .7);
          vec3 cor = mix(vec3(.27, .165, .120), vec3(.50, .355, .265), n1 * .7 + .4 * (n2 - .4)); cor = mix(cor, vec3(.70, .60, .49), smoothstep(.10, .02, pl) * .55 + .25 * smoothstep(.7, .9, n3)); vec3 snd = mix(vec3(.46, .37, .275), vec3(.66, .55, .43), n3);
          vec3 a = mix(lime, cor, cr); a = mix(a, snd, sa * .85); a *= .72 + 1.5 * clamp(hB + .02, 0., .22); return a; }`;
const HAZE = `{ vec3 dv = normalize(vWp - cameraPosition); float dd = length(vWp - cameraPosition); vec3 hz = envC(normalize(vec3(dv.x, dv.y * .5 + .02, dv.z))); gl_FragColor.rgb = mix(gl_FragColor.rgb, hz, 1. - exp(-pow(max(dd - 6., 0.) * uHaze, 1.35))); }`;
function hazed(mat, { fHead = '', frag = {}, vert = {}, vHead = '' } = {}) {
  return patch(mat, { uniforms: { ...WU, ...RU }, vHead: 'varying vec3 vWp; varying vec3 vNw;\n' + vHead, fHead: `varying vec3 vWp; varying vec3 vNw; uniform float uT, uHaze, uCau; ${LIGHT}\n
    float caus(vec2 p){ float a = abs(vnoise(p * .33 + vec2(uT * .22, 0.)) + .5 * vnoise(p * .71 - vec2(0., uT * .31)) - .75), b = abs(vnoise(p * .29 - vec2(uT * .17, 4.)) + .5 * vnoise(p * .8 + vec2(uT * .27, 9.)) - .75); return pow(1. - min(a, 1.), 9.) + pow(1. - min(b, 1.), 9.); }\n` + fHead,
    vert: { '#include <worldpos_vertex>': `#include <worldpos_vertex>\n { vec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\n wq = instanceMatrix * wq;\n#endif\n vWp = (modelMatrix * wq).xyz; vec3 nq = objectNormal;\n#ifdef USE_INSTANCING\n nq = mat3(instanceMatrix) * nq;\n#endif\n vNw = normalize(mat3(modelMatrix) * nq); }`, ...vert },
    frag: { '#include <lights_fragment_end>': `#include <lights_fragment_end>\n reflectedLight.directDiffuse *= mix(1., .62 + .75 * caus(vWp.xz + vWp.y * .3), uCau);`, '#include <opaque_fragment>': `#include <opaque_fragment>\n ${HAZE}`, ...frag } });
}

export async function buildReef(renderer, { seed = 4 } = {}) {
  const group = new THREE.Group(), r = mulberry(seed);
  const sun = new THREE.DirectionalLight('#FFE9CF', 3.4); sun.position.copy(WU.uSun.value).multiplyScalar(60); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = -13; c.right = 13; c.top = 13; c.bottom = -13; c.near = 10; c.far = 120; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 4;
  const hemi = new THREE.HemisphereLight('#A9A79E', '#4A3626', 1.15), front = new THREE.DirectionalLight('#F3DEC6', 0.55); front.position.set(-20, 25, 45); group.add(sun, sun.target, hemi, front);
  // ---- the rock
  const n = 330, P = new Float32Array((n + 1) ** 2 * 3), UV = new Float32Array((n + 1) ** 2 * 2), idx = [], w = warp;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const x = w(j / n * 2 - 1), z = w(i / n * 2 - 1), k = i * (n + 1) + j; P[k * 3] = x; P[k * 3 + 1] = ground(x, z) + 0.05 * (vnoise(x * 3.1, z * 3.1) - 0.5) + 0.03 * (vnoise(x * 7.3, z * 7.3) - 0.5); P[k * 3 + 2] = z; UV[k * 2] = j / n; UV[k * 2 + 1] = i / n; if (i < n && j < n) idx.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setIndex(idx); g.computeVertexNormals();
  const L = new THREE.TextureLoader(), [tA, tN] = await Promise.all(['rock_albedo', 'rock_normal'].map((f) => L.loadAsync(`/assets/${f}.webp`))); for (const t of [tA, tN]) { t.anisotropy = 4; t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; } RU.uRkA.value = tA; RU.uRkN.value = tN;
  const rock = new THREE.Mesh(g, hazed(new THREE.MeshStandardMaterial({ roughness: 0.82, metalness: 0 }), {
    fHead: `uniform sampler2D uRkA, uRkN; vec4 rkN; varying vec2 vRk;`, vHead: 'varying vec2 vRk;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vRk = uv;' },
    frag: {
      '#include <color_fragment>': `rkN = texture2D(uRkN, vRk); { vec3 a = texture2D(uRkA, vRk).rgb; a *= a; float k = vnoise(vWp.xz * 47.) - .5; diffuseColor.rgb = a * (1. + .22 * k); }`,
      '#include <roughnessmap_fragment>': 'float roughnessFactor = mix(.9, .62, rkN.b);',
      '#include <normal_fragment_maps>': `{ vec3 nw = normalize(vNw); vec2 gq = (rkN.rg - .5) * 4.; vec3 t = vec3(gq.x, 0., gq.y); nw = normalize(nw - (t - dot(t, nw) * nw)); normal = normalize((viewMatrix * vec4(nw, 0.)).xyz); }`,
    } })); rock.receiveShadow = true; group.add(rock);
  // ---- sand grains, shell bits
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), col = new THREE.Color();
  const kinds = [0, 1, 2, 3].map((k) => { const src = new THREE.IcosahedronGeometry(1, 1), p = src.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), h = 1 + 0.75 * (vnoise(x * 1.6 + 5 + k * 9, y * 1.6 + z * 2.1 + k) - 0.5); p.setXYZ(i, x * h, y * h * (0.62 + 0.1 * k), z * h * 0.85); } src.computeVertexNormals(); { const nn = src.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i), p.getZ(i)).normalize().multiplyScalar(1.5).add(new THREE.Vector3().fromBufferAttribute(nn, i)).normalize(); nn.setXYZ(i, v.x, v.y, v.z); } } return src; });
  const NG = 1100, tint = ['#CDBBA2', '#D8CBB6', '#A98A6B', '#8A6A4E', '#B9A184', '#5F4535', '#E6DCCB', '#7B4E3C'];
  kinds.forEach((geo, k) => { const gm = new THREE.InstancedMesh(geo, hazed(new THREE.MeshStandardMaterial({ roughness: 0.62, flatShading: false }), { fHead: '', frag: { '#include <emissivemap_fragment>': '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * uSunC * .10 * pow(max(dot(normalize(vWp - cameraPosition), uSun), 0.), 2.);' } }), NG); let q = 0;
    for (let tries = 0; q < NG && tries < 30000; tries++) { const a = r() * TAU, d = 0.9 + 25 * r() ** 0.75, x = Math.cos(a) * d, z = Math.sin(a) * d, den = vnoise(x * 0.35 + 8, z * 0.35 + 3) + 0.3 * vnoise(x * 1.1, z * 1.1); if (den < 0.68 && r() > 0.035) continue; const s = 0.030 + 0.075 * r() ** 2 + (r() < 0.03 ? 0.09 : 0); M.compose(V.set(x, ground(x, z) + s * 0.30, z), Q.setFromEuler(E.set(r() * 6, r() * 6, r() * 6)), S.set(s * (0.8 + 0.5 * r()), s * (0.7 + 0.4 * r()), s)); gm.setMatrixAt(q, M); gm.setColorAt(q++, col.set(tint[Math.floor(r() ** 1.3 * 8)]).multiplyScalar(0.55 + 0.45 * r())); }
    gm.count = q; gm.castShadow = gm.receiveShadow = true; gm.frustumCulled = false; group.add(gm); });
  // ---- little white coiled worm tubes (Spirorbis)
  { const pts = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * TAU * 2.4, d = 0.16 + 0.30 * i / 60; pts.push(new THREE.Vector3(Math.cos(a) * d, 0.10 + 0.05 * i / 60, Math.sin(a) * d)); } const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.10, 9); { const p = tg.attributes.position, uv = tg.attributes.uv; for (let i = 0; i < p.count; i++) { const u = uv.getX(i), k = Math.floor(u * 60), c0 = pts[Math.min(60, k)], sc = 0.35 + 0.75 * u; p.setXYZ(i, c0.x + (p.getX(i) - c0.x) * sc, c0.y + (p.getY(i) - c0.y) * sc, c0.z + (p.getZ(i) - c0.z) * sc); } tg.computeVertexNormals(); }
    const sp = new THREE.InstancedMesh(tg, hazed(new THREE.MeshStandardMaterial({ color: '#D8CBB8', roughness: 0.55, side: THREE.DoubleSide })), 16); for (let i = 0; i < 16; i++) { const a = r() * TAU, d = 4.6 + 15 * r(), x = Math.cos(a) * d, z = Math.sin(a) * d - 2, s = 0.5 + 0.55 * r(); M.compose(V.set(x, ground(x, z) - 0.03, z), Q.setFromEuler(E.set((r() - 0.5) * 0.4, r() * 6, (r() - 0.5) * 0.4)), S.set(s, s, s)); sp.setMatrixAt(i, M); } sp.castShadow = sp.receiveShadow = true; sp.frustumCulled = false; group.add(sp); }
  // ---- brown turf: fine branching threads in tufts, swaying
  { const NT = 1500, seg = 7, pos = [], uv = [], ix = [], root = []; for (let k = 0; k < NT; k++) { let a = r() * TAU, d = 8 + 26 * r() ** 0.9, x = Math.cos(a) * d, z = -Math.abs(Math.sin(a) * d) * 0.9 + 4 * (r() - 0.3); const cx = Math.round(x / 4.2) * 4.2 + 1.7 * vnoise(Math.round(x / 4.2) * 3.1, Math.round(z / 4.2) * 5.3), cz = Math.round(z / 4.2) * 4.2; x = cx + (x - cx) * 0.55; z = cz + (z - cz) * 0.55; if (x * x + z * z < 40) { x *= 2; z = -Math.abs(z) - 5; } const y = ground(x, z), L = 1.6 + 3.2 * r(), lean = (r() - 0.5) * 1.3, lz = (r() - 0.5) * 1.3, W = 0.035 + 0.05 * r(), b = pos.length / 3, an = r() * TAU; for (let i = 0; i <= seg; i++) { const s = i / seg, bx = x + lean * s * s * L * 0.6, bz = z + lz * s * s * L * 0.6, by = y + L * s * (1 - 0.15 * s), ww = W * (1 - s * 0.8); pos.push(bx - Math.cos(an) * ww, by, bz - Math.sin(an) * ww, bx + Math.cos(an) * ww, by, bz + Math.sin(an) * ww); uv.push(0, s, 1, s); root.push(x, z, k % 97, x, z, k % 97); if (i < seg) { const e = b + i * 2; ix.push(e, e + 1, e + 2, e + 1, e + 3, e + 2); } } }
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); tg.setAttribute('aR', new THREE.Float32BufferAttribute(root, 3)); tg.setIndex(ix); tg.computeVertexNormals();
    const turf = new THREE.Mesh(tg, hazed(new THREE.MeshStandardMaterial({ color: '#5B3B22', roughness: 0.7, side: THREE.DoubleSide }), { vHead: 'attribute vec3 aR; varying float vS; uniform float uT;', fHead: 'varying float vS;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vS = uv.y; transformed.x += .55 * uv.y * uv.y * sin(uT * .9 + aR.x * .3 + aR.z * .05); transformed.z += .3 * uv.y * uv.y * sin(uT * .7 + aR.y * .4);' }, frag: { '#include <color_fragment>': 'diffuseColor.rgb = mix(vec3(.075, .042, .022), vec3(.36, .225, .12), vS);' } })); turf.castShadow = true; turf.frustumCulled = false; group.add(turf); }
  // ---- peacock's tail (Padina): banded fans standing behind
  for (let k = 0; k < 7; k++) { const nx = 40, ny = 26, fan = new THREE.PlaneGeometry(1, 1, nx, ny), p = fan.attributes.position, R = 5.5 + 4.5 * r(), sd = r() * 50; for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 2, v = p.getY(i) + 0.5, an = u * 1.25, rr = R * (0.12 + 0.88 * v) * (1 + 0.06 * Math.sin(u * 9 + sd)); p.setXYZ(i, Math.sin(an) * rr, Math.cos(an) * rr - R * 0.1, R * (0.16 * Math.cos(u * 5 + sd) * v + 0.22 * (u * u) * v)); } fan.computeVertexNormals();
    const m = new THREE.Mesh(fan, hazed(new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }), { vHead: 'varying vec2 vQ; uniform float uT;', fHead: 'varying vec2 vQ;', vert: { '#include <begin_vertex>': `#include <begin_vertex>\n vQ = uv; transformed.z += ${(0.05 * R).toFixed(2)} * uv.y * uv.y * sin(uT * .8 + uv.x * 3. + ${sd.toFixed(1)});` }, frag: { '#include <color_fragment>': `{ float b = vQ.y * 7. + .25 * vnoise(vQ * vec2(9., 3.)); float f = fract(b); vec3 a = mix(vec3(.17, .095, .045), vec3(.40, .26, .14), smoothstep(.1, .8, f)); a = mix(a, vec3(.42, .32, .22), .45 * (smoothstep(.10, .0, f) + smoothstep(.93, 1., f))); a = mix(a, vec3(.15, .085, .042), .45); a *= .8 + .4 * vnoise(vQ * vec2(120., 8.)); diffuseColor.rgb = a; }`, '#include <opaque_fragment>': `outgoingLight += diffuseColor.rgb * uSunC * .16 * pow(max(dot(normalize(vWp - cameraPosition), uSun), 0.), 1.5);\n#include <opaque_fragment>\n ${HAZE}` } }));
    const x = [-21, -11, 17, 25, 4, -33, 36][k], z = [-30, -41, -33, -43, -50, -46, -50][k]; m.position.set(x, ground(x, z) - 0.6, z); m.rotation.set(-0.12, (r() - 0.5) * 1.1, (r() - 0.5) * 0.4); m.castShadow = true; group.add(m); }
  return { group, sun, rock, update() {} };
}

// ================================================================== soft tubes
export class Tubes {
  constructor(count, seg, sides, material, order = 0) {
    Object.assign(this, { count, seg, sides }); const nv = count * (seg + 1) * (sides + 1), idx = [], uv = new Float32Array(nv * 2), th = this.th = new Float32Array(nv); this.P = new Float32Array(nv * 3); this.N = new Float32Array(nv * 3);
    for (let i = 0; i < count; i++) for (let a = 0; a <= seg; a++) for (let b = 0; b <= sides; b++) { const k = (i * (seg + 1) + a) * (sides + 1) + b; uv[k * 2] = a / seg; uv[k * 2 + 1] = b / sides; th[k] = i * 0.618 % 1; if (a < seg && b < sides) idx.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', this.pa = new THREE.BufferAttribute(this.P, 3)); g.setAttribute('normal', this.na = new THREE.BufferAttribute(this.N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aTh', new THREE.BufferAttribute(th, 1)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.mesh = new THREE.Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.castShadow = true;
  }
  hide(i) { const w = (this.seg + 1) * (this.sides + 1) * 3; this.P.fill(0, i * w, (i + 1) * w); for (let k = i * w + 1; k < (i + 1) * w; k += 3) this.P[k] = -999; }
  /** path: (s 0..1, out[3]); rad: (s) -> radius */
  set(i, path, rad) {
    const { seg, sides: K, P, N } = this, a0 = [0, 0, 0], a1 = [0, 0, 0], c = [0, 0, 0]; let nx = 0.31, ny = 0.2, nz = 0.93;
    for (let a = 0; a <= seg; a++) {
      const s = a / seg; path(s, c); path(Math.max(0, s - 0.012), a0); path(Math.min(1, s + 0.012), a1); let tx = a1[0] - a0[0], ty = a1[1] - a0[1], tz = a1[2] - a0[2], l = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1); tx *= l; ty *= l; tz *= l;
      const d = nx * tx + ny * ty + nz * tz; nx -= d * tx; ny -= d * ty; nz -= d * tz; l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l; const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx, r = rad(s), sl = (rad(Math.min(1, s + 0.01)) - rad(Math.max(0, s - 0.01))) * 0.25 * Math.sqrt(1);
      for (let b = 0; b <= K; b++) { const an = b / K * TAU, ca = Math.cos(an), sa = Math.sin(an), k = ((i * (seg + 1) + a) * (K + 1) + b) * 3, ox = nx * ca + bx * sa, oy = ny * ca + by * sa, oz = nz * ca + bz * sa; P[k] = c[0] + ox * r; P[k + 1] = c[1] + oy * r; P[k + 2] = c[2] + oz * r; const sx = ox - tx * sl * 40, sy = oy - ty * sl * 40, sz = oz - tz * sl * 40, q = 1 / Math.sqrt(sx * sx + sy * sy + sz * sz); N[k] = sx * q; N[k + 1] = sy * q; N[k + 2] = sz * q; }
    }
  }
  done() { this.pa.needsUpdate = this.na.needsUpdate = true; }
}
const solid = (body, side = THREE.FrontSide) => new THREE.ShaderMaterial({ side, uniforms: { ...WU, uStarve: { value: 0 }, uMilk: { value: 0 }, uAlpha: { value: 1 }, uSeed: { value: 0 } }, vertexShader: VERT, fragmentShader: SOLID(body) });

/** polyps at spots [{ x, z, h, lean, az, s, buds: [..] }] and roots [[x, z], ...]; update(t, g(i), root(i), bud(i, k)) */
export class Colony {
  constructor({ polyps, roots, nt = 18 }) {
    this.group = new THREE.Group(); this.pl = polyps; this.rt = roots; this.nt = nt; const n = polyps.length, r = mulberry(77);
    // the sheath (brown, ringed), the body (pinkish, with the gut inside), its arms, the roots, the buds
    this.stem = new Tubes(n, 46, 10, solid(`float ring = .5 + .5 * sin(u * 120. + 2. * vTh); alb = mix(vec3(.20, .095, .040), vec3(.52, .31, .165), .35 + .4 * ring * smoothstep(.5, .0, u) + .3 * vnoise(vec2(u * 40., ph * 2.))); alb = mix(alb, vec3(.80, .62, .48), smoothstep(.80, 1., u)); tr = 1.3; gloss = .7;`));
    this.head = new Tubes(n, 40, 18, solid(`float n = vnoise3(vL * 9.); vec3 q = vL * 14.; N = normalize(N - .35 * (vec3(vnoise3(q + vec3(.3, 0., 0.)), vnoise3(q + vec3(0., .3, 0.)), vnoise3(q + vec3(0., 0., .3))) - vnoise3(q))); float f = max(dot(N, V), 0.); alb = mix(vec3(.93, .74, .62), vec3(.66, .27, .16), pow(f, 1.4) * smoothstep(.02, .25, u) * smoothstep(.97, .72, u) * (.65 + .5 * n)); alb = mix(alb, vec3(.95, .86, .75), smoothstep(.88, .97, u)); tr = 1.5; gloss = .8;`));
    this.arm = new Tubes(n * nt, 24, 6, solid(`float kn = .5 + .5 * sin(u * 88. + vTh * 20.); alb = mix(vec3(.80, .60, .47), vec3(.97, .88, .77), kn * .8 + .2 * u); tr = 1.7; gloss = .4;`));
    this.root = new Tubes(roots.length, 60, 9, solid(`float n = vnoise3(vL * 8.); alb = mix(vec3(.62, .37, .23), vec3(.93, .75, .59), n * .6 + .5 * smoothstep(.75, 1., u)); tr = 1.4; gloss = .8;`));
    this.group.add(this.stem.mesh, this.head.mesh, this.arm.mesh, this.root.mesh); this.arms = Array.from({ length: n * nt }, () => [r(), r(), r(), r()]);
    this.nb = Math.max(0, ...polyps.map((p) => (p.buds || []).length)); const tot = n * this.nb;
    if (tot) {
      this.budRed = new Tubes(tot, 18, 12, solid(`float n = vnoise3(vL * 12.); alb = mix(vec3(.42, .10, .045), vec3(.66, .24, .12), n); tr = 1.3; gloss = .6;`), 1); this.budStalk = new Tubes(tot, 6, 6, solid(`alb = vec3(.66, .44, .30); tr = 1.4;`));
      this.budMat = new THREE.ShaderMaterial({ uniforms: { ...WU }, transparent: true, depthWrite: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: VERT, fragmentShader: `${COMMON} void main(){ vec3 V = normalize(cameraPosition - vW), N = normalize(vN); float nv = max(dot(N, V), 0.), ph = vUv.y * 6.28318, u = vUv.x; float can = smoothstep(.12, .02, abs(fract(ph / 1.5708 + .5) - .5) * 1.57 * sin(u * 3.14)) * smoothstep(.1, .3, u); float tau = .10 + .22 * (1. / max(nv, .12) - 1.) + can * .4 + .22 * vnoise(vec2(ph * 14., u * 30.)); float spot = smoothstep(.16, .09, length(vec2((abs(fract(ph / .7854 + .5) - .5)) * .7854 * sin(u * 3.1), (u - .86) * 2.4))); tau += spot * 3.; float a = 1. - exp(-tau); vec3 S = mix(vec3(1., .93, .84), vec3(.40, .10, .05), spot) * (uSunC * (.14 + .2 * hg(dot(-uSun, V), .5)) + envC(normalize(N + vec3(0., .4, 0.)))); vec3 sp = uSunC * spec(N, V, uSun, .16) * .05 + envC(reflect(-V, N)) * .35 * pow(1. - nv, 4.); gl_FragColor = vec4(clean(S * a + sp), a); }` });
      this.bud = new Tubes(tot, 26, 20, this.budMat, 3); this.group.add(this.budRed.mesh, this.budStalk.mesh, this.bud.mesh);
    }
  }
  /** the stem's axis: a gentle S-curve that sways */
  axis(p, t, g, s, out) { const H = p.h * g, sw = 0.16 * Math.sin(t * 0.8 + p.x * 1.7) + 0.07 * Math.sin(t * 1.7 + p.z), lx = p.lean * Math.cos(p.az), lz = p.lean * Math.sin(p.az), k = s * s; out[0] = p.x + H * (lx * k + 0.09 * Math.sin(s * 5 + p.x)) + sw * k * (0.4 + 0.5 * g); out[1] = p.y0 + H * s * (1 - 0.12 * p.lean * k); out[2] = p.z + H * (lz * k + 0.05 * Math.sin(s * 4 + p.z)) + 0.6 * sw * k * g; return out; }
  update(t, grow, root, bud = () => 0) {
    const q = [0, 0, 0], e = [0, 0, 0], f = [0, 0, 0], nt = this.nt;
    this.rt.forEach((rt, i) => { const k = root(i); if (k <= 0.002) return this.root.hide(i); const L = rt.length - 1; this.root.set(i, (s, o) => { const u = s * k * L, a = Math.min(L - 1, Math.floor(u)), fr = u - a, p0 = rt[Math.max(0, a - 1)], p1 = rt[a], p2 = rt[a + 1], p3 = rt[Math.min(L, a + 2)], u2 = fr * fr, u3 = u2 * fr; const c = (n) => 0.5 * (2 * p1[n] + (p2[n] - p0[n]) * fr + (2 * p0[n] - 5 * p1[n] + 4 * p2[n] - p3[n]) * u2 + (3 * p1[n] - p0[n] - 3 * p2[n] + p3[n]) * u3); o[0] = c(0); o[2] = c(1); o[1] = ground(o[0], o[2]) + 0.075; }, (s) => 0.13 * (1 + 0.14 * Math.sin(s * 40 * k + i)) * Math.sqrt(cl((1 - s) * 14 * k + 0.02)) * (1 - 0.25 * s)); });
    this.root.done();
    this.pl.forEach((p, i) => {
      const g = grow(i); p.y0 = p.y ?? ground(p.x, p.z) - 0.03; const sc = p.s ?? 1;
      if (g <= 0.004) { this.stem.hide(i); this.head.hide(i); for (let a = 0; a < nt; a++) this.arm.hide(i * nt + a); for (let b = 0; b < this.nb; b++) { this.bud.hide(i * this.nb + b); this.budRed.hide(i * this.nb + b); this.budStalk.hide(i * this.nb + b); } return; }
      const gs = ss(0, 0.6, g), gh = ss(0.22, 0.75, g), ga = ss(0.45, 1, g), HL = 1.75 * sc * (0.25 + 0.75 * gh), HW = 0.36 * sc * (0.40 + 0.60 * gh);
      this.stem.set(i, (s, o) => this.axis(p, t, gs, s, o), (s) => sc * (0.115 + 0.012 * Math.sin(s * 120) * ss(0.55, 0.0, s) + 0.05 * ss(0.10, 0, s)) * (0.55 + 0.45 * gs) * (s > 0.97 && gh < 0.05 ? 0.4 : 1));
      this.axis(p, t, gs, 1, e); this.axis(p, t, gs, 0.93, f); let dx = e[0] - f[0], dy = e[1] - f[1], dz = e[2] - f[2], l = 1 / (Math.hypot(dx, dy, dz) || 1); dx *= l; dy *= l; dz *= l; const bx = 0.12 * Math.sin(t * 1.1 + p.x) + 0.10 * Math.cos(p.az), bz = 0.10 * Math.cos(t * 0.9 + p.z);
      const hx = (s, o) => { const k = s * HL; o[0] = e[0] + dx * k + bx * k * s * 0.8; o[1] = e[1] + dy * k; o[2] = e[2] + dz * k + bz * k * s * 0.8; return o; };
      const w0 = sc * 0.112 * (0.55 + 0.45 * gs), hr = (s) => mix(w0, HW * (0.16 + 0.95 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.10 + 0.86 * s)), 1.1) * (1 - 0.34 * s) * (1 + 0.05 * Math.sin(t * 2.1 + s * 9 + i))), ss(0.0, 0.30, s)) * (s > 0.86 ? Math.sqrt(cl((1 - s) / 0.14)) * 0.96 + 0.04 : 1);
      this.head.set(i, hx, hr);
      for (let a = 0; a < nt; a++) { const A = this.arms[i * nt + a], k = i * nt + a; if (ga <= 0.01) { this.arm.hide(k); continue; } const s0 = 0.28 + 0.60 * (a + 0.4 * A[0]) / nt, an = a * 2.39996 + p.az + 0.5 * A[1], up = 0.10 + 0.95 * s0, L = sc * (1.05 + 0.85 * s0 + 0.5 * A[2]) * ga, wv = 0.30 * Math.sin(t * (1.0 + 0.5 * A[3]) + A[1] * 6 + a), cu = 0.75 * Math.sin(t * 0.7 + A[2] * 9) + 0.35 * A[3]; hx(s0, q); const r0 = hr(s0) * 0.8, ca = Math.cos(an), sa = Math.sin(an), ox = q[0], oy = q[1], oz = q[2];
        this.arm.set(k, (s, o) => { const d = r0 + L * s, y = L * (up * s + 0.55 * cu * s * s * (1 - 0.3 * s)) - 0.25 * L * s * s, side = L * wv * s * s; o[0] = ox + ca * d * (1 - 0.18 * up) - sa * side; o[1] = oy + y; o[2] = oz + sa * d * (1 - 0.18 * up) + ca * side; }, (s) => sc * 0.040 * (1 - 0.30 * s) * (1 + 0.20 * Math.sin(s * 88 + A[0] * 20)) * (s > 0.97 ? 0.45 : 1) * (0.5 + 0.5 * ga)); }
      for (let b = 0; b < this.nb; b++) { const k = i * this.nb + b, B = (p.buds || [])[b], v = B ? bud(i, b) : 0; if (v <= 0.01) { this.bud.hide(k); this.budRed.hide(k); this.budStalk.hide(k); continue; } this.axis(p, t, gs, B.s, q); const R = sc * 0.52 * v, ca = Math.cos(B.az), sa = Math.sin(B.az), ped = 0.32 * sc * (0.4 + 0.6 * v), x0 = q[0], y0 = q[1], z0 = q[2], L = 2.3 * R; B.at = [x0 + ca * (ped + L * 0.5 * 0.85), y0 + ped * 0.5 + L * 0.5 * 0.5, z0 + sa * (ped + L * 0.5 * 0.85)]; const at = (d, o) => { o[0] = x0 + ca * d * 0.88; o[1] = y0 + d * 0.48; o[2] = z0 + sa * d * 0.88; };
        this.budStalk.set(k, (s, o) => at(s * ped * 1.15, o), () => 0.05 * sc); this.bud.set(k, (s, o) => at(ped + L * s, o), (s) => R * Math.pow(Math.sin(Math.PI * Math.min(0.9995, 0.012 + 0.988 * s ** 0.80)), 0.60) * (1 - 0.16 * s)); this.budRed.set(k, (s, o) => at(ped + L * (0.12 + 0.52 * s), o), (s) => R * 0.42 * Math.pow(Math.sin(Math.PI * Math.min(0.99, s + 0.01)), 0.7)); }
    });
    for (const m of [this.stem, this.head, this.arm, this.bud, this.budRed, this.budStalk]) m?.done();
  }
}

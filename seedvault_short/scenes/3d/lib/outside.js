// scenes/3d/lib/outside.js -- the mountain, the fjord, the sky and the vault's concrete doorway.
//   Real relief (tools/relief.py). Light: one low sun with the mountain's true shadow (a horizon map in 8 directions), the
//   sky as an area light, the doorway's own glow on the snow. No shadow maps: the doorway's shadow is a box test.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';
import { merge, at, chamfer } from './vault.js';
import { IU } from './gi.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z), C = (h) => new THREE.Color(h);
export const OU = {
  uSun: { value: V3(0.90, 0.16, 0.24).normalize() }, uSunC: { value: C('#FFCFA6').multiplyScalar(4.6) }, uTop: { value: C('#59626D') }, uMid: { value: C('#ABA49E') }, uLow: { value: C('#EBC9A6') }, uAnti: { value: C('#A59A97') },
  uGlow: { value: 1 }, uT: { value: 0 }, uCloudT: { value: 0 }, uStar: { value: 0 }, uAmb: { value: 1 }, uFogK: { value: 1 }, uVein: { value: 0 }, uFace: { value: 0 }, uDoorL: { value: 1 }, uSnowAdd: { value: 0 }, uSm: { value: 1 }, uOpen: { value: 0 },
};
export const OUT_GLSL = `
  uniform vec3 uSun, uSunC, uTop, uMid, uLow, uAnti; uniform float uGlow, uT, uCloudT, uStar, uAmb, uFogK, uDoorL;
  vec3 skyBase(vec3 d){ float h = max(d.y, 0.), s = dot(normalize(d.xz + 1e-5), normalize(uSun.xz)) * .5 + .5; vec3 low = mix(uAnti, uLow, s * s);
    vec3 c = mix(low, uMid, smoothstep(.0, .22, h)); c = mix(c, uTop, smoothstep(.12, .75, h)); float g = max(dot(d, uSun), 0.); return c + uSunC * (.05 * pow(g, 5.) + .10 * pow(g, 40.)); }
  vec3 ambient(vec3 N){ vec3 up = mix(uMid, uTop, .55), side = mix(uMid, skyBase(normalize(vec3(N.x, .08, N.z) + 1e-4)), .7); return (mix(side, up, clamp(N.y, 0., 1.)) * (.55 + .45 * clamp(N.y + .6, 0., 1.)) + vec3(.10, .085, .075) * max(-N.y, 0.)) * uAmb; }
  // the doorway: a box in the sun, and a lamp on the snow
  float boxSh(vec3 P, vec3 a, vec3 b){ vec3 iv = 1. / (uSun + vec3(1e-5)); vec3 t0 = (a - P) * iv, t1 = (b - P) * iv, mn = min(t0, t1), mx = max(t0, t1); float n = max(max(mn.x, mn.y), mn.z), f = min(min(mx.x, mx.y), mx.z); return 1. - smoothstep(-.25, .25, f - max(n, .02)); }
  vec3 glow(vec3 P, vec3 N){ vec3 r = vec3(0.); for (int i = 0; i < 4; i++) { vec3 q = i < 3 ? vec3(0., 4.4 + 1.5 * float(i), 6.3) : vec3(0., 1.7, 6.0); vec3 l = q - P; float d2 = dot(l, l) + .6; l /= sqrt(d2); float w = i < 3 ? (max(l.z * -1., 0.) * .85 + .15) * smoothstep(-1.2, .6, P.z - 5.8) : uDoorL * max(-l.z, 0.); r += vec3(1., .93, .84) * max(dot(N, l) * .8 + .2, 0.) * w / d2; } return r * 5.2 * uGlow; }
  vec3 haze(vec3 c, vec3 P){ vec3 v = P - cameraPosition; float d = length(v); vec3 dir = v / max(d, 1e-3); float k = (1. - exp(-pow(d / 9500., .95) * uFogK)) + .10 * uFogK * (1. - exp(-d / 420.)) * exp(-max(P.y, 0.) / 130.); return mix(c, skyBase(normalize(vec3(dir.x, max(dir.y, .01), dir.z))), clamp(k, 0., 1.)); }`;
const VS = `varying vec3 vP, vN; varying vec2 vUv; attribute float k; varying float vK; void main(){ vUv = uv; vK = k; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const BUMP = `vec3 bump(vec3 N, float h){ vec3 dx = dFdx(vP), dy = dFdy(vP); vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); vec3 q = abs(det) * N - g; return dot(q, q) > 1e-20 ? normalize(q) : N; }`;
export const outMat = (frag, head = '', uniforms = {}, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...OU, uCut: IU.uCut, ...uniforms }, vertexShader: o.vs || VS, fragmentShader: `varying vec3 vP, vN; varying vec2 vUv; varying float vK; uniform float uCut; ${NOISE} ${OUT_GLSL} ${BUMP} ${head}
  void main(){ if (vP.x > uCut) discard; ${frag} if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(.4); }`, side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, depthWrite: o.depthWrite ?? true });

const img = (u, srgb = false) => new Promise((ok, no) => new THREE.TextureLoader().load(u, (t) => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; ok(t); }, undefined, no));

export function makeSky() {
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ uniforms: OU, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 100., 1.); gl_Position = vec4(p.xy, p.w * .999999, p.w); }',
    fragmentShader: `varying vec3 vD; ${NOISE} ${OUT_GLSL} void main(){ vec3 d = normalize(vD); vec3 c = skyBase(d); float g = max(dot(d, uSun), 0.);
      // long, thin polar clouds lit from below by the low sun
      vec2 q = d.xz / (max(d.y, 0.) + .10); vec2 u = vec2(dot(q, vec2(.94, .34)), dot(q, vec2(-.34, .94))); u.x += uCloudT; vec2 wv = vec2(fbm(u * .5), fbm(u * .5 + 9.)); float n = fbm(vec2(u.x * .42, u.y * 1.7) + wv * 1.5) * .65 + fbm(vec2(u.x * 1.3, u.y * 4.6) + wv * 2.) * .35; float cl = smoothstep(.44, .78, n) * smoothstep(.0, .10, d.y);
      vec3 lit = mix(uMid * 1.12, uLow * 1.25 + uSunC * .10 * pow(g, 3.), .35 + .65 * pow(g, 1.5)); c = mix(c, lit, cl * .62);
      c += uSunC * 14. * smoothstep(.99990, .99996, g) * step(0., d.y);
      if (uStar > .001) { vec3 s = floor(d * 190.); float h = h31(s); vec3 f = fract(d * 190.) - .5; c += vec3(1., .95, .88) * step(.9945, h) * exp(-dot(f, f) * 26.) * 2.4 * uStar * smoothstep(.02, .3, d.y) * (1. - cl); }
      gl_FragColor = vec4(c, 1.); }` })); sky.frustumCulled = false; sky.renderOrder = -10; return sky;
}

export async function buildOutside() {
  const M = await (await fetch('/assets/relief/meta.json')).json(); const bin = async (n) => new Float32Array(await (await fetch(`/assets/relief/${n}.bin`)).arrayBuffer());
  const [H, prof, ...T] = await Promise.all([bin('mesh'), bin('profile'), ...['near', 'far'].flatMap((n) => ['a', 'b', 'c', 'd'].map((k) => img(`/assets/relief/${n}_${k}.png`)))]);
  const group = new THREE.Group();
  const sst = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); }, bank = (x, z, y) => y + sst(13, 2.4, Math.abs(x)) * sst(-2.0, -6.5, z) * sst(-34, -22, z) * Math.max(0, 5.4 * sst(-3.0, -8.4, z) - y);
  for (let i = 0; i < M.pn; i++) { const z = M.pz0 + i * M.pstep; prof[i] = bank(0, z, prof[i]); }
  // ---------------------------------------------------------------- the land
  const na = M.na, nr = M.rs.length, pos = new Float32Array(nr * na * 3); for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = j / na * Math.PI * 2, k = i * na + j, r = M.rs[i]; pos[k * 3] = Math.cos(a) * r; pos[k * 3 + 1] = H[k] - r * r / 1.274e7; pos[k * 3 + 2] = Math.sin(a) * r; if (r < 40) pos[k * 3 + 1] = bank(pos[k * 3], pos[k * 3 + 2], pos[k * 3 + 1]); }
  const idx = new Uint32Array((nr - 1) * na * 6); let o = 0; for (let i = 0; i + 1 < nr; i++) for (let j = 0; j < na; j++) { const a = i * na + j, b = i * na + (j + 1) % na, c = a + na, d = b + na; idx.set([a, b, c, b, d, c], o); o += 6; }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); lg.setIndex(new THREE.BufferAttribute(idx, 1));
  const box = (b) => new THREE.Vector4(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
  const mapU = { nA: { value: T[0] }, nB: { value: T[1] }, nC: { value: T[2] }, nD: { value: T[3] }, fA: { value: T[4] }, fB: { value: T[5] }, fC: { value: T[6] }, fD: { value: T[7] }, nX: { value: box(M.near) }, fX: { value: box(M.far) } };
  const MAPS = `uniform sampler2D nA, nB, nC, nD, fA, fB, fC, fD; uniform vec4 nX, fX;
    float hz8(vec3 b, vec3 c, vec3 d){ float a = atan(uSun.z, uSun.x) / 6.2831853 * 8.; a = mod(a + 8., 8.); float i = floor(a), f = a - i; float h[8] = float[8](b.x, b.y, b.z, c.x, c.y, c.z, d.x, d.y); int k = int(i); return mix(h[k], h[(k + 1) % 8], f) * 1.0471976; }
    // normal, snow, how much sun, how much sky
    void land(vec3 P, out vec3 N, out float snow, out float sh, out float sky){ vec2 u = (P.xz - nX.xy) / nX.zw, v = (P.xz - fX.xy) / fX.zw; vec2 e = min(u, 1. - u); float k = smoothstep(.0, .06, min(e.x, e.y)); vec3 a = texture2D(fA, v).rgb, b = texture2D(fB, v).rgb, c = texture2D(fC, v).rgb, d = texture2D(fD, v).rgb;
      float el = asin(clamp(uSun.y, -1., 1.)); float s1 = smoothstep(-.03, .03, el - hz8(b, c, d));
      if (k > 0.) { a = mix(a, texture2D(nA, u).rgb, k); vec3 q = texture2D(nB, u).rgb, r = texture2D(nC, u).rgb, w = texture2D(nD, u).rgb; s1 = mix(s1, smoothstep(-.012, .022, el - hz8(q, r, w)), k); d.z = mix(d.z, w.z, k); }
      vec2 n = a.xy * 2. - 1.; N = normalize(vec3(n.x, sqrt(max(1. - dot(n, n), .02)), n.y)); snow = a.z; sh = s1; sky = d.z; }`;
  const landVS = 'varying vec3 vP, vN; varying vec2 vUv; varying float vK; void main(){ vK = 0.; vUv = vec2(0.); vN = vec3(0., 1., 0.); vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }';
  const land = new THREE.Mesh(lg, outMat(`
      if (uOpen > .5 && abs(vP.x) < 3.0 && vP.z < -7.4 && vP.y < 4.9) discard; if (abs(vP.x) < 2.0 && vP.z < 5.72 && vP.z > -15.9 && vP.y < 8.) discard;                 // inside the doorway
      vec3 N; float snow, sh, sky; land(vP, N, snow, sh, sky); float dist = length(vP - cameraPosition), r = length(vP.xz);
      float near_ = smoothstep(260., 20., dist);
      vec3 V = normalize(cameraPosition - vP); float sea = smoothstep(${(M.sea + 2.5).toFixed(1)}, ${(M.sea + 0.6).toFixed(1)}, vP.y);
      // brown sandstone and shale in level beds, broken into blocks and scree. Detail fades with the size of a pixel on the ground
      float fw = max(length(dFdx(vP)), length(dFdy(vP))), f1 = smoothstep(5., 1., fw), f2 = smoothstep(1.1, .25, fw);
      float yb = vP.y + 14. * (fbm(vP.xz * .005) - .5) + 2.6 * (vnoise(vP.xz * .05) - .5) * f1; float b1 = vnoise(vec2(yb * .06, vP.x * .0012)), b2 = vnoise(vec2(yb * .30 + 7., vP.x * .004)); float scr = fbm(vP.xz * .035 + yb * .02), blk = mix(.5, fbm(vP.xz * .14 + yb * .05), f1), peb = .5 + (vnoise(vP.xz * 1.9) - .5) * .6 * smoothstep(.40, .08, fw) + (vnoise(vP.xz * 5.3) - .5) * .4 * smoothstep(.14, .03, fw);
      vec3 rock = mix(vec3(.085, .060, .045), vec3(.215, .158, .118), b1); rock = mix(rock, vec3(.30, .235, .18), smoothstep(.62, .9, b2) * .55); rock *= .62 + .55 * scr + .35 * (blk - .5) + .30 * (peb - .5);
      float led = b2 - .5;
      float sn = snow + .20 + .55 * (fbm(vP.xz * .012) - .5) + .50 * (fbm(vP.xz * .05) - .5) + .34 * (blk - .5) + .30 * (peb - .5) * f2 + led * .42 + uSnowAdd; sn = smoothstep(.40, .62, sn); sn = max(sn, smoothstep(62., 30., r));
      // wind-carved snow close to the camera
      vec2 w = vec2(dot(vP.xz, vec2(.8, .6)), dot(vP.xz, vec2(-.6, .8))); float sas = mix(.5, fbm(vec2(w.x * .22, w.y * .95)), smoothstep(.7, .08, fw * uSm)) * .8 + mix(.5, fbm(vec2(w.x * 1.1, w.y * 4.2)), smoothstep(.12, .025, fw)) * .22; float fine = .5 + (vnoise(vP.xz * 17.) - .5) * .5 * smoothstep(.032, .008, fw) + (vnoise(vP.xz * 43.) - .5) * .5 * smoothstep(.013, .003, fw);
      vec3 Ns = bump(N, ((sas - .5) * .40 + fine * .007) * near_ * sn + (fbm(w * vec2(.10, .26) + 5.) * 1.5) * smoothstep(420., 60., dist) * smoothstep(2.6, .35, fw * uSm) * sn + (1. - sn) * blk * 1.2 * f1); vec3 Nr = bump(N, blk * 2.6 * f1 + peb * .22 * f2); N = normalize(mix(Nr, Ns, sn));
      // the road and the footpath
      vec3 alb = mix(rock, vec3(.90, .90, .905) * (.96 + .06 * mix(.5, fine, f2)), sn);
      float ndl = max(dot(N, uSun), 0.), bs = boxSh(vP, vec3(-2.15, -2., -13.), vec3(2.15, 8.6, 5.8)); float s = sh * bs;
      vec3 sss = vec3(1., .72, .5) * .05 * sn * s; vec3 col = alb * (uSunC * (ndl * s) / 3.14159 * 1.0 + ambient(N) * sky * (.72 + .28 * bs)) + alb * glow(vP, N) + sss * uSunC * .2;
      col += alb * vec3(.5, .42, .36) * .10 * (1. - N.y) * sky * uAmb;
      vec2 cell = floor(vP.xz * 95.); vec2 ch = fract(sin(vec2(dot(cell, vec2(12.71, 31.17)), dot(cell, vec2(26.95, 18.33)))) * 4375.85); float gl = fract((ch.x + ch.y) * (ch.x + 3.7) * 47.31 + floor(V.x * 8.) * .37); col += (uSunC * s * .5 + 1.4 * glow(vP, vec3(0., 1., 0.)) + .10) * smoothstep(.9972, 1., gl) * sn * smoothstep(26., 2., dist) * 3.;
      if (sea > .001) { vec3 R = reflect(-V, normalize(vec3((vnoise(vP.xz * .02 + uT * .05) - .5) * .08, 1., (vnoise(vP.xz * .017) - .5) * .08))); float F = .03 + .97 * pow(1. - max(V.y, 0.), 5.); vec3 wa = mix(vec3(.030, .036, .042), skyBase(normalize(vec3(R.x, abs(R.y), R.z))), F); float fl = smoothstep(.56, .60, fbm(vP.xz * .0021 + 3.) + .16 * (vnoise(vP.xz * .02) - .5)); wa = mix(wa, vec3(.7) * (uSunC * uSun.y / 3.14 * sh + ambient(vec3(0., 1., 0.))), fl); col = mix(col, wa, sea); }
      gl_FragColor = vec4(haze(col, vP), 1.);`, MAPS + ' uniform float uSnowAdd, uOpen, uSm;', mapU, { vs: landVS }));
  land.frustumCulled = false; group.add(land);

  // ---------------------------------------------------------------- the sky
  const sky = makeSky(); group.add(sky);

  // ---------------------------------------------------------------- the doorway
  const door = new THREE.Group(); group.add(door); const add = (g, m) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; door.add(x); return x; };
  const W = 2.15, F = 5.8, TOP = 8.6, shade = `float bs = 1.; vec3 L = uSun; float ndl = max(dot(N, L), 0.); vec3 col = alb * (uSunC * ndl / 3.14159 * sun_ + ambient(N) * ao) + alb * glow(vP, N) * .8;`;
  const concF = `if (uOpen > .5 && vP.z < -7.6 && vP.y < 4.9) discard; vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 a = abs(N); vec2 q = a.x > a.z ? vP.zy : (a.y > .7 ? vP.xz : vP.xy); float n = fbm(q * 1.2), n2 = vnoise(q * 9.); float brd = smoothstep(.485, .5, abs(fract(q.y * 2.6) - .5)), tie = smoothstep(.05, .035, length(mod(q + .3, vec2(1.55, 1.54)) - vec2(.77)));
      vec3 alb = mix(vec3(.30, .265, .235), vec3(.50, .46, .42), n + .2 * n2 - .1); alb *= 1. - .30 * brd - .5 * tie; alb *= 1. - .30 * smoothstep(.5, .85, vnoise(vec2(q.x * 3.2, q.y * .22))) * step(a.y, .5);
      float sn = smoothstep(.30, .75, N.y + .25 * (vnoise(vP.xz * 2.) - .5)); float rime = smoothstep(.42, .95, fbm(q * 1.7 + 4.) * .55 + fbm(q * 13.) * .40 + .34 * smoothstep(1.6, -.7, vP.y) - .06); sn = max(sn, rime * .7); N = bump(N, (n2 * .010 - brd * .012 + sn * n * .05)); alb = mix(alb, vec3(.84, .845, .86), sn);
      float ao = mix(.45, 1., smoothstep(-.6, 2.5, vP.y)); float sun_ = 1.; if (vP.z < 5.6 && a.y < .5) sun_ = smoothstep(-.5, .6, vP.y - (-.55 + max(-vP.z - 1., 0.) * .42) ); ${shade}
      gl_FragColor = vec4(haze(col, vP), 1.);`;
  { const G = [], B = (x0, x1, y0, y1, z0, z1, c = 0.05) => G.push([at(chamfer(x1 - x0, y1 - y0, z1 - z0, c), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), 0]);
    B(-W, -W + 0.55, -2.5, TOP, -16, F); B(W - 0.55, W, -2.5, TOP, -16, F); B(-W, W, TOP - 0.02, TOP + 0.34, -16, -9.2); B(-W, W, TOP - 0.45, TOP + 0.02, F - 0.5, F); B(-W + 0.5, W - 0.5, 3.02, 3.66, -9, F - 0.12, 0.03); B(-W + 0.5, -1.27, -0.6, 3.1, 4.9, F - 0.2, 0.02); B(1.27, W - 0.5, -0.6, 3.1, 4.9, F - 0.2, 0.02); B(-1.4, 1.4, 2.62, 3.1, 4.9, F - 0.2, 0.02); B(-W + .5, W - .5, -1.2, -0.0, -8, F + 0.05, 0.02);
    add(merge(G), outMat(concF, 'uniform float uOpen;', {}, { side: THREE.DoubleSide })); }
  // the art over the door and along the roof: hundreds of steel and prism triangles that throw the light back
  { const r = mulberry(77), P = [], Nn = [], K = [], UV = []; const panel = (nu, nv, map, jit) => { const g = []; for (let i = 0; i <= nv; i++) { g.push([]); for (let j = 0; j <= nu; j++) { const e = i === 0 || i === nv, f = j === 0 || j === nu; g[i].push(map((j + (f ? 0 : (r() - 0.5) * jit)) / nu, (i + (e ? 0 : (r() - 0.5) * jit)) / nv, (r() - 0.5) * 0.34)); } }
      const tri = (a, b, c) => { const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize(), k = r(); [a, b, c].forEach((v, i) => { P.push(v.x, v.y, v.z); Nn.push(n.x, n.y, n.z); K.push(k); UV.push(i === 1 ? 1 : 0, i === 2 ? 1 : 0); }); };
      for (let i = 0; i < nv; i++) for (let j = 0; j < nu; j++) { const a = g[i][j], b = g[i][j + 1], c = g[i + 1][j + 1], d = g[i + 1][j]; if (r() < 0.5) { tri(a, b, c); tri(a, c, d); } else { tri(a, b, d); tri(b, c, d); } } };
    panel(7, 11, (u, v, d) => V3(-1.6 + 3.2 * u, 3.66 + v * 4.5, F - 0.55 + d), 0.62); panel(7, 28, (u, v, d) => V3(-1.6 + 3.2 * u, TOP - 0.30 + d, F - 0.5 - v * 14.2), 0.62);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Nn), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(UV), 2)); g.setAttribute('k', new THREE.BufferAttribute(new Float32Array(K), 1));
    add(g, outMat(`vec3 N = normalize(vN), V = normalize(cameraPosition - vP); if (dot(N, V) < 0.) N = -N; vec3 R = reflect(-V, N); vec3 b = vec3(vUv, 1. - vUv.x - vUv.y); float e = min(b.x, min(b.y, b.z)); float edge = smoothstep(.045, .012, e / max(fwidth(e) * 0. + 1., 1.));
      float tw = .5 + .5 * sin(uT * (.35 + vK * .5) + vK * 60. + dot(V, vec3(9., 7., 5.)) * (2. + 3. * vK)); float face = .16 + 1.5 * pow(tw, 3.) * step(.28, vK) + 2.6 * pow(tw, 10.) * step(.72, vK);
      vec3 tint = mix(vec3(1., .985, .96), vec3(1., .80, .60), step(.80, fract(vK * 7.3)) * .8); vec3 col = skyBase(normalize(vec3(R.x, abs(R.y), R.z))) * .55 * (.5 + .5 * vK) + tint * face * uGlow * 1.15 + tint * edge * uGlow * 1.1; float in_ = .75 + .25 * vnoise(vUv * 7. + vK * 30.); col *= in_;
      gl_FragColor = vec4(haze(col, vP), 1.);`, '', {}, { side: THREE.DoubleSide })); }
  // the footbridge: a steel grating with rails, and snow on it
  { const G = []; for (let i = 0; i < 74; i++) G.push([at(new THREE.BoxGeometry(2.1, 0.035, 0.05), 0, -0.02, F + 0.1 + i * 0.12), 0]); for (const s of [-1, 1]) { G.push([at(new THREE.BoxGeometry(0.09, 0.22, 9), s * 1.08, -0.1, F + 4.5), 0]); for (const y of [0.55, 1.08]) G.push([at(new THREE.CylinderGeometry(0.025, 0.025, 9, 10), s * 1.12, y, F + 4.5, Math.PI / 2), 0]); for (let i = 0; i <= 6; i++) { G.push([at(new THREE.BoxGeometry(0.05, 1.2, 0.05), s * 1.12, 0.5, F + 0.2 + i * 1.44), 0]); G.push([at(new THREE.BoxGeometry(0.07, 2.2, 0.07), s * 1.0, -1.2, F + 0.2 + i * 1.44), 0]); } }
    add(merge(G), outMat(`vec3 N = normalize(vN); vec3 alb = vec3(.20, .165, .135) * (.7 + .6 * vnoise3(vP * 20.)); float sn = smoothstep(.4, .8, N.y) * smoothstep(.30, .62, fbm(vP.xz * 2.3) + .12); alb = mix(alb, vec3(.84), sn); float ao = .8, sun_ = 1.; ${shade} gl_FragColor = vec4(haze(col, vP), 1.);`)); }
  // stakes and lamps along the way up, boulders in the snow
  { const G = [], r = mulberry(8); for (let i = 0; i < 7; i++) for (const s of [-1, 1]) G.push([at(new THREE.CylinderGeometry(0.03, 0.03, 2.0, 8), s * (3.0 + i * 0.25), -0.1 - i * 0.35, 16 + i * 6.5), 0]);
    for (let i = 0; i < 80; i++) { const a = r() * 6.28, d = 9 + r() * 74, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.abs(x) < 4.5) continue; const ig = Math.log(d / 1.2) / Math.log(1.0235) + 1, j = ((Math.round(a / 6.2832 * na) % na) + na) % na, Y4 = [Math.floor(ig), Math.ceil(ig)].flatMap((q) => [-1, 0, 1].map((k) => H[Math.min(nr - 1, q) * na + (j + k + na) % na])), y = Math.min(...Y4); if (Math.max(...Y4) - y > 0.10 + d * 0.012) continue; const s = 0.18 + 0.75 * r() ** 4; const g = new THREE.IcosahedronGeometry(s, 3); const p = g.attributes.position; for (let q = 0; q < p.count; q++) { const v = V3(p.getX(q), p.getY(q), p.getZ(q)), n = 1 + 0.22 * Math.sin(v.x / s * 3 + i) * Math.cos(v.z / s * 4 + i * 2) + 0.05 * Math.sin(v.x / s * 9 + v.z / s * 7 + i); p.setXYZ(q, v.x * n * 1.3, v.y * n * 0.8, v.z * n); } g.computeVertexNormals(); G.push([at(g, x, y - s * 0.30, z, 0, r() * 6, 0), 1]); }
    add(merge(G), outMat(`vec3 N = normalize(vN); vec3 alb = vK > .5 ? mix(vec3(.07, .052, .04), vec3(.19, .145, .11), vnoise3(vP * 5.)) : mix(vec3(.36, .13, .07), vec3(.8), step(.5, fract(vP.y * 1.1))); N = bump(N, vnoise3(vP * 11.) * .05 * smoothstep(.05, .012, length(dFdx(vP)))); float sn = vK > .5 ? smoothstep(.05, .35, N.y + .5 * (vnoise3(vP * 4.) - .5)) : 0.; alb = mix(alb, vec3(.84, .845, .86), sn); float ao = .85, sun_ = 1.; ${shade} gl_FragColor = vec4(haze(col, vP), 1.);`)); }
  // the outer doors
  const steel = outMat(`vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N; vec3 alb = mix(vec3(.16, .115, .085), vec3(.26, .20, .155), vnoise3(vP * vec3(30., 1.5, 3.))); alb = vK > .5 ? vec3(.5, .47, .43) : alb; float sn = smoothstep(.45, 1., fbm(vP.xy * 2. + 2.) * .45 + fbm(vP.xy * 15.) * .45 + .50 * smoothstep(1.3, .0, vP.y)); alb = mix(alb, vec3(.85), sn * .85); float ao = .7, sun_ = .0; ${shade} gl_FragColor = vec4(haze(col, vP), 1.);`, '', {}, { side: THREE.DoubleSide });
  const outer = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 1.27, 1.31, 5.05); const g = merge([[chamfer(1.26, 2.62, 0.09, 0.01), 0], [at(chamfer(1.02, 1.0, 0.03, 0.01), 0, 0.62, 0.05), 0], [at(chamfer(1.02, 1.0, 0.03, 0.01), 0, -0.62, 0.05), 0], [at(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 10), -s * 0.5, 0, 0.12), 1]]); g.translate(-s * 0.63, 0, 0); p.add(new THREE.Mesh(g, steel)); door.add(p); return p; });
  const setOuter = (k) => { outer[0].rotation.y = 1.62 * k; outer[1].rotation.y = -1.62 * k; };

  // ---------------------------------------------------------------- the cut face of the mountain (at x = uCut)
  const pt = new THREE.DataTexture(prof, M.pn, 1, THREE.RedFormat, THREE.FloatType); pt.minFilter = pt.magFilter = THREE.NearestFilter; pt.needsUpdate = true;
  const fg = new THREE.PlaneGeometry(300, 230).rotateY(Math.PI / 2).translate(0, 15, -110);
  const face = new THREE.Mesh(fg, outMat(`float iz = (vP.z - ${M.pz0.toFixed(1)}) / ${M.pstep}; int i0 = clamp(int(floor(iz)), 0, ${M.pn - 2}); float gy = mix(texelFetch(uProf, ivec2(i0, 0), 0).r, texelFetch(uProf, ivec2(i0 + 1, 0), 0).r, clamp(iz - float(i0), 0., 1.)); if (vP.y > gy) discard; float z = vP.z, y = vP.y;
      // the hollow parts, and the concrete round them
      float dP = max(abs(z + 1.2) - 6.8, abs(y - 1.5) - 1.5), dT = max(abs(z + 33.) - 25., abs(y - 2.25) - 2.25), dJ = max(abs(z + 58.4) - .5, abs(y - 1.25) - 1.25), dH = max(abs(z + 72.4) - 13.6, abs(y - 3.) - 3.); float dA = max(max(abs(z + 1.75) - 7.45, abs(y - 5.88) - 2.2), 0.); float d = min(min(dP, dT), min(dJ, dH)); if (d < 0.) discard; bool out_ = z > -9.2 && y > 3.66; if (out_ && y < 8.1) discard; if (z > 5.8) discard;
      float lin = smoothstep(.40, .34, d + .05 * vnoise(vP.zy * 5.)); if (out_ ) lin = 1.;
      // permafrost: sandstone and shale, broken into blocks, with ice in the cracks
      float yb = y + 3.4 * (fbm(vec2(z * .03, y * .02)) - .5) + z * .045; vec2 w = vec2(z, yb) + .9 * (vec2(fbm(vP.zy * .5), fbm(vP.zy * .5 + 8.)) - .5);
      vec3 v1 = vor(w * vec2(.21, .52)), v2 = vor(w * vec2(.75, 1.5) + 9.); float gr = vnoise(vP.zy * 3.1) * .4 + vnoise(vP.zy * 11.) * .35 + vnoise(vP.zy * 34.) * .25, big = fbm(vec2(z, y) * .09 + 3.);
      float bed = vnoise(vec2(yb * .30, 1.)), thin = vnoise(vec2(yb * 2.6, z * .06)); vec3 c = mix(vec3(.070, .053, .043), vec3(.180, .138, .108), smoothstep(.2, .8, bed)); c *= .70 + .55 * v1.z + .22 * (v2.z - .5); c *= .62 + .75 * big; c *= .80 + .40 * gr; c *= .90 + .20 * thin;
      float c1 = smoothstep(.085, .02, v1.y), c2 = smoothstep(.10, .02, v2.y), wide = smoothstep(.40, .66, vnoise(w * .11 + 2.)); float ice1 = c1 * wide, ice2 = c2 * smoothstep(.56, .72, vnoise(w * .19 + 6.)) * .7; c *= 1. - .55 * c1 * (1. - wide) - .35 * c2;
      float len = smoothstep(.83, .88, vnoise(vec2(z * .10, yb * 1.6)) * .82 + .18 * vnoise(vec2(z * 1.1, yb * 5.))); float ice = clamp(ice1 + ice2 + len * .8, 0., 1.); vec2 sq = vP.zy * 11., si = floor(sq); float spark = 2.2 * pow(h21(si), 60.) * smoothstep(.30, .04, length(sq - si - .32 - .36 * vec2(h21(si + 3.7), h21(si + 11.3))));
      vec3 N = bump(vec3(1., 0., 0.), gr * .07 + v1.z * .05 + v2.z * .02 - c1 * .10 - c2 * .03); vec3 alb = mix(c, vec3(.72, .73, .74), ice * .85); alb = mix(alb, vec3(.88, .882, .89), smoothstep(1.3, .9, gy - y + .5 * vnoise(vec2(z * .5, 0.))));
      vec3 cc = vec3(.50, .465, .425) * (.8 + .3 * gr); alb = mix(alb, cc, lin); float df = exp(-max(d, 0.) * .55);
      float ndl = max(dot(N, uSun), 0.); vec3 col = alb * (uSunC * ndl / 3.14 * .16 + ambient(N) * .95); col += alb * vec3(1., .92, .82) * df * .9 * uFace; col += (ice * .9 + spark * .5) * vec3(.95, .96, 1.) * uVein * (.35 + .65 * vnoise(w * .22 - uT * .25)) * (1. - lin); col += alb * uVein * .25;
      gl_FragColor = vec4(haze(col, vP), 1.);`, `uniform sampler2D uProf; uniform float uVein, uFace;
      // cells: nearest distance, distance to the crack, a tone per block
      vec3 vor(vec2 p){ vec2 i = floor(p), f = p - i; float d1 = 9., d2 = 9., id = 0.; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)); vec2 o = g + .12 + .76 * vec2(h21(i + g), h21(i + g + 41.7)) - f; float d = dot(o, o); if (d < d1) { d2 = d1; d1 = d; id = h21(i + g + 7.3); } else if (d < d2) d2 = d; } d1 = sqrt(d1); d2 = sqrt(d2); return vec3(d1, d2 - d1, id); }`, { uProf: { value: pt } }, { vs: 'varying vec3 vP, vN; varying vec2 vUv; varying float vK; uniform float uCut; void main(){ vK = 0.; vUv = uv; vN = vec3(1., 0., 0.); vP = position + vec3(uCut - .02, 0., 0.); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }' }));
  face.frustumCulled = false; face.visible = false; group.add(face);

  // ---------------------------------------------------------------- blowing snow: flakes that wrap round the camera, streaks along the ground
  const NF = 5200, fp = new Float32Array(NF * 3), fr = new Float32Array(NF * 4), r = mulberry(3); for (let i = 0; i < NF; i++) { fp.set([r(), r(), r()], i * 3); fr.set([r(), r(), r(), r()], i * 4); }
  const FG = new THREE.BufferGeometry(); FG.setAttribute('position', new THREE.BufferAttribute(fp, 3)); FG.setAttribute('rr', new THREE.BufferAttribute(fr, 4));
  const FU = { ...OU, uSz: { value: 26 }, uH: { value: 1 }, uAmt: { value: 1 }, uW: { value: V3(-5.5, -1.1, 2.0) }, uTL: { value: 1 } };
  const flakes = new THREE.Points(FG, new THREE.ShaderMaterial({ uniforms: FU, transparent: true, depthWrite: false, vertexShader: `attribute vec4 rr; uniform float uT, uSz, uH, uAmt, uTL; uniform vec3 uW; varying float vA; varying vec3 vP;
      void main(){ vec3 q = position * uSz + uW * (.6 + .8 * rr.x) * uT + vec3(sin(uT * (1. + rr.y * 2.) + rr.z * 40.), sin(uT * 1.7 + rr.w * 40.) * .5, cos(uT * (1.3 + rr.x) + rr.y * 40.)) * .35; vec3 b = cameraPosition - uSz * .5; q = mod(q - b, uSz) + b; vP = q; vec4 mv = viewMatrix * vec4(q, 1.); gl_Position = projectionMatrix * mv; float d = -mv.z; vec3 e = abs(q - cameraPosition) / (uSz * .5);
        vA = (1. - smoothstep(.7, 1., max(e.x, max(e.y, e.z)))) * smoothstep(.5, 1.6, d) * step(rr.w, uAmt); gl_PointSize = d < .4 ? 0. : clamp((.012 + .026 * rr.z * rr.z) * uH / d, 1.1, 22.); }`,
    fragmentShader: `varying float vA; varying vec3 vP; ${OUT_GLSL} void main(){ vec2 c = gl_PointCoord - .5; float a = exp(-dot(c, c) * 16.) * vA; if (a < .01) discard; vec3 l = ambient(vec3(0., 1., 0.)) * .95 + uSunC * .16 + glow(vP, vec3(0., 1., 0.)) * .5; gl_FragColor = vec4(l, a * .85); }` })); flakes.frustumCulled = false; group.add(flakes);
  return { group, land, sky, door, face, flakes, FU, setOuter, profile: (z) => prof[Math.max(0, Math.min(M.pn - 1, Math.round((z - M.pz0) / M.pstep)))], meta: M };
}

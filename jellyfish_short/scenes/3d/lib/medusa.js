// scenes/3d/lib/medusa.js -- Turritopsis dohrnii, about 4 mm tall (1 unit = 1 mm), built to swim, suffer and turn back.
//   new Medusa({ nt, hi, seed })   glass bell (outer and inner skin + velum), four radial canals, brown-red cross-shaped
//                                  stomach with egg pads, a ring of tentacles with bulbs and eyespots
//   m.clip(pose, t0, t1, opts)     pose(t) -> { pos, quat, scale, S }; the tentacles are simulated once over [t0, t1]
//                                  (240 steps a second, overdamped chains pulled by the margin and pushed by the jet)
//   m.update(t)                    poses everything at t (any order, any fraction of a frame)
// S (state): c, c2 contraction (bell, margin); fold (margin tucks in); clover (four lobes); ball 0..1; len (tentacles);
//            man (stomach size); milk (tissue gets dense); wrinkle, starve, wound (0..1); open (velum); nt tentacles
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';
import { WU, LIGHT } from './water.js';

const TAU = Math.PI * 2, cl = (x) => Math.min(1, Math.max(0, x)), ss = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); }, mix = (a, b, u) => a + (b - a) * u;
export const REST = { c: 0, c2: 0, fold: 0, clover: 0, ball: 0, len: 1, man: 1, milk: 0, wrinkle: 0, starve: 0, wound: 0, dens: 1, eggs: 1, rb: 0.62, yb: 0.56 };

/** one swimming stroke: contraction 0..1 for a phase in turns (quick squeeze, slow opening, short glide) */
export function pulse(p) { p -= Math.floor(p); return p < 0.24 ? Math.sin(Math.PI / 2 * p / 0.24) ** 2 : 1 - ss(0.26, 0.86, p); }
/** distance swum after p strokes (in strokes): it surges with every squeeze */
export function surge(p) { return p - 0.115 * Math.sin(TAU * (p - 0.02)) - 0.02 * Math.sin(2 * TAU * (p - 0.05)); }

export const COMMON = `varying vec3 vW, vN, vL; varying vec2 vUv; varying float vTh; uniform float uT; ${NOISE} ${LIGHT}
  float hg(float c, float g){ return (1. - g * g) / pow(1. + g * g - 2. * g * c, 1.5); }
  float spec(vec3 N, vec3 V, vec3 L, float a){ vec3 H = normalize(V + L); float n = max(dot(N, H), 0.); float d = n * n * (a * a - 1.) + 1.; return a * a / (3.1416 * d * d) * max(dot(N, L), 0.); }
  vec3 clean(vec3 c){ if (any(isnan(c)) || any(isinf(c))) return vec3(0.); return min(c, vec3(24.)); }`;
export const VERT = `attribute float aTh; ${'varying vec3 vW, vN, vL; varying vec2 vUv; varying float vTh;'}
  void main(){ vUv = uv; vTh = aTh; vL = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;

function bellMaterial(U, inner, side) {
  return new THREE.ShaderMaterial({ uniforms: { ...WU, ...U }, side, transparent: true, depthWrite: !inner && side === THREE.FrontSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: VERT, fragmentShader: `${COMMON} uniform float uDens, uMilk, uC, uAlpha, uWound, uStarve, uBallK, uWarmK, uSeed;
    void main(){
      vec3 V = normalize(cameraPosition - vW), N = normalize(vN); float nv = dot(N, V); if (nv < 0.) { N = -N; nv = -nv; }
      float u = vUv.x, ph = vUv.y * 6.28318, back = ${side === THREE.BackSide ? '1.' : '0.'};
      // the wound: a ragged bite out of the margin
      float bite = 0.; if (uWound > 0.) { float dp = abs(mod(ph - 5.35 + 3.14159, 6.28318) - 3.14159); float e = dp * 1.55 + .10 * vnoise(vec2(ph * 26., u * 22.)) + .05 * vnoise(vec2(ph * 70., u * 60.)); float lim = mix(2., .54, uWound) + e * e * 1.9 ; bite = u - lim; if (bite > 0. && u <= 1.3) discard; }
      vec2 cell = vec2(ph * 26., u * 46.); float fw = clamp(fwidth(cell.y) * 1.2, 0., 1.);
      float mos = mix(.5 * vnoise(cell) + .5 * vnoise(cell * 2.1 + 9.), .5, fw);
      float path = vTh * (.34 + .50 * (1. / max(nv, .055) - 1.));
      ${inner ? `
      float vel = smoothstep(1., 1.02, u);
      float dphi = abs(fract(ph / 1.570796 + .5) - .5) * 1.570796, rad = max(length(vL.xz), .05), dist = dphi * rad;
      float canal = smoothstep(.075, .012, dist + .020 * vnoise(vec2(u * 30., 3.))) * smoothstep(.10, .22, u) * (1. - vel);
      float ringc = smoothstep(.030, .012, abs(u - .968));
      float mus = (.5 + .5 * sin(u * 330. + 1.5 * vnoise(vec2(ph * 9., u * 5.)))) * smoothstep(.25, .6, u) * (1. - smoothstep(.35, .9, fwidth(u) * 330.));
      float tau = uDens * path * (.62 + .30 * mos) * (1. + 1.1 * mus * (.35 + .65 * uC)) + (canal * .34 + ringc * .45) * (1. + uMilk);
      tau = mix(tau, .055 / max(nv, .16) + .10 * smoothstep(1.03, 1., u), vel);` : `
      float dots = smoothstep(.80, .93, vnoise(vec2(ph * 38., u * 60.))) * (1. - fw) * smoothstep(1., .5, u) ;
      float tau = uDens * path * (.72 + .24 * mos) + dots * .05; float canal = 0., vel = 0.;`}
      tau *= 1. + uStarve * .9 * smoothstep(.35, .75, fbm(vec2(ph * 3., u * 6.) + uSeed)) + uStarve * .25;
      if (uWound > 0.) tau += smoothstep(-.050, -.004, bite) * .85 * uWound;
      float a = 1. - exp(-tau);
      float ct = dot(-uSun, V); vec3 sun = uSunC * (.12 + .20 * hg(ct, .52));
      vec3 amb = envC(normalize(N * .8 + vec3(0., .55, 0.))) * 1.05 + .05 * uGlowC;
      vec3 tint = mix(vec3(1., .955, .885), vec3(.96, .80, .66), clamp(uStarve * .7 + canal * .25, 0., 1.));
      // the glow of the red stomach on the glass around it
      float near = exp(-length(vL - vec3(0., 1.55, 0.)) * .95); tint = mix(tint, vec3(1., .60, .42), uWarmK * near * .55);
      vec3 S = tint * (sun + amb);
      // tissue: when the bell turns into a ball it becomes milky, lit like wax, with the old stomach shining through
      if (uMilk > 0.) {
        vec3 q = vL * 11.; float n1 = vnoise3(q), n2 = vnoise3(q * 2.3 + 4.); vec3 g = vec3(vnoise3(q + vec3(.35, 0., 0.)), vnoise3(q + vec3(0., .35, 0.)), vnoise3(q + vec3(0., 0., .35))) - n1; vec3 Nb = normalize(N - g * .75 * uBallK);
        float wrap = clamp((dot(Nb, uSun) + .55) / 1.55, 0., 1.); vec3 alb = mix(vec3(.93, .80, .66), vec3(.80, .52, .36), smoothstep(.35, .75, n1 * .6 + n2 * .4) * .55); float core = pow(nv, 1.6);
        alb = mix(alb, vec3(.62, .24, .13), core * .62 * uBallK);
        vec3 wax = alb * (uSunC * .30 * wrap * wrap + envC(normalize(Nb + vec3(0., .4, 0.))) * .85 + .02) + uSunC * vec3(1., .72, .50) * pow(1. - nv, 2.4) * .16 * (1. + 1.4 * max(ct, 0.)) + vec3(.55, .16, .07) * core * .22 * uBallK;
        float am = 1. - exp(-(.25 + 3.2 * uMilk) * (.35 + .5 / max(nv, .3))); a = mix(a, max(a, am), uMilk); S = mix(S, wax, uMilk);
        N = normalize(mix(N, Nb, .8 * uMilk));
      }
      vec3 R = reflect(-V, N); float F = .022 + .60 * pow(1. - nv, 5.);
      vec3 sp = ${inner ? 'vec3(0.)' : `(uSunC * (spec(N, V, uSun, .13) * .050 + spec(N, V, normalize(vec3(-.75, .35, .55)), .20) * .020) + envC(R) * F * .55) * (1. - .75 * back)`};
      sp += uSunC * spec(N, V, uSun, .34) * .035 * uMilk;
      gl_FragColor = vec4(clean(S * a + sp) * uAlpha, a * uAlpha); }` });
}
export const SOLID = (body) => `${COMMON} uniform float uStarve, uMilk, uAlpha, uSeed;
  void main(){ vec3 V = normalize(cameraPosition - vW), N = normalize(vN); if (dot(N, V) < 0.) N = -N; float u = vUv.x, ph = vUv.y * 6.28318; vec3 alb; float gloss = .5, tr = 1.; ${body}
    float nv = max(dot(N, V), 0.), ct = dot(-uSun, V), w = clamp((dot(N, uSun) + .45) / 1.45, 0., 1.);
    vec3 c = alb * (uSunC * .34 * w * w + envC(normalize(N + vec3(0., .35, 0.))) * .95 + .018 * uGlowC);
    c += alb * uSunC * tr * (.10 + .42 * pow(max(ct, 0.), 2.)) * (.35 + .65 * pow(1. - nv, 1.5));
    c += uSunC * (spec(N, V, uSun, .22) * .055 + spec(N, V, normalize(vec3(-.75, .35, .55)), .25) * .025) * gloss + envC(reflect(-V, N)) * (.03 + .4 * pow(1. - nv, 4.)) * gloss;
    gl_FragColor = vec4(clean(c), 1.); }`;

// a grid surface whose points are written by a function; normals by differences across the grid (closed in phi)
class Grid {
  constructor(nu, nphi, mat, order) {
    this.nu = nu; this.np = nphi; const n = (nu + 1) * (nphi + 1); this.P = new Float32Array(n * 3); this.N = new Float32Array(n * 3); this.T = new Float32Array(n); const uv = new Float32Array(n * 2), idx = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nphi; j++) { const k = i * (nphi + 1) + j; uv[k * 2] = i / nu; uv[k * 2 + 1] = j / nphi; if (i < nu && j < nphi) { const a = k, b = k + 1, c = k + nphi + 1, d = c + 1; idx.push(a, b, c, b, d, c); } }
    const g = this.geo = new THREE.BufferGeometry(); this.uv = uv; g.setAttribute('position', this.pa = new THREE.BufferAttribute(this.P, 3)); g.setAttribute('normal', this.na = new THREE.BufferAttribute(this.N, 3)); g.setAttribute('aTh', this.ta = new THREE.BufferAttribute(this.T, 1)); g.setAttribute('uv', this.ua = new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    this.meshes = [].concat(mat).map((m, i) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = [].concat(order)[i]; return o; });
  }
  finish() {
    const { nu, np, P, N } = this, w = np + 1;
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= np; j++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(nu, i + 1), j0 = j === 0 ? np - 1 : j - 1, j1 = j === np ? 1 : j + 1, a = (i0 * w + j) * 3, b = (i1 * w + j) * 3, c = (i * w + j0) * 3, d = (i * w + j1) * 3, k = (i * w + j) * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[d] - P[c], vy = P[d + 1] - P[c + 1], vz = P[d + 2] - P[c + 2];
      let x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux, l = Math.sqrt(x * x + y * y + z * z);
      if (l < 1e-9) { x = 0; y = i < nu / 2 ? 1 : -1; z = 0; l = 1; } N[k] = x / l; N[k + 1] = y / l; N[k + 2] = z / l;
    }
    this.pa.needsUpdate = this.na.needsUpdate = this.ta.needsUpdate = true;
  }
}

let order = 0;
export class Medusa {
  constructor({ nt = 84, hi = true, seed = 1, R = 1.95, H = 3.9, tl = 4.6, eggs = false } = {}) {
    Object.assign(this, { nt, seed, R, H, tl, hi }); const r = this.rand = mulberry(seed * 97 + 5); this.group = new THREE.Group(); this.group.userData.med = this; this.body = new THREE.Group(); this.group.add(this.body);
    this.U = { uDens: { value: 1 }, uMilk: { value: 0 }, uC: { value: 0 }, uAlpha: { value: 1 }, uWound: { value: 0 }, uStarve: { value: 0 }, uBallK: { value: 0 }, uWarmK: { value: 1 }, uSeed: { value: seed } };
    const nu = hi ? 72 : 30, np = hi ? 144 : 56, NV = hi ? 8 : 4; this.NV = NV; const o = this.order = (order += 10) % 40;
    this.outer = new Grid(nu, np, [bellMaterial(this.U, false, THREE.BackSide), bellMaterial(this.U, false, THREE.FrontSide)], [o + 1, o + 5]);
    this.inner = new Grid(nu + NV, np, [bellMaterial(this.U, true, THREE.BackSide), bellMaterial(this.U, true, THREE.FrontSide)], [o + 2, o + 4]); const w = np + 1; for (let i = 0; i <= nu + NV; i++) for (let j = 0; j <= np; j++) this.inner.uv[(i * w + j) * 2] = i <= nu ? i / nu : 1 + 0.25 * (i - nu) / NV;
    const mm = new THREE.ShaderMaterial({ uniforms: { ...WU, ...this.U }, side: THREE.DoubleSide, vertexShader: VERT, fragmentShader: SOLID(`
        vec3 q = vL * 5.2; float n = vnoise3(q * 2.) * .6 + vnoise3(q * 5.) * .4; vec3 g = vec3(vnoise3(q * 3. + vec3(.3, 0., 0.)), vnoise3(q * 3. + vec3(0., .3, 0.)), vnoise3(q * 3. + vec3(0., 0., .3))) - vnoise3(q * 3.); N = normalize(N - g * .9);
        float pad = smoothstep(.15, .75, -cos(4. * ph)) * smoothstep(.26, .38, u) * smoothstep(.72, .58, u), lip = smoothstep(.86, .95, u), top = smoothstep(.34, .18, u);
        alb = mix(vec3(.30, .058, .024), vec3(.60, .17, .070), n); alb = mix(alb, vec3(.74, .42, .25), pad * (.55 + .45 * smoothstep(.4, .7, n))); alb = mix(alb, vec3(.90, .76, .62), lip * .8); { vec3 ce = vL * 6.4, ci = floor(ce); float d1 = 9., d2 = 9., id = 0.; for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 o = vec3(float(x), float(y), float(z)), k = ci + o; vec3 pt = o + vec3(h31(k), h31(k + 17.3), h31(k + 41.7)) * .9 - (ce - ci) + .05; float d = dot(pt, pt); if (d < d1) { d2 = d1; d1 = d; id = h31(k + 5.); } else if (d < d2) d2 = d; } float ew = smoothstep(.02, .20, sqrt(d2) - sqrt(d1)); alb = mix(alb, mix(vec3(.90, .72, .58), mix(vec3(.60, .30, .20), vec3(.78, .50, .37), id), ew), top * .85); N = normalize(N + (1. - ew) * top * .25 * V); }
        alb = mix(alb, vec3(.62, .47, .36), uStarve * .85); gloss = .8; tr = 1.15;`) });
    this.man = new Grid(hi ? 60 : 26, hi ? 72 : 32, mm, o + 0);
    // tentacles: one mesh of tubes in world space, bulb and eyespot at the root
    this.nodes = hi ? 18 : 10; this.seg = hi ? 40 : 14; this.sides = hi ? 7 : 4; const S = this.seg, K = this.sides, nv = nt * (S + 1) * (K + 1), idx = [], uv = new Float32Array(nv * 2), th = new Float32Array(nv);
    this.TT = Array.from({ length: nt }, (_, i) => { const ring = i % 2; return { ph: (i + 0.5 + 0.22 * (r() - 0.5)) / nt * TAU, l: (nt > 20 ? (ring ? 0.72 : 1) : 1) * (0.78 + 0.44 * r()), sp: (nt > 20 ? (ring ? 0.35 : 0.85) : 0.5) + 0.3 * (r() - 0.5), cu: (r() - 0.30) * 0.17, w: 0.8 + r() * 0.9, o: r() * TAU, rad: 0.86 + 0.3 * r() }; });
    for (let i = 0; i < nt; i++) for (let a = 0; a <= S; a++) for (let b = 0; b <= K; b++) { const k = (i * (S + 1) + a) * (K + 1) + b; { const s = a / S; uv[k * 2] = s < 0.34 ? s / 0.34 * 0.085 : 0.085 + (s - 0.34) * (1 - 0.085) / 0.66; } uv[k * 2 + 1] = b / K; th[k] = i * 0.618 % 1; if (a < S && b < K) idx.push(k, k + 1, k + K + 1, k + 1, k + K + 2, k + K + 1); }
    this.tP = new Float32Array(nv * 3); this.tN = new Float32Array(nv * 3); const tg = new THREE.BufferGeometry(); tg.setAttribute('position', this.tpa = new THREE.BufferAttribute(this.tP, 3)); tg.setAttribute('normal', this.tna = new THREE.BufferAttribute(this.tN, 3)); tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); tg.setAttribute('aTh', new THREE.BufferAttribute(th, 1)); tg.setIndex(idx); tg.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e5);
    const tmat = new THREE.ShaderMaterial({ uniforms: { ...WU, ...this.U }, vertexShader: VERT, fragmentShader: SOLID(`
        float band = .5 + .5 * sin(u * 150. + 3. * vTh + 2.2 * sin(ph + vTh * 9.)); float fade = 1. - smoothstep(.25, .8, fwidth(u) * 150. / 6.28); band = mix(.5, band, fade);
        alb = mix(vec3(.72, .52, .38), vec3(.93, .84, .73), band * .75 + .25 * smoothstep(.0, .3, u)); float bulb = smoothstep(.075, .045, u); alb = mix(alb, vec3(.95, .82, .66), bulb);
        float eye = smoothstep(1., .72, length(vec2((u - .031) / .017, (1. - cos(ph)) / .55))); alb = mix(alb, vec3(.27, .045, .020), eye); alb = mix(alb, vec3(.58, .30, .19), smoothstep(.012, .0, u) * .8); alb *= 1. - .25 * uStarve; tr = 1.5; gloss = .45;`) });
    this.tent = new THREE.Mesh(tg, tmat); this.tent.frustumCulled = false; this.tent.renderOrder = o + 3; this.group.add(this.tent);
    this.body.add(...this.man.meshes, ...this.inner.meshes, ...this.outer.meshes);
    if (eggs) { this.nEgg = 120; this.eggs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10).toNonIndexed(), new THREE.ShaderMaterial({ uniforms: { ...WU, ...this.U }, vertexShader: `varying vec3 vW, vN, vL; varying vec2 vUv; varying float vTh; void main(){ vUv = uv; vTh = 0.; vL = position + instanceMatrix[3].xyz * 3.; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
        fragmentShader: SOLID(`float n = vnoise3(vL * 6.); alb = mix(vec3(.80, .52, .34), vec3(.95, .80, .64), n); alb = mix(alb, vec3(.52, .18, .09), smoothstep(.75, .98, max(dot(N, V), 0.)) * .55); gloss = 1.; tr = 1.2;`) }), this.nEgg); this.eggs.frustumCulled = false; this.eggs.renderOrder = o; this.group.add(this.eggs); this.eggSeed = Array.from({ length: this.nEgg }, (_, i) => [i % 4, r(), r(), r(), r()]); }
    this.S = { ...REST };
  }
  /** a point of the bell (outer or inner skin) in body space: u 0 apex .. 1 margin (1..1.25 the velum) */
  skin(S, u, ph, inner, out) {
    const { R, H } = this, v = Math.min(u, 1), th = v * Math.PI / 2, si = Math.sin(th), co = Math.cos(th), sk = 1 - 0.20 * S.starve;
    let r = inner ? R * mix(0.925, 0.99, ss(0.72, 1, v)) * Math.pow(si, 0.78) : R * Math.pow(si, 0.84), y = inner ? H * 0.60 * Math.pow(Math.max(co, 0), 0.98) : H * Math.pow(Math.max(co, 0), 0.90);
    if (!inner) r *= 1 - 0.03 * Math.exp(-((v - 0.62) ** 2) / 0.02);
    const k = ss(0.08, 1, v), c = mix(S.c, S.c2, k) * k; r *= (1 - 0.37 * c) * mix(1, sk, k); y = y * (1 + 0.075 * S.c * (1 - v)) - 0.16 * c * v;
    r *= 1 + 0.010 * Math.sin(3 * ph + this.seed) + 0.008 * Math.sin(5 * ph + 2 * this.seed) + (v > 0.9 ? 0.012 * (v - 0.9) * 10 * Math.cos(this.nt / 2 * ph) : 0);
    if (S.wrinkle > 0) { const w = S.wrinkle * k; r *= 1 - w * (0.10 + 0.085 * Math.sin(7 * ph + 1.3 * Math.sin(2 * ph) + 5 * v) + 0.05 * Math.sin(13 * ph - 7 * v)); y *= 1 - 0.12 * w; y += w * 0.10 * Math.sin(5 * ph + 1) * v; }
    if (u > 1) { const q = (u - 1) * 4; r *= 1 - 0.52 * q; y -= (0.10 + 0.34 * S.c2 * (1 - S.fold)) * Math.sin(q * 1.9) * (1 - S.ball); }
    if (S.fold > 0) { const f = S.fold, m = ss(0.45, 1, v); r *= 1 - f * (0.22 * k + 0.44 * m); y = mix(y, y * (1 - 0.22 * f) + m * H * 0.17 * f, 1); }
    if (S.clover > 0) { const lob = Math.cos(4 * ph); r *= 1 + S.clover * (0.30 * lob - 0.10) * ss(0.12, 0.75, v); y *= 1 - 0.10 * S.clover * (1 - lob) * 0.5 * v; }
    if (S.ball > 0) { const pol = Math.min(1, v * (inner ? 0.96 : 1)) * Math.PI * 0.998, n = 1 + 0.045 * Math.sin(3 * ph + 5 * v + 1) * si + 0.04 * Math.sin(7 * v + 2 * ph) + 0.12 * S.clover * Math.cos(4 * ph) * Math.sin(pol), rb = S.rb * (inner ? 0.80 : 1) * n; r = mix(r, rb * Math.sin(pol), S.ball); y = mix(y, S.yb + rb * 0.94 * Math.cos(pol), S.ball); }
    out[0] = r * Math.cos(ph); out[1] = y; out[2] = r * Math.sin(ph); return out;
  }
  stomach(S, v, ph, out) {
    const { R, H } = this, c4 = Math.cos(4 * ph), top = H * 0.605 * (1 + 0.07 * S.c), len = H * 0.50 * (1 + 0.05 * S.c) * mix(1, 0.8, S.starve);
    const block = 0.40 * Math.pow(Math.max(0, Math.sin(Math.PI * cl(v / 0.44))), 0.45), bag = 0.56 * Math.exp(-(((v - 0.46) / 0.17) ** 2)), neck = 0.15 * ss(1.0, 0.55, v) + 0.13, lips = 0.21 * ss(0.86, 1, v);
    let r = R * (Math.max(block, 0) * 0.62 + bag * mix(1, 0.52, S.starve) + neck * 0.62 * ss(0.0, 0.3, v) + lips) * 0.72;
    r *= 1 - c4 * 0.20 * Math.exp(-(((v - 0.46) / 0.2) ** 2)) + c4 * 0.34 * ss(0.84, 1, v) + 0.05 * Math.sin(9 * ph + 14 * v + this.seed) * ss(0.86, 1, v);
    let y = top - len * v + 0.10 * ss(0.9, 1, v) * c4; const sw = 0.10 * Math.sin(v * 2.2) * v; let x = r * Math.cos(ph) + sw * (1 - S.ball), z = r * Math.sin(ph) + sw * 0.6 * (1 - S.ball);
    if (S.man !== 1 || S.ball > 0) { const m = S.man, cy = mix(H * 0.42, S.yb, S.ball); x *= m; z *= m; y = cy + (y - H * 0.40) * m; }
    out[0] = x; out[1] = y; out[2] = z; return out;
  }
  poseBody(S) {
    const q = [0, 0, 0], q2 = [0, 0, 0]; this.S = S;
    for (const [g, inner] of [[this.outer, false], [this.inner, true]]) { const w = g.np + 1; for (let i = 0; i <= g.nu; i++) { const u = g.uv[i * w * 2]; for (let j = 0; j <= g.np; j++) { const k = i * w + j, ph = j / g.np * TAU; this.skin(S, u, ph, inner, q); g.P[k * 3] = q[0]; g.P[k * 3 + 1] = q[1]; g.P[k * 3 + 2] = q[2]; g.T[k] = inner ? 0.055 : mix(0.15, 0.06, u) * (1 + 0.5 * S.ball); } } g.finish(); }
    { const g = this.man, w = g.np + 1; for (let i = 0; i <= g.nu; i++) for (let j = 0; j <= g.np; j++) { const k = i * w + j; this.stomach(S, i / g.nu, j / g.np * TAU, q); g.P[k * 3] = q[0]; g.P[k * 3 + 1] = q[1]; g.P[k * 3 + 2] = q[2]; } g.finish(); }
    const U = this.U; U.uDens.value = S.dens; U.uMilk.value = S.milk; U.uC.value = S.c; U.uWound.value = S.wound; U.uStarve.value = S.starve; U.uBallK.value = S.ball; U.uWarmK.value = S.man * (1 - S.starve); void q2;
  }
  /** simulate the tentacles for pose(t) on [t0, t1] (a second or two of run-in before it); opts: floor(x, z), pre, stiff, drag, sink */
  clip(pose, t0, t1, { pre = 1.6, floor = null, stiff = 1, drag = 0.93, sink = 0.5, flow = null, jet = 1, ftl = 0.9 } = {}) {
    const { nt, nodes: n, TT } = this, FS = 60, SUB = 4, dt = 1 / (FS * SUB), N = Math.ceil((t1 - t0) * FS) + 2, buf = new Float32Array(N * nt * n * 3), p = new Float32Array(nt * n * 3), o = new Float32Array(nt * n * 3);
    const M = new THREE.Matrix4(), a = [0, 0, 0], b = [0, 0, 0], v = new THREE.Vector3(), d = new THREE.Vector3(), ax = new THREE.Vector3(), ce = new THREE.Vector3(); let first = true, cp = 0;
    const steps0 = -Math.round(pre * FS * SUB), steps1 = N * SUB;
    for (let st = steps0; st < steps1; st++) {
      const t = t0 + st * dt, ps = pose(t), S = ps.S, sc = ps.scale; M.compose(ps.pos, ps.quat, v.set(sc, sc, sc)); const cd = first ? 0 : (S.c - cp) / dt; cp = S.c; ax.set(0, 1, 0).applyQuaternion(ps.quat); ce.copy(ps.pos); const L0 = this.tl * sc * S.len / (n - 1), fl = flow ? flow(t) : null;
      for (let i = 0; i < nt; i++) {
        const T = TT[i]; this.skin(S, 1, T.ph, false, a); this.skin(S, 0.93, T.ph, false, b); v.set(a[0] * 0.985, a[1], a[2] * 0.985).applyMatrix4(M); const base = i * n * 3;
        // the way a tentacle leaves the margin: down and outwards, more so when the bell is open
        const sp = T.sp * (1.15 - 0.9 * S.c2) + 0.25 * Math.sin(t * T.w * 1.7 + T.o) * 0.5; d.set(Math.cos(T.ph) * sp, -1, Math.sin(T.ph) * sp).normalize().applyQuaternion(ps.quat);
        let px = v.x, py = v.y, pz = v.z, dx = d.x, dy = d.y, dz = d.z; const l = L0 * T.l;
        if (first) { for (let k = 0; k < n; k++) { p[base + k * 3] = o[base + k * 3] = px + dx * l * k; p[base + k * 3 + 1] = o[base + k * 3 + 1] = py + dy * l * k; p[base + k * 3 + 2] = o[base + k * 3 + 2] = pz + dz * l * k; } continue; }
        p[base] = px; p[base + 1] = py; p[base + 2] = pz; const cs = T.cu * (1 + 0.8 * Math.sin(t * 0.9 * T.w + T.o)); const sx = -Math.sin(T.ph), sz = Math.cos(T.ph); d.set(sx, 0, sz).applyQuaternion(ps.quat);
        for (let k = 1; k < n; k++) {
          const j = base + k * 3; let vx = (p[j] - o[j]) * drag, vy = (p[j + 1] - o[j + 1]) * drag, vz = (p[j + 2] - o[j + 2]) * drag; o[j] = p[j]; o[j + 1] = p[j + 1]; o[j + 2] = p[j + 2]; vy -= sink * sc * dt * dt * 12; if (fl) { vx += fl.x * dt * 0.1; vy += fl.y * dt * 0.1; vz += fl.z * dt * 0.1; }
          if (cd > 0 && jet) { const qx = p[j] - ce.x, qy = p[j + 1] - ce.y, qz = p[j + 2] - ce.z, al = -(qx * ax.x + qy * ax.y + qz * ax.z), rr = qx * qx + qy * qy + qz * qz - al * al, f = al > 0 ? cd * dt * 0.10 * sc * jet * Math.exp(-rr / (sc * sc * 3.2)) * Math.exp(-al / (sc * 5)) : 0; vx -= ax.x * f; vy -= ax.y * f; vz -= ax.z * f; }
          vx += 0.00014 * sc * Math.sin(t * 1.3 + k * 0.6 + T.o); vz += 0.00014 * sc * Math.cos(t * 1.1 + k * 0.5 + T.o * 2);
          const gx = p[j] + vx, gy = p[j + 1] + vy, gz = p[j + 2] + vz; let ex = gx - px, ey = gy - py, ez = gz - pz, e = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1e-6; ex /= e; ey /= e; ez /= e;
          // stiffness towards the last segment's direction, turned a little by the tentacle's own curl
          const cv = Math.cos(cs), sv = Math.sin(cs), kx = d.y * dz - d.z * dy, ky = d.z * dx - d.x * dz, kz = d.x * dy - d.y * dx; const wx = dx * cv + kx * sv, wy = dy * cv + ky * sv, wz = dz * cv + kz * sv, ks = stiff * (0.19 + 0.34 * Math.exp(-(k - 1) / 2));
          ex += (wx - ex) * ks; ey += (wy - ey) * ks; ez += (wz - ez) * ks; e = 1 / Math.sqrt(ex * ex + ey * ey + ez * ez); ex *= e; ey *= e; ez *= e;
          px += ex * l; py += ey * l; pz += ez * l; if (floor) { const h = floor(px, pz) + 0.05 * sc; if (py < h) py = h; }
          if (k > 1) { o[j - 3] += ftl * (px - gx); o[j - 2] += ftl * (py - gy); o[j - 1] += ftl * (pz - gz); }
          p[j] = px; p[j + 1] = py; p[j + 2] = pz; dx = ex; dy = ey; dz = ez;
        }
      }
      first = false; if (st >= 0 && st % SUB === 0) buf.set(p, st / SUB * nt * n * 3);
    }
    this.C = { pose, t0, t1, N, buf, FS }; return this;
  }
  update(t) {
    const { C, nt, nodes: n, seg: SG, sides: K, TT } = this, ps = C.pose(t), S = ps.S, sc = ps.scale; this.body.position.copy(ps.pos); this.body.quaternion.copy(ps.quat); this.body.scale.setScalar(sc); this.body.updateMatrixWorld(true); this.poseBody(S); this.U.uAlpha.value = ps.alpha ?? 1; this.last = ps;
    const f = Math.min(Math.max((t - C.t0) * C.FS, 0), C.N - 1.001), f0 = Math.floor(f), fr = f - f0, B = C.buf, st = nt * n * 3, b0 = f0 * st, b1 = b0 + st, P = this.tP, Nn = this.tN; const show = S.len > 0.02 && S.ball < 0.98; this.tent.visible = show;
    if (show) {
      const X = new Float32Array((n + 2) * 3), r0 = 0.043 * sc * (nt < 20 ? 1.25 : 1) * mix(1, 0.75, S.starve) * Math.min(1, 0.35 + S.len);
      for (let i = 0; i < nt; i++) {
        const T = TT[i]; for (let k = 0; k < n * 3; k++) X[k + 3] = B[b0 + i * n * 3 + k] * (1 - fr) + B[b1 + i * n * 3 + k] * fr;
        for (let ps2 = 0; ps2 < 3; ps2++) for (let k = 6; k < n * 3; k++) X[k] += 0.25 * (X[k - 3] - 2 * X[k] + X[k + 3]);
        for (let c = 0; c < 3; c++) { X[c] = 2 * X[3 + c] - X[6 + c]; X[(n + 1) * 3 + c] = 2 * X[n * 3 + c] - X[(n - 1) * 3 + c]; }
        let nx = Math.cos(T.ph), ny = 0, nz = Math.sin(T.ph); const cut = S.wound > 0.5 && Math.abs(((T.ph - 5.35 + Math.PI + TAU) % TAU) - Math.PI) < 0.56 ? 0.02 : 1, yg = S.young ? (i % Math.round(nt / 8) === 0 ? 1 : Math.max(0.001, ss(0.10 + 0.7 * ((i * 0.618) % 1), 0.30 + 0.7 * ((i * 0.618) % 1), 1 - S.young))) : 1;
        for (let a = 0; a <= SG; a++) {
          const s = a / SG, sl = s < 0.34 ? s / 0.34 * 0.085 : 0.085 + (s - 0.34) * (1 - 0.085) / 0.66, g = sl * (n - 1), k = Math.min(n - 2, Math.floor(g)), u = g - k, u2 = u * u, u3 = u2 * u, q = k * 3; const w0 = -0.5 * u3 + u2 - 0.5 * u, w1 = 1.5 * u3 - 2.5 * u2 + 1, w2 = -1.5 * u3 + 2 * u2 + 0.5 * u, w3 = 0.5 * u3 - 0.5 * u2, d0 = -1.5 * u2 + 2 * u - 0.5, d1 = 4.5 * u2 - 5 * u, d2 = -4.5 * u2 + 4 * u + 0.5, d3 = 1.5 * u2 - u;
          const x = X[q] * w0 + X[q + 3] * w1 + X[q + 6] * w2 + X[q + 9] * w3, y = X[q + 1] * w0 + X[q + 4] * w1 + X[q + 7] * w2 + X[q + 10] * w3, z = X[q + 2] * w0 + X[q + 5] * w1 + X[q + 8] * w2 + X[q + 11] * w3;
          let tx = X[q] * d0 + X[q + 3] * d1 + X[q + 6] * d2 + X[q + 9] * d3, ty = X[q + 1] * d0 + X[q + 4] * d1 + X[q + 7] * d2 + X[q + 10] * d3, tz = X[q + 2] * d0 + X[q + 5] * d1 + X[q + 8] * d2 + X[q + 11] * d3, l = 1 / (Math.sqrt(tx * tx + ty * ty + tz * tz) || 1); tx *= l; ty *= l; tz *= l;
          const dn = nx * tx + ny * ty + nz * tz; nx -= dn * tx; ny -= dn * ty; nz -= dn * tz; l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l; const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
          const rad = r0 * T.rad * cut * yg * ((0.62 + 1.35 * Math.exp(-(((sl - 0.030) / 0.024) ** 2))) * (1 - 0.62 * sl) + (this.hi ? 0.10 * Math.sin(sl * 150 + i) * (sl > 0.08 ? 1 : 0) : 0) + 0.22 * Math.exp(-(((sl - 0.975) / 0.02) ** 2))) * (a === SG ? 0.05 : a === 0 ? 0.6 : 1);
          for (let b = 0; b <= K; b++) { const an = b / K * TAU, ca = Math.cos(an), sa = Math.sin(an), j = ((i * (SG + 1) + a) * (K + 1) + b) * 3, ox = nx * ca + bx * sa, oy = ny * ca + by * sa, oz = nz * ca + bz * sa; P[j] = x + ox * rad; P[j + 1] = y + oy * rad; P[j + 2] = z + oz * rad; Nn[j] = ox; Nn[j + 1] = oy; Nn[j + 2] = oz; }
        }
      }
      this.tpa.needsUpdate = this.tna.needsUpdate = true;
    }
    if (this.eggs) { const M = new THREE.Matrix4(), v = new THREE.Vector3(), rel = ps.spawn ?? 0, q = [0, 0, 0]; for (let i = 0; i < this.nEgg; i++) { const [k, a, b, c, e] = this.eggSeed[i], v1 = 0.27 + 0.32 * a, ph = TAU / 8 + k * TAU / 4 + (b - 0.5) * 0.62; this.stomach(S, v1, ph, q); v.set(q[0] * 0.985, q[1], q[2] * 0.985).applyMatrix4(this.body.matrixWorld); const go = cl((rel - 0.45 * c) / 0.55), g2 = 1 - (1 - go) ** 2; if (go > 0) { v.addScaledVector(ps.down || new THREE.Vector3(0, -1, 0), g2 * sc * (2.8 + 3.2 * e)); v.x += g2 * sc * 3.4 * (b - 0.5) * (0.4 + go); v.z += g2 * sc * 3.4 * (a - 0.5) * (0.4 + go); v.y += 0.3 * sc * Math.sin(go * 5 + e * 9) * go; } const s = sc * (0.056 + 0.022 * e) * S.eggs * (1 - 0.3 * go) * (this.S.ball > 0.5 ? 0 : 1); M.makeScale(s, s, s).setPosition(v); this.eggs.setMatrixAt(i, M); } this.eggs.instanceMatrix.needsUpdate = true; }
  }
}

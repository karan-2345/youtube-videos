// scenes/3d/lib/land.js -- the Nyos crater and the valleys below it (1 unit = 1 m, lake level y = 0, north = -z).
//   height(x, z)        the terrain: a crater lake (an oval about 1.1 x 1.8 km, ~208 m deep) in grassy highlands,
//                       the crater wall high in the south and cut low in the north (the natural spillway), and a
//                       valley that drops steeply out of the notch and runs north, then splits in two.
//   valleyAt(x, z)      distance to the valley network and the arclength s along it (the fog and the villages use it)
//   buildTerrain()      the detailed terrain (grass, rock, earth, paths) + a coarse ring of far hills
//   heightTex           R = height, for shaders (fog shell, water)
// Everything is a generic reconstruction of the site (not a survey).
import * as THREE from 'three';
import { NOISE, mulberry, fbm, vnoise, patch } from './common.js';

export const RX = 560, RZ = 900;                  // lake semi-axes (E-W, N-S): pi*RX*RZ = 1.58 km2
export const DOM = { x0: -2200, x1: 2200, z0: -4800, z1: 1500 };

// valley network: polylines from the notch, with arclength
const BRANCH = [
  [[0, -905], [30, -1250], [-20, -1650], [25, -2050], [0, -2550], [-380, -3050], [-850, -3650], [-1350, -4450], [-1700, -5200]],
  [[0, -2550], [420, -3000], [900, -3550], [1400, -4300], [1800, -5100]],
];
const SEGS = [];
{
  let s0 = 0;
  for (let b = 0; b < BRANCH.length; b++) {
    const P = BRANCH[b];
    s0 = b === 0 ? 0 : SEGS.find((g) => g.b === 0 && g.ax === 25 && g.az === -2050).s0 + Math.hypot(25 - 0, -2050 + 2550);
    for (let i = 0; i < P.length - 1; i++) {
      const [ax, az] = P[i], [bx, bz] = P[i + 1];
      const L = Math.hypot(bx - ax, bz - az);
      SEGS.push({ b, ax, az, bx, bz, L, s0 });
      s0 += L;
    }
  }
}

export function floorAt(s) {
  // the gorge out of the notch, then a long gentle valley
  return s < 520 ? 8 - 118 * Math.pow(s / 520, 0.85) : -110 - 0.062 * (s - 520);
}

export function valleyAt(x, z) {
  let best = 1e9, bs = 0;
  for (const g of SEGS) {
    const dx = g.bx - g.ax, dz = g.bz - g.az;
    let u = ((x - g.ax) * dx + (z - g.az) * dz) / (g.L * g.L);
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const px = g.ax + dx * u - x, pz = g.az + dz * u - z;
    const d = px * px + pz * pz;
    if (d < best) { best = d; bs = g.s0 + u * g.L; }
  }
  return { d: Math.sqrt(best), s: bs };
}

export function lakeE(x, z) {
  const a = Math.atan2(x, -z);
  const e = Math.sqrt((x / RX) * (x / RX) + (z / RZ) * (z / RZ));
  return e * (1 + 0.045 * Math.sin(3 * a + 1.1) + 0.03 * Math.sin(5 * a + 2.3) + 0.02 * Math.sin(8 * a));
}

function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

/** Terrain height (m) at (x, z). */
export function height(x, z) {
  const a = Math.atan2(x, -z);                      // 0 = north, +pi/2 = east
  const e = lakeE(x, z);
  // regional: highlands that fall away to the north, rolling hills
  let R = -0.07 * Math.max(0, -z - 700) + 0.04 * Math.max(0, z - 900);
  R += 95 * (fbm(x / 1100 + 3.1, z / 1100 - 1.7, 4) - 0.47) + 32 * (fbm(x / 330 - 7.2, z / 330 + 2.9, 3) - 0.47);
  R += 9 * (vnoise(x / 70, z / 70) - 0.5);
  // the crater wall: high in the south, a low notch in the north
  let Hr = 215 + 55 * Math.cos(a - Math.PI) + 22 * Math.sin(2 * a + 0.4) + 14 * Math.sin(5 * a + 1.3);
  Hr *= 1 - 0.93 * Math.exp(-(a / 0.15) * (a / 0.15));
  const u = Math.max(e - 1, 0);
  const crater = Hr * (u < 0.26 ? Math.pow(Math.min(u / 0.26, 1), 0.6) : Math.exp(-((u - 0.26) * (u - 0.26)) / 0.3));
  const rimNoise = 14 * (fbm(x / 160, z / 160, 3) - 0.5) * Math.min(u * 5, 1);
  // inside the shore the regional relief is flattened away (the lake sits in the crater)
  const inside = Math.min(1, Math.max(0, (e - 0.95) / 0.5));
  let h = R * inside * inside + crater + rimNoise;
  // valleys
  const v = valleyAt(x, z);
  if (z < -800) {
    const w = 130 + 0.045 * v.s;
    const fl = floorAt(v.s) + 3 * (vnoise(x / 40, z / 40) - 0.5);
    const hv = fl + 0.0028 * v.d * v.d * (190 / w) + 0.08 * v.d;
    const k = Math.min(1, Math.max(0, (-z - 800) / 250));
    h = h * (1 - k) + smin(h, hv, 60) * k;
  }
  if (e >= 1.0 && e < 1.12 && z < 0) h = Math.max(h, 6 + 40 * (e - 1));
  if (e < 1.0) {
    // the lake bed: a steep-sided bowl ~208 m deep
    const bed = -208 * Math.pow(Math.max(0, 1 - e * e), 0.55) - 2;
    const sh = Math.min(1, Math.max(0, (1 - e) / 0.06));
    h = h * (1 - sh) + bed * sh;
    h = Math.min(h, 1.5 - 30 * (1 - e));
  }
  return h;
}

/** A height grid for fast lookups (bilinear) and as a float texture. */
export function heightGrid(nx = 441, nz = 631) {
  const H = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = DOM.x0 + (DOM.x1 - DOM.x0) * i / (nx - 1), z = DOM.z0 + (DOM.z1 - DOM.z0) * j / (nz - 1);
    H[j * nx + i] = height(x, z);
  }
  const at = (x, z) => {
    const fx = (x - DOM.x0) / (DOM.x1 - DOM.x0) * (nx - 1), fz = (z - DOM.z0) / (DOM.z1 - DOM.z0) * (nz - 1);
    const i = Math.max(0, Math.min(nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(nz - 2, Math.floor(fz)));
    const u = Math.min(1, Math.max(0, fx - i)), w = Math.min(1, Math.max(0, fz - j));
    const a = H[j * nx + i], b = H[j * nx + i + 1], c = H[(j + 1) * nx + i], d = H[(j + 1) * nx + i + 1];
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
  return { H, nx, nz, at };
}

// ------------------------------------------------------------------ terrain shading (shared with the diorama)
export const TERRAIN_FRAG = `
  uniform float uDay, uRed, uWet, uScaleXZ;
  uniform vec3 uGrassA, uGrassB, uRock, uEarth;
  varying vec3 vWp; varying vec3 vWn;
  vec3 terrainAlbedo(vec3 p, vec3 n, out float rough){
    vec2 q = p.xz * uScaleXZ;
    float slope = 1. - n.y;
    float big = fbm(q * 0.0022), mid = fbm(q * 0.018 + 3.), fine = vnoise(q * 0.21), fine2 = vnoise(q * 1.3);
    vec3 grass = mix(uGrassA, uGrassB, smoothstep(0.35, 0.7, big) * 0.8 + 0.2 * mid);
    grass *= 0.78 + 0.32 * fine + 0.12 * fine2;
    // dry tussock patches and darker shrub cover
    grass = mix(grass, uGrassB * vec3(1.35, 1.2, 0.8), smoothstep(0.62, 0.8, mid) * 0.45);
    grass = mix(grass, uGrassA * 0.55, smoothstep(0.55, 0.75, fbm(q * 0.05 + 9.)) * 0.5);
    vec3 rock = uRock * (0.7 + 0.45 * fbm(q * vec2(0.05, 0.12) + 2.) + 0.15 * fine2);
    float strata = sin(p.y * 0.35 / max(uScaleXZ, 0.2) + fbm(q * 0.04) * 6.) * 0.5 + 0.5;
    rock *= 0.85 + 0.25 * strata;
    float r = smoothstep(0.32, 0.55, slope + (mid - 0.5) * 0.25);
    vec3 col = mix(grass, rock, r);
    // the lake shore: bare wet earth just above the water; the lake bed below it
    float le = length(p.xz * uScaleXZ / vec2(560., 900.));
    float nearLake = 1. - smoothstep(1.05, 1.2, le);
    float shore = smoothstep(5. * uScaleXZ + 2., 0., p.y) * nearLake;
    col = mix(col, uEarth * 0.6, shore * 0.85);
    col = mix(col, uEarth * (0.8 + 0.3 * fine), smoothstep(-2., -8., p.y) * (1. - smoothstep(0.98, 1.08, le)));
    rough = mix(0.92, 0.8, r);
    return col;
  }`;

export function terrainMaterial(opts = {}) {
  const C = (h) => new THREE.Color(h);
  const uniforms = {
    uDay: { value: 0 }, uRed: { value: 0 }, uWet: { value: 0 }, uScaleXZ: { value: opts.scaleXZ ?? 1 },
    uGrassA: { value: C('#3E5A2C') }, uGrassB: { value: C('#7C7A3E') }, uRock: { value: C('#6A5C4C') }, uEarth: { value: C('#5A4030') },
    uPaths: { value: opts.paths || new THREE.Vector4(0, 0, 0, 0) },
    uPathTex: { value: opts.pathTex || null },
  };
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  patch(m, {
    uniforms,
    vHead: 'varying vec3 vWp; varying vec3 vWn;',
    fHead: TERRAIN_FRAG + `
      uniform vec4 uPaths; uniform sampler2D uPathTex;`,
    vert: {
      '#include <worldpos_vertex>': `#include <worldpos_vertex>
        vWp = (modelMatrix * vec4(transformed, 1.)).xyz; vWn = normalize(mat3(modelMatrix) * objectNormal);`,
    },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float tRough;
        vec3 alb = terrainAlbedo(vWp, normalize(vWn), tRough);
        if (uPaths.w > 0.) {
          vec2 puv = (vWp.xz - uPaths.xy) / uPaths.z + 0.5;
          float pth = texture2D(uPathTex, puv).r * step(0., puv.x) * step(puv.x, 1.) * step(0., puv.y) * step(puv.y, 1.);
          alb = mix(alb, uEarth * (0.95 + 0.3 * vnoise(vWp.xz * 0.8)), smoothstep(0.25, 0.75, pth) * 0.9);
        }
        diffuseColor.rgb = alb;`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = tRough;',
    },
  });
  m.userData.u = uniforms;
  return m;
}

export function buildTerrain(opts = {}) {
  const nx = opts.nx ?? 560, nz = opts.nz ?? 800;
  const g = new THREE.PlaneGeometry(DOM.x1 - DOM.x0, DOM.z1 - DOM.z0, nx - 1, nz - 1);
  g.rotateX(-Math.PI / 2);
  g.translate((DOM.x0 + DOM.x1) / 2, 0, (DOM.z0 + DOM.z1) / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
  g.computeVertexNormals();
  const mat = terrainMaterial(opts);
  const mesh = new THREE.Mesh(g, mat);
  mesh.receiveShadow = true; mesh.castShadow = true;
  // far hills: a coarse ring out to the horizon, sunk under the detailed terrain inside its domain
  const F = 40000, n = 140;
  const fg = new THREE.PlaneGeometry(F, F, n, n);
  fg.rotateX(-Math.PI / 2);
  fg.translate(0, 0, -6000);
  const fp = fg.attributes.position;
  for (let i = 0; i < fp.count; i++) {
    const x = fp.getX(i), z = fp.getZ(i);
    const inX = Math.min(x - DOM.x0, DOM.x1 - x), inZ = Math.min(z - DOM.z0, DOM.z1 - z);
    const inside = Math.min(inX, inZ);
    let y;
    if (inside > -300) y = height(Math.min(Math.max(x, DOM.x0), DOM.x1), Math.min(Math.max(z, DOM.z0), DOM.z1)) - (inside > 250 ? 60 : 0);
    else {
      const r = Math.hypot(x, z + 2000);
      y = -0.07 * Math.max(0, -z - 700) * Math.exp(-Math.max(0, -z - 6000) / 9000) + 0.04 * Math.max(0, z - 900)
        + 260 * (fbm(x / 3800 + 11, z / 3800 - 4, 4) - 0.45) + 70 * (fbm(x / 900, z / 900, 3) - 0.5) + 0.012 * Math.max(0, r - 9000);
      const k = Math.min(1, (-inside - 300) / 1500);
      const yb = height(Math.min(Math.max(x, DOM.x0), DOM.x1), Math.min(Math.max(z, DOM.z0), DOM.z1));
      y = yb * (1 - k) + y * k;
    }
    fp.setY(i, y);
  }
  fg.computeVertexNormals();
  const far = new THREE.Mesh(fg, terrainMaterial(opts));
  far.receiveShadow = true;
  return { mesh, far, mat, farMat: far.material };
}

// ------------------------------------------------------------------ vegetation (instanced)
function blobGeo(seed, detail = 1) {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const p = g.attributes.position, r = mulberry(seed);
  const o = [r() * 9, r() * 9, r() * 9];
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
    const k = 0.78 + 0.42 * vnoise(v.x * 1.7 + o[0], v.y * 1.7 + v.z * 1.3 + o[1]);
    v.multiplyScalar(k);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

function merge(geos) {
  // tiny merge (position/normal/color) without the addon
  let n = 0, ni = 0;
  for (const g of geos) { n += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), I = new Uint32Array(ni);
  let o = 0, oi = 0;
  for (const g of geos) {
    const c = g.attributes.position.count;
    P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) C.set(g.attributes.color.array, o * 3); else C.fill(1, o * 3, (o + c) * 3);
    if (g.index) for (let k = 0; k < g.index.count; k++) I[oi + k] = g.index.array[k] + o;
    else for (let k = 0; k < c; k++) I[oi + k] = o + k;
    oi += g.index ? g.index.count : c; o += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setAttribute('color', new THREE.BufferAttribute(C, 3));
  out.setIndex(new THREE.BufferAttribute(I, 1));
  return out;
}
export { merge, blobGeo };

function colorize(g, hex) {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
export { colorize };

/** A broadleaf tree (trunk + lumpy canopy), ~1 m tall: scale per instance. */
function treeGeo(seed) {
  const r = mulberry(seed);
  const parts = [];
  const trunk = new THREE.CylinderGeometry(0.035, 0.06, 0.55, 6, 1); trunk.translate(0, 0.27, 0);
  parts.push(colorize(trunk, '#4A3A2A'));
  const nb = 7 + Math.floor(r() * 4);
  for (let k = 0; k < nb; k++) {
    const b = blobGeo(seed * 7 + k, 2);
    const s = 0.16 + r() * 0.13;
    b.scale(s, s * 0.85, s);
    const a = r() * Math.PI * 2, rr = k === 0 ? 0 : 0.1 + r() * 0.2;
    b.translate(Math.cos(a) * rr, 0.6 + r() * 0.3 - rr * 0.4, Math.sin(a) * rr);
    parts.push(colorize(b.toNonIndexed ? b : b, '#FFFFFF'));
  }
  return merge(parts.map((g) => (g.index ? g : g)));
}

/** A raffia / oil palm: a thin trunk and arching fronds. */
function palmGeo(seed) {
  const r = mulberry(seed), parts = [];
  const trunk = new THREE.CylinderGeometry(0.025, 0.04, 0.8, 6, 1); trunk.translate(0, 0.4, 0);
  parts.push(colorize(trunk, '#5A4834'));
  for (let k = 0; k < 11; k++) {
    const a = k / 11 * Math.PI * 2 + r() * 0.3;
    const g = new THREE.PlaneGeometry(0.26, 0.62, 2, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + 0.31, x = p.getX(i) * (1 - Math.pow(y / 0.64, 2)) * (0.4 + y * 1.6);
      const droop = 0.75 * y * y;
      p.setXYZ(i, x, 0.8 + y * 0.6 - droop - Math.abs(x) * 0.35, y * 0.85);
    }
    g.rotateY(a);
    g.computeVertexNormals();
    parts.push(colorize(g, '#FFFFFF'));
  }
  return merge(parts);
}

export function buildVegetation(hAt, opts = {}) {
  const rnd = mulberry(opts.seed ?? 5);
  const group = new THREE.Group();
  const foliage = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  patch(foliage, {
    vHead: 'varying vec3 vWp2;',
    fHead: 'varying vec3 vWp2; uniform float uLeaf;',
    uniforms: { uLeaf: { value: 1 } },
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWp2 = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;' },
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float lf = vnoise(vWp2.xz * 1.9 + vWp2.y * 2.1) * 0.6 + vnoise(vWp2.xz * 7.0 - vWp2.y * 5.0) * 0.4;
      diffuseColor.rgb *= 0.62 + 0.6 * lf;` },
  });
  const types = [
    { geo: treeGeo(11), n: opts.trees ?? 700, s: [9, 16], col: ['#2E4A22', '#3E5A28', '#4A5E2A', '#33502A'] },
    { geo: treeGeo(23), n: opts.trees2 ?? 450, s: [6, 12], col: ['#38552A', '#506432', '#2C4420'] },
    { geo: palmGeo(5), n: opts.palms ?? 260, s: [9, 15], col: ['#4E6A2E', '#5C7434', '#44602A'] },
    { geo: blobGeo(77, 1), n: opts.bushes ?? 1500, s: [1.4, 3.2], col: ['#3A5226', '#4C5E2C', '#5A6430'], bush: true },
  ];
  const meshes = [];
  for (const T of types) {
    const g = T.geo;
    if (T.bush) { g.translate(0, 0.45, 0); colorize(g, '#FFFFFF'); }
    const im = new THREE.InstancedMesh(g, foliage, T.n);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), S = new THREE.Vector3(), Pp = new THREE.Vector3();
    let k = 0, tries = 0;
    while (k < T.n && tries < T.n * 40) {
      tries++;
      const x = DOM.x0 + 100 + rnd() * (DOM.x1 - DOM.x0 - 200), z = DOM.z0 + 100 + rnd() * (DOM.z1 - DOM.z0 - 200);
      const e = lakeE(x, z);
      if (e < 1.07) continue;
      const y = hAt(x, z);
      const sl = Math.abs(hAt(x + 6, z) - hAt(x - 6, z)) / 12 + Math.abs(hAt(x, z + 6) - hAt(x, z - 6)) / 12;
      if (sl > 0.75) continue;
      const v = valleyAt(x, z);
      // trees gather along the valleys and streams; palms in the wet valley floors; bushes everywhere
      let pk = T.bush ? 0.55 : 0.12 + 0.85 * Math.exp(-((v.d / 260) ** 2)) * (z < -900 ? 1 : 0.3);
      if (T === types[2]) pk = z < -1000 ? 0.9 * Math.exp(-((v.d / 120) ** 2)) : 0;
      pk *= Math.pow(Math.max(0, fbm(x / 420 + 5, z / 420, 3) - 0.38) * 3.2, 2);
      if (opts.avoid && opts.avoid(x, z)) continue;
      if (rnd() > pk) continue;
      const s = T.s[0] + (T.s[1] - T.s[0]) * rnd();
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rnd() * Math.PI * 2);
      S.set(s * (0.85 + 0.3 * rnd()), s, s * (0.85 + 0.3 * rnd()));
      Pp.set(x, y - 0.3, z);
      M.compose(Pp, q, S);
      im.setMatrixAt(k, M);
      const c = new THREE.Color(T.col[Math.floor(rnd() * T.col.length)]).multiplyScalar(0.85 + 0.3 * rnd());
      im.setColorAt(k, c);
      k++;
    }
    im.count = k;
    im.castShadow = true; im.receiveShadow = true;
    im.instanceMatrix.needsUpdate = true;
    group.add(im); meshes.push(im);
  }
  return { group, meshes, foliage };
}

/** Grass tufts and small stones around a point (close shots only). */
export function buildTufts(hAt, cx, cz, R, n = 7000, seed = 31) {
  const rnd = mulberry(seed);
  const blades = [];
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * Math.PI * 2 + rnd() * 0.5, lean = 0.12 + rnd() * 0.2, h = 0.3 + rnd() * 0.35;
    const g = new THREE.BufferGeometry();
    const bx = Math.cos(a), bz = Math.sin(a);
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      -0.03 * bz, 0, 0.03 * bx, 0.03 * bz, 0, -0.03 * bx, bx * lean, h, bz * lean,
    ], 3));
    g.computeVertexNormals();
    const c = new THREE.Color().setHSL(0.17 + rnd() * 0.06, 0.35, 0.25 + rnd() * 0.2);
    blades.push(colorize(g, '#' + c.getHexString()));
  }
  const geo = merge(blades);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide });
  const im = new THREE.InstancedMesh(geo, mat, n);
  const M = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  let k = 0;
  for (let i = 0; i < n * 3 && k < n; i++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * R;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (fbm(x / 9, z / 9, 2) < 0.36) continue;
    const s = 0.5 + rnd() * 0.7;
    q.setFromAxisAngle(up, rnd() * 6.28);
    M.compose(new THREE.Vector3(x, hAt(x, z) - 0.05, z), q, new THREE.Vector3(s, s * (0.7 + rnd() * 0.6), s));
    im.setMatrixAt(k, M);
    im.setColorAt(k, new THREE.Color().setHSL(0.18, 0.3, 0.6 + rnd() * 0.5));
    k++;
  }
  im.count = k; im.receiveShadow = true;
  return im;
}
export { treeGeo };

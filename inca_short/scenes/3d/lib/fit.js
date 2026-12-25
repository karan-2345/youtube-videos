// scenes/3d/lib/fit.js -- how one stone is fitted to another. The upper block's underside is a bulge hT(x, z); the lower block's bed starts as a rough
// hollow hB(x, z). Resting the upper block at height L, they touch wherever hB >= hT + L; pounding those spots lowers L, and the bed becomes
// min(hB, hT + L): the touching patches grow until, at L = 0, the bed is the exact print of the stone above it.
//   buildFit() -> { group, top, bed, L0, U, hT, hB }   U.uL the bed's level, U.uC the level of the last test fit, U.uMark how strongly touching patches show
import * as THREE from 'three';
import { mulberry } from './common.js';
import { stoneMaterial } from './stone.js';

export const FW = 0.84, FD = 0.50, TH = 0.36, BH = 0.42, R = 0.016;
const waves = (seed, L, n = 7) => { const r = mulberry(seed), W = []; for (let k = 0; k < n; k++) { const a = r() * 6.283, f = 6.283 / L * (0.6 + 1.3 * r()); W.push([f * Math.cos(a), f * Math.sin(a), r() * 6.283]); } return (x, z) => { let s = 0; for (const w of W) s += Math.sin(w[0] * x + w[1] * z + w[2]); return s / 3.2; }; };
const w1 = waves(41, 0.62), w2 = waves(77, 0.40), w3 = waves(5, 0.16), w4 = waves(19, 0.06);
const cosb = (u) => Math.cos(Math.min(1, Math.abs(u)) * Math.PI / 2);
export const hT = (x, z) => { const u = (x - 0.03) / (FW / 2 + 0.03), v = z / (FD / 2); return -0.066 * Math.pow(cosb(u), 0.85) * (0.84 + 0.16 * (1 - v * v)) + 0.0085 * w1(x, z) + 0.0016 * w3(x, z); };
// how much too high the bed still is: four spots stand proud, all but equally, so the first test touches exactly there
export const SPOTS = [[0.24, -0.03, 0.058], [-0.03, 0.10, 0.050], [-0.25, -0.07, 0.062], [0.05, -0.13, 0.044]];
const rough = (x, z) => 0.0034 * w3(x + 3, z) + 0.0032 * w2(x, z) + 0.0011 * w4(x, z), DOME = SPOTS.map(([a, b]) => 0.030 - rough(a, b));
const G = (x, z) => { let g = 0; SPOTS.forEach(([a, b, r], i) => { const d = ((x - a) ** 2 + (z - b) ** 2) / (r * r); g = Math.max(g, 0) + 0; g += (DOME[i] - 0.006) * Math.exp(-d * 0.8); }); return 0.006 + Math.min(g, 0.034) + rough(x, z); };
export const hB = (x, z) => hT(x, z) + G(x, z);
let L0 = -1; for (let i = 0; i <= 120; i++) for (let j = 0; j <= 80; j++) { const x = (i / 60 - 1) * (FW / 2 - R), z = (j / 40 - 1) * (FD / 2 - R); L0 = Math.max(L0, hB(x, z) - hT(x, z)); }

/** a block whose one face is a height field: the grid runs over the face and on down the four sides */
function grid(up, nx = 150, nz = 90, nv = 34) {
  const P = [], N = [], UV = [], E = [], SD = [], V = [], HT = [], HB = [], ix = [], X = FW / 2, Z = FD / 2, H = up ? BH : TH;
  const push = (x, z, v, side, nrm, ed, uv) => { const cx = Math.max(-X + R, Math.min(X - R, x)), cz = Math.max(-Z + R, Math.min(Z - R, z)); P.push(x, up ? v * H : (1 - v) * H, z); N.push(...nrm); UV.push(...uv); E.push(ed); SD.push(side); V.push(v); const e = 0.004; for (const [f, A] of [[hT, HT], [hB, HB]]) A.push(f(cx, cz), (f(cx + e, cz) - f(cx - e, cz)) / (2 * e), (f(cx, cz + e) - f(cx, cz - e)) / (2 * e)); return P.length / 3 - 1; };
  // the working face
  const a0 = P.length / 3; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = (2 * i / nx - 1) * (X - R), z = (2 * j / nz - 1) * (Z - R); push(x, z, 1, 0, [0, up ? 1 : -1, 0], 0.3, [x, z]); }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = a0 + j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (up) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); }
  // the sides are one skin all the way round: rounded corners, a rounded lip at both ends, pillowed between. The texture runs
  // round them by true length, so it neither stretches nor breaks at a corner (its seam is in the middle of the back)
  const X1 = X - R, Z1 = Z - R, LIP = 0.030, loop = []; let u = 0;
  const line = (x0, z0, x1, z1, n, nx0, nz0) => { const L = Math.sqrt((x1 - x0) ** 2 + (z1 - z0) ** 2); for (let i = 0; i <= n; i++) { const s = i / n; loop.push([x0 + (x1 - x0) * s, z0 + (z1 - z0) * s, nx0, nz0, u + L * s]); } u += L; };
  const turn = (x, z, a) => { for (let i = 1; i < 6; i++) { const b = a + i / 6 * Math.PI / 2; loop.push([x, z, Math.cos(b), Math.sin(b), u + R * i / 6 * Math.PI / 2]); } u += R * Math.PI / 2; };
  line(0, -Z1, X1, -Z1, nx / 2, 0, -1); turn(X1, -Z1, -Math.PI / 2); line(X1, -Z1, X1, Z1, nz, 1, 0); turn(X1, Z1, 0); line(X1, Z1, -X1, Z1, nx, 0, 1); turn(-X1, Z1, Math.PI / 2); line(-X1, Z1, -X1, -Z1, nz, -1, 0); turn(-X1, -Z1, Math.PI); line(-X1, -Z1, 0, -Z1, nx / 2, 0, -1);
  const rows = []; { const q = (f) => f * Math.PI / 2; for (let i = 10; i >= 0; i--) rows.push([H - LIP * (1 - Math.sin(q(i / 10))), q(i / 10), 1]); for (let i = 1; i < nv - 8; i++) rows.push([H - LIP - (H - 2 * LIP) * i / (nv - 8), 0, 1]); for (let i = 0; i <= 8; i++) rows.push([LIP * (1 - Math.sin(q(i / 8))), q(i / 8), -1]); }
  { const b0 = P.length / 3, m = loop.length; let w = 0, y0 = H, r0 = 0;
    for (const [y, f, way] of rows) { const r = R * Math.cos(f), v = y / H, mid = Math.sin(Math.PI * Math.min(1, Math.max(0, v))), fn = Math.min(f, 1.08); w += Math.sqrt((y - y0) ** 2 + (r - r0) ** 2); y0 = y; r0 = r;
      for (const [x, z, nX, nZ, uu] of loop) { const flat = Math.abs(nX) > 0.999 ? 1 - Math.abs(z / Z1) ** 4 : Math.abs(nZ) > 0.999 ? 1 - Math.abs(x / X1) ** 4 : 0, o = r + 0.012 * mid * flat + 0.004 * mid * w2(0.6 * x + 1.3 * z, 0.5 * v + 0.9 * x); const c = Math.cos(fn) / R, e = (up ? 1 : -1) * way * Math.sin(fn) / LIP, l = Math.sqrt(c * c + e * e); push(x + nX * o, z + nZ * o, v, 0, [nX * c / l, e / l, nZ * c / l], H - y + 0.004, [uu + 3, w + 7]); } }
    for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < m - 1; i++) { const a = b0 + j * m + i, b = a + 1, c = a + m, d = c + 1; if (up) ix.push(a, b, c, b, d, c); else ix.push(a, c, b, b, c, d); } }
  { const b0 = P.length / 3; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) push(x * (X - R), z * (Z - R), 0, 0, [0, up ? -1 : 1, 0], 0.3, [x * X, z * Z + 9]); if (up) ix.push(b0, b0 + 1, b0 + 2, b0 + 1, b0 + 3, b0 + 2); else ix.push(b0, b0 + 2, b0 + 1, b0 + 1, b0 + 2, b0 + 3); }
  const g = new THREE.BufferGeometry(), n = P.length / 3, F = (k, a, w) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, w)); F('position', P, 3); F('normal', N, 3); F('uv', UV, 2); F('aEdge', E, 1); F('aSide', SD, 1); F('aV', V, 1); F('aHT', HT, 3); F('aHB', HB, 3); F('aId', new Array(n).fill(0), 1); F('aRnd', new Array(n).fill(up ? 0.31 : 0.68), 1); g.setIndex(ix); return g;
}
export async function buildFit() {
  const U = { uL: { value: L0 }, uC: { value: 1 }, uMark: { value: 0 }, uDustB: { value: 1 } }, group = new THREE.Group();
  const head = (up) => `attribute float aV; attribute vec3 aHT, aHB; uniform float uL; varying float vGap, vTopF; varying vec2 vXZ;`;
  const ext = (up) => ({ key: up ? 'B' : 'T', uniforms: U, head: head(up),
    normal: up ? 'float cutN = step(aHT.x + uL, aHB.x); vec2 gd = mix(aHB.yz, aHT.yz, cutN); if (aV > .999 && normal.y > .9) objectNormal = normalize(vec3(-gd.x, 1., -gd.y));' : 'if (aV > .999 && normal.y < -.9) objectNormal = normalize(vec3(aHT.y, -1., aHT.z));',
    pos: up ? 'vGap = aHB.x - aHT.x; vTopF = step(.9, normal.y) * aV; vXZ = position.xz; transformed.y += min(aHB.x, aHT.x + uL) * smoothstep(.0, 1., aV);' : 'vGap = 1.; vTopF = step(normal.y, -.9) * aV; vXZ = position.xz; transformed.y += aHT.x * smoothstep(.0, 1., aV);',
    fHead: 'varying float vGap, vTopF; varying vec2 vXZ; uniform float uL, uC, uMark, uDustB; float crush = 0.;',
    color: up ? `if (vTopF > .5) { float n1 = vnoise(vXZ * 90.), n2 = vnoise(vXZ * 310.), n3 = vnoise(vXZ * 28.);
        float lev = min(vGap, uL); crush = smoothstep(-.0016, .0012, lev - uC + .0062 + .0030 * (n1 - .5) + .0012 * (n2 - .5));                       // the test stone sat at uC: these spots were pressed
        vec3 loose = vec3(.54, .485, .41) * (.70 + .34 * n1 + .22 * n2) * (.86 + .28 * n3); float cover = clamp(.55 + .75 * n3 + .25 * n1, 0., 1.) * uDustB; alb = mix(alb, loose / uTint, cover * (1. - crush));
        vec3 flatc = mix(vec3(.80, .74, .65), vec3(.085, .034, .016) * (.85 + .3 * n1), uMark) * (.90 + .16 * n2); float ring = smoothstep(.0, .35, crush) * smoothstep(1., .55, crush); alb = mix(alb, flatc / uTint, crush * uDustB); alb = mix(alb, vec3(.045, .020, .010), ring * uMark * .8); }` : `if (vTopF > .5) alb = mix(alb, vec3(.58, .51, .42), .35);` });
  const mk = async (up) => { const mat = await stoneMaterial({ ext: ext(up), tint: up ? '#B9BFC2' : '#C6CBCD', scale: 1.6, lichen: 0.15, stain: 0, joint: 0.8, edgeW: 0.02, fresh: 0.6 }), m = new THREE.Mesh(grid(up), mat); m.customDepthMaterial = mat.userData.dep; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; };
  const bed = await mk(true), top = await mk(false); return { group, bed, top, U, L0, hT, hB };
}

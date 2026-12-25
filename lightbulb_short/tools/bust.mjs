// tools/bust.mjs -- the cartel's bodies as distance fields: a suit jacket with notched lapels, shirt, tie and wing collar, sleeves that
// reach forward onto a table, and leather gloves (flat, and cupped over a stamp). Units are cm and the neck sits where the
// realistic head's neck does (human.js), so the same suit dresses the engineer too.
//   node tools/bust.mjs   -> assets/men/{suit,glove,cup}.bin + men.json
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = path.join(ROOT, 'renders/cache/_sdf.mjs'); fs.mkdirSync(path.dirname(tmp), { recursive: true });
fs.writeFileSync(tmp, fs.readFileSync(path.join(ROOT, 'scenes/3d/lib/sdf.js'), 'utf8').replace(/^import \* as THREE.*$/m, 'const THREE = {};').replace(/Math\.hypot\(([^()]*(?:\([^()]*\)[^()]*)*)\)/g, (m, a) => `hyp(${a})`) + '\nfunction hyp(a, b, c = 0) { return Math.sqrt(a * a + b * b + c * c); }\n');
const { ellipsoid, roundCone, smin, smax, surfaceNets } = await import(tmp);

const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const vn = (x, y) => { x += 90; y += 90; const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g; };
const fold = (u, v) => { const w = vn(u + 0.8 * vn(v * 1.7, u * 0.6), v + 31), r = 1 - Math.abs(2 * w - 1); return r * r - 0.33; };
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, bell = (y, c, w) => Math.exp(-(((y - c) / w) ** 2));
const poly = (P) => (x, y) => { let d = 1e9, s = 1; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const ex = P[j][0] - P[i][0], ey = P[j][1] - P[i][1], wx = x - P[i][0], wy = y - P[i][1], t = Math.min(1, Math.max(0, (wx * ex + wy * ey) / (ex * ex + ey * ey))), bx = wx - ex * t, by = wy - ey * t; d = Math.min(d, bx * bx + by * by); const c1 = y >= P[i][1], c2 = y < P[j][1], c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s; } return s * Math.sqrt(d); };

// ---------------------------------------------------------------- the suit
const chest = ellipsoid([0, 41, 0.2], [18.6, 20, 11.6]), belly = ellipsoid([0, 20, 0], [17.2, 24, 11.6]), back = ellipsoid([0, 43, -4.5], [17, 17, 8.8]), yoke = roundCone([1, 55.6, -2.6], [16.6, 52.0, -2.4], 5.4, 5.3), nape = ellipsoid([0, 57, -4.0], [8.5, 5.5, 5.5]);
const SH = [19.0, 50.6, -2.2], EL = [25.0, 30.0, 2.5], WR = [13.2, 21.6, 26.5];
const upper = roundCone(SH, EL, 6.3, 5.1), lower = roundCone(EL, WR, 5.1, 4.1);
const T0 = (x, y, z) => { const ax = Math.abs(x); let d = smin(chest(ax, y, z), belly(ax, y, z), 7); d = smin(d, back(ax, y, z), 5); d = smin(d, yoke(ax, y, z), 4.5); return smin(d, nape(ax, y, z), 4); };
const T = (x, y, z) => { const d = T0(x, y, z); if (Math.abs(d) > 4) return d; return d - 0.42 * fold(y * 0.16 + Math.abs(x) * 0.05, x * 0.09 + 3) * bell(y, 30, 9) - 0.22 * (vn(x * 0.13, y * 0.1) - 0.5); };
const arm = (x, y, z) => { const ax = Math.abs(x), a = upper(ax, y, z), b = lower(ax, y, z); let d = smin(a, b, 2.2); if (d > 3) return d; const s = Math.sign(x); const ang = Math.atan2(z - 4, ax - 24); d -= 0.75 * fold(y * 0.30 + ang * 0.8 + 2 * s, ang * 0.6 + z * 0.07) * (bell(y, 31, 6) + 0.6 * bell(z, 20, 6)) + 0.35 * fold(z * 0.22 + s, ax * 0.12) * (b < a ? 1 : 0.2); return d; };
const w = (y) => 0.25 + Math.max(0, y - 33) * 0.215;                                            // half the opening between the lapels
const LAP = poly([[0.25, 33], [5.8, 43.5], [10.6, 50.0], [7.9, 51.2], [9.4, 53.6], [8.2, 57.0], [6.4, 60.6], [5.6, 58.5], [3.2, 46.5]]);
const CUT = [WR[0] - EL[0], WR[1] - EL[1], WR[2] - EL[2]], CL = Math.sqrt(CUT[0] ** 2 + CUT[1] ** 2 + CUT[2] ** 2); for (let k = 0; k < 3; k++) CUT[k] /= CL;
const along = (x, y, z) => (Math.abs(x) - WR[0]) * CUT[0] + (y - WR[1]) * CUT[1] + (z - WR[2]) * CUT[2];
const neckHole = (x, y, z) => Math.sqrt((x / 7.3) ** 2 + ((z - 0.4) / 7.7) ** 2) * 7.4 - 7.4;
const jacket = (x, y, z) => { const ax = Math.abs(x), t = T(x, y, z), a = arm(x, y, z); let d = smin(t, a, 0.6 + 4.5 * sst(40, 50, y)); d = smax(d, -Math.max(ax - w(y), -t - 1.7, -z + 1), 0.35); d = smax(d, -Math.max(neckHole(x, y, z) - 0.35, 55 - y), 0.5); d = Math.max(d, y - 62.2 + 0.10 * z); if (a < t + 3) d = smax(d, along(x, y, z) - 0.2, 0.35); return Math.max(d, 8 - y); };
const lapel = (x, y, z) => { const t = T(x, y, z); return smax(smax(t - 0.62, -(t + 0.4), 0.2), smax(LAP(Math.abs(x), y), 1.0 - z, 0.2), 0.28); };
const shirt = (x, y, z) => Math.max(T0(x, y, z) + 1.05, Math.abs(x) - w(y) - 1.6, 1 - z, y - 60.5, 33.6 - y, -(T0(x, y, z) + 2.4));
const tieW = (y) => (y > 54.2 ? 1.55 + (y - 54.2) * 0.30 : 1.25 + (54.2 - y) * 0.115);
const tie = (x, y, z) => { const t = T0(x, y, z), k = bell(y, 55.8, 1.9); return smax(smax(t + 0.35 - 1.15 * k - 0.35 * (1 - Math.min(1, (x / tieW(y)) ** 2)), -(t + 1.6), 0.2), smax(Math.max(Math.abs(x) - tieW(y), y - 58.6, 33.9 - y), 1 - z, 0.2), 0.35); };
const collarR = (y) => 6.85 + Math.max(0, 62.0 - y) * 0.34;
const collar = (x, y, z) => { const ax = Math.abs(x), r = Math.sqrt(x * x + ((z - 0.4) * 0.96) ** 2); const stand = Math.max(Math.abs(r - 6.75) - 0.24, y - 62.9 + 0.13 * (z + 6), 56.5 - y); const lowY = z > 0 ? 55.6 + 0.62 * Math.abs(ax - 4.6) : 58.4; const fl = Math.max(Math.abs(r - collarR(y)) - 0.20, y - 62.9 + 0.13 * (z + 6), lowY - y, z > 0 ? 0.35 + (62.2 - y) * 0.42 - ax : -9); return smin(stand, fl, 0.25); };
const cuff = (x, y, z) => { const ax = Math.abs(x), q = along(x, y, z), px = ax - WR[0] - CUT[0] * q, py = y - WR[1] - CUT[1] * q, pz = z - WR[2] - CUT[2] * q, r = Math.sqrt(px * px + py * py + pz * pz); return Math.max(Math.abs(r - 3.45) - 0.28, q - 1.5, -q - 3); };

// ---------------------------------------------------------------- gloves: wrist at the origin, fingers along +z, palm down
function hand(drop) {
  const P = [], q = (a, b, ra, rb) => P.push([roundCone(a, b, ra, rb), 0.7]);
  const X = [-3.0, -1.0, 1.05, 2.95], Z = [9.6, 10.5, 10.2, 9.0], L = [6.9, 7.9, 7.3, 5.7];
  const palm = ellipsoid([0, 1.75, 6.0], [4.35, 1.75, 5.9]), wr = ellipsoid([0, 1.9, 0], [2.9, 2.35, 5.2]), heel = ellipsoid([-2.4, 1.35, 4.2], [2.2, 1.6, 3.6]);
  X.forEach((x, i) => { const sp = x * 0.13, y0 = 1.85, l = L[i]; const a = [x, y0, Z[i] - 2.2], b = [x + sp * 0.8, y0 + 0.75 - 0.5 * drop, Z[i] + l * 0.40 - drop * 0.3], c = [x + sp * 1.7, y0 - 0.15 - 2.7 * drop, Z[i] + l * 0.72 - drop * 1.1], e = [x + sp * 2.1, y0 - 0.95 - 4.8 * drop, Z[i] + l * 0.98 - drop * 2.4]; q(a, b, 1.12, 1.0); q(b, c, 1.0, 0.92); q(c, e, 0.92, 0.78); });
  q([-2.7, 1.5, 3.2], [-5.3, 1.35 - 1.2 * drop, 6.6], 1.5, 1.15); q([-5.3, 1.35 - 1.2 * drop, 6.6], [-6.1 + drop, 0.95 - 3.0 * drop, 9.9], 1.15, 0.85);
  return (x, y, z) => { let d = smin(palm(x, y, z), wr(x, y, z), 2.2); d = smin(d, heel(x, y, z), 1.2); let f = 1e9; for (const [g] of P) f = Math.min(f, g(x, y, z)); let m = 1e9; for (const [g] of P) m = smin(m, g(x, y, z), 0.35); d = smin(d, m, 0.75); if (d < 1.5) { d -= 0.10 * fold(z * 0.7 + x * 0.15, x * 0.5) * (bell(z, 11.4, 1.6) + bell(z, 0.5, 2.5) + 0.7 * bell(z, 14.6, 1.2)); for (const sx of [-2.0, 0.05, 2.0]) d += 0.09 * bell(x, sx * 0.75, 0.14) * bell(z, 5.8, 2.6) * (y > 1.6 ? 1 : 0); } return Math.max(d, -3.4 - z); };
}

const out = {}, t00 = Date.now();
function put(name, list) {
  let nv = 0, ni = 0; const R = list.map(([f, box, h, reg]) => { const r = surfaceNets(f, box, h); nv += r.nv; ni += r.ni; return [r, reg]; });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), rg = new Float32Array(nv), idx = new Uint32Array(ni); let v = 0, k = 0;
  for (const [r, reg] of R) { pos.set(r.pos.slice(0, r.nv * 3), v * 3); nor.set(r.nrm.subarray ? r.nrm.subarray(0, r.nv * 3) : r.nrm, v * 3); rg.fill(reg, v, v + r.nv); for (let i = 0; i < r.ni; i++) idx[k++] = r.idx[i] + v; v += r.nv; }
  const A = { pos, nor, reg: rg, idx }, J = {}; let off = 0; const bufs = []; for (const [n, a] of Object.entries(A)) { J[n] = { off, len: a.length }; off += a.byteLength; bufs.push(Buffer.from(a.buffer)); }
  fs.writeFileSync(path.join(ROOT, `assets/men/${name}.bin`), Buffer.concat(bufs)); out[name] = J; console.log(`  ${name}: ${nv} vertices, ${ni / 3} triangles, ${(off / 1e6).toFixed(1)} MB (${((Date.now() - t00) / 1000).toFixed(1)} s)`);
}
const only = process.argv[2];
if (!only || only === 'suit') put('suit', [[jacket, [[-33, 7, -17], [33, 64, 32]], 0.42, 0], [lapel, [[-12, 32, 0], [12, 62, 16]], 0.12, 1], [shirt, [[-9, 29, 0], [9, 62, 16]], 0.3, 2], [tie, [[-5, 30, 0], [5, 60, 16]], 0.15, 3], [collar, [[-11, 54, -11], [11, 65, 13]], 0.095, 4], [cuff, [[-20, 14, 18], [20, 29, 34]], 0.2, 4]]);
if (!only || only === 'lo') { put('suitlo', [[jacket, [[-33, 7, -17], [33, 64, 32]], 0.9, 0], [lapel, [[-12, 32, 0], [12, 62, 16]], 0.24, 1], [shirt, [[-9, 29, 0], [9, 62, 16]], 0.5, 2], [tie, [[-5, 30, 0], [5, 60, 16]], 0.3, 3], [collar, [[-11, 54, -11], [11, 65, 13]], 0.2, 4], [cuff, [[-20, 14, 18], [20, 29, 34]], 0.36, 4]]); put('glovelo', [[hand(0), [[-9, -2, -4.2], [6.5, 6, 20]], 0.34, 5]]); }
if (!only || only === 'glove') { put('glove', [[hand(0), [[-9, -2, -4.2], [6.5, 6, 20]], 0.17, 5]]); put('cup', [[hand(1), [[-9, -7, -4.2], [6.5, 6, 20]], 0.17, 5]]); }
const jf = path.join(ROOT, 'assets/men/men.json'), old = fs.existsSync(jf) ? JSON.parse(fs.readFileSync(jf)) : {}; fs.writeFileSync(jf, JSON.stringify({ ...old, ...out, wrist: WR, dir: CUT }));

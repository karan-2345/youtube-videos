// tools/bake_statue.mjs -- bake the statue offline: node tools/bake_statue.mjs [h=0.05]
//
// Meshes scenes/3d/lib/liberty_sdf.js with a narrow-band, slice-by-slice surface-nets mesher (so a 0.05 m grid over
// the whole 46 m statue fits in memory and time), with normals from the field's gradient and baked shading terms
// (ambient occlusion at three radii, cavity), plus the fine parts (the torch's cup and balcony, the flame), Eiffel's
// pylon and arm truss, the armature found by marching rays out to the skin, the 1,500 strap points and a coarse copy
// of the field (for the sand). Writes renders/cache/statue/statue.bin + statue.json; the scene loads them.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from '../scenes/web/node_modules/three/build/three.module.js';
import { statueSDF, torchTop, flameSDF, raysSDF, S } from '../scenes/3d/lib/liberty_sdf.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'renders/cache/statue');
const H = Number(process.argv[2] || 0.05);
const t00 = Date.now();
const log = (...a) => console.log(`  [${((Date.now() - t00) / 1000).toFixed(1)} s]`, ...a);

// ---------------------------------------------------------------- narrow-band streaming surface nets
function meshSDF(fn, box, h, { band = 0.7, coarse = 5 } = {}) {
  const [o, e] = box;
  const nx = Math.ceil((e[0] - o[0]) / h) + 1, ny = Math.ceil((e[1] - o[1]) / h) + 1, nz = Math.ceil((e[2] - o[2]) / h) + 1;
  // coarse field to skip points far from the surface
  const Hc = h * coarse;
  const cx = Math.ceil((e[0] - o[0]) / Hc) + 2, cy = Math.ceil((e[1] - o[1]) / Hc) + 2, cz = Math.ceil((e[2] - o[2]) / Hc) + 2;
  const C = new Float32Array(cx * cy * cz);
  for (let k = 0; k < cz; k++) for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) C[i + cx * (j + cy * k)] = fn(o[0] + i * Hc, o[1] + j * Hc, o[2] + k * Hc);
  const coarseAt = (fx, fy, fz) => {
    const i = Math.min(cx - 2, Math.floor(fx)), j = Math.min(cy - 2, Math.floor(fy)), k = Math.min(cz - 2, Math.floor(fz));
    const u = fx - i, v = fy - j, w = fz - k, b = i + cx * (j + cy * k), sy = cx, sz = cx * cy;
    const c00 = C[b] + (C[b + 1] - C[b]) * u, c10 = C[b + sy] + (C[b + sy + 1] - C[b + sy]) * u;
    const c01 = C[b + sz] + (C[b + sz + 1] - C[b + sz]) * u, c11 = C[b + sz + sy] + (C[b + sz + sy + 1] - C[b + sz + sy]) * u;
    const c0 = c00 + (c10 - c00) * v, c1 = c01 + (c11 - c01) * v;
    return c0 + (c1 - c0) * w;
  };
  let exact = 0;
  const slice = (k, F) => {
    const z = o[2] + k * h, fz = k / coarse;
    for (let j = 0; j < ny; j++) {
      const y = o[1] + j * h, fy = j / coarse;
      for (let i = 0; i < nx; i++) {
        const c = coarseAt(i / coarse, fy, fz);
        if (c > band || c < -band) F[i + nx * j] = c;
        else { F[i + nx * j] = fn(o[0] + i * h, y, z); exact++; }
      }
    }
  };
  const pos = [], idx = [];
  let nv = 0;
  let F0 = new Float32Array(nx * ny), F1 = new Float32Array(nx * ny);
  let Cp = new Int32Array(nx * ny).fill(-1), Cc = new Int32Array(nx * ny).fill(-1);
  slice(0, F0);
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 0; k < nz - 1; k++) {
    slice(k + 1, F1);
    Cc.fill(-1);
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const b = i + nx * j;
      cv[0] = F0[b]; cv[1] = F0[b + 1]; cv[2] = F0[b + nx]; cv[3] = F0[b + nx + 1];
      cv[4] = F1[b]; cv[5] = F1[b + 1]; cv[6] = F1[b + nx]; cv[7] = F1[b + nx + 1];
      let mask = 0;
      for (let c = 0; c < 8; c++) if (cv[c] < 0) mask |= 1 << c;
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, cnt = 0;
      for (const [a, bb] of edges) {
        const va = cv[a], vb = cv[bb];
        if ((va < 0) === (vb < 0)) continue;
        const t = va / (va - vb);
        sx += (a & 1) + (((bb & 1) - (a & 1)) * t); sy += ((a >> 1) & 1) + ((((bb >> 1) & 1) - ((a >> 1) & 1)) * t); sz += ((a >> 2) & 1) + ((((bb >> 2) & 1) - ((a >> 2) & 1)) * t);
        cnt++;
      }
      pos.push(o[0] + (i + sx / cnt) * h, o[1] + (j + sy / cnt) * h, o[2] + (k + sz / cnt) * h);
      Cc[b] = nv++;
    }
    // quads: x and y edges on slice k (cells of layers k-1 and k), z edges from slice k to k+1 (cells of layer k)
    for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const b = i + nx * j, v0 = F0[b] < 0;
      if (k >= 1) {
        if ((F0[b + 1] < 0) !== v0) quad(Cp[i + nx * (j - 1)], Cp[b], Cc[b], Cc[i + nx * (j - 1)], !v0);
        if ((F0[b + nx] < 0) !== v0) quad(Cp[i - 1 + nx * j], Cc[i - 1 + nx * j], Cc[b], Cp[b], !v0);
      }
      if ((F1[b] < 0) !== v0) quad(Cc[i - 1 + nx * (j - 1)], Cc[i + nx * (j - 1)], Cc[b], Cc[i - 1 + nx * j], !v0);
    }
    const tf = F0; F0 = F1; F1 = tf;
    const tc = Cp; Cp = Cc; Cc = tc;
  }
  return { pos: new Float32Array(pos), idx: new Uint32Array(idx), nv, exact, coarse: { data: C, dims: [cx, cy, cz], o, h: Hc } };
}

function shade(fn, m, h) {
  const n = m.nv, P = m.pos;
  const nrm = new Int16Array(n * 3), ao = new Uint8Array(n), cav = new Uint8Array(n);
  const e = h * 0.5;
  for (let v = 0; v < n; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    let gx = fn(x + e, y, z) - fn(x - e, y, z), gy = fn(x, y + e, z) - fn(x, y - e, z), gz = fn(x, y, z + e) - fn(x, y, z - e);
    const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1; gx /= l; gy /= l; gz /= l;
    nrm[v * 3] = Math.round(gx * 32767); nrm[v * 3 + 1] = Math.round(gy * 32767); nrm[v * 3 + 2] = Math.round(gz * 32767);
    let a = 0;
    for (const [r, w] of [[0.15, 0.3], [0.45, 0.35], [1.3, 0.35]]) a += w * Math.min(1, Math.max(0, fn(x + gx * r, y + gy * r, z + gz * r) / r));
    ao[v] = Math.round(Math.min(1, Math.max(0, a)) * 255);
    const c = fn(x + gx * 0.07, y + gy * 0.07, z + gz * 0.07) / 0.07;
    cav[v] = Math.round(Math.min(1, Math.max(0, 0.5 + (c - 1) * 1.5)) * 255);
  }
  return { nrm, ao, cav };
}

// ---------------------------------------------------------------- the meshes
const parts = {};
const blobs = [];
let offset = 0;
const put = (name, arr) => { blobs.push(Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength)); parts[name] = { type: arr.constructor.name, offset, length: arr.length }; offset += arr.byteLength; const pad = (4 - (offset % 4)) % 4; if (pad) { blobs.push(Buffer.alloc(pad)); offset += pad; } };

function bakeMesh(name, fn, box, h, opts) {
  const m = meshSDF(fn, box, h, opts);
  log(`${name}: ${m.nv} vertices, ${m.idx.length / 3} triangles, ${(m.exact / 1e6).toFixed(1)} M exact evaluations`);
  const s = shade(fn, m, h);
  log(`${name}: shaded`);
  put(`${name}.pos`, m.pos); put(`${name}.nrm`, s.nrm); put(`${name}.ao`, s.ao); put(`${name}.cav`, s.cav); put(`${name}.idx`, m.idx);
  return m;
}
const body = bakeMesh('skin', statueSDF, [[-7.0, -0.3, -4.9], [7.0, 40.85, 6.1]], H, { band: 0.7, coarse: 5 });
bakeMesh('torch', torchTop, [[-6.6, 39.9, -0.95], [-2.8, 43.0, 3.0]], Math.min(H, 0.02), { band: 0.3, coarse: 6 });
bakeMesh('rays', raysSDF, [[-5.6, 32.7, -1.7], [5.6, 37.3, 6.3]], Math.min(H, 0.025), { band: 0.3, coarse: 6 });
bakeMesh('flame', flameSDF, [[-6.4, 41.75, -0.8], [-3.0, 46.4, 2.9]], Math.min(H, 0.025), { band: 0.4, coarse: 6 });

// the coarse field (for the sand inside her): +-2 m -> 0..255
{
  const c = body.coarse, n = c.data.length, u8 = new Uint8Array(n);
  for (let i = 0; i < n; i++) u8[i] = Math.max(0, Math.min(255, Math.round((c.data[i] / 4 + 0.5) * 255)));
  put('field', u8);
  parts.field.dims = c.dims; parts.field.origin = c.o; parts.field.h = c.h;
}

// ---------------------------------------------------------------- the frame: pylon, arm truss, armature, straps
const V = (x, y, z) => new THREE.Vector3(x, y, z);
let seed = 5;
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
class Bars {
  constructor() { this.p = []; this.n = []; this.g = []; this.o = []; this.i = []; }
  beam(a, b, w, t, side, grow = 0, order = 0) {
    const ax = new THREE.Vector3().subVectors(b, a); const L = ax.length(); if (L < 1e-4) return;
    ax.divideScalar(L);
    const s = side.clone().addScaledVector(ax, -side.dot(ax)); if (s.lengthSq() < 1e-6) s.set(ax.y, -ax.x, 0.3);
    s.normalize(); const u = new THREE.Vector3().crossVectors(ax, s).normalize();
    const hw = w / 2, ht = t / 2, corners = [[-hw, -ht], [hw, -ht], [hw, ht], [-hw, ht]];
    const nrm = [u.clone().negate(), s.clone(), u.clone(), s.clone().negate()];
    for (let f = 0; f < 4; f++) {
      const c0 = corners[f], c1 = corners[(f + 1) % 4], base = this.p.length / 3;
      for (const [end, c] of [[a, c0], [a, c1], [b, c1], [b, c0]]) {
        const v = end.clone().addScaledVector(s, c[0]).addScaledVector(u, c[1]);
        this.p.push(v.x, v.y, v.z); this.n.push(nrm[f].x, nrm[f].y, nrm[f].z); this.g.push(grow); this.o.push(order);
      }
      this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  save(name) {
    put(`${name}.pos`, new Float32Array(this.p)); put(`${name}.nrm`, new Float32Array(this.n));
    put(`${name}.grow`, new Float32Array(this.g)); put(`${name}.order`, new Float32Array(this.o)); put(`${name}.idx`, new Uint32Array(this.i));
    log(`${name}: ${this.p.length / 3} vertices`);
  }
}
function toSkin(o, dir, max = 8) {
  if (statueSDF(o.x, o.y, o.z) > 0) return -1;
  for (let r = 0.05; r < max; r += 0.05) {
    if (statueSDF(o.x + dir.x * r, o.y + dir.y * r, o.z + dir.z * r) > 0) {
      let lo = r - 0.05, hi = r;
      for (let k = 0; k < 8; k++) { const m = (lo + hi) / 2; if (statueSDF(o.x + dir.x * m, o.y + dir.y * m, o.z + dir.z * m) > 0) hi = m; else lo = m; }
      return (lo + hi) / 2;
    }
  }
  return -1;
}
const pyl = new Bars(), arm = new Bars(), dots = [];
const side = (y) => 1.7 - 0.45 * Math.max(0, y) / 27;
const post = (sx, sz, y) => V(sx * side(y), y, 0.15 + sz * side(y));
const Y0 = -6, Y1 = 27.2, NL = 15;
const lev = (k) => Y0 + (Y1 - Y0) * k / NL;
const gN = (y) => (y - Y0) / (S.top - Y0);
const CS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
for (let k = 0; k < NL; k++) {
  const y0 = lev(k), y1 = lev(k + 1);
  for (let c = 0; c < 4; c++) {
    const [sx, sz] = CS[c], [tx, tz] = CS[(c + 1) % 4];
    pyl.beam(post(sx, sz, y0), post(sx, sz, y1), 0.34, 0.34, V(1, 0, 1), gN(y0));
    pyl.beam(post(sx, sz, y1), post(tx, tz, y1), 0.2, 0.26, V(0, 1, 0), gN(y1));
    const fside = V(0, 0, 1).cross(V(sx - tx, 0, sz - tz)).normalize();
    pyl.beam(post(sx, sz, y0), post(tx, tz, y1), 0.12, 0.1, fside, gN(y0));
    pyl.beam(post(tx, tz, y0), post(sx, sz, y1), 0.12, 0.1, fside, gN(y0));
    // rivet plates at the joints
    pyl.beam(post(sx, sz, y1).add(V(0, -0.25, 0)), post(sx, sz, y1).add(V(0, 0.25, 0)), 0.46, 0.46, V(1, 0, 1), gN(y1));
  }
}
{
  const curve = new THREE.CatmullRomCurve3([V(-1.4, 25.2, 0.15), V(-3.05, 26.9, 0.12), V(...S.rElbow), V(...S.rWrist), V(-4.64, 39.4, 1.0)], false, 'centripetal');
  const NS = 18;
  const frameAt = (u) => { const ax = curve.getTangent(u).normalize(); const s1 = V(0, 0, 1).cross(ax).normalize(); return { o: curve.getPoint(u), ax, s1, s2: ax.clone().cross(s1).normalize() }; };
  const chord = (k, i) => { const u = k / NS, w = 0.48 - 0.3 * u; const f = frameAt(u); const [p, q] = CS[i]; return f.o.clone().addScaledVector(f.s1, p * w).addScaledVector(f.s2, q * w); };
  for (let k = 0; k < NS; k++) for (let i = 0; i < 4; i++) {
    const f = frameAt(k / NS), g = gN(f.o.y);
    pyl.beam(chord(k, i), chord(k + 1, i), 0.17, 0.17, f.s1, g);
    pyl.beam(chord(k + 1, i), chord(k + 1, (i + 1) % 4), 0.09, 0.09, f.ax, g);
    pyl.beam(chord(k, i), chord(k + 1, (i + 1) % 4), 0.07, 0.07, f.ax, g);
  }
  for (const [sx, sz] of CS) pyl.beam(post(sx, sz, 22.8), chord(2, sx < 0 ? 0 : 1), 0.16, 0.16, V(0, 1, 0), gN(23));
}
for (const [sx, sz] of CS) pyl.beam(post(sx, sz, Y1), V(sx * 0.7, 31.6, 0.35 + sz * 0.7), 0.18, 0.18, V(1, 0, 0), gN(28));
for (let c = 0; c < 4; c++) { const [sx, sz] = CS[c], [tx, tz] = CS[(c + 1) % 4]; pyl.beam(V(sx * 0.7, 31.6, 0.35 + sz * 0.7), V(tx * 0.7, 31.6, 0.35 + tz * 0.7), 0.14, 0.14, V(0, 1, 0), gN(31.6)); }

const IN = 0.34, NT = 72, ringsBody = [];
for (let y = 0.7; y < 26.4; y += 0.85) {
  const o = V(0, y, 0.15), ring = [];
  for (let j = 0; j < NT; j++) {
    const a = j / NT * Math.PI * 2, dir = V(Math.sin(a), 0, Math.cos(a));
    const R = toSkin(o, dir, 8);
    ring.push(R > 0 ? { p: o.clone().addScaledVector(dir, R - IN), s: o.clone().addScaledVector(dir, R - 0.03), dir } : null);
  }
  ringsBody.push(ring);
}
const grow = (y) => gN(y) + 0.02;
ringsBody.forEach((ring, k) => {
  for (let j = 0; j < NT; j++) {
    const a = ring[j], b = ring[(j + 1) % NT];
    if (!a || !b || a.p.distanceTo(b.p) > 1.4) continue;
    arm.beam(a.p, b.p, 0.13, 0.05, V(0, 1, 0), grow(a.p.y), rnd());
  }
  const nb = ringsBody[k + 1];
  if (nb) for (let j = 0; j < NT; j += 2) {
    const a = ring[j], b = nb[j];
    if (!a || !b || a.p.distanceTo(b.p) > 1.6) continue;
    arm.beam(a.p, b.p, 0.13, 0.05, a.dir.clone().cross(V(0, 1, 0)), grow(a.p.y), rnd());
  }
  for (let j = 0; j < NT; j += 2) if (ring[j]) dots.push(ring[j].s);
  if (k % 3 === 1) for (let j = 0; j < NT; j += 9) {
    const a = ring[j]; if (!a) continue;
    const sx = a.dir.x >= 0 ? 1 : -1, sz = a.dir.z >= 0 ? 1 : -1;
    pyl.beam(post(sx, sz, a.p.y), a.p, 0.14, 0.14, V(0, 1, 0), gN(a.p.y) + 0.04);
  }
});
const armRings = (A0, A1, n, rmax) => {
  const ax = A1.clone().sub(A0); const L = ax.length(); ax.normalize();
  const s1 = V(0, 0, 1).cross(ax).normalize(), s2 = ax.clone().cross(s1).normalize();
  const N2 = 30, rings = [];
  for (let k = 0; k <= n; k++) {
    const o = A0.clone().addScaledVector(ax, L * k / n), ring = [];
    for (let j = 0; j < N2; j++) {
      const a = j / N2 * Math.PI * 2, dir = s1.clone().multiplyScalar(Math.cos(a)).addScaledVector(s2, Math.sin(a));
      const R = toSkin(o, dir, rmax);
      ring.push(R > 0 ? { p: o.clone().addScaledVector(dir, R - IN * 0.8), s: o.clone().addScaledVector(dir, R - 0.03), dir } : null);
    }
    rings.push(ring);
  }
  rings.forEach((ring, k) => {
    for (let j = 0; j < N2; j++) {
      const a = ring[j], b = ring[(j + 1) % N2]; if (!a || !b || a.p.distanceTo(b.p) > 1.2) continue;
      arm.beam(a.p, b.p, 0.11, 0.045, ax, grow(a.p.y), rnd());
      if (j % 2 === 0) dots.push(a.s);
    }
    const nb = rings[k + 1];
    if (nb) for (let j = 0; j < N2; j += 2) { const a = ring[j], b = nb[j]; if (a && b && a.p.distanceTo(b.p) < 1.6) arm.beam(a.p, b.p, 0.11, 0.045, a.dir, grow(a.p.y), rnd()); }
  });
};
armRings(V(-3.0, 26.8, 0.05), V(-4.62, 37.2, 0.95), 14, 3.2);
armRings(V(0, 28.0, 0.3), V(0, 33.4, 0.35), 7, 3.2);
pyl.save('pylon');
arm.save('armature');
{
  const dp = new Float32Array(dots.length * 3), dr = new Float32Array(dots.length);
  dots.forEach((v, i) => { dp[i * 3] = v.x; dp[i * 3 + 1] = v.y; dp[i * 3 + 2] = v.z; dr[i] = rnd(); });
  put('dots.pos', dp); put('dots.r', dr);
  log(`dots: ${dots.length}`);
}

fs.mkdirSync(OUT, { recursive: true });
fs.writeFileSync(path.join(OUT, 'statue.bin'), Buffer.concat(blobs));
fs.writeFileSync(path.join(OUT, 'statue.json'), JSON.stringify({ h: H, parts }, null, 0));
log(`wrote ${path.relative(ROOT, OUT)}/statue.bin (${(offset / 1e6).toFixed(1)} MB)`);

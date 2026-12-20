// scenes/3d/lib/city.js -- the underground city: one carved volume, cut open on the plane z = 0.
//
// The void (rooms, tunnels, shafts, doorways, lamp niches) is a signed distance field (negative in the air), meshed
// once with surface nets on a 16 cm grid, roughened with noise so it reads as hand-cut tuff. Light is baked per vertex
// at setup: every oil lamp's direct light with soft SDF shadows, split by floor (so the city can light up level by
// level), the kitchen fire, daylight falling down the shafts, ambient occlusion, and soot above lamps and over the oven.
// The rock shader adds the tuff colour (ash strata, pumice specks, pick marks), moving lights (a lantern, torches)
// with soft shadows from a coarse 3D copy of the field, and a cool fill. The cut face is a plane with the field's z = 0
// slice as a texture: holes where the rooms are, a dark cut edge, and warm light spilling out of lit rooms.
import * as THREE from 'three';
import { NOISE } from './common.js';
import { LV, ROOMS, TUNNELS, SHAFTS, DOORS, DOOR_R, DOOR_T, DOOR_W, DOOR_H, OVEN, floorOf, roomById, WATER_Y } from './layout.js';

// ---------------------------------------------------------------- JS noise (geometry)
function h3(x, y, z) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function vn3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const a = h3(ix, iy, iz), b = h3(ix + 1, iy, iz), c = h3(ix, iy + 1, iz), d = h3(ix + 1, iy + 1, iz);
  const e = h3(ix, iy, iz + 1), f = h3(ix + 1, iy, iz + 1), g = h3(ix, iy + 1, iz + 1), k = h3(ix + 1, iy + 1, iz + 1);
  const x0 = a + (b - a) * fx, x1 = c + (d - c) * fx, x2 = e + (f - e) * fx, x3 = g + (k - g) * fx;
  const y0 = x0 + (x1 - x0) * fy, y1 = x2 + (x3 - x2) * fy;
  return y0 + (y1 - y0) * fz;
}

// ---------------------------------------------------------------- distance primitives
const ZF = 1.6;                                   // every cut-open room runs forward past the cut
function sdEll(px, py, rx, ry) {
  const k0 = Math.sqrt((px / rx) ** 2 + (py / ry) ** 2), k1 = Math.sqrt((px / (rx * rx)) ** 2 + (py / (ry * ry)) ** 2);
  return k1 < 1e-9 ? -Math.min(rx, ry) : k0 * (k0 - 1) / k1;
}
function sdBox2(px, py, hx, hy) {
  const qx = Math.abs(px) - hx, qy = Math.abs(py) - hy;
  return Math.sqrt(Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2) + Math.min(Math.max(qx, qy), 0);
}
/** An arched chamber: x0..x1, floor yF, height h, from zb forward to zf; arch 0 (flat) .. 1 (round top). */
function chamber(x0, x1, yF, h, zb, zf, arch, rr = 0.3) {
  const cx = (x0 + x1) / 2, hw = (x1 - x0) / 2;
  const ah = Math.min(h * 0.55, hw) * arch, ys = yF + h - ah;
  const rcy = (yF + ys) / 2, rhy = Math.max((ys - yF) / 2 - rr, 0.05), rhx = hw - rr;
  const erx = hw - rr, ery = Math.max(ah - rr * 0.6, 0.05);
  return (x, y, z) => {
    let d2 = sdBox2(x - cx, y - rcy, rhx, rhy);
    if (ah > 0.06 && y > ys - 0.5) d2 = Math.min(d2, sdEll(x - cx, y - ys, erx, ery));
    const dz = Math.max(zb + rr - z, z - zf);
    const ox = Math.max(d2, 0), oz = Math.max(dz, 0);
    return Math.sqrt(ox * ox + oz * oz) + Math.min(Math.max(d2, dz), 0) - rr;
  };
}
/** A tunnel along floor points a -> b (walls vertical, floor sloping), w wide, h high, arched. Rounded ends in plan. */
function tunnel(a, b, w, h) {
  const dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz;
  const ah = Math.min(w * 0.5, h * 0.4), ys = h - ah, hw = w / 2, rr = 0.12;
  return (x, y, z) => {
    let t = ((x - a[0]) * dx + (z - a[2]) * dz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const cx = a[0] + dx * t, cz = a[2] + dz * t, fy = a[1] + (b[1] - a[1]) * t;
    const s = Math.sqrt((x - cx) ** 2 + (z - cz) ** 2), v = y - fy;
    let d = sdBox2(s, v - ys / 2, hw - rr, ys / 2 - rr) - rr;
    if (v > ys - 0.4) d = Math.min(d, sdEll(s, v - ys, hw, ah));
    return d;
  };
}
function shaft(x0, z0, y0, y1, r) {
  return (x, y, z) => Math.max(Math.sqrt((x - x0) ** 2 + (z - z0) ** 2) - r, y1 - y, y - y0);
}
const box3 = (x0, y0, z0, x1, y1, z1, r = 0.08) => {
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2 - r, hy = (y1 - y0) / 2 - r, hz = (z1 - z0) / 2 - r;
  return (x, y, z) => {
    const qx = Math.abs(x - cx) - hx, qy = Math.abs(y - cy) - hy, qz = Math.abs(z - cz) - hz;
    return Math.sqrt(Math.max(qx, 0) ** 2 + Math.max(qy, 0) ** 2 + Math.max(qz, 0) ** 2) + Math.min(Math.max(qx, qy, qz), 0) - r;
  };
};

// ---------------------------------------------------------------- the city as a list of primitives
export function lampsOf(r) {
  // oil lamps in niches on the back wall (the stable and the hall get more), 1.65 m up
  const yF = floorOf(r), w = r.x1 - r.x0;
  if (r.kind === 'cellar') return [];
  const n = r.kind === 'hall' ? 4 : r.kind === 'chapel' ? 4 : r.kind === 'school' ? 3 : Math.max(1, Math.min(3, Math.round(w / 4)));
  const out = [];
  for (let i = 0; i < n; i++) {
    let x = r.x0 + w * (i + 0.5) / n;
    for (const d of DOORS) if (d.room === r.id && Math.abs(x - d.x) < 1.6) x = d.x + Math.sign(x - d.x || 1) * 1.7;   // keep clear of the doorway and its stone
    out.push({ x, y: yF + 1.62, z: r.zb + 0.12, lvl: r.lvl, room: r.id, p: r.kind === 'chapel' ? 1.2 : 1.5 });
  }
  return out;
}

export function buildPrims() {
  const P = [];                                    // { f, b: [x0,y0,z0,x1,y1,z1], floor, kind, lvl }
  let curLvl = -1;
  const add = (f, b, floor = -999, kind = 'room') => P.push({ f, b, floor, kind, lvl: curLvl });
  const nearLvl = (y) => LV.reduce((bi, v, i) => (Math.abs(v - y) < Math.abs(LV[bi] - y) ? i : bi), 1);
  for (const r of ROOMS) {
    const yF = floorOf(r);
    curLvl = r.lvl;
    if (r.kind === 'chapel') {
      const cx = (r.x0 + r.x1) / 2;
      add(chamber(r.x0, r.x1, yF, r.h, r.zb + 3, ZF, r.arch), [r.x0, yF, r.zb + 3, r.x1, yF + r.h, ZF], yF);       // the transept along the cut
      add(chamber(cx - 2.3, cx + 2.3, yF, r.h + 0.4, r.zb - 3.5, ZF, 1.0), [cx - 2.3, yF, r.zb - 3.5, cx + 2.3, yF + r.h + 0.4, ZF], yF);  // the nave, deep
      const dome = (x, y, z) => Math.max(Math.sqrt((x - cx) ** 2 + (y - (yF + r.h - 0.6)) ** 2 + (z - (r.zb + 0.4)) ** 2) - 2.6, yF + 1.0 - y);
      add(dome, [cx - 2.7, yF, r.zb - 2.3, cx + 2.7, yF + r.h + 2.1, r.zb + 3.1], yF);
      continue;
    }
    let f = chamber(r.x0, r.x1, yF, r.h, r.zb, ZF, r.arch, r.kind === 'school' ? 0.25 : 0.3);
    if (r.pillars) {
      // rock left standing as pillars (flared at the top and the foot), two rows
      const cols = []; for (let x = r.x0 + 2.6; x < r.x1 - 1.5; x += 3.4) for (const z of [-3.4, -7.6]) cols.push([x, z]);
      const base = f;
      f = (x, y, z) => {
        let d = base(x, y, z);
        const v = (y - yF) / r.h, rad = 0.36 + 0.3 * Math.max(0, v - 0.72) ** 2 * 6 + 0.18 * Math.max(0, 0.12 - v) * 8;
        for (const [px, pz] of cols) d = Math.max(d, rad - Math.sqrt((x - px) ** 2 + (z - pz) ** 2));
        return d;
      };
    }
    add(f, [r.x0, yF, r.zb, r.x1, yF + r.h, ZF], yF);
    // lamp niches
    for (const l of lampsOf(r)) add(box3(l.x - 0.24, l.y - 0.12, r.zb - 0.32, l.x + 0.24, l.y + 0.42, r.zb + 0.2, 0.1), [l.x - 0.3, l.y - 0.2, r.zb - 0.4, l.x + 0.3, l.y + 0.5, r.zb + 0.3], l.y - 0.12, 'niche');
    // the stable's mangers: a row of troughs cut into the back wall
    if (r.kind === 'stable') for (let x = r.x0 + 1.2; x < r.x1 - 1.0; x += 1.6)
      add(box3(x - 0.6, yF + 0.55, r.zb - 0.45, x + 0.6, yF + 1.05, r.zb + 0.2, 0.12), [x - 0.7, yF + 0.5, r.zb - 0.5, x + 0.7, yF + 1.1, r.zb + 0.3], yF + 0.55, 'niche');
    // storage niches in the jar rooms and the cellar
    if (r.kind === 'jars' || r.kind === 'cellar' || r.kind === 'press') for (let x = r.x0 + 0.9; x < r.x1 - 0.6; x += 1.5)
      add(box3(x - 0.45, yF + 0.9, r.zb - 0.5, x + 0.45, yF + 1.7, r.zb + 0.2, 0.15), [x - 0.5, yF + 0.85, r.zb - 0.55, x + 0.5, yF + 1.75, r.zb + 0.3], yF + 0.9, 'niche');
  }
  for (const t of TUNNELS) {
    const xs = [t.a[0], t.b[0]], ys = [t.a[1], t.b[1]], zs = [t.a[2], t.b[2]];
    curLvl = t.id.startsWith('man') ? 0 : t.id === 'cellarStairs' ? 0 : Math.max(...ys) > -1 ? 1 : nearLvl(Math.min(...ys));
    add(tunnel(t.a, t.b, t.w, t.h), [Math.min(...xs) - t.w, Math.min(...ys), Math.min(...zs) - t.w, Math.max(...xs) + t.w, Math.max(...ys) + t.h, Math.max(...zs) + t.w],
      Math.min(...ys), 'tunnel');
  }
  curLvl = -1;
  for (const s of SHAFTS) add(shaft(s.x, s.z, s.y0, s.y1, s.r), [s.x - s.r, s.y1, s.z - s.r, s.x + s.r, s.y0, s.z + s.r], -999, 'shaft');
  // doorways behind the rolling stones: into the back wall, then a turn (so a torch behind shows round the corner)
  for (const d of DOORS) {
    const r = roomById[d.room], yF = floorOf(r);
    curLvl = r.lvl;
    const a = [d.x, yF, r.zb + 0.4], b = [d.x, yF, r.zb - 1.9], c = [d.x - d.side * 3.2, yF - 0.6, r.zb - 2.2];
    add(tunnel(a, b, DOOR_W, DOOR_H), [d.x - 1, yF, r.zb - 2.6, d.x + 1, yF + 2, r.zb + 0.6], yF, 'door');
    add(tunnel(b, c, DOOR_W, DOOR_H), [Math.min(b[0], c[0]) - 1, yF - 0.7, r.zb - 3.2, Math.max(b[0], c[0]) + 1, yF + 2, r.zb - 1.2], yF - 0.6, 'door');
    // the groove the stone rolls in: a recess along the back wall and a slot in the floor
    const x0 = Math.min(d.x, restX(d)) - DOOR_R - 0.12, x1 = Math.max(d.x, restX(d)) + DOOR_R + 0.12;
    add(box3(x0, yF - 0.16, r.zb - 0.3, x1, yF + 2 * DOOR_R + 0.08, r.zb + 0.05, 0.06), [x0, yF - 0.2, r.zb - 0.35, x1, yF + 2 * DOOR_R + 0.1, r.zb + 0.1], yF - 0.16, 'niche');
  }
  // the oven pit in the kitchen floor (a round hole the clay tandir sits in) is part of the prop, not the rock
  return P;
}
export const restX = (d) => d.x + d.side * (DOOR_W / 2 + DOOR_R + 0.2);
export const doorZ = (d) => roomById[d.room].zb - 0.3 + DOOR_T / 2 + 0.03;

// ---------------------------------------------------------------- the field
export const BOX = { o: [-35.0, -86.2, -14.2], e: [34.6, 1.4, 1.75] };
const H = 0.16;

export function makeField(prims) {
  // acceleration grid: 2 m cells, each listing the primitives whose bounds (+1 m) touch it
  const AC = 2.0, ao = BOX.o, an = [0, 1, 2].map((i) => Math.ceil((BOX.e[i] - BOX.o[i]) / AC));
  const cells = new Array(an[0] * an[1] * an[2]);
  for (let pi = 0; pi < prims.length; pi++) {
    const b = prims[pi].b, m = 1.0;
    const i0 = Math.max(0, Math.floor((b[0] - m - ao[0]) / AC)), i1 = Math.min(an[0] - 1, Math.floor((b[3] + m - ao[0]) / AC));
    const j0 = Math.max(0, Math.floor((b[1] - m - ao[1]) / AC)), j1 = Math.min(an[1] - 1, Math.floor((b[4] + m - ao[1]) / AC));
    const k0 = Math.max(0, Math.floor((b[2] - m - ao[2]) / AC)), k1 = Math.min(an[2] - 1, Math.floor((b[5] + m - ao[2]) / AC));
    for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = i + an[0] * (j + an[1] * k); (cells[c] || (cells[c] = [])).push(pi);
    }
  }
  const fns = prims.map((p) => p.f), floors = prims.map((p) => p.floor), lvls = prims.map((p) => p.lvl);
  function raw(x, y, z) {
    const i = Math.floor((x - ao[0]) / AC), j = Math.floor((y - ao[1]) / AC), k = Math.floor((z - ao[2]) / AC);
    if (i < 0 || j < 0 || k < 0 || i >= an[0] || j >= an[1] || k >= an[2]) return [1.2, -999, -1];
    const L = cells[i + an[0] * (j + an[1] * k)];
    if (!L) return [1.2, -999, -1];
    let d = 1.2, fl = -999, lv = -1;
    for (let n = 0; n < L.length; n++) { const v = fns[L[n]](x, y, z); if (v < d) { d = v; fl = floors[L[n]]; lv = lvls[L[n]]; } }
    return [d, fl, lv];
  }
  // the floor of the nearest room or tunnel (shafts belong to no floor)
  function lvlNear(x, y, z) {
    const i = Math.floor((x - ao[0]) / AC), j = Math.floor((y - ao[1]) / AC), k = Math.floor((z - ao[2]) / AC);
    if (i < 0 || j < 0 || k < 0 || i >= an[0] || j >= an[1] || k >= an[2]) return -1;
    const L = cells[i + an[0] * (j + an[1] * k)];
    if (!L) return -1;
    let d = 99, lv = -1;
    for (let n = 0; n < L.length; n++) { if (lvls[L[n]] < 0) continue; const v = fns[L[n]](x, y, z); if (v < d) { d = v; lv = lvls[L[n]]; } }
    return d < 1.5 ? lv : -1;
  }
  // hand-cut roughness: broad lumps and pick facets, gentler near the floor (people stand on it) and inside niches
  function f(x, y, z) {
    const [d, fl] = raw(x, y, z);
    if (d > 0.6 || d < -0.6) return d;
    const wf = fl > -900 ? Math.min(1, Math.max(0, (y - fl - 0.06) / 0.5)) : 1;
    const n = (vn3(x * 0.9, y * 0.9, z * 0.9) - 0.5) * 0.2 + (vn3(x * 2.7 + 7, y * 2.7, z * 2.7) - 0.5) * 0.07;
    return d + n * (0.25 + 0.75 * wf);
  }
  return { f, raw, lvlNear };
}

// ---------------------------------------------------------------- surface nets (dense, one pass) + chunking
function nets(fn) {
  const o = BOX.o, nx = Math.ceil((BOX.e[0] - o[0]) / H) + 1, ny = Math.ceil((BOX.e[1] - o[1]) / H) + 1, nz = Math.ceil((BOX.e[2] - o[2]) / H) + 1;
  const field = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) { const z = o[2] + k * H; for (let j = 0; j < ny; j++) { const y = o[1] + j * H, base = nx * (j + ny * k); for (let i = 0; i < nx; i++) field[base + i] = fn(o[0] + i * H, y, z); } }
  const cellIndex = new Int32Array(nx * ny * nz).fill(-1);
  const pos = []; let nv = 0;
  const CO = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const ED = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const off = CO.map((c) => c[0] + nx * (c[1] + ny * c[2]));
  const cv = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) {
    const row = nx * (j + ny * k);
    for (let i = 0; i < nx - 1; i++) {
      const b0 = row + i;
      let mask = 0;
      for (let c = 0; c < 8; c++) { const v = field[b0 + off[c]]; cv[c] = v; if (v < 0) mask |= 1 << c; }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, cnt = 0;
      for (const [a, b] of ED) {
        const va = cv[a], vb = cv[b];
        if ((va < 0) === (vb < 0)) continue;
        const tt = va / (va - vb);
        sx += CO[a][0] + (CO[b][0] - CO[a][0]) * tt; sy += CO[a][1] + (CO[b][1] - CO[a][1]) * tt; sz += CO[a][2] + (CO[b][2] - CO[a][2]) * tt; cnt++;
      }
      pos.push(o[0] + (i + sx / cnt) * H, o[1] + (j + sy / cnt) * H, o[2] + (k + sz / cnt) * H);
      cellIndex[b0] = nv++;
    }
  }
  const idx = [];
  const C = (i, j, k) => cellIndex[i + nx * (j + ny * k)];
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const c0 = i + nx * (j + ny * k), v0 = field[c0] < 0;
    if ((field[c0 + 1] < 0) !== v0) quad(C(i, j - 1, k - 1), C(i, j, k - 1), C(i, j, k), C(i, j - 1, k), !v0);
    if ((field[c0 + nx] < 0) !== v0) quad(C(i - 1, j, k - 1), C(i - 1, j, k), C(i, j, k), C(i, j, k - 1), !v0);
    if ((field[c0 + nx * ny] < 0) !== v0) quad(C(i - 1, j - 1, k), C(i, j - 1, k), C(i, j, k), C(i - 1, j, k), !v0);
  }
  return { pos: new Float32Array(pos), idx, nv, field, dims: [nx, ny, nz] };
}

// trilinear sample of the dense field
function sampler(field, dims) {
  const [nx, ny, nz] = dims, o = BOX.o;
  return (x, y, z) => {
    let fx = (x - o[0]) / H, fy = (y - o[1]) / H, fz = (z - o[2]) / H;
    if (fx < 0 || fy < 0 || fz < 0 || fx >= nx - 1 || fy >= ny - 1 || fz >= nz - 1) return 1.2;
    const i = fx | 0, j = fy | 0, k = fz | 0; fx -= i; fy -= j; fz -= k;
    const b = i + nx * (j + ny * k), sy = nx, sz = nx * ny;
    const a0 = field[b] + (field[b + 1] - field[b]) * fx, a1 = field[b + sy] + (field[b + sy + 1] - field[b + sy]) * fx;
    const a2 = field[b + sz] + (field[b + sz + 1] - field[b + sz]) * fx, a3 = field[b + sz + sy] + (field[b + sz + sy + 1] - field[b + sz + sy]) * fx;
    const c0 = a0 + (a1 - a0) * fy, c1 = a2 + (a3 - a2) * fy;
    return c0 + (c1 - c0) * fz;
  };
}

// ---------------------------------------------------------------- baking
// Lamps of every floor; the oven fire; daylight from the shaft mouths and the entrance.
const nearLvlOf = (y) => LV.reduce((bi, v, i) => (Math.abs(v - y) < Math.abs(LV[bi] - y) ? i : bi), 1);
export function allLamps() {
  const L = [];
  for (const r of ROOMS) for (const l of lampsOf(r)) L.push(l);
  // lamps on the stair spine and at the corridor ends
  for (const t of TUNNELS) {
    if (!/^s\d|^c\d|^st/.test(t.id)) continue;
    const lvl = LV.reduce((bi, y, i) => (Math.abs(y - t.b[1]) < Math.abs(LV[bi] - t.b[1]) ? i : bi), 1);
    if (/^s\d/.test(t.id)) L.push({ x: t.b[0] + (t.a[0] < t.b[0] ? -0.9 : 0.9), y: t.b[1] + 1.55, z: t.b[2] - t.w / 2 + 0.1, lvl, room: t.id, p: 0.8 });
    // corridors: a lamp every 6 m or so; stairs: one half way down
    const len = Math.hypot(t.b[0] - t.a[0], t.b[1] - t.a[1]);
    const n = /^st|^s\d/.test(t.id) ? 1 : Math.floor(len / 6);
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) / n, x = t.a[0] + (t.b[0] - t.a[0]) * u, y = t.a[1] + (t.b[1] - t.a[1]) * u;
      L.push({ x, y: y + 1.5, z: t.a[2] - t.w / 2 + 0.08, lvl: t.id.startsWith('st') || t.id.startsWith('s') ? nearLvlOf(y) : lvl, room: t.id, p: 0.55 });
    }
  }
  return L;
}
export const FIRE = { x: OVEN.x, y: LV[2] + 0.55, z: OVEN.z, p: 6.0 };
export function skySources() {
  const S = [];
  for (const s of SHAFTS) for (let k = 0; k < 3; k++) S.push({ x: s.x + (k - 1) * s.r * 0.5, y: -0.4, z: s.z, p: 1.6 * s.r * s.r, dir: 1 });
  for (let k = 0; k < 4; k++) S.push({ x: -31 + k * 0.5, y: 0.6, z: -0.8, p: 0.9, dir: 0 });
  return S;
}

export function bake(pos, nrm, samp, lamps, { dirty = true } = {}) {
  const n = pos.length / 3;
  const aL = new Float32Array(n * 4), aD = new Float32Array(n * 4), aE = new Float32Array(n * 4);
  const sky = skySources();
  // soft shadow along the segment p -> q through the field (negative = air): 1 visible .. 0 blocked
  function vis(px, py, pz, qx, qy, qz, k = 6) {
    const dx = qx - px, dy = qy - py, dz = qz - pz, L = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (L < 0.05) return 1;
    const ux = dx / L, uy = dy / L, uz = dz / L;
    let res = 1, t = 0.12;
    while (t < L - 0.15) {
      const d = -samp(px + ux * t, py + uy * t, pz + uz * t);       // distance to rock (positive in the air)
      if (d < 0.005) return 0;
      res = Math.min(res, k * d / t);
      t += Math.max(0.09, Math.min(d * 0.8, 0.5));
    }
    return Math.max(0, Math.min(1, res));
  }
  for (let v = 0; v < n; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const nx = nrm[v * 3], ny = nrm[v * 3 + 1], nz = nrm[v * 3 + 2];
    const px = x + nx * 0.06, py = y + ny * 0.06, pz = z + nz * 0.06;
    // per-floor lamp light: keep the two strongest floors
    const byLvl = new Float32Array(9); let lx = 0, ly = 0, lz = 0;
    for (const l of lamps) {
      const dx = l.x - x, dy = l.y - y, dz = l.z - z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 110) continue;
      const d = Math.sqrt(d2), ndl = (dx * nx + dy * ny + dz * nz) / d;
      const wrap = Math.max(0, (ndl + 0.35) / 1.35);
      if (wrap <= 0) continue;
      const s = vis(px, py, pz, l.x, l.y, l.z);
      if (s <= 0) continue;
      const win = Math.max(0, 1 - d2 / 110) ** 2;
      const I = l.p * wrap * s * win / (d2 + 0.35);
      byLvl[l.lvl] += I; lx += dx / d * I; ly += dy / d * I; lz += dz / d * I;
    }
    let a = 0, b = -1;
    for (let i = 0; i < 9; i++) if (byLvl[i] > byLvl[a]) a = i;
    for (let i = 0; i < 9; i++) if (i !== a && (b < 0 || byLvl[i] > byLvl[b])) b = i;
    aL[v * 4] = byLvl[a]; aL[v * 4 + 1] = a; aL[v * 4 + 2] = byLvl[b]; aL[v * 4 + 3] = b;
    const ll = Math.sqrt(lx * lx + ly * ly + lz * lz) || 1;
    aD[v * 4] = lx / ll; aD[v * 4 + 1] = ly / ll; aD[v * 4 + 2] = lz / ll;
    // ambient occlusion: how open the air is along the normal
    let occ = 0;
    for (const [s, w] of [[0.12, 0.35], [0.3, 0.3], [0.6, 0.22], [1.1, 0.13]]) occ += w * Math.max(0, Math.min(1, -samp(x + nx * s, y + ny * s, z + nz * s) / s));
    aD[v * 4 + 3] = Math.max(0, Math.min(1, occ * 1.15));
    // the oven fire
    {
      const dx = FIRE.x - x, dy = FIRE.y - y, dz = FIRE.z - z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < 90) {
        const d = Math.sqrt(d2), ndl = Math.max(0, ((dx * nx + dy * ny + dz * nz) / d + 0.3) / 1.3);
        if (ndl > 0) aE[v * 4] = FIRE.p * ndl * vis(px, py, pz, FIRE.x, FIRE.y, FIRE.z) * Math.max(0, 1 - d2 / 90) ** 2 / (d2 + 0.4);
      }
    }
    // daylight from the shaft mouths and the entrance (falls off down the shafts)
    let sk = 0;
    for (const s of sky) {
      const dx = s.x - x, dy = s.y - y, dz = s.z - z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > 900) continue;
      const d = Math.sqrt(d2), ndl = Math.max(0, (dx * nx + dy * ny + dz * nz) / d);
      if (ndl <= 0) continue;
      const vv = vis(px, py, pz, s.x, s.y - 0.05, s.z, 3);
      if (vv > 0) sk += s.p * ndl * vv * (s.dir ? Math.max(0.15, dy / d) : 1) / (d2 * (s.dir ? 0.45 : 0.25) + 0.5);
    }
    aE[v * 4 + 1] = sk;
    // soot: over the oven (the shaft drew the smoke, the ceiling round it is black) and a streak above every lamp
    let soot = 0;
    { const dx = x - OVEN.x, dz = z - OVEN.z, up = y - LV[2]; soot += Math.exp(-(dx * dx + dz * dz) / 7) * Math.max(0, Math.min(1, (up - 1.2) / 1.4)); }
    if (dirty) for (const l of lamps) {
      const dx = x - l.x, dy = y - l.y, dz = z - l.z;
      if (dy < 0.05 || dy > 1.4 || Math.abs(dx) > 0.6 || Math.abs(dz) > 0.6) continue;
      soot += Math.exp(-(dx * dx) / (0.02 + 0.05 * dy)) * Math.exp(-dz * dz / 0.08) * (1 - dy / 1.4) * 0.9;
    }
    aE[v * 4 + 2] = Math.min(1, soot);
    aE[v * 4 + 3] = Math.max(0, Math.min(1, (WATER_Y + 3 - y) / 3));      // damp near the water
  }
  return { aL, aD, aE };
}

// ---------------------------------------------------------------- shaders
export const ROCK_GLSL = `
  ${NOISE}
  uniform float uLvl[9]; uniform float uTime, uFire, uSky, uFill, uCutZ, uXray, uDust, uDeep;
  uniform vec3 uLampCol, uFireCol, uSkyCol, uFillCol;
  uniform vec4 uDL[4]; uniform vec3 uDLc[4]; uniform int uDLn;
  uniform highp sampler3D uField; uniform vec3 uFO, uFS;
  float fieldAt(vec3 p){ vec3 u = (p - uFO) / uFS; if (any(lessThan(u, vec3(0.))) || any(greaterThan(u, vec3(1.)))) return 1.; return texture(uField, u).r; }
  float softVis(vec3 p, vec3 q){
    vec3 d = q - p; float L = length(d); d /= L; float res = 1., t = 0.15;
    for (int i = 0; i < 28; i++) { if (t > L - 0.2) break; float h = -fieldAt(p + d * t); if (h < 0.01) return 0.; res = min(res, 7. * h / t); t += clamp(h * 0.8, 0.12, 0.6); }
    return clamp(res, 0., 1.);
  }
  vec3 tuff(vec3 p, out float rough){
    // pale volcanic tuff: cream to pinkish-ochre, layered ash beds, grey and white pumice specks, darker with grime
    float strata = vnoise(vec2(p.y * 1.6 + vnoise(p.xz * 0.15) * 2.5, 0.5)) ;
    float big = vnoise3(p * 0.35), mid = vnoise3(p * 1.7 + 3.1), fine = vnoise3(p * 9.0);
    vec3 c = mix(vec3(0.70, 0.58, 0.44), vec3(0.78, 0.66, 0.52), big);
    c = mix(c, vec3(0.74, 0.55, 0.44), smoothstep(0.55, 0.85, strata) * 0.6);
    c = mix(c, vec3(0.60, 0.53, 0.45), smoothstep(0.35, 0.1, strata) * 0.5);
    c *= 0.88 + 0.16 * mid + 0.08 * (fine - 0.5);
    float sp = vnoise3(p * 23.);
    c = mix(c, vec3(0.92, 0.9, 0.84), smoothstep(0.86, 0.93, sp) * 0.7);
    c = mix(c, vec3(0.34, 0.31, 0.29), smoothstep(0.1, 0.04, sp) * 0.6);
    rough = 0.85;
    return c;
  }
  // chisel relief: scalloped dents left by the picks (12-18 cm), grooves along a direction that changes patch to patch,
  // and a fine grain; turned into a normal with screen-space derivatives (crisp up close, faded out with distance)
  float rockH(vec3 p, vec3 n){
    vec3 an = abs(n); vec2 uv = an.x > an.y && an.x > an.z ? p.zy : an.y > an.z ? p.xz : p.xy;
    vec2 g = uv * 6.2 + vnoise(uv * 0.7) * 1.3; vec2 ig = floor(g), fg = fract(g); float md = 8.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)); vec2 r = o + vec2(h21(ig + o), h21(ig + o + 7.3)) * 0.8 + 0.1 - fg; md = min(md, dot(r, r)); }
    float scal = sqrt(md);
    vec2 cell = floor(uv * 1.3); float a = h21(cell) * 3.14159 * 0.7 + 0.6; vec2 dir = vec2(cos(a), sin(a));
    float gr = sin(dot(uv, dir) * 26. + vnoise(uv * 3.) * 3.) * smoothstep(0.25, 0.6, vnoise(uv * 0.9 + 2.));
    return scal * 0.55 + gr * 0.12 + vnoise3(p * 14.) * 0.22 + vnoise3(p * 41.) * 0.08;
  }
  vec3 bumpN(vec3 N, vec3 p, float h, float k){
    vec3 dpdx = dFdx(p), dpdy = dFdy(p);
    float dhdx = dFdx(h), dhdy = dFdy(h);
    vec3 r1 = cross(dpdy, N), r2 = cross(N, dpdx);
    float det = dot(dpdx, r1);
    vec3 grad = sign(det) * (dhdx * r1 + dhdy * r2);
    return normalize(abs(det) * N - k * grad);
  }
  float flick(vec3 p, float t){ return 1. + 0.07 * sin(t * 11.3 + p.x * 1.7 + p.y * 0.6) + 0.05 * sin(t * 23.7 + p.x * 4.1 - p.z) + 0.03 * sin(t * 37.1 + p.y * 3.3); }
`;

export function rockMaterial(fieldTex) {
  const U = {
    uLvl: { value: new Array(9).fill(1) }, uTime: { value: 0 }, uFire: { value: 1 }, uSky: { value: 1 }, uFill: { value: 1 },
    uCutZ: { value: 0 }, uXray: { value: 0 }, uDust: { value: 0 }, uDeep: { value: 0 },
    uLampCol: { value: new THREE.Color(1.0, 0.56, 0.24).multiplyScalar(1.35) }, uFireCol: { value: new THREE.Color(1.0, 0.42, 0.12) },
    uSkyCol: { value: new THREE.Color(0.72, 0.8, 0.95).multiplyScalar(0.9) }, uFillCol: { value: new THREE.Color(0.05, 0.062, 0.085) },
    uDL: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -500, 0, 1)) }, uDLc: { value: [0, 1, 2, 3].map(() => new THREE.Color(0, 0, 0)) }, uDLn: { value: 0 },
    uField: { value: fieldTex.tex }, uFO: { value: new THREE.Vector3(...fieldTex.o) }, uFS: { value: new THREE.Vector3(...fieldTex.s) },
  };
  const mat = makeRockLike(U, false);
  return { mat, U, prop: () => makeRockLike(U, true) };
}

/** The rock shader, or (prop = true) the same baked lighting on static props with their own vertex colours (aCol). */
function makeRockLike(U, prop) {
  return new THREE.ShaderMaterial({
    uniforms: U, side: prop ? THREE.FrontSide : THREE.DoubleSide, defines: prop ? { PROP: 1 } : {},
    vertexShader: `
      attribute vec4 aL; attribute vec4 aD; attribute vec4 aE;
      #ifdef PROP
      attribute vec3 aCol; varying vec3 vC;
      #endif
      varying vec4 vL; varying vec4 vD; varying vec4 vE; varying vec3 vW; varying vec3 vN;
      void main(){
        vL = aL; vD = aD; vE = aE;
        #ifdef PROP
        vC = aCol;
        #endif
        vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: `
      ${ROCK_GLSL}
      varying vec4 vL; varying vec4 vD; varying vec4 vE; varying vec3 vW; varying vec3 vN;
      #ifdef PROP
      varying vec3 vC;
      #endif
      void main(){
        if (vW.z > uCutZ) discard;
        #ifdef PROP
        vec3 n = normalize(vN);
        float rough; float isT = abs(vC.r - 0.7) < 0.004 && abs(vC.g - 0.7) < 0.004 ? 1. : 0.;
        vec3 alb = isT > 0.5 ? tuff(vW, rough) : vC * (0.88 + 0.2 * vnoise3(vW * 11.));
        if (isT > 0.5 && n.z > 0.85 && vW.z > -0.06) { float r0; gl_FragColor = vec4(tuff(vW, r0) * vec3(0.05, 0.045, 0.043) * uFill * 1.3, 1.); return; }   // cut through, like the face
        #else
        if (vW.y > 0.03) discard;                                                             // the ground is the village's
        if (gl_FrontFacing) { float r0; gl_FragColor = vec4(tuff(vW, r0) * vec3(0.045, 0.04, 0.038) * uFill, 1.); return; }   // seen from inside the rock: like the cut
        vec3 n = normalize(vN);
        float rough; vec3 alb = tuff(vW, rough);
        #endif
        // floors: trodden darker and dustier; lower walls rubbed darker by people and animals
        float floorK = smoothstep(0.6, 0.9, n.y);
        alb = mix(alb, alb * vec3(0.78, 0.74, 0.7), floorK);
        alb *= mix(1., 0.86, smoothstep(0.2, -0.6, n.y) * 0.4);
        alb = mix(alb, vec3(0.05, 0.04, 0.035), vE.z * 0.92);                 // soot
        alb = mix(alb, alb * vec3(0.55, 0.6, 0.62), vE.w);                     // damp near the water
        float pix = length(fwidth(vW));
        float hk = 0.05 * (1. - floorK * 0.6) * smoothstep(0.06, 0.012, pix);
        #ifdef PROP
        hk *= isT;
        #endif
        vec3 nb = n + (vec3(vnoise3(vW * 4.1), vnoise3(vW * 4.1 + 9.), vnoise3(vW * 4.1 + 17.)) - .5) * 0.22;
        float rh = rockH(vW, n);
        nb = bumpN(normalize(nb), vW, rh * hk, 1.);
        alb *= 0.92 + 0.16 * smoothstep(0.1, 0.6, rh) * smoothstep(0.08, 0.02, pix);
        float ao = vD.w;
        // baked lamps, split by floor, re-shaded with the bumped normal along the dominant light direction
        vec3 ld = vD.xyz;
        float bump = clamp((dot(nb, ld) + 0.35) / max(dot(n, ld) + 0.35, 0.15), 0.25, 1.9);
        int la = int(vL.y + 0.5), lb = int(vL.w + 0.5);
        float lamp = vL.x * uLvl[la] + vL.z * uLvl[lb];
        lamp = lamp / (1. + 0.28 * lamp);
        vec3 L = uLampCol * lamp * bump * flick(vW, uTime);
        float fireK = 1.;
        #ifdef PROP
        fireK = 0.4;
        #endif
        L += uFireCol * vE.x * uFire * fireK * (1. + 0.18 * sin(uTime * 9.1 + vW.y) + 0.1 * sin(uTime * 17.3)) * bump;
        L += uSkyCol * vE.y * uSky;
        // moving lights (lantern, torches) with soft shadows from the 3D field
        for (int i = 0; i < 4; i++) {
          if (i >= uDLn) break;
          vec3 d = uDL[i].xyz - vW; float d2 = dot(d, d), R = uDL[i].w;
          if (d2 > R * R) continue;
          float dl = sqrt(d2); vec3 l = d / dl;
          float ndl = max(0., dot(nb, l) * 0.85 + 0.15);
          if (ndl <= 0.) continue;
          float s = softVis(vW + n * 0.1, uDL[i].xyz);
          float win = pow(max(1. - d2 / (R * R), 0.), 2.);
          float I = win / (d2 + 0.25); I = I / (1. + 0.45 * I);
          L += uDLc[i] * ndl * s * I;
        }
        // a cool fill so the darkness keeps its shape
        L += uFillCol * uFill * (0.55 + 0.45 * max(nb.z, 0.)) * (0.6 + 0.4 * ao);
        vec3 col = alb * L * (0.25 + 0.75 * ao);
        // a little sheen where rubbed smooth (lamp light only)
        col += uLampCol * lamp * 0.04 * pow(max(dot(nb, normalize(ld + normalize(cameraPosition - vW))), 0.), 12.) * (1. - vE.z);
        // dust hanging in the air (the 1963 break-in), deeper floors a touch colder
        col = mix(col, col * vec3(0.85, 0.9, 1.05), uDeep * smoothstep(-20., -80., vW.y));
        gl_FragColor = vec4(col, 1.);
      }`,
  });
}

// the cut face: a plane at z = 0 with holes where the field's z = 0 slice is air
export function faceMaterial(secTex, rockU) {
  const U = {
    uSec: { value: secTex.tex }, uSecO: { value: new THREE.Vector2(secTex.o[0], secTex.o[1]) }, uSecS: { value: new THREE.Vector2(secTex.s[0], secTex.s[1]) },
    uLvl: rockU.uLvl, uTime: rockU.uTime, uFill: rockU.uFill, uXray: rockU.uXray,
    uFaceCol: { value: new THREE.Color(0.05, 0.045, 0.043) }, uRimCol: { value: new THREE.Color(1.0, 0.52, 0.24).multiplyScalar(0.9) },
    uGlow: { value: 1 }, uTop: { value: 0 }, uDim: { value: 1 },
    uDL: rockU.uDL, uDLc: rockU.uDLc, uDLn: rockU.uDLn,
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `
      ${NOISE}
      uniform sampler2D uSec; uniform vec2 uSecO, uSecS; uniform float uLvl[9]; uniform float uTime, uFill, uXray, uGlow, uTop, uDim;
      uniform vec3 uFaceCol, uRimCol; uniform vec4 uDL[4]; uniform vec3 uDLc[4]; uniform int uDLn;
      varying vec3 vW;
      void main(){
        if (vW.y > uTop) discard;
        vec2 uv = (vW.xy - uSecO) / uSecS;
        vec4 s = (uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1.) ? texture2D(uSec, uv) : vec4(2., 0., 0., 0.);
        float d = s.r;
        if (d < -0.035) discard;
        // the cut: smooth, banded ash beds, a dark band of topsoil, a slow fade to near black with depth
        float y = vW.y;
        float warp = vnoise(vW.xy * vec2(0.08, 0.3)) * 3. + vnoise(vW.xy * 0.9) * 0.6;
        float bands = vnoise(vec2(y * 0.9 + warp, 1.)) * 0.6 + vnoise(vec2(y * 3.1 + warp * 1.7, 4.)) * 0.4;
        vec3 alb = mix(vec3(0.62, 0.53, 0.42), vec3(0.72, 0.62, 0.5), vnoise(vW.xy * 0.5));
        alb = mix(alb, vec3(0.7, 0.5, 0.38), smoothstep(0.6, 0.9, bands) * 0.7);
        alb = mix(alb, vec3(0.45, 0.41, 0.37), smoothstep(0.3, 0.05, bands) * 0.6);
        float bf = abs(fract(y * 0.55 + warp * 0.12) - 0.5);
        alb *= 1. - 0.28 * smoothstep(0.468, 0.492, bf);
        alb *= (0.82 + 0.18 * vnoise(vW.xy * 7.)) * (0.9 + 0.1 * vnoise(vW.xy * 46.));
        float sp = vnoise(vW.xy * 31.); alb = mix(alb, vec3(0.9, 0.88, 0.82), smoothstep(0.9, 0.96, sp) * 0.5);
        alb = mix(vec3(0.24, 0.18, 0.13), alb, smoothstep(-0.25, -0.9, y + 0.15 * vnoise(vW.xx * 0.7)));
        vec3 col = alb * uFaceCol * uFill * uDim * (1. - 0.35 * smoothstep(-10., -85., y));
        // light spilling out of lit rooms onto the cut around them (and a thin dark lip right at the edge)
        float on = uLvl[int(s.g + 0.5)];
        float rim = exp(-max(d, 0.) * 7.0) * on * uGlow * (0.85 + 0.15 * sin(uTime * 9. + vW.x));
        col += alb * uRimCol * rim * 0.3;
        col *= mix(0.35, 1., smoothstep(-0.03, 0.05, d));
        // moving lights also light the cut near them
        for (int i = 0; i < 4; i++) { if (i >= uDLn) break; vec3 dd = uDL[i].xyz - vW; float d2 = dot(dd, dd), R = uDL[i].w; if (d2 > R * R) continue;
          col += alb * uDLc[i] * max(dd.z / sqrt(d2), 0.) * 0.6 * pow(max(1. - d2 / (R * R), 0.), 2.) / (d2 + 0.3); }
        gl_FragColor = vec4(col * (1. - uXray * 0.75), 1.);
      }`,
  });
  return { mat, U };
}

// ---------------------------------------------------------------- build everything
export function buildCity({ extraGeo = [] } = {}) {
  const t0 = performance.now();
  const prims = buildPrims();
  const F = makeField(prims);
  const N = nets(F.f);
  const samp = sampler(N.field, N.dims);
  // normals: from the field, pointing into the air
  const nv = N.nv, pos = N.pos, nrm = new Float32Array(nv * 3), e = H * 0.5;
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
    const gx = F.f(x + e, y, z) - F.f(x - e, y, z), gy = F.f(x, y + e, z) - F.f(x, y - e, z), gz = F.f(x, y, z + e) - F.f(x, y, z - e);
    const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    nrm[v * 3] = -gx / l; nrm[v * 3 + 1] = -gy / l; nrm[v * 3 + 2] = -gz / l;
  }
  const t1 = performance.now();
  const lamps = allLamps();
  const B = bake(pos, nrm, samp, lamps);
  const t2 = performance.now();
  // chunk into 8 m blocks (culling) by triangle centroid
  const CH = 8, chunks = new Map();
  for (let i = 0; i < N.idx.length; i += 3) {
    const a = N.idx[i], b = N.idx[i + 1], c = N.idx[i + 2];
    const cx = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3, cy = (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3, cz = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3;
    if (cz > 0.6) continue;                                   // in front of the cut: never seen
    const key = Math.floor(cx / CH) + ',' + Math.floor(cy / CH);
    (chunks.get(key) || chunks.set(key, []).get(key)).push(a, b, c);
  }
  const fieldTex = makeFieldTexture(N.field, N.dims);
  const secTex = makeSectionTexture(F.f, F);
  const rock = rockMaterial(fieldTex);
  const group = new THREE.Group(); group.name = 'city';
  const meshes = [];
  for (const [, tri] of chunks) {
    const map = new Map(), P = [], Nn = [], L4 = [], D4 = [], E4 = [], I = [];
    for (const v of tri) {
      let j = map.get(v);
      if (j === undefined) {
        j = map.size; map.set(v, j);
        P.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); Nn.push(nrm[v * 3], nrm[v * 3 + 1], nrm[v * 3 + 2]);
        for (let q = 0; q < 4; q++) { L4.push(B.aL[v * 4 + q]); D4.push(B.aD[v * 4 + q]); E4.push(B.aE[v * 4 + q]); }
      }
      I.push(j);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3));
    g.setAttribute('aL', new THREE.Float32BufferAttribute(L4, 4));
    g.setAttribute('aD', new THREE.Float32BufferAttribute(D4, 4));
    g.setAttribute('aE', new THREE.Float32BufferAttribute(E4, 4));
    g.setIndex(I); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, rock.mat); m.name = 'rock'; group.add(m); meshes.push(m);
  }
  const face = faceMaterial(secTex, rock.U);
  const faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(1400, 260), face.mat);
  faceMesh.position.set(0, -130, 0); faceMesh.name = 'face'; group.add(faceMesh);
  const t3 = performance.now();
  console.log(`city: ${prims.length} prims, ${nv} verts, ${N.idx.length / 3} tris, ${chunks.size} chunks, ${lamps.length} lamps; mesh ${(t1 - t0).toFixed(0)} ms, bake ${(t2 - t1).toFixed(0)} ms, rest ${(t3 - t2).toFixed(0)} ms`);
  return { group, rock, face, faceMesh, lamps, samp, field: F, meshes, bakeGeo: (geo, opts) => bakeGeometry(geo, samp, lamps, opts) };
}

/** Give any static geometry (steps, the oven, troughs) the same baked light attributes as the rock. */
function bakeGeometry(geo, samp, lamps, opts = {}) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  const B = bake(g.attributes.position.array, g.attributes.normal.array, samp, lamps, { dirty: opts.dirty ?? false });
  g.setAttribute('aL', new THREE.BufferAttribute(B.aL, 4));
  g.setAttribute('aD', new THREE.BufferAttribute(B.aD, 4));
  g.setAttribute('aE', new THREE.BufferAttribute(B.aE, 4));
  return g;
}

function makeFieldTexture(field, dims) {
  // every 2nd sample (32 cm) as half floats, clamped to +-2 m
  const [nx, ny, nz] = dims, s = 2;
  const mx = Math.floor((nx - 1) / s) + 1, my = Math.floor((ny - 1) / s) + 1, mz = Math.floor((nz - 1) / s) + 1;
  const data = new Uint16Array(mx * my * mz);
  for (let k = 0; k < mz; k++) for (let j = 0; j < my; j++) for (let i = 0; i < mx; i++) {
    const v = field[i * s + nx * (j * s + ny * k * s)];
    data[i + mx * (j + my * k)] = THREE.DataUtils.toHalfFloat(Math.max(-2, Math.min(2, v)));
  }
  const tex = new THREE.Data3DTexture(data, mx, my, mz);
  tex.format = THREE.RedFormat; tex.type = THREE.HalfFloatType;
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const span = [(mx - 1) * s * H, (my - 1) * s * H, (mz - 1) * s * H];
  // texel centres: u = (p - o) / span maps sample 0 to u = 0.5/m ... adjust origin and size so samples land on texel centres
  const o = BOX.o.map((v, i) => v - 0.5 * s * H), sz = [mx * s * H, my * s * H, mz * s * H];
  return { tex, o, s: sz, span };
}

function makeSectionTexture(fn, raw) {
  // the z = 0 slice at 5 cm: distance (R) and the floor of the nearest room (G), for the holes and the spill glow
  const R = 0.05, x0 = BOX.o[0], y0 = BOX.o[1], w = Math.ceil((BOX.e[0] - x0) / R), h = Math.ceil((BOX.e[1] - y0) / R);
  const data = new Uint16Array(w * h * 4);
  const LF = [-3.4, ...LV.slice(1)];
  const lvlAt = (y) => { let b = 0; for (let i = 0; i < LF.length; i++) if (Math.abs(y - (LF[i] + 1.2)) < Math.abs(y - (LF[b] + 1.2))) b = i; return b; };
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = x0 + (i + 0.5) * R, y = y0 + (j + 0.5) * R;
    const d = fn(x, y, 0);
    const o = (i + w * j) * 4;
    data[o] = THREE.DataUtils.toHalfFloat(Math.max(-2, Math.min(4, d)));
    const lv = d < 1.0 ? raw.lvlNear(x, y, 0) : -1;
    data[o + 1] = THREE.DataUtils.toHalfFloat(lv >= 0 ? lv : lvlAt(y));
    data[o + 2] = 0; data[o + 3] = THREE.DataUtils.toHalfFloat(1);
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return { tex, o: [x0, y0], s: [w * R, h * R] };
}

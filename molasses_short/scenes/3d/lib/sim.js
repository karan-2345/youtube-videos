// scenes/3d/lib/sim.js -- the molasses wave: a shallow-water simulation (the "virtual pipes" model) over the street
// map in layout.js, run once at setup, deterministically, and kept as snapshots the scene interpolates.
// Pure JS (no three.js), so it also runs in node for testing:  node scenes/3d/lib/simtest.mjs
import { TANK, DOMAIN, BUILDINGS, PIER_Z } from './layout.js';

export const SIM_HZ = 20;          // snapshots per simulated second
export const SIM_T = 18;           // simulated seconds kept

export function simulate({ hz = SIM_HZ, T = SIM_T, log = null } = {}) {
  const { x0, x1, z0, z1, cell: l } = DOMAIN;
  const nx = Math.round((x1 - x0) / l), nz = Math.round((z1 - z0) / l), N = nx * nz;
  const d = new Float32Array(N), b = new Float32Array(N), wall = new Uint8Array(N), owner = new Int16Array(N).fill(-1);
  const fL = new Float32Array(N), fR = new Float32Array(N), fT = new Float32Array(N), fB = new Float32Array(N);
  const X = (i) => x0 + (i + 0.5) * l, Z = (j) => z0 + (j + 0.5) * l;
  // ground: the street is flat; the harbour beyond the pier drops away
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) b[j * nx + i] = Z(j) > PIER_Z ? -1.3 : 0;
  // walls
  const smashers = [];
  BUILDINGS.forEach((B, k) => {
    const cells = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X(i), z = Z(j);
      if (x > B.x0 && x < B.x1 && z > B.z0 && z < B.z1) { wall[j * nx + i] = 1; owner[j * nx + i] = k; cells.push(j * nx + i); }
    }
    if (B.smash) smashers.push({ k, id: B.id, cells, push: 0, hit: -1, gone: -1, B });
  });
  // the tank's contents
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const dx = X(i) - TANK.x, dz = Z(j) - TANK.z;
    if (dx * dx + dz * dz < TANK.r * TANK.r) d[j * nx + i] = TANK.fill;
  }
  // a deterministic generator for droplets and debris
  let seed = 12345;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const drops = [];        // [t0, x, y, z, vx, vy, vz, r]
  const debris = [];       // { kind, t0, x, z, yaw, w, spin, path: Float32Array(nSnap*3) }
  const wetT = new Float32Array(N).fill(1e9), hMax = new Float32Array(N);
  const g = 9.81, dt = 0.008, steps = Math.round(1 / (hz * dt));
  const nSnap = Math.round(T * hz) + 1;
  const snapD = new Uint16Array(N * nSnap), snapU = new Int8Array(N * nSnap), snapV = new Int8Array(N * nSnap);
  const VS = 24 / 127;            // velocity quantisation, m/s per step
  const u = new Float32Array(N), v = new Float32Array(N);
  const hitLog = {};
  function velocities() {
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const c = j * nx + i;
      if (wall[c]) { u[c] = 0; v[c] = 0; continue; }
      const inL = i > 0 ? fR[c - 1] : 0, inR = i < nx - 1 ? fL[c + 1] : 0, inB = j > 0 ? fT[c - nx] : 0, inT = j < nz - 1 ? fB[c + nx] : 0;
      const dd = Math.max(d[c], 0.05);
      u[c] = ((inL - fL[c]) + (fR[c] - inR)) * 0.5 / (dd * l);
      v[c] = ((inB - fB[c]) + (fT[c] - inT)) * 0.5 / (dd * l);
    }
  }
  function snap(s) {
    velocities();
    const o = s * N;
    for (let c = 0; c < N; c++) {
      snapD[o + c] = Math.min(65535, Math.round(d[c] * 1000));
      snapU[o + c] = Math.max(-127, Math.min(127, Math.round(u[c] / VS)));
      snapV[o + c] = Math.max(-127, Math.min(127, Math.round(v[c] / VS)));
    }
  }
  // stacks of barrels by the tank and a few carts in the yard: they float off when the syrup reaches them
  for (let k = 0; k < 26; k++) {
    const a0 = -1.9 + (k % 13) * 0.075 + (k > 12 ? 0.25 : 0), r0 = TANK.r + 2.0 + (k > 12 ? 1.4 : 0) + rnd() * 0.4;
    debris.push({ kind: 'barrel', t0: 0, x: TANK.x + Math.cos(a0) * r0 * 1.0, z: TANK.z + Math.sin(a0) * r0, yaw: rnd() * 6.28, w: 0, spin: (rnd() - 0.5) * 2, free: false });
  }
  for (let k = 0; k < 3; k++) debris.push({ kind: 'cart', t0: 0, x: [-12, 9, 22][k], z: [12.5, 11.2, 25][k], yaw: rnd() * 6.28, w: 0, spin: (rnd() - 0.5), free: false });
  for (const D of debris) D.path = new Float32Array(nSnap * 4);
  // the burst: sheets of syrup thrown out of the breach
  for (let k = 0; k < 900; k++) {
    const a0 = rnd() * Math.PI * 2, y = rnd() * TANK.fill, sp = 6 + 9 * rnd() * Math.sqrt(1 - y / TANK.fill);
    const t0 = rnd() * 0.5 * (y / TANK.fill);
    drops.push([t0, TANK.x + Math.cos(a0) * (TANK.r + 0.2), y, TANK.z + Math.sin(a0) * (TANK.r + 0.2),
      Math.cos(a0) * sp + (rnd() - 0.5) * 2, 1 + 4 * rnd(), Math.sin(a0) * sp + (rnd() - 0.5) * 2, 0.08 + 0.3 * rnd() ** 2]);
  }
  function recordDebris(si) {
    for (const D of debris) { const o = si * 4; D.path[o] = D.x; D.path[o + 1] = D.z; D.path[o + 2] = D.yaw; D.path[o + 3] = D.free ? 1 : 0; }
  }
  const cellOf = (x, z) => { const i = Math.max(0, Math.min(nx - 1, Math.floor((x - x0) / l))), j = Math.max(0, Math.min(nz - 1, Math.floor((z - z0) / l))); return j * nx + i; };
  recordDebris(0);
  snap(0);
  let time = 0;
  for (let s = 1; s < nSnap; s++) {
    for (let st = 0; st < steps; st++) {
      time += dt;
      // outflow flux
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const c = j * nx + i;
        if (wall[c] || d[c] <= 0) { fL[c] = fR[c] = fT[c] = fB[c] = 0; continue; }
        const H = b[c] + d[c];
        // friction: thick syrup drags harder where it is shallow, and the drag grows as it slows and cools
        const cool = Math.min(1, time / 16) ** 2;
        const fr = 1 / (1 + dt * ((0.04 + 0.9 * cool) + (0.25 + 4 * cool) / Math.max(d[c], 0.2)));
        // pipe cross-section = cell width x depth (so the flow accelerates like real shallow water)
        const k = dt * g * Math.max(d[c], 0.05);
        fL[c] = i > 0 && !wall[c - 1] ? Math.max(0, fL[c] * fr + k * (H - b[c - 1] - d[c - 1])) : 0;
        fR[c] = i < nx - 1 && !wall[c + 1] ? Math.max(0, fR[c] * fr + k * (H - b[c + 1] - d[c + 1])) : 0;
        fB[c] = j > 0 && !wall[c - nx] ? Math.max(0, fB[c] * fr + k * (H - b[c - nx] - d[c - nx])) : 0;
        fT[c] = j < nz - 1 && !wall[c + nx] ? Math.max(0, fT[c] * fr + k * (H - b[c + nx] - d[c + nx])) : 0;
        const sum = fL[c] + fR[c] + fB[c] + fT[c];
        if (sum > 0) { const K = Math.min(1, d[c] * l * l / (sum * dt)); fL[c] *= K; fR[c] *= K; fB[c] *= K; fT[c] *= K; }
      }
      // depth
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        const c = j * nx + i;
        if (wall[c]) continue;
        const inF = (i > 0 ? fR[c - 1] : 0) + (i < nx - 1 ? fL[c + 1] : 0) + (j > 0 ? fT[c - nx] : 0) + (j < nz - 1 ? fB[c + nx] : 0);
        d[c] = Math.max(0, d[c] + dt * (inF - fL[c] - fR[c] - fB[c] - fT[c]) / (l * l));
        if (b[c] < 0) d[c] *= 1 - dt * 0.35;          // the harbour takes it away, slowly
      }
      // a little mass-conserving smoothing of the surface (syrup is thick: no numerical ringing)
      if (st % 2 === 0) {
        const nu = 0.06;
        for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
          const c = j * nx + i;
          if (wall[c]) continue;
          const Hc = b[c] + d[c];
          for (const n of [c + 1, c + nx]) {
            if (wall[n]) continue;
            const dh = Hc - b[n] - d[n];
            let q = nu * dh * 0.5;
            q = q > 0 ? Math.min(q, d[c] * 0.25) : Math.max(q, -d[n] * 0.25);
            d[c] -= q; d[n] += q;
          }
        }
      }
      // smashed buildings: the flow's push on their walls; once hard enough they are carried off
      for (const S of smashers) {
        if (S.gone >= 0) continue;
        let p = 0;
        for (const c of S.cells) {
          const i = c % nx, j = (c / nx) | 0;
          for (const n of [c - 1, c + 1, c - nx, c + nx]) if (!wall[n] && n >= 0 && n < N) p = Math.max(p, d[n]);
          void i; void j;
        }
        if (p > 0.8 && S.hit < 0) S.hit = time;
        if (S.hit >= 0 && p > 2.2 && time - S.hit > 0.25) {
          S.gone = time;
          for (const c of S.cells) { wall[c] = 0; d[c] = 0; }
        }
      }
    }
    snap(s);
    // the front: fast syrup running into dry or shallow ground throws droplets
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const c = j * nx + i;
      if (d[c] > 0.01) { if (wetT[c] > 1e8) wetT[c] = time; if (d[c] > hMax[c]) hMax[c] = d[c]; }
      const sp2 = u[c] * u[c] + v[c] * v[c];
      if (sp2 < 16 || d[c] < 0.3 || drops.length > 5200) continue;
      const sp = Math.sqrt(sp2), ux = u[c] / sp, vz = v[c] / sp;
      const ahead = cellOf(X(i) + ux * 1.6, Z(j) + vz * 1.6);
      if (d[ahead] > d[c] * 0.45 && !wall[ahead]) continue;
      if (rnd() > 0.32) continue;
      const lift = wall[ahead] ? 2.2 : 1;   // against a wall it splashes up
      drops.push([time - rnd() / hz, X(i) + (rnd() - 0.5) * l, d[c] * (0.5 + 0.5 * rnd()), Z(j) + (rnd() - 0.5) * l,
        u[c] * (0.8 + 0.4 * rnd()) * (wall[ahead] ? 0.2 : 1) + (rnd() - 0.5) * 2, (1.5 + 3.5 * rnd()) * lift * Math.min(1.6, sp / 7), v[c] * (0.8 + 0.4 * rnd()) * (wall[ahead] ? 0.2 : 1) + (rnd() - 0.5) * 2,
        0.04 + 0.16 * rnd() ** 2]);
    }
    // debris: carried by the flow once it is deep enough, slowed by drag
    const dts = 1 / hz;
    for (const D of debris) {
      const c = cellOf(D.x, D.z);
      if (!D.free && d[c] > (D.kind === 'barrel' ? 0.35 : 0.6)) D.free = true;
      if (D.free && d[c] > 0.15) {
        const k = D.kind === 'plank' ? 0.85 : 0.7;
        const nxp = D.x + u[c] * k * dts, nzp = D.z + v[c] * k * dts;
        if (!wall[cellOf(nxp, nzp)]) { D.x = nxp; D.z = nzp; }
        D.yaw += D.spin * Math.min(1, Math.sqrt(u[c] * u[c] + v[c] * v[c]) / 4) * dts;
      }
    }
    // planks from the smashed buildings
    for (const S of smashers) if (S.gone >= 0 && !S.spawned) {
      S.spawned = true;
      for (let k = 0; k < 34; k++) debris.push({ kind: 'plank', t0: time, x: S.B.x0 + rnd() * (S.B.x1 - S.B.x0), z: S.B.z0 + rnd() * (S.B.z1 - S.B.z0), yaw: rnd() * 6.28, w: 0, spin: (rnd() - 0.5) * 3, free: true, path: new Float32Array(nSnap * 4) });
      for (let k = 0; k < 90; k++) drops.push([time + rnd() * 0.3, S.B.x0 + rnd() * (S.B.x1 - S.B.x0), 0.5 + rnd() * S.B.h * 0.6, S.B.z0 + rnd() * (S.B.z1 - S.B.z0), (rnd() - 0.5) * 6, 2 + 5 * rnd(), (rnd() - 0.5) * 6, 0.05 + 0.2 * rnd() ** 2]);
    }
    // the smashed buildings themselves: shoved along by the flow at their walls, tilting, then breaking up
    for (const S of smashers) {
      if (!S.track) S.track = new Float32Array(nSnap * 4);
      if (S.hit >= 0) {
        let su = 0, sv = 0, n = 0;
        for (let q = 0; q < S.cells.length; q += 7) { const c = S.cells[q]; for (const m of [c - 2, c + 2, c - 2 * nx, c + 2 * nx]) if (m >= 0 && m < N && !wall[m]) { su += u[m] * d[m]; sv += v[m] * d[m]; n += d[m]; } }
        if (n > 0) { const lim = S.B.kind === 'fire' ? 3.2 : 1e9; S.vx = (S.vx || 0) * 0.85 + 0.15 * su / n * 0.35; S.vz = (S.vz || 0) * 0.85 + 0.15 * sv / n * 0.35;
          S.dx = (S.dx || 0) + S.vx * dts; S.dz = (S.dz || 0) + S.vz * dts;
          const m = Math.hypot(S.dx, S.dz); if (m > lim) { S.dx *= lim / m; S.dz *= lim / m; } }
      }
      const o = s * 4, age = S.hit >= 0 ? time - S.hit : 0;
      S.track[o] = S.dx || 0; S.track[o + 1] = S.dz || 0; S.track[o + 2] = Math.min(1, age / 1.2); S.track[o + 3] = S.gone >= 0 ? time - S.gone : -1;
    }
    recordDebris(s);
    if (log && s % hz === 0) log(`sim ${(s / hz).toFixed(0)} s`);
  }
  for (const S of smashers) hitLog[S.id] = { hit: S.hit, gone: S.gone, track: S.track };
  // dilate the high-water mark into the walls (so the buildings' walls are stained up to the flood's height)
  const hWall = new Float32Array(N);
  for (let j = 2; j < nz - 2; j++) for (let i = 2; i < nx - 2; i++) {
    const c = j * nx + i; let m = hMax[c];
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) m = Math.max(m, hMax[c + dj * nx + di] * 0.92);
    hWall[c] = m;
  }
  drops.sort((a, b2) => a[0] - b2[0]);
  return { nx, nz, N, x0, z0, l, hz, T, nSnap, snapD, snapU, snapV, VS, hits: hitLog, b, drops, debris, wetT, hMax: hWall };
}

/** Interpolated fields at simulated time s into out (Float32Array N*4: depth, u, v, 0). */
export function sample(sim, s, out) {
  const f = Math.max(0, Math.min(sim.nSnap - 1.0001, s * sim.hz));
  const a = Math.floor(f), w = f - a, N = sim.N, oa = a * N, ob = (a + 1) * N;
  const D = sim.snapD, U = sim.snapU, V = sim.snapV, vs = sim.VS;
  for (let c = 0; c < N; c++) {
    const da = D[oa + c], db = D[ob + c];
    out[c * 4] = (da + (db - da) * w) * 0.001;
    out[c * 4 + 1] = (U[oa + c] + (U[ob + c] - U[oa + c]) * w) * vs;
    out[c * 4 + 2] = (V[oa + c] + (V[ob + c] - V[oa + c]) * w) * vs;
    out[c * 4 + 3] = 0;
  }
  return out;
}

/** Depth and velocity at a world point (bilinear), from a sampled field. */
export function probe(sim, F, x, z) {
  const fi = (x - sim.x0) / sim.l - 0.5, fj = (z - sim.z0) / sim.l - 0.5;
  const i = Math.max(0, Math.min(sim.nx - 2, Math.floor(fi))), j = Math.max(0, Math.min(sim.nz - 2, Math.floor(fj)));
  const a = Math.min(1, Math.max(0, fi - i)), c = Math.min(1, Math.max(0, fj - j));
  const at = (k, ii, jj) => F[(jj * sim.nx + ii) * 4 + k];
  const bl = (k) => (at(k, i, j) * (1 - a) + at(k, i + 1, j) * a) * (1 - c) + (at(k, i, j + 1) * (1 - a) + at(k, i + 1, j + 1) * a) * c;
  return { d: bl(0), u: bl(1), v: bl(2) };
}

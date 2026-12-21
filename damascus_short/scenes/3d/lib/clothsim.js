// scenes/3d/lib/clothsim.js -- the silk scarf that falls onto the blade's edge and is cut in two. A Verlet cloth with
// aerodynamic drag (the flutter), run once at setup (deterministic) and stored at 60 frames/s. Pure numbers, so it
// also runs in node for tuning:  node scenes/3d/lib/clothtest.mjs
//
// The scarf is two pieces welded along a seam row; a column of the seam is unwelded (cut) the moment it reaches the
// edge, and from then on each piece is kept on its own side of the steel.
import { BLADE, halfT, table } from './blade.js';

export function simulateScarf(o) {
  const N = o.N ?? 30, size = o.size ?? 0.56, r = N >> 1, C = N + 1;
  const tEnd = o.tEnd ?? 6.8, fps = o.fps ?? 60, sub = o.sub ?? 4, dt = 1 / (fps * sub);
  const M = o.mat, IM = o.inv;                  // sword local -> world, world -> local (column-major 4x4)
  const T = table(400), L = BLADE.L;
  const nA = C * (r + 1), nB = C * (N - r + 1), nP = nA + nB;
  const A = (i, j) => j * C + i, B = (i, j) => nA + (j - r) * C + i;
  const side = new Int8Array(nP); for (let k = 0; k < nP; k++) side[k] = k < nA ? -1 : 1;
  const X = new Float64Array(nP * 3), XP = new Float64Array(nP * 3);
  // start pose: flat cloth (i along local x, j along local z), yawed, tilted, with a soft wave, around o.center
  const { center, yaw = 0.2, tilt = 0.12, roll = 0.04 } = o;
  const cy = Math.cos(yaw), sy = Math.sin(yaw), ct = Math.cos(tilt), st = Math.sin(tilt), cr = Math.cos(roll), sr = Math.sin(roll);
  const place = (k, i, j) => {
    let x = (i / N - 0.5) * size, z = (j / N - 0.5) * size;
    let y = 0.035 * Math.sin(i / N * 5.1 + 0.6) * Math.sin(j / N * 3.7 + 0.2) + 0.02 * Math.sin(i / N * 9.3);
    // tilt about x, roll about z, then yaw about y
    let y1 = y * ct - z * st, z1 = y * st + z * ct;
    let x2 = x * cr - y1 * sr, y2 = x * sr + y1 * cr;
    const x3 = x2 * cy + z1 * sy, z3 = -x2 * sy + z1 * cy;
    X[k * 3] = center[0] + x3; X[k * 3 + 1] = center[1] + y2; X[k * 3 + 2] = center[2] + z3;
  };
  for (let j = 0; j <= r; j++) for (let i = 0; i < C; i++) place(A(i, j), i, j);
  for (let j = r; j <= N; j++) for (let i = 0; i < C; i++) place(B(i, j), i, j);
  XP.set(X);
  const v0 = o.v0 ?? [0, -0.25, 0];
  for (let k = 0; k < nP; k++) for (let c = 0; c < 3; c++) XP[k * 3 + c] -= v0[c] * dt;
  // constraints
  const ca = [], cb = [], cr0 = [], ck = [], ccol = [];
  const h = size / N;
  const add = (a, b, rest, k, col = -1) => { ca.push(a); cb.push(b); cr0.push(rest); ck.push(k); ccol.push(col); };
  const grid = (idx, j0, j1) => {
    for (let j = j0; j <= j1; j++) for (let i = 0; i < C; i++) {
      if (i < N) add(idx(i, j), idx(i + 1, j), h, 1);
      if (j < j1) add(idx(i, j), idx(i, j + 1), h, 1);
      if (i < N && j < j1) { add(idx(i, j), idx(i + 1, j + 1), h * Math.SQRT2, 0.6); add(idx(i + 1, j), idx(i, j + 1), h * Math.SQRT2, 0.6); }
      if (i < N - 1) add(idx(i, j), idx(i + 2, j), 2 * h, o.bend ?? 0.2);
      if (j < j1 - 1) add(idx(i, j), idx(i, j + 2), 2 * h, o.bend ?? 0.2);
    }
  };
  grid(A, 0, r); grid(B, r, N);
  for (let i = 0; i < C; i++) add(A(i, r - 1), B(i, r + 1), 2 * h, o.bend ?? 0.2, i);    // bending across the seam (breaks on the cut)
  for (let i = 0; i < N; i++) { add(A(i, r - 1), B(i + 1, r), h * Math.SQRT2, 0.6, i); add(A(i + 1, r - 1), B(i, r), h * Math.SQRT2, 0.6, i + 1); }
  const nc = ca.length;
  const CA = Int32Array.from(ca), CB = Int32Array.from(cb), CR = Float64Array.from(cr0), CK = Float64Array.from(ck), CC = Int32Array.from(ccol);
  const cut = new Float64Array(C).fill(Infinity);
  const welded = (i) => cut[i] === Infinity;
  // helpers in sword space
  const toL = (x, y, z, out) => { out[0] = IM[0] * x + IM[4] * y + IM[8] * z + IM[12]; out[1] = IM[1] * x + IM[5] * y + IM[9] * z + IM[13]; out[2] = IM[2] * x + IM[6] * y + IM[10] * z + IM[14]; };
  const zAxis = [M[8], M[9], M[10]]; const zl = Math.hypot(...zAxis); zAxis[0] /= zl; zAxis[1] /= zl; zAxis[2] /= zl;
  const cxs = T.map((f) => f.cx);
  const frameAtX = (x) => {
    let lo = 0, hi = T.length - 1;
    if (x <= cxs[0] || x >= cxs[hi]) return null;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cxs[m] < x) lo = m; else hi = m; }
    return T[lo];
  };
  const R = 0.0022;
  const nrm = new Float64Array(nP * 3);
  const normals = () => {
    const pieceN = (idx, j0, j1) => {
      for (let j = j0; j <= j1; j++) for (let i = 0; i < C; i++) {
        const a = idx(Math.min(i + 1, N), j), b = idx(Math.max(i - 1, 0), j), c = idx(i, Math.min(j + 1, j1)), d = idx(i, Math.max(j - 1, j0));
        const ux = X[a * 3] - X[b * 3], uy = X[a * 3 + 1] - X[b * 3 + 1], uz = X[a * 3 + 2] - X[b * 3 + 2];
        const vx = X[c * 3] - X[d * 3], vy = X[c * 3 + 1] - X[d * 3 + 1], vz = X[c * 3 + 2] - X[d * 3 + 2];
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
        const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
        const k = idx(i, j); nrm[k * 3] = nx / l; nrm[k * 3 + 1] = ny / l; nrm[k * 3 + 2] = nz / l;
      }
    };
    pieceN(A, 0, r); pieceN(B, r, N);
  };
  const nF = Math.floor(tEnd * fps) + 1;
  const frames = new Float32Array(nF * nP * 3);
  const kN = o.kN ?? 22, kT = o.kT ?? 2.2, G = 9.81;
  const loc = [0, 0, 0];
  let f = 0, contact = Infinity;
  const steps = Math.round(tEnd / dt);
  const wind = o.wind ?? 0.07;
  for (let step = 0; step <= steps; step++) {
    const tau = step * dt;
    if (step % sub === 0 && f < nF) { for (let k = 0; k < nP * 3; k++) frames[f * nP * 3 + k] = X[k]; f++; }
    normals();
    for (let k = 0; k < nP; k++) {
      const x = X[k * 3], y = X[k * 3 + 1], z = X[k * 3 + 2];
      let vx = (x - XP[k * 3]) / dt, vy = (y - XP[k * 3 + 1]) / dt, vz = (z - XP[k * 3 + 2]) / dt;
      const wx = wind * (0.8 * Math.sin(1.3 * tau + 4.1 * x + 1.7 * z) + 0.5 * Math.sin(2.7 * tau + 6.3 * z)),
        wy = wind * 0.35 * Math.sin(1.9 * tau + 5.3 * x + 2.2),
        wz = wind * (0.7 * Math.cos(1.1 * tau + 5.2 * x) + 0.4 * Math.sin(3.1 * tau + 4.4 * y));
      const rx = vx - wx, ry = vy - wy, rz = vz - wz;
      const nx = nrm[k * 3], ny = nrm[k * 3 + 1], nz = nrm[k * 3 + 2];
      const an = rx * nx + ry * ny + rz * nz;
      const ax = -kN * an * nx - kT * rx, ay = -G - kN * an * ny - kT * ry, az = -kN * an * nz - kT * rz;
      XP[k * 3] = x; XP[k * 3 + 1] = y; XP[k * 3 + 2] = z;
      X[k * 3] = x + vx * dt * 0.999 + ax * dt * dt; X[k * 3 + 1] = y + vy * dt * 0.999 + ay * dt * dt; X[k * 3 + 2] = z + vz * dt * 0.999 + az * dt * dt;
    }
    // the guide: before the cut, the seam drifts gently over the edge (so the edge meets the seam)
    for (let i = 0; i < C; i++) if (welded(i)) {
      const a = A(i, r), b = B(i, r);
      toL(X[a * 3], X[a * 3 + 1], X[a * 3 + 2], loc);
      const fr = frameAtX(loc[0]);
      if (fr) { const dz = -loc[2] * (o.guide ?? 0.004); for (const k of [a, b]) for (let c = 0; c < 3; c++) X[k * 3 + c] += zAxis[c] * dz; }
    }
    for (let it = 0; it < (o.iters ?? 12); it++) {
      for (let c = 0; c < nc; c++) {
        if (CC[c] >= 0 && !welded(CC[c])) continue;
        const a = CA[c] * 3, b = CB[c] * 3;
        const dx = X[b] - X[a], dy = X[b + 1] - X[a + 1], dz = X[b + 2] - X[a + 2];
        const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-9;
        const d = (l - CR[c]) / l * 0.5 * CK[c];
        X[a] += dx * d; X[a + 1] += dy * d; X[a + 2] += dz * d; X[b] -= dx * d; X[b + 1] -= dy * d; X[b + 2] -= dz * d;
      }
      for (let i = 0; i < C; i++) if (welded(i)) {
        const a = A(i, r) * 3, b = B(i, r) * 3;
        for (let c = 0; c < 3; c++) { const m = 0.5 * (X[a + c] + X[b + c]); X[a + c] = X[b + c] = m; const mp = 0.5 * (XP[a + c] + XP[b + c]); XP[a + c] = XP[b + c] = mp; }
      }
      // the blade: keep every particle out of the steel, on its own side
      for (let k = 0; k < nP; k++) {
        const isSeam = (k < nA ? (k >= A(0, r)) : (k < B(0, r) + C));
        if (isSeam && welded(k < nA ? k - A(0, r) : k - B(0, r))) continue;
        toL(X[k * 3], X[k * 3 + 1], X[k * 3 + 2], loc);
        const fr = frameAtX(loc[0]);
        if (!fr) continue;
        const dx = loc[0] - fr.cx, dy = loc[1] - fr.cy;
        const w = dx * fr.nx + dy * fr.ny;
        if (w < fr.spine - R || w > fr.edge + R) continue;
        const v = Math.min(Math.max((w - fr.spine) / (fr.edge - fr.spine), 0), 1);
        const ht = halfT(fr.T, v) + R;
        if (Math.abs(loc[2]) < ht || Math.sign(loc[2]) !== side[k]) {
          const dz = side[k] * ht - loc[2];
          for (let c = 0; c < 3; c++) X[k * 3 + c] += zAxis[c] * dz;
          // a little friction on the steel
          for (let c = 0; c < 3; c++) XP[k * 3 + c] += (X[k * 3 + c] - XP[k * 3 + c]) * 0.08;
        }
      }
    }
    // the cut: a seam column is unwelded the moment it reaches the edge
    for (let i = 0; i < C; i++) if (welded(i)) {
      const a = A(i, r);
      toL(X[a * 3], X[a * 3 + 1], X[a * 3 + 2], loc);
      const fr = frameAtX(loc[0]);
      if (!fr || loc[0] > L * 0.98) continue;
      const w = (loc[0] - fr.cx) * fr.nx + (loc[1] - fr.cy) * fr.ny;
      if (w - fr.edge < 0.0025 && Math.abs(loc[2]) < 0.04) { cut[i] = tau; contact = Math.min(contact, tau); }
    }
  }
  return { frames, nF, fps, nP, N, r, C, nA, nB, cut, contact, size };
}

// scenes/3d/lib/mesh.js -- a sparse surface-nets mesher for big, detailed distance fields.
//
// The field is only evaluated in bricks of BxBxB cells that the surface can pass through (a brick is skipped when
// |d(centre)| is larger than its half-diagonal times a safety factor), so a 30 cm gecko meshes at 0.4 mm in a
// couple of seconds, and its toes at 0.14 mm. Vertices sit at the mean of the cell's edge crossings; normals come
// from the field's gradient; attrs(x, y, z, out, offset) fills per-vertex data (skin weights, regions).
import * as THREE from 'three';

export function meshSparse(fn, box, h, { B = 12, safety = 1.6, attrs = null, attrSize = 0 } = {}) {
  const [o, e] = box;
  const nx = Math.ceil((e[0] - o[0]) / h) + 1, ny = Math.ceil((e[1] - o[1]) / h) + 1, nz = Math.ceil((e[2] - o[2]) / h) + 1;
  const bx = Math.ceil((nx - 1) / B), by = Math.ceil((ny - 1) / B), bz = Math.ceil((nz - 1) / B);
  const rad = Math.sqrt(3) * B * h * 0.5 * safety;
  const S = B + 1, S3 = S * S * S;
  const bricks = new Map();                       // brick id -> Float32Array field ((B+1)^3)
  const signOf = new Map();                       // skipped brick id -> sign of its centre
  for (let k = 0; k < bz; k++) for (let j = 0; j < by; j++) for (let i = 0; i < bx; i++) {
    const cx = o[0] + (i + 0.5) * B * h, cy = o[1] + (j + 0.5) * B * h, cz = o[2] + (k + 0.5) * B * h;
    const d = fn(cx, cy, cz), id = i + bx * (j + by * k);
    if (Math.abs(d) > rad) { signOf.set(id, d); continue; }
    const f = new Float32Array(S3);
    const x0 = o[0] + i * B * h, y0 = o[1] + j * B * h, z0 = o[2] + k * B * h;
    for (let c = 0; c < S; c++) for (let b = 0; b < S; b++) for (let a = 0; a < S; a++)
      f[a + S * (b + S * c)] = fn(x0 + a * h, y0 + b * h, z0 + c * h);
    bricks.set(id, f);
  }
  // field at a global grid point (only needed for points inside active bricks)
  const at = (gi, gj, gk) => {
    let i = Math.floor(gi / B), j = Math.floor(gj / B), k = Math.floor(gk / B);
    if (i >= bx) i = bx - 1; if (j >= by) j = by - 1; if (k >= bz) k = bz - 1;
    const id = i + bx * (j + by * k), f = bricks.get(id);
    if (!f) return signOf.get(id) ?? 1;
    return f[(gi - i * B) + S * ((gj - j * B) + S * (gk - k * B))];
  };
  const cellV = new Map();
  const pos = [];
  const corners = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const cv = new Float32Array(8);
  for (const [id, f] of bricks) {
    const bi = id % bx, bj = Math.floor(id / bx) % by, bk = Math.floor(id / (bx * by));
    for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
      const gi = bi * B + a, gj = bj * B + b, gk = bk * B + c;
      if (gi >= nx - 1 || gj >= ny - 1 || gk >= nz - 1) continue;
      let mask = 0;
      for (let q = 0; q < 8; q++) {
        const v = f[(a + corners[q][0]) + S * ((b + corners[q][1]) + S * (c + corners[q][2]))];
        cv[q] = v; if (v < 0) mask |= 1 << q;
      }
      if (mask === 0 || mask === 255) continue;
      let sx = 0, sy = 0, sz = 0, cnt = 0;
      for (const [p, q] of edges) {
        const va = cv[p], vb = cv[q];
        if ((va < 0) === (vb < 0)) continue;
        const tt = va / (va - vb);
        sx += corners[p][0] + (corners[q][0] - corners[p][0]) * tt;
        sy += corners[p][1] + (corners[q][1] - corners[p][1]) * tt;
        sz += corners[p][2] + (corners[q][2] - corners[p][2]) * tt;
        cnt++;
      }
      cellV.set(gi + nx * (gj + ny * gk), pos.length / 3);
      pos.push(o[0] + (gi + sx / cnt) * h, o[1] + (gj + sy / cnt) * h, o[2] + (gk + sz / cnt) * h);
    }
  }
  const idx = [];
  const C = (i, j, k) => { const v = cellV.get(i + nx * (j + ny * k)); return v === undefined ? -1 : v; };
  const quad = (a, b, c, d, flip) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d);
  };
  for (const [id, f] of bricks) {
    const bi = id % bx, bj = Math.floor(id / bx) % by, bk = Math.floor(id / (bx * by));
    for (let c = 0; c < B; c++) for (let b = 0; b < B; b++) for (let a = 0; a < B; a++) {
      const gi = bi * B + a, gj = bj * B + b, gk = bk * B + c;
      if (gi < 1 || gj < 1 || gk < 1 || gi >= nx - 1 || gj >= ny - 1 || gk >= nz - 1) continue;
      const v0 = f[a + S * (b + S * c)] < 0;
      if ((f[a + 1 + S * (b + S * c)] < 0) !== v0) quad(C(gi, gj - 1, gk - 1), C(gi, gj, gk - 1), C(gi, gj, gk), C(gi, gj - 1, gk), !v0);
      if ((f[a + S * (b + 1 + S * c)] < 0) !== v0) quad(C(gi - 1, gj, gk - 1), C(gi - 1, gj, gk), C(gi, gj, gk), C(gi, gj, gk - 1), !v0);
      if ((f[a + S * (b + S * (c + 1))] < 0) !== v0) quad(C(gi - 1, gj - 1, gk), C(gi, gj - 1, gk), C(gi, gj, gk), C(gi - 1, gj, gk), !v0);
    }
  }
  void at;
  const nv = pos.length / 3, eps = h * 0.5;
  const P = new Float32Array(pos), N = new Float32Array(nv * 3), X = attrSize ? new Float32Array(nv * attrSize) : null;
  for (let v = 0; v < nv; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2];
    const gx = fn(x + eps, y, z) - fn(x - eps, y, z), gy = fn(x, y + eps, z) - fn(x, y - eps, z), gz = fn(x, y, z + eps) - fn(x, y, z - eps);
    const l = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    N[v * 3] = gx / l; N[v * 3 + 1] = gy / l; N[v * 3 + 2] = gz / l;
    if (X) attrs(x, y, z, X, v * attrSize);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return { geo: g, extra: X, nv };
}

// scenes/3d/lib/nest.js -- a leaf-cutting ants' nest, generated: tunnels (air shafts under the mound, trunks hung
// with chambers like bunches of grapes, long foraging "highways", deep tunnels to the rubbish dumps), about 700
// chambers, the time the poured cement reaches every part of it, and the 2D field of the cut face (the plane z = 0).
// Units are metres; the ground is y = 0 with the nest's mound of loose soil on top.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mulberry, NOISE } from './common.js';

export const NEST = { PX: 6.5, ZB: -6.5, ZF: 30, FLOOR: -9.2, RM: 2.6, HM: 0.52, FIELD: [-6.5, -9.2, 13.0, 9.9] };

/** Height of the mound of loose soil over the nest (0 off the mound). */
export function moundH(x, z) {
  const d2 = (x * x + z * z) / (NEST.RM * NEST.RM);
  if (d2 >= 1) return 0;
  const k = 1 - d2;
  return NEST.HM * k * Math.sqrt(k);
}
const radLim = (y) => Math.max(1.45, Math.min(2.95, 2.95 + 0.17 * y));

export function generateNest(seed = 11) {
  const R = mulberry(seed);
  const rr = (a, b) => a + (b - a) * R();
  const nodes = [];                    // [x, y, z]
  const tunnels = [];                  // { n: [node...], r, kind }   kind 0 tunnel, 1 highway, 2 air shaft
  const chambers = [];                 // { c, r: [rx, ry, rz], kind, node }   kind 0 garden, 1 dump, 2 queen
  const add = (p) => { nodes.push(p); return nodes.length - 1; };
  const tun = (n, r, kind = 0) => { tunnels.push({ n, r, kind }); return tunnels.length - 1; };
  const P = (i) => nodes[i];
  /** A straight tunnel from node a to point b (subdivided), returns its last node. */
  const link = (a, b, r, kind = 0, wob = 0.04) => {
    const endNode = typeof b === 'number' ? b : -1;
    if (endNode >= 0) b = P(endNode);
    const pa = P(a), len = Math.sqrt((b[0] - pa[0]) ** 2 + (b[1] - pa[1]) ** 2 + (b[2] - pa[2]) ** 2);
    const k = Math.max(2, Math.round(len / 0.16));
    const n = [a];
    const plane = Math.abs(pa[2]) < 0.05 && Math.abs(b[2]) < 0.05;
    for (let i = 1; i <= k; i++) {
      const u = i / k, w = Math.sin(u * Math.PI) * wob;
      if (i === k && endNode >= 0) { n.push(endNode); break; }
      n.push(add([pa[0] + (b[0] - pa[0]) * u + rr(-1, 1) * w, pa[1] + (b[1] - pa[1]) * u + rr(-1, 1) * w * 0.5,
        plane ? pa[2] + (b[2] - pa[2]) * u : pa[2] + (b[2] - pa[2]) * u + rr(-1, 1) * w]));
    }
    tun(n, r, kind);
    return n[n.length - 1];
  };
  const fits = (c, r, pad = 1.0) => {
    if (c[1] + r[1] > -0.38) return false;
    if (Math.sqrt(c[0] * c[0] + c[2] * c[2]) + r[0] * 0.5 > radLim(c[1]) + 0.2) return false;
    for (const ch of chambers) {
      const dx = c[0] - ch.c[0], dy = (c[1] - ch.c[1]) * 1.25, dz = c[2] - ch.c[2];
      const need = (Math.max(r[0], r[2]) + Math.max(ch.r[0], ch.r[2])) * pad + 0.02;
      if (dx * dx + dy * dy + dz * dz < need * need) return false;
    }
    return true;
  };
  const chamber = (node, dir, plane, kind = 0, size = 1) => {
    const p = P(node);
    const len = rr(0.1, 0.34), slope = rr(-0.45, 0.05);
    const end = [p[0] + dir[0] * len, p[1] + slope * len, p[2] + dir[2] * len];
    const depthK = 1 - Math.min(1, Math.abs(end[1] + 2.6) / 4.5);
    const rx = rr(0.11, 0.19) * (0.85 + 0.35 * depthK) * size, ry = rx * rr(0.6, 0.78), rz = plane ? rx : rx * rr(0.85, 1.15);
    const c = [end[0] + dir[0] * rx * 0.35, end[1] - ry * 0.82, plane ? rr(-0.025, 0.025) : end[2] + dir[2] * rx * 0.35];
    if (!fits(c, [rx, ry, rz])) return false;
    const top = add([c[0], c[1] + ry * 0.75, c[2]]);
    const mid = add(end);
    tun([node, mid, top], 0.026, 0);
    chambers.push({ c, r: [rx, ry, rz], kind, node: top });
    return true;
  };

  // ------------------------------------------------ the mound's air shafts (outflow, centre) and the gallery under it
  const GY = -0.56;
  const shaftTop = [];
  const central = [[0.05, 0.0], [-0.62, 0.02], [0.58, -0.72], [-0.34, 0.66], [0.46, 0.62], [-0.7, -0.6]];
  const gallery = [];                                     // nodes along the in-plane gallery and the hub
  // the in-plane gallery: a long, gently waving tunnel under the mound
  {
    const n = [];
    for (let i = 0; i <= 34; i++) {
      const x = -2.55 + 5.1 * i / 34;
      n.push(add([x, GY - 0.07 * Math.sin(x * 2.1) - 0.04 * Math.cos(x * 5.3), 0.0]));
    }
    tun(n, 0.042, 0);
    gallery.push(...n);
  }
  const nearestNode = (p, list) => {
    let best = list[0], bd = 1e9;
    for (const i of list) { const q = P(i); const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2; if (d < bd) { bd = d; best = i; } }
    return best;
  };
  const hub = add([0.0, GY - 0.12, -0.9]);
  link(nearestNode([0, GY, 0], gallery), hub, 0.04);
  gallery.push(hub);
  for (const [x, z] of central) {
    const top = [x, moundH(x, z) - 0.02, z];
    const t0 = add(top);
    shaftTop.push(t0);
    const bot = [x + rr(-0.06, 0.06), GY - 0.02, z];
    const target = Math.abs(z) < 0.05 ? nearestNode(bot, gallery.slice(0, 35)) : hub;
    // shaft straight down to the gallery level, then a short link into the gallery
    const b = link(t0, bot, 0.05, 2, 0.02);
    link(b, target, 0.042, 0, 0.03);
  }
  // turret openings at the mound's edge (inflow): down and in to the gallery's ends
  const edge = [[-2.42, 0.0], [2.5, 0.0], [1.6, -1.85], [-1.55, -1.9], [-1.2, 2.1], [1.4, 1.95]];
  const inflow = [];
  for (const [x, z] of edge) {
    const t0 = add([x, moundH(x, z) + 0.01, z]);
    inflow.push(t0);
    const b = link(t0, [x * 0.86, -0.72, z * 0.86], 0.045, 2, 0.03);
    link(b, nearestNode(P(b), gallery), 0.04, 0, 0.04);
  }

  // ------------------------------------------------ trunks hung with chambers
  const trunkEnds = [];
  let budget = 900;
  function trunk(startNode, depth, plane, wander = 1, level = 0) {
    let p = P(startNode).slice();
    let d = [rr(-0.3, 0.3), -1, plane ? 0 : rr(-0.3, 0.3)];
    const n = [startNode];
    let since = rr(0.05, 0.2), gap = rr(0.18, 0.34);
    while (p[1] > depth && budget > 0) {
      d[0] += rr(-0.28, 0.28) * wander; d[1] += -0.16; if (!plane) d[2] += rr(-0.28, 0.28) * wander;
      const rad = Math.sqrt(p[0] * p[0] + p[2] * p[2]), lim = radLim(p[1]) - 0.25;
      if (rad > lim) { d[0] -= p[0] / rad * 0.45; if (!plane) d[2] -= p[2] / rad * 0.45; }
      let l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); d = d.map((v) => v / l);
      if (d[1] > -0.35) { d[1] = -0.35; l = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); d = d.map((v) => v / l); }
      p = [p[0] + d[0] * 0.15, p[1] + d[1] * 0.15, plane ? p[2] * 0.5 : p[2] + d[2] * 0.15];
      const ni = add(p.slice());
      n.push(ni);
      since += 0.15;
      if (since > gap) {
        since = 0; gap = rr(0.16, 0.34);
        const k = R() < 0.55 ? 2 : 1;
        for (let j = 0; j < k; j++) {
          for (let tries = 0; tries < 5; tries++) {
            const a = plane ? (R() < 0.5 ? 0 : Math.PI) + rr(-0.25, 0.25) : rr(0, Math.PI * 2);
            const dir = [Math.cos(a), 0, plane ? 0 : Math.sin(a)];
            if (chamber(ni, dir, plane)) { budget--; break; }
          }
        }
        if (level < 2 && R() < (plane ? 0.1 : 0.14) && p[1] > depth + 1.2) {
          trunk(ni, depth + rr(-0.6, 0.8), plane, wander, level + 1);
        }
      }
    }
    tun(n, level === 0 ? 0.04 : 0.034, 0);
    trunkEnds.push(n[n.length - 1]);
    return n;
  }
  const planeX = [-2.25, -1.5, -0.72, 0.05, 0.86, 1.62, 2.35];
  const planeD = [-5.4, -6.7, -4.7, -6.3, -5.1, -6.9, -4.5];
  for (let i = 0; i < planeX.length; i++) trunk(nearestNode([planeX[i], GY, 0], gallery.slice(0, 35)), planeD[i], true, 0.8);
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2 + rr(-0.15, 0.15), rad = rr(0.6, 2.2);
    const s = [Math.cos(a) * rad, GY - rr(0.02, 0.15), Math.sin(a) * rad];
    if (Math.abs(s[2]) < 0.3) s[2] = Math.sign(s[2] || 1) * 0.3;
    const sn = link(nearestNode(s, gallery), s, 0.038, 0, 0.05);
    trunk(sn, rr(-6.4, -3.6), false, 1);
  }

  // ------------------------------------------------ the queen's chamber and the rubbish dumps
  const all = nodes.map((_, i) => i);
  {
    const c = [0.42, -2.75, 0.0], r = [0.3, 0.21, 0.3];
    const near = nearestNode([c[0], c[1] + 0.5, 0], all.filter((i) => Math.abs(P(i)[2]) < 0.05));
    // clear the space for the queen: drop any garden chamber in the way
    for (let i = chambers.length - 1; i >= 0; i--) {
      const ch = chambers[i]; const dx = ch.c[0] - c[0], dy = (ch.c[1] - c[1]) * 1.25, dz = ch.c[2] - c[2];
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) < r[0] + ch.r[0] + 0.05) chambers.splice(i, 1);
    }
    const top = link(near, [c[0], c[1] + r[1] * 0.75, c[2]], 0.03, 0, 0.02);
    chambers.push({ c, r, kind: 2, node: top });
  }
  const DUMPS = [[-1.45, -7.55, 0.0, 0.72, 0.46], [1.75, -7.05, 0.0, 0.62, 0.42], [0.55, -7.9, -1.25, 0.66, 0.44], [-0.85, -6.9, 1.35, 0.58, 0.4]];
  for (const [x, y, z, rx, ry] of DUMPS) {
    for (let i = chambers.length - 1; i >= 0; i--) {
      const ch = chambers[i]; const dx = ch.c[0] - x, dy = (ch.c[1] - y) * 1.3, dz = ch.c[2] - z;
      if (Math.sqrt(dx * dx + dy * dy + dz * dz) < rx + ch.r[0] + 0.08) chambers.splice(i, 1);
    }
    const plane = Math.abs(z) < 0.05;
    const cand = trunkEnds.filter((i) => (plane ? Math.abs(P(i)[2]) < 0.05 : true));
    const from = nearestNode([x, y + 1.5, z], cand);
    const mid = [(P(from)[0] + x) / 2 + rr(-0.2, 0.2), (P(from)[1] + y + ry) / 2, plane ? 0 : (P(from)[2] + z) / 2];
    const m = link(from, mid, 0.045, 0, 0.06);
    const top = link(m, [x, y + ry * 0.7, z], 0.045, 0, 0.05);
    chambers.push({ c: [x, y, z], r: [rx, ry, plane ? rx : rx * 0.9], kind: 1, node: top });
  }

  // ------------------------------------------------ the highways out to the foraging trails
  const HW = [[1, 0, 6.2, -1.05], [-1, 0, 6.25, -1.25], [0.34, -0.94, 6.0, -0.95], [-0.5, 0.87, 5.6, -1.15], [0.62, 0.78, 5.5, -1.0]];
  for (const [dx, dz, len, y0] of HW) {
    const plane = dz === 0;
    const start = nearestNode([dx * 2.3, GY, dz * 2.3], gallery);
    const n = [start];
    const p0 = P(start);
    const k = 40;
    for (let i = 1; i <= k; i++) {
      const u = i / k, rad = 2.3 + (len - 2.3) * u;
      const y = p0[1] + (y0 - p0[1]) * Math.min(1, u * 3) + (u > 0.6 ? (u - 0.6) * 1.2 : 0) + 0.05 * Math.sin(u * 17);
      const side = 0.12 * Math.sin(u * 7 + dx * 3);
      n.push(add([dx * rad - dz * side, y, plane ? 0.0 : dz * rad + dx * side]));
    }
    tun(n, 0.05, 1);
  }

  // ------------------------------------------------ when the cement gets there (Dijkstra from the central opening)
  const adj = nodes.map(() => []);
  for (const t of tunnels) for (let i = 1; i < t.n.length; i++) {
    const a = t.n[i - 1], b = t.n[i], pa = P(a), pb = P(b);
    const len = Math.sqrt((pa[0] - pb[0]) ** 2 + (pa[1] - pb[1]) ** 2 + (pa[2] - pb[2]) ** 2) + 1e-4;
    const dy = (pb[1] - pa[1]) / len;
    const cost = (s) => len * (s < -0.25 ? 0.75 : s > 0.25 ? 3.2 : 1.5);
    adj[a].push([b, cost(dy)]); adj[b].push([a, cost(-dy)]);
  }
  const dist = new Float64Array(nodes.length).fill(Infinity);
  const src = shaftTop[0];
  dist[src] = 0;
  // binary heap
  const heap = [[0, src]];
  const push = (e) => { heap.push(e); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [d, u] = pop();
    if (d > dist[u]) continue;
    for (const [v, w] of adj[u]) if (d + w < dist[v]) { dist[v] = d + w; push([dist[v], v]); }
  }
  let maxD = 0;
  for (const d of dist) if (d < Infinity && d > maxD) maxD = d;
  for (let i = 0; i < dist.length; i++) if (dist[i] === Infinity) dist[i] = maxD;
  const vol = (c) => c.r[0] * c.r[1] * c.r[2];
  const maxVol = Math.max(...chambers.map(vol));
  // chamber fill: starts when the cement reaches its stalk, takes longer for big chambers
  let maxEnd = maxD;
  for (const c of chambers) {
    c.arr = dist[c.node];
    c.fill = maxD * (0.035 + 0.11 * Math.cbrt(vol(c) / maxVol));
    maxEnd = Math.max(maxEnd, c.arr + c.fill);
  }
  const arr = Float32Array.from(dist, (d) => d / maxEnd);
  for (const c of chambers) { c.arr /= maxEnd; c.fill /= maxEnd; }
  return { nodes, tunnels, chambers, arr, src, shaftTop, inflow, gallery };
}

// ---------------------------------------------------------------- the cut face: a 2D field on the plane z = 0
// R: signed distance to the nest (m), G: when the cement gets there (0..1), B: kind (0 tunnel, 1 garden, 2 dump,
// 3 queen), A: height inside a chamber (0 at the floor, 1 at the ceiling; -1 in tunnels)
export function cutField(nest, res = 100) {
  const [x0, y0, w, h] = NEST.FIELD;
  const W = Math.round(w * res), H = Math.round(h * res);
  const d = new Float32Array(W * H).fill(9), out = new Float32Array(W * H * 4);
  for (let i = 0; i < W * H; i++) { out[i * 4] = 9; out[i * 4 + 1] = 2; out[i * 4 + 2] = 0; out[i * 4 + 3] = -1; }
  const px = (x) => Math.round((x - x0) * res), py = (y) => Math.round((y - y0) * res);
  const put = (i, j, sd, a, k, u) => {
    const idx = i + j * W, cur = d[idx];
    // a smooth union with what is there (rounded joins); the owner of the closer surface keeps its data
    const hh = Math.max(0.03 - Math.abs(sd - cur), 0) / 0.03;
    if (sd < cur) { out[idx * 4 + 1] = a; out[idx * 4 + 2] = k; out[idx * 4 + 3] = u; }
    d[idx] = Math.min(sd, cur) - hh * hh * 0.03 * 0.25;
  };
  for (const c of nest.chambers) {
    const [cx, cy, cz] = c.c, [rx, ry, rz] = c.r;
    if (Math.abs(cz) >= rz) continue;
    const s = Math.sqrt(1 - (cz / rz) ** 2);            // the slice through the ellipsoid
    const ex = rx * s, ey = ry * s;
    const k = c.kind === 1 ? 2 : c.kind === 2 ? 3 : 1;
    for (let j = Math.max(0, py(cy - ey - 0.05)); j <= Math.min(H - 1, py(cy + ey + 0.05)); j++) {
      const y = y0 + j / res;
      for (let i = Math.max(0, px(cx - ex - 0.05)); i <= Math.min(W - 1, px(cx + ex + 0.05)); i++) {
        const x = x0 + i / res;
        const qx = (x - cx) / ex, qy = (y - cy) / ey;
        const k0 = Math.sqrt(qx * qx + qy * qy), k1 = Math.sqrt(qx * qx / (ex * ex) + qy * qy / (ey * ey));
        const sd = k1 < 1e-9 ? -Math.min(ex, ey) : k0 * (k0 - 1) / k1;
        const u = (y - (cy - ey)) / (2 * ey);
        put(i, j, sd, c.arr + c.fill * Math.max(0, Math.min(1, u)), k, u);
      }
    }
  }
  const N = nest.nodes;
  for (const t of nest.tunnels) {
    for (let s = 1; s < t.n.length; s++) {
      const a = N[t.n[s - 1]], b = N[t.n[s]];
      if (Math.min(Math.abs(a[2]), Math.abs(b[2])) > t.r && a[2] * b[2] > 0) continue;
      const aa = nest.arr[t.n[s - 1]], ab = nest.arr[t.n[s]];
      const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz + 1e-12;
      for (let j = Math.max(0, py(Math.min(a[1], b[1]) - t.r - 0.04)); j <= Math.min(H - 1, py(Math.max(a[1], b[1]) + t.r + 0.04)); j++) {
        const y = y0 + j / res;
        for (let i = Math.max(0, px(Math.min(a[0], b[0]) - t.r - 0.04)); i <= Math.min(W - 1, px(Math.max(a[0], b[0]) + t.r + 0.04)); i++) {
          const x = x0 + i / res;
          const qx = x - a[0], qy = y - a[1], qz = -a[2];
          const u = Math.max(0, Math.min(1, (qx * bx + qy * by + qz * bz) / l2));
          const dx = qx - bx * u, dy = qy - by * u, dz = qz - bz * u;
          put(i, j, Math.sqrt(dx * dx + dy * dy + dz * dz) - t.r, aa + (ab - aa) * u, 0, -1);
        }
      }
    }
  }
  for (let i = 0; i < W * H; i++) out[i * 4] = d[i];
  const half = new Uint16Array(out.length);
  for (let i = 0; i < out.length; i++) half[i] = THREE.DataUtils.toHalfFloat(out[i]);
  const tex = new THREE.DataTexture(half, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return { tex, W, H, data: out };
}

// ---------------------------------------------------------------- geometry: tubes and chamber instances
/** All tunnels as one geometry, with aInfo = (kind, arrival, 0) per vertex. `filter(t)` picks tunnels. */
export function tunnelGeometry(nest, filter = () => true, { radial = 7, scaleR = 1 } = {}) {
  const geos = [];
  const N = nest.nodes;
  for (const t of nest.tunnels) {
    if (!filter(t)) continue;
    const pts = t.n.map((i) => new THREE.Vector3(...N[i]));
    if (pts.length < 2) continue;
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    const seg = Math.max(2, Math.round(pts.length * 1.6));
    const g = new THREE.TubeGeometry(curve, seg, t.r * scaleR, radial, false);
    const n = g.attributes.position.count, info = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) {
      const ring = Math.floor(v / (radial + 1)), u = ring / seg;
      const f = u * (t.n.length - 1), i0 = Math.min(t.n.length - 2, Math.floor(f)), w = f - i0;
      info[v * 3] = t.kind; info[v * 3 + 1] = nest.arr[t.n[i0]] * (1 - w) + nest.arr[t.n[i0 + 1]] * w; info[v * 3 + 2] = 0;
    }
    g.setAttribute('aInfo', new THREE.BufferAttribute(info, 3));
    g.deleteAttribute('uv');
    geos.push(g);
    // round caps at the ends so the cast reads as solid
    for (const end of [pts[0], pts[pts.length - 1]]) {
      const s = new THREE.SphereGeometry(t.r * scaleR, radial + 1, 5);
      s.translate(end.x, end.y, end.z);
      const m = s.attributes.position.count, si = new Float32Array(m * 3);
      const a = end === pts[0] ? nest.arr[t.n[0]] : nest.arr[t.n[t.n.length - 1]];
      for (let v = 0; v < m; v++) { si[v * 3] = t.kind; si[v * 3 + 1] = a; }
      s.setAttribute('aInfo', new THREE.BufferAttribute(si, 3));
      s.deleteAttribute('uv');
      geos.push(s);
    }
  }
  return mergeGeometries(geos);
}

/** An instanced unit sphere per chamber (scaled to the ellipsoid), aInfo = (kind, arrival, seed), aFill = fill time. */
export function chamberInstances(nest, material, filter = () => true, detail = [20, 14]) {
  const list = nest.chambers.filter(filter);
  const geo = new THREE.SphereGeometry(1, detail[0], detail[1]);
  geo.deleteAttribute('uv');
  const mesh = new THREE.InstancedMesh(geo, material, list.length);
  const info = new Float32Array(list.length * 3), fill = new Float32Array(list.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const R = mulberry(5);
  list.forEach((c, i) => {
    e.set(0, 0, 0);                                   // unrotated, so the cut face's holes match exactly
    q.setFromEuler(e);
    m.compose(new THREE.Vector3(...c.c), q, new THREE.Vector3(c.r[0], c.r[1], c.r[2]));
    mesh.setMatrixAt(i, m);
    info[i * 3] = c.kind; info[i * 3 + 1] = c.arr; info[i * 3 + 2] = R();
    fill[i] = c.fill;
  });
  geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 3));
  geo.setAttribute('aFill', new THREE.InstancedBufferAttribute(fill, 1));
  mesh.frustumCulled = false;
  return { mesh, list };
}

// ---------------------------------------------------------------- shared GLSL
export const DIG_GLSL = `
  uniform float uDig, uDigAmp;
  float digLevel(vec2 xz){ return uDig + uDigAmp * (fbm(xz * 0.55 + 7.3) - 0.5) * 2.0; }
`;
export const SOIL_GLSL = `
  uniform vec3 cRed, cOrange, cYellow, cHumus, cLoose;
  // soil colour at a point (metres, ground at y = 0); also a height for bumps
  float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 3; i++){ s += a * vnoise3(p); p = p * 2.03 + 17.1; a *= .5; } return s; }
  vec3 soilColor(vec3 p, float surfY, out float hgt, out float rough){
    float dep = surfY - p.y;
    vec3 ps = p * vec3(1.0, 1.9, 1.0);
    float n1 = fbm3(ps * 1.1);
    float n2 = vnoise3(p * 44.);
    float n3 = vnoise3(p * 10.);
    float strata = 0.5 + 0.5 * sin(p.y * 4.6 + n1 * 5.0);
    vec3 c = mix(cRed, cOrange, smoothstep(0.32, 0.78, n1));
    c = mix(c, cYellow, smoothstep(0.58, 0.86, fbm3(ps * 0.45 + 3.1)) * smoothstep(1.5, 5.5, dep) * 0.7);
    c *= 0.88 + 0.12 * strata;
    c *= 0.8 + 0.32 * n2;
    // quartz grains and dark specks
    float q = smoothstep(0.86, 0.9, vnoise3(p * 63.));
    c = mix(c, vec3(0.62, 0.55, 0.45), q * 0.8);
    c *= 1.0 - 0.45 * smoothstep(0.88, 0.93, vnoise3(p * 81. + 3.));
    // the loose soil of the mound (above the old ground), a thin dark topsoil below the old surface, roots
    float m = smoothstep(-0.01, 0.03, p.y);
    float top = (1.0 - smoothstep(0.03, 0.16 + 0.06 * n3, dep)) * (1.0 - m);
    c = mix(c, cHumus * (0.8 + 0.4 * n2), top * 0.85);
    vec3 loose = cLoose * (0.7 + 0.4 * vnoise3(p * 70.)) * (0.85 + 0.25 * n3);
    c = mix(c, loose, m);
    float root = 1.0 - smoothstep(0.0, 0.035, abs(vnoise3(p * vec3(3.3, 0.9, 3.3)) - 0.5));
    c *= 1.0 - 0.45 * root * (1.0 - smoothstep(0.1, 0.9, dep)) * (1.0 - m);
    hgt = n2 * 0.5 + n3 * 0.5 + q * 0.4 + m * vnoise3(p * 70.);
    rough = 0.92 - 0.1 * q;
    return c;
  }
  vec3 bumpNormal(vec3 n, float h, float k){
    vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition);
    float dhx = dFdx(h), dhy = dFdy(h);
    vec3 r1 = cross(dpdy, n), r2 = cross(n, dpdx);
    float det = dot(dpdx, r1);
    vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
    return normalize(abs(det) * n - k * grad);
  }
`;
export const VNOISE_GLSL = NOISE;

// scenes/3d/lib/gas.js -- the air itself: nitrogen molecules (two atoms each) as grey balls, positive ions crimson, electrons small and blue. Lengths in molecule units. Drawn far too sparse, too
// big and too slow, and it says so on the screen. Four pictures: still air, the avalanche at the wire, one ion's run through the crowd (simulated, tools/gas.py), and the crowd that flows.
import * as THREE from 'three';
import { V3, cl, mix, sm, lin, hsh, mesh } from './common.js';
import { metal } from './materials.js';
import { buildBalls } from './balls.js';
import { buildStream } from './air.js';

export const GREY = [.235, .250, .268], RED = [.30, .013, .026], EL = [.14, .235, .42], R0 = .52;
const TAU = Math.PI * 2, S2 = (i, k) => hsh(i, k) * 2 - 1;
export async function buildGas({ G }) {
  const HIT = {}, g = new THREE.Group(), J = await (await fetch('/assets/phys/gas.json')).json(), B = new Uint16Array(await (await fetch('/assets/phys/gas.bin')).arrayBuffer()), N = J.n, NF = J.nf, lo = J.box.map((b) => b[0]), sz = J.box.map((b) => b[1] - b[0]); const balls = buildBalls(26000, { near: 24, far: 70 }); g.add(balls.mesh);
  // the wire, seen from so near that it is a wall
  const U = { uW: { value: 1 } }, wall = mesh(new THREE.CylinderGeometry(40, 40, 120, 220, 1, true).rotateX(Math.PI / 2), metal({ color: '#6a1620', metalness: .25, roughness: .50, envMapIntensity: .7 }, { tex: G, k: .05, rough: .10, bump: .5, dirt: .12, low: .4, hgt: 'h = h * .6 + .6 * tri(vOP * vec3(.16, .16, .02)).b + .3 * tri(vOP * vec3(.5, .5, .05)).a;' })); g.add(wall);
  for (const [t, i, j, u] of J.hit) for (const k of [i, j]) (HIT[k] ||= []).push([t, u * (i === 0 || j === 0 ? 1.3 : .8)]);
  const axis = (i, t, w = .7) => { const a = TAU * hsh(i, 21) + t * w * S2(i, 22) * 2.2, b = TAU * hsh(i, 23) + t * w * S2(i, 24) * 1.7, c = Math.cos(b); return [c * Math.cos(a), c * Math.sin(a), Math.sin(b)]; };
  const mol = (x, y, z, ax, c, glow = 0, r = R0) => { const d = r * .60; balls.put(x + ax[0] * d, y + ax[1] * d, z + ax[2] * d, r * .82, c, glow); balls.put(x - ax[0] * d, y - ax[1] * d, z - ax[2] * d, r * .82, c, glow); };
  const plus = [];
  /** a slow wander round its own place: three sines per axis, never the same twice */
  const wan = (i, t, a = .55) => [0, 1, 2].map((k) => a * (.6 * Math.sin(t * (.9 + .9 * hsh(i, 30 + k)) + TAU * hsh(i, 33 + k)) + .4 * Math.sin(t * (2.1 + 1.4 * hsh(i, 36 + k)) + TAU * hsh(i, 39 + k))));
  /** a place for each of n molecules in a box, kept apart (best of a few tries) */
  const spread = (n, bx, seed, clear = () => true) => { const P = []; for (let i = 0; i < n; i++) { let best = null, bd = -1; for (let k = 0; k < 7; k++) { const q = bx.map(([a, b], d) => mix(a, b, hsh(i * 7 + k, seed + d))); if (!clear(q)) continue; let d = 1e9; for (let j = Math.max(0, P.length - 1400); j < P.length; j++) { const e = P[j], s = (e[0] - q[0]) ** 2 + (e[1] - q[1]) ** 2 + (e[2] - q[2]) ** 2; if (s < d) d = s; } if (d > bd) { bd = d; best = q; } } if (best) P.push(best); } return P; };

  // ---- 1. still air (neutral), 2. a few red ones in a great crowd
  const still = spread(1500, [[-15, 15], [-20, 20], [-26, 7]], 51), crowd = spread(8200, [[-34, 34], [-52, 52], [-58, 6]], 61);
  // ---- 3. the avalanche: every electron that arrives sets one more free
  const GEN = [[[7.2, .6, 0]], [[1.4, 2.5, -.4], [1.0, -2.0, .5]], [[-4.0, 4.9, .3], [-3.6, 1.3, -.9], [-4.3, -1.3, .8], [-3.8, -4.6, -.3]], [[-8.9, 7.6, -.5], [-8.4, 5.1, .9], [-9.0, 2.7, .2], [-8.5, .6, -1.1], [-9.1, -1.6, .7], [-8.5, -3.6, -.6], [-8.9, -6.0, .5], [-8.5, -8.3, -.2]]], hits = []; GEN.forEach((L, k) => L.forEach((p, i) => hits.push({ p, k, i, from: k ? GEN[k - 1][i >> 1] : [21, 2.2, 1.2] })));
  const av = spread(760, [[-15, 26], [-21, 21], [-20, 6]], 71, (q) => hits.every((h) => (h.p[0] - q[0]) ** 2 + (h.p[1] - q[1]) ** 2 + (h.p[2] - q[2]) ** 2 > 4.4) && hits.every((h) => { const u = cl(((q[0] - h.from[0]) * (h.p[0] - h.from[0]) + (q[1] - h.from[1]) * (h.p[1] - h.from[1])) / ((h.p[0] - h.from[0]) ** 2 + (h.p[1] - h.from[1]) ** 2)), x = mix(h.from[0], h.p[0], u), y = mix(h.from[1], h.p[1], u); return (x - q[0]) ** 2 + (y - q[1]) ** 2 > (q[2] > -2 ? 2.4 : 0); }));
  const fetchF = (i, f, o) => { const q = (f * N + i) * 3; for (let k = 0; k < 3; k++) o[k] = (B[q + k] - 200) / 65000 * sz[k] + lo[k]; }, a0 = [0, 0, 0], a1 = [0, 0, 0];
  const sim = (i, f) => { const k = Math.min(NF - 2, Math.max(0, Math.floor(f))), u = cl(f - k); fetchF(i, k, a0); fetchF(i, k + 1, a1); return [mix(a0[0], a1[0], u), mix(a0[1], a1[1], u), mix(a0[2], a1[2], u)]; };
  const glowOf = (t, L) => { let s = 0; for (const h of L) if (t >= h[0]) s = Math.max(s, Math.exp(-(t - h[0]) * 7) * Math.min(1, h[1] / 9)); return s; };
  /* the wind: when the whole crowd runs one way, it is seen as streaks, the same ones that leave the electrodes in the next shot */
  const WP = Array.from({ length: 260 }, (_, i) => { const y = S2(i, 71) * 50, z = -50 + 62 * hsh(i, 72), a = .5 + 1.1 * hsh(i, 73), f = .05 + .04 * hsh(i, 74), q = 6.3 * hsh(i, 75); return Array.from({ length: 24 }, (_, k) => { const x = -48 + 96 * k / 23; return [x, y + a * Math.sin(x * f + q), z, 26]; }); }), wind = buildStream(WP, { count: 620, seg: 16, cut: .10 }); wind.S.uTail.value = .62; wind.S.uW.value = .13; wind.mesh.visible = false; g.add(wind.mesh);
  let tm = null; /* the electron that is being talked about: the first one, then the upper one of the two */ const elAt = (t) => { if (!tm) return null; const h = t <= tm[0] ? hits[0] : hits[1], T1 = h.k ? tm[1] + .05 * S2(h.i + 9, 45) : tm[0], T0 = h.k ? tm[0] + .05 : T1 - .95, u = (t - T0) / (T1 - T0); if (u < .02 || u > 1) return null; const e = u * u * (1.6 - .6 * u), b = ((h.i % 2) * 2 - 1) * .9 * Math.sin(Math.PI * u); return [mix(h.from[0], h.p[0], e), mix(h.from[1], h.p[1], e) + b * .5, mix(h.from[2], h.p[2], e)]; };
  return { wind: (t, camera, a) => { wind.mesh.visible = a > .004; wind.S.uA.value = .62 * a; if (a > .004) wind.set(t, camera); }, elAt, group: g, balls, J, hits, sim, wall, ionAt: (T) => sim(0, T * J.fps), plus,
    still(t, k = 1) { wall.visible = false; plus.length = 0; balls.U.uFr.value.set(14, 46); balls.begin(); still.forEach((p, i) => { const w = wan(i, t, .8); mol(p[0] + w[0], p[1] + w[1], p[2] + w[2], axis(i, t), GREY, 0, R0 * k); }); balls.end(); },
    /** times: [t1, t2, t3, t4] when each generation is hit; the last electrons run on into the wire */
    avalanche(t, TM, { drift = .8, more = 0 } = {}) { tm = TM; wall.visible = true; wall.position.set(-52.0, 0, 0); plus.length = 0; balls.U.uFr.value.set(26, 74); balls.begin(); av.forEach((p, i) => { const w = wan(i + 900, t, .28); mol(p[0] + w[0], p[1] + w[1], p[2] + w[2], axis(i + 900, t, .4), GREY); });
      for (const h of hits) { const T1 = TM[h.k] + (h.k ? .05 * S2(h.i + h.k * 9, 45) : 0), w = wan(h.i + h.k * 17 + 3000, Math.min(t, T1), .10), d = Math.max(0, t - T1), fl = d > 0 ? Math.exp(-d * 6.5) : 0, x = h.p[0] + (d > 0 ? drift * d * d / (d + .5) : 0), y = h.p[1], ax = axis(h.i + 3000, d > 0 ? T1 + d * 2.4 : t, .4); const on = cl(d * 14); mol(x + w[0], y + w[1], h.p[2] + w[2], ax, GREY.map((c, k) => mix(c, RED[k], on)), on * .10 + 1.1 * fl); if (d > 0) plus.push([x, y, h.p[2], cl(d * 3)]);
        const T0 = h.k ? TM[h.k - 1] + .05 * (h.k > 1 ? S2((h.i >> 1) + (h.k - 1) * 9, 45) : 0) : T1 - .95, fly = (u, f, to) => { const e = u * u * (1.6 - .6 * u), bend = ((h.i % 2) * 2 - 1) * .9 * Math.sin(Math.PI * Math.min(1, u)); return [mix(f[0], to[0], e), mix(f[1], to[1], e) + bend * .5, mix(f[2], to[2], e)]; }, el = (T0, T1, f, to) => { for (let j = 0; j < 30; j++) { const q = (t - j * .004 - T0) / (T1 - T0); if (q <= .02 || q > 1) continue; const p = fly(q, f, to); balls.put(p[0], p[1], p[2], j ? .085 * (1 - j / 30) : .20, EL, j ? .9 : .7); } };
        el(T0, T1, h.from, h.p); if (h.k === GEN.length - 1) for (const s of [-1, 1]) el(T1, T1 + .30 + .08 * hsh(h.i, 47 + s), h.p, [-12.2, h.p[1] + s * (.5 + .5 * hsh(h.i, 48)), h.p[2] + s * .4]); }
      balls.end(); },
    /** the great crowd: one in some hundreds is red. In truth fewer than one in a billion */
    crowd(t, { drift = 0, reds = 11, k = 1 } = {}) { wall.visible = false; plus.length = 0; balls.U.uFr.value.set(44, 104); balls.begin(); crowd.forEach((p, i) => { const red = i % Math.floor(crowd.length / reds) === 77, w = wan(i + 5000, t, .55), dx = drift * (red ? 2.4 : .85 + .3 * hsh(i, 55)); if (red) { p[2] = -4 - 12 * hsh(i, 56); } let x = p[0] + dx + w[0]; x = ((x + 34) % 68 + 68) % 68 - 34; const e = cl((34 - Math.abs(x)) / 1.5); mol(x, p[1] + w[1], p[2] + w[2], axis(i + 5000, t), red ? RED : GREY, red ? .14 : 0, R0 * e * k * (red ? 1.15 : 1)); }); balls.end(); },
    /** the simulated run: T seconds of it */
    /* E: the eye. A molecule between it and the ion shrinks out of the way: the ion is never lost in the crowd */
    run(T, t, E) { wall.visible = false; plus.length = 0; balls.U.uFr.value.set(13, 40); const f = T * J.fps, I = sim(0, f), d = [I[0] - E[0], I[1] - E[1], I[2] - E[2]], dl = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]); balls.begin(); for (let i = 1; i < N; i++) { const p = sim(i, f), q = [p[0] - E[0], p[1] - E[1], p[2] - E[2]], s = (q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / dl, r = Math.sqrt(Math.max(0, q[0] * q[0] + q[1] * q[1] + q[2] * q[2] - s * s)) * dl / Math.max(s, 1), k = cl((1 - sm(dl - s, .95, 1.5) * (1 - sm(r, 1.35, 1.95)) - .32) / .68); if (k > .01) mol(p[0], p[1], p[2], axis(i + 9000, t, .6), k < 1 ? GREY.map((c) => c * (.12 + .88 * k)) : GREY, lit(i, T) * k, R0 * k); } const p = I; mol(p[0], p[1], p[2], axis(7, t, 1.6), RED, .10 + .55 * glowOf(T, J.ion), R0 * 1.16); plus.push([...p, 1]); balls.end(); } };
  function lit(i, T) { const L = HIT[i]; return L ? .75 * glowOf(T, L) : 0; }
}

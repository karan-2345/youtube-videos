// scenes/3d/lib/sim.js -- the drinking bird as physics (no three.js: tools/simexport.mjs runs it in node for the sound). Lengths in cm, masses in g; the
// pivot is the origin of the bird, y runs up its neck and x towards its beak; theta = 0 upright, positive = tipping forward, on to the water.
//   liquid: `up` cm3 of it have been pushed out of the lower bulb into the tube and the head; every level follows from volumes
//   motion: a rigid body on a pivot: gravity on the centre of mass (which moves as the liquid climbs), a little friction, a stop at the glass
export const G = { yB: -5.7, Rb: 1.75, yH: 6.0, Rh: 1.25, rt: .26, end: -6.85, mouth: 4.80, V: 12.3, stop: 1.43, py: 8.6 };
const RHO = 1.33, g = 981, PI = Math.PI;
/** [mass, x, y]: bulb glass, tube, head glass, wet felt with beak and hat, tail */
export const PARTS = [[3.6, 0, G.yB], [2.6, 0, -.9], [3.2, 0, G.yH], [8.0, .52, 6.15], [.35, -2.4, -5.6]];
const M0 = PARTS.reduce((a, p) => a + p[0], 0), M = M0 + G.V * RHO, I0 = PARTS.reduce((a, [m, x, y]) => a + m * (x * x + y * y), 0);
export const cap = (h, R) => PI * h * h * (3 * R - h) / 3;
/** height of the liquid's surface above the centre of a round bulb of radius R holding v cm3 */
export function level(v, R) { let a = 0, b = 2 * R; for (let i = 0; i < 40; i++) { const h = (a + b) / 2; cap(h, R) < v ? (a = h) : (b = h); } return (a + b) / 2 - R; }
/** where the liquid is: bulb level (above the bulb's centre), top of the column (on the neck's axis), pool in the head */
export function liquid(up) { const lv = level(G.V - up, G.Rb), y0 = G.yB + lv, A = PI * G.rt * G.rt, full = A * (G.mouth - y0), top = Math.min(G.mouth, y0 + up / A), pool = Math.max(0, up - full); return { lv, top, pool, plv: level(pool, G.Rh), full }; }
/** centre of mass, upright bird, with its liquid */
export function com(up) { const q = liquid(up), hb = q.lv + G.Rb, zc = 3 * (2 * G.Rb - hb) ** 2 / (4 * (3 * G.Rb - hb)), A = PI * G.rt * G.rt, y0 = G.yB + q.lv, mc = A * (q.top - y0) * RHO, hp = q.plv + G.Rh, zp = hp > 1e-3 ? 3 * (2 * G.Rh - hp) ** 2 / (4 * (3 * G.Rh - hp)) : 0;
  let x = 0, y = 0; for (const [m, a, b] of PARTS) { x += m * a; y += m * b; }
  y += (G.V - up) * RHO * (G.yB - zc) + mc * (y0 + q.top) / 2 + q.pool * RHO * (G.yH - zp); return { x: x / M, y: y / M }; }
const inertia = (up) => { const q = liquid(up); return I0 + 60 + (G.V - up) * RHO * 33 + q.pool * RHO * 26 + (up - q.pool) * RHO * 14; };
const T = []; for (let i = 0; i <= 200; i++) { const u = 8 * i / 200, c = com(u); T.push([c.x, c.y, inertia(u)]); }
const tab = (u, k) => { const f = Math.min(199.999, Math.max(0, u / 8 * 200)), i = Math.floor(f); return T[i][k] + (T[i + 1][k] - T[i][k]) * (f - i); };

const HZ = 240;
/** run it from t0 to t1. up(t, s) -> cm3 raised; returns a sampler s(t) -> { th, om, al, up, sl } and the times it touches the water */
export function run({ t0, t1, th = 0, om = 0, up, damp = .75, bias = 1, held = null }) {
  const n = Math.ceil((t1 - t0) * HZ) + 2, R = new Float32Array(n * 5), S = 8, dt = 1 / HZ / S, hits = [], s = { t: t0, th, om, hit: null, hits }; let sl = 0, sv = 0, al = 0, touching = false;
  for (let i = 0; i < n; i++) {
    const U0 = up(s.t, s); R.set([s.th, s.om, al, U0, sl], i * 5);
    for (let k = 0; k < S; k++) { const u = up(s.t, s), X = tab(u, 0) * bias, Y = tab(u, 1), I = tab(u, 2);
      al = M * g * (Y * Math.sin(s.th) + X * Math.cos(s.th)) / I - (typeof damp === 'function' ? damp(s.t) : damp) * s.om; s.om += al * dt; s.th += s.om * dt;
      if (held && s.hit !== null && s.t < held) { const u = s.t - s.hit; s.th = G.stop - .055 * Math.abs(Math.sin(u * 5.2)) * Math.exp(-u * 2.6); s.om = 0; al = 0; }      // slowed down: it lies on the glass until the liquid has run back
      if (s.th > G.stop) { if (!touching) { hits.push(s.t); s.hit = s.t; touching = true; } s.th = G.stop; s.om = s.om > .4 ? -s.om * .16 : 0; } else if (s.th < G.stop - .25) touching = false;
      // the liquid's surface swings like a small pendulum of its own, pushed by the bulb's sideways acceleration
      const ax = -G.yB * -al * Math.cos(s.th) * -1, eq = Math.max(-.55, Math.min(.55, Math.atan2(ax, g) * 1.0)); sv += (-(21 * 21) * (sl - eq) - 5.5 * sv) * dt; sl += sv * dt; s.t += dt; } }
  const f = (t) => { const x = Math.min(n - 1.001, Math.max(0, (t - t0) * HZ)), i = Math.floor(x), u = x - i, q = (k) => R[i * 5 + k] + (R[i * 5 + 5 + k] - R[i * 5 + k]) * u; return { th: q(0), om: q(1), al: q(2), up: q(3), sl: q(4) }; };
  f.hits = hits; f.t0 = t0; f.t1 = t1; return f;
}

const cl = (x) => Math.min(1, Math.max(0, x)), sm = (t, a, b) => { const u = cl((t - a) / (b - a)); return u * u * (3 - 2 * u); };
/** a bird left to itself, sped up so that it drinks every P seconds: f(phase since it touched the water) */
export function cycle(P = 4) {
  const DR = [.24, .92], build = (rise) => { const h = []; const r = run({ t0: 0, t1: P * 9, th: .2, damp: 2.1, up: (t, s) => { const u = s.hit === null ? 9 : t - s.hit; if (s.hit === null) return UMAX * sm(t, .2, 1.6); return u < DR[1] ? UMAX * (1 - sm(u, DR[0], DR[1])) : UMAX * Math.min(1.08, Math.pow(cl((u - DR[1] - .1) / rise), .85) * 1.08); } }); return r; };
  let a = 1.0, b = P; for (let i = 0; i < 16; i++) { const r = (a + b) / 2, h = build(r).hits, m = h.length; (h[m - 1] - h[2]) / (m - 3) > P ? (b = r) : (a = r); }
  const r = build((a + b) / 2), h = r.hits, H = h[h.length - 2]; const f = (ph) => { const u = ((ph % P) + P) % P, w = u > P - .12 ? (u - P + .12) / .12 : 0, p = r(H + u); if (w > 0) { const q = r(h[h.length - 1] - P + u); for (const k in p) p[k] += (q[k] - p[k]) * w; } p.ph = u; p.drain = sm(u, DR[0], DR[1]) * (u < 1.6 ? 1 : 0); return p; }; f.period = (h[h.length - 1] - h[2]) / (h.length - 3); f.P = P; return f;
}
export const UMAX = 5.75;

/** the whole film: pose(t) for every shot, on the script's own word times */
export function film(A, D) {
  const cy = cycle(4), HIT = .56, at = (t) => cy(t - HIT), out = {};
  // the long story, slowed down: at rest while the head is looked at, then the liquid climbs on the words, it tips, drains and swings back
  const c0 = A.pushes, c1 = A.climbs_e, c2 = A.topheavy_e, d0 = A.liquid3 - .05, d1 = A.down_e + .10;
  const up = (k) => (t) => (t < c0 ? .10 + .14 * sm(t, A.cool, c0) : t < c1 ? .24 + (2.55 - .24) * Math.pow(cl((t - c0) / (c1 - c0)), 1.25) : t < d0 - 2.4 ? 2.55 + (UMAX * k - 2.55) * Math.pow(cl((t - c1) / (c2 - c1)), .9) : UMAX * k * (1 - .30 * sm(t, d0 - 2.4, d0) - .70 * sm(t, d0, d1)));
  let a = .80, b = 1.25, S; const want = A.over + .36, held = A.back + .12;
  for (let i = 0; i < 22; i++) { const k = (a + b) / 2; S = run({ t0: A.sealed - 1, t1: A.engine + 1, th: .10, om: 0, damp: (t) => (t > held ? 1.7 + 5 * (1 - sm(t, held + .1, held + 1.0)) : 1.5), up: up(k), held }); (S.hits[0] ?? 99) > want ? (a = k) : (b = k); }
  // the dry bird: still. The bird under the jar: rocks less and less
  const still = run({ t0: A.limits - 1, t1: A.last + 1, th: .16, damp: 1.35, up: () => .10 });
  const jar = run({ t0: A.air2 - .4, t1: A.last + 1, th: .36, damp: 1.35, up: () => .10 });
  // the glass body on its own, tilted to and fro so that its liquid runs from side to side
  const W = 2 * Math.PI / 1.75, tz = A.red - .75; const tilt = (t) => { const e = sm(t, tz, tz + .8), th = .50 * e * Math.sin(W * (t - tz)), al = -.50 * e * W * W * Math.sin(W * (t - tz)); return { th, om: 0, al, up: .02, sl: .55 * e * Math.sin(W * (t - tz) - .9) * .5 }; };
  out.jar = jar; out.tilt = tilt; out.cy = at; out.story = S; out.still = still; out.HIT = HIT; out.P = 4; return out;
}

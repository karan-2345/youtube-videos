// scenes/3d/lib/plugs.js -- what the water and the air do inside the turning pipe, solved, not drawn. Plain JS, so tools/plugcheck.mjs runs the same code.
// The pipe is a line on the wheel: from the open mouth (angle 0, radius R0) it winds inwards n loops, then curls to the axle. Every gulp of water is a plug
// with a fixed length, the air trapped between two plugs keeps its amount (pressure x length), and each plug slides until the pressure behind it, the pressure
// in front of it and the height of its two ends balance (heights and pressures in metres of water).
//   path(n) -> { len, s(a), a(s), xy(s), R(a), aEnd }        simulate({ n, th, H, t0, t1, ... }) -> { at(t) }
export const R0 = 1.35, PITCH = .145, CURL = 1.55, RH = .13, LEVEL = -1.08, WATER = .36, LW = WATER * 2 * Math.PI * R0, P0 = 3.6;      // P0: 10.3 m in reality; smaller, the squeeze shows (labelled in the film)
const TAU = 2 * Math.PI, cl = (x) => Math.min(1, Math.max(0, x)), S = (u) => { u = cl(u); return u * u * (3 - 2 * u); };

const cache = new Map();
export function path(n) {
  const key = Math.round(n * 2000) / 2000; if (cache.has(key)) return cache.get(key); if (cache.size > 400) cache.clear();
  const aEnd = key * TAU, aMax = aEnd + CURL, base = (a) => R0 - PITCH * a / TAU, re = base(aMax), R = (a) => (a <= aEnd ? base(a) : base(a) - (re - RH) * S((a - aEnd) / CURL));      // the same line as GLSL_PATH in wheel.js
  const N = Math.ceil(260 * (key + .4)), da = aMax / N, T = new Float64Array(N + 1); let px = R(0), py = 0;
  for (let i = 1; i <= N; i++) { const a = i * da, r = R(a), x = r * Math.cos(a), y = -r * Math.sin(a); T[i] = T[i - 1] + Math.sqrt((x - px) ** 2 + (y - py) ** 2); px = x; py = y; }
  const len = T[N], s = (a) => { const f = cl(a / aMax) * N, i = Math.min(N - 1, Math.floor(f)); return T[i] + (T[i + 1] - T[i]) * (f - i); };
  const a = (q) => { if (q <= 0) return 0; if (q >= len) return aMax; let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; T[m] <= q ? lo = m : hi = m; } return (lo + (q - T[lo]) / (T[hi] - T[lo] || 1)) * da; };
  const o = { n: key, len, s, a, R, aEnd, aMax, /** height of the pipe at arc length q when the wheel stands at th */ y: (q, th) => { const u = a(q); return R(u) * Math.sin(th - u); } }; cache.set(key, o); return o;
}

/** n: loops, a number or n(t); th(t): the wheel's angle (counter-clockwise, the mouth's place), good for any earlier t too; H(t): the water that pushes back at the axle
 *  drink: false = the mouth stays dry; state: plugs to start with [[sOuter, sInner], ...] */
export function simulate({ n, th, H, t0, t1, pre = 40, drink = true, K = 9, vMax = 5, rec = 120, lw = LW, start = null, amount = null, sub = 6 }) {
  const N = typeof n === 'function' ? n : () => n, D = 1 / rec / sub, out = []; const dr = typeof drink === 'function' ? drink : () => drink;
  // plugs[0] is the innermost. each: { a: outer end, b: inner end, n: the air behind it (towards the mouth) once it is trapped, fill, id }
  let plugs = (start || []).map(([a, b], i) => ({ a, b, full: true, id: i })), id = plugs.length, feeding = null, spill = 0, spilt = 0; const T0 = start ? t0 : t0 - pre;
  const wet = (x) => R0 * Math.sin(x) < LEVEL + .02, FR = (psi) => cl((psi + 2.216) / 2.02);      // the scoop: it dips at -127 degrees and has poured its load in by -11
  let was = false; const steps = Math.round((t1 - T0) / D), first = Math.round((t0 - T0) / D);
  for (let k = 0; k <= steps; k++) { const t = T0 + k * D, w = th(t), p = path(N(t)), len = p.len, h = H(t) * (start ? 1 : S((t - T0) / (pre * .6)));      // the hill pipe fills slowly at first, or the empty pump is blown out backwards
    if (k >= first && (k - first) % sub === 0) { const P = []; let pa = null; plugs.forEach((q, i) => { P.push({ a: q.a, b: Math.min(q.b, len), id: q.id, ya: p.y(Math.max(0, q.a), w), yb: p.y(Math.min(q.b, len), w), pr: q.pr || 0 }); }); out.push({ P, spill, spilt, len, n: p.n, w }); }
    const psi = ((w + Math.PI) % TAU + TAU) % TAU - Math.PI, inW = wet(w) && dr(t);
    if (inW && !was) { const last = plugs[plugs.length - 1]; if (last && last.trap === undefined) last.trap = Math.max(.05, last.a) * P0; feeding = { a: 0, b: .001, id: id++, load: 0 }; plugs.push(feeding); } was = inW;
    if (feeding) { const want = lw * FR(psi); if (psi > -.19) { feeding.full = true; feeding = null; } else { const add = Math.max(0, want - feeding.load); feeding.b += add; feeding.load = want; } }
    // pressures: air between plug i (deeper) and plug i + 1; before the first plug the axle's own
    const m = plugs.length, pr = new Array(m + 1); pr[0] = P0 + h; for (let i = 0; i < m; i++) { const q = plugs[i], nx = plugs[i + 1]; if (!nx) { pr[i + 1] = P0; continue; } const L = Math.max(.04, q.a - nx.b); pr[i + 1] = q.trap !== undefined ? q.trap / L : P0; }
    spill = 0; for (let i = 0; i < m; i++) { const q = plugs[i], F = pr[i + 1] + p.y(Math.max(0, q.a), w) - p.y(Math.min(q.b, len), w) - pr[i]; let v = Math.max(-vMax, Math.min(vMax, K * F)); if (q === feeding && v < 0) v = 0; q.a += v * D; q.b += v * D; q.pr = pr[i] - P0; if (q === feeding) { q.a = Math.max(0, q.a); } if (q.a < 0) { spill += -q.a / D; spilt += -q.a; q.a = 0; } }
    plugs = plugs.filter((q) => q === feeding || (q.a < len - .002 && q.b > q.a + .004)); if (feeding && !plugs.includes(feeding)) feeding = null;
  }
  const n_ = out.length;
  return { t0, t1, rec, frames: out, at(t) { const f = Math.min(n_ - 1.0001, Math.max(0, (t - t0) * rec)), i = Math.floor(f), u = f - i, A = out[i], B = out[i + 1], P = []; for (const q of A.P) { const r = B.P.find((x) => x.id === q.id) || q; const g = (k) => q[k] + (r[k] - q[k]) * u; P.push({ id: q.id, a: g('a'), b: g('b'), ya: g('ya'), yb: g('yb'), pr: g('pr') }); } return { P, len: A.len, spill: A.spill + (B.spill - A.spill) * u, spilt: A.spilt + (B.spilt - A.spilt) * u, n: A.n }; } };
}

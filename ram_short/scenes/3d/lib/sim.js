// scenes/3d/lib/sim.js -- the ram's motion as data: valves, water speeds, levels and pressure at every moment of the film.
// Two ways of running: by hand (a list of strokes: the gate opens, then slams) and by itself (one beat = one unit of the
// beat clock; 0 .. .62 the water runs and spills, .62 the waste valve slams, .62 .. .80 water goes up, .80 .. .90 recoil).
//   buildSim(A, D, shots) -> { at(t), layers(t), beat(t), phase: { ... } }
const cl = (x) => Math.min(1, Math.max(0, x)), sm = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const UMAX = 1.7, SLAM = .62, SHUT = .80, REOPEN = .86;

// ---------------------------------------------------------------- one beat by itself, as functions of the phase p in 0 .. 1
export const ram = {
  waste(p) { if (p < .48) return 1; if (p < SLAM) { const u = (p - .48) / (SLAM - .48); return 1 - Math.pow(u, 3.2); } if (p < REOPEN) return 0; const u = (p - REOPEN) / .075; return u < 1 ? u * u : 1 - .10 * Math.abs(Math.sin((p - REOPEN - .075) * 38)) * Math.exp(-(p - REOPEN - .075) * 30); },
  uA(p) { if (p >= SLAM && p < SHUT) return 0; if (p >= SHUT && p < .90) return -.16 * UMAX * Math.sin((p - SHUT) / .10 * Math.PI); const e = ((p - .90 + 1) % 1) / .72; return UMAX * (1 - Math.exp(-2.4 * e)) / (1 - Math.exp(-2.4)) * (p < SLAM ? 1 - sm(.597, SLAM, p) : 1); },
  uB(p) { return p >= SLAM && p < SHUT ? .62 * UMAX * (1 - (p - SLAM) / (SHUT - SLAM)) : 0; },
  check(p) { return p < SLAM || p > SHUT + .012 ? 0 : sm(SLAM, SLAM + .022, p) * (1 - sm(SHUT - .03, SHUT + .012, p)); },
  press(p) { return p < SLAM - .002 || p > SHUT + .03 ? 0 : sm(SLAM - .002, SLAM + .01, p) * (.62 + .38 * Math.exp(-(p - SLAM) * 26)) * (1 - sm(SHUT - .045, SHUT + .03, p)); },
  level(p) { const up = p < SLAM ? 0 : p < SHUT ? (() => { const x = (p - SLAM) / (SHUT - SLAM); return 2 * x - x * x; })() : 1; return up - p; },          // rises in the stroke, sinks evenly the rest of the time
};

export function buildSim(A, D, { auto, strokes, stage, riser }) {
  const HZ = 240, N = Math.ceil((D + .1) * HZ) + 2;
  const seg = (t) => { for (const s of auto) if (t >= s.t0 && t < s.t1) return s; return null; };
  const beat = (t) => { const s = seg(t); if (!s) return null; if (s.fn) return s.fn(t); const K = s.keys; if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return K[i - 1][1] + (K[i][1] - K[i - 1][1]) * (t - K[i - 1][0]) / (K[i][0] - K[i - 1][0]); return K[K.length - 1][1]; };
  const E = strokes;                                                        // [{ open, slam, up: seconds, lift: metres }]
  const gate = (t) => { let g = 0; for (const s of E) if (t >= s.open && t < s.slam + .3) g = Math.max(g, sm(s.open, s.open + (s.fast ? .07 : .14), t) * (1 - Math.pow(cl((t - s.slam + .085) / .085), 2))); return g; };
  function raw(t) {
    const b = beat(t);
    if (b !== null) { const p = ((b % 1) + 1) % 1, db = (beat(Math.min(D, t + .002)) - beat(Math.max(0, t - .002))) / .004, k = Math.max(0, Math.min(db || 0, 4));
      return { auto: true, b, p, rate: k, gate: 0, waste: ram.waste(p), uA: ram.uA(p) * k, uB: ram.uB(p) * k, uC: .85 * k, check: ram.check(p), press: ram.press(p), since: p >= SLAM ? (p - SLAM) : 9, levD: .80 + .055 * ram.level(p), levR: 9, tail: 1, wave: p >= SLAM && p < SHUT ? Math.exp(-(p - SLAM) * 30) : 0 }; }
    const g = gate(t); let last = null, next = null; for (const s of E) { if (s.slam <= t) last = s; else { next = s; break; } }
    const since = last ? t - last.slam : 9, cur = next && t >= next.open ? next : null; let uA = 0; if (cur) uA = UMAX * (cur.speed || 1) * (1 - Math.exp(-(t - cur.open + (cur.run || 0)) / .26)) * Math.min(1, g * 1.2);
    let uB = 0, chk = 0; if (last && last.up && since < last.up) { const x = since / last.up; uB = (last.vB || 1.6) * (1 - x); chk = sm(0, .025, since) * (1 - sm(last.up - .04, last.up, since)); }
    const st = stage(t); let levR = .165, levD = 9; if (riser && st === 'riser') { levR = riser(t); uB = (riser(t + .004) - riser(t - .004)) / .008; } if (st === 'check') { levR = last?.base ?? .9; for (const s of E) if (s.lift && s.slam <= t) { const w = s.rise || .30, x = (t - s.slam) / w; levR = s.base0 + s.lift * (x < 1 ? 1 - Math.pow(1 - x, 2.6) : 1 + .035 * Math.exp(-(t - s.slam - w) * 7) * Math.sin((t - s.slam - w) * 26)); } }
    if (st === 'domegate') { levD = .70; for (const s of E) if (s.squeeze && s.slam <= t) { const q = t - s.slam; levD += s.squeeze * (1 - Math.exp(-q / .07)) * Math.exp(-q / (s.relax || .55)); } }
    const pr = last && !last.quiet ? Math.exp(-Math.max(0, since - (last.keep ?? last.up ?? 0)) / (last.hold || .16)) : 0;
    return { auto: false, gate: g, waste: 0, uA, uB, uC: st === 'domegate' ? .8 : 0, check: chk, press: cl(pr), since, levR, levD, tail: g > .02 ? 1 : 0, wave: last ? Math.exp(-since * (last.waveK || 9)) : 0, rate: 1 };
  }
  const dA = new Float64Array(N), dB = new Float64Array(N), dC = new Float64Array(N), S = new Float64Array(N); let pr = raw(0);
  for (let i = 1; i < N; i++) { const c = raw(Math.min(i / HZ, D)); dA[i] = dA[i - 1] + (pr.uA + c.uA) / 2 / HZ; dB[i] = dB[i - 1] + (pr.uB + c.uB) / 2 / HZ; dC[i] = dC[i - 1] + (pr.uC + c.uC) / 2 / HZ; S[i] = S[i - 1] + (Math.abs(c.uA) + Math.abs(c.uB) + .5 * Math.abs(c.uC)) / HZ; pr = c; }
  const lin = (a, t) => { const x = Math.min(N - 1.001, Math.max(0, t * HZ)), i = Math.floor(x); return a[i] + (a[i + 1] - a[i]) * (x - i); };
  const inv = (s) => { if (s <= 0) return 0; if (s >= S[N - 1]) return (N - 2) / HZ; let a = 0, b = N - 1; while (b - a > 1) { const m = (a + b) >> 1; if (S[m] < s) a = m; else b = m; } return (a + (s - S[a]) / Math.max(S[b] - S[a], 1e-12)) / HZ; };
  const LP = .15;
  return { at: raw, beat, dA: (t) => lin(dA, t), dB: (t) => lin(dB, t), dC: (t) => lin(dC, t),
    layers(t) { const s = lin(S, t) / LP, r = raw(t), m = { w: [], k: [], v: [r.uA, r.uB, r.uC] }; for (const k of [0, 1]) { const q = s + k / 2, n = Math.floor(q), f = q - n, tm = inv((n - k / 2 + .5) * LP); m['o' + k] = [lin(dA, t) - lin(dA, tm), lin(dB, t) - lin(dB, tm), lin(dC, t) - lin(dC, tm)]; m.w.push(1 - Math.abs(2 * f - 1)); m.k.push(n * 1.618 + k * .5); } return m; } };
}

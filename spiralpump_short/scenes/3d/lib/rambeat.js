// scenes/3d/lib/rambeat.js -- one beat of a hydraulic ram by itself (from ram_short's sim.js), p = 0 .. 1: the water runs and spills, the valve slams at SLAM
const cl = (x) => Math.min(1, Math.max(0, x)), sm = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); };
export const UMAX = 1.7, SLAM = .62, SHUT = .80, REOPEN = .86;
export const beat = {
  waste(p) { if (p < .48) return 1; if (p < SLAM) { const u = (p - .48) / (SLAM - .48); return 1 - Math.pow(u, 3.2); } if (p < REOPEN) return 0; const u = (p - REOPEN) / .075; return u < 1 ? u * u : 1 - .10 * Math.abs(Math.sin((p - REOPEN - .075) * 38)) * Math.exp(-(p - REOPEN - .075) * 30); },
  uA(p) { if (p >= SLAM && p < SHUT) return 0; if (p >= SHUT && p < .90) return -.16 * UMAX * Math.sin((p - SHUT) / .10 * Math.PI); const e = ((p - .90 + 1) % 1) / .72; return UMAX * (1 - Math.exp(-2.4 * e)) / (1 - Math.exp(-2.4)) * (p < SLAM ? 1 - sm(.597, SLAM, p) : 1); },
  check(p) { return p < SLAM || p > SHUT + .012 ? 0 : sm(SLAM, SLAM + .022, p) * (1 - sm(SHUT - .03, SHUT + .012, p)); },
};

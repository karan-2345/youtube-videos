// scenes/3d/lib/plan.js -- the trompe's plan, one set of numbers (metres) for the landscape, the cutaway, the bubbles and the sound.
// x to the right, y up, the cut runs through z = 0. Upper pool at y = 0, river below the falls at y = -5, chamber 40 m under it.
import { vnoise, fbm } from './common.js';

export const YU = 0, YL = -5, LC = -43.4;                                          // the pool, the river below the falls, the water in the chamber
export const XD = -1.5, RD = .78, TH = .07, RB = 1.6, YB = -.10, YT = -2.4, YP = -45.2;   // the down pipe: axis, inside radius, wall, bell mouth, its crest, its throat, its lower end
export const XR = 4.3, RR = .95, XA = -4.6, RA = .13;                              // the second shaft; the air main
export const CH = { x0: -5.6, x1: 2.2, y0: -47.5, y1: -39.5, z: 3.2 };             // the chamber
export const LIP = -44.7;                                                          // the rock lip that keeps the air from leaving with the water
export const VD = 2.7, VB = .3;                                                    // m/s: the water in the down pipe, and how fast a bubble rises
/** how much smaller a bubble's width is at height y (Boyle: volume ~ 1 / pressure) */
export const squeeze = (y) => Math.cbrt(1 / (1 + Math.max(0, -y) / 10.33));

const cl = (x) => Math.min(1, Math.max(0, x)), sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, mix = (a, b, u) => a + (b - a) * u;
/** the edge the river falls over: x of the edge at depth z */
export const lipx = (z) => 1.9 + .95 * Math.max(0, -1.6 - z) + .34 * (fbm(z * .55 + 9, 2.7) - .47) * 2;
export const NL = [.725, .689];                                                    // the way the water leaves it (x, z)
// the two rivers as chains of capsules: [x, z, radius, level]
const U = [[[-1.5, -.3, 2.5, 0], [0, -3.3, 2.5, 0], [6.4, -9.9, 2.6, 0]], [[2.0, -6.2, 2.6, 0], [-1.5, -15, 2.0, .35], [-9, -27, 2.2, 1.9], [-20, -42, 2.4, 5.5], [-34, -62, 2.6, 12]]];
const L = [[[2.9, -.5, 2.4, YL], [9.2, -7.4, 2.4, YL]], [[4.0, .2, 2.7, YL], [8.6, 4.4, 2.6, YL - .1], [16, 10, 2.8, -6.2], [32, 20, 3.4, -9], [60, 36, 4, -13]]];
/** [distance outside the river (negative in it), its level, chain, place along the chain] */
function basin(C, x, z) { let q = 1e9, lv = 0, ci = 0, u = 0, w = 0, acc = 0; C.forEach((P, c) => { for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], dx = b[0] - a[0], dz = b[1] - a[1]; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz); t = cl(t); const ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = Math.sqrt(ex * ex + ez * ez) - mix(a[2], b[2], t); const k = Math.exp(-Math.max(d, -2) * 2.2); w += k; acc += k * mix(a[3], b[3], t); if (d < q) { q = d; ci = c; u = i + t; } } }); return [q, acc / w, ci, u]; }
export const upper = (x, z) => basin(U, x, z), lower = (x, z) => basin(L, x, z), CHAIN_U = U, CHAIN_L = L;
/** distance past the edge: negative on the high side */
export const past = (x, z) => (x - lipx(z)) * (z < -1.6 ? .725 : 1);

/** the ground */
export function height(x, z) {
  const back = Math.max(0, -z - 4), r = Math.sqrt(x * x + z * z), flat = sm(15, 9, Math.abs(x + 9) + Math.max(0, Math.abs(z + .5) - 4.5) * 1.6);
  let up = .34 + .050 * back + .0011 * back * back + (fbm(x * .055 + 3, z * .055) - .47) * 11 * sm(8, 44, r) + (fbm(x * .24, z * .24 + 9) - .47) * 1.5 * sm(3, 12, r) * (1 - .85 * flat) + .10 * (fbm(x * .9, z * .9) - .47);
  up += sm(10, 34, x) * 3.2 + sm(-14, -40, x) * 4; up = Math.max(up, .22);
  const dl = past(x, z) + .5 * (vnoise(x * 1.7 + 3, z * 1.7) - .5);
  const [qu, lu] = upper(x, z), [ql, ll] = lower(x, z);
  let hi = up; { const lvl = lu, n = .22 * (fbm(x * 1.3, z * 1.3 + 4) - .47), q = qu + n, bed = lvl - .22 - .95 * sm(.0, -1.3, q) + .13 * vnoise(x * 1.9, z * 1.9), edge = lvl + .16 + .5 * Math.max(0, q) + .10 * q * q, sill = lvl - .34 + .16 * (vnoise(x * 2.3, z * 2.3) - .3); const inn = q < 0 ? mix(lvl + .1, q > -.35 ? mix(lvl + .1, bed, sm(0, -.35, q)) : bed, 1) : Math.min(hi, edge); hi = q < 0 ? inn : mix(inn, hi, sm(1.5, 5, q)); if (q < 0) hi = Math.max(hi, mix(-9, sill, sm(-1.3, -.15, dl))); }
  let lo = up; { const n = .30 * (fbm(x * 1.1 + 7, z * 1.1) - .47), q = ql + n, bed = ll - .25 - 1.05 * sm(.0, -1.4, q) + .16 * vnoise(x * 1.6 + 5, z * 1.6), side = ll + .10 + 1.25 * Math.max(0, q) + .05 * q * q + 1.1 * (fbm(x * .55 + 2, z * .55) - .47) * sm(.3, 2.5, q), k = 1.2, h = cl(.5 + .5 * (up - side) / k); lo = q < 0 ? (q > -.4 ? mix(ll + .08, bed, sm(0, -.4, q)) : bed) : mix(up, side, h) - k * h * (1 - h); }
  const u = sm(-.10, .55, dl); let h = mix(hi, lo, u); if (dl < 3 && dl > -.6 && u > .02) h += .30 * (fbm(x * 1.4 + z * 1.1, h * 1.2) - .47) * 4 * u * (1 - u);
  return h;
}

/** the surface of the pool where it runs into the bell mouth: metres below 0 at distance r from the pipe's axis */
export const funnel = (r) => (r > RB ? -.10 * Math.exp(-(r - RB) * 1.7) : -.10 - .95 * sm(RB, .92, r));
export const rBell = (y) => (y > YT ? RD + (RB - RD) * Math.pow(Math.min(1, (y - YT) / (YB - YT)), 2.2) : RD) + .42 * sm(YP + 1.0, YP, y) ** 2;

// ---------------------------------------------------------------- the same plan for the shaders: every hole in the rock as one signed distance (negative inside)
const f = (x) => x.toFixed(4);
export const PLAN = `
  uniform float uC, uPipe, uBell, uCh, uRis, uPas, uMain; uniform sampler2D tH, tNz;
  const float XD = ${f(XD)}, RD = ${f(RD)}, TH = ${f(TH)}, RB = ${f(RB)}, YB = ${f(YB)}, YT = ${f(YT)}, YP = ${f(YP)}, XR = ${f(XR)}, RR = ${f(RR)}, XA = ${f(XA)}, RA = ${f(RA)}, YL = ${f(YL)}, LIPY = ${f(LIP)};
  float groundH(vec2 q){ return texture2D(tH, vec2((q.x + 24.) / 48., (q.y + 8.) / 16.)).r; }
  float rBell(float y){ float r = RD; if (y > YT) r += (RB - RD) * uBell * pow(min(1., (y - YT) / (YB - YT)), 2.2); float e = clamp((YP + 1. - y) / 1., 0., 1.); e = e * e * (3. - 2. * e); return r + .42 * e * e * step(uPipe, YP + .05); }
  float nz(vec3 p){ return texture2D(tNz, p.xy * .11 + p.z * vec2(.07, .13)).r - .5 + .35 * (texture2D(tNz, p.xy * .43 + p.z * vec2(.31, .17)).g - .5); }
  float dChamber(vec3 p){ if (uCh < .005) return 9.; vec2 c = mix(vec2(XD, -45.), vec2(${f((CH.x0 + CH.x1) / 2)}, ${f((CH.y0 + CH.y1) / 2)}), uCh), h = vec2(${f((CH.x1 - CH.x0) / 2)}, ${f((CH.y1 - CH.y0) / 2)}) * uCh; float k = smoothstep(-1., 1., (p.y - c.y) / h.y), r = mix(.7, 2.5, k) * uCh; vec3 q = vec3(abs(p.xy - c) - h, abs(p.z) - ${f(CH.z)} * uCh) + r; return length(max(q, 0.)) - r + min(max(q.x, max(q.y, q.z)), 0.) - .42 * nz(p) * uCh; }
  float dPass(vec3 p){ if (uPas < .01) return 9.; float x0 = ${f(CH.x1 - .8)}, x1 = mix(x0, XR + .3, uPas); vec3 c = vec3((x0 + x1) * .5, ${f((CH.y0 + LIP) / 2)}, 0.), q = abs(p - c) - vec3((x1 - x0) * .5, ${f((LIP - CH.y0) / 2)}, 1.15) + .5; return length(max(q, 0.)) - .5 + min(max(q.x, max(q.y, q.z)), 0.) - .30 * nz(p); }
  float dRiser(vec3 p){ if (uRis < ${f(CH.y0 + .2)}) return 9.; float r = RR + .30 * nz(p * 1.3) + .55 * smoothstep(YL - 2.2, YL - 1.2, p.y); return max(length(p.xz - vec2(XR, 0.)) - r, max(${f(CH.y0 + .1)} - p.y, p.y - uRis)); }
  float dMain(vec3 p){ return uMain < .01 ? 9. : max(length(p.xz - vec2(XA, 0.)) - RA, max(-41.5 - p.y, p.y - mix(-41.5, 1.2, uMain))); }
  float dPipe(vec3 p){ float d = length(p.xz - vec2(XD, 0.)) - rBell(p.y); return max(d, max(uPipe - p.y, p.y - .6)); }                       // the inside of the down pipe
  float dShell(vec3 p){ float r = rBell(p.y); return max(abs(length(p.xz - vec2(XD, 0.)) - r - TH * .5) - TH * .5, max(uPipe - p.y, p.y - YB)); }
  float dMainShell(vec3 p){ return uMain < .01 ? 9. : max(abs(length(p.xz - vec2(XA, 0.)) - RA - .022) - .022, max(-40.6 - p.y, p.y - mix(-41.5, 1.2, uMain))); }
  float voids(vec3 p){ float d = min(dChamber(p), min(dPass(p), dRiser(p))); d = max(d, -dShell(p)); d = min(d, dPipe(p)); d = max(d, -dMainShell(p)); return min(d, dMain(p)); }
`;

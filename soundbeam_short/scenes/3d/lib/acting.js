// scenes/3d/lib/acting.js -- what the guests do, shot by shot, as pure functions of time. B is the music's own beat (tools/export.py: 112 beats a film).
import { V, ARM, armMix, mood, both, add, blink, wob } from './people.js';
import { cl, sm, mix } from './common.js';
const TEST = new URLSearchParams(location.search).get('w') ? add(...[JSON.parse(new URLSearchParams(location.search).get('w'))]) : null;   // a face to try out: ?w={...}
/** who stands where: x, z, which way they face (0 = the camera), the hand with the glass, which drink. Ana stands under the panel */
export const HOME = { ana: [0, 0, 0], ben: [-104, 14, .55, 'R', 0], mia: [-126, -78, .75, 'L', 1], dan: [-58, -150, .30, 'R', 2], zoe: [70, -132, -.35, 'L', 3], carl: [116, -14, -.62, 'L', 4], eli: [150, -92, -.80, 'R', 5], gus: [-118, 214, 2.62, 'R', 6], ivy: [112, 186, -2.55, 'L', 7] };
export const GUESTS = Object.keys(HOME).filter((k) => k !== 'ana'), seed = (w) => w.charCodeAt(0) * .37 + w.charCodeAt(1) * .73;
/** the body goes with the music, k: how much. Hips over two beats, knees on every beat, the head a little late */
export function groove(t, k, B, o = 0) {
  const p = t / B * Math.PI + o, s = Math.sin(p), n = Math.pow(Math.max(0, Math.cos(2 * p)), 2);
  return { hip: [4.6 * k * s, -2.2 * k * n, 0], hipRoll: -.06 * k * s, hipTurn: .10 * k * Math.sin(p + .5), lean: .085 * k * s, twist: .13 * k * Math.sin(p + .7), bend: .035 * k * n, head: { roll: -.11 * k * Math.sin(p - .45), pitch: .08 * k * n, yaw: .09 * k * Math.sin(p * .5 + .8) }, sway: [-1.3 * k * Math.cos(p - .55), 0, .45 * k * n], s, n, p };
}
/** a side step from x0 to x1 between a and b: first the leading foot, then the other */
export function sidestep(t, a, b, x0, x1, sc) {
  const u = cl((t - a) / (b - a)), f = (p, q) => { const v = cl((u - p) / (q - p)); return v * v * (3 - 2 * v); }, bx = mix(x0, x1, f(.10, .90)), right = x1 > x0, lead = f(.02, .50), foll = f(.50, .98), lift = (v) => 5.5 * Math.sin(Math.PI * v);
  const L = mix(x0, x1, right ? lead : foll) + 10.5 * sc, R = mix(x0, x1, right ? foll : lead) - 10.5 * sc; return { x: bx, feet: { L: [(L - bx) / sc, 1.5, lift(right ? lead : foll), .20, 0], R: [(R - bx) / sc, -1, lift(right ? foll : lead), -.20, 0] }, dip: -1.4 * Math.sin(Math.PI * u) };
}
/** Ana hears (h = 1: she dances) or doesn't (h = 0: she stands) */
export function anaListens(t, B, { h = 1, open = 0, step = null, up = 0, w = null, arms = 1, yaw = 0 } = {}) {
  const g = groove(t, h, B), idle = wob(t, .13, 1), dl = .5 + .5 * Math.sin(g.p * .5 + .6), k = arms * h, ga = ARM.dance(1, .10 + .66 * dl, { out: 2 * g.s }), gb = ARM.dance(-1, .10 + .66 * (1 - dl), { out: -2 * g.s });
  const shut = Math.max((1 - open) * h, blink(t, [7.05, 8.52, 10.75, 34.35, 38.15])), fw = TEST || w || mood({ joy: h * (.62 + .30 * g.n), bliss: .25 * h, calm: 1 - h });
  return { x: step ? step.x : 0, turn: .10 * h * Math.sin(g.p * .25), feet: step ? step.feet : undefined, hip: [g.hip[0] + (1 - h) * .8 * idle, g.hip[1] + (step ? step.dip : 0), 0], hipRoll: g.hipRoll, hipTurn: g.hipTurn, lean: g.lean, twist: g.twist, bend: g.bend + .01, armL: armMix(ARM.hang(1), ga, k), armR: armMix(ARM.hang(-1), gb, k),
    face: { w: add(fw, both('eyeBlink', shut * .98)), yaw: g.head.yaw + .03 * idle + yaw, pitch: g.head.pitch - .10 * h - .34 * up, gx: .02 * idle, gy: .22 * up, roll: g.head.roll, sway: g.sway } };
}
/** looks from place to place: K = [[t, yaw, pitch, gaze x, gaze y], ...] eased */
export function gazeAt(t, K) { let i = 0; while (i < K.length - 2 && t >= K[i + 1][0]) i++; const a = K[i], b = K[Math.min(i + 1, K.length - 1)], d = Math.max(.02, b[0] - a[0]), u = sm(t, b[0] - Math.min(.45, d * .9), b[0]), e = sm(t, b[0] - Math.min(.55, d), b[0] - Math.min(.3, d * .4)); return { yaw: mix(a[1], b[1], u), pitch: mix(a[2], b[2], u), gx: mix(a[3] || 0, b[3] || 0, e), gy: mix(a[4] || 0, b[4] || 0, e) }; }
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
/** head and eyes that look at a point from where this guest stands: two thirds with the head, the rest with the eyes */
export function toward(who, p, scale = 1, head = .72) { const [x, z, turn] = HOME[who], dx = p[0] - x, dz = p[2] - z, d = Math.sqrt(dx * dx + dz * dz), a = Math.max(-1.35, Math.min(1.35, wrap(Math.atan2(dx, dz) - turn))), e = Math.atan2(p[1] - 163 * scale, d); return { yaw: a * head, pitch: -e * .62, gx: Math.max(-.42, Math.min(.42, a * (1 - head))), gy: e * .38 }; }
export const lookMix = (a, b, k) => ({ yaw: mix(a.yaw, b.yaw, k), pitch: mix(a.pitch, b.pitch, k), gx: mix(a.gx, b.gx, Math.min(1, k * 1.6)), gy: mix(a.gy, b.gy, Math.min(1, k * 1.6)) });
/** a guest with a glass. look, mood m, k: how much they dance, talk: 0..1, ear / shrug: what the free hand (or both) does */
export function guest(t, who, { look, m = { calm: 1 }, k = 0, B = .62, ear = 0, shrug = 0, talk = 0, step = null, lean = 0, hold = true } = {}) {
  const [x, z, turn, hs] = HOME[who], q = seed(who), s = hs === 'L' ? 1 : -1, i1 = wob(t, .10 + .02 * Math.sin(q), q), i2 = wob(t, .15, q * 1.7 + 1), g = groove(t, k * (.8 + .3 * Math.sin(q * 3)), B, (Math.sin(q * 5) > 0 ? Math.PI : 0) + .22 * Math.sin(q * 7)), free = -s;
  let F = ARM.hang(free, { fwd: .6 * i1 }), H = hold ? ARM.hold(s, { up: .8 * i2 + 2 * g.s * s, fwd: -1.2 * k * g.n }) : ARM.hang(s, { fwd: .6 * i2 }); const ges = talk * (.5 + .5 * wob(t, .42, q * 2.1)); if (talk > .01) F = armMix(F, ARM.palmUp(free, { up: 3 * i2 }), .75 * cl(ges));
  if (k > .01) F = armMix(F, ARM.dance(free, .25 + .20 * g.s * free), .95 * k); if (shrug > 0) F = armMix(F, ARM.palmUp(free, { shrug, up: 2 }), shrug); if (ear > 0) F = armMix(F, ARM.ear(free), ear);
  const T = []; for (let j = 0, a = (q * 3.1) % 2.2; a < 72; j++) { T.push(a); a += 2.3 + 1.9 * Math.abs(Math.sin(q * 3 + j * 2.4)); }
  const w = add(mood(m), both('eyeBlink', blink(t, T)), talk > .01 ? { jawOpen: talk * .12 * Math.max(0, Math.sin(t * 13 + q) * Math.sin(t * 4.3 + q * 2)) } : {}), arms = s > 0 ? { armL: H, armR: F } : { armL: F, armR: H };
  return { x: step ? step.x : x, z, turn, feet: step ? step.feet : undefined, hip: [g.hip[0] + 1.1 * i1, g.hip[1] + (step ? step.dip : 0), 0], hipRoll: g.hipRoll + .012 * i1, lean: g.lean + lean - .03 * ear * free, twist: g.twist + .14 * look.yaw, bend: .02 + .03 * ear + g.bend, ...arms, face: { w, yaw: look.yaw + g.head.yaw, pitch: look.pitch + g.head.pitch, gx: look.gx, gy: look.gy, roll: .03 * i2 + g.head.roll - .07 * ear * free, sway: g.sway } };
}

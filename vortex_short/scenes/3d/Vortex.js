// scenes/3d/Vortex.js -- a vortex ring, from the push that makes it to the moment it unravels, and its cousins of air and smoke.
// Every ring here is the solved flow (tools/ring2d.py, tools/ring3d.py): each shot is a camera, a moment s(t) of that flow, and a way of
// lighting it (the whole volume, or a sheet of light through its axis). Crimson: water that came out of the tube. White: still water.
import * as THREE from 'three';
import { ease, ramp } from '/scenes/web/runtime.js';
import { RingData, buildRing } from './lib/ring.js';
import { WU, buildWater, buildMotes } from './lib/water.js';
import { buildTube, stroke } from './lib/tube.js';
import { buildBubble } from './lib/bubble.js';
import { buildEtna, SUN } from './lib/etna.js';
import { buildMarks } from './lib/marks.js';

const Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const cl = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, u) => a + (b - a) * u, sm = (t, a, b) => { const u = cl((t - a) / (b - a)); return u * u * (3 - 2 * u); }, lin = (t, a, b) => cl((t - a) / (b - a));
const fadeWin = (t, a, b, f = .12) => Math.min(sm(t, a, a + f), 1 - sm(t, b - f, b));

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }, shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };
  // piecewise curve through [t, value] pairs, smooth through the keys (monotone: it never runs backwards between rising keys)
  const curve = (t, K) => { if (t <= K[0][0]) return K[0][1]; const n = K.length; if (t >= K[n - 1][0]) return K[n - 1][1] + (t - K[n - 1][0]) * (K[n - 1][1] - K[n - 2][1]) / (K[n - 1][0] - K[n - 2][0]); let i = 0; while (t > K[i + 1][0]) i++; const sl = (j) => (K[j + 1][1] - K[j][1]) / (K[j + 1][0] - K[j][0]), h = K[i + 1][0] - K[i][0], u = (t - K[i][0]) / h, m = (j) => { if (j === 0) return sl(0); if (j === n - 1) return sl(n - 2); const a = sl(j - 1), b = sl(j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); }, m0 = m(i) * h, m1 = m(i + 1) * h, a = K[i][1], b = K[i + 1][1]; return (2 * u ** 3 - 3 * u * u + 1) * a + (u ** 3 - 2 * u * u + u) * m0 + (3 * u * u - 2 * u ** 3) * b + (u ** 3 - u * u) * m1; };

  // ================================================================== the water, the ring, the tube
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1080 / 1920, .05, 200);
  const water = buildWater(); scene.add(water.group);
  const RD = await new RingData().open(), ringG = new THREE.Group(); scene.add(ringG);
  const ring = buildRing(RD); ringG.add(ring.mesh); const motes = await buildMotes(); scene.add(motes.group);
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(); es.add(water.dome.clone()); const env = pm.fromScene(es, 0, .1, 100).texture;
  const tube = buildTube(env); ringG.add(tube.group); const sun = new THREE.DirectionalLight('#fff2e2', 3.0); sun.position.copy(WU.uSun.value).multiplyScalar(10); const fill = new THREE.DirectionalLight('#9cc4e0', 1.0); fill.position.set(6, 2, 7); scene.add(sun, fill);

  const moteG = new THREE.Object3D(), marks = buildMarks(); scene.add(marks.mesh); const DR = await (await fetch('/renders/cache/ring/drops.json')).json();
  // a marked drop: where it is at moment s, and how far round the core it has turned (0 = in the hole, half a turn = outside)
  const dropAt = (set, q, s) => { const P = DR[set].p[q], f = Math.min(P.length - 1.001, Math.max(0, s / DR.dt - DR[set].k0)), i = Math.floor(f), u = f - i; return [P[i][0] + (P[i + 1][0] - P[i][0]) * u, P[i][1] + (P[i + 1][1] - P[i][1]) * u]; };
  const HOLES = (() => { const out = []; let last = null, n = 0; for (let s = 7.02; s < 15.9; s += .005) { const [r, z] = dropAt('one', 2, s), a = Math.atan2(z - RD.z(s), RD.r(s) - r) / Math.PI, c = a < 0 ? a + 2 : a; if (last !== null) { if (last > 1.5 && c < .5) out.push(['hole', s]); if (last < 1 && c >= 1) out.push(['out', s]); } last = c; } return out; })(), sOf = (k, n) => HOLES.filter((x) => x[0] === k)[n][1];

  const made = {}, need = async (k) => { if (made[k]) return made[k]; let r; switch (k) {
    case 'bubble': r = buildBubble(); scene.add(r.group); break; case 'etna': r = await buildEtna(); scene.add(r.group); break;
    case 'brk': r = buildRing(RD, { brk: true }); r.info = await (await fetch('/renders/cache/break/maps.json')).json(); r.group = new THREE.Group(); r.group.add(r.mesh); r.group.rotation.x = Math.PI / 2; scene.add(r.group); break;
    case 'ring2': r = buildRing(RD); r.group = new THREE.Group(); r.group.add(r.mesh); scene.add(r.group); break; } made[k] = r; return r; };

  // ================================================================== the moment of the flow in every shot (in tube diameters travelled by the piston)
  const HERO_S = 11.5, HERO_R = 1.05;
  function S(s, t) { const a = st(s), b = en(s); switch (s) {
    case 'hero': return HERO_S + HERO_R * t; case 'last': return HERO_S + HERO_R * (t - D);
    case 'swirl': return 8.6 + .80 * (t - a);
    case 'tube': return 0;
    case 'pulse': return curve(t, [[A.pushit - .06, 0], [A.pushit + .35, .30], [A.pulse, .75], [b, 2.55]]);
    case 'race': return curve(t, [[a, 1.42], [b, 1.72]]);
    case 'scrape': return curve(t, [[a, 1.45], [b, 2.0]]);
    case 'slice': return mix(1.9 + .10 * (t - a), .10, sm(t, A.slow - .22, b));            // cut open, then wound back to the start of the push
    case 'curl': return curve(t, [[a, .10], [A.held + .2, .26], [A.curl + .3, .56], [b, 1.18]]);
    case 'wrap': return curve(t, [[a, 1.18], [a + .8, 1.55], [b, 2.62]]);
    case 'sweep': return 5.2 + .42 * (t - a);
    case 'drop': case 'glide': { const K = [[st('drop'), sOf('hole', 0) - 1.7], [A.dives + .40, sOf('hole', 0)], [A.swings + .45, sOf('out', 1)], [A.comesback + .40, sOf('hole', 1)], [en('glide'), sOf('hole', 1) + 2.75]]; return curve(t, K); }
    case 'engine': return 9.5 + .5 * (t - a);
    case 'wheel': return 11.3 + .80 * (t - a);
    case 'long': return 5 + 6.0 * (t - a);
    case 'swallow': return 13 + 1.2 * (t - a);
    case 'old': return curve(t, [[a, 14], [a + .9, 19], [b, 22.6]]);
    case 'wobble': return 12 + 3.2 * (t - a) - .35 * (t - a) ** 2;
    case 'smoke': return 6.6 + 1.0 * (t - a);
    case 'etna': return 7.0 + .9 * (t - a);
    } return 10; }

  // ================================================================== cameras: C(target x y z, view height, azimuth, elevation, lens, roll)
  const C = (t, x, y, z, v, az, el, f = 32, ro = 0) => ({ t, x, y, z, v, az, el, f, ro }), T0 = ['x', 'y', 'z', 'v', 'az', 'el', 'f', 'ro'];
  const key = (t, K) => { if (t <= K[0].t) return K[0]; for (let i = 0; i + 1 < K.length; i++) if (t <= K[i + 1].t) { const a = K[i], b = K[i + 1], h = b.t - a.t, u = (t - a.t) / h, r = {}; for (const k of T0) { const L = k === 'v' ? Math.log : (q) => q, p0 = K[i - 1], p3 = K[i + 2], m0 = p0 ? (L(b[k]) - L(p0[k])) / (b.t - p0.t) * h : L(b[k]) - L(a[k]), m1 = p3 ? (L(p3[k]) - L(a[k])) / (p3.t - a.t) * h : L(b[k]) - L(a[k]); const y = (2 * u ** 3 - 3 * u * u + 1) * L(a[k]) + (u ** 3 - 2 * u * u + u) * m0 + (3 * u * u - 2 * u ** 3) * L(b[k]) + (u ** 3 - u * u) * m1; r[k] = k === 'v' ? Math.exp(y) : y; } return r; } return K[K.length - 1]; };
  const q_ = (s, t) => S(s, t), zr = (s, t) => RD.z(S(s, t));                                            // where the ring's core is at that moment
  const heroCam = (u) => { const y = RD.z(HERO_S + HERO_R * u); return key(u, [C(-4.8, 0, .1, y - .5, 7.0, 1.30, .10), C(-2.2, 0, .05, y - .1, 4.6, .92, .16), C(0, 0, .06, y, 3.55, .46, .17), C(1.3, .0, .11, y, 3.3, .20, .12), C(2.6, .0, .11, y, 3.05, .0, .06)]); };
  function cam(s, t) { const a = st(s), b = en(s); switch (s) {
    case 'hero': return heroCam(t); case 'last': return heroCam(t - D);
    case 'swirl': { const y = zr(s, t); return key(t, [C(a, .46, .30, y, 1.9, .85, .30), C(b, .40, .26, y + .05, 1.45, .35, .22)]); }
    case 'tube': return key(t, [C(a, 0, -.45, 0, 4.3, -.5, .62), C(b, 0, -.25, 0, 3.5, -.15, .42)]);
    case 'pulse': return key(t, [C(a, 0, -.45, 0, 5.6, .30, .12), C(b, 0, .10, 0, 5.2, .08, .06)]);
    case 'race': return key(t, [C(a, 0, .22, 0, 3.7, -.18, .12), C(b, 0, .28, 0, 3.3, -.05, .05)]);
    case 'scrape': return key(t, [C(a, .36, .18, 0, 1.95, .0, .03), C(b, .50, .17, 0, 1.40, .0, .0)]);
    case 'slice': return key(t, [C(a, 0, .48, 0, 3.4, .62, .40), C(A.slow, 0, .44, 0, 3.0, .30, .20), C(b, .10, .20, 0, 2.2, .0, .0)]);
    case 'curl': return key(t, [C(a, .56, .06, 0, 1.10, .0, .0), C(b, .60, .22, 0, 1.02, .0, .0)]);
    case 'wrap': return key(t, [C(a, .60, .22, 0, 1.02, .0, .0), C(a + .8, .60, .34, 0, 1.03, .0, .0), C(b, .58, .72, 0, 1.12, .0, .0)]);        // the same take goes on
    case 'sweep': { const y = zr(s, t); return key(t, [C(a, 0, y - .05, 0, 4.2, .0, .0), C(A.allaround - .2, 0, y - .05, 0, 3.9, .0, .03), C(A.two, 0, y, 0, 3.8, .5, .52), C(b, 0, y, 0, 3.5, .8, .62)]); }
    // one take: the camera rides with the ring, then lets it go
    case 'drop': case 'glide': { const a = st('drop'), b = en('glide'), g = A.whole - .1, y = zr(s, t), yg = zr(s, g), v = RD.v(S(s, g)) * (S(s, g + .01) - S(s, g - .01)) / .02, u = Math.max(0, t - g), yf = t < g ? y : yg + v * .35 * (1 - Math.exp(-u / .35)) + .34 * sm(t, g, b); return key(t, [C(a, 0, yf + .02, 0, 4.3, .42, .50), C(A.swings, .03, yf, 0, 3.85, .12, .38), C(g, .03, yf, 0, 3.9, -.05, .30), C(b, .0, yf, 0, 4.3, -.18, .24)]); }
    case 'engine': { const y = zr(s, t) - .16 * sm(t, A.other - .2, b); return key(t, [C(a, 0, y, 0, 3.9, .0, .0), C(b, 0, y, 0, 3.7, .0, .0)]); }
    case 'wheel': { const y = RD.z(S(s, a)) + .42 + .70 * (RD.z(q_(s, t)) - RD.z(S(s, a))); return key(t, [C(a, .70, y, 0, 2.5, .0, .0), C(b, .70, y, 0, 2.4, .0, .0)]); }
    case 'long': return key(t, [C(a, 0, 2.7, 0, 8.4, .5, .10), C(b, 0, 3.35, 0, 9.6, .38, .06)]);
    case 'swallow': { const y = zr(s, t); return key(t, [C(a, 0, y - .25, 0, 4.2, .0, .0), C(b, 0, y - .25, 0, 3.9, .0, .0)]); }
    case 'old': { const y = zr(s, t); return key(t, [C(a, 0, .02, y, 4.3, .62, .20), C(b, 0, .02, y, 4.0, .30, .13)]); }
    case 'smoke': { const y = zr(s, t); return key(t, [C(a, 0, .04, y - .10, 4.4, .74, .20), C(b, 0, .10, y, 3.95, .40, .10)]); }
    case 'wobble': { const y = RD.z(11); return key(t, [C(a, 0, .02, y, 3.8, -.55, .26), C(A.unravels, 0, .02, y, 3.65, -.20, .14), C(b, 0, .02, y, 4.3, .02, .08)]); }
    case 'bubble': { const u = t - a, y = .95 * u; return key(t, [C(a, 0, y + .30, 0, 6.4, .3, -.52), C(b, 0, y + .60, 0, 5.9, .1, -.70)]); }
    case 'etna': return key(t, [C(a, 0, 1.75, 0, 6.2, .30, -.10, 40), C(b, 0, 2.05, 0, 6.0, .22, -.13, 40)]);
    } return C(0, 0, 4, 0, 3, 0, .3); }
  const place = (c) => { const d = c.v / 2 / Math.tan(c.f * Math.PI / 360); return { pos: V3(c.x + Math.sin(c.az) * Math.cos(c.el) * d, c.y + Math.sin(c.el) * d, c.z + Math.cos(c.az) * Math.cos(c.el) * d), tgt: V3(c.x, c.y, c.z), fov: c.f, d, ro: c.ro }; };

  // ================================================================== how each shot is lit: cut = [swept half-angle, sheet angle, sheet strength, volume outside the sweep]
  const FULL = [9, 0, 0, 0], SHEET = [-1, 0, 1, 0];
  function cutOf(s, t) { switch (s) {
    case 'curl': case 'wrap': case 'swallow': case 'engine': case 'wheel': return SHEET;
    case 'slice': return [9, 0, 1, 0];
    case 'sweep': { const u = sm(t, A.allaround - .25, A.two - .15); return u <= 0 ? SHEET : [Math.PI / 2 * u + (u >= .999 ? 8 : 0), 0, 1 - sm(t, A.two, A.one), 0]; }
    } return FULL; }

  // the dye: [bulk of the tube's water, its outer layer, white still water, threads], and how the threads lie
  const LIP = [.0, 1.5, .9, 1], TUBE = [.10, .8, 0, .9], BOTH = [.16, .8, .8, .55];
  const DYE = { hero: LIP, last: LIP, swirl: LIP, tube: TUBE, pulse: TUBE, race: TUBE, scrape: TUBE, sweep: LIP, drop: [.0, .8, .4, 1], glide: [.0, .8, .4, 1], long: LIP, old: LIP, smoke: [.03, 1.2, .8, 1] };
  const THR = { hero: [1.3, 4.2, -.95, .34], sweep: [1.3, 4.2, -.95, .34], drop: [1.3, 4.2, -.95, .34], last: [1.3, 4.2, -.95, .34], swirl: [1.3, 4.2, -.95, .34], long: [1.3, 4.2, -.95, .34], glide: [1.3, 4.2, -.95, .34], old: [1.3, 4.2, -.95, .34], smoke: [1.6, 3.0, -.7, .34] };
  const LEVEL = ['hero', 'last', 'swirl', 'old', 'smoke'];                         // shots in which the ring flies level, towards the viewer
  const DONUT = ['hero', 'last', 'swirl', 'old', 'sweep', 'drop', 'glide', 'long', 'smoke', 'etna'];
  const MOTE = { hero: { part: .6 }, last: { part: .6 }, pulse: { part: .5, size: .008 }, long: { part: .30, size: .009 } };
  let S_ = 'hero', C_ = null;
  const RED = new THREE.Color(.74, .018, .030), WHT = new THREE.Color(.74, .75, .77), SMK = new THREE.Color(.60, .61, .64), STM = new THREE.Color(.86, .87, .90);
  const W0 = Object.fromEntries(['uUp', 'uMid', 'uLow', 'uGlowC', 'uShaft'].map((k) => [k, WU[k].value.clone()]));
  const tint = (o) => { for (const k in W0) WU[k].value.set(o ? o[k] : W0[k]); }, AIR = { uUp: '#33363b', uMid: '#121417', uLow: '#060708', uGlowC: '#fff1dd', uShaft: '#8a8580' };
  async function update(t, { frameT = t } = {}) {
    const s = (S_ = shotAt(frameT)), q = S(s, t), a = st(s), b = en(s), level = LEVEL.includes(s);
    ringG.position.set(0, 0, 0); ringG.rotation.set(level ? Math.PI / 2 : 0, 0, 0); ringG.scale.setScalar(1);
    const c = (C_ = place(cam(s, t)));
    camera.fov = c.fov; camera.position.copy(c.pos); camera.up.set(0, 1, 0); camera.lookAt(c.tgt); if (c.ro) camera.rotateZ(c.ro); camera.near = Math.max(.03, c.d * .08); camera.far = 200; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    WU.uT.value = s === 'last' ? t - D : t; water.update(camera); water.U.uFocus.value = c.d;
    const cousin = ['bubble', 'smoke', 'etna'].includes(s), U = ring.U; for (const [k, n] of [['bubble', 'bubble'], ['etna', 'etna'], ['ring2', 'etna'], ['brk', 'wobble']]) { if (s === n) await need(k); if (made[k]) made[k].group.visible = s === n; }
    tint(s === 'smoke' ? AIR : null); water.group.visible = s !== 'bubble' && s !== 'etna'; water.pts.visible = !cousin; ring.mesh.visible = s !== 'bubble' && s !== 'wobble'; motes.group.visible = !cousin;
    const early = ['tube', 'pulse', 'race', 'scrape', 'slice', 'curl', 'wrap'].includes(s); tube.group.visible = early || s === 'long' || s === 'sweep'; if (tube.group.visible) U.uPist.value = tube.set(q); if (!early) U.uPist.value = -99;
    U.uDye.value.set(...(DYE[s] || BOTH)); U.uThr.value.set(...(THR[s] || [1.55, .3, -9, .30])); U.uCut.value.set(...cutOf(s, t)); U.uExt.value = DONUT.includes(s) ? +(Q.get('ext') || 15) : 34; U.uShade.value = early && s !== 'slice' ? .5 : 1; U.uDyS.value.set(...(s === 'sweep' ? [.10, .9, .9, .55] : BOTH)); U.uFar.value = .05; U.uRag.value = s === 'smoke' || s === 'etna' ? .24 : .07; U.uTk.value.set(7, 1, +(Q.get('tk') || .7), s === 'smoke' ? .60 : .645); const core = DONUT.includes(s); U.uStep.value = core ? +(Q.get('st') || .018) : ['tube', 'pulse', 'race', 'scrape'].includes(s) ? +(Q.get('s2') || .02) : .0112; U.uTh.value.z = core ? 1 : 0; U.uTh.value.w = s === 'smoke' || s === 'etna' ? .6 : s === 'drop' || s === 'glide' ? .42 : 1.25; water.U.uClear.value = s === 'long' ? .1 : 1.75; U.uCore.value.set(RD.r(q), RD.z(q), RD.a(q), core ? 7 : 0); U.uPat.value.set(...(core ? [.46, .60, .30, .12] : [.28, .66, .5, .12]));
    U.uRed.value.copy(cousin ? (s === 'smoke' ? SMK : STM) : RED); U.uWht.value.copy(cousin ? (s === 'smoke' ? SMK : STM) : WHT); U.uKey.value.set(...(core ? [1.48, 1.42, 1.34] : [1.75, 1.66, 1.55])); U.uAmb.value.set(.13, .19, .26); U.uWob.value.set(.012, .008, .6, 2.);
    if (s === 'bubble') made.bubble.set(t - a, t);
    U.uRim.value.set(.30, .52, .78); if (s === 'smoke') { U.uRim.value.set(.16, .15, .14); U.uKey.value.set(2.2, 2.0, 1.75); U.uAmb.value.set(.05, .055, .065); U.uExt.value = 4.5; U.uWob.value.set(.02, .014, .6, 2.); }
    if (s === 'etna') { made.etna.set(t); const E = (R, G, dy, tilt, q2) => { G.scale.setScalar(.62); G.rotation.set(tilt, 0, -.6 * tilt); { const up = V3(0, RD.z(q2) * .62, 0).applyEuler(G.rotation); G.position.set(-up.x, dy - up.y, -up.z); } G.updateMatrixWorld(true); const u = R.U; u.uKey.value.set(3.0, 2.45, 1.95); u.uAmb.value.set(.30, .40, .54); u.uExt.value = 15; u.uShade.value = .8; u.uRag.value = .2; u.uWob.value.set(.03, .025, .6, 2.); u.uRed.value.copy(STM); u.uWht.value.copy(STM); u.uDye.value.set(.02, 1.3, .9, 1); u.uThr.value.set(1.5, 3.2, -.7, .36); u.uPist.value = -99; u.uCore.value.set(RD.r(q2), RD.z(q2), .36, 5); u.uRim.value.set(.1, .15, .2); u.uTh.value.z = 1; u.uTh.value.w = .6; };
      const r2 = made.ring2, q2 = 15 + .5 * (t - a); E(ring, ringG, 1.0 + .30 * (t - a), -.42, q); E(r2, r2.group, 2.72 + .12 * (t - a), -.62, q2); r2.U.uExt.value = 8; await r2.seek(q2); r2.aim(camera, SUN, (frameT * 60 % 64) * .618 + .3); }
    { const kn = s === 'slice' ? sm(t, a + .10, A.slow - .05) : 0; U.uKnife.value.set(s === 'slice' ? .78 * (1 - kn) : 0, s === 'slice' ? 1 : 0); if (s === 'slice') { U.uCut.value.z = sm(t, a + .05, a + .25); } }
    U.uLay.value.set(...(s === 'swallow' ? [4.2, .16, .010, .85] : [0, 1, .02, 0])); if (s === 'drop' || s === 'glide') U.uExt.value = 6.5; if (['tube', 'pulse', 'race', 'scrape'].includes(s)) { U.uExt.value = +(Q.get('e2') || 6); U.uShade.value = s === 'tube' ? .75 : 1.05; U.uThr.value.set(5, .8, -9, .30); U.uDye.value.set(.12, .75, 0, 1); }
    if (s === 'wobble') { const r = made.brk, u = r.U, I = r.info; for (const k of ['uRed', 'uWht', 'uKey', 'uAmb', 'uRim', 'uDye', 'uCore', 'uPat', 'uTk', 'uCut', 'uFar', 'uShade']) { const w = ring.U[k].value; if (typeof w === 'number') u[k].value = w; else u[k].value.copy(w); }
      const s0 = I.k_h / 40; u.uDye.value.set(0, 2.55, .9, 1); u.uThr.value.set(...THR.hero); u.uZH.value = RD.z(s0); u.uBox.value = I.box; u.uCore.value.set(I.rc, RD.z(s0) + I.zc, RD.a(s0), +(Q.get('bs') || 9)); u.uTh.value.z = 1; u.uTh.value.w = +(Q.get('bw') || .7); u.uExt.value = +(Q.get('be') || 8); u.uStep.value = .014; u.uPat.value.set(.46, .60, .30, .12); u.uPist.value = -99; u.uFade.value = 1;
      await r.seek(s0); await r.seek3(Math.round((frameT - a) * 60), I.n, I.mx); r.group.updateMatrixWorld(true); r.aim(camera, WU.uSun.value, (frameT * 60 % 64) * .618); }
    else if (s !== 'bubble') { await ring.seek(q); ringG.updateMatrixWorld(true); ring.aim(camera, s === 'etna' ? SUN : WU.uSun.value, (frameT * 60 % 64) * .618); }
    const k = U.uCut.value; if (s === 'wobble') { moteG.rotation.x = Math.PI / 2; moteG.position.z = RD.z(11) - RD.z(q); moteG.updateMatrixWorld(true); } if (!cousin) motes.draw(camera, s === 'wobble' ? moteG : ringG, { s: q, trail: .35, focus: c.d, yc: RD.z(q), sheet: k.z > .5 && k.x < 0 ? { th: 0, k: 1, thick: .10, share: .8 } : null, ...(MOTE[s] || {}) });
    signs(frameT, t, s, q); overlay(frameT, s); scene.updateMatrixWorld(true);
  }

  // ================================================================== what is drawn over the water: the marked drop, the arrows
  const RD_ = [1, .16, .17], WH_ = [.95, .97, 1], arc = (cx, cy, r, a0, a1, n = 40) => Array.from({ length: n + 1 }, (_, i) => { const a = mix(a1, a0, i / n); return [cx + r * Math.cos(a), cy + r * Math.sin(a), 0]; });
  function signs(ft, t, s, q) { marks.begin(camera, ringG); const zc = RD.z(q), rc = RD.r(q);
    if (s === 'drop' || s === 'glide') { const f = sm(t, A.whole - .1, A.whole + .75), on = sm(t, A.follow - .15, A.follow + .25), path = (ph, len) => { const P = []; for (let i = 0; i <= 150; i++) { const x = q - len * i / 150; if (x < 7) break; const [r, z] = dropAt('one', 2, x); P.push([r * Math.cos(ph), mix(z - RD.z(x) + zc, z, f), r * Math.sin(ph)]); } return P; };
      const P = path(0, mix(2.1, 5.2, f)); marks.line(P, { w: 7, a: .95 * on, fade: .55, taper: .5, edge: 3 }); marks.glow(P[0], .14, .32 * on); marks.drop(P[0], .042, on); }
    // how fast the water comes out, across the opening: one arrow a place, as long as the solved flow is fast there
    if (s === 'race' || s === 'scrape') { const f = Math.min(119.99, q / DR.dt), i = Math.floor(f), u = f - i, on = sm(t, st('race') + .15, st('race') + .55), close = s === 'scrape';
      for (let j = close ? 0 : -9; j <= (close ? 20 : 9); j++) { const r = (close ? j : j) * .05 * (close ? 1 : 1.0), a = Math.min(20, Math.abs(j)), v = mix(DR.lip[i][a], DR.lip[i + 1][a], u) * on; if (!close && j % 3) continue; const L = Math.max(0, v) * (close ? .36 : .50), y0 = .035; if (Math.abs(r) > .52) { if (!close) continue; marks.drop([r, y0, 0], .007, on); } const P = []; for (let k = 0; k <= 24; k++) P.push([r, y0 + L * (1 - k / 24), 0]); marks.arrow(P, { w: close ? 5 : 9, a: .97 * on, fade: .35, edge: 3, head: 3.6 }); } }
    if (s === 'engine') { const e = en(s), k0 = fadeWin(t, st(s) + .05, A.each - .05, .25), spin = (t - st(s)) * 2.4;
      for (const [sd, g0] of [[-1, A.each - .05], [1, A.sweeps - .02]]) { const c = sd * rc, rot = (a) => (sd < 0 ? a : Math.PI - a);
        for (const o of [0, Math.PI]) marks.arrow(arc(c, zc, .30, rot(spin + o - 2.1), rot(spin + o)), { w: 8, a: .97 * k0, fade: .7, taper: .5, edge: 4 });
        // the water that this whirl drags round, wider and wider, until it takes the other whirl with it
        const dim = sd < 0 ? 1 - .55 * sm(t, A.sweeps - .1, A.sweeps + .25) + .55 * sm(t, A.other + .1, A.other + .35) : 1, out = 1 - sm(t, e - .12, e);
        for (const [i, r] of [.50, .88, 2 * rc + .02].entries()) { const h0 = g0 + .13 * i, g = sm(t, h0, h0 + .62); if (g > 0) marks.arrow(arc(c, zc, r, rot(-1.05 + .1 * i), rot(mix(-.95 + .1 * i, i < 2 ? .75 : .50, g)), 60), { w: [5, 7, 12][i], a: Math.min(1, (t - h0) * 6) * out * dim * [.7, .8, 1][i] * (i < 2 ? 1 - sm(t, h0 + .55, h0 + .95) : 1), fade: .55, taper: .6, head: 4, edge: 4 }); } } }
    if (s === 'wheel') { const P = []; for (let i = 0; i < 10; i++) { const [r, z] = dropAt('wheel', i, q); P.push([r, z, 0]); } const on = sm(t, st(s) + .1, st(s) + .5), tr = []; for (let i = 0; i <= 160; i++) { const x = q - 4.4 * i / 160; if (x < 11) break; const [r, z] = dropAt('wheel', 3, x); tr.push([r, z, 0]); } marks.line(tr, { w: 6, a: .95 * on, fade: .4, taper: .4, edge: 3 });
      for (const [i, p] of P.entries()) marks.drop(p, i === 3 ? .034 : .022, on); }
    if (s === 'old') { const r0 = RD.r(6) + RD.a(6) - .01, a = fadeWin(t, st(s) + .05, en(s) - .02, .2), P = []; for (let i = 0; i <= 180; i++) { const w = i / 180 * 6.28319; P.push([r0 * Math.cos(w), zc, r0 * Math.sin(w)]); } marks.line(P, { w: 3, a: .85 * a, dash: 16 }); }
    if (s === 'slice') { const x = U_().uKnife.value.x, a = fadeWin(t, st(s) + .02, A.slow + .25, .2), h = .90, y0 = -.52, y1 = 1.30; marks.line([[-h, y0, x], [h, y0, x], [h, y1, x], [-h, y1, x], [-h, y0, x]].flatMap((p, i, L) => (i ? Array.from({ length: 12 }, (_, j) => p.map((v, k) => mix(L[i - 1][k], v, (j + 1) / 12))) : [p])), { w: 2.5, a: .75 * a }); }
    marks.commit(); }
  const U_ = () => ring.U;

  // ================================================================== type on screen
  const el = (h, c) => ov.el(h, 't ' + c), T = {
    just: el('JUST WATER', 'plq'), why: el('WHY DOESN’T IT<br>FALL APART?', 'plq'), open: el('ONE ROUND<br>OPENING', 'plq'), push: el('ONE QUICK<br>PUSH', 'plq'),
    fast: el('FAST', 'plq psm'), stillL: el('FAST', 'lab redc'), stillR: el('STILL', 'lab card'), rub: el('THE EDGE<br>SCRAPES PAST', 'plq'),
    kRed: el('PUSHED', 'lab redc'), kWht: el('STILL WATER', 'lab card'), slice: el('SLICED OPEN', 'plq'), slow: el('SLOW MOTION', 'tag'), held: el('HELD BACK...', 'plq'), curl: el('...CURLS OVER...', 'plq'), roll: el('...ROLLS UP', 'plq'), wrap: el('WRAPS STILL<br>WATER IN', 'plq'),
    two: el('TWO WHIRLS', 'plq'), one: el('ONE RING', 'plq'), spins: el('IT SPINS', 'plq'), glides: el('...AND GLIDES', 'plq'),
    engine: el('SPIN IS<br>THE ENGINE', 'plq'), each: el('EACH SIDE CARRIES<br>THE OTHER', 'plq psm'), wheel: el('ROLLS LIKE<br>A WHEEL', 'plq'), long: el('A LONG WAY', 'plq'),
    swal: el('IT SWALLOWS<br>STILL WATER', 'plq'), grows: el('IT GROWS...', 'plq'), slows: el('...SLOWS DOWN...', 'plq'), young: el('DASHED: ITS SIZE WHEN YOUNG', 'tag'), wob: el('...WOBBLES...', 'plq'), unr: el('...UNRAVELS', 'plq'),
    bub: el('BUBBLE RING', 'plq'), smk: el('SMOKE RING', 'plq'), etn: el('MOUNT ETNA', 'plq'), turn: el('WATER THAT<br>KEEPS TURNING', 'plq') };
  function overlay(t, s) {
    for (const e of Object.values(T)) e.style.opacity = 0;
    const show = (e, a, b, y, x = 540, f = .12) => { const o = fadeWin(t, a, b, f); if (o > .003) ov.place(e, x, y, { anchor: 'c', opacity: o, dy: 16 * (1 - ramp(t, a, a + .24, ease.out)) }); }, e_ = (n) => en(n) - .02;
    show(T.just, A.nothing - .06, e_('hero'), 315); show(T.why, A.why - .10, e_('swirl'), 390);
    show(T.open, A.round - .16, e_('tube'), 390); show(T.push, A.pushit - .34, A.still - .2, 390);
    show(T.fast, A.races - .30, e_('race'), 380); show(T.stillL, A.butedge + .15, A.scrape - .62, 1225, 300); show(T.stillR, A.butedge + .35, A.scrape - .62, 1225, 890); show(T.kRed, st('curl') + .10, A.held + .5, 1215, 205); show(T.kWht, st('curl') + .22, A.held + .5, 1215, 800); show(T.rub, A.scrape - .55, e_('scrape'), 390);
    show(T.slice, A.slice - .06, e_('slice'), 380); show(T.slow, A.slow - .05, e_('wrap'), 1600); show(T.held, A.held - .12, A.curl - .10, 380); show(T.curl, A.curl - .06, A.rollup - .10, 380); show(T.roll, A.rollup - .06, e_('curl'), 380); show(T.wrap, A.wrapping - .04, e_('wrap'), 390);
    show(T.two, A.isround - .5, A.allaround - .15, 380); show(T.one, A.one - .55, e_('sweep'), 380); show(T.spins, A.dives - .10, A.whole - .06, 380); show(T.glides, A.whole + .10, e_('glide'), 380);
    show(T.engine, A.engineword - .30, A.each - .25, 390); show(T.each, A.each - .06, e_('engine'), 390); show(T.wheel, A.wheelword - .30, e_('wheel'), 390); show(T.long, A.longway - .30, e_('long'), 380);
    show(T.swal, A.swallows - .16, e_('swallow'), 390); show(T.grows, A.growsword - .16, A.slows - .16, 380); show(T.slows, A.slows - .10, e_('old'), 380); show(T.young, st('old') + .10, e_('old'), 1600); show(T.wob, A.wobbleword - .25, A.unravels + .05, 380); show(T.unr, A.unravelsword - .30, e_('wobble'), 380);
    show(T.bub, A.bubble - .30, e_('bubble'), 380); show(T.smk, A.smoke - .30, e_('smoke'), 380); show(T.etn, A.etnaword - .20, e_('etna'), 305); show(T.turn, A.only - .06, D - .55, 364); }
  function look(t) { return { bloom: .16, bloomThreshold: 1.0, vignette: .26, exposure: 1.0 }; }
  const blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : 2);
  window.dbg = { ring, RD, scene, camera, motes, water, cam: (t) => cam(shotAt(t), t), S };
  return { scene, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .016, vignette: .26, bloom: .16, samples: 2, jitter: true, shadowOnce: true, dofTaps: 40, bg: 0x07131c, exposure: 1 } };
}

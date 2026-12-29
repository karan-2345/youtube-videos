// scenes/3d/Rattleback.js -- the Short's one continuous scene. setup(ctx) -> { scene, camera, update(t), post, look }
// Every pose of every stone is read from the rigid-body simulation (tools/rattle.py); a shot only chooses which stretch of it is seen, how fast, from where,
// and where on the table it stands. Nothing here moves a stone. What does change by hand is the shape while we "build" one: it grows, swells and twists.
import * as THREE from 'three';
import { buildType } from './lib/type.js';
import { loadSim, player, buildStones } from './lib/stone.js';
import { blend } from './lib/shape.js';
import { tags, page, scratches } from './lib/papers.js';
import { buildArc, buildArrow, buildDot, buildAxis, buildWedge, buildGrains, buildGlass, buildBead } from './lib/marks.js';
import { V3, cl, mix, sm } from './lib/common.js';
import { ease } from '/scenes/web/runtime.js';

const RAD = Math.PI / 180, COPPER = '#ee7f41', IVORY = '#f6ecd8';
export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, SH = data.shots, CUTS = SH.cuts, RUN = SH.run, STOP = SH.stop; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  const st = (n) => CUTS.find((x) => x[0] === n)[1], en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };      // a shot's start and end
  const shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a) s = n; return s; };
  const Q = new URLSearchParams(location.search), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1080 / 1920, 1, 600); await Promise.all(['700 40px Gelasio', '800 40px "Barlow Condensed"', '800 40px "Barlow Semi Condensed"', '600 40px "Barlow Semi Condensed"'].map((f) => document.fonts.load(f)));
  const type = buildType({ ov, data, A, st, en, D });
  const sim = await loadSim(), P = player(sim), W = buildStones(sim), M = sim.meta, SP = M.shapes, U = W.U; scene.add(W.group);
  const arcs = [buildArc(COPPER), buildArc(COPPER)], arrow = buildArrow(COPPER), dot = buildDot(COPPER), axB = buildAxis(COPPER), axW = buildAxis(IVORY), wedge = buildWedge(COPPER), grains = buildGrains(sim.grains, IVORY), glass = buildGlass(W), bead = buildBead(W, M.bead.r);
  scene.add(...arcs.map((a) => a.mesh), arrow.mesh, dot.mesh, axB.mesh, axW.mesh, wedge.mesh, grains.mesh, glass, bead);

  // ---------------------------------------------------------------- film time -> simulated time (piecewise linear, from tools/export.py; corners rounded)
  const simT = (s, t) => { const K = RUN[s][1], f = (x) => { if (x <= K[0][0]) return K[0][1] + (x - K[0][0]) * (K[1][1] - K[0][1]) / (K[1][0] - K[0][0]); for (let i = 1; i < K.length; i++) if (x <= K[i][0] || i === K.length - 1) return K[i - 1][1] + (x - K[i - 1][0]) * (K[i][1] - K[i - 1][1]) / (K[i][0] - K[i - 1][0]); }; if (K.length < 3) return f(t); let a = 0; for (let i = -3; i <= 3; i++) a += f(t + i * .05); return a / 7; };
  // ---------------------------------------------------------------- where each recording stands on the table
  const HOOK = { turn: 62 * RAD, ox: 0, oy: 0 }, h0 = P.at('hook', 0, HOOK), R_ = (turn, ox = 0, oy = 0) => ({ turn: turn * RAD, ox, oy });
  const E0 = P.at('tap', simT('tap', D)), TURN = h0.yaw - E0.yaw, E1 = P.at('tap', simT('tap', D), { turn: TURN }), TAP = { turn: TURN, ox: h0.x - E1.x, oy: h0.y - E1.y };      // the last pose of the film is the first one
  const refE = P.at('wrong', 0).spinE, BW = R_(40);
  const PL = { hook: HOOK, halt: HOOK, turn: HOOK, both: R_(100, 6.7, -7.0), smooth: R_(-30), tray: R_(20, 0, -5.5), celt: R_(20, 0, -5.5), desk: R_(14, 3.4, -9.2), dive: R_(0), build1: R_(24), scrape: R_(150, 2.0, -1), swell: R_(0), spins: R_(30), never1: R_(30), skew: R_(0), apart: R_(12), boat: R_(0), nudge: R_(0), always1: R_(-22), drain: BW, pound: R_(-24), halt2: BW, alive: BW, again: BW, title: TAP, tap: TAP }, PL2 = R_(80, -6.6, 9.8);
  // ---- the museum's other axes: [shape, material, place]
  const AX = SP.axe, mk = (o) => ({ ...AX, ...o, i1: 1 / 30, i2: 1 / 3 }), OTHERS = [[mk({ L: 7.0, W: 2.5, TOP: 2.3, tp: .30 }), 3, R_(97, -7.2, 11.6)], [mk({ L: 6.2, W: 2.9, TOP: 2.4, tp: .42 }), 5, R_(86, .2, 12.8)], [mk({ L: 7.6, W: 2.3, TOP: 2.2, tp: .26 }), 4, R_(93, 7.4, 11.4)], [mk({ L: 6.4, W: 2.5, TOP: 2.2, tp: .38 }), 2, R_(84, -7.9, -23.6)], [mk({ L: 7.0, W: 2.8, TOP: 2.5, tp: .34 }), 3, R_(95, 7.4, -23.9)]].map(([S, m, pl]) => ({ S, m, pose: P.rest(pl), geo: null }));
  const TAGS = tags([[-7.0, 11.6, -.05, 14], [.3, 12.8, .03, 15], [7.4, 11.4, -.02, 17], [-7.9, -23.6, .04, 21], [7.4, -23.9, -.03, 22]].map(([x, y, a, n]) => ({ x: x + .2, z: -(y - 8.7), a, n }))), PAGE = page(), SCR = scratches((s) => P.at('flat', s, PL.scrape), .245, SP.flat);

  // ---------------------------------------------------------------- cameras: target (three), azimuth and height in degrees (azimuth as in the simulation), distance, lens, shift of the picture
  const orbit = (c, az, el, dist, fov, sx = 0, sy = 0) => { const a = az * RAD, e = el * RAD, h = V3(Math.cos(a), 0, -Math.sin(a)), back = h.clone().multiplyScalar(Math.cos(e)).add(V3(0, Math.sin(e), 0)), up = V3(0, Math.cos(e), 0).addScaledVector(h, -Math.sin(e)), right = new THREE.Vector3().crossVectors(up, back);
    const px = 2 * dist * Math.tan(fov * RAD / 2) / 1920, T = c.clone().addScaledVector(right, -sx * px).addScaledVector(up, sy * px); camera.fov = fov; camera.up.copy(up); camera.position.copy(T).addScaledVector(back, dist); camera.lookAt(T); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); };      // sy > 0 moves the subject down the screen by sy pixels
  const yawS = (k, s, pl) => { let a = 0; for (let i = -4; i <= 4; i++) a += P.at(k, s + i * .012, pl).yaw; return a / 9 / RAD; }, yawAt = (k, s, pl) => P.at(k, s, pl).yaw / RAD;
  function cam(s, t, S, p) {
    const u = cl((t - st(s)) / (en(s) - st(s))), e = ease.inOut(u), o = ease.out(u);
    switch (s) {
      case 'hook': { const k = sm(t, 0, 2.9); orbit(V3(0, 1, 0), -90 + 4 * k, 90 - 9 * k, mix(90, 80, k), 26, 0, -110); return { f: 86, r: 60, m: 0 }; }
      case 'halt': { const y = yawAt('hook', SH.stopH, HOOK), T = P.at('hook', SH.stopH, HOOK).pt(.8, 0, 1); orbit(V3(T.x, 1.0, T.z), y - 52 + 6 * u, 12, 78 - 5 * u, 26, 0, -60); return { f: 73 - 4 * u, r: 28, m: 6 }; }
      case 'turn': orbit(V3(0, .8, 0), -104 + 12 * o, 30 + 12 * e, 76 + 4 * e, 26, 0, -70); return { f: 76, r: 60, m: 2 };
      case 'both': orbit(V3(0, 1, 0), -90 + 8 * (u - .5), 60 + 3 * u, 142 - 5 * u, 26, 0, -225); return { f: 125, r: 90, m: 0 };
      case 'smooth': orbit(V3(0, .9, 0), -118 + 14 * u, 17 - 2 * u, 70 - 4 * u, 26, 0, -90); return { f: 66, r: 30, m: 6 };
      case 'tray': orbit(V3(0, 0, .6), -90 + 5 * (u - .5), 60 - 4 * u, 104 - 9 * u, 26, 0, -100); return { f: 100, r: 60, m: 1.5 };
      case 'celt': orbit(V3(0, .8, 5.5), -112 + 15 * u, 33 + 8 * u, 68 + 3 * u, 26, 0, -90); return { f: 67, r: 24, m: 7 };
      case 'desk': orbit(V3(.6, 0, -.2), -90 - 7 * (1 - u), 74 - 6 * u, 74 - 7 * u, 26, 0, 190); return { f: 71 - 7 * u, r: 40, m: 3 };
      case 'dive': { const y = yawS('axe', S, PL.dive), k = ease.inOut(cl(u / .62)); orbit(p.pos.clone().add(V3(0, .1, 0)), y + mix(64, 8, k) + 180, mix(12, -76, k), mix(66, 60, sm(k, .3, 1)) - 4 * u, 26, 0, mix(-120, -90, k)); return { f: camera.position.distanceTo(p.pos), r: 50, m: mix(4, 0, k) }; }
      case 'build1': orbit(V3(0, mix(.3, 1.0, e), 0), -118 + 34 * e, mix(38, 5.5, sm(t, A.build, A.flatw)), mix(72, 76, e), 26, 0, -70); return { f: mix(72, 74, e), r: 30, m: 6 };
      case 'scrape': orbit(V3(p.x * .35, .5, -p.y * .35), -96 + 8 * u, 40 + 5 * u, 74 - 4 * u, 26, 0, -80); return { f: 71, r: 60, m: 2 };
      case 'swell': { const k = sm(t, A.balances - .1, A.point + .1); orbit(V3(0, mix(1.0, .62, k), 0), -90 + 7 * (u - .5), mix(6.5, 3.2, k), mix(76, 50, k), 26, 0, -40); return { f: mix(74, 48.5, k), r: 24, m: 6 }; }
      case 'spins': orbit(V3(0, .9, 0), -112 + 14 * u, 26 + 3 * u, 78 - 3 * u, 26, 0, -80); return { f: 74, r: 34, m: 5 };
      case 'never1': orbit(V3(0, 1, 0), -98 + 8 * u, 50 + 10 * u, 97 - 3 * u, 26, 0, -30); return { f: 94, r: 60, m: 1 };
      case 'skew': { const z = sm(t, A.twistw - .3, A.degrees); orbit(V3(0, 1.2, 0), 90 + 4 * (1 - e), -82, 84 - 4 * z, 26, 0, -20); return { f: 80, r: 60, m: 0 }; }
      case 'apart': orbit(V3(0, 1, 0), -90 + 3 * u, 82 - 14 * u, mix(94, 87, e), 26, 0, -50); return { f: 78, r: 60, m: 0 };
      case 'boat': orbit(V3(0, 1.0, 0), -96 + 12 * u, 6, 80 - 4 * u, 26, 0, -60); return { f: 77, r: 28, m: 6 };
      case 'nudge': { const y = yawS('rock', S, PL.nudge); orbit(V3(p.x, .55, -p.y), y - 122 + 12 * u, 22 - 2 * u, 33 - 4 * u, 26, 0, -70); return { f: 30.5 - 4 * u, r: 16, m: 7 }; }
      case 'always1': orbit(V3(0, 1, 0), -90, 86 - 4 * u, 82 - 5 * u, 26, 0, -110); return { f: 80, r: 60, m: 0 };
      case 'drain': orbit(V3(p.x * .3, .8, -p.y * .3), -84 + 9 * u, 40 - 4 * u, 86 - 5 * u, 26, 0, -10); return { f: 82, r: 60, m: 2 };
      case 'pound': { const y = yawS('wrong', S, PL.pound), T = p.pt(3.6, 0, 1), yb = yawS('wrong', simT('pound', st('pound')), PL.pound); orbit(V3(T.x, 1.15, T.z), yb - 42 + .75 * (y - yb), 8, 41 - 3 * u, 26, 0, -10); return { f: 37 - 3 * u, r: 16, m: 8 }; }
      case 'halt2': { const q = P.at('wrong', STOP, PL.halt2), T = q.pt(5.0, 0, 1); orbit(V3(T.x, 1.0, T.z), q.yaw / RAD - 44 + 7 * u, 11, 34 - 1.5 * u, 26, 0, -10); return { f: 30, r: 15, m: 8 }; }
      case 'alive': { const y = yawAt('wrong', STOP + .1, PL.alive); orbit(V3(p.x, 1.1, -p.y), y - 78 + 8 * (u - .5), 8, 74 - 4 * u, 26, 0, -10); return { f: 70, r: 26, m: 6 }; }
      case 'again': orbit(V3(p.x * .3, .8, -p.y * .3), -76 - 12 * e, 30 + 28 * e, 80 + 14 * e, 26, 0, mix(-10, -70, e)); return { f: 81, r: 60, m: 2 * (1 - e) };
      case 'title': orbit(V3(0, 1, 0), -66 - 10 * u, 20 + 2 * u, 64 - 4 * u, 26, 0, 40); return { f: 60, r: 24, m: 7 };
      default: { const a = SH.tap, k = sm(t, a + .30, D - .4), v = cl((t - st('tap')) / (a - st('tap'))), c = V3(0, 1, 0); orbit(c, -90 - (30 - 6 * v) * (1 - k), mix(11, 90, k), mix(52 - 5 * v, 90, k) + 85 * k * (1 - k), 26, 0, mix(-60, -110, k)); return { f: mix(50 - 5 * v, 90, k) + 85 * k * (1 - k), r: mix(22, 60, k), m: 8 * (1 - sm(k, 0, .5)) }; }
    }
  }
  // ---------------------------------------------------------------- the bead: down on the copper disc, off again, away over the slab
  const bd = M.bead, vh = 27, topZ = M.shape.TOP - M.shape.DOME * (bd.x / M.shape.L) ** 2;
  function beadAt(S) { const p0 = P.at('tap', bd.t - .02, TAP), hit = p0.pt(bd.x, bd.y, topZ + bd.r), d = p0.pt(1, 0, 0).sub(p0.pt(0, 0, 0)).setY(0).normalize(), u = S - bd.t, pos = hit.clone(); if (u < 0) { pos.y += -bd.vin * u - 490.5 * u * u; pos.addScaledVector(d, vh * u); return u > -bd.vin / 981 ? pos : null; }      // it exists from the top of its fall (above the picture): earlier, the same parabola would throw it up from below
    pos.addScaledVector(d, vh * u); let v = bd.vout, y = hit.y, w = u; for (let i = 0; i < 6; i++) { const T = (v + Math.sqrt(v * v + 2 * 981 * Math.max(0, y - bd.r))) / 981; if (w < T) { pos.y = y + v * w - 490.5 * w * w; break; } w -= T; v = (Math.sqrt(v * v + 2 * 981 * Math.max(0, y - bd.r))) * .45; y = bd.r; pos.y = bd.r; if (v < 4) break; } return u < 1.6 ? pos : null; }

  // ---------------------------------------------------------------- which solid is in the picture: the finished stone, one of its trial shapes, or one that is just changing
  const gm = sim.skS.make(SP.stone), gf = sim.skF.make(SP.flat), GROW = (u) => ({ ...SP.flat, TOP: mix(.42, SP.flat.TOP, u), DOME: SP.flat.DOME * mix(.3, 1, u) }), weightAxis = (sk) => { const F = M.follow; return sk > F[1][0] ? F[1][1] * sk / F[1][0] : mix(F[1][1], F[2][1], (sk - F[1][0]) / (F[2][0] - F[1][0])); };
  function solid(s, t) {
    if (s === 'build1') { const u = ease.inOut(cl((t - A.flat - .05) / (A.up + .25 - A.flat))); return [GROW(u), true, 1]; }
    if (s === 'scrape') return [SP.flat, false, 1];
    if (s === 'swell') { const u = ease.inOut(cl((t - A.roundw + .06) / .95)); return u < 1 ? [blend(SP.flat, SP.round, u), true, 1 - .999 * sm(t, A.balances - .2, A.sonow - .2)] : [SP.round, false, 1 - .999 * sm(t, A.balances - .2, A.sonow - .2)]; }
    if (s === 'spins' || s === 'never1') return [SP.round, false, 0];
    if (s === 'skew') { const u = ease.inOut(cl((t - A.twistw + .05) / (A.degrees - A.twistw + .1))); return [blend(SP.round, SP.stone, u), true, 0]; }
    if (s === 'tray' || s === 'celt' || s === 'desk' || s === 'dive') return [SP.axe, false, 0, 'axe'];
    return [SP.stone, false, 0, 'stone']; }
  const NAME = new Map([[SP.flat, 'flat'], [SP.round, 'round'], [SP.stone, 'stone'], [SP.axe, 'axe']]);

  let look = { f: 80, r: 60, m: 0 }; const info = {};
  function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = shotAt(frameT), S = simT(s, t), k = RUN[s][0], pl = PL[s], [a, b] = W.stones, [shp, live, raw] = solid(s, frameT); let p = P.at(k, S, pl);
    if (s === 'swell') { const w = sm(t, A.balances - .55, A.balances + .25), q = P.rest(pl), y = P.at('sway', S, pl); const m = new THREE.Matrix4(), a0 = new THREE.Vector3(), q0 = new THREE.Quaternion(), s0 = new THREE.Vector3(), a1 = new THREE.Vector3(), q1 = new THREE.Quaternion(); q.M.decompose(a0, q0, s0); y.M.decompose(a1, q1, s0); m.compose(a0.lerp(a1, w), q0.slerp(q1, w), s0); p = { ...q, M: m, contact: q.contact.clone().lerp(y.contact, w), pt: (x, yy, z) => V3(x, yy, z).applyMatrix4(m) }; }      // it starts to see-saw once it is round
    look = cam(s, t, S, p); const under = s === 'dive' || s === 'skew', floor = s === 'tray' || s === 'celt' ? 1 : s === 'desk' ? 2 : 0; U.uT.value = 2 * Math.PI * t / D; U.uGlass.value = under ? 1 : 0; U.uUnder.value = under ? 1 : 0; U.uGobo.value = under ? 0 : 1; U.uFloor.value = floor; W.wall.material.uniforms.uWarm.value = under ? 1 : 0;
    W.slab.visible = !under; glass.visible = under; W.stones.forEach((x, i) => { if (i) x.hide(); }); if (live) { const f = s !== 'skew', g = f ? gf : gm; (f ? sim.skF : sim.skS).set(g, shp); a.is(shp, g, 0, raw); } else a.is(shp, sim.geo(NAME.get(shp)), shp === SP.axe ? 1 : 0, raw); a.pose(p); let q = null, n = 1;
    if (s === 'both') { q = P.at('right', S, PL2); b.is(SP.stone, sim.geo('stone')); b.pose(q); n = 2; } if (floor === 1) { OTHERS.forEach((o, i) => { o.geo ||= sim.skA.make(o.S); const w = W.stones[i + 1]; w.is(o.S, o.geo, o.m); w.pose(o.pose); }); n = 6; } U.uN.value = n;
    // ---- what lies on the table
    const dec = floor === 1 ? TAGS : floor === 2 ? PAGE : s === 'scrape' ? SCR : null; U.uDecO.value = dec ? 1 : 0; if (dec) { U.uDec.value = dec.tex; U.uDecR.value.copy(dec.R); } if (floor === 2) PAGE.draw(cl((frameT - st('desk') + .15) / 1.1), cl((frameT - st('desk') - .55) / .85)); if (s === 'scrape') SCR.draw(simT(s, frameT));
    // ---- the sweep of the marked end: as long as the last .34 s of turning, never across the turning point
    const span = .34, stopOf = { wrong: STOP, hook: SH.stopH, axe: SH.stopA }, arc = (A_, run, c, pp, o, r = 9.45) => { const z = stopOf[run], w = Math.max(0, z && S > z ? Math.max(z, S - span) : S - span), y0 = P.at(run, w, pp).yaw - (S < span && !(z && S > z) ? (span - S) * P.at(run, 0).wz : 0); A_.set(V3(c.x, 0, -c.y), y0, c.yaw, r, o); }, arcOn = { hook: 1, turn: 1, both: 1, smooth: 1, celt: 1, tray: 1, spins: 1, never1: 1, drain: 1, again: 1 }[s] || 0;
    arcs.forEach((x) => { x.mesh.visible = false; }); if (arcOn) arc(arcs[0], k, p, pl, .92, floor === 1 ? 7.9 : 9.45); if (q) arc(arcs[1], 'right', q, PL2, .92); if (s === 'tap' && S > bd.t + .3) { const w = Math.max(bd.t + .1, S - .8); arcs[0].set(V3(p.x, 0, -p.y), P.at('tap', w, pl).yaw, p.yaw, 9.45, .92 * sm(S, bd.t + .5, bd.t + 1.2) * (1 - sm(t, D - .55, D - .15))); }
    if (s === 'always1') { const y0 = P.at(k, simT(s, st(s)), pl).yaw; for (let i = 0; i < 2; i++) arcs[i].set(V3(p.x, 0, -p.y), y0 + i * Math.PI, p.yaw + i * Math.PI, 9.6, .95); }      // both ends, all that they have turned since the cut
    // ---- the cover (tools/cover.py): the stone in full tilt, and an arrow each way
    if (Q.get('cover')) { a.is(SP.stone, sim.geo('stone')); const c = P.at('wrong', 1.50, { turn: 262 * RAD }); a.pose(c); orbit(V3(c.x, .6, -c.y), -90, 47, 66, 26, 0, +(Q.get('oy') || -70)); look = { f: 65, r: 60, m: 0 }; const z = V3(c.x, 0, -c.y); arcs[1].mesh.material.uniforms.uC.value.set(IVORY); const y0 = +(Q.get('y0') || .85), y1 = +(Q.get('y1') || 2.25), rr = +(Q.get('rr') || 8.0); arcs[0].set(z, c.yaw + y0, c.yaw + y1, rr, 1, .30); arcs[1].set(z, c.yaw + y1 + .18, c.yaw + y0 + .12, rr - 1.9, 1, .30); return; }
    // ---- contact point, and the sideways part of the friction on it (mean over a fiftieth of a second: one push to every half rock)
    const co = s === 'nudge' || s === 'always1' ? sm(t, st(s) + .02, st(s) + .25) : s === 'boat' ? sm(t, A.push + .3, A.push + .6) : s === 'swell' ? sm(t, A.onone - .1, A.onone + .15) : 0, pulse = s === 'swell' ? .5 * Math.exp(-(((t - A.point - .1) / .16) ** 2)) : 0; dot.set(p.contact, co, .95 + pulse); let F = V3(); if (s === 'nudge' || s === 'always1') { for (let i = -4; i <= 4; i++) { const z = P.at(k, S + i * .0024, pl), y = z.pt(0, 1, 0).sub(z.pt(0, 0, 0)).setY(0).normalize(), f = V3(z.F[0], 0, -z.F[1]); F.addScaledVector(y, f.dot(y) / 9); } F.multiplyScalar((s === 'nudge' ? 34 : 60) / (M.m * 981)); } arrow.set(p.contact, F, co * (s === 'nudge' ? sm(t, A.pushes - .12, A.pushes + .10) : 1), s === 'nudge' ? .11 : .20); info.F = F;
    // ---- see-through: the bowl's rings, the grains, the two lines
    const see = s === 'apart' || s === 'always1', gh = s === 'apart' ? sm(t, st(s) - .2, st(s) + .30) : s === 'always1' ? .86 : 0, rg = s === 'skew' ? cl((t - st(s) + .05) / .8) : s === 'dive' ? cl((t - A.secret + .25) / .75) : see ? 1 : 0; a.u.uGhost.value = gh; U.uThin.value = 1 - .72 * gh; a.u.uRings.value = rg; grains.set(p.M, s === 'apart' ? .50 * sm(t, A.lines - .1, A.weight + .1) : 0); [axB, axW, wedge].forEach((x) => { x.mesh.visible = false; });
    if (s === 'skew' || s === 'apart') { const z = s === 'skew' ? 0 : M.h, ln = (x, ang, L, op) => { const c = Math.cos(ang), n = Math.sin(ang), v = s === 'skew' ? -.05 : z; x.set(p.pt(-L * c, -L * n, v), p.pt(L * c, L * n, v), camera.position, .06, op); }, b0 = s === 'skew' ? shp.skew : M.base_axis * RAD, w0 = s === 'skew' ? weightAxis(shp.skew / RAD) * RAD : M.weight_axis * RAD, g0 = s === 'skew' ? ease.out(cl((t - st(s) - .15) / .7)) : 1;
      const LL = s === 'skew' ? 9.7 : 10.2; ln(axW, w0, LL * g0, sm(g0, 0, .1)); ln(axB, b0, LL * g0, sm(g0, 0, .1)); const L = 9.4; wedge.set(p.pt, b0 + Math.PI, w0 + Math.PI, L, s === 'skew' ? -.05 : z, .42 * sm(Math.abs(b0 - w0), .005, .03)); const T = (g, sg) => p.pt(sg * 10.4 * Math.cos(g), sg * 10.4 * Math.sin(g), z); info.tipBase = T(b0, -1); info.tipWeight = T(w0, -1); info.tipB2 = T(b0, 1); info.tipW2 = T(w0, 1); info.deg = Math.abs(b0 - w0) / RAD; } else { info.tipBase = info.tipWeight = info.tipB2 = info.tipW2 = V3(); info.deg = 0; }
    const B = s === 'tap' ? beadAt(S) : null; bead.visible = !!B; if (B) { bead.position.copy(B); U.uBead.value.set(B.x, B.y, B.z, bd.r); } else U.uBead.value.w = 0;
    if (Q.get('type') === 'none') return;
    let e1 = 0, e2 = 0; for (let i = -6; i <= 6; i++) { const z = P.at(k, S + i * .008, pl); e1 += z.spinE / 13; e2 += z.rockE / 13; }      // the bars show the mean over a tenth of a second (a rock's own beat taken out)
    type.draw(t, s, { cam: camera, spin: e1 / refE, rock: e2 / refE, arrow: p.contact, arrowTip: p.contact.clone().add(F), ...info, stones: s === 'both' ? [V3(q.x, 0, -q.y - 11.0), V3(p.x, 0, -p.y + 9.3)] : [] });
  }
  window.dbg = { P, simT, cam: (t) => ({ p: camera.position.toArray(), s: shotAt(t) }), HOOK, TAP, info };
  const DIST = { hook: 85, halt: 74, turn: 78, both: 130, smooth: 66, tray: 98, celt: 68, scrape: 70, spins: 75, never1: 94, always1: 80, drain: 84, pound: 38, halt2: 31, alive: 71, again: 82, tap: 80 };
  return { scene, camera, update, post: { ss: +(Q.get('ss') || 1.25), msaa: 0, grain: .016, vignette: .30, bloom: .05, tone: 'neutral', exposure: 1.0, contrast: .30, samples: +(Q.get('samples') || 2), jitter: true, bg: 0x1b1a18 },
           blurSamples: Q.get('samples') ? null : (t) => { const n = shotAt(t), T = simT(n, t), T2 = simT(n, t + 1 / 60), d = DIST[n]; if (!d || RUN[n][0] === 'rest') return 4; const a = Math.abs(P.at(RUN[n][0], T2).yaw - P.at(RUN[n][0], T).yaw), px = a * 8.6 * 4158 / d * .5; return n === 'both' ? Math.min(9, Math.max(6, Math.ceil(px / 1.8))) : n === 'tap' && t > SH.tap - .4 && t < SH.tap + .6 ? 8 : Math.min(13, Math.max(4, Math.ceil(px / 1.8))); }, look: () => ({ dof: { focus: look.f, range: look.r, max: look.m } }) };
}

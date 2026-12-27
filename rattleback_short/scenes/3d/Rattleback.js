// scenes/3d/Rattleback.js -- the Short's one continuous scene. setup(ctx) -> { scene, camera, update(t), post, look }
// The stone's every pose is read from the rigid-body simulation (tools/rattle.py); a shot only chooses which stretch of it is seen, how fast, from
// where, and where on the slab it stands. Nothing here moves the stone.
import * as THREE from 'three';
import { buildType } from './lib/type.js';
import { loadSim, player, buildStones } from './lib/stone.js';
import { buildArc, buildArrow, buildDot, buildAxis, buildWedge, buildGrains, buildGlass, buildBead } from './lib/marks.js';
import { V3, cl, mix, sm } from './lib/common.js';
import { ease } from '/scenes/web/runtime.js';

const RAD = Math.PI / 180, COPPER = '#e08a55', IVORY = '#f3e8d2';
export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, RUN = data.shots.run, STOP = data.shots.stop; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  const st = (n) => CUTS.find((x) => x[0] === n)[1], en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };      // a shot's start and end
  const shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a) s = n; return s; };
  const Q = new URLSearchParams(location.search), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1080 / 1920, 1, 600);
  const type = buildType({ ov, data, A, st, en, D });
  const sim = await loadSim(), P = player(sim), W = buildStones(sim), M = sim.meta, U = W.U; scene.add(W.group);
  const arcs = [buildArc(COPPER), buildArc(COPPER)], arrow = buildArrow(COPPER), dot = buildDot(COPPER), axB = buildAxis(COPPER), axW = buildAxis(IVORY), wedge = buildWedge(COPPER), grains = buildGrains(sim.grains, IVORY), glass = buildGlass(W), bead = buildBead(W, M.bead.r);
  scene.add(...arcs.map((a) => a.mesh), arrow.mesh, dot.mesh, axB.mesh, axW.mesh, wedge.mesh, grains.mesh, glass, bead);

  // ---------------------------------------------------------------- film time -> simulated time (piecewise linear, from tools/export.py; corners rounded)
  const simT = (s, t) => { const K = RUN[s][1], f = (x) => { if (x <= K[0][0]) return K[0][1] + (x - K[0][0]) * (K[1][1] - K[0][1]) / (K[1][0] - K[0][0]); for (let i = 1; i < K.length; i++) if (x <= K[i][0] || i === K.length - 1) return K[i - 1][1] + (x - K[i - 1][0]) * (K[i][1] - K[i - 1][1]) / (K[i][0] - K[i - 1][0]); }; if (K.length < 3) return f(t); let a = 0; for (let i = -3; i <= 3; i++) a += f(t + i * .05); return a / 7; };
  // ---------------------------------------------------------------- where each recording stands on the slab
  const HOOK = { turn: 62 * RAD, ox: 0, oy: 0 }, h0 = P.at('wrong', 0, HOOK);
  const E0 = P.at('tap', simT('name', D)), TURN = h0.yaw - E0.yaw, E1 = P.at('tap', simT('name', D), { turn: TURN }), TAP = { turn: TURN, ox: h0.x - E1.x, oy: h0.y - E1.y };      // the last pose of the film is the first one
  const e0 = 2 * Math.PI * Math.round(0), refE = P.at('wrong', 0).spinE;
  const PL = { hook: HOOK, both: { turn: 100 * RAD, ox: 6.2, oy: -7.0 }, under: { turn: 0 }, wrong: { turn: 150 * RAD }, contact: { turn: 0 }, rock: { turn: 0 }, drain: { turn: 40 * RAD }, still: { turn: 40 * RAD }, back: { turn: 40 * RAD }, name: TAP }, PL2 = { turn: 80 * RAD, ox: -6.0, oy: 8.4 };

  // ---------------------------------------------------------------- cameras: target (three), azimuth and height in degrees (azimuth as in the simulation), distance, lens, shift of the picture
  const orbit = (c, az, el, dist, fov, sx = 0, sy = 0) => { const a = az * RAD, e = el * RAD, h = V3(Math.cos(a), 0, -Math.sin(a)), back = h.clone().multiplyScalar(Math.cos(e)).add(V3(0, Math.sin(e), 0)), up = V3(0, Math.cos(e), 0).addScaledVector(h, -Math.sin(e)), right = new THREE.Vector3().crossVectors(up, back);
    const px = 2 * dist * Math.tan(fov * RAD / 2) / 1920, T = c.clone().addScaledVector(right, -sx * px).addScaledVector(up, sy * px); camera.fov = fov; camera.up.copy(up); camera.position.copy(T).addScaledVector(back, dist); camera.lookAt(T); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); return { c: T, dist }; };      // sy > 0 moves the subject down the screen by sy pixels
  const TOPDOWN = { az: -90, el: 90, dist: 84, fov: 26, sy: -205 };
  const yawS = (k, s, pl) => { let a = 0; for (let i = -4; i <= 4; i++) a += P.at(k, s + i * .012, pl).yaw; return a / 9 / RAD; };
  function cam(s, t, S, p) {
    const u = cl((t - st(s)) / (en(s) - st(s))), e = ease.inOut(u);
    switch (s) {
      case 'hook': { const k = sm(t, 0, 3.2); orbit(V3(0, 1, 0), -90 + 3 * k, 90 - 7 * k, mix(90, 85, k), 26, 0, -160); return { f: 86, r: 60, m: 0 }; }
      case 'both': { orbit(V3(0, 1, 0), -90 + 8 * (u - .5), 60 + 3 * u, 139 - 5 * u, 26, 0, -215); return { f: 125, r: 90, m: 0 }; }
      case 'under': { const y = yawS('glass', S, PL.under), k = ease.inOut(cl((t - st(s)) / (A.curved - st(s) + .1))), z = sm(t, A.twisted - .25, A.weight); orbit(p.pos.clone().add(V3(0, .3, 0)), y + mix(72, 0, sm(k, 0, 1)) + 180, mix(9, -86, k), mix(74, 78, sm(k, .3, 1)) - 6 * z, 26, 0, mix(-150, -160, k)); return { f: camera.position.distanceTo(p.pos), r: 50, m: mix(4, 0, k) }; }
      case 'wrong': { orbit(V3(0, .9, 0), -106 + 10 * u, 22 - 2 * u, 82 - 6 * u, 26, 0, -120); return { f: 76 - 6 * u, r: 34, m: 7 }; }
      case 'contact': { const y = yawS('wrong', S, PL.contact); orbit(V3(p.x, .75, -p.y), y + 135 - 10 * u, 13, 31 - 4 * u, 26, 0, -60); return { f: 29 - 4 * u, r: 15, m: 8 }; }
      case 'rock': { const y = yawS('wrong', S, PL.rock); const T = p.pt(3.4, 0, 1); orbit(V3(T.x, 1.1, T.z), -75 + .6 * (y + 352), 8, 40, 26, 0, -90); return { f: 37, r: 16, m: 8 }; }
      case 'drain': orbit(V3(p.x * .3, .8, -p.y * .3), -82 + 8 * u, 40 - 3 * u, 86 - 4 * u, 26, 0, -70); return { f: 82, r: 60, m: 2 };
      case 'still': { const T = P.at('wrong', STOP, PL.still).pt(5.0, 0, 1); orbit(V3(T.x, 1.0, T.z), P.at('wrong', STOP, PL.still).yaw / RAD - 42 + 6 * u, 11, 33, 26, 0, -70); return { f: 29.5, r: 15, m: 8 }; }
      case 'back': orbit(V3(p.x * .3, .8, -p.y * .3), -74 - 12 * e, 37 + 25 * e, 82 + 4 * e, 26, 0, -70); return { f: 83, r: 60, m: 2 * (1 - e) };
      default: { const a = data.shots.tap, k = sm(t, a + .30, D - .4), v = cl((t - st('name')) / (a - st('name'))), c = V3(0, 1, 0); orbit(c, -90 - (30 - 6 * v) * (1 - k), mix(11, 90, k), mix(52 - 5 * v, 90, k) + 85 * k * (1 - k), 26, 0, mix(-60, -160, k)); return { f: mix(50 - 5 * v, 90, k) + 85 * k * (1 - k), r: mix(22, 60, k), m: 8 * (1 - sm(k, 0, .5)) }; }
    }
  }
  // ---------------------------------------------------------------- the bead: down on the copper disc, off again, away over the slab
  const bd = M.bead, vh = 27, topZ = M.shape.TOP - M.shape.DOME * (bd.x / M.shape.L) ** 2;
  function beadAt(S) { const p0 = P.at('tap', bd.t - .02, TAP), hit = p0.pt(bd.x, bd.y, topZ + bd.r), d = p0.pt(1, 0, 0).sub(p0.pt(0, 0, 0)).setY(0).normalize(), u = S - bd.t, pos = hit.clone(); if (u < 0) { pos.y += -bd.vin * u - 490.5 * u * u; pos.addScaledVector(d, vh * u); return u > -bd.vin / 981 ? pos : null; }      // it exists from the top of its fall (above the picture): earlier, the same parabola would throw it up from below
    pos.addScaledVector(d, vh * u); let v = bd.vout, y = hit.y, w = u; for (let i = 0; i < 6; i++) { const T = (v + Math.sqrt(v * v + 2 * 981 * Math.max(0, y - bd.r))) / 981; if (w < T) { pos.y = y + v * w - 490.5 * w * w; break; } w -= T; v = (Math.sqrt(v * v + 2 * 981 * Math.max(0, y - bd.r))) * .45; y = bd.r; pos.y = bd.r; if (v < 4) break; } return u < 1.6 ? pos : null; }

  let look = { f: 80, r: 60, m: 0 }; const info = {};
  function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = shotAt(frameT), S = simT(s, t), k = RUN[s][0], pl = PL[s], p = P.at(k, S, pl);
    look = cam(s, t, S, p); U.uT.value = 2 * Math.PI * t / D; const under = s === 'under'; U.uGlass.value = under ? 1 : 0; U.uUnder.value = under ? 1 : 0; U.uGobo.value = under ? 0 : 1; W.wall.material.uniforms.uWarm.value = under ? 1 : 0;
    W.slab.visible = !under; glass.visible = under; const [a, b] = W.stones; a.pose(p); let q = null; if (s === 'both') { q = P.at('right', S, PL2); b.pose(q); } else b.hide();
    // ---- the sweep of the marked end: as long as the last .34 s of turning, never across the turning point
    const span = .34, arc = (A_, run, c, pp, o) => { const w = Math.max(0, run === 'wrong' && S > STOP ? Math.max(STOP, S - span) : S - span), y0 = P.at(run, w, pp).yaw - (S < span ? (span - S) * P.at(run, 0).wz : 0); A_.set(V3(c.x, 0, -c.y), y0, c.yaw, 9.45, o); }, arcOn = { hook: 1, both: 1, wrong: 1, drain: 1, back: 1 }[s] || 0;
    arcs.forEach((x) => { x.mesh.visible = false; }); if (arcOn) arc(arcs[0], 'wrong', p, pl, .92); if (q) arc(arcs[1], 'right', q, PL2, .92); if (s === 'name' && S > bd.t + .3) { const w = Math.max(bd.t + .1, S - .8); arcs[0].set(V3(p.x, 0, -p.y), P.at('tap', w, pl).yaw, p.yaw, 9.45, .92 * sm(S, bd.t + .5, bd.t + 1.2) * (1 - sm(t, D - .55, D - .15))); }
    // ---- the cover (tools/cover.py): the stone in full tilt, and an arrow each way
    if (Q.get('cover')) { const c = P.at('wrong', 1.50, { turn: 262 * RAD }); a.pose(c); orbit(V3(c.x, .6, -c.y), -90, 47, 66, 26, 0, +(Q.get('oy') || -70)); look = { f: 65, r: 60, m: 0 }; const z = V3(c.x, 0, -c.y); arcs[1].mesh.material.uniforms.uC.value.set(IVORY); const y0 = +(Q.get('y0') || .85), y1 = +(Q.get('y1') || 2.25), rr = +(Q.get('rr') || 8.0); arcs[0].set(z, c.yaw + y0, c.yaw + y1, rr, 1, .30); arcs[1].set(z, c.yaw + y1 + .18, c.yaw + y0 + .12, rr - 1.9, 1, .30); return; }
    // ---- contact point and friction (mean of the force over a hundredth of a second)
    const co = s === 'contact' ? sm(t, st(s) + .02, st(s) + .25) : 0; dot.set(p.contact, co, .95); let F = V3(); if (co) { for (let i = -3; i <= 3; i++) { const f = P.at(k, S + i * .0018, pl).F; F.add(V3(f[0], 0, -f[1])); } F.multiplyScalar(1 / 7 / (M.m * 981) * 60); F.multiplyScalar(1 / (1 + F.length() / 9)); } arrow.set(p.contact, F, co); info.F = F;
    // ---- see-through: the bowl's rings, the grains, the two lines
    const gh = under ? sm(t, A.curved_e + .02, A.twisted + .25) : 0, rg = under ? cl((t - A.curved + .10) / .85) : 0; a.u.uGhost.value = gh; a.u.uRings.value = rg; b.u.uGhost.value = 0; grains.set(p.M, under ? .50 * sm(t, A.line, A.weight + .1) : 0); [axB, axW, wedge].forEach((x) => { x.mesh.visible = false; });
    if (under) { const ln = (x, ang, z, L, op) => { const c = Math.cos(ang), n = Math.sin(ang); x.set(p.pt(-L * c, -L * n, z), p.pt(L * c, L * n, z), camera.position, .055, op); }, b0 = M.base_axis * RAD, w0 = M.weight_axis * RAD, gB = ease.out(cl((t - A.twisted + .05) / .6)), gW = ease.out(cl((t - A.line) / .7)); ln(axB, b0, M.h, 9.7 * gB, sm(gB, 0, .1)); ln(axW, w0, M.h, 9.7 * gW, sm(gW, 0, .1)); wedge.set(p.pt, b0 + Math.PI, w0 + Math.PI, 8.9, M.h, .40 * sm(t, A.weight - .1, A.weight + .3));
      info.tipBase = p.pt(-9.7 * Math.cos(b0), -9.7 * Math.sin(b0), M.h); info.tipWeight = p.pt(-9.7 * Math.cos(w0), -9.7 * Math.sin(w0), M.h); const m0 = info.tipBase.clone().project(camera), m1 = info.tipWeight.clone().project(camera); info.sideB = m0.x > m1.x ? 1 : -1; } else { info.tipBase = info.tipWeight = V3(); info.sideB = 1; }
    const B = s === 'name' ? beadAt(S) : null; bead.visible = !!B; if (B) { bead.position.copy(B); U.uBead.value.set(B.x, B.y, B.z, bd.r); } else U.uBead.value.w = 0;
    if (Q.get('type') === 'none') return;
    let e1 = 0, e2 = 0; for (let i = -6; i <= 6; i++) { const z = P.at(k, S + i * .008, pl); e1 += z.spinE / 13; e2 += z.rockE / 13; }      // the bars show the mean over a tenth of a second (a rock's own beat taken out)
    type.draw(t, s, { cam: camera, stopT: st('hook') + STOP, spin: e1 / refE, rock: e2 / refE, arrow: p.contact, arrowTip: p.contact.clone().add(F), ...info, stones: s === 'both' ? [V3(q.x, 0, -q.y - 11.0), V3(p.x, 0, -p.y + 9.3)] : [] });
  }
  window.dbg = { P, simT, cam: (t) => ({ p: camera.position.toArray(), s: shotAt(t) }), HOOK, TAP };
  return { scene, camera, update, post: { ss: +(Q.get('ss') || 1.25), msaa: 0, grain: .016, vignette: .30, bloom: .05, tone: 'neutral', exposure: 1.0, contrast: .30, samples: +(Q.get('samples') || 2), jitter: true, bg: 0x1b1a18 },
           blurSamples: Q.get('samples') ? null : (t) => { const n = shotAt(t), T = simT(n, t), T2 = simT(n, t + 1 / 60); const a = Math.abs(P.at(RUN[n][0], T2).yaw - P.at(RUN[n][0], T).yaw), px = a * 8.6 * ({ hook: 48, both: 32, wrong: 52, name: 50 }[n] || 55) * .5; return n === 'both' ? Math.min(9, Math.max(6, Math.ceil(px / 1.8))) : n === 'name' && t > data.shots.tap - .4 && t < data.shots.tap + .6 ? 8 : Math.min(13, Math.max(4, Math.ceil(px / 1.8))); }, look: () => ({ dof: { focus: look.f, range: look.r, max: look.m } }) };
}

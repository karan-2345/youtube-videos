// scenes/3d/sets/hall.js -- every shot in the room: the three people under the panel, the ordinary speaker, the panel's emitters, an ear. Units: cm.
import * as THREE from 'three';
import { mesh, cl, mix, lin, sm, fadeWin } from '../lib/common.js';
import { buildLights, buildRoom, buildPanel, buildSpeaker, PANEL, SPK } from '../lib/hall.js';
import { buildBeam, buildRipple, buildSheets } from '../lib/beam.js';
import { V, ARM, armMix, mood, both, add, blink, wob } from '../lib/people.js';
import { sidestep, anaListens, guest, gazeAt, toward, lookMix, seed, HOME, GUESTS } from '../lib/acting.js';
import { buildParty, buildGlass, drinkOf } from '../lib/party.js';
import { calm } from '../lib/materials.js';

export const spline = (u, K) => { // camera keys [u, ...values], smooth through all of them (Catmull-Rom on uneven times)
  const n = K.length, m = K[0].length; if (u <= K[0][0]) return K[0].slice(1); if (u >= K[n - 1][0]) return K[n - 1].slice(1); let i = 0; while (u >= K[i + 1][0]) i++; const a = K[Math.max(0, i - 1)], b = K[i], c = K[i + 1], d = K[Math.min(n - 1, i + 2)], h = c[0] - b[0], s = (u - b[0]) / h, o = [];
  for (let k = 1; k < m; k++) { const mb = i ? (c[k] - a[k]) / (c[0] - a[0]) : (c[k] - b[k]) / h, mc = i + 2 < n ? (d[k] - b[k]) / (d[0] - b[0]) : (c[k] - b[k]) / h, s2 = s * s, s3 = s2 * s; o.push((2 * s3 - 3 * s2 + 1) * b[k] + (s3 - 2 * s2 + s) * h * mb + (-2 * s3 + 3 * s2) * c[k] + (s3 - s2) * h * mc); } return o; };
const C = (v, o = {}) => ({ p: [v[0], v[1], v[2]], at: [v[3], v[4], v[5]], fov: v[6], ...o });

export async function buildHall(X) {
  const { A, D, st, en, G, env, PP, B, hear } = X, scene = new THREE.Scene(); scene.background = new THREE.Color('#0c0e10'); scene.environment = env;
  const L = buildLights(scene), room = buildRoom(G), panel = buildPanel(G), spk = buildSpeaker(G), beam = buildBeam(), party = buildParty(G, env), sheets = buildSheets(), rip = buildRipple({ y: spk.cone[1], src: [SPK.x, spk.cone[2]] }); scene.add(party.group, room.group, panel.group, spk.group, beam.group, rip.mesh, sheets.mesh);
  const P = {}; const glass = {}; for (const w in HOME) { P[w] = await PP.make(w); if (w !== 'ana') scene.add(glass[w] = buildGlass({ drink: drinkOf(HOME[w][4]), fill: .4 + .3 * (seed(w) % 1) })); } const claim = () => { for (const w in P) if (P[w].group.parent !== scene) scene.add(P[w].group); };
  const amb = new THREE.Color(.13, .135, .14);
  const u0 = (s, t) => (s === 'end' ? t - D : t);                    // the last shot and the hook are one take
  const S1 = A.onestep - .06, S2 = A.step1 + .62, R1 = A.step_end - .34, R2 = R1 + .74;   // she steps out of the beam, and back into it

  // ---------------------------------------------------------------- cameras: x, y, z, target x, y, z, lens
  const TAKE = [[-5.2, -168, 352, 560, 0, 128, -30, 42], [-3.2, -132, 300, 560, 0, 146, -20, 41], [-1.4, -88, 226, 540, 0, 160, -10, 40], [0, -58, 182, 498, 0, 164, 0, 40], [1.4, -34, 166, 392, 0, 159, 0, 38], [2.7, -14, 158, 236, 0, 152, 0, 35], [3.6, -4, 155, 168, 0, 150, 0, 34], [4.15, 8, 160, 178, 0, 149, 0, 34], [5.2, 74, 248, 372, 4, 126, -30, 39], [6.3, 124, 322, 500, 6, 104, -44, 42], [7.3, 140, 344, 536, 6, 98, -48, 43]];
  const cams = {
    hook: (t) => C(spline(t, TAKE), { focus: [0, 152, 8], f: mix(2.4, 0.6, sm(t, 4.2, 5.2)) * sm(t, .4, 2.2) }), end: (t) => C(spline(t - D, TAKE)),
    step: (t) => { const x = 44 * sm(t, S1 - .02, S2 + .22) - 38 * sm(t, R1 + .02, R2 + .22); return C([x * .62 - 4, 153, 235 - 6 * lin(t, st('step'), en('step')), x * 1.12, 143, 0, 32], { focus: [x * 1.5, 152, 8], f: 2.2 }); },
    spk: (t) => { const u = lin(t, st('spk'), en('spk')); return C([mix(-34, -14, u), mix(128, 124, u), mix(152, 160, u), 0, 119, 225, 30], { focus: [0, 120, 224], f: 2 }); },
    long: (t) => { const k = sm(t, A.spreadout - .30, A.room + .15); return C([mix(0, -46, k), mix(330, 830, k), mix(262, 360, k), 0, mix(118, 90, k), mix(176, 64, k), mix(30, 42, k)], { up: [0, .3, -1], far: 6000 }); },
    panel: (t) => C(spline(t, [[st('panel') - .1, -152, 176, 236, 0, PANEL.face - 62, 0, 38], [A.less + .1, -128, 190, 196, 0, PANEL.face - 48, 0, 37], [A.panel1 + .15, -66, PANEL.face - 74, 96, 0, PANEL.face - 8, 0, 35], [A.packed + .35, -30, PANEL.face - 40, 44, -1, PANEL.face, 2, 32], [en('panel') + .1, -18, PANEL.face - 26, 27, -4, PANEL.face, 4, 30]]), { near: 1 }),
    straight: (t) => { const u = lin(t, st('straight'), en('straight')); return C([mix(-128, -96, u), mix(138, 146, u), mix(456, 474, u), 0, mix(186, 182, u), 0, 40]); },
    ear: (t) => { const u = lin(t, st('ear'), en('ear')), e = part('ear', t); return C([e.x + 62 - 8 * u, e.y + 7, e.z + 44 - 5 * u, e.x + 1, e.y + 1.5, e.z + 3.4, 17.5 - 1.5 * u], { near: 1, focus: e.toArray(), f: 1.4 }); },
    nail: (t) => { const u = lin(t, st('nail'), en('nail')), e = part('nail', t); return C([e.x - 9 + 4 * u, e.y + 3.2, e.z + 34 - 5 * u, e.x + .9, e.y + .4, e.z, 17 - 1.5 * u], { near: 1, focus: e.toArray(), f: 1.8 }); },
    nobody: (t) => { const u = lin(t, st('nobody'), en('nobody')); return C([mix(22, 12, u), 162, mix(372, 350, u), 2, 154, 0, 38]); },
    joy: (t) => { const u = lin(t, st('joy'), en('joy')); return C([26, 157, mix(236, 222, u), 0, 150, 0, 19.5], { focus: [0, 152, 8], f: 2.4 }); },
    notspk: (t) => { const u = lin(t, st('notspk'), en('notspk')); return C([mix(-70, -84, u), mix(262, 268, u), mix(120, 128, u), mix(-4, 0, u), mix(306, 300, u), 0, 34]); },
    along: (t) => C(spline(t, [[st('along') - .3, -122, 284, 246, 0, 292, 0, 36], [st('along') + .30, -120, 270, 252, 0, 278, 0, 36], [st('along') + 1.25, -104, 200, 254, 0, 200, 0, 36], [st('along') + 2.05, -66, 162, 212, 0, 150, 0, 34], [en('along') + .2, -52, 158, 190, 0, 144, 0, 33]]), { focus: [0, mix(290, 152, sm(t, st('along') + .3, st('along') + 2.0)), 0], f: 1.6 }),
  };
  /** the ear the camera goes to, and the tip of the raised finger */
  const part = (s, t) => { act(s, t); const w = s === 'ear' ? 'carl' : 'ana', p = P[w], v = s === 'ear' ? p.at('head', 7.6, 79.6, .8) : p.groupP('finger2-3.R'); return v.multiplyScalar(p.scale).applyQuaternion(p.group.quaternion).add(p.group.position); };
  const cam = (s, t) => { const c = (cams[s] || cams.hook)(t); if (c.f > .02) { const d = Math.hypot(c.p[0] - c.focus[0], c.p[1] - c.focus[1], c.p[2] - c.focus[2]); c.dof = { focus: d, range: d * 1.1, max: 7 * c.f }; } return c; };

  // ---------------------------------------------------------------- acting
  const PH = (t, v, l) => t * v / l;                                  // waves that have left the panel: speed v cm/s, wavelength l cm
  const ANA = [0, 154, 0], TOP = [0, 318, 0], PAIR = { ben: 'mia', mia: 'ben', dan: 'zoe', zoe: 'dan', carl: 'eli', eli: 'carl', gus: 'ivy', ivy: 'gus' }, at = (w) => (w === 'ana' ? ANA : [HOME[w][0], 162, HOME[w][1]]);
  /** when each guest turns from the talk to the woman who dances alone (seconds into the hook) */
  const SEES = { ben: -9, carl: .75, mia: 1.5, eli: 2.2, dan: 4.3, zoe: 3.7, gus: -9, ivy: 2.6 };
  function act(s, t) {
    const u = u0(s, t), all = (f) => GUESTS.forEach((w) => { if (P[w].group.visible) P[w].stand(u, guest(u, w, { B, ...f(w) })); }), stare = (w, x = 0) => toward(w, [x, 152, 0]), chat = (w) => lookMix(toward(w, at(PAIR[w])), { yaw: .1, pitch: .03, gx: 0, gy: 0 }, .25);
    if (s === 'hook' || s === 'end') {
      P.ana.stand(u, anaListens(u, B, { h: 1, yaw: .10 }));
      all((w) => { const k = sm(u, SEES[w] - .5, SEES[w] + .05), l = lookMix(chat(w), stare(w), k); if (w === 'ben') return { look: l, ear: sm(u, 4.2, 5.0), m: { puzzled: 1 - .5 * sm(u, 4.2, 5), strain: .6 * sm(u, 4.2, 5) } }; if (w === 'carl') return { look: l, shrug: sm(u, 4.6, 5.4) * .9, m: { calm: 1 - k, puzzled: k * (1 - sm(u, 4.6, 5.3)), shrug: sm(u, 4.6, 5.3) } }; return { look: l, m: { calm: 1 - k, puzzled: k * .8, joy: .25 * (1 - k) }, talk: (1 - k) * (w === 'dan' || w === 'eli' || w === 'ivy' ? 1 : .2) }; });
    } else if (s === 'step') {
      const go = t < R1 - .02 ? sidestep(t, S1, S2, 0, 56, P.ana.scale) : sidestep(t, R1, R2, 56, 0, P.ana.scale), out = sm(t, S1 + .35, S2 + .05) * (1 - sm(t, R1 + .30, R2)), hh = 1 - out, wow = sm(t, S2 - .1, S2 + .25) * (1 - sm(t, A.gone + .1, A.gone + .5)), hm = sm(t, A.gone, A.gone + .4) * (1 - sm(t, R1 + .1, R1 + .5));
      const w = mood({ joy: .75 * hh, bliss: .2 * hh, surprise: .70 * out * wow, puzzled: .55 * out * hm, think: .4 * out * hm }), a = anaListens(t, B, { h: hh, step: go, open: Math.max(out, sm(t, S1 - .25, S1 + .05) * (1 - sm(t, R2, R2 + .3))), w }); const lk = gazeAt(t, [[5, 0, 0, 0, 0], [S1 + .1, .22, .10, .10, -.15], [S2 + .15, .05, -.02, 0, .05], [A.almost + .35, -.30, -.16, -.22, .22], [A.gone + .55, -.10, .02, -.05, -.02], [R1 + .25, -.25, .08, -.12, -.15], [R2, 0, 0, 0, 0], [13, 0, 0, 0, 0]]); a.face.yaw += lk.yaw; a.face.pitch += lk.pitch; a.face.gx += lk.gx; a.face.gy += lk.gy; a.face.sway = [a.face.sway[0] - 2.2 * (go.x / 56 ? Math.sin(cl((t - S1) / (S2 - S1)) * Math.PI) : 0) + 2.2 * Math.sin(cl((t - R1) / (R2 - R1)) * Math.PI), 0, a.face.sway[2]];
      P.ana.stand(t, a); all((w) => ({ look: stare(w, go.x), m: { puzzled: w === 'zoe' ? .4 : .9, joy: w === 'zoe' ? .4 : 0 } }));
    } else if (s === 'spk' || s === 'long') { // an ordinary speaker fills the room: now everybody dances
      const k0 = A.fillup - 1.3; P.ana.stand(t, anaListens(t, B, { h: .9 * sm(t, k0, k0 + 1), open: .6 })); all((w) => { const d = Math.hypot(HOME[w][0], HOME[w][1] - SPK.z) / 400, k = sm(t, k0 + d, k0 + d + .8); return { look: { yaw: 0, pitch: 0, gx: 0, gy: 0 }, m: { joy: .8 * k, calm: 1 - k }, k: .95 * k }; });
    } else if (s === 'straight') {
      const up = 1 - .75 * sm(t, A.flash + .5, A.flash + 1.1); P.ana.stand(t, anaListens(t, B, { h: 0, open: 1, up: .9 * up, w: mood({ calm: 1, think: .4 }) })); all((w) => ({ look: lookMix(stare(w), toward(w, [0, 300, 0]), up), m: { calm: .6, puzzled: .4 } }));
    } else if (s === 'nail') { P.ana.stand(t, { ...anaListens(t, B, { h: 0, open: 1 }), armR: { to: V(-20, 74 + .5 * wob(t, .3, 2), 25), pole: V(-1, -.85, -.2), fingers: V(.10, .99, .10), palm: V(.10, -.16, -.98), shape: { f: [[-8, -2, -5], [66, 90, 52], [72, 92, 54], [76, 90, 50]], t: [[24, -20], [24, -4], [30, 2]] }, k: 1, clav: [0, 0, .16] } }); all((w) => ({ look: stare(w), m: { calm: 1 } }));
    } else if (s === 'ear') { all((w) => (w === 'carl' ? { look: { yaw: .08, pitch: -.04, gx: .15, gy: .08 }, m: { think: .7 } } : { look: chat(w) }));
    } else if (s === 'nobody') {
      const q = sm(t, A.nobody + .10, A.nobody + .65); P.ana.stand(t, { ...anaListens(t, B, { h: 0, open: 1 }), armL: armMix(ARM.hang(1), ARM.palmUp(1, { shrug: 1 }), q), armR: armMix(ARM.hang(-1), ARM.palmUp(-1, { shrug: 1 }), q), face: { w: add(mood({ shrug: .8 * q, blank: 1 - q }), both('eyeBlink', blink(t, [32.5, 33.6]))), ...gazeAt(t, [[31.5, 0, -.30, 0, .28], [32.6, .02, -.02, 0, 0], [34.6, .0, -.02, 0, 0]]) } });
      all((w) => { const a = seed(w) % .5, k = sm(t, A.nobody - .2 + a, A.nobody + .4 + a); return { look: lookMix(toward(w, [0, 300, 0]), chat(w), k), ear: w === 'ben' ? sm(t, A.nobody - .5, A.nobody + .2) : 0, shrug: ['carl', 'dan'].includes(w) ? sm(t, A.nobody + .2 + a, A.nobody + .9 + a) : 0, m: w === 'ben' ? { strain: .8, puzzled: .3 } : ['carl', 'dan'].includes(w) ? { shrug: k } : { puzzled: .8 } }; });
    } else { // joy, notspk, along: the music is back
      const k = s === 'joy' ? sm(t, st('joy') + .02, st('joy') + .45) : 1; P.ana.stand(t, anaListens(t, B, { h: k, open: s === 'joy' ? .92 - .92 * sm(t, st('joy') + .22, st('joy') + .52) : 0, w: s === 'joy' ? mood({ surprise: .38 * (1 - k), joy: k }) : null, arms: s === 'joy' ? .4 + .6 * k : 1 })); all((w) => ({ look: stare(w), m: { puzzled: .9 } }));
    }
    for (const w of GUESTS) { const p = P[w], g = glass[w]; g.visible = p.group.visible; if (!g.visible) continue; p.group.updateMatrix(); const v = p.grip(HOME[w][3]).multiplyScalar(p.scale).applyQuaternion(p.group.quaternion).add(p.group.position); g.position.set(v.x, v.y - 5.6, v.z); g.rotation.set(.05 * wob(t, .3, seed(w)), 0, .05 * wob(t, .27, seed(w) + 2)); }
  }
  const WHO = { nail: ['ana', 'dan', 'zoe'], straight: ['ana', 'mia', 'dan', 'zoe', 'carl', 'eli'], panel: [], notspk: [], spk: [], ear: ['carl'], along: ['ana', 'ben', 'mia', 'dan', 'zoe', 'carl', 'eli'], joy: ['ana', 'mia', 'dan', 'zoe', 'carl', 'eli'], step: ['ana', 'ben', 'mia', 'dan', 'zoe', 'carl', 'eli'], nobody: ['ana', 'ben', 'mia', 'dan', 'zoe', 'carl', 'eli'] };

  function up(s, t, frameT) {
    claim(); const u = u0(s, t), look = {}; for (const w in P) P[w].group.visible = WHO[s] ? WHO[s].includes(w) : true; act(s, t); party.group.visible = s !== 'ear'; party.lanterns.visible = s !== 'notspk';
    spk.group.visible = s === 'spk' || s === 'long'; panel.cans(['panel', 'notspk'].includes(s)); panel.group.visible = s !== 'spk' && s !== 'long'; room.W.front.visible = room.W.front.userData.cap.visible = s === 'spk' || s === 'long'; rip.mesh.visible = s === 'long'; L.dim(s === 'nail' ? .62 : s === 'ear' ? .85 : 1);
    // light
    if (s === 'hook' || s === 'end') L.frame([0, 110, 0], 190); else if (s === 'spk') L.frame([0, 110, 235], 60); else if (s === 'long') L.frame([0, 90, 60], 420); else if (s === 'panel' || s === 'notspk') L.frame([0, 310, 0], 70); else if (s === 'nail') L.frame([-20, 160, 20], 30); else if (s === 'ear') L.frame([HOME.carl[0], 160, 0], 26); else L.frame([0, 130, 0], 150);
    // sound made visible
    const vr = 74, lr = 25, b = { dust: 0, phR: PH(u + 40, vr, lr), lenR: lr, phB: PH(t, 62, 6.2) };
    if (s === 'hook' || s === 'end' || s === 'step') Object.assign(b, { red: .92, shake: .5 });
    else if (s === 'straight') { const f = 470 * cl((t - st('straight') - .08) / .62); Object.assign(b, { blue: 1, front: f, dust: .30 }); }
    else if (s === 'ear' || s === 'nobody') Object.assign(b, { blue: .8 });
    else if (s === 'joy') Object.assign(b, { blue: .25, red: sm(t, st('joy') - .1, st('joy') + .35), shake: .6 });
    else if (s === 'notspk') Object.assign(b, { blue: .95, red: .9, grow: 1, dust: .4, phB: PH(t, 40, 6.2) });
    else if (s === 'along') Object.assign(b, { blue: .8 * (1 - .45 * sm(t, A.allthe, A.beamw)), red: .95, grow: 1, shake: .5, phB: PH(t, 40, 6.2) });
    else if (s === 'nail') b.dust = 0;
    else if (s === 'panel') Object.assign(b, { blue: .95 * (1 - sm(t, A.panel1 - .25, A.panel1 + .25)), front: 420 * cl((t - A.smallerw + .10) / 1.15), dust: 0 }); else b.dust = 0;
    b.near = { hook: 1 - .9 * sm(t, 1.8, 3.0) * (1 - sm(t, 4.3, 5.2)), step: .10, joy: .10, along: .3, nobody: .35 }[s] ?? 1; beam.set(u, b); beam.group.visible = !['spk', 'long', 'ear', 'nail'].includes(s); sheets.mesh.visible = false; if (s === 'ear' || s === 'nail') { const c = part(s, t); if (s === 'nail') { const q = cl((t - st('nail')) / .62); sheets.set(st('nail') + .75 * (1 - (1 - q) ** 3), c, .95, 1.9, 4.6, 7.5); } else { const e = c.clone(); e.x += 2.2; e.z += 1.6; sheets.set(t, e, .62 * sm(t, st('ear') - .1, st('ear') + .5), 2.6, 11, 13); } } panel.U.uPul.value = s === 'panel' ? sm(t, A.packed, A.packed + .5) : s === 'notspk' ? .6 : 0; panel.U.uT.value = t * 20;
    if (s === 'spk' || s === 'long') { const f = 1.15, ph = (t - st('spk')) * f; spk.push(-.62 * Math.sin(6.2832 * ph)); rip.U.uPh.value = ph; const t0 = st('long') - .9; rip.U.uFront.value = Math.max(0, (t - t0) * f * 34.3 + 420 * sm(t, A.spreadout - .1, A.room + .5) * 1.4); rip.U.uK.value = .95; rip.U.uEcho.value = 1; }
    return look;
  }
  calm(scene);
  return { samples: (s, t) => (s === 'panel' && t > A.less ? 5 : s === 'hook' && t > 4.1 && t < 5.6 ? 3 : 2), scene, amb, cam, up, L, beam, panel, spk, rip, sheets, part, P };
}

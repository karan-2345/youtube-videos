// scenes/3d/lib/joint.js -- problem 4: one elbow, first with one muscle, then with two. The muscles hang side by side from a bracket and hold the two ends of one
// steel cable that runs round under a pulley; the forearm is bolted to the pulley. Shortening and turning are tied by the pulley's radius, nothing is keyed by hand:
// a muscle that is x shorter turns the joint by x / RHO, and the other one has to let go by just as much.
import * as THREE from 'three';
import { box, cyl, merge, mesh, turned, plate, linkShape, buildHose, V3, sm, cl, mix, hexNut, hsh } from './parts.js';
import { screwGeo, ringZ, ringHoles, plateGeo } from './geo.js';
import { buildMuscle, buildEnd, seat, buildAir } from './braid.js';
import { buildLoad } from './motor.js';
import { buildGauge } from './gauge.js';
import { clearMat } from './mats.js';

export const RHO = 1.15, EY = 6.6, MT = 14.6, ML = 6.4, QMIN = -.60, FL = 4.7, SLACK = .18;
export const bow = (L0, L, s0 = .15) => { const s = Math.max(0, L0 - L), u = Math.min(1, s / s0), e = u * u * (3 - 2 * u); return e * Math.sqrt(s * 4 * L / (Math.PI ** 2)); };      /* how far a slack muscle bows out; eased over the first bit of slack, where the plain square root would snap it sideways in one frame */
/** a centre line that starts at p0, runs down to p1 and bows out sideways because the muscle is longer than the gap */
export function sagCurve(p0, p1, L0, side = [1, 0, 0]) { const d = V3(...p1).sub(V3(...p0)), L = d.length(), A = bow(L0, L), s = V3(...side), n = 120, P = [], S = [0]; let len = 0; for (let i = 0; i <= n; i++) { const u = i / n; P.push(V3(...p0).addScaledVector(d, u).addScaledVector(s, A * Math.sin(Math.PI * u) ** 2 * 1.0)); if (i) { len += P[i].distanceTo(P[i - 1]); S.push(len); } } return (z, T) => { const q = z / T * len; let i = 0; while (i < n - 1 && S[i + 1] < q) i++; const f = (q - S[i]) / (S[i + 1] - S[i]); return { p: P[i].clone().lerp(P[i + 1], f).toArray(), t: P[i + 1].clone().sub(P[i]).toArray() }; }; }

export function buildJoint({ G, m }) {
  const g = new THREE.Group();
  // ------------------------------------------------ the stand: foot, column, the bracket on top, the bearing of the elbow
  g.add(mesh(merge([box(5.0, .55, 5.4, -.2, .275, -.4, .08), box(1.3, MT + .6, 1.1, 0, MT / 2 + .5, -2.15, .08), box(3.9, .55, 1.0, 0, MT + .95, 0, .07), box(1.1, .55, 2.8, 0, MT + .95, -1.1, .07)]), m.frame));
  const web = []; for (const s of [-1, 1]) web.push(plate([[.6, .55], [2.6, .55], [.6, 3.4]], .22).translate(0, 0, -2.15).scale(s, 1, 1)); g.add(mesh(merge([plate([[-.6, 0], [-.6, -1.5], [1.4, 0]], .2).rotateY(-Math.PI / 2).translate(0, MT + .68, -1.3)]), m.frame));
  const sc = [], bolt = (x, y, z, r, ax) => { const s = screwGeo(r); if (ax === 'y') s.rotateX(-Math.PI / 2); sc.push(s.translate(x, y, z)); }; for (const x of [-2.3, 1.9]) for (const z of [-2.6, 1.8]) bolt(x, .55, z, .17, 'y'); for (const x of [-1.65, 1.65]) bolt(x, MT + .95, .5, .10); for (const [x, y] of [[-.42, .55], [.42, .55], [-.42, -.55], [.42, -.55]]) bolt(x, EY + y, -1.0, .09);
  g.add(mesh(merge([box(1.35, 1.7, .62, 0, EY, -1.32, .09), cyl(.50, .25, 0, EY, -.92, 'z', 48)]), m.aluDark), mesh(merge(sc), m.screw), mesh(merge([cyl(.24, 2.2, 0, EY, .02, 'z', 40)]), m.shaft));
  // ------------------------------------------------ pulley and forearm: two plates with lightening holes, spacers, a fork for the load
  const arm = new THREE.Group(); arm.position.set(0, EY, 0); g.add(arm); const hs = [[1.95, 0, .42], [2.95, 0, .36], [3.82, 0, .28]], pl = (z) => plate(linkShape(FL, .98, .46), .16, { b: .025, holes: [[0, 0, .25], ...hs] }).translate(0, 0, z);
  arm.add(mesh(merge([pl(.52), pl(-.52)]), m.alu), mesh(merge([turned([[.24, -.20], [RHO + .16, -.20], [RHO + .16, -.13], [RHO - .07, -.055], [RHO - .07, .055], [RHO + .16, .13], [RHO + .16, .20], [.24, .20]], .015, 96).rotateX(Math.PI / 2), cyl(.46, .9, 0, 0, 0, 'z', 48)]), m.turned));
  const sp = [], as = []; for (const [x, y] of [[1.42, .48], [1.42, -.48], [2.45, .42], [2.45, -.42], [3.42, .34], [3.42, -.34]]) { sp.push(cyl(.10, .9, x, y, 0, 'z', 20)); as.push(screwGeo(.085).translate(x, y, .60), screwGeo(.085).rotateY(Math.PI).translate(x, y, -.60)); } for (const [x, y] of ringHoles(6, .68, .07, .5)) as.push(screwGeo(.075).translate(x, y, .60)); arm.add(mesh(merge(sp), m.ferrule), mesh(merge(as), m.screw), mesh(merge([cyl(.36, .12, 0, 0, .64, 'z', 6), cyl(.20, .26, 0, 0, .68, 'z', 24)]), m.nut));
  arm.add(mesh(merge([cyl(.20, 1.35, FL, 0, 0, 'z', 32)]), m.shaft), mesh(merge([cyl(.30, .10, FL, 0, .68, 'z', 6), box(.34, .22, .30, 0, -RHO + .02, 0, .04)]), m.nut));
  const shk = new THREE.Group(); shk.add(mesh(merge([box(.20, 1.0, .12, 0, -.35, .25, .03), box(.20, 1.0, .12, 0, -.35, -.25, .03), box(.24, .16, .62, 0, -.86, 0, .03)]), m.ferrule)); g.add(shk);
  const load = buildLoad(m, .92); g.add(load); g.add(mesh(merge([box(2.5, 1, 2.5, FL * .865, .5 + .0, 0, .05)]), m.oak)); const block = g.children[g.children.length - 1];
  // ------------------------------------------------ the two muscles with their cables, clevises, pins, hoses and gauges
  const mk = (s) => { const q = new THREE.Group(), M = buildMuscle(G, { L0: ML, r0: .36, N: 28, w: .050, per: 5, cs: 12 }), top = buildEnd(m, .36, { kind: 'rod' }), bot = buildEnd(m, .36, { kind: 'eye' }); q.add(M.group, top, bot);
    const cv = new THREE.Group(); cv.add(mesh(merge([plate([[-.24, -.55, .1], [.24, -.55, .1], [.24, .20, .2], [-.24, .20, .2]], .10, { b: .015, holes: [[0, 0, .10]] }).translate(0, 0, .15), plate([[-.24, -.55, .1], [.24, -.55, .1], [.24, .20, .2], [-.24, .20, .2]], .10, { b: .015, holes: [[0, 0, .10]] }).translate(0, 0, -.15), box(.48, .30, .40, 0, -.56, 0, .04), cyl(.13, .34, 0, -.84, 0, 'y', 24)]), m.alu)); q.add(cv);
    const pin = new THREE.Group(); pin.add(mesh(merge([cyl(.088, .78, 0, 0, .02, 'z', 28), cyl(.16, .10, 0, 0, .38, 'z', 28)]), m.shaft)); const nut = mesh(merge([cyl(.155, .12, 0, 0, 0, 'z', 6)]), m.nut); q.add(pin, nut);
    const ca = buildHose(.058, m.screw, { n: 70, k: 10 }); q.add(ca.mesh); const ga = buildGauge(m, .58); ga.group.position.set(s * 2.75, MT + 2.0, .25); q.add(ga.group, mesh(merge([cyl(.10, 1.1, s * 2.75, MT + 1.0, .1), cyl(.10, 1.2, s * 2.2, MT + .5, .1, 'x')]), m.brass));
    const HP = [[s * 2.75, MT + .5, .1], [s * 2.2, MT + .5, .1], [s * 1.95, MT + .36, .1], [s * 1.75, MT + .17, .04], [s * (RHO + .40), MT + .14, 0], [s * (RHO + .2), MT + .14, 0]], hose = buildHose(.11, clearMat({ edge: .8, a: .16 }), { n: 50 }); hose.set(HP); hose.mesh.castShadow = false; hose.mesh.renderOrder = 7; const hc = new THREE.CatmullRomCurve3(HP.map((p) => V3(...p))), air = buildAir(30, { pts: 9, w: .014 }); q.add(hose.mesh, air.mesh, mesh(merge([cyl(.13, .30, s * (RHO + .36), MT + .14, 0, 'x', 20)]), m.brass)); const puff = buildAir(90, { pts: 10, w: .045 }); q.add(puff.mesh); g.add(q);
    return { q, M, top, bot, cv, pin, nut, ca, ga, hc, air, puff, s, v: V3() }; };
  const B = mk(1), T = mk(-1);
  /** one muscle: q the joint's angle, p its pressure 0..1, fly: how far it is still away [x, y, z], bolt 0..1, flow: +1 air in, -1 out */
  function muscle(o, t, qj, { p = 1, fly = 0, off = [0, 0, 0], bolt = 1, flow = 0, puff = 0, wide = false }) {
    const s = o.s, Lmax = ML, lay = s > 0 ? RHO * (qj - QMIN) : RHO * (QMAX - qj), y1 = MT - ML + lay, x = s * RHO, [fx, fy, fz] = off.map((v) => v * fly); const L = MT - y1, slack = Lmax - L;
    const w = sm(p, .0, .22), from = [x + fx, MT + fy, fz]; if (fly > .001 || slack < .004) o.M.set({ e: 0, press: 0, from, up: [0, 0, 1] }); else { const Lc = mix(Lmax, L, w); if (Lc - L < .002) o.M.set({ len: L, from, up: [0, 0, 1], press: p }); else o.M.set({ len: Lc, press: p, up: [0, 0, 1], curve: sagCurve([x, MT, 0], [x, y1, 0], Lc, [s * .35, 0, .94]), slim: .02 * (1 - w) }); }
    seat(o.top, o.M.ends[0]); seat(o.bot, o.M.ends[1]); const e = o.bot.userData.eye, yc = y1 - e; o.cv.position.set(x, yc, 0); const k = 1 - bolt; /* both come in from outside the picture; in the wide shot the nut is hidden behind the clevis */ o.pin.position.set(x, yc, (wide ? 15 : 3.4) * sm(k, .28, 1)); o.pin.visible = k < .99; o.nut.position.set(x + (wide ? 0 : 2.6 * sm(k, .26, .74)), yc, -.33 - .85 * sm(k, 0, .30)); o.nut.rotation.z = -k * 30; o.nut.visible = k < (wide ? .2 : .74); 
    /* the cable: down from the clevis, round under the pulley to the clamp at the bottom */ const pts = [[x, yc - 1.0, 0], [x, (yc - 1.0 + EY) / 2, 0], [x, EY + .25, 0]], end = -Math.PI / 2 + qj, a0 = s > 0 ? 0 : -Math.PI; for (let i = 0; i <= 8; i++) { const a = mix(a0, end, i / 8); pts.push([Math.cos(a) * RHO, EY + Math.sin(a) * RHO, 0]); } o.ca.set(pts, .5);
    o.ga.set(6 * p); o.air.set(flow >= 0 ? t : 1e3 - t, (i, u, w) => { o.hc.getPointAt(u, o.v); const a = hsh(i, 7) * 6.28, r = .075 * Math.sqrt(hsh(i, 8)); w[0] = o.v.x + r * Math.cos(a) * .3; w[1] = o.v.y + r * Math.sin(a); w[2] = o.v.z + r * Math.cos(a); }, { rate: 1.6, tail: .24, a: .9 * Math.abs(flow) });
    o.puff.set(t, (i, u, w) => { const a = hsh(i, 1) * 6.283, c = .42 * Math.sqrt(hsh(i, 2)), v = (1 - Math.exp(-u * 2.4)) * (1.9 + 2.2 * hsh(i, 3)); w[0] = s * (2.95 + v); w[1] = MT + .5 + Math.cos(a) * c * v + .25 * u * u; w[2] = .1 + Math.sin(a) * c * v; }, { rate: 2.3, tail: .34, a: .62 * puff }); }
  /** q: the angle of the forearm. b, t2: what the muscles do (see muscle()); rest: the weight stands on its block */
  return { group: g, B, T, load, arm, block, set(t, q, b, t2, { swing = 0, blockOn = 1, second = 1 } = {}) {
    arm.rotation.z = q; const ex = Math.cos(q) * FL, ey = EY + Math.sin(q) * FL; shk.position.set(ex, ey, 0); shk.rotation.z = swing; load.position.set(ex + Math.sin(swing) * .6, ey - .70, 0); load.rotation.z = swing; block.visible = blockOn > 0; block.scale.y = EY + Math.sin(QREST) * FL - .70 - 3.1 * .92; T.q.visible = second > 0; muscle(B, t, q, b); if (second) muscle(T, t, q, t2); } };
}
export const QREST = QMIN + SLACK, QMAX = QMIN + .21 * ML / RHO;

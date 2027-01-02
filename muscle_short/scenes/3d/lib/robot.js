// scenes/3d/lib/robot.js -- the robot arm the film ends on (our own design, after Bridgestone's and Festo's arms): shoulder, elbow and wrist are each worked by a pair of
// pneumatic muscles that hold the two ends of a cable round a pulley. pose(a1, a2, a3) in radians (upper arm from +x, then each joint from the link before it); every
// muscle's length follows from its joint's angle. hand() is the gripper alone, for the last shot.
import * as THREE from 'three';
import { box, cyl, merge, mesh, turned, plate, linkShape, buildHose, V3, sm, cl, mix, hsh } from './parts.js';
import { screwGeo, ringHoles, ringZ } from './geo.js';
import { buildMuscle, buildEnd, seat } from './braid.js';
import { buildLoad } from './motor.js';

export const SH = 8.6, UP = 6.2, FO = 4.7;
const PAIRS = [{ L: 4.5, r0: .30, rho: 1.00, mid: 1.05, N: 24, w: .050 }, { L: 4.0, r0: .25, rho: .80, mid: -1.35, N: 22, w: .045 }, { L: 2.7, r0: .18, rho: .52, mid: -.30, N: 18, w: .040 }];      // mid: the joint's angle at which both muscles are equally long
const E0 = .115;

/** the gripper: a palm with two curved fingers; its wrist is at the origin, it points along +x. open: 0..1 */
export function buildHand(m, k = 1) {
  const g = new THREE.Group(), F = []; g.add(mesh(merge([box(.75, .95, .85, .62, 0, 0, .10), box(.36, 1.5, .62, 1.02, 0, 0, .07)]), m.aluDark), mesh(merge([cyl(.30, .5, .18, 0, 0, 'x', 36), ...[[.62, .28], [.62, -.28]].map(([x, y]) => screwGeo(.07).translate(x, y, .425)), ...[.58, -.58].map((y) => cyl(.12, .80, 1.02, y, 0, 'z', 24))]), m.ferrule));
  for (const s of [1, -1]) { const f = new THREE.Group(); f.position.set(1.02, .58 * s, 0); const P = [[-.18, -.14], [.10, .22], [.95, .30], [1.75, -.02], [1.75, -.22], [1.10, -.16], [.75, -.02], [.25, -.20]].map(([x, y]) => [x, y * s, .07]); f.add(mesh(plate(s > 0 ? P.reverse() : P, .34, { b: .03 }), m.alu), mesh(box(.72, .10, .40, 1.34, -.22 * s + .02 * s, 0, .03).rotateZ(0), m.rubber)); g.add(f); F.push([f, s]); } g.scale.setScalar(k);
  return { group: g, set(open) { for (const [f, s] of F) f.rotation.z = s * mix(-.17, .30, open); } };
}

export function buildRobot({ G, m }) {
  const g = new THREE.Group(), yaw = new THREE.Group(); g.add(yaw);
  // ------------------------------------------------ the foot and the body that holds the shoulder
  g.add(mesh(merge([turned([[0, 0], [2.7, 0], [2.7, .45], [2.35, .7], [2.0, .8], [2.0, 1.25], [0, 1.25]], .05, 96)]), m.aluDark)); const fs = []; for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * Math.PI * 2; fs.push(screwGeo(.13).rotateX(-Math.PI / 2).translate(Math.cos(a) * 2.48, .58, Math.sin(a) * 2.48)); } g.add(mesh(merge(fs), m.screw));
  yaw.add(mesh(merge([turned([[0, 1.28], [1.95, 1.28], [1.95, 1.62], [1.75, 1.75], [0, 1.75]], .04, 96)]), m.turned)); const H = SH - 1.75, side = (z) => plate([[-1.45, 1.75], [1.45, 1.75], [1.45, 2.9, .5], [.95, SH - 1.1, .6], [.95, SH + .6, .7], [0, SH + 1.05, .5], [-.95, SH + .6, .7], [-.95, SH - 1.1, .6], [-1.45, 2.9, .5]], .20, { b: .03, holes: [[0, SH, .34], [0, SH - 1.9, .46], [0, SH - 3.3, .60], [0, SH - 4.9, .66]] }).translate(0, 0, z); void H;
  yaw.add(mesh(merge([side(-1.15)]), m.alu), mesh(merge([box(3.2, .35, 2.7, 0, 1.92, 0, .06), box(2.9, .34, .5, 0, 2.55, -.85, .05), cyl(.16, .5, -1.1, 2.3, -.9), box(2.7, .40, 1.1, 0, 2.55, 0, .06)]), m.aluDark)); const bs = []; for (const [x, y] of [[-1.1, 2.2], [1.1, 2.2], [0, 2.2]]) bs.push(screwGeo(.10).translate(x, y, -1.04)); yaw.add(mesh(merge(bs), m.screw));
  const pulley = (rho, w) => [turned([[.2, -w], [rho + .13, -w], [rho + .13, -w * .6], [rho - .05, -w * .25], [rho - .05, w * .25], [rho + .13, w * .6], [rho + .13, w], [.2, w]], .012, 88).rotateX(Math.PI / 2)], link = (len, ra, rb, holes, T, zz) => merge(zz.map((z) => plate(linkShape(len, ra, rb), T, { b: .022, holes }).translate(0, 0, z)));
  const shaft = (r, l, par, x = 0, y = 0) => { par.add(mesh(cyl(r, l, x, y, 0, 'z', 36), m.shaft)); const e = []; for (const s of [1, -1]) e.push(cyl(r * 1.55, .10, x, y, s * (l / 2 - .03), 'z', 6)); par.add(mesh(merge(e), m.nut)); };
  // ------------------------------------------------ upper arm and forearm: two thin plates each, holes, spacers
  const up = new THREE.Group(), fo = new THREE.Group(), hand = buildHand(m, .95); up.position.set(0, SH, 0); yaw.add(up); fo.position.set(UP, 0, 0); up.add(fo); hand.group.position.set(FO, 0, 0); fo.add(hand.group);
  const spac = (L, w, par, r = .09) => { const a = [], b = []; for (const [x, y] of L) { a.push(cyl(r, w, x, y, 0, 'z', 18)); b.push(screwGeo(r * .85).translate(x, y, w / 2 + .05), screwGeo(r * .85).rotateY(Math.PI).translate(x, y, -w / 2 - .05)); } par.add(mesh(merge(a), m.ferrule), mesh(merge(b), m.screw)); };
  up.add(mesh(link(UP, .66, .52, [[0, 0, .2], [1.35, 0, .34], [2.35, 0, .34], [3.35, 0, .32], [4.30, 0, .30], [5.15, 0, .26], [UP, 0, .18]], .12, [.40, -.40]), m.alu), mesh(merge([...pulley(1.00, .20), cyl(.40, .74, 0, 0, 0, 'z', 40)]), m.turned)); spac([[.85, .42], [.85, -.42], [1.85, .38], [1.85, -.38], [2.85, .36], [2.85, -.36], [3.85, .33], [3.85, -.33], [4.75, .31], [4.75, -.31]], .78, up); shaft(.22, 2.75, up); shaft(.17, 1.25, up, UP, 0);
  up.add(mesh(merge([box(.34, 2.1, .62, .78, 0, 0, .06)]), m.aluDark)); fo.add(mesh(merge([box(.26, 1.42, .46, 1.02, 0, 0, .05)]), m.aluDark));
  fo.add(mesh(link(FO, .50, .36, [[0, 0, .16], [1.55, 0, .25], [2.35, 0, .24], [3.10, 0, .22], [3.80, 0, .19], [FO, 0, .14]], .10, [.27, -.27]), m.alu), mesh(merge([...pulley(.80, .15), cyl(.30, .5, 0, 0, 0, 'z', 36)]), m.turned)); spac([[.66, .30], [.66, -.30], [1.95, .29], [1.95, -.29], [2.74, .27], [2.74, -.27], [3.46, .25], [3.46, -.25]], .52, fo, .07); shaft(.13, .84, fo, FO, 0); hand.group.add(mesh(merge([...pulley(.52, .11), cyl(.20, .4, 0, 0, 0, 'z', 28)]), m.turned));
  // ------------------------------------------------ three pairs of muscles
  const par = [yaw, up, fo], MU = PAIRS.map((P, j) => [1, -1].map((s) => { const q = new THREE.Group(), M = buildMuscle(G, { L0: P.L, r0: P.r0, N: P.N, w: P.w, th: .020 * P.r0 / .34 + .003, per: 4, cs: 8, ferr: P.r0 * 1.25 }), a = buildEnd(m, P.r0, { kind: 'rod', ferr: P.r0 * 1.25 }), b = buildEnd(m, P.r0, { kind: 'rod', ferr: P.r0 * 1.25 }), ca = buildHose(.035 + .015 * (P.r0 - .18) / .12, m.screw, { n: 46, k: 8 }); q.add(M.group, a, b, ca.mesh); par[j].add(q); return { q, M, a, b, ca, s }; }));
  // thin black air lines from the foot up along the arm
  const tube = buildHose(.065, m.black, { n: 200 }); yaw.add(tube.mesh); fo.add(mesh(box(.42, .30, .22, 2.0, 0, .42, .05), m.aluDark));
  // frames of the pairs: origin o (the muscle's far end), dir d towards the pulley, and the pulley's centre c, in the parent's space
  const FR = [{ d: [0, 1, 0], n: [1, 0, 0], start: 2.85, c: [0, SH], turn: Math.PI / 2 }, { d: [1, 0, 0], n: [0, -1, 0], start: 1.05, c: [UP, 0], turn: 0 }, { d: [1, 0, 0], n: [0, -1, 0], start: 1.24, c: [FO, 0], turn: 0 }];
  const ang = [0, 0, 0], load = buildLoad(m, .86, '20 kg'); g.add(load); const w3 = V3(), tip = V3();
  return { group: g, yaw, hand, load, MU,
    /** a: the three joint angles; fly: [f1, f2, f3], how far each pair still is from its place; press: shading only; y: turn of the whole arm */
    set(a, { fly = [0, 0, 0], y = 0, open = 0 } = {}) { yaw.rotation.y = y; up.rotation.z = a[0]; fo.rotation.z = a[1]; hand.group.rotation.z = a[2]; hand.set(open); a.forEach((v, i) => { ang[i] = v; });
      MU.forEach((pair, j) => pair.forEach((o) => { const P = PAIRS[j], F = FR[j], s = o.s, dq = a[j] - P.mid, len = Math.min(.999, Math.max(.752, 1 - E0 + s * P.rho * dq / P.L)) * P.L, f = fly[j], n = V3(...F.n).multiplyScalar(s * P.rho), d = V3(...F.d), side = f * f * (3 - 2 * f); o.q.visible = f < .999; if (!o.q.visible) return;
        const from = V3(0, F.start, 0); if (j) from.set(F.start, 0, 0); from.add(n).addScaledVector(V3(...F.n), s * side * (j ? 13 : 5.5)).add(V3(0, 0, side * 7)); if (j === 0) from.y += side * 2; o.M.set({ len: f > .02 ? mix(len, P.L, sm(f, 0, .25)) : len, from: from.toArray(), dir: F.d, up: [0, 0, 1] }); seat(o.a, o.M.ends[0]); seat(o.b, o.M.ends[1]); o.ca.mesh.visible = f < .30;
        if (o.ca.mesh.visible) { /* the cable from the muscle to the pulley and round it to its clamp on the far side */ const e1 = o.M.ends[1].p, C = F.c, pts = [[e1.x, e1.y, e1.z]], a0 = Math.atan2(n.y, n.x), sg = j === 0 ? s : s, end = a0 + sg * (j === 0 ? 1 : 1) * (1.45 - 0) ; const q0 = [C[0] + Math.cos(a0) * P.rho, C[1] + Math.sin(a0) * P.rho]; pts.push([(e1.x + d.x * .3), e1.y + d.y * .3, e1.z]); pts.push([q0[0] - d.x * .05, q0[1] - d.y * .05, 0]); for (let i = 1; i <= 6; i++) { const q = mix(a0, end, i / 6); pts.push([C[0] + Math.cos(q) * P.rho, C[1] + Math.sin(q) * P.rho, 0]); } o.ca.set(pts); } }));
      { const c0 = Math.cos(a[0]), s0 = Math.sin(a[0]), c1 = Math.cos(a[0] + a[1]), s1 = Math.sin(a[0] + a[1]), U = (x, y, z) => [c0 * x - s0 * y, SH + s0 * x + c0 * y, z], W = (x, y, z) => [c0 * UP + c1 * x - s1 * y, SH + s0 * UP + s1 * x + c1 * y, z];
        tube.set([[-1.0, 1.9, 1.25], [-1.55, 3.6, 1.2], [-1.6, 6.2, 1.05], [-1.15, SH - .5, 1.0], U(.55, .62, .92), U(1.5, .12, .66), U(3.0, -.05, .58), U(4.7, .02, .58), U(UP - .55, .42, .66), W(.45, .44, .66), W(1.2, .10, .56), W(1.95, 0, .46)]); } g.updateMatrixWorld(true); hand.group.localToWorld(tip.set(2.35, 0, 0)); g.worldToLocal(tip); return tip; } };
}

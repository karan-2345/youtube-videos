// scenes/3d/lib/rig.js -- the hook and the last shot: one artificial muscle hangs from a steel beam and lifts a whole car engine off its stand.
import * as THREE from 'three';
import { box, cyl, merge, mesh, lathe, turned, buildHose, V3, sm, cl, mix, hexNut } from './parts.js';
import { screwGeo } from './geo.js';
import { buildMuscle, buildEnd, seat, buildAir } from './braid.js';
import { buildEngine, EYES, buildChain } from './engine.js';
import { buildGauge, buildValve } from './gauge.js';
import { clearMat } from './mats.js';
import { hsh } from './common.js';

export const TOP = 19, LEN = 8, HOOK = 1.25, VX = 2.15, VY = 20.05, VZ = 1.15;
const SLING = 1.65, LOOSE = .58, ENGTOP = TOP - LEN - HOOK - SLING + LOOSE,      /* LOOSE: how much the sling hangs slack before it takes the weight */ 
  ENG0 = ENGTOP - EYES[0][1];
export function buildRig({ G, m }) {
  const g = new THREE.Group(), M = buildMuscle(G, { L0: LEN, per: 5, cs: 12 }), top = buildEnd(m, M.r0, { kind: 'rod' }), bot = buildEnd(m, M.r0, { kind: 'eye' }); g.add(M.group, top, bot);
  // the beam, its clamp and the clevis the muscle hangs from
  const B = TOP + 2.35; g.add(mesh(merge([box(70, .30, 2.6, 0, B - 1.4, 0), box(70, .30, 2.6, 0, B + 1.4, 0), box(70, 2.6, .26, 0, B, 0)]), m.frame), mesh(merge([box(1.9, .24, 3.2, 0, B - 1.68, 0, .05), box(1.0, .55, 1.0, 0, B - 1.98, 0, .08)]), m.aluDark)); for (const x of [-.72, .72]) for (const z of [-1.42, 1.42]) g.add(mesh(merge([cyl(.09, 1.2, x, B - 1.5, z), cyl(.19, .16, x, B - 1.10, z, 'y', 6), cyl(.19, .16, x, B - 1.88, z, 'y', 6)]), m.screw));
  const posts = []; for (const x of [-14, 14]) posts.push(box(2.0, B, .3, x, B / 2, -1), box(2.0, B, .3, x, B / 2, 1), box(.26, B, 2, x, B / 2, 0), box(5, .4, 5, x, .2, 0, .05)); g.add(mesh(merge(posts), m.frame));
  // the hook, the sling, the engine and its stand
  const hk = new THREE.Group(); hk.add(mesh(merge([new THREE.TorusGeometry(.20, .07, 16, 36).rotateY(Math.PI / 2).translate(0, .10, 0), cyl(.13, .42, 0, -.30, 0), new THREE.TorusGeometry(.33, .11, 18, 40, Math.PI * 1.45).rotateZ(-Math.PI * 1.05).translate(.0, -.85, 0)]), m.screw)); g.add(hk); const ch = EYES.map(() => buildChain(m.screw, 11)); g.add(...ch.map((c) => c.mesh));
  const eng = buildEngine(m); g.add(eng); const stand = new THREE.Group(), y0 = ENG0; stand.add(mesh(merge([box(5.6, .34, .5, 0, y0 - .85, -1.2, .04), box(5.6, .34, .5, 0, y0 - .85, 1.2, .04), box(.5, .34, 3.0, -2.5, y0 - .87, 0, .04), box(.5, .34, 3.0, 2.5, y0 - .87, 0, .04), ...[-2.5, 2.5].flatMap((x) => [-1.2, 1.2].map((z) => box(.42, y0 - 1.5, .42, x, (y0 - 1) / 2 + .2, z, .04))), box(5, .25, .25, 0, 1.2, 1.2), box(5, .25, .25, 0, 1.2, -1.2)]), m.frame), mesh(merge([box(.9, .68, 3.2, -1.1, y0 - .34, 0, .05), box(.9, .68, 3.2, 1.45, y0 - .34, 0, .05)]), m.oak)); g.add(stand);
  for (const x of [-2.5, 2.5]) for (const z of [-1.2, 1.2]) stand.add(mesh(cyl(.38, .30, x, .38, z, 'x', 32), m.black));
  // the air: main, valve, gauge, clear hose into the muscle's head
  const V = buildValve(m, .92), ga = buildGauge(m, .62); V.group.position.set(VX, VY, VZ); ga.group.position.set(VX + 1.9, VY + 1.05, VZ); g.add(V.group, ga.group); g.add(mesh(merge([cyl(.15, 9, VX + 5.1, VY, VZ, 'x', 24), cyl(.25, .5, VX + 1.9, VY, VZ, 'x', 6), box(.5, .9, .25, VX + 3.4, VY + .25, VZ - .1, .05), box(.5, .25, 1.2, VX + 3.4, VY + .75, VZ - .6, .05)]), m.ferrule));
  const port = V3(.47, TOP - .02 + .20, 0), hose = buildHose(.125, clearMat({ edge: .8, a: .16 })), HP = [[VX - .55, VY, VZ], [VX - 1.0, VY - .02, VZ - .02], [1.02, VY - .45, VZ * .55], [.98, TOP + .30, .12], [port.x + .05, port.y, 0], [port.x - .12, port.y, 0]]; hose.set(HP); hose.mesh.castShadow = false; hose.mesh.renderOrder = 7; g.add(hose.mesh, mesh(merge([cyl(.15, .34, .52, TOP + .18, 0, 'x', 24), cyl(.2, .16, .42, TOP + .18, 0, 'x', 6)]), m.brass)); const hc = new THREE.CatmullRomCurve3(HP.map((p) => V3(...p))), air = buildAir(46, { pts: 10, w: .016 }), q = V3(); g.add(air.mesh);
  const st = { lift: 0 };
  return { group: g, M, top, bot, eng, V, ga, st,
    /** u: seconds after the first frame of the film (the last shot runs into it with u < 0) */
    set(u) {
      const open = sm(u, -.80, -.30), e = .185 * (.50 * sm(u, -.30, 1.7) + .50 * sm(u, .9, 4.9)) + .0022 * Math.sin(u * 5.2) * sm(u, 1, 2) * Math.exp(-Math.max(0, u - 1.2) * .5), fr = mix(-.16, 1.25, cl((u + .30) / 1.75) ** .92);
      M.set({ e, front: fr, soft: .30, from: [0, TOP, 0], dir: [0, -1, 0], press: sm(u, -.2, 1.2) }); seat(top, M.ends[0]); seat(bot, M.ends[1]);
      const c = LEN - M.len - LOOSE, lift = c < -.07 ? 0 : c > .07 ? c : (c + .07) ** 2 / .28, y = M.ends[1].p.y; st.lift = lift; const sw = .010 * Math.sin(u * 2.1) * sm(u, .8, 2.4), hy = y - bot.userData.eye; hk.position.set(0, hy, 0); const ey = ENGTOP + lift + (.0); eng.position.set(0, ey - EYES[0][1], 0); eng.rotation.set(0, .0, sw * .4);
      ch.forEach((c, i) => c.set([i ? .06 : -.06, hy - 1.06, 0], [EYES[i][0], ey + .12, EYES[i][2]])); V.set(open); ga.set(6.0 * (.02 + .98 * sm(u, -.4, 1.4)) + .05 * Math.sin(u * 9) * sm(u, .4, 1));
      air.set(u + 20, (i, s, o) => { hc.getPointAt(s, q); const a = hsh(i, 7) * 6.28, r = .085 * Math.sqrt(hsh(i, 8)); o[0] = q.x + r * Math.cos(a) * .4; o[1] = q.y + r * Math.sin(a); o[2] = q.z + r * Math.cos(a); }, { rate: 1.7, tail: .22, a: .9 * open * (1 - sm(u, 4.6, 5.6) * .6) });
    } };
}

// scenes/3d/Muscle.js -- the Short's scene. setup(ctx) -> { scene, camera, update(t), post, look }
// Every picture is a pure function of t. The sets are built when a shot first needs them. The hook and the last shot are one take: u = t, and u = t - D.
import * as THREE from 'three';
import { V3, cl, mix, lin, sm, hsh } from './lib/common.js';
import { buildType } from './lib/type.js';
import { buildEnv, grainTex } from './lib/studio.js';
import { calm } from './lib/materials.js';
import { softShadows } from './lib/light.js';
import { filmMats } from './lib/mats.js';
import { buildHall } from './lib/hall.js';
import { buildRig, TOP, LEN, VX, VY, VZ } from './lib/rig.js';
import { buildMotor, buildStiff, buildBall, swingAt } from './lib/motor.js';
import { buildFlesh, EL } from './lib/flesh.js';
import { buildRubber, buildMacro, buildHang, buildTwins, buildInside, buildPush, RT, RL, TTOP, TW } from './lib/sets.js';
import { buildBraider, FELL, BY, RINGY } from './lib/braider.js';
import { buildJoint, QREST, QMAX, QMIN, EY, MT, RHO } from './lib/joint.js';
import { buildRobot, SH, UP, FO } from './lib/robot.js';

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, PI = Math.PI; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  const st = (n) => CUTS.find((x) => x[0] === n)[1], en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a) s = n; return s; };
  const Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25); softShadows();
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, .05, 300);
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc)) || any(isinf(oLc))) oLc = vec3(0.); oLc = max(oLc, vec3(0.)); { float pk = max(oLc.r, max(oLc.g, oLc.b)); if (pk > 1.) oLc *= (1. + .55 * (1. - exp(-(pk - 1.) / .55))) / pk; } gl_FragColor = vec4(oLc, diffuseColor.a); /* a soft ceiling just above white: a mirror flash on an edge would be scattered as specks by the lens blur */');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; scene.background = new THREE.Color(data.palette.bg); scene.environment = buildEnv(renderer); await document.fonts.load('700 98px "Gelasio"');
  const G = grainTex(), m = filmMats(G, data.palette), hall = buildHall(G, m); scene.add(hall.group);
  const key = new THREE.DirectionalLight('#fff2e2', 2), rim = new THREE.DirectionalLight('#dfe9f6', 1), fill = new THREE.DirectionalLight('#e9ebea', .3); scene.add(key, key.target, rim, rim.target, fill, fill.target); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0005; key.shadow.radius = 26;

  // ================================================================== the sets
  const ctx = { G, m, renderer, data, A, st, en }, BUILD = { rig: buildRig, motor: buildMotor, stiff: (c) => { const r = buildStiff(c), b = buildBall(c.m); r.group.add(b.group); r.ball = b; return r; }, flesh: buildFlesh, rubber: buildRubber, macro: buildMacro, hang: buildHang, twins: buildTwins, inside: buildInside, push: buildPush, braider: buildBraider, joint: buildJoint, robot: (c) => { const r = buildRobot(c), b = buildBall(c.m); r.group.add(b.group); r.ball = b; r.stand = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1, 2.6).translate(0, .5, 0), c.m.oak); r.stand.castShadow = r.stand.receiveShadow = true; r.group.add(r.stand); return r; } };
  const made = {}, need = (k) => { if (made[k]) return made[k]; const r = BUILD[k](ctx); made[k] = r; r.group.visible = false; calm(r.group); scene.add(r.group); return r; };
  const SETOF = { hook: 'rig', motor: 'motor', stiff: 'stiff', flesh: 'flesh', hose: 'rubber', bulge: 'rubber', stays: 'rubber', braider: 'braider', spiral: 'macro', thread: 'hang', swing: 'macro', diamond: 'macro', quarter: 'twins', inside: 'inside', bolt: 'joint', rise: 'joint', limp: 'joint', push: 'push', second: 'joint', body: 'flesh', both: 'joint', robot: 'robot', bump: 'robot', last: 'rig' };
  // a light: k strength, p where it stands (direction), h half the size of what casts shadows, e the room's own light, r/rp the edge light, f/fp the fill
  const LIT = { rig: { k: 2.5, p: [-9, 12, 14], h: 11, e: .62, r: 1.5, rp: [12, 7, -12], f: .25, fp: [10, 2, 12] },
    mid: { k: 2.5, p: [-9, 12, 13], h: 9, e: .62, r: 1.5, rp: [12, 7, -12], f: .25, fp: [10, 2, 12] }, macro: { k: 2.5, p: [-10, 9, 13], h: 5.5, e: .66, r: 1.5, rp: [11, 5, -11], f: .22, fp: [10, 0, 12], dim: .9 }, tight: { k: 2.5, p: [-9, 10, 13], h: 2.6, e: .62, r: 1.4, rp: [11, 5, -10], f: .2, fp: [10, 0, 12], dim: .85 },
    braid: { k: 2.5, p: [-9, 13, 12], h: 9.5, e: .64, r: 1.5, rp: [12, 7, -12], f: .25, fp: [10, 2, 12] }, robot: { k: 2.5, p: [-9, 12, 13], h: 10.5, e: .62, r: 1.5, rp: [12, 7, -12], f: .25, fp: [10, 2, 12] } };
  const light = (L, at) => { key.intensity = L.k; key.position.set(at[0] + L.p[0] * 2, at[1] + L.p[1] * 2, at[2] + L.p[2] * 2); key.target.position.set(...at); const c = key.shadow.camera, d = 2 * Math.sqrt(L.p[0] ** 2 + L.p[1] ** 2 + L.p[2] ** 2), h = L.h; if (c.right !== h || c.far !== d + h * 2.2) { c.left = -h; c.right = h; c.top = h; c.bottom = -h; c.near = Math.max(.5, d - h * 2.2); c.far = d + h * 2.2; c.updateProjectionMatrix(); } key.shadow.normalBias = 2 * h / 2048 * 1.4; key.shadow.radius = L.sr ?? 26; scene.environmentIntensity = L.e; for (const [l, i, p] of [[rim, L.r, L.rp], [fill, L.f, L.fp]]) { l.intensity = i; l.position.set(at[0] + p[0], at[1] + p[1], at[2] + p[2]); l.target.position.set(...at); } hall.U.uDim.value = L.dim ?? 1; };

  // ================================================================== cameras: C(t, target, distance, azimuth, elevation, lens, roll)
  const C = (t, p, d, az, el, f = 30, ro = 0) => ({ t, v: [p[0], p[1], p[2], Math.log(d), az, el, f, ro] });
  const track = (t, K) => { if (t <= K[0].t) return K[0].v; for (let i = 0; i + 1 < K.length; i++) if (t <= K[i + 1].t) { const a = K[i], b = K[i + 1], h = b.t - a.t, u = (t - a.t) / h, p = K[i - 1], n = K[i + 2], u2 = u * u, u3 = u2 * u; return a.v.map((A0, j) => { const B0 = b.v[j], s = (B0 - A0) / h, lim = (q, s0, s1) => (s0 * s1 <= 0 ? 0 : Math.sign(q) * Math.min(Math.abs(q), 3 * Math.min(Math.abs(s0), Math.abs(s1)))); const e = K.soft ? 0 : s, s0 = p ? (A0 - p.v[j]) / (a.t - p.t) : 0, s1 = n ? (n.v[j] - B0) / (n.t - b.t) : 0; const m0 = (p ? lim((B0 - p.v[j]) / (b.t - p.t), s0, s) : e) * h, m1 = (n ? lim((n.v[j] - A0) / (n.t - a.t), s, s1) : e) * h; /* it never swings past a key and back */ return (2 * u3 - 3 * u2 + 1) * A0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * B0 + (u3 - u2) * m1; }); } return K[K.length - 1].v; };
  const soft = (K) => { K.soft = true; return K; };
  const heroCam = (u) => track(u, [C(-1.5, [1.75, TOP + 1.25, .6], 14.5, .22, .03), C(-.62, [1.35, TOP + .55, .5], 11, .30, .03), C(.35, [.02, TOP - 2.6, 0], 4.3, .46, .02), C(.95, [0, TOP - 3.6, 0], 5.0, .44, .02), C(2.15, [.0, 11.2, 0], 34, .42, .0), C(3.2, [.0, 10.9, 0], 32, .26, -.03), C(4.75, [.0, 9.5, 0], 24.5, -.10, -.05), C(5.9, [.0, 9.3, 0], 23, -.24, -.05)]);
  const COVER = Q.get('cover') === '1' && C(0, [+(Q.get('cx') || 2.15) * .95, +(Q.get('cy') || 12.6), +(Q.get('cx') || 2.15) * -.31], +(Q.get('cd') || 40), .32, .0).v;      /* tools/cover.py: the whole muscle and its engine on the left, the title on the plain wall beside them */
  /** the diamond shot: how far the sleeve has shortened, and how far its front has come towards the camera by then (a thread at 21 degrees on a radius of .34). The camera backs off by as much: a
      swelling surface that comes closer looks a third bigger, and that hid the whole shortening on screen */
  const eDia = (t) => { const b = en('diamond'), u = sm(t, A.wider - .22, A.shorter2 + .30), back = sm(t, A.shorter2 + .45, A.shorter2 + .95); return mix(.24 * u, 0, back) + .25 * sm(t, A.alltog - .1, b - .15) * back; };
  const swell = (e, a = 21 * Math.PI / 180) => .34 * (Math.sqrt(1 - ((1 - e) * Math.cos(a)) ** 2) / Math.sin(a) - 1);
  function cam(s, t) { if (COVER) return COVER; const a = st(s), b = en(s); switch (s) {
    case 'hook': return heroCam(t);
    case 'last': return heroCam(t - D);
    case 'motor': return track(t, soft([C(a - .2, [-.1, 11.0, 0], 17, .55, .10), C(a + 1.5, [0, 11.1, 0], 26.5, .30, .08), C(b + .1, [0, 11.1, 0], 25, .16, .06)]));
    case 'stiff': return track(t, [C(a, [1.25, 9.2, 0], 39, -.40, .05), C(b, [1.15, 9.2, 0], 36.5, -.18, .03)]);
    case 'flesh': return track(t, soft([C(a - .1, [.55, 8.7, .2], 12.5, .62, .04), C(A.ours - .45, [.5, 8.5, .2], 14.5, .50, .04), C(A.ours + .75, [1.3, 7.6, 0], 31, .26, .03), C(b + .1, [1.5, 7.7, 0], 30, .18, .03)]));
    case 'hose': return track(t, soft([C(a - .1, [1.5, RT + .1, 0], 11.5, .46, .06), C(b + .1, [.3, RT - 3.0, 0], 14.5, .22, .02)]));
    case 'bulge': return track(t, soft([C(a - .1, [.3, 13.6, 0], 37, .12, .02), C(b + .1, [.3, 13.7, 0], 34, -.04, .01)]));
    case 'stays': return track(t, soft([C(a - .1, [.75, 7.22, 0], 13.5, .42, -.01), C(b + .1, [.75, 6.95, 0], 12.4, .30, .0)]));
    case 'thread': return track(t, soft([C(a - .1, [0, 10.9, 0], 27, -.30, .0), C(b + .1, [0, 9.9, 0], 28.5, -.12, .01)]));
    case 'spiral': return track(t, [C(a, [0, .3, 0], 6.2, -.75, .10), C(b, [0, -.3, 0], 5.6, .30, .02)]);
    case 'swing': return track(t, soft([C(a - .1, [0, .05, 0], 2.9, .26, .10), C(A.pushes - .1, [0, 0, 0], 3.0, .16, .06), C(b + .1, [0, 0, 0], 3.7, .0, .0)]));
    case 'diamond': { const v = [...track(t, soft([C(a - .1, [.0, 0, .2], 2.6, .22, .06), C(A.diamond1 + .3, [0, -.02, .34], 1.34, .06, .02), C(A.wider - .20, [0, -.03, .385], 1.17, .0, .0), C(A.shorter2 + .42, [0, -.03, .385], 1.17, .0, .0), C(b - .25, [0, .0, 0], 20, .0, .0), C(b + .2, [0, .0, 0], 20.8, .0, .0)]))]; v[2] += swell(eDia(t)); return v; }
    case 'quarter': return track(t, soft([C(a - .1, [.15, 8.8, 0], 33, .16, .0), C(b + .1, [.15, 8.8, 0], 31.5, .05, .0)]));
    case 'inside': return track(t, soft([C(a - .1, [0, 11.6, 0], 13.5, -.10, .02), C(b + .1, [0, 10.4, 0], 17.5, .10, .0)]));
    case 'braider': return track(t, soft([C(a - .1, [0, 12.6, 0], 42, .55, .10), C(a + 1.1, [0, 12.3, 0], 41, .42, .13), C(A.joseph + .75, [0, 10.4, 0], 33, .20, .40), C(A.sleeve - .1, [0, FELL - .7, 0], 11.5, -.05, .24), C(b + .1, [0, FELL + .3, 0], 7.6, -.32, .12)]));
    case 'bolt': case 'rise': return track(t, soft([C(st('bolt') - .1, [RHO - .1, 7.9, 0], 7.2, .66, .10), C(A.bolt + .42, [RHO - .1, 7.8, 0], 7.6, .52, .08), C(A.letin + .25, [1.35, 8.2, 0], 33.5, .30, .05), C(en('rise') + .1, [1.45, 8.4, 0], 32, .18, .04)]));
    case 'limp': return track(t, soft([C(a - .1, [1.3, 9.6, 0], 29, -.34, .05), C(A.out1, [1.3, 9.4, 0], 27, -.26, .04), C(b + .1, [1.2, 10.6, 0], 16.5, -.12, .03)]));
    case 'second': return track(t, soft([C(a - .1, [.9, 8.8, 0], 34, .42, .05), C(b + .1, [.9, 8.8, 0], 32, .24, .04)]));
    case 'both': return track(t, soft([C(a - .1, [1.25, 8.6, 0], 32.5, .10, .03), C(b + .1, [1.25, 8.6, 0], 31, -.10, .03)]));
    case 'robot': return track(t, soft([C(a - .1, [2.3, 8.4, 0], 41, -.42, .06), C(A.robot, [2.5, 8.6, 0], 38, -.10, .04), C(b + .1, [2.3, 9.2, 0], 37, .14, .03)]));
    case 'bump': return track(t, soft([C(a - .1, [2.4, 9.5, 0], 42, .30, .03), C(b + .1, [2.45, 9.5, 0], 40, .16, .02)]));
    case 'push': return track(t, soft([C(a - .1, [.5, 3.3, 0], 25.5, .98, .15), C(b + .1, [.4, 3.3, 0], 24, .82, .17)]));
    case 'body': return track(t, soft([C(a - .1, [1.5, 7.9, 0], 32.5, .30, .03), C(b + .1, [1.4, 7.7, 0], 31, .18, .03)]));
    default: return track(t, [C(a, [0, 10, 0], 30, .2, .05), C(b, [0, 10, 0], 28, .1, .05)]); } }
  const place = (c, v) => { const [x, y, z, ld, az, el, f, ro] = v, d = Math.exp(ld), ce = Math.cos(el); c.position.set(x + d * ce * Math.sin(az), y + d * Math.sin(el), z + d * ce * Math.cos(az)); c.up.set(0, 1, 0); c.fov = f; c.near = Math.max(.02, d * .06); c.far = d + 130; c.lookAt(x, y, z); if (ro) c.rotateZ(ro); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return d; };

  // ================================================================== the joint and the robot: what they do, as functions of time
  const UPQ = QMAX - .02, LOWQ = -.45;
  function jointAt(t, s, a, b) { const q = made.joint;
    if (s === 'bolt' || s === 'rise') { const p = sm(t, A.letin - .05, A.in1 + .25), u = sm(t, A.in1 - .05, A.load2 + .15), w = t - A.load2 - .1; q.set(t, mix(QREST, UPQ, u) + .012 * Math.sin(w * 9) * Math.exp(-Math.max(0, w) * 3) * sm(w, 0, .1), { p, bolt: lin(t, st('bolt') - .05, A.bolt + .48), flow: sm(t, A.letin - .1, A.letin + .1) * (1 - sm(t, A.load2, A.load2 + .4)) }, null, { second: 0, swing: .05 * Math.sin((t - A.in1) * 3.2) * sm(t, A.in1, A.load2) }); }
    if (s === 'limp') { const u = cl((t - A.letout - .12) / (A.out1 + .22 - A.letout - .12)), d = u * u * (3 - 2 * u) * .5 + .5 * u * u, p = mix(1, .24, sm(t, A.letout, A.out1 + .1)) * (1 - sm(t, A.out1 + .55, A.limp + .12)); q.set(t, mix(UPQ, QREST, d), { p, flow: -sm(t, A.letout - .05, A.letout + .05) * (1 - sm(t, A.out1, A.out1 + .6)), puff: sm(t, A.letout - .03, A.letout + .05) * (1 - sm(t, A.out1 - .1, A.out1 + .5)) }, null, { second: 0, swing: -.06 * Math.sin((t - A.letout) * 4) * sm(t, A.letout, A.letout + .3) * (1 - sm(t, A.out1, A.out1 + .2)) }); }
    if (s === 'second') { const fl = 1 - sm(t, a + .05, A.other - .15); q.set(t, UPQ, { p: 1 }, { p: 0, fly: fl, off: [-6, 1.2, 5], bolt: lin(t, A.other - .25, A.other + .5), wide: true }, { blockOn: 0 }); }
    if (s === 'both') { const D1 = sm(t, A.fills - .25, A.empties + .05), U1 = sm(t, A.joint - .08, A.moves + .28), D2 = sm(t, A.bothw - .02, b + .1), u = 1 - D1 + U1 - D2, v = (x) => mix(.24, 1, x), du = (D1 - sm(t - .05, A.fills - .25, A.empties + .05)) - (U1 - sm(t - .05, A.joint - .08, A.moves + .28)) + (D2 - sm(t - .05, A.bothw - .02, b + .1)), fl = Math.max(-1, Math.min(1, du * 30)); q.set(t, mix(LOWQ, UPQ, u), { p: v(u), flow: -fl }, { p: v(1 - u) * sm(t, a - .1, a + .5) + .24 * (1 - sm(t, a - .1, a + .5)) * 0, flow: fl }, { blockOn: 0, swing: .10 * fl * Math.sin(t * 3) }); } }
  const LO = [.86, -1.86, -.50], HI = [1.43, -1.56, -.84], hitT = () => A.give - .12, KW = 9;
  function robotAt(t, s, a, b) { const q = made.robot, L = 11, r = q.ball.r; let p, k = 0, fly = [0, 0, 0], open = .26; q.ball.group.visible = s === 'bump';
    if (s === 'robot') { fly = [0, 1, 2].map((i) => 1 - sm(t, a - .05 + i * .22, a + .62 + i * .24)); const u = sm(t, A.robot - .35, A.strong2 + .30); p = LO.map((v, i) => mix(v, HI[i], u)); open = mix(.9, .26, sm(t, A.robot - .75, A.robot - .4)); k = u; }
    else { const u = t - hitT(), x = u < 0 ? 0 : Math.sin(u * KW) * Math.exp(-u * (u * KW < Math.PI ? .0 : 2.3) + (u * KW < Math.PI ? 0 : 2.3 * Math.PI / KW * .6) - (u * KW < Math.PI ? 0 : .35)); p = [HI[0] - .20 * x, HI[1] - .12 * x, HI[2] + .14 * x]; k = 1; q.dx = x; }
    const tip = q.set(p, { fly, open }), lo = q.lo ??= (() => { const v = q.set(LO, {}).clone(); q.set(p, { fly, open }); return v; })(), on = s === 'bump' || t > A.robot - .35; const sw = s === 'bump' ? .16 * Math.sin((t - hitT()) * 4.2) * sm(t, hitT(), hitT() + .2) : .05 * Math.sin((t - A.robot) * 3) * sm(t, A.robot, A.strong2);
    q.load.position.copy(on ? tip : lo); q.load.position.y += .30; q.load.rotation.z = sw; q.stand.position.set(lo.x, 0, 0); q.stand.scale.y = lo.y + .30 - 3.1 * .86; q.stand.visible = s === 'robot';
    if (s === 'bump') { const w = Math.sqrt(98.1 / L), a0 = .36, v = a0 * L * w, A1 = v / KW, u = t - hitT(), el = [Math.cos(HI[0]) * 5.3, SH + Math.sin(HI[0]) * 5.3], X = el[0] - .80 - r, P = [X, el[1] + L, 0], e = .62; let ang; if (u < 0) ang = a0 * Math.sin(Math.min(Math.PI / 2, -u * w)); else if (u < Math.PI / KW) ang = -A1 / L * Math.sin(u * KW) * .78; else { const q = (u - Math.PI / KW) * w; ang = a0 * (q < Math.PI ? e : e * .5) * Math.abs(Math.sin(q)); }; q.ball.set(P, L, ang); } }

  /* the robot of the last scene turns the lever of the valve in the hook's rig: its hand follows the lever, two links do the rest */
  function valveHand(u) { const q = made.robot, R = q.group, a = sm(u, -.80, -.30), k = .92, rl = 1.22, gx = VX + rl * Math.sin(Math.PI / 2 * a), gy = VY + rl * Math.cos(Math.PI / 2 * a), ap = 1 - sm(u, -1.55, -1.02), wd = sm(u, -.24, .55), hx = mix(-1.08, -.42, a), xr = VX + 6.3, yr = VY + rl - 10.4; R.visible = true; R.position.set(xr, yr, VZ + .60 * k); R.rotation.y = Math.PI; q.ball.group.visible = q.stand.visible = q.load.visible = false;
    const tx = xr - (gx + .9 * ap + 2.2 * wd), ty = gy + 1.0 * ap + 1.6 * wd - yr, wx = tx - 2.05 * Math.cos(hx), wy = ty - 2.05 * Math.sin(hx) - SH, d2 = wx * wx + wy * wy, d = Math.sqrt(d2), c = Math.max(-1, Math.min(1, (d2 - UP * UP - FO * FO) / (2 * UP * FO))), a2 = -Math.acos(c), a1 = Math.atan2(wy, wx) - Math.atan2(FO * Math.sin(a2), UP + FO * Math.cos(a2)); q.set([a1, a2, hx - a1 - a2], { open: Math.max(1 - sm(u, -1.15, -.88), sm(u, -.32, -.12)) * .9 }); void d; }

  // ================================================================== every frame
  let cur = ''; const poseMotor = (t, a) => { const q = made.motor; q.group.position.set(0, 9.6, 0); q.group.rotation.set(-1.02, 0, -.10); q.set(sm(t, a - .25, A.motors + .15), t * 5); };
  async function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = shotAt(frameT), set = SETOF[s], a = st(s), b = en(s); cur = s; place(camera, cam(s, t)); if (typeOnly) { if (s === 'motor') { need('motor'); poseMotor(t, a); } type.draw(t, s); return; }
    if (BUILD[set]) need(set); for (const k of Object.keys(made)) made[k].group.visible = k === set; hall.group.position.y = set === 'macro' ? -12 : set === 'push' ? -9 : 0; if (made.robot) { made.robot.group.position.set(0, 0, 0); made.robot.group.rotation.y = 0; }
    if (set === 'rig') { light(LIT.rig, [0, 12, 0]); const u = s === 'last' ? t - D : t; made.rig.set(u); if (u < .7) { need('robot'); valveHand(u); } }
    const f = t - a, MA = made.macro;
    if (set === 'motor') { light(LIT.mid, [0, 12, 0]); poseMotor(t, a); }
    if (set === 'stiff') { light(LIT.mid, [1, 8, 0]); const q = made.stiff, L = 11, x = -1.1 - q.ball.r; q.ball.set([x, 9.0 + L, 0], L, swingAt(t, A.stiff + .06, .36, L, .78)); const k = Math.max(0, t - A.stiff - .06); q.load.rotation.z = t > A.stiff + .06 ? .010 * Math.sin(k * 22) * Math.exp(-k * 5) : 0; }
    if (set === 'flesh') { light(LIT.mid, [0, 8, 0]); const q = made.flesh; if (s === 'flesh') { const u = sm(t, A.ours - .15, A.ours + 1.05); q.set(mix(.42, 1.92, u) - .05 * Math.sin(f * 2), u, 0); } else { const u = sm(t, A.triceps - .18, A.triceps + .55); q.set(mix(1.75, .62, u), 1 - u, u); } }
    if (set === 'rubber') { light(s === 'bulge' ? LIT.mid : LIT.macro, [0, s === 'stays' ? 8 : RT - 4, 0]); made.rubber.set(t, sm(t, st('hose') + .4, A.full + .9), .30 * sm(t, A.bulges - .12, A.bulges + .30) + .70 * sm(t, A.bulges + .2, A.balloon + .55), sm(t, st('hose') + .15, st('hose') + .5)); }
    if (set === 'hang') { light(LIT.mid, [0, 11, 0]); const u = t - (a + .28), w = 7.5; made.hang.set(u < 0 ? 0 : 1.05 * (1 - Math.exp(-u * 3.2) * Math.cos(u * w)), u < 0 ? 0 : .006 * (1 - Math.exp(-u * 9) * Math.cos(u * 30)), .03 * Math.sin(u * 3) * sm(u, 0, .4)); }
    if (set === 'macro') { light(s === 'diamond' ? (t > A.shorter2 + .5 ? LIT.macro : LIT.tight) : LIT.tight, [0, 0, 0]); for (const q of [...MA.arr, ...MA.ghost, ...MA.live]) q.mesh.visible = false;
      if (s === 'spiral') { MA.set({ e: 0, press: 0 }); MA.M.hi([[MA.I + 1], [-(MA.mod(MA.J) + 1)]], 1); MA.M.U.uHiS.value[0].set(-1, MA.M.S * sm(t, a + .05, A.crossing + .25)); MA.M.U.uHiS.value[1].set(MA.M.S * (1 - sm(t, A.crossing - .05, A.spirals + .30)), 99); }
      if (s === 'swing') { const u = .5 * sm(t, A.pushes - .1, A.swing) + .5 * sm(t, A.outwards, A.swing + .75); MA.set({ e: .24 * u, press: u }); MA.M.hi([[MA.I + 1], [-(MA.mod(MA.J) + 1)]], 1); }
      if (s === 'diamond') { const back = sm(t, A.shorter2 + .45, A.shorter2 + .95), e = eDia(t), dz = swell(e); MA.set({ cell: true, e, press: cl(e / .2) }); MA.M.hi(MA.cellHi(), sm(t, a + .25, a + .7) * (1 - back)); const c = MA.corners(.045), g0 = MA.rest ??= (() => { MA.set({ cell: true, e: 0, press: 0 }); const r = MA.corners(.045); MA.set({ cell: true, e, press: cl(e / .2) }); return r; })(), oo = 1 - sm(t, A.shorter2 + .30, A.shorter2 + .46), og = sm(t, A.wider - .3, A.wider - .1) * oo; const gz = g0.map((p) => [p.x, p.y, p.z + dz]) /* the old shape rides on the swelling surface, so that the two can be compared */; MA.ghost.forEach((q, i) => q.set(gz[i], gz[(i + 1) % 4], og * .50, { w: .0055, head: 0 })); const ol = sm(t, A.diamond1 + .02, A.diamond1 + .30) * (1 - sm(t, A.shorter2 + .38, A.shorter2 + .56)); MA.live.forEach((q, i) => q.set(c[i], c[(i + 1) % 4], ol, { w: .0095, head: 0 }));
        const ar = (q, p, dx, dy, o, L = .050, gp = .018) => q.set([p.x + dx * gp, p.y + dy * gp, p.z + .02], [p.x + dx * (gp + L), p.y + dy * (gp + L), p.z + .02], o, { w: .0125 }), ow = sm(t, A.wider - .12, A.wider + .10) * (1 - sm(t, A.shorter2 - .30, A.shorter2 - .1)), os = sm(t, A.shorter2 - .15, A.shorter2 + .05) * oo; const [p0, p1, p2, p3] = c, l = p1.x < p3.x ? p1 : p3, r = p1.x < p3.x ? p3 : p1, tp = p0.y > p2.y ? p0 : p2, bt = p0.y > p2.y ? p2 : p0; ar(MA.arr[0], l, -1, 0, ow); ar(MA.arr[1], r, 1, 0, ow);
        for (const [q, p, s] of [[MA.arr[2], tp, 1], [MA.arr[3], bt, -1]]) q.set([p.x, p.y + s * .080, p.z + .02], [p.x, p.y + s * .030, p.z + .02], os, { w: .0125 }); } }
    if (set === 'twins') { light(LIT.mid, [0, 11, 0]); const u = sm(t, a + .02, A.quarter + .30); made.twins.set(.25 * u, cl(u * 1.3), sm(t, a + .2, a + .5)); }
    if (set === 'inside') { light(LIT.macro, [0, 11, 0]); const u = sm(t, a + .1, b - .35); made.inside.set(t, mix(.02, .235, u), 1, 10.6); }
    if (set === 'push') { light(LIT.mid, [0, 3, 0]); const q = made.push, p = sm(t, a - .1, A.pull2 + .20), w = sm(t, A.pull2 + .38, A.never + .05), z = sm(t, A.never - .1, A.push + .30); const L = w > 0 ? mix(5.35, 6.98, w) - 1.5 * z : mix(6.9, 5.35, p); q.set(w >= 1 ? 6.98 - 1.5 * z : L, z > 0 ? -.75 * z : 0, w > 0 ? 1 - w : .3 + .7 * p, 1, sm(t, A.never - .01, A.never + .32)); const o1 = sm(t, A.pull2 - .22, A.pull2 - .02) * (1 - sm(t, A.pull2 + .36, A.pull2 + .52)), o2 = sm(t, A.never - .1, A.never + .08) * (1 - sm(t, b - .12, b)), xl = q.B[0].position.x, xr = q.B[1].position.x; q.A[0].set([xl - .5, 3.75, 0], [xl + 1.5, 3.75, 0], o1); if (o2 > 0) q.A[1].set([xr + .7, 3.75, 0], [xr - 1.3, 3.75, 0], o2); else q.A[1].set([xr + .5, 3.75, 0], [xr - 1.5, 3.75, 0], o1); }
    if (set === 'braider') { light(LIT.braid, [0, 10, 0]); made.braider.set(2.0 + .95 * (f + .2), 1); }
    if (set === 'joint') { light(LIT.mid, [1, 8, 0]); jointAt(t, s, a, b); }
    if (set === 'robot') { made.robot.load.visible = true; light(LIT.robot, [2, 8, 0]); robotAt(t, s, a, b); }
    if (Q.get('type') !== 'none') type.draw(t, s); scene.updateMatrixWorld(true);
  }
  const vv = V3(), scr = (x, y, z, c = camera) => { vv.set(x, y, z).project(c); return [(vv.x + 1) * 540, (1 - vv.y) * 960]; };
  const type = buildType({ ov, data, A, st, en, D, scr, P: { kg: () => scr(1.85, 9.7, .5), flesh: (i) => scr(i ? -.9 : 1.1, 8.6, .9),
    /* the point of a part's rim that is nearest to its label */ motor: (n, r, lx, ly) => { let best = [540, 960], d = 1e9; const p = made.motor?.parts[n], v = V3(); if (p) { p.updateWorldMatrix(true, false); for (let i = 0; i < 48; i++) { const a = i / 48 * 2 * PI; p.localToWorld(v.set(Math.cos(a) * r, Math.sin(a) * r, .2)); const q = scr(v.x, v.y, v.z), e = (q[0] - lx) ** 2 + (q[1] - ly) ** 2; if (e < d) { d = e; best = q; } } } return best; } } });

  // ================================================================== lens
  // [range, strength in px, focus distance (default: the camera's target)]: how far from sharp, how much blur
  const DOF = { hook: (t, d) => [d * .42, 9], last: (t, d) => [d * .42, 9] };
  function look(t) { const s = cur, c = cam(s, t), d = Math.exp(c[3]), q0 = DOF[s] ?? ((t, d) => [d * .5, 8]), q = typeof q0 === 'function' ? q0(t, d) : q0; return { dof: q[1] < .05 || Q.get('dof') === '0' ? undefined : { focus: q[2] ?? d, range: q[0], max: q[1] * SS }, bloom: .05, bloomThreshold: 1.05, vignette: .24, exposure: 1.3 }; }
  const pxMove = (t) => { const s = shotAt(t), h = 1 / 240, a = cam(s, Math.max(st(s), t - h)), b = cam(s, Math.min(en(s) - 1e-3, t + h)), d = Math.exp((a[3] + b[3]) / 2), k = 1920 / (2 * Math.tan(a[6] * PI / 360) * d); return Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2) * k + Math.abs(b[3] - a[3]) * 700 + (Math.abs(b[4] - a[4]) + Math.abs(b[5] - a[5])) * 500; };
  const near = (t, c, a, b) => t > c - a && t < c + b, selfMove = (t, s) => { const f = t - st(s); /* what moves by itself, at least so many samples */
    return s === 'stiff' ? (near(t, A.stiff + .06, .45, .5) ? 5 : 2) : s === 'bump' ? (near(t, hitT(), .45, .9) ? 5 : 3) : s === 'robot' ? (f < 1.25 ? 9 : 3) : s === 'second' ? (t < A.other ? 5 : 2) : s === 'motor' ? 4 : s === 'flesh' ? (t > A.ours - .2 && t < A.ours + 1.1 ? 4 : 2) : s === 'body' ? (t > A.triceps - .2 ? 4 : 2) : s === 'thread' ? (f < 1.3 ? 4 : 2) : s === 'limp' ? (near(t, A.out1, .6, .3) ? 4 : 2) : s === 'both' || s === 'rise' || s === 'push' || s === 'braider' ? 3 : s === 'last' ? 4 : 2; },
    blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : Math.min(12, Math.max(selfMove(t, shotAt(t)), Math.ceil(pxMove(t) / 3.2))));
  window.dbg = { update, made, LIT, key, rim, fill, scene, camera, hall, cam: (t) => cam(shotAt(t), t), pxMove, blurSamples, scr };
  return { scene, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .018, vignette: .24, bloom: .05, tone: 'neutral', samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true, dofTaps: 40, bg: 0x0c0e10, exposure: 1.3 } };
}

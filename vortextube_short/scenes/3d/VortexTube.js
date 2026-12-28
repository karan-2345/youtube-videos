// scenes/3d/VortexTube.js -- how one stream of air can leave a tube both freezing and hotter than boiling water, told as a mystery with three clues.
// One machine (lib/rig.js) and one solved flow (lib/air.js); two more sets for the mixing test and the cutting tool. Every shot is a camera, a light, a clock
// for the air and the state of the parts.
import * as THREE from 'three';
import { ease } from '/scenes/web/runtime.js';
import { V3, cl, mix, lin, sm, fadeWin, hsh, mesh } from './lib/common.js';
import { buildEnvs, grainTex, buildShop, buildBench, gobo, softShadows } from './lib/studio.js';
import { buildRig, GL } from './lib/rig.js';
import { loadAir, buildTubeAir, buildFeed, buildDisc, buildParcel } from './lib/air.js';
import { buildDrops, buildSteam, buildTrail, buildMist } from './lib/fx.js';
import { buildMixer, buildMill, buildDrain } from './lib/sets.js';
import { buildType } from './lib/type.js';

const Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25), PI = Math.PI;

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }, shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };

  // ================================================================== light and room
  softShadows(); const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, .05, 200); scene.background = new THREE.Color('#0d211d');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  await Promise.all([document.fonts.load('800 88px "Barlow Semi Condensed"'), document.fonts.load('800 88px "Barlow Condensed"'), document.fonts.load('600 40px "Barlow Semi Condensed"')]);
  const G = grainTex(), envs = buildEnvs(renderer), shop = buildShop(), bench = buildBench(G); shop.U.uRes.value.set(Math.round(1080 * SS), Math.round(1920 * SS)); scene.environment = envs.shop; scene.add(shop.mesh, bench);
  const key = new THREE.SpotLight('#ffe2b8', 3, 0, .34, .4, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0005; key.shadow.normalBias = .03; key.shadow.radius = 34; key.map = gobo(); scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#ffb27a', 0), fill = new THREE.DirectionalLight('#a9cbe0', 0), warm = new THREE.PointLight('#ff7a38', 0, 0, 2), cool = new THREE.PointLight('#7db4e6', 0, 0, 2); scene.add(rim, rim.target, fill, fill.target, warm, cool);      // warm, cool: what the coloured air would throw on its surroundings

  // ================================================================== the machine and its air
  const air = await loadAir(), M = new THREE.Group(), rig = buildRig(G, envs), tubeAir = buildTubeAir(air), feed = buildFeed(), disc = buildDisc(air), ball = buildParcel(), drops = buildDrops(envs), steam = buildSteam(air), trail = buildTrail(), mist = buildMist(); M.add(mist.mesh, rig.group, tubeAir.group, feed.mesh, disc.group, ball.group, drops.mesh, steam.mesh, trail.mesh); scene.add(M);
  const made = {}, need = (k) => { if (made[k]) return made[k]; const r = { mix: buildMixer, mill: buildMill, drain: buildDrain }[k]({ G, envs, m: rig.m, air }); made[k] = r; r.group.visible = false; scene.add(r.group); return r; };
  const SETOF = (s) => (s === 'mix' || s === 'dial' ? 'mix' : s === 'mill' || s === 'drain' ? s : 'M');

  // ---------------------------------------------------------------- lights, by name
  const LIT = { shop: { k: 4.2, c: '#ffe0b4', p: [-22, 26, 24], e: .80, r: 2.6, rc: '#ffab70', rp: [20, 10, -22], f: .7, fp: [14, 6, 26], dim: .85, calm: .85 }, macro: { k: 4.6, c: '#ffe6c2', p: [-20, 22, 26], e: .95, r: 3.4, rc: '#ffab70', rp: [20, 8, -20], f: 1.0, fp: [16, 2, 24], dim: .80, calm: .2 },
    top: { k: 3.4, c: '#ffe2b8', p: [-24, 30, 14], e: .85, r: 2.2, rc: '#ffb27a', rp: [22, 12, -18], f: .6, fp: [10, 14, 26], dim: .7, calm: 0 } };
  const light = (L, at = [0, 5, 0], ang = .34) => { key.intensity = L.k; key.color.set(L.c); key.position.set(at[0] + L.p[0], at[1] + L.p[1], at[2] + L.p[2]); key.target.position.set(...at); key.angle = ang; const d = Math.sqrt(L.p[0] ** 2 + L.p[1] ** 2 + L.p[2] ** 2); key.shadow.camera.near = d - 16; key.shadow.camera.far = d + 24; scene.environmentIntensity = L.e; for (const [l, i, p, c] of [[rim, L.r, L.rp, L.rc], [fill, L.f, L.fp, '#a9cbe0']]) { l.intensity = i; l.color.set(c); l.position.set(at[0] + p[0], at[1] + p[1], at[2] + p[2]); l.target.position.set(...at); } shop.U.uDim.value = L.dim; shop.U.uCalm.value.z = L.calm; };

  // ================================================================== cameras: C(t, target, distance, azimuth, elevation, lens, roll)
  const C = (t, p, d, az, el, f = 30, ro = 0) => ({ t, v: [p[0], p[1], p[2], Math.log(d), az, el, f, ro] });
  const track = (t, K) => { if (t <= K[0].t) return K[0].v; for (let i = 0; i + 1 < K.length; i++) if (t <= K[i + 1].t) { const a = K[i], b = K[i + 1], h = b.t - a.t, u = (t - a.t) / h, p = K[i - 1], n = K[i + 2]; return a.v.map((A0, j) => { const B0 = b.v[j], m0 = p ? (B0 - p.v[j]) / (b.t - p.t) * h : (K.soft ? 0 : B0 - A0), m1 = n ? (n.v[j] - A0) / (n.t - a.t) * h : (K.soft ? 0 : B0 - A0), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * A0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * B0 + (u3 - u2) * m1; }); } return K[K.length - 1].v; };
  const soft = (K) => { K.soft = true; return K; };
  const heroCam = (u) => track(u, [C(-2.4, [0, 3.0, 0], 42, .60, .10, 30, -.20), C(0, [0, 3.1, 0], 38, .46, .08, 30, -.17), C(3.2, [0, 3.2, 0], 34, .26, .05, 30, -.13)]);
  const YC = 3;                                                                          // where the tube is cut for the shots from above
  function cam(s, t) { const a = st(s), b = en(s); switch (s) {
    case 'hero': return heroCam(t); case 'last': return heroCam(t - D);
    case 'enter': return track(t, soft([C(a - .1, [5.4, .55, -1.5], 10.5, .50, .22), C(A.into - .35, [2.2, .75, -.9], 11.8, .40, .27), C(b + .1, [.25, 1.0, -.2], 14, .28, .30)]));
    case 'frost': return track(t, [C(a - .1, [-.62, -1.75, 0], 12.5, -.42, .02), C(b + .1, [-.62, -1.85, 0], 10.6, -.20, -.04)]);
    case 'boil': return track(t, [C(a - .1, [0, 10.75, 0], 14.6, .44, .36), C(b + .1, [0, 10.8, 0], 12.4, .22, .32)]);
    case 'parts': return track(t, soft([C(a - .1, [-1.6, 4.0, 0], 33, -.36, .12), C(b + .1, [-2.5, 4.8, 0], 39, -.12, .16)]));
    case 'inlet': return track(t, [C(a - .1, [.3, 2.0, 0], 16, .60, .34), C(b + .1, [.2, 1.8, 0], 13.2, .42, .44)]);
    case 'jets': return track(t, soft([C(a - .1, [.2, .5, 0], 10.5, .34, 1.02), C(b + .1, [0, .5, 0], 7.4, .10, 1.22)]));
    case 'climb': return track(t, soft([C(a - .1, [0, 1.6, 0], 13, .36, .26), C(b + .1, [0, 7.4, 0], 15, -.50, .08)]));
    case 'cone': return track(t, soft([C(a - .1, [0, 8.8, 0], 15.5, -.50, .10), C(b + .1, [0, 9.8, 0], 12.5, -.12, .18)]));
    case 'dive': return track(t, soft([C(a - .1, [0, 9.0, 0], 11.5, -.10, .14), C(b + .1, [0, 1.2, 0], 12.5, .26, .08)]));
    case 'twin': return track(t, soft([C(a - .1, [0, 2.4, 0], 15, .28, .08), C(b + .1, [0, 3.9, 0], 28, .10, .06)]));
    case 'squeeze': case 'slip': return track(t, soft([C(st('squeeze') - .1, [0, YC, 0], 9.6, .40, .62), C(st('slip'), [0, YC, 0], 7.0, .16, .92), C(A.expands, [0, YC, 0], 5.4, .06, 1.02), C(en('slip') + .1, [0, YC, 0], 4.9, .0, 1.05)]));     // one take
    case 'doubt': return track(t, [C(a - .1, [0, YC, 0], 4.4, .34, .54), C(b + .1, [0, YC, 0], 3.9, .22, .48)]);
    case 'faster': return track(t, soft([C(a - .1, [0, YC, 0], 6.6, .0, 1.20), C(b + .1, [0, YC, 0], 5.2, -.10, 1.36)]));
    case 'slow': return track(t, soft([C(a - .1, [0, YC + .30, 0], 5.8, -.10, 1.05), C(b + .1, [.05, YC + .55, -.1], 5.0, -.16, .88)]));
    case 'drain': return track(t, soft([C(a - .1, [0, -.35, 0], 14.5, -.25, .95), C(b + .1, [0, -.45, 0], 11.5, .05, .80)]));
    case 'layers': case 'rubbing': case 'handon': return track(t, soft([C(st('layers') - .1, [0, YC + .1, 0], 9.4, -.46, .66), C(st('rubbing'), [0, YC + .2, 0], 7.3, -.20, .60), C(A.rubs + .1, [0, YC + .2, 0], 6.0, .06, .72), C(A.drags + .2, [0, YC + .2, 0], 5.6, .20, .74), C(A.energy, [0, YC + .2, 0], 5.8, .10, .92), C(en('handon') + .1, [0, YC + .1, 0], 7.3, -.24, .72)]));     // one take
    case 'result': { const K = soft([C(a - .1, [-.6, 4.4, 0], 13.5, -.34, .16), C(A.cold3 - .15, [-.75, -.55, 0], 15.5, -.20, .02), C(A.outside - .18, [-.65, -.35, 0], 15.8, -.12, .02), C(A.hot - .05, [0, 9.6, 0], 17.5, .10, .12), C(b + .1, [0, 9.9, 0], 16.8, .14, .14)]);
      const T = A.hot - .05; if (t <= T) return track(t, K); const e = track(T, K), f = track(T - .01, K), k = .14 * (1 - Math.exp(-(t - T) / .14)); return e.map((x, j) => x + (x - f[j]) / .01 * k); }      // it arrives and settles, without swinging back
    case 'argue': return track(t, [C(a - .1, [-1.75, 4.9, 0], 20.5, .34, .05), C(b + .1, [-1.9, 5.3, 0], 18.8, .14, .04)]);
    case 'still': return track(t, [C(a - .1, [-1.45, 1.9, 0], 16, -.46, .20), C(b + .1, [-1.55, 1.7, 0], 14.2, -.20, .16)]);
    case 'mix': return track(t, soft([C(a - .1, [0, 3.4, 0], 27, .20, .05), C(b + .1, [0, 1.75, 0], 23, .04, .03)]));
    case 'dial': return track(t, [C(a - .1, [0, -3.0, 0], 18, .12, .05), C(b + .1, [0, -3.45, 0], 15.6, -.04, .04)]);
    case 'mill': return track(t, soft([C(a - .1, [0, 1.0, 0], 14.5, .52, .40), C(b + .1, [-.32, .85, 0], 11.4, .30, .33)]));
    default: throw new Error('no camera for ' + s); } }
  const place = (c, v) => { const [x, y, z, ld, az, el, f, ro] = v, d = Math.exp(ld), ce = Math.cos(el); c.position.set(x + d * ce * Math.sin(az), y + d * Math.sin(el), z + d * ce * Math.cos(az)); c.up.set(0, 1, 0); c.fov = f; c.near = Math.max(.02, d * .05); c.far = d + 130; c.lookAt(x, y, z); if (ro) c.rotateZ(ro); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return d; };

  // ================================================================== the bit of air of the second clue: spirals inwards with the spin of a drain (r x speed stays the same)
  // R(t): distance from the middle; the angle follows from w = K / r^2, summed up once in small steps
  const spiral = (t0, t1, Rf, K) => { const n = Math.ceil((t1 - t0) * 480) + 1, th = new Float32Array(n + 1); for (let i = 0; i < n; i++) { const r = Rf(t0 + i / 480); th[i + 1] = th[i] + K(t0 + i / 480, r) / 480; } return (t) => { const x = Math.min(n - .001, Math.max(0, (t - t0) * 480)), i = Math.floor(x); return th[i] + (th[i + 1] - th[i]) * (x - i); }; };
  const RSL = (t) => mix(.84, .10, sm(t, A.slips - .10, A.middle1 + .55)), thSL = spiral(st('slip') - .3, st('faster') + .3, RSL, (t, r) => 3.1 * mix(1, .75, sm(t, A.middle1, A.expands)) * Math.min(1.8, (.8 / Math.max(r, .3)) ** .6));
  const F0 = st('faster') + .05, F1 = st('drain') - .12, RF = (t) => mix(.86, .27, ease.inOut(lin(t, F0, F1)) ** .9), KF = 1.55, brake = (t) => 1 - sm(t, A.once + .10, A.slowed + .55), thF = spiral(F0 - .3, en('slow') + .3, RF, (t, r) => KF * (.86 / r) ** 2 * brake(t));
  const spdF = (t) => (.86 / RF(t)) * brake(t);

  // ================================================================== state
  let cur = '';
  // the views from above: the air under the cut lies in the shade (a lid that casts a shadow and is not drawn), or the sun prints the slots on the copper
  const plug = new THREE.Mesh(new THREE.CylinderGeometry(1.04, 1.04, .02, 64), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); plug.castShadow = true; plug.position.y = YC - .10; M.add(plug);
  const liner = new THREE.Mesh(new THREE.CylinderGeometry(.994, .994, .52, 96, 1, true), new THREE.MeshStandardMaterial({ color: '#8a4a30', metalness: .6, roughness: .55, envMapIntensity: .5, side: THREE.BackSide })); liner.position.y = .55; M.add(liner);      // from up there the slots look like broken glass
  const airOn = (T, { io = [1, 1, 1, 1], win = .35, y = [-9, 30], cut = 9, haze = .32, tail = 3.4, w = .017, a = .95, lit = 1.1, n = 700, pa = 1, pw = .034, gap = .16, feedOn = true, warmth = 1, hy = [.02, 9.98] } = {}) => { const S = tubeAir.S, V = tubeAir.V; tubeAir.group.visible = true; tubeAir.set(T, camera); S.uIO.value.set(...io); S.uWin.value = win; S.uY.value.set(...y); S.uCut.value = cut; S.uTail.value = tail; tubeAir.streaks.geometry.instanceCount = n; tubeAir.W.uA.value = pa; tubeAir.W.uW.value = pw; tubeAir.W.uGap.value = gap; tubeAir.paths.visible = pa > .01; S.uW.value = w; S.uA.value = a; S.uLit.value = lit; S.uWarm.value = warmth; V.uD.value = haze; V.uY.value.set(Math.max(hy[0], y[0]), Math.min(hy[1], y[1])); tubeAir.haze.visible = haze > .01; feed.mesh.visible = feedOn; feed.set(T, camera); feed.S.uTail.value = 1.6; feed.S.uW.value = .015; feed.S.uLit.value = 1.15; };
  const discOn = (T, o = {}) => { const U = disc.U, B = disc.B, q = { lay: 0, dye: 0, wind: 0, e: -1, sep: 0, press: 0, hand: 0, pack: 0, beads: .9, bw: .012, tail: .5, stat: 0, a: 1, rise: 0, rub: 0, ...o }; disc.group.visible = true; disc.group.position.y = YC; disc.set(T, camera); U.uLay.value = q.lay; U.uDye.value = q.dye; U.uWind.value = q.wind; U.uE.value = q.e; U.uSep.value = q.sep; U.uPress.value = q.press; U.uHand.value = q.hand; U.uA.value = q.a; U.uStat.value = q.stat; U.uRise.value = q.rise; U.uRub.value = q.rub; B.uPack.value = q.pack; B.uA.value = q.beads; B.uW.value = q.bw; B.uTail.value = q.tail; disc.beads.visible = q.beads > .01; };
  const K = 7;                                                                           // flow time units per second of film: about one turn a second at the wall

  async function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = shotAt(frameT), a = st(s), b = en(s), set = SETOF(s); cur = s; place(camera, cam(s, t)); if (typeOnly) { type.draw(t, s); return; }
    if (set !== 'M') need(set); M.visible = set === 'M'; for (const k of Object.keys(made)) made[k].group.visible = k === set;
    rig.explode(0); rig.cut(99); rig.frost(0); GL.uGl.value = 1; GL.uRim.value = 1; tubeAir.group.visible = feed.mesh.visible = disc.group.visible = ball.group.visible = plug.visible = liner.visible = drops.mesh.visible = steam.mesh.visible = trail.mesh.visible = mist.mesh.visible = false; warm.intensity = cool.intensity = 0; bench.visible = true; bench.userData.dim.value = 1; shop.U.uHaze.value.w = 0; shop.U.uT.value = t; rig.P.stand.visible = true;
    const v = lin(t, a, b), f = t - a;
    if (s === 'hero' || s === 'last') { const u = s === 'hero' ? t : t - D; light(LIT.shop); airOn(u * K, { io: [1.4, .9, 2.4, 1.6], win: .7, n: 700, w: .024, pw: .05 }); rig.frost(.62 + .05 * u); hazeAt(1); glowAt(1); fog(u); }
    if (s === 'enter') { light(LIT.macro, [2, .6, 0]); airOn(t * 5, { io: [1, 1, 1, 0], warmth: 1 }); rig.frost(.25); }
    if (s === 'frost') { light(LIT.macro, [0, -1, 0], .26); airOn(t * K, { io: [1.2, .8, 2.2, 0], win: .3, n: 4200, w: .0105, tail: 2.6, pa: .30, pw: .022 }); rig.frost(mix(.12, 1, ease.out(lin(t, a - .15, b + .1)))); cool.position.set(0, -3.2, 1.5); cool.intensity = 14; fog(t, 1.1 * sm(t, a, a + .5)); }
    if (s === 'boil') { light(LIT.macro, [0, 10.4, 0], .26); airOn(t * K, { io: [.8, 1.1, 0, 1.9], win: .4, n: 4200, w: .0115, tail: 2.6, pa: .5, pw: .024 }); drops.mesh.visible = steam.mesh.visible = true; drops.set(t, a); steam.set(t, a, drops, camera); hazeAt(1.2); warm.position.set(0, 11, 1.2); warm.intensity = 10; }
    if (s === 'parts') { light(LIT.shop, [0, 6, 0], .42); const u = ease.inOut(lin(t, a + .10, A.nomoving + .1)); rig.explode(u); rig.P.stand.visible = false; }
    if (s === 'inlet') { light(LIT.macro, [.5, 1, 0], .30); airOn(t * 5.5, { io: [1, 1, .8, 0], win: .5, y: [-9, 1.2 + 1.5 * sm(t, a, b)] }); rig.frost(.3); }
    if (s === 'jets') { light(LIT.top, [0, .5, 0], .26); rig.cut(.55); bench.userData.dim.value = .22; airOn(t * 2.6, { io: [1, 1.2, 1.2, 0], win: 1, y: [-9, .56], haze: .5, tail: 1.5, w: .013, n: 5200, pa: .5, pw: .024 }); feed.S.uTail.value = .95; feed.S.uW.value = .021; feed.S.uLit.value = 1.35; }
    if (s === 'climb') { light(LIT.macro, [0, 4, 0], .34); airOn(t * K, { io: [.55, 1.35, 1, 1], win: .85 }); rig.frost(.4); }
    if (s === 'cone') { light(LIT.macro, [0, 9.5, 0], .30); airOn(t * 6, { io: [mix(.25, 1, sm(t, A.escape, b)), 1.25, 0, 1.3], win: .55 }); hazeAt(1); warm.position.set(0, 11.2, 1.2); warm.intensity = 7; }
    if (s === 'dive') { light(LIT.macro, [0, 5, 0], .34); airOn(t * K, { io: [1.7, mix(.8, .16, sm(t, a, a + .6)), 1, .6], win: .10 }); rig.frost(.4); }
    if (s === 'twin') { light(LIT.shop, [0, 5, 0]); airOn(t * K, { io: [1.7, mix(.16, .9, sm(t, A.sonow, A.inside)), 1.3, 1], win: .16 }); rig.frost(.6); hazeAt(1); }
    if (s === 'argue') { rig.P.stand.visible = false; light(LIT.shop, [0, 5, 0]); airOn(t * K, { io: [1.4, .9, 1, 1], win: .18 }); rig.frost(.5); }
    if (s === 'still') { rig.P.stand.visible = false; light(LIT.macro, [0, 1.2, 0], .30); airOn(t * K, { io: [1.2, .9, 1.4, 0], win: .35 }); rig.frost(.75); fog(t); }
    if (s === 'result') { light(LIT.shop, [0, 5, 0]); { const u = sm(t, A.cold3_e, A.outside + .3); airOn(t * K, { io: [mix(1.7, .7, u), mix(.45, 1.35, u), 2.2, 1.8], win: mix(.15, .9, u), n: 1300, w: .013 }); } rig.frost(.7); hazeAt(1); glowAt(1.1); fog(t); }
    // ---------------------------------------------- from above
    if (['squeeze', 'slip', 'doubt', 'faster', 'slow', 'layers', 'rubbing', 'handon'].includes(s)) { light(LIT.top, [0, YC, 0], .24); rig.cut(YC); plug.visible = liner.visible = true; GL.uRim.value = .35; bench.userData.dim.value = .20;
      const below = (o = {}) => airOn(t * K, { io: [.8, .8, 1, 0], win: 1, y: [-9, YC - .12], haze: .42, a: .24, n: 200, w: .010, pa: 0, ...o });
      if (s === 'squeeze') { below({ warmth: .25 }); const u = sm(t, A.squeezes - .15, A.wall2 + .25); const h = sm(t, b - .7, b); discOn(t * 6, { pack: u, press: u, beads: mix(1, .8, h), bw: mix(.015, .013, h), tail: .32 }); disc.U.uLitD.value = mix(.56, .46, h); }
      if (s === 'slip' || s === 'doubt') { below({ warmth: .25 }); const r = RSL(t), th = thSL(t), g = sm(t, A.slips, A.middle1) * .3 + .7 * ease.out(lin(t, A.expands - .06, A.expands + .75)), x = -sm(t, A.expands, A.cold2 + .15); discOn(t * 6, { pack: 1, press: 1, beads: s === 'doubt' ? .55 : .8, bw: .013, tail: .32, a: 1 }); disc.U.uLitD.value = .46; ball.group.visible = true; ball.set({ p: [r * Math.cos(th), YC + .16, -r * Math.sin(th)], size: .115 * mix(1, 1.9, g) * ease.out(lin(t, st('slip'), st('slip') + .35)), x, t }); }
      if (s === 'faster' || s === 'slow') { below({ warmth: .25, haze: .4, a: .35 }); const r = RF(t), th = thF(t), sp = spdF(t), w = sm(t, A.slowed - .02, A.warm + .10); discOn(t * 4.5, { beads: .45, bw: .010, tail: .5, press: 1, pack: 1 }); disc.U.uLitD.value = .42; const y = YC + .16, g = sm(t, F0, F1); ball.group.visible = true; const size = .115 * mix(1, 1.6, g * (1 - w)); ball.set({ p: [r * Math.cos(th), y, -r * Math.sin(th)], size, x: -g * (1 - w), t }); trail.mesh.visible = true; trail.set((q) => { const tt = Math.max(F0 - .2, t - q * .85), rr = RF(tt), hh = thF(tt); return [rr * Math.cos(hh), y - .04, -rr * Math.sin(hh)]; }, size * .62, camera, { a: .85 * cl(sp / 1.4), x: -g * (1 - w) }); }
      const ST = .135;
      if (s === 'layers') { below({ warmth: 0 }); const u = sm(t, A.friction - .40, A.friction + .50); discOn(t * 5, { lay: sm(t, A.friction - .55, A.friction - .15), rise: ST * u, beads: mix(.6, .35, sm(t, a, b)), tail: .5, bw: .010 }); disc.U.uLitD.value = .56; }
      if (s === 'rubbing') { below({ warmth: 0 }); discOn(t * 5, { lay: 1, rise: ST, rub: sm(t, A.rubs - .15, A.rubs + .15), dye: sm(t, a + .02, a + .25), wind: Math.max(0, (t - A.fast + .10)) * 3.4, beads: .35, tail: .5, bw: .010 }); disc.U.uLitD.value = .56; }
      if (s === 'handon') { below({ warmth: sm(t, A.energy, b) }); const e = (t - A.energy + .15) / 1.5; discOn(t * 5, { lay: 1, rise: ST * mix(1, .45, v), rub: 1 - .6 * v, e: Math.max(-1, e), hand: 1, dye: 1 - sm(t, a, a + .35), wind: (t - A.fast + .10) * 3.4, sep: sm(t, A.energy + .1, b), beads: .35, tail: .5, bw: .010 }); disc.U.uLitD.value = .56; }
      if (!['squeeze', 'slip', 'doubt', 'faster', 'slow', 'layers', 'rubbing', 'handon'].includes(s)) disc.U.uLitD.value = .56; }
    if (set === 'mix') { light({ ...LIT.shop, calm: .5 }, [0, 0, 0], .4); made.mix.set(t, { a: st('mix'), mixed: A.mixed, again: A.again, room: A.room, end: en('dial') }, camera); }
    if (set === 'drain') { light({ ...LIT.top, k: 4.2, e: .9 }, [0, 0, 0], .30); made.drain.set(t, a); }
    if (set === 'mill') { light(LIT.macro, [0, 1, 0], .32); made.mill.set(t, a, camera); }
    if (Q.get('type') !== 'none') type.draw(t, s); scene.updateMatrixWorld(true);
  }
  const fog = (u, a = 1) => { mist.mesh.visible = true; mist.set(u, a); };
  // hot air bends the light behind it: tell the painted room where on the screen it rises
  const hz = V3(), hazeAt = (k) => { hz.set(0, 11, 0).project(camera); const d = camera.position.distanceTo(hz.set(0, 11, 0).clone()); hz.set(0, 11, 0).project(camera); shop.U.uHaze.value.set((hz.x + 1) / 2, (hz.y + 1) / 2, .5625 * 1.6 / (d * Math.tan(camera.fov * PI / 360) * 2 * .5625), k); }, glowAt = (k) => { warm.position.set(0, 11.6, 1.6); warm.intensity = 8 * k; cool.position.set(0, -2.8, 1.8); cool.intensity = 10 * k; };

  // ================================================================== type on screen
  const v = V3(), scr = (x, y, z, c = camera) => { v.set(x, y, z).project(c); return [(v.x + 1) * 540, (1 - v.y) * 960]; };
  const type = buildType({ ov, data, A, st, en, D, scr, camera });

  // ================================================================== lens
  const DOF = { drain: [9, 6], hero: [26, 7], last: [26, 7], enter: [8, 8], frost: [6, 8], boil: [7, 8], parts: [40, 6], inlet: [8, 9], jets: [7, 7], climb: [8, 9], cone: [8, 9], dive: [9, 9], twin: [18, 8], squeeze: [6, 7], slip: [6, 7], doubt: [3.2, 8], faster: [5, 7], slow: [4, 7], layers: [6, 7], rubbing: [6, 7], handon: [6, 7], result: [24, 7], mix: [18, 8], dial: [9, 9], argue: [16, 8], still: [8, 9], mill: [9, 9] };
  function look(t) { const s = cur, c = cam(s, t), d = Math.exp(c[3]), q = DOF[s]; return { dof: Q.get('dof') === '0' ? undefined : { focus: d, range: q[0], max: q[1] * SS }, bloom: .11, bloomThreshold: 1.05, vignette: .20, exposure: 1.0 }; }
  const pxMove = (t) => { const s = shotAt(t), h = 1 / 240, a = cam(s, Math.max(st(s), t - h)), b = cam(s, Math.min(en(s) - 1e-3, t + h)), d = Math.exp((a[3] + b[3]) / 2), k = 1920 / (2 * Math.tan(PI / 12) * d); return Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2) * k + Math.abs(b[3] - a[3]) * 700 + (Math.abs(b[4] - a[4]) + Math.abs(b[5] - a[5])) * 500; };
  const ballMove = (t, s) => { if (s === 'mill') return 24; if (s !== 'faster' && s !== 'slow') return 0; const h = 1 / 240, k = 1920 / (2 * Math.tan(PI / 12) * Math.exp(cam(s, t)[3])); return Math.abs(thF(t + h) - thF(t - h)) * RF(t) * k; };
  const blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : Math.min(7, Math.max(2, Math.ceil(Math.max(pxMove(t), ballMove(t, shotAt(t)) * .5) / 3.2))));
  window.dbg = { rig, tubeAir, feed, disc, ball, made, LIT, key, rim, fill, scene, camera, shop, cam: (t) => cam(shotAt(t), t), pxMove, blurSamples };
  return { scene, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .018, vignette: .20, bloom: .11, tone: 'neutral', contrast: .22, samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true, dofTaps: 40, bg: 0x0d211d, exposure: 1 } };
}

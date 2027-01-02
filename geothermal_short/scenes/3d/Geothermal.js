// scenes/3d/Geothermal.js -- why they turned the drills sideways. setup(ctx) -> { scene, camera, update(t), post, look }
// Every picture is a pure function of t. The sets are built when a shot first needs them. The first and the last shot are one take through the data hall: u = t, and u = t - D.
import * as THREE from 'three';
import { V3, cl, mix, lin, sm, hsh, fadeWin } from './lib/common.js';
import { buildType } from './lib/type.js';
import { buildEnv, buildStudio, grainTex } from './lib/studio.js';
import { buildMats, calm } from './lib/materials.js';
import { loadRock } from './lib/rock.js';
import { buildField, setSun, sunLight, sunU } from './lib/desert.js';
import { buildBore, bend } from './lib/bore.js';
import { buildSand, GAP0, GAP1 } from './lib/sand.js';
import { buildOven, buildRadiator } from './lib/home.js';
import { buildPlantMachine, DIAL, TB } from './lib/plant.js';
import { buildHall } from './lib/hall.js';
import { buildDeep, path, X0, KICK, BEND, YL, GAP } from './lib/deep.js';

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, PI = Math.PI; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a) s = n; return s; };
  const Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25), scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, .05, 300);
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc)) || any(isinf(oLc))) oLc = vec3(0.); oLc = max(oLc, vec3(0.)); { float pk = max(oLc.r, max(oLc.g, oLc.b)); if (pk > 1.2) oLc *= (1.2 + .8 * (1. - exp(-(pk - 1.2) / .8))) / pk; } gl_FragColor = vec4(oLc, diffuseColor.a);');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; scene.background = new THREE.Color(data.palette.bg); await document.fonts.load('700 98px "Gelasio"');
  const ENV = buildEnv(renderer), G = grainTex(), m = buildMats(G), T = await loadRock(); scene.environment = ENV;
  const key = new THREE.DirectionalLight('#fff2e2', 2), rim = new THREE.DirectionalLight('#dfe9f6', 1), fill = new THREE.DirectionalLight('#e9ebea', .3); scene.add(key, key.target, rim, rim.target, fill, fill.target); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0006;

  // ================================================================== the sets
  const FINX = Array.from({ length: 14 }, (_, i) => -1.7 + i * .54), LATE = 8.3;                       // where the cracks of the level well are, and where it ends
  const ctx = { G, m, T, renderer, data, A, st, en, D, ENV, FINX }, BUILD = { deep: buildDeep, field: buildField, bore: buildBore, sand: buildSand, oven: buildOven, radiator: buildRadiator, plant: buildPlantMachine, hall: buildHall };
  const made = {}, need = async (k) => { if (made[k]) return made[k]; const r = await BUILD[k](ctx); made[k] = r; r.group.visible = false; calm(r.group); scene.add(r.group); return r; };
  const SETOF = { hall: 'hall', last: 'hall', rig: 'field', daynight: 'field', never: 'field', utah: 'field', uphot: 'deep', dive: 'deep', ell: 'deep', warm: 'deep', idea: 'deep', straight1: 'deep', chill: 'deep', turn: 'deep', lie: 'deep', fins: 'deep', pair1: 'deep', slow: 'deep', longer: 'deep', more: 'deep', down: 'deep', squeeze: 'deep',
    bit: 'bore', solid1: 'bore', crack: 'bore', sand: 'sand', oven: 'oven', radiator: 'radiator', gauge: 'plant', boil: 'plant', spin: 'plant' };
  // a light: k strength, p where it stands (direction), h half the size of what casts shadows, e the room's own light, r/rp the edge light, f/fp the fill
  const LIT = { oven: { k: .55, p: [-4, 7, 12], h: 7, e: .35, r: 0, rp: [1, 1, 1], f: 0, fp: [1, 1, 1] }, radiator: { k: 3.1, p: [-9, 9, 10], h: 9, e: .75, r: 0, rp: [1, 1, 1], f: .3, fp: [8, 1, 9], sr: 7 }, plant: { k: 2.5, p: [-9, 12, 14], h: 10, e: .66, r: 1.5, rp: [12, 7, -12], f: .25, fp: [10, 2, 12] }, hall: { k: .0, p: [0, 9, 4], h: 9, e: .55, r: 0, rp: [1, 1, 1], f: 0, fp: [1, 1, 1] }, bore: { k: 2.4, p: [-7, 8.5, 11], h: 8, e: .62, r: 1.2, rp: [9, 5, -3], f: .35, fp: [9, -2, 12] }, sand: { k: 2.6, p: [-7, 8.5, 11], h: 6, e: .7, r: 0, rp: [9, 5, -3], f: .4, fp: [9, -2, 12] }, field: { k: 3, p: [-37, 28, 31], h: 62, e: .55, r: 0, rp: [1, 1, 1], f: 0, fp: [1, 1, 1], sr: 3 }, deep: { k: 2.2, p: [-7, 9, 12], h: 9, e: .55, r: 1, rp: [10, 6, -8], f: .2, fp: [10, 2, 12] } };
  const light = (L, at) => { key.intensity = L.k; key.color.set(L.c ?? '#fff2e2'); key.position.set(at[0] + L.p[0] * 2, at[1] + L.p[1] * 2, at[2] + L.p[2] * 2); key.target.position.set(...at); const c = key.shadow.camera, d = 2 * Math.sqrt(L.p[0] ** 2 + L.p[1] ** 2 + L.p[2] ** 2), h = L.h; c.left = -h; c.right = h; c.top = h; c.bottom = -h; c.near = Math.max(.05, d - h * 2.6); c.far = d + h * 2.6; c.updateProjectionMatrix(); key.shadow.normalBias = 2 * h / 2048 * 1.4; key.shadow.radius = L.sr ?? 4; scene.environmentIntensity = L.e; for (const [l, i, p] of [[rim, L.r, L.rp], [fill, L.f, L.fp]]) { l.intensity = i; l.position.set(at[0] + p[0], at[1] + p[1], at[2] + p[2]); l.target.position.set(...at); } };

  // ================================================================== cameras: C(t, target, distance, azimuth, elevation, lens, roll)
  const C = (t, p, d, az, el, f = 30, ro = 0) => ({ t, v: [p[0], p[1], p[2], Math.log(d), az, el, f, ro] });
  const track = (t, K) => { if (t <= K[0].t) return K[0].v; for (let i = 0; i + 1 < K.length; i++) if (t <= K[i + 1].t) { const a = K[i], b = K[i + 1], h = b.t - a.t, u = (t - a.t) / h, p = K[i - 1], n = K[i + 2], u2 = u * u, u3 = u2 * u; return a.v.map((A0, j) => { const B0 = b.v[j], s = (B0 - A0) / h, lim = (q, s0, s1) => (s0 * s1 <= 0 ? 0 : Math.sign(q) * Math.min(Math.abs(q), 3 * Math.min(Math.abs(s0), Math.abs(s1)))); const e = K.soft ? 0 : s, s0 = p ? (A0 - p.v[j]) / (a.t - p.t) : 0, s1 = n ? (n.v[j] - B0) / (n.t - b.t) : 0; const m0 = (p ? lim((B0 - p.v[j]) / (b.t - p.t), s0, s) : e) * h, m1 = (n ? lim((n.v[j] - A0) / (n.t - a.t), s, s1) : e) * h; return (2 * u3 - 3 * u2 + 1) * A0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * B0 + (u3 - u2) * m1; }); } return K[K.length - 1].v; };      /* it never swings past a key and back */
  const soft = (K) => { K.soft = true; return K; };
  let set_ = ''; const place = (c, v) => { const [x, y, z, ld, az, el, f, ro] = v, d = Math.exp(ld), ce = Math.cos(el); c.position.set(x + d * ce * Math.sin(az), y + d * Math.sin(el), z + d * ce * Math.cos(az)); c.up.set(0, 1, 0); c.fov = f; c.near = Math.max(.02, d * .05); c.far = d * 3 + (set_ === 'field' ? 3200 : 140); c.lookAt(x, y, z); if (ro) c.rotateZ(ro); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return d; };
  const COVER = new URLSearchParams(location.search).get('cover') === '1';      // tools/cover.py: both wells, whole, inside Instagram's 3:4 crop
  function cam(s, t) { const a = st(s), b = en(s); switch (s) {
    case 'dive': { const y = mix(-3.2, -23.2, diveU(t)); return [X0 + mix(.95, 1.25, sm(t, a, b)), y, 0, Math.log(9), .16, .03, 34, 0]; }
    case 'ell': case 'warm': if (t < st('ell') + .72) { const e = sm(t, st('ell') - .12, st('ell') + .72), d = Math.exp(mix(Math.log(9), Math.log(52), e)); return [X0 + mix(1.52, .638, e) * d * .1613, YL + mix(.42, .893, e) * d * .2867, 0, Math.log(d), .10 * (1 - e), 0, 32, 0]; }      // pulls back with the bend in frame all the way
      return track(t, soft([C(A.deeper, [.35, -10.2, 0], 52.5, .0, .0, 32), C(A.hotter + .1, [-.6, -12.6, 0], 42, .03, .0, 32), C(A.desert + .25, [-3.2, -21.4, 0], 15.5, .10, .02, 32), C(en('warm') + .1, [-3.1, -21.9, 0], 14.2, .12, .02, 32)]));
    case 'idea': if (COVER) return [.39, -11.6, 0, Math.log(59), 0, 0, 32, 0]; return track(t, soft([C(a - .1, [.35, -10.3, 0], 52, -.015, .0, 32), C(b + .1, [.35, -10.6, 0], 49.5, .015, .0, 32)]));
    case 'straight1': return track(t, soft([C(a - .1, [X0 + .9, -16.0, 0], 16, .30, .08, 32), C(A.few - .75, [X0 + 1.0, -21.1, 0], 12.6, .46, .08, 32), C(b + .1, [X0 + 1.0, -21.2, 0], 12.0, .54, .08, 32)]));
    case 'chill': return track(t, soft([C(a - .1, [X0 + .2, -22.6, 0], 12.5, -.10, .03, 32), C(b + .1, [X0 + .2, -22.8, 0], 13.8, .04, .03, 32)]));
    case 'turn': return track(t, soft([C(a - .1, [X0 + 1.0, -21.6, 0], 15.5, .10, .02, 32), C(A.turned2 - .2, [X0 + 1.4, -21.6, 0], 17, .12, .03, 32), C(b + .1, [X0 + 2.9, -22.7, 0], 21.5, .20, .05, 32)]));
    case 'lie': case 'fins': case 'radiator': return track(t, soft([C(st('lie') - .1, [X0 + 3.8, YL + .2, 0], 9.0, .95, .12, 32), C(st('fins') - .1, [4.5, YL + .55, 0], 9.0, .86, .20, 32), C(A.cr1, [3.9, YL + .55, 0], 9.4, .80, .19, 32), C(en('fins') + .1, [1.7, YL + .62, 0], 11.4, .62, .15, 32), C(en('fins') + .5, [1.68, YL + .74, 0], 13.0, .56, .14, 32), C(en('radiator') + .1, [1.75, YL + 1.5, 0], 27.5, .24, .07, 32)]));
    case 'pair1': return track(t, soft([C(a - .1, [.4, YL + 1.2, 0], 13.2, .52, .12, 32), C(b + .1, [1.7, YL + .9, 0], 11.8, .74, .12, 32)]));
    case 'squeeze': return track(t, soft([C(a - .1, [0, YL + GAP / 2 - .30, 0], 7.9, .05, .02, 32), C(b + .1, [0, YL + GAP / 2 - .26, 0], 7.1, -.05, .02, 32)]));
    case 'uphot': { const u = cl((t - a) / (b - a)), y = mix(-18, -3.3, u * u * (3 - 2 * u)); return [X0 + 1.75, y, 0, Math.log(10), .10, .03, 32, 0]; }
    case 'down': return track(t, soft([C(a - .1, [X0 + 1.5, -3.3, 0], 10, .10, .03, 32), C(b + .1, [X0 + .95, -16.5, 0], 10, .10, .0, 32)]));
    case 'slow': return track(t, soft([C(a - .1, [FINX[6] + .15, YL + 1.55, 0], 7.6, .36, .05, 32), C(A.soyear - .25, [FINX[6] + .15, YL + 1.55, 0], 7.3, .32, .05, 32), C(A.soyear + 1.0, [1.7, YL + 1.5, 0], 15.5, .42, .10, 32), C(b + .1, [1.7, YL + 1.5, 0], 16.5, .36, .09, 32)]));
    case 'longer': { const x = tipX(t); return [x - mix(1.5, 2.3, sm(t, a, b)), YL + mix(1.15, 1.75, sm(t, a, b)), 0, Math.log(mix(15, 20, sm(t, a, b))), mix(.40, .26, sm(t, a, b)), .12, 32, 0]; }      // rides along with the two bits
    case 'more': return track(t, soft([C(a - .1, [5.2, YL + 2.4, 0], 20, .74, .16, 32), C(b + .1, [6.4, YL + 2.5, 0], 21, .56, .14, 32)]));
    case 'bit': { const e = bend(bitS(t) - .6), u = sm(t, a, b); return [e[0] + .2, e[1] + .1, 0, Math.log(mix(11.5, 13.0, u)), mix(.30, -.20, u), mix(.10, .16, u), 32, 0]; }
    case 'solid1': return track(t, soft([C(a - .1, [1.25, 3.6, 0], 13.5, .10, .0, 32), C(A.solid1 + .6, [1.2, .9, 0], 11.5, .03, .0, 32), C(b - .55, [1.2, .7, 0], 11.0, .0, .0, 32), C(b + .1, [.95, .7, 0], 10.8, .0, .0, 32)]));
    case 'crack': { const v = track(t, soft([C(a - .1, [1.0, .7, 0], 10.8, .0, .0, 32), C(A.crack1 - .15, [0, .7, 0], 11.2, .0, .0, 32), C(b + .1, [0, .8, 0], 17.5, .0, .0, 32)])), k = sm(t, A.hard ?? A.pump, A.crack1) * (1 - sm(t, A.crack1 + .1, A.crack1 + .9)); return [v[0] + .035 * k * Math.sin(t * 53), v[1] + .035 * k * Math.sin(t * 47 + 1), ...v.slice(2)]; }
    case 'sand': return track(t, soft([C(a - .1, [0, .5, -.3], 11.0, .26, .05, 32), C(b + .1, [0, -.2, -.3], 9.0, .12, .03, 32)]));
    case 'hall': case 'last': { const q = s === 'last' ? t - D : t; return [0 + .05 * Math.sin(q * .9 + .3), 1.28 + .03 * q, -1.2 - 2.3 * q, Math.log(3.2), .030 * Math.sin(q * .8 + .5), -.012, 52, .006 * Math.sin(q * 1.1)]; }
    case 'oven': return track(t, soft([C(a - .1, [0, 3.95, -2.4], 11.6, .10, .20, 34), C(b + .1, [0, 3.75, -2.5], 10.2, -.04, .17, 34)]));
    case 'gauge': case 'boil': case 'spin': return track(t, soft([C(st('gauge') - .1, [DIAL[0] + .25, DIAL[1] - .05, .3], 15.0, .34, .06, 30), C(en('gauge') - .25, [DIAL[0] + .10, DIAL[1] - .10, .3], 12.4, .12, .03, 30), C(en('gauge') + .75, [-.15, .50, 0], 16.5, .06, .07, 30), C(en('boil') - .35, [0, .55, 0], 14.8, .0, .06, 30), C(en('boil') + .65, [TB[0] - .22, TB[1] - .85, 0], 15.5, .20, .05, 30), C(en('spin') + .1, [TB[0] - .08, TB[1] - .60, 0], 13.6, .28, .05, 30)]));
    case 'rig': return track(t, soft([C(a - .15, [2.5, 19, 0], 84, .52, .0, 34), C(a + .30, [1.5, 15.5, 0], 66, .47, .03, 34), C(b + .02, [.15, 1.0, 0], 15, .34, .05, 34)]));
    case 'daynight': return track(t, [C(a, [13, 33, 0], 100, -.62, -.15, 36), C(b, [13, 34, 0], 98, -.56, -.15, 36)]);
    case 'never': return track(t, soft([C(a - .1, [-.6, 5.9, -20], 52, -.03, -.012, 42), C(b + .1, [1.2, 6.5, -20], 48, .03, -.016, 42)]));
    case 'utah': return track(t, soft([C(a - .1, [19, 13, -70], 146, -.12, .07, 36), C(b + .1, [23, 17, -70], 158, -.19, .10, 36)]));
    default: return track(t, [C(a, [0, -12, 0], 47, .0, .0, 32), C(b, [0, -12, 0], 46, .0, .0, 32)]); } }
  const diveU = (t) => { const a = st('dive'), b = en('dive'), x = cl((t - a) / (b - a)); return x < .85 ? x * 1.04 : .884 + (1 - .884) * (1 - (1 - (x - .85) / .15) ** 2); };

  // ================================================================== the deep ground: which wells and cracks exist, and what flows in them
  const WA = { x: X0, kick: KICK, bend: BEND, turn: PI / 2, z: 0 }, WB = { x: X0 + .9, kick: KICK + GAP - .25, bend: BEND - .25, turn: PI / 2, z: 0 }, WS = { x: X0, kick: -30, bend: 1, turn: 0, z: 0 }, lenTo = (w, x) => -w.kick + w.bend * PI / 2 + (x - w.x - w.bend);
  let wA, wB, wC;
  const tipX = (t) => mix(X0 + BEND + LATE, 15.6, sm(t, st('longer') - .2, en('longer') - .15));            // how far the longer wells have come
  const openAt = (t, i) => data.cracks[i];                       // tools/export.py: the sound reads the same times
  function deepAt(t, s, a, b) { const q = made.deep, U = q.U; wA ??= q.well(.115); wB ??= q.well(.115); wC ??= q.well(.115);
    U.uT.value = t; U.uDim.value = 1; U.uHeat.value = 1; U.uEven.value = 0; q.cut(0); q.chill([]); q.U.uBw.value = 0; q.tip(WS, 0); q.tip2(WS, 0); q.ends.visible = false; const off = (w) => { w.mesh.visible = false; }; off(wA); off(wB); off(wC); let L = [], o = {};
    const dist = Math.exp(cam(s, t)[3]); wA.r = wB.r = wC.r = Math.max(.115, dist * .0042); /* wide shots draw the wells wider, or they would vanish */
    const full = lenTo(WA, WA.x + BEND + LATE), fullB = lenTo(WB, WA.x + BEND + LATE - .3), run = t * 3.2;
    if (s === 'dive') { U.uHeat.value = .0; U.uEven.value = .7; { const e = 1.2 + mix(3.4, 23.6, diveU(t)); wA.set(WS, { s1: e }); q.tip(WS, e, wA.r, t * 16); } }
    q.top.visible = s === 'ell' || s === 'warm' || s === 'idea'; if (q.top.visible) { setSun(.46, undefined, t * .004); q.range.U.uShear.value = Math.max(0, -camera.position.y / camera.position.z * 1.02); q.rig.set(mix(36, 12, (t * .11) % 1), t * 9); }
    if (s === 'ell') { U.uHeat.value = 0; wA.set(WA, { s1: full }); }
    if (s === 'warm') { U.uHeat.value = sm(t, a + .05, A.hotter); wA.set(WA, { s1: full }); }
    if (s === 'idea') { const d = lin(t, a + .1, A.came - .15), h = lin(t, A.came - .15, A.hot1 + .25); wA.set(WA, { s1: full, f0: 0, f1: full * d, run, tone: 0, tone1: .9, hotS: full - 3.2 }); wB.set(WB, { s1: fullB, f0: fullB * (1 - h), f1: h > 0 ? fullB : -1, run: -run, tone: 1 }); }
    if (s === 'straight1') { q.cut(-1.25); const e = mix(15.6, 25.6, sm(t, a - .3, A.few - .55)); wA.set(WS, { s1: e, f0: 0, f1: 99, run }); q.tip(WS, e, wA.r, t * 14); L = [-21.3, -23.4].map((y, i) => ({ x: X0, y: y + .55 * GAP / 1.1, z: .02 - i * .05, g: sm(t, A.few - .55 + i * .3, A.few + .25 + i * .3), heat: 1, i })); o = { plane: true, warm: .55 }; }
    if (s === 'chill') { q.cut(-.35); wA.set(WS, { s1: 25.6, f0: 0, f1: 99, run }); const k = lin(t, a + .15, b - .25); L = [-21.3, -23.4].map((y, i) => ({ x: X0, y: y + .55 * GAP / 1.1, z: .02 - i * .05, g: 1, heat: 1, i })); o = { plane: true, warm: mix(.55, .06, k) }; q.U.uBw.value = .3; q.chill([[X0, -21.9, .35 + 1.15 * Math.sqrt(k), 2.2]], sm(t, a + .05, A.loses + .2)); }
    if (s === 'turn') { const k = sm(t, A.turned2 - .30, A.side2 + .50), w = { ...WA, turn: PI / 2 * k }, e = 25.6 + 5.2 * k; wA.set(w, { s1: e, f0: 0, f1: 99, run }); q.tip(w, e, wA.r, t * 14); }
    if (s === 'lie') { q.cut(-1.25); const e = mix(-KICK + 9.0, full, sm(t, a - .3, A.flat + .75)); wA.set(WA, { s1: e, f0: 0, f1: 99, run }); q.tip(WA, e, wA.r, Math.min(t, A.flat + .75) * 14); }
    if (s === 'fins') q.tip(WA, full, wA.r, (A.flat + .75) * 14);
    if (s === 'fins' || s === 'pair1') { q.cut(-1.25); wA.set(WA, { s1: full, f0: 0, f1: 99, run }); L = FINX.map((x, i) => ({ x, y: YL + .55 * GAP / 1.1, z: 0, g: s === 'pair1' ? 1 : sm(t, openAt(t, i), openAt(t, i) + .36), i })); if (s === 'pair1') { const k = sm(t, a - .15, A.catches - .05), h = lin(t, A.catches - .1, A.water2 ?? b); wB.set(WB, { s0: 0, s1: fullB * mix(.66, 1, k), f0: fullB - 9 * h, f1: h > .01 ? 99 : -1, run: -run, tone: 1 }); o = { warm: mix(.12, 1, sm(t, A.catches - .5, A.catches + .6)) }; } else o = { warm: .12 }; }
    if (s === 'squeeze') { q.cut(-.9); L = [{ x: 0, y: YL + .55 * GAP / 1.1, z: 0, g: 1, i: 2, flow: 1.25 }]; o = { plane: true, warm: 1 }; q.ends.visible = true; }
    if (s === 'uphot' || s === 'down') { U.uEven.value = .75; U.uHeat.value = .8; wA.set(WA, { s1: full, f0: 0, f1: 99, run: t * 7 }); wB.set(WB, { s1: fullB, f0: 0, f1: 99, run: -t * 7, tone: 1 }); }
    if (s === 'slow') { q.cut(-.55); const y1 = lin(t, a + .2, A.soyear), y2 = lin(t, A.soyear + .2, b - .35), h = .05 + .085 * Math.sqrt(y1) + .36 * Math.sqrt(y2); L = FINX.map((x, i) => ({ x, y: YL + .55 * GAP / 1.1, z: 0, g: 1, heat: 1, i })); q.chill(FINX.map((x) => [x, YL + .55 * GAP / 1.1, h, mix(1.25, 1.72, y2)]), .95); wA.set(WA, { s1: full, f0: 0, f1: 99, run }); wB.set(WB, { s1: fullB, f0: 0, f1: 99, run: -run, tone: mix(1, .42, y2) }); o = { warm: mix(1, .40, y2) }; }
    if (s === 'longer' || s === 'more') { q.cut(-1.9); const GA = GAP * 1.45, A2 = { ...WA }, B2 = { ...WB, kick: KICK + GA - .25 }, far = lenTo(A2, 15.6), farB = lenTo(B2, 15.3); if (s === 'longer') { const x = tipX(t), e = lenTo(A2, x), eB = lenTo(B2, x - .3); wA.set(A2, { s1: e }); q.tip(A2, e, wA.r, t * 14); wB.set(B2, { s1: eB }); q.tip2(B2, eB, wB.r, t * 14 + 1); }
      else { wA.set(A2, { s1: far, f0: 0, f1: 99, run }); wB.set(B2, { s1: farB, f0: 0, f1: 99, run: -run, tone: 1 }); const gap = mix(.66, .98, sm(t, A.moreroom - .05, b - .25)); L = Array.from({ length: 17 }, (_, i) => ({ x: -1.5 + i * gap, y: YL + .55 * GA / 1.1, z: 0, g: sm(t, a + .05 + .04 * (16 - i), a + .42 + .04 * (16 - i)), i })); o = { warm: 1, k: GA / 1.1 }; } }
    q.crack(L, camera, { flow: t * 1.15, ...o }); }

  /* how far the bit has come: it bites on, and swings round on "sideways" */
  const bitS = (t) => -3 + 2.2 * (t - st('bit')) + 11.4 * sm(t, A.turned1 - .30, A.side1 + .55);
  // ================================================================== every frame
  const scr = (x, y, z) => { const p = V3(x, y, z).project(camera); return [540 + 540 * p.x, 960 - 960 * p.y]; }, type = buildType({ ov, data, A, st, en, D, scr, diveU: (t) => diveU(t), X0, YL, GAP, FINX, TB, warmY: (t) => -23.5 * lin(t, A.heat + .1, A.its - .15) });
  async function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = shotAt(frameT), set = SETOF[s], a = st(s), b = en(s); set_ = set; place(camera, cam(s, t)); if (typeOnly) { type.draw(t, s); return; }
    if (BUILD[set]) await need(set); for (const k of Object.keys(made)) made[k].group.visible = k === set;
    if (set === 'deep') { { const v = cam(s, t); light({ ...LIT.deep, h: Math.min(17, Math.max(4.5, Math.exp(v[3]) * .62)) }, [v[0], Math.max(-24, v[1]), 0]); } deepAt(t, s, a, b); }
    if (set === 'hall') { light(LIT.hall, [0, 1, -4]); const q = s === 'last' ? t - D : t; made.hall.set(t, mix(-30, 6, cl((q + 2.0) / 2.55) ** 1.12)); key.intensity = 0; }
    if (set === 'oven') { light(LIT.oven, [0, 4, -2]); made.oven.set(t, sm(t, a - .1, b - .1)); }
    if (set === 'radiator') { if (t < a + .6) { await need('deep'); deepAt(t, 'fins', st('fins'), a); made.deep.group.visible = false; } } if (set === 'radiator') light(LIT.radiator, [1.7, YL + 1, 0]);
    if (set === 'plant') { light(LIT.plant, [0, s === 'spin' ? 3 : 0, 0]); const bo = sm(t, A.boils - .55, A.boils + .25) + .0, w = t - A.andthat + .15, v = sm(t, A.boils + .45, A.spins + .10), sp = w < 0 ? 0 : 7.5 * (w < 1 ? w * w / 2 : w - .5), F = mix(262, 337, sm(t, st('gauge') + .1, A.cool3 + .2)) + 1.2 * Math.sin(t * 7) * sm(t, A.cool3, A.cool3 + .4); made.plant.set(t, { run: t * 1.3, boil: bo, vap: v, spin: sp, f: F }); }
    if (set === 'bore') { const e = s === 'bit' ? bend(bitS(t)) : [0, 0]; light(LIT.bore, [e[0], e[1], 0]); const q = made.bore; if (s === 'bit') q.drill(t, bitS(t), t * 15); else if (s === 'solid1') { const d = A.solid1 + .05, f = t < d ? mix(9, -1.35, ((t - a + .25) / (d - a + .25)) ** 1.15) : -9; q.frac(t, { front: f }); } else { const p = sm(t, A.pump - .15, A.crack1 - .1); q.frac(t, { push: p * (1 - .5 * sm(t, A.crack1, A.crack1 + .5)), open: .04 * sm(t, A.pump, A.crack1 - .05) + .96 * sm(t, A.crack1 - .05, b + .35) ** .8, wide: 1 + .35 * sm(t, A.crack1, b) }); } }
    if (set === 'sand') { light(LIT.sand, [0, 0, -1]); made.sand.set(t, { t0: a - .1, fill: { len: A.hold - a + .05 }, open: mix(GAP0, GAP1, sm(t, A.hold - .12, A.open1 - .05)), flow: 1 - .75 * sm(t, A.hold - .1, A.open1) }); }
    if (set === 'field') { const q = made.field; q.show(s === 'never' ? 'plant' : s === 'utah' ? 'many' : 'rig'); const f = (t - a) / (b - a);
      if (s === 'daynight') { const u = cl(f * 1.02); setSun(mix(.62, -.62, u ** 1.1), mix(-1.1, 1.2, u), u * 2.2, u * .5); q.rig.set(mix(30, 24, f), t * 9); }
      else if (s === 'never') { const u = sm(t, A.never - .25, A.sun + .15); setSun(mix(.50, -.30, u), mix(-.9, 1.5, u), t * .05 + u * .9, t * .03 + u * .2); const w = A.wind, sp = (x) => x < w - .35 ? x : w - .35 + .42 * (1 - Math.exp(-Math.max(0, x - w + .35) / .42)); q.mill.rotor.rotation.z = -1.5 * sp(t); q.plant.set(t * 7, sm(t, A.never + .1, A.sun + .1)); for (const x of q.sol) x.U.uOn.value = 1 - u; }
      else { setSun(s === 'utah' ? .30 : .46, s === 'utah' ? -1.15 : undefined, t * .01); q.rig.set(s === 'rig' ? mix(33, 20, f) : mix(30, 26, f), t * 9.5); q.rigs.forEach((r, i) => r.set(14 + 6 * i - 2 * f, t * 9 + i)); }
      light(LIT.field, s === 'rig' ? [0, 14, 0] : s === 'never' ? [0, 8, -20] : [0, 12, -20]); sunLight(key, scene); const sd = sunU.uSun.value, at = key.target.position; key.position.set(at.x + sd.x * 120, at.y + Math.max(.08, sd.y) * 120, at.z + sd.z * 120); }
    if (Q.get('type') !== 'none') type.draw(t, s); scene.updateMatrixWorld(true);
  }
  const cA = new THREE.PerspectiveCamera(45, 1080 / 1920, .1, 100), cB = cA.clone(), PQ = V3();
  const pxMove = (t) => { const s = shotAt(t), h = 1 / 240; const d = place(cA, cam(s, Math.max(st(s), t - h))); place(cB, cam(s, Math.min(en(s) - 1e-4, t + h))); let mx = 0; for (const x of [-.7, 0, .7]) for (const y of [-.7, 0, .7]) for (const k of [.8, 1, 1.6]) { PQ.set(x, y, .5).unproject(cA); const p = PQ.sub(cA.position).normalize().multiplyScalar(d * k).add(cA.position).clone(); PQ.copy(p).project(cA); const X = PQ.x, Y = PQ.y; PQ.copy(p).project(cB); mx = Math.max(mx, Math.sqrt(((PQ.x - X) * 540) ** 2 + ((PQ.y - Y) * 960) ** 2)); } return mx; };
  const LEAST = {}, blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : Math.min(8, Math.max(LEAST[shotAt(t)] || 2, Math.ceil(pxMove(t) / 2.6))));
  const LOOK = { deep: { exposure: 1.25 }, oven: { exposure: 1.25, dof: { focus: 9.4, range: 3.2, max: 9 } }, sand: { exposure: 1.3, dof: { focus: 9.6, range: 3.0, max: 7 } } }, look = (t) => { const s = shotAt(t), L = LOOK[SETOF[s]] ?? { exposure: 1.3 }; if (s === 'radiator' && t < st(s) + .5) return { ...L, mix: { m: sm(t, st(s) - .02, st(s) + .42) } }; return L; };
  /* the cracks turn into the radiator: two whole pictures from the same camera */
  const select = (k) => { if (!made.deep || !made.radiator) return; made.deep.group.visible = k === 0; made.radiator.group.visible = k !== 0; light(k === 0 ? LIT.deep : LIT.radiator, k === 0 ? [camera.position.x * .5 + 1, -23, 0] : [1.7, YL + 1, 0]); };
  window.dbg = { made, cam: (t) => cam(shotAt(t), t), pxMove, blurSamples, scene, camera, shotAt };
  return { scene, camera, camera2: camera, select, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .016, vignette: .22, bloom: .05, tone: 'neutral', samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true, dofTaps: 48 } };
}

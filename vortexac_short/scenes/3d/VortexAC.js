// scenes/3d/VortexAC.js -- why the vortex tube does not replace the air conditioner, told as three problems: the hidden compressor, cold that is not cooling, and the electricity.
// The tube and its solved flow come from vortextube_short (lib/rig.js, lib/air.js). Every place is a set of its own in metres (home, rooms, cycle, facade, factory) or, for the
// macro shots, in units of the part shown. One colour code all through: blue is cold, crimson is hot, white is pressed air or electricity; nothing else has a colour.
import * as THREE from 'three';
import { ease } from '/scenes/web/runtime.js';
import { V3, cl, mix, lin, sm, fadeWin, hsh, mesh } from './lib/common.js';
import { buildEnv, grainTex, buildStudio, softShadows } from './lib/studio.js';
import { calm, buildMats } from './lib/materials.js';
import { buildRig, GL } from './lib/rig.js';
import { loadAir, buildTubeAir, buildFeed } from './lib/air.js';
import { buildMist } from './lib/fx.js';
import { buildMill } from './lib/sets.js';
import { buildSetMats } from './lib/parts.js';
import { buildCycle, YI, YO, OX, CMP, FAN2 } from './lib/ac.js';
import { buildPump, buildMeter } from './lib/compressor.js';
import { buildHome, SC, TUBE, RY, AC, CP, METER, MS, FL, E1, HX, HZ } from './lib/home.js';
import { buildRooms, loadRooms, RW, RH, RD, X0, JX, JY, RZ, RS } from './lib/rooms.js';
import { buildPipe, buildRotary } from './lib/macro.js';
import { buildFacade, ORDER, cell, CH as FCH } from './lib/facade.js';
import { buildHall, buildCabinet, PX, PY, DZ, CAB, CT, CS, CY, CH as CBH } from './lib/factory.js';
import { buildType } from './lib/type.js';

const Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25), PI = Math.PI;

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }, shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };

  // ================================================================== light and room
  softShadows(); const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, .05, 200); scene.background = new THREE.Color(data.palette.bg);
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  await document.fonts.load('700 98px "Gelasio"');
  const G = grainTex(), S = buildSetMats(G), m = buildMats(G), room = buildStudio(G); scene.environment = buildEnv(renderer); scene.add(room.group);
  const key = new THREE.SpotLight('#fff6ec', 3, 0, .34, .5, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0005; scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#e6ecf6', 0), fill = new THREE.DirectionalLight('#dfe6ee', 0), warm = new THREE.PointLight('#ff5a4a', 0, 0, 2), cool = new THREE.PointLight('#5a93e6', 0, 0, 2); scene.add(rim, rim.target, fill, fill.target, warm, cool);      // warm, cool: the little that the coloured air throws on what is next to it

  // ================================================================== the vortex tube (20 units tall; k: its size in the set it stands in) and every other set, built when a shot first needs it
  const [air, rooms] = await Promise.all([loadAir(), loadRooms()]), M = new THREE.Group(), rig = buildRig(G), tubeAir = buildTubeAir(air), feed = buildFeed(), mist = buildMist(); M.add(mist.mesh, rig.group, tubeAir.group, feed.mesh); scene.add(M); calm(M); let MK = 1;
  const tubeAt = (p, k = 1, ry = 0) => { M.position.set(...p); M.scale.setScalar(k); M.rotation.set(0, ry, 0); MK = k; M.visible = true; };
  const ctx = { G, S, m, air, rig, rooms }, BUILD = { facade: buildFacade, hall: buildHall, cabinet: buildCabinet, rooms: buildRooms, pipe: buildPipe, rotary: buildRotary, home: buildHome, cycle: buildCycle, pump: buildPump, meter: (c) => { const g = new THREE.Group(), a = buildMeter(c, { name: '230 V   50 Hz' }), b = buildMeter(c, { name: '' }); g.add(a.group, b.group); return { group: g, a, b }; }, mill: buildMill };
  const made = {}, need = (k) => { if (made[k]) return made[k]; const r = BUILD[k](k === 'mill' ? { G, m: rig.m, air } : ctx); made[k] = r; r.group.visible = false; calm(r.group); scene.add(r.group); return r; };
  const SETOF = { duo: 'home', inside: 'stage', instead: 'home', hose: 'home', pistons: 'pump', power: 'home', thin: 'rooms', room: 'rooms', breeze: 'rooms', meter: 'meter', moves: 'cycle', soak: 'cycle', boil: 'pipe', squeeze: 'rotary', outside: 'cycle', liquid: 'pipe', three: 'cycle', same: 'meter', thirty: 'facade', why: 'stage', hall: 'hall', mill: 'mill', cabinet: 'cabinet', still: 'stage', last: 'home' };

  // ---------------------------------------------------------------- lights, by name; positions in units of k
  const LIT = { stage: { k: 1.15, p: [-20, 24, 26], e: .82, r: 1.2, rp: [18, 12, -22], f: .16, fp: [16, 5, 24], dim: 1, floor: 1 }, macro: { k: 1.15, p: [-20, 20, 26], e: .85, r: 1.3, rp: [18, 9, -20], f: .18, fp: [16, 3, 24], dim: .9, floor: .9 },
    facade: { k: .42, p: [-11, 15, 22], e: .30, r: .25, rp: [8, 4, 6], f: .10, fp: [6, 1, 8], near: 6, far: 60 }, hall: { k: .9, p: [-3.5, 3.2, 7.0], e: .62, r: .5, rp: [3, 3, -2], f: .3, fp: [2, 1, 4], near: 1, far: 34 }, cab: { k: 1.15, p: [-2.2, 2.4, 4.2], e: .56, r: .5, rp: [3, 2, 1], f: .25, fp: [2, .5, 4], near: 1, far: 11 },
    rooms: { k: 1.1, p: [-3.2, 4.6, 8.0], e: .50, r: .3, rp: [2, 2, 2], f: .3, fp: [3, 1, 4], near: 4, far: 16 }, home: { k: 1.05, p: [-1.9, 2.6, 4.2], e: .46, r: .35, rp: [2, 2, 2], f: .25, fp: [3, 1, 4], near: 1, far: 12 }, cellar: { k: 1.05, p: [-1.9, 1.6, 4.4], e: .50, r: .5, rp: [3, 2, 1], f: .25, fp: [3, 1, 4], near: 1, far: 12 }, cycle: { k: 1.15, p: [-1.9, 2.1, 3.6], e: .62, r: .7, rp: [2.6, 1.5, .6], f: .25, fp: [2, .5, 4], near: 1, far: 9 } };
  const light = (L, at = [0, 5, 0], ang = .34, k = 1) => { key.intensity = L.k; key.position.set(at[0] + L.p[0] * k, at[1] + L.p[1] * k, at[2] + L.p[2] * k); key.target.position.set(...at); key.angle = ang; const d = Math.sqrt(L.p[0] ** 2 + L.p[1] ** 2 + L.p[2] ** 2) * k; key.shadow.camera.near = L.near ?? (d - 16 * k); key.shadow.camera.far = L.far ?? (d + 24 * k); const w = d * Math.tan(ang) * 2 / 2048; key.shadow.normalBias = Math.max(.0008, w * 1.6); key.shadow.radius = L.sr ?? 34; scene.environmentIntensity = L.e; for (const [l, i, q] of [[rim, L.r, L.rp], [fill, L.f, L.fp]]) { l.intensity = i; l.position.set(at[0] + q[0], at[1] + q[1], at[2] + q[2]); l.target.position.set(...at); } room.U.uDim.value = L.dim ?? 1; room.F.uFloor.value = L.floor ?? 1; };

  // ================================================================== cameras: C(t, target, distance, azimuth, elevation, lens, roll)
  const C = (t, p, d, az, el, f = 30, ro = 0) => ({ t, v: [p[0], p[1], p[2], Math.log(d), az, el, f, ro] });
  const track = (t, K) => { if (t <= K[0].t) return K[0].v; for (let i = 0; i + 1 < K.length; i++) if (t <= K[i + 1].t) { const a = K[i], b = K[i + 1], h = b.t - a.t, u = (t - a.t) / h, p = K[i - 1], n = K[i + 2]; return a.v.map((A0, j) => { const B0 = b.v[j]; let m0 = p ? (B0 - p.v[j]) / (b.t - p.t) * h : (K.soft ? 0 : B0 - A0), m1 = n ? (n.v[j] - A0) / (n.t - a.t) * h : (K.soft ? 0 : B0 - A0); /* up to key number K.oneWay the camera never swings back before it sets off */ if (K.oneWay) { const lim = (m, s0, s1) => s0 * s1 <= 0 ? 0 : Math.sign(m) * Math.min(Math.abs(m), 3 * h * Math.min(Math.abs(s0), Math.abs(s1))), s = (B0 - A0) / h; if (p && i <= K.oneWay) m0 = lim(m0, (A0 - p.v[j]) / (a.t - p.t), s); if (n && i + 1 <= K.oneWay) m1 = lim(m1, s, (n.v[j] - B0) / (n.t - b.t)); } const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * A0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * B0 + (u3 - u2) * m1; }); } return K[K.length - 1].v; };
  const soft = (K) => { K.soft = true; return K; };
  const oneWay = (n, K) => { K.oneWay = n; return soft(K); };
  const T0 = [TUBE[0], TUBE[1], TUBE[2]], ty = (y) => TUBE[1] + y * SC;                  // a height on the tube at home
  const heroCam = (u) => track(u, [C(-6.6, [TUBE[0] + .03, ty(7.4), TUBE[2]], 1.50, .36, .05, 32), C(-2.75, [TUBE[0] + .04, ty(7.2), TUBE[2]], 1.74, .27, .045, 32), C(-1.0, [-.035, 1.425, 1.05], 3.16, .035, .03, 34), C(0, [-.01, 1.43, 1.0], 3.42, -.045, .026, 34), C(3.2, [.0, 1.435, 1.0], 3.56, -.12, .02, 34)]);      // the last shot runs into the first: one take, and always outwards
  function cam(s, t) { const a = st(s), b = en(s); switch (s) {
    case 'duo': return Q.get('cover') ? track(t, [C(0, [-.005, 1.70, 1.0], 3.7, -.05, .0, 34), C(9, [-.005, 1.70, 1.0], 3.7, -.05, .0, 34)]) : heroCam(t);      // the cover: more wall above for its title
    case 'last': return heroCam(t - D);
    case 'instead': return track(t, soft([C(a - .1, [.0, 1.52, .9], 2.6, -.30, .02, 32), C(b + .1, [.34, 1.84, .2], 2.5, .05, -.04, 32)]));
    case 'hose': return track(t, oneWay(1, [C(a - .1, [TUBE[0] + .075, ty(7.2), TUBE[2]], 1.72, .22, .07, 30), C(A.otherend - .02, [TUBE[0] + .09, ty(5.2), TUBE[2]], 1.52, .20, .09, 30), C(A.hose + .08, [HX - .03, .62, HZ], 1.10, .14, .08, 32), C(A.hose + .55, [HX, -.05, HZ], 1.02, .08, .06, 34), C(A.leads + .05, [HX + .03, -.62, HZ - .1], 1.9, .05, .04, 36), C(A.compressor + .1, [.02, -.62, 1.60], 6.5, .03, .02, 40), C(b + .1, [.02, -.60, 1.60], 7.0, .0, .015, 40)]));
    case 'pistons': return track(t, [C(a - .1, [0, 2.9, 0], 20, .22, .05), C(b + .1, [0, 3.1, 0], 17.5, .08, .03)]);
    case 'power': return track(t, [C(a - .1, [METER[0] + .01, METER[1] - .03, .75], 1.40, -.46, .08, 30), C(b + .1, [METER[0] + .01, METER[1] - .02, .75], 1.04, -.10, .04, 30)]);
    case 'meter': return track(t, [C(a - .1, [0, -.05, 0], 9.6, -.20, .05), C(b + .1, [0, -.02, 0], 8.4, -.08, .04)]);
    case 'same': return track(t, [C(a - .1, [.85, -.15, 0], 15.2, -.10, .03), C(b + .1, [.85, -.15, 0], 14.4, -.02, .02)]);
    case 'moves': return track(t, soft([C(a - .1, [.06, 1.54, 0], 4.7, -.36, .09, 30), C(A.make + .2, [.14, 1.53, 0], 4.15, -.10, .06, 30), C(b + .1, [.20, 1.52, 0], 3.9, .16, .05, 30)]));
    case 'soak': return track(t, soft([C(a - .1, [-.06, 1.97, .1], 2.3, -.62, .10, 30), C(b + .1, [-.10, 1.935, .24], 1.05, -.34, .10, 30)]));
    case 'boil': return track(t, [C(a - .1, [-1.6, .1, 0], 11.5, -.34, .12, 30), C(b + .1, [1.0, .1, 0], 10.0, -.12, .08, 30)]);
    case 'squeeze': return track(t, [C(a - .1, [0, .42, 0], 9.8, .34, .12, 30), C(b + .1, [0, .40, 0], 8.4, .08, .05, 30)]);
    case 'outside': return track(t, soft([C(a - .1, [.50, 1.26, .12], 1.75, .30, .16, 30), C(b + .1, [.60, 1.26, 0], 2.5, .62, .12, 30)]));
    case 'liquid': return track(t, [C(a - .1, [-1.4, 0, 0], 11.0, -.10, .10, 30), C(b + .1, [1.0, 0, 0], 10.0, .16, .08, 30)]);
    case 'three': return track(t, soft([C(a - .1, [.22, 1.44, 0], 4.3, .16, .05), C(b + .1, [.27, 1.46, 0], 4.0, .03, .04)]));
    case 'thin': return track(t, soft([C(a - .1, [0, 1.50, .6], 11.0, -.16, .03, 34), C(b + .1, [-.06, 1.52, .6], 10.3, -.04, .02, 34)]));
    case 'room': return track(t, soft([C(a - .1, [JX + .05, 1.36, .7], 3.9, -.14, .03, 34), C(A.theroom, [JX + .02, 1.18, .7], 4.6, .02, .02, 34), C(b + .1, [JX + .02, 1.12, .7], 5.0, .08, .02, 34)]));
    case 'breeze': return track(t, soft([C(a - .1, [X0[1] + .95, 1.25, .7], 4.9, .08, .02, 34), C(A.ten - .75, [X0[1] + .92, 1.22, .7], 5.25, .0, .02, 34), C(A.ten + .08, [0, 1.50, .6], 10.0, .0, .02, 34), C(b + .1, [0, 1.50, .6], 10.4, .0, .02, 34)]));
    case 'thirty': { const [x, y] = cell(...ORDER[0]); return track(t, soft([C(a - .1, [x + .05, y - .35, .2], 2.7, -.34, -.03, 34), C(a + .30, [x + .05, y - .28, .2], 3.2, -.30, -.04, 34), C(a + .88, [x * .7, 4.95, .1], 6.6, -.20, -.03, 34), C(A.thirty + .30, [0, 2.45, 0], 28.8, .09, -.05, 34), C(b + .1, [0, 2.36, 0], 30, .14, -.05, 34)])); }      // the sky stays over the roof, for the counter
    case 'hall': return track(t, soft([C(a - .1, [PX + .10, PY - .10, 1.2], 2.1, -.62, -.16, 36), C(A.pipes - .55, [PX + .12, PY - .05, -.6], 2.3, -.42, -.12, 36), C(b + .1, [PX + .26, 2.30, DZ], 3.0, -.30, -.02, 36)]));
    case 'cabinet': return track(t, soft([C(a - .1, [CAB[0] + .0, 1.50, -.1], 4.9, .30, .03, 30), C(A.hot, [CAB[0] + .02, 1.52, -.1], 4.5, .20, .03, 30), C(b + .1, [CAB[0] + .03, 1.60, -.1], 4.1, .06, .02, 30)]));
    case 'mill': return track(t, soft([C(a - .1, [0, 1.0, 0], 14.5, .52, .40), C(b + .1, [-.32, .85, 0], 11.4, .30, .33)]));
    case 'inside': return track(t, [C(a - .1, [-2.60, 4.4, 0], 26, -.26, .06), C(b + .1, [-2.45, 4.2, 0], 22.5, -.08, .05)]);
    case 'why': return track(t, [C(a - .1, [.3, 6.3, 0], 50, .52, .06, 30, -.10), C(b + .1, [.2, 6.1, 0], 45, .26, .05, 30, -.10)]);
    case 'still': return track(t, [C(a - .1, [-2.65, 1.9, 0], 19, -.46, .20), C(b + .1, [-2.65, 1.7, 0], 17, -.20, .16)]);
    default: throw new Error('no camera for ' + s); } }
  const place = (c, v) => { const [x, y, z, ld, az, el, f, ro] = v, d = Math.exp(ld), ce = Math.cos(el); c.position.set(x + d * ce * Math.sin(az), y + d * Math.sin(el), z + d * ce * Math.cos(az)); c.up.set(0, 1, 0); c.fov = f; c.near = Math.max(.01, d * .05); c.far = d + (room.group.visible ? 130 : SETOF[cur] === 'hall' ? 40 : SETOF[cur] === 'facade' ? 40 : 24); c.lookAt(x, y, z); if (ro) c.rotateZ(ro); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return d; };

  // ================================================================== state
  let cur = '', tNow = 0; const tauOf = (t) => (t - 15.55) / 11.3, unitsOn = (t) => { const T1 = A.thirty + .22; return ORDER.map((_, i) => t - (i === 0 ? st('thirty') - 2 : mix(A.need + .05, T1, (i / 29) ** .62))); };
  const airOn = (T, { io = [1, 1, 1, 1], win = .35, y = [-9, 30], haze = .32, tail = 3.4, w = .017, a = .95, lit = .76, n = 700, pa = 1, pw = .034, gap = .16, feedOn = true } = {}) => { const U = tubeAir.S, V = tubeAir.V; tubeAir.group.visible = true; tubeAir.set(T, camera); U.uIO.value.set(...io); U.uWin.value = win; U.uY.value.set(...y); U.uCut.value = 9; U.uTail.value = tail; tubeAir.streaks.geometry.instanceCount = n; tubeAir.W.uA.value = pa; tubeAir.W.uW.value = pw * MK; tubeAir.W.uGap.value = gap; tubeAir.paths.visible = pa > .01; U.uW.value = w * MK; U.uA.value = a; U.uLit.value = lit; U.uWarm.value = 1; V.uD.value = haze; V.uY.value.set(Math.max(.02, y[0]), Math.min(9.98, y[1])); tubeAir.haze.visible = haze > .01; feed.mesh.visible = feedOn; feed.set(T, camera); feed.S.uTail.value = 1.6; feed.S.uW.value = .015 * MK; feed.S.uLit.value = .80; };
  // a portion of heat on its way: out of the room's air into the coil, along the pipes through the wall, out of the other coil and away (or to the place `end`)
  const steady = (u, a = .16) => { const v = 1 / (1 - a); u = Math.min(1, Math.max(0, u)); return u < a ? v * u * u / (2 * a) : u > 1 - a ? 1 - v * (1 - u) ** 2 / (2 * a) : v * (u - a / 2); };      /* the eye has to follow the heat all the way: one even speed, soft only at the ends */
  const heatBall = (Y, u, i, r, end) => { if (u <= 0 || u >= 1) return null; const o = Y.sAt, s0 = mix(o.in, o.evEnd, .93), s1 = mix(o.co, o.coEnd, .11), A0 = V3(-.50 - .10 * hsh(i, 1), 2.30 + .10 * hsh(i, 2) - .05 * i, .20 - .15 * hsh(i, 3)), P0 = Y.pt(s0), P1 = Y.pt(s1), z = .16; let p, k = 1; if (u < .20) { const q = ease.inOut(u / .20); p = A0.clone().lerp(P0, q); } else if (u < .80) p = Y.pt(mix(s0, s1, steady((u - .20) / .60))); else { const q = ease.inOut((u - .80) / .20), E = end ? V3(...end) : V3(1.05 + .1 * i, 1.45 + .08 * (i % 3), .05); p = P1.clone().lerp(E, q); if (end) p.y += .12 * Math.sin(PI * q); else k = 1 - sm(q, .55, 1); } const in_ = sm(u, .10, .22) * (1 - sm(u, .78, .86)); return [p.x, p.y, mix(p.z + .05, .47, in_), r * sm(u, 0, .08) * mix(1, .62, in_), .78, k]; };
  const fog = (u, a = 1, spill = 0) => { mist.mesh.visible = true; mist.U.uSpill.value = spill; mist.U.uS.value = MK; mist.set(u, a); }, K = 7;      // K: flow time units per second of film

  async function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = shotAt(frameT), a = st(s), b = en(s), set = SETOF[s]; cur = s; tNow = t; room.group.visible = ['stage', 'pump', 'meter', 'mill', 'pipe', 'rotary'].includes(set); place(camera, cam(s, t)); if (typeOnly) { type.draw(t, s); return; }
    if (set !== 'stage') need(set); for (const k of Object.keys(made)) made[k].group.visible = k === set; M.visible = false;
    rig.explode(0); rig.cut(99); rig.frost(0); GL.uGl.value = 1; GL.uRim.value = 1; tubeAir.group.visible = feed.mesh.visible = mist.mesh.visible = false; warm.intensity = cool.intensity = 0; rig.P.stand.visible = true;
    const v = lin(t, a, b), f = t - a;
    if (set === 'stage') { tubeAt([0, 0, 0]); rig.P.stand.visible = s === 'why'; light(s === 'why' ? LIT.stage : LIT.macro, [0, s === 'still' ? 1.2 : 5, 0]); airOn(t * K, { io: [1.4, .9, 2.4, 1.6], win: .7, n: 900, w: .020, pw: .044 }); rig.frost(s === 'still' ? .75 : .6); fog(t); }
    if (set === 'home') { const H = made.home, u = s === 'last' ? t - D : t, low = s === 'power' ? 1 : s === 'hose' ? sm(t, A.hose, A.leads + .2) : 0; tubeAt(TUBE, SC, RY); H.set(u, camera); light(low > .5 ? LIT.home : LIT.home, [0, mix(1.35, -.6, low), 1.2], mix(.46, .62, low)); H.lamp.intensity = mix(.2, 1.6, low); airOn(u * K, { io: [1.4, .9, 2.6, 1.2], win: .7, n: 700, w: .030, pw: .055 }); rig.frost(.62 + .05 * u); fog(u, 1.7, 1); cool.position.set(TUBE[0], ty(-3), TUBE[2] + .05); cool.intensity = .010; }
    if (set === 'rooms') { const R = made.rooms; tubeAt([JX, JY + 1.5 * RS, RZ], RS, 0); rig.P.stand.visible = false; light(LIT.rooms, [0, 1.3, .7], .40); R.set(t, tauOf(t), camera); airOn(t * K, { io: [1.4, .9, 2.2, 1.0], win: .7, n: 600, w: .034, pw: .06 }); rig.frost(.7); fog(t, .8); }
    if (set === 'facade') { light(LIT.facade, [0, 0, 0], .42); made.facade.set(t, unitsOn(t)); }
    if (set === 'hall') { light(LIT.hall, [0, 2, -2], .50); made.hall.set(t, camera); }
    if (set === 'cabinet') { light(LIT.cab, [CAB[0], 1.5, -.1], .34); const c = sm(t, A.hot + .10, A.hot + .45); made.cabinet.set(t, camera, ease.inOut(lin(t, A.hot + .25, A.where + .25)), c); tubeAt([CAB[0] + CT[0], CT[1] + 1.5 * CS, -.17], CS, 0); rig.P.stand.visible = false; airOn(t * K, { io: [1.4, .9, 0, 1.3], win: .7, n: 700, w: .030, pw: .055 }); rig.frost(.4 * c); }
    if (set === 'pipe') { light(LIT.macro, [0, 0, 0], .26); made.pipe.set(t, camera, s === 'liquid' ? 1 : 0, 0); }
    if (set === 'rotary') { light(LIT.macro, [0, 0, 0], .20); made.rotary.set(t, 1.965 - (b - t) * 1.0, camera); }
    if (set === 'pump') { light(LIT.stage, [0, 3, 0], .30); made.pump.set(f + .2); }
    if (set === 'meter') { const P = made.meter; light(LIT.macro, [0, 0, 0], .22); const two = s === 'same'; P.b.group.visible = two; for (const [q, y] of [[P.a, 1.52], [P.b, -.92]]) { q.group.position.set(0, two ? y : 0, 0); q.group.scale.setScalar(two ? .68 : 1); } P.a.set(t * (two ? .08 : .9), 7301.2 + t * .1, two); P.b.set(t * 2.4, 48213 + t * .9); }
    if (set === 'cycle') { const Y = made.cycle; light(LIT.cycle, [.15, 1.55, .1], .40); Y.set(t, camera); const B = []; if (s === 'moves') for (let i = 0; i < 5; i++) { const q = t - (a - .02 + i * .42); B.push(heatBall(Y, q / 2.75, i, .056)); }
      if (s === 'three') { for (let i = 0; i < 3; i++) { const u = (t - (a - 1.62 + i * .22)) / 2.6, e = [.52, 1.66 + .165 * i, .12]; B.push(heatBall(Y, Math.min(u, .999), i, .070, e)); } const u = steady(lin(t, A.energy - .28, A.uses + .08)), c = Y.cab.c, L0 = c.len, s0 = .12, p = c.at(mix(s0, L0 - .03, Math.min(1, u / .60))), k = sm(u, .58, 1), e = [.76, 1.66, .12]; if (u > 0) B.push([mix(p.x, e[0], k), mix(p.y, e[1], k) + .18 * Math.sin(PI * k) * (1 - k), mix(p.z, e[2], k) + .05, .070 * sm(u, 0, .15), 2, 1]); } Y.balls.mesh.visible = B.length > 0; Y.balls.set(t, B); }
    if (set === 'mill') { light(LIT.macro, [0, 1, 0], .32); made.mill.set(t, a, camera); }
    if (Q.get('type') !== 'none') type.draw(t, s); scene.updateMatrixWorld(true);
  }

  // ================================================================== type on screen
  const vv = V3(), scr = (x, y, z, c = camera) => { vv.set(x, y, z).project(c); return [(vv.x + 1) * 540, (1 - vv.y) * 960]; };
  const meanAt = (t) => { const i = cl(tauOf(t)) * (rooms.nt - 1), f = Math.floor(i); return [0, 1].map((k) => Math.max(23.6, mix(rooms.mean[k][f], rooms.mean[k][Math.min(rooms.nt - 1, f + 1)], i - f))); };      // it settles at 24, and the figure must not flicker round it
  /** what the lettering points at or counts, for the frame that is drawn */
  const pts = () => ({ comp: scr(CP[0] + .28, CP[1] + .42, CP[2] + .26), T: meanAt(tNow), valve: scr(OX + .06, YO + .135, .335), m3: scr(.52, 1.66 + .165 * 2 + .07, .17), m1: scr(.76, 1.73, .17), main: scr(PX - .05, PY - .05, lin(tNow, st('hall'), en('hall')) * -1.6 + .3), on: unitsOn(tNow).filter((u) => u > 0).length });
  const type = buildType({ ov, data, A, st, en, D, scr, camera, pts });

  // ================================================================== lens
  // range and strength (px) of the blur; null: everything sharp. The last shot starts close, and is as sharp as the hook when it gets there
  const DOF = { last: (t, d) => [.9, 6 * sm(-d, -3.1, -1.9)], inside: [16, 8], instead: [1.5, 5], hose: (t, d) => [d * .55, 6 * sm(-d, -6, -2.5)], pistons: [11, 6], power: [.55, 6], room: [2.4, 4], meter: [6, 6], soak: [.9, 6], boil: [6, 7], squeeze: [7, 6], outside: [1.5, 6], liquid: [6, 7], why: [22, 7], hall: [2.6, 6], mill: [9, 9], cabinet: [2.2, 6], still: [8, 9] };
  function look(t) { const s = cur, c = cam(s, t), d = Math.exp(c[3]), q0 = DOF[s], q = typeof q0 === 'function' ? q0(t, d) : q0; return { dof: !q || q[1] < .05 || Q.get('dof') === '0' ? undefined : { focus: q[2] ?? d, range: q[0], max: q[1] * SS }, bloom: .05, bloomThreshold: 1.05, vignette: .24, exposure: 1.3 }; }
  const pxMove = (t) => { const s = shotAt(t), h = 1 / 240, a = cam(s, Math.max(st(s), t - h)), b = cam(s, Math.min(en(s) - 1e-3, t + h)), d = Math.exp((a[3] + b[3]) / 2), k = 1920 / (2 * Math.tan(a[6] * PI / 360) * d); return Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2) * k + Math.abs(b[3] - a[3]) * 700 + (Math.abs(b[4] - a[4]) + Math.abs(b[5] - a[5])) * 500; };
  const blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : Math.min(7, Math.max(['moves', 'three'].includes(shotAt(t)) ? 5 : 2, Math.ceil(pxMove(t) / 3.2))));
  window.dbg = { rig, tubeAir, feed, made, LIT, key, rim, fill, scene, camera, room, cam: (t) => cam(shotAt(t), t), pxMove, blurSamples, scr, M };
  return { scene, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .018, vignette: .24, bloom: .05, tone: 'neutral', samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true, dofTaps: 40, bg: 0x0c0e10, exposure: 1.3 } };
}

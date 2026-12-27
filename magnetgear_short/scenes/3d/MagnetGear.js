// scenes/3d/MagnetGear.js -- gears that never touch, one problem at a time: teeth that rub, magnets instead, a grip that is too weak, one wheel
// inside the other, the same speed, forces that cancel, and the ring of steel that makes a gear of it. One dark studio; every shot is a camera,
// a set of machines and the computed field of that instant (tools/magnet.py). Every angle comes from data.clock (tools/export.py).
import * as THREE from 'three';
import { ease, ramp } from '/scenes/web/runtime.js';
import { buildEnv, buildStudio, grainTex } from './lib/studio.js';
import { buildMats, letterTex } from './lib/metal.js';
import { buildField, fieldPlane, lodOf, fieldMeta } from './lib/field.js';
import { buildRig, buildWheel, buildToothed, buildRing, buildRotor, buildPieces, buildHousing, buildArrows, buildFlakes, toothRing, contacts, mesh, ringOf } from './lib/gears.js';
import { merge, rbox, turnedZ, ringZ, screwGeo } from './lib/geo.js';
import { buildDrops } from './lib/drops.js';
import { buildStreams, spray, hsh } from './lib/streams.js';

const QS = new URLSearchParams(location.search), SS = +(QS.get('ss') || 1.25), V3 = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, TAU = PI * 2;
const cl = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, u) => a + (b - a) * u, sm = (t, a, b) => { const u = cl((t - a) / (b - a)); return u * u * (3 - 2 * u); }, lin = (t, a, b) => cl((t - a) / (b - a));
const fadeWin = (t, a, b, f = .12) => Math.min(sm(t, a, a + f), 1 - sm(t, b - f, b)), decay = (t, t0, k) => (t < t0 ? 0 : Math.exp(-(t - t0) * k));
/** arrives with a small overshoot, like something a magnet pulls home */
const snap = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : u < .72 ? Math.pow(u / .72, 3) : 1 - .055 * Math.sin((u - .72) / .28 * PI) * (1 - (u - .72) / .28));

export async function setup({ renderer, data, overlay: ov }) {
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, K = data.clock; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  if (QS.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }, shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };
  // the clocks: inside a shot only, so a blur sample never reads across a cut
  const PAIR_SHOTS = ['hero', 'last', 'gap', 'poles', 'drag', 'weak', 'slip'];
  const clk = (arr, t, s) => { const lo = Math.ceil(st(s) * K.rate + 1e-6), hi = Math.floor(en(s) * K.rate - 1e-6), f = Math.min(hi, Math.max(lo, t * K.rate)), i = Math.min(hi - 1, Math.floor(f)), u = t * K.rate - i; return arr[i] + (arr[i + 1] - arr[i]) * u; };

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, .05, 130); scene.background = new THREE.Color('#0c0e10'); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const G = grainTex(), env = buildEnv(renderer); scene.environment = env; const studio = buildStudio(G); scene.add(studio.group); await document.fonts.load('700 100px Gelasio');
  const m = buildMats(G, letterTex()), sun = new THREE.DirectionalLight('#fff6ec', 2.0), rim = new THREE.DirectionalLight('#dfe9ff', 1.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); scene.add(sun, sun.target, rim, rim.target);
  const M = await fieldMeta(), GG = M.gear, PC = M.pair.c;

  // ================================================================== the machines, built when a shot first needs them
  const items = {}, made = {}, add = (k, g) => { items[k] = g; scene.add(g); return g; }, FLP = -2.72, FLC = -2.05;
  const slices = (F, zs, o, size) => { const g = new THREE.Group(); g.L = zs.map((z, i) => { const q = fieldPlane(F, { z, order: 8 + i, ...o, size }); g.add(q); return q; }); return g; };
  const need = async (k) => { if (made[k]) return made[k]; let r; switch (k) {
    case 'rig2': r = { group: buildRig(m, [-1.04, 1.04], FLP, { motor: -1.04 }) }; break;
    case 'rig1': r = { group: buildRig(m, [0], FLC, { w: 1.5, r: .36 }) }; break;
    case 'lo': case 'up': r = buildWheel(m); r.group.position.y = k === 'lo' ? -PC : PC; break;
    case 'tl': case 'tu': made.teeth ??= toothRing(); r = buildToothed(m, made.teeth, k === 'tl' ? -1 : 1); r.group.position.y = k === 'tl' ? -1 : 1; break;
    case 'lock': r = buildRing(m, { ...M.lock, n: 16 }); break; case 'inwheel': r = buildWheel(m); r.group.scale.set(.8, .8, 1.16); break;
    case 'rotor': r = buildRotor(m); break; case 'ringC': r = buildRing(m, { ...M.cancel, n: 44 }); break; case 'ringG': r = buildRing(m, { ...GG, n: 44 }); break; case 'pieces': r = buildPieces(m, GG); break;
    case 'fPair': { const F = await buildField(renderer, 'pair'); r = { F, group: slices(F, [.2205], { level: .0135 }) }; r.group.add((r.deep = slices(F, [.14, .05, -.05, -.14], { level: .0135 }, [1.5, .30]))); for (const q of r.deep.L) { q.userData.U.uK.value.set(0, 0, .32, 0); } break; }
    case 'fLock': { const F = await buildField(renderer, 'lock'); r = { F, group: slices(F, [.262], { level: .0125 }) }; break; }
    case 'fCancel': { const F = await buildField(renderer, 'cancel'); r = { F, group: slices(F, [.262], { level: .0150 }) }; break; }
    case 'fGear': { const F = await buildField(renderer, ['open', 'gear']); r = { F, group: slices(F, [.262], { level: .0150 }) }; break; }
    case 'card': { const g = new THREE.Group(), q = mesh(rbox(1.34, .012, 1.30, .005, 1), new THREE.MeshStandardMaterial({ color: '#f4f1ec', roughness: .72, envMapIntensity: .9 })); g.add(q, mesh(merge([rbox(.13, .10, .62, .018).translate(.70, 0, 0), rbox(3.2, .055, .09, .015).translate(2.3, 0, 0)]), m.brushed)); r = { group: g }; break; }
    case 'marks': { const g = new THREE.Group(), w = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .45, emissive: '#ffffff', emissiveIntensity: .25 }), bar = (a, b) => mesh(rbox(b - a, .046, .012, .004, 1).translate((a + b) / 2, 0, 0), w), a = bar(.31, .795), b = bar(.838, 1.118), c = bar(.995, 1.262), q = new THREE.Group(); q.add(b, c); g.add(a, q); r = { group: g, a, b: q, small: b, big: c }; break; }
    case 'house': r = buildHousing(m); r.group.add(mesh(merge([rbox(.52, .34, 1.0, .03).translate(-.95, -1.60, -.06), rbox(.52, .34, 1.0, .03).translate(.95, -1.60, -.06), rbox(2.9, .12, 1.25, .03).translate(0, -1.78, -.06)]), m.cast)); break;
    case 'ends': { const g = new THREE.Group(), i = mesh(turnedZ([[.150, .24], [.150, 1.80], [.135, 1.82], [.05, 1.82], [.03, 1.79], [0, 1.79]], 72), m.shaft), o = mesh(merge([turnedZ([[0, -2.30], [.335, -2.30], [.36, -2.27], [.36, -.60]], 96)]), m.shaft), ki = mesh(rbox(.10, .035, .46, .01).translate(0, .150, 1.50), m.screw), ko = mesh(rbox(.18, .06, .74, .012).translate(0, .36, -1.75), m.screw); const gi = new THREE.Group(), go = new THREE.Group(); gi.add(i, ki); go.add(o, ko); g.add(gi, go); r = { group: g, gi, go }; break; }
    case 'jaws': { const g = new THREE.Group(), jaw = (s) => { const q = new THREE.Group(), W = .46, wedge = (r0, r1, h, mt, w = W) => { const sh = new THREE.Shape(); sh.absarc(0, 0, r1, -w, w, false); sh.absarc(0, 0, r0, w, -w, true); sh.closePath(); return mesh(new THREE.ExtrudeGeometry(sh, { depth: 2 * h - .03, bevelEnabled: true, bevelThickness: .015, bevelSize: .012, bevelOffset: -.012, bevelSegments: 2, curveSegments: 40 }).translate(0, 0, -h + .015), mt); };
      q.add(wedge(1.285, 1.375, .235, m.crimson, W - .03), wedge(1.375, 1.56, .27, m.brushed)); const sc = []; for (const a of [-.36, -.12, .12, .36]) sc.push(screwGeo(.034).translate(Math.cos(a) * 1.468, Math.sin(a) * 1.468, .27)); q.add(mesh(merge(sc), m.screw)); q.add(mesh(turnedZ([[.15, 0], [.15, 1.9]], 48).rotateY(PI / 2).translate(1.55, 0, 0), m.shaft), mesh(ringZ(.14, .24, 0, .09, .012, 64).rotateY(PI / 2).translate(1.55, 0, 0), m.turned)); q.rotation.z = s < 0 ? PI : 0; const h = new THREE.Group(); h.add(q); g.add(h); return h; }; r = { group: g, R: jaw(1), L: jaw(-1) }; break; }
    case 'arrows': r = buildArrows(); r.group = r.mesh; break; case 'flakes': r = buildFlakes(700); r.group = r.mesh; break; case 'drops': r = buildDrops(900, { sky: '#d9780f', low: '#6e2c04' }); r.group = r.mesh; break; case 'str': r = buildStreams({ env, deep: [.62, .22, .015], pale: [.92, .42, .05], glow: [.20, .07, .004], foam: [.10, .035, .002] }); r.mat.envMapIntensity = .55; r.group = r.mesh; break;
    default: throw new Error('no part ' + k); } made[k] = r; add(k, r.group); return r; };

  // ================================================================== what each shot shows
  const PAIR = 'rig2 lo up fPair', TOOTH = 'rig2 tl tu', GEAR = 'rig1 rotor pieces ringG fGear';
  const SETS = { hero: PAIR + ' card', last: PAIR + ' card', gap: PAIR, teeth: TOOTH, heat: TOOTH + ' str drops', wear: TOOTH + ' flakes', swap: 'rig2 lo up tl tu', poles: PAIR + ' arrows', drag: PAIR, weak: PAIR, slip: PAIR, inside: 'rig1 lock inwheel', every: 'rig1 lock inwheel fLock', same: 'rig1 lock inwheel fLock marks', speed: 'rig1 lock inwheel fLock marks',
    big: 'rig1 rotor', small: 'rig1 rotor ringC', fight: 'rig1 rotor ringC fCancel arrows', sits: 'rig1 rotor ringC fCancel marks', ring: 'rotor ringG pieces', flow: GEAR, help: GEAR + ' arrows', hop: GEAR, nudge: GEAR, ratio: GEAR + ' marks', strong: 'rotor ringG pieces house ends', over: GEAR + ' jaws marks', slipin: GEAR };
  const isPair = (s) => SETS[s].includes('rig2');

  // ================================================================== cameras: C(t, x, y, view height, azimuth, elevation, lens, z, roll)
  const C = (t, x, y, v, az, el, f = 30, z = 0, r = 0) => ({ t, x, y, v, az, el, f, z, r }), T0 = ['x', 'y', 'v', 'az', 'el', 'f', 'z', 'r'];
  const key = (t, L) => { if (t <= L[0].t) return L[0]; for (let i = 0; i + 1 < L.length; i++) if (t <= L[i + 1].t) { const a = L[i], b = L[i + 1], h = b.t - a.t, u = (t - a.t) / h, r = {}; for (const k of T0) { const f = k === 'v' ? Math.log : (q) => q, p0 = L[i - 1], p3 = L[i + 2], a0 = f(a[k]), b0 = f(b[k]), m0 = p0 ? (b0 - f(p0[k])) / (b.t - p0.t) * h : 0, m1 = p3 ? (f(p3[k]) - a0) / (p3.t - a.t) * h : 0, uu = u * u, u3 = uu * u; const q = L.length === 2 ? a0 + (b0 - a0) * (u * .55 + .45 * uu * (3 - 2 * u)) : (2 * u3 - 3 * uu + 1) * a0 + (u3 - 2 * uu + u) * m0 + (3 * uu - 2 * u3) * b0 + (u3 - uu) * m1; r[k] = k === 'v' ? Math.exp(q) : q; } return r; } return L[L.length - 1]; };
  const heroCam = (u) => QS.has('cover') ? C(0, .06, .50, 5.7, .46, .20) : key(u, [C(-2.9, .10, .10, 6.3, .95, .20), C(-1.4, .06, .06, 5.7, .80, .22), C(0, .04, .02, 5.0, .62, .24), C(1.0, .02, .0, 4.35, .50, .23), C(2.2, .0, .0, 3.7, .38, .20)]);
  const overOff = () => { const P = PI / 11, o = clk(K.out, K.clamp + .2, 'over'); return Math.round((o - .10) / P) * P; };      // by whole pairs of small magnets, so that the held ring's line stands near the top
  const rideQ = () => clk(K.inn, A.locked - .27, 'same'), lineOff = () => -Math.round((rideQ() - .10) / (PI / 4)) * PI / 4;      // the line painted on both wheels: turned by whole magnets, so that it rides at the top
  function cam(s, t) { const a = st(s), b = en(s); switch (s) {
    case 'hero': return heroCam(t); case 'last': return heroCam(t - D);
    case 'gap': return key(t, [C(a, .10, .0, 1.15, -.62, .16, 28, .12), C(b, .0, .0, .72, -.16, .08, 28, .16)]);
    case 'teeth': return key(t, [C(a, -.05, .10, 3.1, .62, .26), C(b, .0, .0, 1.9, .42, .20)]);
    case 'heat': return key(t, [C(a, .03, .0, .98, .42, .16, 28, .12), C(b, -.01, .0, .78, .22, .08, 28, .16)]);
    case 'wear': return key(t, [C(a, .0, -.02, 1.05, -.34, .10, 28, .12), C(b, .02, .02, 1.45, -.12, .16, 28, .1)]);
    case 'swap': return key(t, [C(a, .0, .0, 5.0, .52, .16), C(b, .0, .0, 4.3, .22, .12)]);
    case 'poles': return key(t, [C(a, .0, .0, 1.65, -.28, .10, 28, .15), C(b, .0, .0, 1.30, .10, .04, 28, .15)]);
    case 'drag': return key(t, [C(a, .0, .05, 4.9, -.62, .16), C(b, .0, .0, 4.2, -.26, .10)]);
    case 'weak': return key(t, [C(a, .0, .0, 4.6, -.10, .05), C(b, .0, .0, 3.7, .10, .04)]);
    case 'slip': return key(t, [C(a, .05, .35, 2.7, .36, .10), C(b, .02, .25, 2.35, .24, .08)]);
    case 'inside': return key(t, [C(a, .10, .0, 6.0, .98, .22, 30, .7), C(b, .0, .0, 4.5, .46, .14, 30, .1)]);
    case 'every': return key(t, [C(a, .0, .02, 2.1, .30, .10, 30, .2, -.10), C(A.every - .1, .0, .06, 2.9, .14, .06, 30, .2, -.05), C(b, .0, .20, 4.5, .0, .02, 30, .2, .0)]);
    case 'same': { const q = clk(K.inn, t, 'same'), w = sm(t, A.locked - .85, A.locked + .30), l = q + lineOff(), y = .82 * w; return C(t, -Math.sin(l) * y, Math.cos(l) * y + .16 * (1 - w), mix(4.6, 1.9, w), mix(-.30, .02, w), mix(.10, .02, w), 30, .2, -(q - rideQ()) * w); }
    case 'speed': return key(t, [C(a, .0, .18, 4.8, .26, .08), C(b, .0, .18, 4.6, .06, .03)]);
    case 'big': return key(t, [C(a, .0, .08, 3.6, .58, .22, 30, .1), C(b, .0, .20, 3.25, .28, .12, 30, .1)]);
    case 'small': return key(t, [C(a, .0, .14, 4.8, .30, .12), C(b, .0, .20, 4.5, .06, .05)]);
    case 'fight': return key(t, [C(a, .05, .80, 1.75, -.22, .10, 28, .25), C(b, .0, .85, 1.28, .04, .03, 28, .25)]);
    case 'sits': return key(t, [C(a, .0, .12, 3.7, .16, .05, 30, .2, .04), C(b, .0, .22, 4.6, -.12, .05, 30, .2, .0)]);
    case 'ring': return key(t, [C(a, .0, .46, 7.4, .42, .10), C(A.ringof, .0, .46, 7.0, .22, .08), C(b, .0, .48, 6.6, -.18, .05)]);
    case 'flow': return key(t, [C(a, .0, .86, 1.75, .52, .20, 28, .25), C(A.carries, .0, .88, 1.45, .24, .10, 28, .25), C(b, .0, .89, 1.30, .02, .04, 28, .25)]);
    case 'help': return key(t, [C(a, .0, .91, 1.42, -.20, .06, 28, .25), C(b, .0, .93, 1.02, .05, .02, 28, .25)]);
    case 'hop': return key(t, [C(a, .0, .88, 1.55, .10, .04, 28, .25), C(b, .0, .90, 1.35, -.06, .02, 28, .25)]);
    case 'nudge': return key(t, [C(a, .02, .955, .86, .10, .04, 28, .25), C(b, .0, .965, .66, -.02, .02, 28, .25)]);
    case 'ratio': return key(t, [C(a, .0, .34, 4.9, .0, .02), C(b, .0, .34, 5.0, .22, .07)]);
    case 'strong': return key(t, [C(a, .0, .30, 6.6, .55, .20, 30, .15), C(b, .0, .44, 6.3, .98, .26, 30, -.05)]);
    case 'over': return key(t, [C(a, .0, .16, 5.9, -.26, .10), C(K.clamp, .0, .16, 5.4, -.12, .06), C(b, .0, .20, 5.1, .08, .04)]);
    case 'slipin': return key(t, [C(a, .0, .88, 1.60, .22, .06, 28, .25), C(b, .0, .90, 1.36, .02, .02, 28, .25)]);
    } throw new Error('no camera for ' + s); }
  const place = (c) => { const d = c.v / 2 / Math.tan(c.f * PI / 360); return { pos: V3(c.x + Math.sin(c.az) * Math.cos(c.el) * d, c.y + Math.sin(c.el) * d, c.z + Math.cos(c.az) * Math.cos(c.el) * d), tgt: V3(c.x, c.y, c.z), fov: c.f, d, roll: c.r || 0, v: c.v }; };

  // ================================================================== poses shared by many shots
  const setPair = (lo, up, c = PC) => { const L = made.lo, U = made.up; L.group.position.set(0, -c, 0); U.group.position.set(0, c, 0); L.group.rotation.z = lo + PI / 2; U.group.rotation.z = -(up + PI / 2 + PI / 8); };
  let turnA = 0, turnB = 0;       // how far the two rotors of this shot turn in one frame, seen from the camera
  const pairField = (lo, up, t, o = {}) => { const lod = lodOf(made.fPair.F, turnA, turnB, o.level ?? .0135); const f = made.fPair; f.F.solve(lo + PI / 2, up + PI / 2 + PI / 8); for (const q of [...f.group.L, ...f.deep.L]) { const U = q.userData.U; U.uT.value = t * .9; U.uGain.value = o.gain ?? 1; U.uFade.value = o.fade ?? 1; U.uLev.value = o.level ?? .0135; U.uLod.value = lod; U.uW.value = o.w ?? .0042; if (o.cut) U.uCut.value.set(...o.cut); else U.uCut.value.set(0, 0, 9, .1); } for (const q of f.group.L) q.userData.U.uK.value.set(...(o.k ?? [.30, .55, 1, 0])); f.deep.visible = o.deep ?? true; };
  const polar = (f, t1, t2, t, o = {}) => { const lod = lodOf(f.F, turnA, turnB, o.level ?? .015); f.F.solve(t1, t2, o.m ?? 1); for (const q of f.group.L) { const U = q.userData.U; U.uT.value = t * .9; U.uGain.value = o.gain ?? 1; U.uFade.value = o.fade ?? 1; U.uLev.value = o.level ?? .015; U.uLod.value = lod; U.uW.value = o.w ?? .0042; U.uK.value.set(...(o.k ?? [.30, .55, 1, .45])); U.uR.value.set(.50, .62, .80, f.F.meta.o0); } };
  const mixBg = (F, t1, t2) => {};
  /** the steel pieces take the colour of the flux that goes through them */
  const lightPieces = (F, k = 1) => { const P = made.pieces.p; for (let i = 0; i < 26; i++) { const f = F.flux(i) / .105, a = Math.min(1.2, Math.abs(f)), e = a * a * k, w = 1 - .94 * Math.min(1, a * k * 1.7); if (f > 0) P.fx(i, .85 * e, .018 * e, .022 * e, w); else P.fx(i, .010 * e, .12 * e, .62 * e, w); } };

  let S_ = 'hero', C_ = { d: 5, v: 5 }; const ALL = [...new Set(Object.values(SETS).join(' ').split(' '))];
  // ================================================================== one frame
  async function update(t, { frameT = t } = {}) {
    const s = (S_ = shotAt(frameT)), a = st(s), b = en(s), list = SETS[s].split(' '); for (const k of list) await need(k); for (const k of ALL) if (items[k]) items[k].visible = list.includes(k);
    const c = place(cam(s, t)); C_ = c; let shake = 0; if (s === 'slip') for (const x of K.slips) shake += decay(t, x, 12) * .007 * Math.sin((t - x) * 70); if (s === 'over') shake += decay(t, K.clamp, 8) * .020 * Math.sin((t - K.clamp) * 62) + K.coax.reduce((q, x) => q + decay(t, x, 11) * .006 * Math.sin((t - x) * 66), 0); if (s === 'slipin') for (const x of K.coax) shake += decay(t, x, 11) * .003 * Math.sin((t - x) * 66); if (s === 'wear') shake += .0035 * sm(t, a, b) * Math.sin(t * 61) * Math.sin(t * 7.3);
    camera.fov = c.fov; camera.position.copy(c.pos); camera.up.set(Math.sin(c.roll), Math.cos(c.roll), 0); camera.lookAt(c.tgt); if (shake) { camera.position.y += shake; camera.rotateZ(shake * .5); } camera.near = Math.max(.03, c.d * .10); camera.far = 130; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    studio.floor.position.y = isPair(s) ? FLP : s === 'strong' ? -1.84 : FLC;
    // ---- light: the key from the upper left; its shadow box hugs what the camera looks at
    const half = Math.min(3.3, Math.max(.75, c.v * .60)), Kc = sun.shadow.camera, sc = V3(c.tgt.x, c.tgt.y, 0); if (Math.abs(Kc.right - half) > .02) { Kc.left = Kc.bottom = -half; Kc.right = Kc.top = half; Kc.near = 1; Kc.far = 26; Kc.updateProjectionMatrix(); } sun.shadow.normalBias = half * .0024; sun.shadow.bias = -.0004; sun.target.position.copy(sc); sun.position.copy(sc).add(V3(-.62, .66, .74).normalize().multiplyScalar(13)); rim.target.position.copy(sc); rim.position.copy(sc).add(V3(.85, .42, -.62).multiplyScalar(8));
    if (made.arrows) made.arrows.begin(); if (made.flakes) made.flakes.begin(); if (made.drops) made.drops.begin(); if (made.str) made.str.begin();
    const lo = clk(K.lo, t, s), up = clk(K.up, t, s), inn = clk(K.inn, t, s), out = clk(K.out, t, s);
    for (const k of ['lo', 'up', 'inwheel', 'rotor', 'lock', 'ringC', 'ringG']) if (made[k] && list.includes(k)) { made[k].mag.calm(); made[k].group.position.set(0, k === 'lo' ? -PC : k === 'up' ? PC : 0, 0); made[k].group.rotation.set(0, 0, 0); }
    for (const k of ['pieces']) if (made[k] && list.includes(k)) { made[k].p.calm(); made[k].p.home(); made[k].group.position.set(0, 0, 0); made[k].group.rotation.set(0, 0, 0); made[k].cage.visible = true; }
    if (made.ringG) made.ringG.group.scale.setScalar(1);
    overlay(frameT, s);

    { const [k1, k2] = PAIR_SHOTS.includes(s) ? [K.lo, K.up] : [K.inn, K.out], h = 1 / 120, ride = s === 'same' ? 1 - sm(t, A.locked - .85, A.locked + .30) : 1; turnA = (clk(k1, frameT + h, s) - clk(k1, frameT - h, s)) * ride; turnB = (clk(k2, frameT + h, s) - clk(k2, frameT - h, s)) * ride; }
    // ---- the pair
    if (s === 'hero' || s === 'last') { const u = s === 'last' ? t - D : t; setPair(lo, up); pairField(lo, up, u, { level: .0315, w: .0062, gain: 1.3 }); const slide = (x) => 2.5 * (1 - sm(x, -.40, .98)), v0 = (slide(.01) - slide(-.01)) / .02;   // before the loop point the paper comes in from off the picture at the speed it has there
      items.card.position.set(u < 0 ? slide(0) + v0 * u : slide(u) + 2.7 * sm(u, 1.42, 2.25), .002, .10); items.card.visible = u > -1.5; }
    if (s === 'gap') { setPair(lo, up); pairField(lo, up, t, { level: .0165, w: .0024, gain: 1.15, k: [.08, .30, 1, 0] , deep: false }); }
    if (s === 'poles') { // a red pole meets a blue one; then the upper wheel turns by one magnet and red meets red
      const q = sm(t, A.matching - .16, A.poles2 ?? A.matching + .42), w = q * PI / 8, pl = sm(t, A.pull1 - .10, A.pull1 + .18) * (1 - sm(t, A.matching - .3, A.matching)), ps = sm(t, A.push2 - .12, A.push2 + .14), jit = .0016 * ps * Math.sin(t * 74), c2 = PC - .010 * pl + .012 * ps + jit; setPair(0, w, c2); pairField(0, w, t, { level: .0125, w: .0040, gain: 1.05, k: [.2, .5, 1, 0] , deep: false });
      const L = made.arrows, y = .60, bob = .025 * Math.sin(t * 9), k = pl, z = .27; for (const sx of [-1, 1]) for (const sy of [-1, 1]) { if (k > .01) L.put(sx * .272, sy * (.335 - bob * .7), z, -sy * PI / 2, .18 * k, .135 * k, 1, 1, 1); if (ps > .01) L.put(sx * .272, sy * (.125 + bob * .7), z, sy * PI / 2, .18 * ps, .135 * ps, .62, .004, .012); if (ps > .01) L.put(sx * .272, sy * (.113 + bob * .7), z - .012, sy * PI / 2, .207 * ps, .162 * ps, .9, .9, .9); } }
    if (s === 'drag') { setPair(lo, up); pairField(lo, up, t, { level: .0345, w: .0062, gain: 1.25 }); }
    if (s === 'weak' || s === 'slip') { setPair(lo, up); const q = s === 'weak' ? sm(t, A.few - .10, A.few + .45) : 1, far = 1 - .80 * q; for (const [k, an, sg] of [['lo', lo + PI / 2, 1], ['up', up + PI / 2 + PI / 8, 1]]) for (let i = 0; i < 16; i++) { const th = an + i * PI / 8, w = Math.exp(-(((Math.atan2(Math.sin(th - PI / 2), Math.cos(th - PI / 2))) / .36) ** 2)), g = q * w * .32, red = i % 2 === 0; const j = k === 'up' ? (16 - i) % 16 : i; made[k].mag.fx(j, red ? g : 0, g * (red ? .06 : .26), g * (red ? .05 : .74), mix(far, 1.10, w)); }
      const J = s === 'slip' ? .55 + .45 * Math.cos(8 * (lo - up)) : 1; pairField(lo, up, t, { level: s === 'weak' ? .0215 : .0430, w: .0066, gain: 1.2 * J, cut: [0, 0, mix(9, 1.05, q), .55], k: [.25, .5, 1, 0] }); }

    // ---- teeth
    if (['teeth', 'heat', 'wear'].includes(s)) { const L = made.tl, U = made.tu; L.body.visible = U.body.visible = L.ring.visible = U.ring.visible = true; const wear = s === 'wear' ? sm(t, a - .1, A.away_e) : 0; let q = lo; if (s === 'wear') q = lo + .010 * wear * Math.sin(t * 47) * Math.sin(t * 5.1); const loose = wear * .035;
      L.group.position.set(0, -1, 0); U.group.position.set(0, 1, 0); L.group.rotation.z = q + PI / 2; U.group.rotation.z = -(q + PI / 2 + PI / 20 - loose * (.6 + .4 * Math.sin(t * 33)) - .012); L.ring.position.z = U.ring.position.z = 0;
      const heat = s === 'heat' ? sm(t, a + .25, A.heat + .30) * (1 - .93 * sm(t, A.oil - .02, A.oil + .55)) : s === 'wear' ? .20 * (1 - wear * .5) : .10 * sm(t, a + .9, b), H = contacts(q); for (const W of [L, U]) { W.U.uHot.value.forEach((v, i) => { const h = H[i]; h ? v.set(h[0], h[1], 0, heat * 1.35 * (1 - .5 * Math.abs(h[2]) / .235) * Math.min(1, (.235 - Math.abs(h[2])) / .045)) : v.set(9, 9, 0, 0); }); W.U.uTrail.value = heat; W.U.uWear.value = wear; W.U.uOil.value = s === 'heat' ? sm(t, A.oil - .02, A.oil + .5) : s === 'wear' ? 1 - .6 * wear : 0; }
      if (s === 'heat') { const on = A.oil - .30, emit = (te) => (te < on ? null : [.50, .40, .47, -2.10 + .05 * Math.sin(te * 13), -1.12, -1.08, .0135 * Math.min(1, (te - on) * 12)]); made.str.stream({ emit, t, life: .30, rings: 48, floor: -1, seed: 1, grav: 5, neck: .16 }); const e2 = (te, j) => (te < on + .22 ? null : [-.025 + .03 * hsh(j, 2), -.03 + .02 * hsh(j, 4), .215, -.34 + .56 * hsh(j, 7), -.10 + .40 * hsh(j, 3), .06 + .22 * hsh(j, 5)]); spray(made.drops, { emit: e2, t, rate: 85, life: .95, floor: -1, spread: .35, size: .0062, grav: .62, seed: 3, k: 1 / 400 }); const e3 = (te, j) => (te < on + .24 ? null : [-.034 + .05 * hsh(j, 2), -.050 + .04 * hsh(j, 4), .212, -.05 + .10 * hsh(j, 7), -.10 + .08 * hsh(j, 3), .02]); spray(made.drops, { emit: e3, t, rate: 60, life: .5, floor: -1, spread: .2, size: .0115, grav: .3, seed: 9, k: 1 / 900 }); }
      if (s === 'wear') for (let i = 0; i < 620; i++) { const per = .85, h = (k) => hsh(i + 91 * Math.floor(t / per + hsh(i, 1)), k), q2 = ((t / per + hsh(i, 1)) % 1) * per; if (t - q2 < a - .3 || h(9) > .25 + .75 * wear) continue; const x0 = -.10 + .22 * (h(2) - .4), y0 = .06 * (h(3) - .5), vx = -.55 * h(4) + .12, vy = .25 * h(5), z0 = -.19 + .42 * h(6); const y = y0 + vy * q2 - 1.9 * q2 * q2; made.flakes.add(x0 + vx * q2, y, z0 + .28 * h(7) * q2, .0022 + .0042 * h(8) ** 2, t * (6 + 9 * h(2)) + i, .62, .60, .58); } }
    if (s === 'swap') { const u = t - a, gone = (k) => { const q = lin(u, .08 + k * .10, .92 + k * .10); return q * q * (2.1 - 1.1 * q); }, c2 = mix(1.0, PC, sm(u, .55, 1.1)); for (const [k, sg, i] of [['tl', -1, 0], ['tu', 1, 1]]) { const g = gone(i), W = made[k]; W.body.visible = false; W.ring.visible = g < .999; W.group.position.set(0, sg, 0); W.group.rotation.z = sg < 0 ? PI / 2 : -(PI / 2 + PI / 20); W.ring.position.set(0, 0, 0); W.ring.position.z = 1.15 * sm(g, 0, .55) + .5 * g; W.ring.position.applyAxisAngle(V3(0, 0, 1), 0); W.group.position.y = sg * (1 + 4.6 * Math.pow(Math.max(0, g - .30) / .70, 1.9)); W.U.uWear.value = 1; W.U.uOil.value = 0; W.U.uTrail.value = 0; W.U.uHot.value.forEach((v) => v.set(9, 9, 0, 0)); }
      setPair(0, 0, c2); for (const [k, off] of [['lo', 0], ['up', .05]]) for (let i = 0; i < 16; i++) { const o = k === 'lo' ? i : (16 - i) % 16, q = lin(u, .62 + off + o * .062, .62 + off + o * .062 + .34), e = snap(q); made[k].mag.set(i, { dr: 1.5 * (1 - e), z: .5 * (1 - e), s: q > 0 ? .2 + .8 * Math.min(1, q * 2.2) : 1e-4 }); if (q >= .72) { const f = .55 * Math.exp(-(q - .72) * 9) * (q < 1 ? 1 : 0); made[k].mag.fx(i, f, f, f, 1); } } }
    else for (const k of ['lo', 'up']) if (made[k] && list.includes(k)) made[k].mag.home();

    // ---- one inside the other
    if (['inside', 'every', 'same', 'speed'].includes(s)) { const W = made.inwheel, R = made.lock; W.mag.home(); R.mag.home(); if (s === 'inside') { const q = lin(t, a + .12, A.insidew + .42), e = 1 - Math.pow(1 - q, 2.4); W.group.position.set(0, 0, 2.9 * (1 - e) + .0); W.group.rotation.z = PI / 2 - .9 * (1 - e); R.group.rotation.z = PI / 2 + .02 * Math.sin((t - A.insidew) * 40) * decay(t, A.insidew + .40, 9); }
      else { W.group.rotation.z = inn + PI / 2; R.group.rotation.z = out + PI / 2; const f = s === 'every' ? sm(t, a, a + .3) : 1; polar(made.fLock, inn + PI / 2, out + PI / 2, t, { level: { every: .0160, same: .0118, speed: .0400 }[s], w: { every: .0046, same: .0044, speed: .0060 }[s], fade: f, gain: s === 'every' ? 1.1 : .85, k: [.10, .40, 1, .28] }); if (s === 'every') { const g = sm(t, A.every - .05, A.every + .30) * .20 * (.75 + .25 * Math.sin(t * 8)); for (let i = 0; i < 16; i++) { W.mag.fx(i, i % 2 ? 0 : g, (i % 2 ? .26 : .04) * g, i % 2 ? .74 * g : 0, 1); R.mag.fx(i, i % 2 ? g : 0, (i % 2 ? .04 : .26) * g, i % 2 ? 0 : .74 * g, 1); } } }
      if (made.marks && list.includes('marks')) { made.marks.small.visible = true; made.marks.big.visible = false; items.marks.position.z = .258; made.marks.a.rotation.z = inn + PI / 2 + lineOff(); made.marks.b.rotation.z = out + PI / 2 + lineOff(); } }

    // ---- big inside, small outside
    if (s === 'big') { made.rotor.group.rotation.z = inn + PI / 2; for (let i = 0; i < 8; i++) { const t0 = A.fewbig - .22 + i * .13, q = lin(t, t0, t0 + .36), e = snap(q); made.rotor.mag.set(i, { dr: 1.3 * (1 - e), z: .8 * (1 - e), s: q > 0 ? .3 + .7 * Math.min(1, q * 2) : 1e-4 }); if (q >= .72 && q < 1) { const f = .5 * Math.exp(-(q - .72) * 9); made.rotor.mag.fx(i, f, f, f, 1); } } } else if (made.rotor && list.includes('rotor')) made.rotor.mag.home();
    if (s === 'small') { made.rotor.group.rotation.z = inn + st('small') * 0 + PI / 2 + clk(K.inn, en('big') - .001, 'big'); made.ringC.group.rotation.z = PI / 2; for (let i = 0; i < 44; i++) { const t0 = a + .12 + i * .022, q = lin(t, t0, t0 + .26), e = snap(q); made.ringC.mag.set(i, { z: 1.1 * (1 - e), s: q > 0 ? 1 : 1e-4 }); if (q >= .72 && q < 1) { const f = .5 * Math.exp(-(q - .72) * 9); made.ringC.mag.fx(i, f, f, f, 1); } } } else if (made.ringC && list.includes('ringC')) made.ringC.mag.home();
    if (s === 'fight' || s === 'sits') { const t1 = inn + PI / 2, t2 = PI / 2; made.rotor.group.rotation.z = t1; made.ringC.group.rotation.z = t2; polar(made.fCancel, t1, t2, t, s === 'fight' ? { level: .0135, w: .0036, gain: 1.05, k: [.25, .5, 1, .4] } : { level: .0350, w: .0058, gain: 1.05, k: [.14, .42, 1, .28] });
      if (s === 'fight') arrows(made.fCancel.F, t2, .892, sm(t, A.pushes - .30, A.pushes + .15), t); else { items.marks.position.z = .258; made.marks.small.visible = true; made.marks.big.visible = false; made.marks.a.rotation.z = t1; made.marks.b.rotation.z = t2; } }

    // ---- the ring of steel
    if (s === 'ring') { const R = made.rotor, P = made.pieces, O = made.ringG, tilt = -.98, ax = V3(0, Math.sin(-tilt), Math.cos(tilt)), spin = t - a; for (const [q, z, w] of [[R, 1.42, .9], [P, .02, 0], [O, -1.40, -.9 * 4 / 22]]) { q.group.position.copy(ax).multiplyScalar(z); q.group.rotation.set(tilt, 0, 0); q.group.rotateZ(PI / 2 + w * spin); } P.cage.visible = true;
      for (let i = 0; i < 26; i++) { const t0 = A.trick - .16 + i * .036, q = lin(t, t0, t0 + .55), e = 1 - Math.pow(1 - q, 3); P.p.set(i, { a: i * TAU / 26 + 1.5 * (1 - e), dr: 2.4 * (1 - e), z: .9 * (1 - e) * Math.sin(i * 2.1), s: q > 0 ? 1 : 1e-4 }); const glint = (t1, up, k) => sm(t, t1 - up, t1) * Math.exp(-Math.max(0, t - t1) * k), f = .24 * glint(t0 + .57, .07, 6) + .13 * glint(A.nevermoves + .18, .20, 2.6); P.p.fx(i, f, f, f, 1); } }
    if (['flow', 'help', 'hop', 'nudge', 'ratio', 'over', 'slipin'].includes(s)) { const F = made.fGear.F, load = s === 'help' ? .052 : 0, t1 = inn + PI / 2, t2 = out + PI / 2 * 0 + { flow: 0, help: load, hop: 0, nudge: 0, ratio: 0, over: 0, slipin: 0 }[s] - PI / 2 * 4 / 22; made.rotor.group.rotation.z = t1; made.ringG.group.rotation.z = t2; let mm = 1;
      if (s === 'flow') { const P = made.pieces; mm = sm(t, A.because2 + .22, A.carries + .10); P.cage.visible = true; for (let i = 0; i < 26; i++) { const k = ((i * TAU / 26 - PI / 2 + PI * 3) % TAU) - PI, t0 = a + .02 + .045 * Math.abs(k / (TAU / 26)), q = lin(t, t0, t0 + .62); P.p.set(i, { z: 1.25 * (1 - snap(q)) }); } }
      const o = { flow: { level: .0130, w: .0036, gain: 1.1, k: [.25, .5, 1, .4] }, help: { level: .0130, w: .0034, gain: .9, k: [.2, .4, .9, .3] }, hop: { level: .0140, w: .0036, gain: 1.0, k: [.2, .45, 1, .35] }, nudge: { level: .0110, w: .0026, gain: 1.0, k: [.2, .4, 1, .35] }, ratio: { level: .0160, w: .0042, gain: .75, k: [.12, .4, 1, .25] }, over: { level: .0320, w: .0056, gain: 1.05, k: [.12, .4, 1, .28] }, slipin: { level: .0160, w: .0038, gain: 1.05, k: [.2, .45, 1, .35] } }[s];
      polar(made.fGear, t1, t2, t, { ...o, m: mm }); lightPieces(F, { flow: .55 * mm, help: .45, hop: .9, nudge: .8, ratio: .55, over: .6, slipin: .8 }[s]);
      if (s === 'help') { arrows(F, t2, 1.049, sm(t, A.sopull + .15, A.sopull + .6), t, true); }
      if (s === 'ratio' || s === 'over') { items.marks.position.z = .258; made.marks.small.visible = false; made.marks.big.visible = true; made.marks.a.rotation.z = t1; made.marks.b.rotation.z = t2 + (PI / 2 + PI / 2 * 4 / 22) - (s === 'over' ? overOff() : 0); }
      if (s === 'over') { const q = t < K.clamp ? 1 - Math.pow(lin(t, a - .1, K.clamp), 3.2) : -.012 * decay(t, K.clamp, 14) * Math.cos((t - K.clamp) * 70); made.jaws.R.position.x = .95 * q; made.jaws.L.position.x = -.95 * q; } }

    // ---- the whole machine, opened while it runs
    if (s === 'strong') { const t1 = inn + .4, t2 = -t1 * 4 / 22; made.rotor.group.rotation.z = t1; made.ringG.group.rotation.z = t2; made.ends.gi.rotation.z = t1; made.ends.go.rotation.z = t2; const q = sm(t, a - .10, a + 1.05); made.house.open(.42 - 1.02 * q, .42 + 1.12 * q); }
    if (made.arrows) made.arrows.commit(); if (made.flakes) made.flakes.commit(); if (made.drops) made.drops.commit(); if (made.str) made.str.commit(); scene.updateMatrixWorld(true);
  }
  /** the push on every small magnet near the top, as computed: white the way that helps, red the way that fights */
  function arrows(F, t2, r, k, t, pick = false) { const L = made.arrows; for (let i = 0; i < 44; i++) { const th = t2 + i * TAU / 44, d = Math.atan2(Math.sin(th - PI / 2), Math.cos(th - PI / 2)); if (Math.abs(d) > .62) continue; const f = F.push(i, t2), l = Math.sign(-f) * Math.sqrt(Math.abs(f) / .038) * .135 * k; if (Math.abs(l) < .018) continue; const good = f < 0, x = Math.cos(th) * r, y = Math.sin(th) * r, an = good ? th - PI / 2 : th + PI / 2, q = Math.abs(l), z = Math.min(1, (q - .018) / .030), w = .085 * Math.min(1, .5 + q * 5) * k * z; L.put(x - Math.cos(an) * q * .5, y - Math.sin(an) * q * .5, .268, an, q, w, ...(good ? [1, 1, 1] : [.62, .004, .012])); if (!good) { const q2 = q + .030 * z, w2 = w + .030 * z; L.put(x - Math.cos(an) * q2 * .5, y - Math.sin(an) * q2 * .5, .258, an, q2, w2, .9, .9, .9); } if (pick) { const e = .28 * k * (good ? Math.min(1, Math.abs(f) / .02) : 0); made.ringG.mag.fx(i, i % 2 ? e : e * .05, e * .06, i % 2 ? e * .05 : e, good ? 1 : 1 - .55 * k); } } }

  // ================================================================== type on screen
  const el = (h, c) => ov.el(h, 't ' + c), X = {
    touch: el('THEY NEVER<br>TOUCH', 'plq'), air: el('NOTHING<br>BUT AIR', 'plq'), p1: el('PROBLEM 1', 'tag'), q1: el('TOOTH AGAINST<br>TOOTH', 'plq psm'), heat: el('IT GETS HOT', 'plq'), oil: el('IT NEEDS OIL', 'plq'), wear: el('IT GRINDS<br>ITSELF AWAY', 'plq'), exag: el('HEAT EXAGGERATED', 'tag'), lapse: el('TIME-LAPSE', 'tag'),
    swap: el('SWAP TEETH<br>FOR MAGNETS', 'plq psm'), pull: el('OPPOSITE<br>POLES PULL', 'plq'), push: el('MATCHING<br>POLES PUSH', 'plq'), drag: el('NO CONTACT', 'plq'), p2: el('PROBLEM 2', 'tag'), q2: el('ONLY A FEW<br>MAGNETS PULL', 'plq psm'), weak: el('THE GRIP<br>IS WEAK', 'plq'),
    ins: el('ONE INSIDE<br>THE OTHER', 'plq'), every: el('NOW EVERY<br>MAGNET PULLS', 'plq psm'), p3: el('PROBLEM 3', 'tag'), q3: el('THEY’RE LOCKED<br>TOGETHER', 'plq psm'), same: el('1 TURN IN,<br>1 TURN OUT', 'plq'),
    big: el('8 BIG<br>INSIDE', 'plq'), small: el('44 SMALL<br>OUTSIDE', 'plq'), eq: el('PUSH = PULL', 'plq'), p4: el('PROBLEM 4', 'tag'), q4: el('THE FORCES<br>CANCEL', 'plq'), still: el('OUTER RING: NOT MOVING', 'tag'),
    ring: el('26 PIECES<br>OF STEEL', 'plq'), never: el('THEY<br>NEVER MOVE', 'plq'), guide: el('STEEL GUIDES<br>THE FIELD', 'plq psm'), help: el('THE HELPERS<br>GET THE PULL', 'plq psm'), slow: el('SLOW MOTION', 'tag'), hop: el('THE PULL HOPS', 'plq psm'), nudge: el('...AND NUDGES<br>THE RING', 'plq psm'),
    nin: el('INSIDE<b>0</b>', 'crm cnt'), nout: el('OUTSIDE<b>0</b>', 'wht cnt'), strong: el('SLOW<br>AND STRONG', 'plq'), over: el('OVERLOAD!', 'plq'), snap: el('NO TOOTH<br>TO SNAP', 'plq'), slips: el('IT JUST SLIPS', 'plq'), catch: el('...AND CATCHES<br>HOLD AGAIN', 'plq psm') };
  function overlay(t, s) {
    for (const e of Object.values(X)) e.style.opacity = 0;
    const show = (e, a, b, y = 390, x = 540, f = .12) => { const o = fadeWin(t, a, b, f); if (o > .003) ov.place(e, x, y, { anchor: 'c', opacity: o, dy: 16 * (1 - ramp(t, a, a + .24, ease.out)) }); }, E_ = (n) => en(n) - .02, S0 = (n) => st(n) + .03, prob = (n, e, a, b, y = 400) => { show(X['p' + n], a, b, y - (e.offsetHeight / 2 + 34)); show(e, a, b, y); };
    show(X.touch, A.gears2 - .12, E_('hero')); show(X.air, A.nothing - .10, E_('gap')); prob(1, X.q1, A.push1 - .10, E_('teeth')); show(X.heat, A.heat - .16, A.oil - .20); show(X.exag, A.heat - .16, A.oil - .10, 1590); show(X.oil, A.oil - .14, E_('heat')); show(X.wear, A.grinds - .20, E_('wear')); show(X.lapse, S0('wear'), E_('wear'), 1590);
    show(X.swap, A.swapit - .06, E_('swap')); show(X.pull, A.opposite - .06, A.matching - .20); show(X.push, A.matching + .02, E_('poles')); show(X.drag, A.without - .14, E_('drag')); prob(2, X.q2, A.few - .14, E_('weak')); show(X.weak, S0('slip'), E_('slip'));
    show(X.ins, A.insidew - .22, E_('inside')); show(X.every, A.every - .10, E_('every')); prob(3, X.q3, A.locked - .16, E_('same')); show(X.same, A.andgear + .18, E_('speed'));
    show(X.big, A.fewbig - .06, E_('big')); show(X.small, A.small1 - .12, E_('small')); show(X.eq, A.pushes - .12, E_('fight')); prob(4, X.q4, A.cancelw - .16, E_('sits')); show(X.still, A.sits - .25, E_('sits'), 1590);
    show(X.ring, A.ringof - .06, A.nevermoves - .22); show(X.never, A.nevermoves - .10, E_('ring')); show(X.guide, A.carries - .10, E_('flow')); show(X.help, A.help - .30, E_('help')); show(X.slow, S0('hop'), E_('nudge'), 1590); show(X.hop, A.hops - .10, E_('hop')); show(X.nudge, A.nudges - .14, E_('nudge'));
    if (s === 'ratio') { const n = clk(K.inn, t, s) / TAU, o = -clk(K.out, t, s) / TAU; X.nin.querySelector('b').textContent = n > 5.46 ? '5½' : String(Math.floor(n)); X.nout.querySelector('b').textContent = o > .985 ? '1' : '0'; const hold = en('ratio') + .2 /* up to the cut itself */; show(X.nin, S0('ratio'), hold, 365, 290); show(X.nout, S0('ratio'), hold, 365, 790); }
    show(X.strong, S0('strong'), E_('strong')); show(X.over, K.clamp - .10, A.notooth + .12); show(X.snap, A.notooth + .22, E_('over')); show(X.slips, A.slipw - .55, A.catch - .10); show(X.catch, A.catch + .02, E_('slipin'));
  }

  // ================================================================== lens and shutter
  const EXPO = { gap: .84, heat: .86, wear: .90, poles: .90, nudge: .92 };
  const DOF = { hero: 7, last: 7, gap: 9, teeth: 9, heat: 15, wear: 13, swap: 6, poles: 8, drag: 7, weak: 5, slip: 8, inside: 7, every: 6, same: 5, speed: 5, big: 7, small: 5, fight: 10, sits: 5, ring: 6, flow: 11, help: 9, hop: 9, nudge: 12, ratio: 4, strong: 6, over: 5, slipin: 9 };
  const look = (t) => { const c = C_, mac = c.v < 2; return { bloom: .16, bloomThreshold: 1.0, exposure: EXPO[S_] ?? .98, vignette: .30, dof: { focus: Math.max(.2, c.d - (mac ? .06 : .25)), range: c.d * (mac ? .30 : .55), max: DOF[S_] * SS / 1.25 }, ao: QS.has('noao') ? undefined : { radius: Math.min(.22, .045 + c.v * .035), strength: 1.15, bias: .06 } }; };
  const FASTER = { heat: 5, sits: 6, strong: 6, over: 6, wear: 5, swap: 5, slip: 9, last: 4, hero: 4, slipin: 5, inside: 5, big: 4, small: 4, teeth: 4 };
  window.dbg = { made, items, cam: (t) => cam(shotAt(t), t), scene, camera, V3 };
  return { scene, camera, update, look, blurSamples: QS.get('samples') || QS.get('mb') ? () => 1 : (t) => { const s = shotAt(t); if (s === 'ratio') { const w = Math.abs(clk(K.inn, t + .008, s) - clk(K.inn, t - .008, s)) / .016; return Math.min(14, 3 + Math.round(w * .62)); } return FASTER[s] || 3; }, post: { ss: SS, msaa: 0, samples: 3, shutter: .5, jitter: true, shadowOnce: true, dofTaps: 26, grain: .022, vignette: .30, bloom: .2, bg: 0x0c0e10 } };
}

// scenes/3d/Valve.js -- Tesla's valve, built one problem at a time: the flap that wears out, the empty pipe, the walls, one
// loop, eleven loops, the leak, and the shake that becomes a pump. One hall, one bench; every shot is a camera, a set of parts
// and the recorded water of that moment. Up is the easy way; crimson is water that a loop has turned back.
import * as THREE from 'three';
import { ease, ramp } from '/scenes/web/runtime.js';
import { loadPlan, FlowSeq, buildValve, U, YM, setSteelEnv } from './lib/valve.js';
import { buildEnv, buildHall, buildBench, grainTex, cast, BENCH } from './lib/studio.js';
import { buildMats, buildStand, buildFeed, buildSpout, buildNozzle, buildJar, buildGauge, buildShaker, buildMill, buildChips, buildFlap, mesh, turned2, SPOUT, SHELF } from './lib/parts.js';
import { buildPatent, buildPhone, SHEET } from './lib/sets.js';
import { buildDrops } from './lib/drops.js';
import { buildStreams, spray, hsh } from './lib/streams.js';

const Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const cl = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, u) => a + (b - a) * u, sm = (t, a, b) => { const u = cl((t - a) / (b - a)); return u * u * (3 - 2 * u); }, lin = (t, a, b) => cl((t - a) / (b - a));
const fadeWin = (t, a, b, f = .12) => Math.min(sm(t, a, a + f), 1 - sm(t, b - f, b)), decay = (t, t0, k) => (t < t0 ? 0 : Math.exp(-(t - t0) * k));

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, SL = data.slams; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }, shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };
  const at = (arr, t) => { const f = Math.min(arr.length - 1.001, Math.max(0, t * 60)), i = Math.floor(f); return arr[i] + (arr[i + 1] - arr[i]) * (f - i); }, PH = (t) => at(data.phase, t), flapA = (t) => at(data.flap, t);

  // ================================================================== the room and the light
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1080 / 1920, .05, 120); scene.background = new THREE.Color('#0e1316');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const G = grainTex(), { env, steel } = buildEnv(renderer); setSteelEnv(steel); scene.environment = env; const hall = buildHall(G); scene.add(hall, buildBench(G));
  const sunD = V3(-.62, .62, .70).normalize(), sun = new THREE.DirectionalLight('#fff4e6', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); scene.add(sun, sun.target);
  const m = buildMats(G, { steel: cast({ color: '#b9bec2', metalness: 1, roughness: .36 }, { tex: G, k: .18, bump: .05, rough: .18 }), dark: cast({ color: '#262d32', metalness: .35, roughness: .42 }, { tex: G, k: .22, bump: .05, rough: .12 }), bolt: new THREE.MeshStandardMaterial({ color: '#c9b083', metalness: 1, roughness: .28 }), glass: new THREE.MeshStandardMaterial({ color: '#000', roughness: .06, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }) });
  const plan = await loadPlan(), items = {}, put = (k, g, x = 0, y = 0, z = 0) => { g.position.set(x, y, z); items[k] = g; scene.add(g); return g; };
  const mkValve = (mode) => { const v = buildValve({ plan, G, mats: m, mode }); v.face.userData.sun = sunD; v.group.position.y = -YM * U; return v; };

  // ================================================================== the parts, built when a shot first needs them
  const made = {}, need = async (k) => { if (made[k]) return made[k]; let r; switch (k) {
    case 'v1': case 'v2': r = mkValve('valve'); break; case 'pipe': r = mkValve('pipe'); break;
    case 'fins': { r = mkValve('fins'); const n = 24 / 1.5, rods = [[], []]; for (let i = 0; i < n; i++) { const s = i % 2 ? -1 : 1, y = 10.5 + (i + .5) * 1.5; if (y < 9 || y > 36) continue; rods[i % 2].push([s, y]); } r.rods = rods.map((L, j) => { const o = new THREE.Group(); for (const [s, y] of L) { const q = new THREE.Group(); q.add(mesh(new THREE.CylinderGeometry(.17, .17, 3.0, 20).rotateZ(Math.PI / 2).translate(s * 5.6, 0, 0), m.chrome), mesh(turned2([[0, 0], [.52, 0], [.60, .08], [.60, .62], [.52, .70], [0, .70]]).rotateZ(-s * Math.PI / 2).translate(s * 7.0, 0, 0), m.enamel)); q.position.set(0, y, -.55); o.add(q); } r.group.add(o); return o; }); break; }
    case 'flap': r = await buildFlap(G, m); r.face.userData.sun = sunD; r.group.position.set(0, -.33, 0); break;
    case 'stand': r = { group: buildStand(m, 1) }; break; case 'stand2': r = { group: buildStand(m) }; break; case 'feed': r = { group: buildFeed(m, 1) }; break; case 'spout': r = { group: buildSpout(m, 1) }; break; case 'nozzle': r = { group: buildNozzle(m) }; break;
    case 'jar': r = buildJar(m); r.group.position.set(SPOUT[0], SHELF, 0); break; case 'jar2': r = buildJar(m, { r: .42, h: 1.35 }); r.group.position.set(0, BENCH, 0); break;
    case 'g1': case 'g2': r = buildGauge(m, renderer); r.group.scale.setScalar(.94); break; case 'shaker': r = buildShaker(m); break;
    case 'mill': r = buildMill(m); r.group.scale.setScalar(U); break; case 'chips': { r = buildChips(); r.group = new THREE.Group(); r.group.scale.setScalar(U); r.group.position.y = -YM * U; r.group.add(r.mesh); break; }
    case 'patent': r = buildPatent({ plan, G, m }); r.group.position.set(7, BENCH + .035, -.7); break; case 'phone': r = buildPhone({ plan, G, m }); r.face.userData.sun = sunD; r.group.scale.setScalar(.5); r.group.position.set(-7, BENCH + 1.97, .4); r.group.rotation.x = -.10; break;
    default: throw new Error('no part ' + k); } made[k] = r; items[k] = r.group; scene.add(r.group); return r; };
  const drops = buildDrops(7000, { sky: '#b9cbd8', low: '#1d2a33' }), str = buildStreams({ env }); scene.add(drops.mesh, str.mesh);
  const seqs = {}, water = async (n, t) => { const q = seqs[n] || (seqs[n] = new FlowSeq(n)); return q.seek(t); }; const seqB = {}, water2 = async (n, t) => { const q = seqB[n] || (seqB[n] = new FlowSeq(n)); return q.seek(t); };

  // ================================================================== what each shot shows
  const LY = (y) => (y - YM) * U, OFF = YM - 12, NV = 11;
  const SETS = { hero: 'v1 stand feed spout jar', loops: 'v1 stand', twin: 'v1 v2', flapin: 'flap', slam: 'flap', worn: 'flap', throw: 'flap', empty: 'pipe', fins: 'fins', both: 'fins', open: 'v1 mill chips', carve: 'v1 mill chips', past: 'v1', return: 'v1', shoot: 'v1', crash: 'v1', weak: 'v1', add: 'v1 mill chips stand', eleven: 'v1 mill chips stand', throwback: 'v1', leak: 'v1 nozzle jar2 stand2', twice: 'v1 v2 g1 g2', pulses: 'v1 shaker stand', pushpull: 'v1', pump: 'v1 shaker stand spout jar', patent: 'patent', phone: 'phone', last: 'v1 stand feed spout jar' };
  // loops that are cut one after another: [start, end, loop]
  const ADD = [[A.addone - .30, A.addone + .62, 6], [A.another2 - .22, A.another2 + .42, 4]], t9 = A.another2 + .46, tE = A.eleven + .10; [7, 3, 8, 2, 9, 1, 10, 0].forEach((l, i) => { const a = t9 + (tE - .34 - t9) * i / 7; ADD.push([a, a + .34, l]); });
  const L5 = plan.loops[5], arcAt = (l, s) => { const P = plan.loops[l]; let r = s; for (let i = 0; i + 1 < P.length; i++) { const L = Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); if (r <= L) return [mix(P[i][0], P[i + 1][0], r / L), mix(P[i][1], P[i + 1][1], r / L)]; r -= L; } return P[P.length - 1]; }, arcLen = (l) => { const P = plan.loops[l]; let s = 0; for (let i = 0; i + 1 < P.length; i++) s += Math.hypot(P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]); return s; };
  const mainAt = (y) => { const M = plan.main; for (let i = 0; i + 1 < M.length; i++) if (y >= M[i][1] && y <= M[i + 1][1]) return mix(M[i][0], M[i + 1][0], (y - M[i][1]) / (M[i + 1][1] - M[i][1])); return 0; };
  const OA = st('open') + .02, OB = en('open') - .06, cutY = (t) => mix(YM - 10.5, YM + 11.5, (() => { const u = lin(t, OA, OB); return u * (1.25 - .25 * u); })()), CA = st('carve') + .16, CB = A.intoside_e - .06, carveS = (t) => arcLen(5) * (() => { const u = lin(t, CA, CB); return u * u * (3 - 2 * u) * .5 + u * .5; })();

  // ================================================================== cameras: M(t, x, y, view height, azimuth, elevation, lens)
  const M = (t, x, y, v, az, el, f = 32, z = 0) => ({ t, x, y, v, az, el, f, z }), T0 = ['x', 'y', 'v', 'az', 'el', 'f', 'z'];
  const key = (t, K) => { if (t <= K[0].t) return K[0]; for (let i = 0; i + 1 < K.length; i++) if (t <= K[i + 1].t) { const a = K[i], b = K[i + 1], h = b.t - a.t, u = (t - a.t) / h, r = {}; for (const k of T0) { const L = k === 'v' ? Math.log : (q) => q, p0 = K[i - 1], p3 = K[i + 2], A0 = L(a[k]), B0 = L(b[k]), m0 = p0 ? (B0 - L(p0[k])) / (b.t - p0.t) * h : K.length > 2 ? 0 : 0, m1 = p3 ? (L(p3[k]) - A0) / (p3.t - a.t) * h : 0, uu = u * u, u3 = uu * u; let q = K.length === 2 ? A0 + (B0 - A0) * (u * .55 + .45 * uu * (3 - 2 * u)) : (2 * u3 - 3 * uu + 1) * A0 + (u3 - 2 * uu + u) * m0 + (3 * uu - 2 * u3) * B0 + (u3 - uu) * m1; r[k] = k === 'v' ? Math.exp(q) : q; } return r; } return K[K.length - 1]; };
  const heroCam = (u) => key(u, [M(-4.2, .34, .15, 7.6, -.60, .06), M(-2.2, .30, .45, 6.0, -.46, .05), M(0, .24, .95, 4.15, -.24, .03), M(1.7, .10, .80, 3.05, .04, .02), M(3.3, .0, .45, 2.35, .24, -.02)]);
  function cam(s, t) { const a = st(s), b = en(s); switch (s) {
    case 'hero': return heroCam(t); case 'last': return heroCam(t - D);
    case 'loops': return key(t, [M(a, .02, -.75, 1.25, -.62, -.42, 34), M(b, .0, .40, 1.05, -.40, -.30, 34)]);
    case 'twin': return key(t, [M(a, -.16, .35, 3.75, -.16, .02), M(A.race_e, -.05, .1, 3.95, -.04, .0), M(b, .10, -.1, 3.85, .14, -.02)]);
    case 'flapin': return key(t, [M(a, .0, .06, 2.45, .62, .14), M(A.aflap - .4, .0, .08, 1.95, .30, .10), M(b, .0, .06, 1.72, .22, .08)]);
    case 'slam': return key(t, [M(a, .02, .02, 1.25, -.30, .20), M(b, .04, .0, 1.08, -.18, .16)]);
    case 'worn': return key(t, [M(a, .10, -.02, .92, .34, .22), M(b, .13, -.10, .84, .20, .10)]);
    case 'throw': return key(t, [M(a, .0, .10, 1.55, .42, .14), M(b, .0, .02, 1.75, .30, .08)]);
    case 'empty': return key(t, [M(a, .0, .30, 1.35, -.48, -.16), M(A.backw - .2, .0, .05, 1.02, -.14, .0), M(b, .0, -.10, .94, .14, .10)]);
    case 'fins': return key(t, [M(a, .0, .1, 1.22, .46, .14), M(b, .0, -.05, .84, .20, .05)]);
    case 'both': return key(t, [M(a, .0, -.12, .86, -.36, -.14), M(b, .0, .10, .98, -.14, -.04)]);
    case 'open': return key(t, [M(a, -.04, -.55, 1.75, .74, .30, 34), M(b, .0, .52, 1.85, .60, .34, 34)]);
    case 'carve': return key(t, [M(a, -.18, -.02, 1.55, .72, .36, 34), M(b, -.20, -.14, 1.30, .46, .30, 34)]);
    case 'past': return key(t, [M(a, -.08, -.55, 1.75, -.40, -.18), M(b, -.08, .05, 1.55, -.10, .0)]);
    case 'return': return key(t, [M(a, -.08, .42, 1.55, .26, .14), M(b, -.12, .02, 1.30, .14, .08)]);
    case 'shoot': return key(t, [M(a, -.17, -.02, .92, .12, .06), M(b, -.21, -.20, .84, -.10, -.04)]);
    case 'crash': return key(t, [M(a, -.02, -.24, .74, -.20, -.08), M(b, .0, -.26, .92, -.04, -.02)]);
    case 'weak': return key(t, [M(a, -.06, -.12, 1.5, .10, .02), M(b, -.04, -.25, 2.1, .22, .06)]);
    case 'add': case 'eleven': return key(t, [M(st('add'), .06, .14, 1.75, .70, .28, 34), M(A.another2 + .1, .02, .0, 2.0, .58, .24, 34), M(st('eleven'), .0, .0, 4.9, .14, .05, 34), M(en('eleven'), .0, .0, 5.7, -.06, .0, 34)]);   // one take
    case 'throwback': return key(t, [M(a, .0, .75, 1.9, -.34, .10), M(b, .0, -.15, 1.7, -.10, .04)]);
    case 'leak': return key(t, [M(a, .0, -3.35, 3.2, .34, .08), M(b, .0, -3.65, 2.9, .20, .05)]);
    case 'twice': return key(t, [M(a, .0, -1.28, 3.95, -.14, .03), M(A.twice, .0, -1.36, 3.78, .02, .02), M(b, .0, -1.38, 3.68, .10, .02)]);
    case 'pulses': return key(t, [M(a, .0, -3.95, 3.3, -.46, .08), M(b, .0, -3.70, 3.0, -.22, .04)]);
    case 'pushpull': return key(t, [M(a, .0, -.10, 1.65, -.26, -.10), M(A.pull - .1, .0, .12, 1.5, -.04, .0), M(b, .0, -.12, 1.38, .16, .08)]);
    case 'pump': return key(t, [M(a, .06, -3.65, 3.1, -.30, .02), M(a + .45, .10, -3.0, 3.2, -.26, .02), M(b - .15, .50, 2.20, 3.0, -.06, .02), M(b + .05, .50, 2.35, 2.95, -.05, .02)]);
    case 'patent': return key(t, [M(a, 7.0, BENCH, 3.9, .0, 1.18, 36, -.85), M(A.y1920 + .4, 7.0, BENCH, 3.3, .10, 1.10, 36, -.75), M(b, 7.0, BENCH, 1.75, .24, .98, 36, -.55)]);
    case 'phone': return key(t, [M(a, -7.0, BENCH + 2.0, 5.6, .46, .10, 32, .4), M(A.phone, -7.05, BENCH + 2.05, 4.7, .10, .10, 32, .4), M(b, -7.50, BENCH + 1.80, 2.35, -.20, .04, 32, .4)]);
    } throw new Error('no camera for ' + s); }
  const place = (c, out) => { const d = c.v / 2 / Math.tan(c.f * Math.PI / 360); out.pos = V3(c.x + Math.sin(c.az) * Math.cos(c.el) * d, c.y + Math.sin(c.el) * d, c.z + Math.cos(c.az) * Math.cos(c.el) * d); out.tgt = V3(c.x, c.y, c.z); out.fov = c.f; out.d = d; return out; };

  // ================================================================== water in the open air
  const bit = V3(); const spoutFlow = (t, on, seed = 0) => { const [sx, sy] = SPOUT, emit = (te) => { const u = on(te); return u < .10 ? null : [sx, sy + .005, 0, .05 * Math.sin(te * 3), -.9 * u, .04 * Math.sin(te * 2.3 + 1), .082 * Math.sqrt(Math.min(1.15, u))]; }; const top = made.jar.group.userData.top ?? 2; str.stream({ emit, t, life: .50, rings: 40, floor: top, seed, grav: 11, neck: .45 }); spray(drops, { emit, t, rate: 130, life: .55, floor: top, spread: .12, seed, size: .0075, grav: 11 }); };
  function splash(x, y, z, t, n, k, seed, r = .16) { for (let i = 0; i < n; i++) { const per = .26 + .14 * hsh(i, seed), q = ((t / per + hsh(i, seed + 2)) % 1 + 1) % 1 * per, a = hsh(i + Math.floor(t / per + hsh(i, seed + 2)) * 7, seed + 3) * 6.283, v = .18 + .42 * hsh(i, seed + 4), vy = (.7 + .9 * hsh(i, seed + 5)) * k; const yy = vy * q - 5.5 * q * q; if (yy < 0) continue; const rr = .05 + v * q; if (rr > r) continue; drops.add(x + Math.cos(a) * rr, y + yy, z + Math.sin(a) * rr, .0045 + .006 * hsh(i, seed + 6), 0, (vy - 11 * q) / 120, 0, .85, 0); } }

  // ================================================================== one frame
  let S_ = 'hero', C_ = { d: 5 }; const ALL = 'v1 v2 pipe fins flap stand stand2 feed spout nozzle jar jar2 g1 g2 shaker mill chips patent phone'.split(' ');
  async function update(t, { frameT = t } = {}) {
    const s = (S_ = shotAt(frameT)), a = st(s), b = en(s), list = SETS[s].split(' '); for (const k of list) await need(k); for (const k of ALL) if (items[k]) items[k].visible = list.includes(k); drops.begin(); str.begin();
    const c = place(cam(s, t), {}); C_ = c; let shake = 0, roll = 0; if (['slam', 'worn', 'flapin'].includes(s)) for (const x of SL) shake += decay(t, x, 13) * (s === 'worn' ? .004 : .007) * Math.sin((t - x) * 75); if (s === 'crash') shake += decay(t, A.crashes + .04, 9) * .005 * Math.sin((t - A.crashes) * 62); if (['open', 'carve'].includes(s) || s === 'add' && t < ADD[1][1]) shake += .0011 * Math.sin(t * 173) * (s === 'carve' ? lin(t, CA, CA + .1) * (1 - lin(t, CB, CB + .05)) : 1);
    if (s === 'eleven') shake += decay(t, tE, 10) * .012 * Math.sin((t - tE) * 60);
    camera.fov = c.fov; camera.position.copy(c.pos); camera.up.set(0, 1, 0); camera.lookAt(c.tgt); if (shake) { camera.position.y += shake; camera.rotateZ(shake * .6); } camera.near = Math.max(.03, c.d * .12); camera.far = 90; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); hall.position.set(s === 'phone' ? -7 : 0, 0, 0);
    // ---- shadows: a box round what the camera looks at
    const K = sun.shadow.camera, half = { hero: 4.4, last: 4.4, twin: 3.0, twice: 3.0, eleven: 3.4, add: 3.4, leak: 2.8, pulses: 2.8, pump: 4.6, patent: 3.0, phone: 2.6 }[s] || 1.7, sc = s === 'patent' ? V3(7, BENCH, -.5) : s === 'phone' ? V3(-7, BENCH + 2, .4) : ['hero', 'last'].includes(s) ? V3(.2, .4, 0) : s === 'pump' ? V3(.2, -.6, 0) : V3(0, c.tgt.y, 0); if (K.right !== half) { K.left = K.bottom = -half; K.right = K.top = half; K.near = 1; K.far = 30; K.updateProjectionMatrix(); } sun.shadow.normalBias = half * .0022; sun.shadow.bias = -.0004; sun.target.position.copy(sc); const sd = s === 'patent' ? V3(-.70, .60, -.30).normalize() : sunD; sun.position.copy(sc).addScaledVector(sd, 14);
    scene.environmentIntensity = s === 'patent' ? .85 : 1; sun.intensity = s === 'patent' ? 2.7 : 2.4; const v1 = made.v1, v2 = made.v2; if (v1) { v1.group.position.x = 0; v1.group.rotation.set(0, 0, 0); }
    overlay(frameT, s);
    // ---- the shots
    if (s === 'hero' || s === 'last') { const u = s === 'last' ? t - D : t; v1.set({ flow: await water('fwd', u) }); made.jar.set(.42 + .032 * (u + 4), u, 1); spoutFlow(u, () => 1); splash(SPOUT[0], items.jar.userData.top, 0, u, 46, .8, 3, .26); }
    if (s === 'loops') v1.set({ flow: await water('fwd', t) });
    if (s === 'twin') { v1.group.position.x = -.585; v2.group.position.x = .585; const k1 = 1 - .45 * sm(t, A.fight - .15, A.fight + .15), k2 = 1 - .45 * sm(t, A.race - .25, A.race) + .45 * sm(t, A.fight - .15, A.fight + .15); v1.set({ flow: await water('fwd', t), lit: k1 }); v2.set({ flow: await water('rev', t), lit: k2 }); }
    if (['flapin', 'slam', 'worn', 'throw'].includes(s)) { const F = made.flap, H = F.plan.hinge; let th = flapA(t); F.hinge.position.set(H[0], H[1], 0); F.hinge.rotation.set(0, 0, 0); F.set({ th, old: t > A.wears - .5, flow: await water('flap', t) });
      if (s === 'throw') { const t0 = A.throwit - .08, q = Math.max(0, t - t0); if (q > 0) { const e = q * q * (3 - Math.min(q, 1.0)); F.hinge.position.set(H[0] + 7.5 * e + 1.5 * q, H[1] + 9.5 * q - 7 * q * q, 6.5 * q + 13 * q * q); F.hinge.rotation.set(-3.2 * q, 2.4 * q, th + 4.4 * q); } }
      // chips of the worn edge fly, and foam at every slam
      for (const [i, x] of SL.entries()) { const q = t - x; if (q < 0 || q > .6) continue; const X = (H[0] + F.plan.flap.arm + F.plan.flap.r) * U, Y = (H[1]) * U + F.group.position.y; for (let j = 0; j < (i > 2 ? 26 : 10); j++) { const h = (k) => hsh(j + i * 31, k), side = h(9) > .4 ? 1 : -.92, an = .3 + 2.4 * h(1), v = (.25 + .5 * h(2)) * (i > 2 ? 1.2 : .8); const x1 = X * side - .02 * side + Math.cos(an) * v * q * .5 * side, y1 = Y + .02 + Math.sin(an) * v * q * .8 - .55 * q * q, z1 = -.02 + (.05 + .5 * h(3)) * q; drops.add(x1, y1, z1, i > 2 && j % 2 ? .0032 : .0045 + .005 * h(4), Math.cos(an) * v / 160, Math.sin(an) * v / 160, 0, (1 - q / .6) * .9, i > 2 && j % 2 ? 3 : 1); } } }
    if (s === 'empty') { made.pipe.set({ flow: await water('pipe', t), off: OFF, keep: .30 }); }
    if (s === 'fins' || s === 'both') { const f = s === 'fins' ? sm(t, A.putwalls - .10, A.putwalls + .55) : 1 - sm(t, A.keep - .05, A.open + .10), F = made.fins; F.set({ flow: await water(s === 'fins' ? 'finsdown' : 'finsup', t), off: OFF, fin: f, keep: .5 }); F.rods.forEach((g, j) => { g.position.x = (j ? -1 : 1) * 1.1 * (1 - f); }); }
    if (s === 'open' || s === 'carve') { const mill = made.mill, prog = new Array(NV).fill(0); let p, z = -1.0, front = 0; if (s === 'open') { const y = cutY(t); p = [mainAt(y), y]; v1.set({ wet: 0, glass: false, prog, cut: p }); } else { const q = carveS(t); prog[5] = t > CB ? 99 : q; p = arcAt(5, Math.max(0, q)); const inn = 1 - sm(t, a, CA), out = sm(t, CB, b + .15); z = -1.0 + 3.4 * inn * inn + 5.5 * out * out; if (t < CA) prog[5] = 0; v1.set({ wet: 0, glass: false, prog, hot: .5 * (1 - sm(t, CB, CB + .4)) }); }
      mill.group.position.set(p[0] * U, LY(p[1]), z * U); mill.set(-t * 58); const on = (te) => (s === 'open' ? (te > OA - .5 ? (() => { const y = cutY(te); return [mainAt(y), y]; })() : null) : te > CA && te < CB ? arcAt(5, carveS(te)) : null); made.chips.draw(t, on, { rate: 190, life: 1.0, seed: 3 }); }
    if (['past', 'return', 'shoot', 'crash', 'weak'].includes(s)) { const prog = new Array(NV).fill(0); prog[5] = 99; v1.set({ flow: await water(s === 'past' ? 'onefwd' : 'onerev', t), prog, off: 0 });
      // foam where the turned water rams the stream: bubbles torn off, carried down with it
      if (s === 'crash' || s === 'weak') for (let i = 0; i < 150; i++) { const h = (k) => hsh(i, k), t0 = A.crashes - .02 + 1.5 * h(1) ** 1.6, q = t - t0; if (q < 0 || q > .8) continue; const y = YM - 2.75 - (2.2 + 2.6 * h(2)) * q, x = mainAt(y) + (h(3) - .62) * .62 * Math.min(1, .5 + q * 2.5); drops.add(x * U, LY(y), -.012 - .05 * h(4), (.0016 + .0042 * h(5) ** 2), 0, -.0011, 0, .9 * Math.min(1, q * 14) * (1 - q / .8), 1); } }
    if (s === 'add' || s === 'eleven') { const prog = new Array(NV).fill(0); prog[5] = 99; let act = null; for (const [t0, t1, l] of ADD) { const u = lin(t, t0, t1); prog[l] = u >= 1 ? 99 : arcLen(l) * u; if (l === 6 || l === 4) if (t < t1 + .12 && !act && t > t0 - .35) act = [t0, t1, l]; } v1.set({ wet: 0, glass: false, prog, hot: Math.max(.85 * (1 - sm(t, tE, tE + .25)), 1.6 * decay(t, tE - .1, 3.2)) }); const mill = made.mill; mill.group.visible = !!act; if (act) { const [t0, t1, l] = act, p = arcAt(l, arcLen(l) * lin(t, t0, t1)), z = -1 + 3.4 * (1 - sm(t, t0 - .35, t0)) ** 2 + 7 * lin(t, t1, t1 + .12) ** 2 * 3; mill.group.position.set(p[0] * U, LY(p[1]), z * U); mill.set(-t * 58); }
      made.chips.draw(t, (te, j) => { const k = ADD.filter(([p, q]) => te > p && te < q); if (!k.length) return null; const [p, q, l] = k[j % k.length]; return arcAt(l, arcLen(l) * lin(te, p, q)); }, { rate: 240, life: .8, seed: 5 }); }
    if (s === 'throwback') v1.set({ flow: await water('rev', t - a + .8) });
    if (s === 'leak') { v1.set({ flow: await water('rev', t - a + 2.6) }); const j = made.jar2; j.set(.18 + .06 * (t - a), t, .8); const emit = (te) => [.0, -3.40, 0, .03 * Math.sin(te * 5), -.75, .03 * Math.sin(te * 4 + 1), .058 * (1 + .10 * Math.sin(te * 17))]; str.stream({ emit, t, life: .56, rings: 40, floor: j.group.userData.top, seed: 2, grav: 9, neck: .55 }); spray(drops, { emit, t, rate: 90, life: .6, floor: j.group.userData.top, spread: .16, seed: 4, size: .007, grav: 9 }); splash(0, j.group.userData.top, 0, t, 40, .8, 8, .3); }
    if (s === 'twice') { v1.group.position.x = -.545; v2.group.position.x = .545; v1.set({ flow: await water('fwd', t - a + .5) }); v2.set({ flow: await water('rev', t - a + .5) }); const wob = (k) => .030 * Math.sin(t * 13 + k) + .02 * Math.sin(t * 29 + 2 * k), up = (t0, v) => v * (1 - Math.exp(-Math.max(0, t - t0) * 7) * Math.cos(Math.max(0, t - t0) * 13)); made.g1.group.position.set(-.545, -1.62, .24); made.g2.group.position.set(.545, -1.62, .24); made.g1.set(up(a + .15, 1) + wob(1) * .6); made.g2.set(up(A.backhard - .05, 2) + wob(4) * (t > A.backhard ? 1 : .2)); }
    if (['pulses', 'pump', 'pushpull'].includes(s)) { const ph = PH(t), f = await water('pulse', t); v1.set({ flow: f, streak: s === 'pushpull' ? 4.5 : 2 }); if (made.shaker && s !== 'pushpull') made.shaker.set(ph); if (s === 'pump') { const on = (te) => Math.max(0, Math.sin((PH(te) - .25) * 2 * Math.PI)) * 1.1, n = PH(t) - PH(st('pump')); made.jar.set(.10 + .055 * Math.max(0, n), t, .4 + .6 * on(t - .3)); spoutFlow(t, on, 5); splash(SPOUT[0], items.jar.userData.top, 0, t, 40, .8 * cl(on(t - .28)), 6, .26); } }
    if (s === 'patent') { made.patent.set({ ink: mix(4, 55, lin(t, a - .1, a + 1.05)), water: t < A.century - .5 ? -99 : mix(-4, 55, lin(t, A.century - .5, b - .15)), flow: await water('fwd', t - a - 3.7) }); }
    if (s === 'phone') { const l = Math.pow(sm(t, a + .25, A.phone + .30), 1.15); made.phone.set({ t, flow: await water('fwd', t - a + .2), lift: l, go: 13 * Math.max(0, t - A.phone + .16) ** 2 }); made.phone.group.rotation.y = 0; }
    str.commit(); drops.commit(); scene.updateMatrixWorld(true);
  }

  // ================================================================== type on screen
  const el = (h, c) => ov.el(h, 't ' + c), arrow = (up, c, e) => `<svg class="arr" viewBox="-75 -105 150 210"><path transform="${up ? '' : 'rotate(180)'}" d="M0 -98 L68 -14 L30 -14 L30 96 L-30 96 L-30 -14 L-68 -14 Z" fill="${c}" stroke="${e}" stroke-width="9" stroke-linejoin="round"/></svg>`, T = {
    nomove: el('NO MOVING<br>PARTS', 'plq'), race: el('ONE WAY:<br>IT RACES', 'wht'), fight: el('THE OTHER:<br>IT FIGHTS', 'crm'), aUp: ov.el(arrow(true, '#fff', '#a80d18')), aDn: ov.el(arrow(false, '#a80d18', '#fff')),
    p1: el('PROBLEM 1', 'tag'), q1: el('THE FLAP<br>WEARS OUT', 'plq'), slam: el('SLAM!', 'plq'), leaks: el('...AND LEAKS', 'plq'),
    p2: el('PROBLEM 2', 'tag'), q2: el('IT RUNS BACK<br>JUST AS EASILY', 'plq psm'), p3: el('PROBLEM 3', 'tag'), q3: el('WALLS SLOW<br>BOTH WAYS', 'plq'),
    open: el('KEEP THE<br>MIDDLE OPEN', 'plq'), carve: el('CARVE A LOOP', 'plq'), past: el('SLIDES<br>STRAIGHT PAST', 'plq'), into: el('INTO<br>THE LOOP', 'plq'), hits: el('IT HITS<br>ITSELF', 'plq'),
    p4: el('PROBLEM 4', 'tag'), q4: el('ONE LOOP<br>IS TOO WEAK', 'plq'), num: el('2', 'plq cnt'), p5: el('PROBLEM 5', 'tag'), q5: el('IT STILL<br>LEAKS', 'plq'),
    fw: el('FORWARDS', 'lab card'), bw: el('BACKWARDS', 'lab redc'), twice: el('ONLY ABOUT<br>2× AS HARD', 'plq'), pulses: el('SEND IT<br>IN PULSES', 'plq'), push: el('PUSH: SLIDES<br>AHEAD', 'plq'), pull: el('PULL: GETS<br>TANGLED UP', 'plq'), slow: el('SLOW MOTION', 'tag'), pump: el('A SHAKE<br>BECOMES A PUMP', 'plq psm'),
    y1920: el('1920', 'plq big'), redraw: el('PATENT DRAWING, REDRAWN', 'tag'), phone: el('INSIDE<br>A PHONE', 'plq'), proto: el('PHONE MAKER’S PROTOTYPE, 2021', 'tag'), only: el('ONLY THE<br>WATER MOVES', 'plq') };
  function overlay(t, s) {
    for (const e of Object.values(T)) e.style.opacity = 0;
    const show = (e, a, b, y, x = 540, f = .12) => { const o = fadeWin(t, a, b, f); if (o > .003) ov.place(e, x, y, { anchor: 'c', opacity: o, dy: 16 * (1 - ramp(t, a, a + .24, ease.out)) }); }, e_ = (n) => en(n) - .02, prob = (n, e, a, b, y = 400) => { show(T['p' + n], a, b, y - 142); show(e, a, b, y); }, arrows = (e, a, b, x, y, dir) => { const o = fadeWin(t, a, b, .12); if (o > .003) ov.place(e, x, y - dir * 60 * (((t - a) * 1.4) % 1) , { anchor: 'c', opacity: o * Math.min(1, 5 * (1 - ((t - a) * 1.4) % 1), .15 + 6 * (((t - a) * 1.4) % 1)) }); };
    show(T.nomove, A.nomove - .12, e_('hero'), 380); show(T.race, A.race - .20, e_('twin'), 400, 272); show(T.fight, A.fight - .12, e_('twin'), 400, 808);
    if (s === 'twin') { arrows(T.aUp, A.race - .20, e_('twin'), 272, 640, 1); arrows(T.aDn, A.fight - .12, e_('twin'), 808, 600, -1); }
    prob(1, T.q1, A.problem - .14, e_('flapin')); show(T.slam, SL[0] - .09, e_('slam'), 380); prob(1, T.q1, st('worn') + .02, A.leaks - .16); show(T.leaks, A.leaks - .10, e_('worn'), 380);
    prob(2, T.q2, A.backw - .25, e_('empty'), 390); if (s === 'empty') { arrows(T.aUp, st('empty') + .1, A.backw - .45, 210, 940, 1); arrows(T.aDn, A.backw - .12, e_('empty'), 210, 900, -1); }
    if (s === 'pushpull') { arrows(T.aUp, A.push - .06, A.pull - .30, 96, 1000, 1); arrows(T.aDn, A.pull - .02, e_('pushpull'), 96, 960, -1); }
    prob(3, T.q3, A.good - .30, e_('both')); if (s === 'fins') arrows(T.aDn, st('fins') + .08, e_('fins'), 210, 900, -1); if (s === 'both') arrows(T.aUp, st('both') + .08, e_('both'), 210, 940, 1);
    show(T.open, A.keep - .05, e_('open'), 380); show(T.carve, A.carve - .08, e_('carve'), 380); show(T.past, A.straight - .12, e_('past'), 380); show(T.into, A.shoots + .10, e_('shoot'), 380); show(T.hits, A.crashes + .02, e_('crash'), 380);
    prob(4, T.q4, A.oneloop - .02, e_('weak')); if (s === 'add' || s === 'eleven') { const n = 1 + ADD.filter(([, q]) => t >= q - .02).length; T.num.innerHTML = `<b>${n}</b>LOOPS`; if (n > 1) { const t1 = Math.max(...ADD.filter(([, q]) => t >= q - .02).map((q) => q[1])), o = s === 'eleven' ? 1 - sm(t, e_('eleven') - .12, e_('eleven')) : sm(t, ADD[0][1] - .02, ADD[0][1] + .1); ov.place(T.num, 540, 430, { anchor: 'c', opacity: o }); T.num.style.transform += ` scale(${1 + .10 * decay(t, t1, 12)})`; } }
    show(T.hits, A.itself - .55, e_('throwback'), 380); prob(5, T.q5, A.still - .10, e_('leak')); show(T.fw, st('twice') + .10, e_('twice'), 700, 282); show(T.bw, st('twice') + .22, e_('twice'), 700, 798); show(T.twice, A.twice - .45, e_('twice'), 400);
    show(T.pulses, A.quick - .20, e_('pulses'), 390); show(T.push, A.push - .10, A.pull - .30, 390); show(T.pull, A.pull - .06, e_('pushpull'), 390); show(T.slow, st('pushpull') + .1, e_('pushpull'), 1600); show(T.pump, A.shake - .15, e_('pump'), 390);
    show(T.y1920, A.y1920 - .06, e_('patent'), 400); show(T.redraw, st('patent') + .1, e_('patent'), 1600); show(T.phone, A.phone - .20, e_('phone'), 390); show(T.proto, A.phone - .10, e_('phone'), 1600); show(T.only, A.only - .06, D - .62, 380);
  }

  // ================================================================== lens: [how far from the sharp plane the blur is full, its size]
  const DOF = { hero: [4.5, 9], last: [4.5, 9], loops: [.9, 9], twin: [4, 9], carve: [1.6, 9], open: [2, 9], shoot: [1.0, 9], crash: [.9, 9], pushpull: [1.5, 9], patent: [2.6, 7], phone: [3, 9], slam: [1.4, 9], worn: [1.1, 9] };
  function look(t) { const s = shotAt(t), c = place(cam(s, t), {}), d = DOF[s] || [2.4, 9]; let f = c.d; if (s !== 'patent') { const dir = c.pos.clone().sub(c.tgt).normalize(), z0 = s === 'phone' ? .5 : -.02; f = (c.pos.z - z0) / Math.max(.2, dir.z); }
    return { dof: Q.get('dof') === '0' ? undefined : { focus: f, range: d[0], max: d[1] * SS }, bloom: .12, bloomThreshold: 1.3, vignette: .24, exposure: 1.0 }; }
  // how far the picture itself moves while the shutter is open (pixels): the faster, the more blur samples, or every bubble shows twice
  const pxMove = (t) => { const s = shotAt(t), h = 1 / 240, a = cam(s, Math.max(st(s), t - h)), b = cam(s, Math.min(en(s) - 1e-3, t + h)), k = 1920 / a.v; return Math.sqrt(((b.x - a.x) * k) ** 2 + ((b.y - a.y) * k) ** 2) + Math.abs(b.v - a.v) / a.v * 700 + Math.abs(b.az - a.az) * 120 * 2 / a.v; };
  const blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : Math.min(8, Math.max(2, Math.ceil(pxMove(t) / 2.4) + ({ slam: 3, throw: 3, worn: 1, pulses: 1, open: 1 }[shotAt(t)] || 0) + (t > A.phone - .16 && t < A.phone + .3 ? 5 : 0))));
  window.dbg = { made, scene, camera, cam: (t) => cam(shotAt(t), t), need, pxMove, blurSamples };
  return { scene, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .018, vignette: .24, bloom: .12, samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true, dofTaps: 40, bg: 0x0e1316, exposure: 1 } };
}

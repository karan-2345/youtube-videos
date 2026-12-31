// scenes/3d/SpiralPump.js -- the Wirtz spiral pump, built one problem at a time. One place: a stream, a rock with a water tank on top, a paddle wheel.
// Every shot is a camera, a wheel angle, a number of loops and what plugs.js says the water does at that instant; everything is a pure function of t.
import * as THREE from 'three';
import { V3, cl, mix, lin, sm, fadeWin, decay, hsh, mesh } from './lib/common.js';
import { buildType } from './lib/type.js';
import { grainTex } from './lib/studio.js';
import { buildMats, calm } from './lib/materials.js';
import { rbox, ringZ, merge } from './lib/geo.js';
import { loadRam, buildRam } from './lib/ram.js';
import { buildWorld, SUN, TANK, TS, TOP, LEVEL, RAMS, RY } from './lib/world.js';
import { buildDrops } from './lib/drops.js';
import { buildStreams, spray } from './lib/streams.js';
import { simulate, path, R0 } from './lib/plugs.js';
import { buildCoil, buildWheel, buildStand, buildHose, clearTube, slugTex, timber, AX, RIM, PAD } from './lib/wheel.js';
import { buildField } from './lib/field.js';
import { beat, UMAX } from './lib/rambeat.js';

const TAU = 2 * Math.PI, Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25);
export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1080 / 1920, .08, 6000); scene.fog = new THREE.FogExp2('#8fb0d2', .0010);
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');      // no NaN or Inf pixels
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const R = await loadRam(), ram = buildRam(R, {}), W = await buildWorld({ renderer, M: ram.M }), wU = W.U; scene.add(W.group); const H_ = W.height;
  const env = (() => { const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(); s.add(W.set.sky.clone()); return pm.fromScene(s, 0, .1, 100).texture; })(); scene.environment = env;
  const sun = new THREE.DirectionalLight('#fff0da', 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); scene.add(sun, sun.target);
  const m = buildMats(grainTex()), drops = buildDrops(9000), str = buildStreams({}); scene.add(drops.mesh, str.mesh); drops.mesh.renderOrder = 9; str.mesh.renderOrder = 8;

  // ================================================================== the machine
  const wheel = buildWheel(m), coil = buildCoil(m), stand = buildStand(m, W.set.slabG, W.set.stone), hose = buildHose(); wheel.group.add(coil.group); scene.add(wheel.group, stand.group, hose.mesh); calm(wheel.group); calm(stand.group);
  // the pipe up the rock: from the sleeve round behind the wheel, up the face, over the tank's rim
  const face = []; { const N = 9; for (let i = 0; i <= N; i++) { const u = i / N, x = mix(2.02, 2.55, u), z = mix(-2.72, -5.75, u); face.push([x, z]); } }
  let py = .55; const facePts = face.map(([x, z], i) => { const y = Math.max(py + .22, H_(x, z) + .20 + .10 * Math.sin(Math.min(1, i / 3) * 1.5)); py = y; return [x, y, z]; });
  const PTS = [[0, 0, AX.out + .05], [0, 0, -2.12], [.22, .0, -2.36], [.80, .06, -2.44], [1.45, .20, -2.47], [1.88, .52, -2.54], ...facePts.filter((p) => p[1] < TOP + .4), [2.60, 10.25, -6.35], [2.72, 10.62, -6.80], [2.86, 10.60, -7.18], [2.94, 10.28, -7.36]];
  const hill = clearTube(PTS, { side: (s, L, t) => { const u = sm(s, 1.0, 2.3), v = [-t.z, 0, t.x]; return [mix(v[0], .10, u), .28 * sm(s, L - 2.5, L - 1), mix(v[2], 1, u)]; }, ro: .082, ri: .069 }), slug = slugTex(), HL = hill.len; hill.U.tS.value = slug.tex; scene.add(hill.group); hill.glass.renderOrder = 5;
  { // bands at its joints, and iron brackets into the rock
    const L = [], K = [], q = new THREE.Quaternion(), Y = V3(0, 0, 1); for (let s = 1.0; s < HL - .5; s += 1.22) { const f = hill.frame(s); q.setFromUnitVectors(Y, f.t); L.push(new THREE.Matrix4().compose(f.p, q, V3(1, 1, 1))); if (f.p.y > .3 && f.p.y < TOP + .2) { const g = H_(f.p.x, f.p.z), to = V3(f.p.x, f.p.y - .10, f.p.z - .42), d = to.clone().sub(f.p), l = d.length(); K.push(new THREE.Matrix4().compose(f.p.clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(Y, d.normalize()), V3(1, 1, l))); } }
    const im = (g, mt, Ls) => { const o = new THREE.InstancedMesh(g, mt, Ls.length); Ls.forEach((x, i) => o.setMatrixAt(i, x)); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; hill.group.add(o); }; im(ringZ(.082, .104, -.035, .035, .005, 48), m.plate, L); im(rbox(.030, .030, 1, .004, 1), m.cast, K); }
  const sOfY = (y) => { for (let i = 0; i < hill.F.length; i++) if (hill.F[i][0].y >= y && hill.F[i][4] > .8) return hill.F[i][4]; return HL; }, OUT = hill.frame(HL);
  stand.tube.U.tS.value = slug.tex;
  // the ram pumps along the path
  ram.setCut(1); const SHOW = ['tee', 'box', 'seat', 'check', 'dome', 'bowl', 'wseat', 'waste', 'yoke', 'gauge', 'snifter']; for (const [k, g] of Object.entries(ram.parts)) g.visible = SHOW.includes(k);
  const rams = new THREE.Group(), RS = RAMS.map(([x, z, side], i) => { const g = ram.group.clone(true); g.position.set(x - side * .02, RY, z); g.scale.x = side; rams.add(g); const src = [], dst = []; ram.group.traverse((o) => src.push(o)); g.traverse((o) => dst.push(o)); return { g, x: x - side * .02, z, side, src, dst, ph: [.10, .55, .38, .82, .70, .25][i] }; }); scene.add(rams, W.set.ramStones);
  { const pg = new THREE.CylinderGeometry(.092, .092, 3.2, 28).rotateZ(Math.PI / 2), dg = merge([ringZ(.0, .150, -.02, .02, .004, 40).rotateY(Math.PI / 2)]); for (const r of RS) { const p = mesh(pg, ram.M.zinc); p.position.set(-.455 - 1.6, 0, 0); r.g.add(p); const d = mesh(dg, ram.M.zinc); d.position.set(-.465, 0, 0); r.g.add(d); } }
  W.set.fin?.();
  // a trough for the bucket wheel
  const trough = new THREE.Group(); { const wd = timber('x', '#8d8880'), add = (w, h, d, x, y, z, rz = 0) => { const o = mesh(new THREE.BoxGeometry(w, h, d), wd); o.position.set(x, y, z); o.rotation.z = rz; trough.add(o); return o; }; add(3.1, .03, .42, -1.30, .98, .10, .03); add(3.1, .16, .03, -1.30, 1.05, .31, .03); add(3.1, .16, .03, -1.30, 1.05, -.10, .03); for (const x of [-2.25, -2.65]) add(.08, 2.6, .08, x, -.36, .10); add(.62, .07, .07, -2.45, .1, .10); const wt = mesh(new THREE.BoxGeometry(3.06, .02, .38), new THREE.MeshPhysicalMaterial({ color: '#1d5f8c', roughness: .12, transparent: true, opacity: .9 }), false); wt.material.userData.wet = true; wt.position.set(-1.30, 1.045, .10); wt.rotation.z = .03; trough.add(wt); }
  scene.add(trough);
  const field = buildField(W, m); scene.add(field.group);

  // ---- dashed heights and the crimson bars that stand for a push
  const crim = new THREE.MeshStandardMaterial({ color: '#a80f1c', roughness: .55, emissive: '#a80f1c', emissiveIntensity: .28 }), white = new THREE.MeshStandardMaterial({ color: '#eef1f2', roughness: .6, emissive: '#eef1f2', emissiveIntensity: .35 });
  const dash = (mt, n) => { const o = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mt, n); o.frustumCulled = false; o.visible = false; scene.add(o); return { o, set(a, b, u, th = .02) { o.visible = u > .003; if (!o.visible) return; const d = V3(...b).sub(V3(...a)), l = d.length() / n, q = new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), d.clone().normalize()); for (let i = 0; i < n; i++) { const k = cl(u * n - i); o.setMatrixAt(i, new THREE.Matrix4().compose(V3(...a).addScaledVector(d, (i + .31 * k) / n), q, V3(Math.max(1e-4, l * .62 * k), th, th))); } o.instanceMatrix.needsUpdate = true; } }; };
  const D1 = dash(white, 26), D2 = dash(white, 26), BW = 1, bars = Array.from({ length: 6 }, () => { const g = new THREE.Group(), b = mesh(rbox(.13, 1, .06, .004, 1), crim, false, false), c0 = mesh(rbox(.24, .026, .065, .004, 1), crim, false, false), c1 = c0.clone(); g.add(b, c0, c1); g.visible = false; scene.add(g); return { g, set(x, y0, y1, z, k = 1) { g.visible = k > .01 && y1 - y0 > .01; g.position.set(x, 0, z); g.scale.set(k, 1, 1); b.position.y = (y0 + y1) / 2; b.scale.y = Math.max(.001, y1 - y0); c0.position.y = y0 + .011; c1.position.y = y1 - .011; } }; });

  // ================================================================== what the water does
  /** the pump running steadily: n loops against H metres; asked by the wheel's angle */
  const steady = (n, H) => { const s = simulate({ n, th: (x) => x, H: () => H, t0: 0, t1: TAU, pre: 70 }); return (th) => { const k = Math.floor(th / TAU), r = s.at(th - k * TAU); for (const q of r.P) q.id += k + 40; return r; }; };
  const S5 = steady(5, 5.3), S3 = steady(3, 4.4), S1 = steady(1, .4), W1 = 1.1;
  const thGulp = (t) => -2.239 + W1 * (t - (A.swallows - .30));                             // the mouth goes under on "swallows" and comes out on "then some air"
  // one loop against the climbing water: it leans, stands as high as the loop, and goes back over the top
  const tW0 = st('push') - .12, fW = (t) => 1.9 + .35 * (t - st('hold')), thWeak = (t) => (t >= tW0 ? fW(t) : fW(tW0) + .95 * (t - tW0)), HK = [[st('push') - 9, .35], [A.pushes1 - .3, .35], [A.pushes1 + .7, 1.15], [A.oneloop, 1.3], [A.tall, 2.0], [A.before1, 2.15], [A.spills + .05, 2.9], [st('wind') + 1, 3.6]];
  const key = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return mix(K[i - 1][1], K[i][1], sm(t, K[i - 1][0], K[i][0])); return K[K.length - 1][1]; };
  const HW = (t) => key(HK, t), SW = simulate({ n: 1, th: thWeak, H: HW, t0: st('push') - .1, t1: st('wind') + .1, pre: 50, vMax: 3.4 }), HV = (t) => Math.min(HW(t), mix(2.6, .4, sm(t, A.over ?? A.spills + .5, st('wind'))));
  const nWind = (t) => 1 + sm(t, A.winds + .05, A.inside1 + .35) + sm(t, A.another2 - .05, A.because2 + .02), thWind = (t) => 2.6 + 1.0 * (t - st('wind')), HWi = (t) => .35, SWi = simulate({ n: nWind, th: thWind, H: HWi, t0: st('wind') - .1, t1: st('pass') + .1, pre: 40 });
  const nShr = (t) => 3 + 2 * sm(t, A.so2 + .15, A.and2 + .15), thShr = (t) => .9 + 1.0 * (t - st('shrink')), HS = (t) => mix(4.4, 5.3, sm(t, A.so2 + .4, A.and2)), SSh = simulate({ n: nShr, th: thShr, H: HS, t0: st('shrink') - .1, t1: st('spiral') + .1, pre: 70 });
  const FOC = 5, SQ = (() => { const P = S3(-2.1).P; return FOC + 17 * 9 - (P[P.length - 1].id % 17); })();      // the pocket of air that 'squeeze' follows inwards
  // slugs in the pipe up the hill: gaps of air rise faster than the water, and stretch as the weight above them gets less
  const SP = .98, gap = (s) => (.30 + .30 * s / HL) * sm(s, .0, .30), steadySlugs = (x) => { const L = [], k0 = Math.floor(x / SP); let top = HL + 2; for (let k = k0 - Math.ceil(HL / SP) - 2; k <= k0; k++) { const s = x - k * SP; if (s < 0) continue; L.push([s, k]); } L.sort((a, b) => a[0] - b[0]); const O = []; let a = -1; for (const [s, k] of L) { O.push([a, s - gap(s), ((k % 97) + 97) % 97]); a = s; } O.push([a, HL + 3, 5]); return O; };
  const VS = .62, slugsAt = (u) => steadySlugs(VS * u + 60 * SP), column = (y) => [[-1, sOfY(y), 3]];
  const HB = 5.5, F0 = sOfY(HB), tb = A.helps - .25, XB = (t) => { const T1 = A.so4 - .1, u = t - tb; if (u <= 0) return 0; const u1 = T1 - tb; return u < u1 ? 4.35 * u : 4.35 * u1 + 1.5 * (u - u1) + 2.1 * .35 * (1 - Math.exp(-(u - u1) / .35)); };                         // "bubbles": air comes in from below and the column grows
  const bubblesAt = (t) => { const x = XB(t), O = []; let F = F0, a = -1; const n = Math.floor(x / SP); for (let k = n; k >= 0; k--) { const s = x - k * SP; if (s > F + 1) continue; const g = (.36 + .12 * s / HL) * sm(s, 0, .3); O.push([a, s - g, k + 11]); a = s; F += g; } F = Math.min(F, HL + 3); O.push([a, F, 5]); return { list: O.filter((q) => q[1] > q[0]), front: F }; };
  /** water at the end of the hill pipe at time te: 1 while a slug pours, 0 while air comes */
  const pours = (x) => { const L = steadySlugs(x); for (const [a, b] of L) if (HL > a && HL < b) return Math.min(1, (HL - a) / .10, (b - HL) / .10 + .15); return 0; };

  // ================================================================== water outside the pipes
  const FL = -.27, BX = R.plan.bowlX;
  /** the ring of arcs out of ram r; b = its beat clock */
  function fountain(r, b, NS, k0 = 1) { for (let i = 0; i < NS; i++) { const a = (i + .5 + .4 * (hsh(i, 4) - .5)) / NS * TAU, ca = Math.cos(a), sa = Math.sin(a), k = .85 + .3 * hsh(i, 2); const emit = (te) => { const p = ((te % 1) + 1) % 1, u = beat.uA(p) / UMAX * (beat.waste(p) > .08 ? 1 : 0); return u < .12 ? null : [r.x + r.side * (BX + ca * .052), RY + .300, r.z + sa * .052, r.side * ca * .66 * k * (.5 + .5 * u), 1.85 * k * u, sa * .66 * k * (.5 + .5 * u), .0135 * Math.sqrt(u) * k0]; };
      str.stream({ emit, t: b, life: .64, rings: 26, floor: RY + FL, seed: i }); spray(drops, { emit, t: b, rate: 46, life: .62, floor: RY + FL, spread: .17, seed: i, size: .0036 }); } }
  const wet = (a) => PAD * Math.sin(a) < LEVEL;
  /** drops and foam where the paddles go in and come out, and what runs off them; th(t) is the wheel's angle, w its speed */
  function wheelSpray(t, th, w, cutZ = 9, k0 = 1) {
    const n = Math.round(220 * k0); for (let i = 0; i < n; i++) { const life = .40 + .30 * hsh(i, 1), T = life + .1, q0 = t / T + hsh(i, 2), k = Math.floor(q0), q = (q0 - k) * T, id = i + 1000 * (k % 7); if (q > life) continue; const te = t - q, pd = (th(te) / TAU * wheel.NP + .5); /* a paddle passes the water line now? */ const out = hsh(id, 3) > .42, a0 = out ? -.70 : -2.44, ph = (((pd - a0 / TAU * wheel.NP) % 1) + 1) % 1, on = Math.exp(-(((ph < .5 ? ph : ph - 1) / .22) ** 2)); if (hsh(id, 4) > on) continue; const x = Math.cos(a0) * (PAD - .12) + (hsh(id, 5) - .5) * .34, z = -.43 + (hsh(id, 6) - .5) * .72; if (z > cutZ) continue; const vx = (out ? .55 : -.25) + (hsh(id, 7) - .5) * .9, vy = .55 + 1.25 * hsh(id, 8), vz = (hsh(id, 9) - .5) * .8; const y = LEVEL + vy * q - 4.9 * q * q; if (y < LEVEL - .01) continue; drops.add(x + vx * q, y, z + vz * q, .0035 + .0065 * hsh(id, 10) ** 2, vx / 130, (vy - 9.8 * q) / 130, vz / 130, .9 * Math.min(1, (life - q) * 9), 0); }
    for (let p = 0; p < wheel.NP; p++) { const a = th(t) + (p + .5) / wheel.NP * TAU, an = Math.atan2(Math.sin(a), Math.cos(a)); if (an < -.78 || an > .75) continue; const f = Math.exp(-(an + .78) * 2.0) * k0; for (let j = 0; j < 4; j++) { const z = -.12 - .62 * (j + .5) / 4 - .05 * (hsh(p * 7 + j, 3) - .5), emit = (te) => { const b = th(te) + (p + .5) / wheel.NP * TAU, r = PAD - .02 - .30 * hsh(p * 5 + j, 4), c = Math.cos(b), s = Math.sin(b); return [c * r, s * r - .02, z, -s * r * w * .55, c * r * w * .5, .02, .0062 * Math.sqrt(f) * (.6 + .8 * hsh(p * 3 + j, 6))]; }; str.stream({ emit, t, life: .30, rings: 12, floor: LEVEL, seed: p * 9 + j }); if (j % 2 === 0) spray(drops, { emit, t, rate: 26 * f + 4, life: .5, floor: LEVEL, spread: .22, seed: p * 9 + j, size: .0036 }); } }
    // foam that drifts off downstream from both places
    for (let i = 0; i < 150 * k0; i++) { const T = 1.5, q0 = t / T + hsh(i, 21), k = Math.floor(q0), q = q0 - k, id = i + 777 * (k % 5), out = i % 3 > 0, x = (out ? 1.08 : -1.28) + (hsh(id, 22) - .5) * .30 + q * T * .95, z = -.43 + (hsh(id, 23) - .5) * (.7 + .5 * q); if (z > cutZ - .05) continue; drops.add(x, LEVEL + .012, z, .012 + .030 * hsh(id, 24) * (1 - .4 * q), .010, 0, 0, .34 * Math.sin(Math.PI * Math.min(1, q * 1.4 + .05)) ** 1 * (q < .7 ? 1 : (1 - q) / .3), 3); } }
  /** what runs out of the scoop: flow(te) 0 .. 1 */
  function mouthOut(t, th, w, flow, k = 1) { for (let i = 0; i < 9; i++) { const o = i ? .05 : 0, g = i * 2.4, dx = Math.cos(g) * o, dz = Math.sin(g) * o; const emit = (te) => { const u = flow(te); if (u < .06) return null; const a = th(te), c = Math.cos(a), s = Math.sin(a), r = R0 + dx, L = .165; return [c * r - s * L, s * r + c * L, dz, -s * (r * w + .9 * u), c * (r * w + .9 * u), dz * 1.2, .030 * Math.sqrt(u) * (i ? .8 : 1.2) * k]; }; str.stream({ emit, t, life: .62, rings: 26, floor: LEVEL, seed: 30 + i, neck: .9 }); spray(drops, { emit, t, rate: 60, life: .6, floor: LEVEL, spread: .16, seed: 30 + i, size: .005 }); } }
  /** the hill pipe's end over the tank */
  const TW = TANK[1] + 1.62 * TS; function outlet(t, flow, level = TW) { for (let i = 0; i < 9; i++) { const a = i * 2.4, r = i ? .040 : 0, dx = Math.cos(a) * r, dz = Math.sin(a) * r, emit = (te) => { const u = flow(te - .02 * hsh(i, 1)); return u < .08 ? null : [OUT.p.x + dx, OUT.p.y + .01, OUT.p.z + dz, OUT.t.x * 1.0 * u + dx * 3 * u, OUT.t.y * 1.1 * u, OUT.t.z * 1.2 * u + dz * 3 * u, .034 * Math.sqrt(u) * (i ? .8 : 1.2)]; }; str.stream({ emit, t, life: .46, rings: 22, floor: level, seed: 70 + i, neck: .8 }); spray(drops, { emit, t, rate: 60, life: .46, floor: level, spread: .20, seed: 70 + i, size: .0055 }); } }
  /** water that leaves the buckets into the trough */
  function pourBuckets(t, th, w) { for (let i = 0; i < wheel.buckets.n; i++) { const a = th(t) + wheel.buckets.list[i].userData.a, an = Math.atan2(Math.sin(a), Math.cos(a)); if (an < .4 || an > 2.9) continue; for (let j = 0; j < 4; j++) { const emit = (te) => { const b = th(te) + wheel.buckets.list[i].userData.a, bn = Math.atan2(Math.sin(b), Math.cos(b)), u = sm(bn, .95, 1.25) * (1 - sm(bn, 1.75, 2.25)); if (u < .05) return null; const c = Math.cos(b), s = Math.sin(b), r = 1.30 + .02 * j; return [c * r - s * .16, s * r + c * .16, .055 + (j - 1.5) * .055, -s * .9 - .25, c * .3, .02 * (j - 1.5), .026 * Math.sqrt(u)]; }; str.stream({ emit, t, life: .34, rings: 12, floor: 1.05, seed: 90 + i * 4 + j, neck: .35 }); spray(drops, { emit, t, rate: 40, life: .34, floor: 1.05, spread: .3, seed: 90 + i * 4 + j, size: .006 }); } } }

  // ================================================================== cameras
  const spline = (t, K) => { if (t <= K[0][0]) t = K[0][0]; const n = K.length; if (t >= K[n - 1][0]) t = K[n - 1][0]; let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, o = []; for (let c = 1; c < 8; c++) { const d = (b[c] - a[c]) / h, m0 = i ? ((a[c] - K[i - 1][c]) / (a[0] - K[i - 1][0]) * h + d * (a[0] - K[i - 1][0])) / (h + a[0] - K[i - 1][0]) : d, m1 = i + 2 < n ? (d * (K[i + 2][0] - b[0]) + (K[i + 2][c] - b[c]) / (K[i + 2][0] - b[0]) * h) / (h + K[i + 2][0] - b[0]) : d; const u2 = u * u, u3 = u2 * u; o.push((2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * b[c] + (u3 - u2) * h * m1); } return { pos: V3(o[0], o[1], o[2]), tgt: V3(o[3], o[4], o[5]), fov: o[6] }; };
  // look at (x, y, z), v = metres from the top of the frame to the bottom there, seen from az (turned right) and el (raised)
  const M = (T, x, y, z, v, az, el, fov = 32) => { const d = v / 2 / Math.tan(fov * Math.PI / 360); return [T, x + Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, z + Math.cos(az) * Math.cos(el) * d, x, y, z, fov]; };
  // the opening take on its own clock u: down the row of ram pumps to the wheel; the last shot is the same take on u = t - D
  const U0 = st('look') - D, opening = (u) => spline(u, [[U0 - .1, .05, 1.10, 14.4, .10, .36, 0, 58], [0, .03, .78, 11.35, .14, .34, 0, 58], [1.1, .02, .66, 9.0, .20, .28, 0, 58], [2.3, .05, .62, 6.8, .24, .26, 0, 57], [3.4, .28, .62, 5.6, .42, .36, -.2, 56], [4.35, 1.7, 4.6, 4.6, 1.95, 4.8, -3.6, 56], [5.55, 5.0, 12.9, -.7, 2.75, 11.35, -7.3, 50]]);
  const wheelView = (T, v, az, el, x = .22, y = -.20) => M(T, x, y, 0, v, az, el, 26);
  function cameraFor(s, t) { const a = st(s), b = en(s), a_ = a - .05, b_ = b + .05, k = (...K) => spline(t, K);
    switch (s) {
      case 'rams': case 'climb': return opening(t);
      case 'look': return opening(t - D);
      case 'nomotor': return k(M(a_, .10, .0, 0, 2.5, .62, .16, 38), M(b_, .06, .0, 0, 2.25, .50, .14, 38));
      case 'novalve': return k(M(a_, .75, -.62, 0, 2.05, .20, .16, 36), M(b_, .66, -.66, 0, 1.85, .12, .14, 36));
      case 'nobang': return k([a_, -.66, .30, 7.55, .16, -.02, 0, 46], [b_, -.52, .34, 7.40, .16, .0, 0, 46]);
      case 'turning': return k(M(a_, .30, .20, 0, 5.7, .10, .08, 34), M(b_, .30, .20, 0, 5.2, .06, .08, 34));
      case 'buckets': return k(M(a_, -.05, .16, 0, 4.6, -.34, .10, 38), M(b_, -.05, .22, 0, 5.1, -.20, .10, 38));
      case 'never': return k(M(a_, -.05, .22, 0, 5.1, -.20, .10, 38), M(A.never1 + .35, .35, 1.7, 0, 7.4, -.02, .02, 42), M(b_, .85, 3.5, 0, 11.2, .04, -.02, 44));
      case 'swap': return k(M(a_, -.05, .55, 0, 5.7, -.26, .10, 34), M(A.swaps, .06, .50, 0, 5.5, -.10, .08, 32), M(b_, .12, .42, 0, 5.4, .0, .07, 30));
      case 'gulp': { const q = thGulp(t), f = 1, mx = Math.cos(q) * R0, my = Math.sin(q) * R0, w = sm(t, a - .1, A.mouth1 + .2) * (1 - .0 * sm(t, A.someair, b)); return k(M(a_, mix(.1, mx * .8, w), mix(-.1, my * .75 + .15, w), 0, mix(4.4, 2.7, w), .10 - .10 * w, .10, 30), M(b_, mix(.1, mx * .8, w), mix(-.1, my * .75 + .15, w), 0, mix(4.4, 2.7, w), 0, .10, 30)); }
      case 'walking': return k(wheelView(a_, 5.6, .0, .05, .02, .16), wheelView(b_, 5.25, .0, .05, .0, .20));
      case 'push': return k(wheelView(a_, 6.5, .10, .06, .55, .08), wheelView(b_, 6.4, .08, .06, .50, .08));
      case 'hold': return k(wheelView(a_, 6.4, .08, .06, .50, .08), wheelView(b_, 6.5, .05, .06, .45, .10));
      case 'spill': return k(wheelView(a_, 6.5, .05, .06, .45, .10), wheelView(b_, 5.9, -.02, .06, .10, .10));
      case 'wind': return k(M(a_, .06, .30, 0, 5.1, -.62, .13, 30), M(b_, .06, .32, 0, 4.9, -.44, .11, 30));
      case 'pass': return k(M(a_, .02, .30, 0, 4.75, .10, .05, 26), M(b_, .0, .33, 0, 4.45, .04, .05, 26));
      case 'stack': return k(M(a_, .55, 1.35, 0, 9.6, .10, .03, 36), M(b_, .62, 1.45, 0, 9.9, .10, .03, 36));
      case 'squeeze': return k(wheelView(a_, 5.6, .0, .05, .0, .16), wheelView(b_, 4.9, -.04, .05, .0, .24));
      case 'shrink': return k(M(a_, .06, .30, 0, 5.0, .60, .13, 30), M(b_, .06, .30, 0, 4.8, .44, .11, 30));
      case 'spiral': return k(M(a_, .02, .34, 0, 5.5, -.12, .03, 34), M(b_, .02, .32, 0, 4.9, -.04, .03, 34));
      case 'spins': return k(M(a_, .05, .42, -1.0, 5.2, .92, .22, 40), M(b_, .10, .34, -1.15, 4.7, 1.06, .20, 40));
      case 'wring': return k(M(a_, 0, .04, -1.64, 1.85, 1.42, .16, 34), M(b_, 0, .02, -1.65, 1.55, 1.50, .12, 34));
      case 'sleeve': return k(M(a_, 0, .0, -1.62, 1.75, 1.46, .10, 32), M(b_, 0, -.02, -1.62, 1.32, 1.50, .08, 32));
      case 'free': return k(M(a_, 0, -.02, -1.62, 1.32, 1.50, .08, 32), M(b_, 0, -.02, -1.60, 1.16, 1.44, .08, 32));
      case 'bubbles': return k([a_, 4.9, 4.4, 2.6, 2.05, 4.5, -4.2, 54], [A.helps, 5.0, 4.8, 2.4, 2.1, 4.7, -4.3, 54], [b_, 5.3, 9.6, 1.0, 2.5, 8.3, -5.6, 52]);
      case 'top': return k([a_, 5.9, 11.7, -2.6, 2.95, 10.35, -7.2, 44], [b_, 5.5, 11.6, -3.2, 2.98, 10.3, -7.3, 42]);
      case 'fills': return k(M(a_, .1, -.75, 0, 3.3, .12, .16, 36), M(b_, .2, -.72, 0, 3.1, .08, .16, 36));
      case 'pays': return k(M(a_, -.35, -.35, -.3, 3.7, -1.05, .17, 40), M(b_, -.25, -.40, -.3, 3.3, -.88, .15, 40));
      case 'farm': return k([a_, 6.2, 11.25, -7.8, 13.0, 9.9, -21, 50], [b_, 8.6, 10.75, -9.8, 13.9, 9.9, -21, 50]);
      case 'twenty': return k([a_, 6.6, 6.6, 13.0, 2.2, 5.9, -4.5, 52], [b_, 7.4, 7.6, 16.0, 2.3, 6.5, -4.5, 52]);
    } throw new Error('no camera for ' + s); }
  const scr = (x, y, z) => { const p = V3(x, y, z).project(camera); return [540 + 540 * p.x, 960 - 960 * p.y]; };
  const type = buildType({ ov, data, A, st, en, D, scr });

  // ================================================================== one frame
  const CUTSET = new Set(['gulp', 'walking', 'push', 'hold', 'spill', 'wind', 'pass', 'stack', 'squeeze', 'shrink', 'fills']), RAMSET = new Set(['rams', 'climb', 'look', 'nobang']), TH0 = 1.9;
  const SHADOW = { rams: [12, [0, .5, 4]], climb: [12, [1, 3, 0]], look: [12, [0, .5, 6]], nobang: [5, [0, 0, 5]], never: [9, [.8, 3, -1]], stack: [6, [.6, 1.4, -1]], bubbles: [7, null], top: [4, null], farm: [15, [13, 9, -17]], twenty: [11, [2, 4, -3]] };
  function thetaOf(s) { const a = st(s); if (['rams', 'climb', 'nomotor', 'novalve', 'nobang', 'turning'].includes(s)) return [(t) => TH0 + t, 1]; if (s === 'look') return [(t) => TH0 + t - D, 1]; if (s === 'buckets' || s === 'never') return [(t) => .9 * (t - 9), .9]; if (s === 'swap') { const e = en('swap'); return [(t) => thGulp(e) - (.55 * (e - t) + .55 * Math.max(0, 0)), .55]; } if (s === 'gulp' || s === 'walking') return [thGulp, W1]; if (s === 'push' || s === 'hold' || s === 'spill') return [thWeak, .95]; if (s === 'wind') return [thWind, 1]; if (s === 'shrink') return [thShr, 1];
    const PH = { pass: 3.6, stack: 3.6 + (st('stack') - st('pass')), squeeze: -2.1, spiral: thShr(st('spiral')), spins: 0, wring: 1.2, sleeve: .4, free: .4 + st('free') - st('sleeve'), bubbles: 0, top: 0, fills: -2.55, pays: .6, farm: 0, twenty: 1 }; if (s === 'squeeze') return [(t) => PH[s] + 4.5 * (t - a), 2]; return [(t) => PH[s] + (t - a), 1]; }
  let cur = null;   // the frame's own shot: focus belongs to it, never to a blur sample's on the other side of a cut
  function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = cur = shotAt(frameT), a = st(s), b = en(s), cam = cameraFor(s, t); camera.near = ['farm', 'twenty', 'never'].includes(s) ? .3 : .1; camera.fov = cam.fov; camera.position.copy(cam.pos); camera.up.set(0, 1, 0); camera.lookAt(cam.tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    if (typeOnly) { type.draw(t, s); return; }
    if (Q.get('type') !== 'none') type.draw(frameT, s);
    drops.begin(); str.begin(); const cut = CUTSET.has(s), u5 = s === 'look' ? t - D : t;
    // ---- light
    scene.environmentIntensity = .9; const sd = SUN, [sh, sc] = SHADOW[s] || [3.2, [.2, 0, -.4]], c = sc || [cam.tgt.x, cam.tgt.y, cam.tgt.z], K = sun.shadow.camera; if (K.right !== sh) { K.left = K.bottom = -sh; K.right = K.top = sh; K.near = 1; K.far = 120; K.updateProjectionMatrix(); } { const q = s === 'gulp' ? 4096 : 2048; if (sun.shadow.mapSize.x !== q) { sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.set(q, q); renderer.shadowMap.needsUpdate = true; } } /* the closest look at the pipe: finer, or its shadows end in steps */ sun.shadow.normalBias = sh * .0012; sun.shadow.bias = -.0004; sun.target.position.set(...c); sun.position.set(...c).addScaledVector(sd, 60);
    W.set.cull(camera, { target: c, dir: sd, half: sh }, cut ? .27 : 1e9); const u_ = s === 'look' ? t - D : t; W.set.sky.material.uniforms.uDrift.value = u_ * .004; W.set.sky.material.uniforms.uSun.value = sd; wU.uT.value = u_ + 40; wU.uWind.value = u_ / 6; W.set.cutOpen(cut);
    W.set.range.scale.y = .62;
    // ---- the wheel, its pipe and the water in it
    const [th, w] = thetaOf(s), an = th(t); wheel.group.rotation.z = an; stand.turning.rotation.z = an; stand.spin.rotation.z = an;
    const old = s === 'buckets' || s === 'never', swap = s === 'swap'; let n = 5, S = null, pressK = 0, H = 5.3; const pipeOn = !old;
    if (s === 'gulp' || s === 'walking') { n = 1; S = S1(an); H = .4; } else if (['push', 'hold', 'spill'].includes(s)) { n = 1; S = SW.at(t); H = HW(t); } else if (s === 'wind') { n = nWind(t); S = SWi.at(t); H = .35; } else if (['pass', 'stack', 'squeeze'].includes(s)) { n = 3; S = S3(an); H = 4.4; if (s === 'squeeze') for (const q of S.P) q.id += SQ; } else if (s === 'shrink') { n = nShr(t); S = SSh.at(t); H = HS(t); } else if (swap) { n = 1; S = null; H = -1; } else if (!old) S = S5(an);
    coil.group.visible = pipeOn; coil.U.uA1.value = swap ? cl(sm(t, A.pipe1 - .35, A.every1 - .15)) : 1; coil.group.visible = pipeOn && coil.U.uA1.value > .002; if (pipeOn) coil.set(n, S); wheel.clips(swap ? 1.02 * coil.U.uA1.value : old ? 0 : n); wheel.clip.visible = !old; wheel.scoop.visible = !old && (!swap || t > A.pipe1 - .45); { const k = swap ? sm(t, A.pipe1 - .45, A.pipe1 - .15) : 1; wheel.scoop.scale.setScalar(Math.max(.01, k)); }
    if (s === 'pass') pressK = sm(t, A.trapped - .1, A.passes); if (s === 'stack') pressK = 1; if (s === 'squeeze') pressK = 1; { const f = s === 'squeeze'; coil.U.uFocus.value = f ? FOC : 0; coil.U.uGlow.value = f ? sm(t, a + .05, a + .45) * mix(.45, 1, sm(t, A.squeezes, A.smaller2 + .3)) : 0; } if (s === 'push' || s === 'hold') pressK = .0; coil.U.uPress.value = pressK; coil.U.uPulseK.value = 0; if (s === 'pass') { const u = lin(t, A.passes - .1, A.little - .25); coil.U.uPulse.value = mix(.5, 3 * TAU + 1.2, u); coil.U.uPulseK.value = fadeWin(t, A.passes - .1, A.little - .2, .15) * .9; }
    // ---- the wheel before the pump
    wheel.buckets.group.visible = old || (swap && t < A.pipe1 + .6); trough.visible = old || (swap && t < A.swaps + .9); wheel.buckets.list.forEach((q, i) => { const a0 = q.userData.a, u = swap ? cl((t - A.swaps + .05 - .055 * i) / .75) : 0, e = u * u, r = 1.36 + 3.2 * e; q.position.set(Math.cos(a0) * r, Math.sin(a0) * r, .055 + 2.2 * e); q.rotation.set(1.6 * e, .8 * e, a0 + 1.4 * e); q.visible = u < 1; });
    trough.position.set(swap ? -4.2 * sm(t, A.swaps - .1, A.swaps + .9) ** 2 : 0, 0, 0);
    // ---- the stand, the sleeve and the pipe that has none yet
    const wr = s === 'wring' || s === 'spins', open = ['sleeve', 'free'].includes(s); hose.mesh.visible = wr; stand.whole.visible = !wr && !open; stand.half.visible = open; stand.inner.visible = !wr; hill.U.uS0.value = wr ? .17 : -9;
    if (wr) { const u = s === 'spins' ? .10 * lin(t, a, b) : mix(.10, 1, sm(t, a - .3, A.shut + .02)); hose.U.uTw.value = 11.5 * u; hose.U.uSh.value = sm(u, .22, .95); hose.U.uWob.value = .022 * sm(u, .45, 1); if (s === 'wring') { stand.turning.rotation.z = 1.2 + 11.5 * u; wheel.group.rotation.z = 1.2 + .9 * (t - a); }   // the wheel itself is out of the picture: at the hose's speed its shadow would flicker over the stone
    }
    // ---- the hill pipe
    let tankLev = 1.62; hill.group.visible = !old; let list = null; if (swap) list = []; else if (H < 5.25) list = column(Math.max(.05, s === 'spill' ? HV(t) : H)); else if (s === 'bubbles' || s === 'top') { const q = bubblesAt(t); list = q.list; } else list = slugsAt(u5); if (s === 'spins' || s === 'wring') list = []; slug.set(HL, list); hill.U.uLen.value = HL; stand.tube.U.uLen.value = HL;
    if (['rams', 'climb', 'look', 'twenty', 'turning'].includes(s)) outlet(u5, (te) => pours(VS * te + 60 * SP)); if (s === 'top' || (s === 'bubbles' && t > A.lighter)) outlet(t, (te) => { const q = bubblesAt(te); if (q.front < HL - .02) return 0; for (const [p, r] of q.list) if (HL > p && HL < r) return .9; return 0; });
    W.tank.userData.water.position.y = tankLev; W.tank.visible = true;
    // ---- marks
    D1.o.visible = D2.o.visible = false; for (const q of bars) q.g.visible = false;
    if (s === 'never') { const u = sm(t, A.never1 - .15, A.higher1 + .1); D1.set([-2.4, PAD + .03, -.2], [3.4, PAD + .03, -.2], u, .030); }
    const HX = 1.72, HZ = -2.42;
    if (s === 'hold' || s === 'spill') { const u = sm(t, A.hold1 - .15, A.hold1 + .35) * (s === 'spill' ? 1 - sm(t, A.spills - .1, A.spills + .2) : 1), P = S.P.length ? S.P.reduce((x, y) => (Math.abs(y.ya - y.yb) > Math.abs(x.ya - x.yb) ? y : x)) : null; if (P && u > 0) { const y0 = Math.min(P.ya, P.yb), y1 = Math.max(P.ya, P.yb); bars[0].set(.62, y0, mix(y0, y1, u), .12); bars[1].set(HX, 0, (y1 - y0) * u, HZ + .1); } }
    if (s === 'stack') { const P = S.P.filter((q) => q.ya - q.yb > .05).sort((x, y) => y.a - x.a).slice(0, 3); let base = 0; P.reverse().forEach((q, i) => { const h = q.ya - q.yb, u = sm(t, a + .10 + .30 * i, a + .62 + .30 * i), x0 = R0 + .22 + .0 * i, k = Math.sin(u * Math.PI) * .5; bars[i].set(mix(x0 - .145 * i, HX, u), mix(q.yb, base, u), mix(q.ya, base + h, u), mix(.12, HZ + .1, u) + k, mix(1, 1.9, u)); base += h + .05; }); }
    if (s === 'bubbles') D1.set([.9, HB, -3.4], [3.9, HB, -3.4], sm(t, a + .05, a + .7), .035);
    // ---- rams
    const rk = RAMSET.has(s); rams.visible = W.set.ramStones.visible = rk; if (rk) RS.forEach((r, i) => { if (s === 'nobang' && i !== 0) { r.g.visible = false; return; } r.g.visible = true; let bt = u5 * 1.0 + r.ph; const p = ((bt % 1) + 1) % 1; ram.setWaste(beat.waste(p)); ram.setCheck(beat.check(p)); r.src.forEach((o, j) => { const d = r.dst[j]; if (j && d) { d.position.copy(o.position); d.quaternion.copy(o.quaternion); } }); if (cam.pos.z > r.z - .3) fountain(r, bt, s === 'nobang' ? 18 : r.z > 8 ? 14 : 10); });
    // ---- water in the open air
    if (['rams', 'climb', 'look', 'nomotor', 'novalve', 'nobang', 'turning', 'buckets', 'never', 'swap', 'gulp', 'walking', 'push', 'hold', 'spill', 'wind', 'pass', 'squeeze', 'shrink', 'spiral', 'fills', 'pays', 'twenty'].includes(s)) wheelSpray(u5 + 50, (x) => th(x - 50 + (s === 'look' ? D : 0)), w, cut ? .2 : 9, ['pays', 'fills', 'nomotor'].includes(s) ? 1 : .7);
    if (old) pourBuckets(t, th, w); if (s === 'spill') mouthOut(t, th, w, (te) => (te < a - .1 ? 0 : cl(SW.at(te).spill / 1.4)));
    field.group.visible = ['farm', 'twenty', 'never'].includes(s); if (s === 'farm') field.set(t);
    str.commit(); drops.commit(); scene.updateMatrixWorld(true);
  }
  // ================================================================== lens
  const DOF = { rams: [2.6, 7], climb: null, look: [2.6, 7], nomotor: [2.4, 11], novalve: [1.6, 12], nobang: [1.6, 12], turning: [2.6, 8], buckets: [3, 9], never: null, swap: [2.6, 10], gulp: [1.3, 12], walking: [2.2, 10], push: [5, 8], hold: [6, 8], spill: [5, 8], wind: [2.2, 10], pass: [2.2, 10], stack: null, squeeze: [2.2, 10], shrink: [2.2, 10], spiral: [2.4, 10], spins: [2.6, 9], wring: [1.4, 12], sleeve: [.9, 13], free: [.9, 13], bubbles: [4, 7], top: [3, 9], fills: [1.8, 11], pays: [3, 8], farm: [11, 4], twenty: null };
  function look(t) { const s = cur || shotAt(t), c = cameraFor(s, t); let d = DOF[s], f = c.pos.distanceTo(c.tgt), k = 1; if (s === 'nobang') { f = mix(2.7, f, sm(t, st(s) + .28, st(s) + .62)); d = [1.9, 10]; } if (s === 'rams' || s === 'look') { const u = s === 'look' ? t - D : t; d = [mix(4.2, 2.4, sm(u, 1.5, 2.5)), 6]; f = mix(3.4, Math.max(2.5, c.pos.z - .1), sm(u, 1.2, 2.3)); k = sm(u, U0, U0 + .3) * 0 + 1; } return { dof: !d || Q.get('dof') === '0' ? undefined : { focus: f, range: d[0], max: d[1] * SS * k }, bloom: .08, bloomThreshold: 1.1, vignette: .18, exposure: 1.08 }; }
  // how far the picture moves while the shutter is open (pixels): the faster, the more blur samples, or every edge shows twice
  const cA = new THREE.PerspectiveCamera(45, 1080 / 1920, .1, 100), cB = cA.clone(), PQ = V3(0, 0, 0), aim = (c, q) => { c.fov = q.fov; c.position.copy(q.pos); c.lookAt(q.tgt); c.updateProjectionMatrix(); c.updateMatrixWorld(true); };
  const pxMove = (t) => { const s = shotAt(t), h = 1 / 240, q = cameraFor(s, t), f = q.pos.distanceTo(q.tgt); aim(cA, cameraFor(s, Math.max(st(s), t - h))); aim(cB, cameraFor(s, Math.min(en(s) - 1e-4, t + h))); let m = 0;
    const move = (p) => { PQ.copy(p).project(cA); const x = PQ.x, y = PQ.y; if (PQ.z > 1 || Math.abs(x) > 1.05 || Math.abs(y) > 1.05) return; PQ.copy(p).project(cB); m = Math.max(m, Math.sqrt(((PQ.x - x) * 540) ** 2 + ((PQ.y - y) * 960) ** 2)); };
    for (const x of [-.7, 0, .7]) for (const y of [-.7, 0, .7]) for (const d of [.8, 1, 2.5]) { PQ.set(x, y, .5).unproject(cA); move(PQ.sub(cA.position).normalize().multiplyScalar(f * d).add(cA.position).clone()); }
    if (s === 'rams' || s === 'look') for (const r of RS) for (const y of [0, .5, 1]) move(V3(r.x, RY + y, r.z)); return m; };
  const MOST = { gulp: 3 }, blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : Math.min(MOST[shotAt(t)] || 8, Math.max(2, Math.ceil(pxMove(t) / 2.4) + (t > A.swaps - .05 && t < A.swaps + 1.3 ? 4 : 0))));
  window.dbg = { pxMove, blurSamples, cam: (t) => cameraFor(shotAt(t), t), W, wheel, coil, hill, RS, HL, F0, sOfY, SW, SWi, SSh, S5, S3, S1, PTS, height: H_, drops, str, thGulp, thWeak, HW };
  return { scene, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .016, vignette: .20, bloom: .08, samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true, dofTaps: 48, exposure: 1 } };
}

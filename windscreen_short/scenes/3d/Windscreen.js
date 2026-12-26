// scenes/3d/Windscreen.js -- "In 1990, a pilot was sucked halfway out of his cockpit window at 17,000 feet, and he lived".
//   lib/jet.js      a white twin jet with real window holes          lib/cockpit.js  its flight deck, which can be cut open
//   lib/human.js, crew.js, acting.js   realistic people in uniform, their poses and performances
//   lib/sky.js      sky, clouds and fields flying past               lib/fx.js       wind streaks, mist, papers
//   lib/section.js  why a window stays in    lib/bolt.js  the two bolts and the nut    lib/hangar.js  the hangar at night, the runway
// The loop: 'last' runs people, sky and camera on the clock u = t - D, 'hook' on u = t: one take through frame 0.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp } from '/scenes/web/runtime.js';
import { makeEnv } from './lib/env.js';
import { loadHuman, loadBody, hairLights } from './lib/human.js';
import { loadCrew, Crew } from './lib/crew.js';
import { buildJet, LEFT, roofY } from './lib/jet.js';
import { buildCockpit } from './lib/cockpit.js';
import { Sky } from './lib/sky.js';
import { Air } from './lib/air.js';
import { Streaks, Puffs, Papers } from './lib/fx.js';
import { buildSection } from './lib/section.js';
import { makeBolt, makeNut, R_OK, R_THIN, PITCH } from './lib/bolt.js';
import { buildHangar, buildField, RACK } from './lib/hangar.js';
import { CAST, outside, seated, copilotFly, holder, pulled, running, fitting, comparing, mix, face, wob } from './lib/acting.js';

THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), COL = (c) => new THREE.Color(c);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, Q = new URLSearchParams(location.search);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const SS = Number(Q.get('ss') || 1.25), camera = new THREE.PerspectiveCamera(34, W / HH, 4, 12000);
  renderer.shadowMap.enabled = true; renderer.localClippingEnabled = true; await document.fonts.load('700 20px Gelasio');
  for (const c of CUTS) if (!Number.isFinite(c[1])) throw new Error('shot without a time: ' + c[0]);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1] - 1e-6) s = c; return s[0]; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1], endOf = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const lin = (t, a, b) => clamp01((t - a) / (b - a)), soft = (u) => u * u * (3 - 2 * u), sm = (t, a, b) => soft(lin(t, a, b)), bell = (t, a, b, c, d) => sm(t, a, b) * (1 - sm(t, c, d));
  const fadeWin = (t, a, b, f = 0.16) => Math.max(0, Math.min(ramp(t, a, a + f, ease.out), 1 - ramp(t, b - f, b, ease.inOut)));
  const C = (p, q, fov = 34, o = {}) => ({ pos: V3(...p), tgt: V3(...q), fov, ...o });
  const hermite = (t, K, n) => { let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const a = K[i - 1], b = K[i], h = b[0] - a[0], u = clamp01((t - a[0]) / h), m = (k, c) => { const p = K[Math.max(0, k - 1)], q = K[Math.min(K.length - 1, k + 1)]; return (q[c] - p[c]) / (q[0] - p[0]); };
    const u2 = u * u, u3 = u2 * u, v = []; for (let c = 1; c <= n; c++) v.push((2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * m(i - 1, c) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * m(i, c)); return v; };
  const spline = (t, K, o) => { const v = hermite(t, K, 7); return C(v.slice(0, 3), v.slice(3, 6), v[6], o); };
  const shake = (c, t, k) => { c.pos.add(V3(wob(t, 3.1, 1), wob(t, 3.7, 2), wob(t, 2.7, 3)).multiplyScalar(k)); c.tgt.add(V3(wob(t, 4.3, 4), wob(t, 3.9, 5), wob(t, 3.3, 6)).multiplyScalar(k * 0.9)); return c; };

  // ================================================================== the set
  const scene = new THREE.Scene(), sky = new Sky(renderer), day = sky.env(); scene.add(sky.mesh);
  const night = makeEnv(renderer, { top: '#23262b', mid: '#15171a', low: '#0a0a0b', boxes: [[[0.6, 0.8, 0.5], 0.28, '#ffe9c8', 5.0], [[-0.8, 0.7, 0.2], 0.2, '#ffe2bd', 2.6], [[0.1, 0.9, -0.8], 0.24, '#ffe9c8', 2.4]] }), studio = makeEnv(renderer, { top: '#c9cdd2', mid: '#8d8f93', low: '#6a6466', boxes: [[[0.75, 0.6, 0.75], 0.55, '#ffffff', 2.8], [[-1, 0.25, 0.35], 0.40, '#ffffff', 1.8], [[0, 1, -0.4], 0.5, '#ffffff', 1.4]] });
  const sun = new THREE.DirectionalLight('#fff1dc', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5; scene.add(sun, sun.target);
  const fill = new THREE.PointLight('#fff4e6', 9000, 0, 2); scene.add(fill); const spot = new THREE.SpotLight('#ffe6bf', 0, 0, 0.6, 0.6, 2); spot.castShadow = Q.get('nosh') !== '1'; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0004; spot.shadow.normalBias = 0.4; scene.add(spot, spot.target);
  const sunRange = (r) => { const c = sun.shadow.camera; if (c.right !== r) { c.left = c.bottom = -r; c.right = c.top = r; c.near = 50; c.far = 6000; c.updateProjectionMatrix(); sun.shadow.normalBias = r / 480; } };
  const jet = buildJet(), ck = buildCockpit(); scene.add(jet.group, ck.group);
  const HD = await loadHuman(), BD = await loadBody(), CR = await loadCrew(), P = {}, person = (k) => { if (!P[k]) { P[k] = new Crew(CR, HD, BD.T, CAST[k]); scene.add(P[k].group); } return P[k]; };
  const wind = new Streaks(130), mist = new Puffs(46), papers = new Papers(16); scene.add(wind.mesh, mist.mesh, papers.mesh);
  // the air that leaves: from the cabin through the door to the hole
  const crv = (L) => new THREE.CatmullRomCurve3(L, false, 'centripetal'), cache = new Map(), exits = (key, side) => (i, s, r) => { const k = key + i; let c = cache.get(k); if (!c) { const a = (r[0] - 0.5) * 2, b = (r[1] - 0.5) * 2, w = r[2]; const o = LEFT.W(a * 19, b * 17, 0), n = LEFT.n; cache.set(k, (c = crv([V3(a * 90, 40 + b * 75, -700 - 120 * w), V3(a * 60, 42 + b * 70, -330), V3(a * 26, 34 + b * 70, -80), V3(-6 + a * 30, 45 + b * 42, 0), V3(16 + a * 22, 66 + b * 20, 50).lerp(o, 0.35), o, o.clone().addScaledVector(n, 26), o.clone().addScaledVector(n, 46).add(V3(6 * a, 28, -46)), o.clone().addScaledVector(n, 60).add(V3(12 * a, 44, -190))]))); } return c.getPointAt(s); };
  const rushAir = new Air(exits('r'), { n: 84, K: 90, seed: 21, width: 2.0, speck: 1.4, specks: 420, gusts: 3 }); scene.add(rushAir.group); rushAir.U.uThin.value = 0.9;
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, .99999, 1.); }', fragmentShader: 'varying vec2 vU; void main(){ vec2 d = (vU - vec2(.5, .56)) * vec2(.5625, 1.); float r = length(d) / .62; gl_FragColor = vec4(mix(vec3(.80, .79, .78), vec3(.20, .21, .23), smoothstep(0., 1., r)), 1.); }' })); paper.frustumCulled = false; paper.renderOrder = -900; scene.add(paper);
  const S = {}; const build = {
    section() { const s = buildSection(); s.group.position.set(0, 0, 0); return { group: s.group, set: s.set }; },
    hangar() { const h = buildHangar(jet.GY); return { group: h.group, h, drv: driver() }; },
    field() { const f = buildField(jet.GY); return { group: f.group, f }; },
    bolts() { const g = new THREE.Group(), red = new THREE.MeshPhysicalMaterial({ color: '#ad0c18', roughness: 0.5, side: THREE.DoubleSide, clearcoat: 0.2 }), ok = makeBolt(R_OK), thin = makeBolt(R_THIN), n1 = makeNut({ red }), n2 = makeNut({ red }); for (const n of [n1, n2]) g.add(n); g.add(ok, thin); n1.position.x = -5.7; n2.position.x = 5.7; return { group: g, ok, thin }; },
    pair() { const g = new THREE.Group(), a = makeBolt(R_OK), b = makeBolt(R_THIN); a.scale.setScalar(0.1); b.scale.setScalar(0.1); g.add(a, b); g.traverse((o) => { if (o.material) { o.material.envMap = studio; o.material.envMapIntensity = 0.9; } }); return { group: g, a, b }; },
  }; const set = (n) => { if (!S[n]) { S[n] = build[n](); scene.add(S[n].group); } return S[n]; };
  function driver() { const g = new THREE.Group(), h = new THREE.Mesh(new THREE.CapsuleGeometry(1.5, 8, 8, 18), new THREE.MeshPhysicalMaterial({ color: '#a80d18', roughness: 0.35, clearcoat: 0.4 })), s = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 16, 14), new THREE.MeshPhysicalMaterial({ color: '#c9ccd0', roughness: 0.25, metalness: 1 })); s.position.y = -13; g.add(h, s); for (const m of [h, s]) m.castShadow = true; scene.add(g); return g; }
  const boltsOf = jet.left.children.filter((m) => m.isInstancedMesh); const BOLT = boltsOf[0]; for (let i = 0; i < 90; i++) BOLT.setColorAt(i, COL('#ffffff')); const boltBase = BOLT.material; const sixOk = new Set([7, 21, 38, 52, 66, 81]); // which six were the right width is not recorded

  // ================================================================== what is in each shot
  const IN = new Set(['legs', 'seat', 'yank', 'caught', 'run', 'frost', 'grip', 'kick', 'again', 'rush']), OUT = new Set(['hook', 'last', 'blowout', 'roofer', 'wind', 'breathe', 'black', 'sill', 'gap', 'landing']), HANG = new Set(['mech', 'match', 'count']);
  const uOf = (s, t) => (s === 'last' ? t - D : t);
  const HOOK = [[-3.4, 1500, 560, 1300, -30, 60, -300, 34], [-2.27, 900, 420, 760, 0, 90, -140, 34], [-0.9, 420, 262, 342, 20, 120, -8, 33], [0, 240, 206, 214, 24, 126, 13, 31], [1.5, 128, 214, 176, 21, 144, 12, 29], [2.4, 84, 220, 134, 20, 149, 12, 28], [3.3, 150, 196, 186, 26, 124, 28, 32], [4.1, 420, 240, 420, 26, 96, 20, 34], [5.0, 1180, 470, 1240, -20, 20, -520, 38], [5.9, 1330, 470, 1200, -20, 20, -560, 38], [6.6, 560, 210, 430, 30, 84, 20, 33], [7.13, 240, 108, 170, 40, 76, 44, 30], [7.6, 200, 98, 150, 42, 72, 46, 30]];
  const head = (c, a, b, fov, o = {}) => { const p = P.pilot, u = p.headPoint(0, 1, 0).sub(p.headPoint(0, 0, 0)).normalize(); return { pos: p.headPoint(...a), tgt: p.headPoint(...b), fov, up: u, near: 1.5, ...o }; };
  const nearFace = (o, fov, off = [0, 0, 0]) => { const f = P.pilot.headPoint(0, 77, 13); return { pos: f.clone().add(V3(...o)), tgt: f.add(V3(...off)), fov }; }, L3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));
  function cameraFor(s, t) {
    const a = startOf(s), b = endOf(s), u = lin(t, a, b), T = t - a;
    switch (s) {
      case 'hook': case 'last': return shake(spline(uOf(s, t), HOOK), uOf(s, t), 0.35);
      case 'legs': return shake(spline(t, [[a, -50, 84, 58, 26, 73, 50, 58], [a + 1.2, -43, 80, 61, 27, 71, 52, 55], [b, -36, 76, 63, 28, 69, 53, 52]], { near: 2 }), t, 0.45);
      case 'seat': return spline(t, [[a, -6, 82, 74, 48, 60, 4, 40], [a + 1.4, 4, 84, 73, 50, 62, 6, 34], [b, 14, 86, 72, 51, 64, 8, 29]], { near: 2 });
      case 'blowout': return shake(spline(t, [[a, 128, 168, 300, 32, 84, 76, 30], [A.off0, 140, 176, 320, 40, 92, 82, 33], [b, 156, 186, 340, 44, 100, 84, 36]]), t, 0.5 + 2.2 * sm(t, A.blew, A.blew + 0.1));
      case 'rush': return shake(spline(t, [[a, 980, 100, -110, 0, 44, -70, 32], [b, 860, 92, -30, 0, 52, -26, 32]]), t, 1.4);
      case 'yank': return shake(spline(t, [[a, -14, 76, -62, 48, 58, 30, 56], [A.hit + 0.4, -16, 78, -60, 46, 66, 38, 56], [b, -20, 72, -50, 38, 80, 58, 56]], { near: 2 }), t, 0.7 + 0.8 * bell(t, A.hit, A.hit + 0.1, A.hit + 0.8, A.hit + 1.4));
      case 'roofer': return shake(spline(t, [[a, -150, 196, 236, 24, 112, 50, 36], [A.onto, -146, 214, 214, 22, 118, 30, 35], [b, -132, 226, 190, 20, 120, 8, 33]]), t, 0.7 + 1.6 * bell(t, A.onto, A.onto + 0.08, A.onto + 0.3, A.onto + 0.7));
      case 'wind': return shake(nearFace(L3([104, 38, 92], [36, 62, 74], soft(u)), lerp(25, 21, u)), t, 0.2);
      case 'breathe': return shake(head(0, [lerp(17, 11, u), lerp(66.5, 68.5, u), lerp(45, 39, u)], [0.4, 75.6, 14], 22), t, 0.05);
      case 'black': return shake(head(0, [lerp(-10, -6, u), lerp(77, 80, u), lerp(62, 74, u)], [0, 78, 12], 24), t, 0.12);
      case 'caught': return shake(spline(t, [[a, -50, 70, -8, 40, 48, 58, 50], [A.caught, -34, 52, 4, 37, 30, 56, 40], [b, -26, 46, 12, 37, 26, 56, 36]]), t, 0.35);
      case 'run': return shake(spline(t, [[a, -16, 70, 88, 4, 62, -80, 46], [A.ran, -22, 76, 86, 8, 66, -60, 44], [A.grabbed + 0.2, -46, 80, 60, 24, 72, 26, 54], [b, -49, 80, 50, 24, 72, 40, 52]], { near: 2 }), t, 0.5);
      case 'frost': return shake(spline(t, [[a, -46, 80, 46, 14, 63, 54, 46], [A.arms, -36, 74, 52, 13, 59, 56, 40], [b, -28, 69, 56, 13, 58, 58, 36]], { near: 2 }), t, 0.35);
      case 'sill': return shake(nearFace(L3([92, 26, 84], [70, 36, 66], u), 27, [-2, 0, 0]), t, 0.2);
      case 'grip': return shake(spline(t, [[a, -46, 66, 66, 20, 75, 50, 46], [b, -36, 66, 68, 20, 75, 50, 42]], { near: 2 }), t, 0.3);
      case 'kick': return shake(spline(t, [[a, -64, 34, 26, 36, 62, 54, 58], [A.legs2, -60, 30, 28, 36, 54, 54, 54], [b, -54, 32, 32, 36, 54, 54, 50]]), t, 0.3);
      case 'gap': { const w = LEFT, d = lerp(256, 192, soft(u)), p = w.W(62 - 58 * u, 16 - 12 * u, d); return { pos: p, tgt: w.W(lerp(-3, 4, u), 3, 0), fov: 28, up: V3(0, 1, 0) }; }
      case 'plug': return spline(t, [[a, 74, 46, 214, 3, 8, -8, 37], [A.inside, 50, 34, 196, 1, 8, -7, 36], [A.tighter, 40, 26, 168, 0, 8, -6, 36], [b, 34, 24, 158, 0, 8, -6, 35]]);
      case 'bolted': return spline(t, [[a, -58, 40, 206, -2, 8, -7, 36], [A.outside1, -48, 34, 190, -2, 9, -7, 35], [A.bolts1, -40, 42, 118, -3, 25, -5, 32], [b, -36, 42, 104, -4, 28, -4, 31]]);
      case 'mech': return spline(t, [[a, -170, 118, 440, 52, 50, 116, 34], [A.mechanic, -96, 116, 340, 64, 74, 120, 30], [b, -76, 114, 312, 66, 78, 120, 29]]);
      case 'match': { const p = RACK.clone().add(V3(20, 0, 78)), fa = P.mechanic ? P.mechanic.headPoint(0, 74, 12) : p, k = sm(t, A.matched + 0.25, A.oldone + 0.1); return { pos: fa.clone().add(V3(30, -6, 92)).lerp(PALM_C.clone().addScaledVector(PALM_N, lerp(24, 19.5, u)).add(V3(0.2, 0, 0)), k), tgt: fa.clone().add(V3(0, -10, 0)).lerp(PALM_C.clone().add(V3(0, 0.4, 0)), k), fov: lerp(33, 26, k), near: 2 }; }
      case 'count': return { pos: LEFT.W(18 * (1 - u), -4, lerp(214, 196, soft(u))), tgt: LEFT.W(0, 7, 0), fov: 30, up: V3(0, 1, 0) };
      case 'thread': return C([lerp(11, -3, soft(u)), lerp(-9.5, -4, soft(u)), lerp(34, 80, soft(u))], [lerp(5.2, 0, soft(u)), lerp(-10.6, -7.2, soft(u)), 0], 32, { near: 1 });
      case 'landing': return spline(t, [[a, 1330, -40, 2050, 70, 70, -520, 32], [A.landed, 1080, -80, 1700, 50, 50, -380, 32], [A.outside2, 640, 80, 640, 24, 96, -10, 31], [b, 480, 170, 470, 24, 122, 6, 32]], { near: 20, far: 300000 });
      case 'again': return spline(t, [[a, 2, 84, 72.6, 48, 66, 4, 38], [b, 13, 86.5, 72, 50, 71, 7, 34]], { near: 2 });
    } throw new Error('no camera for ' + s);
  }

  // ================================================================== the people
  const E = {}; const pull = (t) => 0.02 * sm(t, A.rushing, A.hit) + 0.60 * soft(lin(t, A.hit - 0.05, A.hit + 1.55)) ;
  const calm = (t, o = {}) => seated(t, { w: { 'mouthSmile*': 0.05, 'eyeBlink*': Math.max(bell(t % 3.1, 0.9, 0.97, 1.0, 1.1), 0), ...(o.w || {}) }, look: o.look || {}, ...o });
  function people(s, t) {
    const on = (k, pose) => { const p = person(k); p.group.visible = true; p.pose(pose); return p; }, u = uOf(s, t), hold = (o) => on('steward', holder(t, o)); let cold = 0, scold = 0;
    ck.seats[0].position.z = ['seat', 'blowout', 'rush', 'yank', 'gap', 'again', 'mech', 'match', 'count'].includes(s) ? 0 : -27;
    const out = (o = {}) => on('pilot', outside(o.t ?? t, o)), fly = (o) => on('copilot', copilotFly(t, o));
    switch (s) {
      case 'hook': case 'last': out({ t: u, w: { 'eyeWide*': 0.55, browInnerUp: 0.65, jawOpen: 0.42 + 0.10 * wob(u, 0.8, 4), 'mouthStretch*': 0.35, 'eyeSquint*': 0.15, 'eyeBlink*': 0.75 * bell(u, 0.9, 1.0, 1.05, 1.2) + 0.6 * bell(u, 3.2, 3.3, 3.35, 3.5) } }); on('steward', holder(u)); on('copilot', copilotFly(u)); cold = 0.22; break;
      case 'legs': out(); hold({ w: { jawOpen: 0.25 + 0.1 * wob(t, 0.7, 2) } }); fly(); break;
      case 'seat': { const n = sm(t, A.windscreen - 0.15, A.windscreen + 0.1); on('pilot', calm(t, { look: { yaw: 0.10 - 0.28 * n + 0.06 * Math.sin(t * 0.9), pitch: 0.06 - 0.16 * n, gy: -0.10 + 0.14 * n, gx: -0.12 * n }, w: { browInnerUp: 0.6 * n, 'eyeWide*': 0.62 + 0.3 * n, 'browOuterUp*': 0.35 * n } })); fly(); break; }
      case 'blowout': { const n = sm(t, A.blew - 0.02, A.blew + 0.15); on('pilot', mix(calm(t), pulled(t, 0.10), n)); fly(); break; }
      case 'rush': on('pilot', pulled(t, 0.10 + 0.07 * sm(t, A.rushing, A.hit) + 0.01 * wob(t, 3, 1))); fly({ w: { 'eyeWide*': 0.8, jawOpen: 0.4 }, lean: -0.05 }); break;
      case 'yank': on('pilot', pulled(t, 0.16 + 0.50 * soft(lin(t, A.hit - 0.05, A.hit + 1.7)) + 0.06 * lin(t, A.hit + 1.7, endOf(s)))); fly({ look: { yaw: 0.7 }, w: { 'eyeWide*': 0.9, jawOpen: 0.5 } }); break;
      case 'roofer': on('pilot', pulled(t, 0.66 + 0.34 * ease.in(lin(t, startOf(s) - 0.15, A.onto + 0.02)) - 0.05 * bell(t, A.onto + 0.02, A.onto + 0.14, A.onto + 0.16, A.onto + 0.42), { k: 1.15 })); break;
      case 'wind': cold = 0.35 + 0.6 * sm(t, A.freezing, A.wind); out({ k: 1.2, w: { 'eyeSquint*': 0.7, 'eyeBlink*': 0.28 + 0.6 * bell(t, 20.5, 20.6, 20.68, 20.85), jawOpen: 0.32 + 0.12 * wob(t, 0.9, 1), 'mouthStretch*': 0.7, 'mouthUpperUp*': 0.35, 'browDown*': 0.4, browInnerUp: 0.3 } }); break;
      case 'breathe': case 'black': { cold = 1; const br = 0.5 + 0.5 * Math.sin((t - A.focus) * 5.2), go = s === 'black' ? sm(t, A.blacked - 0.35, A.blacked + 0.3) : 0; out({ k: s === 'black' ? 0.9 : 0.55, limp: go, w: { 'noseSneer*': 0.12 * br * (1 - go), flareL: 0.9 * br * (1 - go), flareR: 0.9 * br * (1 - go), jawOpen: (0.10 + 0.20 * (1 - br)) * (1 - go) + 0.16 * go, 'eyeSquint*': 0.6 * (1 - go), 'eyeBlink*': s === 'black' ? 0.35 + 0.65 * go : 0.35 + 0.1 * br, 'browDown*': 0.35 * (1 - go), browInnerUp: 0.4 * (1 - go), 'mouthStretch*': 0.25 * (1 - go) }, look: { roll: 0.28 * go } }); window.__br = br; break; }
      case 'caught': out({ limp: 1, k: 0.8 }); break;
      case 'run': { const g = sm(t, A.ran + 0.12, A.grabbed + 0.12), z = lerp(-330, -10, ease.out(lin(t, startOf(s) - 0.3, A.grabbed - 0.1)) * 0.35 + 0.65 * lin(t, startOf(s) - 0.3, A.grabbed - 0.05)), x = 40 * sm(z, -110, -20); const R = running(t, x, Math.min(z, -8), { v: 1 - 0.8 * sm(t, A.ran + 0.1, A.grabbed) }); on('steward', g > 0 ? mix(R, holder(t, { w: { jawOpen: 0.3 }, pull: bell(t, A.held1 - 0.1, A.held1 + 0.1, A.held1 + 0.2, A.held1 + 0.6) }), g) : R); out({ limp: 1 }); if (camera.position.z > 60 || true) fly(); break; }
      case 'frost': scold = sm(t, A.arms - 0.2, A.frostbite + 0.3); hold({ k: 1.25, w: { 'eyeSquint*': 0.7, 'mouthStretch*': 0.6, jawOpen: 0.12, 'browDown*': 0.6 } }); out({ limp: 1 }); fly(); break;
      case 'sill': cold = 1.15; out({ limp: 1, k: 0.75, w: { 'eyeBlink*': 1, jawOpen: 0.16 }, look: { roll: 0.30, yaw: 0.22 } }); hold(); fly(); break;
      case 'grip': scold = 0.6; hold({ look: { pitch: -0.30, yaw: -0.42 }, w: { 'eyeSquint*': 0.35, 'browDown*': 0.75, jawOpen: 0.05, 'mouthPress*': 0.6 } }); out({ limp: 1 }); fly(); break;
      case 'kick': { scold = 0.6; const k = sm(t, A.kick - 0.35, A.kick - 0.05), r = sm(t, A.kick - 0.2, A.kick + 0.05); out({ limp: 1 - 0.7 * k, kick: k }); hold({ k: 1 + k, look: { pitch: lerp(-0.05, -0.35, r), yaw: -0.2 }, w: { 'eyeWide*': 0.95 * r, browInnerUp: 0.9 * r, jawOpen: 0.12 + 0.35 * r, 'browDown*': 0.4 * (1 - r), 'eyeSquint*': 0.4 * (1 - r), 'mouthFrown*': 0.4 * (1 - r) } }); break; }
      case 'mech': { const p = on('mechanic', fitting(t)), g = S.hangar.drv, q = p.at('finger3-1.R', 0, 0, 0); void q; const h = p.groupP('finger2-1.R').lerp(p.groupP('finger5-1.R'), 0.35), e = LEFT.W(12, -14, 1.2), d = e.clone().sub(h).normalize(); g.visible = true; g.position.copy(h).addScaledVector(V3(0, -1, 0), 1.2).addScaledVector(d, -1); g.quaternion.setFromUnitVectors(V3(0, -1, 0), d); g.rotateY(t * 7); break; }
      case 'match': { const c = RACK.clone().add(V3(20, 0, 78)), k = sm(t, startOf(s) - 0.4, A.matched + 0.6), eye = sm(t, A.byeye - 0.1, A.byeye + 0.3); const p = on('mechanic', comparing(t, c, RACK.y, { up: lerp(0.86, 1, k), look: { pitch: 0.42, gx: 0.16 * Math.sin(t * 3.2), gy: -0.30, roll: 0.08 * Math.sin(t * 0.9) }, w: { 'eyeSquint*': 0.55 + 0.4 * eye } })); const q = S.pair, w = p.groupP('wrist.L'), f3 = p.groupP('finger3-1.L'), F = f3.clone().sub(w).normalize(), X = p.groupP('finger2-1.L').sub(p.groupP('finger5-1.L')), N = X.clone().cross(F).normalize(); if (N.y < 0) N.negate(); const up = V3(0, 0, -1).addScaledVector(N, N.z).normalize(), sx = up.clone().cross(N).normalize(), c0 = w.clone().lerp(f3, 0.80).addScaledVector(N, PALM); if (!q.fit) { p.group.updateMatrixWorld(true); const m = p.parts.handL, rc = new THREE.Raycaster(); m.boundingSphere = null; const hit = (a, b) => { const o = c0.clone().addScaledVector(sx, a).addScaledVector(up, b); rc.set(o.clone().addScaledVector(N, 9), N.clone().negate()); const h = rc.intersectObject(m)[0]; return h ? h.point.clone().sub(o).dot(N) : 0; }; q.fit = [[q.b, -1.25, 0.10], [q.a, 1.0, -0.07]].map(([o, d, r]) => [o, d, r, hit(d, 0.75), hit(d + Math.sin(r) * 1.6, -0.9)]); }
        for (const [o, d, r, h0, h1] of q.fit) { const roll = d < 0 ? 0.7 * Math.sin((t - A.byeye) * 5) * sm(t, A.oldone, A.byeye) : 0, dx = d + roll * 0.2, hd = c0.clone().addScaledVector(sx, dx).addScaledVector(up, 0.85).addScaledVector(N, h0 + 0.40), tp = c0.clone().addScaledVector(sx, dx + Math.sin(r) * 1.7).addScaledVector(up, -0.95).addScaledVector(N, h1 + 0.17), ax = hd.clone().sub(tp).normalize(), xx = ax.clone().cross(N).normalize(), zz = xx.clone().cross(ax); o.quaternion.setFromRotationMatrix(M4.makeBasis(xx, ax, zz)).multiply(QQ.setFromEuler(EU.set(0, roll * 5, 0))); o.position.copy(hd).addScaledVector(ax, 0.1); } PALM_C.copy(c0).addScaledVector(up, 0.1); PALM_N.copy(N).lerp(V3(0, 0, 1), 0.35).normalize(); break; }
      case 'landing': cold = 0.9; out({ limp: 1, k: 0.6, w: { 'eyeBlink*': 0.9, jawOpen: 0.14 } }); hold(); fly(); break;
      case 'again': { const g = sm(t, A.five - 0.35, A.five + 0.2); on('pilot', calm(t, { look: { yaw: -0.12 - 0.25 * g, pitch: 0.02, gy: -0.10, gx: -0.2 * g }, w: { 'mouthSmile*': 0.25 + 0.5 * g, 'eyeWide*': 0.62 - 0.1 * g, 'cheekSquint*': 0.25 * g, browInnerUp: 0.15 * g } })); fly(); break; }
    }
    if (P.pilot) { P.pilot.human.U.uCold.value = cold; P.pilot.W.uFrost.value = 0; frost(P.pilot, cold); } if (P.steward) { P.steward.human.U.uCold.value = scold * 0.85; frost(P.steward, scold * 0.6); }
  }
  const PALM = 1.7, PALM_C = V3(), PALM_N = V3(0, 1, 0);
  const tipOf = (p, f, h) => { const n = `finger${f}-3.L`, a = p.hd[p.bi[n]], b = p.tl[p.bi[n]], m = h === 'R' ? -1 : 1; return p.groupP(`finger${f}-3.${h}`, V3((b.x - a.x) * m, b.y - a.y, b.z - a.z)); };
  const frost = (p, v) => { for (const o of [p.human.hair, p.human.brow, p.human.lash]) if (o && o.U && o.U.uFrost) o.U.uFrost.value = 0.55 * Math.max(0, v - 0.55); };

  // ================================================================== overlay
  const plq = (html, cls = 'plq') => ov.el(html, 't ' + cls), T = {}; const L = [];
  const onBolt = (k) => { const v = S.pair[k].localToWorld(V3(0, 4.5, 0)).project(camera); return [540 + 540 * v.x, 960 - 960 * v.y - 34]; };
  const overHead = (k) => { const v = S.bolts[k].getWorldPosition(V3(0, 0, 0)).project(camera); return [Math.max(210, 540 + 540 * v.x), Math.max(300, 960 - 960 * v.y - 62)]; };   // over the bolt's head, and it stays with the bolt
  const put = (id, html, a, b, x, y, cls) => { const el = plq(html, cls); L.push({ el, a, b, x, y }); T[id] = el; };
  put('ft', '17,000 FEET', A.height - 0.05, A.lived - 0.1, 540, 400); put('ton', 'OVER 2 TONS<br>OF FORCE', A.over2, endOf('yank'), 540, 390, 'plq psm'); put('cold', '−17 °C', A.freezing, A.mph - 0.05, 540, 350); put('mph', '300 MPH WIND', A.mph, A.wind + 0.45, 540, 350);
  put('in', 'FITTED FROM<br>THE INSIDE', A.fitted1, A.so2 - 0.05, 540, 345); put('tight', 'PRESSURE PUSHES<br>IT TIGHTER', A.pushes, endOf('plug'), 540, 345, 'plq psm'); put('out', 'FITTED FROM<br>THE OUTSIDE', A.outside1 - 0.5, A.so3 - 0.02, 540, 345); put('only', 'ONLY THE BOLTS<br>HOLD IT', A.so3 + 0.1, endOf('bolted'), 540, 345, 'plq psm');
  put('lo', 'OUTSIDE', startOf('plug') + 0.2, endOf('bolted'), 250, 1540, 'tag'); put('li', 'CABIN', startOf('plug') + 0.2, endOf('bolted'), 830, 1540, 'tag');
  put('27', '27 HOURS EARLIER', startOf('mech') + 0.1, endOf('mech') - 0.02, 540, 380, 'plq psm'); put('old', 'OLD', A.oldone - 0.1, endOf('match'), () => onBolt('a'), 0, 'tag'); put('new', 'NEW', A.oldone - 0.1, endOf('match'), () => onBolt('b'), 0, 'tag'); put('thin', '0.026 INCH<br>THINNER', A.byeye + 0.05, endOf('match'), 540, 360, 'plq psm'); put('n84', '84 OF 90', A.n84 - 0.1, endOf('count'), 540, 310);
  put('ok', 'RIGHT BOLT', A.threads - 0.1, endOf('thread'), () => overHead('ok'), 0, 'tag'); put('bad', 'TOO THIN', startOf('thread') + 0.1, A.grip + 0.22, () => overHead('thin'), 0, 'tag'); put('five', '5 MONTHS LATER', A.five - 0.35, endOf('again'), 540, 380, 'plq psm');
  function overlay(t) { for (const l of L) { const k = t >= l.a && t < l.b ? fadeWin(t, l.a, l.b, 0.14) : 0; if (l.el === T.n84) l.el.textContent = `${Math.round(84 * sm(t, A.n84 - 0.1, A.n84 + 0.62))} OF 90`; const xy = typeof l.x === 'function' ? (k > 0 ? l.x() : [0, 0]) : [l.x, l.y]; ov.place(l.el, xy[0], xy[1], { anchor: 'c', opacity: k, dy: 18 * (1 - k) }); } }

  // ================================================================== one frame
  const M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion(), EU = new THREE.Euler(), HASH = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  async function update(t, { frameT = t } = {}) {
    const s = shotAt(frameT), a = startOf(s), b = endOf(s), u = uOf(s, t), inside = IN.has(s), air = inside || OUT.has(s), hang = HANG.has(s), sec = s === 'plug' || s === 'bolted', land = s === 'landing';
    if (sec) set('section'); if (hang) set('hangar'); if (land) set('field'); if (s === 'thread') set('bolts'); if (s === 'match') set('pair');
    for (const [k, v] of Object.entries(S)) v.group.visible = (k === 'section' && sec) || (k === 'hangar' && hang) || (k === 'field' && land) || (k === 'bolts' && s === 'thread') || (k === 'pair' && s === 'match'); if (S.hangar) S.hangar.drv.visible = false;
    for (const p of Object.values(P)) p.group.visible = false; const showJet = air || s === 'mech' || s === 'count'; jet.group.visible = ck.group.visible = showJet; jet.gear.visible = land || hang; jet.far.visible = !inside || s === 'rush';
    const wingsFar = ['wind', 'breathe', 'black', 'sill']; if (wingsFar.includes(s)) jet.far.visible = true;
    people(s, t); const cam = cameraFor(s, t);
    // light
    const E1 = hang ? night : sec || s === 'thread' ? studio : day; if (scene.environment !== E1) scene.environment = E1; const sd = sky.U.uSun.value; sunRange(land ? 1700 : s === 'hook' || s === 'last' ? 420 : sec ? 90 : s === 'thread' ? 26 : 240);
    if (sec) { sun.position.set(-60, 120, 190); sun.target.position.set(0, 0, -10); } else if (s === 'thread') { sun.position.set(30, 40, 60); sun.target.position.set(0, -8, 0); } else { sun.target.position.set(land ? 0 : 20, land ? -80 : 60, land ? -700 : 0); sun.position.copy(sun.target.position).addScaledVector(sd, land ? 3000 : 900); }
    sun.visible = !hang; sun.intensity = sec ? 2.2 : s === 'thread' ? 2.4 : 2.4; scene.environmentIntensity = hang ? (s === 'match' ? 0.75 : 0.6) : inside ? 0.55 : sec ? 0.75 : s === 'thread' ? 0.9 : 0.72; fill.visible = inside || s === 'match' || s === 'mech'; fill.intensity = s === 'match' ? 6500 : s === 'mech' ? 1.1e6 : s === 'run' ? 6500 : s === 'caught' ? 17000 : 9500; fill.color.set(s === 'match' ? '#f3f1ee' : hang ? '#ffe2bd' : '#fff4e6'); fill.position.copy(s === 'mech' ? V3(700, 420, -500) : s === 'match' ? RACK.clone().add(V3(-70, 150, 150)) : s === 'run' ? V3(-70, 92, 30) : ['caught', 'kick', 'frost', 'grip'].includes(s) ? V3(-60, 86, 24) : V3(-20, 88, -44));
    spot.visible = hang; if (hang) { const m = s === 'match'; spot.color.set(m ? '#fbf6ef' : '#fff0dc'); spot.intensity = m ? 42000 * (1 - 0.12 * Math.max(0, wob(t, 2.2, 3)) * sm(t, A.bad - 0.2, A.bad)) : s === 'count' ? 260000 : 330000; spot.angle = m ? 0.235 : 0.55; spot.position.copy(m ? RACK.clone().add(V3(70, 250, 170)) : s === 'count' ? V3(190, 210, 330) : V3(-40, 270, 400)); spot.target.position.copy(m ? RACK.clone().add(V3(20, 152, 92)) : V3(60, 70, 110)); }
    hairLights(scene, COL(hang ? '#2a2724' : inside ? '#4a4e54' : '#5a6068'));
    // the windscreen and its bolts
    const G = jet.left; G.position.set(0, 0, 0); G.quaternion.identity(); G.visible = ['seat', 'gap', 'again', 'mech', 'count', 'blowout'].includes(s); let red = 0;
    const lift = (d, q, v) => { const o = LEFT.o; G.quaternion.copy(q); G.position.copy(o).sub(o.clone().applyQuaternion(q)).add(d); void v; };
    if (s === 'blowout') { const f = Math.max(0, t - A.blew), n = LEFT.n; if (f > 0) lift(n.clone().multiplyScalar(190 * f).add(V3(40 * f, 40 * f, -190 * f * f)), QQ.setFromEuler(EU.set(-3.4 * f, 1.5 * f, 2.2 * f)).clone());  }
    if (s === 'gap') { const f = sm(t, A.come - 0.25, b + 0.1), n = LEFT.n; lift(n.clone().multiplyScalar(66 * f).add(V3(38 * f, -30 * f, 0)), QQ.setFromEuler(EU.set(0.30 * f, 0.42 * f, 0.05 * f)).clone()); }
    if (s === 'count') { for (let i = 0; i < 90; i++) { const k = sixOk.has(i) ? 0 : sm(t, A.n84 - 0.1 + 0.70 * (i / 90), A.n84 + 0.02 + 0.70 * (i / 90)); BOLT.setColorAt(i, COL('#ffffff').lerp(COL('#ff0a12'), k)); red = Math.max(red, k); } BOLT.instanceColor.needsUpdate = true; BOLT.scale.setScalar(1); } else if (E.red) { for (let i = 0; i < 90; i++) BOLT.setColorAt(i, COL('#ffffff')); BOLT.instanceColor.needsUpdate = true; } E.red = red > 0; void boltBase;
    ck.cut(s === 'rush' ? 80 : null, [jet.paint]); ck.group.userData.lamps.color.setRGB(1.6, 1.55, 1.45);
    const door = ck.door, doorOn = !['legs', 'caught', 'run', 'frost', 'sill', 'grip', 'kick', 'landing', 'hook', 'last', 'yank', 'roofer', 'wind', 'breathe', 'black'].includes(s); door.visible = doorOn; door.rotation.set(0, 0, 0); door.position.set(32, -55, -72); if (s === 'rush') { const f = Math.max(0, t - A.rushing + 0.28); door.rotation.x = Math.min(1.12, 7.5 * f * f + 1.2 * f); door.position.z = -72 + 26 * Math.min(1, f * 2.2); door.rotation.z = 0.06 * Math.min(1, f * 3); }
    // the yokes answer the hands; the captain's is knocked forward (it was: the jet dived)
    const yk = ck.yokes; yk[0].rotation.x = ['legs', 'caught', 'run', 'frost', 'grip', 'kick', 'hook', 'last', 'sill'].includes(s) ? 0.10 + 0.02 * wob(t, 2.2, 5) : 0; yk[0].userData.wheel.rotation.z = 0; yk[1].userData.wheel.rotation.z = 0;
    // sky
    sky.mesh.visible = air || sec; paper.visible = s === 'thread'; const alt = s === 'kick' ? 260 : land ? 120 : 2100;
    camera.fov = cam.fov; camera.near = cam.near ?? 4; camera.far = cam.far ?? (s === 'mech' ? 9000 : 12000); camera.position.copy(cam.pos); camera.up.copy(cam.up || V3(0, 1, 0)); camera.lookAt(cam.tgt); if (cam.roll) camera.rotateZ(cam.roll); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    if (sky.mesh.visible) sky.update(camera, { uX: 3000 + 190 * u, uAlt: alt, uCover: s === 'kick' ? 0.30 : 0.43 });
    if (land) { const f = S.field.f; f.U.uZ.value = 60000 + 6200 * (t - a) - 500 * (t - a) ** 2; const td = A.landed - 0.15, h = t < td ? 150 * (td - t) + 60 * (td - t) ** 2 : 5 * Math.exp(-(t - td) * 5) * Math.abs(Math.sin((t - td) * 14)); jet.group.position.y = ck.group.position.y = h; for (const p of Object.values(P)) p.group.position.y = h; const pitch = -0.055 * (1 - sm(t, td + 0.2, b + 0.5)); void pitch; for (const w of jet.gear.userData.wheels) w.rotation.x = 124 * Math.max(0, t - td); camera.position.y += 0; } else if (jet.group.position.y) { jet.group.position.y = ck.group.position.y = 0; for (const p of Object.values(P)) p.group.position.y = 0; }
    // wind over the hull
    const wOn = ['hook', 'last', 'roofer', 'wind', 'breathe', 'black', 'sill'].includes(s); wind.mesh.visible = wOn; if (wOn) { const big = s === 'hook' || s === 'last'; wind.fill((i) => { const x = -90 + 230 * HASH(i, 1), h = 5 + 62 * HASH(i, 2) ** 1.5, sp = 900 + 700 * HASH(i, 3), z = 330 - (((HASH(i, 4) * 640 + u * sp) % 640) + 640) % 640, zz = Math.min(150, z), y0 = roofY(x, zz) - (z > 150 ? (z - 150) * 0.35 : 0), y1 = roofY(x, zz - 30) - (z > 150 ? (z - 180) * 0.35 : 0), l = 26 + 46 * HASH(i, 5); return [V3(x, y0 + h, z), V3(0, (y1 - y0) / 30, -1).normalize().multiplyScalar(l), 0.10 + 0.22 * HASH(i, 6), (0.16 + 0.34 * HASH(i, 7)) * (big ? 0.8 : 1)]; }); }
    // air leaving, papers, mist, breath, tyre smoke
    const rushK = s === 'rush' ? 1 : s === 'yank' ? 0.8 * (1 - 0.5 * sm(t, A.tons, b)) : s === 'blowout' ? 0.7 * sm(t, A.blew, A.blew + 0.1) : 0; rushAir.set(t * 2.6, rushK); rushAir.U.uW.value = s === 'rush' ? 3.0 : 1.3; rushAir.U.uNr.value = s === 'yank' ? 14 : 0;
    const pOn = s === 'rush' || s === 'yank'; papers.mesh.visible = pOn; if (pOn) { const path = exits('p'); papers.fill(t, (i) => { const t0 = A.rushing - 0.45 + 1.9 * HASH(i, 11), v = clamp01((t - t0) / (0.85 + 0.5 * HASH(i, 12))), q = path(i, 0.16 + 0.80 * v * v * (0.6 + 0.4 * v), [HASH(i, 13), HASH(i, 14), HASH(i, 15), 0]); const k = t < t0 || v >= 0.98 ? 0.0001 : Math.max(0.0001, sm(q.distanceTo(cam.pos), 34, 60)); return M4.compose(q, QQ.setFromEuler(EU.set(9 * v + i, 7 * v + i * 2, 5 * v + i * 3)), V3(k, k, k)).clone(); }); }
    const mOn = ['blowout', 'rush', 'yank', 'breathe', 'landing', 'hook', 'last'].includes(s) && !(s === 'hook' || s === 'last'); mist.mesh.visible = mOn; if (mOn) { mist.U.uCol.value.set('#ffffff'); mist.U.uDark.value.set(s === 'landing' ? '#9a9c9f' : '#c3cad2');
      if (s === 'landing') { const td = A.landed - 0.15; mist.fill(t, (i) => { const sd = i % 2 ? 1 : -1, t0 = td + 0.42 * HASH(i, 31), f = t - t0; return [V3(sd * (215 + 30 * (HASH(i, 32) - 0.5)) + 40 * f * (HASH(i, 33) - 0.5), jet.GY + 26 + 120 * Math.max(0, f) ** 0.6 * HASH(i, 34), -1510 - 900 * Math.max(0, f) ** 0.8), 40 + 210 * Math.max(0, f) ** 0.6, i + f, f > 0 ? 0.55 * Math.exp(-f * 1.6) : 0]; }); }
      else if (s === 'breathe') { const p = P.pilot; mist.fill(t, (i) => { const per = 1.208, t0 = Math.floor((t - A.focus) / per) * per + A.focus + 0.62 + 0.28 * HASH(i, 41), f = t - t0, ff = f < 0 ? f + per : f, sd = i % 2 ? 1 : -1, o = p.headPoint(sd * 1.0, 76.2, 16.6), dir = p.headPoint(sd * 2.4, 74.4, 18.6).sub(o); const w = V3((HASH(i, 42) - 0.5) * 6, 5 + 5 * HASH(i, 43), -58).multiplyScalar(ff * ff * 3.2); return [o.add(dir.multiplyScalar(1.6 * Math.min(1, ff * 6))).add(w), 1.0 + 11 * ff, i * 2.4, i < 16 && ff < 0.42 ? 0.10 * sm(ff, 0, 0.04) * (1 - sm(ff, 0.12, 0.42)) : 0]; }); }
      else { const path = exits('m'), k0 = A.blew, amt = s === 'blowout' ? 0.22 : s === 'rush' ? 0.42 * (1 - 0.4 * sm(t, A.hit - 0.6, A.hit)) : 0.15 * (1 - sm(t, A.hit, A.hit + 0.8)); mist.fill(t, (i) => { const ph = (HASH(i, 21) + (t - k0) * (0.55 + 0.5 * HASH(i, 22))) % 1, q = path(i, 0.30 + 0.68 * Math.max(0, ph), [HASH(i, 23), HASH(i, 24), HASH(i, 25), 0]); return [q, 22 + 34 * HASH(i, 26) * (s === 'blowout' ? 1.2 : 1), i * 1.7 + t * 1.3, t > k0 ? amt * sm(ph, 0, 0.12) * (1 - sm(ph, 0.8, 1)) : 0]; }); } }
    // the cut walls, the bolts
    if (s === 'plug') S.section.set(t, 'plug', { pane: 46 * (1 - sm(t, a + 0.35, A.inside + 0.15)), push: sm(t, A.pushes - 0.25, A.pushes + 0.1), amount: 0.35 + 0.65 * sm(t, A.so2, A.pushes) });
    if (s === 'bolted') S.section.set(t, 'bolted', { pane: 42 * (1 - sm(t, a + 0.3, A.outside1 + 0.1)), screw: lin(t, A.outside1 + 0.05, A.so3 + 0.1), push: sm(t, A.so3 + 0.1, A.so3 + 0.4), strain: sm(t, A.bolts1 - 0.15, A.bolts1 + 0.15) });
    if (s === 'thread') { const q = S.bolts, inn = 1 - sm(t, a - 0.2, A.thin + 0.05), slip = ease.in(lin(t, A.threads + 0.25, b + 0.1)); const turn = (n, x, d) => { n.position.set(x, d, 0); n.rotation.y = d / PITCH * 2 * Math.PI; }; turn(q.ok, -5.7, 2.2 * inn + 0.05 * Math.max(0, wob(t, 3, 1)) * sm(t, A.threads, A.grip)); q.thin.position.set(5.7 + 0.05 * wob(t, 2.6, 2) * sm(t, A.thin, A.threads), 17 * slip, 0); q.thin.rotation.set(0.05 * wob(t, 2.2, 5) * slip, 0, 0.004 * wob(t, 2.9, 6) + 0.05 * wob(t, 2.9, 6) * slip); }
    scene.updateMatrixWorld(true); overlay(frameT);
  }
  const DOF = { seat: [30, 9], blowout: [90, 5], yank: [130, 5], roofer: [120, 5], wind: [26, 9], breathe: [9, 13], black: [22, 10], legs: [70, 8], caught: [60, 8], run: [130, 6], frost: [34, 9], sill: [40, 9], grip: [34, 9], kick: [70, 7], gap: [120, 5], mech: [220, 6], match: [4.2, 16], count: [120, 4], thread: [26, 7], again: [28, 10], plug: [120, 4], bolted: [90, 4] };
  function look(t) {
    const s = shotAt(t), c = cameraFor(s, t), d = DOF[s]; let f = c.pos.distanceTo(c.tgt); const dir = c.tgt.clone().sub(c.pos).normalize(), depth = (p) => p.clone().sub(c.pos).dot(dir); if (['wind', 'breathe', 'black', 'sill', 'seat', 'again'].includes(s) && P.pilot) f = depth(P.pilot.headPoint(0, 77.5, 15)); if (s === 'grip' && P.steward) f = depth(P.steward.headPoint(0, 77.5, 14));
    if (s === 'match') { const k = sm(t, A.matched + 0.5, A.oldone); const pb = depth(PALM_C), pf = P.mechanic ? depth(P.mechanic.headPoint(0, 78, 14)) : pb; f = lerp(pf, pb, k); d[0] = lerp(26, 6, k); }
    const bk = s === 'black' ? sm(t, A.blacked - 0.1, endOf(s) - 0.05) : 0; return { dof: Q.get('dof') === '0' || !d ? undefined : { focus: Math.max(1, f), range: d[0], max: d[1] * SS }, bloom: 0.10, bloomThreshold: 1.15, vignette: 0.25 + 0.6 * bk, exposure: (IN.has(s) ? 1.12 : HANG.has(s) ? 1.05 : s === 'plug' || s === 'bolted' || s === 'thread' ? 1.0 : 0.98), fade: s === 'black' ? 0.97 * bk : s === 'caught' ? 0.97 * (1 - sm(t, startOf(s), startOf(s) + 0.3)) : 0, fadeColor: '#0a0304' };
  }
  const fast = new Set(['blowout', 'rush', 'yank', 'roofer', 'landing']), blurSamples = (t) => { const s = shotAt(t); return Number(Q.get('mb') || (fast.has(s) ? 4 : ['hook', 'last', 'wind', 'breathe', 'black', 'sill'].includes(s) ? 3 : 2)); };
  window.dbg = { V3, cam: (t) => cameraFor(shotAt(t), t), shot: shotAt, S, P, A, jet, ck, scene, renderer, THREE };
  window.shaderErrors = () => { const o = []; for (const p of renderer.info.programs) { const d = p.diagnostics; if (d && !d.runnable) o.push([p.name, (d.fragmentShader?.log || d.programLog || '').slice(0, 400), (d.vertexShader?.log || '').slice(0, 300)]); } return o; };
  return { get scene() { return scene; }, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, samples: 2, shutter: 0.5, jitter: Q.get('jit') !== '0', shadowOnce: true, grain: 0.018, vignette: 0.25, bloom: 0.10, bloomThreshold: 1.15, exposure: 1.0, dofTaps: 30, bg: '#0a0304' } };
}

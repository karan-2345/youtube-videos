// scenes/3d/Jellyfish.js -- "This tiny jellyfish can return to an earlier stage of its life": 16 shots, one story.
//   lib/medusa.js     the animal: a glassy bell, its stomach, 84 simulated tentacles, and its way back into a ball
//   lib/reef.js       the rock it lives on, polyps that grow, bud and send out roots
//   lib/water.js      the dark sea and its light           lib/finger.js     a drop of sea on a little finger's nail
//   lib/butterfly.js  a butterfly folds back into a caterpillar      lib/cells.js   a muscle cell becomes a nerve cell
//   lib/dish.js       the lab bench with the magnifier     lib/fish.js       the end most of them meet
// The loop: 'home' runs the hero, the water and the camera on the clock u = t - D, 'turn' on u = t: one take through frame 0.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { WU, buildWater } from '/scenes/3d/lib/water.js';
import { Medusa, REST, pulse, surge } from '/scenes/3d/lib/medusa.js';
import { buildReef, Colony, ground } from '/scenes/3d/lib/reef.js';
import { buildFinger } from '/scenes/3d/lib/finger.js';
import { buildButterfly } from '/scenes/3d/lib/butterfly.js';
import { buildCells } from '/scenes/3d/lib/cells.js';
import { buildDish, N_AT } from '/scenes/3d/lib/dish.js';
import { Fish } from '/scenes/3d/lib/fish.js';

// a non-finite or absurd pixel (a rare shading singularity) never becomes a black dot in a bloom halo
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), EU = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, P = data.palette, Q = new URLSearchParams(location.search);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const SS = Number(Q.get('ss') || 1.5), camera = new THREE.PerspectiveCamera(30, W / HH, 0.2, 500);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1] - 1e-6) s = c; return s[0]; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1], endOf = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const a0 = startOf('inball');
  const lin = (t, a, b) => clamp01((t - a) / (b - a)), soft = (u) => u * u * (3 - 2 * u), sm = (t, a, b) => soft(lin(t, a, b));
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(ramp(t, a, a + f, ease.out), 1 - ramp(t, b - f, b, ease.inOut)));
  const C = (px, py, pz, tx, ty, tz, fov = 30, roll = 0) => ({ pos: V3(px, py, pz), tgt: V3(tx, ty, tz), fov, roll });
  /** one smooth curve through [time, px, py, pz, tx, ty, tz, fov]: never stops at a key (cubic Hermite, uneven times) */
  const hermite = (t, K, n) => { let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const a = K[i - 1], b = K[i], h = b[0] - a[0], u = clamp01((t - a[0]) / h), m = (k, c) => { const p = K[Math.max(0, k - 1)], q = K[Math.min(K.length - 1, k + 1)]; return (q[c] - p[c]) / (q[0] - p[0]); };
    const u2 = u * u, u3 = u2 * u, v = []; for (let c = 1; c <= n; c++) v.push((2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * m(i - 1, c) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * m(i, c)); return v; };
  const spline = (t, K) => C(...hermite(t, K, 7));

  // ================================================================== how the animal moves
  const PT = 1.15;                                                              // one stroke of the bell, in seconds
  const swimS = (p, x = {}) => ({ ...REST, c: pulse(p), c2: pulse(p - 0.07), ...x });
  /** r 0 -> 1: tentacles pulled in, bell folds, clover, ball */
  const revS = (r, p, x = {}) => { const s = (a, b) => sm(r, a, b), k = 1 - s(0.05, 0.3); return { ...REST, ...x, c: pulse(p) * k, c2: pulse(p - 0.07) * k, len: (x.len ?? 1) * (1 - 0.97 * s(0.05, 0.55)), fold: s(0.15, 0.6), clover: s(0.25, 0.55) * (1 - 0.8 * s(0.7, 1)), ball: s(0.55, 0.95), milk: Math.max(x.milk || 0, s(0.3, 0.9)), man: 1 - 0.68 * s(0.4, 0.95), dens: 1 + s(0.1, 0.6), wrinkle: (x.wrinkle || 0) * (1 - s(0.5, 0.9)) }; };
  /** a path that follows the way the bell points: tilt(u) -> Euler, step mm per stroke; pinned at u = 0 */
  const swimPath = (u0, u1, tilt, step, at0, stroke = PT) => { const n = Math.ceil((u1 - u0) * 120), T = new Float32Array((n + 1) * 3), p = V3(0, 0, 0), ax = V3(), q = new THREE.Quaternion(), e = new THREE.Euler(); for (let i = 0; i <= n; i++) { T.set([p.x, p.y, p.z], i * 3); const u = u0 + i / 120; e.set(...tilt(u)); ax.set(0, 1, 0).applyQuaternion(q.setFromEuler(e)); p.addScaledVector(ax, step * (surge((u + 1 / 120) / stroke) - surge(u / stroke))); }
    const get = (u) => { const f = Math.min(n - 1e-3, Math.max(0, (u - u0) * 120)), i = Math.floor(f), k = f - i; return V3(...[0, 1, 2].map((c) => T[i * 3 + c] * (1 - k) + T[i * 3 + 3 + c] * k)); }, o = at0.clone().sub(get(0)); return (u) => get(u).add(o); };

  // ================================================================== the sets, built when a shot first needs them
  const Y = ground(0, 0), S = {}, own = () => new THREE.Scene(), UP = V3(0, 1, 0);
  // the hero: one take from u = -4.4 (the end of the film) through frame 0 to the polyp in the hook
  const HT = [A.ret - 0.12, A.earlier + 0.14], hTilt = (u) => [lerp(0.55, 0.22, sm(u, -4.4, -0.8)), 0, lerp(-1.12, -0.32, sm(u, -4.4, -0.8))], hPath = swimPath(-6.4, 3, hTilt, 1.75, V3(0, Y + 6.6, 0));
  const heroPose = (u) => { const r = lin(u, HT[0], HT[1]), k = sm(u, HT[0] + 0.05, HT[1] + 0.02), a = hPath(u), sh = sm(u, A.stage - 0.12, A.life - 0.05); a.lerp(V3(0, Y + 0.02, 0), k); const q = EU(...hTilt(u)).slerp(new THREE.Quaternion(), sm(u, HT[0], HT[1] - 0.1)); return { pos: a, quat: q, scale: lerp(1, 0.40, sh), alpha: 1 - sm(u, A.stage + 0.45, A.life), S: revS(r, u / PT) }; };
  // sinking and curling up on the rock
  const sk = [startOf('sink'), A.floor2 - 0.15], cr = [A.pulls - 0.10, A.ball + 0.05];
  const sinkPose = (t) => { const k = lin(t, sk[0] - 0.4, sk[1]), y = lerp(12.5, 1.05, 1 - (1 - k) ** 1.7) - 1.0 * sm(t, A.pulls + 0.3, A.shrinks + 0.5), r = lin(t, cr[0], cr[1]), p = (t - sk[0]) / (PT * 1.25), w = 1 - sm(t, sk[1] - 0.5, sk[1] + 0.6); return { pos: V3(0.75 * Math.sin(t * 1.1) * w, Y + y, 0.5 * Math.cos(t * 0.9) * w), quat: EU(0.16 * w + 0.05, 0, (0.26 * Math.sin(t * 1.3) + 0.10) * w), scale: 1, S: revS(r, p, { wrinkle: 0.55, starve: 0.25, milk: 0.12 }) }; };
  const ballPose = (t) => ({ pos: V3(0, Y + 0.02, 0), quat: new THREE.Quaternion(), scale: lerp(1, 0.30, sm(t, A.roots + 0.1, A.polyp2)), alpha: 1 - sm(t, A.becomes + 0.1, A.polyp2 + 0.1), S: revS(1, 0) });
  // the young one that leaves its polyp and grows up
  const bornAt = A.young - 0.10, yTilt = (t) => [0.20, 0, -0.26 + 0.14 * Math.sin(t * 0.9)];
  const keep = (m, clips) => { const o = {}; for (const [k, a] of Object.entries(clips)) { m.clip(...a); o[k] = m.C; } m.use = (k) => { m.C = o[k]; }; return m; };
  const build = {
    async reef() {
      const scene = own(), w = buildWater(), rf = await buildReef(renderer), hero = keep(new Medusa({ nt: 84, seed: 3 }), { turn: [heroPose, -4.6, 4.6], sink: [sinkPose, sk[0] - 0.1, endOf('curl') + 0.1, { floor: (x, z) => ground(x, z) + 0.04 }], ball: [ballPose, startOf('root') - 0.1, startOf('root') + 0.3] }); scene.add(w.group, rf.group, hero.group);
      const one = new Colony({ polyps: [{ x: 0, z: 0, h: 2.7, lean: 0.12, az: 0.6, s: 0.92 }], roots: [] });
      const nor = new Colony({ polyps: [{ x: 0, z: 0, h: 4.2, lean: 0.15, az: 0.5, buds: [{ s: 0.86, az: 2.6 }, { s: 0.70, az: 0.2 }] }, { x: -2.6, z: -1.6, h: 3.2, lean: 0.3, az: 2.9, buds: [{ s: 0.8, az: 0.4 }] }, { x: 2.7, z: -2.2, h: 3.6, lean: 0.25, az: 0.1, buds: [{ s: 0.84, az: 2.9 }] }], roots: [[[0, 0], [-1, -0.4], [-1.9, -0.9], [-2.6, -1.6], [-4, -2.2], [-5.5, -2]], [[0, 0], [1, -0.7], [1.9, -1.2], [2.7, -2.2], [3.6, -3.4], [5.5, -3.8]], [[0, 0], [0.4, 0.9], [1.4, 1.6], [2.6, 1.9], [3.4, 2.8]]] });
      const PL = [[0, 0, 3.9, 0.12, 0.5], [-2.3, -0.9, 3.3, 0.25, 2.9], [2.4, -1.4, 3.6, 0.22, 0.2], [-0.9, -3.4, 4.2, 0.18, 4.2], [-4.3, -3.0, 3.4, 0.25, 3.0], [4.4, -4.0, 3.7, 0.2, 5.8], [1.5, 1.7, 2.7, 0.22, 1.0]].map(([x, z, h, lean, az], i) => ({ x, z, h, lean, az, buds: [{ s: 0.84, az: az + 2.2 + i }, { s: 0.68, az: az - 0.9 + i }] }));
      const cop = new Colony({ polyps: PL, roots: [[[0, 0], [-1.1, -0.2], [-2.3, -0.9], [-3.3, -2.2], [-4.3, -3.0], [-6, -3.2]], [[0, 0], [1.2, -0.5], [2.4, -1.4], [3.3, -2.9], [4.4, -4.0], [6.4, -4.3]], [[0, 0], [-0.3, -1.4], [-0.9, -3.4], [-1.2, -5.2]], [[0, 0], [0.7, 0.9], [1.5, 1.7], [2.8, 2.6]], [[-2.3, -0.9], [-3.4, 0.1], [-4.6, 0.6]]] });
      for (const c of [one, nor, cop]) { scene.add(c.group); c.group.visible = false; }
      const kid = new Medusa({ nt: 8, seed: 21, tl: 2.6 }); scene.add(kid.group); kid.group.visible = false; const kids = []; const sh = [new Fish(), new Fish(), new Fish(), new Fish(), new Fish()]; for (const f of sh) { scene.add(f.group); f.group.visible = false; }
      return { scene, w, rf, hero, one, nor, cop, kid, kids, sh };
    },
    async sea() {
      const scene = own(), w = buildWater(), c0 = startOf('three') - 0.1, c1 = endOf('three') + 0.1, qA = EU(0.22, 0, -0.30), qB = EU(0.12, 0, 0.34), qC = EU(0.18, 0, -0.16);
      const a = keep(new Medusa({ nt: 84, seed: 5 }), { three: [(t) => ({ pos: V3(-1.9, 4.25 + 0.35 * surge((t + 0.3) / 1.3) - 0.35 * (t + 0.3) / 1.3 + 0.10 * (t - c0), 0), quat: EU(0.10, 0, -0.24 + 0.06 * Math.sin(t * 2.2)).multiply(EU(0, -2.55, 0)), scale: 0.95, S: swimS((t + 0.3) / 1.3, { wound: 1, milk: 0.05 }) }), c0, c1], wild: [(t) => { const e = A.eaten, k = sm(t, e - 0.20, e + 0.03), p = V3(0, -0.9 + 0.35 * surge(t / PT) - 0.35 * startOf('wild1') / PT, 0); return { pos: p.lerp(mouthAt(Math.max(t, e - 0.03)), k), quat: EU(0.2, 0, -0.3 - 0.9 * k), scale: lerp(1, 0.32, k), alpha: 1, S: swimS(t / PT) }; }, startOf('wild1') - 0.1, A.eaten + 0.2] });
      const b = keep(new Medusa({ nt: 84, seed: 8 }), { three: [(t) => ({ pos: V3(2.65, 0.05 + 0.3 * surge(t / 1.7) - 0.3 * t / 1.7, 0.4), quat: qB, scale: 0.86, S: swimS(t / 1.7, { starve: 1, wrinkle: 0.25, len: 0.7 }) }), c0, c1], sick: [(t) => { const u = t - startOf('sick'); return { pos: V3(0.5 * Math.sin(u * 1.2), 1.4 - 1.25 * u, 0), quat: EU(0.35 + 0.25 * u, 0, 0.35 + 0.30 * Math.sin(u * 1.4)), scale: 1, S: swimS(0.45 + 0.10 * Math.sin(u * 2.4), { wrinkle: 0.95, milk: 0.55, starve: 0.55, len: 0.8, dens: 1.3 }) }; }, startOf('sick') - 0.1, endOf('sick') + 0.1, { flow: () => V3(0, 0.5, 0) }] });
      const c = keep(new Medusa({ nt: 84, seed: 3 }), { three: [(t) => ({ pos: V3(-1.85, -4.55 + 0.2 * surge(t / 2) - 0.2 * t / 2, 0), quat: qC, scale: 1, S: swimS(t / 2, { wrinkle: 1, milk: 0.20, starve: 0.2, dens: 1.15 }) }), c0, c1], again: [oldPose, startOf('again') - 0.1, endOf('again') + 0.1] });
      const e = keep(new Medusa({ nt: 80, seed: 13, eggs: true }), { grow: [growPose, startOf('grow') - 0.1, endOf('grow') + 0.1] });
      const ball = keep(new Medusa({ nt: 24, hi: true, seed: 6 }), { again: [(t) => ({ pos: ringAt(1).add(V3(0, -0.55 * 1.1, 0)), quat: EU(0, t * 0.3, 0), scale: 1.1 * sm(t, A.because1 + 0.05, A.because1 + 0.55), S: revS(1, 0) }), startOf('again') - 0.1, startOf('again') + 0.2] });
      const kid = keep(new Medusa({ nt: 8, seed: 21, tl: 2.6 }), { again: [(t) => ({ pos: ringAt(3).add(V3(0, -0.8 + 0.15 * surge(t / 0.8) - 0.15 * t / 0.8, 0)), quat: EU(0.2, 0, -0.35), scale: 0.54 * sm(t, A.start + 0.42, A.start + 0.9), S: swimS(t / 0.8) }), startOf('again') - 0.1, endOf('again') + 0.1] });
      const pol = new Colony({ polyps: [{ x: 0, z: 0, y: 0, h: 2.5, lean: 0.14, az: 0.4, s: 0.95 }], roots: [] }); pol.group.position.copy(ringAt(2)).add(V3(0.1, -1.75, 0)); pol.group.scale.setScalar(0.74);
      const f = new Fish(); f.group.scale.setScalar(FS); scene.add(w.group, a.group, b.group, c.group, e.group, ball.group, kid.group, pol.group, f.group); void qA; return { scene, w, a, b, c, e, ball, kid, pol, f, all: [a.group, b.group, c.group, e.group, ball.group, kid.group, pol.group, f.group] };
    },
    async finger() { const f = buildFinger(renderer), m = keep(new Medusa({ nt: 60, seed: 5, tl: 2.6 }), { on: [(t) => ({ pos: f.seat.clone().add(V3(0.7 + 0.25 * Math.sin(t * 1.3), 0.12 * Math.sin(t * 2) - 0.5, 0.4 + 0.2 * Math.cos(t * 1.1))), quat: EU(0.5, 0, -0.5 + 0.12 * Math.sin(t * 1.5)), scale: 0.74, S: swimS(t / 0.95) }), startOf('nailcu') - 0.1, endOf('nailcu') + 0.1] }); f.scene.add(m.group); return { ...f, m }; },
    async fly() { return buildButterfly(renderer); },
    async cells() { return buildCells(renderer); },
    async dish() { return buildDish(renderer, { cyc, t0: startOf('dish') - 0.1, t1: endOf('dish') + 0.1 }); },
  };
  const RING = 3.35, RC = V3(0, 1.05, 0), ringAt = (i) => V3(RC.x + RING * 0.80 * Math.sin(i * Math.PI / 2), RC.y + RING * Math.cos(i * Math.PI / 2), 0);
  function oldPose(t) { const a = startOf('again'), k = sm(t, A.because1 - 0.05, A.start + 0.25), dn = sm(t, a, A.because1 + 0.1), g = sm(t, A.again1 - 0.15, A.again1 + 0.35), y0 = -1.0 - 1.9 * dn; const to = ringAt(0).add(V3(0.15, -0.35, 0)); return { pos: V3(0, y0, 0).lerp(to, k), quat: EU(0.18 + 0.30 * dn * (1 - k), 0, lerp(-0.16 - 0.45 * dn, -0.25, k)), scale: lerp(1.15, 0.56, k), S: swimS(t / lerp(2, 1.15, k), { wrinkle: 1 - k, milk: 0.2 * (1 - k), starve: 0.2 * (1 - k), dens: 1.15, c: undefined, ...(() => { const p = k > 0.5 ? t / PT : t / 2; return { c: pulse(p) * Math.abs(2 * k - 1), c2: pulse(p - 0.07) * Math.abs(2 * k - 1) }; })() }) }; void g; }
  const gPath = swimPath(-3, 4, (u) => yTilt(u), 1.5, V3(-0.1, 0, 0), 1.0), gT = (t) => t - A.growup;
  function growPose(t) { const g = sm(t, A.growup - 0.75, A.growup_e + 0.25), d = sm(t, A.die2 - 0.18, endOf('grow') + 0.35), u = gT(t), p = gPath(u); p.y -= 2.6 * d; return { pos: p, quat: EU(0.20 + 0.7 * d, 0, yTilt(u)[2] - 0.8 * d), scale: lerp(0.36, 1, g), spawn: lin(t, A.breed - 0.12, A.die2 + 0.25), down: V3(0.1, -1, 0.1), S: swimS(u, { young: 1 - g, len: lerp(0.62, 1, g), eggs: sm(t, A.growup_e, A.breed - 0.1), milk: 0.5 * d, wrinkle: 0.9 * d, starve: 0.7 * d, c: pulse(u) * (1 - d), c2: pulse(u - 0.07) * (1 - d) }) }; }
  const cyc = (t) => 10 * Math.pow(lin(t, A.japan + 0.05, A.twoy + 0.30), 1.30);
  // the wings start almost shut, beat, then hold open and trembling on "torn wing" until the folding takes over
  const wingOpen = (t, a) => { const beat = 1 - 0.24 * sm(t, A.torn - 0.05, A.torn + 0.45) - 0.42 * (1 - sm(t, A.torn - 0.30, A.torn + 0.12)) * (1 + Math.cos((t - a) * 10.4)), shake = 0.035 * Math.sin(t * 34) * fadeWin(t, A.torn, A.fold, 0.15), rest = 0.76 + 0.096 * Math.cos((t - a) * 3.6); return lerp(beat - Math.abs(shake), rest, sm(t, A.fold - 0.25, A.fold + 0.16)); };
  // the fish: out of the dark, past the jellyfish, away again; its mouth arrives exactly on the word "eaten"
  const FS = 0.50, FK = [[-2.7, 13, 9, -100], [-1.7, 5, 6.5, -66], [-0.8, -5.5, 3.2, -32], [-0.28, -6.2, 1.6, -10.5], [0, 0.6, 1.3, 0.4], [0.38, 12, 2.4, 6.5], [0.9, 31, 5, 11]];
  const fishAt = (t) => V3(...hermite(t - A.eaten, FK, 3)), fishQ = (t) => { const d = fishAt(t + 0.02).sub(fishAt(t - 0.02)).normalize(), x = d, z = V3().crossVectors(x, UP).normalize(), y = V3().crossVectors(z, x); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
  function mouthAt(t) { return fishAt(t).add(V3(-4.6, -1.0, 0).applyQuaternion(fishQ(t))); }             // fishAt is where the lips are
  // a few fish drift past the hero in the last shot, all one way
  const SH = [[-13, 11.5, -46, 0.30, 0.2, 8], [-24, 7.6, -52, 0.27, 1.7, 8.5], [-7, 17.5, -62, 0.32, 3.1, 7.5], [-33, 14.0, -56, 0.26, 4.4, 9], [-22, 21, -70, 0.34, 5.2, 8]];

  const NEED = { turn: 'reef', stalk1: 'reef', sink: 'reef', curl: 'reef', root: 'reef', copy: 'reef', home: 'reef', nailcu: 'finger', flutter: 'fly', inball: 'cells', dish: 'dish' };
  const set = async (n) => (S[n] ||= await build[n]());
  const SEA = { uSunC: new THREE.Color('#FFEBD2').multiplyScalar(2.6), uUp: new THREE.Color('#9A9C96'), uMid: new THREE.Color('#222B2E'), uLow: new THREE.Color('#120E0B'), uGlowC: new THREE.Color('#F1DEC2') };
  const seaLight = () => { for (const k in SEA) WU[k].value.copy(SEA[k]); WU.uSun.value.set(0.35, 0.86, -0.37).normalize(); WU.uTilt.value = 0; WU.uRays.value = 1; WU.uGlowK.value = 1; WU.uHaze.value = 0.030; WU.uSnowA.value = 1; WU.uBok.value = 1; };

  // ================================================================== cameras
  const TAKE = [[-4.6, -13, Y + 6.2, 42, -3.7, Y + 3.5, -2, 31], [-3.0, -7.5, Y + 6.3, 34, -2.0, Y + 4.6, -1, 30.5], [-1.4, -0.6, Y + 7.2, 26, -0.6, Y + 6.3, 0, 30], [0, 3.8, Y + 8.5, 22, 0.05, Y + 7.8, 0, 30], [1.1, 5.0, Y + 9.7, 21.3, 0.45, Y + 9.3, 0, 30], [1.75, 5.2, Y + 10.2, 20.6, 0.5, Y + 10.2, 0, 30], [2.12, 5.0, Y + 8.4, 20, 0.25, Y + 7.6, 0, 30], [2.55, 4.4, Y + 4.7, 19.4, 0, Y + 2.8, 0, 30], [3.2, 3.4, Y + 4.3, 19.2, 0, Y + 2.1, 0, 30], [4.6, 1.8, Y + 4.7, 19.6, 0, Y + 2.95, 0, 30]];
  function cameraFor(s, t) {
    const a = startOf(s), b = endOf(s);
    switch (s) {
      case 'turn': return spline(t, TAKE);
      case 'home': return spline(t - D, TAKE);
      case 'nailcu': return spline(t, [[a - 0.4, 11, 41, 42, 0, 4.0, 3.6, 30], [A.nail, 7.5, 34, 32, 0.1, 5.2, 2.0, 30], [b + 0.4, 3.0, 27, 24.5, 0.3, 6.2, 0.6, 30]]);
      case 'three': return spline(t, [[a - 0.4, 1.4, -0.2, 50, 0, -1.35, 0, 30], [b + 0.4, -0.6, -0.8, 44.5, 0, -1.25, 0, 30]]);
      case 'again': return spline(t, [[a - 0.4, 0.8, 0.4, 26, 0, -1.1, 0, 30], [A.because1, 0.4, 0.2, 29, 0, -1.4, 0, 30], [A.start + 0.2, 0, 0, 38, 0, 0.35, 0, 30], [b + 0.4, 0, 0, 36.5, 0, 0.35, 0, 30]]);
      case 'flutter': return spline(t, [[a - 0.5, 8, -4, 214, 0, -17, 0, 30], [A.torn, 0, -8, 186, 0, -16.5, 0, 30], [A.fold + 0.4, -4, -11, 158, 0, -16.5, 0, 30], [A.turnb, -2, -12, 136, 0, -18, 0, 30], [A.cater, 4, -8, 136, 3.0, -11.5, 0, 30], [b + 0.4, 12, 3, 140, 10.5, 0, 0, 30]]);
      case 'stalk1': return spline(t, [[a - 0.5, -8.5, Y + 2.0, 30, 1.5, Y + 3.4, 0, 30], [A.polyp1, -2.5, Y + 4.4, 21.5, 0, Y + 4.4, 0, 30], [A.floor1, 1.5, Y + 5.4, 20.5, 0, Y + 5.1, 0, 30], [A.buds1 + 0.2, 1.2, Y + 6.2, 17, -0.25, Y + 5.6, 0, 30], [b, 0.4, Y + 9.4, 17.5, -0.6, Y + 9.4, 0, 30], [b + 0.4, 0.3, Y + 10.8, 18, -0.6, Y + 10.8, 0, 30]]);
      case 'grow': { const y = gPath(gT(Math.min(t, A.die2))).y, k = lin(t, a, b); return C(lerp(1.6, 3.2, k), y * 0.97 + 1.9 + 0.8 * k - 1.0 * sm(t, A.die2 - 0.1, b + 0.3), lerp(16, 22, soft(k)) + 5 * sm(t, A.die2 - 0.35, b + 0.2), 0.25, y * 0.97 + 1.45, 0, 30); }
      case 'sink': { const y = (tt) => sinkPose(tt).pos.y, yy = 0.5 * (y(t - 0.15) + y(t + 0.25)); return C(lerp(5.5, 3.2, lin(t, a, b)), yy + lerp(4.4, 2.6, sm(t, a, b)), lerp(24.5, 20.5, sm(t, a, b)), 0, yy + 1.75, 0, 30); }
      case 'curl': return spline(t, [[a - 0.4, 5.6, Y + 6.8, 20.0, 0.0, Y + 3.0, 0, 30], [A.shrinks, 4.0, Y + 5.2, 16.0, 0, Y + 1.95, 0, 30], [b + 0.4, 1.8, Y + 3.2, 11.0, 0, Y + 0.85, 0, 30]]);
      case 'root': return spline(t, [[a - 0.4, 2.0, Y + 3.4, 11.4, 0, Y + 0.85, 0, 30], [A.thatball, 0.6, Y + 4.0, 13.4, 0, Y + 1.05, 0, 30], [A.becomes, -1.0, Y + 4.8, 20.5, 0, Y + 2.4, 0, 30], [b + 0.4, -2.2, Y + 5.6, 27, 0, Y + 4.6, 0, 30]]);
      case 'inball': return spline(t, [[a - 0.5, 20, 30, 640, 0, 0, 0, 30], [a + 0.3, 17, 24, 480, 0, 0, 0, 30], [A.oldcells + 0.05, 10, 10, 190, 0, 0, 0, 30], [A.acell + 0.2, 0, 3, 128, 0, 0.5, 0, 30], [A.could, -4, 0, 116, 0, 1.0, 0, 30], [A.nerve_e, 0, 0, 146, 0, 3, 0, 30], [b + 0.4, 9, 5, 158, 0, 5, 0, 30]]);
      case 'copy': return spline(t, [[a - 0.4, -5.5, Y + 4.6, 24, 0, Y + 4.0, -1, 30], [A.buds2, -3.0, Y + 5.6, 25, 0, Y + 5.2, -1, 30], [b + 0.4, 2.5, Y + 10.5, 33, 0, Y + 10.4, -1, 30]]);
      case 'dish': return spline(t, [[a - 0.4, -18, 78, 188, 0, 53, 0, 30], [A.japan, -9, 82, 226, 0, 48.5, 0, 30], [b + 0.4, 7, 85, 246, 0, 46.8, 0, 30]]);
      case 'wild1': return spline(t, [[a - 0.4, 2.5, 1.2, 25, 0, 1.3, 0, 30], [A.wild, 0.5, 1.4, 31, 0, 1.5, 0, 30], [b + 0.4, -2.0, 1.2, 35, 0.4, 1.6, 0, 30]]);
      case 'sick': return spline(t, [[a - 0.4, 2.4, 1.8, 22, 0, 2.6, 0, 30], [b + 0.4, 0.8, -0.2, 24.5, 0, 0.7, 0, 30]]);
    }
  }

  // ================================================================== overlays
  const el = {
    ttl: ov.el('IT CAN GROW<br>YOUNG AGAIN', 't title hk'), spc: ov.el('TURRITOPSIS DOHRNII', 't pill'), tl: ov.el('TIME-LAPSE', 't pill'),
    sz: ov.el('UNDER 5 mm<i>ACROSS WHEN FULLY GROWN</i>', 't mid plq'), hur: ov.el('HURT', 't mid2'), sta: ov.el('STARVING', 't mid2'), old: ov.el('OLD', 't mid2'),
    ovr: ov.el('IT STARTS OVER', 't mid'), bfl: ov.el('A BUTTERFLY<br>IN REVERSE', 't mid'), bfn: ov.el('REAL BUTTERFLIES CAN\u2019T DO THIS', 't pill'),
    mst: ov.el('MOST JELLYFISH', 't mid2'), ths: ov.el('THIS ONE', 't mid2'), s0: ov.el('POLYP', 't sub'), s1: ov.el('YOUNG', 't sub'), b1: ov.el('BALL', 't sub'), s2: ov.el('ADULT', 't sub'), s3: ov.el('DEATH', 't sub'),
    day: ov.el('DAY 1', 't mid'), mus: ov.el('MUSCLE CELL', 't mid2 plq'), ner: ov.el('NERVE CELL', 't mid2 plq'), trn: ov.el('TRANSDIFFERENTIATION<i>ONE KIND OF CELL TURNS INTO ANOTHER</i>', 't mid2 plq tdf'),
    cop: ov.el('IDENTICAL COPIES', 't mid'), jpn: ov.el('SHIRAHAMA, JAPAN', 't pill'), ten: ov.el('10 TIMES<i>IN 2 YEARS</i>', 't mid plq'), drw: ov.el('MAGNIFIED \u00b7 TIME-LAPSE', 't pill'),
    imm: ov.el('NOT TRULY<br>IMMORTAL', 't mid'), eat: ov.el('EATEN', 't mid'), ill: ov.el('ILL', 't mid'),
  };
  const path = ov.line('rgba(248,243,234,0.45)', 5), prog = ov.line('#F8F3EA', 7), mark = ov.dot('#CB9468', 17), stops = [0, 1, 2, 3].map(() => ov.dot('#F8F3EA', 9)), arcs = [0, 1, 2, 3].map(() => [ov.line('#F8F3EA', 7), ov.line('#F8F3EA', 7)]);
  const put = (k, x, y, o, anchor = 'c', dy = 0) => { ov.place(el[k], x, y, { anchor, opacity: o, dy }); };
  const BX = [150, 410, 670, 930], BY = 372;
  /** the line of life: at 0 polyp, 1 young, 2 adult, 3 death; from -> at drawn bright */
  const life = (o, from, at, dir) => { if (o <= 0) return; const X = (v) => lerp(BX[0], BX[3], v / 3); path.setAttribute('points', `${BX[0]},${BY} ${BX[3]},${BY}`); path.setAttribute('opacity', o); prog.setAttribute('points', `${X(from)},${BY} ${X(at)},${BY}`); prog.setAttribute('opacity', o); mark.setAttribute('cx', X(at)); mark.setAttribute('cy', BY); mark.setAttribute('opacity', o);
    stops.forEach((d, i) => { d.setAttribute('cx', BX[i]); d.setAttribute('cy', BY); d.setAttribute('opacity', Math.abs(at - i) < 0.12 ? 0 : o); const on = dir > 0 ? at >= i - 0.12 : at <= i + 0.12 && i <= from + 0.1; put(dir < 0 && i === 1 ? 'b1' : 's' + i, BX[i], BY + 52, o * (on ? 1 : 0.45)); }); };
  function overlays(t) {
    const s = shotAt(t), a = startOf(s), b = endOf(s), rise = (o) => 26 * (1 - o); for (const k in el) el[k].style.opacity = 0; for (const l of [path, prog, mark, ...stops, ...arcs.flat()]) l.setAttribute('opacity', 0);
    const T = (k, x0, x1, x, y, f) => { const o = fadeWin(t, x0, x1, f); if (o > 0) put(k, x, y, o, 'c', rise(o)); return o; };
    const near = (k, p, dx, dy, x0, x1, f = 0.14) => { const o = fadeWin(t, x0, x1, f), q = toScreen(p, camera), w = el[k].offsetWidth / 2 + 50; if (o > 0) put(k, Math.min(1080 - w, Math.max(w, q.x + dx)), q.y + dy, o, 'c', rise(o)); };
    if (s === 'turn') { T('ttl', 0.10, b - 0.02, 540, 380, 0.20); T('spc', A.jelly - 0.15, A.ret + 0.75, 540, 1590); T('tl', A.earlier - 0.1, b - 0.02, 540, 1590); }
    if (s === 'nailcu') T('sz', A.smaller - 0.1, b - 0.02, 540, 380, 0.2);
    if (s === 'three') { near('hur', V3(-1.9, 6.0, 0), 400, 20, A.hurt - 0.06, b + 1); near('sta', V3(2.65, 1.5, 0), -470, -10, A.starving - 0.06, b + 1); near('old', V3(-1.85, -2.6, 0), 350, 10, A.old - 0.06, b + 1); }
    if (s === 'again') { T('ovr', A.start - 0.10, b - 0.02, 540, 330, 0.2); const cs = [[A.because1 + 0.15, 0], [A.start + 0.05, 1], [A.start + 0.55, 2], [A.again1 - 0.25, 3]]; for (const [t0, i] of cs) { const u = lin(t, t0, t0 + 0.42); if (u <= 0) continue; const pts = [], g0 = i * 90 + 31, g1 = i * 90 + 62, R = (g) => toScreen(V3(RC.x + RING * 0.95 * Math.sin(g * Math.PI / 180), RC.y + RING * 1.04 * Math.cos(g * Math.PI / 180), 0), camera), e = lerp(g0, g1, ease.out(u)); for (let k = 0; k <= 16; k++) { const q = R(lerp(g0, e, k / 16)); pts.push([q.x, q.y]); } arcs[i][0].setAttribute('points', pts.map((q) => q.map((v) => v.toFixed(1)).join(',')).join(' ')); arcs[i][0].setAttribute('opacity', Math.min(1, u * 4)); const [x1, y1] = pts[16], [x0, y0] = pts[14], l = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / l, dy = (y1 - y0) / l, h = 26; arcs[i][1].setAttribute('points', `${x1 - h * dx + h * 0.8 * dy},${y1 - h * dy - h * 0.8 * dx} ${x1},${y1} ${x1 - h * dx - h * 0.8 * dy},${y1 - h * dy + h * 0.8 * dx}`); arcs[i][1].setAttribute('opacity', Math.min(1, u * 4)); } }
    if (s === 'flutter') { T('bfl', A.fold - 0.12, b - 0.02, 540, 330, 0.2); T('bfn', A.fold + 0.2, b - 0.02, 540, 1590); }
    if (s === 'stalk1' || s === 'grow') { const o = fadeWin(t, A.normal + 0.05, endOf('grow') - 0.02), at = t < A.buds1 ? 0 : t < A.growup - 0.3 ? sm(t, A.buds1, A.young + 0.2) : t < A.breed ? 1 + sm(t, A.growup - 0.3, A.growup_e + 0.1) : 2 + sm(t, A.die2 - 0.45, A.die2 + 0.2); if (o > 0) { put('mst', 540, 268, o); life(fadeWin(t, A.polyp1 - 0.2, endOf('grow') - 0.02), 0, at, 1); } }
    if (s === 'sink' || s === 'curl' || s === 'root') { const o = fadeWin(t, A.thisone - 0.05, endOf('root') - 0.02), at = 2 - sm(t, A.pulls, A.ball) - sm(t, A.within, A.polyp2); put('ths', 540, 268, o); life(fadeWin(t, A.run - 0.15, endOf('root') - 0.02), 2, at, -1); T('tl', A.pulls, endOf('root') - 0.02, 540, 1590);
      if (s === 'root') { const o2 = fadeWin(t, a + 0.10, b - 0.02), n = t < A.days ? 1 : t < A.roots - 0.1 ? 2 : 3; el.day.textContent = `DAY ${n}`; put('day', 540, 560, o2); } }
    if (s === 'inball') { T('mus', A.muscle - 0.25, A.could + 0.30, 540, 380, 0.16); T('ner', A.nerve - 0.05, A.trans - 0.30, 540, 380, 0.16); T('trn', A.trans - 0.22, b - 0.02, 540, 380, 0.2); }
    if (s === 'copy') T('cop', A.copies - 0.2, b - 0.02, 540, 330, 0.2);
    if (s === 'dish') { T('jpn', A.labw - 0.1, A.started - 0.1, 540, 290); T('ten', A.ten - 0.15, b - 0.02, 540, 290, 0.16); T('drw', A.family - 0.2, b - 0.02, 540, 1590); }
    if (s === 'wild1') { T('imm', A.doesnt2 - 0.05, A.wild + 0.1, 540, 360, 0.2); T('eat', A.eaten - 0.04, b + 1, 540, 330, 0.08); }
    if (s === 'sick') T('ill', A.ill - 0.04, b - 0.02, 540, 330, 0.12);
  }

  // ================================================================== one frame
  let cur = null, LK = {};
  async function update(t, { sub = false, frameT = t } = {}) {
    const s = shotAt(frameT), a = startOf(s), b = endOf(s), c = cameraFor(s, t), n = NEED[s] || 'sea', X = await set(n); cur = X.scene;
    camera.fov = c.fov; camera.position.copy(c.pos); camera.lookAt(c.tgt); camera.near = 0.5; camera.far = n === 'reef' || n === 'sea' ? 500 : 1200; LK = { exposure: 1, bloom: 0.16 };
    const u = s === 'home' ? t - D : t, dist = c.pos.distanceTo(c.tgt); seaLight(); WU.uT.value = u; WU.uH.value = HH * SS; WU.uFocus.value = dist;
    if (n === 'reef') {
      const { hero, one, nor, cop, kid, sh } = X, take = s === 'turn' || s === 'home'; hero.group.visible = take ? u < A.life : s !== 'copy' && s !== 'stalk1' && t < A.polyp2 + 0.1; one.group.visible = (s === 'turn' && t > A.stage - 0.2) || s === 'root'; nor.group.visible = s === 'stalk1'; cop.group.visible = s === 'copy'; kid.group.visible = s === 'stalk1' && t > bornAt; for (const k of X.kids) k.group.visible = s === 'copy';
      if (hero.group.visible) { hero.use(take ? 'turn' : s === 'root' ? 'ball' : 'sink'); hero.update(u); }
      if (s === 'turn' && one.group.visible) one.update(t, () => lin(t, A.stage - 0.15, A.life + 0.10), () => 0);
      if (s === 'root') { if (!X.rootC) { X.rootC = new Colony({ polyps: [{ x: 0, z: 0, h: 3.0, lean: 0.12, az: 2.6, s: 0.92 }], roots: [[[0, 0], [-0.9, 0.3], [-1.7, 0.2], [-2.6, 0.6], [-3.6, 0.5]], [[0, 0], [0.8, 0.5], [1.5, 1.2], [2.6, 1.5], [3.4, 1.4]], [[0, 0], [0.7, -0.6], [1.7, -0.9], [2.9, -1.8]], [[0, 0], [-0.4, 0.9], [-0.7, 1.9], [-1.6, 2.7]], [[0, 0], [-0.8, -0.8], [-1.6, -1.7], [-2.8, -2.2]]] }); X.scene.add(X.rootC.group); } one.group.visible = false; X.rootC.group.visible = true; X.rootC.update(t, () => lin(t, A.becomes - 0.25, A.polyp2 + 0.45), (i) => soft(lin(t, A.roots - 0.5 + 0.09 * i, A.becomes + 0.55 + 0.08 * i))); } else if (X.rootC) X.rootC.group.visible = false;
      if (s === 'stalk1') { const sw = (k) => soft(lin(t, A.floor1 - 0.4 + k * 0.25, bornAt - 0.05 + k * 0.5)); nor.update(t, () => 1, () => 1, (i, k) => (i === 0 && k === 0 ? (t < bornAt ? 0.25 + 0.75 * sw(0) : 0) : 0.35 + 0.5 * sw(1) * (i ? 1 : 0.8)));
        if (!X.bornClip) { nor.update(bornAt, () => 1, () => 1, () => 1); const p0 = V3(...nor.pl[0].buds[0].at), pa = swimPath(-1.4, 3, (q) => [0.25, 0, lerp(0.5, -0.1, sm(q, 0, 1.2))], 2.3, p0, 0.62); kid.clip((tt) => { const q = tt - bornAt; return { pos: pa(Math.max(q, 0)), quat: EU(0.25, 0, lerp(0.5, -0.1, sm(q, 0, 1.2))), scale: 0.44 * lerp(0.75, 1, sm(q, 0, 0.35)), S: swimS(q / 0.62, { len: sm(q, -0.05, 0.6) }) }; }, bornAt - 0.05, b + 0.1); X.bornClip = true; nor.update(t, () => 1, () => 1, (i, k) => (i === 0 && k === 0 ? (t < bornAt ? 0.25 + 0.75 * sw(0) : 0) : 0.35 + 0.5 * sw(1) * (i ? 1 : 0.8))); }
        if (kid.group.visible) kid.update(t); }
      if (s === 'copy') { const born = (i, k) => A.buds2 - 0.05 + 0.13 * ((i * 3 + k * 5) % 14); const bd = (tt) => (i, k) => (tt < born(i, k) ? soft(lin(tt, a - 1.2, born(i, k) - 0.05)) : 0);
        if (!X.kids.length) { cop.update(a, () => 1, () => 1, () => 1); cop.pl.forEach((p, i) => p.buds.forEach((B, k) => { const m = new Medusa({ nt: 16, hi: false, seed: 21, tl: 3.0 }), t0 = born(i, k), p0 = V3(...B.at), out = V3(Math.cos(B.az), 0, Math.sin(B.az)), z1 = -out.x * 0.55, x1 = out.z * 0.35, pa = swimPath(-1, 5, (q) => [lerp(x1, 0.16, sm(q, 0, 1.4)), 0, lerp(z1, -0.10 + 0.05 * i, sm(q, 0, 1.4))], 2.5, p0, 0.78); m.clip((tt) => { const q = tt - t0; return { pos: pa(Math.max(q, 0)), quat: EU(lerp(x1, 0.16, sm(q, 0, 1.4)), 0, lerp(z1, -0.10 + 0.05 * i, sm(q, 0, 1.4))), scale: 0.46 * lerp(0.75, 1, sm(q, 0, 0.35)), S: swimS(q / 0.78, { len: sm(q, -0.05, 0.6) }) }; }, t0 - 0.05, b + 0.1, { pre: 0.3 }); m.t0 = t0; X.kids.push(m); X.scene.add(m.group); })); }
        cop.update(t, () => 1, () => 1, bd(t)); for (const m of X.kids) { m.group.visible = t >= m.t0; if (m.group.visible) m.update(t); } }
      const fo = s === 'home' ? 1 - sm(u, -2.4, -1.3) : 0; sh.forEach((f, i) => { const [x, y, z, k, ph, v] = SH[i]; f.group.visible = fo > 0.004; if (!f.group.visible) return; f.group.position.set(x + v * (u + 4.4), Y + y + 0.6 * Math.sin(u + ph), z); f.group.scale.setScalar(k); f.group.rotation.set(0, 0.10 * Math.sin(ph), 0.05); f.set({ phase: u * 7 + ph, amp: 0.30, fade: 1 - fo * (0.42 - 0.05 * i) }); });
      LK.dof = { focus: dist, range: s === 'root' || s === 'curl' ? 7 : 9, max: 9 }; X.w.update(camera);
    }
    if (n === 'sea') {
      const { a: ja, b: jb, c: jc, e, ball, kid, pol, f } = X; for (const g of X.all) g.visible = false; WU.uHaze.value = 0;
      if (s === 'three') { for (const m of [ja, jb, jc]) { m.use('three'); m.group.visible = true; m.update(t); } }
      if (s === 'again') { jc.use('again'); jc.group.visible = true; jc.update(t); for (const m of [ball, kid]) { m.use('again'); m.update(t); m.group.visible = m.last.scale > 0.02; } pol.group.visible = t > A.start; if (pol.group.visible) pol.update(t, () => lin(t, A.start - 0.02, A.start + 0.65), () => 0); LK.exposure = lerp(1, 0.72, sm(t, A.doesnt, A.todie_e)) + 0.36 * sm(t, A.because1, A.start); }
      if (s === 'grow') { e.use('grow'); e.group.visible = true; e.update(t); LK.exposure = lerp(1, 0.45, sm(t, A.die2 - 0.1, b + 0.2)); }
      if (s === 'wild1') { ja.use('wild'); ja.group.visible = t < A.eaten + 0.09; ja.tent.visible = t < A.eaten + 0.004; if (ja.group.visible) ja.update(t); f.group.visible = t > A.eaten - 2.6; if (f.group.visible) { const q = fishQ(t), p = fishAt(t); f.group.quaternion.copy(q); f.group.position.copy(p).add(V3(-35 * FS, 0.6 * FS, 0).applyQuaternion(q)); f.set({ phase: (t - A.eaten) * 13, amp: 0.34, jaw: sm(t, A.eaten - 0.34, A.eaten - 0.06) * (1 - sm(t, A.eaten - 0.02, A.eaten + 0.12)), fade: 1 - sm(t, A.eaten - 2.6, A.eaten - 0.75) }); } LK.dof = { focus: dist, range: 20, max: 9 }; }
      if (s === 'sick') { jb.use('sick'); jb.group.visible = true; jb.update(t); LK.exposure = lerp(0.95, 0.70, lin(t, a, b)); }
      X.w.update(camera);
    }
    if (n === 'finger') { X.update(t); X.m.use('on'); X.m.update(t); LK.dof = { focus: c.pos.distanceTo(V3(0, 6, -0.9)), range: 26, max: 9 }; }
    if (n === 'fly') { X.update(t, { open: wingOpen(t, a), crum: sm(t, A.fold - 0.15, A.fold + 0.95), shell: sm(t, A.fold + 0.45, A.turnb - 0.12), cat: sm(t, A.turnb - 0.02, A.turnb + 0.85), up: sm(t, A.cater - 0.25, A.cater + 0.45), walk: Math.max(0, t - A.cater + 0.1) }); LK.dof = { focus: dist, range: 60, max: 9 }; }
    if (n === 'cells') { const rd = sm(t, A.could - 0.02, A.nerve - 0.02); X.update(t, { twitch: t - A.acell, round: rd, nerve: lin(t, A.nerve - 0.22, A.scient - 0.05), fire: Math.max(0, t - A.scient + 0.15), wave: lerp(-95, 110, lin(t, A.change - 0.15, A.acell + 0.25)), shell: 1 - sm(t, a + 0.75, a + 1.30), dim: 1 - 0.38 * sm(t, A.acell, A.muscle) }); LK.dof = { focus: dist, range: lerp(260, 32, sm(t, a + 0.2, A.oldcells + 0.4)), max: 9 }; LK.exposure = 0.92; }
    if (n === 'dish') { X.update(t); LK.dof = { focus: c.pos.distanceTo(N_AT), range: 46, max: 8 }; }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    if (!sub) overlays(t);
  }
  window.dbg = { A, S, Medusa, cam: (t) => cameraFor(shotAt(t), t), hero: (u) => heroPose(u).pos.toArray(), renderer, WU, Y };
  window.shaderErrors = () => { const out = []; for (const k in S) S[k].scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push(k + ' ' + (o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 700)); } }); return out; };
  return {
    get scene() { return cur; }, camera, update,
    post: { dofTaps: 28, ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.020, vignette: 0.30, exposure: 1, bloom: 0.16, bloomThreshold: 0.9, bg: P.bg },
    blurSamples(t) { if (Q.has('blur')) return Number(Q.get('blur')); const s = shotAt(t); if (s === 'turn') return t > 1.6 && t < 2.75 ? 6 : 2; if (s === 'wild1') return t > A.eaten - 0.24 && t < A.eaten + 0.2 ? 14 : t > A.eaten - 0.9 ? 6 : 2; if (s === 'dish') return t > A.started ? 4 : 1; if (s === 'inball') return t < a0 + 1.6 ? 4 : 1; if (s === 'flutter') return t < A.torn + 0.1 ? 5 : 2; return ['home', 'copy', 'stalk1', 'grow', 'sink'].includes(s) ? 2 : 1; },
    look: () => LK,
  };
}

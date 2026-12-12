// scenes/3d/Kinesin.js -- the kinesin Short as one 3D world, cut on the words:
//   cell    the inside of a nerve fibre, cut open (nanometres): the hero kinesin walking hand over hand with its
//           vesicle, other walkers on other tracks, ATP, the mitochondrion, dynein going the other way, the faulty one;
//           the pull-out through the cut to the whole nerve.
//   body    a glass human walking, with a glowing nervous system: one nerve cell from the spine to the big toe, the
//           deliveries running down it; the far end dying back; a stiff walk; then well again, and the dive back in.
//   globe   the Earth: the trip at kinesin scale, twice round the planet; three days and nights.
// Everything is a pure function of t. The hero's walk, the camera and the crowd are continuous over the loop: the last
// shot dives back into the axon and lands on frame 0.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { track, ramp, ease, clamp01, lerp, toScreen, integrateRate } from '/scenes/web/runtime.js';
import { mulberry } from '/scenes/3d/lib/common.js';
import { MTLattice, buildTubes, buildWall, buildBundle, buildCytosol, buildFilaments, buildBokeh, buildBackdrop, siteX, SITE_Y, MT_R, setCut, CUT } from '/scenes/3d/lib/cell.js';
import { buildKinesin, kinesinMats, poseKinesin, buildDynein, poseDynein, buildATP } from '/scenes/3d/lib/motors.js';
import { buildBubble, buildMito } from '/scenes/3d/lib/cargo.js';
import { buildHuman } from '/scenes/3d/lib/human.js';
import { buildEarth } from '/scenes/3d/lib/earth.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / HH, 0.5, 20000);
  scene.add(camera);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = roomEnv;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);                 // continuous over the loop
  const W0 = 2 * Math.PI / D;
  const per = (t, k, ph = 0) => Math.sin(W0 * k * t + ph);       // periodic over the video
  const rnd = mulberry(7);

  // ================================================================== the step clock (shared with the sound)
  const SK = data.step.keys, TOTAL = data.step.total, R0 = data.step.r0;
  const heroPhase = (t) => { const p = integrateRate(t, SK); return t < D * 0.5 ? p : p - TOTAL; };
  const heroRate = (t) => track(t, SK.map(([a, b]) => [a, b]), { fn: ease.linear });

  // ================================================================== sets
  const SETS = { cell: new THREE.Group(), body: new THREE.Group(), globe: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);

  // ---------------------------------------------------------------- the cell: lights
  const cellLights = new THREE.Group(); SETS.cell.add(cellLights);
  const hemi = new THREE.HemisphereLight(col('#6FA8D8'), col('#0A1626'), 0.9); cellLights.add(hemi);
  const key = new THREE.DirectionalLight(col('#FFF1DC'), 2.4); key.position.set(-0.5, 1, 0.7); cellLights.add(key, key.target);
  const rimL = new THREE.DirectionalLight(col('#5FD0FF'), 2.6); rimL.position.set(0.4, 0.35, -1); cellLights.add(rimL, rimL.target);
  const under = new THREE.DirectionalLight(col('#3A5BFF'), 0.6); under.position.set(0.2, -1, 0.3); cellLights.add(under, under.target);
  const vesLight = new THREE.PointLight(col('#C8B0FF'), 0, 400, 1.2); SETS.cell.add(vesLight);
  const backdrop = buildBackdrop(P); SETS.cell.add(backdrop.mesh);

  // ---------------------------------------------------------------- the cell: tracks
  const HERO_MT = { y: 0, z: 0 };
  const MITO_C = { y: -20, z: -190 }, MITO_R = 140;
  const MITO_MT = { y: MITO_C.y - MITO_R - 74, z: MITO_C.z };
  const tubes = [];
  {
    const r2 = mulberry(31);
    const ok = (y, z) => {
      if (y * y + z * z > 365 * 365) return false;
      if (Math.abs(y) < 40 && Math.abs(z) < 40) return false;                       // the hero's track
      if (Math.abs(z) < 62 && y > 10 && y < 230) return false;                      // the hero's vesicle column
      if ((y - MITO_C.y) ** 2 + (z - MITO_C.z) ** 2 < 175 * 175) return false;       // the mitochondrion's channel
      if ((y - MITO_MT.y) ** 2 + (z - MITO_MT.z) ** 2 < 40 * 40) return false;
      if (z > 15 && z < 280 && y > -200 && y < 45) return false;                    // dynein's side of the hero track
      return tubes.every((t) => (t.y - y) ** 2 + (t.z - z) ** 2 > 58 * 58);
    };
    tubes.push({ y: MITO_MT.y, z: MITO_MT.z, mito: true });
    for (let k = 0; k < 4000 && tubes.length < 34; k++) {
      const y = (r2() * 2 - 1) * 370, z = (r2() * 2 - 1) * 370;
      if (ok(y, z)) tubes.push({ y, z });
    }
  }
  const tubeSet = buildTubes(P, tubes); SETS.cell.add(tubeSet.mesh);
  const heroMT = new MTLattice(P, { ...HERO_MT, maxDimers: 260 }); SETS.cell.add(heroMT.group);

  // ---------------------------------------------------------------- the cell: walls, crowd, haze
  const wall = buildWall(P, { R: 420, cutY: 165, xEnd: 60000, L: 120000 }); wall.U.uXEnd.value = 1e6; SETS.cell.add(wall.group);
  const bundle = buildBundle(P, mulberry(5), {}); SETS.cell.add(bundle.group); bundle.group.visible = false;
  wall.ring.visible = false;
  bundle.discMat.uniforms.uHole.value = wall.Rout;
  const cytosol = buildCytosol(P, mulberry(9), {
    n: 1100, box: [[-700, -370, -370], [2400, 370, 370]],
    avoid: [(p) => Math.abs(p.z) < 70 && p.y > -25 && p.y < 230,                         // the hero's column
      (p) => tubes.some((t) => (t.y - p.y) ** 2 + (t.z - p.z) ** 2 < 24 * 24),
      (p) => (p.y - MITO_C.y) ** 2 + (p.z - MITO_C.z) ** 2 < 165 * 165],
  });
  SETS.cell.add(cytosol.group);
  const fil = buildFilaments(P, mulberry(13), { n: 12, avoid: (y, z) => (y - MITO_C.y) ** 2 + (z - MITO_C.z) ** 2 < 195 * 195 }); SETS.cell.add(fil.group);
  const bokeh = buildBokeh(P, mulberry(17), {}); SETS.cell.add(bokeh.points);

  // ---------------------------------------------------------------- the cell: the hero and the crowd of walkers
  const hero = buildKinesin(P); SETS.cell.add(hero.group);
  const heroVes = buildBubble(P, mulberry(21), { R: 46, kind: 'vesicle', n: 170 }); SETS.cell.add(heroVes.group);
  const STALK = 50;                                                  // hip to light chains, nm
  // other walkers on nearby tracks: each with a whole number of steps over the video (seamless loop)
  const walkers = [];
  {
    const r3 = mulberry(41);
    const cand = tubes.filter((t) => !t.mito).map((t) => ({ t, d: Math.hypot(t.y, t.z * 0.7) })).sort((a, b) => a.d - b.d);
    for (const { t } of cand) {
      if (walkers.length >= 9) break;
      const R = 22 + 20 * r3();
      const cy = t.y + SITE_Y + STALK + R - 3;
      const clear = tubes.every((o) => o === t || (o.y - cy) ** 2 + (o.z - t.z) ** 2 > (R + 16) ** 2)
        && cy * cy + t.z * t.z < (400 - R) ** 2 && !(Math.abs(t.z) < R + 50 && cy > -40 && cy < 230 + R)
        && (cy - MITO_C.y) ** 2 + (t.z - MITO_C.z) ** 2 > (MITO_R + R + 20) ** 2;
      if (!clear) continue;
      const N = Math.round(D * (1.6 + 0.8 * r3()));
      walkers.push({ track: t, R, N, rate: N / D, x0: -260 + 620 * r3(), s0: 0, ph: r3() * 6.28 });
    }
    for (const w of walkers) {
      w.K = buildKinesin(P, { stalkSeg: 30 }); SETS.cell.add(w.K.group);
      w.B = buildBubble(P, r3, { R: w.R, kind: 'vesicle', n: 60 }); SETS.cell.add(w.B.group);
    }
  }
  // the mitochondrion and its three porters
  const mito = buildMito(P, mulberry(51), { R: MITO_R, L: 900 }); SETS.cell.add(mito.group);
  const mitoPorters = [0, 1, 2].map(() => buildKinesin(P, { stalkSeg: 30 }));
  mitoPorters.forEach((k) => SETS.cell.add(k.group));
  const MITO_N = Math.round(D * 1.7), MITO_RATE = MITO_N / D;
  const mitoX = (t) => 2700 + 8 * MITO_RATE * tau(t);
  // dynein and its bag of worn-out parts, walking the other way on a track in front of the hero
  const dynTrack = tubes.filter((t) => !t.mito && t.z > 40 && t.z < 200 && t.y < 0 && t.y > -200).sort((a, b) => (a.z - 110) ** 2 + (a.y + 80) ** 2 - ((b.z - 110) ** 2 + (b.y + 80) ** 2))[0] || tubes[1];
  const dynPivot = new THREE.Group(); dynPivot.rotation.x = 2.25; SETS.cell.add(dynPivot);   // a side protofilament (DYN_TILT)
  const dyn = buildDynein(P); dynPivot.add(dyn.group);
  const autoph = buildBubble(P, mulberry(61), { R: 50, kind: 'auto', n: 60 }); dynPivot.add(autoph.group);
  const DYN_N = Math.round(D * 1.3), DYN_RATE = DYN_N / D;
  // the faulty kinesin (red), on the hero's track far ahead, with a queue of parcels behind it
  const faulty = buildKinesin(P, { mats: kinesinMats(P, { faulty: true }) }); SETS.cell.add(faulty.group);
  const faultyVes = buildBubble(P, mulberry(71), { R: 40, kind: 'vesicle', n: 90 }); SETS.cell.add(faultyVes.group);
  const FX = 6000;                                                   // where the faulty one walks
  const queue = [0, 1, 2].map((i) => ({ K: buildKinesin(P, { stalkSeg: 26 }), B: buildBubble(P, mulberry(80 + i), { R: 30 + 6 * i, kind: 'vesicle', n: 50 }) }));
  queue.forEach((q) => SETS.cell.add(q.K.group, q.B.group));
  // ATP for the hero's steps (one per step: in, split, out)
  const atp = buildATP(P); atp.group.scale.setScalar(1.0); SETS.cell.add(atp.group);
  const atp2 = buildATP(P); SETS.cell.add(atp2.group);
  // the little glass walker that keeps step with the kinesin ("just like yours")
  const mini = buildHuman(P, { h: 0.012 }); SETS.cell.add(mini.root);
  const MINI_S = 13;                                                 // nm per metre: a 23 nm person
  mini.root.scale.setScalar(MINI_S);

  // ================================================================== the body set (metres) and the globe set
  const human = buildHuman(P, { nerves: true, ov }); SETS.body.add(human.group);
  const earth = buildEarth(P, renderer, { ov }); SETS.globe.add(earth.group);

  // ================================================================== hero kinematics
  const jit = (t, k, a = 0.5) => V3(a * (per(t, 37, k) + 0.6 * per(t, 61, k * 2.1)), a * 0.7 * (per(t, 43, k * 1.3) + 0.5 * per(t, 71, k)), a * (per(t, 53, k * 0.7) + 0.6 * per(t, 29, k * 3.1)));
  function heroState(t) {
    const ph = heroPhase(t);
    const rate = heroRate(t);
    const lag = 4.0 * clamp01((rate - R0) / (14 - R0));
    const ax = siteX(ph + 0.5) - 1.5 - lag;
    const sway = jit(t, 1, 0.8);
    const anchor = V3(ax + sway.x * 0.6, HERO_MT.y + SITE_Y + STALK + sway.y * 0.5, HERO_MT.z + sway.z * 0.6);
    const vc = anchor.clone().add(V3(-2 - lag * 0.5, heroVes.R - 3, 0)).add(jit(t, 5, 0.6));
    return { ph, rate, anchor, vc, X: siteX(ph + 0.5) };
  }

  // ================================================================== cameras per shot
  const heroCam = (t) => {
    // the hook (and the end of the dive): relative to the hero, keys on tau
    const ta = tau(t);
    const keys = [
      [-6, V3(44, 12, 120), V3(-6, 50, 0), 38],
      [-1.2, V3(34, 4, 84), V3(-4, 44, 0), 40],
      [0, V3(32, 4, 80), V3(-4, 43, 0), 40],
      [A.tiny, V3(26, 5, 66), V3(-3, 36, 0), 39],
      [A.walking, V3(16, 5, 42), V3(-1, 14, 0), 34],
      [A.legs + 0.2, V3(14, 5, 38), V3(-1, 12, 0), 34],
      [A.tracks + 0.4, V3(-150, 24, 75), V3(40, 20, 0), 38],
      [A.parcels + 0.15, V3(62, 40, 220), V3(-8, 70, 0), 34],
      [A.themselves + 0.2, V3(70, 40, 235), V3(-8, 72, 0), 34],
      [A.hundred + 0.3, V3(78, 34, 250), V3(-10, 70, 0), 34],
      [A.second + 0.6, V3(70, 30, 235), V3(-8, 66, 0), 34],
      [A.second + 1.6, V3(50, 18, 160), V3(-4, 40, 0), 32],
    ];
    const ks = keys.map((k) => k[0]);
    const pos = V3(track(ta, keys.map((k) => [k[0], k[1].x])), track(ta, keys.map((k) => [k[0], k[1].y])), track(ta, keys.map((k) => [k[0], k[1].z])));
    const tgt = V3(track(ta, keys.map((k) => [k[0], k[2].x])), track(ta, keys.map((k) => [k[0], k[2].y])), track(ta, keys.map((k) => [k[0], k[2].z])));
    const fov = track(ta, keys.map((k) => [k[0], k[3]]));
    void ks;
    return { pos, tgt, fov };
  };
  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0));
    const H = heroState(t);
    const base = V3(H.X, HERO_MT.y, HERO_MT.z);
    switch (name) {
      case 'hook': { const c = heroCam(t); return { pos: c.pos.add(base), tgt: c.tgt.add(base), fov: c.fov }; }
      case 'walk': {
        // side-on at the heads; the little person; then the fuel, then the bricks
        const keys = [
          [s0, V3(-4, 12, 78), V3(0, 13, 0), 30],
          [A.swings, V3(-2, 11, 64), V3(0, 13, 0), 30],
          [A.yours - 0.3, V3(4, 17, 112), V3(6, 17, 0), 30],
          [A.burns - 0.5, V3(4, 17, 110), V3(6, 17, 0), 30],
          [A.fuel - 0.2, V3(10, 20, 42), V3(3, 16, 0), 30],
          [A.moves - 0.1, V3(9, 19, 44), V3(3, 15, 0), 30],
          [A.brick - 0.1, V3(6, 15, 100), V3(6, 10, 0), 30],
          [s1, V3(6, 15, 96), V3(6, 10, 0), 30],
        ];
        const pos = V3(track(t, keys.map((k) => [k[0], k[1].x])), track(t, keys.map((k) => [k[0], k[1].y])), track(t, keys.map((k) => [k[0], k[1].z])));
        const tgt = V3(track(t, keys.map((k) => [k[0], k[2].x])), track(t, keys.map((k) => [k[0], k[2].y])), track(t, keys.map((k) => [k[0], k[2].z])));
        return { pos: pos.add(base), tgt: tgt.add(base), fov: track(t, keys.map((k) => [k[0], k[3]])) };
      }
      case 'cargo': {
        const v = H.vc;
        const a = V3(50, -40, 190), b = V3(40, -10, 150);
        const p = a.clone().lerp(b, ease.inOut(u));
        return { pos: v.clone().add(p), tgt: v.clone().add(V3(0, -12 + 6 * u, 0)), fov: 32 };
      }
      case 'mito': {
        const mx = mitoX(t);
        const c = V3(mx, MITO_C.y, MITO_C.z);
        const k = ease.inOut(u);
        const p = V3(lerp(-760, -560, k), lerp(150, 120, k), lerp(520, 470, k));
        return { pos: c.clone().add(p), tgt: c.clone().add(V3(lerp(-120, 40, k), -10, 0)), fov: 36 };
      }
      case 'pull': {
        // the hero walks toward us; we back out of the nerve's cut end and turn to see the whole cross-section
        const Dd = pullDist(t), xE = pullX();
        const pos = V3(xE - 360 + 380 * Math.min(1, Dd / 400) + 0.74 * Dd, 40 + 0.4 * Dd, 60 + 0.55 * Dd);
        const k = ease.inOut(clamp01(Dd / 2500));
        const tgt = V3(H.X, 30, 0).lerp(V3(xE, -0.06 * Math.min(Dd, 30000), 0), k);
        return { pos, tgt, fov: 36 };
      }
      case 'traffic': {
        // the hero on top; dynein comes the other way on the lower face of the same track; they pass on "other";
        // then its bag of worn-out parts opens
        const DS = dynState(t);
        const T = [(_) => V3(H.X, 28, 10), (_) => DS.hub.clone().add(V3(4, -6, 0)), (_) => V3((H.X + DS.x) / 2, -2, 30), (_) => DS.cargo.clone()];
        const keys = [
          [s0, 0, V3(-30, 22, 190), 36], [A.bigger2 - 0.25, 0, V3(-20, 18, 180), 36],
          [A.dyn + 0.25, 1, V3(36, 10, 140), 38], [A.other + 0.35, 2, V3(10, 18, 250), 40],
          [A.worn - 0.1, 3, V3(-10, 30, 235), 38], [s1, 3, V3(-24, 26, 215), 38],
        ];
        let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++;
        const [ta, ia, oa, fa] = keys[i - 1], [tb, ib, ob, fb] = keys[i];
        const w = ease.inOut(clamp01((t - ta) / (tb - ta)));
        const tgt = T[ia](t).lerp(T[ib](t), w);
        return { pos: tgt.clone().add(oa.clone().lerp(ob, w)), tgt, fov: lerp(fa, fb, w) };
      }
      case 'faulty': {
        // the faulty one in front, the queue receding behind it along the track
        const k = ease.inOut(u);
        const x = faultyState(t).x;
        return { pos: V3(x + lerp(200, 175, k), lerp(130, 115, k), lerp(170, 150, k)), tgt: V3(x - 70, 70, 0), fov: 38 };
      }
      case 'dive': {
        // from the leg (body set ends) into the axon: a fast push along the fibre that settles on frame 0
        const c = heroCam(t);
        const k = ease.out(clamp01((t - s0) / (D - 0.9 - s0)));
        const far = V3(-520, 70, 40);
        const pos = c.pos.clone().add(far.clone().multiplyScalar(1 - k));
        return { pos: pos.add(base), tgt: c.tgt.clone().add(V3(-150 * (1 - k), 20 * (1 - k), 0)).add(base), fov: lerp(46, c.fov, k) };
      }
    }
    return { pos: V3(0, 20, 100), tgt: V3(0, 0, 0), fov: 34 };
  }
  let pullEnd = 1e5;
  const pullDist = (t) => { const s0 = startOf('pull'), s1 = endOf('pull'); const u = clamp01((t - s0) / (s1 - s0 + 0.15)); const e = u * u * (3 - 2 * u) * 0.35 + u * 0.65; return Math.pow(30001, e) - 1; };
  const pullX = () => heroState(startOf('pull')).X + 520;

  // ================================================================== dynein (on a side protofilament of the hero's track)
  const DYN_TILT = 2.25, cT = Math.cos(DYN_TILT), sT = Math.sin(DYN_TILT);
  const dynLocalToWorld = (x, y) => V3(x, y * cT, y * sT);
  function dynState(t) {
    const dph = DYN_RATE * tau(t);
    const dOff = 8 * Math.round((siteX(heroPhase(A.other) + 0.5) + 2 + 8 * DYN_RATE * tau(A.other)) / 8);
    const x = dOff - 8 * dph - 2;
    return { dph, dOff, x, hub: dynLocalToWorld(x - 6, 36), cargo: dynLocalToWorld(x + 10, 116) };
  }

  // ================================================================== the faulty walker
  function faultyState(t) {
    // walks, falters (steps get slow and uneven), then lets go and drifts off; the queue behind it bunches up
    const t0 = startOf('faulty'), tf = A.faulty;
    const run = clamp01((t - t0) / (tf - t0));
    const ph = 6 + 2.0 * (t - t0) - 1.1 * Math.max(0, t - (t0 + 0.9)) - 0.5 * Math.max(0, t - (tf - 0.3));
    const det = ramp(t, tf - 0.2, tf + 0.55, ease.inOut);
    return { ph, det, x: FX + siteX(ph), run };
  }

  // ================================================================== overlays
  const el = {
    scrim: ov.el('', ''),
    inside: ov.el('INSIDE YOUR CELLS', 't small'),
    now: ov.el('RIGHT NOW', 't label'),
    legs: ov.el('2 LEGS', 't mid'),
    trackL: ov.el('TRACK', 't small'),
    parcel: ov.el('PARCEL', 't small'),
    hundred: ov.el('100 STEPS', 't big'),
    perSec: ov.el('EVERY SECOND', 't label'),
    slowed: ov.el('SHOWN ABOUT 50× SLOWER', 't label'),
    name: ov.el('KINESIN', 't mid'),
    nameLab: ov.el('A MOTOR PROTEIN', 't label'),
    passes: ov.el('BACK FOOT PASSES THE FRONT', 't label'),
    atp: ov.el('ATP', 't mid'),
    atpLab: ov.el('1 MOLECULE OF FUEL PER STEP', 't label'),
    brick: ov.el('8 nm', 't mid'),
    brickLab: ov.el('8 MILLIONTHS OF A MILLIMETRE', 't label'),
    ves: ov.el('VESICLE', 't small'),
    vesLab: ov.el('PACKED WITH FRESH PROTEINS', 't label'),
    mito: ov.el('MITOCHONDRION', 't small'),
    mitoLab: ov.el("THE CELL'S POWER PLANT", 't label'),
    nerveL: ov.el('INSIDE A NERVE', 't small'),
    nerveLab: ov.el('BUNDLES OF NERVE FIBRES', 't label'),
    dynein: ov.el('DYNEIN', 't mid'),
    kinDir: ov.el('KINESIN → OUT', 't label'),
    dynDir: ov.el('← DYNEIN: BACK HOME', 't label'),
    recycle: ov.el('WORN-OUT PARTS → RECYCLING', 't label'),
    faulty: ov.el('FAULTY KINESIN', 't small acc'),
    jam: ov.el('DELIVERIES PILE UP', 't label'),
  };
  el.legs.style.color = P.amber; el.name.style.color = P.amber; el.atp.style.color = P.atp; el.brick.style.color = P.cool;
  el.dynein.style.color = P.violet; el.mito.style.color = '#FF9A80'; el.ves.style.color = '#D2C2FF'; el.hundred.style.color = P.amber;
  el.trackL.style.color = P.cool; el.parcel.style.color = '#D2C2FF';
  Object.assign(el.scrim.style, { width: '1080px', height: '780px', background: 'linear-gradient(rgba(2,6,10,0.5), rgba(2,6,10,0.28) 55%, rgba(2,6,10,0))' });
  el.scrim.parentNode.insertBefore(el.scrim, el.scrim.parentNode.firstChild);
  const leaders = { a: ov.line(P.ink, 4), b: ov.line(P.ink, 4), ruler: ov.line(P.cool, 6) };
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const hideLine = (ln) => setLine(ln, [{ x: 0, y: 0 }], 0);
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.28) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };

  // ================================================================== update
  const setOf = { hook: 'cell', walk: 'cell', cargo: 'cell', mito: 'cell', pull: 'cell', body: 'body', globe: 'globe',
    traffic: 'cell', faulty: 'cell', sick: 'body', dive: 'cell' };
  function updateCell(t, shot) {
    const H = heroState(t);
    const inPull = shot === 'pull';
    pullEnd = inPull ? pullX() : 1e6;
    bundle.group.visible = inPull;
    bundle.group.position.x = pullEnd;
    wall.U.uXEnd.value = pullEnd; CUT.uXEnd.value = pullEnd;
    wall.ring.visible = inPull; wall.ring.position.x = pullEnd;
    wall.strips.forEach((m) => { m.visible = inPull; });
    bokeh.points.visible = !inPull;
    // the hero
    poseKinesin(hero, H.ph, HERO_MT, H.anchor, { cargoDir: H.vc.clone().sub(H.anchor), jit: (k) => jit(t, 10 + k, 0.25) });
    heroVes.group.position.copy(H.vc);
    heroVes.group.rotation.set(per(t, 3, 1) * 0.3, per(t, 2, 2) * 0.4 + 0.4, per(t, 5, 3) * 0.2);
    const cutV = shot === 'cargo' ? ramp(t, A.bubbles - 0.5, A.fresh, ease.inOut) * (1 - ramp(t, endOf('cargo') - 0.2, endOf('cargo'), ease.inOut)) : 0;
    // cut plane faces the camera (in the vesicle's own frame)
    const camDirLocal = camera.position.clone().sub(H.vc).normalize().applyQuaternion(heroVes.group.quaternion.clone().invert());
    heroVes.update({ cut: cutV, normal: camDirLocal, phase: W0 * 40 * t, glow: 0.15 * cutV });
    vesLight.position.copy(H.vc); vesLight.intensity = 0;
    // the window into the track: the bricks under the heads glow on "one brick"
    const bOn = shot === 'walk' ? fadeWin(t, A.moves - 0.1, endOf('walk'), 0.25) : 0;
    // one brick (a tubulin dimer) on the row facing the camera, under the leading foot; it hops one brick per step
    const site = hero.n;
    heroMT.glow = bOn > 0 ? (d, k, ab) => (d === site && k >= 9 && k <= 11 ? bOn * (k === 10 ? 1.4 : 0.8) : 0) : null;
    if (shot === 'faulty') heroMT.fill(FX - 700, FX + 400);
    else if (inPull) heroMT.fill(pullEnd - 2000, pullEnd);
    else heroMT.fill(H.X - 640, H.X + 560);
    // the crowd
    cytosol.update(t, D, 1);
    bokeh.U.uPhase.value = W0 * 6 * t;
    for (const w of walkers) {
      const ph = w.rate * tau(t) + w.ph;
      const x = w.x0 + siteX(ph + 0.5);
      const anchor = V3(x - 1.5, w.track.y + SITE_Y + STALK, w.track.z).add(jit(t, w.ph * 10, 0.6));
      const vc = anchor.clone().add(V3(-2, w.R - 3, 0)).add(jit(t, w.ph * 10 + 3, 0.7));
      const hidden = x > pullEnd - 60;
      w.K.group.visible = w.B.group.visible = !hidden;
      if (hidden) continue;
      poseKinesin(w.K, ph, w.track, anchor, { s0: Math.round(w.x0 / 8), cargoDir: vc.clone().sub(anchor) });
      w.B.group.position.copy(vc);
      w.B.update({ phase: W0 * 30 * t + w.ph });
    }
    // the mitochondrion: carried by three porters underneath
    const mx = mitoX(t);
    mito.group.position.set(mx, MITO_C.y, MITO_C.z);
    mito.group.visible = !inPull;
    const mCut = shot === 'mito' ? ramp(t, A.mito - 0.4, A.mito + 0.9, ease.inOut) : 0;
    mito.update({ cut: mCut, normal: V3(0.15, 0.1, 1), glow: shot === 'mito' ? 0.5 * fadeWin(t, A.power - 0.2, endOf('mito'), 0.3) : 0 });
    mitoPorters.forEach((k, i) => {
      const ph = MITO_RATE * tau(t) + i * 0.37;
      const ox = (i - 1) * 260;
      const anchor = V3(mx + ox, MITO_C.y - MITO_R * 0.93, MITO_C.z);
      k.group.visible = !inPull;
      poseKinesin(k, ph, MITO_MT, anchor, { s0: Math.round((2700 + ox) / 8) - 2, cargoDir: V3(0, 1, 0) });
    });
    // dynein: walks to -x on its track, from ahead of the hero toward and past it during the traffic shot
    const DS = dynState(t), dph = DS.dph, dOff = DS.dOff;
    const dAnchor = V3(DS.x + 4, 70, 0).add(jit(t, 77, 0.8));
    poseDynein(dyn, dph, { y: 0, z: 0 }, dAnchor, { s0: -Math.round(dOff / 8) });
    autoph.group.position.copy(dAnchor).add(V3(6, autoph.R - 4, 0));
    autoph.group.rotation.set(0.3, W0 * 2 * t, 0.2);
    dynPivot.updateMatrixWorld(true);
    const aCut = shot === 'traffic' ? ramp(t, A.worn - 0.3, A.worn + 0.8, ease.inOut) : 0;
    const aW = autoph.group.getWorldPosition(V3(0, 0, 0)), aQ = autoph.group.getWorldQuaternion(new THREE.Quaternion());
    const aN = camera.position.clone().sub(aW).normalize().applyQuaternion(aQ.invert());
    autoph.update({ cut: aCut, normal: aN, phase: W0 * 20 * t });
    const dynVisible = shot === 'traffic';
    dynPivot.visible = dynVisible;
    // the faulty one and its queue
    const fOn = shot === 'faulty';
    faulty.group.visible = faultyVes.group.visible = fOn;
    queue.forEach((q) => { q.K.group.visible = q.B.group.visible = fOn; });
    if (fOn) {
      const fs = faultyState(t);
      const fa = V3(FX + siteX(fs.ph + 0.5) - 1.5, SITE_Y + STALK + fs.det * 30, 0).add(jit(t, 91, 0.6 + 2 * fs.det));
      poseKinesin(faulty, fs.ph, HERO_MT, fa, { s0: Math.round(FX / 8), detach: fs.det, cargoDir: V3(0, 1, 0), jit: (k) => jit(t, 93 + k, 0.4 + 1.5 * fs.det) });
      faultyVes.group.position.copy(fa).add(V3(-2, 37 + fs.det * 8, fs.det * 10));
      faultyVes.update({ phase: W0 * 30 * t });
      queue.forEach((q, i) => {
        // they come on faster than the stalled one and bunch up behind it
        const t0 = startOf('faulty');
        const free = FX + siteX(6) - 100 * (i + 1) + 30 * (t - t0);
        const qx = Math.min(free, fs.x - 85 * (i + 1));
        const qph = (qx - FX) / 8;
        const qa = V3(FX + siteX(qph + 0.5) - 1.5, SITE_Y + STALK, 0).add(jit(t, 100 + i, 0.5));
        poseKinesin(q.K, qph, HERO_MT, qa, { s0: Math.round(FX / 8), cargoDir: V3(0, 1, 0) });
        q.B.group.position.copy(qa).add(V3(-2, q.B.R - 3, 0));
        q.B.update({ phase: W0 * 30 * t + i });
      });
    }
    // ATP: one per step docks into the leading head before the swing and the spent phosphate leaves after it
    const atpOn = shot === 'walk' ? 1 : 0;
    atp.group.visible = atp2.group.visible = atpOn > 0;
    if (atpOn) {
      const u = H.ph - Math.floor(H.ph);
      const lead = hero.moving === 0 ? hero.headB : hero.headA;
      const DOCK = V3(1.6, 3.9, 2.6);
      let dock, k;
      if (u < 0.32) { dock = lead.position.clone().add(DOCK); k = (u + 0.66) / 0.98; }
      else { dock = V3(siteX(hero.n + 2), HERO_MT.y + SITE_Y, HERO_MT.z).add(DOCK); k = (u - 0.34) / 0.98; }
      const from = dock.clone().add(V3(6, 9, 13));
      atp.group.position.copy(from).lerp(dock, ease.out(clamp01(k)));
      atp.group.visible = u < 0.31 || u > 0.36;
      atp.group.rotation.set(t * 2.1, t * 1.3, 0.5);
      atp.pi.position.set(0, 0, 0); atp.pi.visible = true;
      const emph = shot === 'walk' ? 1 + 2.5 * fadeWin(t, A.burns - 0.15, A.moves, 0.2) : 1;
      atp.group.scale.setScalar(1.35);
      atp.setGlow(0.7 * emph + 3.0 * Math.exp(-Math.abs(u - 0.31) * 30));
      // the previous step's ADP + phosphate drifting away
      const u2 = u + 1 - 0.35;
      const back = hero.moving === 0 ? hero.headA : hero.headB;
      atp2.group.scale.setScalar(1.35);
      atp2.group.position.copy(back.position).add(V3(-2 - 9 * u2, 4 + 12 * u2, 3 + 10 * u2));
      atp2.pi.position.set(2 + 12 * u2, 4 * u2, -3 * u2);
      atp2.group.rotation.set(t * 1.7, t * 0.9, 0.2);
      atp2.setGlow(0.35 * (1 - clamp01(u2)) + 0.05);
    }
    // the mini walker ("just like yours"): on the track beside the kinesin, step for step
    const mOn = shot === 'walk' ? fadeWin(t, A.yours - 0.35, A.burns - 0.1, 0.3) : 0;
    mini.root.visible = mOn > 0;
    if (mOn > 0) {
      mini.root.position.set(H.X + 13, HERO_MT.y + Math.sqrt(MT_R * MT_R - 36) - 0.3, HERO_MT.z + 6);
      mini.root.rotation.y = Math.PI / 2;
      mini.pose(t, { walk: 1, phase: Math.PI * H.ph });
      mini.setAlpha(mOn);
    }
    // looks: fog by scale
    const camD = camera.position.distanceTo(H.vc);
    scene.fog.density = inPull ? 0.25 / Math.max(200, pullDist(t)) : shot === 'mito' ? 0.0011 : shot === 'traffic' ? 0.0017 : 0.0026;
    void camD;
  }

  function updateBody(t, shot) { human.update(t, shot, A, D); }
  function updateGlobe(t) { earth.update(t, A, D); }

  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    const setName = setOf[shot];
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    scene.background = null;
    if (setName === 'cell') { if (!scene.fog) scene.fog = new THREE.FogExp2(col('#071C2C'), 0.0026); scene.environment = roomEnv; scene.environmentIntensity = 0.35; }
    else scene.fog = null;
    // camera first (the cut planes face it), then the world
    const cam = setName === 'cell' ? cameraFor(shot, t) : setName === 'body' ? human.camera(t, shot, A, D) : earth.camera(t, A, D);
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    camera.near = setName === 'cell' ? (shot === 'pull' ? 2 : 0.5) : setName === 'body' ? 0.02 : 0.01;
    camera.far = setName === 'cell' ? (shot === 'pull' ? 200000 : 6000) : 400;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tgt);
    camera.updateMatrixWorld(true);
    camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
    if (setName === 'cell') {
      const CR = { hook: [40, 0.8], walk: [30, 0.85], cargo: [62, 0.72], mito: [210, 0.7], pull: [0, 0.8], traffic: [75, 0.68], faulty: [60, 0.72], dive: [40, 0.8] }[shot];
      setCut(camera, cam.tgt, CR[0], CR[1]);
    }
    if (setName === 'cell') updateCell(t, shot);
    if (setName === 'body') updateBody(t, shot);
    if (setName === 'globe') updateGlobe(t);
    scene.updateMatrixWorld(true);
    if (!opt.sub) overlays(t, shot, setName);
  }

  if (Q.has('cover')) { const o = document.getElementById('overlay'); if (o) o.style.display = 'none'; }
  function overlays(t, name, setName) {
    const isCell = setName === 'cell';
    el.scrim.style.opacity = 1;
    // hook
    place(el.inside, 540, 330, name === 'hook' ? fadeWin(t, 0, A.tiny + 0.3, 0.3) : 0);
    place(el.now, 540, 420, name === 'hook' ? fadeWin(t, 0, A.tiny + 0.3, 0.3) : 0);
    place(el.legs, 540, 360, name === 'hook' ? fadeWin(t, A.legs - 0.1, A.tracks + 0.15, 0.2) : 0, popScale(t, A.legs - 0.1));
    place(el.hundred, 540, 360, name === 'hook' ? fadeWin(t, A.hundred - 0.15, endOf('hook') + 0.1, 0.2) : 0, popScale(t, A.hundred - 0.15));
    place(el.perSec, 540, 470, name === 'hook' ? fadeWin(t, A.second - 0.1, endOf('hook') + 0.1, 0.2) : 0);
    // labels with leaders on the hook's things
    const H = heroState(t);
    const tOn = name === 'hook' ? fadeWin(t, A.tracks - 0.1, A.hauling, 0.2) : 0;
    if (tOn > 0) {
      const p = toScreen(V3(H.X - 30, HERO_MT.y + MT_R, 0), camera);
      setLine(leaders.a, [{ x: p.x, y: p.y }, { x: p.x, y: 1660 }], tOn * 0.85);
      place(el.trackL, Math.max(200, Math.min(880, p.x)), 1700, tOn);
    } else { hideLine(leaders.a); el.trackL.style.opacity = 0; }
    // the parcel fills the frame here: its name sits in the title slot, no leader
    hideLine(leaders.b);
    place(el.parcel, 540, 360, name === 'hook' ? fadeWin(t, A.parcels - 0.1, A.hundred - 0.15, 0.2) : 0, popScale(t, A.parcels - 0.1));
    place(el.slowed, 540, 1690, isCell && ['hook', 'walk'].includes(name) ? fadeWin(t, A.second + 0.6, endOf('walk'), 0.3) : 0);
    // walk
    place(el.name, 540, 360, name === 'walk' ? fadeWin(t, A.kinesins - 0.15, A.back - 0.2, 0.2) : 0, popScale(t, A.kinesins - 0.15));
    place(el.nameLab, 540, 460, name === 'walk' ? fadeWin(t, A.kinesins, A.back - 0.2, 0.2) : 0);
    place(el.passes, 540, 400, name === 'walk' ? fadeWin(t, A.back - 0.1, A.yours + 0.6, 0.2) : 0);
    place(el.atp, 540, 360, name === 'walk' ? fadeWin(t, A.burns - 0.15, A.moves - 0.1, 0.2) : 0, popScale(t, A.burns - 0.15));
    place(el.atpLab, 540, 460, name === 'walk' ? fadeWin(t, A.burns, A.moves - 0.1, 0.2) : 0);
    const bOn = name === 'walk' ? fadeWin(t, A.brick - 0.15, endOf('walk'), 0.2) : 0;
    place(el.brick, 540, 360, bOn, popScale(t, A.brick - 0.15));
    place(el.brickLab, 540, 460, bOn);
    if (bOn > 0) {
      const x0 = 8 * hero.n + 10 * 12 / 13 - 2;
      const a = toScreen(V3(x0, HERO_MT.y - 4.5, MT_R + 1), camera), b = toScreen(V3(x0 + 8, HERO_MT.y - 4.5, MT_R + 1), camera);
      setLine(leaders.ruler, [{ x: a.x, y: a.y - 30 }, { x: a.x, y: a.y }, { x: b.x, y: a.y }, { x: b.x, y: a.y - 30 }], bOn);
    } else hideLine(leaders.ruler);
    // cargo
    place(el.ves, 540, 360, name === 'cargo' ? fadeWin(t, A.bubbles - 0.1, endOf('cargo'), 0.2) : 0, popScale(t, A.bubbles - 0.1));
    place(el.vesLab, 540, 450, name === 'cargo' ? fadeWin(t, A.fresh - 0.1, endOf('cargo'), 0.2) : 0);
    place(el.mito, 540, 360, name === 'mito' ? fadeWin(t, A.mito - 0.1, endOf('mito'), 0.2) : 0, popScale(t, A.mito - 0.1));
    place(el.mitoLab, 540, 450, name === 'mito' ? fadeWin(t, A.power - 0.1, endOf('mito'), 0.2) : 0);
    place(el.nerveL, 540, 360, name === 'pull' ? fadeWin(t, A.nerves - 0.2, endOf('pull'), 0.2) : 0, popScale(t, A.nerves - 0.2));
    place(el.nerveLab, 540, 450, name === 'pull' ? fadeWin(t, A.nerves, endOf('pull'), 0.2) : 0);
    // traffic
    place(el.dynein, 540, 360, name === 'traffic' ? fadeWin(t, A.dyn - 0.15, endOf('traffic'), 0.2) : 0, popScale(t, A.dyn - 0.15));
    place(el.dynDir, 540, 460, name === 'traffic' ? fadeWin(t, A.other - 0.1, A.worn - 0.2, 0.2) : 0);
    place(el.kinDir, 540, 520, name === 'traffic' ? fadeWin(t, A.other + 0.2, A.worn - 0.2, 0.2) : 0);
    place(el.recycle, 540, 460, name === 'traffic' ? fadeWin(t, A.worn - 0.1, endOf('traffic'), 0.2) : 0);
    // faulty
    place(el.faulty, 540, 360, name === 'faulty' ? fadeWin(t, A.gene - 0.15, endOf('faulty') + 0.1, 0.2) : 0, popScale(t, A.gene - 0.15));
    place(el.jam, 540, 450, name === 'faulty' ? fadeWin(t, A.faulty - 0.1, endOf('faulty') + 0.1, 0.2) : 0);
    human.overlays(t, name, setName === 'body', ov, place, fadeWin, popScale, A, camera, toScreen);
    earth.overlays(t, setName === 'globe', ov, place, fadeWin, popScale, A, camera, toScreen);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push(o.type + ':' + (m.type || '') + ' ' + (p.diagnostics.fragmentShader?.log || '') + (p.diagnostics.vertexShader?.log || '') + (p.diagnostics.programLog || '')); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = setOf[s] === 'cell' ? cameraFor(s, t) : null; return { shot: s, pos: c && c.pos.toArray().map((v) => +v.toFixed(1)), tgt: c && c.tgt.toArray().map((v) => +v.toFixed(1)) }; },
    hero: (t) => { const H = heroState(t); return { ph: +H.ph.toFixed(3), X: +H.X.toFixed(1), vc: H.vc.toArray().map((v) => +v.toFixed(1)) }; },
    toe: (u) => { const p = human.toe(u); return p && p.toArray().map((v) => +v.toFixed(3)); },
    walkers: () => walkers.map((w) => ({ y: +w.track.y.toFixed(0), z: +w.track.z.toFixed(0), R: +w.R.toFixed(0), N: w.N })),
    dynTrack: () => dynTrack,
    dyn: (t) => { const DS = dynState(t); const w = []; dynPivot.updateMatrixWorld(true); dyn.rings.forEach((r) => w.push(r.getWorldPosition(V3(0, 0, 0)).toArray().map((v) => +v.toFixed(1)))); return { x: +DS.x.toFixed(1), hub: DS.hub.toArray().map((v) => +v.toFixed(1)), heroX: +heroState(t).X.toFixed(1), rings: w, vis: dynPivot.visible, ap: autoph.group.getWorldPosition(V3(0,0,0)).toArray().map((v) => +v.toFixed(1)) }; },
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.03, vignette: 0.34, exposure: 1.0, bloom: 0.2, bloomThreshold: 0.9, bg: P.bg },
    blurSamples(t) {
      const n = Math.max(1, Number(Q.get('blur') ?? 2));
      // one more sample in the fastest moments (the burst, the pull-out, the globe's laps, the dive)
      const fast = [[A.hundred - 0.2, A.second + 0.8], [startOf('pull') - 0.1, startOf('body') + 0.1],
        [A.trip - 0.3, A.yet + 0.2], [startOf('dive') - 0.1, startOf('dive') + 1.8]].some(([a, b]) => t > a && t < b);
      return n > 1 && fast ? n + 1 : n;
    },
    look(t) {
      const s = shotAt(t)[0];
      return { exposure: 1.0 };
    },
  };
}

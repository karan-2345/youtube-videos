// scenes/3d/Derinkuyu.js -- "a city beneath your feet": one world, one unbroken camera.
//
// The ground is cut open along z = 0 like an ant farm: above it a Cappadocian village at golden hour, below it the
// carved city, eight floors and 85 m deep (a simplified, compressed cutaway). The story, in one move after another:
//   hook     a man walks home over a glowing room, and the camera pulls back as the floors light up one by one; then
//            the lights go out (1963), he goes down to his cellar, knocks the wall down, and follows the tunnel down.
//   city     the city lights up (Derinkuyu); a carver at the soft tuff; the 85 m ruler; the floors fill with people
//            and animals (20,000).
//   why      raiders ride across the plain; the town streams into the hidden stair and waits below.
//   air      a crowded hall; x-ray: 50+ shafts from the surface; a bucket falls down the deep shaft to the water.
//   kitchen  the oven under a shaft; its smoke rises up the shaft and out into the sky.
//   doors    raiders with torches come down; a rolling stone seals the doorway, then every floor; the long tunnel, and
//            up into the sky over the plain to Kaymakli (said to connect).
//   end      the people leave (1920s), the lights go out, forty years of days over the town, and the camera lands on
//            the man walking home: frame 0.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry } from '/scenes/3d/lib/common.js';
import { LV, ROOMS, TUNNELS, SHAFTS, DOORS, OVEN, HOUSE, ENTRY, STREET_Z, WATER_Y, floorOf, roomById, DOOR_R } from '/scenes/3d/lib/layout.js';
import { buildCity, restX, doorZ, FIRE } from '/scenes/3d/lib/city.js';
import { buildVillage, SUN_DIR } from '/scenes/3d/lib/village.js';
import { lampUniforms, assignLamps, LAMP_COL } from '/scenes/3d/lib/lamplight.js';
import { buildPeople, dressFor, stand, idle, walkPose, runPose, swingPose, pickPose, pushPose, bakePose, lanternPose, haulPose, ridePose, beckon } from '/scenes/3d/lib/figures.js';
import { buildHerd } from '/scenes/3d/lib/animals.js';
import { buildFlames, buildDoors, buildWall, buildFurnishings, buildTools, inHand, buildWater } from '/scenes/3d/lib/props.js';
import { buildPuffs, buildGhostShafts, buildLongTunnel, buildBeam } from '/scenes/3d/lib/fx.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const D = data.duration, CUTS = data.shots.cuts;
  const missing = new Set();
  const A = new Proxy(data.anchors, { get: (o, k) => { if (!(k in o)) { missing.add(String(k)); return 0; } return o[k]; } });
  window.missingAnchors = () => [...missing];
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, W / HH, 0.05, 30000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const shotAt = (t) => { let s = CUTS[0][0]; for (const c of CUTS) if (t >= c[1]) s = c[0]; return s; };
  const win = (t, a, b, f = 0.3) => Math.min(ramp(t, a - f, a), 1 - ramp(t, b, b + f));   // 0 -> 1 on [a-f, a], 1 -> 0 on [b, b+f]

  // ================================================================== the world
  const city = buildCity();
  scene.add(city.group);
  const RU = city.rock.U, FU = city.face.U;
  const village = buildVillage({ renderer });
  scene.add(village.group);
  const LU = lampUniforms();
  const furn = buildFurnishings(city); scene.add(furn.group);
  const doors = buildDoors(LU); scene.add(doors.group);
  const wall = buildWall(LU, { x: -8.4, y0: -3.4, z0: -0.78, z1: 0.0, h: 2.0 }); scene.add(wall.mesh);
  const tools = buildTools(LU);
  scene.add(tools.hammer, tools.lantern, tools.pick, tools.bucket, tools.rope, tools.bread);
  const torches = [0, 1, 2, 3].map(() => { const g = tools.torchG(); scene.add(g); return g; });
  const water = buildWater(LU); scene.add(water.mesh);
  const beam = buildBeam(SHAFTS[0].x, SHAFTS[0].z, 0.2, WATER_Y, SHAFTS[0].r * 0.62); scene.add(beam.mesh);
  const flames = buildFlames(600); scene.add(flames.mesh);
  const puffs = buildPuffs(1600, { name: 'dust' }); scene.add(puffs.mesh);
  const glowP = buildPuffs(1400, { additive: true, name: 'motes' }); scene.add(glowP.mesh);
  const ghost = buildGhostShafts(); scene.add(ghost.mesh);
  const KAY = V3(-2900, 0, -8600);
  const longT = buildLongTunnel(V3(30, 0, -2), KAY, (u) => -75 - 40 * Math.sin(u * Math.PI)); scene.add(longT.mesh);
  // Kaymakli: a ring of light on the plain (seen only from the sky)
  const kayRing = new THREE.Mesh(new THREE.RingGeometry(70, 110, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.0, 0.72, 0.38).multiplyScalar(2.5), transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  kayRing.rotation.x = -Math.PI / 2; kayRing.position.copy(KAY).add(V3(0, 5, 0)); kayRing.renderOrder = 10; scene.add(kayRing);
  const homeRing = kayRing.clone(); homeRing.material = kayRing.material.clone(); homeRing.position.set(0, 5, -10); scene.add(homeRing);

  // ================================================================== cast
  const NP = 320;
  const ppl = buildPeople(NP, LU); scene.add(ppl.group);
  const herd = { sheep: buildHerd('sheep', 18, LU, 1), goat: buildHerd('goat', 8, LU, 2), donkey: buildHerd('donkey', 4, LU, 3), horse: buildHerd('horse', 9, LU, 4) };
  for (const h of Object.values(herd)) scene.add(h.group);
  const rr = mulberry(2026);
  let nextId = 0;
  const person = (kind, extra = {}) => { const i = nextId++; ppl.dress(i, { ...dressFor(kind, rr), ...extra }); return i; };

  // the man of 1963 (also the walker of frame 0 and of the end)
  const MAN = person('man1963');
  // the "imagine" woman spinning wool in the lit room under his feet (frame 0 and the end)
  const SPINNER = person('woman', { coat: '#7A2C22', skirt: '#3A2E2A', hatC: '#EDE6D6' });

  // ---- the city's people, room by room (two tiers: always there in the heyday, and the extra crowd of "20,000")
  const SKIP = new Set(['cellar', 'kitchen']);
  const crowd = [];
  const rp = mulberry(85);
  const busy = (rm, x, z) => {
    if (SHAFTS.some((s) => Math.abs(x - s.x) < 1.2 && Math.abs(z - s.z) < 1.3 && s.y0 > floorOf(rm) && s.y1 < floorOf(rm) + 0.5)) return true;
    if (DOORS.some((d) => d.room === rm.id && Math.abs(x - (d.x + restX(d)) / 2) < 1.9 && z < rm.zb + 1.4)) return true;
    if (rm.pillars) for (let px = rm.x0 + 2.6; px < rm.x1 - 1.5; px += 3.4) for (const pz of [-3.4, -7.6]) if (Math.hypot(x - px, z - pz) < 0.75) return true;
    if (rm.kind === 'press' && x < rm.x0 + 3.9 && z < rm.zb + 2.9) return true;
    if (rm.id === 'store3' && x > 11.6) return true;                       // the carvers' corner
    if (rm.id === 'hallA' && x > -4.6 && x < 0.2 && z < -4.5) return true; // the door pushers' corner
    return crowd.some((c) => c.room === rm.id && Math.hypot(c.x - x, c.z - z) < 0.62);
  };
  for (const rm of ROOMS) {
    if (SKIP.has(rm.id)) continue;
    const w = rm.x1 - rm.x0, yF = floorOf(rm);
    const nA = Math.max(1, Math.round(w * (rm.kind === 'store' || rm.kind === 'jars' ? 0.22 : 0.34))), nB = Math.round(w * (rm.id === 'hall4' ? 1.5 : rm.kind === 'stable' ? 0.2 : 0.42));
    for (let k = 0; k < nA + nB; k++) {
      let x, z, tries = 0;
      do { x = rm.x0 + 0.7 + rp() * (w - 1.4); z = rm.zb + 0.8 + rp() * (-0.75 - rm.zb - 0.8); tries++; } while (busy(rm, x, z) && tries < 30);
      if (tries >= 30) continue;
      const bench = (rm.kind === 'live' || rm.kind === 'school') && x < rm.x0 + 0.5 + Math.min(3.2, w * 0.45) - 0.2 && rp() < 0.7;
      const kindP = rp();
      const who = kindP < 0.42 ? 'woman' : kindP < 0.62 ? 'child' : 'man';
      const i = person(who);
      const act = bench ? 'bench' : rp() < 0.35 ? 'kneel' : rp() < 0.5 && rm.id === 'hall4' ? 'sitf' : 'stand';
      crowd.push({ i, room: rm.id, lvl: rm.lvl, x, z: bench ? rm.zb + 0.72 : z, y: yF, tier: k < nA ? 0 : 1, act, child: who === 'child', yaw: -Math.PI / 2 + (rp() - 0.5) * 1.8, k: rp() * 10 });
    }
  }
  // the kitchen: a woman baking at the tandir, one kneading, a child watching
  const KF = LV[2];
  const BAKER = person('woman', { coat: '#6A2C22', skirt: '#3A2E2A', hatC: '#EDE6D6' });
  const KNEAD = person('woman'), KCHILD = person('child');
  // the carvers (carved by hand)
  const CARVER = person('man', { coat: '#8A6A4A', hat: 'wrap', hatC: '#D8CCB4' }), BASKET = person('man');
  // the door pushers (hallA) and a lamp-holder
  const PUSH1 = person('man', { coat: '#5A4A3A' }), PUSH2 = person('man', { coat: '#7A2C22' }), PUSHW = person('woman');
  // the woman at the well
  const HAULER = person('woman', { coat: '#2F3F5E', skirt: '#26324A', hatC: '#EDE6D6' });
  // villagers of the "why" beat (run to the hidden stair)
  const RUN = []; for (let k = 0; k < 18; k++) RUN.push(person(k % 5 === 0 ? 'child' : k % 2 ? 'woman' : 'man'));
  // raiders: 8 riders, 3 on foot with torches
  const RIDERS = []; for (let k = 0; k < 8; k++) RIDERS.push(person('raider'));
  const TORCHERS = []; for (let k = 0; k < 3; k++) TORCHERS.push(person('raider'));
  // people leaving (the 1920s) and the town walking over it (1923-1963, the hook)
  const LEAVE = []; for (let k = 0; k < 14; k++) LEAVE.push(person(k % 4 === 0 ? 'child' : k % 2 ? 'woman' : 'man'));
  const TOWN = []; for (let k = 0; k < 10; k++) TOWN.push(person('town'));
  // walkers on the stair spine in the heyday
  const SPINE = []; for (let k = 0; k < 8; k++) SPINE.push(person(k % 2 ? 'woman' : 'man'));
  console.log('people used', nextId, 'of', NP);

  // animals: the stable (level 1), the stable on level 7, the village flock (why), the raiders' horses
  const stableAnimals = [];
  { const rs = roomById.stable, r7 = roomById.live7w, ra = mulberry(7);
    const put = (kind, rm, n, idx0) => { for (let k = 0; k < n; k++) stableAnimals.push({ kind, j: idx0 + k, x: rm.x0 + 1.0 + ra() * (rm.x1 - rm.x0 - 2.0), z: rm.zb + 1.1 + ra() * Math.min(3.5, -1.2 - rm.zb - 1.1), y: floorOf(rm), lvl: rm.lvl, yaw: -Math.PI / 2 + (ra() - 0.5) * 3, k: ra() * 9 }); };
    put('sheep', rs, 6, 0); put('goat', rs, 4, 0); put('donkey', rs, 2, 0); put('sheep', r7, 4, 6); put('goat', r7, 3, 4); }

  // ================================================================== clocks
  const tau = (t) => (t < D * 0.5 ? t : t - D);
  // lights by floor: the "imagine" wave of the hook, dark in 1963, the city on at "Derinkuyu", off when forgotten
  const lvlOn = new Array(9).fill(0);
  function lights(t) {
    for (let k = 1; k <= 8; k++) {
      const hookOn = k === 1 ? 1 : ramp(t, 0.25 + (k - 2) * 0.36, 0.6 + (k - 2) * 0.36);
      const hookOff = 1 - ramp(t, A.because1 + (8 - k) * 0.07, A.because1 + 0.3 + (8 - k) * 0.07);
      const cityOn = ramp(t, A.derin - 0.15 + (k - 1) * 0.12, A.derin + 0.2 + (k - 1) * 0.12);
      const cityOff = 1 - ramp(t, A.forgotten - 0.6 + (8 - k) * 0.15, A.forgotten - 0.3 + (8 - k) * 0.15);
      const endOn = k === 1 ? ramp(t, A.there - 0.2, D - 0.05, ease.inOut) : 0;
      const on = t < 6 ? hookOn * hookOff : t < 40 ? cityOn : t < 66 ? cityOff : endOn;
      lvlOn[k] = clamp01(on);
    }
    lvlOn[0] = 0;
    return lvlOn;
  }
  // the heyday crowd: there whenever its floor is lit, except while the town is up in the village (why)
  const upTown = (t) => win(t, A.because2 + 0.1, A.vanish + 0.2, 0.45);
  // the extra crowd ("room for 20,000")
  const extra = (t) => Math.max(ramp(t, A.room - 0.1, A.k20 + 0.4) * (1 - ramp(t, A.because2, A.because2 + 0.5)), ramp(t, A.vanish, A.wait) * (1 - ramp(t, A.forgotten - 0.6, A.forgotten)));
  // sun: golden hour; forty years of days in the time-lapse
  const lapseK = (t) => ramp(t, A.forty - 0.3, A.walked - 0.2, ease.inOut);
  const LAPSE_DAYS = 3, LAPSE_EXTRA = 24;            // days of sun in the time-lapse; extra walking seconds for the town
  const lapseW = (t) => (t < A.forty - 0.3 ? 0 : lapseK(t) * LAPSE_EXTRA);
  const townT = (t) => (t < D * 0.5 ? t : t + lapseW(t) - LAPSE_EXTRA - D);   // the town's clock (continuous over the loop)

  // ================================================================== paths
  /** A walk along timed points [[t, x, y, z], ...] (linear legs, eased corners): position, yaw, distance walked. */
  function path(keys) {
    const cum = [0];
    for (let i = 1; i < keys.length; i++) { const a = keys[i - 1], b = keys[i]; cum.push(cum[i - 1] + Math.hypot(b[1] - a[1], b[3] - a[3], (b[2] - a[2]) * 0.6)); }
    return (t) => {
      let i = 1; while (i < keys.length - 1 && t > keys[i][0]) i++;
      const a = keys[i - 1], b = keys[i];
      const u = clamp01((t - a[0]) / Math.max(1e-6, b[0] - a[0]));
      const x = lerp(a[1], b[1], u), y = lerp(a[2], b[2], u), z = lerp(a[3], b[3], u);
      const dx = b[1] - a[1], dz = b[3] - a[3];
      let yaw = Math.atan2(-dz, dx);
      // ease the turn into the next leg over the last 0.25 s
      if (i < keys.length - 1 && t > b[0] - 0.25 && t <= b[0]) { const c = keys[i + 1]; const y2 = Math.atan2(-(c[3] - b[3]), c[1] - b[1]); let dd = y2 - yaw; while (dd > Math.PI) dd -= TAU; while (dd < -Math.PI) dd += TAU; if (Math.hypot(c[1] - b[1], c[3] - b[3]) > 0.01) yaw += dd * ease.inOut((t - (b[0] - 0.25)) / 0.25) * 0.5; }
      if (i > 1 && t >= a[0] && t < a[0] + 0.25) { const p = keys[i - 2]; const y0 = Math.atan2(-(a[3] - p[3]), a[1] - p[1]); let dd = y0 - yaw; while (dd > Math.PI) dd -= TAU; while (dd < -Math.PI) dd += TAU; if (Math.hypot(a[1] - p[1], a[3] - p[3]) > 0.01) yaw += dd * (1 - ease.inOut((t - a[0]) / 0.25)) * 0.5; }
      const moving = u > 0 && u < 1 && Math.hypot(dx, dz, b[2] - a[2]) > 0.01;
      const dist = cum[i - 1] + (cum[i] - cum[i - 1]) * u;
      const speed = moving ? Math.hypot(dx, dz, (b[2] - a[2]) * 0.6) / (b[0] - a[0]) : 0;
      return { x, y, z, yaw, dist, moving, speed, flat: Math.abs(dx) + Math.abs(dz) < 0.01 };
    };
  }
  const walkAt = (p, stride = 0.68) => ({ ...walkPose(p.dist / stride * Math.PI, p.moving ? Math.min(1, 0.4 + p.speed / 1.4) : 0), x: p.x, y: p.y, z: p.z, yaw: p.yaw });

  // the man: home over the cellar (frame 0) -> door -> stairs -> the wall -> the tunnel (1963)
  const STAIR = TUNNELS.find((q) => q.id === 'cellarStairs');
  const manPath = path([
    [0, -1.0, 0, -2.0], [3.95, -7.0, 0, -2.95], [4.3, -7.95, 0, -2.6], [4.55, -8.35, 0.0, -1.45], [5.55, -10.75, -3.25, -1.45],
    [5.8, -10.95, -3.4, -1.05], [6.45, -9.55, -3.4, -0.62], [8.9, -9.55, -3.4, -0.62], [9.2, -9.7, -3.4, -1.25], [9.55, -9.35, -3.4, -0.55],
    [10.3, -8.3, -3.4, -0.5], [10.9, -7.2, -3.65, -0.5], [12.6, -4.6, -7.4, -0.5], [13.2, -4.0, -8.0, -1.2], [13.9, -3.1, -8.0, -1.5], [14.7, -2.7, -8.0, -1.6]]);
  const manEnd = (t) => { // the end: walking home along the strip so that he is at frame 0's spot at t = D
    const v = 1.52, s = (D + LAPSE_EXTRA) - (t + lapseW(t));
    return { x: -1.0 + v * s, y: 0, z: -2.0, yaw: Math.PI, dist: -v * (t + lapseW(t)), moving: true, speed: v };
  };
  // the villagers' run to the hidden stair (why) and the leaving (end): door -> hole -> stairs -> stable
  const HUT_DOOR = [ENTRY.doorX, -5.1], HUT_IN = [ENTRY.doorX, -3.5];
  const stairPts = (t0, run = 3.6) => {               // from inside the hut door down into the stable, starting at t0
    const p = [[t0, HUT_IN[0], 0, HUT_IN[1]], [t0 + 0.55, -31.0, 0, -0.62], [t0 + 0.8, -29.8, 0, -0.62]];
    const L = Math.hypot(8.6, 8); const t1 = t0 + 0.8 + L / run;
    p.push([t1, -21.0, -8, -0.62]);
    return p;
  };
  const runPaths = RUN.map((_, k) => {
    const ra = mulberry(300 + k);
    const street = k % 3 === 0;
    const sx = -26 + ra() * 14, sz = street ? STREET_Z + 1.5 - ra() : -2.0 - ra() * 1.8;
    const tDoor = A.raiders1 + 2.0 + k * 0.13;
    const t0 = A.raiders1 + 0.25 + ra() * 0.45;
    const via = street ? [HUT_DOOR[0] + 1.2, -6.6] : [-25.3, -5.5];
    const dVia = Math.hypot(via[0] - HUT_DOOR[0], via[1] - HUT_DOOR[1]);
    const p = [[0, sx, 0, sz], [t0, sx, 0, sz], [tDoor - dVia / 4.6, via[0], 0, via[1]], [tDoor, HUT_DOOR[0], 0, HUT_DOOR[1]]];
    const sp = stairPts(tDoor + 0.2);
    const last = sp[sp.length - 1][0];
    const fx = -20.5 + ra() * 8.5, fz = -1.2 - ra() * 5.5;
    return { p: path([...p, ...sp, [last + 1.4, fx, -8, fz], [99, fx, -8, fz]]), tDoor, fx, fz, home: [sx, sz], k };
  });
  const leavePaths = LEAVE.map((_, k) => {
    const ra = mulberry(500 + k);
    const sx = -20 + ra() * 8, sz = -1.2 - ra() * 5;
    const t0 = A.people3 - 0.2 + k * 0.22;
    const sp = stairPts(0).reverse();               // reverse the run: stable -> hut
    const T = [[0, sx, -8, sz], [t0, sx, -8, sz], [t0 + 1.3, -21.0, -8, -0.62]];
    const dur = sp[0][0] - sp[sp.length - 1][0];
    let tt = t0 + 1.3;
    for (let j = 1; j < sp.length; j++) { tt += (sp[j - 1][0] - sp[j][0]) * 1.1; T.push([tt, sp[j][1], sp[j][2], sp[j][3]]); }
    T.push([tt + 0.6, HUT_DOOR[0], 0, HUT_DOOR[1]], [tt + 3.4, HUT_DOOR[0] + 1.5 + ra() * 3, 0, STREET_Z + 0.4 - ra() * 1.5], [tt + 9, HUT_DOOR[0] + 18 + ra() * 6, 0, STREET_Z - ra()]);
    void dur;
    return path(T);
  });
  // raiders on horseback: in across the plain, round the street, away again
  const rideTimes = { come: A.raiders1 - 2.4, arrive: A.land + 1.0, leave: A.danger + 0.3, gone: A.but1 + 1.2 };
  const ridePaths = RIDERS.map((_, k) => {
    const ra = mulberry(700 + k), o = (ra() - 0.5) * 2;
    // down off the plain from the direction of Erciyes, past the camera at the west end, into the street
    const far = [-90 + o * 6 - k * 1.5, -78 + o * 5 - (k % 3) * 2.5];
    const edge = [-64 + o * 1.5, STREET_Z - 1.5 + o * 1.5];
    const mill = [[-24 + ra() * 10, STREET_Z + (ra() - 0.5) * 2.5], [-12 + ra() * 10, STREET_Z + (ra() - 0.5) * 2.5], [-28 + ra() * 8, STREET_Z - 2 + (ra() - 0.5) * 2]];
    const T = rideTimes;
    return path([[0, ...[far[0] - 12, 0, far[1] - 40]], [T.come - 0.5, far[0] - 3, 0, far[1] - 8], [T.come + 0.0 + k * 0.08, far[0], 0, far[1]], [T.arrive + k * 0.1, edge[0], 0, edge[1]],
      [T.arrive + 0.9 + k * 0.1, mill[0][0], 0, mill[0][1]], [T.arrive + 1.7, mill[1][0], 0, mill[1][1]], [T.leave, mill[2][0], 0, mill[2][1]],
      [T.leave + 0.7, -42 + o, 0, STREET_Z - 2 + o], [T.gone, -110 + o * 8, 0, -75 + o * 8], [99, -200, 0, -140]]);
  });
  const torchPaths = TORCHERS.map((_, k) => {
    const t0 = A.if1 - 0.45 + k * 0.4;
    const sp = stairPts(t0 + 0.9, 2.4);
    return path([[0, HUT_DOOR[0] + 6 + k, 0, STREET_Z + 1], [t0 - 0.8, HUT_DOOR[0] + 3 + k * 0.6, 0, HUT_DOOR[1] - 1.2], [t0 + 0.5, HUT_DOOR[0], 0, HUT_DOOR[1]], [t0 + 0.9, HUT_IN[0], 0, HUT_IN[1]], ...sp.slice(1), [99, -14, -8, -2]]);
  });
  // spine walkers: up and down the switchback stairs on the right (a loop of the film's length)
  const spinePts = []; { const S = TUNNELS.filter((q) => /^s\d$/.test(q.id)); for (const s of S) spinePts.push([s.a[0], s.a[1], -0.5], [s.b[0], s.b[1], -0.5]); }
  const spineAt = (u) => {               // u in [0, 1): down the whole spine and back up
    const n = spinePts.length - 1, f = u < 0.5 ? u * 2 : 2 - u * 2, x = f * n, i = Math.min(n - 1, Math.floor(x)), w = x - i;
    const a = spinePts[i], b = spinePts[i + 1];
    return { x: lerp(a[0], b[0], w), y: lerp(a[1], b[1], w), z: a[2], dir: (b[0] - a[0]) * (u < 0.5 ? 1 : -1) };
  };

  // ================================================================== camera: one spline through the whole film
  const CK = [
    // hook
    [0.0, [-1.2, 0.1, 9.6], [-1.2, -0.7, 0], 50],
    [1.2, [-1.1, -1.6, 19], [-1.1, -4.6, -2], 46],
    [2.4, [-2.0, -15, 72], [-1.5, -22, -2], 38],
    [3.6, [0, -38, 176], [0, -40, -2], 32],
    [4.35, [0.4, -37.6, 172], [0, -39.6, -2], 32],
    [5.15, [-10.4, 0.6, 14.5], [-10.8, -1.2, -3], 46],
    [6.1, [-9.6, -1.9, 5.9], [-9.1, -2.4, -1.2], 46],
    [8.0, [-9.4, -2.0, 5.4], [-8.9, -2.4, -1.2], 46],
    [8.9, [-9.6, -1.9, 6.3], [-8.7, -2.6, -1.0], 48],
    [10.1, [-7.9, -2.6, 4.6], [-8.0, -3.1, -0.6], 48],
    [11.4, [-5.9, -4.3, 4.9], [-6.1, -4.9, -0.6], 48],
    [12.5, [-4.4, -6.4, 4.5], [-4.6, -7.3, -0.6], 48],
    [13.35, [-3.4, -7.0, 5.3], [-3.6, -7.7, -1.0], 48],
    // city
    [14.6, [2.0, -22, 58], [2.0, -28, -2], 42],
    [15.3, [10.6, -23.7, 6.6], [12.7, -24.4, -3.0], 44],
    [17.3, [11.5, -23.9, 4.8], [13.2, -24.5, -3.4], 42],
    [18.0, [8, -30, 40], [6, -36, -2], 40],
    [19.4, [2, -42, 178], [2, -42.5, -2], 32],
    [20.3, [1, -41, 172], [1, -42, -2], 32],
    [21.6, [-9, -18, 62], [-10, -20, -3], 38],
    [22.5, [-15.5, -6.4, 11.5], [-16, -7.4, -4], 46],
    [23.2, [-16.5, -5.6, 12.5], [-17, -6.6, -4], 46],
    // why
    [23.9, [-40, 4.0, 6.0], [-68, 2.5, -45], 40],
    [24.4, [-61.5, 1.3, 0.6], [-83, 4.0, -58], 30],
    [26.6, [-60.0, 1.2, 0.8], [-75, 2.4, -40], 28],
    [27.4, [-59.6, 1.25, 0.9], [-73.5, 2.3, -36], 27],
    'cut@27.05',
    [26.7, [-25.6, 3.0, 15.2], [-29.6, -0.7, -2.5], 46],
    [27.4, [-25.5, 2.8, 15], [-29.5, -0.8, -2.5], 46],
    [28.9, [-24.5, 1.8, 13], [-27, -2.8, -2], 46],
    [29.9, [-15, 6, 44], [-17, -5, -6], 46],
    [31.6, [-13, 6.5, 46], [-15, -5.5, -6], 46],
    // air
    [32.6, [-3.6, -31.6, 8.5], [-3.5, -32.8, -5], 50],
    [34.2, [-3.0, -31.8, 7.4], [-3.0, -32.8, -5], 50],
    [36.0, [30, 20, 92], [0, -36, -6], 38],
    [37.9, [34, 22, 96], [0, -38, -6], 38],
    [38.55, [-3, 2.0, 3.8], [-3, -0.9, -0.4], 52],
    [39.9, [-3, -80.6, 3.2], [-3, -82.6, -0.3], 52],
    [40.6, [-3, -81.0, 3.0], [-3, -82.9, -0.3], 50],
    [41.8, [-3, -80.85, 2.75], [-3, -82.7, -0.3], 48],
    'cut@41.6',
    // kitchen
    [41.7, [6.6, -15.2, 5.0], [6.7, -15.8, -1.2], 46],
    [42.8, [6.3, -15.0, 4.2], [6.6, -15.6, -1.0], 46],
    [43.6, [6.4, -15.6, 3.8], [6.6, -13.4, -0.6], 48],
    [44.6, [6.5, -15.4, 3.9], [6.6, -14.0, -0.6], 48],
    [46.4, [6.6, 0.2, 4.2], [6.6, 1.5, -0.4], 50],
    [47.4, [9.5, 3.0, 9.0], [6.0, 4.0, -2.0], 50],
    [48.2, [10, 3.2, 9.5], [6.0, 4.5, -2.0], 50],
    [49.0, [10.2, 3.3, 9.7], [6.0, 4.7, -2.0], 50],
    'cut@48.5',
    // doors: raiders with torches come in through the hut and down the ramp
    [48.2, [-27.6, 0.5, 8.6], [-30.6, -0.9, -1.6], 46],
    [49.6, [-27.0, -0.1, 8.2], [-29.6, -1.7, -1.4], 46],
    [50.7, [-26.2, -0.9, 7.8], [-28.4, -2.7, -1.2], 46],
    'cut@50.38',
    [50.2, [-2.6, -6.4, 3.05], [-3.0, -7.0, -7.0], 46],
    [51.0, [-2.6, -6.4, 3.0], [-3.0, -7.0, -7.0], 46],
    [53.2, [-2.6, -6.5, 2.6], [-3.0, -7.0, -7.0], 46],
    [54.6, [2, -36, 120], [2, -40, -2], 34],
    [55.6, [4, -40, 112], [4, -42, -2], 34],
    [56.4, [15.5, -72.0, 20], [17, -74.5, -1], 44],
    [57.3, [21, -71.6, 18], [24, -74.5, -1], 42],
    [57.9, [10, 70, 200], [-20, -20, -80], 44],
    [58.6, [-100, 4200, 5200], [-1600, 0, -4500], 40],
    [59.9, [-160, 4300, 5250], [-1600, 0, -4500], 40],
    [60.6, [-192, 4335, 5275], [-1600, 0, -4500], 40],
    'cut@60.3',
    // end
    [60.3, [-17, 6.6, 66], [-17.4, -9.6, -4], 44],
    [61.0, [-14, 5, 58], [-16, -10, -4], 44],
    [63.0, [-12, 4.5, 60], [-14, -11, -4], 44],
    [64.6, [-2, -10, 120], [-2, -24, -2], 38],
    [66.2, [-3, 6, 52], [-4, -4, -6], 40],
    [67.7, [-1.3, 0.3, 8.1], [-1.25, -0.55, 0], 50],
  ];
  // wrap: the last keys before the first, the first keys after the last, so the spline runs through the loop point
  // hard cuts: 'cut@t' splits the keys into segments, each with its own spline (keys may run past the cut for the ease)
  const SEGS = [[]], CAMCUTS = [];
  for (const k of CK) { if (typeof k === 'string') { CAMCUTS.push(+k.split('@')[1]); SEGS.push([]); } else SEGS[SEGS.length - 1].push(k); }
  SEGS[0] = [...SEGS[SEGS.length - 1].slice(-3).map((k) => [k[0] - D, k[1], k[2], k[3]]), ...SEGS[0]];
  SEGS[SEGS.length - 1] = [...SEGS[SEGS.length - 1], ...CK.filter((k) => typeof k !== 'string').slice(0, 3).map((k) => [k[0] + D, k[1], k[2], k[3]])];
  function pchip(T, V) {
    const n = T.length, h = [], d = [], m = new Array(n);
    for (let i = 0; i < n - 1; i++) { h[i] = T[i + 1] - T[i]; d[i] = (V[i + 1] - V[i]) / h[i]; }
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) m[i] = 0;
      else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    }
    return (t) => {
      let i = 0; while (i < n - 2 && t > T[i + 1]) i++;
      const s = clamp01((t - T[i]) / h[i]), s2 = s * s, s3 = s2 * s;
      return (2 * s3 - 3 * s2 + 1) * V[i] + (s3 - 2 * s2 + s) * h[i] * m[i] + (-2 * s3 + 3 * s2) * V[i + 1] + (s3 - s2) * h[i] * m[i + 1];
    };
  }
  const SPL = SEGS.map((KK) => {
    const KT = KK.map((k) => k[0]);
    return { p: [0, 1, 2].map((j) => pchip(KT, KK.map((k) => k[1][j]))), q: [0, 1, 2].map((j) => pchip(KT, KK.map((k) => k[2][j]))), f: pchip(KT, KK.map((k) => k[3])) };
  });
  const segOf = (t) => { let i = 0; while (i < CAMCUTS.length && t >= CAMCUTS[i]) i++; return SPL[i]; };
  const camF = [0, 1, 2].map((j) => (t) => segOf(t).p[j](t)), tgtF = [0, 1, 2].map((j) => (t) => segOf(t).q[j](t)), fovF = (t) => segOf(t).f(t);
  const camFix = Q.has('cam') ? Q.get('cam').split(',').map(Number) : null;
  const camAt = (t) => camFix ? { p: V3(camFix[0], camFix[1], camFix[2]), q: V3(camFix[3], camFix[4], camFix[5]), fov: camFix[6] || 40 }
    : { p: V3(camF[0](t), camF[1](t), camF[2](t)), q: V3(tgtF[0](t), tgtF[1](t), tgtF[2](t)), fov: fovF(t) };

  // ================================================================== debug
  window.dbg = {
    cam: (t) => { const c = camAt(t); return { p: c.p.toArray().map((v) => +v.toFixed(2)), q: c.q.toArray().map((v) => +v.toFixed(2)), fov: +c.fov.toFixed(1) }; },
    lv: (t) => lights(t).map((v) => +v.toFixed(2)),
    info: () => renderer.info.render, people: () => nextId, scene: () => scene,
    dl: () => ({ n: RU.uDLn.value, l: RU.uDL.value.map((v) => v.toArray().map((x) => +x.toFixed(2))), c: RU.uDLc.value.map((c) => c.toArray().map((x) => +x.toFixed(2))), lant: lanternPos.toArray().map((x) => +x.toFixed(2)) }),
  };
  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 600)); } }); return out; };

  // ================================================================== update
  const flickOf = (l, i, t) => 1 + 0.07 * Math.sin(t * 11.3 + l.x * 1.7 + l.y * 0.6) + 0.05 * Math.sin(t * 23.7 + i * 1.3);
  const LANT = new THREE.Color(1.0, 0.68, 0.36), TORCH = new THREE.Color(1.0, 0.5, 0.18), FIREC = new THREE.Color(1.0, 0.42, 0.12);
  const lanternPos = V3(), tmpV = V3();
  let lastLook = {};

  function update(t) {
    const shot = shotAt(t);
    lights(t);
    flames.begin(); puffs.begin(); glowP.begin();
    tools.bread.visible = false;
    const cam = camAt(t);
    camera.position.copy(cam.p); camera.fov = cam.fov;
    const dCam = Math.abs(cam.p.z) + Math.abs(cam.p.y) * 0.3;
    camera.near = cam.p.y > 400 ? 5 : dCam > 60 ? 0.5 : 0.05;
    camera.far = cam.p.y > 400 ? 40000 : 30000;
    camera.updateProjectionMatrix(); camera.lookAt(cam.q);
    camera.updateMatrixWorld();

    // ---------------------------------------------------------- sun, sky, time-lapse
    const lk = lapseK(t);
    const phase = lk * LAPSE_DAYS;                  // whole days: golden hour again at the end
    const el0 = Math.asin(SUN_DIR.y), az0 = Math.atan2(SUN_DIR.z, SUN_DIR.x);
    const el = phase > 0 ? Math.asin(Math.sin(el0) * Math.cos(phase * TAU) + 0.95 * Math.sin(phase * TAU) * Math.cos(el0)) : el0;
    const az = az0 + phase * TAU * 0.5 * (1 - Math.cos(phase * TAU)) * 0;
    const sd = V3(Math.cos(el) * Math.cos(az + Math.sin(phase * TAU) * 0.9), Math.sin(el), Math.cos(el) * Math.sin(az + Math.sin(phase * TAU) * 0.9)).normalize();
    const day = clamp01((sd.y + 0.08) / 0.25);
    village.skyU.uSun.value.copy(sd);
    village.skyU.uNight.value = 1 - day;
    village.sun.position.copy(sd).multiplyScalar(120).add(V3(0, 0, -12));
    village.sun.intensity = 3.2 * day * clamp01(sd.y / 0.1 + 0.2);
    village.hemi.intensity = 0.15 + 0.5 * day;
    village.bounce.intensity = 0.55 * day;
    if (cam.p.y > 400) { village.sun.castShadow = false; } else village.sun.castShadow = true;
    village.frontM.position.y = -3000 * (1 - ramp(cam.p.y, 120, 700));

    // ---------------------------------------------------------- the city
    for (let k = 0; k < 9; k++) RU.uLvl.value[k] = lvlOn[k];
    RU.uTime.value = t; flames.U.uTime.value = t;
    const fire = lvlOn[2];
    RU.uFire.value = fire;
    RU.uSky.value = (0.35 + 0.65 * day) * (1 - 0.65 * ramp(t, A.found1 - 0.3, A.tunnel1) * (1 - ramp(t, A.derin - 0.2, A.derin + 0.4)));
    const in63 = ramp(t, A.because1 + 0.2, A.because1 + 0.8) * (1 - ramp(t, A.derin - 0.2, A.derin + 0.4));
    RU.uFill.value = 1 + 0.3 * in63 - 0.5 * ramp(t, A.found1 - 0.3, A.tunnel1) * (1 - ramp(t, A.derin - 0.2, A.derin + 0.4)) + 0.8 * ramp(t, A.forgotten, A.forgotten + 1) * (1 - ramp(t, A.walked, A.there));
    const xr = win(t, A.cut + 0.1, A.some - 0.15, 0.5);
    RU.uXray.value = xr; ghost.mat.uniforms.uK.value = ramp(t, A.cut + 0.1, A.every + 0.2, ease.inOut) * (1 - ramp(t, A.some - 0.3, A.some + 0.1));
    ghost.mat.uniforms.uTime.value = t; ghost.mat.uniforms.uFlow.value = ramp(t, A.every - 0.3, A.every + 0.3);
    ghost.mesh.visible = ghost.mat.uniforms.uK.value > 0.001;
    ghost.mesh.material.depthTest = false;

    // ---------------------------------------------------------- moving lights: lantern (1963), torches (raiders), fire
    const DL = [];
    const extraSlots = [];
    // the lantern: on the cellar floor, then in the man's hand through the tunnel
    let lantOn = (t > A.because1 + 0.3 && t < 14.7) ? 1 : 0;
    // ---------------------------------------------------------- people
    ppl.begin();
    for (const h of Object.values(herd)) h.begin();
    // the man
    let manP = null;
    if (t < 14.7) {
      const p = manPath(t);
      let pose = walkAt(p, 0.7);
      pose.arms = [pose.arms[0], pose.arms[1], 0.55, 2.35, 0.05, -0.05];                 // the hammer on his right shoulder
      if (t > 6.45 && t < 8.9) {                                                          // two blows: knocked (7.17), wall (8.04)
        const k1 = A.knocked, k2 = A.wall;
        let u;
        if (t < k1 - 0.16) u = 0;
        else if (t < k1) u = ease.in((t - (k1 - 0.16)) / 0.16);
        else if (t < k1 + 0.12) u = 1;
        else if (t < k2 - 0.3) u = 1 - ease.inOut((t - (k1 + 0.12)) / (k2 - 0.3 - k1 - 0.12));
        else if (t < k2 - 0.16) u = 0;
        else if (t < k2) u = ease.in((t - (k2 - 0.16)) / 0.16);
        else u = 1 - 0.25 * ramp(t, k2 + 0.15, 8.9);
        const raise = ramp(t, 6.45, 6.85);
        const sw = swingPose(u);
        const arms = pose.arms.map((v, j) => lerp(v, sw.arms[j], raise));
        pose = { ...pose, ...sw, arms, lean: lerp(pose.lean ?? 0, sw.lean, raise), x: p.x, y: p.y, z: p.z, yaw: 0, walk: 0 };
      }
      if (t >= 8.9 && t < 9.6) pose = { ...pose, ...lanternPose(t, 0, ramp(t, 9.15, 9.5)), crouch: win(t, 9.15, 9.15, 0.25) * 0.6, arms: [0.1, 0.2, 0.3 + 0.9 * ramp(t, 9.15, 9.5), 0.6, 0.05, 0] };
      if (t >= 9.6) { const lp = lanternPose(t, 0, 1 - ramp(t, 10.55, 10.95) + ramp(t, 13.05, 13.5));   // low on the steep stair (the ceiling), up again in the hall
        pose.arms = [pose.arms[0], pose.arms[1], lp.arms[2], lp.arms[3], 0.05, -0.1]; pose.headTilt = -0.1; }
      ppl.set(MAN, { ...pose, fade: ramp(t, 14.3, 14.65) });
      manP = p;
    } else if (t > A.forty - 0.3) {
      const p = manEnd(t);
      const pose = walkAt(p, 0.7);
      pose.arms = [pose.arms[0], pose.arms[1], 0.55, 2.35, 0.05, -0.05];
      ppl.set(MAN, { ...pose, fade: 1 - ramp(t, A.forty, A.years) });
      manP = p;
    }
    // the hammer: on the shoulder, swung, then dropped by the wall
    {
      const hm = tools.hammer;
      const inUse = t < 8.95 || t > A.forty - 0.3;
      hm.visible = t < 9.6 || t > A.forty - 0.1;
      if (inUse && (t < 13 || t > A.forty)) {
        const swinging = t > 6.45 && t < 8.95;
        inHand(hm, ppl.handM[MAN * 2 + 1], swinging ? { x: 0, y: 0.05, z: 0, rz: 0.0 } : { x: 0.02, y: 0.08, z: -0.02, rz: -2.2, rx: 0.15 });
      } else { hm.matrixAutoUpdate = false; hm.matrix.compose(V3(-9.95, -3.35, -0.95), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.4, 1.5)), V3(1, 1, 1)); }
      hm.updateMatrixWorld(true);
    }
    // the lantern: on the floor by the wall, then in his left... right hand (after the blows)
    {
      const ln = tools.lantern;
      ln.visible = lantOn > 0;
      if (t < 9.3) { ln.matrixAutoUpdate = false; ln.matrix.makeTranslation(-10.1, -3.4 + 0.31, -1.45); }
      else inHand(ln, ppl.handM[MAN * 2 + 1], { y: 0.02 });
      ln.updateMatrixWorld(true);
      lanternPos.set(0, -0.17, 0).applyMatrix4(ln.matrixWorld);
      if (lantOn) {
        const fl = 1 + 0.05 * Math.sin(t * 17) + 0.04 * Math.sin(t * 29 + 1);
        DL.push([lanternPos.x, lanternPos.y, lanternPos.z, 10, LANT.clone().multiplyScalar(0.95 * fl)]);
        extraSlots.push({ x: lanternPos.x, y: lanternPos.y, z: lanternPos.z, r: 10, c: LANT, p: 0.95 * fl });
        flames.add(lanternPos.x, lanternPos.y - 0.05, lanternPos.z + 0.002, 0.035, 0.06, 1.2, 3, 0.55);
      }
    }
    // the spinner under his feet (frame 0 / the end) and the city crowd
    const spinFade = Math.min(1 - lvlOn[1] * (t < 6 || t > 66 ? 1 : 0), 1);
    ppl.set(SPINNER, { x: -1.6, y: -3.7, z: -2.6, yaw: -Math.PI / 2 - 0.5, kneel: 1, ...bakePose(t, 0.2 + 0.15 * Math.sin(t * 2.2)), arms: [0.9 + 0.15 * Math.sin(t * 3), 1.4, 1.6 + 0.1 * Math.sin(t * 6), 0.4, 0.2, 0.1], lean: 0.12, headTilt: 0.25, fade: spinFade });
    const upK = upTown(t), exK = extra(t);
    for (const c of crowd) {
      let vis = lvlOn[c.lvl];
      if (t < 6 && c.room === 'cellar3') vis = 0;                // only the spinner in the frame-0 room
      if (t > 6 && t < 60 && upK > 0) vis *= 1 - upK;
      if (c.tier === 1) vis *= exK;
      if (t > 60.5 && c.tier === 0) vis *= 1 - ramp(t, A.used + (c.x + 20) * 0.02, A.used + 1.2 + (c.x + 20) * 0.02) * 0;   // (the leavers are their own cast)
      if (t > 66) vis = 0;
      if (vis <= 0.01) continue;
      let pose;
      if (c.act === 'bench') pose = { ...idle(t, c.k), sit: 1, y: c.y - 0.06 };
      else if (c.act === 'kneel') pose = { ...bakePose(t, 0.3 + 0.2 * Math.sin(t * 1.7 + c.k)), kneel: 1 };
      else if (c.act === 'sitf') pose = { ...idle(t, c.k), sit: 1, y: c.y - 0.42 };
      else pose = idle(t, c.k);
      // the air beat: in the crowded hall a few fan themselves, heads turn up to the shafts
      if (c.room === 'hall4' && t > A.but1 && t < A.cut) pose.headTilt = -0.25 * win(t, A.need, A.cut - 0.2);
      ppl.set(c.i, { ...pose, x: c.x, y: pose.y ?? c.y, z: c.z, yaw: c.yaw, scale: c.child ? 0.66 : 0.94, fade: 1 - clamp01(vis * 1.25) });
    }
    // the kitchen
    { const kv = lvlOn[2] * (1 - upK);
      if (kv > 0.01) {
        const slap = Math.sin(t * 2.6) * 0.5 + 0.5;
        // the baker kneels behind the tandir, facing us, slapping flatbread onto its inner wall
        ppl.set(BAKER, { x: OVEN.x + 0.05, y: KF, z: OVEN.z - 1.12, yaw: -Math.PI / 2, ...bakePose(t, slap), fade: 1 - kv });
        ppl.set(KNEAD, { x: OVEN.x + 1.95, y: KF, z: -2.3, yaw: -Math.PI / 2 - 0.9, ...bakePose(t, 0.35 + 0.25 * Math.sin(t * 4.1)), fade: 1 - kv });
        ppl.set(KCHILD, { x: OVEN.x + 1.3, y: KF, z: -1.55, yaw: -2.1, ...idle(t, 4), headTilt: 0.2, scale: 0.62, fade: 1 - kv });
        inHand(tools.bread, ppl.handM[BAKER * 2 + 1], { y: -0.03, rx: Math.PI / 2 }); tools.bread.visible = kv > 0.3;
        const fb = FIRE, fk = 1 + 0.15 * Math.sin(t * 9.1) + 0.1 * Math.sin(t * 17.3);
        for (let j = 0; j < 5; j++) flames.add(fb.x + Math.cos(j * 2.4) * 0.22, KF - 0.25, fb.z + Math.sin(j * 2.4) * 0.12, 0.16, 0.32 + 0.08 * Math.sin(t * 7 + j), 1.5 * kv, 40 + j, j === 0 ? 1.2 : 0);
        extraSlots.push({ x: fb.x, y: KF + 0.3, z: fb.z, r: 8, c: FIREC, p: 3.0 * kv * fk });
      } }
    // the carvers
    { const cv = lvlOn[3] * (1 - upK);
      if (cv > 0.01) {
        const per = 0.62, ph = ((t - A.carved + 10 * per) % per) / per;
        const u = ph < 0.7 ? 1 - ease.inOut(ph / 0.7) : ease.in((ph - 0.7) / 0.3);
        ppl.set(CARVER, { x: 13.2, y: LV[3], z: -3.0, yaw: 0, ...pickPose(u), fade: 1 - cv });
        inHand(tools.pick, ppl.handM[CARVER * 2 + 1], { rz: 0.0 }); tools.pick.visible = true;
        const bt = ((t * 0.4) % 1);
        const bx = 12.4 - 3.6 * Math.sin(bt * Math.PI);
        ppl.set(BASKET, { ...walkPose(t * 6, 0.9), x: bx, y: LV[3], z: -4.6, yaw: bt < 0.5 ? Math.PI : 0, arms: [2.6, 2.2, 2.6, 2.2, 0.1, 0.1], fade: 1 - cv });
      } else tools.pick.visible = false;
      tools.pick.updateMatrixWorld(true); }
    // the door pushers (hallA) and the woman with them
    const heroK = ramp(t, A.rolled - 0.05, A.weighing - 0.05, ease.inOut);
    { const hv = lvlOn[1] * (1 - upK);
      const hd = DOORS[0], x0 = restX(hd), sx = x0 + (hd.x - x0) * heroK;
      if (hv > 0.01) {
        const pushing = t > A.people2 - 0.1 && t < A.tonne;
        const zb = roomById.hallA.zb;
        ppl.set(PUSH1, pushing ? { x: sx + DOOR_R + 0.42, y: LV[1], z: zb + 0.75, yaw: Math.PI - 0.15, ...pushPose(t, 0), walk: 0.5 * (t > A.rolled - 0.05 && t < A.weighing) , phase: t * 7, fade: 1 - hv } : { x: 0.4, y: LV[1], z: -3.2, yaw: -2.6, ...idle(t, 1), fade: 1 - hv });
        ppl.set(PUSH2, pushing ? { x: sx + DOOR_R + 1.05, y: LV[1], z: zb + 1.15, yaw: Math.PI - 0.25, ...pushPose(t, 2), walk: 0.5 * (t > A.rolled - 0.05 && t < A.weighing), phase: t * 7 + 1, fade: 1 - hv } : { x: -0.6, y: LV[1], z: -2.4, yaw: -2.0, ...idle(t, 2), fade: 1 - hv });
        ppl.set(PUSHW, { x: 0.6, y: LV[1], z: -1.6, yaw: -2.4, ...(t > A.people2 - 0.5 && t < A.inside ? beckon(t, 3) : idle(t, 3)), fade: 1 - hv });
      } }
    // the well: a woman at the windlass lowers the bucket; the bucket falls to the water and is hauled up
    {
      const s = SHAFTS[0];
      const tb0 = A.some - 0.05, tHit = A.water;
      let by;
      if (t < tb0) by = 0.9;
      else if (t < tHit) { const u = (t - tb0) / (tHit - tb0); by = lerp(0.9, WATER_Y + 0.12, Math.pow(u, 1.6)); }
      else if (t < A.became) by = WATER_Y + 0.12 - 0.1 * Math.sin(Math.min(1, (t - tHit) / 0.3) * Math.PI);
      else by = WATER_Y + 0.12 + 30 * ease.in(clamp01((t - A.became) / 1.6));
      const bvis = t > A.cut && t < A.kitchens + 0.6;
      tools.bucket.visible = bvis; tools.rope.visible = bvis;
      tools.bucket.position.set(s.x, by + 0.13, s.z - 0.25);
      tools.bucket.rotation.set(0.1 * Math.sin(t * 3), t * 0.6, 0.06 * Math.sin(t * 2.3));
      const top = 1.38, len = top - (by + 0.27);
      tools.rope.position.set(s.x, by + 0.27 + len / 2, s.z - 0.3); tools.rope.scale.set(1, Math.max(0.01, len), 1);
      water.U.uTime.value = t; water.U.uRip.value = tHit;
      // daylight down the shaft, a pool of it on the water and its bounce on the walls (the well shot only)
      const wellK = win(t, A.some - 0.3, 41.75, 0.35);
      beam.U.uK.value = wellK; beam.U.uTime.value = t; beam.mesh.visible = wellK > 0.005; water.U.uWell.value = 0.25 + 0.75 * wellK;
      if (wellK > 0.01) DL.push([s.x, WATER_Y + 0.7, s.z - 0.3, 6.5, new THREE.Color(0.55, 0.72, 0.85).multiplyScalar(0.8 * wellK)]);
      ppl.set(HAULER, { x: s.x + 1.25, y: 0, z: s.z - 0.85, yaw: Math.PI - 0.3, ...(t < tHit ? lanternPose(t, 0, 0.3) : haulPose(t)), arms: t < tHit ? [1.4, 0.6, 1.5, 0.5, 0.1, 0.1] : haulPose(t).arms, fade: 1 - win(t, A.cut, A.kitchens, 0.3) });
      // the splash
      if (t > tHit && t < tHit + 1.2) {
        const a = t - tHit, rs = mulberry(91);
        for (let j = 0; j < 26; j++) { const an = rs() * TAU, v = 0.8 + rs() * 1.6, up = 1.5 + rs() * 2.5;
          const px = s.x + Math.cos(an) * v * a * 0.5, pz = s.z - 0.25 + Math.sin(an) * v * a * 0.35, py = WATER_Y + up * a - 4.9 * a * a;
          if (py > WATER_Y - 0.05) glowP.add(px, py, Math.min(pz, -0.05), 0.04 + 0.03 * rs(), 0.5, 0.7, 0.85, 0.5 * (1 - a / 1.2)); }
      }
    }
    // the long tunnel: a glow runs out along it, off the edge of the city, towards the next town
    { const u = clamp01((t - A.and3 + 0.1) / (A.lead + 0.5 - A.and3)), on = win(t, A.and3 - 0.1, A.lead + 0.4, 0.3);
      if (on > 0.01) {
        const hx = lerp(8.5, 46, u), hy = -74.75 - 0.012 * (hx - 8.5), hz = -0.45;
        glowP.add(hx, hy + 0.35, hz, 1.6, 1.0, 0.7, 0.4, 0.9 * on, 0, 99);
        for (let j = 0; j < 60; j++) { const x = hx - j * 0.3; if (x < 8.5) break; const f = 1 - j / 60;
          glowP.add(x, hy + 0.35 + 0.03 * Math.sin(j * 1.7 + t * 6), hz, 0.45 * f + 0.12, 1.0, 0.66, 0.34, 1.6 * on * f * f, 0, j); }
        DL.push([hx, hy + 0.4, hz, 4, new THREE.Color(1.0, 0.6, 0.28).multiplyScalar(0.7 * on)]);
      } }
    // the village in the "why" beat: people about, then the run to the stair; the flock goes too
    const whyOn = t > A.because2 - 0.5 && t < A.but1 + 0.5;
    if (whyOn) {
      RUN.forEach((id, k) => {
        const rp2 = runPaths[k], p = rp2.p(t);
        const running = t > A.raiders1 && p.moving;
        let pose = running ? { ...runPose(p.dist / 1.1 * Math.PI, p.y < -0.3 ? 0.7 : 1), x: p.x, y: p.y, z: p.z, yaw: p.yaw } : { ...idle(t, k), x: p.x, y: p.y, z: p.z, yaw: -Math.PI / 2 + Math.sin(k * 7.1) * 1.2 };
        if (!running && t > A.raiders1 - 0.2 && t < A.raiders1 + 0.9) { pose.headTurn = 0; pose.yaw = Math.atan2(-(-80 - p.z), -110 - p.x); pose.arms = k % 3 === 0 ? beckon(t, k).arms : pose.arms; }
        if (!running && p.y < -7) pose = { ...idle(t, k), sit: k % 2, y: -8 - (k % 2 ? 0.42 : 0), x: p.x, z: p.z, yaw: -Math.PI / 2 + Math.sin(k * 3.3) };
        ppl.set(id, { ...pose, scale: k % 5 === 0 ? 0.66 : 0.94, fade: 1 - win(t, A.because2 - 0.3, A.but1 + 0.2, 0.3) });
      });
      // the village flock: six sheep and a donkey, driven to the stair with the people
      for (let j = 0; j < 7; j++) {
        const kind = j < 6 ? 'sheep' : 'donkey', idx = j < 6 ? 10 + j : 2;
        const ra = mulberry(900 + j);
        const tDoor = A.raiders1 + 2.05 + j * 0.3;
        const sx = -24 + ra() * 6, sz = -2.4 - ra() * 1.2;
        const pp = path([[0, sx, 0, sz], [A.raiders1 + 0.3, sx + 0.5, 0, sz], [tDoor - 1.3, -25.3, 0, -5.6], [tDoor, HUT_DOOR[0] + 0.3 * (ra() - 0.5), 0, HUT_DOOR[1] - 0.3], ...stairPts(tDoor + 0.15, 3.2), [tDoor + 5.8, -19 + ra() * 6, -8, -2 - ra() * 4], [99, -19 + ra() * 6, -8, -2 - ra() * 4]]);
        const p = pp(t);
        if (t < A.but1) herd[kind].set(idx, { x: p.x, y: p.y, z: p.z, yaw: p.yaw, phase: p.dist * 3, walk: p.moving ? (t > A.raiders1 ? 1.6 : 0.6) : 0, graze: p.moving ? 0 : 0.7, t });
      }
    }
    // raiders on horseback
    if (t > A.because2 && t < A.but1 + 1.4) {
      RIDERS.forEach((id, k) => {
        const p = ridePaths[k](t);
        herd.horse.set(k, { x: p.x, y: 0, z: p.z, yaw: p.yaw, phase: p.dist / 3.2 * TAU, walk: p.moving ? (p.speed > 6 ? 2 : 1) : 0, t, turn: 0 });
        const sm = herd.horse.saddle(k); const sp = V3().setFromMatrixPosition(sm);
        ppl.set(id, { ...ridePose(t, k), x: sp.x, y: sp.y - 0.46, z: sp.z, yaw: p.yaw, cloakK: 0.3 });
      });
      // the dust they raise
      if (t > rideTimes.come - 0.5 && t < rideTimes.arrive + 2.5) {
        const rs = mulberry(33);
        for (let j = 0; j < 70; j++) {
          const k = j % RIDERS.length, age = (j / 70) * 2.2, tt = t - age;
          if (tt < rideTimes.come - 0.5) continue;
          const p = ridePaths[k](tt), sp = p.speed;
          if (sp < 3) continue;
          const sz = 1.4 + age * 3.2 + rs() * 1.2;
          puffs.add(p.x + (rs() - 0.5) * 4.5, 0.5 + age * 1.3, p.z + (rs() - 0.5) * 3, sz, 0.95, 0.74, 0.52, 0.4 * (1 - age / 2.2) ** 1.3, rs() * 6, rs());
        }
      }
    }
    // raiders on foot with torches (the doors beat)
    if (t > A.if1 - 1.2 && t < A.inside) {
      TORCHERS.forEach((id, k) => {
        const p = torchPaths[k](t);
        ppl.set(id, { ...walkAt(p, 0.62), arms: [0.1, 0.2, 2.2, 0.9, 0.05, -0.1], headTilt: -0.05 });
        const tg = torches[k]; inHand(tg, ppl.handM[id * 2 + 1], { y: 0.0, rz: 0.5 }); tg.visible = true; tg.updateMatrixWorld(true);
        const fp = V3(0, 0.3, 0).applyMatrix4(tg.matrixWorld);
        const fk = 1 + 0.18 * Math.sin(t * 13 + k) + 0.1 * Math.sin(t * 27 + k * 2);
        flames.add(fp.x, fp.y - 0.04, fp.z, 0.16, 0.36, 1.8, 60 + k, 0.9);
        if (DL.length < 4) DL.push([fp.x, fp.y + 0.1, fp.z, 10, TORCH.clone().multiplyScalar(2.4 * fk)]);
        extraSlots.push({ x: fp.x, y: fp.y + 0.1, z: fp.z, r: 10, c: TORCH, p: 2.4 * fk });
      });
    } else torches.slice(0, 3).forEach((g) => (g.visible = false));
    // a torch behind the hero door: glow round the corner until the stone shuts it out
    if (t > A.people2 - 0.6 && t < A.tonne) {
      const d = DOORS[0], zb = roomById.hallA.zb, u = ramp(t, A.people2 - 0.6, A.weighing, ease.out);
      const px = lerp(d.x - d.side * 2.8, d.x - d.side * 0.2, u), pz = lerp(zb - 2.1, zb - 1.6, u), py = LV[1] + 1.4;
      const k = (1 - heroK) * ramp(t, A.people2 - 0.6, A.people2) * (1 + 0.2 * Math.sin(t * 13));
      if (k > 0.01 && DL.length < 4) DL.push([px, py, pz, 9, TORCH.clone().multiplyScalar(3.2 * k)]);
      const tg = torches[3]; tg.visible = k > 0.05; tg.matrixAutoUpdate = true; tg.position.set(px, py - 0.25, pz); tg.rotation.set(0.2, 0, 0.3); tg.updateMatrixWorld(true);
      if (k > 0.05) flames.add(px + 0.03, py + 0.04, pz, 0.16, 0.36, 1.8 * k, 64, 0.9);
    } else torches[3].visible = false;
    // the leaving (1920s)
    if (t > A.people3 - 1 && t < A.forty + 0.5) {
      LEAVE.forEach((id, k) => {
        const p = leavePaths[k](t);
        const pose = walkAt(p, 0.66);
        pose.arms = k % 3 === 0 ? [0.1 + 0.3 * Math.sin(p.dist * 4.6), 0.25, 2.9, 2.4, 0.05, 0.05] : pose.arms;   // a bundle on the shoulder
        ppl.set(id, { ...pose, scale: k % 4 === 0 ? 0.66 : 0.94, fade: Math.max(1 - ramp(t, A.people3 - 0.8, A.people3 - 0.2), ramp(t, A.forgotten + 0.6, A.forty)) });
      });
    }
    // the town: walking along the street and the strip by the cut (the hook, the end, the time-lapse)
    const townVis = t < A.because1 + 0.6 ? 1 - ramp(t, A.because1, A.because1 + 0.6) : ramp(t, A.forgotten + 0.3, A.forty);
    if (townVis > 0.01) {
      const tt = townT(t);
      TOWN.forEach((id, k) => {
        const ra = mulberry(1100 + k);
        const lane = k % 3 === 0 ? -1.6 - ra() * 0.8 : STREET_Z + (ra() - 0.5) * 3;
        const v = (0.9 + ra() * 0.6) * (ra() < 0.5 ? 1 : -1), L = 130;
        const ph = ra() * L;
        let x = ((v * tt + ph) % L + L) % L - 65;
        if (k % 3 === 0 && x > -12 && x < -2) x += 0;             // the strip walkers pass the man's spot too
        const p = { x, y: 0, z: lane, yaw: v > 0 ? 0 : Math.PI, dist: v * tt, moving: true, speed: Math.abs(v) };
        if (Math.abs(x) > 62) return;
        ppl.set(id, { ...walkAt(p, 0.68), dist: undefined, fade: 1 - townVis });
      });
    }
    // spine walkers in the heyday
    SPINE.forEach((id, k) => {
      const lvAvg = 0.5 * (lvlOn[1] + lvlOn[8]);
      const vis = Math.min(lvlOn[2], lvlOn[6]) * (1 - upK) * (t < 60 ? 1 : 0);
      if (vis < 0.01) return;
      const u = ((t / D) * 2 + k / SPINE.length) % 1, q = spineAt(u), q2 = spineAt((u + 0.0005) % 1);
      const dist = u * 400;
      ppl.set(id, { ...walkPose(dist / 0.6 * Math.PI, 1), x: q.x, y: q.y, z: q.z, yaw: q2.x - q.x >= 0 ? 0 : Math.PI, fade: 1 - vis });
      void lvAvg;
    });
    // the stable animals
    for (const a of stableAnimals) {
      const vis = lvlOn[a.lvl] * (1 - upK) * (t > 66 ? 0 : 1);
      if (vis < 0.5) continue;
      herd[a.kind].set(a.j, { x: a.x, y: a.y, z: a.z, yaw: a.yaw + 0.2 * Math.sin(t * 0.3 + a.k), graze: 0.5 + 0.5 * Math.sin(t * 0.7 + a.k), t, turn: 0.3 * Math.sin(t * 0.5 + a.k * 2) });
    }
    ppl.commit();
    for (const h of Object.values(herd)) h.commit();

    // ---------------------------------------------------------- props
    DOORS.forEach((d, i) => {
      if (i === 0) { doors.set(0, heroK * (1 - ramp(t, A.people3, A.people3 + 1.5))); return; }
      const tc = A.across2 + (i - 1) * 0.22;
      doors.set(i, ramp(t, tc, tc + 0.75, ease.inOut) * (1 - ramp(t, A.people3, A.people3 + 1.5)));
    });
    wall.set(ramp(t, A.knocked, A.knocked + 0.12) * (1 - ramp(t, A.wall, A.wall + 0.01)) + (t > A.knocked + 0.2 && t < A.wall ? 0.6 : 0), t >= A.wall ? t - A.wall : -1);
    wall.mesh.visible = t < 13 || t > 60;
    if (t > 60) wall.set(0, -1);

    // ---------------------------------------------------------- flames of the lamps
    const lampsK = city.lamps;
    for (let i = 0; i < lampsK.length; i++) {
      const l = lampsK[i], on = lvlOn[l.lvl];
      if (on < 0.02) continue;
      const f = flickOf(l, i, t);
      flames.add(l.x + 0.045, l.y - 0.075, l.z + 0.02, 0.03, 0.06 * f, on * 1.1, i, 0.42);
    }
    flames.commit();
    tools.globeMat.color.setRGB(1.0, 0.72, 0.4).multiplyScalar(2.2 * lantOn);

    // ---------------------------------------------------------- dynamic lights into the rock shader and the lamp slots
    RU.uDLn.value = Math.min(4, DL.length);
    for (let k = 0; k < 4; k++) { const L = DL[k]; if (L) { RU.uDL.value[k].set(L[0], L[1], L[2], L[3]); RU.uDLc.value[k].copy(L[4]); } else { RU.uDL.value[k].set(0, -500, 0, 1); RU.uDLc.value[k].setRGB(0, 0, 0); } }
    assignLamps(LU, city.lamps, lvlOn, cam.q, extraSlots, (l, i) => flickOf(l, i, t));
    LU.uUFill.value.setRGB(0.05, 0.062, 0.085).multiplyScalar(RU.uFill.value);

    // ---------------------------------------------------------- particles

    // the wall bursting: a cloud of dust and grit into the tunnel and back into the cellar, lit by the lantern
    if (t > A.knocked && t < 12.5) {
      const rs = mulberry(42);
      const hits = [[A.knocked, 14], [A.wall, 70]];
      for (const [th, n] of hits) {
        if (t < th) continue;
        const a = t - th;
        for (let j = 0; j < n; j++) {
          const dir = rs() < 0.7 ? 1 : -1, sp = 0.6 + rs() * 2.2, life = 2.5 + rs() * 2.5;
          if (a > life) { rs(); rs(); rs(); continue; }
          const k = 1 - Math.exp(-a * 1.8);
          const x = -8.4 + dir * sp * k * 1.1, y = -2.4 + (rs() - 0.5) * 1.6 + 0.25 * a - (rs() * 0.3) * k, z = -0.4 + (rs() - 0.5) * 0.7;
          const dl = Math.hypot(x - lanternPos.x, y - lanternPos.y, z - lanternPos.z);
          const lit = 0.2 + 0.75 / (1 + dl * dl);
          puffs.add(x, y, Math.min(z, -0.08), 0.35 + a * 0.35 + rs() * 0.3, 0.62 * lit, 0.5 * lit, 0.38 * lit, 0.4 * (1 - a / life) ** 1.6 * (th === A.knocked ? 0.5 : 1), rs() * 6, rs());
        }
      }
    }
    // dust motes in the lantern light (the tunnel)
    if (lantOn && t > 9) { const rs = mulberry(5); for (let j = 0; j < 40; j++) { const x = lanternPos.x + (rs() - 0.5) * 3, y = lanternPos.y + (rs() - 0.5) * 2 + Math.sin(t * 0.5 + j) * 0.2, z = -0.2 - rs() * 0.8;
      glowP.add(x + 0.1 * Math.sin(t * 0.7 + j), y, z, 0.012, 1.0, 0.75, 0.45, 0.5 / (1 + Math.hypot(x - lanternPos.x, y - lanternPos.y) ** 2), 0, j); } }
    // carving: chips and puffs at each blow
    if (lvlOn[3] > 0.3 && t > A.acity && t < A.deep1) {
      const per = 0.62;
      for (let b = 0; b < 3; b++) {
        const tHit = A.carved + (Math.floor((t - A.carved) / per) - b) * per + per * 0.98, a = t - tHit;
        if (a < 0 || a > 1.4) continue;
        const rs = mulberry(Math.floor(tHit * 100));
        for (let j = 0; j < 14; j++) { const vx = -(0.8 + rs() * 2.2), vy = 0.5 + rs() * 2.2, vz = (rs() - 0.5) * 1.6;
          const y = -24.3 + vy * a - 4.9 * a * a; if (y < LV[3] + 0.03) continue;
          puffs.add(14.05 + vx * a, y, Math.min(-0.1, -3.0 + vz * a), 0.035 + rs() * 0.03, 0.55, 0.47, 0.37, 0.95, rs() * 6, rs()); }
        for (let j = 0; j < 8; j++) puffs.add(13.95 - a * 0.4 * rs(), -24.3 + a * 0.3 + (rs() - 0.5) * 0.4, -3.0 + (rs() - 0.5) * 0.6, 0.25 + a * 0.6, 0.72, 0.62, 0.5, 0.3 * (1 - a / 1.4), rs() * 6, rs());
      }
    }
    // the kitchen smoke: up into the shaft and out of its mouth into the sky
    if (lvlOn[2] > 0.05) {
      const rs = mulberry(77), N = 110, life = 7;
      for (let j = 0; j < N; j++) {
        const born = Math.floor(t * N / life) - j, a = t - born * life / N;
        const sd = mulberry(born * 7 + 3)(), sd2 = mulberry(born * 13 + 1)();
        let x = OVEN.x + (sd - 0.5) * 0.25, y = KF + 0.3, z = OVEN.z + (sd2 - 0.5) * 0.2, size = 0.25;
        // rise to the ceiling under the shaft, then up the shaft (drawn by the draught), then out and drifting
        const rise = 1.2 * a + 0.9 * a * a;
        y += rise; const shaftB = SHAFTS[2].y1;
        size = 0.22 + Math.min(a, 1.2) * 0.35;
        if (y > shaftB) { x = lerp(x, SHAFTS[2].x + (sd - 0.5) * 0.5, clamp01((y - shaftB) / 1.2)); z = lerp(z, SHAFTS[2].z + (sd2 - 0.5) * 0.3, clamp01((y - shaftB) / 1.2)); size = Math.min(size, 0.55); }
        if (y > 0.6) { const o = y - 0.6; x += o * 0.9 + Math.sin(o * 0.7 + sd * 6) * 0.3 * o; y = 0.6 + o * 0.55; z -= o * 0.3; size = 0.55 + o * 0.45; }
        const alpha = 0.32 * lvlOn[2] * clamp01(a * 2) * (1 - clamp01(a / life));
        const lit = y < -13 ? 0.45 + 0.6 * Math.exp(-Math.max(0, y - KF) * 0.8) : y < 0 ? 0.25 : 0.95;
        const col = y < 0 ? [0.36 * lit + 0.1, 0.31 * lit + 0.08, 0.27 * lit + 0.07] : [0.62, 0.58, 0.55];
        puffs.add(x, y, Math.min(z, -0.05), size, col[0], col[1], col[2], alpha, sd * 6 + a * 0.4, sd2);
        void rs;
      }
    }
    // air: motes drawn down the shafts (the air beat)
    const airK = win(t, A.need, A.some + 0.2, 0.5);
    if (airK > 0.01) {
      for (const s of SHAFTS) {
        const rs = mulberry(Math.floor(s.x * 10) + 400);
        for (let j = 0; j < 45; j++) {
          const sp = 2.2 + rs() * 1.5, off = rs() * 40, r0 = rs() * s.r * 0.8, an = rs() * TAU;
          const len = s.y0 - s.y1, y = s.y0 - ((t * sp + off) % len);
          const z = s.z + Math.sin(an) * r0; if (z > -0.05) continue;
          glowP.add(s.x + Math.cos(an) * r0, y, z, 0.03, 0.55, 0.8, 1.0, 0.8 * airK, 0, j);
        }
      }
    }
    // door thuds: a puff of dust at the foot of each stone as it lands in the doorway
    DOORS.forEach((d, i) => {
      const tc = i === 0 ? A.weighing - 0.05 : A.across2 + (i - 1) * 0.22 + 0.75, a = t - tc;
      if (a < 0 || a > 1.6) return;
      const rs = mulberry(600 + i), yF = floorOf(roomById[d.room]);
      for (let j = 0; j < 16; j++) puffs.add(d.x + (rs() - 0.5) * 1.6 + (rs() - 0.5) * a, yF + 0.1 + a * 0.3 * rs(), doorZ(d) + 0.3 + rs() * 0.6 * a, 0.25 + a * 0.5, 0.7, 0.6, 0.48, 0.35 * (1 - a / 1.6), rs() * 6, rs());
    });
    puffs.commit(); glowP.commit();

    // ---------------------------------------------------------- Kaymakli and the long tunnel (from the sky)
    const aer = win(t, A.lead - 0.4, A.people3 - 0.3, 0.4);
    longT.mat.uniforms.uK.value = ramp(t, A.lead - 0.2, A.another + 0.1, ease.inOut); longT.mat.uniforms.uA.value = aer; longT.mat.uniforms.uTime.value = t;
    longT.mesh.visible = aer > 0.01 && cam.p.y > 60 && t < 60.3;
    kayRing.visible = aer > 0.01; kayRing.material.opacity = aer * ramp(t, A.another - 0.1, A.another + 0.3); kayRing.scale.setScalar(1 + 0.15 * Math.sin(t * 4));
    const hiK = ramp(cam.p.y, 300, 1500);   // the rings are map marks: only from high up
    homeRing.visible = aer > 0.01 && hiK > 0.01 && t < 60.3; homeRing.material.opacity = aer * 0.8 * hiK; kayRing.material.opacity *= hiK; kayRing.visible = kayRing.visible && hiK > 0.01 && t < 60.3;

    // ---------------------------------------------------------- look
    overlays(t, shot);
    lastLook = lookAt(t, shot, cam);
  }

  // ================================================================== look (exposure, bloom, depth of field)
  function lookAt(t, shot, cam) {
    const dist = (x, y, z) => cam.p.distanceTo(V3(x, y, z));
    let dof = null;
    if (shot === 'knock' || shot === 'y63' && t > 5.6) dof = { focus: dist(-9.3, -2.4, -0.6), range: 1.4, max: 5 };
    else if (shot === 'carve') dof = { focus: dist(13.4, -24.4, -3.0), range: 1.6, max: 5 };
    else if (shot === 'oven' || shot === 'smokeup' && t < 44.9) dof = { focus: dist(OVEN.x, KF + 0.4, OVEN.z), range: 1.6, max: 5 };
    else if ((shot === 'tunnel' || shot === 'dive') && t < 13.7) dof = { focus: cam.p.distanceTo(lanternPos), range: 1.8, max: 3 * (1 - ramp(t, 13.25, 13.7)) };
    else if (shot === 'door') dof = { focus: dist(-3.2, -7.2, -7.2), range: 2.0, max: 4 };
    else if (shot === 'reveal' && t < 0.9 || shot === 'land' && t > 67.6) dof = { focus: dist(-1.0, 0.4, -2.0), range: 3.0, max: 3 * (shot === 'reveal' ? 1 - ramp(t, 0.3, 0.9) : ramp(t, 67.6, 68.2)) };
    const exposure = 1.0 + 0.12 * ramp(t, A.because1 + 0.4, A.because1 + 1.0) * (1 - ramp(t, A.found1 - 0.3, A.found1 + 0.3));
    return { dof, exposure, bloom: 0.2, bloomThreshold: 0.9 };
  }

  // ================================================================== overlays
  const el = {
    title: ov.el('A CITY UNDER<br>YOUR FEET', 't mid2'),
    y63: ov.el('1963', 't xl'), turkey: ov.el('CAPPADOCIA, TURKEY', 't lab2'),
    derin: ov.el('DERINKUYU', 't big amb'), derinSub: ov.el('UNDERGROUND CITY', 't lab2'),
    tuff: ov.el('SOFT VOLCANIC ROCK', 't mid2'), tuffSub: ov.el('TUFF · CUT BY HAND', 't lab2'),
    m85: ov.el('85 m', 't xl amb'), m85Sub: ov.el('DEEP (ESTIMATED)', 't lab2'),
    k20: ov.el('20,000', 't xl amb'), k20Sub: ov.el('PEOPLE', 't lab2'), animals: ov.el('+ THEIR ANIMALS', 't mid2'),
    raid: ov.el('RAIDERS', 't mid hot'),
    s50: ov.el('50+', 't xl cool'), s50Sub: ov.el('AIR SHAFTS', 't lab2'),
    well: ov.el('WATER', 't mid cool'),
    smoke: ov.el('SMOKE OUT', 't mid2'),
    kg: ov.el('UP TO 500 kg', 't mid amb'), kgSub: ov.el('ROLLED FROM THE INSIDE', 't lab2'),
    kay: ov.el('KAYMAKLI', 't lab2'), home: ov.el('DERINKUYU', 't lab2'), km: ov.el('~9 km', 't mid amb'),
    said: ov.el('SAID TO CONNECT<br>NEVER FULLY EXPLORED', 't lab2'),
    y20: ov.el('1920s', 't xl'), y20Sub: ov.el('LEFT BEHIND', 't lab2'),
    forty: ov.el('40 YEARS', 't big amb'), year: ov.el('1923', 't mid2'),
    simp: ov.el('SIMPLIFIED CUTAWAY', 't lab2 dim'),
  };
  el.simp.style.fontSize = '30px';
  const ruler = { line: ov.line('rgba(255,179,71,0.9)', 5), ticks: [], labels: [] };
  for (let k = 0; k <= 8; k++) { ruler.ticks.push(ov.line('rgba(255,179,71,0.8)', 4)); }
  const rLab0 = ov.el('0 m', 't lab2'), rLab85 = ov.el('85 m', 't lab2');
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };
  const fw = (t, a, b, f = 0.25) => Math.max(0, Math.min(ramp(t, a, a + f, ease.out), 1 - ramp(t, b - f, b, ease.inOut)));
  if (Q.has('cover') || Q.has('notext')) document.getElementById('overlay').style.display = 'none';
  function overlays(t, shot) {
    const tt = tau(t);
    place(el.title, 540, 380, t < D * 0.5 ? 1 - ramp(t, 3.3, 3.9) : ramp(t, A.there - 0.2, A.there + 0.4));
    place(el.y63, 540, 380, fw(t, A.y1963 - 0.1, A.knocked - 0.1), popScale(t, A.y1963 - 0.1));
    place(el.turkey, 540, 500, fw(t, A.turkey - 0.1, A.knocked + 0.2));
    place(el.derin, 540, 380, fw(t, A.derin - 0.05, A.carved - 0.1), popScale(t, A.derin - 0.05));
    place(el.derinSub, 540, 490, fw(t, A.derin + 0.1, A.carved - 0.1));
    place(el.tuff, 540, 380, fw(t, A.soft - 0.1, A.m85 - 0.1), popScale(t, A.soft - 0.1));
    place(el.tuffSub, 540, 480, fw(t, A.soft, A.m85 - 0.1));
    const rk = ramp(t, A.m85 - 0.1, A.deep1 - 0.1, ease.inOut);
    const mv = Math.round(85 * rk);
    el.m85.textContent = `${mv} m`;
    place(el.m85, 540, 380, fw(t, A.m85 - 0.15, A.room - 0.1), rk >= 1 ? popScale(t, A.deep1 - 0.1) : null);
    place(el.m85Sub, 540, 495, fw(t, A.m85, A.room - 0.1));
    // the ruler: in the depth shot, beside the city
    const ro = fw(t, A.m85 - 0.2, A.room - 0.05);
    if (ro > 0) {
      const top = toScreen(V3(31.5, 0, 0), camera), bot = toScreen(V3(31.5, -85 * rk, 0), camera);
      const x = Math.min(1000, top.x);
      setLine(ruler.line, [{ x, y: top.y }, { x, y: bot.y }], ro);
      for (let k = 0; k <= 8; k++) { const yy = -k * 10; const s = toScreen(V3(31.5, yy, 0), camera); setLine(ruler.ticks[k], [{ x: x - (k % 5 === 0 ? 30 : 18), y: s.y }, { x, y: s.y }], yy >= -85 * rk ? ro : 0); }
      ov.place(rLab0, x - 40, top.y, { anchor: 'r', opacity: ro }); ov.place(rLab85, x - 40, bot.y, { anchor: 'r', opacity: ro * ramp(t, A.deep1 - 0.2, A.deep1 + 0.1) });
    } else { setLine(ruler.line, [{ x: 0, y: 0 }], 0); ruler.ticks.forEach((l) => setLine(l, [{ x: 0, y: 0 }], 0)); rLab0.style.opacity = 0; rLab85.style.opacity = 0; }
    place(el.k20, 540, 380, fw(t, A.k20 - 0.1, A.because2 - 0.1), popScale(t, A.k20 - 0.1));
    place(el.k20Sub, 540, 495, fw(t, A.k20, A.animals - 0.1));
    place(el.animals, 540, 500, fw(t, A.animals - 0.05, A.because2 - 0.1), popScale(t, A.animals - 0.05));
    place(el.raid, 540, 380, fw(t, A.raiders1 - 0.1, A.whole1 - 0.1), popScale(t, A.raiders1 - 0.1));
    place(el.s50, 540, 380, fw(t, A.fifty - 0.1, A.some - 0.15), popScale(t, A.fifty - 0.1));
    place(el.s50Sub, 540, 495, fw(t, A.fifty, A.some - 0.15));
    place(el.well, 540, 420, fw(t, A.water - 0.05, A.kitchens - 0.4), popScale(t, A.water - 0.05));
    el.well.innerHTML = t < A.became ? 'WATER' : 'A WELL';
    place(el.kg, 540, 380, fw(t, A.half - 0.1, A.and3 - 0.1), popScale(t, A.half - 0.1));
    place(el.kgSub, 540, 470, fw(t, A.inside - 0.15, A.and3 - 0.1));
    // the map from the sky
    const ma = t < 60.3 ? win(t, A.lead - 0.2, A.people3 - 0.4, 0.3) : 0;   // the map ends on the cut at 60.3
    if (ma > 0) {
      const k = toScreen(KAY, camera), h = toScreen(V3(0, 0, -10), camera);
      place(el.kay, Math.min(900, Math.max(180, k.x)), k.y + 75, ma * ramp(t, A.another - 0.1, A.another + 0.2));
      place(el.home, Math.min(900, Math.max(180, h.x)), Math.min(1760, h.y - 75), ma);
      place(el.km, 540, 380, ma * ramp(t, A.allway - 0.1, A.allway + 0.2), popScale(t, A.allway - 0.1));
      place(el.said, 540, 500, ma * ramp(t, A.said - 0.1, A.said + 0.2));
    } else { el.kay.style.opacity = 0; el.home.style.opacity = 0; el.km.style.opacity = 0; el.said.style.opacity = 0; }
    place(el.y20, 540, 380, fw(t, A.y1920 - 0.15, A.forgotten), popScale(t, A.y1920 - 0.15));
    place(el.y20Sub, 540, 495, fw(t, A.y1920, A.forgotten));
    const yk = ramp(t, A.forty - 0.2, A.walked - 0.3, ease.inOut);
    el.year.textContent = String(1923 + Math.round(40 * yk));
    place(el.forty, 540, 380, fw(t, A.forty - 0.15, A.walked + 0.3), popScale(t, A.forty - 0.15));
    place(el.year, 540, 490, fw(t, A.forty, A.walked + 0.3));
    // "simplified cutaway" whenever the whole section is on screen
    const wide = ['depth', 'crowd', 'shafts', 'seal', 'dark', 'years'].includes(shot) || (shot === 'reveal' && t > 2.2) || (shot === 'y63' && t < 4.9);
    place(el.simp, 540, 1640, wide ? 0.85 : 0);
  }

  // ================================================================== post
  const blurSamples = (t) => {
    const s = shotAt(t);
    if (s === 'aerial' || (t > 57.5 && t < 58.8) || (t > 59.9 && t < 61.0)) return 5;
    if (s === 'well' && t > 38.6 && t < 40) return 4;
    return 3;
  };
  update(0);
  return {
    scene, camera, update, blurSamples,
    look: () => lastLook,
    post: { ss: SS, msaa: 0, samples: 3, shutter: 0.5, grain: 0.03, vignette: 0.3, bloom: 0.2, bloomThreshold: 0.9, exposure: 1.0, bg: '#04060A' },
  };
}

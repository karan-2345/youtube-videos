// scenes/3d/Nyos.js -- the Lake Nyos Short as one 3D world, cut on the words:
//   nyos     the crater lake and the valleys below it: night (bubbles, the eruption, the CO2 shown as a heavy fog
//            pouring through the notch and down onto a sleeping village), dawn (the red lake, the silent village,
//            the gas layer drawn in), night again (the 100 m fountain), day (the degassing pipe's fountain).
//   dio      the crater as a cut-open diorama: magma, the gas piling up in the bottom water, the lid of the lake,
//            the bottle; the trigger (a rockfall, cold rain); the rising water fizzing out; the pipe.
//   earth    a night Earth: Cameroon to Lake Kivu.      kivu   Lake Kivu at night, its shore lights.
// Everything is a pure function of t. The last shot dissolves into the hook's own first frame (the loop).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { track, ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry, DEG } from '/scenes/3d/lib/common.js';
import { height, heightGrid, buildTerrain, buildVegetation, buildTufts, RX, RZ } from '/scenes/3d/lib/land.js';
import { buildSky, applySky } from '/scenes/3d/lib/sky.js';
import { buildLake, NB } from '/scenes/3d/lib/water.js';
import { buildField, buildFog } from '/scenes/3d/lib/fog.js';
import { buildEruption, columnHeight, buildJet, buildRaft } from '/scenes/3d/lib/eruption.js';
import { buildVillages, buildCattle } from '/scenes/3d/lib/village.js';
import { buildDiorama, BOTTLE, PIPE_X, YB as DYB } from '/scenes/3d/lib/dio.js';
import { buildKivu, buildEarth, ll2xz, TOWNS, NYOS_AT, NYIRA } from '/scenes/3d/lib/kivu.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const C3 = (h) => new THREE.Color(h);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, W / HH, 1, 60000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);            // the hook's clock, continuous over the loop

  // ================================================================== sets
  const SETS = { nyos: new THREE.Group(), dio: new THREE.Group(), earth: new THREE.Group(), kivu: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  const setOf = (shot) => (['dio', 'dioday', 'dioday2'].includes(shot) ? 'dio' : shot === 'earth' ? 'earth' : ['kmap', 'kdown'].includes(shot) ? 'kivu' : 'nyos');

  // ---------------------------------------------------------------- the Nyos set
  const HG = heightGrid();
  const land = buildTerrain();
  SETS.nyos.add(land.mesh, land.far);
  const SITES = [
    { name: 'A', x: 20, z: -1990, r: 175, sx: 0.75, sz: 1.3, n: 30, lit: 0.7 },
    { name: 'B', x: 650, z: -3290, r: 150, n: 18, lit: 0.6 },
    { name: 'c1', x: -50, z: -1480, r: 60, n: 4, lit: 0.5 },
    { name: 'c2', x: -320, z: -2930, r: 90, n: 7, lit: 0.5 },
    { name: 'c3', x: 120, z: -2600, r: 70, n: 5, lit: 0.5 },
  ];
  const vill = buildVillages(HG.at, SITES);
  SETS.nyos.add(vill.group);
  const cattle = buildCattle(HG.at, [{ x: 130, z: -1880, r: 55, n: 10 }, { x: -120, z: -2160, r: 70, n: 12 }, { x: 70, z: -2320, r: 60, n: 9 }, { x: 560, z: -3150, r: 70, n: 10 }]);
  SETS.nyos.add(cattle.group);
  const nearHouse = (x, z) => vill.placed.some((p) => Math.abs(p.x - x) < 9 && Math.abs(p.z - z) < 9);
  const veg = buildVegetation(HG.at, { avoid: nearHouse });
  SETS.nyos.add(veg.group);
  const tufts = buildTufts(HG.at, 15, -2100, 150, 22000);
  SETS.nyos.add(tufts);
  const sky = buildSky(); scene.add(sky);
  const SU = sky.material.uniforms;
  const lake = buildLake({ rx: RX, rz: RZ, res: 0.5 });
  SETS.nyos.add(lake.mesh);
  const LU = lake.U;
  const field = buildField(HG.at);
  const fog = buildFog(field);
  SETS.nyos.add(fog.group);
  const erupt = buildEruption({});
  SETS.nyos.add(erupt.group);
  const raft = buildRaft(); SETS.nyos.add(raft);
  const jet = buildJet({}); jet.group.position.y = 3.1; SETS.nyos.add(jet.group);
  // a 100 m building, drawn as a ghost, beside the fountain for scale
  const tower = new THREE.Group();
  {
    const tw = 26, th = 100;
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(tw, th, tw)), new THREE.LineBasicMaterial({ color: C3('#BFE9FF'), transparent: true, opacity: 0.9 }));
    edges.position.y = th / 2; tower.add(edges);
    const floors = [];
    for (let k = 1; k < 30; k++) { const y = k * th / 30; floors.push(-tw / 2, y, tw / 2, tw / 2, y, tw / 2, tw / 2, y, tw / 2, tw / 2, y, -tw / 2); }
    const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(floors, 3));
    const fl = new THREE.LineSegments(fg, new THREE.LineBasicMaterial({ color: C3('#7FD0FF'), transparent: true, opacity: 0.35 }));
    tower.add(fl);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), new THREE.MeshBasicMaterial({ color: C3('#2A6A9A'), transparent: true, opacity: 0.12, depthWrite: false }));
    glass.position.y = th / 2; tower.add(glass);
    tower.position.set(70, 0.2, 75);
    tower.traverse((o) => { if (o.material) { o.material.toneMapped = false; o.renderOrder = 9; } });
    SETS.nyos.add(tower);
  }

  // ---------------------------------------------------------------- the diorama set
  const dio = buildDiorama({ envMap: roomEnv });
  SETS.dio.add(dio.group);
  const DU = dio.U;

  // ---------------------------------------------------------------- lights and looks
  const moonAz = -3 * DEG, moonEl = 6.5 * DEG;
  const moonDir = V3(Math.sin(moonAz) * Math.cos(moonEl), Math.sin(moonEl), -Math.cos(moonAz) * Math.cos(moonEl));
  const moonLight = V3(Math.sin(-10 * DEG) * Math.cos(32 * DEG), Math.sin(32 * DEG), -Math.cos(-10 * DEG) * Math.cos(32 * DEG));
  const sunDawn = V3(Math.sin(96 * DEG) * Math.cos(24 * DEG), Math.sin(24 * DEG), -Math.cos(96 * DEG) * Math.cos(24 * DEG));
  const sunDay = V3(Math.sin(130 * DEG) * Math.cos(52 * DEG), Math.sin(52 * DEG), -Math.cos(130 * DEG) * Math.cos(52 * DEG));
  const key = new THREE.DirectionalLight(C3('#A9BCFF'), 1.8);
  key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.6;
  scene.add(key, key.target);
  const hemi = new THREE.HemisphereLight(C3('#2A3C70'), C3('#0A0C12'), 0.6);
  scene.add(hemi);
  scene.fog = new THREE.FogExp2(C3('#0C1834'), 0.00005);
  const lamps = [0, 1, 2].map(() => { const l = new THREE.PointLight(C3('#FFB060'), 0, 30, 2); scene.add(l); return l; });
  const LOOK = {
    night: { sky: 'night', dir: moonLight, glit: moonDir, col: '#A9BCFF', I: 1.6, hs: '#2A3C70', hg: '#0A0C12', hI: 0.6, fog: '#0C1834', fd: 0.00005, exp: 1.25, day: 0, sunI: 0 },
    dawn: { sky: 'dawn', dir: sunDawn, glit: sunDawn, col: '#FFB89A', I: 2.6, hs: '#9AAAD4', hg: '#4A3C2C', hI: 1.45, fog: '#B9AFC2', fd: 0.00009, exp: 1.3, day: 0.55, sunI: 1 },
    day: { sky: 'day', dir: sunDay, glit: sunDay, col: '#FFF3E0', I: 3.2, hs: '#A4BEDD', hg: '#6A5A40', hI: 1.15, fog: '#C4D3E2', fd: 0.00004, exp: 0.92, day: 1, sunI: 1 },
  };
  let curLook = LOOK.night;
  function setLook(name) {
    const L = LOOK[name]; curLook = L;
    applySky(SU, L.sky);
    SU.uMoonDir.value.copy(moonDir); SU.uSunDir.value.copy(L.dir);
    key.color.set(L.col); key.intensity = L.I; key.userData.dir = L.dir;
    hemi.color.set(L.hs); hemi.groundColor.set(L.hg); hemi.intensity = L.hI;
    scene.fog.color.set(L.fog); scene.fog.density = L.fd;
    LU.uDay.value = L.day; LU.uMoonDir.value.copy(L.glit);
    LU.uLightCol.value.set(L.col).multiplyScalar(L.I * (name === 'night' ? 0.8 : 1));
    LU.uAmb.value.set(L.hs).multiplyScalar(L.hI * 0.5);
    LU.uFogCol.value.copy(scene.fog.color); LU.uFogD.value = 1 / L.fd;
    const lc = C3(L.col).multiplyScalar(L.I * 0.75), am = C3(L.hs).multiplyScalar(L.hI * 0.5);
    fog.set('uMoonDir', L.glit); fog.set('uLight', lc); fog.set('uAmb', am);
    erupt.U.uMoonDir.value.copy(L.glit); erupt.U.uLight.value.copy(lc); erupt.U.uAmb.value.copy(am);
    jet.U.uLight.value.set(L.col).multiplyScalar(L.I * 0.35); jet.U.uAmb.value.copy(am);
  }
  const lookOf = (shot) => (['dawn', 'houses', 'layer'].includes(shot) ? 'dawn' : ['today', 'jet'].includes(shot) ? 'day' : 'night');
  function fitShadow(cx, cz, r) {
    const c = V3(cx, height(cx, cz), cz);
    key.target.position.copy(c);
    key.position.copy(c).addScaledVector(key.userData.dir || moonLight, 4000);
    const sc = key.shadow.camera;
    sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 100; sc.far = 9000;
    sc.updateProjectionMatrix();
  }

  // ---------------------------------------------------------------- the ending's sets
  const kivu = buildKivu({ moonDir });
  SETS.kivu.add(kivu.group);
  const earth = buildEarth();
  SETS.earth.add(earth.group);
  const GOMA = ll2xz(...TOWNS.goma.ll);

  // ---------------------------------------------------------------- bubbles (the hook, and the loop's last seconds)
  const camZ = (T) => 330 - 26 * T;
  const rb = mulberry(7);
  const BUB = [];
  for (let i = 0; i < NB; i++) {
    const tt = -3 + (i / NB) * 6.6 + rb() * 0.15;
    const zc = camZ(tt), near = i % 3 !== 2;
    const x = near ? (rb() - 0.5) * 70 : (rb() - 0.5) * 160, z = near ? zc - 22 - rb() * 80 : (rb() - 0.5) * 160;
    BUB.push(new THREE.Vector4(x, z, tt, near ? 1.2 + rb() * 2.6 : 2.5 + rb() * 5));
  }

  // ================================================================== cameras
  function spline(t, K) {
    if (t <= K[0][0]) return { pos: V3(...K[0][1]), tgt: V3(...K[0][2]), fov: K[0][3] ?? 46 };
    let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++;
    const k0 = K[Math.max(i - 1, 0)], k1 = K[i], k2 = K[i + 1], k3 = K[Math.min(i + 2, K.length - 1)];
    const u = ease.inOut(clamp01((t - k1[0]) / (k2[0] - k1[0])));
    const cr = (a, b, c, d) => { const u2 = u * u, u3 = u2 * u; return 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3); };
    const vec = (j) => V3(cr(k0[j][0], k1[j][0], k2[j][0], k3[j][0]), cr(k0[j][1], k1[j][1], k2[j][1], k3[j][1]), cr(k0[j][2], k1[j][2], k2[j][2], k3[j][2]));
    return { pos: vec(1), tgt: vec(2), fov: lerp(k1[3] ?? 46, k2[3] ?? 46, u) };
  }
  const ground = (c) => { c.pos.y += height(c.pos.x, c.pos.z); c.tgt.y += height(c.tgt.x, c.tgt.z); return c; };
  const LAKE_K = [
    [A.letout, [6, 4.6, camZ(A.letout)], [0, 30, 0], 48],
    [A.letout + 1.6, [30, 30, 330], [0, 62, 0], 50],
    [A.see + 0.3, [10, 120, 520], [0, 40, -80], 50],
    [A.rolled - 0.2, [-150, 330, 640], [0, -10, -650], 48],
  ];
  const ERUPT2 = A.blew - 1.1;                         // the second eruption (the 100 m fountain)
  const POP = A.shaken + 0.55;                         // the bottle's cap flies off
  const BX = BOTTLE.x;
  const DIO_K = [
    [startOf('dio'), [0, -12, 112], [0, -17, 0], 42],
    [A.magma - 0.3, [0, -24, 150], [0, -32, 0], 42],
    [A.deep + 0.6, [0, -30, 168], [0, -36, 0], 42],
    [A.years + 0.2, [0, -26, 160], [0, -32, 0], 42],
    [A.bottomw + 0.3, [0, -6, 112], [0, -12, 0], 42],
    [A.weight + 0.4, [0, -4, 102], [0, -11, 0], 42],
    [A.fizz + 0.15, [0, -6, 104], [0, -12, 0], 42],
    [A.sealed + 0.1, [40, -32, 120], [44, -40, 8], 42],
    [A.sealed + 1.0, [41, -32, 115], [45, -40, 8], 42],
    [A.stirred + 0.3, [0, -8, 118], [0, -12, 0], 42],
    [A.rockfall - 0.2, [-8, 0, 108], [-8, -7, 0], 42],
    [A.rain + 0.2, [0, 6, 116], [0, -5, 0], 42],
    [A.knows + 0.8, [0, -6, 124], [0, -12, 0], 42],
    [A.comments + 0.8, [0, -7, 116], [0, -12, 0], 42],
    [A.rise + 0.4, [0, -8, 104], [0, -12, 0], 42],
    [A.allonce + 0.3, [0, 0, 122], [0, -2, 0], 42],
    [A.shaken - 0.6, [0, 0, 124], [0, -2, 0], 42],
    [A.shaken - 0.05, [BX - 4, -40, 118], [BX - 4, -40, 0], 42],
    [endOf('dio'), [BX - 4, -38, 110], [BX - 4, -40, 0], 42],
  ];
  function cameraFor(name, t) {
    const T = tau(t), s0 = startOf(name), s1 = endOf(name);
    switch (name) {
      case 'lake':
        if (T < A.letout) { const z = camZ(T); return { pos: V3(6, 4.6, z), tgt: V3(0, 8 + 22 * ramp(T, A.letout - 1.2, A.letout, ease.in), 0), fov: 48 }; }
        return spline(T, LAKE_K);
      case 'valley': return spline(t, [[s0, [-250, 520, -1930], [0, -40, -1150], 44], [s1, [-215, 460, -1820], [0, -60, -1200], 44]]);
      case 'village': return ground(spline(t, [[s0, [-4, 4.6, -2185], [26, -6, -2040], 44], [s1, [0, 3.8, -2172], [26, -4, -2040], 42]]));
      case 'dawn': return ground(spline(t, [[s0, [-90, 24, -2240], [60, 26, -1950], 46], [s1, [-76, 20, -2205], [60, 24, -1945], 46]]));
      case 'houses': { const c = spline(t, [[s0, [92, 0, -2125], [22, 0, -2092], 46], [s1, [90, 0, -2035], [18, 0, -2004], 46]]); c.pos.y = height(c.pos.x, c.pos.z) + 7; c.tgt.y = height(c.tgt.x, c.tgt.z) + 2; return c; }
      case 'layer': return spline(t, [[s0, [-420, -20, -2200], [40, -125, -1990], 44], [s1, [-400, -10, -2160], [40, -122, -1985], 44]]);
      case 'fountain': return spline(t, [[s0, [250, 12, 400], [-20, 60, 0], 50], [s1, [232, 16, 368], [-20, 62, 0], 50]]);
      case 'today': return spline(t, [[s0, [200, 70, 300], [0, 18, 0], 46], [s1, [170, 58, 250], [0, 18, 0], 46]]);
      case 'jet': return spline(t, [[s0, [44, 5, 66], [0, 21, 0], 48], [s1, [34, 6, 52], [0, 23, 0], 48]]);
      case 'dio': return spline(t, DIO_K);
      case 'earth': {
        const u = ramp(t, s0, s1 + 0.3, ease.out);
        const d = earth.toWorld(lerp(5, 1, u), lerp(17, 24, u), 1).normalize();
        const tg = earth.toWorld(lerp(1, -1, u), lerp(21, 26, u), earth.R * 0.4);
        return { pos: d.multiplyScalar(earth.R * lerp(3.6, 2.7, u)), tgt: tg, fov: 40 };
      }
      case 'kmap': {
        const u = ramp(t, A.thousand + 0.05, A.bigger + 0.75, ease.inOut);
        const v = ramp(t, A.bigger + 0.7, s1, ease.inOut);
        const h = Math.exp(lerp(Math.log(48), Math.log(1500), u)) * lerp(1, 0.9, v);
        const w = ramp(u, 0.35, 1, ease.inOut);
        const cx = lerp(NYOS_AT[0], 0, w), cz = lerp(NYOS_AT[1], -10, w);
        const tilt = lerp(0.22, 0.42, v);
        return { pos: V3(cx, h, cz + tilt * h), tgt: V3(cx, 0, cz), fov: 42 };
      }
      case 'kdown': {
        const u = ramp(t, s0, s1, ease.inOut);
        const h = Math.exp(lerp(Math.log(1350), Math.log(7), u));
        const pz = lerp(-10 + 0.42 * 1350, -300, Math.pow(u, 0.7)), px = lerp(0, 100, u);
        const tx = lerp(0, GOMA[0], u), tz = lerp(-10, GOMA[1] - 60, Math.pow(u, 0.8));
        return { pos: V3(px, h, pz), tgt: V3(tx, lerp(0, 14, u), tz), fov: lerp(42, 50, u) };
      }
      case 'dioday': return spline(t, [[s0, [-6, -4, 108], [-6, -11, 0], 42], [s1, [-7, -6, 100], [-7, -12, 0], 42]]);
      case 'dioday2': return spline(t, [[s0, [-3, -5, 104], [-3, -12, 0], 42], [s1, [-2, -3, 116], [-2, -12, 0], 42]]);
      default: return { pos: V3(0, 300, 1200), tgt: V3(0, 0, 0), fov: 46 };
    }
  }
  // the gas front's progress (m along its path) in the hook
  const FP = [[A.letout + 0.5, 0], [A.letout + 2.4, 260], [A.heavier, 640], [A.rolled - 0.2, 980], [endOf('valley'), 1780], [A.whilev + 0.7, 2010], [endOf('village'), 2400]];

  // ================================================================== update
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const [shot] = shotAt(ft);
    const setName = setOf(shot);
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    sky.visible = setName === 'nyos' || setName === 'kivu';
    const T = tau(t);
    const c = cameraFor(shot, t);
    camera.fov = c.fov; camera.near = setName === 'nyos' && ['village', 'houses', 'jet'].includes(shot) ? 0.3 : 1.0; camera.far = 60000;
    camera.updateProjectionMatrix();
    camera.position.copy(c.pos); camera.lookAt(c.tgt); camera.updateMatrixWorld();
    SU.uTime.value = t;
    if (setName === 'nyos') updateNyos(t, T, shot, c);
    if (setName === 'dio') updateDio(t, shot, c);
    if (setName === 'earth') { earth.U.uArc.value = ramp(t, A.lakekivu - 0.3, A.lakekivu + 0.6, ease.inOut); earth.U.uTime.value = t; }
    if (setName === 'kivu') updateKivu(t, shot, c);
    updateOverlay(t, T, shot, setName);
  }

  function updateNyos(t, T, shot, c) {
    const lk = lookOf(shot);
    setLook(lk);
    // the lake
    LU.uTime.value = shot === 'lake' ? T : t;
    for (let i = 0; i < NB; i++) LU.uB.value[i].copy(BUB[i]);
    if (shot !== 'lake') for (let i = 0; i < NB; i++) LU.uB.value[i].z = -99;
    let age = -1;
    if (shot === 'lake') age = T - A.letout;
    if (shot === 'fountain') age = t - ERUPT2;
    LU.uDome.value.set(0, 0, shot === 'lake' && age < 0 ? 7 * ramp(T, 0.5, A.letout, ease.in) : age >= 0 ? 7 * Math.max(0, 1 - age * 2) : 0, 120);
    LU.uRing.value.set(0, 0, shot === 'lake' ? A.letout + 0.2 : ERUPT2 + 0.2, age >= 0 ? 4.5 : 0);
    LU.uChurn.value = age < 0 ? 0 : clamp01(age * 1.5) * (1 - 0.5 * ramp(age, 3, 8));
    LU.uFizzS.value = shot === 'lake' && age < 0 ? lerp(0.14, 0.42, ramp(T, -1, A.letout, ease.in)) : 0;
    LU.uJet.value.set(0, 0, lk === 'day' ? 9 : 70, age >= 0 ? 1.2 * clamp01(columnHeight(age) / 40) : lk === 'day' ? 1.0 : 0);
    LU.uRed.value = lk === 'dawn' ? 1 : 0;
    LU.uWave.value = lk === 'day' ? 0.22 : 0.1;
    erupt.update(age, t);
    // the gas layer
    let fp = 0, gone = 0, maxD = 60, diag = 0;
    if (shot === 'lake' || shot === 'valley' || shot === 'village') fp = track(T, FP, { fn: ease.linear });
    else if (shot === 'fountain') fp = track(t, [[ERUPT2 + 0.8, 0], [endOf('fountain'), 320]], { fn: ease.linear });
    else if (shot === 'layer') { fp = 1e5; maxD = 50 * ramp(t, A.simply - 0.2, A.place + 0.2, ease.inOut); diag = 1; }
    fog.group.visible = fp > 0 && maxD > 0.5;
    fog.set('uFp', fp); fog.set('uTime', t); fog.set('uGone', gone); fog.set('uMax', maxD); fog.set('uDiag', diag);
    fog.set('uCol', C3(diag ? '#5FD4FF' : '#A9E4FF')); fog.set('uGlow', diag ? 0.35 : 0.12);
    // lanterns in the nearest lit houses (night village)
    const litNear = vill.placed.filter((p) => p.lit).sort((a, b) => Math.hypot(a.x - c.pos.x, a.z - c.pos.z) - Math.hypot(b.x - c.pos.x, b.z - c.pos.z));
    lamps.forEach((l, i) => { const p = litNear[i]; if (p && shot === 'village') { l.position.set(p.x + Math.sin(p.rot) * 3.4, p.y + 1.6, p.z + Math.cos(p.rot) * 3.4); l.intensity = 120; } else l.intensity = 0; });
    vill.U.uLamp.value = lk === 'night' ? 1 : 0;
    cattle.standing.visible = lk === 'night'; cattle.lying.visible = lk !== 'night';
    // the degassing raft and its fountain (today), the 100 m ghost tower (the fountain shot)
    raft.visible = lk === 'day'; jet.group.visible = lk === 'day'; jet.U.uTime.value = t;
    tower.visible = shot === 'fountain';
    tower.traverse((o) => { if (o.material) o.material.opacity = (o.isLineSegments ? 0.9 : 0.12) * ramp(t, A.fountain - 0.1, A.hundred, ease.out) * (o.isLineSegments && o.material.color.r < 0.6 ? 0.4 : 1); });
    tower.scale.y = ramp(t, A.fountain - 0.1, A.hundred + 0.2, ease.inOut) || 0.001;
    // when the layer reaches the camera, the world disappears into it
    {
      const f = field.at(c.pos.x, c.pos.z);
      const fill = clamp01((fp - f.s) / 140);
      const under = shot === 'village' ? clamp01((f.top - c.pos.y) / 20) * fill : 0;
      scene.fog.color.set(curLook.fog).lerp(C3('#4D7898'), under);
      scene.fog.density = curLook.fd + under * under * 0.045;
      fog.set('uAlpha', 1 - 0.75 * under);
      LU.uFogCol.value.copy(scene.fog.color); LU.uFogD.value = 1 / Math.max(scene.fog.density, 1e-6);
    }
    // shadows follow the shot
    if (shot === 'village' || shot === 'houses') fitShadow(c.pos.x + 30, c.pos.z + 40, 160);
    else if (shot === 'jet') fitShadow(0, 0, 120);
    else fitShadow(c.tgt.x, c.tgt.z, 1400);
  }

  // ================================================================== the diorama
  const dioKey = V3(-0.45, 0.75, 0.5).normalize();
  function updateDio(t, shot, c) {
    const day = shot !== 'dio';
    scene.fog.density = 0;
    key.color.set(day ? '#FFF1DE' : '#C4D0FF'); key.intensity = day ? 4.2 : 3.4;
    hemi.color.set(day ? '#9DB4D8' : '#33476E'); hemi.groundColor.set(day ? '#3A3226' : '#0A0C12'); hemi.intensity = day ? 1.3 : 1.0;
    key.target.position.set(10, -30, 0); key.position.copy(key.target.position).addScaledVector(dioKey, 400);
    { const sc = key.shadow.camera; sc.left = -90; sc.right = 90; sc.top = 90; sc.bottom = -90; sc.near = 10; sc.far = 1000; sc.updateProjectionMatrix(); }
    DU.uTime.value = t; DU.uDay.value = day ? 1 : 0; DU.uLightI.value = day ? 1.3 : 1.0;
    DU.uSky.value.set(day ? '#7FA6D6' : '#1A2C4C'); DU.uHi.value.set(day ? '#FFF4E0' : '#BFD4FF');
    dio.BU.uTop.value.set(day ? '#1C3456' : '#0B1626'); dio.BU.uGlowC.value.set(day ? '#35577F' : '#1A3050');
    // the story
    let fizz = 1, arrow = 0, stir = 0, rise = 0, burst = 0, rain = 0, cold = 0, rockA = -9, pipe = 0, flow = 0, shake = 0, eAge = -1;
    if (shot === 'dio') {
      fizz = lerp(0.25, 1, ramp(t, A.years, A.bottomw + 0.6));
      arrow = ramp(t, A.held - 0.2, A.held + 0.3) * (1 - ramp(t, A.fizz, A.fizz + 0.4));
      stir = ramp(t, A.stirred - 0.1, A.stirred + 0.8) * (1 - ramp(t, A.knows, A.knows + 1.2)) + 0.6 * ramp(t, A.once, A.rise);
      rockA = t - (A.rockfall - 0.6);
      rain = ramp(t, A.rain - 0.5, A.rain) * (1 - ramp(t, A.knows + 0.3, A.knows + 1.0));
      cold = ramp(t, A.rain, A.rain + 1.6) * (1 - ramp(t, A.knows + 0.5, A.knows + 1.5));
      rise = ramp(t, A.rise - 0.5, A.fizzed + 0.1, ease.inOut);
      burst = ramp(t, A.fizzed, A.allonce + 0.4);
      eAge = t > A.fizzed ? t - (A.fizzed + 0.25) : -1;
      shake = ramp(t, A.shaken - 0.15, A.shaken + 0.3);
    } else {
      pipe = shot === 'dioday' ? ramp(t, A.reach - 0.1, A.bottom2 + 0.1) : 1;
      flow = shot === 'dioday' ? ramp(t, A.bottom2 + 0.2, A.bottom2 + 0.9) : 1;
      fizz = shot === 'dioday2' ? 1 - 0.5 * ramp(t, startOf('dioday2'), endOf('dioday2'), ease.linear) : 1;
    }
    DU.uFizz.value = fizz; DU.uArrow.value = arrow; DU.uStir.value = stir; DU.uRise.value = rise; DU.uBurst.value = burst;
    DU.uRain.value = rain; DU.uCold.value = cold; DU.uShake.value = shake; DU.uPipe.value = pipe; DU.uFlow.value = flow;
    DU.uRock.value = rockA > 0.9 ? ramp(rockA, 0.9, 1.3) * (1 - ramp(t, A.knows, A.knows + 1)) : 0;
    DU.uRockT.value = clamp01((rockA - 0.9) / 1.5);
    DU.uSplash.value = rockA > 0.9 && rockA < 2.4 ? 1 : 0; DU.uSplashT.value = Math.max(rockA - 0.9, 0);
    dio.rockfall(shot === 'dio' ? rockA : -9);
    dio.rain.visible = rain > 0.001;
    dio.erupt.U.uMoonDir.value.copy(dioKey); dio.erupt.U.uLight.value.set('#BCCBFF').multiplyScalar(1.2); dio.erupt.U.uAmb.value.set('#33476E').multiplyScalar(0.5);
    dio.erupt.update(eAge, t);
    // the pipe reaches down from the raft to the deep water; the fizzy water streams up it
    const top = 1.2, bot = top - (top + 22.5) * pipe;
    dio.pipe.visible = pipe > 0.01; dio.pipe.scale.y = Math.max(top - bot, 0.01); dio.pipe.position.y = (top + bot) / 2;
    dio.raft.visible = day; dio.jet.group.visible = day; dio.jet.U.uTime.value = t; dio.jet.U.uOn.value = flow;
    dio.jet.U.uLight.value.set('#FFF1DE').multiplyScalar(1.1); dio.jet.U.uAmb.value.set('#9DB4D8').multiplyScalar(0.45);
    // the bottle: shaken, then the cap flies and the foam shoots out
    const b = dio.bottle, cap = b.userData.cap;
    const env = ramp(t, A.shaken - 0.2, A.shaken + 0.05) * (1 - ramp(t, POP - 0.05, POP + 0.25));
    b.rotation.z = shot === 'dio' ? 0.16 * Math.sin(t * 2 * Math.PI * 6.5) * env : 0;
    b.position.x = BX + (shot === 'dio' ? 1.2 * Math.sin(t * 2 * Math.PI * 6.5 + 1) * env : 0);
    const pa = shot === 'dio' ? t - POP : -1;
    if (pa > 0) { cap.position.set(pa * 9, 57.4 + 52 * pa - 0.5 * 40 * pa * pa, pa * 4); cap.rotation.set(pa * 9, 0, pa * 14); }
    else { cap.position.set(0, 57.4, 0); cap.rotation.set(0, 0, 0); }
    dio.foam.U.uAge.value = pa; dio.foam.mesh.visible = pa > 0;
  }

  // ================================================================== Lake Kivu
  function updateKivu(t, shot, c) {
    setLook('night');
    scene.fog.color.set('#0A1226'); scene.fog.density = 0.00012;
    camera.far = 60000; camera.near = shot === 'kdown' ? 0.5 : 1; camera.updateProjectionMatrix();
    kivu.U.uTime.value = t;
    kivu.U.uNyos.value = shot === 'kmap' ? 1 - ramp(t, A.bigger + 0.6, A.same, ease.in) * 0.6 : 0;
    kivu.U.uGas.value = ramp(t, A.same - 0.15, A.same + 0.6, ease.out) * (shot === 'kdown' ? 1 - 0.85 * ramp(t, startOf('kdown') + 0.2, endOf('kdown') - 0.3) : 1);
    key.intensity = 3.2; hemi.intensity = 1.3;
    kivu.U.uLights.value = shot === 'kdown' ? 1 : ramp(t, A.millions - 0.2, A.living + 0.6, ease.linear);
    fitShadow(0, 0, 1400);
  }

  // ================================================================== overlays
  const OV = {};
  const mk = (name, html, cls = 't') => (OV[name] = ov.el(html, cls));
  mk('plate', '', 'plate');
  mk('title', '<div class="mid2">THIS LAKE KILLED</div><div class="title red">1,746 PEOPLE</div><div class="mid2">IN ONE NIGHT</div>');
  mk('co2', '<div class="mid2">CO₂ GAS</div><div class="sub">NO COLOUR · NO SMELL</div><div class="tag">SHOWN HERE AS FOG</div>');
  mk('heavy', '<div class="mid2">1.5× HEAVIER</div><div class="sub">THAN AIR</div>');
  mk('toll', '<div class="huge red">1,746</div><div class="mid2">PEOPLE DEAD</div><div class="sub">AND 3,500 FARM ANIMALS</div>');
  mk('nob', '<div class="mid2">NOTHING BURNED</div>');
  mk('nob2', '<div class="mid2">NOTHING BROKEN</div>');
  mk('layer', '<div class="mid2">A LAYER OF CO₂</div><div class="sub">ABOUT 50 M DEEP</div>');
  mk('lco2', '<div class="label">CO₂ FROM THE MAGMA</div>');
  mk('lmag', '<div class="small">MAGMA</div>');
  mk('ldeep', '<div class="label">THE DEEP WATER<br>FILLS UP WITH GAS</div>');
  mk('lweight', '<div class="mid2">208 M OF WATER</div><div class="sub">PRESSING DOWN</div>');
  mk('lsealed', '<div class="small">SEALED</div>');
  mk('lrock', '<div class="small">ROCKFALL?</div>');
  mk('lrain', '<div class="small">COLD RAIN?</div>');
  mk('q', '<div class="huge acc">?</div>');
  mk('card', `<div class="card"><div class="cardq">WHAT SET IT OFF?</div>
     <div class="opt"><span class="num">1</span>ROCKFALL</div><div class="opt"><span class="num">2</span>COLD RAIN</div><div class="opt"><span class="num">3</span>SOMETHING ELSE</div>
     <div class="cta"><svg width="54" height="50" viewBox="0 0 54 50"><path d="M6 4h42a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H22l-11 10v-10H6a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z" fill="#FFFFFF"/></svg>COMMENT YOUR GUESS</div></div>`, 't cardwrap');
  mk('scale', '<div class="tag">NOT TO SCALE</div>');
  mk('h100', '<div class="mid2">100 M</div><div class="sub">≈ 30 STOREYS</div>');
  mk('nopump', '<div class="mid2">NO PUMP</div><div class="sub">THE GAS LIFTS THE WATER</div>');
  mk('since', '<div class="mid2">SINCE 2001</div><div class="sub">A LITTLE GAS AT A TIME</div>');
  mk('enyos', '<div class="small">NYOS</div>');
  mk('ekivu', '<div class="small acc">LAKE KIVU</div>');
  mk('knyos', '<div class="small">LAKE NYOS</div><div class="sub">SAME SCALE</div>');
  mk('kbig', '<div class="mid2">MORE THAN</div><div class="title">1,000×</div><div class="mid2">BIGGER</div>');
  mk('kgas', '<div class="mid2">THE SAME GAS</div><div class="sub">DISSOLVED IN ITS DEEP WATER</div>');
  mk('kppl', '<div class="mid2">2.5 MILLION</div><div class="sub">PEOPLE LIVE AROUND IT</div>');
  mk('ask', `<div class="title">WOULD YOU</div><div class="title">SLEEP HERE?</div>
     <div class="yn"><span class="yes">YES</span><span class="or">OR</span><span class="no">NO</span></div>
     <div class="cta"><svg width="54" height="50" viewBox="0 0 54 50"><path d="M6 4h42a4 4 0 0 1 4 4v24a4 4 0 0 1-4 4H22l-11 10v-10H6a4 4 0 0 1-4-4V8a4 4 0 0 1 4-4z" fill="#FFFFFF"/></svg>TELL ME IN THE COMMENTS</div>`);
  const fio = (t, a, b, f = 0.25) => Math.max(0, Math.min(ramp(t, a, a + f, ease.out), 1 - ramp(t, b - f, b, ease.in)));
  const put = (name, x, y, o, anchor = 'c') => { const e = OV[name]; if (o <= 0.002) { e.style.opacity = 0; return; } ov.place(e, x, y, { anchor, opacity: o, dy: (1 - o) * 24 }); };
  const put3 = (name, v, o, ox = 0, oy = 0, anchor = 'c') => { const s = toScreen(v, camera); let x = s.x + ox; if (anchor === 'c') { const hw = OV[name].offsetWidth / 2 + 40; x = Math.min(Math.max(x, hw), 1080 - hw); } put(name, x, s.y + oy, s.front ? o : 0, anchor); };
  const TOP = 470;
  function updateOverlay(t, T, shot, setName) {
    for (const e of Object.values(OV)) e.style.opacity = 0;
    if (Q.has('cover')) return;
    // the hook's title (frame 0, and back again at the loop)
    const ti = T < 0 ? ramp(t, D - 0.4, D - 0.02, ease.out) : 1 - ramp(T, A.letout + 0.5, A.letout + 0.95, ease.in);
    put('title', 540, 300, ti, 't');
    let plate = ti;
    const co = fio(t, A.see - 0.25, A.heavier - 0.15); put('co2', 540, TOP, co); plate = Math.max(plate, co);
    const hv = fio(t, A.heavier - 0.1, A.rolled + 0.7); put('heavy', 540, TOP, hv); plate = Math.max(plate, hv);
    const tl = fio(t, A.n1746 - 0.1, A.yet - 0.1); put('toll', 540, 480, tl); plate = Math.max(plate, tl);
    const nb = fio(t, A.burned - 0.15, A.simply - 0.3); put('nob', 540, 380, nb);
    const nb2 = fio(t, A.broken - 0.15, A.simply - 0.3); put('nob2', 540, 490, nb2); plate = Math.max(plate, nb);
    const ly = fio(t, A.place - 0.3, endOf('layer') + 0.05); put('layer', 540, TOP, ly); plate = Math.max(plate, ly);
    if (setName === 'dio') {
      put('scale', 1030, 1640, 0.8, 'r');
      if (shot === 'dio') {
        put3('lco2', V3(-14, -46, 0), fio(t, A.co2 - 0.1, A.years), 0, 0, 'c');
        put3('lmag', V3(0, -50, 0), fio(t, A.magma - 0.1, A.years + 0.5), 330, -30);   // right of the CO2 label
        put3('ldeep', V3(0, -31, 0), fio(t, A.piled - 0.1, A.held - 0.1), 0, -230);    // up, out of the caption band
        const w = fio(t, A.held - 0.1, A.fizz - 0.05); put('lweight', 540, TOP, w); plate = Math.max(plate, w);
        put3('lsealed', V3(BX, DYB + 66, BOTTLE.z), fio(t, A.sealed - 0.1, A.stirred - 0.3));
        put3('lrock', V3(-27, 16, -5), fio(t, A.rockfall - 0.15, A.knows + 0.4));
        put3('lrain', V3(10, 24, -10), fio(t, A.rain - 0.1, A.knows + 0.4));
        put('q', 540, 800, fio(t, A.knows - 0.05, A.tellme + 0.2));
        const cd = fio(t, A.tellme - 0.15, startOf('dio') + 0 + (A.once - startOf('dio')) + 0.2);
        put('card', 540, 270, cd, 't'); plate = Math.max(plate, cd);
      }
    }
    if (shot === 'fountain') put3('h100', V3(70, 100, 75), fio(t, A.hundred - 0.1, endOf('fountain') + 0.05), 0, -70, 'c');
    if (shot === 'jet') put('nopump', 540, TOP, fio(t, A.itself - 0.15, endOf('jet') + 0.05));
    if (shot === 'dioday2') put('since', 540, TOP, fio(t, startOf('dioday2') + 0.1, endOf('dioday2') + 0.05));
    if (setName === 'earth') {
      const a = ramp(t, A.lakekivu - 0.3, A.lakekivu + 0.1);
      put3('enyos', earth.toWorld(...earth.NY, earth.R * 1.01), fio(t, startOf('earth'), endOf('earth') + 0.05), 0, -50);
      put3('ekivu', earth.toWorld(...earth.KV, earth.R * 1.01), fio(t, A.lakekivu + 0.3, endOf('earth') + 0.05) * a, 0, 60);
    }
    if (shot === 'kmap') {
      put3('knyos', V3(NYOS_AT[0], 0, NYOS_AT[1] - 9), fio(t, startOf('kmap'), A.thousand + 0.8), 0, -60);
      const kb = fio(t, A.bigger - 0.15, A.same - 0.25); put('kbig', 540, 300, kb, 't'); plate = Math.max(plate, kb);
      const kg = fio(t, A.same - 0.15, A.millions - 0.2); put('kgas', 540, TOP, kg); plate = Math.max(plate, kg);
      const kp = fio(t, A.millions - 0.1, endOf('kmap') + 0.05); put('kppl', 540, TOP, kp); plate = Math.max(plate, kp);
    }
    { const ak = fio(t, A.would - 0.1, D - 0.35, 0.3); put('ask', 540, 280, ak, 't'); plate = Math.max(plate, ak); }
    put('plate', 0, 0, plate * 0.9, 'tl');
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = {
    vill: () => vill.placed.filter((p) => p.site === 'A').map((p) => [Math.round(p.x), Math.round(p.y), Math.round(p.z)]),
    h: (x, z) => height(x, z), f: (x, z) => field.at(x, z),
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(1)), tgt: c.tgt.toArray().map((v) => +v.toFixed(1)) }; },
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.03, vignette: 0.32, exposure: 1.25, bloom: 0.16, bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {        // sub-frames only where things move fast: the eruption, the whip pan, the fountain, the zoom, the dive
      const spans = [[A.letout - 0.2, A.see + 0.4], [A.shaken - 0.7, A.shaken + 0.9], [startOf('fountain'), A.hundred + 0.3],
        [A.thousand, A.bigger + 0.9], [startOf('kdown'), endOf('kdown')]];
      for (const [a, b] of spans) if (t > a && t < b) return Math.max(1, Number(Q.get('blur') ?? 3));
      return 1;
    },
    look(t) { const s = shotAt(t)[0]; const st = setOf(s); return { exposure: st === 'nyos' ? LOOK[lookOf(s)].exp : st === 'dio' ? 1.1 : 1.2 }; },
  };
}

// scenes/3d/Forest.js -- "the forest's secret internet" as three 3D sets, cut on the words.
//   forest   a British Columbia Douglas-fir forest at golden morning, cut open at z = 0 so you see into the soil: roots,
//            stones and the glowing fungal network. The hook (a hiker's slow-motion steps lighting up the network), the
//            spoonful, a tree paying sugar, the Wood Wide Web, the "47" plot (from above), the birch-and-fir field
//            experiment, the wild old giants, real mycelium, and the finale (which loops into frame 0).
//   macro    soil at the scale of a hair (1 unit = 10 micrometres): fungal threads next to a human hair; a root tip in
//            its fungal mantle (the trade: water and nutrients in, sugar out).
//   lab      a greenhouse: caterpillars on a Douglas-fir seedling, a pot cut open to show the pine joined to it by the
//            fungus, and the bench of pots.
// Everything is a pure function of t; the finale's camera and walker land exactly on frame 0.
import * as THREE from 'three';
import { track, ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry, DEG, vnoise as jvn } from '/scenes/3d/lib/common.js';
import { SOILU, buildFloor, buildCutLip, buildSoilWalls, buildStones, floorY, withSoil, xrayable } from '/scenes/3d/lib/soil.js';
import { firTrunkGeo, firCrown, sprayGeo, sprayMaterial, barkMaterial, rootSystem, rootMaterial, taperTube, mergeGeos } from '/scenes/3d/lib/trees.js';
import { growNetwork, ribbonGeometry, webMaterial, setWave } from '/scenes/3d/lib/web.js';
import { buildHiker } from '/scenes/3d/lib/hiker.js';
import { buildFerns, buildMoss, buildCones, buildTwigs, buildLeaves, buildAgarics, buildMotes, buildNeedles, buildShafts, buildPuff } from '/scenes/3d/lib/floorlife.js';
import { buildHyphae, buildHair, buildGrains, buildRootTip, pathParticles, hyphaMaterial } from '/scenes/3d/lib/macro.js';
import { birchSeedling, firSeedling, seedlingRoots, buildBag, buildSyringe, gasParticles, buildShadeCloth, buildCaterpillar, buildPot, buildMesh, buildGreenhouse } from '/scenes/3d/lib/lab.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const u = clamp01((x - a) / (b - a)); return u * u * (3 - 2 * u); };

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W / HH, 0.02, 400);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);            // continuous over the loop (the finale runs into frame 0)
  const pixFactor = 2 * Math.tan(20 * DEG) / (HH * SS);
  const PIXH = HH * SS * 1.37;
  const fy = floorY;

  // ================================================================== light rig, sky (shared by every set)
  const sun = new THREE.DirectionalLight(col('#FFD39A'), 5.6);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const hemi = new THREE.HemisphereLight(col('#9FB8A8'), col('#2A1E12'), 0.38);
  const fillL = new THREE.DirectionalLight(col('#9FC4D8'), 0.55);
  // a soft warm bounce from the sunlit litter onto the walker's legs (on only while they are in shot)
  const bounce = new THREE.SpotLight(col('#FFE0BC'), 0, 3.5, 0.55, 1, 2);
  scene.add(sun, sun.target, hemi, fillL, fillL.target, bounce, bounce.target);
  scene.fog = new THREE.FogExp2(col('#8E9F86'), 0.03);
  const SUN = V3(-0.34, 0.42, -0.84).normalize();          // low morning sun behind the trees (backlight)
  const skyU = { uSun: { value: SUN.clone() }, uZen: { value: new THREE.Vector3(0.42, 0.52, 0.5) }, uHor: { value: new THREE.Vector3(0.62, 0.68, 0.58) },
    uSunCol: { value: new THREE.Vector3(1.6, 1.25, 0.8) }, uSkyAmt: { value: 1 } };
  const skyMat = (U) => new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uSun, uZen, uHor, uSunCol; uniform float uSkyAmt; varying vec3 vD;
      void main(){ float s = max(dot(normalize(vD), uSun), 0.);
        vec3 c = mix(uHor, uZen, smoothstep(0.0, 0.6, vD.y));
        c += uSunCol * pow(s, 6.) * 0.9 + uSunCol * 2.6 * pow(s, 60.) * 1.5;
        gl_FragColor = vec4(c * uSkyAmt, 1.); }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), skyMat(skyU));
  sky.onBeforeRender = () => { sky.position.copy(camera.position); sky.updateMatrixWorld(); sky.modelViewMatrix.multiplyMatrices(camera.matrixWorldInverse, sky.matrixWorld); };
  sky.frustumCulled = false; scene.add(sky);
  const envFrom = (zen, hor, sunCol, ground) => {
    const es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), skyMat({ uSun: { value: SUN.clone() }, uZen: { value: zen }, uHor: { value: hor }, uSunCol: { value: sunCol }, uSkyAmt: { value: 1 } })));
    const g = new THREE.Mesh(new THREE.CircleGeometry(5, 32), new THREE.MeshBasicMaterial({ color: col(ground) })); g.rotation.x = -Math.PI / 2; g.position.y = -0.2; es.add(g);
    return pmrem.fromScene(es, 0.03).texture;
  };
  const forestEnv = envFrom(skyU.uZen.value, skyU.uHor.value, skyU.uSunCol.value, '#2A2016');
  const LAB_ZEN = new THREE.Vector3(0.95, 1.0, 1.0), LAB_HOR = new THREE.Vector3(1.25, 1.22, 1.12);
  const labEnv = envFrom(LAB_ZEN, LAB_HOR, new THREE.Vector3(0.6, 0.55, 0.4), '#6A645A');
  scene.environment = forestEnv; scene.environmentIntensity = 0.45;

  // ================================================================== the forest set
  const forest = new THREE.Group(); scene.add(forest);
  const floor = buildFloor(); forest.add(floor);
  const lip = buildCutLip(); forest.add(lip);
  forest.add(buildSoilWalls());
  const stones = buildStones({ n: 420 }); forest.add(stones);
  forest.add(buildStones({ n: 90, seed: 9, x: [5.5, 10.5], z: [-1.2, -0.06], y: [-0.9, -0.06] }));

  // trees: the hero trees (with roots in the cutaway) and the misty depth
  const TREES = [
    { x: -1.5, z: -2.2, R: 0.42, H: 34 }, { x: 1.65, z: -4.2, R: 0.5, H: 38 }, { x: -0.3, z: -8.6, R: 0.62, H: 44 },
    { x: 2.9, z: -10.2, R: 0.48, H: 36 }, { x: -3.1, z: -11.4, R: 0.55, H: 40 }, { x: -2.7, z: -5.6, R: 0.3, H: 24 },
    { x: 0.9, z: -14.5, R: 0.85, H: 52 }, { x: 4.6, z: -3.2, R: 0.45, H: 34 }, { x: -5.0, z: -2.8, R: 0.5, H: 36 },
    { x: 6.2, z: -8.0, R: 0.55, H: 40 }, { x: -7.0, z: -8.2, R: 0.6, H: 42 }, { x: 5.2, z: -14, R: 0.6, H: 42 },
    { x: -5.5, z: -16, R: 0.7, H: 46 },
  ];
  const bark = barkMaterial({ hue: 'fir' }); const BU = bark.userData.U;
  const roots = rootMaterial(); const RU = roots.userData.U;
  const sprayMat = sprayMaterial(), sprayG = sprayGeo(); const CU = sprayMat.userData.U;
  const crowns = [];
  const allTips = [];
  TREES.forEach((T, i) => {
    const trunk = new THREE.Mesh(firTrunkGeo({ H: T.H, R: T.R, seed: i + 1 }), bark);
    trunk.position.set(T.x, 0, T.z); trunk.castShadow = true; trunk.receiveShadow = true;
    forest.add(trunk); T.trunk = trunk;
    for (const m of firCrown({ H: T.H, R: T.R, crownBase: 0.5, seed: i + 1, x: T.x, z: T.z })) crowns.push(m);
    const rs = rootSystem({ x: T.x, z: T.z, R: T.R * 0.7, seed: i + 3, reach: 2.6 + T.R * 4, n: 6 });
    const n = rs.geo.attributes.position.count; rs.geo.setAttribute('aTree', new THREE.BufferAttribute(new Float32Array(n).fill(i), 1));
    const rm = new THREE.Mesh(rs.geo, roots); rm.castShadow = false; rm.receiveShadow = false; forest.add(rm);
    T.tips = rs.tips; T.paths = rs.paths; T.rootMesh = rm;
    for (const tp of rs.tips) allTips.push({ ...tp, tree: i });
  });
  // the "47" plot: 67 trees in a 30 x 30 m square, one old giant (Beiler et al. 2010 mapped such a plot near Kamloops)
  const PLOT = V3(0, 0, -44), GIANT = V3(1.2, 0, -43.2);
  const RP = mulberry(303), PT = [{ x: GIANT.x, z: GIANT.z, sR: 1.9, sH: 1.3, giant: true }];
  while (PT.length < 67) {
    const x = PLOT.x - 14.5 + 29 * RP(), z = PLOT.z - 14.5 + 29 * RP();
    if (PT.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.giant ? 3.2 : 2.3) ** 2)) continue;
    PT.push({ x, z, sR: 0.42 + 0.5 * RP() ** 1.5, sH: 0.62 + 0.38 * RP() });
  }
  // background trunks (instanced) fading into the haze, kept out of the plot square
  const R0 = mulberry(99);
  const bgGeo = firTrunkGeo({ H: 40, R: 0.55, seed: 50, below: 0.3 });
  const BG = [];
  const inPlot = (x, z, m = 1.5) => Math.abs(x - PLOT.x) < 15 + m && Math.abs(z - PLOT.z) < 15 + m;
  for (let i = 0; i < 90; i++) {
    const x = (R0() - 0.5) * 90, z = -16 - R0() * 60;
    if ((Math.abs(x) < 2 && z > -20) || inPlot(x, z)) continue;
    BG.push({ x, z, s: 0.7 + 0.7 * R0(), sy: 1 });
  }
  for (let i = 0; i < 26; i++) { const x = (R0() < 0.5 ? -1 : 1) * (8 + R0() * 30), z = -2 - R0() * 16; BG.push({ x, z, s: 0.7 + 0.6 * R0(), sy: 1 }); }
  const nBG = BG.length;
  for (const p of PT) BG.push({ x: p.x, z: p.z, s: p.sR, sy: p.sH / p.sR, plot: true, giant: p.giant });
  const bgTrunks = new THREE.InstancedMesh(bgGeo, bark, BG.length);
  BG.forEach((b, i) => {
    const sy = b.plot ? b.s * b.sy : b.s * (0.9 + 0.3 * R0());
    bgTrunks.setMatrixAt(i, new THREE.Matrix4().compose(V3(b.x, 0, b.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R0() * 6, 0)), V3(b.s, sy, b.s)));
    for (const m of firCrown({ H: 40 * sy, R: 0.55 * b.s, crownBase: 0.5, seed: 200 + i, x: b.x, z: b.z, density: b.plot ? 0.5 : 0.55 })) crowns.push(m);
  });
  bgTrunks.castShadow = true; bgTrunks.receiveShadow = true; forest.add(bgTrunks);
  const crownMesh = new THREE.InstancedMesh(sprayG, sprayMat, crowns.length);
  crowns.forEach((m, i) => crownMesh.setMatrixAt(i, m));
  crownMesh.castShadow = true; forest.add(crownMesh);

  // the forest floor's life
  const RF = mulberry(7);
  const SPOT = { x: 1.32, z: -0.42 };
  const near = (n, xr, zr, f, clear = 0.42) => { const o = []; for (let i = 0; i < n; i++) { const x = xr[0] + (xr[1] - xr[0]) * RF(), z = zr[0] + (zr[1] - zr[0]) * RF(), v = f(x, z); if ((x - SPOT.x) ** 2 + (z - SPOT.z) ** 2 > clear * clear) o.push(v); } return o; };
  const fernSpots = [{ x: -2.2, z: -1.2, s: 0.75 }, { x: 2.6, z: -2.4, s: 0.85 }, { x: -0.9, z: -4.6, s: 0.7 }, { x: 3.4, z: -6.5, s: 0.8 },
    { x: -3.8, z: -7.2, s: 0.9 }, { x: 0.8, z: -6.4, s: 0.6 }, { x: -4.2, z: -3.6, s: 0.8 }, { x: 4.8, z: -9.5, s: 0.9 }, { x: -1.6, z: -10.5, s: 0.85 }, { x: 1.9, z: -12, s: 0.9 },
    { x: 9.4, z: -1.6, s: 0.7 }, { x: 6.6, z: -2.1, s: 0.75 }];
  forest.add(buildFerns(fernSpots));
  forest.add(buildMoss([...near(40, [-4, 4], [-3, -0.15], (x, z) => ({ x, z, r: 0.06 + 0.16 * RF() ** 2, h: 0.05 + 0.08 * RF() })),
    ...near(60, [-8, 8], [-14, -3], (x, z) => ({ x, z, r: 0.1 + 0.3 * RF() ** 2, h: 0.08 + 0.1 * RF() })),
    ...near(14, [6.6, 9.6], [-1.6, -0.6], (x, z) => ({ x, z, r: 0.05 + 0.12 * RF() ** 2, h: 0.04 + 0.06 * RF() }))]));
  forest.add(buildCones(near(70, [-3.5, 3.5], [-4, -0.08], (x, z) => ({ x, z }))));
  forest.add(buildTwigs(near(55, [-4, 4], [-5, -0.1], (x, z) => ({ x, z }))));
  forest.add(buildLeaves(near(50, [-3, 3], [-4, -0.08], (x, z) => ({ x, z }))));
  forest.add(buildCones(near(16, [6.8, 9.2], [-1.2, -0.1], (x, z) => ({ x, z })), 31));
  const agarics = buildAgarics([{ x: -0.62, z: -0.75, h: 0.11, r: 0.055 }, { x: -0.52, z: -0.95, h: 0.085, r: 0.04, open: 0.95 },
    { x: -0.78, z: -1.05, h: 0.06, r: 0.03, open: 0.6 }, { x: 1.25, z: -1.6, h: 0.1, r: 0.05 }]);
  forest.add(agarics);
  for (const o of forest.children.slice(-7)) o.traverse((m) => { if (m.material && !m.isPoints) [].concat(m.material).forEach(xrayable); });
  const motes = buildMotes({ n: 1600, box: [[-6, 0.05, -12], [6, 5, 1.2]] }); forest.add(motes.points);
  motes.U.uPixH.value = PIXH;
  for (const nd of [buildNeedles({}), buildNeedles({ n: 2500, x: [6.9, 9.0], z: [-1.0, -0.02], seed: 44 })]) { xrayable(nd.material); forest.add(nd); }

  // ---------------------------------------------------------------- the network
  const STEP_R = V3(0.05, -0.12, -0.42), STEP_L = V3(0.75, -0.12, -0.62);
  const FOOD_T = 0, WARN_T = 1;
  const colonies = [
    { c: V3(-0.6, 0, -2.5), r: 4.2, col: col('#7FE8FF') }, { c: V3(1.8, 0, -5), r: 4.0, col: col('#9CF0FF') },
    { c: V3(-2.2, 0, -8), r: 4.4, col: col('#8FE0FF') }, { c: V3(1.6, 0, -11), r: 4.5, col: col('#A8EEFF') },
    { c: V3(-4.5, 0, -4), r: 3.6, col: col('#86E6F5') }, { c: V3(4.6, 0, -6), r: 3.8, col: col('#94ECFF') },
    { c: V3(0.2, 0, -1.0), r: 2.3, col: col('#B2F6FF') }, { c: V3(-0.6, 0, -0.6), r: 1.5, col: col('#9EF2FF') },
  ];
  const RN = mulberry(41), nearTips = [];
  for (let i = 0; i < 90; i++) nearTips.push({ p: V3(-1.4 + 3.4 * RN(), -0.04 - 0.55 * Math.pow(RN(), 1.4), -0.06 - 1.9 * Math.pow(RN(), 0.8)), ord: 3 });
  const net = growNetwork({ tips: allTips.concat(nearTips, [{ p: STEP_R.clone(), ord: 4 }, { p: STEP_L.clone(), ord: 4 }]), colonies, fuzzPerM: 22,
    sources: [STEP_R, V3(TREES[FOOD_T].x, -0.3, TREES[FOOD_T].z + 0.4), V3(TREES[WARN_T].x, -0.3, TREES[WARN_T].z + 0.4), STEP_L], seed: 5 });
  const web = webMaterial({ pixFactor });
  const webMesh = new THREE.Mesh(ribbonGeometry(net.cords), web.mat); webMesh.frustumCulled = false; webMesh.renderOrder = 5;
  forest.add(webMesh);
  // when the growing colony 1 reaches each tree (for "one fungus can grab many trees")
  const GC = 1;
  const g1pts = []; for (const c of net.cords) if (c.ci === GC && c.kind === 0) c.pts.forEach((p, i) => g1pts.push([p, c.pd[i].g]));
  TREES.forEach((T) => {
    let best = Infinity;
    for (const tp of T.tips) for (const [p, g] of g1pts) { const dx = p.x - tp.p.x, dy = p.y - tp.p.y, dz = p.z - tp.p.z; if (dx * dx + dy * dy + dz * dz < 0.09 && g < best) best = g; }
    T.grabG = Number.isFinite(best) ? best : 1e6;
    const dc = Math.sqrt((T.x - colonies[GC].c.x) ** 2 + (T.z - colonies[GC].c.z) ** 2); T.linkK = dc;
  });

  // ---------------------------------------------------------------- small hand-made webs (spoon, plot, field, pot)
  const wiggle = (a, b, R, { amp = 0.05, n = 24, sag = 0, zMax = null, yMax = null } = {}) => {
    let side = V3(-(b.z - a.z), 0, b.x - a.x); if (side.lengthSq() < 1e-10) side = V3(1, 0, 0); side.normalize();
    const s1 = R() * 100, s2 = R() * 100, pts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, env = Math.sin(Math.PI * u);
      const p = a.clone().lerp(b, u).addScaledVector(side, env * amp * (jvn(u * 3 + s1, 0.5) - 0.5) * 2.2);
      p.y += env * (sag + amp * 0.7 * (jvn(u * 3 + s2, 2.5) - 0.5));
      if (zMax !== null && p.z > zMax) p.z = zMax - (p.z - zMax);
      if (yMax !== null && p.y > yMax) p.y = yMax;
      pts.push(p);
    }
    return pts;
  };
  const mkCord = (pts, d0, { w = 0.004, c = col('#9FF3FF'), kind = 0, ph = 0 } = {}) => {
    let s = 0; const pd = pts.map((p, i) => { if (i) s += p.distanceTo(pts[i - 1]); return { d: [d0 + s, 999, 999, 999], g: 0 }; });
    return { pts, w, kind, ci: 0, col: c, ph, pd };
  };
  const addFuzz = (cords, R, per, len, w, { zMax = null, yMax = null } = {}) => {
    const out = [];
    for (const c of cords) for (let k = 0; k < per; k++) {
      const i = Math.floor(R() * c.pts.length), p0 = c.pts[i], dir = V3(R() - 0.5, (R() - 0.5) * 0.8, R() - 0.5).normalize();
      const L = len * (0.3 + 0.7 * R()), pts = [p0.clone()], pd = [c.pd[i]], q = p0.clone();
      for (let j = 1; j <= 5; j++) {
        dir.add(V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.6)).normalize(); q.addScaledVector(dir, L / 5);
        if (zMax !== null && q.z > zMax) q.z = zMax; if (yMax !== null && q.y > yMax) q.y = yMax;
        pts.push(q.clone()); pd.push({ d: c.pd[i].d.map((x) => x + L * j / 5), g: 0 });
      }
      out.push({ pts, w, kind: 1, ci: 0, col: c.col, ph: R(), pd });
    }
    return cords.concat(out);
  };
  const miniWeb = (cords, parent, { order = 6 } = {}) => {
    const m = webMaterial({ pixFactor }); const mesh = new THREE.Mesh(ribbonGeometry(cords), m.mat);
    mesh.frustumCulled = false; mesh.renderOrder = order; parent.add(mesh); return { mesh, U: m.U };
  };

  // ---------------------------------------------------------------- the spoonful (a heaped teaspoon of forest soil)
  const SP = V3(1.32, fy(1.32, -0.42) - 0.004, -0.42);
  const spoon = new THREE.Group(); spoon.position.copy(SP); spoon.rotation.y = -0.55; forest.add(spoon);
  {
    const steel = new THREE.MeshStandardMaterial({ color: 0x7a7d83, metalness: 0.85, roughness: 0.62, envMapIntensity: 0.7, side: THREE.DoubleSide });   // brushed, so the sky doesn't bloom off it
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel);
    bowl.scale.set(0.022, 0.009, 0.0145); bowl.position.y = 0.0095; bowl.castShadow = true; bowl.receiveShadow = true; spoon.add(bowl);
    const hp = [], hr = [];
    for (let i = 0; i <= 24; i++) { const u = i / 24; hp.push(V3(0.02 + 0.11 * u, 0.009 + 0.012 * Math.sin(u * 1.4) ** 2 + 0.006 * u, 0)); hr.push(0.0028 + 0.0035 * Math.sin(Math.PI * Math.pow(u, 0.6)) * (u > 0.5 ? 1.2 : 0.8)); }
    const hg = taperTube(hp, hr, { radial: 12, cap: true });
    const handle = new THREE.Mesh(hg, steel); handle.scale.set(1, 0.45, 1); handle.position.y = 0.005; handle.castShadow = true; spoon.add(handle);
    // the heap: crumbly dark soil with pale threads in it
    const hgeo = new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2), p = hgeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + 0.16 * (jvn(x * 6 + 3, z * 6 + y * 4) - 0.5) + 0.12 * (jvn(x * 19 + 1, z * 19 - y * 7) - 0.5) + 0.06 * (jvn(x * 47, z * 47 + 3) - 0.5);
      p.setXYZ(i, x * k, y * k, z * k);
    }
    hgeo.computeVertexNormals();
    const soilM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
    soilM.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;').replace('#include <project_vertex>', '#include <project_vertex>\nvSP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSP;\nfloat hs(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }\nfloat vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);\n return mix(mix(mix(hs(i), hs(i + vec3(1,0,0)), f.x), mix(hs(i + vec3(0,1,0)), hs(i + vec3(1,1,0)), f.x), f.y), mix(mix(hs(i + vec3(0,0,1)), hs(i + vec3(1,0,1)), f.x), mix(hs(i + vec3(0,1,1)), hs(i + vec3(1,1,1)), f.x), f.y), f.z); }')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float a = vn3(vSP * 9.), b = vn3(vSP * 31.), c = vn3(vSP * 90.);
          vec3 sc = mix(vec3(0.035, 0.022, 0.014), vec3(0.16, 0.095, 0.05), smoothstep(0.35, 0.8, a * 0.5 + b * 0.5));
          sc = mix(sc, vec3(0.3, 0.2, 0.12), smoothstep(0.78, 0.9, c) * 0.6);
          sc = mix(sc, vec3(0.55, 0.52, 0.46), smoothstep(0.93, 0.97, vn3(vSP * 140. + 3.)) * 0.8);   // pale threads and grit
          diffuseColor.rgb *= sc;`);
    };
    const heap = new THREE.Mesh(hgeo, soilM); heap.scale.set(0.0215, 0.016, 0.0142); heap.position.y = 0.0085; heap.castShadow = true; heap.receiveShadow = true; spoon.add(heap);
  }
  // the thread that pulls out of the spoon and runs away into the forest
  const RS = mulberry(17), spoonCords = [];
  {
    const head = V3(SP.x - 0.004, SP.y + 0.022, SP.z - 0.006);
    for (let k = 0; k < 4; k++) {
      const pts = [head.clone()], sideOf = new Map();
      let x = head.x, z = head.z;
      const off = (k - 1.5) * 0.01, ph = k * 1.5708;
      for (let i = 1; i <= 700; i++) {
        z -= 0.1 * (i < 10 ? 0.25 : 1);
        x = SP.x + 0.6 * Math.sin((SP.z - z) * 0.07) - 0.012 * (SP.z - z) + off * Math.min(1, (SP.z - z) / 2) + 0.007 * Math.sin(z * 7 + ph) + 0.02 * Math.sin(z * 1.3);
        let p = V3(x, 0, z);
        for (const T of TREES) {   // round the trunk on an arc, keeping to the side it first met
          const dx = p.x - T.x, dz = p.z - T.z, m = T.R * 2.1 + 0.25;
          if (Math.abs(dz) < m) { const need = Math.sqrt(m * m - dz * dz); if (Math.abs(dx) < need) { if (!sideOf.has(T)) sideOf.set(T, dx >= 0 ? 1 : -1); p.x = T.x + sideOf.get(T) * need; } }
        }
        p.y = Math.max(fy(p.x, p.z), 0.0) + 0.02 + 0.007 * Math.cos(z * 7 + ph);
        if (i < 6) p.y = head.y - (head.y - p.y) * (i / 6);
        pts.push(p);
      }
      spoonCords.push(mkCord(pts, 0, { w: k === 0 ? 0.0035 : 0.0022, c: col(k === 0 ? '#BFF8FF' : '#8FE6FF'), ph: RS() }));
    }
    // threads poking out of the heap
    for (let k = 0; k < 26; k++) {
      const a = RS() * Math.PI * 2, r = 0.012 + 0.008 * RS();
      const p0 = V3(SP.x + Math.cos(a) * r * 0.6, SP.y + 0.014 + 0.008 * RS(), SP.z + Math.sin(a) * r * 0.5);
      const p1 = p0.clone().add(V3(Math.cos(a) * 0.02, 0.004 + 0.01 * RS(), Math.sin(a) * 0.015));
      spoonCords.push(mkCord(wiggle(p0, p1, RS, { amp: 0.004, n: 8 }), 999, { w: 0.0009, c: col('#BFF8FF'), kind: 1, ph: RS() }));
    }
  }
  const spoonWeb = miniWeb(spoonCords, forest);

  // ---------------------------------------------------------------- one tree paying sugar (the "fifth")
  const T0 = TREES[FOOD_T];
  const sugarPaths = [];
  {
    const side = V3(0.25, 0, 1).normalize();
    T0.paths.filter((p) => p.ord <= 1).forEach((rp, k) => {
      const top = V3(T0.x + side.x * T0.R * 0.95 + (k % 3 - 1) * 0.12, 4.2, T0.z + side.z * T0.R * 0.95);
      const base = V3(top.x, 0.2, top.z + 0.05);
      const pts = [top, V3(top.x, 2.2, top.z), base].concat(rp.pts.map((p) => p.clone().add(V3(0, 0.01, 0))));
      sugarPaths.push({ pts });
    });
  }
  const sugarP = pathParticles(sugarPaths, { n: 340, seed: 23, size: 0.022, outShare: 1 });
  sugarP.U.uPixH.value = PIXH; sugarP.U.uLift.value = 0.07; sugarP.points.renderOrder = 7; forest.add(sugarP.points);

  // ---------------------------------------------------------------- the plot's network: the giant's 47 links + the rest
  const RPL = mulberry(57), plotCords = [];
  const gBase = V3(GIANT.x, -0.35, GIANT.z);
  const byDist = PT.slice(1).map((p) => ({ ...p, d: Math.sqrt((p.x - GIANT.x) ** 2 + (p.z - GIANT.z) ** 2) })).sort((a, b) => a.d - b.d);
  const linked = byDist.slice(0, 47), LINKL = [];
  for (const p of linked) {
    const dir = V3(p.x - gBase.x, 0, p.z - gBase.z).normalize();
    const a = gBase.clone().addScaledVector(dir, 1.1), b = V3(p.x, -0.3 - 0.2 * RPL(), p.z).addScaledVector(dir, -0.45);
    const pts = wiggle(a, b, RPL, { amp: 0.5 + 0.06 * p.d, n: Math.max(12, Math.round(p.d * 3)), sag: -0.25, yMax: -0.12 });
    const c = mkCord(pts, 0, { w: 0.03, c: col('#9FF3FF'), ph: RPL() });
    LINKL.push(c.pd[c.pd.length - 1].d[0]); plotCords.push(c);
    PT.find((q) => q.x === p.x && q.z === p.z).L = c.pd[c.pd.length - 1].d[0];
  }
  LINKL.sort((a, b) => a - b);
  for (let i = 1; i < PT.length; i++) {
    const p = PT[i], others = PT.slice(1).filter((q) => q !== p).map((q) => ({ q, d: (q.x - p.x) ** 2 + (q.z - p.z) ** 2 })).sort((a, b) => a.d - b.d);
    for (const { q } of others.slice(0, 2)) {
      const pts = wiggle(V3(p.x, -0.4, p.z), V3(q.x, -0.4, q.z), RPL, { amp: 0.4, n: 14, sag: -0.15, yMax: -0.12 });
      plotCords.push(mkCord(pts, 999, { w: 0.016, c: col('#6FCFE6'), ph: RPL() }));
    }
  }
  const plotWeb = miniWeb(plotCords, forest);
  const tapeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.7, 0.35), transparent: true, opacity: 1, fog: false, depthWrite: false });
  const tape = new THREE.Group(); forest.add(tape);
  for (const [cx, cz, w, d] of [[0, -15, 30, 0.22], [0, 15, 30, 0.22], [-15, 0, 0.22, 30], [15, 0, 0.22, 30]]) {
    const n = 60, g = new THREE.PlaneGeometry(w, d, w > 1 ? n : 1, d > 1 ? n : 1); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) + PLOT.x + cx, z = p.getZ(i) + PLOT.z + cz; p.setY(i, Math.max(fy(x, z), 0) + 0.12); }
    const m = new THREE.Mesh(g, tapeMat); m.position.set(PLOT.x + cx, 0, PLOT.z + cz); m.renderOrder = 9; tape.add(m);
  }
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.6, 0.5), transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide });
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.0, 2.35, 96), ringMat); ring.rotation.x = -Math.PI / 2;
  ring.position.set(GIANT.x, Math.max(fy(GIANT.x, GIANT.z), 0) + 0.2, GIANT.z); ring.renderOrder = 9; forest.add(ring);
  // every tree of the plot as a glowing node of the map (the trunks are swept away above them)
  const nodeTex = (() => { const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), im = x.createImageData(S, S);
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const r = Math.sqrt((i - S / 2 + 0.5) ** 2 + (j - S / 2 + 0.5) ** 2) / (S / 2);
      const a = Math.min(1, 0.32 * (r < 0.78 ? 1 : 0) + Math.exp(-(((r - 0.72) / 0.07) ** 2)) + 0.35 * Math.exp(-(((r - 0.72) / 0.22) ** 2))) * (r < 1 ? 1 : 0);
      const k = (j * S + i) * 4; im.data[k] = im.data[k + 1] = im.data[k + 2] = 255; im.data[k + 3] = Math.round(255 * a); }
    x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const nodeMat = new THREE.MeshBasicMaterial({ map: nodeTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false });
  const nodeGeo = new THREE.PlaneGeometry(2, 2); nodeGeo.rotateX(-Math.PI / 2);
  const nodes = new THREE.InstancedMesh(nodeGeo, nodeMat, PT.length); nodes.renderOrder = 9;
  PT.forEach((p, i) => { const r = p.giant ? 1.7 : 0.55 + 0.55 * p.sR; nodes.setMatrixAt(i, new THREE.Matrix4().compose(V3(p.x, Math.max(fy(p.x, p.z), 0) + 0.16, p.z), new THREE.Quaternion(), V3(r, 1, r))); nodes.setColorAt(i, new THREE.Color(0, 0, 0)); });
  forest.add(nodes);

  // ---------------------------------------------------------------- the field experiment: paper birch and Douglas-fir seedlings
  const BX = V3(7.76, 0, -0.3), FX = V3(8.07, 0, -0.29);
  BX.y = fy(BX.x, BX.z) - 0.01; FX.y = fy(FX.x, FX.z) - 0.01;
  const field = new THREE.Group(); forest.add(field);
  const birch = birchSeedling({ h: 0.44, seed: 3 }); birch.group.position.copy(BX); field.add(birch.group);
  const fir = firSeedling({ h: 0.34, seed: 4 }); fir.group.position.copy(FX); fir.group.rotation.y = 0.7; field.add(fir.group);
  const tagRoot = (c) => withSoil(new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, emissive: col('#C77DFF'), emissiveIntensity: 0 }));
  const bRootMat = tagRoot(0xC8A27A), fRootMat = tagRoot(0xB89070);
  const bRoots = seedlingRoots({ seed: 5, depth: 0.26, spread: 0.12, n: 9, mat: bRootMat, zMax: 0.24, r: 0.6 }); bRoots.mesh.position.copy(BX); field.add(bRoots.mesh);
  const fRoots = seedlingRoots({ seed: 8, depth: 0.22, spread: 0.1, n: 8, mat: fRootMat, zMax: 0.23, r: 0.6 }); fRoots.mesh.position.copy(FX); field.add(fRoots.mesh);
  const RFX = mulberry(77), fieldCords = [];
  {
    const bt = bRoots.tips.map((t) => t.p.clone().add(BX)).filter((p) => p.y < -0.03), ft = fRoots.tips.map((t) => t.p.clone().add(FX)).filter((p) => p.y < -0.03);
    for (let k = 0; k < 9; k++) {
      const a = bt[Math.floor(RFX() * bt.length)], b = ft[Math.floor(RFX() * ft.length)];
      const m = a.clone().lerp(b, 0.4 + 0.2 * RFX()).add(V3(0, -0.03 * RFX(), -0.04 * RFX()));
      const p1 = wiggle(a, m, RFX, { amp: 0.04, n: 16, zMax: -0.012, yMax: -0.015 }), p2 = wiggle(m, b, RFX, { amp: 0.04, n: 16, zMax: -0.012, yMax: -0.015 });
      const pts = p1.concat(p2.slice(1));
      fieldCords.push(mkCord(pts, Math.max(0, a.x - BX.x + 0.05), { w: 0.0011, c: col('#9FF3FF'), ph: RFX() }));
    }
  }
  const fieldWeb = miniWeb(addFuzz(fieldCords, RFX, 9, 0.035, 0.0008, { zMax: -0.01, yMax: -0.012 }), field);
  const bag = buildBag({ r: 0.115, h: 0.56 }); bag.group.position.copy(BX); field.add(bag.group);
  const syr = buildSyringe(); field.add(syr.group);
  const SYR_AX = V3(0.55, -0.62, 0.42).normalize();          // the syringe points down into the bag top
  const SYR_TIP = V3(BX.x - 0.02, BX.y + 0.45, BX.z + 0.03);
  syr.group.quaternion.setFromUnitVectors(V3(0, -1, 0), SYR_AX);
  const gas = gasParticles({ n: 320, r: 0.09, h: 0.48, seed: 9 }); gas.U.uPixH.value = PIXH; gas.points.position.copy(BX); field.add(gas.points);
  gas.U.uSrc.value.copy(SYR_TIP.clone().sub(BX));
  const cloth = buildShadeCloth({ w: 0.3, d: 0.28, h: 0.5 }); field.add(cloth);

  // ---------------------------------------------------------------- real mycelium on the litter and down the cut face
  const MY = V3(-1.18, fy(-1.18, -0.05), -0.05);
  const myc = new THREE.Group(); forest.add(myc);
  {
    const R = mulberry(88), paths = [];
    for (let k = 0; k < 170; k++) {
      const a = -Math.PI * 0.95 + Math.PI * 1.1 * R() + (R() < 0.3 ? Math.PI * 0.5 : 0);
      let p = V3(MY.x + 0.012 * (R() - 0.5), 0, MY.z - 0.03 - 0.02 * R()); const pts = [];
      let dx = Math.cos(a), dz = Math.sin(a) * 0.8 + 0.35;
      const L = 0.04 + 0.16 * R() ** 1.4, n = Math.round(L / 0.003);
      let onFace = false, yy = 0;
      for (let i = 0; i <= n; i++) {
        dx += (R() - 0.5) * 0.5; dz += (R() - 0.5) * 0.5; const l = Math.sqrt(dx * dx + dz * dz); dx /= l; dz /= l;
        if (!onFace) {
          p.x += dx * 0.003; p.z += dz * 0.003;
          if (p.z > -0.003) { onFace = true; yy = fy(p.x, -0.001); p.z = -0.0025; }
          p.y = fy(p.x, p.z) + 0.0012 + 0.002 * R() ** 3;
        } else { p.x += dx * 0.0012; yy -= 0.003 * (0.6 + 0.4 * R()); p.y = yy; p.z = -0.0022 - 0.0008 * R(); }
        pts.push(p.clone());
      }
      pts.r = 0.5 + 1.4 * R() ** 3;
      if (pts.length > 3) paths.push(pts);
    }
    const mm = buildHyphae(paths, { r: 0.00028, glow: 0.12 }); mm.material.opacity = 0.95; myc.add(mm); myc.userData.mat = mm.material;
    // the old twig it is eating
    const tw = new THREE.Mesh(taperTube([V3(MY.x - 0.09, MY.y + 0.006, MY.z - 0.07), V3(MY.x, MY.y + 0.008, MY.z - 0.045), V3(MY.x + 0.1, MY.y + 0.005, MY.z - 0.07)], [0.007, 0.0065, 0.005], { radial: 12, cap: true, wobble: 0.15 }),
      new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.9 }));
    tw.castShadow = true; tw.receiveShadow = true; myc.add(tw);
  }

  const hiker = buildHiker(); forest.add(hiker.group);
  const shafts = buildShafts([{ x: -1.0, z: -6, w: 1.6, a: 1 }, { x: 2.4, z: -7.5, w: 2.4, a: 0.8 }, { x: -3.6, z: -9, w: 2.0, a: 0.9 },
    { x: 0.8, z: -3.2, w: 1.1, a: 0.7 }, { x: 4.4, z: -12, w: 3, a: 0.9 }, { x: -1.8, z: -14, w: 2.6, a: 1 }, { x: 0.3, z: -1.0, w: 0.5, a: 0.6 },
    { x: 7.2, z: -3.5, w: 1.4, a: 0.8 }, { x: 9.5, z: -7, w: 2.2, a: 0.9 }], SUN);
  shafts.mats.forEach((u, i) => { u.uSeed.value = i * 0.37; });
  forest.add(shafts.group);
  const puffR = buildPuff({ seed: 19 }), puffL = buildPuff({ seed: 23 });
  puffR.U.uPixH.value = puffL.U.uPixH.value = PIXH;
  forest.add(puffR.points, puffL.points);

  // ================================================================== the macro set (1 unit = 10 micrometres)
  const MO = V3(0, -1000, 0);
  const macro = new THREE.Group(); macro.position.copy(MO); scene.add(macro);
  const mHair = new THREE.Group(), mRoot = new THREE.Group(); macro.add(mHair, mRoot);
  // hair: one hero thread across the frame, more in the depth, soil grains, and the hair that slides in
  const heroPts = []; for (let i = 0; i <= 130; i++) { const x = -190 + i * 2.9; heroPts.push(V3(x, 2 + 1.5 * Math.sin(x * 0.02) + 0.6 * Math.sin(x * 0.07), 1.5 * Math.sin(x * 0.013 + 1))); }
  const RH = mulberry(61), hyP = [heroPts];
  const corridor = (p) => (Math.abs(p.y - 2) < 5 && Math.abs(p.z) < 7) || (Math.abs(p.y + 7.5) < 7 && Math.abs(p.z + 2) < 7) || p.z > -9;
  for (let i = 0; hyP.length < 26 && i < 600; i++) {
    const a = V3(-170 + 340 * RH(), -50 + 90 * RH(), -130 + 125 * RH()), d = V3(RH() - 0.5 + (RH() < 0.6 ? 1.2 : 0), (RH() - 0.5) * 0.7, RH() - 0.5).normalize();
    const pts = []; const p = a.clone(); const L = 120 + 200 * RH(); const n = Math.round(L / 3);
    for (let k = 0; k <= n; k++) { d.add(V3(RH() - 0.5, (RH() - 0.5) * 0.6, RH() - 0.5).multiplyScalar(0.32)).normalize(); p.addScaledVector(d, 3); pts.push(p.clone()); }
    if (pts.some(corridor)) continue;
    pts.r = 0.6 + 0.9 * RH(); hyP.push(pts);
  }
  const hyMesh = buildHyphae(hyP, { r: 0.3, glow: 0.3 }); mHair.add(hyMesh);
  const hyU = hyMesh.material.userData.U;
  mHair.add(buildGrains({ n: 300, box: [[-230, -110, -190], [230, 80, -14]], size: [2, 20], seed: 3, avoid: (p, s) => (Math.abs(p.y - 2) < s + 5 && Math.abs(p.z) < s + 6) || (Math.abs(p.y + 7.5) < s + 5 && Math.abs(p.z + 2) < s + 5) }));
  mHair.add(buildGrains({ n: 30, box: [[-60, -60, 2], [60, -20, 14]], size: [3, 9], seed: 5 }));
  const hair = buildHair({ len: 420, r: 3.5 }); hair.position.set(0, -7.5, -2); mHair.add(hair);
  // root tip: in its mantle, hyphae fanning out, water and nutrients in, sugar out
  const RO = V3(700, 0, 0);
  const rt = buildRootTip({ seed: 5 }); rt.group.position.copy(RO); rt.group.rotation.z = Math.PI / 2; mRoot.add(rt.group); rt.group.updateMatrixWorld(true);
  {
    const ext = []; const er = []; for (let i = 0; i <= 20; i++) { const u = i / 20; ext.push(V3(u * 340, 8 * Math.sin(u * 2.2), 4 * Math.sin(u * 1.7))); er.push(18 + 1.5 * Math.sin(u * 7)); }
    const em = new THREE.Mesh(taperTube(ext, er, { radial: 40, cap: false, wobble: 0.05, seed: 9 }), rt.mantleMat); em.castShadow = true; em.receiveShadow = true; rt.group.add(em);
  }
  mRoot.add(buildGrains({ n: 420, box: [[RO.x - 420, -220, -330], [RO.x + 360, 160, 90]], size: [4, 30], seed: 13,
    avoid: (p, s) => { const lx = p.x - RO.x; return (p.y > -200 && Math.abs(lx) < s + 45 && Math.abs(p.z) < s + 45) || (p.z > 30 && Math.abs(lx) < 170); } }));
  const rootP = pathParticles(rt.paths, { n: 560, seed: 7, size: 1.5, outShare: 0.42 }); rootP.U.uPixH.value = PIXH; rootP.U.uLift.value = 1.6; rt.group.add(rootP.points);
  const rtHyU = rt.hyph.material.userData.U;

  // ================================================================== the lab set: a greenhouse bench
  const LO = V3(0, -100, 0);
  const lab = new THREE.Group(); lab.position.copy(LO); scene.add(lab);
  const gh = buildGreenhouse({ hole: [0, 4] }); gh.position.set(0, 0, 0.1); lab.add(gh);
  const pot = buildPot({ r: 0.11, h: 0.2 }); lab.add(pot.group);
  const SOILTOP = 0.19;
  {
    const top = new THREE.Mesh(new THREE.CircleGeometry(0.104, 48, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }));
    top.geometry.rotateX(-Math.PI / 2); top.position.y = SOILTOP + 0.0005; top.receiveShadow = true;
    top.material.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTP;').replace('#include <project_vertex>', '#include <project_vertex>\nvTP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTP;\nfloat hs2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }\nfloat vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hs2(i), hs2(i + vec2(1,0)), f.x), mix(hs2(i + vec2(0,1)), hs2(i + vec2(1,1)), f.x), f.y); }')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float a = vn2(vTP.xz * 160.), b = vn2(vTP.xz * 520.), c = vn2(vTP.xz * 90. + 7.);
          vec3 sc = mix(vec3(0.03, 0.02, 0.013), vec3(0.13, 0.08, 0.045), smoothstep(0.3, 0.8, a * 0.6 + b * 0.4));
          sc = mix(sc, vec3(0.75, 0.74, 0.7), smoothstep(0.86, 0.92, c) * 0.9);     // perlite
          diffuseColor.rgb *= sc;`);
    };
    lab.add(top);
  }
  const mesh = buildMesh({ w: 0.1, h: 0.17 }); mesh.position.set(0.0, SOILTOP - 0.088, -0.05); lab.add(mesh);
  const FP = V3(-0.047, SOILTOP, -0.045), PP = V3(0.05, SOILTOP, -0.04);
  const pfir = firSeedling({ h: 0.32, seed: 12 }); pfir.group.position.copy(FP); pfir.group.rotation.y = 0.4; lab.add(pfir.group);
  const pine = firSeedling({ h: 0.3, seed: 13, pine: true }); pine.group.position.copy(PP); lab.add(pine.group);
  const potRootMat = withSoil(new THREE.MeshStandardMaterial({ color: 0xD2B08A, roughness: 0.7 }));
  const pfr = seedlingRoots({ seed: 21, depth: 0.15, spread: 0.04, n: 8, mat: potRootMat, zMax: 0.04, r: 0.45 }); pfr.mesh.position.copy(FP); lab.add(pfr.mesh);
  const ppr = seedlingRoots({ seed: 22, depth: 0.15, spread: 0.04, n: 8, mat: potRootMat, zMax: 0.035, r: 0.45 }); ppr.mesh.position.copy(PP); lab.add(ppr.mesh);
  const RPT = mulberry(91), potCords = [];
  {
    const inPot = (p) => { p.x = Math.max(-0.098, Math.min(0.098, p.x)); p.z = Math.min(-0.008, Math.max(-0.095, p.z)); p.y = Math.max(0.012, Math.min(SOILTOP - 0.008, p.y)); return p; };
    const ft = pfr.tips.map((t) => inPot(t.p.clone().add(FP))), pt = ppr.tips.map((t) => inPot(t.p.clone().add(PP)));
    for (let k = 0; k < 16; k++) {
      const a = ft[Math.floor(RPT() * ft.length)], b = pt[Math.floor(RPT() * pt.length)];
      const m = V3(0, lerp(a.y, b.y, 0.5) - 0.02 * RPT(), -0.02 - 0.06 * RPT());
      const pts = wiggle(a, m, RPT, { amp: 0.012, n: 12 }).concat(wiggle(m, b, RPT, { amp: 0.012, n: 12 }).slice(1)).map(inPot);
      potCords.push(mkCord(pts, Math.max(0, a.x + 0.1), { w: 0.0009, c: col('#9FF3FF'), ph: RPT() }));
    }
  }
  const potWeb = miniWeb(addFuzz(potCords, RPT, 8, 0.014, 0.0005, { zMax: -0.006, yMax: SOILTOP - 0.006 }), lab);
  // caterpillars on the fir's upper sprays
  const caters = [13, 16, 20].map((si, k) => {
    const c = buildCaterpillar({ seed: k + 1 }), s = pfir.spr[si];
    const dir = V3(-Math.sin(s.az) * 0.98, 0.199, -Math.cos(s.az) * 0.98).applyAxisAngle(V3(0, 1, 0), 0.4);
    const f = 0.45 + 0.1 * k, p = V3(0, s.y, 0).addScaledVector(dir, s.L * f).add(V3(0, 0.0045, 0)).add(FP);
    const x = dir.clone().multiplyScalar(k === 1 ? -1 : 1).normalize(), y = V3(0, 1, 0).sub(x.clone().multiplyScalar(x.y)).normalize(), z = x.clone().cross(y);
    c.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); c.group.position.copy(p);
    lab.add(c.group); return { c, ph: k * 0.37 };
  });

  // ================================================================== sets: lights, fog, sky, soil per set
  const SOIL0 = { min: SOILU.uSoilMin.value.clone(), max: SOILU.uSoilMax.value.clone() };
  let curSet = null;
  function useSet(name, shot) {
    forest.visible = name === 'forest'; macro.visible = name === 'macro'; lab.visible = name === 'lab';
    sky.visible = name !== 'macro';
    const sc = sun.shadow.camera;
    const aim = (tgt, dir, dist, box, depth) => {
      sun.target.position.copy(tgt); sun.position.copy(tgt).addScaledVector(dir, dist);
      if (sc.left !== -box || sc.far !== dist + depth) { Object.assign(sc, { left: -box, right: box, top: box, bottom: -box, near: Math.max(0.01, dist - depth), far: dist + depth }); sc.updateProjectionMatrix(); }
    };
    if (name === 'forest') {
      const plot = shot === 'plot';
      aim(plot ? PLOT : shot === 'birch' || shot === 'fir' ? V3(7.9, 0, -2.5) : V3(0, 0, -4), SUN, 40, plot ? 26 : shot === 'birch' || shot === 'fir' ? 7 : 13, 50);
      sun.color.set('#FFD39A'); sun.intensity = 5.6; sun.shadow.bias = -0.0004; sun.shadow.normalBias = plot ? 0.08 : shot === 'birch' || shot === 'fir' ? 0.01 : 0.03;
      hemi.color.set('#9FB8A8'); hemi.groundColor.set('#2A1E12'); hemi.intensity = 0.38;
      fillL.color.set('#9FC4D8'); fillL.intensity = 0.55; fillL.position.set(4, 3, 9); fillL.target.position.set(0, 0, 0);
      scene.fog.color.set('#8E9F86'); scene.fog.density = plot ? 0.0065 : shot === 'grab' ? 0.024 : shot === 'wild' ? 0.022 : 0.03;
      skyU.uZen.value.set(0.42, 0.52, 0.5); skyU.uHor.value.set(0.62, 0.68, 0.58); skyU.uSunCol.value.set(1.6, 1.25, 0.8); skyU.uSun.value.copy(SUN);
      scene.environment = forestEnv; scene.environmentIntensity = 0.45; scene.background = null;
      SOILU.uOrigin.value.set(0, 0, 0); SOILU.uSoilMin.value.copy(SOIL0.min); SOILU.uSoilMax.value.copy(SOIL0.max);
      SOILU.uSoilK.value = 0.55; SOILU.uSoilLight.value = 0.8; SOILU.uCrumb.value = 1;
    } else if (name === 'macro') {
      const tgt = shot === 'root' ? MO.clone().add(RO).add(V3(-60, 0, 0)) : MO.clone();
      aim(tgt, V3(-0.45, 0.78, 0.43).normalize(), 600, shot === 'root' ? 320 : 220, 700);
      sun.color.set('#FFE4C4'); sun.intensity = 3.4; sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.4;
      hemi.color.set('#7E6A58'); hemi.groundColor.set('#120C08'); hemi.intensity = 0.35;
      fillL.color.set('#7FDCFF'); fillL.intensity = 1.6; fillL.position.copy(tgt).add(V3(120, 60, -400)); fillL.target.position.copy(tgt);
      scene.fog.color.set('#1B130D'); scene.fog.density = shot === 'root' ? 0.0026 : 0.0085;
      scene.background = scene.fog.color; scene.environment = forestEnv; scene.environmentIntensity = 0.22;
    } else {
      const tgt = LO.clone().add(V3(0, 0.15, 0));
      const dir = V3(-0.35, 0.86, 0.38).normalize();
      aim(tgt, dir, 6, shot === 'pots' ? 3.5 : 0.7, 8);
      sun.color.set('#FFF2DE'); sun.intensity = 3.4; sun.shadow.bias = -0.0003; sun.shadow.normalBias = shot === 'pots' ? 0.01 : 0.003;
      hemi.color.set('#E6EEF0'); hemi.groundColor.set('#5A5048'); hemi.intensity = 0.75;
      fillL.color.set('#D6E8FF'); fillL.intensity = 0.6; fillL.position.copy(tgt).add(V3(3, 1.5, -2)); fillL.target.position.copy(tgt);
      scene.fog.color.set('#CDD3C8'); scene.fog.density = 0.06;
      skyU.uZen.value.copy(LAB_ZEN); skyU.uHor.value.copy(LAB_HOR); skyU.uSunCol.value.set(0.5, 0.45, 0.32); skyU.uSun.value.copy(dir);
      scene.environment = labEnv; scene.environmentIntensity = 0.7; scene.background = null;
      SOILU.uOrigin.value.copy(LO).add(V3(0, SOILTOP, 0)); SOILU.uSoilMin.value.set(-0.104, -SOILTOP + 0.006, -0.104); SOILU.uSoilMax.value.set(0.104, 0, 0);
      SOILU.uSoilK.value = 7; SOILU.uSoilLight.value = 2.2; SOILU.uCrumb.value = 0.5;
    }
    curSet = name;
  }

  // ---------------------------------------------------------------- the walker's clock (slow motion in the hook and the finale)
  // walker time w(t): rate 0.206 (slow motion) around the loop seam so the second step lands on "step"; full speed after
  const SLOW = (0.55) / (A.step - 0.35);
  const wRate = (t) => { const u = tau(t); if (u < 0) return lerp(1.0, SLOW, ramp(u, -1.9, -0.25)); return lerp(SLOW, 1.6, ramp(u, A.step + 0.12, A.step + 0.7)); };
  const wClock = (t) => {   // integral of the rate from the strike at t = 0.35 (w = 0 there)
    const u = tau(t), h = 1 / 120;
    let w = 0; const a = Math.min(u, 0.35), b = Math.max(u, 0.35), sgn = u >= 0.35 ? 1 : -1;
    for (let x = a; x < b; x += h) w += wRate(Math.min(x + h * 0.5, b)) * Math.min(h, b - x);
    return sgn * w;
  };
  const WALK0 = V3(-0.05, floorY(0, -0.42), -0.42 - 0.095);

  // ================================================================== cameras
  const BOOT = V3(0.1, 0.05, -0.45);
  const hookA = (t) => ({ pos: V3(track(t, [[0, 0.22], [3.9, 0.55]]), track(t, [[0, 0.14], [1.4, 0.05], [3.9, 0.0]]), track(t, [[0, 1.05], [3.9, 1.55]], { fn: ease.out })),
    tgt: V3(track(t, [[0, 0.02], [3.9, 0.42]]), track(t, [[0, 0.03], [1.8, -0.1], [3.9, -0.04]]), -0.5), fov: 38 });
  const HOOK0 = hookA(0), HOOKZV = 3 * (1.55 - 1.05) / 3.9;
  const orbit = (c, r, az, h) => c.clone().add(V3(Math.sin(az) * r, h, Math.cos(az) * r));
  const RT_T = MO.clone().add(RO).add(V3(0, -62, 0));
  const shotCam = {
    hookA,
    hookB: (t) => ({ pos: V3(track(t, [[A.forest1 - 0.25, 0.45], [startOf('hair'), 1.4]], { fn: ease.linear }), track(t, [[A.forest1 - 0.25, 0.62], [startOf('hair'), 1.55]], { fn: ease.out }),
      track(t, [[A.forest1 - 0.25, 5.6], [startOf('hair'), 8.8]], { fn: ease.out })), tgt: V3(0.3, track(t, [[A.forest1 - 0.25, 0.3], [startOf('hair'), 0.5]], { fn: ease.out }), -3.6), fov: 40 }),
    hair: (t) => { const s = startOf('hair'), e = endOf('hair');
      return { pos: MO.clone().add(V3(track(t, [[s, -7], [e, 3]], { fn: ease.linear }), track(t, [[s, 4], [e, 1.5]]), track(t, [[s, 26], [e, 21]], { fn: ease.out }))),
        tgt: MO.clone().add(V3(track(t, [[s, -3], [e, 1.5]], { fn: ease.linear }), track(t, [[s, 0.5], [A.thinner, 0.5], [e, -2.4]]), 0)), fov: 40 }; },
    spoon: (t) => { const s = startOf('spoon'), h = A.hundreds - 0.15, e = endOf('spoon');
      const near = { pos: SP.clone().add(V3(0.075, 0.06, 0.17)), tgt: SP.clone().add(V3(0.004, 0.012, 0)) };
      const k = ramp(t, h, e + 0.1, ease.inOut);
      const p0 = near.pos.clone().add(V3(track(t, [[s, 0.04], [h, 0]]), track(t, [[s, 0.02], [h, 0]]), track(t, [[s, 0.05], [h, 0]])));
      const p1 = V3(SP.x + 0.55, 0.62, SP.z + 1.15), t1 = V3(SP.x - 0.6, 0.12, SP.z - 16);
      return { pos: p0.lerp(p1, k), tgt: near.tgt.clone().lerp(t1, ease.inOut(clamp01((k - 0.05) / 0.95))), fov: lerp(36, 42, k) }; },
    root: (t) => { const s = startOf('root'), e = endOf('root'); const az = track(t, [[s, -0.5], [e, 0.45]], { fn: ease.linear });
      return { pos: orbit(RT_T, track(t, [[s, 260], [e, 215]]), az, track(t, [[s, 40], [e, 12]])), tgt: RT_T.clone().add(V3(0, track(t, [[s, 10], [e, -6]]), 0)), fov: 40 }; },
    fifth: (t) => { const s = startOf('fifth'), e = endOf('fifth');
      return { pos: V3(track(t, [[s, -0.55], [e, -0.75]]), track(t, [[s, 0.35], [e, 0.55]]), track(t, [[s, 2.35], [e, 2.0]])), tgt: V3(-1.42, track(t, [[s, 0.15], [e, 0.45]]), -2.0), fov: 44 }; },
    grab: (t) => { const s = startOf('grab'), c0 = A.linking - 0.1, e = endOf('grab');
      const k = ramp(t, c0, e + 0.2, ease.inOut);
      const a = { pos: V3(track(t, [[s, 1.8], [c0, 1.3]]), track(t, [[s, 2.2], [c0, 2.9]]), track(t, [[s, 5.2], [c0, 4.5]])), tgt: V3(1.3, -0.6, -4.8) };   // high enough to look in through the x-ray window
      const b = { pos: V3(0.9, 9.5, 6.8), tgt: V3(0.4, -0.6, -7.2) };
      return { pos: a.pos.lerp(b.pos, k), tgt: a.tgt.lerp(b.tgt, k), fov: 42 }; },
    plot: (t) => { const s = startOf('plot'), e = endOf('plot'); const az = track(t, [[s, 0.32], [e, 0.08]], { fn: ease.linear });
      return { pos: orbit(PLOT, track(t, [[s, 66], [e, 58]]), az, track(t, [[s, 112], [e, 100]])), tgt: PLOT.clone().add(V3(0.6, 0, -1.0)), fov: 32 }; },
    birch: (t) => { const s = startOf('birch'), e = endOf('birch');
      return { pos: V3(track(t, [[s, BX.x - 0.2], [e, BX.x - 0.08]]), track(t, [[s, 0.4], [e, 0.33]]), track(t, [[s, 0.92], [e, 0.78]])),
        tgt: V3(BX.x + track(t, [[s, -0.02], [e, 0.05]]), 0.28, BX.z), fov: 38 }; },
    fir: (t) => { const s = startOf('fir'), m = A.more - 0.4, e = endOf('fir');
      return { pos: V3(track(t, [[s, BX.x + 0.02], [m, 7.93], [e, 7.98]]), track(t, [[s, 0.3], [m, 0.12], [e, 0.14]]), track(t, [[s, 0.85], [m, 1.18], [e, 1.08]])),
        tgt: V3(track(t, [[s, BX.x + 0.12], [m, 7.92], [e, 7.97]]), track(t, [[s, 0.18], [m, 0.04], [e, 0.06]]), -0.3), fov: 40 }; },
    bugs: (t) => { const s = startOf('bugs'), e = endOf('bugs'); const c = LO.clone().add(caters[0].c.group.position);
      return { pos: c.clone().add(V3(track(t, [[s, 0.05], [e, 0.022]]), track(t, [[s, 0.036], [e, 0.026]]), track(t, [[s, 0.088], [e, 0.07]]))), tgt: c.clone().add(V3(-0.011, -0.002, 0)), fov: 36 }; },
    pot: (t) => { const s = startOf('pot'), e = endOf('pot');
      return { pos: LO.clone().add(V3(track(t, [[s, -0.08], [e, 0.03]]), track(t, [[s, 0.36], [A.joined, 0.27], [e, 0.25]]), track(t, [[s, 0.52], [A.joined, 0.72], [e, 0.66]]))),
        tgt: LO.clone().add(V3(track(t, [[s, -0.04], [A.joined, 0.0], [e, 0.005]]), track(t, [[s, 0.3], [A.joined, 0.2], [e, 0.19]]), -0.03)), fov: 40 }; },
    pots: (t) => { const s = startOf('pots'), e = endOf('pots');
      return { pos: LO.clone().add(V3(track(t, [[s, 0.03], [e, 0.85]]), track(t, [[s, 0.26], [e, 0.85]]), track(t, [[s, 0.68], [e, 2.3]], { fn: ease.inOut }))),
        tgt: LO.clone().add(V3(track(t, [[s, 0.005], [e, -0.2]]), track(t, [[s, 0.19], [e, 0.12]]), track(t, [[s, -0.03], [e, -0.9]]))), fov: 40 }; },
    wild: (t) => { const s = startOf('wild'), e = endOf('wild');
      return { pos: V3(track(t, [[s, 0.9], [e, 0.55]]), track(t, [[s, 0.16], [e, 0.3]]), track(t, [[s, 3.0], [e, 2.2]])), tgt: V3(0.15, track(t, [[s, 2.4], [e, 3.2]]), -9), fov: 54 }; },
    real: (t) => { const s = startOf('real'), e = endOf('real');
      return { pos: MY.clone().add(V3(track(t, [[s, 0.07], [e, 0.03]]), track(t, [[s, 0.2], [e, 0.165]]), track(t, [[s, 0.15], [e, 0.12]]))), tgt: MY.clone().add(V3(-0.01, -0.01, -0.045)), fov: 36 }; },
    walk: (t) => {
      const u = t - D, u0 = startOf('walk') - D;
      const hipX = WALK0.x + hiker.hipAt(wClock(t)).x;
      const kx = ramp(u, -2.6, 0), ky = ramp(u, -2.8, 0);
      const za = (3.05 - HOOK0.pos.z - HOOKZV * u0) / (u0 * u0);
      return { pos: V3(lerp(hipX + 0.6, HOOK0.pos.x, kx), lerp(0.62, HOOK0.pos.y, ky), HOOK0.pos.z + HOOKZV * u + za * u * u),
        tgt: V3(lerp(hipX + 0.25, HOOK0.tgt.x, ramp(u, -1.9, 0)), lerp(0.42, HOOK0.tgt.y, ramp(u, -2.2, 0)), lerp(-0.45, HOOK0.tgt.z, ramp(u, -2.2, 0))), fov: 38 };
    },
  };
  const SET = { hookA: 'forest', hookB: 'forest', hair: 'macro', spoon: 'forest', root: 'macro', fifth: 'forest', grab: 'forest', plot: 'forest',
    birch: 'forest', fir: 'forest', bugs: 'lab', pot: 'lab', pots: 'lab', wild: 'forest', real: 'forest', walk: 'forest' };
  const shotName = (t) => { const s = shotAt(t)[0]; if (s === 'hook') return t < A.forest1 - 0.25 ? 'hookA' : 'hookB'; return s; };
  function cameraFor(t) { const s = shotName(t); return { ...shotCam[s](t), shot: s }; }

  // ================================================================== update
  const webs = [web, spoonWeb, plotWeb, fieldWeb, potWeb];
  function resetWeb(U) {
    for (let k = 0; k < 4; k++) U.uWaveAmp.value[k] = 0;
    U.uBase.value = 0.55; U.uTraffic.value = 1; U.uMantle.value = 1; U.uRevealR.value = 999; U.uOpacity.value = 1; U.uDoubt.value = 0; U.uWhite.value = 0;
    U.uGrow.value.fill(999); U.uGrowGlow.value = 1; U.uFuzz.value = 1; U.uWidth.value = 1;
  }
  function update(t) {
    const sh = shotName(t), set = SET[sh];
    useSet(set, sh);
    const c = cameraFor(t);
    camera.position.copy(c.pos); camera.fov = c.fov; camera.updateProjectionMatrix(); camera.lookAt(c.tgt);
    const tt = tau(t);
    for (const w of webs) { w.U.uTime.value = tt; resetWeb(w.U); }
    motes.U.uTime.value = tt; SOILU.uSoilT.value = tt; RU.uRootT.value = tt;
    RU.uTreeGlow.value.fill(0); RU.uRootGlow.value = 0;
    CU.uCut.value = 0; CU.uCutE.value.copy(CU.uCutC.value); SOILU.uXray.value = 0; SOILU.uXrayR.value = 999;
    if (SET[sh] === 'forest') SOILU.uSoilK.value = 0.55;
    // what each forest shot shows
    const F = set === 'forest';
    webMesh.visible = F && sh !== 'plot';
    spoon.visible = spoonWeb.mesh.visible = sh === 'spoon';
    sugarP.points.visible = sh === 'fifth';
    plotWeb.mesh.visible = tape.visible = ring.visible = nodes.visible = sh === 'plot';
    BU.uTCut.value = 0;
    field.visible = sh === 'birch' || sh === 'fir';
    myc.visible = sh === 'real';
    hiker.group.visible = sh === 'hookA' || sh === 'walk';
    puffR.points.visible = puffL.points.visible = sh === 'hookA' || sh === 'walk';
    mHair.visible = sh === 'hair'; mRoot.visible = sh === 'root';
    shafts.face(camera, tt);
    // the walker
    bounce.intensity = 0;
    if (hiker.group.visible) {
      const w = wClock(t);
      hiker.pose(w, WALK0, 0);
      const hx = WALK0.x + hiker.hipAt(w).x;
      bounce.position.set(hx - 0.25, 0.18, 0.75); bounce.target.position.set(hx + 0.15, 0.3, -0.5); bounce.target.updateMatrixWorld();
      bounce.intensity = Number(Q.get('bounce') ?? 1.6);
      puffR.points.position.set(WALK0.x + 0.08, floorY(0, -0.42), -0.42); puffR.U.uAge.value = w < 0 ? -1 : w * 2.2;
      puffL.points.position.set(WALK0.x + 0.68 + 0.08, floorY(0.7, -0.61), -0.61); puffL.U.uAge.value = w < 0.55 ? -1 : (w - 0.55) * 2.2;
    }
    const U = web.U;
    if (sh === 'hookA' || sh === 'hookB' || sh === 'walk') {
      setWave(U, 0, t, 0.35, { v: 1.6, a: 1.6, w: 0.3, trail: 0.3, col: '#D8FBFF', life: 4.5 });
      setWave(U, 3, t, A.step, { v: 1.6, a: 1.4, w: 0.3, trail: 0.25, col: '#D8FBFF', life: 3.5 });
      setWave(U, 1, t, A.pass - 0.1, { v: 2.2, a: 1.4, w: 0.45, trail: 0.35, col: '#FFC35A', life: 3.2 });
      setWave(U, 2, t, A.warnings1 - 0.25, { v: 5.5, a: 1.8, w: 0.5, trail: 0.2, col: '#FF4A30', life: 1.6 });
      U.uMantle.value = 1 + 1.5 * ramp(t, A.wired - 0.2, A.wired + 0.6) * (1 - ramp(t, A.pass, A.pass + 1));
      if (sh === 'hookB' || sh === 'walk') { RU.uRootGlowCol.value.set('#9FF3FF'); RU.uRootGlow.value = 0.25 * ramp(t, A.wired - 0.2, A.wired + 0.5) * (1 - ramp(t, A.pass, A.pass + 0.8)); }
    } else if (sh === 'spoon') {
      U.uBase.value = 0.45;
      const SU = spoonWeb.U, t0 = A.hundreds - 0.2, v = 22;
      SU.uBase.value = 0.9; SU.uTraffic.value = 0.6;
      SU.uRevealR.value = t < t0 ? 0.035 : 0.035 + v * (t - t0) ** 1.6 * 0.75;
      SU.uWaveR.value[0] = SU.uRevealR.value - 0.3; SU.uWaveW.value[0] = 0.6; SU.uWaveAmp.value[0] = t < t0 ? 0 : 1.8 * ramp(t, t0, t0 + 0.2); SU.uWaveTrail.value[0] = 0.25; SU.uWaveCol.value[0].set('#E6FDFF');
    } else if (sh === 'fifth') {
      U.uBase.value = 0.3; U.uTraffic.value = 0.5;
      setWave(U, 1, t, startOf('fifth') + 0.5, { v: 1.4, a: 1.3, w: 0.4, trail: 0.55, col: '#FFC35A', life: 5 });
      RU.uRootGlowCol.value.set('#FFC35A'); RU.uTreeGlow.value[FOOD_T] = 1.1 * ramp(t, startOf('fifth') + 0.1, startOf('fifth') + 0.6);
      sugarP.update(t, 0, 1);
    } else if (sh === 'grab') {
      SOILU.uSoilK.value = 0.55 - 0.42 * ramp(t, startOf('grab'), A.grab - 0.4);   // the earth clears like murky glass so the one fungus shows
      U.uBase.value = 1.1 - 0.4 * ramp(t, A.linking, A.www); U.uGrowGlow.value = 2.4; U.uWidth.value = 4.2 - 3.2 * ramp(t, A.linking, A.www + 0.3);   // the one fungus's threads, thick enough to read
      const g1 = track(t, [[A.grab - 0.35, 0], [A.linking, 7.5]], { fn: ease.linear });
      const go = track(t, [[A.linking - 0.2, 0], [A.www + 0.4, 8]], { fn: ease.in });
      U.uGrow.value.fill(go); U.uGrow.value[GC] = g1;
      RU.uRootGlowCol.value.set('#9FF3FF');
      TREES.forEach((T, i) => { const own = smooth(T.grabG, T.grabG + 0.5, g1) * 0.7; const all = smooth(T.linkK * 0.9, T.linkK * 0.9 + 1.2, go) * 0.55; RU.uTreeGlow.value[i] = Math.max(own, all); });
      { const wk = ramp(t, A.linking, A.www + 0.5, ease.inOut);     // a window over the one fungus from the start, widening to the whole web
        SOILU.uXray.value = ramp(t, startOf('grab') + 0.05, A.grab - 0.3); SOILU.uXrayC.value.set(lerp(1.8, 0.5, wk), lerp(-5, -7, wk)); SOILU.uXrayR.value = lerp(6.5, 17, wk); }
      U.uTraffic.value = 0.6 + 0.6 * ramp(t, A.www - 0.3, A.www + 0.3);
    } else if (sh === 'plot') {
      const PU = plotWeb.U, t0 = A.wired2 - 0.15, Lmax = LINKL[LINKL.length - 1], v = Lmax / (A.n47_e + 0.1 - t0);
      PU.uBase.value = 0.5 * ramp(t, A.canada - 0.3, A.canada + 0.5); PU.uTraffic.value = 0.4; PU.uWidth.value = 1;
      if (t > t0) { PU.uWaveR.value[0] = v * (t - t0); PU.uWaveW.value[0] = 1.2; PU.uWaveAmp.value[0] = 1.1; PU.uWaveTrail.value[0] = 1.0; PU.uWaveCol.value[0].set('#FFC35A'); }
      SOILU.uXray.value = ramp(t, startOf('plot') + 0.1, A.canada + 0.6); SOILU.uXrayC.value.set(PLOT.x, PLOT.z); SOILU.uXrayR.value = 27;
      CU.uCut.value = 0.93; CU.uCutC.value.copy(PLOT); CU.uCutR.value = 28;
      CU.uCutE.value.copy(camera.position).sub(PLOT).setY(0).setLength(58).add(PLOT);   // and the trees between it and the camera
      // the trunks are swept away by a scan line and the trees become the nodes of a map
      BU.uTCut.value = ramp(t, startOf('plot'), A.canada + 0.55, ease.out); BU.uTCutC.value.copy(PLOT); BU.uTCutE.value.copy(CU.uCutE.value); BU.uTCutR.value = 24;
      const nk = ramp(t, A.canada + 0.1, A.canada + 1.1), tc = new THREE.Color();
      PT.forEach((p, i) => {
        if (p.giant) tc.set('#FFC35A').multiplyScalar(nk * (0.9 + 1.6 * ramp(t, A.giant - 0.2, A.giant + 0.2) * (1 + 0.25 * Math.sin(t * 5))));
        else { tc.set('#9FF3FF').multiplyScalar(0.55 * nk);
          if (p.L !== undefined) { const tl = t0 + p.L / v, k = ramp(t, tl - 0.05, tl + 0.12); if (k > 0) tc.lerp(new THREE.Color('#FFC35A').multiplyScalar(1.3 + 1.6 * Math.exp(-(t - tl) / 0.25)), k); } }
        nodes.setColorAt(i, tc);
      });
      nodes.instanceColor.needsUpdate = true; PU.uWidth.value = 3;
      const gk = ramp(t, A.giant - 0.2, A.giant + 0.3, ease.out);
      ringMat.opacity = gk; ring.scale.setScalar(lerp(2.2, 1, gk) * (1 + 0.04 * Math.sin(t * 5)));
      tapeMat.opacity = ramp(t, A.canada, A.canada + 0.5);
    } else if (sh === 'birch' || sh === 'fir') {
      U.uBase.value = 0.18; U.uTraffic.value = 0.3;
      const FU = fieldWeb.U; FU.uBase.value = 0.4; FU.uTraffic.value = 0.6;
      setWave(FU, 0, t, A.some - 0.15, { v: 0.32, a: 1.1, w: 0.06, trail: 0.4, col: '#C77DFF', life: 99 });
      setWave(FU, 1, t, A.more - 0.25, { v: 0.45, a: 1.8, w: 0.08, trail: 0.6, col: '#D79BFF', life: 99 });
      // the syringe: in, push, out
      const sIn = ramp(t, A.fed - 0.45, A.fed + 0.05, ease.out), sOut = ramp(t, A.traceable_e + 0.15, A.traceable_e + 0.7, ease.in);
      syr.group.position.copy(SYR_TIP).addScaledVector(SYR_AX, -0.09 - 0.25 * (1 - sIn) - 0.3 * sOut);
      syr.set(ramp(t, A.traceable - 0.25, A.traceable_e));
      syr.group.visible = sh === 'birch' || t < A.traceable_e + 0.8;
      gas.U.uAmt.value = ramp(t, A.traceable - 0.2, A.traceable_e + 0.4); gas.U.uTime.value = t;
      birch.U.uTag.value = 1.3 * ramp(t, A.traceable_e - 0.1, A.traceable_e + 0.6); birch.U.uTime.value = t;
      bRootMat.emissiveIntensity = 2.2 * ramp(t, A.traceable_e + 0.2, A.some);
      fRootMat.emissiveIntensity = 1.2 * ramp(t, A.firnext - 0.3, A.firnext + 0.3) + 2.0 * ramp(t, A.shade - 0.6, A.shade + 0.2);
      fir.U.uTag.value = 0.45 * ramp(t, A.firnext - 0.1, A.firnext + 0.6) + 0.8 * ramp(t, A.shade - 0.4, A.shade + 0.3); fir.U.uTime.value = t;
      cloth.position.set(FX.x, FX.y + 0.9 * (1 - ramp(t, A.more - 0.5, A.more + 0.5, ease.out)), FX.z);
      cloth.visible = t > A.more - 0.6;
    } else if (sh === 'wild') {
      U.uBase.value = 0.6; U.uTraffic.value = 0.9;
      U.uDoubt.value = 0.85 * ramp(t, A.argue - 0.3, A.argue + 0.4);
      RU.uRootGlowCol.value.set('#9FF3FF'); RU.uRootGlow.value = 0.15;
    } else if (sh === 'real') {
      U.uBase.value = 0.3;
      myc.userData.mat.userData.U.uTime.value = t;
    }
    if (set === 'macro') {
      hyU.uTime.value = t; rtHyU.uTime.value = t; rt.mantleMat.userData.U.uTime.value = t;
      hair.position.x = 240 * (1 - ramp(t, A.thinner - 0.35, A.thinner + 0.45, ease.out));
      if (sh === 'root') {
        const inA = ramp(t, A.brings - 0.2, A.water), outA = ramp(t, A.pays - 0.1, A.sugar);
        rootP.update(t, inA, outA);
        rt.mantleMat.userData.U.uSugar.value = 1.4 * outA;
        rtHyU.uGlow.value = 0.15 + 0.25 * inA;
      }
    }
    if (set === 'lab') {
      pfir.U.uTime.value = pine.U.uTime.value = t;
      pfir.U.uChew.value = 0.12 + 0.2 * ramp(t, startOf('bugs'), A.pine);
      pfir.U.uNear.value = pine.U.uNear.value = sh === 'bugs' ? 0.05 : 0;
      caters.forEach(({ c, ph }) => c.pose(t * 0.55 + ph, t * 2.6 + ph * 3));
      const PU = potWeb.U; PU.uBase.value = 0.7 * ramp(t, A.joined - 0.3, A.joined + 0.3) + 0.15; PU.uTraffic.value = 0.8; PU.uWidth.value = 1;
      PU.uRevealR.value = sh === 'bugs' ? 999 : 0.03 + 0.4 * ramp(t, A.joined - 0.35, A.joined + 0.6);
      setWave(PU, 0, t, A.switched - 0.45, { v: 0.16, a: 2.2, w: 0.035, trail: 0.5, col: '#FF4A30', life: 3.2 });
      setWave(PU, 1, t, A.warned - 0.3, { v: 0.2, a: 1.5, w: 0.035, trail: 0.2, col: '#FF6A40', life: 1.6 });
      pine.U.uShield.value = 1.2 * ramp(t, A.defenses - 0.3, A.defenses + 0.3) * (1 - 0.6 * ramp(t, A.doubt - 0.3, A.doubt + 1.5)) + 0.6 * Math.exp(-(((t - A.warned - 0.15) / 0.25) ** 2));
    }
    overlays(t, sh, c);
    return true;
  }

  // ================================================================== overlays
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const hideLine = (ln) => setLine(ln, [{ x: 0, y: 0 }], 0);
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { const w = e.offsetWidth; x = Math.max(w / 2 + 36, Math.min(1080 - w / 2 - 36, x)); ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; return x; };
  const el = {
    plate: ov.el('', 'plate'),
    t1: ov.el('THE FOREST’S', 't mid2'), t2: ov.el('SECRET INTERNET', 't mid cyan'),
    food: ov.el('FOOD', 't big amb'), warn: ov.el('WARNINGS', 't mid hot'),
    fthread: ov.el('FUNGAL THREAD', 't lab2'), hairL: ov.el('A HUMAN HAIR', 't lab2'),
    meters: ov.el('0 m', 't xl cyan'), metersL: ov.el('OF FUNGAL THREAD<br>IN ONE SPOONFUL OF SOIL', 't lab2'),
    trade: ov.el('A TRADE', 't mid2'), rootL: ov.el('TREE ROOT', 't lab2'), fungL: ov.el('FUNGUS', 't lab2'),
    water: ov.el('WATER', 't mid water'), nutr: ov.el('NUTRIENTS', 't mid good'), sugar: ov.el('SUGAR', 't big amb'),
    toTree: ov.el('FUNGUS → TREE', 't lab2'), toFung: ov.el('TREE → FUNGUS', 't lab2'),
    upto: ov.el('UP TO', 't lab2'), fifth: ov.el('1/5', 't xl amb'), fifthL: ov.el('OF THE FOOD IT MAKES', 't lab2'),
    dots: ov.el('<i></i><i></i><i></i><i></i><i class="on"></i>', 'dots'),
    one: ov.el('ONE FUNGUS', 't mid2 cyan'), many: ov.el('MANY TREES', 't lab2'),
    www1: ov.el('WOOD WIDE', 't mid cyan'), www2: ov.el('WEB', 't big cyan'),
    bc: ov.el('BRITISH COLUMBIA, CANADA', 't lab2'), plotL: ov.el('30 × 30 m FOREST PLOT', 'chip'),
    giant: ov.el('ONE OLD GIANT', 't lab2'),
    n47: ov.el('0', 't xl amb'), n47l: ov.el('OTHER TREES<br>WIRED TO IT', 't lab2'),
    birchL: ov.el('PAPER BIRCH', 't lab2'), firL: ov.el('DOUGLAS-FIR', 't lab2'),
    tracer: ov.el('TRACEABLE CARBON', 't mid2 tag'), next: ov.el('→ THE FIR NEXT DOOR', 't lab2'),
    shade: ov.el('SHADE', 't mid tag'), shadeL: ov.el('EVEN MORE CARBON', 't lab2'),
    cater: ov.el('CATERPILLARS', 't lab2'), chew: ov.el('CHEWING A YOUNG FIR', 't lab2'),
    lab: ov.el('LAB EXPERIMENT · SEEDLINGS IN POTS', 'chip'),
    pfirL: ov.el('DOUGLAS-FIR', 't lab2'), pineL: ov.el('PINE', 't lab2'),
    warnW: ov.el('WARNING', 't mid hot'), def: ov.el('DEFENSES ON', 't mid good'),
    seen: ov.el('SEEN IN SEEDLINGS', 't mid2'), potsL: ov.el('OFTEN IN POTS', 't chip'),
    debated: ov.el('STILL DEBATED', 't mid amb'), wildL: ov.el('HOW MUCH BIG TREES<br>REALLY SHARE IN THE WILD', 't lab2'),
    real: ov.el('REAL', 't big'), realL: ov.el('FUNGAL THREADS<br>ON THE FOREST FLOOR', 't lab2'),
  };
  const ln = { thread: ov.line(P.ink, 4), hair: ov.line(P.ink, 4), root: ov.line(P.ink, 4), fung: ov.line(P.ink, 4), giant: ov.line(P.accent, 4),
    birch: ov.line(P.ink, 4), fir: ov.line(P.ink, 4), cater: ov.line(P.ink, 4), pfir: ov.line(P.ink, 4), pine: ov.line(P.ink, 4) };
  const leader = (L, e, lx, ly, wp, o, dy = 30) => { const s = toScreen(wp, camera); if (!s.front) { hideLine(L); e.style.opacity = 0; return; } const x = place(e, lx, ly, o); setLine(L, [{ x, y: ly + (s.y > ly ? dy : -dy) }, { x: s.x, y: s.y }], o); };
  if (Q.has('cover')) document.getElementById('overlay').style.display = 'none';
  function overlays(t, sh) {
    for (const L of Object.values(ln)) hideLine(L);
    // the title: frame 0 and the end are the same picture
    const titleOn = Math.max(1 - ramp(t, A.forest1 - 0.6, A.forest1 - 0.25), ramp(t, A.remember - 0.2, A.remember + 0.25));
    const tops = [titleOn, fadeWin(t, A.food1 - 0.15, A.hook_end + 0.1), fadeWin(t, A.spoon, endOf('spoon')), fadeWin(t, A.trade - 0.1, endOf('root')),
      fadeWin(t, startOf('fifth'), endOf('fifth')), fadeWin(t, A.web + 0.2, endOf('grab')), fadeWin(t, A.canada - 0.2, endOf('plot')),
      fadeWin(t, A.traceable - 0.2, endOf('fir')), fadeWin(t, startOf('pot'), A.doubt - 0.15), fadeWin(t, A.seen - 0.2, endOf('wild')), fadeWin(t, A.real - 0.2, endOf('real'))];
    ov.place(el.plate, 0, 0, { anchor: 'tl', opacity: 0.75 * Math.max(...tops) });
    place(el.t1, 540, 330, titleOn); place(el.t2, 540, 430, titleOn);
    // hook
    place(el.food, 540, 400, fadeWin(t, A.food1 - 0.15, A.warnings1 - 0.15), popScale(t, A.food1 - 0.15));
    place(el.warn, 540, 400, fadeWin(t, A.warnings1 - 0.1, A.hook_end + 0.15), popScale(t, A.warnings1 - 0.1));
    // hair
    if (sh === 'hair') {
      const hp = heroPts[Math.round(heroPts.length * 0.42)].clone().add(MO);
      leader(ln.thread, el.fthread, 560, 520, hp, fadeWin(t, A.thr - 0.25, endOf('hair')));
      leader(ln.hair, el.hairL, 540, 1180, V3(-12, -7.5 + 3.5, -2).add(MO).add(V3(hair.position.x * 0, 0, 0)), fadeWin(t, A.hair - 0.35, endOf('hair')));
    } else { el.fthread.style.opacity = 0; el.hairL.style.opacity = 0; }
    // spoon
    const mk = ramp(t, A.hundreds - 0.15, A.meters_e + 0.25, ease.inOut);
    el.meters.textContent = `${Math.round(450 * mk)} m`;
    place(el.meters, 540, 400, fadeWin(t, A.hundreds - 0.2, endOf('spoon'), 0.2), mk >= 1 ? popScale(t, A.meters_e + 0.25) : null);
    place(el.metersL, 540, 545, fadeWin(t, A.hundreds, endOf('spoon'), 0.2));
    // root: the trade
    place(el.trade, 540, 340, fadeWin(t, A.trade - 0.1, A.brings - 0.2));
    if (sh === 'root') {
      const o = fadeWin(t, startOf('root') + 0.2, A.brings - 0.2);
      leader(ln.root, el.rootL, 300, 640, MO.clone().add(RO).add(V3(-17, 20, 6)), o);
      leader(ln.fung, el.fungL, 790, 1180, rt.group.localToWorld(rt.paths[3].pts[Math.floor(rt.paths[3].pts.length * 0.5)].clone()), o);
    } else { el.rootL.style.opacity = 0; el.fungL.style.opacity = 0; }
    place(el.toTree, 540, 300, fadeWin(t, A.brings - 0.1, A.pays - 0.15));
    place(el.water, 540, 400, fadeWin(t, A.water - 0.1, A.pays - 0.15), popScale(t, A.water - 0.1));
    place(el.nutr, 540, 505, fadeWin(t, A.nutrients - 0.1, A.pays - 0.15), popScale(t, A.nutrients - 0.1));
    place(el.toFung, 540, 300, fadeWin(t, A.pays - 0.05, endOf('root')));
    place(el.sugar, 540, 420, fadeWin(t, A.sugar - 0.12, endOf('root')), popScale(t, A.sugar - 0.12));
    // fifth
    const fo = fadeWin(t, startOf('fifth') + 0.05, endOf('fifth'), 0.2);
    place(el.upto, 540, 300, fo); place(el.fifth, 540, 420, fade(t, A.fifth - 0.15, endOf('fifth')), popScale(t, A.fifth - 0.15)); place(el.fifthL, 540, 545, fo);
    place(el.dots, 540, 640, fo);
    el.dots.lastChild.style.transform = `translateY(${(-40 * ramp(t, A.fifth - 0.1, A.fifth + 0.3, ease.out)).toFixed(1)}px) scale(${(1 + 0.25 * ramp(t, A.fifth - 0.1, A.fifth + 0.3, ease.out)).toFixed(3)})`;
    // grab / web
    place(el.one, 540, 340, fadeWin(t, A.web + 0.2, A.linking - 0.1));
    place(el.many, 540, 440, fadeWin(t, A.many - 0.1, A.linking - 0.1));
    place(el.www1, 540, 340, fadeWin(t, A.www - 0.15, endOf('grab') + 0.1), popScale(t, A.www - 0.15));
    place(el.www2, 540, 470, fadeWin(t, A.www + 0.1, endOf('grab') + 0.1), popScale(t, A.www + 0.1));
    // plot
    place(el.bc, 540, 300, fadeWin(t, A.canada - 0.15, A.wired2 - 0.2));
    place(el.plotL, 540, 400, fadeWin(t, A.canada + 0.3, A.wired2 - 0.2));
    if (sh === 'plot') leader(ln.giant, el.giant, 540, 560, V3(GIANT.x, 6, GIANT.z), fadeWin(t, A.giant - 0.1, A.wired2 - 0.1)); else el.giant.style.opacity = 0;
    const n47 = sh === 'plot' && t > A.wired2 - 0.15 ? LINKL.filter((L) => L <= LINKL[LINKL.length - 1] / (A.n47_e + 0.1 - (A.wired2 - 0.15)) * (t - (A.wired2 - 0.15))).length : 0;
    el.n47.textContent = String(n47);
    place(el.n47, 540, 380, fadeWin(t, A.wired2 - 0.15, endOf('plot')), n47 >= 47 ? popScale(t, A.n47_e + 0.1) : null);
    place(el.n47l, 540, 535, fadeWin(t, A.wired2, endOf('plot')));
    // field experiment
    if (sh === 'birch' || sh === 'fir') {
      leader(ln.birch, el.birchL, 300, sh === 'birch' ? 1180 : 1200, BX.clone().add(V3(0, 0.3, 0)), fadeWin(t, A.birch - 0.2, A.some));
      leader(ln.fir, el.firL, 760, 1200, FX.clone().add(V3(0, 0.22, 0)), fadeWin(t, A.firnext - 0.25, A.more - 0.6));
    } else { el.birchL.style.opacity = 0; el.firL.style.opacity = 0; }
    place(el.tracer, 540, 340, fadeWin(t, A.traceable - 0.15, A.more - 0.6), popScale(t, A.traceable - 0.15));
    place(el.next, 540, 440, fadeWin(t, A.firnext - 0.2, A.more - 0.6));
    place(el.shade, 540, 360, fadeWin(t, A.shade - 0.2, endOf('fir')), popScale(t, A.shade - 0.2));
    place(el.shadeL, 540, 480, fadeWin(t, A.more - 0.1, endOf('fir')));
    // the warning experiment
    if (sh === 'bugs') leader(ln.cater, el.cater, 540, 520, LO.clone().add(caters[0].c.group.position).add(V3(-0.012, 0.004, 0)), fadeWin(t, A.cater - 0.2, endOf('bugs')));
    else el.cater.style.opacity = 0;
    place(el.chew, 540, 420, fadeWin(t, A.chewed - 0.15, endOf('bugs')));
    place(el.lab, 540, 300, fadeWin(t, startOf('pot') + 0.1, A.doubt - 0.15));
    if (sh === 'pot') {
      const o = fadeWin(t, A.pine - 0.1, A.switched - 0.3);
      leader(ln.pfir, el.pfirL, 250, 620, LO.clone().add(FP).add(V3(0, 0.2, 0)), o);
      leader(ln.pine, el.pineL, 830, 620, LO.clone().add(PP).add(V3(0, 0.18, 0)), o);
    } else { el.pfirL.style.opacity = 0; el.pineL.style.opacity = 0; }
    place(el.warnW, 540, 430, fadeWin(t, A.switched - 0.3, A.defenses - 0.1), popScale(t, A.switched - 0.3));
    place(el.def, 540, 430, fadeWin(t, A.defenses - 0.1, A.doubt - 0.15), popScale(t, A.defenses - 0.1));
    // doubt
    place(el.seen, 540, 340, fadeWin(t, A.seen - 0.2, A.argue - 0.6));
    place(el.potsL, 540, 450, fadeWin(t, A.pots - 0.15, A.argue - 0.6));
    place(el.debated, 540, 360, fadeWin(t, A.argue - 0.15, endOf('wild')), popScale(t, A.argue - 0.15));
    place(el.wildL, 540, 500, fadeWin(t, A.big - 0.2, endOf('wild')));
    // real
    place(el.real, 540, 380, fadeWin(t, A.real - 0.15, endOf('real'), 0.2), popScale(t, A.real - 0.15));
    place(el.realL, 540, 520, fadeWin(t, A.real, endOf('real'), 0.2));
  }
  const fade = (t, a, b) => fadeWin(t, a, b, 0.2);

  function look(t) {
    const c = cameraFor(t), s = c.shot, nod = Q.has('nodof');
    const dist = (p) => c.pos.distanceTo(p);
    if (s === 'hookA') { const f = dist(BOOT); return { dof: { focus: f, range: 0.5 * f, max: nod ? 0 : 7 }, bloom: 0.2 }; }
    if (s === 'walk') { const u = t - D; const f = lerp(dist(V3(WALK0.x + hiker.hipAt(wClock(t)).x, 0.3, -0.5)), dist(BOOT), ramp(u, -1.6, 0)); return { dof: { focus: f, range: 0.5 * f, max: nod ? 0 : 7 * ramp(u, -2.5, -0.6) }, bloom: 0.2 }; }
    if (s === 'hair') { const f = dist(heroPts[Math.round(heroPts.length * 0.5)].clone().add(MO)); return { dof: { focus: f, range: 0.3 * f, max: nod ? 0 : 12 }, bloom: 0.22 }; }
    if (s === 'root') { const f = dist(c.tgt); return { dof: { focus: f, range: 0.45 * f, max: nod ? 0 : 9 }, bloom: 0.24 }; }
    if (s === 'spoon') { const f = dist(SP); return { dof: { focus: f, range: 0.45 * f, max: nod ? 0 : 9 * (1 - ramp(t, A.hundreds - 0.1, A.hundreds + 0.8)) }, bloom: 0.22 }; }
    if (s === 'birch' || s === 'fir') { const f = dist(s === 'birch' ? BX.clone().add(V3(0, 0.28, 0)) : V3(7.92, 0.05, -0.3)); return { dof: { focus: f, range: 0.6 * f, max: nod ? 0 : 6 }, bloom: 0.22 }; }
    if (s === 'bugs') { const f = dist(c.tgt); return { dof: { focus: f, range: 0.3 * f, max: nod ? 0 : 12 }, bloom: 0.18 }; }
    if (s === 'pot' || s === 'pots') { const f = dist(c.tgt); return { dof: { focus: f, range: 0.7 * f, max: nod ? 0 : 5 }, bloom: 0.2 }; }
    if (s === 'real') { const f = dist(c.tgt); return { dof: { focus: f, range: 0.3 * f, max: nod ? 0 : 12 }, bloom: 0.18 }; }
    return { bloom: 0.2 };
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 600)); } }); return out; };
  window.__three = { scene, renderer, hiker };
  window.dbg = {
    cam: (t) => { const c = cameraFor(t); return { shot: c.shot, pos: c.pos.toArray().map((v) => +v.toFixed(3)), tgt: c.tgt.toArray().map((v) => +v.toFixed(3)) }; },
    w: (t) => wClock(t),
    counts: () => ({ cords: net.cords.length, edges: net.edges.length, nodes: net.nodes.length, tips: allTips.length, crowns: crowns.length, plotLinks: LINKL.length }),
    grab: () => TREES.map((T) => +T.grabG.toFixed(2)),
  };
  return {
    scene, camera, update, look,
    post: Q.has('nopost') ? null : { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.022, vignette: 0.3, exposure: 1.0, bloom: 0.2, bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      // motion blur where things move fast: the boots at the loop seam, the hair sliding in, the thread racing away,
      // the crane over the web, the syringe, the finale
      const K = Math.max(1, Number(Q.get('blur') ?? 3));
      for (const [a, b] of [[-1, A.forest1], [A.thinner - 0.5, A.thinner + 0.6], [A.hundreds - 0.3, endOf('spoon')], [A.linking - 0.2, endOf('grab')],
        [A.fed - 0.5, A.traceable_e + 0.8], [startOf('walk') - 0.05, D + 1]]) if (t > a && t < b) return K;
      return 1;
    },
  };
}

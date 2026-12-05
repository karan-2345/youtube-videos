// scenes/3d/Opera.js -- the Sydney Opera House roof, as one 3D world cut on the words:
//   harbour   Bennelong Point at golden hour (the hook and the end): the roof's shells float above the podium; the
//             same harbour in 1959 (a bare podium, cranes, Utzon's sails as ghosts that cannot stand up), at dusk
//             (the giant glowing sphere the shells are cut from, the orange, the pieces flying home), in 1965 (the
//             casting yard, a segment on the crane, the tiles sweeping over a shell), at dusk in 1966 (Utzon walks
//             down the steps and away), at night in 1973 (opened, lit).
//   desk      1957: Utzon drawing the competition sketch, the "1ST PRIZE" stamp; 1966: the bills and the letter.
//   blueprint the engineers' problem: one free-form sail, its curvature map, its own giant mould; twelve schemes, all
//             crossed out.
// Everything is a pure function of t. The roof's float, the sea, the boats and the camera are continuous across the
// loop: the last shot lifts the shells off the building and flies back into the hook's own camera path.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry } from '/scenes/3d/lib/common.js';
import { buildSky, buildOcean, makeReflection } from '/scenes/3d/lib/ocean.js';
import { buildOpera, PT, R_SPHERE } from '/scenes/3d/lib/opera.js';
import { buildCity, MAP } from '/scenes/3d/lib/city.js';
import { layoutPatches, buildSphere } from '/scenes/3d/lib/sphere.js';
import { buildDesk, buildBlueprint, sailMesh } from '/scenes/3d/lib/studio.js';
import { buildCrane, buildYard } from '/scenes/3d/lib/construct.js';
import { buildPeople, stand, walkPose } from '/scenes/3d/lib/figures.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const Qy = (a) => new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), a);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, W / HH, 0.5, 12000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;                     // shadows: once per frame (update() asks for them)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);                    // continuous over the loop
  const S = Object.fromEntries(CUTS);                               // shot start times

  // ================================================================== looks (sky, sea, sun) per time of day
  const LOOK = {
    gold: { top: '#2B5DA8', mid: '#A4BFDA', low: '#FBCB8E', haze: '#E9C6A2', sun: '#FFC27E', sunDir: V3(-0.55, 0.17, 0.82).normalize(),
      deep: '#0B3A4C', shallow: '#1F7C80', amp: 0.32, cloud: 0.9, fogDist: 2600, fog: [420, 3000], sunI: 5.2, hemi: ['#8FAED6', '#6A5040', 0.55], night: 0 },
    day59: { top: '#4473AA', mid: '#AFC5D8', low: '#E9DECB', haze: '#D9D3C7', sun: '#FFF0D8', sunDir: V3(-0.42, 0.62, 0.66).normalize(),
      deep: '#123E50', shallow: '#2A7C84', amp: 0.42, cloud: 1.15, fogDist: 2400, fog: [350, 2600], sunI: 3.8, hemi: ['#A8BCD4', '#6A5E50', 0.7], night: 0 },
    dusk: { top: '#121E44', mid: '#4A4F80', low: '#EE8A55', haze: '#8C6C80', sun: '#FF8A50', sunDir: V3(-0.62, 0.035, 0.78).normalize(),
      deep: '#061A28', shallow: '#0F3442', amp: 0.28, cloud: 0.85, fogDist: 2400, fog: [380, 2600], sunI: 1.4, hemi: ['#56649A', '#2A2028', 0.55], night: 0.6 },
    day65: { top: '#2A5FA8', mid: '#8FB4D8', low: '#E6DCC6', haze: '#C9D1D8', sun: '#FFEBD0', sunDir: V3(0.80, 0.42, -0.425).normalize(),
      deep: '#0E4458', shallow: '#278A8C', amp: 0.4, cloud: 1.0, fogDist: 2600, fog: [380, 2800], sunI: 4.0, hemi: ['#A6C0DE', '#6E6050', 0.65], night: 0 },
    dusk66: { top: '#262E4C', mid: '#786C86', low: '#E79A72', haze: '#A3868A', sun: '#FFA070', sunDir: V3(-0.6, 0.07, 0.8).normalize(),
      deep: '#0A2230', shallow: '#173E4A', amp: 0.3, cloud: 1.4, fogDist: 2200, fog: [300, 2400], sunI: 2.0, hemi: ['#6A7298', '#3A2C2C', 0.6], night: 0.35 },
    night: { top: '#03060F', mid: '#0A1328', low: '#1C2542', haze: '#141B2E', sun: '#B8C4E8', sunDir: V3(0.35, 0.42, 0.84).normalize(),
      deep: '#03101A', shallow: '#071E28', amp: 0.3, cloud: 0.5, fogDist: 2200, fog: [280, 2200], sunI: 0.45, hemi: ['#2A3A66', '#120E10', 0.4], night: 1, sunSize: 0.45 },
  };
  const envOf = {};
  for (const [k, L] of Object.entries(LOOK)) {
    const s = new THREE.Scene(); const sk = buildSky(L); sk.onBeforeRender = () => {}; s.add(sk);
    envOf[k] = pmrem.fromScene(s, 0.02, 0.1, 10000).texture;
  }

  // ================================================================== sets
  const SETS = { harbour: new THREE.Group(), desk: new THREE.Group(), blue: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  // the interiors sit below the sea, near the origin (shader noise keeps its precision); only one set is visible
  const DESK = V3(0, -1000, 0), BLUE = V3(0, -2000, 0);
  SETS.desk.position.copy(DESK); SETS.blue.position.copy(BLUE);

  // ---------------------------------------------------------------- the harbour
  const sky = buildSky(LOOK.gold); SETS.harbour.add(sky);
  const SU = sky.material.uniforms;
  const city = buildCity(P); SETS.harbour.add(city.group);
  const ocean = buildOcean({ ...LOOK.gold, land: { tex: city.landTex, x0: MAP.x0, z0: MAP.z0, size: MAP.size } });
  ocean.material.uniforms.uShipLen.value = 34; ocean.material.uniforms.uShipBeam.value = 9;
  SETS.harbour.add(ocean);
  const OU = ocean.material.uniforms;
  const refl = makeReflection(renderer, scene, ocean);
  const opera = buildOpera(P); SETS.harbour.add(opera.group);
  const HV = opera.halves, NH = HV.length;
  const sun = new THREE.DirectionalLight(col('#FFC27E'), 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05; SETS.harbour.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(col('#8FAED6'), col('#6A5040'), 0.55); SETS.harbour.add(hemi);
  // the sphere (and the orange) every shell is cut from
  const SC0 = V3(0, 165, 0);
  const GLOW_CAM = V3(330, 30, 330);
  const layout = layoutPatches(HV, GLOW_CAM.clone().sub(SC0).normalize());
  const sph = buildSphere(R_SPHERE, layout);
  sph.mesh.add(sph.fruit);
  SETS.harbour.add(sph.mesh);
  const lantern = new THREE.PointLight(col('#FFB070'), 0, 0, 2); SETS.harbour.add(lantern);
  // a second copy of the sphere's outline for the end: the sphere hidden in one shell, in place
  const ghost = buildSphere(R_SPHERE, layout); SETS.harbour.add(ghost.mesh);
  // the building site: cranes, the casting yard
  const cranes = [buildCrane(92, 56, '#E3A126'), buildCrane(88, 52, '#D8962A'), buildCrane(70, 48, '#E3A126')];
  const CRANE_AT = [V3(2, PT, 44), V3(-54, PT, -50), V3(62, 3, -126)];
  cranes.forEach((c, i) => { c.group.position.copy(CRANE_AT[i]); SETS.harbour.add(c.group); });
  const yard = buildYard(); yard.group.position.y = 3; SETS.harbour.add(yard.group);
  // Utzon's "white sails" of 1959: ghosts of the competition sketch over the bare podium
  const ghostU = { uOn: { value: 0 }, uHeat: { value: 0 }, uLines: { value: 1 }, uRed: { value: 0 }, uCol: { value: col('#FFE6BE') } };
  const ghosts = new THREE.Group();
  [[{ w: 22, zF: 36, H: 56, zT: 58, hB: 12, zB: 8, bulge: 6, twist: 0.4, seed: 11 }, -28, 0],
   [{ w: 25, zF: 12, H: 50, zT: 38, hB: 14, zB: -16, bulge: 7, twist: 0.5, seed: 12 }, -28, 0],
   [{ w: 23, zF: -12, H: 44, zT: 10, hB: 13, zB: -40, bulge: 6, twist: 0.6, seed: 13 }, -28, 0],
   [{ w: 18, zF: 30, H: 46, zT: 50, hB: 11, zB: 4, bulge: 6, twist: 0.3, seed: 14 }, 28, -4],
   [{ w: 21, zF: 9, H: 42, zT: 32, hB: 12, zB: -15, bulge: 6, twist: 0.4, seed: 15 }, 28, -4],
   [{ w: 20, zF: -12, H: 36, zT: 8, hB: 11, zB: -34, bulge: 6, twist: 0.5, seed: 16 }, 28, -4]].forEach(([spec, x, z], i) => {
    const m = sailMesh(spec, ghostU); m.position.set(x, PT, z); m.userData.k = i; ghosts.add(m);
  });
  SETS.harbour.add(ghosts);

  // ---------------------------------------------------------------- people (Utzon)
  const ppl = buildPeople(1, 3);
  scene.add(ppl.group);
  const UTZ57 = { coat: '#ECE9E1', trousers: '#4A4B50', boot: '#1A1512', skin: '#E6BE9A', hair: '#9C7642', hat: 'none', hatC: '#222', collar: '#F6F3EC', tails: false };
  const UTZ66 = { coat: '#2C3139', trousers: '#33353A', boot: '#151110', skin: '#E2B896', hair: '#9C7642', hat: 'none', hatC: '#222', collar: '#EDE9E0', tails: false };

  // ---------------------------------------------------------------- the desk (1957) and the office (1966)
  const desk = await buildDesk(P, { drawFrom: 14.0, drawTo: 20.2 });
  SETS.desk.add(desk.group);
  desk.spot.intensity *= 0.3;
  // ---------------------------------------------------------------- the blueprint world
  const bp = buildBlueprint(P); SETS.blue.add(bp.group);
  const blueBg = col('#04112A');

  // ================================================================== the shells: home, floating, on the sphere
  const rf = mulberry(31);
  const FL = HV.map((h) => ({ lift: (h.spec.hall === 'rest' ? 12 : 20) + 14 * rf(), ph: rf() * 6.283, fr: 0.16 + 0.08 * rf(),
    rx: (rf() - 0.5) * 0.09, rz: (rf() - 0.5) * 0.09, d: rf() }));
  const homeCen = HV.map((h) => h.centroid.clone().multiplyScalar(R_SPHERE).applyQuaternion(h.home.quat).add(h.home.pos));
  // the flight home: the biggest shells first, staggered
  const order = HV.map((h, i) => i).sort((a, b) => HV[b].size - HV[a].size);
  const flyAt = new Array(NH); order.forEach((i, k) => { flyAt[i] = 41.55 + k * 0.155; });
  const sphereSpin = (t) => 0.035 * (Math.min(Math.max(t, 33.5), 41.5) - 36.3);
  const SC = (t) => {                                      // the sphere rises out of the podium like a moon
    const k = ramp(t, 33.6, 35.4, ease.out);
    return V3(0, lerp(70, SC0.y, k), 0);
  };
  const Qs = (t) => Qy(sphereSpin(t));
  const cutOut = (i, t) => ramp(t, 36.55 + 0.06 * (order.indexOf(i) % 10), 38.3 + 0.05 * (order.indexOf(i) % 8), ease.inOut);
  const tmpQ = new THREE.Quaternion();
  function pose(h, i, pos, quat) { h.group.position.copy(pos); h.group.quaternion.copy(quat); }
  /** home pose turned by a small world rotation r about the shell's own centroid, then moved by off */
  function poseAbout(h, i, r, off) {
    const q = r.clone().multiply(h.home.quat);
    const c = homeCen[i].clone().add(off);
    const p = c.clone().sub(h.centroid.clone().multiplyScalar(R_SPHERE).applyQuaternion(q));
    pose(h, i, p, q);
  }
  function onSphere(i, t, extra = 0) {
    const l = layout[i], qs = Qs(t);
    const dir = l.dir.clone().applyQuaternion(qs);
    const q = qs.clone().multiply(l.q);
    const off = 24 * cutOut(i, t) + extra;
    return { pos: SC(t).add(dir.multiplyScalar(off)), quat: q };
  }
  function floatPose(i, t, k, shudder = 0) {
    const f = FL[i], ta = tau(t);
    const bob = 1.4 * Math.sin(ta * f.fr * 6.283 + f.ph);
    const r = new THREE.Quaternion().setFromEuler(new THREE.Euler(f.rx * k + 0.012 * Math.sin(ta * 0.7 + f.ph) * k, 0, f.rz * k));
    const sh = shudder * Math.sin(ta * 47 + f.ph * 3) * 0.6;
    poseAbout(HV[i], i, r, V3(sh, (f.lift + bob) * k, sh * 0.6));
  }

  // ================================================================== cameras
  // the hook: three moves; A is linear in tau, so the end can fly into it from tau < 0
  // an orbit (the same way round as the finale's) with a push-in: parallax on the floating roof from frame 0
  const HA = { a0: 0.70, a1: 0.44, r0: 362, r1: 300, y0: 66, y1: 56, t0: V3(-30, 44, 28), t1: V3(-24, 47, 22), fov: 34 };
  const hookA = (ta) => {
    const u = ta / A.but1, a = lerp(HA.a0, HA.a1, u), r = lerp(HA.r0, HA.r1, u);
    return { pos: V3(Math.cos(a) * r, lerp(HA.y0, HA.y1, u), Math.sin(a) * r), tgt: HA.t0.clone().lerp(HA.t1, u), fov: HA.fov };
  };
  const deskW = (x, y, z) => V3(x, y, z).add(DESK);
  const offW = (x, y, z) => V3(x + 6, y, z).add(DESK);
  const blueW = (x, y, z) => V3(x, y, z).add(BLUE);
  const shake = (t) => {
    let s = 0;
    for (const [t0, a] of [[A.fourteen, 1.0], [A.hundred_e, 0.5], [A.cut, 0.6], [A.stopped, 0.35], [A.quitW, 0.4]]) {
      if (t < t0) continue;
      s += a * Math.exp(-(t - t0) * 7) * Math.sin((t - t0) * 55);
    }
    return s;
  };
  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0));
    const L = (a, b, k = u, fn = ease.inOut) => a.clone().lerp(b, fn(k));
    switch (name) {
      case 'hookA': return hookA(tau(t));
      case 'hookB': return { pos: L(V3(-330, 16, 196), V3(-296, 18, 172), u, ease.linear), tgt: L(V3(-6, 46, 6), V3(-4, 49, 2), u, ease.linear), fov: 34 };
      case 'hookC': return { pos: L(V3(300, 170, 380), V3(470, 330, 600), u, ease.out), tgt: L(V3(-60, 20, -60), V3(-200, 0, -220), u, ease.out), fov: 40 };
      case 'desk': return { pos: L(deskW(2.7, 1.86, 1.75), deskW(2.3, 1.80, 1.46)), tgt: L(deskW(-0.1, 1.40, 0.12), deskW(-0.1, 1.62, 0.08)), fov: 36 };
      case 'paper': {
        desk.paper.updateMatrixWorld(true);
        const c = desk.paperToWorld(-0.02, 0.0);
        const n = V3(0, 0, 1).transformDirection(desk.paper.matrixWorld);
        const up = V3(0, 1, 0).transformDirection(desk.paper.matrixWorld);
        const d = lerp(2.7, 2.35, ease.inOut(u));
        return { pos: c.clone().addScaledVector(n, d).addScaledVector(up, -0.12), tgt: c.clone().addScaledVector(up, 0.0), fov: 34, up };
      }
      case 'site': return { pos: L(V3(225, 62, 205), V3(196, 56, 176)), tgt: L(V3(0, 26, 0), V3(0, 30, 0)), fov: 38 };
      case 'curves': {
        const a = lerp(0.55, 1.15, ease.inOut(u)), r = lerp(150, 132, ease.inOut(u));
        return { pos: blueW(Math.sin(a) * r, lerp(34, 44, u), Math.cos(a) * r), tgt: blueW(0, 24, -3), fov: 40 };
      }
      case 'twelve': {
        const a = 1.15, r = 132;
        const p0 = blueW(Math.sin(a) * r, 44, Math.cos(a) * r), p1 = blueW(40, 600, 520);
        const k = ramp(t, s0, s0 + 1.5, ease.inOut);
        return { pos: p0.lerp(p1, k).add(V3(0, 20 * ramp(t, s0 + 1.5, s1, ease.linear), 0)), tgt: blueW(0, 24, -3).lerp(blueW(0, 0, -20), k), fov: 40 };
      }
      case 'glow': return { pos: L(GLOW_CAM, V3(292, 42, 288)), tgt: L(V3(0, 112, 0), V3(0, 140, 0)), fov: 40 };
      case 'orange': return { pos: L(V3(292, 150, 300), V3(268, 156, 276)), tgt: V3(0, 160, 0), fov: 36 };
      case 'assemble': {
        const k = ramp(t, s0, s0 + 3.6, ease.inOut);
        return { pos: V3(268, 156, 276).lerp(V3(250, 52, 282), k).add(V3(0, 0, 0)), tgt: V3(0, 160, 0).lerp(V3(-8, 36, 6), k), fov: lerp(36, 34, k) };
      }
      case 'yard': return { pos: L(V3(96, 30, -218), V3(86, 36, -206)), tgt: L(V3(-8, 14, -112), V3(-6, 28, -98)), fov: 40 };
      case 'tiling': return { pos: L(V3(236, 62, 112), V3(212, 57, 98)), tgt: L(V3(-8, 34, 0), V3(-8, 36, 0)), fov: 36 };
      case 'bills': return { pos: L(offW(0.95, 1.55, 0.95), offW(0.7, 1.42, 0.72)), tgt: L(offW(-0.18, 0.82, 0.0), offW(-0.2, 0.84, 0.02)), fov: 38 };
      case 'stop': {
        desk.letter.updateMatrixWorld(true);
        const c = desk.letter.localToWorld(V3(0, 0, 0));
        return { pos: c.clone().add(V3(0.05, lerp(0.62, 0.48, ease.inOut(u)), 0.24)), tgt: c.clone().add(V3(0, 0, -0.01)), fov: 36 };
      }
      case 'leave': return { pos: L(V3(-2.6, 9.3, -95.2), V3(-2.8, 9.1, -96.0)), tgt: L(V3(-9.2, 17.5, -80), V3(-9.2, 18.2, -80)), fov: 42 };
      case 'opened': return { pos: L(V3(70, 24, 392), V3(58, 22, 356)), tgt: L(V3(-4, 32, 0), V3(-4, 34, 0)), fov: 36 };
      case 'finale': {
        // a slow golden orbit, then into the hook's path (tau < 0) for the loop
        const ang = lerp(2.15, 0.62, ease.inOut(ramp(t, s0, D - 0.4, ease.linear)));
        const r = lerp(340, 362, u);
        const orb = { pos: V3(Math.cos(ang) * r, lerp(30, 36, u), Math.sin(ang) * r), tgt: V3(lerp(-10, -30, u), lerp(40, 48, u), lerp(20, 30, u)) };
        const hk = hookA(tau(t));
        const k = ramp(t, A.someone - 0.2, D - 0.45, ease.inOut);
        return { pos: orb.pos.lerp(hk.pos, k), tgt: orb.tgt.lerp(hk.tgt, k), fov: lerp(36, HA.fov, k) };
      }
    }
    return { pos: V3(0, 100, 300), tgt: V3(0, 0, 0), fov: 40 };
  }
  const tileIdx = HV.findIndex((h) => h.shell === 'A2' && !h.mirror);
  const tileHalf = HV[tileIdx];
  const setOf = (s) => (s === 'desk' || s === 'paper' || s === 'bills' || s === 'stop' ? 'desk' : s === 'curves' || s === 'twelve' ? 'blue' : 'harbour');
  const lookOf = { hookA: 'gold', hookB: 'gold', hookC: 'gold', site: 'day59', glow: 'dusk', orange: 'dusk', assemble: 'dusk',
    yard: 'day65', tiling: 'day65', leave: 'dusk66', opened: 'night', finale: 'gold' };

  // ================================================================== overlays
  const css = document.createElement('style');
  css.textContent = `
    .gold { color: #FFC46A; }
    .pill { display: flex; align-items: center; gap: 22px; padding: 18px 44px 18px 28px; border-radius: 80px; white-space: nowrap;
      background: rgba(8, 12, 18, 0.7); border: 4px solid rgba(255, 255, 255, 0.24); font-weight: 800; font-size: 58px; letter-spacing: 0.02em;
      color: #F7F3EC; box-shadow: 0 10px 30px rgba(0, 0, 0, 0.45); font-family: 'Inter', sans-serif; }
    .pill svg { width: 76px; height: 76px; flex: none; }
    .tag { font-family: 'Inter', sans-serif; font-weight: 800; font-size: 28px; letter-spacing: 0.14em; padding: 8px 16px; white-space: nowrap;
      border: 2px solid rgba(255, 255, 255, 0.55); border-radius: 8px; color: rgba(255, 255, 255, 0.88); background: rgba(0, 0, 0, 0.32); }
    .t.title2 { font-size: 80px; line-height: 1.05; letter-spacing: -0.01em; }
  `;
  document.head.appendChild(css);
  if (Q.has('cover')) { ov.root.style.display = 'none'; if (ov.svg) ov.svg.style.display = 'none'; }   // the cover tool draws its own title
  const ICON = {
    heart: '<svg viewBox="0 0 24 24"><path fill="#FF4D5E" d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.6 4.5c2.1 0 3.6 1.2 4.4 2.6.8-1.4 2.3-2.6 4.4-2.6 3.6 0 5.7 3.9 4.2 7.3C19.5 16.4 12 21 12 21z"/></svg>',
    bubble: '<svg viewBox="0 0 24 24"><path fill="#FFC46A" d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><circle cx="8" cy="11" r="1.4" fill="#1A1208"/><circle cx="12" cy="11" r="1.4" fill="#1A1208"/><circle cx="16" cy="11" r="1.4" fill="#1A1208"/></svg>',
    plane: '<svg viewBox="0 0 24 24"><path fill="#7FE0FF" d="M2.5 11.2 21 3.5l-4.6 17-5.2-6.1-4.9 3.3 1.4-5.6z"/><path fill="#3FA9D0" d="M11.2 14.4 21 3.5 8.7 12.6z"/></svg>',
  };
  const el = {
    scrim: ov.el('', ''),
    title1: ov.el('THE ROOF', 't title'),
    title2: ov.el('NOBODY COULD BUILD', 't title2 gold'),
    plan: ov.el('THE PLAN', 't label'),
    real: ov.el('REALITY', 't label red'),
    yrs4: ov.el('4 YEARS', 't big'),
    yrs14: ov.el('14 YEARS', 't big red'),
    cost: ov.el('$7 MILLION', 't mid'),
    roofL: ov.el('THE ROOF', 't small'),
    roofQ: ov.el('NO ONE KNEW HOW', 't small red'),
    y1957: ov.el('1957', 't big'),
    utzon: ov.el('JØRN UTZON', 't mid'),
    utzonL: ov.el('ARCHITECT · AGE 38 · DENMARK', 't label'),
    won: ov.el('WON THE CONTEST', 't small gold'),
    y1959: ov.el('1959', 't big'),
    start: ov.el('BUILDING STARTS', 't small'),
    noPlan: ov.el('ROOF: NO PLAN YET', 't small red'),
    every: ov.el('EVERY CURVE DIFFERENT', 't small'),
    mould: ov.el('EACH SAIL = ITS OWN GIANT MOULD', 't label'),
    count: ov.el('1', 't big'),
    countL: ov.el('SHAPES TRIED', 't label'),
    failed: ov.el('ALL FAILED', 't mid red'),
    one: ov.el('ONE SPHERE', 't mid gold'),
    across: ov.el('150 m ACROSS', 't label'),
    illus: ov.el('ILLUSTRATION', 'tag'),
    peel: ov.el('LIKE ORANGE PEEL', 't small gold'),
    same: ov.el('THE SAME CURVE', 't mid'),
    sameL: ov.el('EVERY SHELL, EVERY RIB', 't label'),
    repeat: ov.el('REPEATING PIECES', 't small gold'),
    cast: ov.el('CAST ON THE GROUND', 't small'),
    lifted: ov.el('LIFTED INTO PLACE', 't small'),
    tiles: ov.el('0', 't big'),
    tilesL: ov.el('TILES', 't label'),
    year: ov.el('1959', 't big'),
    bills: ov.el('THE BILLS KEEP GROWING', 't label'),
    gov: ov.el('NEW GOVERNMENT', 't small'),
    quit: ov.el('UTZON QUITS', 't mid red'),
    left: ov.el('LEFT AUSTRALIA · 1966', 't label'),
    opened: ov.el('OPENED 1973', 't mid'),
    never: ov.el('UTZON NEVER SAW IT', 't small red'),
    neverL: ov.el('HE DIED IN 2008, NEVER HAVING COME BACK', 't label'),
    worth: ov.el('WORTH IT?', 't title gold'),
    worthL: ov.el('14 YEARS · $102 MILLION', 't label'),
    like: ov.el(`${ICON.heart}<span>LIKE</span>`, 'pill'),
    comment: ov.el(`${ICON.bubble}<span>YES OR NO?</span>`, 'pill'),
    send: ov.el(`${ICON.plane}<span>SEND TO A FRIEND</span>`, 'pill'),
  };
  el.real.style.color = P.accent;
  Object.assign(el.scrim.style, { width: '1080px', height: '820px', background: 'linear-gradient(rgba(4,6,10,0.58), rgba(4,6,10,0.34) 55%, rgba(4,6,10,0))' });
  el.scrim.parentNode.insertBefore(el.scrim, el.scrim.parentNode.firstChild);
  const leader = ov.line(P.ink, 4);
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const fadeIn = (t, a, b = a + 0.25) => ramp(t, a, b, ease.out);
  const win = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const pop = (t, a, amt = 0.25) => (t > a ? 1 + amt * Math.exp(-(t - a) * 9) * Math.cos((t - a) * 14) : 1);
  const place = (e, x, y, o, sc = 1, anchor = 'c') => { ov.place(e, x, y, { anchor, opacity: o }); if (o > 0 && sc !== 1) e.style.transform += ` scale(${sc.toFixed(3)})`; };
  const fmt = (n) => Math.round(n).toLocaleString('en-US');

  function overlays(t, shot) {
    for (const e of Object.values(el)) e.style.opacity = 0;
    setLine(leader, [{ x: 0, y: 0 }], 0);
    let scrim = 0;
    const ta = tau(t);
    // ---- the hook (and its return at the end)
    const titleO = t < D * 0.5 ? 1 - ramp(t, 2.45, 2.7, ease.inOut) : ramp(t, D - 0.62, D - 0.2, ease.inOut);
    if (titleO > 0) { place(el.title1, 540, 330, titleO); place(el.title2, 540, 452, titleO); scrim = Math.max(scrim, titleO); }
    if (t < S.desk) {
      const hookEnd = 1 - ramp(t, A.earth - 0.1, A.earth + 0.2, ease.inOut);
      const sx = shake(t) * 10;
      if (t > A.four - 0.15) {
        scrim = Math.max(scrim, hookEnd);
        place(el.plan, 540, 290, fadeIn(t, A.four - 0.15) * (1 - ramp(t, A.but1 - 0.05, A.but1 + 0.1)));
        place(el.real, 540, 290, fadeIn(t, A.but1, A.but1 + 0.15) * hookEnd, pop(t, A.but1, 0.2));
        place(el.yrs4, 540 + sx, 420, fadeIn(t, A.four - 0.12, A.four + 0.1) * (1 - ramp(t, A.fourteen - 0.06, A.fourteen)), pop(t, A.four - 0.1, 0.3));
        place(el.yrs14, 540 + sx, 420, ramp(t, A.fourteen - 0.04, A.fourteen + 0.04, ease.linear) * hookEnd, pop(t, A.fourteen - 0.04, 0.45));
        // the cost rolls from $7 million to $102 million on "over a hundred million"
        const k = ramp(t, A.hundred - 0.5, A.hundred_e, ease.inOut);
        const v = Math.round(lerp(7, 102, k));
        el.cost.textContent = `$${v} MILLION`;
        el.cost.style.color = k > 0.02 ? P.accent : P.ink;
        place(el.cost, 540 + sx * 0.6, 578, fadeIn(t, A.seven - 0.12, A.seven + 0.1) * hookEnd, k > 0.99 ? pop(t, A.hundred_e, 0.3) : 1 + 0.06 * Math.sin(k * 40) * (k > 0 && k < 1 ? 1 : 0));
      }
      // "the roof": a leader from the label to the floating shells
      const rO = win(t, A.earth, S.desk + 0.1, 0.25);
      if (rO > 0) {
        scrim = Math.max(scrim, rO * 0.8);
        const c = toScreen(V3(-10, 66, 6), camera);
        place(el.roofL, 540, 330, rO, pop(t, A.earth, 0.15));
        place(el.roofQ, 540, 414, fadeIn(t, A.knew1 - 0.05) * rO, pop(t, A.knew1 - 0.05, 0.15));
        if (c.front) setLine(leader, [{ x: 540, y: 466 }, { x: lerp(540, c.x, 0.5), y: lerp(466, c.y, 0.5) - 30 }, { x: c.x, y: c.y - 10 }], rO * fadeIn(t, A.knew1));
      }
    }
    // ---- 1957
    if (shot === 'desk') {
      scrim = 1;
      place(el.y1957, 540, 360, fadeIn(t, A.y1957 - 0.1), pop(t, A.y1957 - 0.1));
      place(el.utzonL, 540, 500, fadeIn(t, A.young - 0.1));
      place(el.utzon, 540, 600, fadeIn(t, A.jorn - 0.1), pop(t, A.jorn - 0.1, 0.18));
    }
    if (shot === 'paper') { scrim = 0.8; place(el.won, 540, 330, win(t, A.won - 0.05, A.sails + 0.6), pop(t, A.won - 0.05)); }
    // ---- 1959
    if (shot === 'site') {
      scrim = 1;
      place(el.y1959, 540, 340, fadeIn(t, S.site - 0.1), pop(t, S.site - 0.1));
      place(el.start, 540, 480, fadeIn(t, A.started - 0.1));
      place(el.noPlan, 540, 580, fadeIn(t, A.before - 0.1), pop(t, A.before - 0.1, 0.2));
    }
    // ---- the engineers
    if (shot === 'curves') {
      scrim = 0.9;
      place(el.every, 540, 330, fadeIn(t, A.every1 - 0.1), pop(t, A.every1 - 0.1, 0.15));
      place(el.mould, 540, 430, fadeIn(t, A.each - 0.1));
    }
    if (shot === 'twelve') {
      scrim = 0.9;
      const n = Math.max(1, Math.min(12, Math.floor((t - schemeAt(0)) / (schemeAt(1) - schemeAt(0))) + 1));
      el.count.textContent = String(n);
      const cO = fadeIn(t, schemeAt(0) - 0.05);
      place(el.count, 540, 330, cO, pop(t, schemeAt(n - 1), 0.12));
      place(el.countL, 540, 440, cO);
      place(el.failed, 540, 560, fadeIn(t, A.failed - 0.1), pop(t, A.failed - 0.1, 0.3));
    }
    // ---- the sphere
    if (shot === 'glow') {
      scrim = 0.85;
      place(el.one, 540, 330, fadeIn(t, A.one1 - 0.08), pop(t, A.one1 - 0.08, 0.2));
      place(el.across, 540, 430, fadeIn(t, A.sphereW - 0.1));
      place(el.illus, 1040, 700, fadeIn(t, S.glow + 0.3), 1, 'r');
    }
    if (shot === 'orange') {
      scrim = 0.8;
      place(el.peel, 540, 330, fadeIn(t, A.peel - 0.15), pop(t, A.peel - 0.15, 0.2));
      place(el.illus, 1040, 700, 1, 1, 'r');
    }
    if (shot === 'assemble') {
      scrim = 0.85;
      place(el.same, 540, 330, win(t, A.share - 0.1, A.repeating - 0.1), pop(t, A.share - 0.1, 0.15));
      place(el.sameL, 540, 430, win(t, A.curve2 - 0.1, A.repeating - 0.1));
      place(el.repeat, 540, 330, fadeIn(t, A.repeating - 0.05), pop(t, A.repeating - 0.05, 0.18));
    }
    if (shot === 'yard') {
      scrim = 0.8;
      place(el.cast, 540, 330, win(t, A.cast - 0.1, A.lifted - 0.05), pop(t, A.cast - 0.1, 0.15));
      place(el.lifted, 540, 330, fadeIn(t, A.lifted - 0.05), pop(t, A.lifted - 0.05, 0.15));
    }
    if (shot === 'tiling') {
      scrim = 0.85;
      const k = ramp(t, A.covered - 0.05, A.tiles + 0.15, ease.out);
      el.tiles.textContent = fmt(k * 1056006);
      place(el.tiles, 540, 340, fadeIn(t, A.covered - 0.1), k > 0.999 ? pop(t, A.tiles + 0.15, 0.15) : 1);
      place(el.tilesL, 540, 452, fadeIn(t, A.covered - 0.1));
    }
    // ---- 1966
    if (shot === 'bills') {
      scrim = 0.9;
      const ys = [1959, 1960, 1961, 1962, 1963, 1964, 1965, 1966];
      const k = Math.min(7, Math.max(0, Math.floor(ramp(t, A.bills - 0.1, A.y1966, ease.linear) * 7.999)));
      el.year.textContent = String(ys[k]);
      el.year.style.color = k === 7 ? P.accent : P.ink;
      place(el.year, 540, 350, fadeIn(t, A.bills - 0.2), k === 7 ? pop(t, A.y1966, 0.25) : 1);
      place(el.bills, 540, 470, fadeIn(t, A.bills - 0.1));
    }
    if (shot === 'stop') { scrim = 0.85; place(el.gov, 540, 330, fadeIn(t, A.government - 0.1), pop(t, A.government - 0.1, 0.15)); }
    if (shot === 'leave') {
      scrim = 0.9;
      place(el.quit, 540, 340, fadeIn(t, A.quitW - 0.08), pop(t, A.quitW - 0.08, 0.3));
      place(el.left, 540, 450, fadeIn(t, A.left - 0.1));
    }
    if (shot === 'opened') {
      scrim = 0.9;
      place(el.opened, 540, 340, fadeIn(t, S.opened + 0.05), pop(t, S.opened + 0.05, 0.15));
      place(el.never, 540, 460, fadeIn(t, A.never1 + 0.1), pop(t, A.never1 + 0.1, 0.15));
      place(el.neverL, 540, 540, fadeIn(t, A.finished - 0.1));
    }
    // ---- the question, the comment, the share
    if (shot === 'finale') {
      const fo = 1 - ramp(t, A.someone + 0.2, A.someone + 0.6, ease.inOut);
      scrim = Math.max(scrim, fo);
      place(el.worth, 540, 330, fadeIn(t, A.worth - 0.12) * fo, pop(t, A.worth - 0.12, 0.2));
      place(el.worthL, 540, 440, fadeIn(t, A.fourteen2 - 0.1) * fo);
      const pills = [[el.like, A.tell - 0.15], [el.comment, A.comments - 0.2], [el.send, A.send - 0.1]];
      pills.forEach(([e, a], k) => {
        const on = fadeIn(t, a, a + 0.2) * fo;
        const hl = Math.exp(-Math.max(0, t - a) * 3) * (t > a ? 1 : 0);
        e.style.borderColor = `rgba(255, 196, 106, ${(0.24 + 0.76 * hl).toFixed(3)})`;
        place(e, 540, 580 + k * 132, on, pop(t, a, 0.22));
      });
    }
    el.scrim.style.opacity = scrim.toFixed(3);
    el.scrim.style.transform = 'translate(0px, 0px)';
  }

  // ================================================================== state of the world at t
  let lookName = null;
  function applyLook(k) {
    const L = LOOK[k];
    if (lookName === k) return;
    lookName = k;
    for (const U of [OU, SU]) {
      U.uTop.value.set(L.top); U.uMid.value.set(L.mid); U.uLow.value.set(L.low); U.uHaze.value.set(L.haze); U.uSunCol.value.set(L.sun);
      U.uSunDir.value.copy(L.sunDir); U.uCloud.value = L.cloud; U.uSunSize.value = L.sunSize ?? 1;
    }
    OU.uDeep.value.set(L.deep); OU.uShallow.value.set(L.shallow); OU.uAmp.value = L.amp; OU.uFogCol.value.set(L.haze); OU.uFogDist.value = L.fogDist;
    sun.color.set(L.sun); sun.intensity = L.sunI;
    hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
    harbourFog.color.set(L.haze); harbourFog.near = L.fog[0]; harbourFog.far = L.fog[1];
    city.setNight(L.night); opera.setNight(k === 'night' ? 1 : k === 'dusk' ? 0.25 : 0);
    sph.U.uSunDir.value.copy(L.sunDir); sph.U.uSunCol.value.set(L.sun);
    envNow = envOf[k];
  }
  const harbourFog = new THREE.Fog(col('#E9C6A2'), 420, 3000);
  const deskBg = col('#0B0806');
  let envNow = envOf.gold;
  function aimSun(focus, ext) {
    const L = LOOK[lookName];
    Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: ext * 8 + 400 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(L.sunDir, ext * 4 + 200);
  }
  const schemeAt = (i) => 29.3 + i * 0.105;                   // the twelve schemes pop in, landing on "twelve shapes"
  const crossAt = (i) => 31.0 + i * 0.165;                    // and are crossed out one by one up to "failed"
  let needRefl = true;                                        // the water's mirror: once per frame, on its first sub-frame

  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    const setName = setOf(shot);
    if (!opt.sub || needRefl) renderer.shadowMap.needsUpdate = true;
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    ppl.begin();
    if (setName === 'harbour') updateHarbour(t, shot);
    else { scene.fog = null; }
    if (setName === 'desk') updateDesk(t, shot);
    if (setName === 'blue') updateBlue(t, shot);
    ppl.commit();
    scene.updateMatrixWorld(true);

    const cam = Q.has('cover') ? { pos: V3(Math.cos(0.62) * 470, 84, Math.sin(0.62) * 470), tgt: V3(-12, 44, 10), fov: 34 } : cameraFor(shot, t);   // the cover: the whole floating roof
    const sh = shot.startsWith('hook') || shot === 'leave' || shot === 'stop' || shot === 'glow' ? shake(t) : 0;
    camera.position.copy(cam.pos).add(V3(sh * 0.7, sh * 0.45, -sh * 0.4).multiplyScalar(setName === 'harbour' ? 1 : 0.01));
    camera.fov = cam.fov;
    camera.near = setName === 'harbour' ? (shot === 'leave' ? 0.1 : 0.5) : setName === 'desk' ? 0.02 : 1;
    camera.far = setName === 'harbour' ? 12000 : setName === 'desk' ? 60 : 4000;
    camera.up.copy(cam.up || V3(0, 1, 0));
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tgt);
    camera.updateMatrixWorld();
    if (setName === 'harbour') {
      // the water's mirror: once per frame (the sub-frames of the motion blur reuse it)
      if (opt.sub && needRefl) { refl.render(camera, Q.has('norefl') ? 0 : 1); needRefl = false; }
    }
    if (opt.sub) return;
    needRefl = true;
    overlays(t, shot);
  }

  // ---------------------------------------------------------------- the harbour
  function updateHarbour(t, shot) {
    applyLook(lookOf[shot]);
    scene.fog = harbourFog; scene.background = null; scene.environment = envNow; scene.environmentIntensity = 1;
    const ta = tau(t);
    OU.uT.value = ta; SU.uTime.value = ta; opera.shared.uTime.value = t; sph.U.uTime.value = t; ghost.U.uTime.value = t;
    // boats: the ferry crosses in front of the point; yachts drift (all in tau: continuous over the loop)
    const fx = 150 - 5.2 * ta, fz = 236 + 1.4 * ta;
    city.ferry.position.set(fx, 0, fz); city.ferry.rotation.y = Math.atan2(-5.2, 1.4);
    OU.uShip.value.set(fx, fz, Math.PI / 2 - city.ferry.rotation.y, 5.4);
    for (const y of city.yachts) { y.g.position.set(y.x + Math.sin(y.h) * y.v * ta, 0, y.z + Math.cos(y.h) * y.v * ta); y.g.rotation.y = y.h; }

    // ---- which era: the podium, the glass, the cores, the cranes, the yard
    const era = { hookA: 'now', hookB: 'now', hookC: 'now', site: '59', glow: 'sphere', orange: 'sphere', assemble: 'sphere', yard: '65', tiling: '65', leave: '66', opened: 'now', finale: 'now' }[shot];
    opera.podium.graniteU.uRaw.value = era === '59' ? 1 : era === '65' ? 0.35 : 0;
    const craneOn = era === '59' || era === '65' || era === '66';
    cranes.forEach((c, i) => { c.group.visible = craneOn && !(era === '59' && i === 2) && !(shot === 'tiling' && i !== 0); });
    yard.group.visible = era === '65';
    ghosts.visible = shot === 'site';
    sph.mesh.visible = era === 'sphere';
    ghost.mesh.visible = shot === 'finale' && t > A.someone;
    lantern.visible = era === 'sphere';
    city.ferry.visible = true;

    // floating (hook) / sunk (finale end) state of the roof
    let floatK = 0, shudder = 0;
    if (shot.startsWith('hook')) { floatK = 1; shudder = ramp(t, A.nobody - 0.1, A.nobody + 0.3) * (1 - ramp(t, A.roof1 + 0.2, A.roof1 + 0.6)); }
    if (shot === 'finale') floatK = ramp(t, A.sphereEnd - 0.05, D - 0.05, ease.inOut);
    const glassOn = era === 'now' ? 1 : 0;
    opera.glassU.uOn.value = glassOn; opera.glass.visible = glassOn > 0.002;
    const coreK = era === 'now' ? 1 : era === 'sphere' ? ramp(t, 43.2, 45.4) : 0;
    for (const c of opera.cores) { c.scale.y = Math.max(0.001, coreK); c.visible = coreK > 0.002; }

    // ---- the shells
    for (let i = 0; i < NH; i++) {
      const h = HV[i], U = h.U;
      h.group.visible = true;
      U.uBuild.value = 1; U.uTile.value = 1; U.uGlow.value = 0; U.uFade.value = 0; U.uSeg.value = 0;
      U.uGlowCol.value.set('#FFB46A');
      if (era === 'now') {
        if (floatK > 0) floatPose(i, t, floatK, shudder);
        else pose(h, i, h.home.pos, h.home.quat);
        if (shot.startsWith('hook')) {
          // "...how to build its roof": a warm pulse through the floating shells
          U.uGlow.value = 0.9 * Math.exp(-Math.abs(t - A.roof1 - 0.15) * 3.5) * (t > A.knew1 ? 1 : 0);
        }
        if (shot === 'opened') { U.uGlowCol.value.set('#FFE8D0'); U.uGlow.value = 0.05; }
      } else if (era === '59') {
        h.group.visible = false;
      } else if (era === 'sphere') {
        if (shot !== 'assemble' || t < flyAt[i]) {
          const s = onSphere(i, t);
          pose(h, i, s.pos, s.quat);
          // cut out of the sphere: appear white-hot on "cut", cool down
          const app = ramp(t, A.cut - 0.05, A.cut + 0.35, ease.out);
          U.uFade.value = 1 - app;
          h.group.visible = app > 0.001;
          U.uGlowCol.value.set('#FFD3A0');
          U.uGlow.value = 2.4 * Math.exp(-Math.max(0, t - A.cut) * 1.6) * app + 0.05;
        } else {
          const k = ramp(t, flyAt[i], flyAt[i] + 1.75, ease.inOut);
          const s = onSphere(i, flyAt[i]);
          const p = s.pos.clone().lerp(h.home.pos, k).add(V3(0, 26 * Math.sin(Math.PI * k), 0));
          const q = s.quat.clone().slerp(h.home.quat, k);
          pose(h, i, p, q);
          U.uGlow.value = 0.05 * (1 - k);
        }
        // "...built from repeating pieces": the tiles slide off, the ribs' segments light up
        if (shot === 'assemble') {
          const wv = ramp(t, A.repeating - 0.45 + 0.02 * (i % 7), A.repeating + 0.3 + 0.02 * (i % 7), ease.inOut);
          U.uTile.value = 1 - wv;
          U.uSeg.value = wv * (1 - ramp(t, A.repeating + 1.2, A.cast, ease.inOut) * 0.4);
        }
      } else if (era === '65') {
        pose(h, i, h.home.pos, h.home.quat);
        const big = h.spec.hall !== 'rest';
        const b0 = big ? 0.55 + 0.45 * FL[i].d : 0.25 * FL[i].d;
        U.uBuild.value = Math.min(1, b0 + 0.1 * ramp(t, S.yard, S.tiling, ease.linear));
        U.uTile.value = 0;
        if (shot === 'tiling') {
          U.uBuild.value = big ? 1 : 0.4 + 0.6 * FL[i].d;
          const a = A.covered - 0.2 + 0.9 * FL[i].d;
          U.uTile.value = big ? ramp(t, a, a + 0.9, ease.inOut) : 0;
        }
      } else if (era === '66') {
        pose(h, i, h.home.pos, h.home.quat);
        U.uTile.value = h.spec.hall === 'rest' ? 0 : FL[i].d > 0.35 ? 1 : 0.55;
      }
    }

    // ---- the sphere and the orange
    if (era === 'sphere') {
      const U = sph.U;
      sph.mesh.position.copy(SC(t)); sph.mesh.quaternion.copy(Qs(t));
      U.uOn.value = ramp(t, A.then - 0.15, A.then + 0.6, ease.out);
      U.uLines.value = 1 - ramp(t, A.like - 0.2, A.peel - 0.2);
      for (let i = 0; i < NH; i++) {
        const k = order.indexOf(i);
        U.uCut.value[i] = ramp(t, A.shell - 0.25 + 0.035 * k, A.cut + 0.02 * (k % 5), ease.inOut);
        U.uOut.value[i] = t > A.cut + 0.2 ? 1 : 0;
      }
      U.uOrange.value = ramp(t, A.like + 0.05, A.peel + 0.05, ease.inOut);
      U.uFruit.value = ramp(t, A.peel - 0.05, A.peel + 0.3, ease.inOut);
      U.uDissolve.value = ramp(t, 42.3, 44.4, ease.inOut);
      sph.fruit.visible = U.uFruit.value > 0.001 && U.uDissolve.value < 0.999;
      U.uGlow.value = 1 + 0.6 * Math.exp(-Math.max(0, t - A.cut) * 2.5) * (t > A.cut ? 1 : 0);
      lantern.position.copy(SC(t));
      lantern.intensity = 9.0e4 * U.uOn.value * (1 - U.uOrange.value * 0.7) * (1 - U.uDissolve.value);
      lantern.color.set('#FFB070');
    }
    if (shot === 'finale' && ghost.mesh.visible) {
      // the end: the sphere hidden in one of the shells, drawn round it in place
      const i = tileIdx, h = HV[i], l = layout[i];
      ghost.mesh.position.copy(h.group.position);
      ghost.mesh.quaternion.copy(h.group.quaternion).multiply(l.q.clone().invert());
      const U = ghost.U;
      const k = win(t, A.someone + 0.1, D - 0.15, 0.35);
      U.uOn.value = 1.0 * k; U.uLines.value = 1; U.uGlow.value = 1.5; U.uOrange.value = 0; U.uFruit.value = 0; U.uDissolve.value = 0;
      for (let j = 0; j < NH; j++) { U.uCut.value[j] = j === i ? ramp(t, A.noticed - 0.1, A.sphereEnd + 0.2, ease.inOut) : 0; U.uOut.value[j] = 0; }
    }

    // ---- the ghost sails of 1959: they cannot stand up
    if (shot === 'site') {
      ghostU.uOn.value = fadeIn(t, S.site + 0.25, S.site + 0.8) * 0.9 * (1 - ramp(t, A.hold + 0.1, A.up + 0.25, ease.inOut));
      for (const m of ghosts.children) {
        const k = m.userData.k;
        const wob = ramp(t, A.before - 0.2, A.hold, ease.inOut);
        const fall = ramp(t, A.hold - 0.05 + 0.04 * k, A.up + 0.3, ease.in);
        m.rotation.set(0.05 * wob * Math.sin(t * 9 + k) + fall * (0.55 + 0.1 * k) * (k % 2 ? 1 : -1) * 0.6, 0, 0.04 * wob * Math.sin(t * 7 + k * 2) + fall * 0.35 * (k % 2 ? -1 : 1));
        m.position.y = PT - 20 * fall * fall;
      }
    }
    // ---- cranes: slow slews (time-lapse in 1965)
    if (craneOn) {
      cranes[0].pose(0.9 + 0.25 * Math.sin(t * 0.3), 36, 30 + 6 * Math.sin(t * 0.5));
      cranes[1].pose(2.4 + 0.2 * Math.sin(t * 0.25 + 1), 30, 40);
      if (era === '65') {
        // the yard crane: hook down to the waiting segment, then lift it toward the shells
        const lift = ramp(t, A.lifted - 0.35, S.tiling + 0.3, ease.inOut);
        const ang = lerp(3.30, 4.15, lift);
        const drop = lerp(cranes[2].height - 2.5, 24, lift);
        cranes[2].pose(ang, lerp(26.6, 40, lift), drop);
        cranes[2].group.updateMatrixWorld(true);
        const hp = cranes[2].hookWorld();
        yard.lifted.position.copy(hp).sub(yard.group.position).add(V3(0, -0.15, 0));
        yard.lifted.rotation.set(0, Math.PI / 2 + 0.4 * lift + 0.05 * Math.sin(t * 2.1) * lift, 0.04 * Math.sin(t * 1.7) * lift);
      }
    }

    // ---- Utzon walks down the Monumental Steps (1966) and away
    if (shot === 'leave') {
      const u = ramp(t, S.leave - 0.2, A.never1, ease.linear);
      const z = lerp(-85.3, -89.6, u);
      const stepH = (zz) => { const k = Math.floor(36 - (-86 - zz) / 0.62); return zz > -86 ? PT : 3 + 0.25 * (Math.min(35, Math.max(-1, k)) + 1); };
      ppl.dress(0, UTZ66);
      const fade = 0;
      ppl.set(0, { x: -5.6, y: stepH(z), z, yaw: Math.PI / 2, ...walkPose(u * 7.5, 0.8), headTilt: 0.18, fade });
    }

    // ---- the sun's shadow box follows the action
    let focus = V3(0, 30, 0), ext = 150;
    if (era === 'sphere') { focus = V3(0, 60, 0); ext = 200; }
    if (shot === 'leave') { focus = V3(0, 10, -88); ext = 40; }
    if (shot === 'tiling') { focus = homeCen[tileIdx].clone(); ext = 45; }
    if (shot === 'yard') { focus = V3(0, 20, -100); ext = 110; }
    aimSun(focus, ext);
  }

  // ---------------------------------------------------------------- the desk (1957) / the office (1966)
  function updateDesk(t, shot) {
    scene.background = deskBg; scene.environment = roomEnv; scene.environmentIntensity = 0.25;
    desk.U.uNow.value = t;
    // the stamp lands on "won"
    const st = ramp(t, A.won - 0.02, A.won + 0.1, ease.in);
    desk.stampM.opacity = st * 0.92;
    desk.stamp.scale.setScalar(lerp(1.7, 1, st));
    // Utzon at the drafting table, drawing; in the close-up only his pencil, following the ink
    if (shot === 'desk') {
      ppl.dress(0, UTZ57);
      const dr = Math.sin(t * 5.3) * 0.06 + Math.sin(t * 8.1) * 0.03;
      ppl.set(0, { x: 0.05 + DESK.x, y: DESK.y, z: 0.6 + DESK.z, yaw: Math.PI / 2, lean: 0.42, headTilt: 0.35, twist: 0.05,
        arms: [0.35, 0.95, 0.95 + dr, 0.75 - dr * 0.5, 0.15, -0.12] });
    }
    {
      const tp = desk.tipAt(t);
      desk.paper.updateMatrixWorld(true);
      const n = V3(0, 0, 1).transformDirection(desk.paper.matrixWorld);
      const tip = desk.paperToWorld(tp.x, tp.y).addScaledVector(n, 0.002 + 0.012 * (1 - tp.down));
      // the pencil leans back toward the hand (toward the viewer's side of the board, a little to the right)
      const ax = n.clone().multiplyScalar(0.8).add(V3(0.35, 0, 0.45)).normalize();
      const mid = tip.clone().addScaledVector(ax, 0.085);
      desk.pencil.position.copy(desk.group.worldToLocal(mid));
      desk.pencil.quaternion.setFromUnitVectors(V3(0, 1, 0), ax);
      desk.pencil.visible = shot === 'desk' || shot === 'paper';
    }
    if (shot === 'bills') desk.setInvoices(lerp(0, 40, ramp(t, A.bills - 0.2, A.y1966 + 0.4, ease.linear)) + 0.6);
    else desk.setInvoices(40);
    const ss = ramp(t, A.stopped - 0.03, A.stopped + 0.08, ease.in);
    desk.stopM.opacity = ss * 0.95;
    desk.stop.scale.setScalar(lerp(1.8, 1, ss));
  }

  // ---------------------------------------------------------------- the blueprint
  function updateBlue(t, shot) {
    scene.background = blueBg; scene.environment = null;
    scene.fog = new THREE.Fog(blueBg, 260, 1500);
    // the one free-form sail and its curvature; then its mould
    bp.sailU.uOn.value = shot === 'curves' ? fadeIn(t, S.curves, S.curves + 0.5) : 1 - ramp(t, S.twelve + 0.1, S.twelve + 1.5) * 0.85;
    bp.sailU.uHeat.value = ramp(t, A.every1 - 0.1, A.different, ease.inOut) * (1 - ramp(t, A.each - 0.2, A.mould - 0.4) * 0.6);
    bp.setMould(shot === 'curves' ? ramp(t, A.each - 0.1, A.mould + 0.3, ease.inOut) : 1 - ramp(t, S.twelve, S.twelve + 1.0));
    bp.sail.rotation.y = 0.05 * Math.sin(t * 0.6);
    // twelve schemes, then the crosses
    bp.schemes.forEach((g, i) => {
      const on = ramp(t, schemeAt(i), schemeAt(i) + 0.22, ease.out);
      g.visible = shot === 'twelve' && on > 0.001;
      g.scale.set(1, Math.max(0.001, on), 1);
      g.userData.U.uOn.value = on;
      const x = ramp(t, crossAt(i), crossAt(i) + 0.12, ease.out);
      g.userData.U.uRed.value = x * 0.85;
      g.userData.U.uHeat.value = 0.25 * on;
      const c = bp.crosses[i];
      c.visible = g.visible && x > 0.001;
      c.scale.setScalar(lerp(1.6, 1, x));
    });
  }

  window.shaderErrors = () => {
    const out = [];
    scene.traverse((o) => {
      if (!o.material) return;
      for (const m of [].concat(o.material)) {
        const p = renderer.properties.get(m).currentProgram;
        if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400));
      }
    });
    return out;
  };
  window.dbg = { opera, renderer, cam: (t) => { update(t); return { pos: camera.position.toArray().map((v) => +v.toFixed(2)), shot: shotAt(t)[0] }; } };

  const fastShots = new Set(['hookA', 'hookB', 'hookC', 'assemble', 'finale', 'glow']);
  return {
    scene, camera, update,
    post: { ss: SS, msaa: 0, samples: 3, shutter: 0.5, grain: 0.022, vignette: 0.3, exposure: 1.0, bloom: 0.14, bloomThreshold: 1.15, bg: P.bg },
    blurSamples: (t) => (Q.has('blur') && Q.get('blur') === '0' ? 1 : fastShots.has(shotAt(t)[0]) ? 4 : 3),
    look: (t) => {
      const s = shotAt(t)[0];
      const o = { mono: 0, bloom: 0.14, bloomThreshold: 1.15, exposure: 1.0, fade: 0 };
      if (s === 'site') o.mono = 0.38;
      if (s === 'desk' || s === 'paper') o.mono = 0.1;
      if (s === 'paper') o.exposure = 0.82;
      if (s === 'yard') o.mono = 0.04;
      if (s === 'bills' || s === 'stop') o.mono = 0.18;
      if (s === 'leave') o.mono = 0.1;
      if (s === 'glow' || s === 'orange' || s === 'assemble') { o.bloom = 0.32; o.bloomThreshold = 0.95; }
      if (s === 'curves' || s === 'twelve') { o.bloom = 0.38; o.bloomThreshold = 0.85; }
      if (s === 'opened') { o.bloom = 0.22; o.bloomThreshold = 1.1; o.exposure = 1.0; }
      if (s === 'yard' || s === 'tiling') o.exposure = 0.8;
      // a flash where the shells are cut out of the sphere
      if (t > A.cut - 0.02 && t < A.cut + 0.6) { o.fade = 0.55 * Math.exp(-(t - A.cut + 0.02) * 9); o.fadeColor = '#FFF0DA'; }
      return o;
    },
  };
}

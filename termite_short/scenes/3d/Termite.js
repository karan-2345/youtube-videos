// scenes/3d/Termite.js -- "If termites were our size..." as one 3D world, cut on the words.
//   savanna   golden hour round a 6 m cathedral mound: the hook (a macro of a worker on the very tip, then a rocket
//             pull-back to the whole mound, and a Burj Khalifa at termite scale rising beside it), the blind face,
//             the blueprint that burns away, the cutaway that breathes by day and by night, and the outro that pushes
//             back into the tip (the loop).
//   macro     the building site at termite scale: pellets dropped where fresh mud is, piles, pillars, arches.
//   nest      the fungus garden underground.
//   city      Harare: an office block cooled by night air and chimneys.
//   karoo     Namaqualand: the old mounds (heuweltjies), seen from the air.
//   steppe    the Ice Age: mammoths in the snow.
// Everything is a pure function of t; anything that moves over the loop is periodic in D (OMEGA = 2 pi / D).
import * as THREE from 'three';
import { track, ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry, smooth } from '/scenes/3d/lib/common.js';
import { Termites, MudBalls, JAW } from '/scenes/3d/lib/termite.js';
import { buildMound, capGeometry, buildFlow, buildBlueprint, H_MAIN, moundRadius } from '/scenes/3d/lib/mound.js';
import { buildSavanna, groundHeight, buildSky } from '/scenes/3d/lib/savanna.js';
import { buildTower } from '/scenes/3d/lib/tower.js';
import { buildSite, siteHeight } from '/scenes/3d/lib/site.js';
import { buildNest } from '/scenes/3d/lib/nest.js';
import { buildCity, CITY } from '/scenes/3d/lib/city.js';
import { buildKaroo } from '/scenes/3d/lib/karoo.js';
import { buildSteppe } from '/scenes/3d/lib/steppe.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const col = (h) => new THREE.Color(h);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  if (Q.has('cover')) document.getElementById('overlay').style.visibility = 'hidden';   // the cover is the bare frame
  const SS = Number(Q.get('ss') || 1.5);
  const OMEGA = 2 * Math.PI / D;
  const tau = (t) => (t < D * 0.5 ? t : t - D);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / HH, 0.01, 5000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const envFrom = (sky) => { const s = new THREE.Scene(); s.add(sky); return pmrem.fromScene(s, 0.02, 0.1, 5000).texture; };

  // ================================================================== lights (shared; each set aims them)
  const sun = new THREE.DirectionalLight(col('#FFC58A'), 3.4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(col('#A9BEDF'), col('#8A5A3A'), 0.8);
  scene.add(hemi);
  const fill = new THREE.DirectionalLight(col('#FFD9B0'), 0); fill.position.set(0.3, 0.5, 1); scene.add(fill, fill.target);
  let curSun = V3(0, 1, 0);
  function aimSun(dir, focus, ext, near = 0.01) {
    curSun = dir;
    Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near, far: ext * 10 + 50 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(dir, ext * 5 + 20);
    sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  }
  const setFill = (dir, c, k) => { fill.position.copy(dir); fill.target.position.set(0, 0, 0); fill.color.set(c); fill.intensity = k; fill.updateMatrixWorld(); fill.target.updateMatrixWorld(); };

  // ================================================================== sets
  const SETS = { savanna: new THREE.Group(), macro: new THREE.Group(), nest: new THREE.Group(), city: new THREE.Group(), karoo: new THREE.Group(), steppe: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  const CROWDS = [];

  // ---------------------------------------------------------------- savanna
  const sav = buildSavanna(P); SETS.savanna.add(sav.group);
  const SUN_DIR = V3(-0.78, 0.24, -0.58).normalize();
  sav.skyU.uSunDir.value.copy(SUN_DIR);
  const mound = buildMound(P, renderer); SETS.savanna.add(mound.mesh);
  const tower = buildTower(2.44); SETS.savanna.add(tower.mesh);
  const TOWER_AT = V3(2.05, 0, 1.25);
  tower.mesh.position.copy(TOWER_AT); tower.mesh.rotation.y = 0.5;
  const groundClip = new THREE.Plane(V3(0, 1, 0), 0);
  tower.mat.clippingPlanes = [groundClip];
  const bp = buildBlueprint(); SETS.savanna.add(bp.lines);
  const envSav = envFrom(buildSky(sav.skyU));

  // the cutaway: everything in front of z = 0.05 and above the wipe line is clipped (intersection of two planes)
  const cutZ = new THREE.Plane(V3(0, 0, -1), 1e4), cutY = new THREE.Plane(V3(0, -1, 0), 1e4);
  const capPlane = new THREE.Plane(V3(0, 1, 0), 1e4);
  const cutMats = [mound.mat, ...sav.mats];
  for (const m of cutMats) { m.clippingPlanes = [cutZ, cutY]; m.clipIntersection = true; }
  const cap = new THREE.Mesh(capGeometry((x) => groundHeight(x, 0), -30, 30, -4.6), mound.capMat);
  cap.receiveShadow = true; mound.capMat.clippingPlanes = [capPlane]; SETS.savanna.add(cap);
  const flow = buildFlow(1100); SETS.savanna.add(flow.points);
  const wipeM = new THREE.MeshBasicMaterial({ color: col('#FFD8A8'), fog: false, toneMapped: true });
  const wipe = new THREE.Mesh(new THREE.BoxGeometry(9, 0.025, 0.02), wipeM); wipe.position.z = 0.06; SETS.savanna.add(wipe);

  // the termites on the tip of the spire: the hero (index 0) and her workmates; fresh pellets
  const APEX = V3(0, H_MAIN, 0);
  const tipT = new Termites(14, { hi: true }); SETS.savanna.add(tipT.mesh); CROWDS.push(tipT);
  const tipBalls = new MudBalls(140); SETS.savanna.add(tipBalls.mesh);
  const rT = mulberry(31);
  const tipMates = Array.from({ length: 13 }, (_, i) => ({ r: 0.012 + 0.022 * rT(), a: rT() * 6.283, n: (rT() < 0.5 ? -1 : 1) * (1 + Math.floor(rT() * 3)), seed: rT(), s: 0.92 + 0.16 * rT() }));
  const tipPellets = Array.from({ length: 140 }, () => { const r = 0.005 + 0.032 * Math.sqrt(rT()), a = rT() * 6.283; return { x: Math.cos(a) * r, z: Math.sin(a) * r, s: 0.00035 + 0.00025 * rT(), w: rT(), k: rT() }; });
  const capY = (x, z) => H_MAIN - (x * x + z * z) / (2 * 0.13);
  const capN = (x, z) => V3(x / 0.13, 1, z / 0.13).normalize();
  const qUp = new THREE.Quaternion(), qYaw = new THREE.Quaternion(), UPV = V3(0, 1, 0);
  const surfQ = (n, yaw) => { qYaw.setFromAxisAngle(UPV, yaw); qUp.setFromUnitVectors(UPV, n); return qUp.clone().multiply(qYaw); };
  const HERO_YAW = -1.85;

  // ---------------------------------------------------------------- macro: the building site
  const site = buildSite(P); SETS.macro.add(site.group); CROWDS.push(site.crowdHi, site.crowdLo);
  const siteSky = buildSky(sav.skyU); SETS.macro.add(siteSky);
  const SUN_M = V3(-0.82, 0.3, -0.36).normalize();
  const A0 = site.ARCH[0];
  const FOOT = A0.a.clone(); FOOT.y = siteHeight(FOOT.x, FOOT.z);
  const heroM = new THREE.Object3D();
  const dropBall = { on: false, p: V3(0, 0, 0) };

  // ---------------------------------------------------------------- nest
  const nest = buildNest(P); SETS.nest.add(nest.group); CROWDS.push(nest.workers);
  const NEST_KEY = V3(0.35, 0.85, 0.4).normalize();

  // ---------------------------------------------------------------- city
  const city = buildCity(P); SETS.city.add(city.group);
  const envCity = envFrom(buildSky(city.skyU));
  const bpCity = buildBlueprint(); bpCity.lines.scale.setScalar(6.2); bpCity.lines.position.set(-CITY.L / 2 - 13, 0, 7); SETS.city.add(bpCity.lines);
  const CITY_SUN = city.skyU.uSunDir.value.clone();

  // ---------------------------------------------------------------- karoo
  const karoo = buildKaroo(P); SETS.karoo.add(karoo.group);
  const envKaroo = envFrom(buildSky(karoo.skyU));
  const KAROO_SUN = karoo.skyU.uSunDir.value.clone();
  const HERO_K = V3(karoo.hero.x, 0, karoo.hero.z);

  // ---------------------------------------------------------------- steppe
  const steppe = buildSteppe(P); SETS.steppe.add(steppe.group);
  const envSteppe = envFrom(buildSky(steppe.skyU));
  const STEPPE_SUN = steppe.skyU.uSunDir.value.clone();

  // fogs
  const FOG = {
    savanna: new THREE.Fog(col('#E8B386'), 80, 1300), macro: new THREE.Fog(col('#E9B88E'), 0.12, 1.15),
    nest: new THREE.Fog(col('#1C0F08'), 0.22, 0.75), city: new THREE.Fog(col('#D9A58A'), 260, 1500),
    karoo: new THREE.Fog(col('#D9CDBE'), 800, 3800), steppe: new THREE.Fog(col('#A9B3C4'), 18, 190),
  };

  // ================================================================== overlay
  const HEART = '<svg width="150" height="136" viewBox="0 0 24 22"><path d="M12 21.4l-1.5-1.3C5.4 15.4 2 12.3 2 8.5 2 5.4 4.4 3 7.5 3c1.7 0 3.4.8 4.5 2.1C13.1 3.8 14.8 3 16.5 3 19.6 3 22 5.4 22 8.5c0 3.8-3.4 6.9-8.5 11.6L12 21.4z" fill="#FF3B5C" stroke="white" stroke-width="0.6"/></svg>';
  const SEND = '<svg width="150" height="150" viewBox="0 0 24 24"><path d="M2.5 11.2L21 3.2c.6-.3 1.2.3.9.9l-8 18.5c-.3.7-1.3.6-1.5-.1l-2-7.2-7.2-2c-.7-.2-.8-1.2-.1-1.5z" fill="white"/><path d="M10.4 13.6L21.4 3.6" stroke="#2D8CFF" stroke-width="1.4"/></svg>';
  const BUBBLE = '<svg width="96" height="90" viewBox="0 0 24 22"><path d="M4 2h16a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-9l-5 4v-4H4a3 3 0 0 1-3-3V5a3 3 0 0 1 3-3z" fill="#FF3B5C" stroke="white" stroke-width="0.8"/><circle cx="7.5" cy="9.5" r="1.4" fill="white"/><circle cx="12" cy="9.5" r="1.4" fill="white"/><circle cx="16.5" cy="9.5" r="1.4" fill="white"/></svg>';
  const el = {
    plate: ov.el('', 'plate'),
    if1: ov.el('IF TERMITES WERE', 't small'), if2: ov.el('OUR SIZE…', 't mid'),
    km: ov.el('≈ 2 KM TALL', 't big'), kmLab: ov.el('THIS MOUND, SCALED UP TO HUMAN SIZE', 't label'),
    burj: ov.el('TALLEST SKYSCRAPER · 828 m', 't label'),
    blind: ov.el('BLIND', 't big acc'), blindLab: ov.el('WORKERS HAVE NO EYES', 't label'),
    noPlan: ov.el('NO PLAN', 't mid'), noBoss: ov.el('NO BOSS', 't mid'),
    // build
    fresh: ov.el('FRESH MUD', 't small'), freshLab: ov.el('= “BUILD HERE”', 't label'),
    st1: ov.el('PILES', 't small'), st2: ov.el('PILLARS', 't small'), st3: ov.el('ARCHES', 't small'),
    arr1: ov.el('›', 't small dim'), arr2: ov.el('›', 't small dim'), lapse: ov.el('TIME-LAPSE', 't label'),
    // lung
    breathes: ov.el('IT BREATHES', 't mid'), lungLab: ov.el('LIKE A LUNG', 't label'),
    tunnels: ov.el('TINY TUNNELS IN THE WALLS', 't label'),
    day: ov.el('☀ DAY', 't small'), dayLab: ov.el('WALLS WARM UP, AIR RISES', 't label'),
    night: ov.el('☾ NIGHT', 't small'), nightLab: ov.el('WALLS COOL DOWN, AIR SINKS', 't label'),
    stale: ov.el('STALE AIR OUT', 't small'), staleLab: ov.el('CO₂ FLUSHED OUT · FRESH AIR IN', 't label'),
    // nest
    farm: ov.el('FUNGUS FARM', 't mid'), farmLab: ov.el('UNDER THE MOUND', 't label'),
    grass: ov.el('DRY GRASS', 't small'), grassLab: ov.el('TOO TOUGH TO EAT', 't label'),
    fungus: ov.el('THE FUNGUS DIGESTS IT', 't small'), fungusLab: ov.el('…AND THE TERMITES EAT THE FUNGUS', 't label'),
    tl1: ov.el('TERMITE FARMS', 't label'), tl1n: ov.el('≈ 31 MILLION YEARS', 't small'),
    tl2: ov.el('HUMANS', 't label'), tl2n: ov.el('0.3 MILLION YEARS', 't small'),
    // city
    harare: ov.el('HARARE, ZIMBABWE', 't small'),
    copied: ov.el('COPIED THE MOUND', 't small'), copiedLab: ov.el('EASTGATE CENTRE · OPENED 1996', 't label'),
    coolIn: ov.el('COOL NIGHT AIR IN', 't label'), warmOut: ov.el('WARM AIR OUT', 't label'),
    noAC: ov.el('AIR CONDITIONING', 't mid'), noACLab: ov.el('NONE NEEDED', 't label'),
    // karoo
    howold1: ov.el('HOW OLD CAN', 't small'), howold2: ov.el('A MOUND GET?', 't mid'),
    bubble: ov.el(BUBBLE, ''), guess: ov.el('GUESS IN THE COMMENTS', 't small'),
    count: ov.el('???', 't big'), countLab: ov.el('YEARS OLD', 't small'), where: ov.el('NAMAQUALAND, SOUTH AFRICA', 't label'),
    // steppe
    ice: ov.el('ICE AGE', 't mid'), iceLab: ov.el('WHEN MAMMOTHS ROAMED', 't label'),
    // outro
    heart: ov.el(HEART, ''), likeT: ov.el('TAP LIKE', 't mid'), likeLab: ov.el('FOR THESE TINY ENGINEERS', 't label'),
    send: ov.el(SEND, ''), sendT: ov.el('SEND THIS', 't mid'), sendLab: ov.el('TO SOMEONE WHO THINKS', 't label'), sendLab2: ov.el('HUMANS ARE THE BEST BUILDERS', 't small'),
  };
  el.burj.style.color = '#CFE3F5';
  el.day.style.color = '#FFC27A'; el.night.style.color = '#9FD4FF'; el.stale.style.color = '#C9B6FF';
  el.coolIn.style.color = '#8FD3FF'; el.warmOut.style.color = '#FFB27A';
  el.plate.parentNode.insertBefore(el.plate, el.plate.parentNode.firstChild);
  const leaders = {
    burj: ov.line('#CFE3F5', 4), noPlan: ov.line(P.accent, 10), noBoss: ov.line(P.accent, 10), fresh: ov.line('#F7F3EC', 4),
    tunnels: ov.line('#FFC27A', 4), noAC: ov.line(P.accent, 12), coolIn: ov.line('#8FD3FF', 4), warmOut: ov.line('#FFB27A', 4),
    tl1: ov.line('#E8B15A', 34), tl2: ov.line('#7FE0FF', 34), tlBase: ov.line('rgba(255,255,255,0.25)', 34),
  };
  // strikes are drawn above the words they cross out (the leaders layer sits under the text)
  const topSvg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  topSvg.setAttribute('width', 1080); topSvg.setAttribute('height', 1920);
  topSvg.style.cssText = 'position:absolute;left:0;top:0;overflow:visible;pointer-events:none';
  ov.root.appendChild(topSvg); topSvg.appendChild(leaders.noAC);
  el.sendLab2.style.fontSize = '54px';
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const hideLine = (ln) => setLine(ln, [{ x: 0, y: 0 }], 0);
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.25 * Math.exp(-Math.max(0, t - a) * 9) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { const r = ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; return r; };

  // ================================================================== the hook camera (keys in tau, so the outro
  // pushes back into frame 0 along the same path)
  const D0 = 0.0215, DW = 16.2;
  const DIR0 = V3(0.78, 0.2, 0.58).normalize(), DIRW = V3(-0.2, -0.105, 0.97).normalize();
  const TGT0 = APEX.clone().add(V3(0.0, 0.0012, 0.0006)), TGTW = V3(0.7, 3.0, 0.2);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
  function hookCam(ta) {
    // ta >= 0: pull out (0 -> 2.4 s); ta < 0: the outro pushing in (-2.7 -> 0)
    const u = ta >= 0 ? clamp01(ta / 2.45) : clamp01(-ta / 2.7);
    const p = u * u * (3 - 2 * u);
    const pl = p;
    const d = Math.exp(lerp(Math.log(D0), Math.log(DW), pl));
    const k = ramp(pl, 0.45, 1.0, ease.inOut);
    qa.setFromUnitVectors(DIR0, DIRW); qb.identity().slerp(qa, k);
    const dir = DIR0.clone().applyQuaternion(qb);
    dir.y += 0.55 * Math.sin(Math.PI * Math.min(1, pl * 1.05)) ** 1.5; dir.normalize();
    const tgt = TGT0.clone().lerp(TGTW, k);
    let pos = tgt.clone().addScaledVector(dir, d);
    // after the pull-out: a slow drift (orbit + a little push); in the outro the same drift runs backwards into the push-in
    const drift = ta >= 0 ? ramp(ta, 1.7, 6.4, ease.out) : 0.9 * (1 - ramp(ta, -7.6, -2.7, ease.inOut));
    if (drift > 0) {
      const off = pos.clone().sub(tgt).applyAxisAngle(UPV, -0.12 * drift * (ta >= 0 ? 1 : -1)).multiplyScalar(1 - 0.06 * drift);
      pos = tgt.clone().add(off);
    }
    pos.y += 0.00004 * Math.sin(ta * 2.1) * (1 - k) + 0.03 * k * Math.sin(ta * 0.9);
    return { pos, tgt, fov: lerp(30, 36, k) };
  }

  // ================================================================== macro: the hero's walk to the foot of the first arch
  const HERO_START = FOOT.clone().add(V3(-0.0015, 0, 0.034)), HERO_END = FOOT.clone().add(V3(0.0006, 0, 0.0052));
  const T_ARRIVE = A.drops - 0.25;
  function heroMacro(t) {
    const t0 = startOf('macro');
    const u = clamp01((t - t0) / (T_ARRIVE - t0));
    const k = u < 1 ? u * (2 - u) * 0.5 + u * 0.5 : 1;                 // walks in, slowing to a stop
    const p = HERO_START.clone().lerp(HERO_END, k); p.y = siteHeight(p.x, p.z);
    const walking = 1 - ramp(t, T_ARRIVE - 0.2, T_ARRIVE + 0.1);
    const dist = HERO_START.distanceTo(HERO_END) * k;
    const yaw = Math.atan2(-(HERO_END.z - HERO_START.z), HERO_END.x - HERO_START.x) + 0.25 * ramp(t, T_ARRIVE, A.drops + 0.2);
    // she lowers her head to set the pellet down, and works it in
    const bow = ramp(t, A.drops - 0.25, A.drops + 0.05) * (1 - 0.6 * ramp(t, A.ball + 0.3, A.ball + 0.9));
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), -0.22 * bow));
    heroM.position.copy(p); heroM.quaternion.copy(q); heroM.scale.setScalar(1.05); heroM.updateMatrixWorld(true);
    const jaw = heroM.localToWorld(JAW.clone());
    const dropped = t >= A.drops;
    if (dropped && !dropBall.on) { /* keeps the place where it fell */ }
    return { p, q, phase: dist / 0.0016, walk: walking, ball: dropped ? null : jaw, jaw };
  }
  // where her pellet lies once dropped (fixed: the jaw position at the drop)
  const dropAt = (() => { const h = heroMacro(A.drops - 0.001); return h.jaw.clone().add(V3(0, -0.0003, 0)); })();
  // build progress of the arches
  const buildG = (t) => track(t, [[startOf('macro'), 0.03], [A.piling, 0.045], [A.piles, 0.06], [A.pillars + 0.5, 0.3], [A.lean, 0.34], [A.arches + 0.15, 0.5]]);

  // ================================================================== the cutaway's air: speed reverses at night
  const flowV = (t) => 0.11 * (1 - 2 * ramp(t, A.nights - 0.5, A.nights + 0.6));
  function flowS(t) { let s = 0; const t0 = startOf('cut'); for (let x = t0; x < t; x += 0.02) s += flowV(Math.min(t, x + 0.01)) * Math.min(0.02, t - x); return s; }

  // ================================================================== cameras per shot
  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0));
    const L = (a, b, k = u) => a.clone().lerp(b, ease.inOut(k));
    const K = (keys) => {                    // keyframes [[t, pos, tgt, fov]]
      if (t <= keys[0][0]) return { pos: keys[0][1].clone(), tgt: keys[0][2].clone(), fov: keys[0][3] };
      for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
        const a = keys[i - 1], b = keys[i], k = ease.inOut(clamp01((t - a[0]) / (b[0] - a[0])));
        return { pos: a[1].clone().lerp(b[1], k), tgt: a[2].clone().lerp(b[2], k), fov: lerp(a[3], b[3], k) };
      }
      const z = keys[keys.length - 1]; return { pos: z[1].clone(), tgt: z[2].clone(), fov: z[3] };
    };
    switch (name) {
      case 'hook': case 'outro': return hookCam(tau(t));
      case 'blind': {
        const h = heroObj;
        const eye = h.localToWorld(V3(0.0115, 0.0032, 0.0048)), eye2 = h.localToWorld(V3(0.0102, 0.0026, 0.0022));
        return { pos: L(eye, eye2), tgt: h.localToWorld(V3(0.0019, 0.0008, 0)), fov: 30 };
      }
      case 'plan': return { pos: L(V3(-9.5, 1.2, 9.5), V3(-6.5, 1.6, 11.5)), tgt: L(V3(0.2, 2.9, 0), V3(0.3, 3.0, 0)), fov: 38 };
      case 'macro': {
        const h = heroMacro(Math.min(t, A.drops + 0.6));
        const trackPos = h.p.clone().add(V3(0.024, 0.009, -0.003)), trackTgt = h.p.clone().add(V3(-0.0008, 0.0012, -0.0008));
        const c = K([
          [s0, trackPos, trackTgt, 30],
          [A.ball + 0.3, FOOT.clone().add(V3(0.02, 0.008, 0.003)), FOOT.clone().add(V3(0.0, 0.0022, 0.0)), 32],
          [A.piling + 0.4, FOOT.clone().add(V3(0.05, 0.02, 0.035)), FOOT.clone().add(V3(0.006, 0.004, -0.004)), 34],
          [A.pillars + 0.6, V3(0.1, 0.045, 0.1), V3(0.004, 0.011, -0.004), 36],
          [A.arches + 0.2, V3(0.13, 0.07, 0.115), V3(0.003, 0.014, -0.004), 38],
          [s1, V3(0.125, 0.064, 0.125), V3(0.003, 0.013, -0.004), 38],
        ]);
        if (t < A.ball + 0.3) { const k = ramp(t, s0, A.drops - 0.3); c.pos.lerp(trackPos, 1 - ramp(t, A.drops - 0.1, A.ball + 0.3)); c.tgt.lerp(trackTgt, 1 - ramp(t, A.drops - 0.1, A.ball + 0.3)); void k; }
        return c;
      }
      case 'cut': return K([
        [s0, V3(-4.6, 3.3, 9.6), V3(0, 2.55, 0), 40],
        [A.walls - 0.3, V3(-3.4, 3.0, 8.8), V3(0.1, 2.5, 0), 40],
        [A.tunnels + 0.3, V3(1.75, 2.75, 3.3), V3(1.0, 2.45, 0), 38],
        [A.warm + 0.4, V3(-1.6, 2.9, 10.4), V3(0.25, 2.35, 0), 40],
        [A.stale + 0.4, V3(-1.2, 2.7, 10.0), V3(0.2, 2.3, 0), 40],
        [A.deep - 0.1, V3(-0.9, 1.6, 7.0), V3(0.1, 0.4, 0), 40],
        [s1, V3(-0.6, 0.9, 6.6), V3(0.0, -0.2, 0), 42],
      ]);
      case 'nest': {
        const PL = nest.PILE;
        return K([
          [s0, V3(0.085, 0.065, 0.13), V3(0.0, 0.038, 0.0), 34],
          [A.grass - 0.35, V3(0.03, 0.06, 0.15), V3(-0.03, 0.035, 0.0), 34],
          [A.grass + 0.25, V3(-0.235, 0.016, 0.098), V3(-0.15, 0.008, 0.058), 34],
          [A.tough + 0.9, V3(-0.205, 0.018, 0.094), V3(-0.12, 0.009, 0.052), 34],
          [A.fungus - 0.25, PL.clone().add(V3(0.04, 0.03, 0.055)), PL.clone().add(V3(0, 0.002, 0)), 34],
          [A.millions - 0.3, PL.clone().add(V3(0.03, 0.022, 0.045)), PL.clone().add(V3(0, 0.002, 0)), 34],
          [s1, V3(0.15, 0.11, 0.17), V3(0.0, 0.03, 0.0), 40],
        ]);
      }
      case 'city': return K([
        [s0, V3(-150, 110, 150), V3(0, 25, 0), 40],
        [A.copied - 0.2, V3(-100, 70, 115), V3(-15, 20, 0), 40],
        [A.office - 0.1, V3(-94, 40, 92), V3(-35, 18, 0), 40],
        [A.cools - 0.2, V3(-72, 13, 46), V3(-10, 17, 6), 42],
        [A.chimneys - 0.1, V3(-58, 43, 52), V3(-8, 47, 2), 40],
        [s1, V3(-46, 45, 40), V3(0, 49, 0), 40],
      ]);
      case 'karoo': {
        const H = HERO_K;
        return K([
          [s0, H.clone().add(V3(-210, 430, 300)), H.clone().add(V3(30, 0, -40)), 40],
          [A.africa, H.clone().add(V3(-150, 300, 210)), H.clone().add(V3(15, 0, -15)), 40],
          [A.y34 - 0.1, H.clone().add(V3(-36, 42, 62)), H.clone(), 40],
          [s1, H.clone().add(V3(-52, 36, 48)), H.clone().add(V3(0, 0.5, 0)), 40],
        ]);
      }
      case 'steppe': return { pos: L(V3(7.5, 2.3, 19), V3(9.5, 2.5, 18)), tgt: L(V3(-0.5, 2.15, -12), V3(1.5, 2.15, -12)), fov: 34 };
    }
    return { pos: V3(0, 3, 16), tgt: V3(0, 3, 0), fov: 36 };
  }
  const heroObj = new THREE.Object3D(); scene.add(heroObj);
  const setOf = { hook: 'savanna', blind: 'savanna', plan: 'savanna', macro: 'macro', cut: 'savanna', nest: 'nest', city: 'city', karoo: 'karoo', steppe: 'steppe', outro: 'savanna' };

  // ================================================================== update
  let shotName = 'hook';
  let focusDist = 1;
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    shotName = shot;
    const setName = setOf[shot] || 'savanna';
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    scene.fog = FOG[setName];
    fill.intensity = 0;
    if (setName === 'savanna') updateSavanna(t, shot);
    else if (setName === 'macro') updateMacro(t);
    else if (setName === 'nest') updateNest(t);
    else if (setName === 'city') updateCity(t);
    else if (setName === 'karoo') updateKaroo(t);
    else if (setName === 'steppe') updateSteppe(t);
    scene.updateMatrixWorld(true);
    const cam = cameraFor(shot, t);
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    const dist = cam.pos.distanceTo(cam.tgt);
    camera.near = Math.max(0.0006, Math.min(setName === 'karoo' || setName === 'city' ? 1 : 0.2, dist * 0.08)); camera.far = 5000;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tgt);
    camera.updateMatrixWorld();
    focusDist = dist;
    // view-space sun for the termites' translucency
    const sv = curSun.clone().transformDirection(camera.matrixWorldInverse);
    for (const c of CROWDS) c.mat.userData.U.uSunV.value.copy(sv);
    sav.U.uSunV.value.copy(sv);
    if (opt.sub) return;
    overlays(t, shot);
  }

  function updateSavanna(t, shot) {
    const cut = shot === 'cut';
    scene.background = null;
    // day -> night in the cutaway (and back to day for everything else)
    const nightK = cut ? ramp(t, A.nights - 0.55, A.nights + 0.45) : 0;
    sav.skyU.uNight.value = nightK;
    scene.environment = envSav; scene.environmentIntensity = 0.75 * (1 - 0.8 * nightK);
    FOG.savanna.color.set('#E8B386').lerp(col('#0C1830'), nightK);
    sun.color.set('#FFC48A').lerp(col('#7E9CD8'), nightK); sun.intensity = lerp(3.6, 0.5, nightK);
    hemi.color.set('#9FB6DA').lerp(col('#1E2E58'), nightK); hemi.groundColor.set('#8E5A38').lerp(col('#1A1420'), nightK); hemi.intensity = lerp(0.6, 0.35, nightK);
    sav.U.uTime.value = t; sav.U.uW.value = OMEGA;
    sav.skyU.uTime.value = 0.004 * Math.sin(t * OMEGA);
    sav.dust.material.uniforms.uTime.value = t; sav.dust.material.uniforms.uW.value = OMEGA; sav.dust.material.uniforms.uSunDir.value.copy(SUN_DIR);
    sav.dust.material.uniforms.uOp.value = 1 - nightK;
    // the tower: rises on "taller than the tallest skyscraper", stands in the outro, sinks again before the loop
    const ta = tau(t);
    const rise = shot === 'outro' ? 1 - ramp(ta, -2.6, -1.1) : shot === 'hook' ? ramp(t, A.taller - 0.15, A.sky + 0.35, ease.inOut) : 0;
    tower.mesh.visible = rise > 0.001;
    tower.mesh.position.y = -tower.height * (1 - rise);
    tower.U.uGlow.value = 0.25;
    // blueprint
    bp.lines.visible = shot === 'plan';
    bp.mat.uniforms.uOp.value = ramp(t, A.without - 0.1, A.without + 0.35, ease.out);
    bp.mat.uniforms.uBurn.value = ramp(t, A.plan - 0.05, A.charge_e + 0.2, ease.inOut);
    // the cutaway
    const yw = cut ? lerp(6.4, -4.7, ramp(t, startOf('cut') + 0.12, A.breathes - 0.1, ease.inOut)) : 1e4;
    cutZ.constant = cut ? 0.05 : 1e4; cutY.constant = yw; capPlane.constant = -yw;
    cap.visible = cut; flow.points.visible = cut;
    wipe.visible = cut && yw > -4.6 && yw < 6.3; wipe.position.y = yw;
    wipeM.color.set('#FFE0B8').multiplyScalar(6);
    if (cut) {
      setFill(V3(0.25, 0.55, 1), nightK > 0.5 ? '#7FA0E0' : '#FFD9B0', lerp(1.5, 0.35, nightK));
      // the walls breathe: the tunnels glow in and out like a lung
      const breath = 0.5 - 0.5 * Math.cos((t - A.breathes) * 2 * Math.PI / 2.4);
      mound.capU.uGlow.value = ramp(t, A.breathes - 0.2, A.breathes + 0.4) * (0.35 + 0.65 * breath) * (1 + 0.6 * nightK);
      mound.capU.uNestGlow.value = ramp(t, A.deep - 0.4, A.deep + 0.5);
      mound.capU.uTime.value = t;
      const fOn = ramp(t, A.breathes - 0.1, A.breathes + 0.6);
      flow.mat.uniforms.uOp.value = fOn * (0.55 + 0.25 * breath);
      flow.mat.uniforms.uCol.value.set('#FFA458').lerp(col('#7FC8FF'), nightK);
      flow.set(flowS(t), ramp(t, A.flush - 0.2, A.stale + 0.3), 0.03);
    }
    // the tip: hero + workmates + fresh pellets
    tipT.begin(); tipBalls.begin();
    const showTip = ['hook', 'blind', 'outro', 'plan'].includes(shot);
    tipT.mesh.visible = tipBalls.mesh.visible = showTip;
    if (showTip) {
      const press = 0.5 + 0.5 * Math.sin(t * OMEGA * 70);
      const hx = 0.0, hz = 0.0;
      const q = surfQ(capN(hx, hz), HERO_YAW);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), -0.08 - 0.1 * press));
      const hp = V3(hx, capY(hx, hz) + 0.00004, hz);
      heroObj.position.copy(hp); heroObj.quaternion.copy(q); heroObj.updateMatrixWorld(true);
      tipT.add({ p: hp, q, s: 1.0, phase: t * OMEGA * 120, walk: 0.15, seed: 0.37, jaw: 0.6 });
      const jp = heroObj.localToWorld(JAW.clone().add(V3(0.0002, -0.0001 - 0.00025 * press, 0)));
      if (shot !== 'blind') tipBalls.add(jp, 0.00048, 1, 0.3);
      for (let i = 0; i < tipMates.length; i++) {
        const m = tipMates[i];
        const a = m.a + m.n * OMEGA * t * 0.5;
        const x = Math.cos(a) * m.r, z = Math.sin(a) * m.r;
        const yaw = -a + (m.n > 0 ? 0 : Math.PI);
        const qq = surfQ(capN(x, z), yaw);
        const p = V3(x, capY(x, z), z);
        tipT.add({ p, q: qq, s: m.s, phase: a * m.r / 0.0016 * Math.sign(m.n), walk: 1, seed: m.seed, jaw: 0.3 });
        if (i % 2 === 0) { const ob = new THREE.Object3D(); ob.position.copy(p); ob.quaternion.copy(qq); ob.scale.setScalar(m.s); ob.updateMatrixWorld(true); tipBalls.add(ob.localToWorld(JAW.clone()), 0.00042, 0.9, i); }
      }
      for (const pl of tipPellets) {
        const r = Math.sqrt(pl.x * pl.x + pl.z * pl.z);
        if (r < 0.006) continue;
        tipBalls.add(V3(pl.x, capY(pl.x, pl.z) + pl.s * 0.4, pl.z), pl.s, 0.35 + 0.65 * pl.w, pl.k);
      }
    }
    tipT.commit(t, OMEGA, null); tipBalls.commit();
    // sun + shadows: tight on the tip in the macro shots, wide otherwise
    if (cut) aimSun(SUN_DIR, V3(0, 1.5, 0), 9, 0.5);
    else {
      const cd = shot === 'blind' ? 0.01 : hookCam(Math.abs(ta) < 3 ? ta : 3).pos.distanceTo(APEX);
      const ext = Math.min(9, Math.max(0.03, cd * 2.2));
      const foc = APEX.clone().lerp(V3(0.5, 2.6, 0.5), clamp01((ext - 0.02) / 8.98));
      aimSun(SUN_DIR, foc, ext, ext * 0.02);
    }
    sav.dust.visible = !cut || nightK < 0.99;
  }

  function updateMacro(t) {
    scene.background = null;
    scene.environment = envSav; scene.environmentIntensity = 0.7;
    sav.skyU.uNight.value = 0;
    sun.color.set('#FFC48A'); sun.intensity = 3.4;
    hemi.color.set('#9FB6DA'); hemi.groundColor.set('#8E5A38'); hemi.intensity = 0.65;
    setFill(V3(0.6, 0.4, 0.7), '#FFD2A8', 0.5);
    const h = heroMacro(t);
    const g = buildG(t);
    const walk = (t - startOf('macro')) * 0.011;
    site.set({ g, wetSpan: t < A.piles ? 0.06 : 0.035, walk, hero: { p: h.p, q: h.q, phase: h.phase, walk: h.walk, ball: h.ball }, tm: t, W: OMEGA });
    // the dropped pellet stays where it fell, glistening
    if (t >= A.drops) { site.balls.add(dropAt, site.BALL * 0.9, 1 - 0.5 * ramp(t, A.drops + 3, A.drops + 7), 0.77); site.balls.commit(); }
    aimSun(SUN_M, V3(0.0, 0.01, 0.0), 0.16, 0.002);
  }

  function updateNest(t) {
    scene.background = null;
    scene.environment = envSav; scene.environmentIntensity = 0.08;
    sun.color.set('#FFCC96'); sun.intensity = 2.4;
    hemi.color.set('#8A5A40'); hemi.groundColor.set('#24140C'); hemi.intensity = 0.55;
    setFill(V3(-0.6, 0.3, 0.7), '#C78A60', 0.5);
    const grow = track(t, [[startOf('nest'), 0.3], [A.fungus, 0.35], [A.fungus + 2.2, 1.0]]);
    const myc = ramp(t, A.fungus - 0.3, A.fungus + 1.8);
    nest.set({ t, W: OMEGA, grow, myc, walk: (t - startOf('nest')) * 0.012, pileOn: 1 });
    aimSun(NEST_KEY, V3(0, 0.03, 0), 0.26, 0.005);
  }

  function updateCity(t) {
    const nightK = ramp(t, A.cools - 0.6, A.night + 0.3);
    scene.background = null;
    scene.environment = envCity; scene.environmentIntensity = lerp(0.8, 0.15, nightK);
    FOG.city.color.set('#E2A07E').lerp(col('#0B1426'), nightK);
    sun.color.set('#FF9C5E').lerp(col('#6F8FD0'), nightK); sun.intensity = lerp(2.8, 0.35, nightK);
    hemi.color.set('#9DB2D6').lerp(col('#1A2A50'), nightK); hemi.groundColor.set('#6A4C3A').lerp(col('#0E0E16'), nightK); hemi.intensity = lerp(0.75, 0.3, nightK);
    const fIn = ramp(t, A.cools - 0.2, A.cools + 0.6), fOut = ramp(t, A.chimneys - 0.5, A.chimneys + 0.3);
    city.set({ night: nightK, flowIn: fIn, flowOut: fOut, s: (t - A.cools) * 0.09 });
    bpCity.lines.visible = t > A.copied - 0.4 && t < A.cools;
    bpCity.mat.uniforms.uOp.value = ramp(t, A.copied - 0.2, A.copied + 0.4) * (1 - ramp(t, A.office + 0.3, A.cools - 0.2));
    bpCity.mat.uniforms.uBurn.value = 0;
    aimSun(CITY_SUN, V3(0, 15, 0), 75, 1);
  }

  function updateKaroo(t) {
    scene.background = null;
    scene.environment = envKaroo; scene.environmentIntensity = 0.42;
    sun.color.set('#FFE0B0'); sun.intensity = 2.5;
    hemi.color.set('#A9C2E2'); hemi.groundColor.set('#8A6040'); hemi.intensity = 0.38;
    karoo.set({ grow: ramp(t, A.africa + 0.3, A.still + 0.6), ringOn: fadeWin(t, A.y34 - 0.2, endOf('karoo') + 0.5, 0.3) * (0.7 + 0.3 * Math.sin(t * 6)) });
    const c = cameraFor('karoo', t);
    aimSun(KAROO_SUN, c.tgt, Math.min(260, Math.max(60, c.pos.distanceTo(c.tgt) * 1.1)), 1);
  }

  function updateSteppe(t) {
    scene.background = null;
    scene.environment = envSteppe; scene.environmentIntensity = 0.55;
    sun.color.set('#FFB890'); sun.intensity = 2.2;
    hemi.color.set('#8FA2C2'); hemi.groundColor.set('#C9D0DC'); hemi.intensity = 0.6;
    steppe.set({ t, W: OMEGA, walk: 2.5 + (t - startOf('steppe')) * 1.25 });
    aimSun(STEPPE_SUN, V3(0, 1.5, -5), 30, 0.5);
  }

  // ================================================================== overlays
  function overlays(t, name) {
    const ta = tau(t);
    const plateOn = Math.max(fadeWin(ta, -0.6, A.taller, 0.3), fadeWin(t, A.taller - 0.1, A.built - 0.12), fadeWin(t, A.blind - 0.15, A.without - 0.15, 0.15),
      fadeWin(t, A.plan - 0.15, A.build - 0.12), fadeWin(t, A.piles - 0.2, A.lung - 0.15), fadeWin(t, A.breathes - 0.2, A.deep - 0.1),
      fadeWin(t, A.farm1 - 0.2, endOf('nest') - 0.05), fadeWin(t, A.zimbabwe - 0.2, endOf('city') - 0.05), fadeWin(t, A.guess1 - 0.2, endOf('steppe') - 0.05),
      fadeWin(t, A.like - 0.2, A.bec + 0.1));
    ov.place(el.plate, 0, 0, { anchor: 'tl', opacity: plateOn });
    // ---- hook
    const ifOn = Math.min(fadeWin(ta, -0.35, A.taller + 0.1, 0.3), 1 - ramp(ta, A.taller - 0.2, A.taller - 0.02));
    place(el.if1, 540, 330, ifOn);
    place(el.if2, 540, 430, ifOn, popScale(t, A.size - 0.05));
    const kmOn = name === 'hook' ? fadeWin(t, A.taller - 0.1, A.built - 0.12, 0.2) : 0;
    place(el.km, 540, 360, kmOn, popScale(t, A.taller - 0.1));
    place(el.kmLab, 540, 470, kmOn);
    const bOn = name === 'hook' ? fadeWin(t, A.sky + 0.25, A.built - 0.12, 0.2) : 0;
    if (bOn > 0) {
      const top = toScreen(TOWER_AT.clone().add(V3(0, tower.height * 1.02, 0)), camera);
      setLine(leaders.burj, [{ x: top.x, y: top.y - 12 }, { x: top.x, y: top.y - 120 }], bOn);
      const bw = el.burj.offsetWidth / 2 + 36;
      place(el.burj, Math.min(1080 - bw, Math.max(bw, top.x)), top.y - 150, bOn);
    } else { hideLine(leaders.burj); el.burj.style.opacity = 0; }
    place(el.blind, 540, 370, name === 'blind' ? fadeWin(t, A.blind - 0.12, A.without - 0.15, 0.12) : 0, popScale(t, A.blind - 0.12));
    place(el.blindLab, 540, 480, name === 'blind' ? fadeWin(t, A.blind + 0.05, A.without - 0.15, 0.12) : 0);
    const npOn = fadeWin(t, A.plan - 0.12, A.build - 0.12, 0.2), nbOn = fadeWin(t, A.charge - 0.12, A.build - 0.12, 0.2);
    place(el.noPlan, 540, 360, npOn, popScale(t, A.plan - 0.12));
    place(el.noBoss, 540, 480, nbOn, popScale(t, A.charge - 0.12));
    const s1 = ramp(t, A.plan + 0.15, A.plan + 0.45, ease.out), s2 = ramp(t, A.charge_e - 0.1, A.charge_e + 0.2, ease.out);
    if (npOn > 0 && s1 > 0) setLine(leaders.noPlan, [{ x: 540 - 215, y: 414 }, { x: 540 - 215 + 430 * s1, y: 414 }], npOn); else hideLine(leaders.noPlan);
    if (nbOn > 0 && s2 > 0) setLine(leaders.noBoss, [{ x: 540 - 215, y: 534 }, { x: 540 - 215 + 430 * s2, y: 534 }], nbOn); else hideLine(leaders.noBoss);

    // ---- build: "fresh mud" points at the glistening pile, then piles > pillars > arches
    const frOn = name === 'macro' ? fadeWin(t, A.fresh - 0.15, A.piles - 0.25, 0.2) : 0;
    if (frOn > 0) {
      const sp = toScreen(FOOT.clone().add(V3(0, 0.003, 0)), camera);
      const lx = Math.min(860, Math.max(220, sp.x)), ly = 520;
      setLine(leaders.fresh, [{ x: lx, y: ly + 70 }, { x: sp.x, y: sp.y - 30 }], frOn);
      place(el.fresh, lx, ly - 10, frOn, popScale(t, A.fresh - 0.15)); place(el.freshLab, lx, ly + 46, frOn);
    } else { hideLine(leaders.fresh); el.fresh.style.opacity = 0; el.freshLab.style.opacity = 0; }
    const stOn = name === 'macro' ? fadeWin(t, A.piles - 0.2, A.lung - 0.15, 0.2) : 0;
    const lit = (a) => 0.35 + 0.65 * ramp(t, a - 0.1, a + 0.15);
    place(el.st1, 230, 360, stOn * lit(A.piles), popScale(t, A.piles - 0.1));
    place(el.arr1, 385, 356, stOn * 0.6);
    place(el.st2, 540, 360, stOn * lit(A.pillars), popScale(t, A.pillars - 0.1));
    place(el.arr2, 705, 356, stOn * 0.6);
    place(el.st3, 860, 360, stOn * lit(A.arches), popScale(t, A.arches - 0.1));
    place(el.lapse, 540, 450, stOn * 0.8);

    // ---- lung
    const brOn = name === 'cut' ? fadeWin(t, A.breathes - 0.15, A.walls - 0.2, 0.2) : 0;
    place(el.breathes, 540, 360, brOn, popScale(t, A.breathes - 0.15));
    place(el.lungLab, 540, 460, name === 'cut' ? fadeWin(t, A.lung1 - 0.1, A.walls - 0.2, 0.2) : 0);
    const tuOn = name === 'cut' ? fadeWin(t, A.tunnels - 0.1, A.warm - 0.2, 0.2) : 0;
    if (tuOn > 0) {
      const sp = toScreen(V3(moundRadius(0, 2.6) - 0.2, 2.6, 0), camera);
      setLine(leaders.tunnels, [{ x: 540, y: 420 }, { x: sp.x, y: sp.y }], tuOn);
      place(el.tunnels, 540, 380, tuOn);
    } else { hideLine(leaders.tunnels); el.tunnels.style.opacity = 0; }
    const dOn = name === 'cut' ? fadeWin(t, A.warm - 0.1, A.nights - 0.2, 0.2) : 0, nOn = name === 'cut' ? fadeWin(t, A.nights - 0.1, A.flush - 0.2, 0.2) : 0;
    place(el.day, 540, 350, dOn, popScale(t, A.warm - 0.1)); place(el.dayLab, 540, 440, dOn);
    place(el.night, 540, 350, nOn, popScale(t, A.nights - 0.1)); place(el.nightLab, 540, 440, nOn);
    const saOn = name === 'cut' ? fadeWin(t, A.flush - 0.1, A.deep - 0.1, 0.2) : 0;
    place(el.stale, 540, 350, saOn, popScale(t, A.flush - 0.1)); place(el.staleLab, 540, 440, name === 'cut' ? fadeWin(t, A.stale - 0.1, A.deep - 0.1, 0.2) : 0);

    // ---- nest
    const fmOn = name === 'nest' ? fadeWin(t, A.farm1 - 0.12, A.grass - 0.25, 0.2) : 0;
    place(el.farm, 540, 360, fmOn, popScale(t, A.farm1 - 0.12)); place(el.farmLab, 540, 460, fmOn);
    const grOn = name === 'nest' ? fadeWin(t, A.grass - 0.1, A.fungus - 0.25, 0.2) : 0;
    place(el.grass, 540, 350, grOn, popScale(t, A.grass - 0.1)); place(el.grassLab, 540, 440, name === 'nest' ? fadeWin(t, A.tough - 0.1, A.fungus - 0.25, 0.2) : 0);
    const fuOn = name === 'nest' ? fadeWin(t, A.fungus - 0.1, A.millions - 0.25, 0.2) : 0;
    place(el.fungus, 540, 350, fuOn, popScale(t, A.fungus - 0.1)); place(el.fungusLab, 540, 440, name === 'nest' ? fadeWin(t, A.fungus + 0.8, A.millions - 0.25, 0.2) : 0);
    // the timeline: two bars, the termites' 31 million years against our 0.3 million
    const tlOn = name === 'nest' ? fadeWin(t, A.millions - 0.15, endOf('nest') + 0.3, 0.2) : 0;
    if (tlOn > 0) {
      const x0 = 130, x1 = 950, g1 = ramp(t, A.millions - 0.1, A.millions + 0.9, ease.out), g2 = ramp(t, A.humans1 - 0.1, A.humans1 + 0.3, ease.out);
      ov.place(el.tl1, x0, 285, { anchor: 'l', opacity: tlOn });
      setLine(leaders.tlBase, [{ x: x0, y: 340 }, { x: x1, y: 340 }], tlOn * 0.5); setLine(leaders.tl1, [{ x: x0, y: 340 }, { x: x0 + (x1 - x0) * g1, y: 340 }], tlOn);
      ov.place(el.tl1n, x1, 400, { anchor: 'r', opacity: tlOn * g1 });
      const hOn = tlOn * ramp(t, A.humans1 - 0.2, A.humans1 + 0.1);
      ov.place(el.tl2, x0, 485, { anchor: 'l', opacity: hOn });
      setLine(leaders.tl2, [{ x: x0, y: 540 }, { x: x0 + Math.max(8, (x1 - x0) * 0.3 / 31 * g2), y: 540 }], hOn);
      ov.place(el.tl2n, x0 + 50, 540, { anchor: 'l', opacity: hOn * g2 });
    } else { for (const k of ['tl1', 'tl2', 'tlBase']) hideLine(leaders[k]); for (const k of ['tl1', 'tl1n', 'tl2', 'tl2n']) el[k].style.opacity = 0; }

    // ---- city
    const hrOn = name === 'city' ? fadeWin(t, A.zimbabwe - 0.15, A.copied - 0.1, 0.2) : 0;
    place(el.harare, 540, 360, hrOn, popScale(t, A.zimbabwe - 0.15));
    const cpOn = name === 'city' ? fadeWin(t, A.copied - 0.1, A.cools - 0.2, 0.2) : 0;
    place(el.copied, 540, 350, cpOn, popScale(t, A.copied - 0.1)); place(el.copiedLab, 540, 440, name === 'city' ? fadeWin(t, A.office - 0.1, A.cools - 0.2, 0.2) : 0);
    const ciOn = name === 'city' ? fadeWin(t, A.cools - 0.1, A.instead - 0.15, 0.2) : 0;
    if (ciOn > 0) {
      const sp = toScreen(V3(-20, 2.5, CITY.GAP / 2 + CITY.Dp + 8), camera);
      place(el.coolIn, Math.min(800, Math.max(280, sp.x)), Math.min(1180, sp.y - 120), ciOn);
      setLine(leaders.coolIn, [{ x: Math.min(800, Math.max(280, sp.x)), y: Math.min(1180, sp.y - 96) }, { x: sp.x, y: sp.y - 12 }], ciOn);
    } else { hideLine(leaders.coolIn); el.coolIn.style.opacity = 0; }
    const woOn = name === 'city' ? fadeWin(t, A.chimneys - 0.1, A.instead - 0.15, 0.2) : 0;
    if (woOn > 0) {
      const sp = toScreen(city.CHIM[3].clone().add(V3(0, 4, 0)), camera);
      place(el.warmOut, Math.min(820, Math.max(260, sp.x)), Math.max(560, sp.y - 140), woOn);
      setLine(leaders.warmOut, [{ x: Math.min(820, Math.max(260, sp.x)), y: Math.max(560, sp.y - 140) + 26 }, { x: sp.x, y: sp.y - 10 }], woOn);
    } else { hideLine(leaders.warmOut); el.warmOut.style.opacity = 0; }
    const acOn = name === 'city' ? fadeWin(t, A.instead - 0.1, endOf('city') + 0.2, 0.2) : 0;
    const r = place(el.noAC, 540, 360, acOn, popScale(t, A.instead - 0.1));
    place(el.noACLab, 540, 460, name === 'city' ? fadeWin(t, A.aircon + 0.3, endOf('city') + 0.2, 0.2) : 0);
    const sa = ramp(t, A.aircon - 0.05, A.aircon + 0.3, ease.out);
    if (acOn > 0 && sa > 0) setLine(leaders.noAC, [{ x: r.x - 10, y: 364 }, { x: r.x - 10 + (r.w + 20) * sa, y: 364 }], acOn); else hideLine(leaders.noAC);

    // ---- karoo: the question, the guess, the counter
    const hoOn = name === 'karoo' ? fadeWin(t, A.guess1 - 0.15, A.still - 0.2, 0.2) : 0;
    place(el.howold1, 540, 300, hoOn); place(el.howold2, 540, 400, hoOn, popScale(t, A.guess1 - 0.1));
    const guOn = name === 'karoo' ? fadeWin(t, A.comments - 0.15, A.still - 0.2, 0.2) : 0;
    const bob = 1 + 0.08 * Math.sin((t - A.comments) * 7) * guOn;
    place(el.bubble, 540, 525, guOn, popScale(t, A.comments - 0.15) * bob); place(el.guess, 540, 615, guOn);
    const coOn = name === 'karoo' ? fadeWin(t, A.still - 0.1, endOf('karoo') + 0.1, 0.2) : 0;
    if (coOn > 0) {
      const spin = ramp(t, A.still, A.y34 - 0.05, ease.out);
      const v = Math.round(34000 * spin / 100) * 100;
      el.count.textContent = t < A.y34 - 0.05 ? v.toLocaleString('en-US') : '34,000';
      place(el.count, 540, 360, coOn, popScale(t, A.y34 - 0.05));
      place(el.countLab, 540, 480, coOn * ramp(t, A.y34 - 0.1, A.y34 + 0.2));
    } else { el.count.style.opacity = 0; el.countLab.style.opacity = 0; }
    place(el.where, 540, 1220, name === 'karoo' ? fadeWin(t, A.africa - 0.1, endOf('karoo'), 0.2) : 0);
    // ---- steppe
    const icOn = name === 'steppe' ? fadeWin(t, startOf('steppe') + 0.05, endOf('steppe') + 0.1, 0.15) : 0;
    place(el.ice, 540, 360, icOn, popScale(t, startOf('steppe') + 0.05)); place(el.iceLab, 540, 460, icOn);

    // ---- outro: like, then send
    const lkOn = name === 'outro' ? fadeWin(t, A.like - 0.15, A.send - 0.2, 0.2) : 0;
    const beat = 1 + 0.06 * Math.max(0, Math.sin((t - A.like) * 9)) * lkOn;
    place(el.heart, 540, 330, lkOn, popScale(t, A.like - 0.15) * beat);
    place(el.likeT, 540, 470, lkOn); place(el.likeLab, 540, 560, name === 'outro' ? fadeWin(t, A.engineers - 0.15, A.send - 0.2, 0.2) : 0);
    const sdOn = name === 'outro' ? fadeWin(t, A.send - 0.15, A.bec + 0.15, 0.2) : 0;
    const fly = ramp(t, A.send - 0.15, A.send + 0.35, ease.out);
    place(el.send, 540 - 60 * (1 - fly), 330 + 40 * (1 - fly), sdOn, popScale(t, A.send - 0.15));
    place(el.sendT, 540, 470, sdOn); place(el.sendLab, 540, 560, name === 'outro' ? fadeWin(t, A.someone - 0.15, A.bec + 0.15, 0.2) : 0);
    place(el.sendLab2, 540, 630, name === 'outro' ? fadeWin(t, A.best - 0.3, A.bec + 0.15, 0.2) : 0, popScale(t, A.best - 0.1));
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 600)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(4)), tgt: c.tgt.toArray().map((v) => +v.toFixed(4)) }; },
    scr: (x, y, z) => toScreen(V3(x, y, z), camera),
    R: (a, y) => moundRadius(a, y),
    ray: (x, z) => { const rc = new THREE.Raycaster(V3(x, 10, z), V3(0, -1, 0)); const h = rc.intersectObject(mound.mesh); return h.length ? h[0].point.y : null; },
    counts: () => { const out = {}; let tri = 0; scene.traverseVisible((o) => { if (o.geometry && o.geometry.index) { const n = o.geometry.index.count / 3 * (o.isInstancedMesh ? o.count : 1); tri += n; if (n > 50000) out[(o.material.customProgramCacheKey ? o.material.customProgramCacheKey() : o.type) + ":" + Math.round(n)] = 1; } }); out.tri = Math.round(tri); return out; },
    info: () => ({ nestV: nest.comb.geometry.attributes.position.count, mamV: steppe.herd.geometry.attributes.position.count }),
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { dof: true, ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.022, vignette: 0.28, exposure: 1.0, bloom: 0.16, bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      for (const [a, b] of [[-1, 2.8], [D - 3.0, D + 1]]) if (t > a && t < b) return Math.max(1, Number(Q.get('blur') ?? 3));
      return 1;
    },
    look(t) {
      // depth of field: macro-shallow when the camera is within a few centimetres of a termite
      const r = Number(Q.get('dofr') ?? 22) * clamp01((0.25 - focusDist) / 0.2);
      return { dof: { focus: focusDist, r, fg: 0.8 } };
    },
  };
}

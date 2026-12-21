// scenes/3d/Antikythera.js -- the Antikythera Mechanism, as one 3D world cut on the words.
//   sea      the wreck 45 m down (metres): the lump in a shaft of sunlight, the scan that shows gears glowing inside,
//            the crust burning away and the machine rising clean; the view up to the boat (1901); the finale, where
//            it settles, corrodes back into the lump and waits in the dark (it loops into frame 0)
//   island   above water off Antikythera: a squall, the island's cliffs, the sponge boat
//   museum   the storeroom in Athens, 1901-02: the lump on a tray; time-lapse as it cracks apart; the gear in the break
//   xray     a radiograph: the lump turns to glass, the gearwork inside, exploded into its 30 gears
//   studio   the reconstruction on a walnut table (centimetres): rice against the teeth, a file; the case, the sky it
//            models, the crank, the dials, the Saros spiral, the pin-and-slot, the games dial; the gearwork to dust
//   cosmos   a total eclipse; the Moon's (exaggerated) elliptical orbit with Kepler speed
//   clock    a 14th-century astronomical clock in a stone tower
// Everything is a pure function of t; the finale lands exactly on frame 0.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen, rng } from '/scenes/web/runtime.js';
import { buildMachine, DIAL, GAMES, SAROS, META, BACK_Z, FRONT_Z, GLYPHS, MONTHS_PER_YEAR, MOON_RATE, spiralR } from '/scenes/3d/lib/machine.js';
import { machineUniforms } from '/scenes/3d/lib/bronze.js';
import { buildStudio, studioEnv } from '/scenes/3d/lib/studio.js';
import { buildSeabed, sandHeight, WATER } from '/scenes/3d/lib/sea.js';
import { buildLump } from '/scenes/3d/lib/lump.js';
import { buildIsland } from '/scenes/3d/lib/island.js';
import { buildMuseum } from '/scenes/3d/lib/museum.js';
import { buildClock } from '/scenes/3d/lib/clock.js';
import { buildEclipse, buildOrbit, keplerPos } from '/scenes/3d/lib/cosmos.js';
import { buildRiceShot, buildPinSlot } from '/scenes/3d/lib/props.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const L3 = (a, b, k) => a.clone().lerp(b, k);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  await document.fonts.load('40px FreeSerif');
  await document.fonts.load('40px "DejaVu Sans"');
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, W / HH, 0.01, 8000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const S = startOf, E = endOf;
  const tau = (t) => (t < D * 0.5 ? t : t - D);            // continuous over the loop (the finale runs into frame 0)

  // ================================================================== sets
  const SETS = { sea: new THREE.Group(), island: new THREE.Group(), museum: new THREE.Group(), xray: new THREE.Group(),
    studio: new THREE.Group(), cosmos: new THREE.Group(), clock: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.island.position.set(0, 400, 0);
  SETS.museum.position.set(0, -1000, 5000);
  SETS.xray.position.set(0, -1000, -6000);
  SETS.studio.position.set(0, -1000, 0);
  SETS.cosmos.position.set(0, 2000, 0);
  SETS.clock.position.set(0, 700, 2500);
  const SET_OF = { seabed: 'sea', restore: 'sea', rise: 'sea', finS: 'sea', island: 'island', shelf: 'museum', split: 'museum',
    xr: 'xray', eclipse: 'cosmos', orbit: 'cosmos', clock: 'clock' };
  const setOf = (shot) => SET_OF[shot] || 'studio';

  const uni = machineUniforms();
  const mach = buildMachine({ uni });
  const lump = buildLump(uni);
  const { env, room } = studioEnv(renderer);
  const mount = (parent) => { if (mach.group.parent !== parent) parent.add(mach.group); if (lump.group.parent !== parent) parent.add(lump.group); };

  // ---------------------------------------------------------------- sea (metres)
  const sea = buildSeabed({ D }); SETS.sea.add(sea.group);
  const seaFog = new THREE.FogExp2(WATER.clone(), 0.07);
  const HERO = V3(0, sandHeight(0, 0) + 0.115, 0);
  const heroSea = new THREE.Group(); SETS.sea.add(heroSea);
  const seaKey = new THREE.PointLight(new THREE.Color('#FFC27A'), 0, 3, 1.5); SETS.sea.add(seaKey);
  const scanDisc = new THREE.Mesh(new THREE.CircleGeometry(0.15, 64), new THREE.ShaderMaterial({
    uniforms: { uK: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uK; varying vec2 vP; void main(){ float r = length(vP) / 0.15;
      float a = (exp(-r * r * 3.) * 0.35 + smoothstep(0.75, 0.97, r) * (1. - smoothstep(0.97, 1., r)) * 0.6) * uK * (1. - smoothstep(0.6, 1., r) * 0.5);
      gl_FragColor = vec4(vec3(1.0, 0.8, 0.5) * a, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  scanDisc.rotation.x = -Math.PI / 2; scanDisc.renderOrder = 9; SETS.sea.add(scanDisc);
  // a shaft of sunlight through the water drifts across the sand onto the lump (frame 0 and the finale)
  const lampAim = (u) => {
    const k = ramp(u, -3.2, 1.0, ease.inOut);
    const tgt = L3(V3(-1.2, 0.0, -0.8), V3(0.0, 0.12, 0.05), k);
    return { pos: tgt.clone().add(V3(1.1, 7.5, 1.6)), tgt };
  };

  // ---------------------------------------------------------------- island (metres)
  const isl = buildIsland(P); SETS.island.add(isl.group);

  // ---------------------------------------------------------------- museum (centimetres)
  const mus = buildMuseum(); SETS.museum.add(mus.group);
  const heroMus = new THREE.Group(); heroMus.position.set(0, 7.6, -1); heroMus.rotation.set(-Math.PI / 2 + 0.06, 0, 0.35); mus.tray.add(heroMus);
  const musLamp = new THREE.PointLight(new THREE.Color('#FFB868'), 0, 90, 1.6); SETS.museum.add(musLamp);
  lump.gear.material.userData.U.uHiOwn.value = 1;

  // ---------------------------------------------------------------- x-ray (centimetres)
  const xrBack = new THREE.Mesh(new THREE.SphereGeometry(900, 32, 16), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vD; void main(){ float g = pow(max(dot(vD, vec3(0., 0.1, 1.)), 0.), 3.); gl_FragColor = vec4(vec3(0.01, 0.025, 0.05) + vec3(0.03, 0.07, 0.12) * g, 1.); }',
    side: THREE.BackSide, depthWrite: false }));
  SETS.xray.add(xrBack);
  const heroXr = new THREE.Group(); SETS.xray.add(heroXr);

  // ---------------------------------------------------------------- studio (centimetres)
  const studio = buildStudio(); SETS.studio.add(studio.group);
  const heroStudio = new THREE.Group(); SETS.studio.add(heroStudio);
  const riceShot = buildRiceShot(uni); riceShot.group.position.set(75, -17, 30); SETS.studio.add(riceShot.group);
  const pinSlot = buildPinSlot(uni); pinSlot.group.position.set(-80, -6, 30); SETS.studio.add(pinSlot.group);
  // dust the gearwork turns into
  const dust = (() => {
    const N = 2600, r = rng(77), p = new Float32Array(N * 3), s = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { p.set([(r() - 0.5) * 17, (r() - 0.5) * 33, (r() - 0.5) * 8.5], i * 3); s.set([r(), r()], i * 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('seed', new THREE.BufferAttribute(s, 2));
    const m = new THREE.ShaderMaterial({ uniforms: { uV: { value: 0 } },
      vertexShader: `attribute vec2 seed; uniform float uV; varying float vA;
        void main(){ float age = clamp((uV * 1.25 - 0.12 - seed.x * 0.9) * 2.2, 0., 1.5);
          vec3 q = position + vec3(-8. - 10. * seed.y, 6. + 8. * seed.x, 3. * (seed.y - 0.5)) * age * age + vec3(sin(seed.x * 50. + age * 4.), cos(seed.y * 40. + age * 3.), 0.) * age * 1.5;
          vA = age > 0. ? (1. - age / 1.5) : 0.; vec4 mv = modelViewMatrix * vec4(q, 1.); gl_PointSize = vA > 0. ? clamp(160. / -mv.z * (0.4 + seed.y), 0., 5.) : 0.; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float r = dot(q,q) * 4.; if (r > 1.) discard; gl_FragColor = vec4(vec3(1.0, 0.5, 0.16) * vA * (1. - r), 1.); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
  })();
  heroStudio.add(dust);

  // ---------------------------------------------------------------- cosmos (abstract units)
  const ecl = buildEclipse(); SETS.cosmos.add(ecl.group);
  const orb = buildOrbit(); orb.group.position.set(300, 0, 0); orb.group.rotation.y = -Math.PI / 2; SETS.cosmos.add(orb.group);

  // ---------------------------------------------------------------- clock (metres)
  const clk = buildClock(uni); SETS.clock.add(clk.group);
  const clockSky = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 16), new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vD; void main(){ vec3 c = mix(vec3(0.95, 0.6, 0.35), vec3(0.25, 0.4, 0.7), smoothstep(-0.1, 0.6, vD.y)); gl_FragColor = vec4(c * 0.9, 1.); }',
    side: THREE.BackSide, depthWrite: false }));
  SETS.clock.add(clockSky);

  // ================================================================== cameras
  const MS = (v) => v.clone().add(SETS.studio.position);       // (not used for cameras: they add the set offset)
  function cameraFor(shot, t) {
    const s0 = S(shot), s1 = E(shot), k = clamp01((t - s0) / Math.max(0.1, s1 - s0));
    switch (shot) {
      case 'seabed': {
        const push = ramp(t, 0, A.bottom - 0.1, ease.out);
        const back = ramp(t, A.bottom - 0.35, S('restore') + 0.2, ease.inOut);
        const p0 = V3(0.24, 0.24, 0.86), p1 = V3(0.17, 0.22, 0.68), p2 = V3(0.6, 0.62, 1.9);
        return { pos: L3(L3(p0, p1, push), p2, back), tgt: L3(V3(0.0, 0.15, 0.0), V3(-0.3, 0.7, -1.0), back), fov: lerp(40, 48, back) };
      }
      case 'restore': {
        const a = lerp(0.55, -0.35, ease.inOut(k));
        const d = lerp(0.95, 1.25, ramp(t, A.nothing - 0.3, s1, ease.inOut));
        const y = lerp(0.32, 0.42, ramp(t, A.far, s1));
        return { pos: V3(Math.sin(a) * d, y, Math.cos(a) * d), tgt: V3(0, lerp(0.16, 0.3, ramp(t, A.and1 + 0.8, A.timew + 0.3)), 0), fov: 40 };
      }
      case 'rise': { const u = t - s0; const ly = 40.6 + u * 0.42; return { pos: V3(0.62, ly - 0.25 - u * 0.05, 0.62), tgt: V3(0.0, ly + 0.25, -0.5), fov: 44 }; }
      case 'island': return { pos: V3(lerp(16, 13, k), 3.0, lerp(30, 27, k)), tgt: V3(-3, 6, -20), fov: 42 };
      case 'shelf': {
        const look = ramp(t, A.nobody - 0.2, s1, ease.inOut);
        return { pos: V3(lerp(58, -20, ease.inOut(k)), lerp(38, 32, k), lerp(84, 76, k)), tgt: L3(V3(lerp(12, -3, k), 5, -2), V3(-80, 25, -140), look), fov: 40 };
      }
      case 'split': {
        const push = ramp(t, A.until - 0.2, A.gear + 0.2, ease.inOut);
        const base = { pos: V3(lerp(18, 12, k), 44, lerp(46, 40, k)), tgt: V3(0, 12, -1) };
        const close = { pos: V3(6, 44, 22), tgt: V3(0.5, 8.5, -1.5) };
        return { pos: L3(base.pos, close.pos, push), tgt: L3(base.tgt, close.tgt, push), fov: lerp(36, 30, push) };
      }
      case 'xr': {
        const o = ramp(t, A.thirty - 0.4, s1, ease.inOut);
        const a = lerp(0.0, 0.85, o);
        const d = lerp(66, 82, o);
        return { pos: V3(Math.sin(a) * d, lerp(4, 10, o), Math.cos(a) * d), tgt: V3(0, 0, 0), fov: 36 };
      }
      case 'rice': {
        const c = riceShot.group.position.clone(), r = riceShot.r96;
        const tooth = V3(Math.cos(0.5) * r, 0.2, -Math.sin(0.5) * r).add(c);
        const toFile = ramp(t, A.allw - 0.35, A.allw + 0.3, ease.inOut);
        const toothF = riceShot.toothAt.clone().add(c);
        const tgt = L3(tooth, toothF, toFile);
        const pos = tgt.clone().add(V3(lerp(4.5, 3.6, k) - 3.0 * toFile, lerp(3.4, 2.8, k) + 4.2 * toFile, lerp(5.6, 5.0, k) - 0.5 * toFile));
        return { pos, tgt, fov: 32 };
      }
      case 'box': {
        const up = ramp(t, A.model - 0.3, A.skyw + 0.6, ease.inOut);
        return { pos: V3(lerp(30, 18, ease.inOut(k)), lerp(10, 4, k) - 6 * up, lerp(56, 60, k) + 22 * up), tgt: V3(0, lerp(-1, 1, k) + 14 * up, 0), fov: 36 + 6 * up };
      }
      case 'crankS': return { pos: V3(lerp(30, 27, k), lerp(9, 6, k), lerp(30, 27, k)), tgt: V3(6, 0.6, 1), fov: 34 };
      case 'dial': return { pos: V3(lerp(7, 3, k), lerp(4, 2, k), lerp(29, 26, k)), tgt: V3(0, 0.6, 3.9), fov: 34 };
      case 'saros': { const a = lerp(0.6, 0.25, ease.inOut(k)); return { pos: V3(-Math.sin(a) * 26, -6 + 3 * k, -Math.cos(a) * 26), tgt: V3(0, -7.4, -3.9), fov: 34 }; }
      case 'eclipse': return { pos: V3(0, 0, lerp(13, 11.5, k)), tgt: V3(0, 0, 0), fov: 30 };
      case 'orbit': { const c = orb.group.position; return { pos: c.clone().add(V3(lerp(1.2, 0.6, k), lerp(14.5, 15, k), lerp(8.5, 7.8, k))), tgt: c.clone().add(V3(0, 0, -1.8)), fov: 46 }; }
      case 'pinS': { const c = pinSlot.group.position.clone(); return { pos: c.clone().add(V3(lerp(12, 9, k), lerp(13, 11, k), lerp(40, 37, k))), tgt: c.clone().add(V3(-0.6, 3.6, 0.6)), fov: 38 }; }
      case 'olymp': { const g = V3(-GAMES.x, GAMES.y, BACK_Z); return { pos: g.clone().add(V3(lerp(-3.5, -2, k), lerp(2, 1, k), lerp(-14, -12, k))), tgt: g.clone().add(V3(0, -0.3, 0)), fov: 32 }; }
      case 'vanish': return { pos: V3(lerp(26, 20, k), lerp(8, 5, k), lerp(54, 62, k)), tgt: V3(0, 0, 0), fov: 36 };
      case 'clock': {
        const kk = ramp(t, s0, A.medieval + 0.4, ease.inOut);
        return { pos: L3(V3(0.5, 0.35, 2.3), V3(1.6, -0.3, 10.5), kk), tgt: L3(V3(0.1, 0.25, 0), V3(0, 0.9, 0), kk), fov: 38 };
      }
      case 'finS': {
        const land = ramp(t, A.waiting - 0.6, D, ease.inOut);
        const f0 = cameraFor('seabed', 0);
        return { pos: L3(V3(-0.55, 0.55, 1.35), f0.pos, land), tgt: L3(V3(0, 0.12, 0), f0.tgt, land), fov: lerp(42, f0.fov, land) };
      }
      default: return { pos: V3(30, 12, 62), tgt: V3(0, 0, 0), fov: 34 };
    }
  }

  // ================================================================== state per set
  let yearsNow = 0;
  const resetUni = () => { uni.uCorr.value = 0; uni.uEdge.value = 0; uni.uScanOn.value = 0; uni.uScan.value = -1e4; uni.uGhost.value = 1; uni.uDissolve.value = 0;
    uni.uCrack.value = 0; uni.uGlass.value = 0; uni.uHi.value = 0; uni.uVanish.value = 0; uni.uWood.value = 1; uni.uScanK.value = 300; uni.uBumpK.value = 0.012; uni.uDry.value = 0; uni.uCrackGlow.value = 0; };

  function updateSea(t, shot) {
    mount(heroSea);
    const u = tau(t);
    let lampOn = 1, aim = lampAim(u);
    if (shot === 'finS') lampOn = 1 - ramp(t, A.dark - 1.1, A.dark - 0.2) + ramp(t, A.waiting - 0.5, A.waiting + 0.4);
    if (shot === 'restore') { aim = lampAim(5); lampOn = 0.3; }
    const dim = shot === 'finS' ? ramp(t, A.dark - 1.2, A.dark - 0.1) - ramp(t, A.waiting - 0.3, A.findit + 0.3) : 0;
    sea.update(t, camera, { lampOn, lampPos: aim.pos, lampTgt: aim.tgt, raysK: 1, dim });
    lump.setSplit(0, false);
    let corr = 1, dissolve = 0, scanOn = 0, scan = -1e4, mode = 'ghost', lumpOn = true, rise = 0, ghost = 0, ks = 0;
    let years = 0.3 + 0.004 * u;
    if (shot === 'seabed') {
      ks = ramp(t, A.yrs + 0.35, A.computer + 0.3, ease.inOut);
      scanOn = ks > 0 ? 1 : 0;
      scan = lerp(HERO.y + 0.26, HERO.y - 0.26, ks);
      ghost = ramp(t, A.yrs + 0.35, A.computer + 0.2);
      years = 0.3 + 0.06 * Math.max(0, t - A.yrs);
    }
    if (shot === 'restore') {
      dissolve = ramp(t, S('restore') + 0.15, A.far + 0.1, ease.inOut); lumpOn = dissolve < 1;
      corr = 1 - ramp(t, A.far - 0.15, A.timew + 0.35, ease.inOut);
      mode = 'normal';
      rise = ramp(t, A.timew - 0.4, A.nothing + 0.6, ease.inOut);
      const spin = ramp(t, A.nothing - 0.2, A.thousand, ease.in);
      years = 0.3 + 0.05 * (t - S('restore')) + 3.2 * spin * Math.max(0, t - A.nothing + 0.2);
      uni.uEdge.value = Math.sin(Math.PI * clamp01((t - (A.far - 0.15)) / (A.timew + 0.5 - A.far)));
    }
    if (shot === 'rise') { corr = 1; mode = 'normal'; }
    if (shot === 'finS') {
      mode = 'normal';
      rise = 1 - ramp(t, S('finS'), A.oldest + 0.2, ease.inOut);
      corr = ramp(t, A.oldest - 0.4, A.dark, ease.inOut);
      dissolve = 1 - ramp(t, A.dark - 0.8, A.waiting - 0.1, ease.inOut);
      lumpOn = dissolve < 1;
      if (dissolve <= 0.001) mode = 'ghost';
    }
    yearsNow = years;
    heroSea.position.copy(HERO).add(V3(0, 0.12 * rise, 0));
    heroSea.rotation.set(lerp(-1.05, 0, rise), lerp(0.12, -0.25, rise), lerp(0.05, 0, rise));
    heroSea.scale.setScalar(0.01);
    if (shot === 'rise') { heroSea.position.set(0.05, 40.6 + (t - S('rise')) * 0.42, -0.55); heroSea.rotation.set(-1.4, 0.3, 0.1); }
    const ghostMode = mode === 'ghost';
    mach.group.visible = !ghostMode || ghost > 0.001;
    mach.set({ years, corr, mode: ghostMode ? 'ghost' : 'normal', caseOn: !ghostMode });
    mach.crank.visible = corr < 0.6;
    uni.uWood.value = 1 - ramp(corr, 0.35, 0.9);
    uni.uCorr.value = corr; uni.uDissolve.value = dissolve; uni.uScan.value = scan; uni.uScanOn.value = scanOn;
    uni.uGhost.value = ghost; uni.uGhostCol.value.set('#FFB45A').multiplyScalar(1.4);
    uni.uCrack.value = 0.45;
    uni.uCrackGlow.value = (shot === 'seabed' || shot === 'finS' || shot === 'restore') ? 0.55 + 0.3 * Math.sin(TAU * 9 * t / D) : 0;
    lump.group.visible = lumpOn;
    lump.mat.depthWrite = !(scanOn || dissolve > 0);
    scanDisc.position.set(HERO.x, scan, HERO.z); scanDisc.material.uniforms.uK.value = shot === 'seabed' && ks > 0.01 && ks < 0.99 ? 1 : 0;
    seaKey.intensity = shot === 'restore' ? 0.9 * ramp(t, S('restore'), A.far) : 0;
    seaKey.position.set(-0.35, 0.7, 0.6);
    sea.rope.visible = sea.surface.visible = shot === 'rise'; sea.hull.visible = false; sea.basket.visible = false;
    if (shot === 'rise') {
      sea.basket.position.copy(heroSea.position).add(V3(0, -0.12, 0));
      sea.rope.position.set(heroSea.position.x, heroSea.position.y + 22.06, heroSea.position.z);
    }
    sea.diver.group.visible = shot === 'seabed' || shot === 'rise' || shot === 'finS';
    if (shot === 'rise') { sea.diver.group.position.set(-1.3, 39.3 + (t - S('rise')) * 0.32, -2.2); sea.diver.group.rotation.set(-0.3, 0.9, 0.1); }
    else { sea.diver.group.position.set(-1.7, 2.2 + 0.05 * Math.sin(TAU * 3 * t / D), -4.6); sea.diver.group.rotation.set(0.45, 0.7, -0.15); }
    const sw = Math.sin(TAU * 2 * t / D);
    sea.diver.limbs.armL.rotation.x = -0.6 + 0.25 * sw; sea.diver.limbs.armR.rotation.x = -0.3 - 0.2 * sw;
    sea.diver.limbs.legL.rotation.x = 0.15 * sw; sea.diver.limbs.legR.rotation.x = -0.15 * sw;
    sea.bubbles.position.copy(sea.diver.group.position).add(V3(0, 1.8, 0));
  }

  function updateMuseum(t, shot) {
    mount(heroMus);
    mach.group.visible = false;
    lump.group.visible = true;
    heroMus.scale.setScalar(1);
    let day = 0.55, split = 0, crack = 0;
    if (shot === 'split') {
      const tl = ramp(t, S('split'), A.until - 0.1, ease.linear);           // the time-lapse runs until "until one day"
      day = tl < 1 ? ((t - S('split')) * 0.9 + 0.55) % 1 : 0.55;
      crack = ramp(t, A.lump, A.cracked + 0.4);
      split = ramp(t, A.cracked + 0.1, A.museum + 0.6, ease.inOut);
    }
    mus.update(t, { day });
    uni.uCrack.value = crack * (1 - split * 0.6);
    uni.uCorr.value = 0.82; uni.uBumpK.value = 0.6; uni.uDry.value = 1;
    lump.setSplit(split, shot === 'split');
    if (shot !== 'split') lump.setSplit(0, false);
    // "until one day someone spotted": a warm lamp comes in and the gear glints
    const lampK = shot === 'split' ? ramp(t, A.until - 0.2, A.spotted, ease.inOut) : 0;
    musLamp.intensity = 2600 * lampK;
    musLamp.position.set(lerp(60, 22, lampK), 32, lerp(40, 26, lampK));
    uni.uHi.value = shot === 'split' ? ramp(t, A.tiny - 0.1, A.gear + 0.1) * (0.8 + 0.2 * Math.sin(t * 9)) : 0;
  }

  function updateXray(t, shot) {
    mount(heroXr);
    lump.setSplit(0, false);
    lump.group.visible = true; mach.group.visible = true;
    const glass = ramp(t, S('xr') - 0.1, A.xrays + 0.45, ease.inOut);
    const ex = ramp(t, A.thirty - 0.2, A.gears1 + 0.6, ease.inOut);
    uni.uGlass.value = 1; uni.uScanOn.value = 1; uni.uScanK.value = 3;
    uni.uScan.value = lerp(24, -24, glass) + SETS.xray.position.y;
    uni.uGhost.value = 1; uni.uGhostCol.value.set('#9FD4FF').multiplyScalar(1.6);
    uni.uCorr.value = 1; uni.uBumpK.value = 0.6;
    lump.group.visible = ex < 0.6;
    lump.mat.depthWrite = false;
    lump.mesh.material.opacity = 1;
    mach.set({ years: 0.3 + (t - S('xr')) * 0.05, corr: 1, mode: 'ghost', explode: ex });
    mach.crank.visible = false;
    // after the scan the ghost needs no clipping: the whole machine shows
    if (glass >= 1) uni.uScanOn.value = ex > 0.5 ? 0 : 1;
    yearsNow = 0.3;
  }

  function updateStudio(t, shot) {
    mount(heroStudio);
    lump.group.visible = false;
    mach.group.visible = !['rice', 'pinS'].includes(shot);
    let years = 0.3 + 0.02 * (t - 30);
    let sky = 0, crankA = null, gamesAng = null, cell = null, cellGlow = 0, quarter = 1, qGlow = 0;
    if (shot === 'box') sky = ramp(t, A.model - 0.2, A.skyw + 0.4);
    if (shot === 'crankS' || shot === 'dial' || shot === 'saros') {
      sky = shot === 'dial' ? 1 : shot === 'crankS' ? 0.6 : 0.3;
      const t0 = S('crankS');
      years = 0.3 + 0.02 * (t0 - 30) + 0.035 * (t - t0) + 0.03 * Math.max(0, t - A.moved);
    }
    if (shot === 'saros') {
      const months = years * MONTHS_PER_YEAR;
      const cur = Math.floor(((months / 223) % 1) * 223);
      const next = GLYPHS.find((g) => g > cur + 1) ?? GLYPHS[0];
      cell = next; cellGlow = ramp(t, A.warned - 0.15, A.warned + 0.2) * (0.75 + 0.25 * Math.sin(t * 12));
    }
    if (shot === 'olymp') {
      // the games pointer steps once a year: four steps, landing on Olympia on "Olympic"
      const steps = [A.kept, A.four, A.between, A.olympic];
      let q = 1;
      for (const st of steps) q += ramp(t, st - 0.12, st + 0.12, (x) => { const y = ease.out(x); return y + Math.sin(x * Math.PI) * 0.08; });
      gamesAng = (q % 4) * TAU / 4 + TAU / 4 * 0;
      quarter = 1; qGlow = ramp(t, A.olympic, A.olympic + 0.25) * (0.8 + 0.2 * Math.sin(t * 10));
      years = 4 + 0.001 * t;
    }
    let vanish = 0;
    if (shot === 'vanish') { vanish = ramp(t, A.vanished - 0.35, E('vanish') - 0.1, ease.inOut); sky = 0; }
    yearsNow = years;
    heroStudio.position.set(0, 0, 0); heroStudio.rotation.set(0, 0, 0); heroStudio.scale.setScalar(1);
    mach.set({ years, corr: 0, mode: 'normal', crank: crankA ?? undefined, gamesAng, cell, cellGlow, quarter, quarterGlow: qGlow, monthOff: 0, vanish });
    mach.crank.visible = true;
    resetUni();
    uni.uVanish.value = vanish; uni.uWood.value = 1 - vanish;
    dust.material.uniforms.uV.value = vanish;
    dust.visible = vanish > 0;
    studio.setSky(sky, t, -years * TAU * 0.5 + 1.0, -years * TAU * MOON_RATE * 0.5 + 2.0);
    studio.key.intensity = 9000 * (1 - 0.6 * vanish);
    studio.backKey.intensity = shot === 'saros' || shot === 'olymp' ? 7000 : 0;
    // props
    riceShot.group.visible = shot === 'rice';
    if (shot === 'rice') riceShot.update(t, { fileK: ramp(t, A.allw - 0.3, A.allw + 0.2, ease.out), stroke: Math.max(0, t - A.allw) * 2.2, wheelA: 0 });
    pinSlot.group.visible = shot === 'pinS';
    if (shot === 'pinS') pinSlot.update((t - S('pinS')) * 2.3 - 0.8, { glow: ramp(t, A.pin - 0.1, A.pin + 0.2) - ramp(t, A.sliding + 0.4, A.slot) * 0.5 });
  }

  function updateCosmos(t, shot) {
    ecl.group.visible = shot === 'eclipse'; orb.group.visible = shot === 'orbit';
    if (shot === 'eclipse') ecl.update(lerp(0.12, 0.78, ramp(t, S('eclipse'), E('eclipse'), ease.linear) * 0.6 + ramp(t, S('eclipse'), A.ahead, ease.inOut) * 0.4), t);
    if (shot === 'orbit') { const M = TAU * (t - (A.speeds - 0.15)) / 3.6; orb.update(t, M); }
  }

  function updateClock(t) { clk.update(t, (t - S('clock')) * 0.12 + 0.3); }

  // ================================================================== overlays (top band y 240-700; captions 1330-1470)
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const hideLine = (ln) => setLine(ln, [{ x: 0, y: 0 }], 0);
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };
  const el = {
    plate: ov.el('', 'plate'),
    old: ov.el('2,000 YEARS OLD', 't mid2'), comp: ov.el('COMPUTER', 't big amb'),
    deep: ov.el('45 M DOWN', 't lab2'),
    nothing: ov.el('NOTHING LIKE IT FOR', 't mid2'), thou: ov.el('1,000+ YEARS', 't title amb'),
    y1901: ov.el('1901', 't xl'), place: ov.el('ANTIKYTHERA · GREECE', 't lab2'),
    rock: ov.el('JUST A ROCK?', 't mid2'),
    date: ov.el('1901', 't big'), dateLab: ov.el('DRYING OUT', 't lab2'),
    gear: ov.el('A GEAR!', 't big amb'), ring: ov.el('', 'ring'),
    xray: ov.el('X-RAY', 't lab2'), count: ov.el('30', 't xl amb'), countLab: ov.el('GEARS', 't mid2'),
    tooth: ov.el('TOOTH ≈ 1.5 MM', 't lab2'), rice: ov.el('GRAIN OF RICE', 't lab2'), hand: ov.el('CUT BY HAND', 't mid2 amb'),
    recon: ov.el('MODERN RECONSTRUCTION', 't lab2 dim'),
    shoe: ov.el('SHOEBOX-SIZED', 't mid2'), dimH: ov.el('34 CM', 't lab2'), dimW: ov.el('18 CM', 't lab2'),
    skyT: ov.el('A MODEL OF THE SKY', 't mid2 amb'),
    sun: ov.el('SUN', 't mid2 amb'), moon: ov.el('MOON', 't mid2'),
    ecl: ov.el('ECLIPSES', 't big amb'), eclLab: ov.el('PREDICTED YEARS AHEAD', 't lab2'),
    fast: ov.el('FAST', 't mid2 amb'), slow: ov.el('SLOW', 't mid2'), exag: ov.el('ORBIT SHAPE EXAGGERATED', 't lab2 dim'),
    pin: ov.el('PIN', 't mid2 amb'), slot: ov.el('SLOT', 't mid2'),
    yearN: ov.el('YEAR 1', 't mid2'), oly: ov.el('OLYMPICS', 't big amb'), olyLab: ov.el('EVERY 4 YEARS', 't lab2'),
    lost: ov.el('LOST', 't xl'), c1300: ov.el('1300s', 't big amb'), cLab: ov.el('ASTRONOMICAL CLOCKS · EUROPE', 't lab2'),
    gap: ov.el('1,400 YEARS LATER', 't mid2 amb'),
    dark: ov.el('2,000 YEARS IN THE DARK', 't mid2'),
  };
  const ln = { sun: ov.line(P.accent, 3), moon: ov.line(P.ink, 3), pin: ov.line(P.accent, 3), slot: ov.line(P.ink, 3), rice: ov.line(P.ink, 3), tooth: ov.line(P.ink, 3),
    dimH: ov.line(P.ink_dim, 3), dimW: ov.line(P.ink_dim, 3), fast: ov.line(P.accent, 3), slow: ov.line(P.ink, 3) };
  const W2 = (v) => toScreen(v, camera);
  const SP = (set, v) => W2(v.clone().add(SETS[set].position));
  const clampX = (e, x) => Math.max(40 + e.offsetWidth / 2, Math.min(1040 - e.offsetWidth / 2, x));

  function overlays(t, shot) {
    const o = (a, b, f) => fadeWin(t, a, b, f);
    place(el.plate, 540, 380, Math.max(o(A.yrs - 0.1, S('restore') - 0.1), o(A.nothing - 0.2, E('restore') - 0.05), o(A.y1901 - 0.2, E('island')),
      o(S('split'), E('split')), o(A.xrays - 0.2, E('xr')), o(A.shoebox - 0.2, A.skyw + 1.2), o(A.eclipses - 0.2, E('eclipse')),
      o(S('olymp') + 0.3, E('olymp')), o(A.vanished - 0.3, E('clock')), o(A.twok - 0.2, A.findit)) * 0.85);
    el.plate.style.transform = 'translate(0px, 0px)';
    // hook
    place(el.old, 540, 330, o(A.yrs - 0.05, S('restore') - 0.1), popScale(t, A.yrs - 0.05));
    place(el.comp, 540, 470, o(A.computer - 0.05, S('restore') - 0.1), popScale(t, A.computer - 0.05));
    place(el.deep, 540, 600, o(A.bottom + 0.1, S('restore') - 0.1));
    place(el.nothing, 540, 340, o(A.nothing - 0.1, E('restore') - 0.05), popScale(t, A.nothing - 0.1));
    place(el.thou, 540, 470, o(A.thousand - 0.15, E('restore') - 0.05), popScale(t, A.thousand - 0.15));
    // find
    place(el.y1901, 540, 400, o(A.y1901 - 0.15, E('rise') + 0.4), popScale(t, A.y1901 - 0.15));
    place(el.place, 540, 380, o(A.antik - 0.1, E('island')), popScale(t, A.antik - 0.1));
    place(el.rock, 540, 380, o(A.green - 0.1, E('shelf')), popScale(t, A.green - 0.1));
    // crack: the date runs 1901 -> 1902 through the time-lapse
    const dk = ramp(t, A.lump, A.until - 0.2, ease.inOut);
    el.date.textContent = dk < 0.98 ? (dk < 0.5 ? '1901' : '1902') : 'MAY 1902';
    el.dateLab.textContent = dk < 0.98 ? 'THE LUMP DRIES AND CRACKS' : 'NATIONAL MUSEUM, ATHENS';
    place(el.date, 540, 360, o(A.lump - 0.2, A.gear - 0.2), dk >= 0.98 ? popScale(t, A.until - 0.2) : null);
    place(el.dateLab, 540, 480, o(A.lump - 0.1, A.gear - 0.2));
    place(el.gear, 540, 380, o(A.gear - 0.1, E('split')), popScale(t, A.gear - 0.1));
    if (shot === 'split' && t > A.tiny - 0.3) {
      const g = SP('museum', lump.gear.getWorldPosition(V3(0, 0, 0)).sub(SETS.museum.position).add(V3(0, 0, 0)));
      const gp = lump.gear.localToWorld(V3(Math.cos(-0.9) * 6.4, Math.sin(-0.9) * 6.4, 0)); const s = W2(gp);
      const k2 = ramp(t, A.tiny - 0.2, A.gear + 0.1, ease.out);
      ov.place(el.ring, s.x, s.y, { anchor: 'c', opacity: fadeWin(t, A.tiny - 0.2, E('split')) }); el.ring.style.transform += ` scale(${lerp(2.2, 0.9, k2).toFixed(3)})`;
    } else el.ring.style.opacity = 0;
    // x-ray
    place(el.xray, 540, 300, o(A.xrays - 0.1, A.thirty - 0.2));
    const cn = Math.max(1, Math.round(lerp(1, 30, ramp(t, A.thirty - 0.15, A.gears1 + 0.35, ease.out))));
    el.count.textContent = String(cn);
    place(el.count, 540, 400, o(A.thirty - 0.15, E('xr')), cn === 30 ? popScale(t, A.gears1 + 0.35) : null);
    place(el.countLab, 540, 540, o(A.thirty - 0.1, E('xr')));
    // rice
    if (shot === 'rice') {
      const rp = riceShot.rice.getWorldPosition(V3(0, 0, 0)), rs = W2(rp);
      const tp = riceShot.wheel.localToWorld(V3(Math.cos(0.32) * riceShot.r96, Math.sin(0.32) * riceShot.r96, 0.1)), ts = W2(tp);
      const ro = o(A.grain - 0.1, A.allw - 0.1), to = o(A.teeth - 0.05, A.allw - 0.1);
      place(el.tooth, 540, 380, to); setLine(ln.tooth, [{ x: 540, y: 420 }, { x: ts.x, y: ts.y - 20 }], to);
      place(el.rice, clampX(el.rice, rs.x), 1180, ro); setLine(ln.rice, [{ x: clampX(el.rice, rs.x), y: 1150 }, { x: rs.x, y: rs.y + 20 }], ro);
    } else { el.tooth.style.opacity = el.rice.style.opacity = 0; hideLine(ln.tooth); hideLine(ln.rice); }
    place(el.hand, 540, 380, o(A.allw - 0.1, E('rice')), popScale(t, A.allw - 0.1));
    // the machine
    place(el.recon, 540, 1640, Math.max(o(S('box') + 0.2, E('saros')), o(S('pinS') + 0.2, E('olymp'))) * 0.9);
    place(el.shoe, 540, 340, o(A.shoebox - 0.1, A.model - 0.15), popScale(t, A.shoebox - 0.1));
    if (shot === 'box' && t < A.model + 0.2) {
      const oo = o(A.shoebox, A.model - 0.15);
      const cnr = (x, y, z) => SP('studio', V3(x, y, z));
      const a = cnr(10.6, 17, 4.5), b = cnr(10.6, -17, 4.5), c = cnr(-9, -17, 6.2), d = cnr(9, -17, 6.2);
      setLine(ln.dimH, [a, b], oo); setLine(ln.dimW, [c, d], oo);
      place(el.dimH, clampX(el.dimH, (a.x + b.x) / 2 + 70), (a.y + b.y) / 2, oo); place(el.dimW, (c.x + d.x) / 2, Math.min(1290, (c.y + d.y) / 2 + 45), oo);
    } else { hideLine(ln.dimH); hideLine(ln.dimW); el.dimH.style.opacity = el.dimW.style.opacity = 0; }
    place(el.skyT, 540, 360, o(A.model - 0.1, E('box')), popScale(t, A.model - 0.1));
    if (shot === 'dial') {
      const sp = mach.sunP.localToWorld(V3(0, 6.0, 0.6)), mp = mach.moonBall.getWorldPosition(V3(0, 0, 0));
      const ss = W2(sp), ms = W2(mp);
      const so = o(A.sunw - 0.1, E('dial')), mo = o(A.moonw - 0.1, E('dial'));
      const lx = clampX(el.sun, ss.x + (ss.x < 540 ? 150 : -150)), ly = Math.max(260, Math.min(1250, ss.y + (ss.y < 960 ? 150 : -150)));
      place(el.sun, lx, ly, so, popScale(t, A.sunw - 0.1)); setLine(ln.sun, [{ x: lx, y: ly + (ss.y < ly ? -30 : 30) }, { x: ss.x, y: ss.y }], so);
      const mx = clampX(el.moon, ms.x + (ms.x < 540 ? 170 : -170)), my = Math.max(260, Math.min(1250, ms.y - 160));
      place(el.moon, mx, my, mo, popScale(t, A.moonw - 0.1)); setLine(ln.moon, [{ x: mx, y: my + 30 }, { x: ms.x, y: ms.y }], mo);
    } else { el.sun.style.opacity = el.moon.style.opacity = 0; hideLine(ln.sun); hideLine(ln.moon); }
    place(el.ecl, 540, 360, o(A.eclipses - 0.1, E('eclipse')), popScale(t, A.eclipses - 0.1));
    place(el.eclLab, 540, 480, o(A.ahead - 0.3, E('eclipse')));
    // orbit
    if (shot === 'orbit') {
      const pp = SP('cosmos', orb.group.localToWorld(keplerPos(0)).sub(SETS.cosmos.position));
      const ap = SP('cosmos', orb.group.localToWorld(keplerPos(Math.PI)).sub(SETS.cosmos.position));
      const fo = o(A.speeds - 0.1, E('orbit')), so2 = o(A.slows - 0.1, E('orbit'));
      place(el.fast, clampX(el.fast, pp.x + 170), pp.y, fo, popScale(t, A.speeds - 0.1));
      place(el.slow, clampX(el.slow, ap.x - 170), ap.y, so2, popScale(t, A.slows - 0.1));
      place(el.exag, 540, 1640, o(S('orbit') + 0.3, E('orbit')) * 0.9);
    } else { el.fast.style.opacity = el.slow.style.opacity = el.exag.style.opacity = 0; }
    if (shot === 'pinS') {
      const pw = W2(pinSlot.pin.localToWorld(V3(0, 0.8, 0))), sw2 = W2(pinSlot.slot.localToWorld(V3(0.6, 0, 0.4)));
      const po = o(A.pin - 0.1, E('pinS')), so3 = o(A.slot - 0.15, E('pinS'));
      place(el.pin, 300, 400, po, popScale(t, A.pin - 0.1)); setLine(ln.pin, [{ x: 300, y: 440 }, { x: pw.x, y: pw.y }], po);
      place(el.slot, 790, 400, so3, popScale(t, A.slot - 0.15)); setLine(ln.slot, [{ x: 790, y: 440 }, { x: sw2.x, y: sw2.y }], so3);
    } else { el.pin.style.opacity = el.slot.style.opacity = 0; hideLine(ln.pin); hideLine(ln.slot); }
    // games
    const yN = 1 + [A.kept, A.four, A.between].filter((x) => t >= x - 0.05).length;
    el.yearN.textContent = `YEAR ${yN}`;
    place(el.yearN, 540, 360, o(A.kept - 0.15, A.olympic - 0.1), popScale(t, [A.kept, A.four, A.between].filter((x) => t >= x - 0.05).pop() ?? A.kept));
    place(el.oly, 540, 370, o(A.olympic - 0.1, E('olymp')), popScale(t, A.olympic - 0.1));
    place(el.olyLab, 540, 490, o(A.olympic, E('olymp')));
    // lost
    place(el.lost, 540, 400, o(A.vanished - 0.15, E('vanish')), popScale(t, A.vanished - 0.15));
    place(el.c1300, 540, 360, o(A.medieval - 0.15, E('clock')), popScale(t, A.medieval - 0.15));
    place(el.cLab, 540, 470, o(A.medieval, A.fourteen - 0.1));
    place(el.gap, 540, 480, o(A.fourteen - 0.1, E('clock')), popScale(t, A.fourteen - 0.1));
    place(el.dark, 540, 380, o(A.twok - 0.1, A.waiting));
  }

  // ================================================================== update
  let curShot = 'seabed';
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    curShot = shot;
    const setName = setOf(shot);
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    scene.fog = null; scene.background = null; scene.environment = env; scene.environmentIntensity = 1.0;
    resetUni();
    uni.uT.value = t;
    if (setName === 'sea') { scene.fog = seaFog; scene.environment = room; scene.environmentIntensity = 0.22; updateSea(t, shot); }
    if (setName === 'island') { scene.environment = room; scene.environmentIntensity = 0.4; isl.update(t, D); }
    if (setName === 'museum') { scene.environment = room; scene.environmentIntensity = 0.25; updateMuseum(t, shot); }
    if (setName === 'xray') updateXray(t, shot);
    if (setName === 'studio') updateStudio(t, shot);
    if (setName === 'cosmos') { scene.background = new THREE.Color('#000000'); updateCosmos(t, shot); }
    if (setName === 'clock') { scene.environment = room; scene.environmentIntensity = 0.22; updateClock(t); }
    scene.updateMatrixWorld(true);
    if (setName === 'museum') lump.setSplit(shot === 'split' ? ramp(t, A.cracked + 0.1, A.museum + 0.6, ease.inOut) : 0, shot === 'split');
    let cam = cameraFor(shot, t);
    if (Q.has('cam')) { const c = Q.get('cam').split(',').map(Number); cam = { pos: V3(c[0], c[1], c[2]), tgt: V3(c[3], c[4], c[5]), fov: c[6] || 34 }; }
    const G = SETS[setName].position;
    camera.position.copy(cam.pos).add(G); camera.fov = cam.fov;
    const near = { sea: 0.01, island: 0.3, museum: 0.5, xray: 0.5, studio: 0.3, cosmos: 0.05, clock: 0.05 }[setName];
    const far = { sea: 1200, island: 9000, museum: 4000, xray: 3000, studio: 8000, cosmos: 1000, clock: 1000 }[setName];
    camera.near = near; camera.far = far;
    camera.updateProjectionMatrix(); camera.lookAt(cam.tgt.clone().add(G)); camera.updateMatrixWorld(true);
    if (!opt.sub && !Q.has('cover')) overlays(t, shot);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 600)); } }); return out; };
  window.dbg = { cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(3)), tgt: c.tgt.toArray().map((v) => +v.toFixed(3)) }; } };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.02, vignette: 0.32, exposure: 1.0, bloom: Number(Q.get('bloom') ?? 0.18), bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      const K = Math.max(1, Number(Q.get('blur') ?? 3));
      for (const [a, b] of [[A.nothing - 0.3, E('restore')], [S('xr'), E('xr')], [S('crankS'), E('crankS')], [S('orbit'), E('orbit')], [S('olymp'), E('olymp')], [A.vanished - 0.4, E('vanish')]]) if (t > a && t < b) return K;
      return 1;
    },
    look(t) {
      const shot = shotAt(t)[0], set = setOf(shot);
      if (Q.has('focus')) return { dof: { focus: Number(Q.get('focus')), range: Number(Q.get('range') ?? 10), max: 12 } };
      if (Q.has('nodof')) return {};
      const c = cameraFor(shot, t), f = c.pos.distanceTo(c.tgt);
      if (set === 'sea' && shot !== 'rise') return { dof: { focus: f, range: 0.6 * f, max: 10 } };
      if (shot === 'rice') return { dof: { focus: f, range: 0.25 * f, max: 14 } };
      if (shot === 'split' || shot === 'shelf') return { dof: { focus: f, range: 0.5 * f, max: 10 } };
      if (['dial', 'olymp', 'pinS', 'crankS', 'saros'].includes(shot)) return { dof: { focus: f, range: 0.55 * f, max: 9 } };
      return {};
    },
  };
}

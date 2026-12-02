// scenes/3d/Liberty.js -- the Statue of Liberty Short (v2) as one 3D world, cut on the words:
//   harbor   New York harbour. A storm in the hook and at the end (heavy cloud torn open by the low sun, rain, a
//            lightning flash, a rough sea, the statue swaying, shown exaggerated and labelled); golden light in the
//            middle. The statue is the baked, detailed model (lib/liberty_sdf.js -> tools/bake_statue.mjs). Her skin is
//            cut away by a window facing the camera, with a glowing copper edge, to show Eiffel's iron pylon and the
//            armature that follows her robe. The Eiffel Tower (1889) rises behind her at true scale as a golden ghost; a
//            ghost 15-storey building rises beside her; sand fills her (the first plan); the pylon appears as Eiffel's
//            blueprint; the wind pushes on her like a sail; the frame bends with her; the strap points light up; the
//            bars rust (one flaw) and are replaced with stainless steel.
//   bench    a workshop bench (y = -1000): her skin beside two pennies; a copper strap on an iron bar that slides, and
//            then rusts in wet salt air and thins to a third.
// Everything is a pure function of t. The hook camera, the storm, the sway and the sea are continuous over the loop:
// the last seconds use tau = t - D, so the final frame flows into frame 0.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry } from '/scenes/3d/lib/common.js';
import { buildSky, buildOcean } from '/scenes/3d/lib/ocean.js';
import { buildStatue, S } from '/scenes/3d/lib/statue.js';
import { buildIsland, buildSkyline, buildEiffelGhost, PED_TOP } from '/scenes/3d/lib/harbor.js';
import { buildBench } from '/scenes/3d/lib/bench.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, W / HH, 0.1, 12000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);

  // ================================================================== the harbour: golden light and the storm
  const GOLD = { top: '#3567A8', mid: '#9DBBD8', low: '#F2C48C', haze: '#E7C7A2', sun: '#FFD3A0', sunDir: V3(0.62, 0.3, 0.72).normalize(),
    deep: '#123F52', shallow: '#3C8C8A', amp: 0.55, cloud: 1.0, fogDist: 3400 };
  const STORM = { top: '#1E242C', mid: '#4A535D', low: '#8A8476', haze: '#5F666C', sun: '#FFC98A', deep: '#0B2430', shallow: '#2B4E52', amp: 1.5 };
  const SETS = { harbor: new THREE.Group(), bench: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.bench.position.set(0, -1000, 0);
  let envSky;
  { const s = new THREE.Scene(); const sk = buildSky(GOLD); sk.onBeforeRender = () => {}; s.add(sk); envSky = pmrem.fromScene(s, 0.02, 0.1, 10000).texture; }
  const sky = buildSky(GOLD); SETS.harbor.add(sky);
  const ocean = buildOcean({ ...GOLD }); SETS.harbor.add(ocean);
  const OU = ocean.material.uniforms, SU = sky.material.uniforms;
  OU.uShip.value.set(0, 0, 1, 0); OU.uShip2.value.set(0, 0, 0, -1); OU.uLandBox.value.w = 0;
  OU.uCalm.value.set(0, 0, 260, 0.5);
  const sun = new THREE.DirectionalLight(col(GOLD.sun), 3.4); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.05; SETS.harbor.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(col('#A9C3E0'), col('#6A5A44'), 0.75); SETS.harbor.add(hemi);
  const bolt = new THREE.DirectionalLight(col('#CFE0FF'), 0); bolt.position.set(-200, 300, -150); SETS.harbor.add(bolt, bolt.target);
  const rim = new THREE.DirectionalLight(col('#9FB4C8'), 0); rim.position.set(150, 120, -260); SETS.harbor.add(rim, rim.target);
  const island = buildIsland(P); SETS.harbor.add(island.group);
  const sky1 = buildSkyline(P); sky1.group.position.set(2050, 0, -2600); sky1.group.rotation.y = 0.68; SETS.harbor.add(sky1.group);
  const ghost = buildEiffelGhost(); ghost.mesh.position.set(330, 0, -420); ghost.mesh.rotation.y = 0.5; SETS.harbor.add(ghost.mesh);
  const cA = col('#000'), cB = col('#000'), tmpC = col('#000');
  function weather(sv) {
    const L = (k) => tmpC.set(GOLD[k]).lerp(cB.set(STORM[k]), sv).clone();
    for (const Ux of [OU, SU]) {
      Ux.uTop.value.copy(L('top')); Ux.uMid.value.copy(L('mid')); Ux.uLow.value.copy(L('low')); Ux.uHaze.value.copy(L('haze'));
      Ux.uSunCol.value.copy(L('sun')); Ux.uStorm.value = sv;
    }
    OU.uDeep.value.copy(L('deep')); OU.uShallow.value.copy(L('shallow')); OU.uAmp.value = lerp(GOLD.amp, STORM.amp, sv);
    OU.uFogCol.value.copy(L('haze'));
    sun.color.copy(L('sun')); sun.intensity = lerp(3.4, 1.35, sv);
    hemi.color.set('#A9C3E0').lerp(cA.set('#8C98A6'), sv); hemi.groundColor.set('#6A5A44').lerp(cA.set('#3A3C3C'), sv); hemi.intensity = lerp(0.75, 1.05, sv);
    rim.intensity = 1.4 * sv;
    scene.fog = new THREE.Fog(L('haze'), lerp(700, 260, sv), lerp(3600, 1900, sv));
    scene.environmentIntensity = lerp(0.9, 0.55, sv);
    sky1.mat.transparent = true; sky1.mat.opacity = 1 - sky1Fade(sv); sky1.group.visible = sv < 0.97;
  }
  const sky1Fade = (sv) => Math.min(1, sv * 1.4);

  // ---- the statue
  const st = await buildStatue(P, { rnd: mulberry(5) });
  st.group.position.set(0, PED_TOP, 0);
  st.U.uOrigin.value.set(0, PED_TOP, 0);
  SETS.harbor.add(st.group);
  const U = st.U;
  const SL = (x, y, z) => V3(x, y + PED_TOP, z);
  const inLamp = new THREE.PointLight('#FFB774', 0, 40, 1.6); inLamp.position.set(0.6, 16, -0.6); st.group.add(inLamp);
  const inLamp2 = new THREE.PointLight('#FFB774', 0, 30, 1.6); inLamp2.position.set(-1.5, 30, -0.6); st.group.add(inLamp2);

  // ---- wind streaks (the sail, the storm) and rain
  const windU = { uT: { value: 0 }, uOn: { value: 0 } };
  const wind = (() => {
    const N = 320, rnd = mulberry(77), p = new Float32Array(N * 2 * 3), r = new Float32Array(N * 2 * 4), e = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const a = [rnd(), rnd(), rnd(), rnd()]; for (let k = 0; k < 2; k++) { r.set(a, (i * 2 + k) * 4); e[i * 2 + k] = k; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(r, 4)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: windU,
      vertexShader: `attribute vec4 aR; attribute float aE; uniform float uT; varying float vA; uniform float uOn;
        void main(){ float ph = fract(aR.x + uT * (0.35 + 0.25 * aR.y));
          vec3 p = vec3(mix(-90., 90., ph) + aE * (10. + 14. * aR.w), PED_Y + aR.y * 60. - 8. + 1.5 * sin(uT * 2. + aR.z * 9. + aE), mix(-30., 40., aR.z));
          vA = uOn * smoothstep(0., 0.15, ph) * smoothstep(1., 0.8, ph) * (0.3 + 0.7 * aR.w);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`.replace('PED_Y', PED_TOP.toFixed(1)),
      fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(vec3(1.0, 0.95, 0.88) * vA * 0.6, vA); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; return l;
  })();
  SETS.harbor.add(wind);
  const rainU = { uT: { value: 0 }, uOn: { value: 0 }, uCam: { value: new THREE.Vector3() } };
  const rain = (() => {
    const N = 6000, rnd = mulberry(91), p = new Float32Array(N * 2 * 3), r = new Float32Array(N * 2 * 4), e = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const a = [rnd(), rnd(), rnd(), rnd()]; for (let k = 0; k < 2; k++) { r.set(a, (i * 2 + k) * 4); e[i * 2 + k] = k; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(r, 4)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: rainU,
      vertexShader: `attribute vec4 aR; attribute float aE; uniform float uT; uniform vec3 uCam; varying float vA; uniform float uOn;
        void main(){
          // a box of rain that travels with the camera (world-aligned cells, so it never pops); periodic in t
          vec3 box = vec3(90., 70., 90.);
          vec3 base = (aR.xyz - 0.5) * box;
          float fall = 21. + 6. * aR.w;
          vec3 p = base + vec3(0.35, -1., 0.12) * fall * uT;
          p = mod(p - uCam + box * 0.5, box) - box * 0.5 + uCam;
          p += vec3(0.35, -1., 0.12) * aE * (1.6 + 1.2 * aR.w);
          float dc = length(p - uCam);
          vA = uOn * (0.25 + 0.75 * aR.w) * smoothstep(3., 9., dc) * (1. - smoothstep(35., 55., dc));
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`,
      fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(vec3(0.78, 0.84, 0.92) * vA * 0.42, vA); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; l.renderOrder = 8; return l;
  })();
  SETS.harbor.add(rain);

  // ---- a ghost 15-storey building beside her (3.07 m a floor = 46 m)
  const ghostBldU = { uFloors: { value: 0 } };
  const ghostBld = (() => {
    const g = new THREE.Group();
    const pts = [], fl = [];
    const Wd = 11, Dp = 11, FH = 46 / 15;
    for (let k = 0; k <= 15; k++) {
      const y = k * FH;
      const c = [[-Wd / 2, -Dp / 2], [Wd / 2, -Dp / 2], [Wd / 2, Dp / 2], [-Wd / 2, Dp / 2]];
      for (let i = 0; i < 4; i++) { const a = c[i], b = c[(i + 1) % 4]; pts.push(a[0], y, a[1], b[0], y, b[1]); fl.push(k, k); }
      if (k < 15) for (let i = 0; i < 4; i++) {
        const a = c[i]; pts.push(a[0], y, a[1], a[0], y + FH, a[1]); fl.push(k, k + 1);
        // window mullions on each face
        const b = c[(i + 1) % 4];
        for (let m = 1; m < 5; m++) { const u = m / 5; const x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u; pts.push(x, y, z, x, y + FH, z); fl.push(k, k + 1); }
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); geo.setAttribute('aF', new THREE.Float32BufferAttribute(fl, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: ghostBldU,
      vertexShader: 'attribute float aF; varying float vF; void main(){ vF = aF; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uFloors; varying float vF; void main(){ if (vF > uFloors + 0.001) discard; float front = smoothstep(1.2, 0., uFloors - vF); gl_FragColor = vec4(vec3(0.55, 0.9, 1.0) * (1.3 + 2.5 * front), 1.); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const lines = new THREE.LineSegments(geo, mat); lines.frustumCulled = false; g.add(lines);
    const box = new THREE.Mesh(new THREE.BoxGeometry(Wd, 46, Dp).translate(0, 23, 0), new THREE.ShaderMaterial({
      uniforms: ghostBldU,
      vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform float uFloors; varying float vY; void main(){ if (vY > uFloors * 46. / 15. + 0.01) discard; gl_FragColor = vec4(vec3(0.2, 0.45, 0.6) * 0.18, 1.); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    }));
    g.add(box);
    return g;
  })();
  ghostBld.position.set(17, PED_TOP, -2); SETS.harbor.add(ghostBld);

  // ================================================================== the bench
  const bench = buildBench(P); SETS.bench.add(bench.group);
  const BW = (v) => SETS.bench.localToWorld(v.clone());
  const penAt = (x, y, z) => BW(V3(x, y, z));
  const strapAt = (x, y, z) => BW(V3(1.4 + x, 0.2 + y, z));

  // ================================================================== cameras
  function orbit(phi, r, y, ty, fov = 36) {
    return { pos: SL(-Math.sin(phi) * r, y, Math.cos(phi) * r), tgt: SL(0, ty, 0), fov };
  }
  // the hook: a low camera looking up at her in the storm, pushing in slowly (tau keeps it continuous over the loop)
  function hookCam(ta) {
    const phi = 0.5 + 0.011 * ta, r = 74 - 1.35 * ta;
    return { pos: SL(-Math.sin(phi) * r, 6.0 + 0.35 * ta, Math.cos(phi) * r), tgt: SL(0, 25.5 + 0.12 * ta, 0), fov: 38 };
  }
  const mixCam = (a, b, k) => ({ pos: a.pos.clone().lerp(b.pos, k), tgt: a.tgt.clone().lerp(b.tgt, k), fov: lerp(a.fov, b.fov, k) });
  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0)), ue = ease.inOut(u);
    switch (name) {
      case 'hook': return hookCam(tau(t));
      case 'etower': {
        const a = { pos: V3(-420, 110, 560), tgt: V3(60, 70, -150), fov: 36 };
        const b = { pos: V3(-560, 150, 760), tgt: V3(140, 120, -220), fov: 36 };
        return mixCam(a, b, ue);
      }
      case 'height': return orbit(lerp(0.95, 0.86, ue), lerp(150, 162, ue), 20, 22);
      case 'hollow': return orbit(lerp(-0.36, -0.28, ue), lerp(80, 74, ue), 23, 22);
      case 'pennies': return { pos: penAt(lerp(0.003, 0.001, ue), lerp(0.02, 0.017, ue), lerp(0.175, 0.155, ue)), tgt: penAt(0.0, 0.0016, 0.0), fov: 30 };
      case 'slump': return orbit(lerp(0.42, 0.5, ue), 150, 22, 21);
      case 'sandS': return orbit(lerp(0.55, 0.72, ue), lerp(74, 68, ue), 24, 13.5);
      case 'toEiffel': return orbit(lerp(0.72, 0.86, ue), lerp(66, 60, ue), 21, 19, 38);
      case 'sail': return orbit(lerp(0.12, 0.2, ue), lerp(150, 140, ue), 18, 22);
      case 'bendS': return orbit(lerp(0.42, 0.56, ue), lerp(66, 62, ue), 22, 22, 38);
      case 'pylonS': return orbit(lerp(0.92, 0.82, ue), lerp(46, 44, ue), lerp(9, 19, ue), lerp(11, 19, ue), 38);
      case 'bars': return orbit(lerp(0.82, 0.72, ue), lerp(44, 48, ue), lerp(18, 26, ue), lerp(18, 24, ue), 38);
      case 'strap': return { pos: strapAt(lerp(0.3, 0.24, ue), lerp(0.14, 0.11, ue), lerp(0.55, 0.45, ue)), tgt: strapAt(0.02, 0.0, 0.03), fov: 36 };
      case 'dots': return orbit(lerp(-0.62, -0.5, ue), lerp(96, 90, ue), 26, 22);
      case 'swayS': return orbit(lerp(0.18, 0.24, ue), 150, 22, 23);
      case 'flawS': return orbit(lerp(1.1, 1.22, ue), lerp(42, 40, ue), 15, 14, 38);
      case 'rust': return { pos: strapAt(lerp(0.22, 0.17, ue), lerp(0.1, 0.17, ue), lerp(0.36, 0.22, ue)), tgt: strapAt(0.08, 0.0, 0.03), fov: 36 };
      case 'fix': return orbit(lerp(1.18, 1.36, ue), lerp(46, 50, ue), lerp(13, 22, ue), lerp(12, 19, ue), 38);
      case 'close': {
        const a = orbit(lerp(1.36, 1.5, ue), lerp(52, 60, ue), 22, 20, 38);
        return mixCam(a, hookCam(tau(t)), ease.inOut(ramp(t, A.still - 0.2, A.nexttime + 0.4, ease.linear)));
      }
    }
    return hookCam(0);
  }
  const setOf = (name) => (['pennies', 'strap', 'rust'].includes(name) ? 'bench' : 'harbor');

  // ================================================================== overlays
  const el = {
    scrim: ov.el('', ''),
    exagH: ov.el('SWAY EXAGGERATED ×20', 't label dim'),
    skel: ov.el('AN IRON SKELETON', 't small'),
    eiffel1: ov.el('GUSTAVE EIFFEL', 't mid'),
    etower: ov.el('THE EIFFEL TOWER · 1889', 't small'), etowerL: ov.el('HIS COMPANY BUILT IT · TRUE SCALE', 't label'),
    floors: ov.el('15', 't big'), floorsL: ov.el('STORIES · 46 M', 't label'),
    hollow: ov.el('HOLLOW', 't mid'),
    mm24: ov.el('2.4 MM', 't small'), mm24L: ov.el('HER COPPER SKIN', 't label'),
    mm30: ov.el('3.0 MM', 't small'), mm30L: ov.el('TWO PENNIES', 't label'),
    noFrame: ov.el("CAN'T HOLD ITSELF UP", 't small acc'), exag1: ov.el('EXAGGERATED', 't label dim'),
    plan1: ov.el('PLAN 1', 't label'), sandT: ov.el('FILL HER WITH SAND', 't small'),
    y1879: ov.el('1879', 't big acc'), y1879L: ov.el('ITS ENGINEER, VIOLLET-LE-DUC, DIES', 't label'),
    jobTo: ov.el('THE JOB GOES TO', 't label'), eiffel2: ov.el('GUSTAVE EIFFEL', 't mid'),
    windT: ov.el('HARBOR WIND', 't small'), sailT: ov.el('LIKE WIND ON A SAIL', 't label'),
    stiff: ov.el('STIFF', 't mid acc strike'), bendT: ov.el('A SKELETON THAT BENDS', 't small'),
    pylon: ov.el('IRON PYLON', 't small'), pylonL: ov.el('IN HER MIDDLE', 't label'),
    bars: ov.el('THIN IRON BARS', 't small'), barsL: ov.el('FOLLOWING THE FOLDS', 't label'),
    strapT: ov.el('A COPPER STRAP', 't small'), strapL: ov.el('THE SKIN HANGS FROM IT', 't label'),
    n1500: ov.el('1,500', 't big'), n1500L: ov.el('COPPER STRAPS', 't label'),
    in3: ov.el('UP TO 3 IN', 't small'), exag2: ov.el('SWAY SHOWN ×20', 't label dim'),
    flaw: ov.el('ONE FLAW', 't mid acc'),
    wetT: ov.el('WET IRON + COPPER', 't small'), rustsT: ov.el('THE IRON RUSTS AWAY', 't small acc'),
    year: ov.el('1886', 't big'), yearL: ov.el('A CENTURY LATER', 't label'),
    third: ov.el('A THIRD LEFT', 't mid acc'),
    y1984: ov.el('1984 – 86', 't mid'), steel: ov.el('STAINLESS STEEL', 't small'), steelL: ov.el('REPLACED ONE BY ONE', 't label'),
    still: ov.el("EIFFEL'S PYLON", 't small'), stillL: ov.el('STILL STANDING', 't label'),
  };
  el.floors.style.color = P.cool; el.n1500.style.color = P.cool; el.steel.style.color = P.good; el.etower.style.color = P.gold;
  el.eiffel1.style.color = P.gold; el.eiffel2.style.color = P.gold; el.still.style.color = P.gold; el.bendT.style.color = P.good;
  Object.assign(el.scrim.style, { width: '1080px', height: '780px', background: 'linear-gradient(rgba(4,8,12,0.5), rgba(4,8,12,0.28) 52%, rgba(4,8,12,0))' });
  el.scrim.parentNode.insertBefore(el.scrim, el.scrim.parentNode.firstChild);
  const leaders = { skel: ov.line(P.ink, 4), pylon: ov.line(P.ink, 4), bars: ov.line(P.ink, 4), sheet: ov.line(P.ink, 4), pen: ov.line(P.ink, 4),
    strap: ov.line(P.ink, 4), in3: ov.line(P.ink, 4) };
  const arrows = Array.from({ length: 5 }, () => ov.line('#FFF6E8', 7));
  const heads = Array.from({ length: 5 }, () => ov.line('#FFF6E8', 7));
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const hideLine = (ln) => setLine(ln, [{ x: 0, y: 0 }], 0);
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.28) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };
  const scr = (v) => toScreen(v, camera);
  const clampX = (x) => Math.max(230, Math.min(850, x));
  function pin(e, ln, world, y, o, pop, fx = null) {
    if (o <= 0) { e.style.opacity = 0; hideLine(ln); return; }
    const s = scr(world), x = fx ?? clampX(s.x);
    place(e, x, y, o, pop);
    setLine(ln, [{ x, y: y + 42 }, { x: s.x, y: s.y }], o);
  }

  // ================================================================== state per shot
  const stormOf = (t, name) => {
    if (name === 'hook' || name === 'etower') return 1;
    if (name === 'close') return ramp(t, A.swayagain - 0.5, A.rolls_e + 0.35, ease.inOut);
    return 0;
  };
  // the storm sway: periodic in tau, exaggerated (labelled on screen); amplitude follows the storm
  const swayOf = (t, sv) => 1.7 * sv * Math.sin(2 * Math.PI * tau(t) / 2.9);
  const flashOf = (t) => {
    let f = 0;
    for (const t0 of [A.stormw + 0.08, A.storm2 + 0.1]) { const x = t - t0; if (x > 0 && x < 1.2) f += Math.exp(-x * 9) + 0.7 * (x > 0.14 ? Math.exp(-(x - 0.14) * 12) : 0); }
    return f;
  };
  function statueState(t, name, sv) {
    let cutOn = 0, wipe = 60, pylon = 99, grow = 99, steel = 1.01, rust = 0, dots = 0, slump = 0, sandOn = 0, sand = -5, lamp = 0;
    let sway = swayOf(t, sv), blue = 0, hiP = -1, hiA = -1, red = 0;
    if (name === 'hook') { cutOn = 1; wipe = lerp(48, -4, ramp(t, A.hidden - 0.15, A.skeleton0 + 0.25, ease.inOut)); }
    if (name === 'hollow') { cutOn = 1; wipe = lerp(48, 6, ramp(t, startOf('hollow') + 0.05, A.hollow_e + 0.15, ease.inOut)); pylon = -1; grow = -1; }
    if (name === 'slump') { slump = ramp(t, A.cant - 0.2, A.holdup_e + 0.3, ease.inOut); pylon = -1; grow = -1; }
    if (name === 'height' || name === 'sail') { pylon = -1; grow = -1; }
    if (name === 'sandS') {
      cutOn = 1; wipe = -4; pylon = -1; grow = -1; sandOn = 1;
      sand = lerp(-0.5, 11.5, ramp(t, A.fill - 0.3, A.sandw_e + 0.5, ease.inOut)) - 11.8 * ramp(t, A.died - 0.1, A.y1879_e + 0.4, ease.inOut);
    }
    if (name === 'toEiffel') { cutOn = 1; wipe = -4; grow = -1; blue = 1; steel = 0; pylon = lerp(-0.02, 1.05, ramp(t, A.job - 0.2, A.toeiffel_e + 0.1, ease.inOut)); }
    if (name === 'bendS') {
      cutOn = 1; wipe = -4; steel = 0;
      const k = ramp(t, A.gave - 0.3, A.bend_e + 0.3);
      sway = k * 1.2 * Math.sin((t - A.gave) * 2 * Math.PI / 2.2);
      hiP = lerp(-0.1, 1.1, ramp(t, A.skeleton1 - 0.2, A.bend_e + 0.2, ease.linear));
    }
    if (name === 'pylonS') { cutOn = 1; wipe = -4; steel = 0; grow = -1; hiP = lerp(-0.1, 0.75, ramp(t, A.irontower - 0.2, A.middle_e + 0.3, ease.linear)); }
    if (name === 'bars') { cutOn = 1; wipe = -4; steel = 0; grow = lerp(-0.02, 1.05, ramp(t, A.thin - 0.2, A.robe_e + 0.3, ease.inOut)); }
    if (name === 'dots') { cutOn = 1; wipe = -4; steel = 0; dots = ramp(t, A.n1500 - 0.25, A.straps_e + 0.3, ease.inOut) * 1.06; }
    if (name === 'swayS') {
      const a = ramp(t, startOf('swayS'), startOf('swayS') + 0.6);
      sway = a * 1.7 * Math.sin((t - startOf('swayS')) * 2 * Math.PI / 2.4);
    }
    if (name === 'flawS') { cutOn = 1; wipe = -4; steel = 0; red = 0.8 * ramp(t, A.oneflaw - 0.2, A.oneflaw + 0.3) * (0.75 + 0.25 * Math.sin(t * 9)); rust = 0.6 * ramp(t, A.oneflaw - 0.2, A.oneflaw_e + 0.4); }
    if (name === 'fix') { cutOn = 1; wipe = -4; rust = 1; steel = lerp(0, 1.01, ramp(t, A.replaced - 0.1, A.steel_e + 0.2, ease.inOut)); }
    if (name === 'close') {
      cutOn = 1;
      wipe = lerp(-4, 50, ramp(t, A.swayagain - 0.25, A.nexttime + 0.35, ease.inOut));
      hiP = lerp(-0.1, 1.1, ramp(t, A.eiffels - 0.1, A.inside_e + 0.2, ease.linear));
    }
    if (cutOn > 0) lamp = clamp01((46 - wipe) / 20);
    U.uCutOn.value = cutOn; U.uWipe.value = wipe; U.uPylon.value = pylon; U.uGrow.value = grow; U.uSteel.value = steel; U.uRust.value = rust;
    U.uDots.value = dots; U.uSlump.value = slump; U.uSandOn.value = sandOn; U.uSand.value = sand;
    U.uBlue.value = blue; U.uHiP.value = hiP; U.uHiA.value = hiA; U.uRed.value = red; U.uWet.value = sv;
    U.uSway.value.set(sway * 0.8, sway * 0.6);
    st.pylon.visible = pylon > -0.5 && cutOn > 0;
    st.armature.visible = grow > -0.5 && cutOn > 0;
    st.dots.visible = dots > 0;
    st.sandTop.visible = st.sandFace.visible = sandOn > 0;
    inLamp.intensity = 22 * lamp; inLamp2.intensity = 14 * lamp;
    windU.uT.value = t;
    windU.uOn.value = name === 'sail' ? ramp(t, A.harbor - 0.3, A.windw_e + 0.2) : name === 'swayS' ? 0.8 : 0.55 * sv;
    ghostBldU.uFloors.value = name === 'height' ? 15 * ramp(t, A.tall - 0.25, A.fifteen_e + 0.15, ease.inOut) : 0;
    ghostBld.visible = name === 'height';
  }
  function aimCut(camPos) {
    const local = st.group.worldToLocal(camPos.clone());
    const n = V3(local.x, 0, local.z - 0.15).normalize();
    U.uCutN.value.copy(n); U.uCutC.value = 0.25 + n.z * 0.15;
  }
  function aimSun(focus, ext) {
    Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: ext * 8 + 300 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(GOLD.sunDir, ext * 4 + 100);
  }

  // ---- the bench
  function benchState(t, name) {
    bench.saltU.uT.value = t;
    let slideX = 0, rust = 0, thin = 0, saltOn = 0;
    if (name === 'strap') slideX = 0.012 * Math.sin((t - startOf('strap')) * Math.PI * 2 / 1.1);
    if (name === 'rust') {
      saltOn = ramp(t, A.wet - 0.3, A.touches_e + 0.3);
      rust = ramp(t, A.rusts - 0.3, A.away_e + 0.5, ease.inOut) * 0.75 + 0.25 * ramp(t, A.century, A.thickness_e);
      thin = ramp(t, A.third - 0.45, A.thickness_e + 0.3, ease.inOut);
    }
    bench.slide.position.x = slideX;
    bench.strap.userData.ghostBar.material.opacity = name === 'rust' ? 0.55 * ramp(t, A.third - 0.6, A.third - 0.2) : 0;
    bench.barU.uRust.value = rust; bench.barU.uThin.value = thin;
    bench.saltU.uOn.value = saltOn;
    if (name === 'pennies') bench.aim(V3(0, 0, 0), 0.25);
    if (name === 'strap' || name === 'rust') bench.aim(V3(1.4, 0.2, 0.03), 0.3);
  }

  // ================================================================== update
  let lastStorm = 0;
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const name = shotAt(ft)[0];
    const setName = setOf(name);
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    const cam = cameraFor(name, t);
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    let look = { exposure: 1.0 };
    if (setName === 'harbor') {
      scene.environment = envSky; scene.background = null;
      const sv = stormOf(ft, name); lastStorm = sv;
      weather(sv);
      const fl = flashOf(t);
      SU.uFlash.value = fl; OU.uFlash.value = fl; bolt.intensity = 6 * fl;
      const ta = tau(t); OU.uT.value = ta; SU.uTime.value = ta;
      rainU.uT.value = ta; rainU.uOn.value = sv; rainU.uCam.value.copy(cam.pos); rain.visible = sv > 0.01;
      statueState(t, name, sv);
      aimCut(cam.pos);
      if (U.uSandOn.value > 0) st.placeSand(Math.max(0.01, U.uSand.value));
      const far = name === 'etower';
      aimSun(far ? V3(100, 60, -100) : SL(0, 22, 0), far ? 420 : 34);
      camera.near = 0.5; camera.far = 12000;
      ghost.mat.uniforms.uGrow.value = name === 'etower' ? ramp(t, A.etower - 0.35, A.etower_e + 0.15, ease.inOut) * 1.02 : 0;
      ghost.mesh.visible = name === 'etower';
      U.uWinW.value = 3.3;
      look = { exposure: lerp(1.0, 1.18, sv) + 0.35 * fl };
    } else {
      scene.environment = roomEnv; scene.environmentIntensity = 0.35; scene.fog = null; scene.background = col('#0A0806');
      benchState(t, name);
      camera.near = name === 'pennies' ? 0.002 : 0.01; camera.far = 50;
    }
    curLook = look;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tgt);
    camera.updateMatrixWorld();
    const px = (HH * SS) / 2 / Math.tan(camera.fov * Math.PI / 360);
    U.uPx.value = px; bench.saltU.uPx.value = px;
    scene.updateMatrixWorld(true);
    if (Q.has('cam')) {            // debug: cam=x,y,z,tx,ty,tz,fov (statue-local, metres)
      const c = Q.get('cam').split(',').map(Number);
      camera.position.copy(SL(c[0], c[1], c[2])); camera.fov = c[6] || 30; camera.updateProjectionMatrix(); camera.lookAt(SL(c[3], c[4], c[5])); camera.updateMatrixWorld();
      for (const e of Object.values(el)) e.style.opacity = 0;
      if (!Q.has('cut')) { U.uCutOn.value = 0; st.pylon.visible = st.armature.visible = st.dots.visible = false; }
      return;
    }
    if (Q.has('cover')) { const c = hookCam(tau(t)); camera.position.copy(c.pos); camera.lookAt(c.tgt); camera.updateMatrixWorld(); return; }
    if (opt.sub) return;
    overlays(t, name);
  }
  let curLook = { exposure: 1 };

  // ================================================================== overlays per frame
  function overlays(t, name) {
    const topOn = Math.max(
      fadeWin(t, A.skeleton0 - 0.1, A.manbehind - 0.15), fadeWin(t, A.etower - 0.2, A.problem - 0.15), fadeWin(t, A.fifteen - 0.2, A.but1 - 0.1),
      fadeWin(t, A.hollow - 0.1, A.skin1 - 0.2), fadeWin(t, A.cant - 0.1, A.sand - 0.15), fadeWin(t, A.plan1 - 0.1, A.idea - 0.15),
      fadeWin(t, A.harbor - 0.1, A.how - 0.15), fadeWin(t, A.irontower - 0.1, A.skin2 - 0.15), fadeWin(t, A.n1500 - 0.2, A.flaw - 0.15),
      fadeWin(t, A.oneflaw - 0.1, A.rescue - 0.15), fadeWin(t, A.y1980 - 0.1, A.close - 0.1), fadeWin(t, A.eiffels - 0.1, A.swayagain - 0.2));
    ov.place(el.scrim, 0, 0, { anchor: 'tl', opacity: 0.85 * topOn });
    const W = (x, y, z) => st.group.localToWorld(V3(x, y, z));
    // hook
    place(el.exagH, 540, 1610, name === 'hook' ? fadeWin(t, A.sways - 0.2, A.manbehind - 0.15, 0.25) * 0.85 : 0);
    pin(el.skel, leaders.skel, W(0.9, 16, 0.3), 420, name === 'hook' ? fadeWin(t, A.skeleton0 - 0.1, A.gustave - 0.15, 0.25) : 0, popScale(t, A.skeleton0 - 0.1));
    place(el.eiffel1, 540, 420, name === 'hook' ? fadeWin(t, A.gustave - 0.1, A.manbehind - 0.15, 0.2) : 0, popScale(t, A.gustave - 0.1));
    place(el.etower, 540, 400, name === 'etower' ? fadeWin(t, A.etower - 0.15, A.problem - 0.15, 0.2) : 0, popScale(t, A.etower - 0.15));
    place(el.etowerL, 540, 485, name === 'etower' ? fadeWin(t, A.etower + 0.1, A.problem - 0.15, 0.2) : 0);
    // 15 storeys
    el.floors.textContent = String(Math.max(1, Math.round(15 * ramp(t, A.tall - 0.25, A.fifteen_e + 0.15, ease.inOut))));
    place(el.floors, 540, 400, name === 'height' ? fadeWin(t, A.tall - 0.2, A.but1 - 0.1, 0.2) : 0);
    place(el.floorsL, 540, 530, name === 'height' ? fadeWin(t, A.fifteen, A.but1 - 0.1, 0.2) : 0);
    place(el.hollow, 540, 400, name === 'hollow' ? fadeWin(t, A.hollow - 0.15, A.skin1 - 0.2, 0.2) : 0, popScale(t, A.hollow - 0.15));
    // pennies
    if (name === 'pennies') {
      pin(el.mm24, leaders.sheet, penAt(-0.012, 0.0024, 0.008), 600, fadeWin(t, A.skin1 - 0.1, A.so1 - 0.15, 0.2), popScale(t, A.thinner - 0.1));
      place(el.mm24L, clampX(scr(penAt(-0.012, 0.0024, 0.008)).x), 530, fadeWin(t, A.skin1, A.so1 - 0.15, 0.2));
      pin(el.mm30, leaders.pen, penAt(0.012, 0.003, 0.0), 420, fadeWin(t, A.two - 0.1, A.so1 - 0.15, 0.2), popScale(t, A.two - 0.1));
      place(el.mm30L, clampX(scr(penAt(0.012, 0.003, 0.0)).x), 350, fadeWin(t, A.two, A.so1 - 0.15, 0.2));
    } else { for (const e of [el.mm24, el.mm24L, el.mm30, el.mm30L]) e.style.opacity = 0; hideLine(leaders.sheet); hideLine(leaders.pen); }
    place(el.noFrame, 540, 400, name === 'slump' ? fadeWin(t, A.cant - 0.15, A.sand - 0.15, 0.2) : 0, popScale(t, A.cant - 0.1));
    place(el.exag1, 540, 485, name === 'slump' ? fadeWin(t, A.cant, A.sand - 0.15, 0.2) : 0);
    // sand
    place(el.plan1, 540, 320, fadeWin(t, A.plan1 - 0.1, A.died - 0.1, 0.2));
    place(el.sandT, 540, 410, fadeWin(t, A.fill - 0.1, A.died - 0.1, 0.2), popScale(t, A.sandw - 0.1));
    place(el.y1879, 540, 400, fadeWin(t, A.died - 0.1, A.job - 0.3, 0.2), popScale(t, A.y1879 - 0.1));
    place(el.y1879L, 540, 530, fadeWin(t, A.engineer, A.job - 0.3, 0.2));
    place(el.jobTo, 540, 320, fadeWin(t, A.job - 0.2, A.idea - 0.15, 0.2));
    place(el.eiffel2, 540, 420, fadeWin(t, A.toeiffel - 0.1, A.idea - 0.15, 0.2), popScale(t, A.toeiffel - 0.1));
    // the sail
    place(el.windT, 540, 400, name === 'sail' ? fadeWin(t, A.harbor - 0.1, endOf('sail'), 0.2) : 0, popScale(t, A.windw - 0.1));
    place(el.sailT, 540, 485, name === 'sail' ? fadeWin(t, A.sail - 0.2, endOf('sail'), 0.2) : 0);
    const aOn = name === 'sail' ? fadeWin(t, A.windw - 0.2, endOf('sail'), 0.25) : 0;
    const tgt = scr(W(-3.5, 18, 0));
    for (let i = 0; i < arrows.length; i++) {
      if (aOn <= 0) { hideLine(arrows[i]); hideLine(heads[i]); continue; }
      const y = tgt.y - 360 + i * 180, ph = ((t - A.windw) * 0.9 + i * 0.23) % 1;
      const x1 = Math.min(tgt.x - 90, 120 + 260 * ease.out(clamp01((t - A.windw + i * 0.06) / 0.6)) + 40 * Math.sin(ph * 6.28));
      setLine(arrows[i], [{ x: -20, y }, { x: x1, y }], aOn * 0.85);
      setLine(heads[i], [{ x: x1 - 34, y: y - 26 }, { x: x1, y }, { x: x1 - 34, y: y + 26 }], aOn * 0.85);
    }
    // stiff vs bends
    place(el.stiff, 540, 400, name === 'bendS' ? fadeWin(t, A.stiff - 0.2, A.gave - 0.05, 0.2) : 0, popScale(t, A.stiff - 0.2));
    el.stiff.style.setProperty('--sw', `${Math.round(320 * ramp(t, A.stiff + 0.15, A.stiff + 0.45))}px`);
    place(el.bendT, 540, 410, name === 'bendS' ? fadeWin(t, A.skeleton1 - 0.15, endOf('bendS'), 0.2) : 0, popScale(t, A.skeleton1 - 0.15));
    // how it works
    pin(el.pylon, leaders.pylon, W(1.0, lerp(6, 18, ramp(t, A.irontower, A.middle_e)), 0.3), 410, name === 'pylonS' ? fadeWin(t, A.irontower - 0.1, endOf('pylonS'), 0.2) : 0, popScale(t, A.irontower - 0.1));
    place(el.pylonL, 540, 320, name === 'pylonS' ? fadeWin(t, A.middle - 0.1, endOf('pylonS'), 0.2) : 0);
    pin(el.bars, leaders.bars, W(2.6, 22, -1.2), 410, name === 'bars' ? fadeWin(t, A.thin - 0.1, endOf('bars'), 0.2) : 0, popScale(t, A.thin - 0.1));
    place(el.barsL, 540, 320, name === 'bars' ? fadeWin(t, A.folds - 0.15, endOf('bars'), 0.2) : 0);
    pin(el.strapT, leaders.strap, strapAt(bench.slide.position.x, 0.03, 0.05), 400, name === 'strap' ? fadeWin(t, startOf('strap') + 0.05, endOf('strap'), 0.15) : 0, popScale(t, A.hangs - 0.1));
    place(el.strapL, 540, 320, name === 'strap' ? fadeWin(t, A.hangs - 0.2, endOf('strap'), 0.15) : 0);
    el.n1500.textContent = Math.round(1500 * ramp(t, A.n1500 - 0.2, A.straps_e, ease.out)).toLocaleString('en-US');
    place(el.n1500, 540, 400, name === 'dots' ? fadeWin(t, A.n1500 - 0.2, endOf('dots'), 0.2) : 0);
    place(el.n1500L, 540, 530, name === 'dots' ? fadeWin(t, A.straps - 0.2, endOf('dots'), 0.2) : 0);
    pin(el.in3, leaders.in3, W(S.flameBase[0] + U.uSway.value.x, 43.5, S.flameBase[2] + U.uSway.value.y), 560, name === 'swayS' ? fadeWin(t, A.three - 0.15, endOf('swayS'), 0.2) : 0, popScale(t, A.three - 0.1), 820);
    place(el.exag2, 540, 1610, name === 'swayS' ? fadeWin(t, startOf('swayS') + 0.2, endOf('swayS'), 0.2) : 0);
    // the flaw
    place(el.flaw, 540, 400, name === 'flawS' ? fadeWin(t, A.oneflaw - 0.15, endOf('flawS'), 0.2) : 0, popScale(t, A.oneflaw - 0.15));
    place(el.wetT, 540, 400, name === 'rust' ? fadeWin(t, A.wet - 0.1, A.rusts - 0.1, 0.2) : 0, popScale(t, A.wet - 0.1));
    place(el.rustsT, 540, 400, name === 'rust' ? fadeWin(t, A.rusts - 0.1, A.century - 0.15, 0.2) : 0, popScale(t, A.rusts - 0.1));
    el.year.textContent = String(Math.round(lerp(1886, 1984, ramp(t, A.century - 0.1, A.later_e + 0.3, ease.inOut))));
    place(el.year, 540, 400, name === 'rust' ? fadeWin(t, A.century - 0.15, A.third - 0.15, 0.2) : 0);
    place(el.yearL, 540, 530, name === 'rust' ? fadeWin(t, A.century, A.third - 0.15, 0.2) : 0);
    place(el.third, 540, 400, name === 'rust' ? fadeWin(t, A.third - 0.15, endOf('rust'), 0.2) : 0, popScale(t, A.third - 0.15));
    // the rescue
    place(el.y1984, 540, 400, fadeWin(t, A.y1980 - 0.1, A.stainless - 0.1, 0.2), popScale(t, A.y1980 - 0.1));
    place(el.steel, 540, 400, fadeWin(t, A.stainless - 0.1, A.close - 0.1, 0.2), popScale(t, A.stainless - 0.1));
    place(el.steelL, 540, 320, fadeWin(t, A.onebyone - 0.1, A.close - 0.1, 0.2));
    // the close
    place(el.still, 540, 400, fadeWin(t, A.eiffels - 0.1, A.swayagain - 0.2, 0.2), popScale(t, A.still - 0.1));
    place(el.stillL, 540, 485, fadeWin(t, A.still, A.swayagain - 0.2, 0.2));
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(3)), tgt: c.tgt.toArray().map((v) => +v.toFixed(3)) }; },
    info: () => ({ dots: st.nDots }),
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.022, vignette: 0.3, exposure: 1.0, bloom: 0.14, bloomThreshold: 1.1, bg: P.bg },
    blurSamples(t) {
      for (const [a, b] of [[-1, A.problem - 0.15], [startOf('swayS'), endOf('swayS')], [startOf('bendS'), endOf('bendS')], [startOf('etower'), endOf('etower')], [A.swayagain - 0.6, D + 1]]) if (t > a && t < b) return Math.max(1, Number(Q.get('blur') ?? 3));
      return 1;
    },
    look(t) { return curLook; },
  };
}

// scenes/3d/Liberty.js -- the Statue of Liberty Short as one 3D world, cut on the words:
//   harbor   New York harbour at golden hour: the statue on her pedestal inside Fort Wood's star, lower Manhattan in
//            the haze. Her skin is cut away (a plane facing the camera, with a glowing copper edge) to show Eiffel's
//            iron pylon and the armature of thin bars; the cut opens and closes on the words. The sand of the first
//            plan, the frame growing, the 1,500 strap points, the sway, the bars replaced with stainless steel, and
//            the Eiffel Tower (1889) rising at true scale as a golden ghost.
//   bench    a workshop bench (y = -1000): her skin beside two pennies, a sheet hammered on a wooden mould, a copper
//            strap on an iron bar that slides, rusts in salt air and thins to a third.
// Everything is a pure function of t. The hook camera, the cut and the sea are continuous over the loop: the last
// seconds use tau = t - D, so the final frame flows into frame 0.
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

  // ================================================================== the harbour
  const LOOK = { top: '#3567A8', mid: '#9DBBD8', low: '#F2C48C', haze: '#E7C7A2', sun: '#FFD3A0', sunDir: V3(0.62, 0.3, 0.72).normalize(),
    deep: '#123F52', shallow: '#3C8C8A', amp: 0.55, cloud: 1.0, fogDist: 3400 };
  const SETS = { harbor: new THREE.Group(), bench: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.bench.position.set(0, -1000, 0);
  let envSky;
  { const s = new THREE.Scene(); const sk = buildSky(LOOK); sk.onBeforeRender = () => {}; s.add(sk); envSky = pmrem.fromScene(s, 0.02, 0.1, 10000).texture; }
  const sky = buildSky(LOOK); SETS.harbor.add(sky);
  const ocean = buildOcean({ ...LOOK }); SETS.harbor.add(ocean);
  const OU = ocean.material.uniforms, SU = sky.material.uniforms;
  OU.uShip.value.set(0, 0, 1, 0); OU.uShip2.value.set(0, 0, 0, -1); OU.uLandBox.value.w = 0;
  OU.uCalm.value.set(0, 0, 260, 0.5);
  const sun = new THREE.DirectionalLight(col(LOOK.sun), 3.4); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.05; SETS.harbor.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(col('#A9C3E0'), col('#6A5A44'), 0.75); SETS.harbor.add(hemi);
  const island = buildIsland(P); SETS.harbor.add(island.group);
  const sky1 = buildSkyline(P); sky1.group.position.set(2050, 0, -2600); sky1.group.rotation.y = 0.68; SETS.harbor.add(sky1.group);
  const ghost = buildEiffelGhost(); ghost.mesh.position.set(330, 0, -420); ghost.mesh.rotation.y = 0.5; SETS.harbor.add(ghost.mesh);

  // ---- the statue
  const st = buildStatue(P, { h: Number(Q.get('h') || 0.11), rnd: mulberry(5) });
  st.group.position.set(0, PED_TOP, 0);
  st.U.uOrigin.value.set(0, PED_TOP, 0);
  SETS.harbor.add(st.group);
  const U = st.U;
  const SL = (x, y, z) => V3(x, y + PED_TOP, z);
  // lamps inside her (on in the cut-away shots)
  const inLamp = new THREE.PointLight('#FFB774', 0, 40, 1.6); inLamp.position.set(0.6, 16, -0.6); st.group.add(inLamp);
  const inLamp2 = new THREE.PointLight('#FFB774', 0, 30, 1.6); inLamp2.position.set(-1.5, 30, -0.6); st.group.add(inLamp2);
  // wind streaks for the sway
  const windU = { uT: { value: 0 }, uOn: { value: 0 } };
  const wind = (() => {
    const N = 260, rnd = mulberry(77), p = new Float32Array(N * 2 * 3), r = new Float32Array(N * 2 * 4), e = new Float32Array(N * 2);
    for (let i = 0; i < N; i++) { const a = [rnd(), rnd(), rnd(), rnd()]; for (let k = 0; k < 2; k++) { r.set(a, (i * 2 + k) * 4); e[i * 2 + k] = k; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.BufferAttribute(r, 4)); g.setAttribute('aE', new THREE.BufferAttribute(e, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: windU,
      vertexShader: `attribute vec4 aR; attribute float aE; uniform float uT; varying float vA; uniform float uOn;
        void main(){ float ph = fract(aR.x + uT * (0.35 + 0.25 * aR.y));
          vec3 p = vec3(mix(-90., 90., ph) + aE * (10. + 14. * aR.w), PED_Y + aR.y * 60. - 8. + 1.5 * sin(uT * 2. + aR.z * 9. + aE), mix(-30., 40., aR.z));
          vA = uOn * smoothstep(0., 0.15, ph) * smoothstep(1., 0.8, ph) * (0.3 + 0.7 * aR.w) * (aE > 0.5 ? 0.0 : 1.0) ;
          vA = uOn * smoothstep(0., 0.15, ph) * smoothstep(1., 0.8, ph) * (0.3 + 0.7 * aR.w);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }`.replace('PED_Y', PED_TOP.toFixed(1)),
      fragmentShader: 'varying float vA; void main(){ gl_FragColor = vec4(vec3(1.0, 0.95, 0.88) * vA * 0.6, vA); }',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const l = new THREE.LineSegments(g, m); l.frustumCulled = false; return l;
  })();
  SETS.harbor.add(wind);

  // ================================================================== the bench
  const bench = buildBench(P); SETS.bench.add(bench.group);
  const BW = (v) => SETS.bench.localToWorld(v.clone());
  const penAt = (x, y, z) => BW(V3(x, y, z));
  const mouldAt = (x, y, z) => BW(V3(0.6 + x, y, z));
  const strapAt = (x, y, z) => BW(V3(1.4 + x, 0.2 + y, z));

  // ================================================================== cameras
  function orbit(phi, r, y, ty, fov = 36) {
    return { pos: SL(-Math.sin(phi) * r, y, Math.cos(phi) * r), tgt: SL(0, ty, 0), fov };
  }
  function hookCam(ta) {
    const phi = 0.68 + 0.02 * ta, r = 96 - 2.6 * ta;
    return { pos: SL(-Math.sin(phi) * r, 26.0 + 0.25 * ta, Math.cos(phi) * r), tgt: SL(0, 29.0 + 0.1 * ta, 0), fov: 36 };
  }
  const mixCam = (a, b, k) => ({ pos: a.pos.clone().lerp(b.pos, k), tgt: a.tgt.clone().lerp(b.tgt, k), fov: lerp(a.fov, b.fov, k) });
  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0)), ue = ease.inOut(u);
    switch (name) {
      case 'hook': return hookCam(tau(t));
      case 'pennies': return { pos: penAt(lerp(0.003, 0.001, ue), lerp(0.02, 0.017, ue), lerp(0.175, 0.155, ue)), tgt: penAt(0.0, 0.0016, 0.0), fov: 30 };
      case 'slump': return orbit(lerp(0.42, 0.5, ue), 150, 22, 21);
      case 'height': return orbit(lerp(0.32, 0.24, ue), lerp(178, 192, ue), 12, 16);
      case 'sheets': return orbit(lerp(-0.42, -0.3, ue), lerp(84, 74, ue), 27, 25);
      case 'hammer': return { pos: mouldAt(lerp(0.34, 0.3, ue), lerp(0.42, 0.38, ue), lerp(0.62, 0.56, ue)), tgt: mouldAt(0.0, 0.14, 0.0), fov: 36 };
      case 'sand': return orbit(lerp(0.55, 0.72, ue), lerp(74, 68, ue), 24, 13.5);
      case 'eiffel': {
        const a = orbit(0.72, 110, 30, 25);
        const b = { pos: V3(-560, 150, 760), tgt: V3(150, 110, -200), fov: 36 };
        return mixCam(a, b, ease.inOut(ramp(t, s0 + 0.2, A.famous, ease.linear)));
      }
      case 'bones': {
        const g1 = ramp(t, A.skeleton - 0.6, A.middle + 0.4), g2 = ramp(t, A.thin - 0.3, A.robe_e);
        const y = lerp(lerp(12, 19, g1), 27, g2), ty = lerp(lerp(10, 15, g1), 23, g2);
        return orbit(lerp(0.98, 0.84, ue), lerp(50, 56, g2), y, ty, 38);
      }
      case 'strap': return { pos: strapAt(lerp(0.3, 0.22, ue), lerp(0.14, 0.1, ue), lerp(0.55, 0.42, ue)), tgt: strapAt(0.02, 0.0, 0.03), fov: 36 };
      case 'dots': return orbit(lerp(-0.62, -0.5, ue), lerp(96, 90, ue), 26, 22);
      case 'sway': return orbit(lerp(0.18, 0.24, ue), 150, 22, 23);
      case 'rust': return { pos: strapAt(lerp(0.22, 0.17, ue), lerp(0.1, 0.17, ue), lerp(0.36, 0.22, ue)), tgt: strapAt(0.08, 0.0, 0.03), fov: 36 };
      case 'fix': return orbit(lerp(1.18, 1.36, ue), lerp(46, 50, ue), lerp(13, 22, ue), lerp(12, 19, ue), 38);
      case 'close': {
        const a = orbit(lerp(1.36, 1.5, ue), lerp(52, 60, ue), 22, 20, 38);
        const h = hookCam(tau(t));
        return mixCam(a, h, ease.inOut(ramp(t, A.today - 0.4, A.see + 0.2, ease.linear)));
      }
    }
    return hookCam(0);
  }
  const setOf = (name) => (['pennies', 'hammer', 'strap', 'rust'].includes(name) ? 'bench' : 'harbor');

  // ================================================================== overlays
  const el = {
    scrim: ov.el('', ''),
    hidden: ov.el('A HIDDEN IRON TOWER', 't small'),
    designed: ov.el('DESIGNED BY', 't label'),
    eiffel1: ov.el('GUSTAVE EIFFEL', 't mid'),
    mm24: ov.el('2.4 MM', 't small'), mm24L: ov.el('HER COPPER SKIN', 't label'),
    mm30: ov.el('3.0 MM', 't small'), mm30L: ov.el('TWO PENNIES', 't label'),
    noFrame: ov.el('WITHOUT A FRAME', 't small acc'), exag1: ov.el('EXAGGERATED', 't label dim'),
    ft151: ov.el('151 FT', 't big'), ft151L: ov.el('46 M · FEET TO TORCH', 't label'),
    hollow: ov.el('HOLLOW', 't mid'),
    sheets: ov.el('300+', 't big'), sheetsL: ov.el('COPPER SHEETS', 't label'),
    byhand: ov.el('HAMMERED BY HAND', 't small'),
    plan1: ov.el('PLAN 1', 't label'), sandT: ov.el('FILL HER WITH SAND', 't small'),
    y1879: ov.el('1879', 't big acc'), y1879L: ov.el('ITS ENGINEER, VIOLLET-LE-DUC, DIES', 't label'),
    jobTo: ov.el('THE JOB GOES TO', 't label'), eiffel2: ov.el('GUSTAVE EIFFEL', 't mid'),
    tower: ov.el('HIS TOWER · 1889', 't small'), towerL: ov.el('EIFFEL TOWER, PARIS (TRUE SCALE)', 't label'),
    skeleton: ov.el('A SKELETON', 't mid'),
    pylon: ov.el('IRON PYLON', 't small'),
    bars: ov.el('THIN IRON BARS', 't small'), barsL: ov.el('FOLLOWING EVERY FOLD', 't label'),
    notBolted: ov.el('NOT BOLTED ON', 't small acc'),
    strapT: ov.el('A COPPER STRAP', 't small'), slideL: ov.el('THE SKIN CAN SLIDE', 't label'),
    n1500: ov.el('1,500', 't big'), n1500L: ov.el('COPPER STRAPS', 't label'),
    windT: ov.el('STRONG WIND', 't label'),
    in3: ov.el('3 IN', 't small'), in6: ov.el('6 IN', 't small'), exag2: ov.el('MOTION EXAGGERATED', 't label dim'),
    ironCu: ov.el('IRON + COPPER', 't small'), salt: ov.el('+ SALT AIR', 't small'),
    corrodes: ov.el('THE IRON CORRODES', 't small acc'),
    year: ov.el('1886', 't big'), yearL: ov.el('YEARS PASS', 't label'),
    third: ov.el('A THIRD LEFT', 't mid acc'),
    y1984: ov.el('1984 – 86', 't mid'), steel: ov.el('STAINLESS STEEL', 't small'), steelL: ov.el('REPLACED ONE BY ONE', 't label'),
    still: ov.el("EIFFEL'S PYLON", 't small'), stillL: ov.el('STILL STANDING', 't label'),
  };
  el.sheets.style.color = P.cool; el.n1500.style.color = P.cool; el.steel.style.color = P.good; el.tower.style.color = P.gold;
  el.ft151.style.color = P.ink; el.eiffel1.style.color = P.gold; el.eiffel2.style.color = P.gold; el.still.style.color = P.gold;
  Object.assign(el.scrim.style, { width: '1080px', height: '780px', background: 'linear-gradient(rgba(4,8,12,0.5), rgba(4,8,12,0.28) 52%, rgba(4,8,12,0))' });
  el.scrim.parentNode.insertBefore(el.scrim, el.scrim.parentNode.firstChild);
  const leaders = { hidden: ov.line(P.ink, 4), pylon: ov.line(P.ink, 4), bars: ov.line(P.ink, 4), sheet: ov.line(P.ink, 4), pen: ov.line(P.ink, 4),
    strap: ov.line(P.ink, 4), in3: ov.line(P.ink, 4), in6: ov.line(P.ink, 4), ruler: ov.line(P.ink, 5), rulerT: ov.line(P.ink, 5), rulerB: ov.line(P.ink, 5) };
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const hideLine = (ln) => setLine(ln, [{ x: 0, y: 0 }], 0);
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.28) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };
  const scr = (v) => toScreen(v, camera);
  const clampX = (x) => Math.max(230, Math.min(850, x));
  /** a label with a leader down to a world point */
  function pin(e, ln, world, y, o, pop, fx = null) {
    if (o <= 0) { e.style.opacity = 0; hideLine(ln); return; }
    const s = scr(world), x = fx ?? clampX(s.x);
    place(e, x, y, o, pop);
    setLine(ln, [{ x, y: y + 42 }, { x: s.x, y: s.y }], o);
  }

  // ================================================================== state per shot
  function statueState(t, name) {
    // defaults: today's statue (stainless bars, the pylon), cut closed
    let cutOn = 0, wipe = 60, pylon = 99, grow = 99, steel = 1.01, rust = 0, seam = 0, dots = 0, slump = 0, sandOn = 0, sand = -5, lamp = 0;
    let sway = 0;
    const ta = tau(t);
    const loopWipe = Math.min(50, 22 - 3.7 * ta);
    if (name === 'hook') { cutOn = 1; wipe = loopWipe; lamp = 1; }
    if (name === 'slump') { slump = ramp(t, A.stand - 0.15, A.ownw_e + 0.35, ease.inOut); pylon = -1; grow = -1; }
    if (name === 'height') { pylon = -1; grow = -1; }
    if (name === 'sheets') {
      cutOn = 1; wipe = lerp(48, 19, ramp(t, A.hollow - 0.25, A.shellw_e + 0.1)); pylon = -1; grow = -1; lamp = 1;
      seam = ramp(t, A.more300 - 0.1, A.n300 + 0.3) * (1 - 0.5 * ramp(t, A.sheets_e, endOf('sheets')));
    }
    if (name === 'sand') {
      cutOn = 1; wipe = -4; pylon = -1; grow = -1; sandOn = 1; lamp = 1;
      sand = lerp(-0.5, 11.5, ramp(t, A.fill - 0.3, A.sandw_e + 0.5, ease.inOut)) - 11.8 * ramp(t, A.died - 0.1, A.y1879_e + 0.4, ease.inOut);
    }
    if (name === 'eiffel') { pylon = -1; grow = -1; }
    if (name === 'bones') {
      cutOn = 1; wipe = -4; lamp = 1; steel = 0;
      pylon = lerp(-0.02, 1.05, ramp(t, A.skeleton - 0.5, A.middle_e + 0.2, ease.inOut));
      grow = lerp(-0.02, 1.05, ramp(t, A.thin - 0.3, A.robe_e, ease.inOut));
    }
    if (name === 'dots') { cutOn = 1; wipe = -4; lamp = 1; steel = 0; dots = ramp(t, A.n1500 - 0.25, A.strapsw_e + 0.3, ease.inOut) * 1.06; }
    if (name === 'sway') {
      const a = ramp(t, A.strong - 0.2, A.wind_e + 0.6) * (1 - ramp(t, A.six_e + 0.1, endOf('sway') - 0.05));
      sway = a * 2.2 * Math.sin((t - A.strong) * Math.PI * 2 / 2.4);
    }
    if (name === 'fix') { cutOn = 1; wipe = -4; lamp = 1; rust = 1; steel = lerp(0, 1.01, ramp(t, A.replaced - 0.1, A.steel_e + 0.2, ease.inOut)); }
    if (name === 'close') {
      cutOn = 1; lamp = 1 - ramp(t, A.next, A.see_e);
      wipe = t < A.next + 1.2 ? lerp(-4, 50, ramp(t, A.next - 0.1, A.next + 1.2, ease.inOut)) : loopWipe;
      if (t > A.next + 1.2) lamp = ramp(t, D - 1.4, D, ease.inOut) * 0.0 + clamp01((50 - wipe) / 20);
    }
    if (name === 'hook') lamp = clamp01((50 - wipe) / 20);
    U.uCutOn.value = cutOn; U.uWipe.value = wipe; U.uPylon.value = pylon; U.uGrow.value = grow; U.uSteel.value = steel; U.uRust.value = rust;
    U.uSeam.value = seam; U.uDots.value = dots; U.uSlump.value = slump; U.uSandOn.value = sandOn; U.uSand.value = sand;
    U.uSway.value.set(sway * 0.8, sway * 0.6);
    st.pylon.visible = pylon > -0.5 && (cutOn > 0 || name === 'sway');
    st.armature.visible = grow > -0.5 && cutOn > 0;
    st.dots.visible = dots > 0;
    st.sandTop.visible = st.sandFace.visible = sandOn > 0;
    inLamp.intensity = 22 * lamp; inLamp2.intensity = 14 * lamp;
    windU.uT.value = t; windU.uOn.value = name === 'sway' ? ramp(t, A.strong - 0.3, A.wind_e + 0.3) * (1 - ramp(t, A.six_e, endOf('sway'))) : 0;
    return { cutOn };
  }
  function aimCut(camPos) {
    // the cut plane faces the camera (horizontal), through her middle
    const local = st.group.worldToLocal(camPos.clone());
    const n = V3(local.x, 0, local.z - 0.15).normalize();
    U.uCutN.value.copy(n); U.uCutC.value = 0.25 + n.z * 0.15;
  }
  function aimSun(focus, ext) {
    Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: ext * 8 + 300 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(LOOK.sunDir, ext * 4 + 100);
  }

  // ---- the bench
  function benchState(t, name) {
    bench.saltU.uT.value = t;
    let slideX = 0, rust = 0, thin = 0, saltOn = 0;
    if (name === 'strap') slideX = 0.012 * Math.sin((t - A.bolted) * Math.PI * 2 / 1.6) * ramp(t, A.tight - 0.3, A.tight + 0.4);
    if (name === 'rust') {
      saltOn = ramp(t, A.salty - 0.3, A.air_e ?? A.salty + 0.8);
      rust = ramp(t, A.slowly - 0.2, A.away_e + 0.6, ease.inOut) * 0.75 + 0.25 * ramp(t, A.after, A.thickness_e);
      thin = ramp(t, A.rusted - 0.2, A.thickness_e + 0.3, ease.inOut);
    }
    bench.slide.position.x = slideX;
    bench.strap.userData.ghostBar.material.opacity = name === 'rust' ? 0.55 * ramp(t, A.rusted - 0.3, A.rusted + 0.3) : 0;
    bench.barU.uRust.value = rust; bench.barU.uThin.value = thin;
    bench.saltU.uOn.value = saltOn;
    // the hammer: three blows
    const blows = [A.hammered, A.hammered + 0.42, A.byhand + 0.05];
    let down = 0;
    for (const b of blows) { const x = t - b; if (x > -0.16 && x < 0.3) down = Math.max(down, x < 0 ? ease.in(1 + x / 0.16) : Math.exp(-x * 14)); }
    const th = lerp(0.5, 1.274, down);
    bench.hammer.position.set(0.30, 0.10, 0.05);
    bench.hammer.rotation.set(0, 0, th);
    bench.sheetM.userData.flash = down;
    if (name === 'pennies') bench.aim(V3(0, 0, 0), 0.25);
    if (name === 'hammer') bench.aim(V3(0.6, 0.1, 0), 0.4);
    if (name === 'strap' || name === 'rust') bench.aim(V3(1.4, 0.2, 0.03), 0.3);
  }

  // ================================================================== update
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const name = shotAt(ft)[0];
    const setName = setOf(name);
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    const cam = cameraFor(name, t);
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    if (setName === 'harbor') {
      scene.environment = envSky; scene.environmentIntensity = 0.9; scene.background = null;
      scene.fog = new THREE.Fog(col(LOOK.haze), 700, 3600);
      const ta = tau(t); OU.uT.value = ta; SU.uTime.value = ta;
      statueState(t, name);
      aimCut(cam.pos);
      if (U.uSandOn.value > 0) st.placeSand(Math.max(0.01, U.uSand.value));
      const far = name === 'eiffel';
      aimSun(far ? V3(100, 60, -100) : SL(0, 22, 0), far ? 420 : 34);
      camera.near = 0.5; camera.far = 12000;
      ghost.mat.uniforms.uGrow.value = name === 'eiffel' ? ramp(t, A.famous - 0.25, A.towerw_e + 0.2, ease.inOut) * 1.02 : 0;
      ghost.mesh.visible = name === 'eiffel';
      U.uWinW.value = 3.3;
    } else {
      scene.environment = roomEnv; scene.environmentIntensity = 0.35; scene.fog = null; scene.background = col('#0A0806');
      benchState(t, name);
      camera.near = name === 'pennies' ? 0.002 : 0.01; camera.far = 50;
    }
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tgt);
    camera.updateMatrixWorld();
    const px = (HH * SS) / 2 / Math.tan(camera.fov * Math.PI / 360);
    U.uPx.value = px; bench.saltU.uPx.value = px;
    scene.updateMatrixWorld(true);
    if (Q.has('cover')) { const c = hookCam(t); camera.position.copy(c.pos); camera.lookAt(c.tgt); camera.updateMatrixWorld(); return; }
    if (opt.sub) return;
    overlays(t, name);
  }

  // ================================================================== overlays per frame
  function overlays(t, name) {
    const topOn = Math.max(
      fadeWin(t, A.hidden - 0.1, A.because0 - 0.15), fadeWin(t, A.copper0 - 0.1, A.could - 0.2), fadeWin(t, A.could - 0.1, A.shell - 0.15),
      fadeWin(t, A.ft151 - 0.1, A.but0 - 0.1), fadeWin(t, A.hollow - 0.1, A.plan1 - 0.25), fadeWin(t, A.plan1 - 0.1, A.bones - 0.15),
      fadeWin(t, A.skeleton - 0.1, A.straps - 0.15), fadeWin(t, A.bolted - 0.1, A.rust - 0.15), fadeWin(t, A.iron3 - 0.1, A.fix - 0.15),
      fadeWin(t, A.y1980 - 0.1, A.next - 0.1));
    ov.place(el.scrim, 0, 0, { anchor: 'tl', opacity: 0.85 * topOn });
    const W = (x, y, z) => st.group.localToWorld(V3(x, y, z));
    // hook
    pin(el.hidden, leaders.hidden, W(0, 17, 0.15), 420, name === 'hook' ? fadeWin(t, A.hidden - 0.1, A.designed - 0.05, 0.25) : 0, popScale(t, A.hidden - 0.1));
    place(el.designed, 540, 330, fadeWin(t, A.designed - 0.1, A.because0 - 0.15, 0.2));
    place(el.eiffel1, 540, 430, fadeWin(t, A.gustave - 0.1, A.because0 - 0.15, 0.2), popScale(t, A.gustave - 0.1));
    // pennies
    if (name === 'pennies') {
      pin(el.mm24, leaders.sheet, penAt(-0.012, 0.0024, 0.008), 600, fadeWin(t, A.copper0 - 0.1, A.could - 0.2, 0.2), popScale(t, A.thinner - 0.1));
      place(el.mm24L, clampX(scr(penAt(-0.012, 0.0024, 0.008)).x), 530, fadeWin(t, A.copper0, A.could - 0.2, 0.2));
      pin(el.mm30, leaders.pen, penAt(0.012, 0.003, 0.0), 420, fadeWin(t, A.two - 0.1, A.could - 0.2, 0.2), popScale(t, A.two - 0.1));
      place(el.mm30L, clampX(scr(penAt(0.012, 0.003, 0.0)).x), 350, fadeWin(t, A.two, A.could - 0.2, 0.2));
    } else { for (const e of [el.mm24, el.mm24L, el.mm30, el.mm30L]) e.style.opacity = 0; hideLine(leaders.sheet); hideLine(leaders.pen); }
    // slump
    place(el.noFrame, 540, 400, name === 'slump' ? fadeWin(t, A.could - 0.1, A.shell - 0.15, 0.2) : 0, popScale(t, A.stand - 0.1));
    place(el.exag1, 540, 485, name === 'slump' ? fadeWin(t, A.stand, A.shell - 0.15, 0.2) : 0);
    // height: a ruler from her feet to the torch
    const hOn = name === 'height' ? fadeWin(t, startOf('height') + 0.1, endOf('height'), 0.2) : 0;
    if (hOn > 0) {
      const b = scr(W(0, 0, 0)), tp = scr(W(S.flameBase[0], S.top, S.flameBase[2]));
      const x = Math.min(b.x, tp.x) - 150, k = ramp(t, A.ft151 - 0.3, A.tall_e, ease.inOut);
      const yTop = lerp(b.y, tp.y, k);
      setLine(leaders.ruler, [{ x, y: b.y }, { x, y: yTop }], hOn);
      setLine(leaders.rulerB, [{ x: x - 22, y: b.y }, { x: x + 22, y: b.y }], hOn);
      setLine(leaders.rulerT, [{ x: x - 22, y: yTop }, { x: x + 22, y: yTop }], hOn * k);
    } else { hideLine(leaders.ruler); hideLine(leaders.rulerT); hideLine(leaders.rulerB); }
    place(el.ft151, 540, 400, name === 'height' ? fadeWin(t, A.ft151 - 0.1, A.but0 - 0.1, 0.2) : 0, popScale(t, A.ft151 - 0.1));
    place(el.ft151L, 540, 530, name === 'height' ? fadeWin(t, A.ft151 + 0.2, A.but0 - 0.1, 0.2) : 0);
    // sheets
    place(el.hollow, 540, 400, fadeWin(t, A.hollow - 0.1, A.more300 - 0.05, 0.2), popScale(t, A.hollow - 0.1));
    el.sheets.textContent = `${Math.round(300 * ramp(t, A.more300 - 0.1, A.n300_e, ease.out))}${t > A.n300_e - 0.1 ? '+' : ''}`;
    place(el.sheets, 540, 400, fadeWin(t, A.more300 - 0.05, A.hammered - 0.25, 0.2));
    place(el.sheetsL, 540, 530, fadeWin(t, A.n300, A.hammered - 0.25, 0.2));
    place(el.byhand, 540, 420, name === 'hammer' ? fadeWin(t, A.hammered - 0.15, A.shell_end + 0.3, 0.2) : 0, popScale(t, A.hammered - 0.1));
    // sand
    place(el.plan1, 540, 320, fadeWin(t, A.plan1 - 0.1, A.died - 0.1, 0.2));
    place(el.sandT, 540, 410, fadeWin(t, A.fill - 0.1, A.died - 0.1, 0.2), popScale(t, A.sandw - 0.1));
    place(el.y1879, 540, 400, fadeWin(t, A.died - 0.1, A.job - 0.3, 0.2), popScale(t, A.y1879 - 0.1));
    place(el.y1879L, 540, 530, fadeWin(t, A.engineer, A.job - 0.3, 0.2));
    // Eiffel
    place(el.jobTo, 540, 320, fadeWin(t, A.job - 0.2, A.famous - 0.15, 0.2));
    place(el.eiffel2, 540, 420, fadeWin(t, A.toeiffel - 0.1, A.famous - 0.15, 0.2), popScale(t, A.toeiffel - 0.1));
    place(el.tower, 540, 400, fadeWin(t, A.famous - 0.1, A.bones - 0.15, 0.2), popScale(t, A.towerw - 0.1));
    place(el.towerL, 540, 490, fadeWin(t, A.towerw, A.bones - 0.15, 0.2));
    // bones
    place(el.skeleton, 540, 400, fadeWin(t, A.skeleton - 0.1, A.ironmid - 0.05, 0.2), popScale(t, A.skeleton - 0.1));
    pin(el.pylon, leaders.pylon, W(0.9, lerp(4, 20, ramp(t, A.ironmid - 0.3, A.middle)), 0.3), 410, name === 'bones' ? fadeWin(t, A.ironmid - 0.1, A.thin - 0.1, 0.2) : 0, popScale(t, A.ironmid - 0.1));
    pin(el.bars, leaders.bars, W(2.4, 21.5, -1.3), 410, name === 'bones' ? fadeWin(t, A.thin - 0.1, A.straps - 0.15, 0.2) : 0, popScale(t, A.thin - 0.1));
    place(el.barsL, 540, 330, name === 'bones' ? fadeWin(t, A.follow - 0.1, A.straps - 0.15, 0.2) : 0);
    // strap
    place(el.notBolted, 540, 400, name === 'strap' ? fadeWin(t, A.bolted - 0.1, A.hangs - 0.1, 0.2) : 0, popScale(t, A.bolted - 0.1));
    pin(el.strapT, leaders.strap, strapAt(bench.slide.position.x, 0.03, 0.05), 400, name === 'strap' ? fadeWin(t, A.hangs - 0.1, A.n1500 - 0.3, 0.2) : 0, popScale(t, A.hangs - 0.1));
    place(el.slideL, 540, 330, name === 'strap' ? fadeWin(t, A.tight, A.n1500 - 0.3, 0.2) : 0);
    // dots
    el.n1500.textContent = Math.round(1500 * ramp(t, A.n1500 - 0.2, A.strapsw_e, ease.out)).toLocaleString('en-US');
    place(el.n1500, 540, 400, name === 'dots' ? fadeWin(t, A.n1500 - 0.2, endOf('dots'), 0.2) : 0);
    place(el.n1500L, 540, 530, name === 'dots' ? fadeWin(t, A.copper0 > 0 ? A.strapsw - 0.2 : 0, endOf('dots'), 0.2) : 0);
    // sway
    place(el.windT, 540, 330, name === 'sway' ? fadeWin(t, A.strong - 0.1, endOf('sway'), 0.2) : 0);
    pin(el.in3, leaders.in3, W(-3.4 + U.uSway.value.x * 0.33, 26, 0.6 + U.uSway.value.y * 0.33), 820, name === 'sway' ? fadeWin(t, A.three - 0.1, endOf('sway'), 0.2) : 0, popScale(t, A.three - 0.1), 230);
    pin(el.in6, leaders.in6, W(S.flameBase[0] + U.uSway.value.x, 44, S.flameBase[2] + U.uSway.value.y), 560, name === 'sway' ? fadeWin(t, A.torch - 0.1, endOf('sway'), 0.2) : 0, popScale(t, A.six - 0.1), 820);
    place(el.exag2, 540, 1610, name === 'sway' ? fadeWin(t, A.sway - 0.1, endOf('sway'), 0.2) : 0);
    // rust
    place(el.ironCu, 540, 400, name === 'rust' ? fadeWin(t, A.iron3 - 0.1, A.eats - 0.1, 0.2) : 0, popScale(t, A.iron3 - 0.1));
    place(el.salt, 540, 500, name === 'rust' ? fadeWin(t, A.salty - 0.1, A.eats - 0.1, 0.2) : 0, popScale(t, A.salty - 0.1));
    place(el.corrodes, 540, 400, name === 'rust' ? fadeWin(t, A.eats - 0.1, A.after - 0.1, 0.2) : 0, popScale(t, A.eats - 0.1));
    el.year.textContent = String(Math.round(lerp(1886, 1984, ramp(t, A.after, A.hundred_e + 0.5, ease.inOut))));
    place(el.year, 540, 400, name === 'rust' ? fadeWin(t, A.after - 0.1, A.third - 0.1, 0.2) : 0);
    place(el.yearL, 540, 530, name === 'rust' ? fadeWin(t, A.after, A.third - 0.1, 0.2) : 0);
    place(el.third, 540, 400, name === 'rust' ? fadeWin(t, A.third - 0.1, endOf('rust'), 0.2) : 0, popScale(t, A.third - 0.1));
    // fix
    place(el.y1984, 540, 400, fadeWin(t, A.y1980 - 0.1, A.stainless - 0.1, 0.2), popScale(t, A.y1980 - 0.1));
    place(el.steel, 540, 400, fadeWin(t, A.stainless - 0.1, A.close - 0.1, 0.2), popScale(t, A.stainless - 0.1));
    place(el.steelL, 540, 330, fadeWin(t, A.onebyone - 0.1, A.close - 0.1, 0.2));
    // close
    place(el.still, 540, 400, fadeWin(t, A.eiffels - 0.1, A.next - 0.1, 0.2), popScale(t, A.still - 0.1));
    place(el.stillL, 540, 490, fadeWin(t, A.still, A.next - 0.1, 0.2));
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(3)), tgt: c.tgt.toArray().map((v) => +v.toFixed(3)) }; },
    sand: () => ({ pos: st.sandFace.position.toArray(), vis: st.sandFace.visible, n: U.uCutN.value.toArray(), c: U.uCutC.value, lvl: U.uSand.value, on: U.uSandOn.value, rot: st.sandFace.rotation.toArray() }),
    info: () => ({ dots: st.nDots, skinVerts: st.skin.geometry.attributes.position.count, pylonVerts: st.pylon.geometry.attributes.position.count, armVerts: st.armature.geometry.attributes.position.count }),
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.022, vignette: 0.3, exposure: 1.0, bloom: 0.14, bloomThreshold: 1.1, bg: P.bg },
    blurSamples(t) {
      for (const [a, b] of [[-1, 1.2], [A.hammered - 0.3, startOf('sand')], [startOf('eiffel'), A.famous + 0.3], [startOf('sway'), endOf('sway')], [D - 3.0, D + 1]]) if (t > a && t < b) return Math.max(1, Number(Q.get('blur') ?? 3));
      return 1;
    },
    look(t) { return {}; },
  };
}

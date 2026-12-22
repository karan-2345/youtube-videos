// scenes/3d/Tacoma.js -- "Everyone says resonance tore this bridge apart": the Tacoma Narrows Bridge, 7 Nov 1940.
//   world    the Narrows (lib/land.js), the sea and sky (lib/ocean.js), Galloping Gertie at full scale with its
//            bounce, its twist (one node at mid-span) and its collapse panel by panel (lib/bridge.js), 1930s cars, spray
//            and splashes, wind-driven rain streaks; the 1950 deck (a 33-ft open truss) for the last shot
//   park     a swing pushed in time (lib/park.js, from the Tesla Short) with a sculpted father and child (lib/human.js)
//   section  the deck end-on in a navy studio, wind as streamlines, the swirls it sheds, push arrows (lib/section.js)
// Shots (tools/export.py): deck aerial thin cars film tilt grow swing section collapse carfall new back.
// Grade: the 1940 bridge is archive sepia (the long video's thumbnail), the explainers are navy/cyan/violet, the 1950
// bridge is full colour. The loop: 'back' is the opening camera path at tau = t - D with the same twist (its phase
// clock runs a whole number of cycles over the film).
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry } from '/scenes/3d/lib/common.js';
import { buildSky, buildOcean, skyUniforms } from '/scenes/3d/lib/ocean.js';
import { buildBridge, buildCar, buildSplashes, L, Y0, PW, NP, panelOf, XA } from '/scenes/3d/lib/bridge.js';
import { buildLand } from '/scenes/3d/lib/land.js';
import { buildSection } from '/scenes/3d/lib/section.js';
import { buildPark } from '/scenes/3d/lib/park.js';
import { buildPeople, dressFor } from '/scenes/3d/lib/human.js';
import { buildHead } from '/scenes/3d/lib/head.js';

// a non-finite or absurd pixel (a rare shading singularity) never becomes a black dot in a bloom halo
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');   // the cover draws its own title
  const SS = Number(Q.get('ss') || 1.5);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, W / HH, 0.5, 9000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));

  // ================================================================== clocks
  // the twist: 16 whole cycles over the film (0.227 Hz, 13.6 a minute; the 1940 film shows about 14), so the last
  // frame twists exactly like the first. The bounce before the twist: about 0.6 Hz (37 a minute).
  const FTW = 16 / D, TTW = 1 / FTW, TSHED = TTW / 5;
  const twPh = (t) => 2 * Math.PI * FTW * t;
  const bPh = (t) => 2 * Math.PI * 0.58 * t;

  // ================================================================== sets
  const SETS = { world: new THREE.Group(), park: new THREE.Group(), section: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  const setOf = (shot) => ({ swing: 'park', section: 'section' })[shot] || 'world';

  // ---------------------------------------------------------------- the world
  const OVERCAST = { top: '#7D8A99', mid: '#A9B3BB', low: '#C7CACA', haze: '#C2C5C3', sun: '#FFF0D8', sunDir: V3(-0.45, 0.42, -0.62), cloud: 1.0, sunSize: 0.6 };
  const SUNNY = { top: '#3C74BE', mid: '#86B0DA', low: '#CADCEB', haze: '#C3D3E0', sun: '#FFE8C4', sunDir: V3(-0.5, 0.5, -0.55), cloud: 0.55, sunSize: 1 };
  const sky = buildSky(OVERCAST); SETS.world.add(sky);
  // clearings where the cameras stand on the Tacoma bluff (a view down to the bridge, as the 1940 film had)
  const land = buildLand({ clear: [[-735, 78, 70], [-760, 135, 70], [-690, 60, 60], [-700, 110, 60]] }); SETS.world.add(land.group);
  const sea = buildOcean({ ...OVERCAST, deep: '#1C3438', shallow: '#3A5E5A', foam: '#EEF2EE', amp: 1.25, land: land.land, fogDist: 5200 });
  SETS.world.add(sea);
  const envOf = (cfg) => { const s2 = new THREE.Scene(); const sk = buildSky(cfg); sk.onBeforeRender = () => {}; s2.add(sk); return pmrem.fromScene(s2, 0.03).texture; };
  const ENV = { old: envOf(OVERCAST), new: envOf(SUNNY) };
  function applySky(cfg) {
    const su = skyUniforms(cfg);
    for (const m of [sky.material, sea.material]) for (const k of Object.keys(su)) if (m.uniforms[k] && k !== 'uTime') { const v = su[k].value; if (v.isColor) m.uniforms[k].value.copy(v); else if (v.isVector3) m.uniforms[k].value.copy(v); else m.uniforms[k].value = v; }
    sea.material.uniforms.uFogCol.value.set(cfg.haze);
  }
  const bridge = buildBridge(); SETS.world.add(bridge.group);
  const sun = new THREE.DirectionalLight('#FFF2DE', 2.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.3;
  SETS.world.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#C8D2DC', '#4A4A40', 1.1); SETS.world.add(hemi);
  function aimSun(focus, R, dir) {
    sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(dir.clone().normalize(), 600);
    Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 100, far: 1300 }); sun.shadow.camera.updateProjectionMatrix();
  }

  // cars: three on the bouncing deck in the 'cars' shot; Coatsworth's, abandoned in the lane, from 'film' on
  const CAR_X = -235, CAR_Z = -2.3;
  const cars = [buildCar('#2B2723'), buildCar('#5A4636'), buildCar('#3A4048'), buildCar('#1E1D1C')];
  for (const c of cars) { c.matrixAutoUpdate = false; SETS.world.add(c); }
  const CAR_PANEL = panelOf(CAR_X);

  // spray and splashes
  const spl = buildSplashes(16); SETS.world.add(spl.group);
  // wind streaks (rain driven across the bridge, +z)
  const streakU = { uT: { value: 0 }, uC: { value: V3(0, 0, 0) }, uBox: { value: V3(120, 30, 70) }, uA: { value: 0.3 }, uSpeed: { value: 22 } };
  const streaks = (() => {
    const N = 2400, R = mulberry(9);
    const base = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry(); g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv;
    const sd = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) sd[i] = R();
    g.setAttribute('aS', new THREE.InstancedBufferAttribute(sd, 4)); g.instanceCount = N;
    const m = new THREE.ShaderMaterial({
      uniforms: streakU, transparent: true, depthWrite: false,
      vertexShader: `uniform float uT, uSpeed; uniform vec3 uC, uBox; attribute vec4 aS; varying float vA; varying vec2 vUv;
        void main(){
          float len = 2.5 + 4. * aS.w;
          float z = mod(aS.z * uBox.z + uT * uSpeed * (0.8 + 0.4 * aS.w), uBox.z) - uBox.z * 0.5;
          vec3 c = uC + vec3((aS.x - 0.5) * uBox.x, (aS.y - 0.5) * uBox.y - z * 0.18, z);
          vec3 dir = normalize(vec3(0., -0.18, 1.));
          vec3 toCam = normalize(cameraPosition - c);
          vec3 side = normalize(cross(dir, toCam));
          vec3 p = c + dir * position.y * len + side * position.x * 0.045;
          vA = smoothstep(0.5, 0.35, abs(z / uBox.z)) * (0.5 + 0.5 * aS.y) * smoothstep(12., 25., distance(c, cameraPosition));
          vUv = uv;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
        }`,
      fragmentShader: `uniform float uA; varying float vA; varying vec2 vUv; void main(){
          float a = vA * uA * smoothstep(0., 0.3, vUv.y) * smoothstep(1., 0.6, vUv.y) * (1. - abs(vUv.x - 0.5) * 2.);
          gl_FragColor = vec4(vec3(0.92, 0.94, 0.95), a); }`,
    });
    const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.renderOrder = 6; return me;
  })();
  SETS.world.add(streaks);

  // ---------------------------------------------------------------- the park: a swing pushed in time
  const park = buildPark(); SETS.park.add(park.group);
  const parkSky = buildSky({ top: '#03050C', mid: '#0B1022', low: '#141A30', haze: '#141A30', sun: '#7A90FF', sunDir: V3(-0.5, 0.6, -0.4), cloud: 0.3, sunSize: 0.2 });
  SETS.park.add(parkSky);
  const ENVP = envOf({ top: '#141A30', mid: '#1C2440', low: '#2A2A38', haze: '#202638', sun: '#FFC890', sunDir: V3(0.4, 0.3, 0.3), cloud: 0 });
  const ppl = buildPeople(2, 3); SETS.park.add(ppl.group);
  { const r = mulberry(4); ppl.dress(0, { ...dressFor('summer', r), coat: '#C8503A', skirt: null, trousers: '#3A4A6A', boot: '#2A1E16', hat: 'none', hair: '#5A3A22', hero: true });
    ppl.dress(1, { ...dressFor('man1919', r), coat: '#3A3030', ocoat: true, hat: 'flatcap', hatC: '#2A2622', skirt: null, hero: true }); }
  // the faces: the Tesla Short's sculpted head: the father keeps the man's face and moustache, the girl has her own
  // young face (girl: true in head.js: round cheeks, small nose and chin, long hair)
  const heads = [buildHead({ skin: '#F0CDB0', hair: '#6B4226', hide: ['moust'], res: 0.0025, girl: true }), buildHead({ skin: '#D9A982', hair: '#2A1E16' })];
  for (const h of heads) { h.group.matrixAutoUpdate = false; SETS.park.add(h.group); }
  const SW_T = 2.2;
  const PUSHES = [A.every1 - 2 * SW_T, A.every1 - SW_T, A.every1, A.every1 + SW_T];
  const swingAmp = (t) => { let a = 0.2; for (const tb of PUSHES) a += 0.11 * ramp(t, tb, tb + 0.5, ease.out); return a; };
  const swingAngle = (t) => swingAmp(t) * Math.cos(2 * Math.PI * (t - A.every1) / SW_T);

  // ---------------------------------------------------------------- the section
  const sec = buildSection(); SETS.section.add(sec.group);

  // ================================================================== the bridge's state per shot
  // twist amplitude (rad at the quarter points) and bounce (m) as the story goes; the collapse plan
  function motion(shot, t) {
    const Ph = twPh(t), Bph = bPh(t);
    switch (shot) {
      case 'deck': case 'back': return { Tw: 0.38, Bv: 0, Ph, Bph };
      case 'aerial': return { Tw: 0, Bv: 1.1, Ph, Bph };
      case 'thin': return { Tw: 0, Bv: 1.0 + 0.4 * ramp(t, A.bounced - 0.3, A.bounced + 0.6), Ph, Bph };
      case 'cars': return { Tw: 0, Bv: 1.2 + 0.5 * ramp(t, A.windy - 0.4, A.november + 0.5), Ph, Bph };
      case 'film': case 'tilt': case 'grow': {
        const Bv = 1.6 * (1 - ramp(t, A.stopped - 0.2, A.twistw + 0.2));
        const Tw = 0.05 * ramp(t, A.stopped, A.twistw) + 0.14 * ramp(t, A.twistw - 0.2, A.oneside + 0.5) + 0.12 * ramp(t, A.grew - 0.3, A.grew + 2.0);
        return { Tw, Bv, Ph, Bph };
      }
      case 'collapse': case 'carfall': return { Tw: 0.33, Bv: 0, Ph, Bph };
      default: return { Tw: 0, Bv: 0, Ph, Bph };
    }
  }
  // the collapse: the middle tears first (on "tore"), then the rest of the span with the car (on "taking")
  const T1 = A.tore + 0.05, T2 = A.taking + 0.12, G = 9.81, YC = Y0 - 0.8;
  const REL = [];
  for (let i = 0; i < NP; i++) {
    const c = i - (NP - 1) / 2;
    if (i >= 15 && i <= 25) REL[i] = T1 + 0.11 * Math.abs(i - 20) + 0.03 * ((i * 7) % 3);
    else if (i >= 5 && i <= 34) REL[i] = (i === CAR_PANEL ? T2 + 0.05 : T2 + 0.16 * Math.abs(i < 20 ? i - CAR_PANEL : i - 30) + 0.25);
    void c;
  }
  const twistAt = (x, Tw, Ph) => Tw * Math.sin(2 * Math.PI * clamp01((x + L / 2) / L)) * Math.sin(Ph);
  function fallPlan(t, m) {
    const out = [];
    for (let i = 0; i < NP; i++) {
      const ts = REL[i]; if (ts === undefined || t < ts - 0.7) continue;
      const xc = -L / 2 + (i + 0.5) * PW;
      const tau = t - ts;
      const pre = clamp01((tau + 0.7) / 0.7);                 // the last moments before a panel lets go: it sags
      if (tau < 0) { out.push({ i, T: [0, -0.5 * pre * pre, 0], R: [0, 0, (i < 20 ? -1 : 1) * 0.03 * pre], snapped: false }); continue; }
      const tHit = Math.sqrt(2 * 57 / G);
      const fall = tau < tHit ? 0.5 * G * tau * tau : 57 + 2.5 * (tau - tHit);
      const side = i < 20 ? -1 : 1;
      const thNow = twistAt(xc, m.Tw, m.Ph), thRel = twistAt(xc, m.Tw, twPh(ts));
      const roll = (0.25 + 0.15 * ((i * 5) % 3)) * Math.min(tau, tHit) * (i % 2 ? 1 : -1) * 0.6;
      const pitch = -side * (0.03 + 0.14 * Math.min(tau, tHit) / tHit) * (1 + 0.5 * ((i * 3) % 2));
      out.push({ i, T: [side * 2.0 * Math.min(tau, tHit), -0.5 - fall, 2.2 * tau], R: [thNow - thRel + roll, 0, pitch], snapped: true, age: tau });
    }
    return out;
  }
  // splash events: each panel hits the water about 3.4 s after it lets go
  const SPLASH = [];
  for (let i = 0; i < NP; i++) if (REL[i] !== undefined) SPLASH.push({ t: REL[i] + Math.sqrt(2 * 57 / G), x: -L / 2 + (i + 0.5) * PW + (i < 20 ? -1 : 1) * 6.9, z: 7.5 });
  SPLASH.sort((a, b) => a.t - b.t);

  // ================================================================== cameras
  const L3 = (a, b, u) => a.clone().lerp(b, u);
  function deckCam(tau) {      // the opening (and closing) view down the twisting road
    const x = -292 + 2.2 * tau;
    return { pos: V3(x, Y0 + 3.6, -1.8), tgt: V3(x + 200, Y0 - 1.0, 1.0), fov: 40 };
  }
  function cameraFor(shot, t) {
    const s0 = startOf(shot), s1 = endOf(shot), u = clamp01((t - s0) / (s1 - s0)), e = ease.inOut(u);
    switch (shot) {
      case 'deck': return deckCam(t);
      case 'back': return deckCam(t - D);
      case 'aerial': return { pos: L3(V3(-760, 150, 95), V3(-800, 170, 110), e), tgt: L3(V3(60, 40, -12), V3(80, 40, -14), e), fov: 38 };
      case 'thin': return { pos: L3(V3(-330, Y0 + 0.2, 13), V3(-300, Y0 + 0.6, 12), e), tgt: L3(V3(150, Y0 + 0.5, 3), V3(180, Y0 + 0.4, 2), e), fov: 30 };
      case 'cars': { const xc = carX(0, t); return { pos: V3(xc + 34, Y0 + 4.6, -17), tgt: V3(xc - 8, Y0 + 0.6, -1), fov: 42 }; }
      case 'film': return { pos: L3(V3(-735, 88, 78), V3(-720, 86, 70), e), tgt: L3(V3(40, 48, -10), V3(20, 48, -8), e), fov: 30 };
      case 'tilt': return { pos: L3(V3(-178, Y0 + 4.6, 1.5), V3(-186, Y0 + 4.4, 1.2), e), tgt: V3(-420, Y0 + 26, 0), fov: 44 };
      case 'grow': return { pos: L3(V3(470, 118, 120), V3(500, 128, 150), e), tgt: L3(V3(-80, 52, -6), V3(-100, 52, -8), e), fov: 38 };
      case 'swing': { const g = SETS.park.position; return { pos: L3(V3(2.3, 1.35, 3.6), V3(2.0, 1.3, 3.3), e).add(g), tgt: L3(V3(-0.1, 1.05, -0.5), V3(-0.1, 1.0, -0.55), e).add(g), fov: 42 }; }
      case 'section': {
        const k = ramp(t, A.self - 0.6, A.fresh, ease.inOut);
        const a = L3(V3(-96, 3, 7), V3(-90, 4, 8.5), clamp01((t - s0) / (A.self - s0)));
        const b = V3(-58, 16, -16);
        return { pos: L3(a, b, k), tgt: L3(V3(0, 0.5, 7.5), V3(0, -0.5, 4), k), fov: lerp(40, 36, k) };
      }
      case 'collapse': return { pos: L3(V3(-175, 84, 135), V3(-165, 80, 128), e), tgt: L3(V3(30, 44, -4), V3(20, 30, -4), e), fov: 40 };
      case 'carfall': { const k = ramp(t, s0, s1, ease.inOut); return { pos: L3(V3(-322, Y0 + 16, -50), V3(-318, Y0 + 10, -56), k), tgt: L3(V3(-238, Y0 - 6, -2), V3(-236, 8, 2), ramp(t, A.car - 0.4, s1, ease.inOut)), fov: 42 }; }
      case 'new': {
        const k = ramp(t, A.deep - 0.6, A.truss + 0.8, ease.inOut);
        return { pos: L3(L3(V3(-270, 88, 125), V3(-250, 82, 110), clamp01((t - s0) / 3)), V3(-176, Y0 - 8, -26), k), tgt: L3(V3(-40, 54, 0), V3(-128, Y0 - 3, 4), k), fov: lerp(38, 46, k) };
      }
    }
    return { pos: V3(0, 100, 300), tgt: V3(0, 60, 0), fov: 40 };
  }
  // cars in the 'cars' shot: 30 mph (13.4 m/s), lanes at z = -2.3 (to Gig Harbor) and +2.3 (to Tacoma)
  const CARS = [{ x0: -250, v: 13.4, z: -2.3 }, { x0: -210, v: 13.0, z: -2.3 }, { x0: 40, v: -13.4, z: 2.3 }];
  function carX(i, t) { const c = CARS[i]; return c.x0 + c.v * (t - startOf('cars')); }

  // ================================================================== overlays
  const el = {
    says: ov.el('EVERYONE SAYS', 't lab2'),
    reso: ov.el('<span class="strk">RESONANCE</span>', 't title'),
    name: ov.el('TACOMA NARROWS', 't mid'), name2: ov.el('BRIDGE', 't mid'),
    y1940: ov.el('1940', 't title'),
    deep: ov.el('ONLY 8 FT DEEP', 't pill'), span: ov.el('2,800 FT SPAN', 't small'),
    gal: ov.el('GALLOPING', 't title'), ger: ov.el('GERTIE', 't title'),
    four: ov.el('4 MONTHS', 't small'),
    nov: ov.el('NOV 7, 1940', 't mid acc'),
    ten: ov.el('10 AM: IT TWISTS', 't small'),
    up: ov.el('▲ RISING', 't pill'), down: ov.el('▼ FALLING', 't pill'),
    reso2: ov.el('RESONANCE', 't mid'), intime: ov.el('= PUSHING IN TIME', 't small cool'),
    steady: ov.el('STEADY WIND', 't mid'),
    swirl: ov.el('SWIRLS', 't pill'),
    m1: ov.el('<span class="dot"></span>SWIRLS <span class="sub2">~1 PER SECOND</span>', 'meter'),
    m2: ov.el('<span class="dot"></span>TWIST <span class="sub2">1 EVERY ~4.5 S</span>', 'meter'),
    five: ov.el('5× FASTER', 't title'),
    nott: ov.el('NOT IN TIME', 't mid hot'),
    beat1: ov.el('THE BRIDGE', 't mid'), beat2: ov.el('SETS THE BEAT', 't mid'),
    simp: ov.el('SIMPLIFIED', 't lab2'),
    time: ov.el('11:02 AM', 't mid acc'),
    tubby: ov.el('TUBBY THE DOG', 't pill'),
    flutter: ov.el('FLUTTER', 't title'), notres: ov.el('NOT RESONANCE', 't small hot'),
    truss: ov.el('1950: A 33-FT OPEN TRUSS', 't pill'),
    cta: ov.el('FULL STORY ON THE CHANNEL →', 't cta'),
  };
  el.m1.style.color = P.cool; el.m2.style.color = P.ink;
  const tLine = ov.line(P.ink, 4), tDot = ov.dot(P.ink, 9);
  const dLine = ov.line(P.ink, 4), dDot = ov.dot(P.ink, 9);
  const placeEl = (e, x, y, o, pop = null, anchor = 'c') => {
    if (o <= 0.001) { e.style.opacity = 0; return null; }
    const r = ov.place(e, x, y, { anchor, opacity: o });
    if (pop) e.style.transform += ` scale(${pop.toFixed(3)})`;
    return r;
  };
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const clampX = (e, x, m = 40) => { const w = e.offsetWidth; return Math.min(W - m - w / 2, Math.max(m + w / 2, x)); };
  const flash = (t, period, offset = 0) => { const ph = ((t - offset) / period) % 1; const q = ph < 0 ? ph + 1 : ph; return Math.exp(-q * 7); };

  function overlays(t, shot) {
    const sh = (n) => shot === n;
    // the hook: EVERYONE SAYS / RESONANCE, struck out on "no rhythm"
    const hookO = fadeWin(t, 0.0, startOf('aerial'), 0.2) * (t < 0.05 ? 1 : 1);
    placeEl(el.says, 540, 300, hookO * fadeIn(t, 0, 0.01));
    placeEl(el.reso, 540, 400, hookO, popScale(t, A.resonance - 0.05));
    el.reso.firstChild.style.setProperty('--k', ramp(t, A.norhythm - 0.05, A.norhythm + 0.3, ease.out).toFixed(3));
    // aerial: the name, then the year
    placeEl(el.name, 540, 330, fadeWin(t, A.tacoma - 0.2, startOf('thin')), popScale(t, A.tacoma - 0.2));
    placeEl(el.name2, 540, 440, fadeWin(t, A.tacoma - 0.1, startOf('thin')));
    // thin: 8 FT DEEP with a leader to the girder, then the span; then 1940
    if (sh('thin')) {
      const o = fadeWin(t, A.thin - 0.25, endOf('thin'));
      const g = toScreen(V3(-150, Y0 - 0.3, 6.2), camera);
      const r = placeEl(el.deep, clampX(el.deep, g.x + 40), g.y - 230, o);
      if (r) { setLine(dLine, [{ x: r.x + r.w / 2, y: r.y + r.h }, { x: g.x, y: g.y }], o); dDot.setAttribute('cx', g.x); dDot.setAttribute('cy', g.y); dDot.style.opacity = o; }
      else { dLine.style.opacity = 0; dDot.style.opacity = 0; }
      placeEl(el.span, 540, 320, fadeWin(t, A.narrow - 0.1, A.y1940 - 0.2), popScale(t, A.narrow - 0.1));
    } else { dLine.style.opacity = 0; dDot.style.opacity = 0; el.deep.style.opacity = 0; el.span.style.opacity = 0; }
    placeEl(el.y1940, 540, 330, fadeWin(t, A.y1940 - 0.1, endOf('thin')), popScale(t, A.y1940 - 0.1));
    // cars: GALLOPING GERTIE, 4 MONTHS, NOV 7, 1940
    placeEl(el.gal, 540, 330, fadeWin(t, A.galloping - 0.15, A.until), popScale(t, A.galloping - 0.15));
    placeEl(el.ger, 540, 465, fadeWin(t, A.galloping + 0.05, A.until), popScale(t, A.galloping + 0.05));
    placeEl(el.four, 540, 575, fadeWin(t, A.four - 0.1, A.until), popScale(t, A.four - 0.1));
    placeEl(el.nov, 540, 360, fadeWin(t, A.november - 0.2, A.oneside - 0.2), popScale(t, A.november - 0.2));
    placeEl(el.ten, 540, 455, fadeWin(t, A.twistw - 0.2, A.oneside - 0.2));
    // tilt: RISING / FALLING over each side of the road, following which side is up
    if (sh('tilt')) {
      const th = Math.sin(twPh(t));
      const o = fadeWin(t, A.oneside, endOf('tilt'));
      const yA = 1000 - 140 * th, yB = 1000 + 140 * th;
      placeEl(el.up, th > 0 ? 300 : 780, th > 0 ? yB - 120 : yA - 120, o * clamp01(Math.abs(th) * 3));
      placeEl(el.down, th > 0 ? 780 : 300, th > 0 ? yA + 160 : yB + 160, o * clamp01(Math.abs(th) * 3));
    } else { el.up.style.opacity = 0; el.down.style.opacity = 0; }
    // swing: RESONANCE = PUSHING IN TIME
    placeEl(el.reso2, 540, 330, fadeWin(t, A.reso2 - 0.15, endOf('swing')), popScale(t, A.reso2 - 0.15));
    placeEl(el.intime, 540, 430, fadeWin(t, A.every1 - 0.2, endOf('swing')), popScale(t, A.every1 - 0.2));
    // section: STEADY WIND, the swirls, the two beats, 5x faster, NOT IN TIME; THE BRIDGE SETS THE BEAT
    if (sh('section')) {
      placeEl(el.steady, 540, 320, fadeWin(t, A.steady - 0.2, A.five - 0.2), popScale(t, A.steady - 0.2));
      const v = toScreen(V3(-11.4, 2.5, 17), camera);
      placeEl(el.swirl, clampX(el.swirl, v.x), v.y - 120, fadeWin(t, A.swirls + 0.2, A.five));
      const mo = fadeWin(t, A.five - 0.15, A.keeping - 0.2);
      placeEl(el.m1, 90, 510, mo, null, "l"); placeEl(el.m2, 90, 600, mo, null, "l");
      el.m1.querySelector('.dot').style.opacity = (0.25 + 0.75 * flash(t, TSHED, 0)).toFixed(3);
      el.m2.querySelector('.dot').style.opacity = (0.25 + 0.75 * flash(t, TTW, TTW / 4)).toFixed(3);
      placeEl(el.five, 540, 340, fadeWin(t, A.five - 0.1, A.nothing - 0.1), popScale(t, A.five - 0.1));
      placeEl(el.nott, 540, 340, fadeWin(t, A.nothing - 0.05, A.keeping - 0.2), popScale(t, A.nothing - 0.05));
      placeEl(el.beat1, 540, 320, fadeWin(t, A.bridge2 - 0.1, endOf('section')), popScale(t, A.bridge2 - 0.1));
      placeEl(el.beat2, 540, 425, fadeWin(t, A.keeping - 0.1, endOf('section')), popScale(t, A.keeping - 0.1));
      placeEl(el.simp, 540, 1620, fadeWin(t, startOf('section') + 0.3, endOf('section')) * 0.85);
    } else for (const k of ['steady', 'swirl', 'm1', 'm2', 'five', 'nott', 'beat1', 'beat2', 'simp']) el[k].style.opacity = 0;
    // collapse: the time; carfall: TUBBY with a leader to the car
    placeEl(el.time, 540, 330, fadeWin(t, A.tore - 0.1, endOf('collapse')), popScale(t, A.tore - 0.1));
    if (sh('carfall')) {
      const o = fadeWin(t, A.tubby - 0.3, endOf('carfall'));
      cars[3].updateMatrixWorld(); const c = V3(0, 1.2, 0).applyMatrix4(cars[3].matrix);
      const g = toScreen(c, camera);
      const r = placeEl(el.tubby, clampX(el.tubby, g.x + 120), Math.max(330, g.y - 260), o);
      if (r) { setLine(tLine, [{ x: r.x + r.w / 2, y: r.y + r.h }, { x: g.x, y: g.y - 12 }], o); tDot.setAttribute('cx', g.x); tDot.setAttribute('cy', g.y - 12); tDot.style.opacity = o; }
      else { tLine.style.opacity = 0; tDot.style.opacity = 0; }
    } else { el.tubby.style.opacity = 0; tLine.style.opacity = 0; tDot.style.opacity = 0; }
    // the end: FLUTTER (not resonance), the 1950 truss, then the call to the long video
    placeEl(el.flutter, 540, 330, fadeWin(t, A.flutter - 0.1, A.andyet - 0.15), popScale(t, A.flutter - 0.1));
    placeEl(el.notres, 540, 440, fadeWin(t, A.flutter + 0.25, A.andyet - 0.15));
    placeEl(el.truss, 540, 1210, fadeWin(t, A.deep - 0.2, A.andyet - 0.15));
    placeEl(el.cta, 540, 520, fadeWin(t, D - 2.0, D + 1, 0.2), popScale(t, D - 2.0));
  }

  // ================================================================== update
  let curShot = null;
  const m4 = new THREE.Matrix4(), flip = new THREE.Matrix4().makeRotationY(Math.PI);
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    curShot = shot;
    const set = setOf(shot);
    for (const [k, g] of Object.entries(SETS)) g.visible = k === set;
    scene.fog = null; scene.environment = null; scene.background = null;
    const cam = cameraFor(shot, t);
    if (Q.get('cam')) { const c = Q.get('cam').split(',').map(Number); cam.pos = V3(c[0], c[1], c[2]); cam.tgt = V3(c[3], c[4], c[5]); cam.fov = c[6] || 40; }
    camera.position.copy(cam.pos); camera.fov = cam.fov; camera.near = set === 'world' ? 0.5 : 0.05; camera.far = set === 'world' ? 9000 : 900;
    camera.up.set(0, 1, 0); camera.lookAt(cam.tgt); camera.updateProjectionMatrix();

    if (set === 'world') {
      const isNew = shot === 'new';
      applySky(isNew ? SUNNY : OVERCAST);
      scene.environment = isNew ? ENV.new : ENV.old;
      scene.fog = new THREE.Fog(isNew ? '#C3D3E0' : '#BEC2C0', isNew ? 900 : 500, isNew ? 7000 : 4800);
      sun.intensity = isNew ? 3.2 : 1.6; hemi.intensity = isNew ? 0.9 : 1.25;
      sun.color.set(isNew ? '#FFE8C8' : '#F4EEE4');
      const focus = shot === 'deck' || shot === 'back' ? V3(-260, Y0, 0) : shot === 'tilt' ? V3(-260, Y0, 0) : shot === 'thin' ? V3(-180, Y0, 0)
        : shot === 'cars' ? V3(carX(0, t), Y0, 0) : shot === 'carfall' ? V3(-240, Y0 - 20, 0) : shot === 'new' ? V3(-160, Y0, 0) : V3(0, 60, 0);
      const R = ['deck', 'back', 'tilt', 'thin', 'cars', 'carfall', 'new'].includes(shot) ? 140 : 520;
      aimSun(focus, R, isNew ? SUNNY.sunDir : OVERCAST.sunDir);
      sky.material.uniforms.uTime.value = t; sea.material.uniforms.uT.value = t;
      sea.material.uniforms.uAmp.value = isNew ? 0.5 : 0.75;
      // the bridge
      const m = motion(shot, t);
      const falling = shot === 'collapse' || shot === 'carfall';
      bridge.set({ old: !isNew, ...m, fall: falling ? fallPlan(t, m) : [] });
      // cars
      const showCars = shot === 'cars';
      for (let i = 0; i < 3; i++) {
        const c = cars[i]; c.visible = showCars;
        if (!showCars) continue;
        const x = carX(i, t), z = CARS[i].z;
        m4.copy(bridge.deckFrame(x, Y0, z)); if (CARS[i].v < 0) m4.multiply(flip);
        c.matrix.copy(m4);
      }
      const ab = ['film', 'tilt', 'grow', 'collapse', 'carfall'].includes(shot);
      cars[3].visible = ab;
      if (ab) cars[3].matrix.copy(bridge.deckFrame(CAR_X, Y0, CAR_Z));
      // splashes
      for (let k = 0; k < spl.max; k++) spl.U.uS.value[k].set(0, 0, 0, -1);
      if (falling) { let k = 0; for (const s of SPLASH) { const age = t - s.t; if (age < 0 || age > 7 || k >= spl.max) continue; spl.U.uS.value[k].set(s.x, 0, s.z, age); spl.U.uSz.value[k].set(PW + 4, 16); k++; } }
      spl.U.uPx.value = 1920 / (2 * Math.tan(camera.fov * Math.PI / 360)) * 0.02;
      // wind-driven rain across the deck (the steady wind), heavier on the day itself
      const rain = { deck: 0.42, back: 0.42, tilt: 0.38, carfall: 0.3, new: 0.28 }[shot] ?? 0;
      streaks.visible = rain > 0;
      streakU.uA.value = rain; streakU.uT.value = t;
      streakU.uC.value.copy(shot === 'new' ? V3(-160, Y0 - 4, 0) : shot === 'carfall' ? V3(-290, Y0 + 4, -30) : cam.pos.clone().add(V3(40, -2, 0)));
      streakU.uBox.value.set(shot === 'new' ? 120 : 110, shot === 'new' ? 22 : 26, 70);
      streakU.uSpeed.value = shot === 'new' ? 16 : 22;
    } else if (set === 'park') {
      scene.environment = ENVP; scene.fog = new THREE.Fog('#0E1220', 20, 90);
      park.set({ angle: swingAngle(t) });
      ppl.begin();
      const sw = park.seatWorld, a = swingAngle(t);
      // the child: facing away from the father, hands on the chains, leaning back on the way up, legs pumping
      const vel = -Math.sin(2 * Math.PI * (t - A.every1) / SW_T);         // + while swinging forward (+z)
      ppl.set(0, { x: sw.x, y: sw.y - 0.5 * 0.62 + 0.03, z: sw.z + 0.04, yaw: -Math.PI / 2 - a * 0.15, scale: 0.62, sit: true,
        arms: [0.62 - a * 0.25, 0.75, 0.62 - a * 0.25, 0.75, 0.62, 0.62], knee: 0.35 * vel - 0.1, thigh: 0.15 * vel,
        lean: -a * 0.9 - 0.08, headTilt: -0.15 - a * 0.4, headTurn: 0.12 * Math.sin(t * 0.9), mouth: 0.3 + 0.35 * Math.max(0, -a / 0.5) });
      // the father: reaches as the seat comes back, pushes at the back extreme, then lets his arms fall and watches
      let push = 0, reachK = 0;
      for (const tb of PUSHES) { push = Math.max(push, Math.exp(-((t - tb - 0.05) ** 2) / 0.06)); reachK = Math.max(reachK, Math.exp(-((t - tb + 0.25) ** 2) / 0.18)); }
      const amp = swingAmp(t), arm = Math.max(push, reachK);
      const sh = lerp(0.12, 1.4, arm), el = lerp(0.35, 0.12, push);
      ppl.set(1, { x: 0.05, y: 0, z: -park.CH * Math.sin(amp) - 0.78 + 0.12 * push, yaw: -Math.PI / 2 + 0.06 * Math.sin(t * 0.7), scale: 1.0,
        arms: [sh, el, sh * 0.96, el + 0.05, 0.1, 0.1], lean: 0.04 + 0.2 * push, headTilt: 0.12 - 0.1 * a, headTurn: 0.05 * Math.sin(t * 1.3), mouth: 0.15 + 0.2 * push });
      ppl.commit();
      for (let i = 0; i < 2; i++) { heads[i].group.matrix.copy(ppl.headMat[i]); heads[i].group.matrixWorldNeedsUpdate = true; }
      heads[0].look(V3(1, 0.05 - a * 0.3, 0.1 * Math.sin(t * 0.9)));
      { const d = park.seatWorld.clone().add(V3(0, 0.3, 0)).sub(V3(0.05, 1.62, -park.CH * Math.sin(amp) - 0.78)); heads[1].look(V3(1, d.y / Math.max(0.3, Math.abs(d.z)), 0)); }
    } else {
      // the section: the wind sweeps in on "steady", swirls from "swirls", the twist grows once the bridge keeps time
      const Ph = twPh(t);
      const amp = 0.2 + 0.05 * ramp(t, A.swirls, A.nothing) + 0.18 * ramp(t, A.keeping, A.every2 + 0.4);
      const th = amp * Math.sin(Ph);
      const vel = Math.cos(Ph);                 // the twist's speed: + while the +z edge rises
      sec.set({ t, th, U: 18, Tshed: TSHED, shedFrom: A.swirls - 0.6, swirl: ramp(t, A.swirls - 0.4, A.swirls + 0.6), on: 1,
        sweep: ramp(t, startOf('section') - 0.2, A.steady + 0.4, ease.out), push: vel, pushAmt: ramp(t, A.turning - 0.3, A.fresh), hot: ramp(t, A.turning - 0.3, A.fresh) });
      scene.background = null;
    }
    if (!opt.sub) overlays(ft, shot);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push(m.type + ': ' + (p.diagnostics.fragmentShader.log || p.diagnostics.vertexShader.log || p.diagnostics.programLog).slice(0, 400)); } }); return out; };
  window.dbg = {
    headVis: () => heads.map((h) => h.group.children.map((c) => c.visible)),
    heads: () => heads.map((h) => { h.group.updateMatrixWorld(true); const v = new THREE.Vector3(0.05, 0.15, 0).applyMatrix4(h.group.matrixWorld); return [v.x, v.y, v.z].map((a) => +a.toFixed(3)); }),
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; },
  };
  const SEPIA = { world: 0.82, park: 0, section: 0 };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.04, vignette: 0.36, exposure: 1.0, bloom: 0.18, bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      const sh = shotAt(t)[0];
      if (sh === 'collapse' || sh === 'carfall' || sh === 'swing') return Math.max(1, Number(Q.get('blur') ?? 2));
      return 1;
    },
    look(t) {
      const sh = shotAt(t)[0], set = setOf(sh);
      const old = set === 'world' && sh !== 'new';
      const fr = Math.round(t * 60);
      const flick = old ? 1 + 0.022 * Math.sin(fr * 2.7) * Math.sin(fr * 0.73 + 1) : 1;
      const exp = { world: old ? 1.05 : 0.95, park: 1.45, section: 1.25 }[set] * flick;
      return { exposure: exp, sepia: old ? SEPIA.world : 0, grain: old ? 0.06 : 0.03 };
    },
  };
}

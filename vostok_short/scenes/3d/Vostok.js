// scenes/3d/Vostok.js -- "the coldest place on Earth" as one 3D world, cut on the words:
//   station  the plateau at night: the hero thermometer (the hook, the record, the finale, which loops into frame 0),
//            the station under the aurora, the polar-night time-lapse, the warmth leaving the snow, boiling water
//            thrown into the air, diesel like jelly, metal cracking, the lit windows of the winter crew.
//   map      Antarctica from above, then tilted: Vostok on the top of the ice sheet, 3.5 km up, 1,260 km from the sea;
//            warm sea air dying out on the way in.
//   cut      a cut-open slab of the ice sheet: the dive down 3.7 km of ice to the hidden lake, the lake itself, more
//            water than Lake Ontario, still liquid; the rise back to the station on top.
// Everything is a pure function of t; the finale's camera lands exactly on frame 0.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { DEG } from '/scenes/3d/lib/common.js';
import { buildSky } from '/scenes/3d/lib/sky.js';
import { buildSnow, buildDust, makeHeight } from '/scenes/3d/lib/snow.js';
import { buildStation, tempY } from '/scenes/3d/lib/station.js';
import { buildPerson, buildIceCloud, buildSteam, buildDrum, buildPipe } from '/scenes/3d/lib/life.js';
import { buildMap, MAP } from '/scenes/3d/lib/map.js';
import { buildCut, CUT } from '/scenes/3d/lib/cut.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function mulberryLocal(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, W / HH, 0.01, 8000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);            // continuous over the loop (the finale runs into frame 0)
  const L = (a, b, k) => a.clone().lerp(b, k);

  // ================================================================== sets
  const SETS = { station: new THREE.Group(), map: new THREE.Group(), cut: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.map.position.set(0, -1500, 0);
  SETS.cut.position.set(0, -3000, 0);
  const SETOF = { map: 'map', wind: 'map', dive: 'cut', lakeset: 'cut', rise: 'cut' };
  const setOf = (shot) => SETOF[shot] || 'station';

  // ---------------------------------------------------------------- the station on the plateau
  const sky = buildSky({}); scene.add(sky.mesh);
  const drifts = [{ x: -8, z: -40, r: 8, h: 1.2, sx: 24, sz: 5 }, { x: 24, z: -31, r: 8, h: 0.8 }, { x: 1.5, z: -0.6, r: 0.6, h: 0.18 }, { x: 0.1, z: 0.1, r: 0.35, h: 0.12 }];
  const height = makeHeight(drifts);
  const snow = buildSnow({ height }); SETS.station.add(snow.mesh);
  const st = buildStation({ height }); SETS.station.add(st.group);
  const TH = st.thermo;
  const thermoW = (T = null) => { const v = V3(0, T === null ? 0 : tempY(T), 0.012); return TH.group.localToWorld(v); };
  // lights: a cold sky, the aurora's green, the floodlights, a torch on the thermometer, light spilling from windows
  const hemi = new THREE.HemisphereLight(col('#2A3F70'), col('#0A1020'), 0.55);
  const skyKey = new THREE.DirectionalLight(col('#A9C8FF'), 0.35); skyKey.position.set(-40, 70, -60);
  const aurL = new THREE.DirectionalLight(col('#6CFFB0'), 0.22); aurL.position.set(-60, 30, -100);
  SETS.station.add(hemi, skyKey, aurL);
  const floodL = st.floods.map((f, i) => {
    const s = new THREE.SpotLight(col('#FFC27A'), i === 0 ? 380 : 220, 90, 0.55, 0.65, 1.6);
    s.position.copy(f.pos); s.target.position.copy(f.aim);
    if (i === 0) { s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0004; s.shadow.camera.near = 1; s.shadow.camera.far = 80; }
    SETS.station.add(s, s.target); return s;
  });
  const torch = new THREE.SpotLight(col('#FFEBD2'), 2.2, 6, 0.28, 0.7, 1.4);
  torch.position.set(-0.62, height(0, 0) + 1.9, 0.82); torch.castShadow = true; torch.shadow.mapSize.set(1024, 1024); torch.shadow.bias = -0.0002; torch.shadow.camera.near = 0.1; torch.shadow.camera.far = 6;
  SETS.station.add(torch, torch.target);
  const rim = new THREE.SpotLight(col('#9CC4FF'), 1.4, 5, 0.5, 0.8, 1.2); rim.position.set(0.9, height(0, 0) + 2.4, -1.2); SETS.station.add(rim, rim.target);
  const spill = [[-14, -40], [2, -40], [24, -31]].map(([x, z]) => { const p = new THREE.PointLight(col('#FFB060'), 60, 22, 1.8); p.position.set(x, height(x, z) + 4, z); SETS.station.add(p); return p; });
  // ice crystals in the air: a fine cloud round the lens and a wider one
  const dustNear = buildDust({ n: 2600, size: 1.6, D, wind: [0.5, -0.06, 0.18], seed: 3, sizePx: 1.3 });
  const dustFar = buildDust({ n: 6000, size: 16, D, wind: [2.2, -0.2, 0.6], seed: 7, sizePx: 2.4 });
  SETS.station.add(dustNear.pts, dustFar.pts);
  // reflections: a little night world (aurora band, warm windows, the torch)
  const stationEnv = (() => {
    const s = new THREE.Scene(); s.background = col('#03060E');
    const band = new THREE.Mesh(new THREE.SphereGeometry(5, 48, 24, 0, Math.PI * 2, Math.PI * 0.3, Math.PI * 0.1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.06, 0.3, 0.16), side: THREE.BackSide })); s.add(band);
    const top = new THREE.Mesh(new THREE.SphereGeometry(4.9, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.05, 0.08, 0.2), side: THREE.BackSide })); s.add(top);
    for (let i = 0; i < 7; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.35, 0.18), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.2, 0.9), side: THREE.DoubleSide })); w.position.set(-1.5 + i * 0.5, -0.05, -4.5); s.add(w); }
    const tl = new THREE.Mesh(new THREE.CircleGeometry(0.5, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 7, 5), side: THREE.DoubleSide })); tl.position.set(-2.8, 1.2, 3.4); tl.lookAt(0, 0, 0); s.add(tl);
    const fl = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(8, 5, 2.5), side: THREE.DoubleSide })); fl.position.set(-0.5, 1.8, -4.6); fl.lookAt(0, 0, 0); s.add(fl);
    const gnd = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.1, 0.16), side: THREE.DoubleSide })); gnd.rotation.x = -Math.PI / 2; gnd.position.y = -1; s.add(gnd);
    return pmrem.fromScene(s, 0.02).texture;
  })();

  // the polar worker (reads the thermometer by torchlight in the hook; throws the boiling water later)
  const man = buildPerson(); SETS.station.add(man.group);
  const READ_AT = V3(-0.78, 0, 0.92);
  const THROW_AT = V3(-3.2, 0, -14.5);
  const cloud = buildIceCloud({}); SETS.station.add(cloud.pts);
  const potSteam = buildSteam({}); SETS.station.add(potSteam.pts);
  const drum = buildDrum(); SETS.station.add(drum.group); drum.group.position.set(7, height(7, -7), -7); drum.group.rotation.y = -0.6;
  const pipe = buildPipe(); SETS.station.add(pipe.group); pipe.group.position.set(9.5, height(9.5, -6) + 0.95, -6); pipe.group.rotation.y = -0.3;
  const workLamp = new THREE.PointLight(col('#FFD39A'), 6, 6, 1.6); workLamp.position.set(8.4, height(8, -6) + 2.2, -5.2); workLamp.castShadow = true; workLamp.shadow.mapSize.set(1024, 1024); workLamp.shadow.bias = -0.0005; SETS.station.add(workLamp);
  const sunL = new THREE.DirectionalLight(col('#FFB070'), 0); sunL.position.set(0, 20, -200); SETS.station.add(sunL);
  // heat leaving the snow: warm motes rising straight up (radiate shot)
  const heat = (() => {
    const n = 2400, r = mulberryLocal(31), a = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { a[i * 4] = r(); a[i * 4 + 1] = r(); a[i * 4 + 2] = r(); a[i * 4 + 3] = r(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); geo.setAttribute('ra', new THREE.BufferAttribute(a, 4));
    const U = { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Vector3() }, uH: { value: 1080 * 1.5 / 2 / Math.tan(20 * Math.PI / 180) } };
    const pts = new THREE.Points(geo, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 ra; uniform float uT, uK, uH; uniform vec3 uC; varying vec4 vC;
        void main(){
          float life = 2.2 + ra.z * 2.;
          float tt = mod(uT + ra.w * life, life);
          vec3 p = uC + vec3((ra.x - 0.5) * 14., 0.02 + tt * tt * 2.2 + tt * 1.2, (ra.y - 0.5) * 14.);
          p.x += sin(tt * 2. + ra.z * 9.) * 0.15;
          vec4 mv = modelViewMatrix * vec4(p, 1.);
          gl_Position = projectionMatrix * mv;
          float a = smoothstep(0., 0.4, tt) * (1. - smoothstep(life * 0.5, life, tt)) * uK;
          vC = vec4(mix(vec3(1., 0.25, 0.04), vec3(1., 0.6, 0.2), ra.z) * 5., a * 0.8);
          gl_PointSize = -mv.z < 0.15 ? 0. : clamp(0.1 * uH / -mv.z, 1.5, 40.);
        }`,
      fragmentShader: 'varying vec4 vC; void main(){ vec2 c = gl_PointCoord - 0.5; float a = exp(-dot(c, c) * 9.) * vC.a; gl_FragColor = vec4(vC.rgb, a); }' }));
    pts.frustumCulled = false; return { pts, U };
  })();
  SETS.station.add(heat.pts);

  // ---------------------------------------------------------------- the map of Antarctica
  const antTex = await new THREE.TextureLoader().loadAsync('/assets/antarctica.png');
  antTex.flipY = false; antTex.colorSpace = THREE.NoColorSpace; antTex.anisotropy = 8; antTex.generateMipmaps = true;
  const antImg = (() => { const c = document.createElement('canvas'); c.width = antTex.image.width; c.height = antTex.image.height; const x = c.getContext('2d'); x.drawImage(antTex.image, 0, 0); return x.getImageData(0, 0, c.width, c.height); })();
  const map = buildMap({ tex: antTex, img: antImg }); SETS.map.add(map.group);
  const mapW = (v) => v.clone().add(SETS.map.position);
  const VOS = map.vostok.clone();

  // ---------------------------------------------------------------- the cut through the ice
  const cut = buildCut(); SETS.cut.add(cut.group); cut.U.uOrigin.value.copy(SETS.cut.position);
  const cutL = new THREE.DirectionalLight(col('#CFE4FF'), 1.4); cutL.position.set(-20, 40, 30); SETS.cut.add(cutL);
  const cutA = new THREE.HemisphereLight(col('#4A6A9A'), col('#0A0A10'), 0.6); SETS.cut.add(cutA);
  const cutW = (x, y, z) => V3(x, y, z).add(SETS.cut.position);
  cut.cubes.position.set(0, -CUT.ice - CUT.lake - 2, CUT.d / 2 + 16);
  cut.cubeV.position.set(-5.2, 10.5 / 2, 0); cut.cubeO.position.set(5.6, 7.08 / 2, 0);

  // the thermometer's reading over the film
  const T0 = -52, RATE = 3.0;                                 // frame 0: -52 °C, falling 3 °C a second (Mars at ~2.7 s)
  function tempAt(t) {
    const s = shotAt(t)[0];
    if (s === 'finale' || t > D * 0.5 && s !== 'record') return T0 - RATE * tau(t);
    if (t < startOf('record')) return T0 - RATE * t;
    const tr = startOf('record'), Tr = T0 - RATE * tr;
    const k = ramp(t, tr + 0.15, A.rec + 0.25, ease.inOut);
    const settle = 0.5 * Math.sin(clamp01((t - A.rec - 0.25) / 0.6) * Math.PI * 2) * Math.exp(-Math.max(0, t - A.rec - 0.25) * 4) * (t > A.rec + 0.25 ? 1 : 0);
    return lerp(Tr, -89.2, k) - settle;
  }
  const frostAt = (t) => {
    const s = shotAt(t)[0];
    if (s === 'record') return lerp(0.5, 0.92, ramp(t, A.rec - 0.1, A.degrees + 0.4, ease.out));
    return 0.42 + 0.016 * tau(t);
  };

  // ================================================================== cameras
  function thermoCam(t) {
    // frame 0 and the finale: close on the column's top, which falls through the Mars mark; the camera follows it down
    const u = tau(t), T = T0 - RATE * u;
    const top = thermoW(T + 3 + 1.0 * Math.sin(u * 0.6));
    const pos = top.clone().add(V3(0.23 - 0.008 * u, -0.035, 0.53 + 0.004 * u));
    return { pos, tgt: top.clone().add(V3(-0.036, -0.014, 0)), fov: 30 };
  }
  function cameraFor(name, t) {
    const s = startOf(name), e = endOf(name), k = clamp01((t - s) / (e - s));
    switch (name) {
      case 'thermo': return thermoCam(t);
      case 'reveal': {
        // pull back and up from the thermometer to the station under the aurora
        const a = thermoCam(s), kk = ease.inOut(ramp(t, s, e - 0.2));
        const d = Math.exp(lerp(Math.log(0.3), Math.log(34), kk));
        const dir = V3(lerp(0.29, 0.22, kk), lerp(0.1, 0.26, kk), 1).normalize();
        const tg = L(a.tgt, V3(-4, 6, -48), Math.pow(kk, 0.8));
        const piv = L(a.tgt, V3(0, height(0, 0) + 1.6, 0), kk);
        return { pos: piv.clone().addScaledVector(dir, d), tgt: tg, fov: lerp(36, 40, kk) };
      }
      case 'record': {
        const kk = ease.out(k);
        const tgt = thermoW(lerp(-80, -86, kk)).add(V3(0.035, 0, 0));
        return { pos: tgt.clone().add(V3(lerp(-0.24, -0.16, kk), lerp(0.05, 0.02, kk), lerp(0.56, 0.42, kk))), tgt, fov: 30 };
      }
      case 'finale': {
        const f = thermoCam(t), uu = clamp01((t - s) / (D - 0.25 - s)), kk = 1 - Math.pow(1 - uu, 2.8);
        const far = V3(10, 9, 30);
        const pos = L(far, f.pos, kk);
        return { pos, tgt: L(V3(-3, 5, -40), f.tgt, Math.min(1, kk * 1.15)), fov: lerp(42, 30, kk) };
      }
    }
    const hS = (x, z) => height(x, z);
    switch (name) {
      case 'map': {
        // straight down on the continent, then tilting to see the ice sheet as a dome
        const tilt = ease.inOut(ramp(t, A.top - 0.6, A.three + 0.4));
        const zoom = ease.inOut(ramp(t, A.thousand - 0.8, A.sea));
        const v = mapW(VOS);
        const el = lerp(89, 26, tilt) * DEG, az = lerp(0.3, 0.75, tilt) + 0.04 * (t - s);
        const dist = lerp(lerp(285, 120, tilt), 175, zoom);
        const tgt = L(mapW(V3(4, 0, 4)), v.clone().add(V3(0, 3, 0)), tilt * (1 - zoom * 0.55));
        const pos = tgt.clone().add(V3(Math.cos(el) * Math.sin(az) * dist, Math.sin(el) * dist, Math.cos(el) * Math.cos(az) * dist));
        return { pos, tgt, fov: 40 };
      }
      case 'wind': {
        const v = mapW(VOS), kk = ease.inOut(k);
        const el = lerp(30, 40, kk) * DEG, az = 0.75 + 0.04 * (s - startOf('map')) + 0.12 * kk, dist = lerp(175, 205, kk);
        const tgt = L(mapW(V3(4, 0, 4)), v, 0.45).add(V3(0, 2, 0));
        return { pos: tgt.clone().add(V3(Math.cos(el) * Math.sin(az) * dist, Math.sin(el) * dist, Math.cos(el) * Math.cos(az) * dist)), tgt, fov: 40 };
      }
      case 'night': {
        // low on the snow past the station, looking up at the sky turning; a slow push
        return { pos: V3(lerp(26, 24, k), hS(26, 22) + 1.6, lerp(24, 21, k)), tgt: V3(-6, 22 + 6 * k, -60), fov: 46 };
      }
      case 'radiate': {
        const up = ease.inOut(ramp(t, A.escapes - 0.4, A.space_e));
        const base = V3(12, hS(12, 12), 12);
        const pos = base.clone().add(V3(lerp(1.8, 1.2, up), lerp(0.55, 0.6, up), lerp(2.6, 1.8, up)));
        const tgt = L(base.clone().add(V3(-1, 0.1, -2)), base.clone().add(V3(-1.5, 30, -6)), up);
        return { pos, tgt, fov: lerp(38, 46, up) };
      }
      case 'throw': {
        const kk = ease.inOut(k);
        const P0 = THROW_AT.clone(); P0.y = hS(P0.x, P0.z);
        const w = ease.inOut(ramp(t, A.thrown - 0.2, A.icew));
        return { pos: P0.clone().add(V3(lerp(0.9, 2.4, w), lerp(1.1, 1.5, w), lerp(5.6, 8.6, w))), tgt: P0.clone().add(V3(lerp(0.25, 2.0, w), lerp(1.35, 2.5, w), 0)), fov: 42 };
      }
      case 'diesel': {
        const tp = drum.tap.getWorldPosition(V3(0, 0, 0));
        return { pos: tp.clone().add(V3(lerp(0.55, 0.45, k), lerp(-0.05, -0.1, k), lerp(0.75, 0.65, k))), tgt: tp.clone().add(V3(0.02, -0.18, 0)), fov: 34 };
      }
      case 'metal': {
        const c = pipe.group.localToWorld(V3(0, 0, 0));
        return { pos: c.clone().add(V3(lerp(0.25, 0.2, k), lerp(0.28, 0.24, k), lerp(0.95, 0.85, k))), tgt: c.clone().add(V3(0.02, 0.02, 0)), fov: 32 };
      }
      case 'crew': {
        const kk = ease.inOut(ramp(t, s + 0.4, e));
        const w = V3(-8 - 17 + 4 * 4.3, hS(-8, -48) + 5.2, -48 + 6);
        const pos = w.clone().add(V3(lerp(1.4, 14, kk), lerp(-0.6, 2.5, kk), lerp(4.2, 34, kk)));
        return { pos, tgt: L(w, w.clone().add(V3(-4, 4, -6)), kk), fov: lerp(36, 42, kk) };
      }
      case 'dive': {
        const kk = ease.inOut(ramp(t, A.underneath - 0.1, e + 0.2));
        const y = lerp(1.0, -CUT.ice + 1.2, kk);
        const push = ease.out(ramp(t, s, A.underneath));
        const pos = cutW(lerp(8, 6, push), y + lerp(5, 1.5, Math.max(push, kk)), CUT.d / 2 + lerp(22, 12, push));
        const tgt = cutW(-6, y - lerp(0.5, 2, kk), CUT.d / 2 - 2);
        return { pos, tgt, fov: 40 };
      }
      case 'lakeset': {
        const kk = ease.inOut(ramp(t, s, A.ontario + 0.3));
        const yl = -CUT.ice - CUT.lake / 2;
        const pos = cutW(lerp(-3, 1, kk), lerp(yl + 1.0, yl + 6, kk), lerp(CUT.d / 2 + 11, CUT.d / 2 + 52, kk));
        return { pos, tgt: cutW(lerp(-4, 0.5, kk), lerp(yl - 0.5, yl - 1, kk), 0), fov: 40 };
      }
      case 'rise': {
        const kk = ease.inOut(k);
        return { pos: cutW(lerp(10, 22, kk), lerp(-30, 6, kk), lerp(CUT.d / 2 + 55, CUT.d / 2 + 88, kk)), tgt: cutW(lerp(1, -4, kk), lerp(-34, -17, kk), 0), fov: 40 };
      }
    }
    return { pos: V3(14, 7, 30), tgt: V3(-6, 5, -45), fov: 40 };
  }

  // ================================================================== update
  function updateStation(t, shot) {
    const ph = (t / D) * Math.PI * 2;
    sky.U.uPhase.value = ph;
    TH.setTemp(tempAt(t));
    TH.U.uFrost.value = frostAt(t);
    const people = shot === 'crew' ? 1 : 0.0;
    for (const w of st.windows) { w.U.uT.value = t / D * 4; w.U.uPeople.value = people; }
    st.cups.rotation.y = -ph * 60;
    for (const m of st.masts) { const on = Math.sin(ph * 40) > 0.2 ? 1 : 0.08; m.lamp.material.color.setRGB(12 * on, 0.8 * on, 0.4 * on); }
    // sky: polar night by default; the night shot runs a time-lapse (the sun sets, then the stars wheel)
    let sunEl = -30, rot = 0, trail = 0, lit = 1;
    if (shot === 'night') {
      const s0 = startOf('night'), kSet = ramp(t, s0, A.risew + 0.3, ease.inOut);
      sunEl = lerp(3, -18, kSet);
      const kSpin = ramp(t, A.fourm - 0.9, endOf('night') + 0.2, ease.in);
      rot = kSpin * 0.35; trail = 0;
      lit = ramp(t, s0 + 0.3, A.risew, ease.inOut);
    }
    sky.U.uSunEl.value = sunEl; sky.U.uSunAz.value = Math.PI / 2; sky.U.uPoleRot.value = rot; sky.U.uTrail.value = trail;
    sky.U.uAurora.value = shot === 'night' ? ramp(t, A.fourm, endOf('night'), ease.inOut) * 0.6 : shot === 'radiate' ? 0.35 : 1;
    const day = clamp01(1 + sunEl / 10);
    sunL.intensity = 2.6 * clamp01(sunEl / 4 + 0.6) * day; hemi.intensity = 0.55 + 1.2 * day * day; hemi.color.set(day > 0.05 ? '#5A6E9A' : '#2A3F70');
    for (const w of st.windows) w.U.uLit.value = shot === 'night' ? lit : 1;
    // the worker: reading the thermometer by torchlight (hook, reveal, record, finale) or throwing the water
    const throwing = shot === 'throw';
    man.group.visible = ['thermo', 'reveal', 'record', 'finale', 'throw'].includes(shot);
    if (throwing) {
      man.group.position.set(THROW_AT.x, height(THROW_AT.x, THROW_AT.z), THROW_AT.z); man.group.rotation.set(0, Math.PI / 2 - 0.15, 0);
      const k = t < A.thrown ? lerp(0, 0.55, ramp(t, A.boiling - 0.25, A.thrown, ease.inOut)) : lerp(0.55, 1, ramp(t, A.thrown, A.thrown + 0.9, ease.out));
      man.pose('throw', k);
    } else {
      man.group.position.set(READ_AT.x, height(READ_AT.x, READ_AT.z), READ_AT.z);
      man.group.rotation.set(0, Math.atan2(0 - READ_AT.x, 0 - READ_AT.z) + 0.25, 0);
      man.pose('torch', (tau(t) / D) * 2);
    }
    man.group.updateMatrixWorld(true);
    // the torch follows the worker's hand
    const th = thermoW(-60);
    if (!throwing) { torch.position.copy(man.torchTip()); }
    torch.target.position.copy(th); torch.target.updateMatrixWorld();
    torch.intensity = throwing ? 0 : 2.2;
    rim.target.position.copy(th); rim.target.updateMatrixWorld();
    // the throw: release on "thrown"; the cloud blooms on "bursts"
    const rel = A.thrown + 0.02;
    cloud.pts.visible = throwing && t > rel;
    if (cloud.pts.visible) {
      const tm = (t - rel) * 0.82;                          // a touch of slow motion
      cloud.U.uT.value = tm;
      cloud.U.uO.value.copy(relMouth || man.potMouth());
      cloud.U.uDir.value.set(1, 0.75, -0.1).normalize(); cloud.U.uSide.value.set(0, 0, 1);
      cloud.U.uLP.value.copy(st.floods[0].pos);
    }
    potSteam.pts.visible = throwing && t < rel + 0.1;
    if (potSteam.pts.visible) { potSteam.U.uT.value = t; potSteam.U.uO.value.copy(man.potMouth()); potSteam.U.uK.value = 1; }
    // props
    drum.group.visible = shot === 'diesel'; pipe.group.visible = shot === 'metal'; workLamp.visible = shot === 'diesel' || shot === 'metal';
    drum.setGoo(ramp(t, startOf('diesel') - 0.2, endOf('diesel') + 0.3, (x) => x));
    pipe.set(t - (A.crack - 0.04));
    // heat leaving the snow
    heat.pts.visible = shot === 'radiate';
    heat.U.uT.value = t; heat.U.uC.value.set(11, height(11, 10), 10);
    heat.U.uK.value = shot === 'radiate' ? ramp(t, startOf('radiate'), A.warmth, ease.inOut) * (1 - ramp(t, A.space, endOf('radiate'))) : 0;
    snow.U.uWarm.value = shot === 'radiate' ? (1 - ramp(t, A.warmth, A.space, ease.inOut)) * 0.9 : 0;
    // dust lights
    const tdir = th.clone().sub(torch.position).normalize();
    const dl = [{ pos: torch.position, col: col('#FFE2B8'), k: throwing ? 0 : 2.6, range: 1.4, dir: tdir, cos: Math.cos(0.3) },
      { pos: st.floods[0].pos, col: col('#FFC27A'), k: 1.6, range: 30, dir: st.floods[0].aim.clone().sub(st.floods[0].pos).normalize(), cos: Math.cos(0.6) },
      { pos: st.floods[1].pos, col: col('#FFC27A'), k: 1.2, range: 30, dir: st.floods[1].aim.clone().sub(st.floods[1].pos).normalize(), cos: Math.cos(0.6) },
      { pos: workLamp.position, col: col('#FFD39A'), k: workLamp.visible ? 1.4 : 0, range: 2.5 }];
    dustNear.setLights(dl); dustFar.setLights(dl);
    for (const d of [dustNear, dustFar]) { d.U.uT.value = t; d.U.uCam.value.copy(camera.position); }
    dustNear.U.uAmb.value = 0.03; dustFar.U.uAmb.value = 0.02;
  }
  let relMouth = null;

  function updateMap(t, shot) {
    const v = map.pin;
    const pk = ramp(t, A.vostokw - 0.35, A.vostokw + 0.1, ease.out);
    v.scale.setScalar(Math.max(0.001, pk) * (1 + 0.25 * Math.exp(-Math.max(0, t - A.vostokw) * 6) * (t > A.vostokw ? 1 : 0)));
    const pr = ((t - A.vostokw) * 0.8) % 1;
    map.ring.scale.setScalar(1 + 3 * Math.max(0, pr)); map.ring.material.opacity = t > A.vostokw ? 0.9 * (1 - Math.max(0, pr)) : 0;
    // height bar on "three and a half kilometres up"
    const hb = ramp(t, A.three - 0.1, A.up + 0.3, ease.out);
    map.bar.visible = hb > 0.001 && shot === 'map';
    map.barLine.scale.y = Math.max(0.001, hb * VOS.y); map.tickB.position.y = hb * VOS.y;
    // the route to the coast
    const rk = ramp(t, A.thousand - 0.25, A.sea + 0.1, ease.inOut);
    const nIdx = map.routeTube.geometry.index.count;
    map.routeTube.geometry.setDrawRange(0, Math.floor(rk * nIdx / 6) * 6);
    map.routeTube.visible = rk > 0; map.routeLine.visible = false;
    map.AU.uT.value = t; map.AU.uK.value = shot === 'wind' ? ramp(t, startOf('wind'), A.warm, ease.inOut) : 0;
    map.U.uT.value = t;
  }

  function updateCut(t, shot) {
    cut.U.uT.value = t;
    cut.U.uHeat.value = ramp(t, A.liquid - 0.4, A.liquid + 0.5, ease.inOut) * (shot === 'lakeset' ? 1 : shot === 'rise' ? 1 : 0);
    const co = ramp(t, A.lakew - 0.1, A.lakew + 0.4, ease.out) * (shot === 'lakeset' ? 1 : 0) * (1 - ramp(t, A.still1 - 0.3, A.still1 + 0.2));
    const oo = ramp(t, A.ontario - 0.2, A.ontario + 0.3, ease.out) * (shot === 'lakeset' ? 1 : 0) * (1 - ramp(t, A.still1 - 0.3, A.still1 + 0.2));
    cut.cubeV.material.uniforms.uO.value = co; cut.cubeV.material.uniforms.uFill.value = co;
    cut.cubeO.material.uniforms.uO.value = oo; cut.cubeO.material.uniforms.uFill.value = oo;
    cut.cubes.visible = co + oo > 0.001;
    cut.lamp.material.color.setRGB(Math.sin(t * 2 * Math.PI / D * 40) > 0.2 ? 8 : 0.6, 0.5, 0.3);
  }

  function update(t) {
    const [shot] = shotAt(t);
    const setName = setOf(shot);
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    sky.mesh.visible = true;
    scene.fog = null; scene.background = col('#000000'); scene.environment = stationEnv; scene.environmentIntensity = 0.6;
    if (setName === 'map') { sky.U.uAurora.value = 0; sky.U.uSunEl.value = -30; sky.U.uTrail.value = 0; sky.U.uPoleRot.value = 0.4; sky.U.uMilky.value = 0.8; updateMap(t, shot); }
    else sky.U.uMilky.value = 1;
    if (setName === 'cut') { scene.background = col('#03070D'); sky.U.uAurora.value = 0.55; sky.U.uSunEl.value = -30; sky.U.uTrail.value = 0; sky.U.uPoleRot.value = 0; updateCut(t, shot); }
    // the throw: remember where the pot was when the water left it
    if (shot === 'throw') {
      const rel = A.thrown + 0.02;
      man.group.position.set(THROW_AT.x, height(THROW_AT.x, THROW_AT.z), THROW_AT.z); man.group.rotation.set(0, Math.PI / 2 - 0.15, 0);
      man.pose('throw', 0.55); man.group.updateMatrixWorld(true); relMouth = man.potMouth();
    }
    if (setName === 'station') updateStation(t, shot);   // pose objects before the camera follows them
    scene.updateMatrixWorld(true);
    const cam = cameraFor(shot, t);
    if (Q.has('cam')) { const c = Q.get('cam').split(',').map(Number); cam.pos.set(c[0], c[1], c[2]); cam.tgt.set(c[3], c[4], c[5]); if (c[6]) cam.fov = c[6]; }
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    const dd = cam.pos.distanceTo(cam.tgt);
    camera.near = dd < 2 ? 0.01 : setName === 'station' ? 0.1 : 0.5; camera.far = 9000;
    camera.updateProjectionMatrix(); camera.lookAt(cam.tgt); camera.updateMatrixWorld(true);
    if (setName === 'station') {
      scene.fog = new THREE.FogExp2(col('#0A1428'), 0.0009);
      for (const d of [dustNear, dustFar]) d.U.uCam.value.copy(camera.position);
    }
    overlays(t, shot);
  }

  // ================================================================== overlays
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const hideLine = (ln) => setLine(ln, [{ x: 0, y: 0 }], 0);
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };
  const el = {
    plate: ov.el('', 'plate'),
    temp: ov.el('−52.0 °C', 't xl cool'),
    mars: ov.el('COLDER THAN MARS', 't mid2'),
    marsLab: ov.el('MARS AVERAGE ≈ −60 °C', 't lab2 left3'),
    date: ov.el('21 JULY 1983', 't mid2'), dateLab: ov.el('A WINTER NIGHT', 't lab2'),
    tiny: ov.el('A TINY STATION', 't lab2'), ant: ov.el('ANTARCTICA', 't big'),
    rec: ov.el('−89.2 °C', 't xl cool'), recF: ov.el('−128.6 °F', 't lab2'),
    coldest: ov.el('THE COLDEST AIR<br>EVER MEASURED', 't mid2'),
    vname: ov.el('VOSTOK', 't big'), vsub: ov.el('RUSSIAN RESEARCH STATION', 't lab2'),
    pinLab: ov.el('VOSTOK', 't lab2 amb'),
    topIce: ov.el('ON TOP OF<br>THE ICE SHEET', 't mid2'),
    km35: ov.el('3.5 km', 't xl cool'), km35l: ov.el('UP · HEIGHT EXAGGERATED', 't lab2'),
    sea: ov.el('1,260 km', 't xl amb'), seal: ov.el('TO THE NEAREST SEA', 't lab2'),
    warm: ov.el('WARM OCEAN AIR', 't mid2 amb'), never: ov.el('ALMOST NEVER<br>GETS THERE', 't mid2 cool'),
    night: ov.el('POLAR NIGHT', 't mid'), nightL: ov.el('NO SUNRISE FOR', 't lab2'), months: ov.el('≈ 4 MONTHS', 't big cool'),
    cal: ov.el('APRIL', 't lab2'),
    dry: ov.el('DRY, CLEAR AIR', 't mid2'), esc: ov.el('THE LAST WARMTH<br>ESCAPES TO SPACE', 't mid2 amb'),
    boil: ov.el('BOILING WATER', 't mid2 amb'), burst: ov.el('→ A CLOUD OF ICE', 't mid2 cool'),
    diesel: ov.el('DIESEL', 't big amb'), dieselL: ov.el('THICK AS JELLY', 't lab2'),
    metal: ov.el('METAL', 't big'), metalL: ov.el('CAN CRACK LIKE GLASS', 't lab2'),
    crew: ov.el('≈ 13 PEOPLE', 't big'), crewL: ov.el('STAY THROUGH THE WINTER', 't lab2'),
    depth: ov.el('0 m', 't xl cool'), depthL: ov.el('BELOW THE STATION', 't lab2'),
    nts: ov.el('NOT TO SCALE', 't lab2'),
    hidden: ov.el('HIDDEN FOR', 't lab2'), myr: ov.el('15+ MILLION YEARS', 't mid2 amb'),
    lakeN: ov.el('LAKE VOSTOK', 't mid cool'),
    cubeVL: ov.el('VOSTOK<br><span class="cool">5,400 km³</span>', 't small'), cubeOL: ov.el('LAKE ONTARIO<br><span class="dim">1,640 km³</span>', 't small'),
    more: ov.el('MORE WATER THAN', 't lab2'),
    liquid: ov.el('STILL LIQUID', 't big cool'), liquidL: ov.el('≈ −3 °C · CRUSHED AND WARMED FROM BELOW', 't lab2'),
    topT: ov.el('−89.2 °C AIR', 't mid2 cool'), botT: ov.el('LIQUID WATER', 't mid2 cool'),
  };
  const ln = { mars: ov.line(P.accent, 4), pin: ov.line(P.accent, 3), top: ov.line(P.ink, 3), bot: ov.line(P.ink, 3) };
  if (Q.has('cover')) document.getElementById('overlay').style.display = 'none';
  const fmtT = (T) => `−${Math.abs(T).toFixed(1)} °C`;
  function overlays(t, name) {
    const hookOn = Math.max(1 - ramp(t, startOf('reveal') + 0.3, startOf('reveal') + 0.7), ramp(t, A.thermow - 0.2, D - 0.3));
    const recOn = fadeWin(t, startOf('record') + 0.05, endOf('record'));
    // the live reading (frame 0 = the last frame)
    const T = tempAt(t);
    el.temp.textContent = fmtT(T);
    place(el.temp, 540, 350, hookOn);
    const marsK = t < D * 0.5 ? fadeWin(t, A.mars - 0.15, startOf('reveal') + 0.5) : 0;
    place(el.mars, 540, 490, Math.max(marsK * (1 - ramp(t, A.winter1 - 0.25, A.winter1)), 0), popScale(t, A.mars - 0.15));
    place(el.date, 540, 490, t < D * 0.5 ? fadeWin(t, A.winter1 - 0.1, startOf('reveal') + 0.6) : 0, popScale(t, A.y1983 - 0.1));
    place(el.dateLab, 540, 575, t < D * 0.5 ? fadeWin(t, A.winter1 - 0.05, startOf('reveal') + 0.6) : 0);
    // the Mars mark: a leader from the label to the tick on the scale
    if (name === 'thermo' && t < A.winter1) {
      const m = toScreen(thermoW(-60).add(V3(0.03, 0, -0.004)), camera);
      const o = fadeWin(t, A.mars - 0.35, A.winter1, 0.2);
      const lx = 250, ly = Math.min(1250, Math.max(700, m.y - 150));
      el.marsLab.innerHTML = 'MARS<br>AVERAGE<br><span class="amb">≈ −60 °C</span>';
      place(el.marsLab, lx, ly, o);
      setLine(ln.mars, [{ x: lx + 10, y: ly + 90 }, { x: lx + 40, y: m.y }, { x: m.x - 6, y: m.y }], o);
    } else { el.marsLab.style.opacity = 0; hideLine(ln.mars); }
    place(el.tiny, 540, 330, fadeWin(t, A.tiny - 0.2, startOf('record')));
    place(el.ant, 540, 440, fadeWin(t, A.antarctica - 0.15, startOf('record')), popScale(t, A.antarctica - 0.15));
    place(el.rec, 540, 350, name === 'record' ? recOn : 0, popScale(t, A.rec + 0.25));
    el.rec.textContent = fmtT(name === 'record' ? tempAt(t) : -89.2);
    place(el.recF, 540, 470, fadeWin(t, A.degrees - 0.1, endOf('record')));
    place(el.coldest, 540, 560, fadeWin(t, A.coldest1 - 0.15, endOf('record')), popScale(t, A.coldest1 - 0.15));
    // ---- where
    const tops = [fadeWin(t, A.vostokw - 0.2, A.top - 0.3), fadeWin(t, A.top - 0.2, A.three - 0.2), fadeWin(t, A.three - 0.1, A.thousand - 0.2), fadeWin(t, A.thousand - 0.2, endOf('map')),
      fadeWin(t, A.warm - 0.2, endOf('wind')), fadeWin(t, A.sun - 0.2, endOf('night')), fadeWin(t, A.dry - 0.2, endOf('radiate')), fadeWin(t, A.boiling - 0.2, endOf('throw')),
      name === 'diesel' || name === 'metal' || name === 'crew' ? 1 : 0, fadeWin(t, A.underneath, endOf('dive')), name === 'lakeset' || name === 'rise' ? 1 : 0];
    ov.place(el.plate, 0, 0, { anchor: 'tl', opacity: 0.8 * Math.max(hookOn, recOn, fadeWin(t, A.tiny - 0.2, startOf('record')), ...tops) });
    place(el.vname, 540, 380, fadeWin(t, A.vostokw - 0.2, A.top - 0.3), popScale(t, A.vostokw - 0.2));
    place(el.vsub, 540, 500, fadeWin(t, A.vostokw, A.top - 0.3));
    if (name === 'map' || name === 'wind') {
      const p = toScreen(mapW(VOS).add(V3(0, 12.5, 0)), camera);
      const o = fadeWin(t, A.vostokw, endOf('wind'));
      place(el.pinLab, p.x + 110, p.y - 40, o * (name === 'map' && t < A.vostokw + 0.0 ? 0 : 1) * (t > A.top - 0.3 ? 1 : 0));
    } else el.pinLab.style.opacity = 0;
    place(el.topIce, 540, 400, fadeWin(t, A.top - 0.2, A.three - 0.2), popScale(t, A.top - 0.2));
    place(el.km35, 540, 370, fadeWin(t, A.three - 0.1, A.thousand - 0.2), popScale(t, A.three - 0.1));
    place(el.km35l, 540, 490, fadeWin(t, A.three, A.thousand - 0.2));
    place(el.sea, 540, 370, fadeWin(t, A.thousand - 0.2, endOf('map')), popScale(t, A.thousand - 0.2));
    place(el.seal, 540, 490, fadeWin(t, A.thousand - 0.1, endOf('map')));
    place(el.warm, 540, 380, fadeWin(t, A.warm - 0.2, A.never - 0.2), popScale(t, A.warm - 0.2));
    place(el.never, 540, 400, fadeWin(t, A.never - 0.15, endOf('wind')), popScale(t, A.never - 0.15));
    // ---- dark
    place(el.night, 540, 380, fadeWin(t, A.sun - 0.2, A.fourm - 0.4), popScale(t, A.sun - 0.2));
    place(el.nightL, 540, 330, fadeWin(t, A.fourm - 0.35, endOf('night')));
    place(el.months, 540, 450, fadeWin(t, A.fourm - 0.3, endOf('night')), popScale(t, A.fourm - 0.3));
    const months = ['APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST'];
    const mk = ramp(t, A.fourm - 0.3, endOf('night') - 0.2, (x) => x);
    el.cal.textContent = months[Math.min(4, Math.floor(mk * 5))];
    place(el.cal, 540, 575, fadeWin(t, A.fourm - 0.25, endOf('night')));
    place(el.dry, 540, 380, fadeWin(t, A.dry - 0.2, A.escapes - 0.3), popScale(t, A.dry - 0.2));
    place(el.esc, 540, 410, fadeWin(t, A.escapes - 0.25, endOf('radiate')), popScale(t, A.escapes - 0.25));
    // ---- life
    place(el.boil, 540, 380, fadeWin(t, A.boiling - 0.2, A.bursts - 0.2), popScale(t, A.boiling - 0.2));
    place(el.burst, 540, 380, fadeWin(t, A.bursts - 0.15, endOf('throw')), popScale(t, A.bursts - 0.15));
    place(el.diesel, 540, 370, name === 'diesel' ? fadeWin(t, startOf('diesel'), endOf('diesel'), 0.12) : 0, popScale(t, A.diesel - 0.1));
    place(el.dieselL, 540, 480, name === 'diesel' ? fadeWin(t, A.diesel, endOf('diesel'), 0.12) : 0);
    place(el.metal, 540, 370, name === 'metal' ? fadeWin(t, startOf('metal'), endOf('metal'), 0.1) : 0, popScale(t, A.metal - 0.1));
    place(el.metalL, 540, 480, name === 'metal' ? fadeWin(t, A.crack - 0.1, endOf('metal'), 0.1) : 0, popScale(t, A.crack - 0.05));
    place(el.crew, 540, 370, fadeWin(t, A.crew1 - 0.2, endOf('crew')), popScale(t, A.crew1 - 0.2));
    place(el.crewL, 540, 480, fadeWin(t, A.crew1, endOf('crew')));
    // ---- lake
    const dk = name === 'dive' ? ramp(t, A.underneath + 0.1, endOf('dive') + 0.2, ease.inOut) : 0;
    const dm = Math.round(dk * 3769 / 10) * 10;
    el.depth.textContent = (dk >= 0.995 ? '3,769' : dm.toLocaleString('en-US')) + ' m';
    place(el.depth, 540, 370, fadeWin(t, A.underneath, endOf('dive') + 0.1), dk >= 0.995 ? popScale(t, endOf('dive') + 0.05) : null);
    el.depthL.textContent = t > A.feet - 0.1 ? 'BELOW THEIR FEET' : 'OF ICE';
    place(el.depthL, 540, 490, fadeWin(t, A.underneath + 0.1, endOf('dive') + 0.1));
    place(el.nts, 540, 1610, name === 'dive' || name === 'lakeset' || name === 'rise' ? fadeWin(t, startOf('dive') + 0.3, endOf('rise')) * 0.8 : 0);
    place(el.hidden, 540, 330, fadeWin(t, A.hidden1 - 0.1, A.lies - 0.2));
    place(el.myr, 540, 420, fadeWin(t, A.millions - 0.2, A.lies - 0.2), popScale(t, A.millions - 0.2));
    place(el.lakeN, 540, 400, fadeWin(t, A.lakew - 0.1, A.ontario - 0.65), popScale(t, A.lakew - 0.1));
    place(el.more, 540, 330, fadeWin(t, A.ontario - 0.6, A.still1 - 0.2));
    if (name === 'lakeset' && t > A.lakew - 0.2) {
      const a = toScreen(cut.cubeV.getWorldPosition(V3(0, 0, 0)).add(V3(0, 7.2, 0)), camera), b = toScreen(cut.cubeO.getWorldPosition(V3(0, 0, 0)).add(V3(0, 5.2, 0)), camera);
      place(el.cubeVL, Math.max(40 + el.cubeVL.offsetWidth / 2, Math.min(1040 - el.cubeVL.offsetWidth / 2, a.x)), Math.max(700, a.y), fadeWin(t, A.lakew + 0.1, A.still1 - 0.2));
      place(el.cubeOL, Math.max(40 + el.cubeOL.offsetWidth / 2, Math.min(1040 - el.cubeOL.offsetWidth / 2, b.x)), Math.max(760, b.y), fadeWin(t, A.ontario - 0.1, A.still1 - 0.2), popScale(t, A.ontario - 0.1));
    } else { el.cubeVL.style.opacity = 0; el.cubeOL.style.opacity = 0; }
    place(el.liquid, 540, 380, fadeWin(t, A.still1 - 0.15, endOf('lakeset')), popScale(t, A.still1 - 0.15));
    place(el.liquidL, 540, 490, fadeWin(t, A.liquid, endOf('lakeset')));
    if (name === 'rise') {
      const o = fadeWin(t, A.coldest2 - 0.2, endOf('rise'));
      const a = toScreen(cutW(-6, 1.5, 2), camera), b = toScreen(cutW(4, -CUT.ice - CUT.lake / 2, CUT.d / 2), camera);
      place(el.topT, 540, 420, o, popScale(t, A.coldest2 - 0.2)); setLine(ln.top, [{ x: 540, y: 470 }, { x: a.x, y: a.y - 10 }], o);
      const o2 = fadeWin(t, A.hidden2 - 0.2, endOf('rise'));
      place(el.botT, 540, 1250, o2, popScale(t, A.hidden2 - 0.2)); setLine(ln.bot, [{ x: 540, y: 1200 }, { x: b.x, y: b.y + 10 }], o2);
    } else { el.topT.style.opacity = 0; el.botT.style.opacity = 0; hideLine(ln.top); hideLine(ln.bot); }
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(3)), tgt: c.tgt.toArray().map((v) => +v.toFixed(3)) }; },
    temp: (t) => tempAt(t),
    heat: (t) => { update(t); return JSON.stringify({ k: heat.U.uK.value, vis: heat.pts.visible, c: heat.U.uC.value.toArray(), warm: snow.U.uWarm.value, par: heat.pts.parent && heat.pts.parent.visible }); },
    cloud: (t) => { update(t); return { vis: cloud.pts.visible, o: cloud.U.uO.value.toArray().map((v) => +v.toFixed(2)), t: cloud.U.uT.value, man: man.group.position.toArray().map((v) => +v.toFixed(2)), rot: man.group.rotation.y, cam: camera.position.toArray().map((v) => +v.toFixed(2)), errs: window.shaderErrors() }; },
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.026, vignette: 0.32, exposure: Number(Q.get('expo') ?? 1.0), bloom: Number(Q.get('bloom') ?? 0.2), bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      const K = Math.max(1, Number(Q.get('blur') ?? 3));
      for (const [a, b] of [[-1, 0.4], [startOf('reveal'), startOf('record') + 0.3], [startOf('finale') - 0.1, D + 1]]) if (t > a && t < b) return K;
      return 1;
    },
    look(t) {
      const shot = shotAt(t)[0];
      if (Q.has('focus')) return { dof: { focus: Number(Q.get('focus')), range: Number(Q.get('range') ?? 1), max: 12 } };
      if (Q.has('nodof')) return {};
      if (shot === 'thermo' || shot === 'record' || shot === 'finale' || shot === 'reveal') {
        const c = cameraFor(shot, t); const f = c.pos.distanceTo(c.tgt);
        return { dof: { focus: f, range: Math.max(0.05, 0.25 * f), max: 7 * clamp01(2.5 - f * 0.5) } };
      }
      return {};
    },
  };
}

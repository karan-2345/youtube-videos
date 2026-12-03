// scenes/3d/Sail.js -- the light-sail Short as one 3D world, cut on the words.
//   space   the sail at the origin, flying along +Y; the laser column comes up from far below. Earth (launch shot only)
//           sits far below. The sky is at infinity; in the sail's own view it shows aberration and Doppler shifts
//           (lib/sky.js). The scattered light is drawn as directions seen from Earth (lib/photons.js).
//   array   the laser array on a desert plateau at night (x = +4000).
//   train   a train at dusk seen from above (x = -4000): the "ball tossed sideways" picture.
// Everything is a pure function of t. The film loops: the last shot swings back onto the hook's first camera, and every
// periodic motion repeats a whole number of times in D. During the freeze-frame the light's own clock stops.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { buildSky, GAL_N, GAL_C, ALPHA_CEN } from '/scenes/3d/lib/sky.js';
import { buildBeam, glowSprite, displayWl, wlColor, stretchOf } from '/scenes/3d/lib/beam.js';
import { buildSail } from '/scenes/3d/lib/sail.js';
import { buildScatter, buildDust } from '/scenes/3d/lib/photons.js';
import { buildArrow } from '/scenes/3d/lib/arrows.js';
import { buildEarth } from '/scenes/3d/lib/earth.js';
import { buildArray } from '/scenes/3d/lib/array.js';
import { buildTrain } from '/scenes/3d/lib/train.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W / HH, 0.05, 40000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const shotAt = (t) => { let s = CUTS[0][0]; for (const c of CUTS) if (t >= c[1]) s = c[0]; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const per = (t, n) => (TAU * n * t) / D;                // a phase that repeats n times over the film
  const shake = (t, t0, amp, f = 38, k = 5) => (t > t0 ? amp * Math.exp(-(t - t0) * k) * Math.sin((t - t0) * f) : 0);

  // ================================================================== the sky (shared; drawn at infinity)
  const sky = buildSky(renderer, {}); scene.add(sky.group);
  sky.uniforms.uPx.value = SS;
  let envSpace, envDusk;
  {
    const s = new THREE.Scene(); const sk = buildSky(renderer, { nStars: 3000 }); s.add(sk.group);
    sk.uniforms.uGain.value = 1.4;
    const warm = new THREE.Mesh(new THREE.SphereGeometry(50, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.5, 0.42, 0.36), side: THREE.BackSide }));
    warm.position.set(0, 0, 0); warm.scale.set(0.3, 0.3, 0.3); warm.position.set(-30, 25, 20); s.add(warm);
    envSpace = pmrem.fromScene(s, 0.0, 0.1, 1000).texture;
  }

  // ================================================================== space set
  const SPACE = new THREE.Group(); scene.add(SPACE);
  const sail = buildSail({ D }); SPACE.add(sail.group);
  const beamIn = buildBeam(); SPACE.add(beamIn.mesh);
  const beamOut = buildBeam(); SPACE.add(beamOut.mesh);
  const hit = glowSprite(); SPACE.add(hit.mesh);
  const scat = buildScatter(sail.R, sail.heightAt, 1500, 5, D, 1.5); SPACE.add(scat.mesh);
  const dust = buildDust(700, [16, 40, 16]); SPACE.add(dust.mesh);
  const under = new THREE.DirectionalLight(0x8090ff, 6); under.position.set(0.2, -10, 0.3); SPACE.add(under, under.target);
  const key = new THREE.DirectionalLight(0xffe2c0, 1.4); key.position.set(-6, 5, 2); SPACE.add(key, key.target);
  const push = buildArrow(P.cool, { r: 0.075, head: 0.45 }); SPACE.add(push.group);
  const ghost = buildArrow(P.cool, { r: 0.075, head: 0.45 }); SPACE.add(ghost.group);
  const pull = buildArrow(P.accent, { r: 0.075, head: 0.45 }); SPACE.add(pull.group);
  const net = buildArrow('#FFFFFF', { r: 0.06, head: 0.38 }); SPACE.add(net.group);
  const EARTH_R = 900, EARTH_C = V3(0, -1700, 0);
  const earth = buildEarth(EARTH_R); SPACE.add(earth.group);
  earth.group.position.copy(EARTH_C);
  earth.setSun(V3(-0.4, -0.62, -0.68));
  const siteGlow = glowSprite(); SPACE.add(siteGlow.mesh);

  // ================================================================== the array set (+X), the train set (-X)
  const ARR = new THREE.Group(); ARR.position.set(4000, 0, 0); scene.add(ARR);
  const array = buildArray(); ARR.add(array.group);
  const arrBeam = buildBeam(); ARR.add(arrBeam.mesh);
  const arrGlow = glowSprite(); ARR.add(arrGlow.mesh);
  const TRN = new THREE.Group(); TRN.position.set(-4000, 0, 0); scene.add(TRN);
  const train = buildTrain({ VT: 20, VB: 15 }); TRN.add(train.group);
  const ballGlow = glowSprite(); TRN.add(ballGlow.mesh);
  const dusk = new THREE.DirectionalLight(0xffb27a, 2.6);
  dusk.castShadow = true; dusk.shadow.mapSize.set(2048, 2048);
  Object.assign(dusk.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 900 });
  dusk.shadow.bias = -0.0005; TRN.add(dusk, dusk.target);
  const duskHemi = new THREE.HemisphereLight(0x8aa0d8, 0x2a2418, 1.0); TRN.add(duskHemi);
  const skyMat = () => new THREE.ShaderMaterial({
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; void main(){ float h = vD.y; vec3 c = mix(vec3(1.0, 0.55, 0.3), vec3(0.18, 0.3, 0.62), smoothstep(0.0, 0.35, h));
      c = mix(c, vec3(0.05, 0.08, 0.2), smoothstep(0.35, 0.9, h)); gl_FragColor = vec4(c * 0.9, 1.0); }`,
    side: THREE.BackSide, depthWrite: false,
  });
  const duskSky = new THREE.Mesh(new THREE.SphereGeometry(2500, 48, 24), skyMat()); TRN.add(duskSky);
  { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat())); envDusk = pmrem.fromScene(s, 0.0, 0.1, 1000).texture; }
  const trainFog = new THREE.Fog(0x9a8478, 160, 1100);

  // ================================================================== the speed (fraction of c) over the film
  const B_HOOK0 = 0.62;
  function betaAt(t, shot) {
    switch (shot) {
      case 'hook': return lerp(B_HOOK0, 0.75, ramp(t, 0.0, A.p75a + 0.1, (u) => 1 - Math.pow(1 - u, 1.5)));
      case 'sailview': return lerp(0.2, 0.75, ramp(t, A.faster - 0.3, A.p75b + 0.05, ease.inOut));
      case 'sweep1': return lerp(0.12, 0.55, ramp(t, A.near - 0.2, A.like + 0.1, ease.inOut));
      case 'sweep2': return t < A.p75c + 0.05 ? lerp(0.6, 0.75, ramp(t, startOf('sweep2') - 0.05, A.p75c + 0.05, ease.out))
        : lerp(0.75, 0.86, ramp(t, A.p75c + 0.05, A.small, ease.inOut));
      case 'fight': return 0.86;
      case 'perfect': return lerp(0.86, B_HOOK0, ramp(t, A.allof, D - 0.3, ease.inOut));
    }
    return 0.0;
  }
  // the light's own clock: it stops during the freeze-frame (the jump back at the unfreeze is hidden in a flash)
  const FREEZE = startOf('fight') + 0.35;
  const lightT = (t) => (t >= FREEZE && t < startOf('perfect') ? FREEZE : t);
  // the beam's crests: n per film when unstretched; in the sail's view the phase is integrated so the crests stretch
  const NCREST = 300, LAM0 = 0.9, CVIS = (LAM0 * NCREST) / D;
  function crestPhase(t, shot) {
    if (shot !== 'sailview') return -per(t, NCREST);
    const s0 = startOf('sailview'); let ph = -per(s0, NCREST);
    const N = 48, dt = (t - s0) / N;
    for (let i = 0; i < N; i++) { const tm = s0 + (i + 0.5) * dt; ph -= TAU * CVIS * dt / (LAM0 * stretchOf(betaAt(tm, shot))); }
    return ph;
  }

  // ================================================================== sky orientation per shot (fixed within a shot)
  const E_GAL = new THREE.Vector3().crossVectors(GAL_N, GAL_C);
  const SKY_AIM = {
    hook: [V3(-0.5, 0.35, -0.8), V3(0.5, 1, -0.1)], perfect: [V3(-0.5, 0.35, -0.8), V3(0.5, 1, -0.1)],
    launch: [V3(-0.9, 0.3, -0.4), V3(0.3, 1, 0.2)],
    sailview: [V3(-0.45, -0.55, -0.7), V3(0.5, -0.2, 1)], scatter: [V3(-0.75, 0.1, -0.65), V3(0.25, 1, -0.3)],
    sweep1: [V3(-0.9, 0.3, -0.45), V3(0.2, 1, 0.35)], sweep2: [V3(-0.9, 0.3, -0.45), V3(0.2, 1, 0.35)],
    fight: [V3(-0.7, 0.35, -0.65), V3(0.4, 1, 0.1)], array: [V3(-0.15, 0.5, -1), V3(1, 0.45, 0)], train: [V3(0, 1, 0), V3(1, 0, 0)],
  };
  // the star shot: Alpha Centauri high ahead; the sail 18 deg below it on screen; the camera recedes along that line
  const AC_W = V3(0.10, 0.985, 0.14).normalize();
  const acHoriz = V3(AC_W.x, 0, AC_W.z).normalize();
  const toSailDir = acHoriz.clone().multiplyScalar(Math.cos(THREE.MathUtils.degToRad(62))).add(V3(0, Math.sin(THREE.MathUtils.degToRad(62)), 0)).normalize();
  const starLook = toSailDir.clone().add(AC_W).normalize();
  {
    // the band runs up and to the right through Alpha Centauri; the galactic centre is 44 deg along it, off the top
    const lr = new THREE.Vector3().crossVectors(starLook, V3(0, 1, 0)).normalize(), lu = new THREE.Vector3().crossVectors(lr, starLook).normalize();
    const ut = lu.multiplyScalar(0.85).addScaledVector(lr, 0.5).projectOnPlane(AC_W).normalize();
    const l = 0.768;
    SKY_AIM.star = [AC_W.clone().multiplyScalar(Math.cos(l)).addScaledVector(ut, Math.sin(l)), AC_W.clone().multiplyScalar(Math.sin(l)).addScaledVector(ut, -Math.cos(l))];
  }
  SKY_AIM.arraywide = SKY_AIM.array;
  const SKYQ = {};
  for (const [k, [c, a]] of Object.entries(SKY_AIM)) { sky.aim(c, a); SKYQ[k] = sky.group.quaternion.clone(); }
  const acWorld = ALPHA_CEN.clone().applyQuaternion(SKYQ.star).normalize();

  // ================================================================== cameras
  // the hook camera: below the sail's plane, a slow arc; the loop's last shot swings back onto it (hookCam(t - D))
  const hookPolar = (t) => ({ a: 0.42 + 0.04 * t, r: 10.6 - 0.24 * t, y: -3.7 + 0.1 * t, ty: 0.2 - 0.02 * t, fov: 46 });
  const fromPolar = (p) => ({ pos: V3(p.r * Math.cos(p.a), p.y, p.r * Math.sin(p.a)), tgt: V3(0, p.ty, 0), fov: p.fov });
  const fightPolar = (u) => ({ a: lerp(0.32, 1.3, ease.inOut(u)), r: lerp(12.4, 11.6, u), y: lerp(-0.2, 1.7, ease.inOut(u)), ty: 1.45, fov: 46 });
  const L = (a, b, k) => a.clone().lerp(b, k);
  // the star shot: the sail 12 deg below the middle of the frame, Alpha Centauri 12 deg above it; the camera recedes
  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0)), e = ease.inOut(u);
    switch (name) {
      case 'hook': { const c = fromPolar(hookPolar(t)); c.pos.y += shake(t, A.pulling, 0.07); c.pos.x += shake(t, A.pulling, 0.05, 31); return c; }
      case 'array': return { pos: L(V3(-48, 4.4, 70), V3(-38, 5.0, 57), e).add(ARR.position), tgt: L(V3(12, 3.2, -8), V3(14, 4.2, -12), e).add(ARR.position), fov: 50 };
      case 'arraywide': return { pos: L(V3(-226, 52, 296), V3(-250, 66, 326), e).add(ARR.position), tgt: L(V3(0, 150, 0), V3(0, 162, 0), e).add(ARR.position), fov: 66 };
      case 'launch': {
        const az = lerp(0.95, 1.06, e), el = THREE.MathUtils.degToRad(lerp(41, 44, e)), d = lerp(9.6, 8.9, e);
        const pos = V3(d * Math.cos(el) * Math.cos(az), d * Math.sin(el), d * Math.cos(el) * Math.sin(az));
        const look = THREE.MathUtils.degToRad(lerp(-49, -51, e));
        const fw = V3(-Math.cos(az) * Math.cos(look), Math.sin(look), -Math.sin(az) * Math.cos(look));
        return { pos, tgt: pos.clone().add(fw.multiplyScalar(10)), fov: 58 };
      }
      case 'star': {
        const d = lerp(10.5, 20, ease.inOut(ramp(t, s0, s1 + 0.3)));
        const pos = toSailDir.clone().multiplyScalar(-d);
        return { pos, tgt: pos.clone().add(starLook.clone().multiplyScalar(10)), fov: 56 };
      }
      case 'sailview': {
        // looking back down the beam from beside the sail; then (for "push seven times more gently") out to the side
        const k = ramp(t, A.samel - 0.55, A.samel + 0.5, ease.inOut);
        const p1 = L(V3(3.6, 2.2, 2.1), V3(3.4, 2.0, 2.0), ramp(t, s0, A.samel));
        const hz = V3(-p1.x, 0, -p1.z).normalize(), el = THREE.MathUtils.degToRad(-56);
        const t1 = p1.clone().add(hz.multiplyScalar(Math.cos(el) * 10)).add(V3(0, Math.sin(el) * 10, 0));
        const p2 = L(V3(7.2, -0.9, 4.0), V3(6.8, -0.7, 3.8), ramp(t, A.samel, s1)), t2 = V3(0, 0.9, 0);
        return { pos: L(p1, p2, k), tgt: L(t1, t2, k), fov: lerp(60, 50, k) };
      }
      case 'scatter': {
        const k = ramp(t, A.nosail - 0.4, A.little + 0.2, ease.inOut);
        return { pos: L(V3(8.8, -1.3, 5.0), V3(7.6, -2.0, 4.4), k), tgt: L(V3(0, -0.25, 0), V3(0, -0.7, 0), k), fov: 46 };
      }
      case 'sweep1': return { pos: L(V3(9.6, -1.0, 2.4), V3(9.0, -0.8, 2.6), e), tgt: V3(0, 0.1, 0), fov: 46 };
      case 'train': {
        const cz = lerp(-6, 22, e);
        return { pos: V3(9, 66, cz - 36).add(TRN.position), tgt: V3(9, 0, cz + 4).add(TRN.position), fov: 50 };
      }
      case 'sweep2': {
        const c = { pos: L(V3(9.0, -0.7, 2.4), V3(9.3, -0.55, 3.0), e), tgt: V3(0, 0.1, 0), fov: 46 };
        c.pos.y += shake(t, A.kick, 0.08); c.pos.z += shake(t, A.kick, 0.06, 29);
        return c;
      }
      case 'fight': return fromPolar(fightPolar(u));
      case 'perfect': {
        const f = fightPolar(1), h = hookPolar(t - D), k = ramp(t, A.best - 0.3, D - 0.12, ease.inOut);
        const p = {}; for (const key of ['a', 'r', 'y', 'ty', 'fov']) p[key] = lerp(f[key], h[key], k);
        p.a += 0.06 * ramp(t, s0, A.best) * (1 - k);
        return fromPolar(p);
      }
    }
    return { pos: V3(0, 5, 12), tgt: V3(0, 0, 0), fov: 40 };
  }
  const setOf = (n) => (n === 'array' || n === 'arraywide' ? 'array' : n === 'train' ? 'train' : 'space');

  // ================================================================== overlays
  const el = {
    plate: ov.el('', 'plate'),
    speed: ov.el('75%', 't big'), speedLab: ov.el('OF LIGHT SPEED', 't label'),
    frame: ov.el('', 't label'),
    notScale0: ov.el('ARROWS NOT TO SCALE', 't label'),
    starshot: ov.el('BREAKTHROUGH STARSHOT', 't small'), starshotLab: ov.el('A REAL PLAN · ANNOUNCED IN 2016', 't label'),
    gw: ov.el('100 GIGAWATTS', 't mid'), gwLab: ov.el('OF LASER LIGHT', 't label'),
    gram: ov.el('≈ 1 GRAM', 't mid'), gramLab: ov.el('A SAIL ABOUT 4 METRES ACROSS', 't label'),
    ac: ov.el('ALPHA CENTAURI', 't small'), acLab: ov.el('THE NEAREST STAR SYSTEM · 4.37 LIGHT-YEARS', 't label'),
    years: ov.el('≈ 20 YEARS', 't mid'), yearsLab: ov.el('AT 20% OF LIGHT SPEED', 't label'),
    wave: ov.el('1 WAVE', 't label'), waveX: ov.el('EACH WAVE 2.6× LONGER', 't small'),
    push7: ov.el('PUSH ÷ 7', 't mid'), push7Lab: ov.el('THE SAME LASERS, SEVEN TIMES GENTLER', 't label'),
    colours: ov.el('COLOURS NOT TO SCALE · THE REAL LASER IS INFRARED', 't label'),
    mirror: ov.el('MIRRORED BACK', 't small'), scattered: ov.el('SCATTERED', 't small'),
    helps: ov.el('+ A LITTLE PUSH', 't small'),
    swept: ov.el('SWEPT FORWARD', 't mid'),
    toss: ov.el('TOSSED SIDEWAYS', 't small'), fwd: ov.el('…BUT IT STILL GOES FORWARD', 't small'),
    heading: ov.el('SCATTERED LIGHT NOW HEADS FORWARD', 't label'),
    drag: ov.el('A SMALL DRAG', 't mid'), dragLab: ov.el('DRAWN MUCH BIGGER THAN LIFE', 't label'),
    study: ov.el('SHEN & LI, 2026 (PREPRINT)', 't label'),
    pushL: ov.el('PUSH', 't small'), pullL: ov.el('PULL', 't small'), netL: ov.el('NET', 't small'), netLab: ov.el('STILL FORWARD', 't label'),
    scale: ov.el('ARROWS NOT TO SCALE', 't label'),
    fight: ov.el('LIGHT FIGHTING ITSELF', 't mid'),
    perfect: ov.el('A PERFECT MIRROR', 't mid'), perfectLab: ov.el('ALL OF THE LIGHT PUSHES', 't label'),
  };
  el.plate.parentNode.insertBefore(el.plate, el.plate.parentNode.firstChild);
  if (Q.has('cover')) { document.getElementById('overlay').style.display = 'none'; document.getElementById('leaders').style.display = 'none'; }
  el.speed.style.fontSize = '150px'; el.fight.style.fontSize = '84px';
  const col = (k, c) => { el[k].style.color = c; };
  col('gw', '#B9B2FF'); col('gram', P.gold); col('years', P.gold); col('ac', '#FFE2A8'); col('push7', P.cool); col('waveX', '#FF9A6A');
  col('swept', '#FFD27A'); col('drag', P.accent); col('pullL', P.accent); col('pushL', P.cool); col('netL', '#FFFFFF'); col('fight', '#FFFFFF');
  col('perfect', P.cool); col('mirror', '#C3CBFF'); col('scattered', '#FFD27A'); col('helps', P.cool); col('heading', '#FFD27A');
  col('toss', '#FFFFFF'); col('fwd', '#FFB25A'); col('starshot', '#FFFFFF');
  for (const k of ['colours', 'scale', 'notScale0', 'study']) el[k].style.fontSize = '30px';
  el.fwd.style.fontSize = '54px';
  const lines = { wave: ov.line('#FFFFFF', 4), toss: ov.line('#FFFFFF', 5), tossHead: ov.line('#FFFFFF', 5) };
  lines.toss.setAttribute('stroke-dasharray', '16 12');
  const acRing = ov.dot('none', 40); acRing.setAttribute('stroke', '#FFD27A'); acRing.setAttribute('stroke-width', 4); acRing.style.opacity = 0;
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const hideLine = (ln) => { ln.style.opacity = 0; };
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const win = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const pop = (t, a) => (t > a ? 1 + 0.22 * Math.exp(-(t - a) * 9) * Math.cos((t - a) * 14) : 1);
  const place = (e, x, y, o, p = 1) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (o > 0 && p !== 1) e.style.transform += ` scale(${p.toFixed(3)})`; };
  const clampX = (x, w = 0) => Math.min(1080 - 60 - w / 2, Math.max(60 + w / 2, x));

  // ================================================================== update
  let lastShot = null;
  function update(t, { frameT = t } = {}) {
    const shot = shotAt(frameT);
    const set = setOf(shot);
    SPACE.visible = set === 'space'; ARR.visible = set === 'array'; TRN.visible = set === 'train';
    sky.group.visible = set !== 'train';
    scene.fog = set === 'train' ? trainFog : null;
    scene.environment = set === 'train' ? envDusk : envSpace;
    scene.environmentIntensity = set === 'array' ? 0.35 : 1.0;
    if (lastShot !== shot) { sky.group.quaternion.copy(SKYQ[shot]); sky.group.updateMatrixWorld(true); lastShot = shot; }

    const c = cameraFor(shot, t);
    camera.position.copy(c.pos); camera.up.copy(c.up || V3(0, 1, 0)); camera.lookAt(c.tgt);
    camera.fov = c.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);

    const beta = betaAt(t, shot);
    const lt = lightT(t);
    if (set === 'space') updateSpace(t, lt, shot, beta);
    else if (set === 'array') updateArray(t);
    else updateTrain(t);
    scene.updateMatrixWorld(true);
    overlays(t, shot, beta);
  }

  function updateSpace(t, lt, shot, beta) {
    const sailFrame = shot === 'sailview';
    sky.setMotion(sailFrame ? beta : 0, V3(0, 1, 0));
    sky.uniforms.uGain.value = shot === 'star' ? 0.95 : shot === 'launch' ? 0.35 : 0.5;
    sky.uniforms.uStarGain.value = shot === 'star' ? 1.15 : 1.0;
    const earthOn = shot === 'launch';
    earth.group.visible = earthOn; siteGlow.mesh.visible = earthOn;
    if (earthOn) earth.set({ t, spin: 0.9 });
    // ---------------------------------------------------------------- the incoming beam
    // in Earth's frame it keeps the laser's colour; in the sail's view it is stretched: redder, weaker
    const st = sailFrame ? stretchOf(beta) : 1;
    const wlIn = displayWl(st), colIn = wlColor(wlIn);
    const pushRatio = sailFrame ? (1 - beta) / (1 + beta) : 1;
    const Iin = 0.42 * (sailFrame ? 0.35 + 0.65 * Math.sqrt(pushRatio) : 1);
    const beamFrom = earthOn ? V3(0, EARTH_C.y + EARTH_R + 1, 0) : V3(0, -2600, 0);
    beamIn.set({ a: beamFrom, b: V3(0, 0.07, 0), w: 1.35, wl: wlIn, I: Iin * (shot === 'sweep1' || shot === 'sweep2' ? 0.75 : 1), lambda: LAM0 * st, phase: crestPhase(lt, shot),
      waves: sailFrame ? 0.9 : 0.55, fade: earthOn ? 3000 : 900, t: lt, flare: 0.25, halo: 1.8, white: 0.1 });
    // the reflected beam. Seen from Earth it is stretched twice on the way back (deep red); in the sail's view it
    // leaves with the colour the sail sees. Brighter when the sail is a better mirror.
    const mirrorNow = mirrorAt(t, shot);
    const bOut = shot === 'launch' || shot === 'star' || shot === 'scatter' ? 0 : beta;
    const stOut = sailFrame ? st : (1 + bOut) / (1 - bOut);
    const Iout = (sailFrame ? 0.1 : shot === 'scatter' ? 0.3 : 0.22) * (0.75 + 0.5 * mirrorNow);
    beamOut.set({ a: beamFrom, b: V3(0, 0.07, 0), w: 1.05, wl: displayWl(stOut), I: Iout, lambda: LAM0 * stOut, phase: per(lt, 90),
      waves: 0.5, fade: 700, t: lt, flare: 0, white: 0.0, halo: 1.6 });
    hit.set(V3(0, 0.02, 0), 2.8, colIn, 0.22 * Iin / 0.42);
    under.color.copy(colIn); under.intensity = 7 * Iin / 0.42;
    key.intensity = earthOn ? 0.9 : shot === 'star' ? 0.8 : 1.3;
    key.position.copy(earthOn ? V3(-5, 3, -7) : V3(-6, 5, 2));
    if (earthOn) siteGlow.set(V3(0, EARTH_C.y + EARTH_R + 3, 0), 90, wlColor(displayWl(1)), 1.3);
    // ---------------------------------------------------------------- the sail
    let kick = 0;
    if (shot === 'hook' && t > A.pulling - 0.05) kick = t - (A.pulling - 0.05);
    if (shot === 'sweep2' && t > A.kick - 0.05) kick = t - (A.kick - 0.05);
    sail.set({ t: lt, ripple: 1, beamCol: colIn, beamI: 2.2 * Iin / 0.42, glow: 1, mirror: mirrorNow, scat: 0.35 * (1 - mirrorNow),
      kick: kick > 0 && kick < 1.4 ? kick * (1 - kick / 1.4) * 2.2 : 0 });
    // ---------------------------------------------------------------- the scattered light (directions seen from Earth)
    let dens = 0.34 * (1 - mirrorNow), sI = 0.55, sBeta = beta;
    if (shot === 'launch' || shot === 'star') dens = 0.0;
    if (sailFrame) { dens = 0.1; sBeta = 0; }
    if (shot === 'scatter') { dens = 0.03 + 0.4 * ramp(t, A.little - 0.3, A.scattered1 + 0.3, ease.inOut); sI = 0.7; }
    if (shot === 'sweep1' || shot === 'sweep2') { dens = 0.45; sI = 0.95; }
    if (shot === 'fight') { dens = 0.4; sI = 0.65; }
    const sw = shot === 'sweep1' || shot === 'sweep2' || shot === 'fight';
    scat.set({ beta: sBeta, t: lt, I: sI, stretch: stretchOf(sBeta), density: dens, reach: 5.2, len: sw ? 0.75 : 0.5, w: sw ? 0.014 : 0.01, period: 1.5, hue: 1 });
    // ---------------------------------------------------------------- dust streaming past (12 passes per film)
    dust.set({ y: (lt * 40 * 12) / D, len: 1.4 * (0.4 + beta), I: shot === 'scatter' || shot === 'star' ? 0.15 : 0.4, col: colIn, yc: -3, beamR: 1.4 });
    // ---------------------------------------------------------------- the arrows
    let pushL = 0, pushO = 0, pullL = 0, pullO = 0, netL = 0, netO = 0, gO = 0, gL = 3.2;
    let pushCol = P.cool;
    if (shot === 'hook') {
      pushO = fadeIn(t, A.push0 - 0.1, A.push0 + 0.25); pushL = 1.8 * ramp(t, A.push0 - 0.1, A.push0 + 0.5, ease.out);
      pullO = fadeIn(t, A.pulling - 0.05, A.pulling + 0.15); pullL = 1.5 * ramp(t, A.pulling - 0.05, A.pulling + 0.4, ease.out);
    }
    if (sailFrame) {
      pushO = fadeIn(t, A.samel - 0.2, A.samel + 0.2);
      pushL = lerp(3.2, 3.2 / 7, ramp(t, A.seven - 0.05, A.gently + 0.2, ease.inOut)) * ramp(t, A.samel - 0.2, A.samel + 0.4, ease.out);
      gO = 0.22 * fadeIn(t, A.seven, A.seven + 0.4);
    }
    if (shot === 'scatter') { pushO = fadeIn(t, A.helps - 0.1, A.helps + 0.2); pushL = 1.0 * ramp(t, A.helps - 0.1, A.helps + 0.45, ease.out); }
    if (shot === 'sweep1' || shot === 'sweep2') {
      // the scattered light's recoil: up (a push) below 3/4 c, zero at 3/4, down (a drag) above. Drawn exaggerated.
      const m = (0.75 - beta) / 0.6;
      if (m >= 0) { pushO = 1; pushL = m * 1.5; }
      else { pullO = 1; pullL = -m * 1.6; }
      if (shot === 'sweep2' && t > A.kick - 0.05) pullL = lerp(pullL, 1.9, ramp(t, A.kick - 0.05, A.kick + 0.3, ease.out));
    }
    if (shot === 'fight') {
      const s0 = startOf('fight');
      pushO = fadeIn(t, A.stillsp - 0.2, A.stillsp + 0.2); pushL = 2.6 * ramp(t, A.stillsp - 0.2, A.mirrorpart + 0.4, ease.out);
      pullO = 1; pullL = 1.5;
      netO = fadeIn(t, A.stillsp - 0.1, A.stillsp + 0.3); netL = lerp(1.15, 0.9, ramp(t, A.pushing - 0.1, A.pulling2 + 0.6, ease.inOut)) * ramp(t, A.stillsp - 0.1, A.stillsp + 0.5, ease.out);
      // push and pull strain against each other on "fighting"
      const w = t > A.fighting ? Math.sin((t - A.fighting) * 11) * Math.exp(-(t - A.fighting) * 1.6) : 0;
      pushL += 0.22 * w; pullL -= 0.22 * w;
      if (t < s0 + 0.01) pullO = 1;
    }
    if (shot === 'perfect') {
      const g = ramp(t, A.perfect2 - 0.2, A.perfect2 + 0.6, ease.inOut);
      pushO = 1 - ramp(t, A.supposed2 + 0.3, D - 0.35); pushL = lerp(2.6, 3.1, ramp(t, A.allof, A.pushes + 0.3, ease.out));
      pullO = 1 - g; pullL = 1.5 * (1 - g); netO = 1 - g; netL = 0.9;
    }
    const top = sail.heightAt(0) + 0.07;
    push.group.position.set(0, top, 0); push.set({ len: pushL, op: pushO, t: lt });
    ghost.group.position.set(0, top, 0); ghost.set({ len: gL, op: gO, t: lt, flow: 0 });
    pull.group.position.set(0, -0.05, 0); pull.group.rotation.set(0, 0, Math.PI); pull.set({ len: pullL, op: pullO, t: lt });
    const camR = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0); camR.y = 0; camR.normalize();
    netPos.copy(camR).multiplyScalar(-(sail.R + 0.25)); netPos.y = -0.2;
    net.group.position.copy(netPos); net.set({ len: netL, op: netO, t: lt });
    void pushCol;
  }
  const netPos = V3(-(2.65), -0.2, 0);
  function mirrorAt(t, shot) {
    if (shot === 'hook') return 1 - ramp(t, 0.3, 3.0, ease.inOut);
    if (shot === 'perfect') return ramp(t, A.perfect2 - 0.4, A.perfect2 + 0.6, ease.inOut);
    return 0;
  }

  function updateArray(t) {
    const c0 = wlColor(displayWl(1));
    const on = ramp(t, A.beam0 - 0.05, A.hundred + 0.25, ease.inOut);
    array.set({ t, power: 0.12 + 0.88 * ramp(t, A.beam0 - 0.1, A.beam0 + 0.2), col: c0, len: Math.max(0.001, on) });
    const top = ramp(t, A.hundred + 0.1, A.gigawatts + 0.4, ease.out);
    const F = ARR.position.clone().add(array.focus);
    arrBeam.set({ a: F.clone().add(V3(0, 9000, 0)), b: F, w: 3.5, wl: displayWl(1), I: 0.9 * top, lambda: 40, phase: 0, waves: 0, fade: 2500, t, flare: 0, halo: 2.2, white: 0.25 });
    arrGlow.set(array.focus, 90 * (0.3 + 0.7 * on), c0, 0.9 * on);
    sky.setMotion(0, V3(0, 1, 0));
    sky.uniforms.uGain.value = 0.6; sky.uniforms.uStarGain.value = 1.0;
  }

  const TOSS = () => A.tossed + 0.05;
  const trainZAt = (t) => 14 + train.VT * (t - TOSS());             // the window (14 m behind the nose) is at z = 0 at the toss
  function updateTrain(t) {
    train.set({ t, trainZ: trainZAt(t), tossT: TOSS(), tossZ: 0, lit: 1 });
    ballGlow.set(train.ball.position, 3.6, new THREE.Color(1, 0.55, 0.2), train.ball.visible ? 0.8 : 0);
    const cz = cameraFor('train', t).tgt.z - TRN.position.z;
    dusk.target.position.set(9, 0, cz); dusk.position.set(9 + 260, 150, cz + 300);
  }

  // ---------------------------------------------------------------- overlays
  const inArrS = (s) => s === 'array' || s === 'arraywide';
  function overlays(t, shot, beta) {
    // the speed counter
    let sOp = 0;
    if (shot === 'hook') sOp = win(t, 0.2, startOf('array') + 0.02, 0.3);
    if (shot === 'sailview') sOp = win(t, A.faster - 0.3, endOf('sailview') + 0.02, 0.3);
    if (shot === 'sweep1') sOp = win(t, A.near - 0.3, endOf('sweep1') + 0.02, 0.2);
    if (shot === 'sweep2') sOp = win(t, startOf('sweep2') - 0.02, endOf('sweep2') + 0.02, 0.15);
    if (shot === 'fight') sOp = win(t, startOf('fight') - 0.02, A.stillsp - 0.1, 0.25);
    const pct = Math.round(beta * 100);
    el.speed.textContent = `${pct}%`;
    el.speed.style.color = pct > 75 ? '#FF8E7E' : '#FFFFFF';
    const popAt = shot === 'hook' ? A.p75a : shot === 'sailview' ? A.p75b : A.p75c;
    place(el.speed, 540, 350, sOp, pop(t, popAt));
    place(el.speedLab, 540, 455, sOp);
    // which frame we are watching from
    const fr = shot === 'sailview' ? 'THE SAIL’S VIEW' : shot === 'sweep1' || shot === 'sweep2' ? 'SEEN FROM EARTH' : '';
    el.frame.textContent = fr;
    const fOp = shot === 'sailview' ? win(t, startOf('sailview') + 0.05, endOf('sailview') + 0.02)
      : shot === 'sweep1' ? win(t, startOf('sweep1') + 0.05, endOf('sweep1') + 0.02, 0.15) : shot === 'sweep2' ? win(t, startOf('sweep2'), A.small - 0.2, 0.15) : 0;
    place(el.frame, 540, 255, fOp);
    // the dark plate behind whatever text is up top
    const plate = Math.max(sOp, fOp, inArrS(shot) ? win(t, A.starshot - 0.3, endOf('arraywide') + 0.02) : 0,
      shot === 'launch' ? win(t, A.weighs - 0.3, endOf('launch') + 0.02) : 0, shot === 'star' ? win(t, A.twenty - 0.3, endOf('star') + 0.02) : 0,
      shot === 'fight' ? win(t, A.fighting - 0.3, endOf('fight') + 0.02) : 0, shot === 'perfect' ? win(t, A.perfect2 - 0.3, A.supposed2 + 0.5) : 0,
      shot === 'scatter' ? 0.5 * win(t, A.helps - 0.3, endOf('scatter') + 0.02) : 0, shot === 'train' ? win(t, A.train - 0.4, endOf('train') + 0.02) : 0);
    ov.place(el.plate, 0, 0, { anchor: 'tl', opacity: 0.85 * plate });
    place(el.notScale0, 540, 1630, shot === 'hook' ? 0.85 * win(t, A.pulling, endOf('hook') + 0.02, 0.2) : 0);
    // the plan
    const inArr = shot === 'array' || shot === 'arraywide';
    place(el.starshot, 540, 350, inArr ? win(t, A.starshot - 0.1, A.hundred - 0.05, 0.2) : 0, pop(t, A.starshot - 0.1));
    place(el.starshotLab, 540, 440, inArr ? win(t, A.starshot + 0.15, A.hundred - 0.05, 0.2) : 0);
    place(el.gw, 540, 360, inArr ? win(t, A.hundred - 0.1, endOf('arraywide') + 0.02, 0.2) : 0, pop(t, A.hundred - 0.1));
    place(el.gwLab, 540, 460, inArr ? win(t, A.gigawatts - 0.1, endOf('arraywide') + 0.02, 0.2) : 0);
    place(el.gram, 540, 360, shot === 'launch' ? win(t, A.gram - 0.15, endOf('launch') + 0.02, 0.2) : 0, pop(t, A.gram - 0.15));
    place(el.gramLab, 540, 460, shot === 'launch' ? win(t, A.weighs - 0.1, endOf('launch') + 0.02, 0.2) : 0);
    // Alpha Centauri, ringed where it is on screen
    const acOn = shot === 'star' ? win(t, A.nearest - 0.15, endOf('star') + 0.02, 0.25) : 0;
    if (acOn > 0) {
      const s = toScreen(camera.position.clone().add(acWorld.clone().multiplyScalar(1000)), camera);
      const r = 40 * pop(t, A.nearest - 0.15);
      acRing.setAttribute('cx', s.x); acRing.setAttribute('cy', s.y); acRing.setAttribute('r', r); acRing.style.opacity = acOn * (s.front ? 1 : 0);
      place(el.ac, clampX(s.x, 520), s.y - 96, acOn);
      place(el.acLab, 540, s.y + 92, acOn);
    } else { acRing.style.opacity = 0; el.ac.style.opacity = 0; el.acLab.style.opacity = 0; }
    place(el.years, 540, 360, shot === 'star' ? win(t, A.twenty - 0.15, endOf('star') + 0.02, 0.2) : 0, pop(t, A.twenty - 0.15));
    place(el.yearsLab, 540, 460, shot === 'star' ? win(t, A.twenty, endOf('star') + 0.02, 0.2) : 0);
    // the sail's view: a ruler on one wave, then push / 7
    const rOn = shot === 'sailview' ? win(t, A.wave - 0.15, A.samel - 0.5, 0.25) : 0;
    if (rOn > 0) {
      const st = stretchOf(beta), lam = LAM0 * st, ph = crestPhase(lightT(t), 'sailview');
      // crests sit where 2 pi s / lam - ph = 2 pi k (s = distance down the beam from the sail)
      let s1 = ((ph / TAU) % 1 + 1) % 1 * lam; while (s1 < 3.0) s1 += lam;
      const xb = -1.5;
      const p1 = toScreen(V3(xb, 0.07 - s1, 0), camera), p2 = toScreen(V3(xb, 0.07 - s1 - lam, 0), camera);
      const n = { x: p2.y - p1.y, y: -(p2.x - p1.x) }; const nl = Math.hypot(n.x, n.y) || 1; n.x /= nl; n.y /= nl;
      const tk = 22;
      setLine(lines.wave, [{ x: p1.x + n.x * tk, y: p1.y + n.y * tk }, p1, p2, { x: p2.x + n.x * tk, y: p2.y + n.y * tk }], rOn);
      place(el.wave, clampX((p1.x + p2.x) / 2 - n.x * 90, 200), (p1.y + p2.y) / 2 - n.y * 60, rOn);
    } else { hideLine(lines.wave); el.wave.style.opacity = 0; }
    const sv = shot === 'sailview';
    place(el.waveX, 540, 590, sv ? win(t, A.p75b - 0.1, A.samel - 0.4, 0.2) : 0, pop(t, A.p75b - 0.1));
    place(el.push7, 540, 590, sv ? win(t, A.seven - 0.1, endOf('sailview') + 0.02, 0.2) : 0, pop(t, A.seven - 0.1));
    place(el.push7Lab, 540, 680, sv ? win(t, A.seven + 0.15, endOf('sailview') + 0.02, 0.2) : 0);
    place(el.colours, 540, 1630, sv ? 0.85 * win(t, A.redder - 0.2, endOf('sailview') + 0.02, 0.3) : 0);
    // scattering
    if (shot === 'scatter') {
      const m = toScreen(V3(0, -3.6, 0), camera), sc = toScreen(V3(1.6, -2.6, 1.6), camera), h = toScreen(V3(0, sail.heightAt(0) + 1.3, 0), camera);
      void m; void sc;
      place(el.mirror, 790, 1200, win(t, A.perfect1 - 0.1, endOf('scatter') + 0.02, 0.25));
      place(el.scattered, 270, 1060, win(t, A.scattered1 - 0.1, endOf('scatter') + 0.02, 0.25), pop(t, A.scattered1 - 0.1));
      place(el.helps, clampX(h.x, 520), Math.max(330, h.y - 70), win(t, A.helps - 0.1, endOf('scatter') + 0.02, 0.2), pop(t, A.helps - 0.1));
    } else { for (const k of ['mirror', 'scattered', 'helps']) el[k].style.opacity = 0; }
    place(el.swept, 540, 590, shot === 'sweep1' ? win(t, A.swept - 0.1, endOf('sweep1') + 0.02, 0.2) : 0, pop(t, A.swept - 0.1));
    // the train
    if (shot === 'train') {
      const w0 = TRN.localToWorld(V3(1.9, 2.5, 0)), w1 = TRN.localToWorld(V3(1.9 + 15, 2.5, 0));
      const a = toScreen(w0, camera), b = toScreen(w1, camera);
      const on = win(t, TOSS() - 0.05, endOf('train') + 0.02, 0.2);
      const d = { x: b.x - a.x, y: b.y - a.y }; const dl = Math.hypot(d.x, d.y) || 1; d.x /= dl; d.y /= dl;
      setLine(lines.toss, [a, b], 0.9 * on);
      setLine(lines.tossHead, [{ x: b.x - d.x * 26 - d.y * 16, y: b.y - d.y * 26 + d.x * 16 }, b, { x: b.x - d.x * 26 + d.y * 16, y: b.y - d.y * 26 - d.x * 16 }], 0.9 * on);
      place(el.toss, clampX(b.x, el.toss.offsetWidth || 600), Math.min(1250, b.y + 70), on);
      const e = toScreen(TRN.localToWorld(train.ballPos(Math.max(0.6, Math.min(1.6, t - TOSS())), 0)), camera);
      place(el.fwd, 540, 420, win(t, A.train - 0.2, endOf('train') + 0.02, 0.2));
      void e;
    } else { hideLine(lines.toss); hideLine(lines.tossHead); el.toss.style.opacity = 0; el.fwd.style.opacity = 0; }
    // above 3/4 of light speed
    const s2 = shot === 'sweep2';
    place(el.heading, 540, 590, s2 ? win(t, A.leaves - 0.1, A.small - 0.15, 0.2) : 0);
    place(el.drag, 540, 590, s2 ? win(t, A.small - 0.1, endOf('sweep2') + 0.02, 0.2) : 0, pop(t, A.kick - 0.05));
    place(el.dragLab, 540, 680, s2 ? win(t, A.kick, endOf('sweep2') + 0.02, 0.2) : 0);
    place(el.study, 540, 1630, s2 ? 0.85 * win(t, A.above, endOf('sweep2') + 0.02, 0.3) : 0);
    // the freeze-frame: the three arrows named
    if (shot === 'fight' || shot === 'perfect') {
      const top = sail.heightAt(0);
      const f = shot === 'fight';
      const pe = toScreen(V3(0, top + 1.7, 0), camera), pu = toScreen(V3(0, -1.33, 0), camera), ne = toScreen(netPos.clone().add(V3(0, 1.25, 0)), camera);
      const side = (s, dx) => clampX(s.x + dx, 220);
      place(el.pushL, side(pe, 130), pe.y, f ? win(t, A.mirrorpart - 0.1, endOf('fight') + 0.02, 0.2) : 1 - ramp(t, A.supposed2 + 0.2, D - 0.4), pop(t, A.pushing - 0.05));
      place(el.pullL, side(pu, 130), Math.max(1538, pu.y), f ? win(t, A.pulling2 - 0.1, endOf('fight') + 0.02, 0.2) : 1 - ramp(t, A.perfect2 - 0.3, A.perfect2 + 0.3), pop(t, A.pulling2 - 0.05));
      const nOp = f ? win(t, A.stillsp - 0.1, endOf('fight') + 0.02, 0.2) : 1 - ramp(t, A.perfect2 - 0.3, A.perfect2 + 0.3);
      place(el.netL, clampX(ne.x, 200), ne.y - 92, nOp, pop(t, A.stillsp - 0.1));
      place(el.netLab, clampX(ne.x, 300), ne.y - 34, nOp);
      place(el.scale, 540, 1630, f ? 0.85 * win(t, startOf('fight') + 0.3, endOf('fight') + 0.02, 0.3) : 0.85 * (1 - ramp(t, A.perfect2 - 0.3, A.perfect2 + 0.3)));
      place(el.fight, 540, 400, f ? win(t, A.fighting - 0.1, endOf('fight') + 0.02, 0.2) : 0, pop(t, A.fighting - 0.1));
    } else { for (const k of ['pushL', 'pullL', 'netL', 'netLab', 'scale', 'fight']) el[k].style.opacity = 0; }
    place(el.perfect, 540, 380, shot === 'perfect' ? win(t, A.perfect2 - 0.1, A.supposed2 + 0.5, 0.25) : 0, pop(t, A.perfect2 - 0.1));
    place(el.perfectLab, 540, 480, shot === 'perfect' ? win(t, A.allof - 0.1, A.supposed2 + 0.5, 0.25) : 0);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 600)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t); const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; },
    scr: (x, y, z) => toScreen(V3(x, y, z), camera),
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.02, vignette: 0.3, exposure: 1.0, bloom: 0.14, bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      const s = shotAt(t);
      return Math.max(1, Number(Q.get('blur') ?? (s === 'train' || s === 'array' ? 3 : 2)));
    },
    look(t) {
      const s = shotAt(t);
      const fz = s === 'fight' ? fadeIn(t, FREEZE - 0.05, FREEZE + 0.25) : 0;
      const flash = Math.max(t > FREEZE - 0.05 ? Math.exp(-Math.abs(t - FREEZE) * 12) : 0, t > startOf('perfect') - 0.05 ? 0.7 * Math.exp(-Math.abs(t - startOf('perfect')) * 10) : 0);
      return { mono: 0.22 * fz, exposure: 1.0 + 0.8 * flash };
    },
  };
}

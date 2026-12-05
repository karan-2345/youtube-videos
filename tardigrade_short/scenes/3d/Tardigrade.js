// scenes/3d/Tardigrade.js -- "the animal that can't die" as one 3D world, cut on the words:
//   space    low Earth orbit: the water bear drifting over the Earth (the hook and the finale, which loop into each
//            other), the FOTON capsule with its sample box open to space, the fireball of re-entry.
//   slide    a microscope slide in darkfield light: a drop of water wakes a dried tun, the eggs; the frozen moss from
//            Antarctica thawing, the babies; the poke (soft and fragile); curling up again (the pause).
//   moss     the moss forest at half-millimetre scale: the water bear walking (name, size); the moss drying in
//            time-lapse while it pulls in its legs and becomes a tun; the rain that brings it back.
//   door     a real doorstep with moss in the cracks (the moss outside your door).
//   inside   inside the tun: cells, water leaving, proteins setting into glass, the metabolism slowing to 0.01 %.
//   chamber  the test chamber: boiling heat, the cold of almost absolute zero, crushing pressure, radiation.
// Everything is a pure function of t; the finale's camera lands exactly on frame 0.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { track, ramp, ease, clamp01, lerp, toScreen, integrateRate } from '/scenes/web/runtime.js';
import { mulberry, DEG } from '/scenes/3d/lib/common.js';
import { buildBear, GROUND } from '/scenes/3d/lib/bear.js';
import { buildEarth, buildCapsule, buildPlasma } from '/scenes/3d/lib/space.js';
import { buildSlide } from '/scenes/3d/lib/slide.js';
import { iceBlocks } from '/scenes/3d/lib/ice.js';
import { buildMoss, leafY } from '/scenes/3d/lib/moss.js';
import { buildDoor } from '/scenes/3d/lib/door.js';
import { buildInside } from '/scenes/3d/lib/inside.js';
import { buildChamber } from '/scenes/3d/lib/chamber.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, W / HH, 0.01, 6000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);            // continuous over the loop (the finale runs into frame 0)

  // ================================================================== sets
  const SETS = { space: new THREE.Group(), slide: new THREE.Group(), moss: new THREE.Group(), door: new THREE.Group(),
    inside: new THREE.Group(), chamber: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.slide.position.set(0, -1000, 0);
  SETS.moss.position.set(300, -1000, 0);
  SETS.door.position.set(-300, -1000, 0);
  SETS.inside.position.set(600, -1000, 0);
  SETS.chamber.position.set(-600, -1000, 0);
  const setOf = { float: 'space', capsule: 'space', reentry: 'space', finale: 'space', drip: 'slide', frozen: 'slide', poke: 'slide',
    name: 'moss', drying: 'moss', rain: 'moss', door: 'door', inside: 'inside', chamber: 'chamber' };

  // the hero
  const bear = buildBear({});
  const heroAt = (set) => { if (bear.group.parent !== SETS[set]) SETS[set].add(bear.group); bear.group.visible = true; };

  // ---------------------------------------------------------------- space
  const landTex = await new THREE.TextureLoader().loadAsync('/assets/land.png');
  landTex.colorSpace = THREE.NoColorSpace; landTex.wrapS = THREE.RepeatWrapping; landTex.anisotropy = 8;
  const earth = buildEarth({ R: 600, tex: landTex }); SETS.space.add(earth.group);
  const SUN = V3(-0.5, 0.95, -0.45).normalize();
  const sunL = new THREE.DirectionalLight(col('#FFF3E2'), 5.2); sunL.castShadow = true; sunL.shadow.mapSize.set(2048, 2048);
  sunL.shadow.camera.left = -1.5; sunL.shadow.camera.right = 1.5; sunL.shadow.camera.top = 1.5; sunL.shadow.camera.bottom = -1.5;
  sunL.shadow.bias = -0.0004; sunL.shadow.normalBias = 0.01;
  const earthL = new THREE.DirectionalLight(col('#6FA6FF'), 0.9);
  const spaceAmb = new THREE.HemisphereLight(col('#0B1020'), col('#2A4A80'), 0.35);
  SETS.space.add(sunL, sunL.target, earthL, earthL.target, spaceAmb);
  const cap = buildCapsule(); const CAP = V3(200, 0, 0); cap.group.position.copy(CAP); SETS.space.add(cap.group);
  const plasma = buildPlasma(); SETS.space.add(plasma.group);
  const spaceEnv = (() => { const s = new THREE.Scene(); s.background = col('#05070C');
    const e = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), new THREE.MeshBasicMaterial({ color: col('#1C3050'), side: THREE.BackSide }));
    s.add(e); const top = new THREE.Mesh(new THREE.SphereGeometry(4.9, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: col('#02030A'), side: THREE.BackSide })); s.add(top);
    const sunS = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(30, 28, 24) })); sunS.position.copy(SUN).multiplyScalar(4.5); s.add(sunS);
    return pmrem.fromScene(s, 0.02).texture; })();

  const SUN_CAP = V3(0.75, 0.45, 0.5).normalize(), SUN_RE = V3(-0.3, 0.5, -0.8).normalize();
  const sunFor = (shot) => (shot === 'capsule' ? SUN_CAP : shot === 'reentry' ? SUN_RE : SUN);
  // the bear drifting in orbit: a slow tumble, the legs paddling, continuous across the loop
  function floatPose(t) {
    const u = tau(t);
    return { rot: V3(0.12 + 0.06 * Math.sin(u * 0.5), -0.05 + u * 0.05, 0.16 + 0.05 * Math.sin(u * 0.4 + 1)), walk: u * 0.42, amp: 0.75, pos: V3(0, 0.02 * Math.sin(u * 0.7), 0) };
  }
  // ---------------------------------------------------------------- the slide (darkfield)
  const slide = buildSlide(); SETS.slide.add(slide.group);
  const babies = [buildBear({ res: 0.0105 }), buildBear({ res: 0.0105 })];
  for (const b of babies) { b.group.scale.setScalar(0.42); SETS.slide.add(b.group); b.U.uGlow.value = 1.0; }
  const dfA = new THREE.DirectionalLight(col('#BFE8FF'), 3.4), dfB = new THREE.DirectionalLight(col('#FFD2A0'), 2.4), dfC = new THREE.DirectionalLight(col('#9FB8D0'), 0.35);
  dfA.position.set(-3, 1.4, -2.2); dfB.position.set(3.2, 1.0, -2.6); dfC.position.set(0.5, 1.0, 3);
  dfA.castShadow = true; dfA.shadow.mapSize.set(1024, 1024); for (const k of ['left', 'bottom']) dfA.shadow.camera[k] = -2; for (const k of ['right', 'top']) dfA.shadow.camera[k] = 2;
  SETS.slide.add(dfA, dfB, dfC);
  const slideEnv = (() => { const s = new THREE.Scene(); s.background = col('#000000');
    const ring = new THREE.Mesh(new THREE.TorusGeometry(3, 0.5, 16, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.8, 3.2) })); ring.rotation.x = Math.PI / 2; ring.position.y = -0.8; s.add(ring);
    return pmrem.fromScene(s, 0.04).texture; })();
  const ice = iceBlocks(1, { glow: 0.35 }); ice.mesh.material.transparent = true; ice.mesh.material.opacity = 0.42; ice.mesh.material.color.set('#D8ECF5'); ice.mesh.material.depthWrite = false; ice.mesh.renderOrder = 6;
  SETS.slide.add(ice.mesh);
  const EGG_AT = [V3(-0.68, GROUND + 0.1, 0.16), V3(-0.62, GROUND + 0.1, -0.2), V3(-0.85, GROUND + 0.1, -0.02)];
  const pop = (t, t0, d = 0.35) => { const k = clamp01((t - t0) / d); return k <= 0 ? 0 : 1 + 0.25 * Math.sin(k * Math.PI) * (1 - k) * 2 - 0 * k; };

  // ---------------------------------------------------------------- the moss forest
  const moss = buildMoss({}); SETS.moss.add(moss.group);
  const MSUN = V3(-0.45, 0.55, -0.7).normalize();
  const mSun = new THREE.DirectionalLight(col('#FFE6B8'), 3.2); mSun.castShadow = true; mSun.shadow.mapSize.set(2048, 2048);
  for (const k of ['left', 'bottom']) mSun.shadow.camera[k] = -9; for (const k of ['right', 'top']) mSun.shadow.camera[k] = 9;
  mSun.shadow.camera.near = 1; mSun.shadow.camera.far = 120; mSun.shadow.bias = -0.0006; mSun.shadow.normalBias = 0.02;
  const mFill = new THREE.HemisphereLight(col('#9FD080'), col('#1A2A0A'), 0.22);
  const mKick = new THREE.DirectionalLight(col('#CFE8FF'), 0.6); mKick.position.set(3, 2, 4);
  SETS.moss.add(mSun, mSun.target, mFill, mKick);
  const mossEnv = (() => { const s = new THREE.Scene(); const g = new THREE.Mesh(new THREE.SphereGeometry(5, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 vD; void main(){ vec3 c = mix(vec3(0.02, 0.05, 0.01), vec3(0.3, 0.42, 0.2), smoothstep(-0.2, 0.8, vD.y)); c += vec3(3., 2.6, 2.) * pow(max(dot(vD, normalize(vec3(-0.45, 0.55, -0.7))), 0.), 30.); gl_FragColor = vec4(c, 1.); }' }));
    s.add(g); return pmrem.fromScene(s, 0.02).texture; })();
  // where the water bear is on the hero leaf
  const bearOnLeaf = (x, z = 0) => { const y = leafY(x, z), dy = (leafY(x + 0.05, z) - leafY(x - 0.05, z)) / 0.1; return { pos: V3(x, y - GROUND, z), roll: Math.atan(dy) }; };
  const nameX = (t) => -2.2 + (t - startOf('name')) * 0.3;

  // ---------------------------------------------------------------- the doorstep (centimetres)
  const door = buildDoor(); SETS.door.add(door.group);
  const dSun = new THREE.DirectionalLight(col('#FFD9A8'), 3.0); dSun.castShadow = true; dSun.shadow.mapSize.set(2048, 2048);
  for (const k of ['left', 'bottom']) dSun.shadow.camera[k] = -220; for (const k of ['right', 'top']) dSun.shadow.camera[k] = 220;
  dSun.shadow.camera.near = 10; dSun.shadow.camera.far = 1200; dSun.shadow.bias = -0.0005; dSun.shadow.normalBias = 0.5;
  dSun.position.set(-420, 300, 330); dSun.intensity = 3.6; dSun.target.position.set(0, 40, 0);
  const dSky = new THREE.HemisphereLight(col('#BFD6F0'), col('#6A5A40'), 0.7);
  SETS.door.add(dSun, dSun.target, dSky);
  const doorBg = new THREE.Color('#9FB7CC');

  // ---------------------------------------------------------------- inside the tun
  const inside = buildInside({}); SETS.inside.add(inside.group);
  const iKey = new THREE.DirectionalLight(col('#FFD0A0'), 1.5); iKey.position.set(2, 3, 2);
  const iRim = new THREE.DirectionalLight(col('#9FD8FF'), 1.2); iRim.position.set(-2, -1, -3);
  SETS.inside.add(iKey, iRim);
  const PULSES = [[startOf('inside') + 0.25, 1], [startOf('inside') + 1.25, 0.95], [startOf('inside') + 2.3, 0.85], [A.slows - 0.4, 0.7], [A.pct + 0.2, 0.45], [A.normal + 0.4, 0.28], [A.alive - 0.1, 0.16]];

  // ---------------------------------------------------------------- the test chamber
  const ch = buildChamber(); SETS.chamber.add(ch.group);
  const cKey = new THREE.SpotLight(col('#E8F0FF'), 60, 14, 0.5, 0.6, 1.2); cKey.position.set(0.6, 5.5, 1.2); cKey.target.position.set(0, GROUND, 0);
  cKey.castShadow = true; cKey.shadow.mapSize.set(1024, 1024);
  const cFx = new THREE.PointLight(col('#FF6A2A'), 0, 8, 1.6); cFx.position.set(0, GROUND + 0.4, 0.6);
  const cAmb = new THREE.HemisphereLight(col('#6A7A90'), col('#1A1C20'), 0.35);
  SETS.chamber.add(cKey, cKey.target, cFx, cAmb);

  const fadeK = (t, a, b, f = 0.35) => Math.min(ramp(t, a, a + f), 1 - ramp(t, b - f, b));
  // ================================================================== cameras
  const L = (a, b, k) => a.clone().lerp(b, k);
  function floatCam(t) {
    const u = tau(t);
    const a = 0.62 + u * 0.035, d = 3.2 - u * 0.06;
    const pos = V3(Math.sin(a) * d, 0.42 + 0.03 * u, Math.cos(a) * d);
    return { pos, tgt: V3(0.06, -0.22, 0), fov: 36 };
  }
  function cameraFor(name, t) {
    const s = startOf(name), e = endOf(name), k = clamp01((t - s) / (e - s));
    switch (name) {
      case 'float': return floatCam(t);
      case 'finale': {
        const f = floatCam(t), uu = clamp01((t - s) / (D - 0.2 - s)), kk = 1 - Math.pow(1 - uu, 2.6);
        const far = f.pos.clone().multiplyScalar(2.6).add(V3(1.2, -0.9, 0.8));
        return { pos: far.lerp(f.pos, kk), tgt: f.tgt.clone().add(V3(0, 0.25 * (1 - kk), 0)), fov: lerp(30, 36, kk) };
      }
      case 'capsule': {
        const p0 = V3(0.5, 1.5, 3.0), p1 = V3(1.6, 0.6, 7.2);
        return { pos: L(p0, p1, ease.out(k)).add(CAP), tgt: L(V3(0, 0.55, 0.8), V3(0, -0.5, 0), ease.out(k)).add(CAP), fov: 40 };
      }
      case 'reentry': {
        const sh = 0.05 * (1 - k * 0.5);
        return { pos: V3(4.2, -4.5 + k * 0.6, 6.8).add(CAP).add(V3(sh * Math.sin(t * 61), sh * Math.sin(t * 47), 0)), tgt: V3(0, 1.0, 0).add(CAP), fov: 46 };
      }
    }
    const G = SETS[setOf[name]].position;
    switch (name) {
      case 'inside': {
        const u = t - s;
        return { pos: V3(0.12 * Math.sin(u * 0.5), 0.1 * Math.sin(u * 0.37), 3.2 - u * 0.75).add(G), tgt: V3(0.3 * Math.sin(u * 0.3), 0.15 * Math.sin(u * 0.27), -6 - u * 0.75).add(G), fov: 52 };
      }
      case 'chamber': {
        const a = lerp(0.6, -0.5, k) + 0.15 * Math.sin(k * 6);
        const push = Math.max(fadeK(t, A.boiling - 0.3, A.cold - 0.2), fadeK(t, A.cold, A.pressure - 0.4), fadeK(t, A.thousand - 0.2, e));
        const wide = fadeK(t, A.pressure - 0.35, A.thousand - 0.3);
        const d = lerp(2.6, 1.9, push * 0.6) + wide * 1.0;
        const shake = 0.025 * Math.exp(-Math.max(0, t - (A.pressure + 0.3)) * 4) * (t > A.pressure + 0.3 ? 1 : 0);
        return { pos: V3(Math.sin(a) * d, lerp(0.45, 0.7, k) - wide * 0.35 + shake * Math.sin(t * 90), Math.cos(a) * d).add(G), tgt: V3(0, GROUND + 0.12 + wide * 0.35, 0).add(G), fov: 36 + wide * 8 };
      }
      case 'door': {
        // from a moss cushion on the step's corner, pull back and up to the whole front door
        const uu = clamp01((t - s) / (e - s - 0.1)); const kk = 1 - Math.pow(1 - uu, 2.4);
        const tc = door.hero.position;
        const d = Math.exp(lerp(Math.log(20), Math.log(330), kk));
        const dir = V3(lerp(0.3, 0.3, kk), lerp(0.35, 0.42, kk), 1).normalize();
        const tg = L(V3(tc.x + 1, tc.y + 4.2, tc.z + 2), V3(-26, 64, 26), ease.inOut(ramp(t, s + 0.6, e)));
        return { pos: tg.clone().addScaledVector(dir, d).add(G), tgt: tg.clone().add(G), fov: 36 };
      }
      case 'name': {
        const bx = nameX(t), b = bearOnLeaf(bx).pos;
        const p0 = V3(1.25, 0.32, 1.55), p1 = V3(0.45, 0.62, 3.6);
        const kk = ease.inOut(ramp(t, s + 0.3, A.halfmm));
        return { pos: b.clone().add(L(p0, p1, kk)).add(G), tgt: b.clone().add(V3(lerp(0.35, 0.05, kk), lerp(0.02, -0.02, kk), 0)).add(G), fov: 34 };
      }
      case 'drying': {
        const b = bearOnLeaf(1.0).pos;
        const a = lerp(0.95, 0.55, ease.inOut(k)), d = lerp(2.9, 2.15, ease.inOut(k));
        return { pos: b.clone().add(V3(Math.sin(a) * d, lerp(0.75, 0.6, k), Math.cos(a) * d)).add(G), tgt: b.clone().add(V3(0.05, -0.12, 0)).add(G), fov: 34 };
      }
      case 'rain': {
        const b = bearOnLeaf(1.0).pos;
        const tI = A.drop2 + 0.35, fall = clamp01((tI - t) / 0.9);
        return { pos: b.clone().add(V3(lerp(1.7, 1.5, k), lerp(0.55, 0.4, k), lerp(3.2, 2.7, k))).add(G), tgt: b.clone().add(V3(-0.2, 0.15 + 1.6 * fall * fall, 0.15)).add(G), fov: 38 };
      }
      case 'drip': {
        const a = lerp(0.45, 0.95, ease.inOut(k)), d = lerp(1.7, 3.1, ease.inOut(k));
        return { pos: V3(Math.sin(a) * d, lerp(0.1, 0.75, ease.inOut(k)), Math.cos(a) * d).add(G), tgt: V3(lerp(0.0, -0.05, k), lerp(-0.1, -0.16, k), 0).add(G), fov: 34 };
      }
      case 'frozen': {
        const a = lerp(0.3, 0.45, k), d = lerp(3.5, 3.2, ease.inOut(k));
        return { pos: V3(Math.sin(a) * d - 0.35, lerp(1.25, 0.95, ease.inOut(k)), Math.cos(a) * d).add(G), tgt: V3(-0.38, -0.2, 0.15).add(G), fov: 34 };
      }
      case 'poke': {
        const a = lerp(1.05, 0.62, ease.inOut(k)), d = lerp(3.0, 2.6, ease.inOut(k));
        const bx = -0.3 + (Math.min(t, A.soft - 0.05) - s) * 0.09;
        return { pos: V3(Math.sin(a) * d + bx + 0.12, lerp(0.6, 0.9, k), Math.cos(a) * d).add(G), tgt: V3(bx + 0.14, -0.1, 0).add(G), fov: 34 };
      }
    }
    return { pos: V3(0, 0, 5).add(G), tgt: V3(0, 0, 0).add(G), fov: 40 };
  }

  // ================================================================== update
  let curShot = null;
  function updateSpace(t, shot) {
    heroAt('space');
    const onBear = shot === 'float' || shot === 'finale';
    bear.group.visible = onBear;
    cap.group.visible = shot === 'capsule' || shot === 'reentry';
    plasma.group.visible = shot === 'reentry';
    for (const c of cap.group.children) c.visible = shot === 'capsule' || c === cap.sphere || c === cap.biopan;
    if (onBear) {
      const fp = floatPose(t);
      bear.group.position.copy(fp.pos); bear.group.rotation.set(fp.rot.x, fp.rot.y, fp.rot.z);
      bear.U.uDry.value = 0; bear.mat.clearcoat = 0.45; bear.mat.sheen = 0.35; bear.U.uGlow.value = 0.35;
      bear.pose({ walk: fp.walk, amp: fp.amp });
    }
    const focus = onBear ? V3(0, 0, 0) : CAP.clone();
    sunL.position.copy(focus).addScaledVector(sunFor(shot), 20); sunL.target.position.copy(focus);
    sunL.intensity = shot === 'reentry' ? 1.2 : 5.2;
    sunL.shadow.camera.left = onBear ? -1.2 : -4; sunL.shadow.camera.right = -sunL.shadow.camera.left;
    sunL.shadow.camera.top = -sunL.shadow.camera.left; sunL.shadow.camera.bottom = sunL.shadow.camera.left; sunL.shadow.camera.updateProjectionMatrix();
    earthL.position.copy(focus).add(V3(0.2, -10, 0.3)); earthL.target.position.copy(focus);
    if (shot === 'capsule') cap.lidPivot.rotation.x = -1.95;
    cap.heat.value = shot === 'reentry' ? 1 : 0;
    if (shot === 'reentry') {
      cap.group.rotation.set(0.35, 0, -0.45);
      plasma.group.position.copy(CAP); plasma.group.rotation.copy(cap.group.rotation);
      plasma.U.uT.value = t; plasma.U.uAmt.value = 0.6 + 0.4 * ramp(t, startOf('reentry'), startOf('reentry') + 0.3);
    } else cap.group.rotation.set(0.12, -0.5, 0.05);
  }

  function updateSlide(t, shot) {
    heroAt('slide');
    slide.U.uT.value = t;
    slide.eggs.hideAll(); slide.needle.visible = false; slide.drop.visible = false;
    for (const b of babies) b.group.visible = false;
    slide.U.uFrost.value = 0; slide.U.uWet.value = 0; slide.setFrost(0); ice.mesh.visible = false;
    bear.U.uGlow.value = 0.9; bear.U.uRimCol.value.set('#A8DCFF');
    let st = { walk: 0, amp: 0, tun: 0 }, dry = 0;
    bear.group.position.set(0, 0, 0); bear.group.rotation.set(0, 0, 0);
    if (shot === 'drip') {
      const tI = A.drop1 + 0.35;
      const tw0 = A.woke1 - 0.55, tw1 = A.woke1 + 0.45;
      const tun = 1 - ramp(t, tw0, tw1, ease.inOut);
      dry = 1 - ramp(t, tI, A.woke1 + 0.1);
      const walk = Math.max(0, t - tw1) * 0.55;
      st = { tun, walk, amp: ramp(t, tw1 - 0.2, tw1 + 0.5), look: 0.15 * Math.sin(t * 2) * ramp(t, tw1, tw1 + 0.5) };
      bear.group.position.x = Math.max(0, t - tw1) * 0.08;
      // the drop
      slide.drop.visible = t > tI - 0.9;
      const R0 = 0.34;
      if (t < tI) { const f = tI - t; slide.drop.position.set(0.02, GROUND + 0.42 + 9 * f * f, 0); slide.drop.scale.set(R0 * 0.94, R0 * 1.08, R0 * 0.94); }
      else {
        const u = t - tI, k = 1 - Math.exp(-u * 9), wob = Math.exp(-u * 5) * Math.sin(u * 30) * 0.12;
        const rx = lerp(R0, 1.1, k) * (1 + wob * 0.3), ry = lerp(R0 * 1.08, 0.56, k) * (1 - wob);
        slide.drop.position.set(0.02, GROUND, 0); slide.drop.scale.set(rx, ry, rx);
        slide.U.uWet.value = ramp(t, tI, tI + 0.3); slide.U.uWetC.value.set(0.02, 0);
      }
      slide.DU.uAmt.value = 1 - 0.6 * ramp(t, tI + 1.2, tI + 2.2);
      // the eggs come out behind the animal
      for (let i = 0; i < 3; i++) {
        const t0 = A.laid - 0.05 + i * 0.16;
        if (t < t0) continue;
        const k = clamp01((t - t0) / 0.35);
        const rear = V3(-0.42 + bear.group.position.x, GROUND + 0.1, 0);
        slide.eggs.set(i, { pos: rear.clone().lerp(EGG_AT[i].clone().add(V3(bear.group.position.x * 0.3, 0, 0)), ease.out(k)), s: pop(t, t0), rot: i * 1.7 + k });
      }
    } else if (shot === 'frozen') {
      const melt = ramp(t, A.thirty - 0.3, A.woke2 - 0.1);
      slide.U.uFrost.value = 1 - melt;
      slide.setFrost(1 - melt, 1);
      ice.mesh.visible = melt < 0.97;
      ice.set(0, { x: -0.32, y: GROUND, z: -0.02, sx: 0.78, sy: 0.3, sz: 0.62, round: 0.12, melt: melt * 0.95, yaw: 0.08 }); ice.commit();
      slide.U.uWet.value = ramp(t, A.thirty, A.woke2); slide.U.uWetC.value.set(-0.32, 0.02);
      const tun = 1 - ramp(t, A.woke2 - 0.35, A.woke2 + 0.45, ease.inOut);
      dry = 1 - ramp(t, A.woke2 - 0.5, A.woke2 + 0.3);
      st = { tun, walk: Math.max(0, t - A.woke2 - 0.3) * 0.6, amp: ramp(t, A.woke2 + 0.2, A.woke2 + 0.7) };
      bear.U.uRimCol.value.set('#CFEAFF');
      // two eggs frozen with it hatch into babies on "babies"
      for (let i = 0; i < 2; i++) {
        const hatch = A.babies - 0.25 + i * 0.22;
        const pos = EGG_AT[i].clone();
        if (t < hatch) slide.eggs.set(i, { pos, s: 1, rot: i * 1.7 });
        else {
          const k = clamp01((t - hatch) / 0.4);
          slide.eggs.set(i, { pos, s: 1 - ease.in(k), rot: i * 1.7 });
          const b = babies[i]; b.group.visible = true;
          b.group.position.copy(pos).add(V3((i ? -0.04 : 0.03) * (t - hatch), 0, (t - hatch) * 0.16));
          b.group.position.y = GROUND - GROUND * 0.42;
          b.group.rotation.set(0, -Math.PI / 2 + (i ? 0.35 : -0.25), 0);
          b.group.scale.setScalar(0.42 * (0.5 + 0.5 * ease.out(k)));
          b.U.uDry.value = 0;
          b.pose({ walk: (t - hatch) * 0.9 + i * 0.3, amp: 1 });
        }
      }
    } else if (shot === 'poke') {
      const tP = A.soft - 0.05;                                  // the needle touches
      const stopAt = A.stop - 0.45, curled = A.while + 0.1;
      const tun = ramp(t, stopAt, curled, ease.inOut);
      dry = ramp(t, stopAt + 0.3, curled + 0.2);
      const walking = 1 - ramp(t, tP - 0.3, tP + 0.1);
      const wt = Math.min(t, tP) - startOf('poke');
      bear.group.position.set(-0.3 + wt * 0.09, 0, 0);
      const sq = ramp(t, tP, tP + 0.18, ease.out) * (1 - 0.6 * ramp(t, tP + 0.5, A.superpower - 0.2));
      st = { tun, walk: wt * 0.55, amp: walking + 0.25 * (1 - walking) * Math.sin(t * 9) * Math.exp(-Math.max(0, t - tP) * 2) * ramp(t, tP, tP + 0.1),
        squish: sq * (1 - tun) * 1.2, squishAt: [0.0, 0.19, 0.07], sqDir: [-0.15, -1, -0.45].map((v) => v / 1.107), look: -0.25 * sq };
      // the needle comes in from the upper right, presses, then withdraws
      const inK = ramp(t, tP - 0.7, tP, ease.out) * (1 - ramp(t, A.superpower - 0.4, A.superpower + 0.4, ease.inOut));
      slide.needle.visible = inK > 0.001;
      const dir = V3(0.15, 1, 0.45).normalize();
      const tip = V3(0.0, 0.19, 0.07).add(V3(bear.group.position.x, 0, 0)).addScaledVector(dir, -0.09 * sq * 1.2 * (1 - tun) + 0.01);
      slide.needle.position.copy(tip).addScaledVector(dir, 0.005 + (1 - inK) * 2.5);
      slide.needle.quaternion.setFromUnitVectors(V3(0, 1, 0), dir);
    }
    bear.U.uDry.value = dry; bear.mat.clearcoat = 0.45 * (1 - dry); bear.mat.sheen = 0.35 * (1 - dry);
    bear.pose(st);
  }

  function updateMoss(t, shot) {
    heroAt('moss');
    let st = { walk: 0, amp: 0, tun: 0 }, dry = 0, mossDry = 0, curl = 0, dewK = 1, sunK = 0;
    moss.rain.visible = false; moss.splash.visible = false; moss.film.visible = false;
    bear.U.uGlow.value = 0.3; bear.U.uRimCol.value.set('#FFE2B0');
    let bx = 1.0;
    if (shot === 'name') {
      bx = nameX(t);
      st = { walk: (t - startOf('name')) * 0.75, amp: 1, look: 0.18 * Math.sin(t * 1.3) };
    } else if (shot === 'drying') {
      mossDry = ramp(t, startOf('drying') + 0.1, A.legs_e + 0.3); curl = ramp(t, startOf('drying') + 0.3, A.lets);
      dewK = 1 - ramp(t, startOf('drying'), A.pulls + 0.3); sunK = ramp(t, startOf('drying'), A.lets);
      const pull = ramp(t, A.pulls - 0.1, A.legs_e + 0.1, ease.inOut);
      const lose = ramp(t, A.lets - 0.1, A.shrinks, ease.inOut);
      const fin = ramp(t, A.shrinks, A.tunw + 0.2, ease.inOut);
      st = { tun: 0.5 * pull + 0.32 * lose + 0.18 * fin, walk: 0, amp: 0.3 * (1 - pull), look: 0.1 * Math.sin(t * 1.7) * (1 - pull) };
      dry = 0.15 * pull + 0.55 * lose + 0.3 * fin;
    } else if (shot === 'rain') {
      const tI = A.drop2 + 0.35;
      const wet = ramp(t, tI, tI + 1.0);
      mossDry = 1 - wet; curl = 1 - ramp(t, tI + 0.2, tI + 1.3); dewK = 0; sunK = 1 - wet;
      const swell = ramp(t, tI + 0.3, A.back2_e + 0.25, ease.inOut);
      st = { tun: 1 - swell, walk: Math.max(0, t - A.back2_e) * 0.6, amp: ramp(t, A.back2_e - 0.1, A.back2_e + 0.4) };
      dry = 1 - ramp(t, tI + 0.1, A.back2_e);
      const b = bearOnLeaf(1.0).pos;
      if (t < tI) { const f = tI - t; moss.rain.visible = true; const R = 0.75; moss.rain.position.set(1.0 - 0.3, b.y + GROUND + R * 0.9 + 22 * f * f, 0.25); moss.rain.scale.set(R * 0.92, R * 1.1, R * 0.92); }
      moss.setSplash(V3(0.7, b.y + GROUND, 0.25), t - tI);
      if (t > tI) { const u = t - tI; moss.film.visible = true; const r = 2.6 * (1 - Math.exp(-u * 6)); moss.film.scale.setScalar(r); moss.film.position.set(0.7, b.y + GROUND + 0.035, 0.25); }
    }
    const b = bearOnLeaf(bx);
    bear.group.position.copy(b.pos); bear.group.rotation.set(0, 0, b.roll);
    moss.U.uDry.value = mossDry; moss.U.uCurl.value = curl;
    for (const m of [moss.heroMat, moss.leaves.material]) { m.clearcoat = 0.7 * (1 - 0.9 * mossDry); }
    moss.setDew(dewK);
    mSun.intensity = 3.2 + 1.6 * sunK; mSun.color.set('#FFE6B8').lerp(col('#FFC27A'), sunK);
    mSun.position.copy(b.pos).addScaledVector(MSUN, 50); mSun.target.position.copy(b.pos);
    bear.U.uDry.value = dry; bear.mat.clearcoat = 0.45 * (1 - dry); bear.mat.sheen = 0.35 * (1 - dry);
    bear.pose(st);
  }

  function updateInside(t) {
    if (Q.has('hide')) { const h = Q.get('hide').split(','); inside.group.children.forEach((c, i) => { c.visible = !h.includes(String(i)); }); }
    const s0 = startOf('inside');
    inside.U.uT.value = t;
    inside.U.uWater.value = 1 - ramp(t, s0, A.proteins + 0.6);
    inside.U.uGlass.value = ramp(t, A.turn - 0.1, A.turn + 0.3);
    inside.U.uFront.value = lerp(-3.3, 30, ramp(t, A.insides - 0.1, A.glassw_e + 1.4, ease.in));
    inside.U.uPhase.value = integrateRate(t, [[0, 1], [A.turn, 1], [A.glassw_e + 1.0, 0.0]]);
    inside.U.uLife.value = lerp(1, 0.07, ramp(t, A.slows - 0.1, A.normal_e + 0.3));
    let pu = 0; for (const [tp, a] of PULSES) { const x = (t - tp) / 0.16; pu += a * Math.exp(-x * x) * (x > -3 ? 1 : 0); }
    inside.U.uPulse.value = pu;
  }
  function updateChamber(t) {
    heroAt('chamber');
    const u = ch.U; u.uT.value = t;
    const heat = Math.min(ramp(t, A.boiling - 0.3, A.heat), 1 - ramp(t, A.cold - 0.35, A.cold));
    const cold = Math.min(ramp(t, A.cold - 0.15, A.zero), 1 - ramp(t, A.pressure - 0.3, A.pressure + 0.1));
    const rad = Math.min(ramp(t, A.thousand - 0.25, A.radiation), 1 - ramp(t, endOf('chamber') - 0.3, endOf('chamber')));
    u.uHeat.value = heat; u.uCold.value = cold; u.uRad.value = rad;
    ch.setFrost(Math.min(ramp(t, A.cold - 0.1, A.zero_e + 0.2), 1 - ramp(t, A.pressure + 0.2, A.thousand - 0.3)));
    const down = ramp(t, A.pressure - 0.15, A.pressure + 0.3, ease.in), up = ramp(t, A.ocean_e - 0.1, A.thousand - 0.25, ease.inOut);
    ch.piston.position.y = lerp(4.2, GROUND + 0.27, down * (1 - up));
    cFx.intensity = heat * 9 + cold * 6 + rad * 10;
    cFx.color.set(heat > cold && heat > rad ? '#FF6A2A' : cold > rad ? '#7FC8FF' : '#8CFF6A');
    cKey.intensity = 45 + 25 * (1 - Math.max(heat, cold, rad)) - 20 * down * (1 - up);
    bear.group.position.set(0, 0, 0); bear.group.rotation.set(0, 0.4, 0);
    bear.U.uDry.value = 1; bear.mat.clearcoat = 0; bear.mat.sheen = 0; bear.U.uGlow.value = 0.25 + rad * 0.6;
    bear.U.uRimCol.value.set(heat > 0.1 ? '#FF9A50' : cold > 0.1 ? '#BFE6FF' : rad > 0.1 ? '#B0FF90' : '#FFD9B0');
    bear.pose({ tun: 1 });
  }

  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    curShot = shot;
    const setName = setOf[shot];
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    scene.fog = null; scene.background = null; scene.environment = roomEnv; scene.environmentIntensity = 0.3;
    if (setName === 'space') { updateSpace(t, shot); scene.environment = spaceEnv; scene.environmentIntensity = 0.6; scene.background = col('#000000'); }
    if (setName === 'inside') { updateInside(t); scene.environment = roomEnv; scene.environmentIntensity = 0.5; scene.background = col('#050302'); }
    if (setName === 'chamber') { updateChamber(t); scene.environment = roomEnv; scene.environmentIntensity = 0.25; scene.background = col('#020304'); }
    if (setName === 'door') { scene.environment = roomEnv; scene.environmentIntensity = 0.35; scene.background = doorBg; }
    if (setName === 'moss') { updateMoss(t, shot); scene.environment = mossEnv; scene.environmentIntensity = 0.32; }
    if (setName === 'slide') { updateSlide(t, shot); scene.environment = slideEnv; scene.environmentIntensity = 0.5; scene.background = col('#010203'); }
    scene.updateMatrixWorld(true);
    const cam = cameraFor(shot, t);
    if (Q.has('cam')) { const c = Q.get('cam').split(',').map(Number); cam.pos.set(c[0], c[1], c[2]).add(SETS[setName].position); cam.tgt.set(c[3], c[4], c[5]).add(SETS[setName].position); if (c[6]) cam.fov = c[6]; }
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    camera.near = setName === 'space' ? (shot === 'float' || shot === 'finale' ? 0.05 : 0.3) : 0.01;
    camera.far = setName === 'space' ? 6000 : setName === 'door' ? 3000 : 400;
    if (setName === 'inside') camera.near = 0.05;
    if (setName === 'door') camera.near = 0.3;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tgt);
    camera.updateMatrixWorld(true);
    if (setName === 'space') {
      const re = shot === 'reentry';
      earth.place(camera, { alt: re ? 3 : 26, downDir: V3(0, -1, 0), fwd: re ? 0.2 : 0.16, side: re ? -0.25 : 0.12, lat: re ? 38 : 27, lon: (re ? 20 : -24) + tau(t) * 0.07, heading: re ? 2.2 : 2.3,
        cloudT: tau(t) * 0.0009, sunDir: sunFor(shot), sunSize: 300 });
      earth.U.uExpo.value = 1;
      if (Q.has('hideE')) { const h = Q.get('hideE').split(','); earth.air.visible = !h.includes('air'); earth.sun.visible = !h.includes('sun'); earth.earth.visible = !h.includes('earth'); }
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
    title1: ov.el('THE ANIMAL THAT', 't mid2'), title2: ov.el("CAN'T DIE?", 't big amb'),
    days: ov.el('10 DAYS', 't xl'), daysLab: ov.el('IN OPEN SPACE', 't lab2'),
    nosuit: ov.el('NO SUIT', 't big cool'),
    foton: ov.el('FOTON-M3 · 2007', 't lab2'), box: ov.el('SAMPLE BOX<br>OPEN TO SPACE', 't lab2'),
    home: ov.el('BACK TO EARTH', 't mid hot'),
    water: ov.el('+ WATER', 't big cool'), alive: ov.el('ALIVE', 't big good'), eggs: ov.el('+ EGGS', 't mid amb'),
    tardi: ov.el('TARDIGRADE', 't big'), wbear: ov.el('“WATER BEAR”', 't lab2'),
    mm: ov.el('0.5 mm', 't big amb'), mmLab: ov.el('HALF A MILLIMETRE', 't lab2'),
    ring: ov.el('', 'ring'), here: ov.el('WATER BEARS<br>LIVE HERE', 't lab2'),
    drying: ov.el('DRYING OUT', 't mid'), timelapse: ov.el('TIME-LAPSE · HOURS', 't lab2'),
    legsIn: ov.el('HEAD AND LEGS IN', 't lab2'),
    pct95: ov.el('−95%', 't xl cool'), pct95Lab: ov.el('OF ITS WATER', 't lab2'),
    tun: ov.el('TUN', 't xl amb'), tunLab: ov.el('A DRIED-UP WATER BEAR', 't lab2'),
    proteins: ov.el('SPECIAL PROTEINS', 't lab2'),
    glass: ov.el('LIKE GLASS', 't big cool'),
    meta: ov.el('100%', 't xl amb'), metaLab: ov.el('OF ITS NORMAL METABOLISM', 't lab2'),
    barely: ov.el('BARELY ALIVE', 't mid'),
    t1: ov.el('100 °C', 't xl hot'), t1l: ov.el('BOILING HEAT', 't lab2'),
    t2: ov.el('−272 °C', 't xl cool'), t2l: ov.el('ALMOST ABSOLUTE ZERO', 't lab2'),
    t3: ov.el('5×', 't xl'), t3l: ov.el('THE PRESSURE OF<br>THE DEEPEST OCEAN', 't lab2'),
    t4: ov.el('1,000×', 't xl good'), t4l: ov.el('A DEADLY DOSE<br>OF RADIATION', 't lab2'),
    list: ov.el('<span class="hot">✓ HEAT</span> &nbsp; <span class="cool">✓ COLD</span><br>✓ PRESSURE &nbsp; <span class="good">✓ RADIATION</span>', 't tick'),
    water2: ov.el('+ WATER', 't big cool'), alive2: ov.el('ALIVE AGAIN', 't big good'),
    japan: ov.el('JAPAN · ANTARCTIC MOSS', 't lab2'), year: ov.el('1983', 't xl cool'), yearLab: ov.el('FROZEN', 't lab2'),
    babies: ov.el('+ BABIES', 't big good'),
    cant1: ov.el('THE ANIMAL THAT', 't mid2'), cant2: ov.el('<span class="strk">CAN’T DIE</span>', 't big'), notq: ov.el('NOT QUITE', 't mid hot'),
    awake: ov.el('AWAKE', 't lab2'), soft: ov.el('SOFT & FRAGILE', 't mid hot'),
    superp: ov.el('ITS SUPERPOWER', 't lab2'), pause: ov.el('<span class="pause"></span><span class="pause"></span>&nbsp;PAUSE', 't big amb'),
    astro: ov.el('NATURE’S TOUGHEST<br>ASTRONAUT', 't mid2'),
  };
  const ln = { box: ov.line(P.ink, 4), eggs: ov.line(P.accent, 4), mm: ov.line(P.accent, 6), mmA: ov.line(P.accent, 6), mmB: ov.line(P.accent, 6), here: ov.line(P.accent, 4), bab: ov.line(P.good, 4), bab2: ov.line(P.good, 4) };
  const wp = (set, x, y, z) => toScreen(V3(x, y, z).add(SETS[set].position), camera);
  if (Q.has('cover')) document.getElementById('overlay').style.display = 'none';
  function overlays(t, name) {
    const Y1 = 360, Y2 = 470, Y3 = 560;
    // the title: frame 0 and the end are the same picture
    const titleOn = Math.max(1 - ramp(t, A.tendays - 0.35, A.tendays - 0.05), ramp(t, A.astronaut_e + 0.42, D - 0.2));
    const tops = [titleOn, fadeWin(t, A.tendays - 0.1, A.and1 - 0.15), fadeWin(t, A.nosuit - 0.1, A.and1 - 0.15), name === 'capsule' ? 1 : 0,
      fadeWin(t, A.earth - 0.2, startOf('drip')), fadeWin(t, A.drop1, endOf('drip')), fadeWin(t, A.tardi - 0.1, A.but1 - 0.12), fadeWin(t, A.dries - 0.2, startOf('inside')),
      fadeWin(t, A.proteins - 0.2, startOf('chamber')), fadeWin(t, A.boiling - 0.2, endOf('chamber')), fadeWin(t, A.drop2 - 0.1, endOf('rain')),
      fadeWin(t, A.japan - 0.2, endOf('frozen')), fadeWin(t, A.isnt - 0.1, startOf('finale')), fadeWin(t, A.toughest - 0.15, D)];
    const topOn = Math.max(...tops);
    ov.place(el.plate, 0, 0, { anchor: 'tl', opacity: 0.8 * topOn });
    place(el.title1, 540, 330, titleOn);
    place(el.title2, 540, 445, titleOn, t > D * 0.5 ? popScale(t, A.astronaut_e + 0.42) : null);
    place(el.astro, 540, 390, fadeWin(t, A.toughest - 0.15, A.astronaut_e + 0.4, 0.2), popScale(t, A.toughest - 0.15));
    // hook
    place(el.days, 540, 380, fadeWin(t, A.tendays - 0.1, A.nosuit - 0.1), popScale(t, A.tendays - 0.1));
    place(el.daysLab, 540, 505, fadeWin(t, A.tendays, A.nosuit - 0.1));
    place(el.nosuit, 540, 400, fadeWin(t, A.nosuit - 0.1, A.and1 - 0.15), popScale(t, A.nosuit - 0.1));
    place(el.foton, 540, 330, name === 'capsule' ? fadeWin(t, startOf('capsule'), endOf('capsule'), 0.15) : 0);
    if (name === 'capsule') {
      const b = toScreen(cap.biopan.getWorldPosition(V3(0, 0, 0)), camera);
      const o = fadeWin(t, startOf('capsule') + 0.1, endOf('capsule'), 0.15);
      setLine(ln.box, [{ x: b.x, y: b.y }, { x: b.x + 60, y: 560 }], o); place(el.box, Math.min(780, Math.max(300, b.x + 120)), 500, o);
    } else { hideLine(ln.box); el.box.style.opacity = 0; }
    place(el.home, 540, 400, fadeWin(t, A.earth - 0.2, startOf('drip')), popScale(t, A.earth - 0.2));
    place(el.water, 540, 380, fadeWin(t, A.drop1, A.woke1 - 0.1), popScale(t, A.drop1));
    place(el.alive, 540, 380, fadeWin(t, A.woke1 - 0.05, A.laid - 0.1), popScale(t, A.woke1 - 0.05));
    if (name === 'drip' && t > A.laid - 0.1) {
      const o = fadeWin(t, A.laid - 0.05, endOf('drip'));
      const e = toScreen(slide.eggs.eggs[0].getWorldPosition(V3(0, 0, 0)), camera);
      place(el.eggs, Math.max(260, e.x - 40), 470, o, popScale(t, A.laid - 0.05)); setLine(ln.eggs, [{ x: Math.max(260, e.x - 40), y: 510 }, { x: e.x, y: e.y - 40 }], o);
    } else { el.eggs.style.opacity = 0; hideLine(ln.eggs); }
    // who
    place(el.tardi, 540, 380, fadeWin(t, A.tardi - 0.1, A.only - 0.1), popScale(t, A.tardi - 0.1));
    place(el.wbear, 540, 490, fadeWin(t, A.bear1 - 0.1, A.only - 0.1));
    place(el.mm, 540, 380, fadeWin(t, A.halfmm - 0.15, A.but1 - 0.12), popScale(t, A.halfmm - 0.15));
    place(el.mmLab, 540, 490, fadeWin(t, A.halfmm, A.but1 - 0.12));
    if (name === 'name' && t > A.halfmm - 0.2) {
      const o = fadeWin(t, A.halfmm - 0.15, A.but1 - 0.12);
      const bx = nameX(t), b = bearOnLeaf(bx).pos;
      const h = toScreen(V3(bx + 0.54, b.y + GROUND, 0.12).add(SETS.moss.position), camera), r = toScreen(V3(bx - 0.5, b.y + GROUND, 0.12).add(SETS.moss.position), camera);
      const k = ease.out(ramp(t, A.halfmm - 0.15, A.halfmm + 0.35));
      const mx = (h.x + r.x) / 2, my = (h.y + r.y) / 2 + 60;
      setLine(ln.mm, [{ x: lerp(mx, r.x, k), y: lerp(my, r.y + 60, k) }, { x: lerp(mx, h.x, k), y: lerp(my, h.y + 60, k) }], o);
      setLine(ln.mmA, [{ x: lerp(mx, r.x, k), y: lerp(my, r.y + 60, k) - 22 }, { x: lerp(mx, r.x, k), y: lerp(my, r.y + 60, k) + 22 }], o);
      setLine(ln.mmB, [{ x: lerp(mx, h.x, k), y: lerp(my, h.y + 60, k) - 22 }, { x: lerp(mx, h.x, k), y: lerp(my, h.y + 60, k) + 22 }], o);
    } else { hideLine(ln.mm); hideLine(ln.mmA); hideLine(ln.mmB); }
    if (name === 'door') {
      const o = fadeWin(t, A.moss1 - 0.3, endOf('door'), 0.2);
      const c = toScreen(door.hero.getWorldPosition(V3(0, 0, 0)).add(V3(0, 3, 0)), camera);
      const k = ramp(t, A.moss1 - 0.3, A.moss1 + 0.2, ease.out);
      ov.place(el.ring, c.x, c.y, { anchor: 'c', opacity: o }); el.ring.style.transform += ` scale(${(lerp(2.2, 1, k) * (0.6 + 0.4 * (1 - ramp(t, A.moss1, endOf('door'))))).toFixed(3)})`;
      place(el.here, Math.max(280, Math.min(800, c.x + 60)), 520, o); setLine(ln.here, [{ x: Math.max(280, Math.min(800, c.x + 60)), y: 575 }, { x: c.x + 10, y: c.y - 70 }], o);
    } else { el.ring.style.opacity = 0; el.here.style.opacity = 0; hideLine(ln.here); }
    // tun
    place(el.drying, 540, 370, fadeWin(t, A.dries - 0.2, A.pulls - 0.1), popScale(t, A.dries - 0.2));
    place(el.timelapse, 540, 460, fadeWin(t, A.dries, A.pulls - 0.1));
    place(el.legsIn, 540, 400, fadeWin(t, A.pulls - 0.05, A.lets - 0.15));
    place(el.pct95, 540, 380, fadeWin(t, A.almost - 0.15, A.shrinks - 0.1), popScale(t, A.almost - 0.15));
    place(el.pct95Lab, 540, 505, fadeWin(t, A.almost, A.shrinks - 0.1));
    place(el.tun, 540, 380, fadeWin(t, A.tunw - 0.2, startOf('inside')), popScale(t, A.tunw - 0.2));
    place(el.tunLab, 540, 505, fadeWin(t, A.tunw - 0.05, startOf('inside')));
    // glass
    place(el.proteins, 540, 400, fadeWin(t, A.proteins - 0.2, A.kind - 0.1));
    place(el.glass, 540, 390, fadeWin(t, A.glassw - 0.2, A.slows - 0.15), popScale(t, A.glassw - 0.2));
    const mk = ramp(t, A.slows, A.pct_e - 0.1, ease.inOut);
    const mv = Math.exp(lerp(Math.log(100), Math.log(0.01), mk));
    el.meta.textContent = mv >= 10 ? `${Math.round(mv)}%` : mv >= 1 ? `${mv.toFixed(1)}%` : mv >= 0.1 ? `${mv.toFixed(2)}%` : `${mv.toFixed(2)}%`;
    place(el.meta, 540, 380, fadeWin(t, A.slows - 0.15, A.barely - 0.15), mk >= 1 ? popScale(t, A.pct_e - 0.1) : null);
    place(el.metaLab, 540, 505, fadeWin(t, A.slows - 0.1, A.barely - 0.15));
    place(el.barely, 540, 400, fadeWin(t, A.barely - 0.15, startOf('chamber')), popScale(t, A.barely - 0.15));
    // tests
    place(el.t1, 540, 380, fadeWin(t, A.boiling - 0.15, A.cold - 0.15), popScale(t, A.boiling - 0.15)); place(el.t1l, 540, 500, fadeWin(t, A.boiling, A.cold - 0.15));
    place(el.t2, 540, 380, fadeWin(t, A.cold - 0.1, A.pressure - 0.2), popScale(t, A.cold - 0.1)); place(el.t2l, 540, 500, fadeWin(t, A.cold, A.pressure - 0.2));
    place(el.t3, 540, 370, fadeWin(t, A.pressure - 0.1, A.thousand - 0.25), popScale(t, A.pressure + 0.3)); place(el.t3l, 540, 520, fadeWin(t, A.pressure, A.thousand - 0.25));
    place(el.t4, 540, 370, fadeWin(t, A.thousand - 0.2, A.kill_e + 0.05), popScale(t, A.thousand - 0.2)); place(el.t4l, 540, 520, fadeWin(t, A.thousand, A.kill_e + 0.05));
    place(el.list, 540, 1590, fadeWin(t, A.kill - 0.1, endOf('chamber'), 0.2));
    // wake
    place(el.water2, 540, 380, fadeWin(t, A.drop2 - 0.1, A.back2 - 0.1), popScale(t, A.drop2 - 0.1));
    place(el.alive2, 540, 380, fadeWin(t, A.back2 - 0.1, endOf('rain')), popScale(t, A.back2 - 0.1));
    place(el.japan, 540, 330, fadeWin(t, A.japan - 0.2, A.woke2));
    const yk = ramp(t, A.thirty - 0.1, A.years_e + 0.1, ease.inOut);
    el.year.textContent = yk < 1 ? String(Math.round(lerp(1983, 2014, yk))) : '2014';
    el.yearLab.textContent = yk < 1 ? 'FROZEN' : 'THAWED · 30 YEARS LATER';
    place(el.year, 540, 480, fadeWin(t, A.frozen - 0.2, A.babies - 0.25), yk >= 1 ? popScale(t, A.years_e + 0.1) : null);
    place(el.yearLab, 540, 605, fadeWin(t, A.frozen - 0.15, A.babies - 0.25));
    if (name === 'frozen' && t > A.babies - 0.3) {
      const o = fadeWin(t, A.babies - 0.25, endOf('frozen'), 0.15);
      place(el.babies, 540, 420, o, popScale(t, A.babies - 0.25));
      for (const [i, L] of [[0, ln.bab], [1, ln.bab2]]) { const b = toScreen(babies[i].group.getWorldPosition(V3(0, 0, 0)), camera); setLine(L, [{ x: 540 + (i ? 80 : -80), y: 480 }, { x: b.x, y: b.y - 50 }], o * (babies[i].group.visible ? 1 : 0)); }
    } else { el.babies.style.opacity = 0; hideLine(ln.bab); hideLine(ln.bab2); }
    // catch
    const cOn = fadeWin(t, A.isnt - 0.1, A.because3 - 0.1);
    place(el.cant1, 540, 330, cOn); place(el.cant2, 540, 445, cOn);
    el.cant2.firstChild.style.setProperty('--k', ramp(t, A.cantdie - 0.05, A.cantdie + 0.35, ease.out).toFixed(3));
    place(el.notq, 540, 560, fadeWin(t, A.cantdie + 0.25, A.because3 - 0.1), popScale(t, A.cantdie + 0.25));
    place(el.awake, 540, 330, fadeWin(t, A.awake - 0.15, A.superpower - 0.25));
    place(el.soft, 540, 430, fadeWin(t, A.soft - 0.1, A.superpower - 0.25), popScale(t, A.soft - 0.1));
    place(el.superp, 540, 330, fadeWin(t, A.superpower - 0.2, startOf('finale')));
    place(el.pause, 540, 440, fadeWin(t, A.stop - 0.15, startOf('finale')), popScale(t, A.stop - 0.15));
  }


  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(3)), tgt: c.tgt.toArray().map((v) => +v.toFixed(3)) }; },
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.022, vignette: 0.28, exposure: 1.0, bloom: Number(Q.get('bloom') ?? 0.16), bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      // motion blur where things move fast: the loop seam and the finale's approach, the capsule and re-entry, the
      // falling drops, the doorstep pull-back, the piston
      const K = Math.max(1, Number(Q.get('blur') ?? 3));
      for (const [a, b] of [[-1, 0.6], [startOf('capsule') - 0.1, startOf('drip') + 1.6], [startOf('door') - 0.1, endOf('door') + 0.1],
        [A.pressure - 0.4, A.pressure + 0.8], [startOf('rain') + 0.1, A.drop2 + 1.0], [startOf('finale') - 0.1, D + 1]]) if (t > a && t < b) return K;
      return 1;
    },
    look(t) {
      const shot = shotAt(t)[0], set = setOf[shot];
      if (Q.has('focus')) return { dof: { focus: Number(Q.get('focus')), range: Number(Q.get('range') ?? 1), max: 12 } };
      if (set === 'door') { const c = cameraFor(shot, t); const f = c.pos.distanceTo(c.tgt); return { dof: { focus: f, range: 0.35 * f, max: Q.has('nodof') ? 0 : 12 } }; }
      if (set === 'slide' || set === 'moss') { const c = cameraFor(shot, t); const f = c.pos.distanceTo(c.tgt); return { dof: { focus: f, range: set === 'moss' ? 0.9 : 1.0, max: Q.has('nodof') ? 0 : shot === 'rain' ? 7 : 14 } }; }
      return {};
    },
  };
}

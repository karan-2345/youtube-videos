// scenes/3d/Cuda.js -- the GPU / CUDA Short as one 3D world, cut on the words.
//   studio   a dark product studio: the graphics card floating over a glossy floor in front of an LED wall that plays
//            a neon racing game (the hook, "why a game chip", the big number, the outro); the hack (maths disguised
//            as a picture, with a fake moustache) also plays here.
//   die      inside the chip: a night city of 21,760 cores; the 3D word CUDA; code floating above it; the kernel
//            cloned into thousands of threads; squads of 32 marching in step.
//   race     a CPU (8 big cores) and a GPU die paint the two halves of an LED wall.
//   bedroom  2012, night: two gaming cards in a PC on a student's desk; the scoreboard.
//   hall     the AI boom: an endless data centre lighting up.
//   space    the Earth at night (8.3 billion people) and the card floating above it.
// Everything is a pure function of t. The outro returns along the hook's own camera path into frame 0 (loop).
import * as THREE from 'three';
import { track, ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry, DEG, studioEnv, textMesh, smooth } from '/scenes/3d/lib/common.js';
import { buildCard, cardMaterials, CARD } from '/scenes/3d/lib/card.js';
import { buildWall } from '/scenes/3d/lib/pixelwall.js';
import { buildDie, DIE } from '/scenes/3d/lib/die.js';
import { buildCodePanel, buildSparks, buildWarps, CODE_CHARS } from '/scenes/3d/lib/code.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / HH, 0.02, 4000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const env = studioEnv(renderer, { side: 1.3, top: 3.4 });
  scene.environment = env;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };

  // the fans: a whole number of blade passes over the film (9 blades), about 1.3 turns a second
  const TURNS = Math.round(1.3 * D * 9) / 9;
  const fanAngle = (t) => (t / D) * TURNS * Math.PI * 2;
  // the game's road scrolls a whole number of grid cells over the film
  const ROAD = Math.round(D * 2.2);
  const roadAt = (t) => (t / D) * ROAD;

  // ================================================================== sets
  const SETS = { studio: new THREE.Group(), die: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.die.position.set(0, -1000, 0);

  // ---------------------------------------------------------------- the studio
  const studio = SETS.studio;
  const CM = cardMaterials();
  const card = buildCard(CM);
  const CARD_POS = V3(0, 2.15, 0);
  const cardRig = new THREE.Group(); cardRig.position.copy(CARD_POS); studio.add(cardRig);
  cardRig.add(card.group);
  card.group.rotation.set(0, 0, Math.PI / 2);              // standing on its end: fans stacked up the frame
  // the mirror world under the glossy floor (a clone sharing geometry and materials)
  const mirror = new THREE.Group(); mirror.scale.y = -1; studio.add(mirror);
  const mCardRig = new THREE.Group(); mirror.add(mCardRig);
  const mCard = card.group.clone(true); mCardRig.add(mCard);
  const mRotors = []; mCard.traverse((o) => { if (o.userData && o.userData.dir) mRotors.push(o); });
  // the LED wall (and its reflection)
  const WALL = { w: 17, h: 15, nx: 136 };
  const wall = buildWall(WALL);
  wall.mesh.position.set(4.6, 0.3 + WALL.h / 2, -20); wall.mesh.rotation.y = -0.33; studio.add(wall.mesh);
  const wallM = wall.mesh.clone(); wallM.position.copy(wall.mesh.position); wallM.rotation.copy(wall.mesh.rotation); mirror.add(wallM);
  // floor: dark lacquer, partly see-through so the mirror world reads as a reflection that fades with distance
  const floorMat = new THREE.MeshStandardMaterial({ color: col('#05070B'), roughness: 0.35, metalness: 0.2, transparent: true, opacity: 0.8 });
  floorMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float d = length(vW.xz - vec2(0., 0.));
        vec2 tile = abs(fract(vW.xz * 0.5) - 0.5);
        float seam = smoothstep(0.012, 0.0, 0.5 - max(tile.x, tile.y));
        gl_FragColor.a = clamp(0.72 + 0.2 * smoothstep(2., 14., d) + seam * 0.2, 0., 0.97);
        gl_FragColor.rgb += vec3(0.02, 0.05, 0.06) * seam;`);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorMat);
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; studio.add(floor);
  // lights
  const key = new THREE.SpotLight(col('#FFFFFF'), 60, 0, 0.45, 0.6, 1.2);
  key.position.set(3.5, 8, 6); key.target.position.copy(CARD_POS); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0002; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
  studio.add(key, key.target);
  const rimL = new THREE.DirectionalLight(col('#3FD8FF'), 2.4); rimL.position.set(-6, 4, -4); studio.add(rimL);
  const rimR = new THREE.DirectionalLight(col('#FF4FA0'), 2.0); rimR.position.set(6, 3, -5); studio.add(rimR);
  const fill = new THREE.HemisphereLight(col('#6E7C99'), col('#0A0B10'), 0.35); studio.add(fill);
  const wallGlow = new THREE.PointLight(col('#FF6A7A'), 6, 30, 1.6); wallGlow.position.set(2, 5, -8); studio.add(wallGlow);

  // ---- the 3D word CUDA (used inside the chip)
  const cudaWordMat = new THREE.MeshPhysicalMaterial({ color: col('#D7DEE6'), metalness: 1.0, roughness: 0.18, clearcoat: 1, emissive: col(P.accent), emissiveIntensity: 0.0 });

  // ---------------------------------------------------------------- inside the chip
  const DS = SETS.die;
  const die = buildDie(); DS.add(die.group);
  const dKey = new THREE.DirectionalLight(col('#CFE0FF'), 1.6); dKey.position.set(6, 12, 9); dKey.target.position.set(0, 0, 0);
  dKey.castShadow = true; dKey.shadow.mapSize.set(2048, 2048); Object.assign(dKey.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  dKey.shadow.bias = -0.0004; DS.add(dKey, dKey.target);
  const dHemi = new THREE.HemisphereLight(col('#3A4E7A'), col('#05070A'), 0.6); DS.add(dHemi);
  const dRim = new THREE.DirectionalLight(col('#38D6FF'), 1.2); dRim.position.set(-8, 4, -8); DS.add(dRim);
  const wordGlow = new THREE.PointLight(col(P.accent), 0, 14, 1.5); wordGlow.position.set(0, 1.2, 2.2); DS.add(wordGlow);
  const dieFog = new THREE.FogExp2('#03050A', 0.022);
  // the word CUDA, rising out of the silicon
  const cudaWord = textMesh('CUDA', cudaWordMat, { font: '800 260px Inter', height: 0.72, depth: 0.22, bevel: 0.025, res: 3 });
  cudaWord.castShadow = true; DS.add(cudaWord);
  // the code panel above the die
  const code = buildCodePanel({ w: 3.3, h: 3.6 });
  code.group.position.set(0, 2.6, 1.2); code.group.rotation.x = -0.1; DS.add(code.group);
  // thread sparks: from the panel down into the cores
  const sparks = buildSparks(6000,
    (r) => V3((r() - 0.5) * 3.0, 2.6 + (r() - 0.5) * 3.2, 1.25 + (r() - 0.5) * 0.2),
    (r) => { const sc = die.smCenters[Math.floor(r() * die.smCenters.length)]; return V3(sc.x + (r() - 0.5) * 0.9, 0.1, sc.z + (r() - 0.5) * 0.5); },
    { size: 150 });
  DS.add(sparks.points);
  // warps: eight squads of 32 marching along the streets
  const warps = buildWarps(8); DS.add(warps.bodies, warps.heads);
  const SQUADS = [];
  for (let k = 0; k < 8; k++) {
    const row = 1 + 2 * k;
    const z = -die.gridD / 2 + row * (DIE.SMD + DIE.GAPZ) + DIE.SMD + DIE.GAPZ / 2;
    SQUADS.push({ x0: -3.4 + (k % 3) * 0.5, z, dir: 1 });
  }
  const STEP_T = 0.36;                                       // seconds per step (both feet)

  // ================================================================== cameras
  // the hero camera around the card, as a function of tau (t in the hook; t - D in the outro, so the end flows into
  // frame 0). Keys [tau, position, target, fov].
  const HERO = [
    [-3.2, V3(5.5, 3.6, 9.5), V3(0, 2.9, 0), 30],
    [-1.4, V3(1.0, 2.6, 11.4), V3(0, 2.8, 0), 30],
    [0.0, V3(-3.6, 1.7, 10.6), V3(0.05, 2.75, 0), 30],
    [2.6, V3(-3.0, 1.95, 8.6), V3(0.0, 2.6, 0), 30],
    [3.7, V3(-1.1, 2.15, 3.6), V3(0.0, 2.2, 0.2), 32],
    [4.58, V3(-0.02, 2.15, 0.75), V3(0.0, 2.15, 0.25), 40],
  ];
  const heroPos = new THREE.CatmullRomCurve3(HERO.map((k) => k[1]), false, 'centripetal');
  const heroTgt = new THREE.CatmullRomCurve3(HERO.map((k) => k[2]), false, 'centripetal');
  function heroCam(tau) {
    const ks = HERO.map((k) => k[0]);
    let i = 0; while (i < ks.length - 2 && tau > ks[i + 1]) i++;
    let u = clamp01((tau - ks[i]) / (ks[i + 1] - ks[i]));
    if (i === ks.length - 2) u = ease.in(u) * 0.6 + u * 0.4;            // the dive accelerates into the fan
    const uu = clamp01((i + u) / (ks.length - 1));
    const fov = lerp(HERO[i][3], HERO[i + 1][3], u);
    return { pos: heroPos.getPoint(uu), tgt: heroTgt.getPoint(uu), fov };
  }

  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0));
    const L = (a, b, k = u, fn = ease.inOut) => a.clone().lerp(b, fn(clamp01(k)));
    const O = SETS.die.position;
    const inDie = (pos, tgt, fov) => ({ pos: pos.add(O), tgt: tgt.add(O), fov });
    switch (name) {
      case 'hero': return heroCam(t);
      case 'outro': return heroCam(t - D);
      case 'die': {
        const k = ramp(t, s0, s1, ease.out);
        return inDie(L(V3(-1.2, 10.5, 9.0), V3(0.35, 1.55, 6.9), k, (x) => x), L(V3(0, 0, -1), V3(0, 0.5, 0), k, (x) => x), lerp(44, 36, k));
      }
      case 'code': return inDie(L(V3(-2.2, 4.4, 12.4), V3(0.6, 3.3, 10.3)), L(V3(0, 2.2, 1.0), V3(0, 2.3, 1.2)), 36);
      case 'kern': {
        const k = ramp(t, A.runs2 - 0.2, s1, ease.inOut);
        return inDie(L(V3(0.6, 3.3, 10.3), V3(3.0, 8.6, 12.5), k), L(V3(0, 2.3, 1.2), V3(0, 0.4, -0.6), k), lerp(36, 40, k));
      }
      case 'warps': {
        const ph = (t - s0) / STEP_T;
        const fx = SQUADS[3].x0 + ph * 0.11;
        return inDie(V3(fx + 1.9, 1.25, SQUADS[3].z + 2.3), V3(fx - 0.2, 0.05, SQUADS[3].z - 0.5), 38);
      }
      case 'count': return inDie(L(V3(0, 15.5, 7.5), V3(0, 17.5, 4.5)), V3(0, 0, -0.4), 40);
    }
    return { pos: V3(0, 2, 8), tgt: V3(0, 2, 0), fov: 34 };
  }
  const setOf = { hero: 'studio', outro: 'studio', whyq: 'studio', big: 'studio', die: 'die', code: 'die', kern: 'die', warps: 'die', count: 'die' };

  // ================================================================== overlay
  const el = {};
  const mk = (k, html, cls) => (el[k] = ov.el(html, `t ${cls}`));
  mk('h1', 'CHATGPT RUNS ON', 'small');
  mk('h2', `<span style="color:${P.accent}; text-shadow: 0 0 40px rgba(155,255,60,0.55), 0 4px 18px rgba(0,0,0,0.9)">GAMING CHIPS</span>`, 'title');
  const place = (e, x, y, o, s = 1) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (s !== 1) e.style.transform += ` scale(${s})`; };
  const fadeWin = (t, a, b, f = 0.18) => Math.min(ramp(t, a - f, a, ease.out), 1 - ramp(t, b - f, b, ease.in));
  const popScale = (t, a) => 1 + 0.18 * Math.exp(-Math.max(0, t - a) * 9) * (t >= a ? 1 : 0) - 0.12 * (1 - ramp(t, a - 0.12, a, ease.out));

  function overlay(t, name) {
    const hookOn = Math.max(1 - ramp(t, A.trick - 0.1, A.trick + 0.15), ramp(t, D - 0.5, D - 0.05));
    place(el.h1, 540, 330, hookOn);
    place(el.h2, 540, 450, hookOn, t < 3 ? 1 + 0.12 * Math.exp(-Math.max(0, t - A.video) * 7) * (t > A.video ? 1 : 0) : 1);
  }

  // ================================================================== the chip, per shot
  function dieState(t, name) {
    const U = die.U;
    U.uTime.value = t; U.uWave.value = -1; U.uFire.value = 0; U.uCount.value = 0; U.uFlash.value = 0; U.uHot.value = -1; U.uRain.value = 0;
    U.uBase.value = 0.012;
    die.setPulse(t, D, 1);
    cudaWord.visible = name === 'die';
    code.group.visible = name === 'code' || name === 'kern';
    sparks.points.visible = name === 'kern';
    warps.bodies.visible = warps.heads.visible = name === 'warps';
    wordGlow.intensity = 0;
    if (name === 'die') {
      U.uWave.value = (t - startOf('die')) * 5.5;
      U.uFire.value = ramp(t, A.aibrains - 0.2, A.aibrains + 0.3) * (1 - 0.6 * ramp(t, A.called, A.cuda0));
      const k = ramp(t, A.called - 0.25, A.cuda0 + 0.1, ease.out);
      cudaWord.position.set(0, lerp(-0.9, 0.06, k), 0);
      cudaWord.rotation.y = 0;
      cudaWordMat.emissiveIntensity = 0.15 + 1.1 * ramp(t, A.cuda0 - 0.1, A.cuda0 + 0.25) * (1 - 0.5 * ramp(t, A.cuda0 + 0.3, A.cuda0 + 0.8));
      wordGlow.intensity = 30 * k;
      U.uFlash.value = 0.6 * Math.exp(-Math.max(0, t - A.cuda0) * 6) * (t > A.cuda0 ? 1 : 0);
    }
    if (name === 'code' || name === 'kern') {
      const typed = name === 'code' ? CODE_CHARS * ramp(t, A.programmers - 0.2, A.plain_e - 0.1, ease.linear) : CODE_CHARS;
      let hl = null;
      if (name === 'kern') {
        const kk = ramp(t, A.kern - 0.15, A.kern + 0.2);
        hl = t < A.runs2 - 0.1 ? { lines: [0, 5], k: kk } : { lines: [10, 10], k: ramp(t, A.runs2 - 0.1, A.runs2 + 0.15) };
      } else if (t > A.plain - 0.1) hl = { lines: [0, 7], k: 0.5 * ramp(t, A.plain - 0.1, A.plain + 0.2) };
      code.draw(typed, hl, 'kernel.cu');
      U.uBase.value = 0.012 + (name === 'code' ? 0.22 : 0.02) * ramp(t, A.talk - 0.1, A.talk + 0.5) * (1 - 0.9 * ramp(t, A.plain_e, A.plain_e + 0.6));
      code.frameM.color.set(name === 'kern' && t > A.runs2 - 0.1 ? P.accent : P.cool).multiplyScalar(2.2);
      if (name === 'kern') {
        sparks.U.uT.value = (t - A.runs2 + 0.05) / 1.6;
        sparks.U.uScale.value = SS;
        U.uRain.value = ramp(t, A.runs2 + 0.5, A.thousands2 + 0.4) * (1 - 0.3 * ramp(t, A.squads - 0.5, A.squads));
      }
    }
    if (name === 'warps') {
      const ph = (t - startOf('warps')) / STEP_T;
      warps.pose(SQUADS, ph, 0.11, 1);
      U.uBase.value = 0.012;
      U.uHot.value = -1;
    }
    if (name === 'count') {
      U.uCount.value = ramp(t, A.n21760 - 0.15, A.cores3_e + 0.1, ease.inOut);
      U.uBase.value = 0.008;
    }
    if (Q.has('base')) U.uBase.value = Number(Q.get('base'));
    if (Q.has('notint')) { U.uTint.value.set(0); U.uTint2.value.set(0); }
  }

  // ================================================================== update
  function update(t, opt = {}) {
    const frameT = opt.frameT ?? t;
    const [name] = shotAt(frameT);
    for (const [k, g] of Object.entries(SETS)) g.visible = (setOf[name] || 'studio') === k;
    // the card
    const a = fanAngle(t);
    card.spin(a); for (const r of mRotors) r.rotation.z = a * r.userData.dir;
    card.setRGB(t, 1);
    cardRig.rotation.set(0.05 * Math.sin(2 * Math.PI * 3 * t / D), 0.42 + 0.06 * Math.sin(2 * Math.PI * 4 * t / D), -0.1);
    cardRig.position.y = CARD_POS.y + 0.03 * Math.sin(t * 2 * Math.PI * 3 / D * 10);
    mCardRig.position.copy(cardRig.position); mCardRig.rotation.copy(cardRig.rotation);
    // the wall
    wall.U.uTime.value = t; wall.U.uRoad.value = roadAt(t);
    // inside the chip
    const inDie = setOf[name] === 'die';
    scene.fog = inDie ? dieFog : null;
    if (inDie) dieState(t, name);
    // camera
    const c = cameraFor(name, t);
    camera.position.copy(c.pos); camera.lookAt(c.tgt);
    if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
    scene.updateMatrixWorld(true);
    if (!opt.sub) overlay(frameT, name);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.__die = die;
  window.dbg = { cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; } };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.03, vignette: 0.32, exposure: 1.0, bloom: 0.22, bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) { return Math.max(1, Number(Q.get('blur') ?? 3)); },
    look(t) { return {}; },
  };
}

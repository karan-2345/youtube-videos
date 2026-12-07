// scenes/3d/Cuda.js -- the GPU / CUDA Short as one 3D world, cut on the words.
//   studio   a dark product studio: the graphics card floating over a glossy floor in front of an LED wall that plays
//            a neon racing game (the hook, "why a game chip", the pixels, the CPU/GPU race on the wall, the hack: maths
//            raining on a force field, disguised as a picture with a fake nose and moustache; the big card; the outro).
//   die      inside the chip: a night city of 21,760 cores; the 3D word CUDA; code floating above it; the kernel
//            cloned into thousands of threads; squads of 32 marching in step; the core count.
//   room     2012, night: a student's bedroom, two gaming cards in a glass-sided PC, the results on the monitor.
//   hall     the AI boom: a data-centre aisle switching on.
//   space    the Earth at night (8.3 billion people) and the card floating above it.
// Everything is a pure function of t. The outro returns along the hook's own camera path into frame 0 (loop).
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp } from '/scenes/web/runtime.js';
import { studioEnv, textMesh } from '/scenes/3d/lib/common.js';
import { buildCard, cardMaterials } from '/scenes/3d/lib/card.js';
import { buildWall } from '/scenes/3d/lib/pixelwall.js';
import { buildDie, DIE } from '/scenes/3d/lib/die.js';
import { buildCodePanel, buildSparks, buildWarps, CODE_CHARS } from '/scenes/3d/lib/code.js';
import { buildDigits, buildShield, buildFrame, buildDisguise } from '/scenes/3d/lib/hack.js';
import { buildRoom } from '/scenes/3d/lib/room.js';
import { buildHall } from '/scenes/3d/lib/hall.js';
import { buildEarth } from '/scenes/3d/lib/earth.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  await document.fonts.load('800 260px Inter');          // 3D type is traced from the page's font: load it first
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / HH, 0.02, 4000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const env = studioEnv(renderer, { side: 1.3, top: 3.4 });
  scene.environment = env;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };

  // the fans: a whole number of blade passes over the film (9 blades), about 1.3 turns a second, plus three whole extra
  // turns while the chip "solves" the disguised maths (so the loop still closes)
  const TURNS = Math.round(1.3 * D * 9) / 9;
  const fanAngle = (t) => (t / D) * TURNS * Math.PI * 2 + 3 * Math.PI * 2 * ramp(t, A.solved - 0.45, A.game2 + 0.6, ease.inOut);
  // the game's road scrolls a whole number of grid cells over the film
  const ROAD = 10 * Math.round(D * 0.22);                  // a multiple of 10: grid (0.6) and dashes (0.5) both whole
  const roadAt = (t) => (t / D) * ROAD;

  // ================================================================== sets
  const SETS = { studio: new THREE.Group(), die: new THREE.Group(), room: new THREE.Group(), hall: new THREE.Group(), space: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.die.position.set(0, -1000, 0);
  SETS.room.position.set(300, -1000, 0);
  SETS.hall.position.set(-300, -1000, 0);
  SETS.space.position.set(0, -1000, -400);

  // ---------------------------------------------------------------- the studio
  const studio = SETS.studio;
  const CM = cardMaterials();
  const card = buildCard(CM);
  const CARD_POS = V3(0, 2.15, 0);
  const cardRig = new THREE.Group(); cardRig.position.copy(CARD_POS); studio.add(cardRig);
  cardRig.add(card.group);
  card.group.rotation.set(0, 0, Math.PI / 2);              // standing on its end: fans stacked up the frame
  const rotorsOf = (g) => { const out = []; g.traverse((o) => { if (o.userData && o.userData.dir) out.push(o); }); return out; };
  // the mirror world under the glossy floor (a clone sharing geometry and materials)
  const mirror = new THREE.Group(); mirror.scale.y = -1; studio.add(mirror);
  const mCardRig = new THREE.Group(); mirror.add(mCardRig);
  const mCard = card.group.clone(true); mCardRig.add(mCard);
  const mRotors = rotorsOf(mCard);
  // the LED wall (and its reflection)
  const WALL = { w: 17, h: 15, nx: 136, ny: 128 };
  const wall = buildWall(WALL);
  wall.U.uDur.value = D;
  wall.mesh.position.set(4.6, 0.3 + WALL.h / 2, -20); wall.mesh.rotation.y = -0.33; studio.add(wall.mesh);
  const wallM = wall.mesh.clone(); wallM.position.copy(wall.mesh.position); wallM.rotation.copy(wall.mesh.rotation); mirror.add(wallM);
  const WALL_C = wall.mesh.position.clone();
  const WALL_N = V3(Math.sin(-0.33), 0, Math.cos(-0.33));
  const onWall = (lx, ly, d) => WALL_C.clone().add(V3(Math.cos(-0.33) * lx, ly, -Math.sin(-0.33) * lx)).addScaledVector(WALL_N, d);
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
  const solveGlow = new THREE.PointLight(col(P.accent), 0, 8, 1.6); solveGlow.position.set(0, 2.4, 1.6); studio.add(solveGlow);

  // ---- the hack: digits, the force field, the picture with its disguise
  const SHIELD_R = 1.95;
  const PIC = { cols: 30, rows: 20, w: 2.0, h: 1.34 };
  const PIC_POS = V3(0, 4.9, 0.9);
  const digits = buildDigits(PIC.cols * PIC.rows, { c: CARD_POS, R: SHIELD_R }, PIC);
  studio.add(digits.mesh);
  const imp = [];
  for (let i = 0; i < 8; i++) { const h = digits.hits[Math.floor((i + 0.5) / 8 * digits.hits.length)]; imp.push({ x: h.n.x, y: h.n.y, z: h.n.z, w: h.t }); }
  const shield = buildShield(SHIELD_R, imp); shield.mesh.position.copy(CARD_POS); studio.add(shield.mesh);
  const picG = new THREE.Group(); studio.add(picG);
  const frame = buildFrame(PIC.w, PIC.h); picG.add(frame.group);
  const disguise = buildDisguise(); disguise.scale.setScalar(0.78); picG.add(disguise);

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
  const cudaWord = textMesh('CUDA', cudaWordMat, { font: '800 260px Inter', height: 0.64, depth: 0.22, bevel: 0.025, res: 3 });
  cudaWord.castShadow = true; DS.add(cudaWord);
  const code = buildCodePanel({ w: 3.3, h: 3.6 });
  code.group.position.set(0, 2.6, 1.2); code.group.rotation.x = -0.1; DS.add(code.group);
  const sparks = buildSparks(6000,
    (r) => V3((r() - 0.5) * 3.0, 2.6 + (r() - 0.5) * 3.2, 1.25 + (r() - 0.5) * 0.2),
    (r) => { const sc = die.smCenters[Math.floor(r() * die.smCenters.length)]; return V3(sc.x + (r() - 0.5) * 0.9, 0.1, sc.z + (r() - 0.5) * 0.5); },
    { size: 150 });
  DS.add(sparks.points);
  const warps = buildWarps(8); DS.add(warps.bodies, warps.heads);
  const SQUADS = [];
  for (let k = 0; k < 8; k++) {
    const row = 1 + 2 * k;
    const z = -die.gridD / 2 + row * (DIE.SMD + DIE.GAPZ) + DIE.SMD + DIE.GAPZ / 2;
    SQUADS.push({ x0: -3.4 + (k % 3) * 0.5, z, dir: 1 });
  }
  const STEP_T = 0.36;

  // ---------------------------------------------------------------- the bedroom (2012)
  const room = buildRoom(); SETS.room.add(room.group);
  // ---------------------------------------------------------------- the data centre
  const hall = buildHall({ n: 30 }); SETS.hall.add(hall.group);
  const hallFog = new THREE.FogExp2('#04070C', 0.075);
  // ---------------------------------------------------------------- space
  const earth = buildEarth(5); SETS.space.add(earth.group);
  earth.group.rotation.set(0.35, 0, 0.12);
  const sun = new THREE.DirectionalLight(col('#FFF4E6'), 3.0); sun.position.set(8, 3, -6); SETS.space.add(sun);
  const spaceFill = new THREE.HemisphereLight(col('#5A7ABF'), col('#05060A'), 0.5); SETS.space.add(spaceFill);
  const sCard = card.group.clone(true); const sCardRig = new THREE.Group(); sCardRig.add(sCard); SETS.space.add(sCardRig);
  const sRotors = rotorsOf(sCard);
  const sKey = new THREE.PointLight(col('#FFFFFF'), 25, 10, 1.6); SETS.space.add(sKey);

  // ================================================================== cameras
  // a path through keys [tau, position, target, fov]: cubic Hermite in time, tangents from the neighbours' times
  // (non-uniform Catmull-Rom), so the camera's velocity is continuous through every key (and through the loop point).
  // lastIn: the final segment ends faster than it starts (the dive into the fan).
  function makePath(keys, { lastIn = false } = {}) {
    const n = keys.length, ts = keys.map((k) => k[0]);
    const tan = (j) => keys.map((k, i) => {
      const v = (x) => (typeof x === 'number' ? new THREE.Vector3(x, 0, 0) : x);
      if (i === 0) return v(keys[1][j]).clone().sub(v(k[j])).divideScalar(ts[1] - ts[0]);
      if (i === n - 1) return v(k[j]).clone().sub(v(keys[n - 2][j])).divideScalar(ts[n - 1] - ts[n - 2]).multiplyScalar(lastIn ? 2.2 : 1);
      return v(keys[i + 1][j]).clone().sub(v(keys[i - 1][j])).divideScalar(ts[i + 1] - ts[i - 1]);
    });
    const T1 = tan(1), T2 = tan(2), T3 = tan(3);
    const herm = (p0, m0, p1, m1, s, dt) => {
      const s2 = s * s, s3 = s2 * s;
      return p0.clone().multiplyScalar(2 * s3 - 3 * s2 + 1).addScaledVector(m0, (s3 - 2 * s2 + s) * dt)
        .addScaledVector(p1, -2 * s3 + 3 * s2).addScaledVector(m1, (s3 - s2) * dt);
    };
    const V = (x) => new THREE.Vector3(x, 0, 0);
    return (tau) => {
      let i = 0; while (i < n - 2 && tau > ts[i + 1]) i++;
      const dt = ts[i + 1] - ts[i], s = clamp01((tau - ts[i]) / dt);
      return {
        pos: herm(keys[i][1], T1[i], keys[i + 1][1], T1[i + 1], s, dt),
        tgt: herm(keys[i][2], T2[i], keys[i + 1][2], T2[i + 1], s, dt),
        fov: herm(V(keys[i][3]), T3[i], V(keys[i + 1][3]), T3[i + 1], s, dt).x,
      };
    };
  }
  // the hero camera round the card (t in the hook; t - D in the outro, so the end flows into frame 0)
  const heroCam = makePath([
    [-7.0, V3(7.6, 5.2, 6.4), V3(0, 2.6, 0), 32],
    [-3.2, V3(5.5, 3.6, 9.5), V3(0, 2.9, 0), 30],
    [-1.4, V3(1.0, 2.6, 11.4), V3(0, 2.8, 0), 30],
    [0.0, V3(-3.6, 1.7, 10.6), V3(0.05, 2.75, 0), 30],
    [2.6, V3(-3.0, 1.95, 8.6), V3(0.0, 2.6, 0), 30],
    [3.7, V3(-1.1, 2.15, 3.6), V3(0.0, 2.2, 0.2), 32],
    [4.58, V3(-0.02, 2.15, 0.75), V3(0.0, 2.15, 0.25), 40],
  ], { lastIn: true });
  const roomCam = makePath([
    [A.alexnet - 0.2, V3(0.95, 1.62, 1.35), V3(-0.4, 1.0, -1.7), 50],
    [A.trained, V3(0.95, 1.4, 0.3), V3(0.2, 1.0, -1.8), 46],
    [A.twocards - 0.1, V3(0.8, 1.03, -1.08), V3(0.68, 0.99, -1.86), 42],
    [A.bedroom - 0.45, V3(0.86, 1.05, -1.02), V3(0.66, 0.99, -1.86), 42],
    [endOf('bedroom') - 0.05, V3(1.55, 1.85, 1.7), V3(-0.3, 0.95, -1.6), 56],
  ]);

  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0));
    const L = (a, b, k = u, fn = ease.inOut) => a.clone().lerp(b, fn(clamp01(k)));
    const inSet = (set) => (pos, tgt, fov) => ({ pos: pos.add(SETS[set].position), tgt: tgt.add(SETS[set].position), fov });
    const inDie = inSet('die');
    switch (name) {
      case 'hero': return heroCam(t);
      case 'outro': return heroCam(t - D);
      case 'whyq': return { pos: L(V3(3.3, 0.85, 6.3), V3(1.9, 1.1, 6.9), u, ease.out), tgt: V3(0, 2.45, 0), fov: 34 };
      case 'pixels': {
        const k = ramp(t, s0, A.same - 0.05, ease.inOut);
        const end = onWall(-0.3, -2.4, 7.4 - 1.2 * ramp(t, A.same, s1, ease.out));
        return { pos: L(V3(0.9, 3.0, 6.0), end, k, (x) => x), tgt: L(V3(4.6, 6.6, -20), onWall(-0.1, -2.7, 0), k, (x) => x), fov: lerp(34, 38, k) };
      }
      case 'race': return { pos: onWall(0, 0.1, lerp(25.5, 23.2, ease.inOut(u))), tgt: onWall(0, 0.1, 0), fov: 34 };
      case 'numbers': case 'solve': {
        const u2 = clamp01((t - startOf('numbers')) / (endOf('solve') - startOf('numbers')));
        return { pos: L(V3(0.5, 3.25, 10.4), V3(0.15, 3.05, 9.3), u2, ease.inOut), tgt: V3(0, 3.1, 0), fov: 42 };
      }
      case 'big': return { pos: L(V3(-4.8, 5.8, 5.0), V3(-2.3, 3.1, 7.0), u, ease.out), tgt: V3(0, 2.3, 0), fov: 32 };
      case 'die': {
        const k = ramp(t, s0, s1, ease.out);
        return inDie(L(V3(-1.2, 10.5, 9.0), V3(0.3, 2.45, 7.5), k, (x) => x), L(V3(0, 0, -1), V3(0, 0.25, -0.6), k, (x) => x), lerp(44, 38, k));
      }
      case 'code': return inDie(L(V3(-2.6, 5.2, 16.2), V3(0.5, 3.4, 13.6)), L(V3(0, 2.0, 1.0), V3(0, 2.35, 1.2)), 36);
      case 'kern': {
        const k = ramp(t, A.runs2 - 0.2, s1, ease.inOut);
        return inDie(L(V3(0.5, 3.4, 13.6), V3(3.0, 8.6, 12.5), k), L(V3(0, 2.35, 1.2), V3(0, 0.4, -0.6), k), lerp(36, 40, k));
      }
      case 'warps': {
        const ph = (t - s0) / STEP_T;
        const fx = SQUADS[3].x0 + ph * 0.11;
        return inDie(V3(fx + 1.9, 1.25, SQUADS[3].z + 2.3), V3(fx - 0.2, 0.05, SQUADS[3].z - 0.5), 38);
      }
      case 'count': return inDie(L(V3(0, 15.5, 7.5), V3(0, 17.5, 4.5)), V3(0, 0, -0.4), 40);
      case 'bedroom': { const c = roomCam(t); return inSet('room')(c.pos, c.tgt, c.fov); }
      case 'scores': return inSet('room')(L(V3(0.02, 1.36, -0.66), V3(-0.08, 1.27, -0.92), u, ease.out), V3(-0.42, 1.13, -1.98), 46);
      case 'boom': return inSet('hall')(L(V3(0.12, 1.42, 2.4), V3(-0.05, 1.32, -1.4), u, ease.inOut), L(V3(0.0, 1.5, -12), V3(0.0, 1.2, -14)), 52);
      case 'earth': return inSet('space')(L(V3(0, 4.2, 13.5), V3(0, 3.6, 11.6), u, ease.inOut), V3(0, 4.6, 0), 44);
    }
    return { pos: V3(0, 2, 8), tgt: V3(0, 2, 0), fov: 34 };
  }
  const setOf = {
    hero: 'studio', outro: 'studio', whyq: 'studio', pixels: 'studio', race: 'studio', numbers: 'studio', solve: 'studio', big: 'studio',
    die: 'die', code: 'die', kern: 'die', warps: 'die', count: 'die', bedroom: 'room', scores: 'room', boom: 'hall', earth: 'space',
  };

  // ================================================================== overlay
  const el = {};
  const mk = (k, html, cls) => (el[k] = ov.el(html, `t ${cls}`));
  const span = (txt, cls) => `<span class="${cls}">${txt}</span>`;
  mk('plate', '', 'plate');
  mk('h1', 'CHATGPT RUNS ON', 'small');
  mk('h2', span('GAMING CHIPS', 'glow'), 'title');
  mk('w1', 'WHY A', 'small');
  mk('w2', span('GAME CHIP?', 'glow'), 'title');
  mk('px1', '8,294,400', 'mid');
  mk('px2', 'PIXELS IN ONE 4K FRAME', 'sub');
  mk('px3', `EVERY PIXEL: ${span('THE SAME LITTLE SUM', 'cool')}`, 'sub');
  const cells = (n) => Array.from({ length: n }, () => '<div class="c"></div>').join('');
  mk('cpu', `<div class="chipb"><div class="pkg cpu">${cells(8)}</div><div class="lbl hotc">CPU<span>A FEW BIG CORES</span></div></div>`, '');
  mk('gpu', `<div class="chipb"><div class="pkg gpu">${cells(576)}</div><div class="lbl glow">GPU<span>THOUSANDS OF TINY ONES</span></div></div>`, '');
  const cpuPkg = el.cpu.querySelector('.pkg'), gpuCells = [...el.gpu.querySelectorAll('.c')];
  mk('n1', `SCIENTISTS' ${span('MATHS', 'cool')}`, 'small');
  mk('deny', '<div class="deny"><i></i>GRAPHICS ONLY</div>', '');
  mk('n2', 'DISGUISED AS', 'small');
  mk('n3', span('A PICTURE', 'goldc'), 'title');
  mk('solved', '<div class="stamp">SOLVED</div>', '');
  const pad = '<svg viewBox="0 0 64 40"><path d="M14 4h36c8 0 13 8 14 20 1 10-3 15-8 15-4 0-7-4-10-8H18c-3 4-6 8-10 8-5 0-9-5-8-15C1 12 6 4 14 4z" fill="#10141B"/><rect x="12" y="17" width="12" height="4" rx="1.5" fill="#F4F7FB"/><rect x="16" y="13" width="4" height="12" rx="1.5" fill="#F4F7FB"/><circle cx="44" cy="15" r="3" fill="#FF3D8B"/><circle cx="51" cy="21" r="3" fill="#38D6FF"/></svg>';
  mk('think', `<div class="think"><span style="width:84px;display:inline-block">${pad}</span>just drawing a game…</div>`, '');
  mk('c1', '2007', 'huge');
  mk('c2', `NVIDIA RELEASES ${span('CUDA', 'glow')}`, 'small');
  mk('c3', `TALK TO THE CORES IN ${span('PLAIN CODE', 'glow')}`, 'sub');
  mk('k1', `ONE SMALL FUNCTION = A ${span('KERNEL', 'glow')}`, 'sub');
  mk('k2', `× ${span('THOUSANDS', 'glow')} OF THREADS`, 'small');
  mk('wp1', `32 THREADS = 1 ${span('WARP', 'glow')}`, 'small');
  mk('wp2', 'SAME STEP, SAME MOMENT', 'sub');
  mk('y1', '2012', 'huge');
  mk('y2', 'A STUDENT · ALEX KRIZHEVSKY', 'sub');
  mk('y3', `2 × GTX 580 ${span('GAMING CARDS', 'glow')}`, 'small');
  mk('y4', 'IN HIS BEDROOM', 'sub');
  mk('s1', 'THE BIG PHOTO-RECOGNITION CONTEST', 'sub');
  mk('crush', '<div class="stamp">CRUSHED IT</div>', '');
  mk('boom1', `THE ${span('AI BOOM', 'glow')}`, 'title');
  mk('g1', 'THE BIGGEST GAMING CARD TODAY', 'sub');
  mk('g2', span('RTX 5090', 'glow'), 'title');
  mk('cnt', '0', 'big');
  mk('cnt2', span('CUDA CORES', 'glow'), 'small');
  mk('e1', `${span('8.3 BILLION', 'goldc')} PEOPLE`, 'small');
  mk('e2', '× 1 SUM EVERY SECOND', 'sub');
  mk('e3', 'WOULD NEED', 'sub');
  mk('e4', span('3½ HOURS', 'goldc'), 'big');
  mk('e5', `TO MATCH ${span('1 SECOND', 'glow')} OF THIS`, 'small');
  mk('e6', '104.8 TRILLION SUMS A SECOND', 'annb');
  const thumb = '<svg viewBox="0 0 24 24"><path d="M2 21h4V9H2v12zm20-11c0-1.1-.9-2-2-2h-6.3l1-4.6v-.3c0-.4-.2-.8-.4-1.1L13.2 1 6.6 7.6C6.2 7.9 6 8.4 6 9v10c0 1.1.9 2 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7.1c.1-.2.2-.5.2-.7v-2z" fill="#07130A"/></svg>';
  const bubble = '<svg viewBox="0 0 24 24"><path d="M21 6h-2v9H6v2c0 .6.4 1 1 1h11l4 4V7c0-.6-.4-1-1-1zm-4 6V3c0-.6-.4-1-1-1H3c-.6 0-1 .4-1 1v14l4-4h10c.6 0 1-.4 1-1z" fill="#04121A"/></svg>';
  const arrow = '<svg viewBox="0 0 24 24"><path d="M14 5v4C7 10 4 15 3 20c2.5-3.5 6-5.1 11-5.1V19l7-7-7-7z" fill="#1A0410"/></svg>';
  mk('like', `<div class="cta like"><div class="ic">${thumb}</div>HIT LIKE</div>`, '');
  mk('cmt', `<div class="cta cmt"><div class="ic">${bubble}</div>WHICH GPU DO YOU HAVE?</div>`, '');
  mk('shr', `<div class="cta shr"><div class="ic">${arrow}</div>SEND TO A FRIEND</div>`, '');
  const place = (e, x, y, o, s = 1) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (s !== 1) e.style.transform += ` scale(${s})`; };
  const fadeWin = (t, a, b, f = 0.18) => Math.min(ramp(t, a - f, a, ease.out), 1 - ramp(t, b - f, b, ease.in));
  const pop = (t, a) => (t < a - 0.15 ? 0.85 : 1 + 0.16 * Math.exp(-Math.max(0, t - a) * 9) * (t >= a ? 1 : 0) - 0.15 * (1 - ramp(t, a - 0.15, a, ease.out)));
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  let lastPx = '', lastCnt = '', lastGpu = -1;

  function overlay(t, name) {
    const hookOn = Math.max(1 - ramp(t, A.trick - 0.1, A.trick + 0.15), ramp(t, D - 0.5, D - 0.05));
    place(el.h1, 540, 330, hookOn);
    place(el.h2, 540, 450, hookOn, t < 3 ? 1 + 0.12 * Math.exp(-Math.max(0, t - A.video) * 7) * (t > A.video ? 1 : 0) : 1);
    // why a game chip?
    const wEnd = endOf('whyq');
    place(el.w1, 540, 330, fadeWin(t, A.whyq - 0.05, wEnd), pop(t, A.whyq));
    place(el.w2, 540, 450, fadeWin(t, A.gamechip - 0.05, wEnd), pop(t, A.gamechip));
    // pixels
    const pk = ramp(t, A.millions - 0.1, A.pixels + 0.3, ease.out);
    const s1 = fmt(8294400 * pk); if (s1 !== lastPx) { el.px1.textContent = s1; lastPx = s1; }
    place(el.px1, 540, 330, fadeWin(t, A.millions - 0.05, endOf('pixels')), pop(t, A.millions));
    place(el.px2, 540, 425, fadeWin(t, A.pixels - 0.1, endOf('pixels')));
    place(el.px3, 540, 500, fadeWin(t, A.same - 0.05, endOf('pixels')), pop(t, A.same));
    // race badges
    const rEnd = endOf('race');
    place(el.cpu, 540, 360, fadeWin(t, A.few - 0.1, rEnd), pop(t, A.few));
    place(el.gpu, 540, 1130, fadeWin(t, A.thousands - 0.1, rEnd), pop(t, A.thousands));
    cpuPkg.classList.toggle('lit', t > A.few);
    const nOn = Math.round(ramp(t, A.tiny - 0.1, A.once + 0.1) * 576);
    if (nOn !== lastGpu) { gpuCells.forEach((c, i) => c.classList.toggle('on', ((i * 7919) % 576) < nOn)); lastGpu = nOn; }
    // the hack
    place(el.n1, 540, 300, fadeWin(t, A.wanted - 0.1, A.disguising - 0.1));
    place(el.deny, 540, 690, fadeWin(t, A.badly - 0.1, A.disguising - 0.12), pop(t, A.badly));
    place(el.n2, 540, 760, fadeWin(t, A.disguising + 0.08, A.chip2 - 0.2));
    place(el.n3, 540, 870, fadeWin(t, A.pictures - 0.1, A.chip2 - 0.2), pop(t, A.pictures));
    place(el.solved, 540, 420, fadeWin(t, A.solved - 0.05, A.thinking - 0.2), pop(t, A.solved));
    place(el.think, 600, 430, fadeWin(t, A.thinking + 0.1, endOf('solve') + 0.05), pop(t, A.thinking));
    // CUDA
    place(el.c1, 540, 420, fadeWin(t, A.y2007 - 0.1, A.nvidia - 0.35), pop(t, A.y2007));
    place(el.c2, 540, 330, fadeWin(t, A.nvidia - 0.05, A.programmers + 0.2), pop(t, A.nvidia));
    place(el.c3, 540, 330, fadeWin(t, A.talk - 0.1, endOf('code')), pop(t, A.plain));
    place(el.k1, 540, 330, fadeWin(t, A.kern - 0.1, A.runs2 + 0.6), pop(t, A.kern));
    place(el.k2, 540, 330, fadeWin(t, A.thousands2 - 0.1, endOf('kern')), pop(t, A.thousands2));
    place(el.wp1, 540, 330, fadeWin(t, A.t32 - 0.1, endOf('warps')), pop(t, A.t32));
    place(el.wp2, 540, 420, fadeWin(t, A.march - 0.1, endOf('warps')), pop(t, A.step));
    // 2012
    place(el.y1, 540, 420, fadeWin(t, A.y2012 - 0.1, A.student - 0.4), pop(t, A.y2012));
    place(el.y2, 540, 330, fadeWin(t, A.student - 0.1, A.twocards - 0.4));
    place(el.y3, 540, 330, fadeWin(t, A.twocards - 0.1, A.bedroom - 0.4), pop(t, A.twocards));
    place(el.y4, 540, 330, fadeWin(t, A.bedroom - 0.1, endOf('bedroom') - 0.12), pop(t, A.bedroom));
    place(el.s1, 540, 300, fadeWin(t, startOf('scores') + 0.15, endOf('scores')));
    place(el.crush, 540, 1590, fadeWin(t, A.crushed - 0.05, endOf('scores')), pop(t, A.crushed));
    place(el.boom1, 540, 420, fadeWin(t, A.boom - 0.1, endOf('boom')), pop(t, A.boom));
    // today
    place(el.g1, 540, 300, fadeWin(t, A.biggest - 0.1, endOf('big')));
    place(el.g2, 540, 410, fadeWin(t, A.gcard - 0.1, endOf('big')), pop(t, A.gcard));
    const ck = ramp(t, A.n21760 - 0.15, A.n21760_e - 0.3, ease.inOut);
    const s2 = fmt(21760 * ck); if (s2 !== lastCnt) { el.cnt.textContent = s2; lastCnt = s2; }
    place(el.cnt, 540, 360, fadeWin(t, startOf('count') + 0.3, endOf('count')));
    place(el.cnt2, 540, 505, fadeWin(t, startOf('count') + 0.3, endOf('count')));
    const eEnd = endOf('earth') - 0.2;   // clear before the outro's first pill fades in
    place(el.e1, 540, 300, fadeWin(t, A.everyone - 0.1, A.need - 0.35), pop(t, A.everyone));
    place(el.e2, 540, 390, fadeWin(t, A.onesum - 0.1, A.need - 0.35), pop(t, A.onesum));
    place(el.e3, 540, 290, fadeWin(t, A.need - 0.05, eEnd));
    place(el.e4, 540, 410, fadeWin(t, A.three - 0.1, eEnd), pop(t, A.three));
    place(el.e5, 540, 550, fadeWin(t, A.match - 0.1, eEnd), pop(t, A.match));
    place(el.e6, 540, 1570, fadeWin(t, A.onesec + 0.2, eEnd));
    // the outro: like, comment, share
    const oEnd = D - 0.75;
    place(el.like, 540, 330, fadeWin(t, A.like - 0.1, oEnd, 0.3), pop(t, A.like));
    place(el.cmt, 540, 500, fadeWin(t, A.comment - 0.1, oEnd, 0.3), pop(t, A.comment));
    place(el.shr, 540, 670, fadeWin(t, A.send - 0.1, oEnd, 0.3), pop(t, A.send));
    // a soft dark plate behind top text in the busy shots
    const plateOn = { pixels: 0.8, numbers: 0.6, solve: 0.6, code: 0.7, kern: 0.7, warps: 0.8, bedroom: 0.7, scores: 0.7, boom: 0.6, big: 0.6, count: 0.9, earth: 0.3, outro: 0.85 }[name] ?? 0;
    const plateK = name === 'outro' ? plateOn * fadeWin(t, A.like - 0.1, oEnd, 0.3) : plateOn;
    ov.place(el.plate, 0, 0, { anchor: 'tl', opacity: plateK });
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
        hl = t < A.runs2 - 0.1 ? { lines: [0, 7], k: kk } : { lines: [10, 10], k: ramp(t, A.runs2 - 0.1, A.runs2 + 0.15) };
      } else if (t > A.plain - 0.1) hl = { lines: [0, 7], k: 0.5 * ramp(t, A.plain - 0.1, A.plain + 0.2) };
      code.draw(typed, hl, 'kernel.cu');
      // the panel unfolds when CUDA is released
      const sk = name === 'code' ? ramp(t, A.released - 0.2, A.released + 0.35, ease.out) : 1;
      const over = name === 'code' ? 0.06 * Math.sin(clamp01((t - A.released - 0.15) / 0.5) * Math.PI) : 0;
      code.group.scale.set(Math.max(0.001, sk + over), Math.max(0.001, sk * sk + over), 1);
      U.uBase.value = 0.01 + (name === 'code' ? 0.07 : 0.0) * ramp(t, A.talk - 0.1, A.talk + 0.5) * (1 - 0.85 * ramp(t, A.plain, A.plain_e + 0.2));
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
    }
    if (name === 'count') {
      U.uCount.value = ramp(t, A.n21760 - 0.15, A.n21760_e - 0.3, ease.inOut);
      U.uBase.value = 0.008;
    }
    if (Q.has('base')) U.uBase.value = Number(Q.get('base'));
  }

  // ================================================================== the hack, per frame (studio)
  function hackState(t, name) {
    const on = name === 'numbers' || name === 'solve';
    digits.mesh.visible = shield.mesh.visible = picG.visible = on;
    solveGlow.intensity = 0;
    if (!on) return;
    const t0 = A.wanted - 0.65;
    digits.U.uT.value = t - t0;
    shield.U.uT.value = t - t0;
    digits.U.uGather.value = ramp(t, A.disguising - 0.1, A.maths + 0.35, ease.linear);
    digits.U.uSolid.value = ramp(t, A.maths, A.pictures - 0.1);
    // the picture flies into the card
    const fly = ramp(t, A.chip2 - 0.4, A.solved + 0.02, ease.in);
    const ppos = PIC_POS.clone().lerp(V3(0, 2.55, 0.5), fly);
    const psc = lerp(1, 0.08, fly);
    digits.U.uPicPos.value.copy(ppos); digits.U.uPicScale.value = psc;
    digits.U.uAlpha.value = 1 - ramp(t, A.solved - 0.05, A.solved + 0.1);
    picG.position.copy(ppos);
    const fk = ramp(t, A.pictures - 0.4, A.pictures - 0.05, ease.out);
    const fo = 0.08 * Math.sin(clamp01((t - A.pictures + 0.05) / 0.4) * Math.PI);
    picG.scale.setScalar(Math.max(0.001, psc * (fk + fo)));
    picG.visible = fk > 0.001 && t < A.solved + 0.1;
    // the disguise drops onto the picture with a bounce
    const dk = clamp01((t - A.pictures + 0.05) / 0.45);
    const bounce = dk < 0.55 ? 1 - (dk / 0.55) ** 2 : 0.18 * Math.sin((dk - 0.55) / 0.45 * Math.PI) * (1 - dk);
    disguise.position.set(0, 0.1 + 1.6 * Math.max(0, bounce), 0.16);
    disguise.visible = t > A.pictures - 0.06;
    disguise.rotation.z = 0.12 * Math.sin(dk * 9) * (1 - dk);
    // the force field: red while it blocks, lime as it lets the picture in
    const shA = ramp(t, A.wanted - 0.2, A.power, ease.out) * (1 - 0.6 * ramp(t, A.disguising, A.maths)) + 0.9 * Math.exp(-Math.abs(t - A.chip2) * 4) - 0.9 * ramp(t, A.solved, A.solved + 0.4);
    shield.U.uA.value = 0.5 * Math.max(0, shA);
    shield.U.uColor.value.set(t > A.chip2 - 0.45 ? P.accent : P.hot);
    solveGlow.intensity = 40 * Math.exp(-Math.max(0, t - A.solved) * 3) * (t > A.solved - 0.05 ? 1 : 0);
  }

  // ================================================================== update
  function update(t, opt = {}) {
    const frameT = opt.frameT ?? t;
    const [name] = shotAt(frameT);
    const set = setOf[name] || 'studio';
    for (const [k, g] of Object.entries(SETS)) g.visible = set === k;
    // the card
    const a = fanAngle(t);
    card.spin(a); for (const r of mRotors) r.rotation.z = a * r.userData.dir;
    const flash = name === 'solve' ? Math.exp(-Math.max(0, t - A.solved) * 3) * (t > A.solved - 0.05 ? 1 : 0) : 0;
    card.setRGB(t * (2 * Math.PI * 10 / D) / 0.9, 1 + 1.5 * flash, flash > 0.05 ? P.accent : null);   // colour cycle: 10 whole cycles a film
    cardRig.rotation.set(0.05 * Math.sin(2 * Math.PI * 3 * t / D), 0.42 + 0.06 * Math.sin(2 * Math.PI * 4 * t / D), -0.1);
    cardRig.position.y = CARD_POS.y + 0.03 * Math.sin(t * 2 * Math.PI * 3 / D * 10);
    mCardRig.position.copy(cardRig.position); mCardRig.rotation.copy(cardRig.rotation);
    // the wall
    wall.U.uTime.value = t; wall.U.uRoad.value = roadAt(t);
    wall.U.uSplit.value = name === 'race' ? 1 : 0;
    wall.U.uCPU.value = name === 'race' ? 0.62 * ramp(t, startOf('race') + 0.1, endOf('race'), ease.linear) : 0;
    wall.U.uGPU.value = name === 'race' ? ramp(t, A.tiny - 0.1, A.once + 0.1, ease.inOut) : 0;
    wall.U.uGame.value = name === 'numbers' || name === 'solve' ? 0.55 : 1;
    wall.U.uFlashR.value = name === 'pixels' ? Math.max(0, (t - A.same + 0.1) * 1.4) * (t < A.calc_e + 0.6 ? 1 : 0) : 0;
    wall.U.uFlashPos.value.set(0.5, 0.3);
    wall.U.uFlash.value = name === 'pixels' ? 0.35 * Math.exp(-Math.abs(t - A.calc) * 5) : 0;
    hackState(t, name);
    // inside the chip
    const inDie = set === 'die';
    scene.fog = inDie ? dieFog : set === 'hall' ? hallFog : null;
    if (inDie) dieState(t, name);
    // the bedroom
    if (set === 'room') {
      room.setT(t);
      if (name === 'bedroom') room.screen.draw(t, 'train', clamp01((t - startOf('bedroom')) / 6));
      else room.screen.draw(t, 'score', ramp(t, A.crushed - 0.25, A.rival + 0.2, ease.out), ramp(t, A.photos - 0.3, A.photos + 0.5, ease.linear));
    }
    // the hall
    if (set === 'hall') { hall.U.uT.value = t; hall.U.uFront.value = lerp(-0.5, 20, ramp(t, A.kicking - 0.15, A.boom + 0.6, ease.in)); }
    // space
    if (set === 'space') {
      earth.U.uT.value = t;
      earth.spin.rotation.y = -1.9 + 0.035 * (t - startOf('earth'));
      earth.U.uSum.value = ramp(t, A.onesum - 0.2, A.asecond + 0.2) * (1 - ramp(t, A.need, A.three));
      earth.stars.material.uniforms.uScale.value = SS;
      const ck = ramp(t, A.match - 0.35, A.onesec + 0.25, ease.out);
      sCardRig.visible = ck > 0.001;
      sCardRig.position.set(lerp(1.6, 0.0, ck), lerp(5.4, 3.85, ck), lerp(9.6, 7.8, ck));
      sCardRig.rotation.set(0.15, lerp(1.6, 0.45, ck) + 0.12 * (t - A.match), lerp(0.6, -0.08, ck));
      sCardRig.scale.setScalar(0.3);
      sKey.position.copy(sCardRig.position).add(V3(0.9, 0.8, 1.4));
      for (const r of sRotors) r.rotation.z = a * r.userData.dir;
    }
    // camera
    const c = cameraFor(name, t);
    camera.position.copy(c.pos); camera.lookAt(c.tgt);
    if (camera.fov !== c.fov) { camera.fov = c.fov; camera.updateProjectionMatrix(); }
    scene.updateMatrixWorld(true);
    if (!opt.sub && !Q.has('cover')) overlay(frameT, name);   // the cover draws its own title
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.__die = die;
  window.dbg = { word: cudaWord, camera, cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; } };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.03, vignette: 0.32, exposure: 1.0, bloom: 0.22, bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) { return Math.max(1, Number(Q.get('blur') ?? 3)); },
    look(t) { return {}; },
  };
}

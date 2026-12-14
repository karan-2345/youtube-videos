// scenes/3d/Flytrap.js -- "The plant that can count": one macro world (1 unit = 1 cm), cut on the words.
//   hook     a green bottle fly stands on an open trap in the morning sun; its foot bends a trigger hair: "1"; it
//            crosses to the other lobe and touches another: "2"; the trap slams shut.
//   slowmo   the snap again at 1/20 speed with a stopwatch; SNAP 0.1 s against BLINK 0.3 s.
//   section  the trap cut open: the lobes are held bent outward like a spring, then flip inward.
//   energy   the whole plant; a battery loses a bar.   rain / forget: a raindrop hits one hair: "1", nothing happens,
//            the 30 s ring runs out: "0".   inside: the fly kicks inside the closed trap: 3, 4, 5; the trap seals.
//   juice    the cutaway fills with digestive juice.   nobrain / pulse: the electric wave spreads over the leaf.
//   lab      1873: a potted flytrap wired to a galvanometer; a fly walks inside and the needle jumps.
//   week     a week in time-lapse; the trap opens on the empty shell.
//   poke     a fingertip touches two hairs: 1, 2, the trap snaps on nothing.
//   cta      comment / share prompts while the camera returns to the hook's trap, the shell blows away and a new fly
//            lands: the last frame flows into frame 0.
// Everything is a pure function of t; the fly, the hero trap and the camera are continuous across the loop (tau).
import * as THREE from 'three';
import { track, ramp, ease, clamp01 } from '/scenes/web/runtime.js';
import { mulberry, DEG, clamp, sstep, mix, n1 } from '/scenes/3d/lib/common.js';
import { buildBog } from '/scenes/3d/lib/bog.js';
import { buildLeaf, STATES, snapState, lerpState, TRAP, halfW, lobeFrame, lobePoint } from '/scenes/3d/lib/trap.js';
import { buildFly, makeWalker } from '/scenes/3d/lib/fly.js';
import { buildLab, buildFinger, buildJuice } from '/scenes/3d/lib/props.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / HH, 0.05, 3000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.localClippingEnabled = true;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s[0]; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);
  const kv = (t, keys) => track(t, keys, { fn: ease.inOut });

  // ================================================================== the bog
  const bog = buildBog();
  scene.add(bog.group);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envBog = (() => { const s = new THREE.Scene(); s.add(new THREE.Mesh(bog.sky.geometry, bog.sky.material)); return pmrem.fromScene(s, 0, 0.1, 2000).texture; })();
  scene.environment = envBog;
  scene.environmentIntensity = 0.7;

  // the plant: leaf 0 is the hero (pointing at +z), leaf 1 is poked at the end, leaf 2 catches the raindrop
  const plant = new THREE.Group(); scene.add(plant);
  const LEAF = [
    { az: 90, length: 5.0, pitch: 14, seed: 1, red: 1 },
    { az: 28, length: 4.6, pitch: 16, seed: 2, red: 0.95, scale: 0.92 },
    { az: 152, length: 4.8, pitch: 16, seed: 3, red: 1, scale: 0.95 },
    { az: 215, length: 4.2, pitch: 25, seed: 4, red: 0.8, scale: 0.8 },
    { az: 275, length: 5.2, pitch: 20, seed: 5, red: 1 },
    { az: 330, length: 3.6, pitch: 28, seed: 6, red: 0.6, scale: 0.7 },
  ];
  const leaves = LEAF.map((L) => {
    const lf = buildLeaf({ seed: L.seed, length: L.length, pitch: L.pitch, red: L.red, scale: L.scale ?? 1 });
    lf.group.rotation.y = -L.az * DEG; plant.add(lf.group); return lf;
  });
  const hero = leaves[0], trapB = leaves[1], trapC = leaves[2];
  leaves[5].trap.U.uAge.value = 0.8;
  bog.sun.shadow.normalBias = 0.06; bog.sun.shadow.bias = -0.0012;                  // an old, spent trap going black
  scene.updateMatrixWorld(true);

  const surfOf = (trap) => (x, y) => {
    const sg = y >= 0 ? 1 : -1, u = clamp(x / (TRAP.L / 2), -0.97, 0.97);
    const v = clamp(Math.abs(y) / halfW(u, TRAP.W), 0, 0.985);
    const P = new THREE.Vector3(), N = new THREE.Vector3();
    lobeFrame(trap.st, sg, u, v, P, N);
    P.addScaledVector(N, TRAP.TH * 0.45);
    return { P, N };
  };
  // walker coordinates of a hair: x along the midrib, y across (signed by the lobe)
  const hairXY = (lf, id) => { const f = lf.trap.hairInfo(id).flat; return [f.x, f.y * f.z]; };

  // ================================================================== the fly
  const fly = buildFly({ seed: 3 });
  hero.trap.group.add(fly.group);
  const walk = makeWalker(fly, surfOf(hero.trap));

  // ================================================================== the lab (1873), 10 m below the bog
  const lab = buildLab();
  lab.group.position.set(0, -1000, 0);
  scene.add(lab.group);
  lab.group.visible = false;
  const envLab = (() => {
    const s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; void main(){
        vec3 c = mix(vec3(0.05, 0.03, 0.02), vec3(0.32, 0.20, 0.11), smoothstep(-0.3, 0.6, d.y));
        c += vec3(2.2, 1.3, 0.6) * pow(max(dot(d, normalize(vec3(-0.6, 0.4, -0.5))), 0.), 30.);
        c += vec3(0.4, 0.45, 0.55) * pow(max(dot(d, normalize(vec3(0.8, 0.5, 0.3))), 0.), 4.) * 0.6;
        gl_FragColor = vec4(c, 1.); }` })));
    return pmrem.fromScene(s, 0, 0.1, 500).texture;
  })();
  const labFly = buildFly({ seed: 8 });
  lab.hero.trap.group.add(labFly.group);
  const labWalk = makeWalker(labFly, surfOf(lab.hero.trap));
  const labWin = new THREE.DirectionalLight(new THREE.Color('#bcd0ff'), 0.9);
  labWin.position.set(40, -960, 30); labWin.target.position.set(0, -1000, 0);
  scene.add(labWin, labWin.target); labWin.visible = false;

  // ================================================================== the fingertip, the juice, the raindrop, the cut
  const finger = buildFinger(); scene.add(finger.group); finger.group.visible = false;
  const juice = buildJuice(); hero.trap.group.add(juice.mesh); juice.mesh.visible = false;
  const dropMat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunC: { value: new THREE.Color(6, 5, 3.6) }, uSky: { value: new THREE.Color(0.55, 0.62, 0.72) },
      uGround: { value: new THREE.Color(0.05, 0.07, 0.02) }, uTint: { value: new THREE.Color(0.25, 0.04, 0.03) } },
    vertexShader: `varying vec3 vN, vW;
      void main(){ vec4 p = vec4(position, 1.); vec3 n = normal;
        #ifdef USE_INSTANCING
        p = instanceMatrix * p; n = mat3(instanceMatrix) * n;
        #endif
        vec4 w = modelMatrix * p; vW = w.xyz; vN = normalize(mat3(modelMatrix) * n);
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uSun, uSunC, uSky, uGround, uTint; varying vec3 vN, vW;
      void main(){
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        float c = clamp(dot(N, V), 0., 1.), F = 0.02 + 0.98 * pow(1. - c, 5.);
        vec3 R = reflect(-V, N);
        vec3 env = mix(uGround, uSky, smoothstep(-0.15, 0.35, R.y));
        float glint = pow(max(dot(R, uSun), 0.), 600.) * 30. + pow(max(dot(R, uSun), 0.), 40.) * 0.6;
        // refraction: the drop shows the red leaf below, upside down, darker at the rim; a caustic opposite the sun
        float caus = pow(max(dot(N, -uSun), 0.), 4.);
        vec3 col = env * F + uSunC * glint + uTint * (1. - F) * 0.5 * c + uSunC * caus * 0.05;
        float a = clamp(0.30 * (1. - c) + 0.10 + F * 0.6 + glint, 0., 1.);
        gl_FragColor = vec4(col, a); }`,
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const drop = new THREE.Mesh(new THREE.SphereGeometry(0.17, 32, 20), dropMat); scene.add(drop); drop.visible = false;
  const splash = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), dropMat, 16); splash.frustumCulled = false; scene.add(splash); splash.visible = false;
  const splashDir = Array.from({ length: 16 }, (_, i) => { const r = mulberry(40 + i); const a = i / 16 * Math.PI * 2 + r() * 0.3; return [Math.cos(a), 0.6 + r() * 0.9, Math.sin(a), 0.6 + r() * 0.7]; });
  const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), dropMat, 26); beads.frustumCulled = false; scene.add(beads); beads.visible = false;
  const beadSeed = (() => { const r = mulberry(77); return Array.from({ length: 26 }, () => [r() < 0.5 ? 1 : -1, -0.8 + 1.6 * r(), 0.2 + 0.72 * r(), 0.05 + 0.08 * r() * r(), r() * 2.5]); })();
  // the section profile: a glowing line along the cut of both lobes
  const profMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.6, 3.2, 4.5), transparent: true, depthTest: false });
  const prof = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), profMat); m.renderOrder = 10; hero.trap.group.add(m); return m; });
  const cutPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
  const levelPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const cutMats = [...hero.trap.mats];

  // ================================================================== event times
  const T1 = 0.70;                          // first touch (hair 1, lobe +)
  const T2 = A.two0 + 0.02;                 // second touch (hair 4, lobe -)
  const TS = A.slams - 0.03;                // the snap
  const K3 = A.kicking + 0.06, K4 = A.counting2 + 0.06, K5 = A.at5 + 0.02;
  const SEAL0 = K5 + 0.15, SEAL1 = K5 + 1.6;
  const HIT = A.hits;                       // the raindrop
  const FORGET = A.forgets;
  const P1 = A.poked + 0.06, P2 = A.watch + 0.08, PSNAP = A.snapw - 0.02;
  const LT = A.needle - 0.12, JUMP = A.jump - 0.06;  // lab touch, needle jump
  const WHIP = LT + 0.12;                    // whip pan from the fly to the galvanometer
  const OPEN0 = A.opens - 0.25, OPEN1 = A.opens + 1.6;
  const LAND = -0.45, FLY0 = -1.75;         // tau of the landing and of the flight's start
  const BLOW0 = 61.9, BLOW1 = 62.9;         // the empty shell blows away
  const SLOW = 7.9;                          // the slow-motion replay's snap starts at this frame time (x20)

  // hair bends (a static schedule; each trap's own clock decides what shows)
  hero.trap.touch(1, T1, { pulse: false, amp: 0.5 });
  hero.trap.touch(4, T2, { pulse: false, amp: 0.5 });
  [[0, K3], [2, K4], [5, K5]].forEach(([id, tt]) => hero.trap.touch(id, tt, { pulse: false, amp: 0.25 }));
  trapC.trap.touch(1, HIT, { pulse: false, amp: 0.55, lead: 0.03 });
  trapB.trap.touch(1, P1, { pulse: false, amp: 0.5, lead: 0.2 });
  trapB.trap.touch(2, P2, { pulse: false, amp: 0.5, lead: 0.2 });
  lab.hero.trap.touch(1, LT, { pulse: false, amp: 0.5 });
  const pf = (lf, id, t0) => { const f = lf.trap.hairInfo(id).flat; return { f, t0 }; };
  const pulsesOf = new Map([
    [hero.trap, [[1, T1], [4, T2], [0, K3], [2, K4], [5, K5]].map(([id, t0]) => pf(hero, id, t0))],
    [trapC.trap, [pf(trapC, 1, HIT)]],
    [trapB.trap, [pf(trapB, 1, P1), pf(trapB, 2, P2)]],
    [lab.hero.trap, [pf(lab.hero, 1, LT)]],
  ]);
  function setPulses(trap, tc) {
    const ev = (pulsesOf.get(trap) || []).filter((e) => e.t0 <= tc + 1e-6).slice(-4);
    const arr = trap.U.uPulse.value;
    for (let i = 0; i < 4; i++) { const e = ev[i]; if (e) arr[i].set(e.f.x, e.f.y, e.t0, e.f.z); else arr[i].set(0, 0, -99, 1); }
  }

  // ================================================================== the fly's walk on the hero trap (hook)
  const hA = hairXY(hero, 1), hB = hairXY(hero, 4);
  const HD_A = -1.30, HD_B = -1.10;
  const PA = [hA[0] - 0.40, hA[1] + 0.47], PB = [hB[0] - 0.03, hB[1] + 0.66];
  const W0 = T1 + 0.35, W1 = T2 - 0.25;
  function hookPath(tt) {
    let x, y, h, speed = 0;
    if (tt <= W0) { x = PA[0] + 0.02 * Math.sin(tt * 2.1); y = PA[1] + 0.015 * Math.sin(tt * 1.7 + 1); h = HD_A + 0.04 * Math.sin(tt * 1.3); }
    else if (tt >= W1) { x = PB[0]; y = PB[1]; h = HD_B; }
    else {
      const u = (tt - W0) / (W1 - W0), e = u * u * (3 - 2 * u);
      x = mix(PA[0], PB[0], e) + 0.16 * Math.sin(e * Math.PI);           // a gentle S across the midrib
      y = mix(PA[1], PB[1], e);
      h = mix(HD_A, HD_B, e) + 0.3 * Math.sin(e * Math.PI) * Math.cos(e * Math.PI);
      speed = 0.4;
    }
    return { x, y, heading: h, speed };
  }
  // a front leg reaches over and taps a hair (leg index: 0 = R1, 3 = L1)
  function tapLeg(tt, trap, feet, legIdx, hairId, t0) {
    const a = sstep(t0 - 0.30, t0 - 0.02, tt) * (1 - sstep(t0 + 0.10, t0 + 0.36, tt));
    if (a <= 0) return;
    const hi = trap.hairInfo(hairId);
    feet[legIdx].lerp(hi.base.clone().addScaledVector(hi.normal, 0.2), a);
  }
  const hookTaps = (tt) => (feet) => { tapLeg(tt, hero.trap, feet, 0, 1, T1); tapLeg(tt, hero.trap, feet, 3, 4, T2); };

  // the fly trapped inside: centred in the cavity, struggling (feet and wings kept inside the lobes)
  const FLY_IN = V3(0.05, 0.46, 0.0);
  function trappedPose(t, amp) {
    const r = n1(t * 3.1, 2) * 0.25 * amp, p = n1(t * 2.3, 5) * 0.2 * amp, yaw = n1(t * 1.7, 9) * 0.18 * amp;
    return { P: FLY_IN.clone().add(V3(n1(t * 2, 11) * 0.05 * amp, n1(t * 2.6, 13) * 0.04 * amp, 0)),
      F: V3(Math.cos(yaw), p * 0.5, Math.sin(yaw)).normalize(), Up: V3(0, 1, r).normalize() };
  }
  function trappedFeet(t, amp) {
    return fly.airFeet(t, 'kick', 0.4 + 0.8 * amp).map((f) => { f.z = clamp(f.z, -0.22, 0.22); f.y = Math.max(f.y, 0.12); return f; });
  }
  function flyTrapped(t, amp) {
    const q = trappedPose(t, amp);
    fly.setBody(q.P, q.F, q.Up);
    fly.setLegs(trappedFeet(t, amp));
    fly.setWings(t, 'rest', 0.06 + 0.05 * amp * Math.sin(t * 230));
  }
  // the empty shell lying in the reopened trap (blow: 0 -> 1 lifts it away on the wind)
  const SHELL_P = V3(-0.10, 0.27, 0.03);
  function flyShell(t, blow = 0) {
    const b2 = blow * blow;
    const P = SHELL_P.clone().add(V3(-blow * 3.5, b2 * 4.0 + blow * 0.6, blow * 1.2));
    const F = V3(Math.cos(0.5 + blow * 6), 0.15 + blow * 1.5, Math.sin(0.5 + blow * 6)).normalize();
    const Up = V3(0.85 + blow * 2, 0.5, 0.2 - blow * 3).normalize();
    fly.setBody(P, F, Up);
    const C = P.clone();
    fly.setLegs(fly.airFeet(t, 'dangle').map((f) => f.lerp(C, 0.42)));
    fly.setWings(t, 'rest', 0.35 + 0.3 * blow);
    fly.setHead(0.2, 0.3, 0);
  }
  // flight into the hook: from tau FLY0 to LAND; the landing pose is the walker's pose at LAND
  function flyFlight(tt) {
    const land = walk(LAND, hookPath);
    const Pl = land.P.clone(), Fl = land.F.clone(), Ul = land.up.clone(), feetL = land.feet.map((f) => f.clone());
    const u = clamp01((tt - FLY0) / (LAND - FLY0));
    const e = 1 - Math.pow(1 - u, 2.4);
    const start = Pl.clone().add(V3(-4.0, 3.4, -1.2));
    const P = start.clone().lerp(Pl, e);
    P.y += Math.sin(u * Math.PI) * 0.6 * (1 - u);
    P.x += n1(tt * 6, 4) * 0.10 * (1 - u); P.z += n1(tt * 5, 6) * 0.10 * (1 - u);
    const dir = Pl.clone().sub(start); dir.y = 0; dir.normalize();
    const k = sstep(0.55, 1, u);
    const F = dir.lerp(Fl, k).normalize();
    const Up = V3(0, 1, 0).lerp(Ul, sstep(0.5, 1, u)).normalize();
    fly.setBody(P, F, Up);
    const air = fly.airFeet(tt, 'dangle');
    fly.setLegs(air.map((f, i) => f.lerp(feetL[i], sstep(0.82, 1, u))));
    if (u < 0.97) fly.setWings(tt, 'flap'); else fly.setWings(tt, 'rest', 0.6 * (1 - sstep(0.97, 1, u)));
    fly.setHead(0, 0, 0);
  }

  // ================================================================== overlays
  const O = {};
  {
    const R = 158;
    O.counter = ov.el(`<svg width="360" height="360"><circle cx="180" cy="180" r="${R}" fill="rgba(4,8,10,0.35)" stroke="rgba(255,255,255,0.16)" stroke-width="12"/>
      <circle class="arc" cx="180" cy="180" r="${R}" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round" transform="rotate(-90 180 180)"
        style="filter:drop-shadow(0 0 10px currentColor)"/></svg><div class="num">0</div><div class="lab">touches</div>`, 'counter');
    O.cArc = O.counter.querySelector('.arc'); O.cNum = O.counter.querySelector('.num'); O.cLab = O.counter.querySelector('.lab');
    O.circ = 2 * Math.PI * R;
    O.cArc.setAttribute('stroke-dasharray', `${O.circ}`);
    O.slow = ov.el('SLOW MOTION ×20', 'tag gold');
    O.watch = ov.el('0.000<small>s</small>', 'watch');
    O.bars = ov.el(`<div class="bar"><div class="bl">SNAP</div><div class="track"><div class="fill" style="background:#ff5a3c"></div></div><div class="bv">0.1 s</div></div>
      <div class="bar"><div class="bl">BLINK</div><div class="track"><div class="fill" style="background:#8ff2ff"></div></div><div class="bv">0.3 s</div></div>`, 'bars');
    O.barF = [...O.bars.querySelectorAll('.fill')];
    O.bent = ov.el('BENT OUTWARD', 'tag cyan');
    O.flip = ov.el('FLIPS INWARD', 'tag red');
    O.batt = ov.el(`<div style="display:flex;align-items:center;gap:30px"><svg width="210" height="100" viewBox="0 0 210 100">
      <rect x="5" y="8" width="180" height="84" rx="16" fill="rgba(0,0,0,0.5)" stroke="#fff" stroke-width="8"/>
      <rect x="188" y="34" width="16" height="32" rx="5" fill="#fff"/>
      ${[0, 1, 2, 3].map((i) => `<rect class="cell" x="${20 + i * 41}" y="22" width="33" height="56" rx="6" fill="#7dffb0"/>`).join('')}</svg>
      <div class="tag" style="padding:10px 24px;line-height:1.1">EVERY SNAP<br>COSTS ENERGY</div></div>`, '');
    O.battCells = [...O.batt.querySelectorAll('.cell')];
    O.timer = ov.el('0:00', 'watch');
    O.nothing = ov.el('NOTHING HAPPENS', 'tag');
    O.brain = ov.el(`<div style="display:flex;align-items:center;gap:26px"><svg width="140" height="120" viewBox="0 0 130 110" style="filter:drop-shadow(0 4px 10px rgba(0,0,0,.7))">
      <path d="M40 20c-14 0-24 10-24 22-10 4-14 14-10 24 4 10 14 14 24 12 4 10 14 16 26 14 10 8 26 6 32-4 12 0 22-10 20-22 8-8 6-22-4-28 0-14-14-22-26-18-6-10-24-12-38 0z" fill="rgba(255,178,192,0.18)" stroke="#ffb2c0" stroke-width="6"/>
      <path d="M62 18v74M40 40c8 6 14 4 22 0M68 56c10-6 18-4 26 4M30 66c10 0 18-6 22-12" fill="none" stroke="#ffb2c0" stroke-width="5" stroke-linecap="round"/>
      <line x1="12" y1="100" x2="118" y2="8" stroke="#ff4a3a" stroke-width="12" stroke-linecap="round"/></svg>
      <div class="tag red">NO BRAIN</div></div>`, '');
    O.elec = ov.el('ELECTRIC PULSE', 'tag cyan');
    O.spike = ov.el(`<svg width="760" height="230" viewBox="0 0 760 230"><polyline class="sp" fill="none" stroke="#8ff2ff" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"
      points="0,180 220,180 250,178 268,168 290,34 314,24 338,130 366,200 420,190 480,182 760,180" style="filter:drop-shadow(0 0 12px #3cd8ff)"/></svg>`, '');
    O.spikeLine = O.spike.querySelector('.sp'); O.spikeLen = 1150;
    O.spikeLine.setAttribute('stroke-dasharray', String(O.spikeLen));
    O.nerve = ov.el('LIKE A NERVE', 'tag cyan');
    O.y1873 = ov.el('1873', 'big1873');
    O.darwin = ov.el("CHARLES DARWIN'S IDEA", 'tag gold');
    O.day = ov.el('DAY 1', 'watch');
    O.shell = ov.el('EMPTY SHELL', 'tag');
    O.juice = ov.el('DIGESTIVE JUICE', 'tag gold');
    O.real = ov.el('REAL FOOD', 'tag gold');
    const bubble = `<svg width="84" height="84" viewBox="0 0 84 84"><path d="M14 10h56a8 8 0 0 1 8 8v36a8 8 0 0 1-8 8H38l-18 16v-16h-6a8 8 0 0 1-8-8V18a8 8 0 0 1 8-8z" fill="#111"/>
      <circle cx="26" cy="36" r="6" fill="#fff"/><circle cx="42" cy="36" r="6" fill="#fff"/><circle cx="58" cy="36" r="6" fill="#fff"/></svg>`;
    const share = `<svg width="84" height="84" viewBox="0 0 84 84"><path d="M48 8l30 28-30 28V48C28 46 14 54 6 72c2-26 16-44 42-48z" fill="#111"/></svg>`;
    O.cta1 = ov.el(`${bubble}<span>EVER POKED ONE?</span>`, 'cta');
    O.cta2 = ov.el(`${share}<span>SEND TO THAT FRIEND</span>`, 'cta');
  }
  const COL = { cyan: ['#9ff0ff', 'rgba(70,215,255,0.9)'], red: ['#ff7a5c', 'rgba(255,70,40,0.95)'], gold: ['#ffd76a', 'rgba(255,180,40,0.95)'], grey: ['#b8c2c8', 'rgba(140,160,170,0.5)'] };
  function counterAt(t) {
    // the touch counter: value, colour, label, the 30 s memory ring, opacity, seconds since the last change
    const s = shotAt(t);
    const show = (a, b, fi = 0.25, fo = 0.3) => ramp(t, a - fi, a) * (1 - ramp(t, b, b + fo));
    if (t < startOf('slowmo') || t > D - 0.7) {
      const tt = tau(t);
      let v = 0, at = -9;
      if (tt >= T1) { v = 1; at = T1; } if (tt >= T2) { v = 2; at = T2; }
      const ring = tt >= T1 && tt < TS + 0.3 ? 1 - (tt - T1) / 30 : 0;
      const op = t > D - 0.7 ? ramp(t, D - 0.6, D - 0.15) : 1 - ramp(t, startOf('slowmo') - 0.35, startOf('slowmo'));
      return { v, col: v >= 2 ? 'red' : 'cyan', lab: v >= 2 ? 'snap!' : 'touches', ring, op, pop: tt - at };
    }
    if (s === 'rain' || s === 'forget') {
      let v = t >= HIT ? 1 : 0, at = HIT;
      if (t >= FORGET) { v = 0; at = FORGET; }
      const ring = t >= HIT && t < FORGET ? (1 - (t - HIT) / 30) * (1 - sstep(A.halfmin, FORGET, t)) : 0;
      return { v, col: t >= FORGET ? 'grey' : 'cyan', lab: t >= FORGET ? 'forgotten' : 'touches', ring, op: show(A.raindrop, endOf('forget') - 0.35), pop: t - at };
    }
    if (s === 'inside') {
      let v = 2, at = -9;
      if (t >= K3) { v = 3; at = K3; } if (t >= K4) { v = 4; at = K4; } if (t >= K5) { v = 5; at = K5; }
      return { v, col: v >= 5 ? 'gold' : 'cyan', lab: v >= 5 ? 'digest!' : 'touches', ring: 0, op: show(startOf('inside') + 0.3, endOf('inside') - 0.35), pop: t - at };
    }
    if (s === 'poke' || (s === 'cta' && t < A.tell)) {
      let v = 0, at = -9;
      if (t >= P1) { v = 1; at = P1; } if (t >= P2) { v = 2; at = P2; }
      const lab = t >= A.countingyou - 0.1 ? 'it counted you' : v >= 2 ? 'snap!' : 'touches';
      return { v, col: v >= 2 ? 'red' : 'cyan', lab, ring: t >= P1 && t < PSNAP + 0.3 ? 1 - (t - P1) / 30 : 0, op: show(startOf('poke') + 0.4, A.tell - 0.3), pop: t - at };
    }
    return null;
  }
  let lastNum = null, lastLab = null, lastCol = null;
  function overlays(t) {
    const c = counterAt(t);
    if (c && c.op > 0.001) {
      if (String(c.v) !== lastNum) { O.cNum.textContent = String(c.v); lastNum = String(c.v); }
      if (c.lab !== lastLab) { O.cLab.textContent = c.lab; lastLab = c.lab; }
      if (c.col !== lastCol) { O.counter.style.setProperty('--c', COL[c.col][0]); O.counter.style.setProperty('--g', COL[c.col][1]); O.counter.style.color = COL[c.col][0]; lastCol = c.col; }
      O.cArc.setAttribute('stroke-dashoffset', `${O.circ * (1 - clamp01(c.ring))}`);
      O.cArc.style.opacity = c.ring > 0.001 ? 1 : 0;
      const pop = c.pop >= 0 && c.pop < 0.6 ? 1 + 0.32 * Math.exp(-c.pop * 8) * Math.cos(c.pop * 18) : 1;
      O.counter.style.transformOrigin = '180px 180px';
      O.counter.style.transform = `translate(360px, 250px) scale(${pop.toFixed(4)})`;
      O.counter.style.opacity = c.op;
    } else O.counter.style.opacity = 0;
    const fade = (a, b, fi = 0.2, fo = 0.25) => ramp(t, a - fi, a) * (1 - ramp(t, b, b + fo));
    // slow motion: tag, stopwatch, bars
    ov.place(O.slow, 540, 740, { anchor: 'c', opacity: fade(startOf('slowmo') + 0.15, endOf('slowmo') - 0.3) });
    O.watch.innerHTML = `${clamp((t - SLOW) / 20, 0, 0.1).toFixed(3)}<small>s</small>`;
    ov.place(O.watch, 540, 400, { anchor: 'c', opacity: fade(startOf('slowmo') + 0.1, A.faster - 0.15) });
    ov.place(O.bars, 540, 440, { anchor: 'c', opacity: fade(A.faster, endOf('slowmo') - 0.3) });
    O.barF[0].style.width = `${(100 / 3) * sstep(A.faster, A.faster + 0.35, t)}%`;
    O.barF[1].style.width = `${100 * sstep(A.faster + 0.1, A.blink + 0.3, t)}%`;
    ov.place(O.bent, 540, 420, { anchor: 'c', opacity: fade(A.bent - 0.1, A.flips - 0.2) });
    ov.place(O.flip, 540, 420, { anchor: 'c', opacity: fade(A.flips, endOf('section') - 0.3) });
    // energy
    ov.place(O.batt, 540, 420, { anchor: 'c', opacity: fade(A.costs - 0.1, endOf('energy') - 0.25) });
    const drained = sstep(A.energy - 0.05, A.energy + 0.35, t);
    O.battCells.forEach((el, i) => { el.style.opacity = i === 3 ? 1 - drained : 1; el.setAttribute('fill', drained > 0.5 ? '#ffd36a' : '#7dffb0'); });
    ov.place(O.nothing, 540, 720, { anchor: 'c', opacity: fade(A.nothing, endOf('rain') - 0.2) });
    // forget: half a minute in time-lapse
    O.timer.textContent = `0:${String(Math.round(30 * sstep(A.halfmin, FORGET, t))).padStart(2, '0')}`;
    ov.place(O.timer, 540, 760, { anchor: 'c', opacity: fade(A.halfmin - 0.05, endOf('forget') - 0.35) });
    ov.place(O.real, 540, 730, { anchor: 'c', opacity: fade(A.caught, endOf('inside') - 0.3) });
    ov.place(O.juice, 540, 420, { anchor: 'c', opacity: fade(A.digestive - 0.1, endOf('juice') - 0.3) });
    ov.place(O.brain, 540, 420, { anchor: 'c', opacity: fade(A.brain - 0.15, endOf('nobrain') - 0.25) });
    ov.place(O.elec, 540, 380, { anchor: 'c', opacity: fade(A.electric - 0.1, A.likenerve - 0.15) });
    ov.place(O.spike, 540, 420, { anchor: 'c', opacity: fade(A.likenerve - 0.05, endOf('pulse') - 0.3) });
    O.spikeLine.setAttribute('stroke-dashoffset', String(O.spikeLen * (1 - sstep(A.likenerve - 0.05, A.likenerve + 0.6, t))));
    ov.place(O.nerve, 540, 600, { anchor: 'c', opacity: fade(A.likenerve + 0.15, endOf('pulse') - 0.3) });
    ov.place(O.y1873, 540, 400, { anchor: 'c', opacity: fade(A.y1873 - 0.05, endOf('lab') - 0.3) });
    ov.place(O.darwin, 540, 580, { anchor: 'c', opacity: fade(A.darwin - 0.05, endOf('lab') - 0.3) });
    O.day.textContent = `DAY ${1 + Math.floor(6.999 * sstep(startOf('week') + 0.1, OPEN0, t))}`;
    ov.place(O.day, 540, 400, { anchor: 'c', opacity: fade(startOf('week') + 0.1, A.again) });
    ov.place(O.shell, 540, 720, { anchor: 'c', opacity: fade(A.emptyshell - 0.1, endOf('week') - 0.25) });
    const s1 = 1 + 0.14 * Math.exp(-Math.max(0, t - A.tell + 0.05) * 7) * (t > A.tell - 0.05 ? 1 : 0);
    const s2 = 1 + 0.14 * Math.exp(-Math.max(0, t - A.send + 0.05) * 7) * (t > A.send - 0.05 ? 1 : 0);
    ov.place(O.cta1, 540, 520, { anchor: 'c', opacity: fade(A.tell - 0.05, A.send - 0.25) }); O.cta1.style.transform += ` scale(${s1.toFixed(4)})`;
    ov.place(O.cta2, 540, 520, { anchor: 'c', opacity: fade(A.send - 0.05, D - 0.95) }); O.cta2.style.transform += ` scale(${s2.toFixed(4)})`;
  }

  // ================================================================== cameras
  function local(trap, p) { const v = V3(...p); trap.group.localToWorld(v); return v; }
  function camLocal(trap, p, l) { return { p: local(trap, p), l: local(trap, l) }; }
  // the hook camera, a function of tau (keys at negative tau for the end of the film): in trap space, above and in
  // front of the trap's tip, looking down into it
  const _oP = new THREE.Vector3(), _oN = new THREE.Vector3();
  function openPoint(x, y, lift) {           // a point above the open trap's surface (walker coordinates)
    const sg = y >= 0 ? 1 : -1, u = clamp(x / (TRAP.L / 2), -0.97, 0.97);
    lobeFrame(STATES.open, sg, u, clamp(Math.abs(y) / halfW(u, TRAP.W), 0, 0.985), _oP, _oN);
    return _oP.clone().addScaledVector(_oN, lift);
  }
  function hookCam(tt) {
    // the look target follows the fly (its walk is a pure function of tau), then the closed trap; in the ending it
    // moves from the empty shell to the landing spot
    const pa = hookPath(Math.max(tt, LAND));
    let L = openPoint(pa.x - Math.cos(pa.heading) * 0.22, pa.y - Math.sin(pa.heading) * 0.22, 0.18).lerp(V3(0.05, 0.55, 0), 0.15);
    L.lerp(V3(0.0, 0.6, 0.0), sstep(TS - 0.1, TS + 0.45, tt));
    L.lerp(SHELL_P.clone().add(V3(0, 0.1, 0)), 1 - sstep(-3.2, -2.0, tt));
    const d = track(tt, [[-5, 10.0], [-2.6, 8.6], [-0.6, 6.8], [0, 6.3], [T2, 6.0], [TS - 0.1, 6.4], [TS + 0.45, 7.8], [7.3, 8.2]], { fn: ease.inOut });
    const az = track(tt, [[-5, 0.80], [-2, 0.50], [0, 0.36], [TS, 0.18], [7.3, 0.14]], { fn: ease.inOut });
    const el = track(tt, [[-5, 1.05], [-2, 0.95], [0, 0.90], [TS, 0.86], [7.3, 0.92]], { fn: ease.inOut });
    const p = [L.x + d * Math.cos(el) * Math.cos(az), L.y + d * Math.sin(el), L.z + d * Math.cos(el) * Math.sin(az)];
    return camLocal(hero.trap, p, L.toArray());
  }
  function shake(t, t0, amp) {
    if (t < t0) return V3(0, 0, 0);
    const k = Math.exp(-(t - t0) * 6) * amp;
    return V3(n1(t * 40, 1) * k, n1(t * 37, 2) * k, n1(t * 43, 3) * k);
  }
  function kAt(t) {
    const s = shotAt(t), tt = tau(t);
    if (s === 'hook') return tt > TS - 0.05 && tt < TS + 0.6 ? 6 : 2;
    if (s === 'cta') return tt > FLY0 - 0.1 && tt < LAND + 0.1 ? 4 : t > BLOW0 && t < BLOW1 + 0.1 ? 3 : 2;
    if (s === 'poke') return t > PSNAP - 0.05 && t < PSNAP + 0.5 ? 5 : 2;
    if (s === 'section') return t > A.flips - 0.05 && t < A.flips + 0.7 ? 4 : 1;
    if (s === 'rain') return 3;
    if (s === 'labfly') return t > WHIP - 0.02 && t < WHIP + 0.36 ? 5 : 2;
    if (s === 'inside' || s === 'slowmo') return 2;
    return 1;
  }

  // ================================================================== per-frame
  const sunHero = V3(-0.45, 0.30, -0.84).normalize();
  let lastSet = null, lookState = {};
  function setSet(isLab) {
    bog.group.visible = !isLab; plant.visible = !isLab; lab.group.visible = isLab; labWin.visible = isLab;
    scene.environment = isLab ? envLab : envBog;
    scene.environmentIntensity = isLab ? 0.5 : 0.7;
  }
  const sealedState = { ...STATES.sealed, bulge: 0.2, bx: FLY_IN.x, by: FLY_IN.y };
  const snappedState = { ...STATES.snapped, bulge: 0.08, bx: FLY_IN.x, by: FLY_IN.y };

  // the hook at trap clock rt (the hook itself, the slow-motion replay and the pulse flashback)
  function replay(rt) {
    if (rt < TS) {
      const trem = rt > T2 ? Math.sin(rt * 70) * 0.012 * sstep(T2, TS, rt) : 0;
      hero.trap.setState({ ...STATES.open, K: STATES.open.K + trem }, rt);
      walk(rt, hookPath, { override: hookTaps(rt) });
      fly.setWings(rt, 'rest', rt > T2 ? 0.3 * sstep(T2, TS, rt) : 0.04 * Math.max(0, Math.sin(rt * 3)));
      fly.setHead(0.18 * Math.sin(rt * 1.3), 0.06 * Math.sin(rt * 2.2), sstep(0.2, 0.9, Math.sin(rt * 2.0)));
    } else {
      const s = snapState(rt, TS, 0.1);
      const u = clamp01((rt - TS) / 0.1);
      hero.trap.setState({ ...s, bulge: 0.08 * u, bx: FLY_IN.x, by: FLY_IN.y }, rt);
      const k = sstep(0, 0.16, rt - TS);
      if (k < 1) {
        // carried by the closing lobes: blend from the standing pose to the trapped pose
        const w = walk(rt, hookPath);
        const q = trappedPose(rt, 1);
        fly.setBody(w.P.clone().lerp(q.P, k), w.F.clone().lerp(q.F, k).normalize(), w.up.clone().lerp(q.Up, k).normalize());
        const kick = trappedFeet(rt, 1);
        fly.setLegs(w.feet.map((f, i) => f.clone().lerp(kick[i], k)));
        fly.setWings(rt, 'rest', 0.3 * (1 - k) + 0.08 * k);
      } else flyTrapped(rt, 1);
    }
    return rt;
  }

  function update(t, info = {}) {
    const ft = info.frameT ?? t;
    const shot = shotAt(ft);
    const isLab = shot === 'lab' || shot === 'labfly';
    if (isLab !== lastSet) { setSet(isLab); lastSet = isLab; }
    const tt = tau(t);
    // ---- defaults
    fly.group.visible = true; juice.mesh.visible = false; finger.group.visible = false; drop.visible = false; splash.visible = false; beads.visible = false;
    prof.forEach((m) => (m.visible = false));
    for (const m of cutMats) m.clippingPlanes = null;
    const HU = hero.trap.U;
    HU.uCut.value = 0; HU.uPulseSpeed.value = 7; HU.uPulseDecay.value = 1; HU.uWet.value = 0;
    bog.SU.uRain.value = 0; bog.SU.uDim.value = 1; bog.sun.intensity = 4.2; bog.hemi.intensity = 0.45;
    bog.setRain(t, 0);
    bog.FU.uWet.value = 0; trapC.trap.U.uWet.value = 0;
    fly.setShell(0); fly.setHead(0, 0, 0);
    let sunDir = sunHero.clone();
    lookState = { exposure: 1.0, bloom: 0.12, sepia: 0 };
    let cam, focusP = null, ap = 50;
    let heroClock = t;

    // ---- the hero trap and the fly
    if (shot === 'hook' || shot === 'cta') {
      heroClock = tt;
      if (tt < LAND) {
        hero.trap.setState(STATES.open, tt);
        if (t < BLOW1) { flyShell(t, sstep(BLOW0, BLOW1, t)); fly.setShell(1); }
        else if (tt > FLY0) flyFlight(tt);
        else fly.group.visible = false;
      } else replay(tt);
      cam = hookCam(Math.max(tt, -5));
      focusP = new THREE.Vector3().setFromMatrixPosition(fly.bodyM); hero.trap.group.localToWorld(focusP);
      if (shot === 'cta' && t < BLOW0 + 0.1) focusP = local(hero.trap, SHELL_P.toArray());
      if (shot === 'cta' && t >= BLOW0 + 0.1 && tt < FLY0 + 0.6) focusP = hookCam(tt).l;
      if (shot === 'hook') cam.p.add(shake(tt, TS + 0.06, 0.09));
      ap = 52;
    } else if (shot === 'slowmo') {
      heroClock = replay(TS + (t - SLOW) / 20);
      const s0 = startOf('slowmo'), e0 = endOf('slowmo');
      cam = camLocal(hero.trap, [kv(t, [[s0, 5.4], [e0, 4.8]]), kv(t, [[s0, 1.9], [e0, 2.1]]), kv(t, [[s0, 1.5], [e0, 0.9]])], [0.0, 0.6, 0.0]);
      focusP = new THREE.Vector3().setFromMatrixPosition(fly.bodyM); hero.trap.group.localToWorld(focusP); ap = 44;
    } else if (shot === 'section') {
      HU.uCut.value = 1;
      fly.group.visible = false;
      const flipT = A.flips - 0.02;
      let s;
      if (t < flipT) s = { ...STATES.open, K: STATES.open.K + Math.sin(t * 9) * 0.012 * sstep(A.held, A.spring, t) };
      else { const u = clamp01((t - flipT) / 0.5); s = lerpState(STATES.open, STATES.snapped, u < 0.3 ? 0.12 * u / 0.3 : 0.12 + 0.88 * sstep(0.3, 1, u)); }
      if (t > flipT + 0.5) { const e = t - flipT - 0.5; s = { ...STATES.snapped, K: STATES.snapped.K + Math.exp(-e * 9) * Math.sin(e * 40) * 0.06 }; }
      hero.trap.setState(s, 100);
      hero.trap.group.updateMatrixWorld(true);
      const n = V3(-1, 0, 0).transformDirection(hero.trap.group.matrixWorld);
      cutPlane.setFromNormalAndCoplanarPoint(n, local(hero.trap, [0.02, 0, 0]));
      for (const m of cutMats) m.clippingPlanes = [cutPlane];
      prof.forEach((m, i) => {
        const sg = i ? -1 : 1, pts = [];
        for (let k = 0; k <= 40; k++) { const P = lobePoint(hero.trap.st, sg, 0.0134, k / 40); P.x = 0.03; pts.push(P); }
        m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.026, 6, false); m.visible = true;
      });
      profMat.color.setRGB(0.6, 3.2, 4.5).multiplyScalar(0.9 + 0.2 * Math.sin(t * 10));
      if (t > flipT) profMat.color.lerp(new THREE.Color(4.5, 1.0, 0.5), sstep(flipT, flipT + 0.3, t));
      const s0 = startOf('section'), e0 = endOf('section');
      cam = camLocal(hero.trap, [kv(t, [[s0, 6.8], [e0, 6.2]]), kv(t, [[s0, 1.5], [e0, 1.2]]), kv(t, [[s0, 1.4], [e0, -0.4]])], [0, 0.6, 0]);
      focusP = local(hero.trap, [0.03, 0.6, 0]); ap = 36;
    } else {
      // every other bog shot shows the hero trap's story: snapped, sealed at five, a week, open on the shell
      let st;
      if (t < SEAL0) st = snappedState;
      else if (t < SEAL1) st = lerpState(snappedState, sealedState, sstep(SEAL0, SEAL1, t));
      else if (t < OPEN0) st = sealedState;
      else st = lerpState(sealedState, STATES.open, sstep(OPEN0, OPEN1, t));
      for (const kt of [K3, K4, K5]) if (t > kt && t < kt + 0.6) st = { ...st, K: st.K + Math.exp(-(t - kt) * 8) * Math.sin((t - kt) * 45) * 0.025 };
      hero.trap.setState(st, t);
      if (shot !== 'pulse') {
        if (t < OPEN0 - 0.3) { flyTrapped(t, t < SEAL1 ? 1 : mix(1, 0.1, sstep(SEAL1, SEAL1 + 2.5, t))); fly.setShell(sstep(startOf('week'), OPEN0, t)); }
        else { flyShell(t, 0); fly.setShell(1); }
      }
    }

    // ---- the other traps of the plant (trap B is closed except while it is poked: it is in frame 0's background)
    trapC.trap.setState(STATES.open, t);
    if (shot === 'poke' || shot === 'cta') trapB.trap.setState(snapState(t, PSNAP, 0.1), t);
    else trapB.trap.setState(STATES.snapped, t);
    leaves[3].trap.setState(STATES.sealed, t);
    leaves[4].trap.setState(STATES.open, t);
    leaves[5].trap.setState(STATES.snapped, t);

    // ---- per shot
    if (shot === 'energy') {
      const s0 = startOf('energy'), e0 = endOf('energy');
      cam = { p: V3(kv(t, [[s0, -2.8], [e0, -2.0]]), kv(t, [[s0, 5.2], [e0, 6.0]]), kv(t, [[s0, 13.8], [e0, 12.8]])), l: V3(kv(t, [[s0, 1.0], [e0, 1.6]]), 1.5, kv(t, [[s0, 3.0], [e0, 2.2]])), fov: 32 };
      focusP = local(hero.trap, [0, 0.6, 0]); ap = 20;
      sunDir = V3(-0.35, 0.68, -0.64).normalize();
    } else if (shot === 'rain' || shot === 'forget') {
      const raining = shot === 'rain' ? 1 : 1 - sstep(A.halfmin, FORGET, t);
      bog.setRain(t, raining * 0.9, local(trapC.trap, [0, 0, 0]));
      bog.SU.uRain.value = 0.55 * raining; bog.sun.intensity = mix(4.2, 1.3, raining); bog.hemi.intensity = mix(0.45, 0.85, raining);
      bog.FU.uWet.value = 0.8; trapC.trap.U.uWet.value = 0.7;
      lookState.exposure = mix(1.0, 1.15, raining);
      const hi = trapC.trap.hairInfo(1);
      const tip = local(trapC.trap, hi.base.clone().addScaledVector(hi.normal, 0.27).toArray());
      if (t < HIT) {
        drop.visible = t > HIT - 0.75;
        const u = (HIT - t) / 0.75;
        drop.position.copy(tip).add(V3(0.1 * u, 8.0 * u * u + 0.11, -0.04 * u));
        drop.scale.set(1, 1 + 0.3 * (1 - u), 1);
      } else if (t < HIT + 0.6) {
        splash.visible = true;
        const s = t - HIT, M = new THREE.Matrix4(), q = new THREE.Quaternion();
        splashDir.forEach(([dx, dy, dz, sp], i) => {
          const p = tip.clone().add(V3(dx * sp * s * 2.2, dy * s * 3.0 - 9.8 * s * s * 1.6, dz * sp * s * 2.2));
          const k = Math.max(0.001, 1 - s / 0.6);
          M.compose(p, q, V3(k, k, k)); splash.setMatrixAt(i, M);
        });
        splash.instanceMatrix.needsUpdate = true;
      }
      beads.visible = true;
      {
        const M = new THREE.Matrix4(), q = new THREE.Quaternion(), P = new THREE.Vector3(), N = new THREE.Vector3();
        beadSeed.forEach(([sg, u, v, rad, dl], i) => {
          lobeFrame(trapC.trap.st, sg, u, v, P, N);
          const ap0 = sstep(startOf('rain') + dl, startOf('rain') + dl + 0.3, t) * (1 - 0.6 * sstep(A.halfmin, FORGET, t));
          const Pw = P.clone().addScaledVector(N, TRAP.TH / 2 + rad * 0.5 * ap0);
          trapC.trap.group.localToWorld(Pw);
          M.compose(Pw, q, V3(rad, rad * 0.7, rad).multiplyScalar(Math.max(ap0, 0.001))); beads.setMatrixAt(i, M);
        });
        beads.instanceMatrix.needsUpdate = true;
      }
      setPulses(trapC.trap, t);
      const s0 = startOf('rain');
      const pp = shot === 'rain' ? [kv(t, [[s0, 4.2], [22.4, 3.6]]), kv(t, [[s0, 4.4], [22.4, 3.9]]), kv(t, [[s0, 2.6], [22.4, 1.9]])]
        : [kv(t, [[startOf('forget'), 3.6], [endOf('forget'), 3.0]]), kv(t, [[startOf('forget'), 3.9], [endOf('forget'), 3.4]]), kv(t, [[startOf('forget'), 1.9], [endOf('forget'), 1.4]])];
      { const tl = hi.base.clone().addScaledVector(hi.normal, 0.27); const off = V3(pp[0], pp[1], pp[2]).sub(V3(0.1, 0.55, 0.2));
        cam = camLocal(trapC.trap, tl.clone().add(off.multiplyScalar(0.85)).toArray(), tl.clone().add(V3(0, 0.45, 0)).toArray()); }
      focusP = tip.clone(); ap = 48;
    } else if (shot === 'inside') {
      setPulses(hero.trap, t);
      const s0 = startOf('inside'), e0 = endOf('inside');
      const pp = [kv(t, [[s0, 0.6], [K5, 1.0], [e0, 4.4]]), kv(t, [[s0, 5.4], [K5, 5.0], [e0, 3.2]]), kv(t, [[s0, 0.5], [K5, 0.9], [e0, 4.6]])];
      cam = camLocal(hero.trap, pp, [0.05, 0.6, 0.0]);
      focusP = local(hero.trap, [0.05, 1.1, 0]); ap = 46;
    } else if (shot === 'juice') {
      HU.uWet.value = sstep(A.floods, A.juice + 0.3, t);
      hero.trap.group.updateMatrixWorld(true);
      cutPlane.setFromNormalAndCoplanarPoint(V3(0, 0, -1).transformDirection(hero.trap.group.matrixWorld), local(hero.trap, [0, 0, 0.0]));
      for (const m of cutMats) m.clippingPlanes = [cutPlane];
      juice.mesh.visible = true;
      const lvl = sstep(A.floods - 0.1, A.juice + 0.4, t);
      juice.mesh.position.set(0.0, 0.64, 0); juice.mesh.scale.set(1.3, 0.62, 0.26);
      levelPlane.setFromNormalAndCoplanarPoint(V3(0, -1, 0).transformDirection(hero.trap.group.matrixWorld), local(hero.trap, [0, 0.08 + 1.15 * lvl, 0]));
      juice.mat.clippingPlanes = [cutPlane, levelPlane];
      juice.U.uLevel.value.set(levelPlane.normal.x, levelPlane.normal.y, levelPlane.normal.z, levelPlane.constant); juice.U.uTime.value = t;
      juice.mat.opacity = 0.55 * sstep(A.floods - 0.2, A.floods + 0.2, t);
      const s0 = startOf('juice'), e0 = endOf('juice');
      cam = camLocal(hero.trap, [kv(t, [[s0, 0.9], [e0, 0.5]]), kv(t, [[s0, 1.6], [e0, 1.3]]), kv(t, [[s0, 7.6], [e0, 6.6]])], [0.05, 0.62, 0]);
      focusP = local(hero.trap, [0.05, 0.55, 0.1]); ap = 36;
    } else if (shot === 'nobrain') {
      const u = sstep(startOf('nobrain'), endOf('nobrain'), t);
      // the whole plant from above: every trap round the rosette in frame from the first frame, rising away
      cam = { p: V3(mix(1.4, 1.0, u), mix(36, 47, u), mix(10.5, 9.0, u)), l: V3(0, 0.5, mix(1.2, 0.5, u)), fov: 40 };
      focusP = V3(0, 1.0, 1.0); ap = 14;
      sunDir = V3(-0.35, 0.68, -0.64).normalize();
    } else if (shot === 'pulse') {
      // flashback: the first touch again, the electric wave spreading over the leaf in slow motion
      const rt = T1 + (t - (A.touch2 + 0.05)) * 0.6;
      heroClock = replay(rt);
      HU.uPulseSpeed.value = 1.25; HU.uPulseDecay.value = 0.28;
      const s0 = startOf('pulse'), e0 = endOf('pulse');
      cam = camLocal(hero.trap, [kv(t, [[s0, 2.6], [e0, 1.0]]), kv(t, [[s0, 6.0], [e0, 6.8]]), kv(t, [[s0, 3.0], [e0, 2.2]])], [0.0, 0.5, 0.2]);
      focusP = local(hero.trap, [hA[0], 0.6, 0.4]); ap = 40;
      lookState.exposure = 0.9;
    } else if (shot === 'lab' || shot === 'labfly') {
      lookState.sepia = 0.5; lookState.exposure = 1.05; lookState.bloom = 0.2;
      const lh = hairXY(lab.hero, 1);
      const pathL = (t2) => { const u = sstep(startOf('lab') - 0.5, LT - 0.3, t2); return { x: mix(lh[0] - 1.0, lh[0] - 0.40, u), y: mix(lh[1] + 0.25, lh[1] + 0.47, u), heading: -1.3 + 0.35 * (1 - u), speed: u < 1 ? 0.3 : 0 }; };
      lab.hero.trap.setState(STATES.open, t);
      for (let i = 1; i < lab.leaves.length; i++) lab.leaves[i].trap.setState(i % 2 ? STATES.open : STATES.snapped, t);
      labWalk(t, pathL, { override: (feet) => tapLeg(t, lab.hero.trap, feet, 0, 1, LT) });
      labFly.setWings(t, 'rest'); labFly.setHead(0.15 * Math.sin(t * 1.4), 0, 0);
      setPulses(lab.hero.trap, t);
      lab.setWires();
      // the needle: rests, swings at the jump, settles back
      const s = t - JUMP;
      lab.needlePivot.rotation.z = s > 0 ? -0.62 * (1 - Math.exp(-s * 18)) * Math.exp(-s * 0.9) - 0.08 * Math.exp(-s * 2) * Math.sin(s * 11) : 0;
      lab.group.updateMatrixWorld(true);
      const galW = new THREE.Vector3(); lab.dial.getWorldPosition(galW);
      const trapW = local(lab.hero.trap, [0, 0.4, 0]);
      if (shot === 'lab') {
        const s0 = startOf('lab'), e0 = endOf('lab');
        // the bench: the potted flytrap and the galvanometer both in frame, pushing in slowly
        // seen from the front-left, the potted flytrap stands in front and the galvanometer behind it, so both fit
        // the tall frame; a slow push in
        const M = trapW.clone().lerp(galW, 0.5), dv = V3(-0.64, 0, 0.77);
        const dist = kv(t, [[s0, 33], [e0, 26]]);
        cam = { p: M.clone().addScaledVector(dv, dist * 0.92).add(V3(0, dist * 0.45, 0)), l: M.clone().add(V3(0, kv(t, [[s0, 0.6], [e0, 0.2]]), 0)) };
        focusP = trapW.clone().lerp(galW, 0.35); ap = 22;
      } else {
        const s0 = startOf('labfly');
        const flyW = new THREE.Vector3().setFromMatrixPosition(labFly.bodyM); lab.hero.trap.group.localToWorld(flyW);
        const dn = V3(0, 0, 1).transformDirection(lab.dial.matrixWorld);
        const cF = { p: flyW.clone().add(V3(kv(t, [[s0, 2.2], [WHIP, 1.6]]), kv(t, [[s0, 2.6], [WHIP, 2.2]]), kv(t, [[s0, 3.6], [WHIP, 3.0]]))), l: flyW.clone() };
        const cD = { p: galW.clone().addScaledVector(dn, kv(t, [[WHIP, 19], [endOf('labfly'), 16]])).add(V3(0, 1.2, 0)), l: galW.clone().add(V3(0, -0.6, 0)) };
        const u = ease.inOut(clamp01((t - WHIP) / 0.32));
        cam = { p: cF.p.lerp(cD.p, u), l: cF.l.lerp(cD.l, u) };
        focusP = flyW.clone().lerp(galW, u); ap = mix(40, 16, u);
      }
    } else if (shot === 'week') {
      // a week in time-lapse: shadows sweep round and the light breathes; then the trap opens on the shell
      const s0 = startOf('week');
      const u = clamp01((t - s0) / (OPEN0 - s0));
      const ang = u * Math.PI * 2 * 3;
      const day = 0.5 + 0.5 * Math.cos(ang);
      const lapse = 1 - sstep(OPEN0 - 0.2, OPEN0 + 0.2, t);
      sunDir = V3(Math.cos(ang * 0.5 + 2.2) * 0.85, 0.3 + 0.3 * day, Math.sin(ang * 0.5 + 2.2) * 0.85).normalize().lerp(sunHero, 1 - lapse).normalize();
      bog.sun.intensity = mix(4.2, mix(1.0, 4.6, day), lapse);
      bog.SU.uDim.value = mix(1, mix(0.45, 1.0, day), lapse);
      lookState.exposure = mix(1, mix(0.8, 1.0, day), lapse);
      const e0 = endOf('week');
      cam = camLocal(hero.trap, [kv(t, [[s0, 4.6], [OPEN1, 4.2], [e0, 2.6]]), kv(t, [[s0, 5.0], [OPEN1, 4.6], [e0, 3.0]]), kv(t, [[s0, -1.6], [OPEN1, -1.3], [e0, -0.8]])], [-0.05, 0.35, 0.0]);
      focusP = local(hero.trap, SHELL_P.toArray()); ap = 44;
    } else if (shot === 'poke') {
      setPulses(trapB.trap, t);
      const s0 = startOf('poke'), e0 = endOf('poke');
      cam = camLocal(trapB.trap, [kv(t, [[s0, 6.8], [e0, 7.2]]), kv(t, [[s0, 6.0], [e0, 5.4]]), kv(t, [[s0, 5.6], [e0, 4.6]])], [0.2, 0.9, 0.0]);
      // screen axes, so the finger enters and leaves through the top of the frame (never swelling toward the lens)
      const fwd = cam.l.clone().sub(cam.p).normalize();
      const right = fwd.clone().cross(V3(0, 1, 0)).normalize(), up = right.clone().cross(fwd).normalize();
      const tipAt = (id) => { const hi = trapB.trap.hairInfo(id); return local(trapB.trap, hi.base.clone().addScaledVector(hi.normal, 0.2).toArray()); };
      const a = tipAt(1), b = tipAt(2);
      const n = V3(0, 1, 0).transformDirection(trapB.trap.group.matrixWorld);
      const F = 0.80;                                   // the fingertip's radius: its pad stops on the hair tip
      const at = (P, h) => P.clone().addScaledVector(n, F + h);
      const away = (P) => P.clone().addScaledVector(up, 9).addScaledVector(fwd, 3);
      // in from the top, a press on hair 1 (the pad dents onto it), lift, across to hair 2, press, and as the trap
      // snaps the finger flinches up and out of frame
      const kf = [[s0, away(a), ease.inOut], [P1 - 0.42, at(a, 0.55), ease.out], [P1, at(a, -0.07), ease.inOut], [P1 + 0.12, at(a, -0.04), ease.inOut],
        [P1 + 0.42, at(a.clone().lerp(b, 0.4), 0.75), ease.inOut], [P2 - 0.26, at(b, 0.4), ease.inOut], [P2, at(b, -0.07), ease.inOut],
        [P2 + 0.12, at(b, -0.04), ease.inOut], [PSNAP - 0.02, at(b, 0.3), ease.out], [PSNAP + 0.32, away(b), ease.inOut]];
      const pos = kf[0][1].clone();
      for (let i = 0; i < kf.length - 1; i++) if (t >= kf[i][0] && t <= kf[i + 1][0]) pos.copy(kf[i][1]).lerp(kf[i + 1][1], kf[i][2]((t - kf[i][0]) / (kf[i + 1][0] - kf[i][0])));
      if (t > kf[kf.length - 1][0]) pos.copy(kf[kf.length - 1][1]);
      finger.group.visible = t < PSNAP + 0.34;
      finger.group.position.copy(pos);
      // orientation: the finger comes from up-right and a little toward us, the nail turned to the camera (3/4 view),
      // and it tips back a little as it flinches
      const fl = sstep(PSNAP - 0.02, PSNAP + 0.3, t);
      const A = up.clone().multiplyScalar(0.80).addScaledVector(fwd, -0.42 - 0.2 * fl).addScaledVector(right, 0.34).normalize();
      const D = fwd.clone().negate().addScaledVector(right, 0.55); D.addScaledVector(A, -D.dot(A)).normalize();
      const Zl = D.clone().negate(), Xl = A.clone().cross(Zl).normalize();
      finger.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(Xl, A, Zl));
      cam.p.add(shake(t, PSNAP + 0.06, 0.06));
      focusP = a.clone().lerp(b, 0.5); ap = 46;
      if (Q.has('fcam')) {                                   // debug: a close look at the fingertip
        const fc = finger.group.position.clone();
        cam = { p: fc.clone().addScaledVector(fwd, -Number(Q.get('fcam') || 5)).addScaledVector(up, 0.6), l: fc.clone().addScaledVector(A, 0.8) };
        focusP = fc.clone(); ap = 4;
      }
    }

    // ---- pulses on the hero trap and trap B
    if (shot === 'hook' || shot === 'cta' || shot === 'slowmo' || shot === 'pulse') setPulses(hero.trap, heroClock);
    if (shot === 'cta' || shot === 'hook') setPulses(trapB.trap, t);

    // ---- sun, camera, lights
    bog.setSun(sunDir, isLab ? V3(0, 0, 5) : local(hero.trap, [0, 0, 0]));
    camera.position.copy(cam.p); camera.up.set(0, 1, 0); camera.lookAt(cam.l); camera.fov = cam.fov ?? 30; camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    scene.updateMatrixWorld(true);
    for (const lf of [...leaves, ...lab.leaves]) lf.trap.U.uSunV.value.copy(bog.SU.uSunDir.value).transformDirection(camera.matrixWorldInverse);
    dropMat.uniforms.uSun.value.copy(bog.SU.uSunDir.value);
    lookState.dof = { focus: focusP ? camera.position.distanceTo(focusP) : 10, aperture: ap, maxCoc: 46 };
    if (!info.sub && !Q.has('cover')) overlays(t);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = { finger, camera, hero, scene, fly, shotAt, A, update, leaves, lab, cam: (t) => { update(t); return [camera.position.toArray(), camera.getWorldDirection(new THREE.Vector3()).toArray()]; } };
  return {
    scene, camera, update,
    blurSamples: (t) => (Q.get('blur') === '0' ? 1 : kAt(t)),
    post: Q.has('nopost') ? null : { ss: SS, msaa: 0, samples: 2, shutter: 0.5, grain: 0.022, vignette: 0.3, exposure: 1.0, bloom: 0.12, bloomThreshold: 1.1, bg: '#05070a', dof: true },
    look: () => ({ ...lookState, dofDbg: Q.has('dofdbg'), dof: Q.has('nodof') ? null : lookState.dof }),
  };
}

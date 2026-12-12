// scenes/3d/lib/human.js -- the glass human (lib/body.js) walking, with a glowing nervous system: the brain, the spinal
// cord, the main nerves of the arms and legs, and one hero nerve cell -- its cell body low in the spinal cord, its
// axon running out through the pelvis, down the back of the thigh and calf, round the ankle to the big toe (about a
// metre). Deliveries run down it as pulses; it can die back from the far end (hereditary spastic paraplegia) and heal.
// Also the body set's studio (backdrop, treadmill floor, motes) and its cameras and labels.
// Model space: metres, feet on y = 0, facing +z, the figure's left side (+x) is the hero leg.
import * as THREE from 'three';
import { buildBody, JOINTS } from './body.js';
import { Strand } from './motors.js';
import { mulberry } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const E = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'XYZ'));
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const rampF = (t, a, b) => easeIO(clamp01((t - a) / (b - a)));
const lerp = (a, b, u) => a + (b - a) * u;

// ---------------------------------------------------------------- paths (rest pose, with the bone that carries them)
const HERO = [
  [[0.0, 1.085, -0.068], 'spine'], [[0.004, 1.02, -0.074], 'pelvis'], [[0.016, 0.955, -0.08], 'pelvis'], [[0.055, 0.915, -0.086], 'pelvis'],
  [[0.084, 0.86, -0.074], 'thighL'], [[0.094, 0.76, -0.062], 'thighL'], [[0.099, 0.63, -0.052], 'thighL'], [[0.1, 0.54, -0.046], 'thighL'],
  [[0.1, 0.47, -0.05], 'shinL'], [[0.099, 0.36, -0.058], 'shinL'], [[0.094, 0.22, -0.046], 'shinL'], [[0.088, 0.115, -0.036], 'shinL'],
  [[0.09, 0.05, -0.006], 'footL'], [[0.094, 0.03, 0.05], 'footL'], [[0.096, 0.028, 0.11], 'footL'], [[0.094, 0.03, 0.158], 'footL'],
];
const mirror = (path) => path.map(([p, b]) => [[-p[0], p[1], p[2]], b.replace(/L$/, 'R')]);
const CORD = [[[0, 1.53, -0.02], 'head'], [[0, 1.46, -0.038], 'neck'], [[0, 1.36, -0.058], 'chest'], [[0, 1.24, -0.068], 'chest'],
  [[0, 1.14, -0.07], 'spine'], [[0, 1.085, -0.068], 'spine'], [[0, 1.0, -0.074], 'pelvis'], [[0, 0.93, -0.072], 'pelvis']];
const ARM = (s) => { const L = s > 0 ? 'L' : 'R'; return [[[0, 1.42, -0.045], 'chest'], [[0.08 * s, 1.41, -0.03], 'chest'], [[0.17 * s, 1.37, -0.01], 'upperArm' + L],
  [[0.215 * s, 1.24, -0.012], 'upperArm' + L], [[0.25 * s, 1.11, -0.02], 'upperArm' + L], [[0.27 * s, 0.97, 0.0], 'foreArm' + L], [[0.285 * s, 0.87, 0.02], 'foreArm' + L], [[0.292 * s, 0.79, 0.035], 'hand' + L]]; };

const NERVE_VS = /* glsl */`varying vec3 vN; varying vec3 vV; varying vec2 vUv;
  void main(){ vec4 wp = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - wp.xyz; vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * wp; }`;

export function buildHuman(P, { h = 0.0062, nerves = false, ov = null } = {}) {
  const rnd = mulberry(3);
  const B = buildBody({ glass: P.glass, fat: '#FFB070', lung: '#FF8A7A' }, rnd, { h });
  B.lungs.visible = false; B.airMesh.visible = false;
  B.mats.u.uRim.value = 1.7; B.mats.u.uFill.value = 0.012;
  const group = new THREE.Group(); group.add(B.root);
  const out = { group, root: B.root, B };

  // ---------------------------------------------------------------- walking
  /** walk 0..1, phase (radians; one step = pi), stiff 0..1 (a spastic gait: straight knees, toes catching). */
  function pose(t, { walk = 1, phase = 0, stiff = 0 } = {}) {
    const b = B.bones;
    B.resetPose();
    const q = (name, x, y, z) => b[name].quaternion.multiply(E(x, y, z));
    const sw = Math.sin(phase), cw = Math.cos(phase);
    const w = walk, k = 1 - 0.75 * stiff;
    b.pelvis.position.y += w * (0.012 * Math.abs(cw) - 0.012);
    q('pelvis', w * 0.02, w * 0.1 * sw, w * stiff * 0.06 * sw);              // stiff: hip hiking
    q('chest', w * 0.03, -w * 0.14 * sw, -w * stiff * 0.04 * sw);
    q('head', -w * 0.02, w * 0.08 * sw, 0);
    q('upperArmL', w * 0.32 * sw * k, 0, 0.09); q('upperArmR', -w * 0.32 * sw * k, 0, -0.09);
    q('foreArmL', -w * (0.25 + 0.15 * Math.max(0, sw)), 0, 0); q('foreArmR', -w * (0.25 + 0.15 * Math.max(0, -sw)), 0, 0);
    // legs: L forward when sin > 0; knee bends in the swing (late in each half), less when stiff
    const ampT = w * (0.42 - 0.12 * stiff);
    q('thighL', -ampT * sw - 0.02, 0, -w * stiff * 0.08 * Math.max(0, -sw));   // circumduction when stiff
    q('thighR', ampT * sw - 0.02, 0, w * stiff * 0.08 * Math.max(0, sw));
    const kneeL = w * k * (0.08 + 0.75 * Math.max(0, Math.sin(phase + 1.9)));
    const kneeR = w * k * (0.08 + 0.75 * Math.max(0, Math.sin(phase + Math.PI + 1.9)));
    q('shinL', kneeL, 0, 0); q('shinR', kneeR, 0, 0);
    q('footL', -w * 0.18 * cw * k + w * stiff * 0.35, 0, 0); q('footR', w * 0.18 * cw * k + w * stiff * 0.35, 0, 0);
    B.root.updateMatrixWorld(true);
  }
  out.pose = pose;
  out.setAlpha = (a) => { B.mats.u.uAlpha.value = a; B.mats.ub.uAlpha.value = 0.22 * a; };
  if (!nerves) return out;

  // ---------------------------------------------------------------- studio: backdrop, treadmill floor, motes
  const SU = { uTop: { value: new THREE.Color('#0A1B2C') }, uLow: { value: new THREE.Color('#020509') }, uGlow: { value: new THREE.Color('#163A58') } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(60, 48, 24), new THREE.ShaderMaterial({
    uniforms: SU, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uTop, uLow, uGlow; varying vec3 vD;
      void main(){ vec3 c = mix(uLow, uTop, smoothstep(-0.3, 0.6, vD.y)); float g = max(dot(vD, normalize(vec3(0., 0.15, -1.))), 0.);
        c += uGlow * (pow(g, 5.) * 0.9 + pow(g, 2.) * 0.25); gl_FragColor = vec4(c, 1.); }`,
  }));
  sky.renderOrder = -10; group.add(sky);
  const FU = { uScroll: { value: 0 }, uCol: { value: new THREE.Color('#13263A') }, uLine: { value: new THREE.Color('#4F86B8') } };
  const floor = new THREE.Mesh(new THREE.CircleGeometry(9, 96), new THREE.ShaderMaterial({
    uniforms: FU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uScroll; uniform vec3 uCol, uLine; varying vec2 vP;
      void main(){ float r = length(vP); float pool = exp(-r * r / 1.4);
        vec2 q = vec2(vP.x, vP.y + uScroll); vec2 gl = abs(fract(q / 0.5) - 0.5) / fwidth(q / 0.5);
        float line = (1. - min(min(gl.x, gl.y), 1.)) * exp(-r * r / 5.);
        vec3 c = uCol * (0.25 + 1.5 * pool) + uLine * line * 0.45;
        gl_FragColor = vec4(c, smoothstep(9., 2.5, r)); }`,
  }));
  floor.rotation.x = -Math.PI / 2; floor.renderOrder = -5; group.add(floor);
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.6, 48), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vP; void main(){ float r = length(vP / vec2(1., 0.7)); gl_FragColor = vec4(0., 0., 0., 0.55 * exp(-r * r / 0.06)); }',
  }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.002; shadow.renderOrder = -4; group.add(shadow);

  // ---------------------------------------------------------------- the nervous system
  const nerveMat = (c, amt) => new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(c) }, uAmt: { value: amt }, uDie: { value: 0 }, uDieCol: { value: new THREE.Color('#FF3A2A') } },
    vertexShader: NERVE_VS,
    fragmentShader: `uniform vec3 uCol, uDieCol; uniform float uAmt, uDie; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main(){ float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.4);
        float dead = smoothstep(1. - uDie * 0.7, 1. - uDie * 0.7 + 0.12, vUv.x) * step(0.001, uDie);
        vec3 c = mix(uCol, uDieCol * 0.35, dead) * (0.35 + 1.3 * f) * uAmt * (1. - 0.6 * dead);
        gl_FragColor = vec4(c, 1.); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const ctxMat = nerveMat('#6FC8FF', 0.55), legMat = nerveMat('#6FC8FF', 0.55);
  const heroU = { uCol: { value: new THREE.Color(P.nerve) }, uAmt: { value: 0 }, uProg: { value: 0 }, uDie: { value: 0 }, uHeal: { value: -1 }, uPulse: { value: 0 } };
  const heroMat = new THREE.ShaderMaterial({
    uniforms: heroU, vertexShader: NERVE_VS,
    fragmentShader: `uniform vec3 uCol; uniform float uAmt, uProg, uDie, uHeal, uPulse; varying vec3 vN; varying vec3 vV; varying vec2 vUv;
      void main(){ if (vUv.x > uProg) discard;
        float f = pow(1. - abs(dot(normalize(vN), normalize(vV))), 1.2);
        float head = smoothstep(uProg - 0.06, uProg, vUv.x) * step(uProg, 0.999);
        float dead = smoothstep(1. - uDie * 0.75, 1. - uDie * 0.75 + 0.1, vUv.x);
        vec3 c = mix(uCol, vec3(0.9, 0.12, 0.08) * 0.4, dead) * (0.5 + 1.5 * f) * (1. - 0.5 * dead);
        c += vec3(1., 0.95, 0.8) * head * 3.;
        float heal = exp(-pow((vUv.x - uHeal) / 0.05, 2.)) * step(-0.5, uHeal);
        c += vec3(1.0, 0.9, 0.6) * heal * 3.5;
        gl_FragColor = vec4(c * uAmt, 1.); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const mk = (path, mat, r, seg = 90) => { const s = new Strand(mat, { seg, rad: 8, r }); s.mesh.renderOrder = 15; group.add(s.mesh); return { s, path }; };
  const cord = mk(CORD, ctxMat, 0.0075, 60);
  const legR = mk(mirror(HERO), legMat, 0.0042, 90);
  const armL = mk(ARM(1), ctxMat, 0.0032, 50), armR = mk(ARM(-1), ctxMat, 0.0032, 50);
  const heroN = mk(HERO, heroMat, 0.0048, 140);
  const legLctx = mk(HERO, legMat, 0.0038, 90);           // the rest of the left leg's nerve (under the hero)
  const brain = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 24), nerveMat('#8FD8FF', 0.6));
  brain.renderOrder = 15;
  const headJ = JOINTS.head;
  brain.position.set(0 - headJ[0], 1.645 - headJ[1], -0.01 - headJ[2]); brain.scale.set(0.066, 0.058, 0.082);
  B.bones.head.add(brain);
  // the cell body: a bright star in the spinal cord, with short dendrites
  const somaMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(P.nerve).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const soma = new THREE.Mesh(new THREE.IcosahedronGeometry(0.011, 2), somaMat); soma.renderOrder = 16; group.add(soma);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color(P.nerve), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.renderOrder = 17; group.add(halo);
  // deliveries: glowing pulses running down the hero axon
  const NP = 7;
  const pulses = Array.from({ length: NP }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color('#FFE9B0'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.renderOrder = 18; group.add(s); return s;
  });
  const toeGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: new THREE.Color('#FFD36A'), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  toeGlow.renderOrder = 18; group.add(toeGlow);

  const tmp = V3(0, 0, 0);
  let heroCurve = null;
  function setPath(st, path) {
    const pts = path.map(([p, bone]) => B.carry(p, bone, V3(0, 0, 0)));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    st.s.set((u, o) => o.copy(curve.getPointAt(Math.min(1, Math.max(0, u)))));
    return curve;
  }

  // ---------------------------------------------------------------- per frame
  const ELs = ov ? {
    one: ov.el('ONE NERVE CELL', 't mid'),
    oneLab: ov.el('ITS BODY SITS IN YOUR SPINE', 't label'),
    metre: ov.el('ABOUT 1 METRE LONG', 't label'),
    cellB: ov.el('CELL BODY', 't label'),
    toe: ov.el('DELIVERIES', 't small'),
    longest: ov.el('THE LONGEST NERVES', 't small acc'),
    longestLab: ov.el('SUFFER FIRST', 't label'),
    hsp: ov.el('HEREDITARY SPASTIC PARAPLEGIA · RARE', 't label'),
  } : null;
  if (ELs) { ELs.one.style.color = P.nerve; ELs.toe.style.color = P.nerve; }
  const leader = ov ? ov.line(P.ink, 4) : null;
  let lastT = 0;
  out.update = (t, shot, A, D) => {
    lastT = t;
    const R0 = 2.0019;
    const sick = shot === 'sick';
    const stiff = sick ? rampF(t, A.slowly - 0.3, A.harder + 0.3) * (1 - rampF(t, A.every - 0.1, A.every + 0.9)) : 0;
    // in the body shot the walker slows to a stand on "far end", so the camera can hold on the toe
    let te = t, walk = 1;
    if (shot === 'body') {
      const a = A.farend - 0.6, b = A.farend + 0.2;
      if (t > a) { const u = Math.min(t, b) - a; te = a + u - (u * u) / (2 * (b - a)); }
      walk = 1 - easeIO(clamp01((t - a) / (b - a + 0.25)));
    }
    const phase = Math.PI * R0 * te;
    pose(t, { walk, phase, stiff });
    FU.uScroll.value = -(1.35 * (1 - 0.35 * stiff)) * te;
    // nerves
    setPath(cord, CORD); setPath(legR, mirror(HERO)); setPath(armL, ARM(1)); setPath(armR, ARM(-1)); setPath(legLctx, HERO);
    heroCurve = setPath(heroN, HERO);
    const sp = heroCurve.getPointAt(0);
    soma.position.copy(sp); halo.position.copy(sp);
    // what is lit when
    let prog = 1, amt = 1, die = 0, heal = -1, somaOn = 0.5, pulseOn = 0;
    if (shot === 'body') {
      somaOn = rampF(t, A.single - 0.2, A.single + 0.4);
      prog = rampF(t, A.spine - 0.15, A.toes + 0.25);
      amt = Math.max(0.0, somaOn);
      pulseOn = rampF(t, A.farend - 0.4, A.farend + 0.3);
    } else if (sick) {
      die = rampF(t, A.longest - 0.1, A.suffer + 0.4) * (1 - rampF(t, A.every - 0.2, A.every + 1.3));
      heal = t > A.every - 0.3 ? lerp(-0.05, 1.1, clamp01((t - (A.every - 0.3)) / 1.4)) : -1;
      pulseOn = 1 - rampF(t, A.longest, A.suffer);
      pulseOn = Math.max(pulseOn, rampF(t, A.every + 0.6, A.every + 1.4));
    }
    heroU.uProg.value = Math.max(prog, 0.0001); heroU.uAmt.value = amt; heroU.uDie.value = die; heroU.uHeal.value = heal;
    legMat.uniforms.uDie.value = die * 0.85;
    somaMat.opacity = 0.4 + 0.6 * somaOn;
    halo.scale.setScalar(0.05 + 0.07 * somaOn + 0.01 * Math.sin(t * 6));
    halo.material.opacity = 0.3 + 0.7 * somaOn;
    for (let i = 0; i < NP; i++) {
      const u = ((t * 0.32 + i / NP) % 1);
      const alive = 1 - sstep(1 - die * 0.75 - 0.05, 1 - die * 0.75 + 0.05, u);
      const p = pulses[i];
      p.position.copy(heroCurve.getPointAt(u));
      p.scale.setScalar(0.035 * (0.7 + 0.3 * Math.sin(u * 30)));
      p.material.opacity = pulseOn * alive * (u < prog ? 1 : 0) * sstep(0, 0.05, u);
    }
    const toe = heroCurve.getPointAt(1);
    toeGlow.position.copy(toe);
    const arrive = shot === 'body' ? rampF(t, A.deliveries - 0.5, A.deliveries + 0.2) : sick ? 1 - die : 0;
    toeGlow.scale.setScalar(0.06 + 0.05 * arrive * (0.8 + 0.2 * Math.sin(t * 9)));
    toeGlow.material.opacity = 0.15 + 0.75 * arrive * (prog > 0.98 ? 1 : 0);
    tmp.copy(toe);
  };

  out.toe = (u = 1) => (heroCurve ? heroCurve.getPointAt(u).clone() : null);
  // ---------------------------------------------------------------- cameras
  const C = (p, q, fov) => ({ pos: p, tgt: q, fov });
  out.camera = (t, shot, A, D) => {
    if (shot === 'body') {
      const keys = [
        [A.single - 0.3, V3(1.55, 1.25, -1.55), V3(0.02, 1.0, -0.05), 36],
        [A.single + 0.6, V3(1.25, 1.18, -1.3), V3(0.02, 0.98, -0.06), 34],
        [A.spine, V3(1.6, 1.0, -1.7), V3(0.05, 0.8, -0.05), 36],
        [A.toes + 0.2, V3(1.8, 0.6, -1.3), V3(0.07, 0.48, 0.0), 38],
        [A.farend + 0.1, V3(0.85, 0.22, 0.75), V3(0.09, 0.08, 0.06), 34],
        [A.deliveries + 0.9, V3(0.62, 0.16, 0.62), V3(0.095, 0.05, 0.1), 32],
      ];
      return kc(t, keys);
    }
    // sick (and well again), then the push into the calf
    const k2 = [
      [A.longest - 0.4, V3(2.5, 1.05, 0.9), V3(0.0, 0.82, 0.0), 36],
      [A.suffer + 0.3, V3(2.2, 0.75, 0.75), V3(0.03, 0.5, 0.0), 36],
      [A.slowly, V3(2.6, 1.0, 1.4), V3(0.0, 0.8, 0.0), 38],
      [A.harder + 0.3, V3(2.7, 0.95, 1.3), V3(0.0, 0.78, 0.0), 38],
      [A.every + 0.3, V3(2.3, 0.9, 0.2), V3(0.0, 0.7, 0.0), 36],
      [A.countless, V3(1.2, 0.5, -0.65), V3(0.09, 0.38, -0.05), 34],
      [A.tinier - 0.45, V3(0.32, 0.36, -0.2), V3(0.1, 0.33, -0.06), 32],
    ];
    const c = kc(t, k2);
    // the push follows the calf (the nerve moves with the walk)
    if (t > A.countless - 0.5 && heroCurve) {
      const p = heroCurve.getPointAt(0.58);
      const k = rampF(t, A.countless - 0.5, A.tinier - 0.45);
      c.tgt.lerp(p, k);
      c.pos.lerp(p.clone().add(V3(0.2, 0.02, -0.12).multiplyScalar(1 - 0.85 * k)), k * k);
    }
    return c;
  };
  function kc(t, keys) {
    const tr = (sel) => { if (t <= keys[0][0]) return sel(keys[0]); for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) { const u = easeIO(clamp01((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]))); return sel(keys[i - 1]) * (1 - u) + sel(keys[i]) * u; } return sel(keys[keys.length - 1]); };
    return C(V3(tr((k) => k[1].x), tr((k) => k[1].y), tr((k) => k[1].z)), V3(tr((k) => k[2].x), tr((k) => k[2].y), tr((k) => k[2].z)), tr((k) => k[3]));
  }

  // ---------------------------------------------------------------- labels
  out.overlays = (t, shot, on, ovv, place, fadeWin, popScale, A, camera, toScreen) => {
    if (!ELs) return;
    const b = on && shot === 'body', s = on && shot === 'sick';
    place(ELs.one, 540, 360, b ? fadeWin(t, A.single - 0.15, A.farend - 0.3, 0.2) : 0, popScale(t, A.single - 0.15));
    place(ELs.oneLab, 540, 460, b ? fadeWin(t, A.single + 0.2, A.spine - 0.2, 0.2) : 0);
    place(ELs.metre, 540, 460, b ? fadeWin(t, A.spine - 0.1, A.farend - 0.3, 0.2) : 0);
    place(ELs.toe, 540, 380, b ? fadeWin(t, A.deliveries - 0.4, D_END(A), 0.2) : 0, popScale(t, A.deliveries - 0.4));
    const cOn = b ? fadeWin(t, A.single, A.spine - 0.2, 0.2) : 0;
    if (cOn > 0 && heroCurve) {
      const p = toScreen(heroCurve.getPointAt(0), camera);
      const ly = Math.max(600, p.y - 140);          // never up into the title and its subtitle
      setL(leader, [{ x: p.x + 14, y: p.y - 8 }, { x: p.x + 150, y: ly }], cOn);
      place(ELs.cellB, Math.min(900, p.x + 150), ly - 35, cOn);
    } else { setL(leader, [{ x: 0, y: 0 }], 0); ELs.cellB.style.opacity = 0; }
    place(ELs.longest, 540, 360, s ? fadeWin(t, A.longest - 0.15, A.every - 0.3, 0.2) : 0, popScale(t, A.longest - 0.15));
    place(ELs.longestLab, 540, 450, s ? fadeWin(t, A.suffer - 0.2, A.slowly - 0.2, 0.2) : 0);
    place(ELs.hsp, 540, 450, s ? fadeWin(t, A.slowly - 0.1, A.every - 0.3, 0.2) : 0);
  };
  const setL = (ln, pts, op) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const D_END = (A) => A.scale - 0.1;
  return out;
}

let GLOW = null;
function glowTex() {
  if (GLOW) return GLOW;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.18, 'rgba(255,255,255,0.75)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.18)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  GLOW = new THREE.CanvasTexture(c);
  return GLOW;
}
export { glowTex };

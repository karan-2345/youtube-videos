// scenes/3d/Tesla.js -- Tesla's Earthquake Machine (New York, 1898, as Tesla told it in 1935), cut on the words.
//   lab     Tesla's loft lab on East Houston Street (lib/lab.js): the steam oscillator (lib/oscillator.js) clamped to
//           an iron H-beam, Tesla (lib/figures.js) with a sledgehammer, debris, sparks and steam (lib/fx.js).
//   street  the street outside at night (lib/street.js): tenements that sway in their shaders, breaking windows,
//           falling glass, people running out in their nightclothes, two policemen with lanterns.
//   park    a swing pushed in time (lib/sets.js).
//   tower   a 1930s tower at dusk: Tesla's 1935 claim (lib/sets.js).
//   paper   the 1935 evening paper (lib/sets.js).
//   bridge  the 2006 test: a shaker on a steel truss bridge, rings running along it, joints warming (lib/sets.js).
// The loop: the film opens on the machine already pumping and the lab already shaking; the last shot reassembles the
// smashed machine (debris run backwards), starts it again and lands the camera on the opening path (tau = t - D).
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen, integrateRate } from '/scenes/web/runtime.js';
import { mulberry, patch } from '/scenes/3d/lib/common.js';
import { buildSky } from '/scenes/3d/lib/ocean.js';
import { buildPeople, dressFor, stand, walkPose, runPose, amazed } from '/scenes/3d/lib/figures.js';
import { buildOscillator } from '/scenes/3d/lib/oscillator.js';
import { buildHead } from '/scenes/3d/lib/head.js';
import { buildLab, FLANGE_Z } from '/scenes/3d/lib/lab.js';
import { buildStreet, LAB as LABB, ST } from '/scenes/3d/lib/street.js';
import { buildHammer, buildDebris } from '/scenes/3d/lib/fx.js';
import { buildPark, buildTower, buildPaper, buildBridge } from '/scenes/3d/lib/sets.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W / HH, 0.05, 6000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));

  // ================================================================== sets
  const SETS = { lab: new THREE.Group(), street: new THREE.Group(), park: new THREE.Group(), tower: new THREE.Group(), paper: new THREE.Group(), bridge: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.lab.position.set(0, -500, 0);
  SETS.park.position.set(0, 0, 400);
  SETS.tower.position.set(1500, -1000, 0);
  SETS.paper.position.set(30, -500, 0);
  SETS.bridge.position.set(-1500, -1000, 0);
  const setOf = (shot) => ({ hookB: 'street', hookD: 'street', est: 'street', sway: 'street', block: 'street', swingS: 'park', tower: 'tower', paper: 'paper', bridge: 'bridge', hold: 'bridge', heat: 'bridge' })[shot] || 'lab';

  // ---------------------------------------------------------------- the lab
  const lab = buildLab(); SETS.lab.add(lab.group);
  const osc = buildOscillator(); lab.group.add(osc.group);
  const OSC_Y = 1.3;
  osc.group.position.set(0, OSC_Y, FLANGE_Z);
  const MACH = V3(0.02, OSC_Y, FLANGE_Z + osc.CZ);                 // the cylinder's centre, lab-local
  const debris = buildDebris(MACH.clone().add(V3(0.02, 0.02, 0.02)), 0); lab.group.add(debris.group);
  const hammer = buildHammer(); lab.group.add(hammer);
  // lab look: an environment of the lamp, the windows and the tubes (for the brass and the glass)
  const labEnv = (() => {
    const s2 = new THREE.Scene(); s2.background = col('#06070A');
    const quad = (c, i, pos, sz, rot) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(sz[0], sz[1]), new THREE.MeshBasicMaterial({ color: col(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.copy(pos); if (rot) m.rotation.set(...rot); s2.add(m); };
    quad('#FFC27A', 9, V3(0.5, 2.6, 1.0), [0.6, 0.6], [Math.PI / 2, 0, 0]);
    quad('#5A78E0', 1.6, V3(-6.8, 2.0, 0), [6, 2.5], [0, Math.PI / 2, 0]);
    quad('#B9A8FF', 4, V3(-3, 3.2, -1.5), [1.3, 0.08], null); quad('#B9A8FF', 4, V3(2.6, 3.2, -1.8), [1.1, 0.08], null);
    quad('#FFB070', 1.2, V3(0, 1.4, -4.8), [8, 1.5], null);
    quad('#3A2A20', 0.6, V3(0, -0.1, 0), [14, 10], [Math.PI / 2, 0, 0]);
    quad('#C89A70', 0.7, V3(0, 2.0, 4.4), [14, 4], null); quad('#FFD0A0', 3.5, V3(1.5, 2.4, 4.3), [1.2, 1.6], null);
    quad('#8A6A50', 0.35, V3(0, 4.4, 0), [14, 10], [Math.PI / 2, 0, 0]); quad('#C08A60', 0.6, V3(6.9, 2, 0), [10, 4], [0, Math.PI / 2, 0]);
    return pmrem.fromScene(s2, 0.03).texture;
  })();

  // ---------------------------------------------------------------- the street, the night sky
  const street = buildStreet(); SETS.street.add(street.group);
  const NIGHT = { top: '#03060F', mid: '#0B1428', low: '#26243A', haze: '#1A1A2C', sun: '#9AB0FF', sunDir: V3(0.4, 0.55, 0.7).normalize(), cloud: 0.3 };
  const nightSky = buildSky(NIGHT); SETS.street.add(nightSky);
  const moon = new THREE.DirectionalLight('#7C92D8', 0.65); moon.castShadow = true; moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -40, right: 40, top: 40, bottom: -40, near: 1, far: 300 }); moon.shadow.bias = -0.0004; moon.shadow.normalBias = 0.05;
  moon.position.set(30, 60, 50); SETS.street.add(moon, moon.target);
  SETS.street.add(new THREE.HemisphereLight('#2E3A62', '#120E0C', 0.55));
  const streetEnv = (() => { const s2 = new THREE.Scene(); const sk = buildSky(NIGHT); sk.onBeforeRender = () => {}; s2.add(sk);
    const g = new THREE.Mesh(new THREE.PlaneGeometry(30, 4), new THREE.MeshBasicMaterial({ color: col('#FFAA55').multiplyScalar(3), side: THREE.DoubleSide })); g.position.set(0, 3, -20); s2.add(g);
    return pmrem.fromScene(s2, 0.03).texture; })();
  // lanterns of the police (and their lights)
  const lanterns = [0, 1].map(() => { const l = new THREE.PointLight('#FFB060', 0, 9, 1.5); scene.add(l); return l; });
  const lanternMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.06, 0.07, 0.16, 8), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#FFB860', emissiveIntensity: 3.2 }), 2);
  lanternMesh.frustumCulled = false; scene.add(lanternMesh);

  // ---------------------------------------------------------------- small sets
  const park = buildPark(); SETS.park.add(park.group);
  const parkSky = buildSky(NIGHT); SETS.park.add(parkSky);
  const tower = buildTower(); SETS.tower.add(tower.group);
  const DUSK = { top: '#1A2448', mid: '#6A5A88', low: '#F08A50', haze: '#C07A6A', sun: '#FF8A4A', sunDir: V3(-0.86, 0.06, -0.5).normalize(), cloud: 0.8 };
  const duskSky = buildSky(DUSK); SETS.tower.add(duskSky);
  const duskEnv = (() => { const s2 = new THREE.Scene(); const sk = buildSky(DUSK); sk.onBeforeRender = () => {}; s2.add(sk); return pmrem.fromScene(s2, 0.03).texture; })();
  const paper = buildPaper(); SETS.paper.add(paper.group);
  const bridge = buildBridge(); SETS.bridge.add(bridge.group);
  const DAY = { top: '#24488A', mid: '#7A9CC8', low: '#F0CDA0', haze: '#E6C9A8', sun: '#FFD9A8', sunDir: V3(-0.62, 0.3, 0.72).normalize(), cloud: 0.9 };
  const daySky = buildSky(DAY); SETS.bridge.add(daySky);
  const dayEnv = (() => { const s2 = new THREE.Scene(); const sk = buildSky(DAY); sk.onBeforeRender = () => {}; s2.add(sk); return pmrem.fromScene(s2, 0.03).texture; })();
  const river = new THREE.Mesh(new THREE.PlaneGeometry(600, 600).rotateX(-Math.PI / 2), patch(new THREE.MeshPhysicalMaterial({ color: '#1C3640', roughness: 0.1, metalness: 0, clearcoat: 1, envMapIntensity: 1.1 }), {
    vHead: 'varying vec3 vWr;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWr = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: 'varying vec3 vWr;',
    frag: { '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
      { vec2 p = vWr.xz * vec2(0.35, 0.9); float e = 0.05;
        float h0 = fbm(p), hx = fbm(p + vec2(e, 0.)), hz = fbm(p + vec2(0., e));
        vec3 nW = normalize(vec3(-(hx - h0) / e * 0.35, 1., -(hz - h0) / e * 0.35));
        normal = normalize((viewMatrix * vec4(nW, 0.)).xyz); }` },
  }));
  river.position.y = -6; SETS.bridge.add(river);
  for (const sk of [nightSky, parkSky, duskSky, daySky]) sk.renderOrder = -10;

  // ---------------------------------------------------------------- people
  const N = 40;
  const ppl = buildPeople(N, 23);
  scene.add(ppl.group);
  const rp = mulberry(51);
  const IDX = { tesla: 0, cop: 1, crowd: 3, child: 30, pusher: 31, modern: 32 };
  const teslaDress = dressFor('tesla', rp);
  ppl.dress(IDX.tesla, teslaDress);
  // Tesla's own sculpted head (the figurine's is hidden), posed on the figure's head matrix
  const hero = buildHead({ skin: teslaDress.skin, hair: teslaDress.hair, hide: (Q.get('headdbg') || '').split(',').filter(Boolean) });
  hero.group.matrixAutoUpdate = false; hero.group.visible = false;
  scene.add(hero.group);
  window.__head = hero.timing; window.__ppl = ppl;
  ppl.dress(IDX.cop, dressFor('police', rp)); ppl.dress(IDX.cop + 1, dressFor('police', rp));
  for (let i = IDX.crowd; i < IDX.child; i++) ppl.dress(i, dressFor('night1898', rp));
  ppl.dress(IDX.child, dressFor('child', rp));
  ppl.dress(IDX.pusher, { ...dressFor('night1898', rp), coat: '#3A3030', ocoat: true, hat: 'bowler', hatC: '#1E1C1A', skirt: null });
  for (let i = IDX.modern; i < N; i++) ppl.dress(i, { coat: ['#3A5A8A', '#8A3A2A', '#2A2A2E', '#5A6A3A'][i % 4], trousers: '#2E3A56', boot: '#2A2420', skin: dressFor('night1898', rp).skin, hair: '#2A1A10', hat: i % 3 ? 'none' : 'flatcap', hatC: '#222', collar: null });
  const jit = Array.from({ length: N }, () => ({ a: rp(), b: rp(), c: rp(), sc: 0.94 + 0.12 * rp() }));
  // where the crowd comes out (doors along both facades) and where they stop to stare
  const DOORS = Array.from({ length: IDX.child - IDX.crowd }, (_, k) => {
    const side = k % 2 ? 1 : -1; const x = -30 + (k * 37 % 64) + jit[k].a * 2;
    return { x, side, z0: side * (ST.z - 0.3), stopZ: side * (2.5 + jit[k].b * 2.5), delay: jit[k].c * 1.6, look: jit[k].a };
  });

  // ================================================================== Tesla and the hammer
  const T_POS = V3(0.45, 0, 1.15);                       // where he stands (lab-local), solved below for the strike
  const T_YAW = Math.atan2(-(MACH.z - T_POS.z), MACH.x - T_POS.x);
  /** the swing: u = seconds from the start of the windup; hit at HIT_U */
  const HIT_U = 1.0;
  function swingPose(u) {
    // rest (hammer at his side) -> windup overhead -> strike -> rebound
    const k1 = ramp(u, 0.0, 0.72, ease.inOut), k2 = ramp(u, 0.78, HIT_U, ease.in), k3 = ramp(u, HIT_U, HIT_U + 0.25, ease.out);
    let sh = lerp(0.35, 3.05, k1); sh = lerp(sh, 2.0, k2); sh = sh - 0.12 * k3 * (1 - ramp(u, HIT_U + 0.25, HIT_U + 1.2));
    let el = lerp(0.5, 0.35, k1); el = lerp(el, 0.06, k2);
    const lean = lerp(0.02, -0.12, k1) + 0.3 * k2 - 0.06 * k3;
    // the wrist: the head drops behind his head in the windup and comes down onto the machine at the hit
    let wrist = lerp(0.1, 0.75, k1); wrist = lerp(wrist, -0.82, k2);
    return { arms: [sh - 0.05, el + 0.1, sh, el, -0.32, -0.32], lean, headTilt: 0.15 * k2 - 0.1 * k1, mouth: 0.15 + 0.3 * k2, knee: 0.15 * k2, thigh: 0.1 * k2, wrist };
  }
  const hamMat = new THREE.Matrix4(), hamTmp = new THREE.Matrix4();
  const LPv = SETS.lab.position;
  function poseTesla(pose, pos = T_POS, yaw = T_YAW, withHammer = true) {
    ppl.set(IDX.tesla, { x: pos.x + LPv.x, y: pos.y + LPv.y, z: pos.z + LPv.z, yaw, scale: 1.1, slim: 0.9, ...pose });
    hero.group.visible = true; hero.group.matrix.copy(ppl.headMat[IDX.tesla]); hero.group.matrixWorldNeedsUpdate = true;
    hammer.visible = withHammer;
    if (!withHammer) return;
    // the hammer sits in the right hand, its handle continuing the forearm (head beyond the hand)
    const hm = ppl.handMat[IDX.tesla][1];
    hamTmp.makeTranslation(0, -0.3, 0).premultiply(new THREE.Matrix4().makeRotationZ(0));
    hamMat.copy(hm).multiply(new THREE.Matrix4().makeTranslation(0, -0.32, 0)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI + (pose.wrist || 0)));
    // into lab-local space (the people group lives in world space)
    hamMat.premultiply(new THREE.Matrix4().makeTranslation(-SETS.lab.position.x, -SETS.lab.position.y, -SETS.lab.position.z));
    hammer.matrixAutoUpdate = false; hammer.matrix.copy(hamMat); hammer.matrixWorldNeedsUpdate = true;
  }
  // solve where Tesla stands so the hammer head lands on the machine at the hit
  {
    ppl.begin();
    const LP = SETS.lab.position;
    ppl.set(IDX.tesla, { x: 0, y: 0, z: 0, yaw: 0, scale: 1.1, slim: 0.9, ...swingPose(HIT_U) });
    const hm = ppl.handMat[IDX.tesla][1].clone().multiply(new THREE.Matrix4().makeTranslation(0, -0.32, 0)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI + swingPose(HIT_U).wrist));
    const head = V3(0, 0.86, 0).applyMatrix4(hm);                     // in the figure's frame (yaw 0, at the origin)
    const target = MACH.clone().add(V3(0.03, 0.06, 0.06));
    const rotHead = head.clone().applyAxisAngle(V3(0, 1, 0), T_YAW);
    T_POS.set(target.x - rotHead.x, 0, target.z - rotHead.z);
    T_POS.add(V3(0, 0, 0)); void LP;
    window.__strike = { head: head.toArray(), T_POS: T_POS.toArray(), dy: target.y - head.y };
  }
  const WHEEL = V3(-0.03, OSC_Y + osc.R + 0.15, FLANGE_Z + osc.CZ + 0.085);   // the handwheel's rim front, lab-local
  const DIAL_POSE = { arms: [1.12, 0.8, 0.25, 0.3, -0.25, 0.05], lean: 0.1, headTilt: 0.22, headTurn: -0.15 };
  const DIAL_YAW = Math.atan2(-(WHEEL.z - 0.6), WHEEL.x - 0.62);
  const DIAL_POS = (() => {
    ppl.begin();
    ppl.set(IDX.tesla, { x: 0, y: 0, z: 0, yaw: DIAL_YAW, scale: 1.1, slim: 0.9, ...DIAL_POSE });
    const hand = V3(0, -0.3, 0).applyMatrix4(ppl.handMat[IDX.tesla][0]);
    window.__dial = { hand: hand.toArray(), dy: WHEEL.y - hand.y };
    return V3(WHEEL.x - hand.x, 0, WHEEL.z - hand.z);
  })();
  const T_HIT1 = A.sledge1 + 0.14, T_HIT2 = A.sledge2 + 0.16;
  const SLOW = 0.42;                                    // the swing and the debris in slow motion
  const swingU = (t, hit) => HIT_U + (t - hit) * (t < hit ? 0.75 : SLOW);

  // ================================================================== clocks: the machine's beat, the shaking
  const F_HOOK = 5.2;                                   // strokes per second in the hook (and at the loop)
  const DIAL_KEYS = [[0, 1.8], [startOf('dial') + 0.5, 1.8], [A.until, 5.2], [endOf('dial'), 5.6]];
  function machinePhase(shot, t) {
    if (['hookA', 'hookC', 'hookE', 'ret'].includes(shot)) return F_HOOK * tau(t);
    if (shot === 'cut') return 1.2 * (t - startOf('cut'));
    if (shot === 'bolt') return 1.2 * (t - startOf('cut')) + 0.8 * (t - startOf('bolt')) ** 2 * 0.5;
    if (shot === 'dial') return integrateRate(t, DIAL_KEYS);
    if (shot === 'hammer') return F_HOOK * t;
    return F_HOOK * t;
  }
  const hookShake = (ta) => (ta < 0 ? 0.6 * ramp(ta, -4.2, 0, ease.inOut) : 0.6 + 0.35 * ramp(ta, 0, T_HIT1, ease.in));
  function labShake(shot, t) {
    if (shot === 'hookA' || shot === 'hookC') return hookShake(tau(t));
    if (shot === 'hookE') return t < T_HIT1 ? hookShake(t) : 0.95 * Math.exp(-(t - T_HIT1) * 2.5);
    if (shot === 'ret') return t < A.resonance ? 0 : hookShake(tau(t));
    if (shot === 'dial') return 0.08 + 0.8 * ramp(t, startOf('dial') + 0.4, A.until + 0.3, ease.in);
    if (shot === 'hammer') return t < T_HIT2 ? 0.9 : 0.9 * Math.exp(-(t - T_HIT2) * 2.5);
    if (shot === 'cut' || shot === 'bolt') return 0.02;
    return 0;
  }

  // ================================================================== cameras
  const LP = SETS.lab.position;
  const L3 = (x, y, z) => V3(x, y, z).add(LP);
  // the opening path, keyed on tau: close on the machine, drifting back to show the room shaking
  const HOOKCAM = [
    [-6.0, L3(0.26, 1.0, 1.3), L3(-0.06, 1.5, 0), 44],
    [0.0, L3(0.32, 1.02, 1.45), L3(-0.06, 1.5, 0), 44],
    [1.4, L3(0.42, 1.06, 1.78), L3(-0.06, 1.52, 0), 46],
  ];
  function hookCam(ta) {
    let i = 0; while (i < HOOKCAM.length - 2 && ta > HOOKCAM[i + 1][0]) i++;
    const [t0, p0, g0, f0] = HOOKCAM[i], [t1, p1, g1, f1] = HOOKCAM[i + 1];
    const u = clamp01((ta - t0) / (t1 - t0));
    return { pos: p0.clone().lerp(p1, u), tgt: g0.clone().lerp(g1, u), fov: lerp(f0, f1, u) };
  }
  function handheld(t, a) {
    return V3(Math.sin(t * 13.1) + 0.6 * Math.sin(t * 29.3 + 1), Math.sin(t * 17.7 + 2) + 0.5 * Math.sin(t * 37.1), Math.sin(t * 11.3 + 4) * 0.7).multiplyScalar(a);
  }
  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0));
    const L = (a, b, k = u) => a.clone().lerp(b, ease.inOut(k));
    const shk = (a) => handheld(['hookA', 'hookC', 'ret'].includes(name) ? tau(t) : t, a);
    if (Q.get('cam') && name === (Q.get('camShot') || 'hookA')) {           // review only: a camera from the URL (lab-local)
      const v = Q.get('cam').split(',').map(Number);
      return { pos: L3(v[0], v[1], v[2]), tgt: L3(v[3], v[4], v[5]), fov: v[6] };
    }
    if (Q.get('face') && hero.group.visible) {                               // review only: orbit Tesla's face
      const [R, az, el, fov] = Q.get('face').split(',').map(Number);
      const m = hero.group.matrix, c = V3(0.05, 0.16, 0).applyMatrix4(m);
      const f = V3(1, 0, 0).transformDirection(m), sd = V3(0, 0, 1).transformDirection(m), up = V3(0, 1, 0).transformDirection(m);
      const dir = f.multiplyScalar(Math.cos(az) * Math.cos(el)).add(sd.multiplyScalar(Math.sin(az) * Math.cos(el))).add(up.multiplyScalar(Math.sin(el)));
      return { pos: c.clone().add(dir.multiplyScalar(R)), tgt: c, fov };
    }
    switch (name) {
      case 'hookA': { const c = hookCam(tau(t)); c.pos.add(shk(0.006 * labShake(name, t))); return c; }
      case 'hookB': return { pos: L(V3(-34, 29, 1.5), V3(-30, 27, 1.0)).add(shk(0.06)), tgt: L(V3(8, 9, -7), V3(8, 10, -7)), fov: 44 };
      case 'hookC': {
        const a = 0.9 - 0.55 * ease.inOut(u);
        const c = MACH.clone().add(LP);
        return { pos: c.clone().add(V3(Math.sin(a) * 0.72, 0.1 + 0.04 * u, Math.cos(a) * 0.72)).add(shk(0.003)), tgt: c.clone().add(V3(0.06, 0.03, 0)), fov: 40 };
      }
      case 'hookD': {
        const cx = lerp(-6, 1.5, ease.inOut(u));
        return { pos: V3(cx + 8.5, 0.75, 1.5).add(shk(0.03)), tgt: V3(cx - 1, 1.6, -3.5), fov: 46 };
      }
      case 'hookE': {
        const k = ramp(t, T_HIT1 - 0.05, T_HIT1 + 0.12, ease.out);
        return { pos: L(L3(4.6, 1.35, 1.95), L3(4.05, 1.3, 1.8)).add(shk(0.012 + 0.05 * k * Math.exp(-(t - T_HIT1) * 4) * (t > T_HIT1 ? 1 : 0))), tgt: L(L3(0.28, 1.5, 0.95), L3(0.25, 1.45, 0.85)), fov: 42 };
      }
      case 'est': return { pos: L(V3(13, 1.6, 7.6), V3(12, 1.7, 7.3)), tgt: L(V3(4, 19, -9), V3(4.5, 21, -9)), fov: 54 };
      case 'cut': {
        const c = MACH.clone().add(LP);
        const a = 0.35 - 0.25 * ease.inOut(u);
        return { pos: c.clone().add(V3(Math.sin(a) * 0.68 + 0.06, 0.07, Math.cos(a) * 0.68)), tgt: c.clone().add(V3(0.07, 0.0, 0)), fov: 38 };
      }
      case 'bolt': {
        const c = MACH.clone().add(LP);
        const k = ramp(t, s0, s1 - 0.2, ease.inOut);
        return { pos: c.clone().add(V3(0.06 + 0.4 * k, 0.07 + 0.5 * k, 0.68 + 2.2 * k)), tgt: c.clone().add(V3(0.07 - 0.1 * k, 0.0 + 0.35 * k, -0.1 * k)), fov: lerp(38, 46, k) };
      }
      case 'sway': return { pos: L(V3(26, 6.5, 4.2), V3(24, 7.2, 3.6)), tgt: L(V3(-4, 10.5, -8.6), V3(-5, 11.5, -8.6)), fov: 52 };   // along the north row
      case 'swingS': { const g = SETS.park.position; return { pos: L(V3(6.2, 1.3, 0.2), V3(5.8, 1.35, 0.5)).add(g), tgt: L(V3(0, 1.3, -0.3), V3(0, 1.25, -0.25)).add(g), fov: 38 }; }
      case 'dial': {
        const c = MACH.clone().add(LP);
        void c; return { pos: L(L3(-0.8, 1.62, 1.55), L3(-0.68, 1.6, 1.38)).add(shk(0.002 + 0.008 * labShake(name, t))), tgt: L(L3(0.22, 1.68, 0.35), L3(0.2, 1.66, 0.35)), fov: 50 };
      }
      case 'block': return { pos: L(V3(-7, 1.7, 7.6), V3(-6.2, 1.75, 7.2)).add(shk(0.05)), tgt: L(V3(5, 7, -10), V3(5, 7.5, -10)), fov: 52 };
      case 'hammer': {
        const k = (t > T_HIT2 ? Math.exp(-(t - T_HIT2) * 4) : 0);
        const kp = ease.inOut(ramp(t, s0 + 0.2, T_HIT2 + 0.08));
        const pos = L3(4.4, 1.45, 0.6).lerp(L3(1.45, 1.45, 0.8), kp), tgt = L3(0.25, 1.55, 0.85).lerp(L3(0.06, 1.36, 0.3), kp);
        return { pos: pos.add(shk(0.008 + 0.03 * k)), tgt, fov: lerp(46, 42, kp) };
      }
      case 'door': return { pos: L(L3(6.1, 1.72, 2.45), L3(5.7, 1.7, 2.35)).add(shk(0.004)), tgt: L(L3(0.5, 1.5, 1.35), L3(0.45, 1.55, 1.3)), fov: 40 };
      case 'tower': { const g = SETS.tower.position; const k = ease.inOut(u); return { pos: V3(-120 - 30 * k, 8 + 40 * k, 330 - 20 * k).add(g), tgt: V3(0, 120 + 110 * k, 0).add(g), fov: 46 }; }
      case 'paper': { const g = SETS.paper.position; const tg = L(V3(-0.155, 0.01, -0.19), V3(-0.125, 0.01, -0.165)); return { pos: tg.clone().add(L(V3(0.0, 0.62, 0.4), V3(0.02, 0.56, 0.36))).add(g), tgt: tg.add(g), fov: 40 }; }
      case 'bridge': {
        const g = SETS.bridge.position; const sh = bridge.shaker.position;
        const k = ramp(t, A.felt - 0.6, A.felt + 0.5, ease.inOut);
        const close = { pos: sh.clone().add(V3(-1.15, 0.62, -1.05)), tgt: sh.clone().add(V3(0.12, 0.02, 0.2)) };
        const wide = { pos: V3(-32, 9, 30), tgt: V3(6, 3, 0) };
        // slide toward the deck's middle (out from under the tester's raised hand), then crane up and out through the
        // middle of the truss panel: a cubic curve, never closer to the testers than at the start
        const c1 = V3(-8.7, 1.2, 0.4), c2 = V3(-9.5, 12, 0), m = 1 - k;
        const pos = close.pos.clone().multiplyScalar(m * m * m).add(c1.multiplyScalar(3 * k * m * m)).add(c2.multiplyScalar(3 * k * k * m)).add(wide.pos.clone().multiplyScalar(k * k * k));
        return { pos: pos.add(g), tgt: close.tgt.clone().lerp(wide.tgt, k).add(g), fov: lerp(40, 46, k) };
      }
      case 'hold': { const g = SETS.bridge.position; return { pos: L(V3(-32, 9, 30), V3(-34, 7, 26)).add(g), tgt: V3(4, 3, 0).add(g), fov: 46 }; }
      case 'heat': { const g = SETS.bridge.position; return { pos: L(V3(-3.5, 2.2, 15.5), V3(-2.6, 2.0, 13.5)).add(g), tgt: L(V3(0, 3.6, 4.2), V3(0, 3.2, 4.2)).add(g), fov: 40 }; }
      case 'ret': {
        const wide = { pos: L3(1.25, 1.25, 2.9), tgt: L3(-0.1, 1.42, 0), fov: 44 };
        const hc = hookCam(tau(t));
        const k = ramp(t, A.but - 0.2, D - 0.3, ease.inOut);
        return { pos: wide.pos.clone().lerp(hc.pos, k).add(shk(0.006 * labShake(name, t) * k)), tgt: wide.tgt.clone().lerp(hc.tgt, k), fov: lerp(wide.fov, hc.fov, k) };
      }
    }
    return { pos: V3(0, 10, 30), tgt: V3(0, 5, 0), fov: 40 };
  }

  // ================================================================== overlays
  const el = {
    scrim: ov.el('', ''),
    told: ov.el('AS TESLA TOLD IT', 't label'), ny: ov.el('NEW YORK · 1898', 't small'),
    pocket: ov.el('POCKET-SIZED', 't mid'), pocketLab: ov.el('“YOU COULD PUT IT IN YOUR OVERCOAT POCKET”', 't label'),
    year: ov.el('1898', 't big'), yearLab: ov.el('46 E. HOUSTON ST · NEW YORK', 't label'),
    osc: ov.el('STEAM OSCILLATOR', 't small'), oscLab: ov.el('TESLA’S PATENT, 1894', 't label'),
    steady: ov.el('A PERFECTLY STEADY BEAT', 't label'),
    beam: ov.el('IRON BEAM', 't label'),
    own: ov.el('EVERY BUILDING HAS', 't small'), own2: ov.el('ITS OWN RHYTHM', 't small'),
    exag: ov.el('SWAY EXAGGERATED', 't label'),
    recon: ov.el('PAGE RECONSTRUCTED', 't label'),
    therm: ov.el('THERMAL VIEW · HEAT EXAGGERATED', 't label'),
    push: ov.el('PUSH IN TIME', 't small'), push2: ov.el('EACH PUSH ADDS UP', 't label'),
    plus: [0, 1, 2].map(() => ov.el('+', 't mid')),
    mach: ov.el('MACHINE', 't label'), bld: ov.el('BUILDING', 't label'), inTime: ov.el('IN TIME', 't mid'),
    quote: ov.el('“IT MUST HAVE BEEN<br>AN EARTHQUAKE.”', 't small'), quoteLab: ov.el('WHAT TESLA SAID HE TOLD THE POLICE', 't label'),
    claim: ov.el('TESLA’S CLAIM, 1935', 't small'), claim2: ov.el('NEVER DEMONSTRATED', 't label'),
    gap: ov.el('1898 → 1935', 't mid'), gapLab: ov.el('THE ONLY SOURCE: TESLA, 37 YEARS LATER', 't label'),
    test: ov.el('2006 TEST', 't small'), testLab: ov.el('A 5 LB SHAKER TUNED TO THE BRIDGE', 't label'),
    felt: ov.el('FELT HUNDREDS OF FEET AWAY', 't label'),
    hold: ov.el('NO CRACKS', 't mid'), holdLab: ov.el('NO EARTHQUAKE', 't label'),
    heat: ov.el('EACH PUSH → HEAT', 't small'), heatLab: ov.el('FRICTION SOAKS IT UP', 't label'),
    reso: ov.el('RESONANCE IS REAL', 't label'),
  };
  el.pocket.style.color = P.amber; el.year.style.color = P.ink; el.osc.style.color = P.amber; el.inTime.style.color = P.cool;
  el.own.style.color = P.cool; el.own2.style.color = P.cool; el.push.style.color = P.cool; el.claim2.style.color = P.accent; el.claim.style.color = P.accent;
  el.hold.style.color = P.good; el.heat.style.color = P.amber; el.felt.style.color = P.cool; el.mach.style.color = P.cool; el.bld.style.color = P.amber;
  el.reso.style.color = P.cool; el.steady.style.color = P.cool;
  for (const p of el.plus) p.style.color = P.cool;
  el.quote.style.lineHeight = '1.15'; el.quote.style.textAlign = 'center';
  el.exag.style.fontSize = '30px'; el.recon.style.fontSize = '30px'; el.therm.style.fontSize = '30px'; el.told.style.fontSize = '34px';
  Object.assign(el.scrim.style, { width: '1080px', height: '780px', background: 'linear-gradient(rgba(3,4,8,0.6), rgba(3,4,8,0.3) 52%, rgba(3,4,8,0))' });
  el.scrim.parentNode.insertBefore(el.scrim, el.scrim.parentNode.firstChild);
  const lines = { dim: ov.line(P.amber, 4), beam: ov.line(P.ink_dim, 3), rings: [0, 1, 2].map(() => ov.line(P.cool, 4)) };
  // the two beats (machine and building) drawn on a canvas in the top band
  const waveCv = document.createElement('canvas'); waveCv.width = 900; waveCv.height = 300;
  Object.assign(waveCv.style, { position: 'absolute', left: '0', top: '0', opacity: 0 });
  document.getElementById('overlay').appendChild(waveCv);
  const wctx = waveCv.getContext('2d');
  function drawWaves(t) {
    const c = wctx; c.clearRect(0, 0, 900, 300);
    const s0 = startOf('dial');
    const lock = ramp(t, A.until - 0.5, A.until + 0.15, ease.inOut);
    const fB = 1.6, fM = lerp(0.55, fB, ramp(t, s0 + 0.3, A.until, ease.inOut));
    const draw = (f, amp, y0, color, w, ph) => { c.strokeStyle = color; c.lineWidth = w; c.lineCap = 'round'; c.beginPath();
      for (let x = 0; x <= 900; x += 6) { const y = y0 + Math.sin((x / 900) * Math.PI * 2 * f * 2.2 - t * 6 + ph) * amp; x === 0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); };
    c.shadowBlur = 18;
    c.shadowColor = P.amber; draw(fB, 46, lerp(200, 150, lock), P.amber, 7, 0);
    c.shadowColor = P.cool; draw(fM, 46 + 30 * lock, lerp(95, 150, lock), lock > 0.98 ? '#E8FBFF' : P.cool, 7 + 3 * lock, 0);
  }
  const placeEl = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };

  // ================================================================== the swing's clock
  const SW_T = 1.6, SW_BACK = [A.each - 0.05, A.each - 0.05 + SW_T, A.each - 0.05 + 2 * SW_T];
  function swingAngle(t) {
    // back extreme at each push time; amplitude steps up at each push
    const s0 = startOf('swingS');
    let amp = 0.16; for (const tb of SW_BACK) amp += 0.15 * ramp(t, tb, tb + 0.35, ease.out);
    void s0; return amp * Math.cos(2 * Math.PI * (t - SW_BACK[0]) / SW_T);
  }

  // ================================================================== update
  let curShot = null;
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    curShot = shot;
    const setName = setOf(shot);
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    scene.fog = null; scene.background = null; scene.environment = null;
    ppl.begin();
    lanterns.forEach((l) => (l.intensity = 0)); lanternMesh.count = 0;
    hammer.visible = false; hero.group.visible = false;
    if (setName === 'lab') updateLab(t, shot);
    if (setName === 'street') updateStreet(t, shot);
    if (setName === 'park') updatePark(t);
    if (setName === 'tower') { scene.environment = duskEnv; tower.set({ t, sway: ramp(t, A.bring - 0.2, A.empire + 0.4) * 0.6, ring: t - A.claimed + 0.4 }); scene.fog = new THREE.Fog(col('#6A4A58'), 300, 2200); }
    if (setName === 'paper') { scene.background = col('#050403'); }
    if (setName === 'bridge') updateBridge(t, shot);
    ppl.commit();
    scene.updateMatrixWorld(true);
    const cam = cameraFor(shot, t);
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    camera.near = ['hookC', 'cut', 'bolt', 'paper'].includes(shot) ? 0.01 : setName === 'tower' ? 1 : setName === 'bridge' ? 0.1 : 0.04;
    camera.far = setName === 'tower' ? 8000 : setName === 'bridge' ? 3000 : 400;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tgt);
    camera.updateMatrixWorld();
    if (Q.has('cover')) return;
    if (opt.sub) return;
    overlays(t, shot);
  }

  // ---------------------------------------------------------------- the lab
  function updateLab(t, shot) {
    scene.environment = labEnv; scene.background = col('#020203');
    const lt = ['hookA', 'hookC', 'hookE', 'ret'].includes(shot) ? tau(t) : t;
    const sh = labShake(shot, t);
    // the lamp swings with the shaking (its own clock in the hook so the loop is seamless)
    lab.set({ t: lt, shake: sh, lampSwing: 0.04 + 0.22 * sh, lampPhase: 2 * Math.PI * 0.62 * lt, door: shot === 'door' ? ramp(t, startOf('door') + 0.15, startOf('door') + 0.55, ease.out) : 0, dust: sh });
    // the machine
    let broken = false, dbg = -1, back = false;
    if (shot === 'hookE' && t > T_HIT1) { broken = true; dbg = (t - T_HIT1) * SLOW; }
    if ((shot === 'hammer' && t > T_HIT2) || shot === 'door') { broken = true; dbg = (t - T_HIT2) * (shot === 'hammer' ? SLOW : 1) + (shot === 'door' ? (T_HIT2 > startOf('door') ? 0 : (startOf('door') - T_HIT2) * (SLOW - 1)) : 0); }
    if (shot === 'ret') { const k = ramp(t, startOf('ret') + 0.15, A.real1 + 0.5, ease.inOut); dbg = 2.2 * (1 - k); broken = dbg > 0.001; back = true; }
    const cut = shot === 'cut' ? ramp(t, A.steam - 0.15, A.osc + 0.5, ease.inOut) : shot === 'bolt' ? 1 - ramp(t, startOf('bolt'), startOf('bolt') + 0.7, ease.inOut) : 0;
    const ph = machinePhase(shot, t);
    const wheel = shot === 'dial' ? -integrateRate(t, [[0, 0], [startOf('dial') + 0.3, 0], [startOf('dial') + 0.8, 2.2], [A.until, 2.2], [A.until + 0.4, 0]]) : 0;
    osc.set({ phase: broken ? 0 : ph, cut, steam: broken ? 0 : (shot === 'cut' ? 0.5 : 1), wheel, gauge: 0.35 + 0.4 * sh, broken, t });
    debris.set(dbg, { sparks: !back, steam: !back });
    // Tesla
    const lampLight = lab.lampLight; lampLight.intensity = shot === 'dial' ? 12 : 30;
    lab.coil.visible = shot !== 'dial';                 // from the dial camera its violet corona rings Tesla's head like a halo
    if (shot === 'hookE') poseTesla(swingPose(swingU(t, T_HIT1)));
    else if (shot === 'hammer') poseTesla(swingPose(swingU(t, T_HIT2)));
    else if (shot === 'door') {
      const k = ramp(t, startOf('door') + 0.3, startOf('door') + 1.0, ease.inOut);
      const p = swingPose(HIT_U + 1.4); p.headTurn = -1.2 * k; p.twist = -0.35 * k; p.arms = [0.6 - 0.3 * k, 0.4, 0.5 - 0.2 * k, 0.3, -0.1, -0.1];
      poseTesla(p, T_POS, T_YAW, false);
      // the police in the doorway with their lanterns
      const dz = lab.door.z, dx = lab.ROOM.x1;
      const inK = ramp(t, startOf('door') + 0.35, startOf('door') + 1.4, ease.out);
      for (let k2 = 0; k2 < 2; k2++) {
        const p2 = V3(dx + 0.9, 0, dz + (k2 ? -0.2 : 0.2)).lerp(k2 ? V3(3.6, 0, 1.55) : V3(4.6, 0, 2.4), inK).add(LP);
        ppl.set(IDX.cop + k2, { x: p2.x, y: p2.y, z: p2.z, yaw: Math.PI, scale: 1.02, ...walkPose(t * 6 + k2, 1 - inK), arms: [0.2, 0.3, 1.1 + 0.15 * k2, 0.55, 0.1, 0.2], headTilt: 0.1 });
        const lp = V3(0, -0.36, 0).applyMatrix4(ppl.handMat[IDX.cop + k2][1]); lp.y -= 0.1;
        lanterns[k2].position.copy(lp); lanterns[k2].intensity = 4.5;
        lanternMesh.setMatrixAt(k2, new THREE.Matrix4().makeTranslation(lp.x, lp.y, lp.z));
      }
      lanternMesh.count = 2; lanternMesh.instanceMatrix.needsUpdate = true;
    } else if (shot === 'dial') {
      // his right hand on the valve wheel
      const p = { ...DIAL_POSE, arms: DIAL_POSE.arms.slice() }; p.arms[1] += 0.05 * Math.sin(t * 2.2);
      poseTesla(p, DIAL_POS, DIAL_YAW, false);
    } else {
      // watching the machine
      const lean = shot === 'hookA' ? 0.05 + 0.03 * Math.sin(tau(t) * 2) : 0.08;
      if (shot !== 'hookC') poseTesla({ ...stand(2), arms: [0.15, 0.4, 0.2, 0.9, 0.1, 0.05], lean, headTilt: 0.2, headTurn: 0.0 }, V3(1.1, 0, 0.9), T_YAW, shot === 'hookA');
      if (shot === 'hookA' || shot === 'ret') {
        const tp = (Q.get('tp') || '-0.45,-0.22').split(',').map(Number);
        const p = swingPose(0); poseTesla({ ...p, headTilt: 0.25 + 0.04 * Math.sin(tau(t) * 1.3), lean: 0.06 }, V3(tp[0], 0, tp[1]), Math.atan2(-(MACH.z - tp[1]), MACH.x - tp[0]), true);
      }
    }
    // the hammer's own lights the scene a little in the hit
    void lampLight;
  }

  // ---------------------------------------------------------------- the street
  function updateStreet(t, shot) {
    scene.environment = streetEnv;
    scene.fog = new THREE.Fog(col('#0E1220'), 30, 160);
    const ta = shot === 'hookB' || shot === 'hookD' ? tau(t) : t;
    let q = 0, mode = 0, wake = 0.1, breakT = 1e4, glassT = -1, qf = 1.6;
    if (shot === 'hookB') { q = 0.45; wake = 0.6; breakT = startOf('hookB') - 0.6; glassT = t - startOf('hookB') + 0.9; }
    if (shot === 'hookD') { q = 0.22; wake = 0.85; breakT = -50; glassT = -1; }
    if (shot === 'est') { q = 0; wake = 0.0; }
    if (shot === 'sway') { q = 0.55 * ramp(t, startOf('sway') + 0.2, A.sways + 0.3); mode = 1; wake = 0.05; }
    if (shot === 'block') { q = 0.42 * ramp(t, startOf('block'), A.block, ease.in) + 0.08; wake = ramp(t, A.block - 0.2, A.people, ease.inOut) * 0.9 + 0.1; breakT = A.shook2 - 0.35; glassT = t - (A.shook2 - 0.25); }
    street.set({ t: ta, q, qf, mode, wake, breakT, glassT, qt: ta });
    moon.target.position.set(4, 0, -6); moon.position.set(34, 60, 44);
    // people
    const crowdOut = shot === 'block' ? (t - A.shook2 + 0.4) : shot === 'hookB' ? (t + 2.0) : shot === 'hookD' ? 9 : -99;
    if (crowdOut > -50) {
      for (let k = 0; k < DOORS.length; k++) {
        const d = DOORS[k], i = IDX.crowd + k, j = jit[i];
        const tt = crowdOut - d.delay;
        if (tt < 0 && shot !== 'hookD') continue;
        const run = Math.min(1, Math.max(0, tt) / 1.4);
        const z = lerp(d.z0, d.stopZ, ease.out(run));
        const moving = run < 1;
        const yaw = d.side < 0 ? -Math.PI / 2 : Math.PI / 2;     // facing the street, away from their door
        const pose = moving ? runPose(t * 9.5 + k, 0.9) : amazed(t, k, 1);
        // once out, they turn to look up at the lab
        const lookYaw = Math.atan2(-((LABB.z - 2) - z), (LABB.x0 + LABB.x1) / 2 - d.x);
        ppl.set(i, { x: d.x, y: 0, z, yaw: moving ? yaw : lerp(yaw, lookYaw, ramp(tt, 1.4, 2.2)), scale: j.sc, ...pose, headTilt: moving ? 0 : -0.35 });
      }
    }
    if (shot === 'hookD') {
      const s0 = startOf('hookD'), u = t - s0;
      for (let k = 0; k < 2; k++) {
        const x = -7.5 + u * 5.4 - k * 1.3, z = -3.6 + k * 1.1;
        const rp = runPose(t * 10 + k * 2.2, 1);
        ppl.set(IDX.cop + k, { x, y: 0, z, yaw: -0.25, scale: 1.02, ...rp, arms: [rp.arms[0], rp.arms[1], 0.75 + 0.12 * Math.sin(t * 10 + k * 2.2), 0.55, 0.1, 0.22] });
        // the lantern hangs from the right hand, swinging a little
        const lp = V3(0, -0.36, 0).applyMatrix4(ppl.handMat[IDX.cop + k][1]); lp.y -= 0.1;
        lanterns[k].position.copy(lp); lanterns[k].intensity = 4.5;
        lanternMesh.setMatrixAt(k, new THREE.Matrix4().makeTranslation(lp.x, lp.y, lp.z));
      }
      lanternMesh.count = 2; lanternMesh.instanceMatrix.needsUpdate = true;
    }
  }

  // ---------------------------------------------------------------- the park, the bridge
  function updatePark(t) {
    scene.environment = streetEnv; scene.fog = new THREE.Fog(col('#0E1220'), 20, 90);
    park.set({ angle: swingAngle(t) });
    const g = SETS.park.position, sw = park.seatWorld;
    // the child on the seat (sitting, holding the chains), the pusher behind (+x side is the camera's; he stands at -z)
    const a = swingAngle(t);
    ppl.set(IDX.child, { x: sw.x - 0.0, y: sw.y - 0.5 * 0.62 + 0.02, z: sw.z - 0.05, yaw: Math.PI / 2, scale: 0.62, sit: true, arms: [2.6, 0.2, 2.6, 0.2, 0.25, 0.25], headTilt: -a * 0.5, lean: -a * 0.6 });
    // the pusher: his hands meet the seat at the back extreme
    let push = 0; for (const tb of SW_BACK) push = Math.max(push, Math.exp(-((t - tb) * (t - tb)) / 0.03));
    let ampNow = 0.16; for (const tb of SW_BACK) ampNow += 0.15 * ramp(t, tb + 0.3, tb + 1.1, ease.inOut);
    ppl.set(IDX.pusher, { x: g.x + 0, y: 0, z: g.z - park.CH * Math.sin(ampNow) - 0.72, yaw: -Math.PI / 2, scale: 1.0, arms: [1.3 + 0.2 * push, 0.4 - 0.35 * push, 1.3 + 0.2 * push, 0.4 - 0.35 * push, -0.1, -0.1], lean: 0.05 + 0.15 * push, headTilt: 0.1 });
  }
  function updateBridge(t, shot) {
    scene.environment = dayEnv; scene.fog = new THREE.Fog(col('#C8D2DC'), 120, 900);
    const wave = shot === 'bridge' ? (t > A.felt - 1.2 ? t - (A.felt - 1.2) : -1) : t - (A.felt - 1.2);
    bridge.set({ t, wave, heat: shot === 'heat' ? 0.25 + 0.75 * ramp(t, A.because + 0.2, A.friction + 0.3) : 0.15, shake: shot === 'bridge' ? ramp(t, A.tuned, A.y2006) : 1, thermal: shot === 'heat' ? ramp(t, startOf('heat') + 0.1, startOf('heat') + 0.6, ease.inOut) : 0 });
    // people on the bridge: one at the far end with a hand on the railing
    const g = SETS.bridge.position;
    const felt = ramp(t, A.faraway - 0.2, A.faraway + 0.4);
    ppl.set(IDX.modern, { x: g.x + 24, y: g.y + 0.3, z: g.z + bridge.HW - 0.9, yaw: Math.PI / 2 + 0.3, ...amazed(t, 1, felt * (shot === 'bridge' ? 1 : 1)), arms: [0.3, 0.3, 1.2 - 0.3 * felt, 0.6, 0.1, 0.5] });
    ppl.set(IDX.modern + 1, { x: g.x - 6.5, y: g.y + 0.3, z: g.z + bridge.HW - 1.4, yaw: -Math.PI / 2 - 0.4, ...stand(1) });
    ppl.set(IDX.modern + 2, { x: g.x - 9.4, y: g.y + 0.3, z: g.z + bridge.HW - 1.6, yaw: 0.6, ...stand(2), arms: [0.6, 1.2, 0.2, 0.3, 0.1, 0.1] });
  }

  // ---------------------------------------------------------------- overlays
  function overlays(t, name) {
    const topOn = Math.max(
      fadeWin(t, A.shook - 0.1, A.with1 - 0.1), fadeWin(t, A.small - 0.2, A.andwhen - 0.15), fadeWin(t, A.y1898 - 0.2, A.andthe - 0.15),
      fadeWin(t, A.steam - 0.2, A.bolted - 0.3), fadeWin(t, A.sways - 0.2, A.each - 0.4), fadeWin(t, A.each - 0.3, A.shake - 0.15),
      fadeWin(t, A.shake, A.until + 0.8), fadeWin(t, A.told - 0.2, A.claim - 0.15), fadeWin(t, A.claimed - 0.3, A.truth - 0.15),
      fadeWin(t, A.only - 0.3, A.andwhen2 - 0.15), fadeWin(t, A.mythb - 0.2, A.yet - 0.15), fadeWin(t, A.yet - 0.1, A.because - 0.15),
      fadeWin(t, A.because - 0.1, A.end - 0.15));
    ov.place(el.scrim, 0, 0, { anchor: 'tl', opacity: 0.85 * topOn });
    // the hook: AS TESLA TOLD IT (all through the hook), NEW YORK 1898
    placeEl(el.told, 540, 286, fadeWin(t, A.shook - 0.1, endOf('hookE'), 0.3) * 0.95);
    placeEl(el.ny, 540, 370, fadeWin(t, A.shook - 0.1, A.with1 - 0.1), popScale(t, A.shook - 0.1));
    // pocket-sized: a dimension line under the machine
    placeEl(el.pocket, 540, 400, fadeWin(t, A.small - 0.2, A.andwhen - 0.15), popScale(t, A.small - 0.2));
    placeEl(el.pocketLab, 540, 480, fadeWin(t, A.pocket - 0.4, A.andwhen - 0.15));
    if (name === 'hookC') {
      const c = MACH.clone().add(LP);
      const a = toScreen(c.clone().add(V3(-0.08, -0.07, 0.05)), camera), b = toScreen(c.clone().add(V3(0.09, -0.07, 0.05)), camera);
      const k = ramp(t, A.small - 0.1, A.small + 0.5, ease.inOut);
      setLine(lines.dim, [a, { x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) }], fadeWin(t, A.small - 0.15, A.andwhen - 0.15));
    } else setLine(lines.dim, [{ x: 0, y: 0 }], 0);
    // 1898
    placeEl(el.year, 540, 390, fadeWin(t, A.y1898 - 0.2, A.andthe - 0.15), popScale(t, A.y1898 - 0.2));
    placeEl(el.yearLab, 540, 500, fadeWin(t, A.y1898 + 0.1, A.andthe - 0.15));
    placeEl(el.osc, 540, 380, fadeWin(t, A.steam - 0.2, A.bolted - 0.3), popScale(t, A.steam - 0.2));
    placeEl(el.oscLab, 540, 455, fadeWin(t, A.osc, A.bolted - 0.3));
    placeEl(el.steady, 540, 530, fadeWin(t, A.steady - 0.2, A.bolted - 0.3));
    // beat rings round the weight on each stroke (the cutaway)
    if (name === 'cut' && t > A.piston - 0.3) {
      const ph = machinePhase(name, t);
      const w = toScreen(MACH.clone().add(LP).add(V3(0.15, 0, 0)), camera);
      lines.rings.forEach((ln, k) => {
        const age = ((ph + k) % 3) / 1.2; const r = 40 + age * 260; const o = Math.max(0, 1 - age / 2.5) * fadeWin(t, A.piston - 0.3, endOf('cut'));
        const pts = []; for (let a = 0; a <= 40; a++) pts.push({ x: w.x + Math.cos(a / 40 * Math.PI * 2) * r, y: w.y + Math.sin(a / 40 * Math.PI * 2) * r * 0.9 });
        setLine(ln, pts, o * 0.8);
      });
    } else lines.rings.forEach((ln) => setLine(ln, [{ x: 0, y: 0 }], 0));
    // the iron beam
    if (name === 'bolt') {
      const o = fadeWin(t, A.beam - 0.3, endOf('bolt'));
      const p = toScreen(L3(-0.12, 2.3, FLANGE_Z), camera);
      placeEl(el.beam, p.x - 150, p.y - 60, o);
      setLine(lines.beam, [{ x: p.x - 150, y: p.y - 30 }, { x: p.x - 10, y: p.y }], o * 0.9);
    } else { placeEl(el.beam, 0, 0, 0); setLine(lines.beam, [{ x: 0, y: 0 }], 0); }
    // every building has its own rhythm
    placeEl(el.own, 540, 380, fadeWin(t, A.sways - 0.2, A.each - 0.4), popScale(t, A.sways - 0.2));
    placeEl(el.own2, 540, 455, fadeWin(t, A.rhythm - 0.2, A.each - 0.4));
    ov.place(el.exag, 1040, 1625, { anchor: 'r', opacity: ['sway', 'block', 'hookB'].includes(name) ? 0.75 : 0 });
    ov.place(el.recon, 1040, 1625, { anchor: 'r', opacity: name === 'paper' ? 0.75 : 0 });
    ov.place(el.therm, 1040, 1625, { anchor: 'r', opacity: name === 'heat' ? 0.75 * ramp(t, startOf('heat') + 0.2, startOf('heat') + 0.6) : 0 });
    // push in time (the swing)
    placeEl(el.push, 540, 380, fadeWin(t, A.each - 0.3, A.shake - 0.15), popScale(t, A.each - 0.3));
    placeEl(el.push2, 540, 455, fadeWin(t, A.adds - 0.2, A.shake - 0.15));
    el.plus.forEach((p, k) => {
      if (name !== 'swingS') { placeEl(p, 0, 0, 0); return; }
      const tb = SW_BACK[k]; const o = fadeWin(t, tb - 0.05, tb + 0.6, 0.12);
      const s = toScreen(park.seatWorld.clone().add(V3(0, 0.25, -0.35)), camera);
      placeEl(p, s.x, s.y - 30 * ramp(t, tb, tb + 0.6), o, popScale(t, tb));
    });
    // the two beats coming together
    const wOn = name === 'dial' ? fadeWin(t, startOf('dial') + 0.1, endOf('dial') + 0.2) : 0;
    if (wOn > 0) drawWaves(t);
    waveCv.style.opacity = wOn; waveCv.style.transform = 'translate(90px, 300px)';
    const lock = ramp(t, A.until - 0.5, A.until + 0.15, ease.inOut);
    placeEl(el.mach, 540, 300 + 80, wOn * (1 - lock)); placeEl(el.bld, 540, 300 + 250, wOn * (1 - lock));
    placeEl(el.inTime, 540, 650, wOn * lock, popScale(t, A.until));
    // the quote
    placeEl(el.quote, 540, 420, fadeWin(t, A.told - 0.2, A.claim - 0.15), popScale(t, A.told - 0.2));
    placeEl(el.quoteLab, 540, 540, fadeWin(t, A.told + 0.2, A.claim - 0.15));
    placeEl(el.claim, 540, 380, fadeWin(t, A.claimed - 0.3, A.truth - 0.15), popScale(t, A.claimed - 0.3));
    placeEl(el.claim2, 540, 455, fadeWin(t, A.bring - 0.1, A.truth - 0.15));
    placeEl(el.gap, 540, 380, fadeWin(t, A.only - 0.3, A.andwhen2 - 0.15), popScale(t, A.only - 0.3));
    placeEl(el.gapLab, 540, 470, fadeWin(t, A.decades - 0.2, A.andwhen2 - 0.15));
    placeEl(el.test, 540, 380, fadeWin(t, A.mythb - 0.2, A.yet - 0.15), popScale(t, A.mythb - 0.2));
    placeEl(el.testLab, 540, 455, fadeWin(t, A.tuned - 0.1, A.felt - 0.3));
    placeEl(el.felt, 540, 455, fadeWin(t, A.felt - 0.1, A.yet - 0.15));
    placeEl(el.hold, 540, 390, fadeWin(t, A.never - 0.2, A.because - 0.15), popScale(t, A.never - 0.2));
    placeEl(el.holdLab, 540, 480, fadeWin(t, A.never + 0.2, A.because - 0.15));
    placeEl(el.heat, 540, 380, fadeWin(t, A.because - 0.1, A.end - 0.15), popScale(t, A.mostly - 0.1));
    placeEl(el.heatLab, 540, 455, fadeWin(t, A.friction - 0.3, A.end - 0.15));
    placeEl(el.reso, 540, 300, fadeWin(t, A.resonance - 0.2, A.but - 0.1) * 0.9);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push(m.type + ': ' + (p.diagnostics.fragmentShader.log || p.diagnostics.vertexShader.log || p.diagnostics.programLog).slice(0, 400)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; },
    strike: () => window.__strike,
  };
  const fastShots = ['hookA', 'hookB', 'hookC', 'hookD', 'hookE', 'block', 'hammer', 'dial', 'ret'];
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.03, vignette: 0.34, exposure: 1.0, bloom: 0.2, bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      const sh = shotAt(t)[0];
      if (fastShots.includes(sh) || sh === 'cut') return Math.max(1, Number(Q.get('blur') ?? 3));
      return 1;
    },
    look(t) {
      const sh = shotAt(t)[0];
      const exp = { street: 1.5, park: 1.45, tower: 1.0, paper: 0.92, bridge: 0.95, lab: 1.25 }[setOf(sh)];
      const o = { exposure: exp };
      // depth of field on the close shots, focused where the camera looks
      const DOF = { hookC: [0.25, 8], cut: [0.25, 7], bolt: [0.3, 6], paper: [0.2, 7] }[sh];
      if (DOF) { const c = cameraFor(sh, t); o.dof = { focus: c.pos.distanceTo(c.tgt), range: DOF[0], max: DOF[1] }; }
      return o;
    },
  };
}

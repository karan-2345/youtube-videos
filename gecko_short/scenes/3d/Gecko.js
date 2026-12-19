// scenes/3d/Gecko.js -- "how geckos walk upside down without glue" as one 3D world, cut and dissolved on the words:
//   room    a warm room at night: a tokay gecko hanging from the ceiling by one toe between two bare bulbs (the hook
//           and the finale, which loop into each other), the toe at the ceiling in macro, the gecko holding a 130 kg
//           weight, a foot peeling its toes in slow motion, the gecko walking and shedding dust.
//   micro   the contact zone at 10 um scale: a forest of setae between the toe's lamella and the rough ceiling, a
//           human hair for scale, the hairs tilting past 30 degrees and letting go.
//   nano    one hair's tip fanning into hundreds of spatulae that hug the bumps of the ceiling.
//   mol     the molecules of a spatula and of the ceiling, their electron clouds sloshing, the van der Waals tug.
//   iss     a gecko gripper on a free-flying robot inside a space station.
// Everything is a pure function of t; the finale lands exactly on frame 0.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { buildGecko, LEGS } from '/scenes/3d/lib/gecko.js';
import { makeGait, makeHang, straightPath, LF, RF, LH, RH } from '/scenes/3d/lib/gait.js';
import { buildRoom, buildWeight, roomEnv, CEIL, LAMP } from '/scenes/3d/lib/room.js';
import { buildMicro } from '/scenes/3d/lib/micro.js';
import { buildNano } from '/scenes/3d/lib/nano.js';
import { buildMol } from '/scenes/3d/lib/mol.js';
import { buildIss } from '/scenes/3d/lib/iss.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/** A C1 camera rig: keys { t, tgt:[3], dir:[3] (target -> camera), d (distance), fov }, Hermite on each channel,
 *  distance in log space so zooms over many scales move evenly. */
function makeRig(keys) {
  const ch = (k) => [...k.tgt, ...k.dir, Math.log(k.d), k.fov ?? 34, k.roll ?? 0];
  const vals = keys.map(ch), ts = keys.map((k) => k.t), n = keys.length;
  const tan = vals.map((v, i) => v.map((_, c) => (i === 0 || i === n - 1 ? 0 : (vals[i + 1][c] - vals[i - 1][c]) / (ts[i + 1] - ts[i - 1]))));
  return (t) => {
    let i = 0;
    if (t <= ts[0]) i = 0; else if (t >= ts[n - 1]) i = n - 2; else while (i < n - 2 && t > ts[i + 1]) i++;
    const h = ts[i + 1] - ts[i], s = clamp01((t - ts[i]) / h);
    const h00 = 2 * s * s * s - 3 * s * s + 1, h10 = s * s * s - 2 * s * s + s, h01 = -2 * s * s * s + 3 * s * s, h11 = s * s * s - s * s;
    const v = vals[i].map((a, c) => h00 * a + h10 * h * tan[i][c] + h01 * vals[i + 1][c] + h11 * h * tan[i + 1][c]);
    const tgt = V3(v[0], v[1], v[2]), dir = V3(v[3], v[4], v[5]).normalize(), d = Math.exp(v[6]);
    return { tgt, pos: tgt.clone().addScaledVector(dir, d), fov: v[7], roll: v[8], d };
  };
}
const keyFromPos = (t, pos, tgt, fov = 34) => { const d = pos.clone().sub(tgt); return { t, tgt: tgt.toArray(), dir: d.clone().normalize().toArray(), d: d.length(), fov }; };

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const qn = (k, d) => Number(Q.get(k) ?? d);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, W / HH, 0.002, 60);
  const camera2 = new THREE.PerspectiveCamera(34, W / HH, 0.002, 60);
  scene.add(camera, camera2);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const shotIdx = (t) => { let i = 0; for (let k = 0; k < CUTS.length; k++) if (t >= CUTS[k][1]) i = k; return i; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);

  // ================================================================== sets
  const SETS = { room: new THREE.Group(), micro: new THREE.Group(), nano: new THREE.Group(), mol: new THREE.Group(), iss: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.micro.position.set(0, -1000, 0); SETS.nano.position.set(300, -1000, 0); SETS.mol.position.set(600, -1000, 0); SETS.iss.position.set(-400, -1000, 0);
  const setOf = { hang: 'room', toe: 'room', setae: 'micro', spat: 'nano', mol: 'mol', one: 'nano', out: 'micro', hold: 'room', peelm: 'room', tilt: 'micro', clean: 'room', iss: 'iss', finale: 'room' };
  // cross-dissolves at the cuts between sets: half-widths (s)
  const DIS = { setae: 0.45, spat: 0.4, mol: 0.45, one: 0.35, out: 0.3, hold: 0.4, tilt: 0.35, clean: 0.35, iss: 0.4, finale: 0.4 };

  // ---------------------------------------------------------------- room + gecko
  const room = buildRoom({ D }); SETS.room.add(room.group);
  const ENV = { room: roomEnv(renderer) };
  const gk = buildGecko({});
  window.geckoInfo = { verts: gk.nverts, ms: gk.tBuild };
  const SC = 0.1;
  const frame = new THREE.Group();                 // the gecko's surface frame on the ceiling: +y (away from it) = down
  frame.quaternion.setFromAxisAngle(V3(1, 0, 0), Math.PI);
  frame.scale.setScalar(SC);
  frame.add(gk.group);
  SETS.room.add(frame);
  const gait = makeGait(gk, {});
  const hang = makeHang(gk, gait, { leg: RF, toe: 2, lean: qn('lean', -0.15), turn: qn('turn', 0.45) });
  const NECK = qn('neck', -1.1), HROLL = qn('hroll', -0.8);
  const toWorld = (p, out = V3(0, 0, 0)) => out.copy(p).applyMatrix4(frame.matrixWorld);

  // ---- the finale run and the drop, continuous into the hook through tau
  const T_STOP = 65.25 - D, T_DEC = 0.55, V_RUN = 2.4;
  const C_STOP = 9.06, D_STOP = C_STOP * gait.stride;
  const finPath = straightPath(V3(-D_STOP, 0, 0), 0);
  const dRun = (u) => { const x = T_STOP - u; const g = x <= 0 ? 0 : x < T_DEC ? x * x / (2 * T_DEC) : x - T_DEC / 2; return D_STOP - V_RUN * g; };
  const standAt = (u) => gait.walk(D_STOP, finPath, u, { amp: 0 });
  const padRest = hang({ stand: standAt(0), x: 1, t: 0 }).pad;
  frame.position.set(-padRest.x * SC, CEIL, padRest.z * SC);       // the hanging toe's pad at world (0, CEIL, 0)
  frame.updateMatrixWorld(true);
  const T_DROP = 66.0 - D;                                          // the fall begins (tau time)
  const T_REL = [T_DROP - 0.16, T_DROP - 0.1, T_DROP - 0.05];
  function finaleState(t) {
    const u = tau(t);
    if (u < T_REL[0] - 0.05) {
      const d = dRun(u), sp = V_RUN * clamp01((T_STOP - u) / T_DEC);
      return gait.walk(d, finPath, u, { amp: clamp01(sp / V_RUN) });
    }
    const rel = T_REL.map((r) => clamp01((u - r) / 0.3));
    const look = 0.4 * Math.sin(u * 0.5 + 0.4) * sstep(0.6, 2.5, u - T_DROP);
    return hang({ stand: standAt(u), x: u - T_DROP, rel, t: u, look, neck: NECK, headRoll: HROLL });
  }
  // ---- slow walk into the slow-motion peel (the right front foot), and the walk that sheds dust
  const cKeys = (keys) => { const r = makeRig(keys.map(([t, c]) => ({ t, tgt: [c, 0, 0], dir: [1, 0, 0], d: 1 }))); return (t) => r(t).tgt.x; };
  const peelC = cKeys([[45.75, C_STOP], [47.3, 10.0], [49.3, 10.16], [50.4, 10.36]]);
  const cleanD = (t) => D_STOP + (t - 57.16) * 1.45 + 0.3;
  function roomState(t, shot) {
    if (shot === 'hold') return { ...standAt(t), glow: 1 };
    if (shot === 'peelm') return gait.walk(peelC(t) * gait.stride, finPath, t, { amp: 0.3, peelMax: 1.1 });
    if (shot === 'clean') return gait.walk(cleanD(t), finPath, t, { amp: 0.8 });
    return finaleState(t);
  }
  window.dbgPose = (t, shot) => roomState(t, shot);

  // ---- the 130 kg weight on a line from a harness round the gecko's waist
  const weight = buildWeight();
  SETS.room.add(weight.group);
  const harness = new THREE.Mesh(new THREE.TorusGeometry(0.108, 0.011, 10, 48), new THREE.MeshStandardMaterial({ color: '#E8B030', roughness: 0.65 }));
  harness.rotation.y = Math.PI / 2;
  gk.bones[gk.SPINE[1]].add(harness);
  const lineMat = new THREE.MeshStandardMaterial({ color: '#D8D2C4', roughness: 0.6 });
  const line = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 1, 8), lineMat);
  SETS.room.add(line);
  const WEIGHT_Y = CEIL - 0.55;
  function poseWeight(t, on) {
    weight.group.visible = on > 0.001; line.visible = harness.visible = on > 0.001;
    if (!on) return;
    gk.group.updateMatrixWorld(true);
    const top = V3(0, 0, 0); gk.bones[gk.SPINE[1]].localToWorld(top); top.y -= 0.011;
    const sw = 0.035 * Math.sin(1.9 * t) * Math.exp(-0.25 * (t - startOf('hold'))), sw2 = 0.02 * Math.sin(1.3 * t + 1);
    const ring = V3(top.x + sw, WEIGHT_Y + weight.ringY, top.z + sw2);
    weight.group.position.set(ring.x, WEIGHT_Y, ring.z);
    weight.group.rotation.set(sw2 * 0.6, 0.4 + 0.12 * Math.sin(0.7 * t), -sw * 0.6);
    const mid = top.clone().add(ring).multiplyScalar(0.5), len = top.distanceTo(ring);
    line.position.copy(mid); line.scale.set(1, len, 1);
    line.quaternion.setFromUnitVectors(V3(0, 1, 0), top.clone().sub(ring).normalize());
    weight.setOpacity(on);
  }

  // ---- dust shed by the feet while walking (deterministic: a few motes per step, falling and glinting)
  const NDUST = 900;
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(NDUST * 3), 3));
  dustGeo.setAttribute('aA', new THREE.Float32BufferAttribute(new Float32Array(NDUST), 1));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uSize: { value: 1 } },
    vertexShader: `attribute float aA; varying float vA; uniform float uSize;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); vA = aA; gl_Position = projectionMatrix * mv;
        gl_PointSize = mv.z > -0.02 ? 0. : min(40., uSize * 0.0022 * 1100. / -mv.z); }`,
    fragmentShader: `varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d);
      float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(vec3(1.0, 0.86, 0.66) * a * vA * 3.0, 1.); }`,
  });
  const dust = new THREE.Points(dustGeo, dustMat); dust.frustumCulled = false; SETS.room.add(dust);
  const dustSeed = Array.from({ length: NDUST }, (_, i) => { const r = (k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }; return [r(1), r(2), r(3), r(4), r(5)]; });
  function poseDust(t, on) {
    dust.visible = on;
    if (!on) return;
    const pos = dustGeo.attributes.position.array, al = dustGeo.attributes.aA.array;
    // each mote belongs to a foot and a step; it leaves the toes as that foot lifts
    for (let i = 0; i < NDUST; i++) {
      const [r1, r2, r3, r4, r5] = dustSeed[i];
      const foot = i % 4, step = Math.floor(r1 * 14) - 6 + Math.round(C_STOP);
      const dLift = (step + gait.duty + (foot === LF || foot === RH ? 0 : -0.5)) * gait.stride;     // d at that lift
      const tl = 57.16 + (dLift - (D_STOP + 0.3)) / 1.45 + r2 * 0.12;
      const age = t - tl;
      if (age < 0 || age > 2.2) { al[i] = 0; pos[i * 3 + 1] = -50; continue; }
      const pl = gait.plant(foot, step, finPath).P;
      const w = toWorld(V3(pl.x + (r3 - 0.5) * 0.12, 0.01, pl.z + (r4 - 0.5) * 0.12));
      pos[i * 3] = w.x + (r3 - 0.5) * 0.03 * age + 0.004 * Math.sin(age * 5 + i);
      pos[i * 3 + 1] = w.y - 0.5 * 0.55 * age * age - 0.01 * age;
      pos[i * 3 + 2] = w.z + (r4 - 0.5) * 0.03 * age;
      al[i] = (0.35 + 0.65 * r5) * Math.min(1, age * 8) * (1 - age / 2.2) * (0.6 + 0.4 * Math.sin(age * 9 + i * 3));
    }
    dustGeo.attributes.position.needsUpdate = true; dustGeo.attributes.aA.needsUpdate = true;
  }

  // ---------------------------------------------------------------- the other sets
  const micro = buildMicro({ D, A }); SETS.micro.add(micro.group); ENV.micro = micro.env?.(renderer);
  const nano = buildNano({ D, A }); SETS.nano.add(nano.group); ENV.nano = nano.env?.(renderer);
  const mol = buildMol({ D, A }); SETS.mol.add(mol.group); ENV.mol = mol.env?.(renderer);
  const iss = buildIss({ D, A, renderer }); SETS.iss.add(iss.group); ENV.iss = iss.env;

  // ================================================================== cameras
  const anchorW = toWorld(padRest, V3(0, 0, 0));
  // the gripping toe in the world: its pad on the ceiling, the toe pointing along TD; N = the side we see it from
  const TD = V3(0.848, 0, 0.53), TN = V3(-0.53, 0, 0.848);
  const EDGE = anchorW.clone().addScaledVector(TN, 0.002).addScaledVector(TD, 0.004).add(V3(0, -0.0006, 0));
  const dirN = (y) => TN.clone().add(V3(0, y, 0)).normalize().toArray();
  const hookRig = makeRig([
    keyFromPos(-4.6, V3(0.037, 2.352, 0.6), V3(-0.002, 2.548, 0)),
    keyFromPos(0.0, V3(0.03, 2.36, 0.55), V3(0, 2.527, 0)),
    keyFromPos(2.9, V3(0.025, 2.375, 0.47), V3(0, 2.535, 0)),
    { t: 5.7, tgt: [-0.008, 2.567, 0], dir: V3(-0.15, -0.35, 0.92).normalize().toArray(), d: 0.19, fov: 34 },
    { t: 8.7, tgt: EDGE.toArray(), dir: dirN(-0.2), d: 0.032, fov: 34 },
    { t: 11.2, tgt: EDGE.toArray(), dir: dirN(-0.12), d: 0.0085, fov: 34 },
    { t: 12.6, tgt: EDGE.toArray(), dir: dirN(-0.1), d: 0.0028, fov: 34 },
  ]);
  const holdRig = (t) => {
    const r = toWorld(gk.mp[gk.ROOT].clone(), V3(0, 0, 0));
    return makeRig([
      { t: 40.5, tgt: r.toArray(), dir: V3(0.15, -1, 0.35).normalize().toArray(), d: 0.16, fov: 34 },
      { t: 42.6, tgt: r.clone().add(V3(0, -0.24, 0)).toArray(), dir: V3(0.3, -0.42, 0.85).normalize().toArray(), d: 1.6, fov: 34 },
      { t: 45.4, tgt: r.clone().add(V3(0, -0.3, 0)).toArray(), dir: V3(0.36, -0.38, 0.85).normalize().toArray(), d: 1.9, fov: 34 },
      { t: 46.5, tgt: r.clone().add(V3(0, -0.28, 0)).toArray(), dir: V3(0.36, -0.38, 0.85).normalize().toArray(), d: 1.75, fov: 34 },
    ])(t);
  };
  // the peel: macro of the right front foot from in front, outside and below
  const peelPlant = () => { const n = Math.floor(10.0 + 0.5); return gait.plant(RF, n, finPath).P; };
  const peelRig = (() => {
    const pW = toWorld(peelPlant().clone(), V3(0, 0, 0));
    return makeRig([
      { t: 45.6, tgt: pW.clone().add(V3(0.0, -0.02, 0)).toArray(), dir: V3(0.35, -0.5, 0.8).normalize().toArray(), d: 0.17, fov: 34 },
      { t: 47.2, tgt: pW.clone().add(V3(0.004, -0.006, 0.004)).toArray(), dir: V3(0.3, -0.13, 1).normalize().toArray(), d: 0.06, fov: 34 },
      { t: 50.4, tgt: pW.clone().add(V3(0.006, -0.008, 0.004)).toArray(), dir: V3(0.2, -0.12, 1).normalize().toArray(), d: 0.052, fov: 34 },
    ]);
  })();
  function trackCam(st, off, look = V3(0.03, 0.01, 0)) {
    const rw = toWorld(st.root.pos, V3(0, 0, 0));
    return { pos: rw.clone().add(off), tgt: rw.clone().add(look), fov: 34 };
  }
  function cameraFor(name, t) {
    switch (name) {
      case 'hang': case 'toe': return hookRig(t);
      case 'hold': return holdRig(t);
      case 'peelm': return peelRig(t);
      case 'clean': { const c = trackCam(roomState(t, 'clean'), V3(-0.06, -0.2, 0.3)); return c; }
      case 'finale': {
        const c = trackCam(finaleState(t), V3(-0.05, -0.24, 0.46));
        const h = hookRig(tau(t)), m = sstep(T_STOP + D - 0.6, T_DROP + D + 1.0, t);
        return { pos: c.pos.lerp(h.pos, m), tgt: c.tgt.lerp(h.tgt, m), fov: 34 };
      }
      case 'setae': case 'out': case 'tilt': return micro.camera(name, t);
      case 'spat': case 'one': return nano.camera(name, t);
      case 'mol': return mol.camera(name, t);
      case 'iss': return iss.camera(name, t);
    }
    return hookRig(0);
  }
  const setPos = (set) => SETS[set].position;
  function applyCam(cam, c, set) {
    const off = setPos(set);
    cam.position.copy(c.pos).add(off); cam.up.set(0, 1, 0); cam.lookAt(c.tgt.clone().add(off));
    if (c.roll) cam.rotateZ(c.roll);
    const d = c.pos.distanceTo(c.tgt);
    cam.fov = c.fov ?? 34;
    cam.near = c.near ?? Math.max(0.00005, Math.min(0.05, d * 0.06));
    cam.far = c.far ?? Math.max(5, d * 900);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
  }

  // ================================================================== update
  const sets = Object.keys(SETS);
  let active = ['room', null], curShots = ['hang', null];
  function show(which) { for (const k of sets) SETS[k].visible = which.includes(k); }
  /** Which shots are on screen at frame time ft: [shot] or [outgoing, incoming, m] in a dissolve. */
  function shotsAt(ft) {
    const i = shotIdx(ft), name = CUTS[i][0];
    const w = DIS[name];
    if (w && ft < CUTS[i][1] + w && i > 0) return [CUTS[i - 1][0], name, sstep(CUTS[i][1] - w, CUTS[i][1] + w, ft)];
    const nx = CUTS[i + 1];
    if (nx && DIS[nx[0]] && ft > nx[1] - DIS[nx[0]]) return [name, nx[0], sstep(nx[1] - DIS[nx[0]], nx[1] + DIS[nx[0]], ft)];
    return [name];
  }
  function poseSet(set, shot, t) {
    if (set === 'room') {
      room.update(t);
      const st = roomState(t, shot);
      gk.pose(st);
      gk.mat.userData.U.uGlow.value = shot === 'hold' ? 1.6 * sstep(A.every - 0.1, A.grabbed + 0.2, t) * (1 - sstep(45.7, 46.3, t)) : 0;
      frame.updateMatrixWorld(true);
      poseWeight(t, shot === 'hold' ? 1 - sstep(45.75, 46.3, t) : 0);
      poseDust(t, shot === 'clean' || (shot === 'iss'));
    } else if (set === 'micro') micro.update(shot, t);
    else if (set === 'nano') nano.update(shot, t);
    else if (set === 'mol') mol.update(shot, t);
    else if (set === 'iss') iss.update(shot, t);
  }
  let mixM = 0;
  function update(t, o = {}) {
    const ft = o.frameT ?? t;
    const sh = shotsAt(ft);
    const a = sh[0], b = sh.length > 1 ? sh[1] : null;
    mixM = sh.length > 1 ? sh[2] : 0;
    curShots = [a, b];
    active = [setOf[a], b ? setOf[b] : null];
    if (b && active[1] === active[0]) { active[1] = null; curShots[1] = null; mixM = 0; }
    show(active.filter(Boolean));
    poseSet(active[0], a, t);
    if (active[1]) poseSet(active[1], b, t);
    let ca = cameraFor(a, t);
    if (Q.has('cam')) { const v = Q.get('cam').split(',').map(Number); ca = { pos: V3(v[0], v[1], v[2]), tgt: V3(v[3], v[4], v[5]), fov: v[6] || 34 }; }
    applyCam(camera, ca, active[0]);
    if (active[1]) applyCam(camera2, cameraFor(b, t), active[1]);
    scene.environment = ENV[active[0]] || null;
    overlays(ft, a, b, mixM);
  }
  function select(i) {
    if (i < 0) { show(active.filter(Boolean)); scene.environment = ENV[active[0]] || null; return; }
    show([active[i]]); scene.environment = ENV[active[i]] || null;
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
    title1: ov.el('HOW IS IT', 't mid2'), title2: ov.el('NOT FALLING?', 't title amb'),
    ring: ov.el('', 'ring'), toe: ov.el('1 TOE', 't big amb'),
    noglue: ov.el('<span class="strk">GLUE</span>', 't mid'), nosuck: ov.el('<span class="strk">SUCTION</span>', 't mid'),
    hairs: ov.el('500,000', 't xl amb'), hairsLab: ov.el('HAIRS ON EVERY FOOT', 't lab2'),
    thin: ov.el('10× THINNER', 't big'), thinLab: ov.el('THAN ONE HUMAN HAIR', 't lab2'),
    tips: ov.el('HUNDREDS', 't big amb'), tipsLab: ov.el('OF TINIER TIPS ON EACH HAIR', 't lab2'),
    vdw: ov.el('VAN DER WAALS', 't title cool'), vdwLab: ov.el('FORCE', 't mid cool'),
    nothing: ov.el('ALMOST NOTHING', 't mid'),
    count: ov.el('1', 't big amb'), countLab: ov.el('TINY TIPS PULLING, ON FOUR FEET', 't lab2'),
    kg: ov.el('130 kg', 't xl amb'), kgLab: ov.el('IN THEORY · ABOUT 2 ADULTS', 't lab2'),
    deg: ov.el('30°', 't xl hot'), degLab: ov.el('TILT PAST IT AND IT LETS GO', 't lab2'),
    clean: ov.el('SELF-CLEANING', 't mid good'),
    space: ov.el('TESTED IN SPACE', 't mid cool'), spaceLab: ov.el('GECKO GRIPPER · SPACE STATION', 't lab2'),
    notscale: ov.el('NOT TO SCALE', 't lab2'),
    elec: ov.el('ELECTRONS', 't lab2'),
    sg: [0, 1, 2, 3].map(() => { const d = ov.el('', 't mid2'); d.style.fontSize = '76px'; return d; }),
  };
  const ln = { toe: ov.line(P.accent, 4) };
  if (Q.has('cover')) document.getElementById('overlay').style.display = 'none';
  const vis = (s) => curShots.includes(s);
  function overlays(t, a, b, m) {
    const Y1 = 360, Y2 = 480;
    const titleOn = Math.max(1 - ramp(t, A.single - 0.45, A.single - 0.1), ramp(t, A.molecules4 + 0.25, D - 0.3));
    const tops = [titleOn, fadeWin(t, A.single - 0.5, A.because1 - 0.1), fadeWin(t, A.million - 0.2, A.ten - 0.1), fadeWin(t, A.ten - 0.15, endOf('setae') - 0.3),
      fadeWin(t, A.hundreds1 - 0.2, A.soft - 0.1), fadeWin(t, A.van - 0.2, endOf('mol')), fadeWin(t, A.nothing - 0.2, A.but1), fadeWin(t, A.millions - 0.2, endOf('out')),
      fadeWin(t, A.kg - 0.2, endOf('hold')), fadeWin(t, A.tilts - 0.6, endOf('tilt')), fadeWin(t, A.clean - 0.2, endOf('clean')), fadeWin(t, A.tested - 0.25, endOf('iss'))];
    ov.place(el.plate, 0, 0, { anchor: 'tl', opacity: 0.75 * Math.max(...tops) });
    place(el.title1, 540, 330, titleOn);
    place(el.title2, 540, 445, titleOn, t > D * 0.5 ? popScale(t, A.molecules4 + 0.25) : null);
    // hook: one toe, no glue, no suction
    const oToe = fadeWin(t, A.single - 0.1, A.because1 - 0.1);
    place(el.toe, 540, 400, oToe, popScale(t, A.single - 0.1));
    if (oToe > 0 && vis('hang')) {
      const c = toScreen(anchorW.clone().add(V3(0.002, -0.004, 0.004)), camera);
      const k = ramp(t, A.single - 0.1, A.single + 0.35, ease.out);
      ov.place(el.ring, c.x, c.y, { anchor: 'c', opacity: oToe }); el.ring.style.transform += ` scale(${lerp(2.0, 0.62, k).toFixed(3)})`;
      setLine(ln.toe, [{ x: 540, y: 470 }, { x: c.x, y: c.y - 70 * 0.62 }], oToe * k);
    } else { el.ring.style.opacity = 0; hideLine(ln.toe); }
    const oG = fadeWin(t, A.glue - 0.15, A.because1 - 0.1), oS = fadeWin(t, A.suction - 0.15, A.because1 - 0.1);
    place(el.noglue, 790, 1000, oG, popScale(t, A.glue - 0.15)); el.noglue.firstChild.style.setProperty('--k', ramp(t, A.glue, A.glue + 0.3, ease.out).toFixed(3));
    place(el.nosuck, 790, 1110, oS, popScale(t, A.suction - 0.15)); el.nosuck.firstChild.style.setProperty('--k', ramp(t, A.suction, A.suction + 0.3, ease.out).toFixed(3));
    // zoom: half a million hairs, ten times thinner
    place(el.hairs, 540, Y1, fadeWin(t, A.million - 0.2, A.ten - 0.1), popScale(t, A.million - 0.2));
    place(el.hairsLab, 540, Y2 + 20, fadeWin(t, A.million - 0.1, A.ten - 0.1));
    place(el.thin, 540, Y1, fadeWin(t, A.ten - 0.15, endOf('setae') - 0.3), popScale(t, A.ten - 0.15));
    place(el.thinLab, 540, Y2, fadeWin(t, A.ten - 0.05, endOf('setae') - 0.3));
    // tips
    place(el.tips, 540, Y1, fadeWin(t, A.hundreds1 - 0.2, A.soft - 0.1), popScale(t, A.hundreds1 - 0.2));
    place(el.tipsLab, 540, Y2, fadeWin(t, A.hundreds1 - 0.1, A.soft - 0.1));
    // van der Waals
    place(el.vdw, 540, Y1, fadeWin(t, A.van - 0.2, endOf('mol')), popScale(t, A.van - 0.2));
    place(el.vdwLab, 540, Y2 + 10, fadeWin(t, A.force - 0.2, endOf('mol')));
    // sum: one tip, hundreds of millions, 130 kg
    place(el.nothing, 540, Y1 + 20, fadeWin(t, A.nothing - 0.2, A.but1), popScale(t, A.nothing - 0.2));
    const ck = ramp(t, A.but1 + 0.1, A.addup + 0.35, ease.inOut);
    const cv = Math.exp(lerp(0, Math.log(8e8), ck));
    el.count.textContent = cv < 1000 ? `${Math.round(cv)}` : cv < 1e6 ? `${Math.round(cv / 1000)},000` : ck < 1 ? `${Math.round(cv / 1e6)} MILLION` : '800 MILLION+';
    place(el.count, 540, Y1, fadeWin(t, A.but1, endOf('out') + 0.1), ck >= 1 ? popScale(t, A.addup + 0.35) : null);
    place(el.countLab, 540, Y2 + 10, fadeWin(t, A.but1, endOf('out') + 0.1));
    place(el.kg, 540, Y1, fadeWin(t, A.kg - 0.2, endOf('hold')), popScale(t, A.kg - 0.2));
    place(el.kgLab, 540, Y2 + 10, fadeWin(t, A.kg, endOf('hold')));
    // peel: 30 degrees
    // the hero hair's angle, live, until it passes 30 degrees and lets go
    const live = vis('tilt') && t < A.deg30 - 0.03;
    const dg = live ? Math.min(29, Math.floor(micro.heroGeom(t).deg)) : 30;
    el.deg.textContent = `${dg}°`; el.deg.className = live ? 't xl amb' : 't xl hot';
    place(el.deg, 540, Y1, fadeWin(t, A.tilts - 0.6, endOf('tilt')), live ? null : popScale(t, A.deg30 - 0.03));
    place(el.degLab, 540, Y2 + 10, fadeWin(t, A.deg30 - 0.1, endOf('tilt')));
    // tech
    place(el.clean, 540, Y1 + 20, fadeWin(t, A.clean - 0.2, endOf('clean')), popScale(t, A.clean - 0.2));
    place(el.space, 540, Y1, fadeWin(t, A.tested - 0.25, endOf('iss')), popScale(t, A.tested - 0.25));
    place(el.spaceLab, 540, Y2, fadeWin(t, A.tested - 0.1, endOf('iss')));
    // the molecules: label the electrons, then mark where they crowd (-) and where they thin out (+) on the hero pair
    if (vis('mol') && t > A.electrons - 0.3 && t < A.tug + 0.6) {
      const h = mol.heroInfo(t), off = SETS.mol.position;
      const ca = toScreen(h.a.clone().add(off), camera), cb = toScreen(h.b.clone().add(off), camera);
      const oE = fadeWin(t, A.electrons - 0.1, A.always + 0.1);
      place(el.elec, ca.x + 250, ca.y + 150, oE);
      const oS = fadeWin(t, A.shifting - 0.3, A.tug + 0.5) * Math.min(1, Math.abs(h.sh) / 0.12);
      const dn = h.sh < 0;                     // electrons pushed down: crowd at the bottom of each atom
      const pxA = Math.abs(toScreen(h.a.clone().add(off).add(new THREE.Vector3(h.ra, 0, 0)), camera).x - ca.x);
      const pxB = Math.abs(toScreen(h.b.clone().add(off).add(new THREE.Vector3(h.rb, 0, 0)), camera).x - cb.x);
      const spots = [[cb, pxB, dn ? 1 : -1, '−'], [cb, pxB, dn ? -1 : 1, '+'], [ca, pxA, dn ? 1 : -1, '−'], [ca, pxA, dn ? -1 : 1, '+']];
      spots.forEach(([c, px, sy, txt], i) => {
        const d = el.sg[i]; d.textContent = txt; d.className = txt === '−' ? 't mid2 hot' : 't mid2 cool'; d.style.fontSize = '76px';
        place(d, Math.min(1010, c.x + px * 1.35), c.y + sy * px * 0.75, oS);
      });
    } else { el.elec.style.opacity = 0; el.sg.forEach((d) => (d.style.opacity = 0)); }
    // not to scale, in the micro and nano worlds
    const nts = Math.max(...['setae', 'spat', 'one', 'out', 'tilt'].map((s) => (curShots[0] === s ? 1 - (curShots[1] ? m : 0) : curShots[1] === s ? m : 0)));
    place(el.notscale, 540, 1640, 0.75 * nts);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const mm of [].concat(o.material)) { const p = renderer.properties.get(mm).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotsAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(4)), tgt: c.tgt.toArray().map((v) => +v.toFixed(4)) }; },
    shots: (t) => shotsAt(t),
  };
  const SS = Number(Q.get('ss') || 1.5);
  return {
    scene, camera, camera2, update, select,
    post: Q.has('nopost') ? null : { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.022, vignette: 0.3, exposure: 1.0, bloom: Number(Q.get('bloom') ?? 0.2), bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      const K = Math.max(1, Number(Q.get('blur') ?? 3));
      for (const [a, b] of [[-1, 0.5], [startOf('finale') - 0.5, D + 1], [startOf('clean') - 0.4, startOf('iss')], [startOf('toe') + 3.5, startOf('setae') + 0.6]]) if (t > a && t < b) return K;
      return 2;
    },
    look(t) {
      const sh = shotsAt(t);
      const dofOf = (shot) => {
        const set = setOf[shot], c = cameraFor(shot, t), f = c.pos.distanceTo(c.tgt);
        if (Q.has('nodof')) return null;
        if (set === 'room') return { focus: f, range: shot === 'hold' ? 0.6 * f : f < 0.1 ? 0.35 * f : 0.7 * f, max: 10 };
        if (set === 'micro') return micro.dof?.(shot, t, f) ?? { focus: f, range: 0.5 * f, max: 8 };
        if (set === 'nano') return nano.dof?.(shot, t, f) ?? { focus: f, range: 0.5 * f, max: 8 };
        if (set === 'mol') return mol.dof?.(shot, t, f) ?? null;
        return null;
      };
      const a = setOf[sh[0]], b = sh.length > 1 ? setOf[sh[1]] : null;
      const lk = { dof: dofOf(sh[0]) };
      if (b && b !== a) lk.mix = { m: sh[2], dof: dofOf(sh[1]) };
      return lk;
    },
  };
}

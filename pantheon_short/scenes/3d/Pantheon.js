// scenes/3d/Pantheon.js -- the Pantheon Short as one 3D world, cut on the words.
//   world   Rome in the late afternoon: the Pantheon with a quarter of the rotunda cut away (the section faces show the
//           graded concrete), the piazza and the city; inside, visitors under the coffers, the sunbeam through the
//           oculus, and later a shower falling through it.
//   lab     a dark studio table (below the city): a tank where heavy stone sinks and pumice floats; a modern
//           reinforced-concrete block whose steel rusts and cracks it, beside a block of Roman concrete.
// Everything is a pure function of t. The last shot pulls back out of the cut onto the hook's own camera path, so the
// film loops.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { track, ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry } from '/scenes/3d/lib/common.js';
import { PAN, buildPantheon, polar, innerY, outerY, CUT_A, CUT_B, buildCap, RINGS } from '/scenes/3d/lib/pantheon.js';
import { buildCity, buildSky } from '/scenes/3d/lib/city.js';
import { lightShaft, motes, rain, splashes, birds } from '/scenes/3d/lib/fx.js';
import { buildPeople, dressFor, stand, walkPose } from '/scenes/3d/lib/figures.js';
import { buildLab } from '/scenes/3d/lib/lab.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, W / HH, 0.3, 6000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };

  // ================================================================== light, sky
  const SUN_AZ = -62 * DEG, SUN_EL = 54 * DEG;
  const SUN_DIR = V3(Math.sin(SUN_AZ) * Math.cos(SUN_EL), Math.sin(SUN_EL), Math.cos(SUN_AZ) * Math.cos(SUN_EL)).normalize();
  const SKY = { top: '#3F78BF', mid: '#8DB6DE', low: '#EFD9B4', haze: '#E9D5B6', sun: '#FFE0B0', sunDir: SUN_DIR, cloud: 0.8 };
  const sky = buildSky(SKY);
  const skyEnvScene = new THREE.Scene(); { const s2 = buildSky(SKY); s2.onBeforeRender = () => {}; skyEnvScene.add(s2); }
  const skyEnv = pmrem.fromScene(skyEnvScene, 0.02, 0.1, 5000).texture;
  const SETS = { world: new THREE.Group(), lab: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.lab.position.set(0, -1000, 0);
  SETS.world.add(sky);
  const sun = new THREE.DirectionalLight(col('#FFE6C2'), 2.3);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.06;
  const sc = sun.shadow.camera; sc.left = -75; sc.right = 75; sc.top = 75; sc.bottom = -75; sc.near = 1; sc.far = 420;
  sun.position.copy(SUN_DIR).multiplyScalar(220).add(V3(-12, 0, 0)); sun.target.position.set(-12, 0, 0);
  SETS.world.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(col('#9FB6D4'), col('#8A7258'), 0.45); SETS.world.add(hemi);
  const fill = new THREE.DirectionalLight(col('#CFDDF0'), 0.18); fill.position.set(-60, 40, 160); SETS.world.add(fill);

  // ================================================================== the world
  const pan = buildPantheon(P); SETS.world.add(pan.group);
  const city = buildCity(P); SETS.world.add(city.group);
  const SU = pan.U.sec, CU = pan.U.cof;
  const cap = buildCap(); SETS.world.add(cap);
  const OCY = innerY(PAN.OC);
  const shaft = lightShaft(64, PAN.OC * 0.98, PAN.OC * 1.05, '#FFE3B5', 0.2);
  shaft.position.set(0, OCY + 1.2, 0);
  shaft.quaternion.setFromUnitVectors(V3(0, -1, 0), SUN_DIR.clone().negate());
  SETS.world.add(shaft);
  const dust = motes(800, PAN.OC * 0.95, 58); dust.position.copy(shaft.position); dust.quaternion.copy(shaft.quaternion); SETS.world.add(dust);
  const rainIn = rain(2600, { kind: 'disc', r: PAN.OC * 0.95, y0: 0.02, y1: OCY + 2 }, 3);
  const rainOut = rain(9000, { kind: 'ring', r0: PAN.RO + 1.5, r1: 95, y0: -0.02, y1: 70 }, 5);
  const splash = splashes(260, PAN.OC * 0.95, 0.03, 9);
  SETS.world.add(rainIn, rainOut, splash);
  // the column of rain through the oculus is the shot: thicker, longer, brighter streaks than the rain outside
  rainIn.material.uniforms.uW.value = 0.026; rainIn.material.uniforms.uLen.value = 1.4; rainIn.material.uniforms.uBright.value = 1.5;
  const flock = birds(38, 4); SETS.world.add(flock.mesh);
  // the ghost sphere (a sphere fits inside: the rotunda is as tall as it is wide)
  const sphereM = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 }, uCol: { value: col('#9FE3FF') } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uA; uniform vec3 uCol; varying vec3 vP; varying vec3 vN; varying vec3 vV;
      void main(){ vec3 n = normalize(vP); float lat = asin(clamp(n.y, -1., 1.)), lon = atan(n.x, n.z);
        float gl = 1. - smoothstep(0.0, 0.035, abs(fract(lat / 0.2618 + 0.5) - 0.5) * 0.2618 * 6.);
        float gm = 1. - smoothstep(0.0, 0.035, abs(fract(lon / 0.2618 + 0.5) - 0.5) * 0.2618 * 6. * max(cos(lat), 0.2));
        float rimv = pow(1. - abs(dot(normalize(vN), normalize(vV))), 2.5);
        float a = uA * (0.2 * max(gl, gm) + 0.22 * rimv);
        gl_FragColor = vec4(uCol * a * 1.6, 1.); }`,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const ghostSphere = new THREE.Mesh(new THREE.SphereGeometry(PAN.R - 0.05, 64, 32), sphereM);
  ghostSphere.position.set(0, PAN.R, 0); ghostSphere.renderOrder = 7; SETS.world.add(ghostSphere);
  // ghost blocks: the concrete the coffers took out
  const ghostM = new THREE.MeshBasicMaterial({ color: col('#FFD9A0'), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const cofCells = [];
  for (let k = 0; k < 5; k++) for (let c = 0; c < 28; c++) {
    const phi = (c + 0.5) / 28 * Math.PI * 2;
    const rel = ((phi - PAN.PHI0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    if (rel > PAN.PHIL - 0.1) continue;
    const e = (RINGS[k][0] + RINGS[k][1]) / 2 * DEG;
    cofCells.push({ k, c, phi, e, w: PAN.R * Math.cos(e) * (Math.PI * 2 / 28) * 0.62, h: PAN.R * (RINGS[k][1] - RINGS[k][0]) * DEG * 0.62 });
  }
  const ghosts = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), ghostM, cofCells.length);
  ghosts.frustumCulled = false; ghosts.renderOrder = 7; SETS.world.add(ghosts);

  // ---------------------------------------------------------------- people inside (visitors) and in the piazza
  const N_IN = 30, N_OUT = 26;
  const ppl = buildPeople(N_IN + N_OUT, 11);
  scene.add(ppl.group);
  const rp = mulberry(21);
  for (let i = 0; i < N_IN + N_OUT; i++) ppl.dress(i, dressFor('tourist', rp));
  const jit = Array.from({ length: N_IN + N_OUT }, () => ({ a: rp(), b: rp(), c: rp(), d: rp(), sc: 0.95 + 0.1 * rp() }));

  // ---------------------------------------------------------------- the lab
  const lab = buildLab(P); SETS.lab.add(lab.group);
  const LAB = SETS.lab.position;

  // ================================================================== the world in time
  /** Weather: 0 = sun, 1 = a shower: with the rain shot, and again for the finale (it clears as the camera leaves). */
  const weather = (t) => Math.max(ramp(t, startOf('rain') - 0.7, startOf('rain') + 0.2) * (1 - ramp(t, endOf('rain') - 0.1, endOf('rain') + 0.5)),
    ramp(t, startOf('finale') - 0.35, startOf('finale') + 0.3) * (1 - ramp(t, D - 2.6, D - 0.05)));

  // no visitor stands in front of the lens of the rain and finale shots: push them off a capsule along the view
  const LENS = [[9.6, 14.2], [4.2, 6.2]], LENS_R = 2.6;
  function clearLens(x, z) {
    const [a, b] = LENS, ux = b[0] - a[0], uz = b[1] - a[1], L2 = ux * ux + uz * uz;
    const k = Math.max(0, Math.min(1, ((x - a[0]) * ux + (z - a[1]) * uz) / L2));
    const dx = x - (a[0] + ux * k), dz = z - (a[1] + uz * k), d = Math.sqrt(dx * dx + dz * dz);
    if (d >= LENS_R) return [x, z];
    const nx = d > 1e-3 ? dx / d : -uz / Math.sqrt(L2), nz = d > 1e-3 ? dz / d : ux / Math.sqrt(L2);
    return [x + nx * (LENS_R - d), z + nz * (LENS_R - d)];
  }
  function people(t) {
    const wet = weather(t);
    for (let i = 0; i < N_IN; i++) {
      const j = jit[i];
      const walker = i % 3 === 0;
      let ang, rad;
      if (walker) { ang = j.a * Math.PI * 2 + (2 * Math.PI) * (i % 2 ? 1 : -1) * t / D; rad = 9 + j.b * 9.5; }
      else { ang = j.a * Math.PI * 2; rad = 6.5 + j.b * 13; }
      if (!walker && rad < 9) rad += 3 * wet;
      const [x, z] = clearLens(Math.sin(ang) * rad, Math.cos(ang) * rad);
      const yaw = walker ? -ang + (i % 2 ? Math.PI : 0) : Math.atan2(z, -x) + (j.c - 0.5) * 1.4;
      const up = !walker && j.d < 0.65;
      ppl.set(i, { x, y: 0.0, z, yaw, scale: j.sc, ...(walker ? walkPose(t * 4.4 + i * 1.7, 0.9) : stand(i)), headTilt: up ? -0.5 - 0.25 * j.c : 0.03 });
    }
    for (let i = 0; i < N_OUT; i++) {
      const j = jit[N_IN + i], k = N_IN + i;
      if (i % 2 === 0) {
        const dir = i % 4 ? 1 : -1;
        const u = ((j.a + dir * 2 * t / D) % 1 + 1) % 1;
        ppl.set(k, { x: -62 - j.b * 48, y: 0, z: -38 + 76 * u, yaw: dir > 0 ? -Math.PI / 2 : Math.PI / 2, scale: j.sc, ...walkPose(t * 5 + i, 1) });
      } else {
        const a = j.a * Math.PI * 2, d = 10.5 + j.b * 6;
        const x = -85 + Math.cos(a) * d, z = Math.sin(a) * d;
        ppl.set(k, { x, y: 0, z, yaw: Math.atan2(z, -(x + 85)) + Math.PI, scale: j.sc, ...stand(i) });
      }
    }
  }

  // ---------------------------------------------------------------- the section's story
  function sectionState(t, shot) {
    const s = { fill: [1, 1, 1], hi: [0, 0, 0], sweep: -10, heavy: 0, stress: 0, stressK: 1, rebar: 0, flow: 0 };
    if (shot === 'hook') {
      // the promise: a glow climbs the cut wall, lighting each band as it passes
      s.sweep = track(t, [[A.lighter - 0.2, -2], [A.climbed + 0.4, 46]], { fn: ease.inOut });
      if (t < A.lighter - 0.2) s.sweep = -10;
      if (t > A.climbed + 0.45) s.sweep = -10;
      s.hi = [ramp(t, A.lighter - 0.2, A.lighter + 0.3) , ramp(t, A.thinner - 0.1, A.thinner + 0.4), ramp(t, A.higher, A.climbed)];
      const off = 1 - ramp(t, A.climbed + 0.3, startOf('inside'));
      s.hi = s.hi.map((v) => v * off * 0.9);
    } else if (shot === 'section') {
      s.fill = [ramp(t, A.packed - 0.1, A.heavy1 + 0.6, ease.linear), ramp(t, A.switched - 0.1, A.bricks + 0.5, ease.linear), ramp(t, A.pumice - 0.3, A.volcanic - 0.15, ease.linear)];
      s.hi = [Math.max(0, Math.min(ramp(t, A.bottom - 0.2, A.bottom + 0.4), 1 - ramp(t, A.higherup - 0.3, A.higherup + 0.3))),
        Math.max(0, Math.min(ramp(t, A.higherup - 0.2, A.higherup + 0.3), 1 - ramp(t, A.neartop1 - 0.2, A.neartop1 + 0.3))),
        ramp(t, A.neartop1 - 0.2, A.neartop1 + 0.3)].map((v) => v * 0.55);
      s.rebar = Math.max(0, Math.min(ramp(t, startOf('section'), startOf('section') + 0.35), 1 - ramp(t, A.steel1 + 0.05, A.steel1 + 0.6)));
      s.flow = Math.max(0, Math.min(ramp(t, A.every - 0.1, A.every + 0.5), 1 - ramp(t, A.walls_e + 0.2, A.walls_e + 0.7)));
    } else if (shot === 'crown') {
      s.hi = [0, 0, 0.4 * (1 - ramp(t, A.verytop - 0.2, A.verytop + 0.4))];
    } else if (shot === 'proof') {
      s.stress = ramp(t, startOf('proof') + 0.1, A.engineers + 0.5);
      s.heavy = ramp(t, A.heavy2 - 0.1, A.allway_e + 0.35, ease.inOut);
      s.stressK = 1 + 0.8 * s.heavy;
    }
    for (const U of SU) {
      U.uFill.value.set(...s.fill); U.uHi.value.set(...s.hi); U.uSweep.value = s.sweep; U.uHeavy.value = s.heavy;
      U.uStress.value = s.stress; U.uStressK.value = s.stressK; U.uRebar.value = s.rebar; U.uFlow.value = s.flow;
    }
    return s;
  }

  function coffers(t, shot) {
    // the coffers sink in ring by ring on "shaped 140 hollow panels" (the ceiling shot starts smooth)
    let u = 1;
    if (shot === 'ceiling') u = ramp(t, A.shaped - 0.05, A.hollow_e + 0.1, ease.linear);
    CU.uCof.value = u;
    // the concrete they took out: ghost blocks lift out of every coffer and fade
    const g = shot === 'ceiling' ? Math.max(0, Math.min(ramp(t, A.save - 0.25, A.save + 0.25), 1 - ramp(t, A.weight2_e + 0.1, endOf('ceiling') - 0.05))) : 0;
    ghostM.opacity = 0.22 * g;
    const m = new THREE.Matrix4(), qq = new THREE.Quaternion(), e3 = new THREE.Euler();
    const drift = ramp(t, A.save - 0.2, endOf('ceiling'), ease.out);
    cofCells.forEach((cc, i) => {
      const dir = V3(Math.cos(cc.e) * Math.sin(cc.phi), Math.sin(cc.e), Math.cos(cc.e) * Math.cos(cc.phi));
      const depth = [1.15, 1.0, 0.85, 0.72, 0.6][cc.k];
      const d = depth * 0.5 - (3.5 + 2.0 * ((i * 37) % 11) / 11) * drift;
      const p = dir.clone().multiplyScalar(PAN.R + d).add(V3(0, PAN.R, 0));
      e3.set(-cc.e, cc.phi, 0, 'YXZ'); qq.setFromEuler(e3);
      m.compose(p, qq, V3(cc.w, cc.h, depth * (g > 0 ? 1 : 0.0001)));
      ghosts.setMatrixAt(i, m);
    });
    ghosts.instanceMatrix.needsUpdate = true;
    ghosts.visible = g > 0.001;
  }

  // ================================================================== cameras
  const look = (pos, tgt, fov = 34) => ({ pos, tgt, fov });
  const nA = V3(-Math.cos(CUT_A), 0, Math.sin(CUT_A));          // face A looks this way (into the cut)
  const eA = V3(Math.sin(CUT_A), 0, Math.cos(CUT_A));           // along face A, outward
  const pA = (r, y) => polar(r, y, CUT_A);
  /** A camera looking at face A: target (r, y) on the face, distance d, swung yaw deg round toward the axis, pitched up. */
  function faceCam(r, y, d, yaw = -10, pitch = 4, fov = 34) {
    const tgt = pA(r, y);
    const dir = nA.clone().multiplyScalar(Math.cos(yaw * DEG)).add(eA.clone().multiplyScalar(Math.sin(yaw * DEG))).normalize();
    const pos = tgt.clone().add(dir.multiplyScalar(d * Math.cos(pitch * DEG))).add(V3(0, d * Math.sin(pitch * DEG), 0));
    return look(pos, tgt, fov);
  }
  const mixCam = (a, b, u) => look(a.pos.clone().lerp(b.pos, u), a.tgt.clone().lerp(b.tgt, u), lerp(a.fov, b.fov, u));
  /** Several faceCam keys in time: [[t, r, y, d, yaw, pitch, fov], ...] eased between. */
  function faceTrack(t, keys) {
    if (t <= keys[0][0]) return faceCam(...keys[0].slice(1));
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const u = ease.inOut(clamp01((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0])));
        const a = keys[i - 1].slice(1), b = keys[i].slice(1);
        return faceCam(...a.map((v, k) => lerp(v, b[k], u)));
      }
    }
    return faceCam(...keys[keys.length - 1].slice(1));
  }
  // the hook's path (the finale lands on it): t in [-6, 12]
  function hookCam(t) {
    const az = track(t, [[-6, -46], [0, -36], [7.2, -17]], { fn: ease.linear }) * DEG;
    const dist = track(t, [[-6, 196], [0, 172], [7.2, 140]], { fn: ease.inOut });
    const h = track(t, [[-6, 44], [0, 38], [7.2, 34]]);
    const tgt = V3(-4, 25, 2);
    return look(V3(Math.sin(az) * dist - 12, h, Math.cos(az) * dist), tgt, 36);
  }
  const labCam = (pos, tgt, fov = 30) => look(pos.clone().add(LAB), tgt.clone().add(LAB), fov);

  function finaleCam(t) {
    // inside in the rain, then back out through the cut and round onto the hook's path
    const t0 = startOf('finale'), tA = A.hole2 + 0.1, tB = D - 0.9;
    const inside = (tt) => look(V3(9.5 - 0.5 * (tt - t0), 1.7 + 0.25 * (tt - t0), 13.5 + 0.2 * (tt - t0)), V3(0, 6 + 4.5 * ramp(tt, t0, tA + 1), 0), 58);
    if (t <= tA) return inside(t);
    if (t >= tB) return hookCam(t - D);
    const a = inside(tA), b = hookCam(tB - D);
    const W1 = polar(44, 14, 14 * DEG);
    // cubic Bezier through the cut's opening; tangents match the inside drift and the hook path
    const u = ramp(t, tA, tB, ease.inOut);
    const bTan = hookCam(tB - D + 0.05).pos.sub(b.pos).multiplyScalar(1 / 0.05 * (tB - tA) / 3);
    const c1 = a.pos.clone().add(W1.clone().sub(a.pos).multiplyScalar(0.55));
    const c2 = b.pos.clone().sub(bTan);
    const k = 1 - u;
    const pos = a.pos.clone().multiplyScalar(k * k * k).add(c1.multiplyScalar(3 * k * k * u)).add(c2.multiplyScalar(3 * k * u * u)).add(b.pos.clone().multiplyScalar(u * u * u));
    const tgt = a.tgt.clone().lerp(b.tgt, ramp(t, tA + 0.15, tB, ease.inOut));
    return look(pos, tgt, lerp(a.fov, b.fov, ramp(t, tA, tB, ease.inOut)));
  }

  function cameraFor(shot, t) {
    switch (shot) {
      case 'hook': {
        const h = hookCam(t);
        const f = faceTrack(t, [[A.because - 0.4, 15, 22, 92, -14, 9, 34], [startOf('inside'), 15.5, 22.5, 84, -12, 8, 34]]);
        return mixCam(h, f, ramp(t, A.because - 0.6, A.lighter + 0.1, ease.inOut));
      }
      case 'inside': {
        const u = ramp(t, startOf('inside'), endOf('inside'), ease.linear);
        const az = (20 + 6 * u) * DEG, d = 76 - 9 * u;
        return look(V3(Math.sin(az) * d, 19 + 2 * u, Math.cos(az) * d), V3(0, 19.5, 0), 62);
      }
      case 'section':
        return faceTrack(t, [[startOf('section'), 16, 22.5, 82, -10, 5, 34], [A.bottom - 0.6, 16, 22, 76, -9, 5, 34],
          [A.walls + 0.3, 24, 9.5, 34, -16, 7, 34], [A.thick1_e + 0.1, 24.2, 10, 30, -14, 7, 34],
          [A.switched + 0.3, 18.5, 31, 33, -12, 5, 34], [A.bricks_e + 0.4, 18.2, 31.5, 30, -11, 5, 34],
          [A.pumice + 0.1, 9.5, 40, 25, -9, 5, 34], [endOf('section'), 9.2, 40.2, 23, -8, 5, 34]]);
      case 'tank': {
        const u = ramp(t, startOf('tank'), endOf('tank'), ease.linear);
        return labCam(V3(0.03, 0.52 - 0.03 * u, 2.1 - 0.14 * u), V3(0, 0.31, 0), 32);
      }
      case 'ceiling': {
        const u = ramp(t, startOf('ceiling'), endOf('ceiling'), ease.linear);
        const az = (200 - 14 * u) * DEG;
        return look(V3(4 + 2 * u, 1.7, 10 - 1.5 * u), V3(Math.sin(az) * 16, 31 + 2 * u, Math.cos(az) * 16), 62);
      }
      case 'crown': {
        const c1 = faceTrack(t, [[startOf('crown'), 7.5, 40.5, 17, -10, 6, 34], [A.verytop - 0.3, 7.0, 41.5, 14.5, -8, 6, 34]]);
        const top = (tt) => {
          const u = ramp(tt, A.verytop, endOf('crown'), ease.inOut);
          const p = V3(34 - 18 * u, 78 - 6 * u, 46 - 26 * u);
          return look(p, V3(0, 42.5 - 6 * u, 0), 32);
        };
        return mixCam(c1, top(t), ramp(t, A.verytop - 0.3, A.weakest - 0.2, ease.inOut));
      }
      case 'rain': {
        const u = ramp(t, startOf('rain'), endOf('rain'), ease.linear);
        return look(V3(8.5 - 0.8 * u, 1.6 + 0.4 * u, 11.5 - 0.6 * u), V3(0, 4 + 20 * ramp(t, A.rain1, endOf('rain'), ease.inOut), 0), 56);
      }
      case 'proof':
        return faceTrack(t, [[startOf('proof'), 16, 22.5, 84, -10, 5, 34], [endOf('proof'), 16, 22.5, 74, -8, 5, 34]]);
      case 'rust': {
        const u = ramp(t, A.nothing - 0.35, A.nothing + 0.6, ease.inOut);
        const d = ramp(t, startOf('rust'), endOf('rust'), ease.linear);
        return labCam(V3(2.92 + 0.88 * u - 0.06 * d, 0.68 - 0.04 * d, 1.68 - 0.12 * d - 0.1 * u), V3(2.2 + 0.95 * u, 0.24, 0.1 - 0.1 * u), 34);
      }
      case 'finale': return finaleCam(t);
      default: return hookCam(t);
    }
  }

  // ================================================================== overlays
  const el = {
    scrim: ov.el('', ''),
    year: ov.el('AD 125', 't big'), yearLab: ov.el('THE PANTHEON · ROME', 't label'),
    still: ov.el('STILL N°1', 't mid'), stillLab: ov.el('LARGEST UNREINFORCED<br>CONCRETE DOME ON EARTH', 't label'),
    heavyThick: ov.el('HEAVY + THICK', 't small'), lightThin: ov.el('LIGHT + THIN', 't small'),
    exag: ov.el('LAYER COLOURS EXAGGERATED', 't label'),
    m43: ov.el('43 m', 't big'), sphere: ov.el('AS TALL AS IT IS WIDE', 't label'),
    zero: ov.el('0', 't huge'), zeroLab: ov.el('STEEL BARS INSIDE', 't label'),
    legend: ov.el('', ''), lowL: ov.el('LOW', 't label'), highL: ov.el('HIGH', 't label'),
    push: ov.el('EVERY PART PUSHES DOWN', 't small'), pushLab: ov.el('ON THE PARTS BELOW', 't label'),
    heavyL: ov.el('HEAVY STONE', 't small'), six: ov.el('6 m', 't mid'),
    brickL: ov.el('LIGHTER STONE<br>+ BROKEN BRICK', 't small'), pumiceL: ov.el('PUMICE', 't small'),
    sinks: ov.el('HEAVY STONE<br>SINKS', 't small'), floats: ov.el('PUMICE<br>FLOATS', 't small'),
    n140: ov.el('140', 't big'), n140Lab: ov.el('HOLLOW PANELS (COFFERS)', 't label'), lessW: ov.el('LESS WEIGHT', 't mid'),
    top12: ov.el('≈ 1.2 m', 't mid'), top12Lab: ov.el('NEAR THE TOP (6 m AT THE BOTTOM)', 't label'),
    weakest: ov.el('WEAKEST POINT', 't mid acc'), open: ov.el('LEFT OPEN', 't mid'), openLab: ov.el('THE OCULUS · ABOUT 9 m ACROSS', 't label'),
    stressL: ov.el('HOW HARD IT IS SQUEEZED', 't label'),
    heavyQ: ov.el('HEAVY STONE ALL THE WAY UP?', 't small'), plus80: ov.el('+80 %', 't big acc'), plus80Lab: ov.el('SQUEEZED ALMOST TWICE AS HARD', 't label'),
    modern: ov.el('MODERN CONCRETE', 't small'), modernLab: ov.el('ITS STEEL RUSTS, SWELLS AND CRACKS IT', 't label'),
    roman: ov.el('ROMAN CONCRETE', 't small'), romanLab: ov.el('NO STEEL · NOTHING TO RUST', 't label'),
  };
  el.still.style.color = '#FFD98A';
  el.heavyThick.style.color = '#E7B08A'; el.lightThin.style.color = '#CFE6FF';
  el.heavyL.style.color = '#E7B08A'; el.brickL.style.color = '#FFC37A'; el.pumiceL.style.color = '#DDEEFF';
  el.zero.style.color = P.accent; el.m43.style.color = P.cool; el.sphere.style.color = P.cool;
  el.floats.style.color = P.good; el.n140.style.color = '#FFD98A'; el.lessW.style.color = P.good; el.open.style.color = P.cool;
  el.modern.style.color = P.accent; el.roman.style.color = P.good; el.romanLab.style.color = P.good; el.push.style.color = '#FFE2A8';
  Object.assign(el.legend.style, { width: '440px', height: '22px', borderRadius: '11px', boxShadow: '0 2px 12px rgba(0,0,0,0.6)',
    background: 'linear-gradient(to right, rgb(26,89,242), rgb(26,217,191) 25%, rgb(242,224,51) 52%, rgb(255,64,26) 85%)' });
  Object.assign(el.scrim.style, { width: '1080px', height: '820px', background: 'linear-gradient(rgba(4,8,12,0.5), rgba(4,8,12,0.28) 55%, rgba(4,8,12,0))' });
  el.scrim.parentNode.insertBefore(el.scrim, el.scrim.parentNode.firstChild);
  const leaders = {
    ht: ov.line('#E7B08A', 5), lt: ov.line('#CFE6FF', 5), climb: ov.line('#FFE2A8', 6),
    m43: ov.line(P.cool, 6), m43v: ov.line(P.cool, 6), heavy: ov.line('#E7B08A', 4), six: ov.line(P.ink, 5), brick: ov.line('#FFC37A', 4), pum: ov.line('#DDEEFF', 4),
    top12: ov.line(P.ink, 5), sinks: ov.line(P.ink, 4), floats: ov.line(P.good, 4), weak: ov.line(P.accent, 4),
  };
  const dots = { a: ov.dot(P.ink, 7), b: ov.dot(P.ink, 7) };
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const hideLine = (ln) => setLine(ln, [{ x: 0, y: 0 }], 0);
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.28) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };
  const S = (v) => toScreen(v, camera);
  const clampX = (x, m = 200) => Math.max(m, Math.min(1080 - m, x));
  /** A label with a leader from a world point up/down to the label. */
  function callout(e, ln, wp, lx, ly, o) {
    if (o <= 0.001) { e.style.opacity = 0; hideLine(ln); return; }
    const s = S(wp);
    place(e, lx, ly, o);
    const box = e.getBoundingClientRect();
    const ey = ly + (s.y > ly ? box.height / 2 + 8 : -box.height / 2 - 8);
    setLine(ln, [{ x: s.x, y: s.y }, { x: lx, y: ey }], o);
  }
  function dimension(ln, a, b, o) {
    const sa = S(a), sb = S(b);
    if (o <= 0.001) { hideLine(ln); return { x: (sa.x + sb.x) / 2, y: (sa.y + sb.y) / 2 }; }
    // an arrow both ways: a line with two short bars at the ends
    const dx = sb.x - sa.x, dy = sb.y - sa.y, L = Math.max(1, Math.hypot(dx, dy)), nx = -dy / L * 16, ny = dx / L * 16;
    setLine(ln, [{ x: sa.x + nx, y: sa.y + ny }, { x: sa.x - nx, y: sa.y - ny }, { x: sa.x, y: sa.y }, { x: sb.x, y: sb.y }, { x: sb.x + nx, y: sb.y + ny }, { x: sb.x - nx, y: sb.y - ny }], o);
    return { x: (sa.x + sb.x) / 2, y: (sa.y + sb.y) / 2 };
  }

  function overlays(t, name, tank) {
    const topOn = Math.max(fadeWin(t, A.pantheon - 0.2, A.because - 0.2), fadeWin(t, A.m43 - 0.3, endOf('inside')), fadeWin(t, A.steel1 - 0.1, A.bottom - 0.2),
      fadeWin(t, A.shaped, endOf('ceiling') - 0.1), fadeWin(t, A.weakest - 0.3, A.sky + 0.6), fadeWin(t, startOf('proof') + 0.1, endOf('proof')),
      fadeWin(t, startOf('tank') + 0.1, endOf('tank')), fadeWin(t, startOf('rust') + 0.1, endOf('rust')));
    ov.place(el.scrim, 0, 0, { anchor: 'tl', opacity: 0.9 * topOn });
    // hook
    place(el.year, 540, 380, fadeWin(t, A.pantheon - 0.15, A.still - 0.15), popScale(t, A.pantheon - 0.15));
    place(el.yearLab, 540, 500, fadeWin(t, A.pantheon, A.still - 0.15));
    place(el.still, 540, 380, fadeWin(t, A.still - 0.1, A.because - 0.2), popScale(t, A.biggest - 0.1));
    place(el.stillLab, 540, 505, fadeWin(t, A.biggest - 0.1, A.because - 0.2));
    const htOn = name === 'hook' ? fadeWin(t, A.lighter - 0.15, startOf('inside') + 0.01, 0.2) : 0;
    const ltOn = name === 'hook' ? fadeWin(t, A.higher - 0.1, startOf('inside') + 0.01, 0.2) : 0;
    if (htOn > 0) {
      const b = S(pA(25, 8)), tp = S(pA(9, 41.5));
      place(el.heavyThick, clampX(b.x + 60, 280), b.y + 100, htOn);
      place(el.lightThin, clampX(tp.x + 60, 260), tp.y - 90, ltOn);
      const k = ramp(t, A.lighter - 0.1, A.climbed + 0.2, ease.inOut);
      const mid = { x: lerp(b.x, tp.x, k), y: lerp(b.y, tp.y, k) };
      setLine(leaders.climb, [{ x: b.x, y: b.y }, mid], htOn * 0.9);
      hideLine(leaders.ht); hideLine(leaders.lt);
    } else { el.heavyThick.style.opacity = 0; el.lightThin.style.opacity = 0; hideLine(leaders.climb); hideLine(leaders.ht); hideLine(leaders.lt); }
    const exOn = Math.max(name === 'hook' ? fadeWin(t, A.lighter - 0.2, startOf('inside') + 0.01, 0.2) : 0, name === 'section' ? fadeWin(t, A.packed - 0.2, endOf('section') + 0.01, 0.2) : 0);
    place(el.exag, 540, 1620, exOn * 0.75);
    // inside: 43 m across, a sphere fits
    const iOn = name === 'inside' ? fadeWin(t, A.m43 - 0.25, endOf('inside') + 0.01, 0.2) : 0;
    if (iOn > 0) {
      // across the rotunda at the dome's springing, square to the lens; then floor to crown
      const az = Math.atan2(camera.position.x, camera.position.z);
      const k = ramp(t, A.m43 - 0.25, A.m43 + 0.35, ease.out);
      const a = polar(PAN.R, PAN.R, az + Math.PI / 2), b = polar(PAN.R, PAN.R, az - Math.PI / 2);
      dimension(leaders.m43, a.clone().lerp(b, 0.5 - 0.5 * k), a.clone().lerp(b, 0.5 + 0.5 * k), iOn);
      const kv = ramp(t, A.m43 + 0.8, A.m43 + 1.4, ease.out);
      if (kv > 0) dimension(leaders.m43v, V3(0, PAN.R * (1 - kv), 0), V3(0, PAN.R * (1 + kv), 0), iOn * kv); else hideLine(leaders.m43v);
      place(el.m43, 540, 400, iOn, popScale(t, A.m43 - 0.2));
    } else { hideLine(leaders.m43); hideLine(leaders.m43v); el.m43.style.opacity = 0; }
    place(el.sphere, 540, 510, name === 'inside' ? fadeWin(t, A.m43 + 0.9, endOf('inside') + 0.01, 0.25) : 0);
    // section: no steel; everything pushes down
    place(el.zero, 540, 400, fadeWin(t, A.steel1 - 0.1, A.every - 0.15), popScale(t, A.steel1 - 0.1));
    place(el.zeroLab, 540, 545, fadeWin(t, A.steel1, A.every - 0.15));
    place(el.push, 540, 390, fadeWin(t, A.every - 0.1, A.bottom - 0.2), popScale(t, A.pressing - 0.1));
    place(el.pushLab, 540, 470, fadeWin(t, A.pressing - 0.1, A.bottom - 0.2));
    // the base: heavy stone, 6 m
    const hOn = name === 'section' ? fadeWin(t, A.heavy1 - 0.15, A.higherup - 0.2, 0.2) : 0;
    callout(el.heavyL, leaders.heavy, pA(25.5, 7.5), 540, 520, hOn);
    const sOn = name === 'section' ? fadeWin(t, A.six - 0.25, A.higherup - 0.2, 0.2) : 0;
    if (sOn > 0) { const m = dimension(leaders.six, pA(PAN.R, 14.5), pA(PAN.RO, 14.5), sOn); place(el.six, m.x, m.y - 70, sOn, popScale(t, A.six - 0.2)); }
    else { hideLine(leaders.six); el.six.style.opacity = 0; }
    callout(el.brickL, leaders.brick, pA(21.5, 30.5), 540, 470, name === 'section' ? fadeWin(t, A.switched, A.neartop1 + 0.1, 0.2) : 0);
    callout(el.pumiceL, leaders.pum, pA(9.5, 41.8), 540, 520, name === 'section' ? fadeWin(t, A.pumice - 0.15, endOf('section') + 0.01, 0.2) : 0);
    // the tank
    if (name === 'tank' && tank) {
      callout(el.sinks, leaders.sinks, tank.heavy.clone().add(LAB).add(V3(0, 0.05, 0)), 320, 430, fadeWin(t, A.volcanic + 0.55, endOf('tank') + 0.01, 0.2));
      callout(el.floats, leaders.floats, tank.pumice.clone().add(LAB).add(V3(0, 0.08, 0)), 780, 560, fadeWin(t, A.floats - 0.2, endOf('tank') + 0.01, 0.2));
    } else { el.sinks.style.opacity = 0; el.floats.style.opacity = 0; hideLine(leaders.sinks); hideLine(leaders.floats); }
    // the coffers
    const nOn = name === 'ceiling' ? fadeWin(t, A.n140 - 0.15, A.save - 0.2, 0.2) : 0;
    el.n140.textContent = String(Math.round(140 * ramp(t, A.shaped - 0.05, A.hollow_e + 0.1, ease.linear)));
    place(el.n140, 540, 380, nOn); place(el.n140Lab, 540, 485, nOn);
    place(el.lessW, 540, 400, name === 'ceiling' ? fadeWin(t, A.save - 0.1, endOf('ceiling') + 0.01, 0.2) : 0, popScale(t, A.save - 0.1));
    // the crown: thin at the top, weakest, left open
    const cOn = name === 'crown' ? fadeWin(t, A.shell - 0.1, A.verytop - 0.2, 0.2) : 0;
    if (cOn > 0) {
      const r = PAN.OC + 1.2;
      const m = dimension(leaders.top12, pA(r, innerY(r)), pA(r, outerY(r)), cOn);
      place(el.top12, clampX(m.x + 190, 260), m.y - 10, cOn, popScale(t, A.shell - 0.1)); place(el.top12Lab, 540, 1240, cOn);
    } else { hideLine(leaders.top12); el.top12.style.opacity = 0; el.top12Lab.style.opacity = 0; }
    place(el.weakest, 540, 400, name === 'crown' ? fadeWin(t, A.weakest - 0.3, A.left - 0.05, 0.2) : 0, popScale(t, A.weakest - 0.3));
    place(el.open, 540, 390, name === 'crown' ? fadeWin(t, A.hole1 - 0.2, endOf('crown') + 0.01, 0.2) : 0, popScale(t, A.hole1 - 0.2));
    place(el.openLab, 540, 480, name === 'crown' ? fadeWin(t, A.hole1, endOf('crown') + 0.01, 0.2) : 0);
    // proof: stress map, heavy all the way up, +80 %
    const pOn = name === 'proof' ? fadeWin(t, startOf('proof') + 0.2, A.heavy2 - 0.2, 0.2) : 0;
    place(el.stressL, 540, 400, pOn);
    const lgOn = name === 'proof' ? fadeWin(t, startOf('proof') + 0.25, endOf('proof') + 0.01, 0.25) : 0;
    place(el.legend, 540, 640, lgOn); place(el.lowL, 262, 640, lgOn); place(el.highL, 828, 640, lgOn);
    place(el.heavyQ, 540, 400, name === 'proof' ? fadeWin(t, A.heavy2 - 0.15, A.squeezed - 0.2, 0.2) : 0);
    place(el.plus80, 540, 380, name === 'proof' ? fadeWin(t, A.squeezed - 0.1, endOf('proof') + 0.01, 0.2) : 0, popScale(t, A.squeezed - 0.1));
    place(el.plus80Lab, 540, 500, name === 'proof' ? fadeWin(t, A.twice - 0.2, endOf('proof') + 0.01, 0.2) : 0);
    // rust
    place(el.modern, 540, 380, name === 'rust' ? fadeWin(t, startOf('rust') + 0.15, A.nothing - 0.2, 0.2) : 0);
    place(el.modernLab, 540, 460, name === 'rust' ? fadeWin(t, A.nosteel + 0.2, A.nothing - 0.2, 0.2) : 0);
    place(el.roman, 540, 380, name === 'rust' ? fadeWin(t, A.nothing - 0.1, endOf('rust') + 0.01, 0.2) : 0, popScale(t, A.nothing - 0.1));
    place(el.romanLab, 540, 460, name === 'rust' ? fadeWin(t, A.nothing + 0.1, endOf('rust') + 0.01, 0.2) : 0);
    for (const d of Object.values(dots)) d.style.opacity = 0;
  }

  // ================================================================== update
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    const setName = shot === 'tank' || shot === 'rust' ? 'lab' : 'world';
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    ppl.group.visible = setName === 'world';
    const w = weather(t);
    scene.environment = setName === 'world' ? skyEnv : roomEnv;
    scene.environmentIntensity = setName === 'world' ? 0.32 * (1 - 0.3 * w) : 0.16;
    scene.background = setName === 'lab' ? col('#0C0D0F') : null;
    scene.fog = setName === 'world' ? new THREE.Fog(col('#E2D2B8').lerp(col('#8E949A'), w), 140, 1300) : null;
    sky.material.uniforms.uOver.value = w; sky.material.uniforms.uTime.value = t;
    sun.intensity = 2.3 * (1 - 0.85 * w); hemi.intensity = 0.45 + 0.35 * w;
    shaft.material.uniforms.uT.value = t; shaft.material.uniforms.uS.value = 0.2 * (1 - w);
    dust.material.uniforms.uT.value = t; dust.material.uniforms.uA.value = 0.6 * (1 - w);
    for (const m of [rainIn, rainOut]) { m.material.uniforms.uT.value = t; m.material.uniforms.uAmt.value = w; }
    splash.material.uniforms.uT.value = t; splash.material.uniforms.uAmt.value = w;
    pan.U.floor.uWet.value = Math.max(w, shot === 'rain' || shot === 'finale' ? 0.6 * w : 0); city.U.ground.uWet.value = w * 0.8;
    for (const U of SU) U.uT.value = t;
    sectionState(t, shot);
    coffers(t, shot);
    // the ghost sphere (inside), the ghost cap (crown)
    sphereM.uniforms.uA.value = shot === 'inside' ? fadeWin(t, A.m43 + 0.6, endOf('inside') + 0.01, 0.35) : 0;
    flock.set(t, D);
    ghostSphere.visible = sphereM.uniforms.uA.value > 0.001;
    const capOn = shot === 'crown' ? Math.max(0, Math.min(ramp(t, A.verytop, A.weakest - 0.1), 1 - ramp(t, A.left, A.hole1 + 0.4))) : 0;
    cap.material.opacity = 0.55 * capOn; cap.material.emissiveIntensity = 0.5 + 0.5 * Math.sin(t * 9) * capOn; cap.visible = capOn > 0.001;
    let tank = null;
    if (setName === 'lab') {
      tank = lab.setTank(t, A.volcanic - 0.05, A.light1 - 0.35);
      lab.setRust(t, A.nosteel - 0.2, A.nothing - 0.3);
      lab.romanU.uGlow.value = shot === 'rust' ? 0.5 * fadeWin(t, A.nothing, endOf('rust') + 0.01, 0.3) : 0;
    }
    ppl.begin();
    if (setName === 'world') people(t);
    ppl.commit();
    scene.updateMatrixWorld(true);
    const cam = cameraFor(shot, t);
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    camera.near = setName === 'lab' ? 0.02 : (shot === 'hook' || shot === 'proof' || shot === 'section' ? 1 : 0.15);
    camera.far = setName === 'lab' ? 60 : 6000;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tgt);
    camera.updateMatrixWorld();
    if (Q.has('cover')) { const o = document.getElementById('overlay'); if (o) o.style.display = 'none'; return; }
    if (opt.sub) return;
    overlays(t, shot, tank);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = { cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; } };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.02, vignette: 0.28, exposure: 0.85, bloom: 0.12, bloomThreshold: 1.1, bg: P.bg },
    blurSamples(t) {
      // motion blur where things move fast: the swing onto the cut face, the section's camera moves, the falling
      // stones, the rise over the crown, the corner breaking off, the pull-out of the finale
      const fast = [[6.8, 9.6], [A.bottom - 0.7, A.walls + 0.4], [A.switched - 0.1, A.switched + 0.7], [A.pumice - 0.5, A.pumice + 0.5],
        [A.volcanic - 0.1, A.floats], [A.verytop - 0.2, A.weakest - 0.1], [A.nothing - 0.7, A.nothing + 0.6], [A.hole2, D - 0.6]];
      for (const [a, b] of fast) if (t > a && t < b) return Math.max(1, Number(Q.get('blur') ?? 3));
      return 1;
    },
    look(t) { return {}; },
  };
}

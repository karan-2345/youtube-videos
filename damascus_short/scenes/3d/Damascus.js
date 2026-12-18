// scenes/3d/Damascus.js -- "the lost recipe of Damascus steel" as one 3D world, cut on the words:
//   studio   the black legend studio: a shamshir with a watered blade; the silk scarf cut in mid-air (the hook and the
//            finale, which loop into each other); the pattern draining away (1750); the flex; the Indian ore turning
//            to glass with vanadium inside; one grain of rice against the sword.
//   desk     a wooden desk by a window: two hundred years of time-lapse over a plain blade; Faraday's candlelit bench.
//   furnace  a South Indian crucible furnace at night: iron and leaves sealed in clay pots, the cutaway melt, the cake.
//   forge    a Persian smithy: the map on the bench, the cake hammered into a bar, the acid wash, the mines going dark,
//            the plain blade of the lost recipe.
//   micro    inside the steel: bright carbide crystals in bands in the dark matrix; then gathering into bands.
//   lab      the 1990s: a metallurgist's microscope and a blacksmith's anvil.
// Everything is a pure function of t; the finale's camera lands exactly on frame 0.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { buildSword, BLADE } from '/scenes/3d/lib/sword.js';
import { frame as frameS } from '/scenes/3d/lib/blade.js';
import { buildScarf } from '/scenes/3d/lib/cloth.js';
import { studioBackdrop, softboxEnv, studioLights } from '/scenes/3d/lib/studio.js';
import { motes, sparks } from '/scenes/3d/lib/particles.js';
import { buildDesk } from '/scenes/3d/lib/desk.js';
import { buildFurnace, CRU } from '/scenes/3d/lib/furnace.js';
import { buildForge, morphWork, workDims, mapXY, MAPG, ROUTE, BENCH, ANVIL_Y } from '/scenes/3d/lib/forge.js';
import { buildMicro, onBand, BAND_SP } from '/scenes/3d/lib/micro.js';
import { buildLab } from '/scenes/3d/lib/lab.js';
import { buildOre, buildRice } from '/scenes/3d/lib/props.js';
import { clay, handwriting } from '/scenes/3d/lib/materials.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  // guard every lit material against a specular blow-up at grazing angles (Inf in a half-float target shows as a cyan
  // dot with a bloom halo): NaN/Inf -> 0, and a ceiling far above anything real
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
    'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, W / HH, 0.01, 200);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);            // continuous over the loop (the finale runs into frame 0)
  const PH = (t) => (t / D) * Math.PI * 2;                 // a phase that is periodic over the film
  const cueTimes = (name) => data.cues.filter((c) => c[1] === name).map((c) => c[0]);
  const BLOWS = cueTimes('hammer'), PULSES = cueTimes('pulse');
  const pulseSum = (t, list, dur) => list.reduce((s, tp) => s + ramp(t, tp, tp + dur, ease.inOut), 0);

  // ================================================================== sets
  const SETS = { studio: new THREE.Group(), desk: new THREE.Group(), furnace: new THREE.Group(), forge: new THREE.Group(),
    micro: new THREE.Group(), lab: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.desk.position.set(300, -1000, 0);
  SETS.furnace.position.set(-300, -1000, 0);
  SETS.forge.position.set(600, -1000, 0);
  SETS.micro.position.set(0, -1000, 300);
  SETS.lab.position.set(0, -1000, -300);
  const setOf = { scarf: 'studio', drain: 'studio', flex: 'studio', ore: 'studio', rice: 'studio', finale: 'studio',
    years: 'desk', faraday: 'desk', crucible: 'furnace', fire: 'furnace', map: 'forge', anvil: 'forge', etch: 'forge', mine: 'forge', lost: 'forge',
    micro: 'micro', bands: 'micro', duo: 'lab' };

  // ---------------------------------------------------------------- the sword (one, moved between sets)
  const sword = buildSword();
  const SU = sword.U;
  function putSword(setName, pos, rot, order = 'XYZ') {
    if (sword.group.parent !== SETS[setName]) SETS[setName].add(sword.group);
    sword.group.visible = true; sword.hilt.visible = true;
    sword.group.position.copy(pos); sword.group.rotation.set(rot.x, rot.y, rot.z, order);
    sword.group.updateMatrixWorld(true);
  }
  function resetBlade() {
    SU.uPattern.value = 1; SU.uMask.value.set(10, 0.03, 1); SU.uHeat.value = 0; SU.uScale.value = 0; SU.uWet.value.set(-1, -1, 0);
    SU.uGhost.value = 0; SU.uBend.value = 0; SU.uDust.value = 0;
  }
  const swordPt = (s, w = 0, z = 0) => { const f = frameS(s); return V3(f.cx + f.nx * w, f.cy + f.ny * w, z).applyMatrix4(sword.group.matrixWorld); };

  // ---------------------------------------------------------------- studio
  const st = SETS.studio;
  const backdrop = studioBackdrop({}); st.add(backdrop.mesh);
  const studioEnv = softboxEnv(renderer);
  const SL = studioLights({}); st.add(SL.group);
  const SW_POS = V3(-0.4, 0, 0), SW_ROT = 0.12;
  const swordM = new THREE.Matrix4().compose(SW_POS, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, SW_ROT)), V3(1, 1, 1));
  const swordInv = swordM.clone().invert();
  const SCARF_V0 = [0, -0.2, 0];
  const scarf = buildScarf({ mat: swordM.elements, inv: swordInv.elements, center: [0.0, 0.6, 0.0], v0: SCARF_V0, tEnd: 4.6, pre: 3.0 });
  st.add(scarf.group);
  const SLOW = 0.22, T_SLICE = A.slice + 0.05;
  const scarfTau = (u) => scarf.sim.contact + (u - T_SLICE) * SLOW;
  const embers = motes({ n: 260, box: [3.2, 2.6, 2.2], center: [0, 0.3, -0.9], D, kind: 'ember', size: 0.008, seed: 3, rise: 0.09 });
  const dust = motes({ n: 220, box: [2.0, 1.8, 1.6], center: [0, 0.2, 0.2], D, kind: 'dust', size: 0.0035, seed: 5, rise: 0.01, bright: 0.25 });
  st.add(embers.points, dust.points);
  const ore = buildOre({}); st.add(ore.group);
  // flex: a soft glowing card behind the blade, so the bend reads as a silhouette
  const cardU = { uOp: { value: 0 } };
  const flexCard = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.ShaderMaterial({ uniforms: cardU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv - 0.5; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uOp; varying vec2 vU;
      void main(){ float r2 = dot(vU * vec2(1.6, 0.9), vU * vec2(1.6, 0.9));
        vec3 c = mix(vec3(0.95, 0.6, 0.32), vec3(0.25, 0.32, 0.5), smoothstep(0.0, 0.35, r2)) * exp(-r2 * 7.) * 0.85;
        gl_FragColor = vec4(c * uOp, uOp * exp(-r2 * 7.)); }` }));
  flexCard.visible = false; SETS.studio.add(flexCard);
  const ORE_POS = V3(0.0, 0.02, 0.05);
  const rice = buildRice(); st.add(rice.mesh);
  const RICE_POS = V3(0.12, -0.035, 0.16);
  rice.mesh.position.copy(RICE_POS); rice.mesh.rotation.set(0.3, 0.5, 0.65);

  // ---------------------------------------------------------------- desk
  const DK = buildDesk(); SETS.desk.add(DK.group);
  const deskDust = motes({ n: 260, box: [1.4, 1.0, 0.9], center: [-0.3, 0.45, 0.0], D, kind: 'dust', size: 0.0024, seed: 9, rise: 0.004, bright: 0.6 });
  SETS.desk.add(deskDust.points);
  const DESK_SW = { pos: V3(-0.3, 0.0145, 0.06), rot: new THREE.Euler(-Math.PI / 2, 0.08, -0.018) };

  // ---------------------------------------------------------------- furnace
  const FU = buildFurnace({ D }); SETS.furnace.add(FU.group);
  FU.row.forEach((m, i) => m.position.set(0.2 + i * 0.105, 0, 0.36 + 0.07 * Math.sin(i * 1.7 + 0.4)));
  const cutClay = clay({ color: 0x6E3A22, soot: 0.05 });
  cutClay.U.uDis = FU.hc.U.uDis; cutClay.U.uHot = FU.hc.U.uHot; cutClay.mat.side = THREE.DoubleSide;
  FU.cutA.material = cutClay.mat; FU.cutB.material = cutClay.mat;
  FU.seal.material = FU.hc.mat;
  const lamp = new THREE.PointLight(0xFFB070, 1.4, 3, 1.6); lamp.position.set(0.55, 0.5, 0.95); FU.group.add(lamp);
  const HERO_FRONT = V3(0.0, 0, 0.55), HERO_FIRE = V3(0.0, 0.095, 0.05);

  // ---------------------------------------------------------------- forge
  const mapTex = await new THREE.TextureLoader().loadAsync('/assets/map.png');
  mapTex.colorSpace = THREE.SRGBColorSpace; mapTex.anisotropy = 8;
  const FG = buildForge({ mapTex }); SETS.forge.add(FG.group);
  const SP = sparks({ n: 900, size: 0.0035 }); SP.U.uScale.value = 0.38; SETS.forge.add(SP.points);
  const recipeTex = handwriting({ title: '', seed: 11, lines: 17, w: 768, h: 1024 });
  const recipe = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.27), new THREE.MeshStandardMaterial({ map: recipeTex, roughness: 0.85 }));
  recipe.rotation.set(-Math.PI / 2, 0, 0.35); recipe.position.set(-0.32, BENCH.y + 0.002, -0.16); recipe.receiveShadow = true; FG.bench.add(recipe);
  const BENCH_SW = { pos: V3(BENCH.x - 0.47, BENCH.y + 0.0036, 0.13), rot: new THREE.Euler(-Math.PI / 2, 0.06, 0) };
  // route geometry (the same arc length the map shader uses)
  const asp = MAPG.w / MAPG.h;
  const ruv = ROUTE.map(([lo, la]) => [(lo - MAPG.lon0) / (MAPG.lon1 - MAPG.lon0) * asp, 1 - (MAPG.lat1 - la) / (MAPG.lat1 - MAPG.lat0)]);
  const rlen = [0]; for (let i = 1; i < ruv.length; i++) rlen.push(rlen[i - 1] + Math.hypot(ruv[i][0] - ruv[i - 1][0], ruv[i][1] - ruv[i - 1][1]));
  function routeAt(u) {
    const s = clamp01(u) * rlen[rlen.length - 1];
    for (let i = 1; i < rlen.length; i++) if (s <= rlen[i]) { const k = (s - rlen[i - 1]) / (rlen[i] - rlen[i - 1]); return [lerp(ROUTE[i - 1][0], ROUTE[i][0], k), lerp(ROUTE[i - 1][1], ROUTE[i][1], k)]; }
    return ROUTE[ROUTE.length - 1];
  }
  const mapPt = (lon, lat) => { const [x, y] = mapXY(lon, lat); return FG.mapMesh.localToWorld(V3(x, -y, 0.004)).sub(SETS.forge.position); };
  const mapRoute = (t) => ramp(t, startOf('map') + 0.02, endOf('map') - 0.18, ease.inOut);

  // ---------------------------------------------------------------- micro, lab
  const MI = buildMicro({}); SETS.micro.add(MI.group);
  const LB = buildLab(); SETS.lab.add(LB.group);

  // ================================================================== cameras (set-local)
  const FRAME0 = { d: 1.3, ty: 0.27, ang: 0.05 };
  function camLegend(u) {
    const orbit = 0.035 * Math.sin(PH(u) * 2);
    if (u >= 0) {
      const k = ramp(u, 0, 2.25, ease.inOut);
      const d = lerp(FRAME0.d, 0.9, k) - 0.1 * ramp(u, 2.25, 4.6, ease.out);
      const ty = lerp(FRAME0.ty, 0.075, ramp(u, 0, 2.15, ease.inOut)) - 0.06 * ramp(u, 2.25, 4.6);
      const ang = orbit + FRAME0.ang + 0.13 * ramp(u, 0, 4.6, ease.inOut);
      return { pos: V3(Math.sin(ang) * d, ty + 0.035, Math.cos(ang) * d), tgt: V3(0.0, ty, 0), fov: 32 };
    }
    const back = ramp(u, -2.6, 0, ease.inOut);
    const g = ramp(u, -6.2, -2.2, ease.inOut);
    const near = { pos: V3(lerp(0.26, -0.1, g), lerp(0.075, 0.1, g), lerp(0.2, 0.26, g)), tgt: V3(lerp(0.2, -0.16, g), 0.03, 0) };
    const ang = orbit + FRAME0.ang;
    const far = { pos: V3(Math.sin(ang) * FRAME0.d, FRAME0.ty + 0.035, Math.cos(ang) * FRAME0.d), tgt: V3(0, FRAME0.ty, 0) };
    return { pos: near.pos.clone().lerp(far.pos, back), tgt: near.tgt.clone().lerp(far.tgt, back), fov: lerp(30, 32, back) };
  }
  // a camera looking at the blade face at sword-space point (s along, w across) from distance d, the blade running up
  // the frame (up = the blade's tangent); yaw tilts the view toward the tip, pitch toward the edge
  function bladeCam(s, w, d, { yaw = 0.35, pitch = 0.0, roll = 0 } = {}, setName = 'studio') {
    const f = frameS(s);
    const p = V3(f.cx + f.nx * w, f.cy + f.ny * w, 0);
    const n = V3(Math.sin(yaw) * f.tx, Math.sin(yaw) * f.ty, Math.cos(yaw)).add(V3(f.nx, f.ny, 0).multiplyScalar(Math.sin(pitch))).normalize();
    const up = V3(f.tx, f.ty, 0).applyAxisAngle(n, roll);
    const m = sword.group.matrixWorld;
    const tgt = p.clone().applyMatrix4(m), pos = p.clone().addScaledVector(n, d).applyMatrix4(m);
    return { pos: pos.sub(SETS[setName].position), tgt: tgt.sub(SETS[setName].position), up: up.transformDirection(m) };
  }
  // a camera at sword-space point (s, w) looking back along a direction mixed from the edge normal, the face normal
  // and the tangent (ke, kz, kt); up = the blade's tangent. Edge-on views show the flex.
  function edgeCam(s, w, d, ke, kz, kt, setName = 'studio') {
    const f = frameS(s);
    const p = V3(f.cx + f.nx * w, f.cy + f.ny * w, 0);
    const n = V3(f.nx * ke + f.tx * kt, f.ny * ke + f.ty * kt, kz).normalize();
    const m = sword.group.matrixWorld;
    const tgt = p.clone().applyMatrix4(m), pos = p.clone().addScaledVector(n, d).applyMatrix4(m);
    return { pos: pos.sub(SETS[setName].position), tgt: tgt.sub(SETS[setName].position), up: V3(f.tx, f.ty, 0).transformDirection(m) };
  }
  const lerpCam = (a, b, k) => ({ pos: a.pos.clone().lerp(b.pos, k), tgt: a.tgt.clone().lerp(b.tgt, k), fov: lerp(a.fov ?? 32, b.fov ?? 32, k),
    up: (a.up || V3(0, 1, 0)).clone().lerp(b.up || V3(0, 1, 0), k).normalize() });
  const keyCam = (t, keys, fn = ease.inOut) => {   // keys: [t, {pos, tgt, fov}]
    if (t <= keys[0][0]) return lerpCam(keys[0][1], keys[0][1], 0);
    for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) return lerpCam(keys[i - 1][1], keys[i][1], fn(clamp01((t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]))));
    return lerpCam(keys[keys.length - 1][1], keys[keys.length - 1][1], 0);
  };
  const C = (px, py, pz, tx, ty, tz, fov = 32) => ({ pos: V3(px, py, pz), tgt: V3(tx, ty, tz), fov });
  const shake = (t, list, amp) => list.reduce((s, tb) => s + (t > tb ? amp * Math.exp(-(t - tb) * 14) * Math.sin((t - tb) * 90) : 0), 0);
  const wetFront = (t) => lerp(-0.03, BLADE.L + 0.03, ramp(t, A.washed - 0.05, A.pattern1 + 0.05, ease.inOut));
  const patFront = (t) => lerp(-0.05, BLADE.L + 0.05, ramp(t, A.pattern1 - 0.05, A.appeared + 0.4, ease.inOut));

  function cameraFor(shot, t) {
    const o = SETS[setOf[shot]].position;
    const s0 = startOf(shot), s1 = endOf(shot), u = t - s0;
    let c;
    if (shot === 'scarf' || shot === 'finale') c = camLegend(tau(t));
    else if (shot === 'drain') {
      c = bladeCam(lerp(0.36, 0.52, u / 4.6), 0.004, lerp(0.2, 0.17, u / 4.6), { yaw: -0.5, pitch: 0.12 }); c.fov = 30;
    } else if (shot === 'years') {
      c = keyCam(t, [[s0, C(0.84, 0.68, 0.34, 0.0, 0.0, 0.07, 32)], [s1, C(0.7, 0.54, 0.27, 0.03, 0.0, 0.075, 32)]], ease.linear);
    } else if (shot === 'crucible') {
      c = keyCam(t, [[s0, C(0.34, 0.62, 1.6, 0.0, 0.18, 0.15, 32)], [A.smiths1, C(0.26, 0.52, 1.28, 0.02, 0.14, 0.3, 32)],
        [A.iron1 - 0.25, C(0.04, 0.5, 0.7, 0.0, 0.05, 0.55, 30)], [A.clay - 0.2, C(0.05, 0.47, 0.72, 0.0, 0.06, 0.55, 30)],
        [s1, C(0.1, 0.38, 0.84, 0.0, 0.07, 0.55, 30)]]);
    } else if (shot === 'fire') {
      c = keyCam(t, [[s0, C(0.36, 0.52, 0.78, 0.0, 0.15, 0.05, 32)], [A.iron2 - 0.3, C(0.22, 0.4, 0.6, 0.0, 0.16, 0.05, 32)],
        [A.iron2 + 0.35, C(0.0, 0.2, 0.34, 0.0, 0.165, 0.05, 30)], [A.melted + 0.3, C(0.0, 0.19, 0.29, 0.0, 0.16, 0.05, 30)],
        [A.cakes1 + 0.35, C(0.0, 0.3, 0.23, 0.0, 0.112, 0.05, 30)], [s1, C(0.05, 0.27, 0.2, 0.0, 0.112, 0.05, 30)]]);
    } else if (shot === 'map') {
      const head = routeAt(mapRoute(t - 0.1)), tg = mapPt(head[0], head[1]);
      const mid = mapPt(57, 25); tg.lerp(mid, 0.25);
      c = { pos: tg.clone().add(V3(0.03, 0.5, 0.34)), tgt: tg, fov: 32 };
    } else if (shot === 'anvil') {
      c = keyCam(t, [[s0, C(0.36, 0.8, 0.48, 0.0, 0.64, 0.0, 30)], [s1, C(0.26, 0.74, 0.38, -0.01, 0.635, 0.0, 30)]], ease.linear);
      c.pos.y += shake(t, BLOWS, 0.0025);
    } else if (shot === 'etch') {
      const wf = wetFront(t), pf = patFront(t);
      const pW = swordPt(clamp01(wf / BLADE.L), 0, 0.004).sub(SETS.forge.position);
      const pP = swordPt(Math.min(clamp01(pf / BLADE.L * 0.92 + 0.04), 0.72), 0, 0.004).sub(SETS.forge.position);
      // from the hilt end the blade runs up the frame and mirrors the window beyond the tip
      const wide = C(BENCH.x - 0.78, 1.22, 0.4, BENCH.x - 0.08, 0.83, 0.13, 34);
      const pour = { pos: pW.clone().add(V3(-0.36, 0.4, 0.26)), tgt: pW.clone().add(V3(0.02, 0.07, -0.02)), fov: 32 };
      const macro = { pos: pP.clone().add(V3(-0.1, 0.13, 0.07)), tgt: pP.clone(), fov: 30 };
      const dive = { pos: pP.clone().add(V3(-0.02, 0.035, 0.018)), tgt: pP.clone(), fov: 30 };
      c = lerpCam(wide, pour, ramp(t, A.blade1, A.washed + 0.2));
      c = lerpCam(c, macro, ramp(t, A.pattern1 - 0.3, A.pattern1 + 0.35));
      c = lerpCam(c, dive, ramp(t, s1 - 0.45, s1, ease.in));
    } else if (shot === 'micro') {
      const k1 = ramp(t, s0, s0 + 1.5, ease.out), k2 = ramp(t, s0 + 1.2, s1, ease.inOut);
      const h = lerp(2.6, 0.95, k1) - 0.5 * k2;
      c = { pos: V3(lerp(0.0, 0.42, k2), h, lerp(0.15, 0.62, k2) + 0.2 * k1 * (1 - k2)), tgt: V3(0.05, 0, onBand(0.05, 0) + 0.02 * k2), fov: 32 };
    } else if (shot === 'flex') {
      const near = edgeCam(0.42, frameS(0.42).edge - 0.001, 0.065, 1, 0.6, 0.3);
      const mid = edgeCam(0.42, 0, 1.75, 1, 0.95, 0.0);
      c = lerpCam(near, mid, ramp(t, A.sharp + 0.25, A.brittle - 0.45, ease.inOut)); c.fov = lerp(28, 32, ramp(t, A.sharp, A.brittle));
    } else if (shot === 'faraday') {
      c = keyCam(t, [[s0, C(0.14, 0.3, 0.33, 0.07, 0.0, 0.0, 32)], [A.tried, C(0.2, 0.27, 0.4, 0.11, 0.0, 0.08, 32)],
        [A.failed - 0.2, C(0.32, 0.22, 0.48, 0.2, 0.0, 0.2, 30)], [s1, C(0.3, 0.2, 0.44, 0.2, 0.0, 0.21, 30)]]);
    } else if (shot === 'duo') {
      c = keyCam(t, [[s0, C(-0.78, 1.2, 0.24, -0.89, 1.11, -0.15, 30)], [A.nineties + 0.3, C(-0.74, 1.22, 0.34, -0.88, 1.1, -0.15, 30)],
        [A.metall - 0.05, C(0.0, 1.55, 1.5, -0.6, 1.0, -0.3, 38)], [A.smith3 - 0.45, C(-0.04, 1.5, 1.38, -0.6, 1.0, -0.3, 38)],
        [A.smith3 + 0.05, C(0.52, 1.02, 1.05, 0.95, 0.6, -0.05, 32)], [s1, C(0.56, 0.98, 0.96, 0.95, 0.6, -0.05, 32)]]);
    } else if (shot === 'ore') {
      const k = ramp(t, s0, s1, ease.inOut), a = 0.25 * Math.sin(PH(t) * 3) - 0.15 + 0.35 * k;
      const d = lerp(0.62, 0.45, k);
      c = { pos: ORE_POS.clone().add(V3(Math.sin(a) * d, 0.06 - 0.03 * k, Math.cos(a) * d)), tgt: ORE_POS.clone(), fov: 30 };
    } else if (shot === 'rice') {
      const k = ramp(t, s0 + 0.15, s1 - 0.2, ease.inOut);
      const d = Math.exp(lerp(Math.log(0.042), Math.log(1.75), k));
      const dir = V3(0.22, 0.12, 1).normalize();
      const tg = RICE_POS.clone().lerp(V3(-0.02, -0.04, 0.0), ramp(k, 0.25, 1));
      const up = V3(0, 1, 0).lerp(V3(Math.cos(SW_ROT), Math.sin(SW_ROT), 0), ramp(k, 0.3, 1)).normalize();
      c = { pos: tg.clone().addScaledVector(dir, d), tgt: tg, fov: 30, up };
    } else if (shot === 'bands') {
      c = keyCam(t, [[s0, C(-0.3, 0.86, 0.9, 0.05, 0.0, 0.0, 32)], [s1, C(0.12, 0.62, 0.74, 0.05, 0.0, 0.02, 32)]], ease.linear);
      c.pos.y += shake(t, PULSES, 0.006);
    } else if (shot === 'mine') {
      const k = ramp(t, s0, s1, ease.inOut);
      const tg = mapPt(lerp(70, 78.0, k), lerp(20, 15.6, k));
      c = { pos: tg.clone().add(V3(0.02, lerp(0.52, 0.3, k), lerp(0.36, 0.2, k))), tgt: tg, fov: 32 };
    } else if (shot === 'lost') {
      const tip = swordPt(0.92, 0, 0.004).sub(SETS.forge.position), midB = swordPt(0.5, 0, 0.004).sub(SETS.forge.position), base = swordPt(0.12, 0, 0.004).sub(SETS.forge.position);
      // from the front of the bench, like the etch shot (the blade mirrors the window), closing in on the plain steel
      const P = (k) => swordPt(k, 0, 0.004).sub(SETS.forge.position);
      c = keyCam(t, [[s0, { pos: P(0.3).add(V3(0.12, 0.36, 0.4)), tgt: P(0.32), fov: 32 }],
        [A.lost - 0.2, { pos: P(0.45).add(V3(0.05, 0.16, 0.15)), tgt: P(0.45), fov: 30 }],
        [s1, { pos: P(0.52).add(V3(0.03, 0.1, 0.1)), tgt: P(0.52), fov: 30 }]]);
    } else c = { pos: V3(0, 0.3, 2), tgt: V3(0, 0, 0), fov: 32 };
    c.pos.add(o); c.tgt.add(o);
    return c;
  }

  // ================================================================== per-set state
  function updateStudio(t, shot) {
    const u = tau(t);
    backdrop.U.uPhase.value = PH(t); backdrop.U.uWrap.value = ramp(t, D - 3.0, D - 0.1, ease.inOut);
    embers.U.uT.value = t; dust.U.uT.value = t;
    scene.environmentRotation.set(0, PH(t) * 2 + 0.6 * Math.sin(PH(t) * 3), 0);
    resetBlade();
    putSword('studio', SW_POS, new THREE.Euler(0, 0, SW_ROT));
    scarf.update(shot === 'scarf' || shot === 'finale' ? scarfTau(u) : -99);
    ore.group.visible = shot === 'ore'; rice.mesh.visible = shot === 'rice';
    flexCard.visible = false;
    if (shot === 'drain') {
      const k = ramp(t, A.stopped - 0.05, A.working_e + 0.25, ease.inOut);
      SU.uMask.value.set(lerp(BLADE.L + 0.05, -0.05, k), 0.05, 1);
    }
    if (shot === 'flex') {
      // the edge glint sweeps along the bevel; then the blade bends and springs back
      scene.environmentRotation.set(0, lerp(-0.9, 0.9, ramp(t, startOf('flex'), A.sharp + 0.5, ease.inOut)) + PH(t) * 2, 0);
      const pull = ramp(t, A.without - 0.1, A.brittle - 0.25, ease.inOut);
      const rel = t - (A.brittle - 0.25);
      const fc = cameraFor('flex', t), dir = fc.tgt.clone().sub(fc.pos).normalize();
      flexCard.visible = true; flexCard.position.copy(fc.tgt).addScaledVector(dir, 0.8); flexCard.lookAt(fc.pos);
      cardU.uOp.value = ramp(t, A.sharp + 0.2, A.brittle - 0.5, ease.inOut);
      SU.uBend.value = -(rel < 0 ? 0.17 * pull : 0.17 * Math.exp(-rel * 3.2) * Math.cos(rel * 2 * Math.PI * 3.0));
    }
    if (shot === 'ore') {
      sword.group.visible = false;
      ore.group.position.copy(ORE_POS); ore.group.rotation.set(0.25, 0.3 + (t - startOf('ore')) * 0.32, 0.1);
      const scan = ramp(t, A.hiding - 0.2, A.indian + 0.25, ease.inOut);
      ore.U.uScan.value = lerp(-1.25, 1.3, scan); ore.U.uX.value = 1; ore.U.uT.value = t;
      ore.VU.uT.value = t; ore.VU.uScan.value = ore.U.uScan.value;
      ore.VU.uOp.value = 0.45 * ramp(t, A.tracew - 0.2, A.tracew + 0.4) + 0.75 * ramp(t, A.vanadium - 0.15, A.vanadium + 0.2);
      ore.VU.uBoost.value = Math.exp(-Math.max(0, t - A.vanadium) * 2.5) * (t > A.vanadium - 0.1 ? 1 : 0);
    }
    if (shot === 'rice') rice.mesh.rotation.set(0.3, 0.5 + (t - startOf('rice')) * 0.35, 0.65);
  }

  function updateDesk(t, shot) {
    const years = shot === 'years';
    DK.far.visible = !years;
    deskDust.U.uT.value = t; deskDust.points.visible = years;
    if (years) {
      const s0 = startOf('years');
      putSword('desk', DESK_SW.pos, DESK_SW.rot, 'YXZ'); resetBlade();
      SU.uPattern.value = 0; SU.uDust.value = 0.85 * ramp(t, s0 + 0.2, endOf('years') - 0.2, ease.inOut);
      // the time-lapse: about four days, the sun sweeping through the window, the candle at night
      const th = (t - s0) / 0.74 * Math.PI * 2 + 0.6;
      const day = Math.sin(th), dk = clamp01(day * 3.5 + 0.2);
      DK.sun.position.set(-3.0, 0.9 + 1.9 * Math.max(day, 0), 2.4 * Math.cos(th)); DK.sun.target.position.set(0, 0, 0);
      DK.sun.intensity = 5.5 * dk; DK.sun.color.setRGB(1, lerp(0.62, 0.9, Math.max(day, 0)), lerp(0.4, 0.78, Math.max(day, 0)));
      DK.sky.intensity = 0.55 * dk; DK.amb.intensity = 0.25;
      const hgt = 0.05 + 0.15 * (1 - ((t - s0) / 1.48 % 1));
      DK.candle.set(t, hgt, clamp01(1 - dk * 1.4));
      deskDust.U.uOp.value = 0.3 + 1.2 * dk;
      DK.candle2.set(t, 0.14, 0);
    } else {
      DK.sun.intensity = 0; DK.sky.intensity = 0.06; DK.amb.intensity = 0.18;
      DK.candle.set(t, 0.11, 1); DK.candle2.set(t + 3.1, 0.14, 1);
    }
  }

  function updateFurnace(t, shot) {
    FU.coal.U.uT.value = t; FU.skyU.uT.value = t; FU.melt.U.uT.value = t;
    const fire = shot === 'fire';
    const closeIn = fire && t > A.iron2 - 0.5;
    FU.flames.forEach(([f, a, b], i) => { f.U.uT.value = t + a * 10; const fl = 1 + 0.25 * Math.sin(t * (7 + b * 5) + i);
      f.mesh.scale.set(0.09 + 0.03 * a, (0.18 + 0.1 * b) * fl, 1);
      f.U.uI.value = fire ? 0.16 : 0.5; f.mesh.visible = !(closeIn && f.mesh.position.z > -0.08); });
    FU.glow.intensity = (fire ? 0.32 : 1) * (5.5 + 0.8 * Math.sin(t * 6.1) + 0.5 * Math.sin(t * 13.7));
    FU.coal.U.uGlow.value = fire ? lerp(0.85, 0.55, ramp(t, A.iron2 - 0.5, A.iron2 + 0.3)) : 1;
    FU.coal.U.uCutZ.value = fire ? lerp(0.45, 0.05, ramp(t, A.iron2 - 0.45, A.iron2 + 0.25, ease.inOut)) : 9;
    FU.fc.U.uCutZ.value = FU.coal.U.uCutZ.value;
    FU.coal.U.uHole.value.set(HERO_FIRE.x, HERO_FIRE.z, fire && t > A.iron2 - 0.5 ? 0.037 : 0);
    FU.hero.position.copy(fire ? HERO_FIRE : HERO_FRONT); FU.hero.rotation.set(0, fire ? Math.PI / 2 : 0.4, 0);
    lamp.intensity = fire ? 0.4 : 1.4;
    // lid and seal
    const lidK = fire ? 1 : ramp(t, A.clay - 0.4, A.clay + 0.05, ease.in);
    FU.lid.position.set(0, lerp(0.42, CRU.top + 0.008, lidK), 0); FU.lid.visible = lidK > 0;
    FU.seal.position.set(0, CRU.top + 0.002, 0); const sk = fire ? 1 : ramp(t, A.clay, A.clay + 0.35, ease.out); FU.seal.scale.setScalar(Math.max(sk, 1e-3)); FU.seal.visible = sk > 0.01;
    // iron pieces and leaves fall in, then sit, glow, melt
    const melt = fire ? ramp(t, A.melted - 0.35, A.melted + 0.45, ease.inOut) : 0;
    const cake = fire ? ramp(t, A.cakes1 - 0.3, A.cakes1 + 0.15, ease.inOut) : 0;
    FU.pieces.forEach((p, i) => {
      const t0 = A.iron1 - 0.3 + p.delay;
      const k = fire ? 1 : ramp(t, t0, t0 + 0.32, ease.in);
      p.m.visible = (fire || t > t0 - 0.05) && melt < 0.98;
      p.m.position.copy(p.rest).setY(lerp(0.44, p.rest.y, k) - melt * 0.02 * (i / 7));
      p.m.rotation.set(p.rot.x + (1 - k) * 3, p.rot.y + (1 - k) * 2, p.rot.z);
      p.m.scale.setScalar(Math.max(1 - melt * (0.7 + 0.3 * i / 7), 0.001));
    });
    FU.iron.U.uHeat.value = fire ? lerp(0.0, 0.58, ramp(t, A.fired + 0.3, A.melted, ease.inOut)) : 0;
    const charK = fire ? ramp(t, A.drank - 0.4, A.carbon + 0.2) : 0;
    FU.leaf.U.uChar.value = charK;
    FU.leaves.forEach((l, i) => {
      const t0 = A.leaves - 0.25 + l.delay;
      const k = fire ? 1 : ramp(t, t0, t0 + 0.55, ease.inOut);
      l.m.visible = (fire || t > t0 - 0.05) && charK < 0.99;
      const sw = (1 - k) * 0.03 * Math.sin(t * 9 + i);
      l.m.position.set(l.rest.x + sw, lerp(0.42, l.rest.y, k), l.rest.z + sw * 0.6);
      l.m.rotation.set(l.rot.x + (1 - k) * Math.sin(t * 7 + i), l.rot.y, l.rot.z + (1 - k) * 1.5);
      l.m.scale.setScalar(Math.max(1 - charK * 0.85, 0.001));
    });
    FU.carbonU.uK.value = fire ? ramp(t, A.drank - 0.1, A.carbon + 0.45) : 0;
    FU.carbonU.uOp.value = fire ? ramp(t, A.drank - 0.2, A.drank + 0.1) * (1 - ramp(t, A.melted - 0.2, A.melted + 0.2)) : 0;
    FU.carbon.visible = FU.carbonU.uOp.value > 0.001;
    // the melt pool rises, then becomes the cake
    const h = 0.017 * melt;
    FU.pool.visible = melt > 0.01 && cake < 0.99;
    const ry = CRU.floor + Math.max(h, 0.001), rr = CRU.rIn(Math.max(ry, 0.02)) * 0.98;
    FU.pool.scale.set(rr, Math.max(h, 0.001), rr); FU.pool.position.set(0, CRU.floor + h / 2, 0);
    FU.melt.U.uHeat.value = 0.17;
    FU.cake.visible = cake > 0.01; FU.cake.position.set(0, CRU.floor, 0); FU.cake.scale.set(0.9, 1.2 * Math.max(cake, 0.01), 0.9);
    FU.cakeU.uHeat.value = 0.58 - 0.36 * ramp(t, A.cakes1 + 0.2, endOf('fire'), ease.out);
    // the clay: hot in the coals; the front half fades for the cutaway; the whole pot breaks away from the cake
    FU.hc.U.uHot.value = fire ? 0.24 * ramp(t, A.fired, A.fired + 0.9) * (1 - 0.45 * ramp(t, A.iron2 - 0.3, A.iron2 + 0.3)) : 0;
    const cutK = fire ? ramp(t, A.iron2 - 0.2, A.iron2 + 0.3, ease.inOut) : 0;
    FU.frontMat.opacity = 1 - cutK; FU.frontHalf.visible = cutK < 0.995;
    FU.cutA.visible = FU.cutB.visible = fire;
    const dis = fire ? ramp(t, A.cakes1 - 0.1, A.cakes1 + 0.6, ease.in) : 0;
    FU.hc.U.uDis.value = dis > 0 ? lerp(-0.05, 1.05, dis) : -1;
  }

  function updateForge(t, shot) {
    FG.coalU.uT.value = t; FG.map.U.uT.value = t;
    FG.flames.forEach(([f, a]) => { f.U.uT.value = t + a * 10; });
    FG.fire.intensity = 8 + 1.2 * Math.sin(t * 5.3) + 0.7 * Math.sin(t * 12.9);
    resetBlade();
    const mapShot = shot === 'map' || shot === 'mine';
    FG.mapMesh.visible = mapShot; recipe.visible = shot === 'lost';
    FG.wp.visible = shot === 'anvil'; FG.cake.visible = false; FG.tongs.visible = shot === 'anvil';
    FG.hammer.visible = shot === 'anvil';
    FG.stream.visible = false;
    FG.map.U.uRoute.value = 0; FG.map.U.uRouteOp.value = 0; FG.map.U.uMineOp.value = 0;
    FG.win.intensity = 0; FG.work.intensity = 0; FG.amb.intensity = 0.35;
    SP.set(t, []);
    if (sword.group.parent === SETS.forge) sword.group.visible = false;
    FG.ewer.position.set(0.36, BENCH.y, -0.16); FG.ewer.rotation.set(0, -0.5, 0);
    if (shot === 'map') {
      FG.map.U.uRoute.value = mapRoute(t); FG.map.U.uRouteOp.value = 1; FG.win.intensity = 22;
    } else if (shot === 'mine') {
      FG.map.U.uRoute.value = 1; FG.map.U.uRouteOp.value = 1 - 0.85 * ramp(t, A.ranout - 0.1, A.ranout + 0.5);
      FG.map.U.uMineOp.value = ramp(t, startOf('mine'), startOf('mine') + 0.3);
      FG.map.U.uMines.value = 1 - ramp(t, A.likely - 0.1, A.ranout + 0.15, ease.linear);
      FG.win.intensity = 16;
    } else if (shot === 'anvil') {
      const n = BLOWS.length;
      const k = BLOWS.reduce((s, tb) => s + ramp(t, tb, tb + 0.06, ease.out), 0) / n;
      const { L, W: Wd, T } = workDims(k);
      morphWork(FG.wp, L, Wd, T, 1 - clamp01(k * 2.6));
      FG.wp.position.set(-0.02, ANVIL_Y, 0);
      const flash = BLOWS.reduce((s, tb) => s + (t > tb ? Math.exp(-(t - tb) * 9) : 0), 0);
      FG.iron.U.uHeat.value = 0.6 + 0.1 * Math.min(flash, 1) - 0.05 * k;
      FG.tongs.position.set(-0.02 - L / 2 + 0.03, ANVIL_Y + T * 0.5, 0); FG.tongs.rotation.set(0, 0.05, -0.12);
      // the hammer: pivots at the smith's wrist behind the anvil, comes down on each blow, bounces back up
      const XS = [0.0, 0.3, -0.25, 0.15, -0.1, 0.32];
      let i = 0; for (let j = 0; j < n; j++) if (t > BLOWS[j] - 0.2) i = j;
      const xs = -0.02 + XS[i % 6] * L * 0.5;
      const PV = V3(xs, 0.76, -0.5);
      let a = -0.95;
      for (const tb of BLOWS) {
        if (t >= tb - 0.15 && t <= tb) a = -0.95 * (1 - ease.in((t - (tb - 0.15)) / 0.15));
        else if (t > tb && t < tb + 0.24) a = -0.95 * ease.out((t - tb) / 0.24);
      }
      FG.hammer.position.copy(PV); FG.hammer.rotation.set(a, 0, 0);
      FG.head.position.set(0, ANVIL_Y + T + 0.061 - PV.y, -PV.z);
      SP.set(t, BLOWS.map((tb, j) => [tb, -0.02 + XS[j % 6] * L * 0.5, ANVIL_Y + T, 0.0]));
      FG.win.intensity = 7; FG.amb.intensity = 0.5;
      FG.work.color.setHex(0xFFB070); FG.work.position.set(0.06, ANVIL_Y + 0.03, 0.16); FG.work.intensity = 1.1 * FG.iron.U.uHeat.value + 0.6 * flash;
    } else if (shot === 'etch' || shot === 'lost') {
      putSword('forge', BENCH_SW.pos, BENCH_SW.rot, 'YXZ');
      sword.hilt.visible = shot === 'lost';
      FG.win.intensity = shot === 'etch' ? 20 : 15;
      if (shot === 'etch') {
        SU.uPattern.value = 1; SU.uMask.value.set(patFront(t), 0.045, 1);
        const wf = wetFront(t); SU.uWet.value.set(wf, -0.1, 1);
        // the ewer floats over the wet front, tilted, and pours
        const pour = ramp(t, A.washed - 0.3, A.washed + 0.05) * (1 - ramp(t, A.pattern1 - 0.05, A.pattern1 + 0.35));
        const tilt = lerp(0.0, 1.0, ramp(t, A.blade1, A.washed - 0.1, ease.inOut)) * (1 - 0.6 * ramp(t, A.pattern1, A.pattern1 + 0.5));
        const fp = swordPt(clamp01(Math.max(wf, 0.02) / BLADE.L), 0, 0.004).sub(SETS.forge.position).sub(FG.bench.position);
        const lift = ramp(t, A.blade1 - 0.4, A.washed - 0.3, ease.inOut) * (1 - ramp(t, A.pattern1 + 0.1, A.pattern1 + 0.8, ease.inOut));
        const rest = V3(0.36, BENCH.y, -0.16);
        const sx = 0.165 * Math.cos(tilt) + 0.238 * Math.sin(tilt), sy = -0.165 * Math.sin(tilt) + 0.238 * Math.cos(tilt);
        const hover = V3(fp.x - sx, fp.y + 0.12 - sy, fp.z);
        FG.ewer.position.copy(rest).lerp(hover, lift); FG.ewer.rotation.set(0, lerp(-0.5, 0, lift), -tilt);
        FG.ewer.updateMatrixWorld(true);
        const spout = FG.ewer.localToWorld(FG.SPOUT.clone()).sub(SETS.forge.position).sub(FG.bench.position);
        const hit = V3(spout.x, fp.y + 0.001, spout.z), len = Math.max(spout.y - hit.y, 0.001);
        FG.stream.position.set(spout.x, (spout.y + hit.y) / 2, spout.z); FG.stream.scale.set(0.0032, len, 0.0032);
        FG.stream.visible = pour > 0.02; FG.st.U.uOp.value = pour; FG.st.U.uT.value = t;
      } else {
        SU.uPattern.value = 0;
        SU.uGhost.value = Math.sin(Math.PI * ramp(t, A.secret - 0.25, A.had + 0.1, ease.linear)) ** 2;
        FG.fire.intensity *= 0.75;
        // a cool fill over the bench so the plain steel reads as steel, not as a dark slot

      }
    }
  }

  function updateMicro(t, shot) {
    MI.MU.uT.value = t; MI.VU.uT.value = t;
    if (shot === 'micro') {
      MI.CU.uBand.value = 1; MI.MU.uBand.value = 1; MI.CU.uHeat.value = 0; MI.MU.uHeat.value = 0; MI.VU.uOp.value = 0;
    } else {
      const b = pulseSum(t, PULSES, 0.26) / PULSES.length;
      MI.CU.uBand.value = b; MI.MU.uBand.value = b;
      let heat = 0, hx = -9;
      for (const tp of PULSES) if (t > tp - 0.05) { const a = t - tp + 0.05; heat = Math.exp(-a * 4.5) * ramp(a, 0, 0.05); hx = -2.6 + a * 9; }
      MI.CU.uHeat.value = heat; MI.MU.uHeat.value = heat * 0.5; MI.CU.uHeatX.value = hx; MI.MU.uHeatX.value = hx;
      MI.VU.uOp.value = ramp(t, startOf('bands'), startOf('bands') + 0.3) * (1 - 0.5 * b);
    }
  }

  function updateLab(t) {
    LB.SU.uT.value = t;
    LB.iron.U.uHeat.value = 0.72 + 0.05 * Math.sin(t * 3.1);
    LB.glow.intensity = 6.5 + 0.8 * Math.sin(t * 5.7) + 0.4 * Math.sin(t * 13.1);
  }

  let lastCam = null;
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    const setName = setOf[shot];
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    scene.fog = null; scene.background = col('#000000'); scene.environment = roomEnv; scene.environmentIntensity = 0.25;
    scene.environmentRotation.set(0, 0, 0);
    if (setName === 'studio') { updateStudio(t, shot); scene.environment = studioEnv; scene.environmentIntensity = 1.0; }
    else if (setName === 'desk') { updateDesk(t, shot); scene.environmentIntensity = shot === 'years' ? 0.3 : 0.12; }
    else if (setName === 'furnace') { updateFurnace(t, shot); scene.environmentIntensity = 0.1; }
    else if (setName === 'forge') { updateForge(t, shot); scene.environmentIntensity = 0.26;
      if (shot === 'lost') scene.environmentIntensity = 0.32; }
    else if (setName === 'micro') { updateMicro(t, shot); scene.environmentIntensity = 0.35; scene.fog = new THREE.Fog(0x000000, 1.6, 4.5); }
    else if (setName === 'lab') { updateLab(t); scene.environmentIntensity = 0.32; }
    if (sword.group.parent !== SETS[setName]) sword.group.visible = false;
    scene.updateMatrixWorld(true);
    const cam = cameraFor(shot, t);
    if (Q.has('cam')) { const c = Q.get('cam').split(',').map(Number); cam.pos.set(c[0], c[1], c[2]).add(SETS[setName].position); cam.tgt.set(c[3], c[4], c[5]).add(SETS[setName].position); if (c[6]) cam.fov = c[6]; cam.up = null; }
    if (Q.has('envrot')) scene.environmentRotation.set(0, Number(Q.get('envrot')), 0);
    camera.position.copy(cam.pos); camera.fov = cam.fov; camera.up.copy(cam.up || V3(0, 1, 0));
    camera.near = shot === 'rice' ? 0.004 : 0.01; camera.far = 200;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tgt);
    camera.updateMatrixWorld(true);
    lastCam = cam;
    overlays(t, shot);
  }

  // ================================================================== overlays
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };
  const mk = (html, cls) => ov.el(html, cls);
  const el = {
    plate: mk('', 'plate'),
    title: mk('DAMASCUS STEEL', 't mid2'), tag: mk('· LEGEND ·', 't lab2 crim'),
    y1750: mk('1750', 't xl amb'), stopped: mk('THE RECIPE STOPPED WORKING', 't lab2'), nobody: mk('NOBODY KNEW WHY', 't mid2'),
    india: mk('SOUTH INDIA', 't mid2 amb'), crucSub: mk('CRUCIBLE STEEL', 't lab2'),
    cake: mk('WOOTZ CAKE', 't mid2 amb'), cakeSub: mk('HIGH-CARBON STEEL', 't lab2'),
    persia: mk('PERSIA &amp; SYRIA', 't mid2 amb'),
    hammer: mk('HAMMERED FOR DAYS', 't mid2'), hammerSub: mk('AT A GENTLE HEAT', 't lab2'),
    acid: mk('ACID', 't mid2 cool'), watered: mk('“WATERED” STEEL', 't mid2 steel'),
    microTag: mk('UNDER THE MICROSCOPE', 't lab2'),
    sharp: mk('SHARP EDGE', 't mid2'), brittle: mk('NOT BRITTLE', 't mid2'), brittleSub: mk('BENDS, DOESN’T SHATTER', 't lab2'),
    faraday: mk('MICHAEL FARADAY', 't mid2'), faradaySub: mk('1820', 't lab2 amb'), failed: mk('FAILED', 't mid2 crim'),
    y1990: mk('1990s', 't xl amb'), verhoeven: mk('JOHN VERHOEVEN', 't mid2 cool'), verhoevenSub: mk('METALLURGIST', 't lab2'),
    pendray: mk('AL PENDRAY', 't mid2 hot'), pendraySub: mk('BLADESMITH', 't lab2'),
    tile: mk('<div class="z">23</div><div class="sym">V</div><div class="nm">VANADIUM</div>', 'tile'),
    trace: mk('A TRACE', 't lab2 cool'),
    perSword: mk('PER SWORD', 't mid2'), ppm: mk('≈ 40 PARTS PER MILLION', 't lab2'),
    rounds: mk('HEAT · HAMMER · COOL', 't lab2'), roundN: mk('×1', 't mid2 amb'), bandsW: mk('BANDS', 't mid2 steel'),
    mines: mk('THE MINES RAN OUT', 't mid2'), likely: mk('(MOST LIKELY)', 't lab2'),
    same: mk('SAME RECIPE', 't mid2'), nopat: mk('NO PATTERN', 't mid2 crim'),
  };
  // 3D-anchored labels with a leader line and a dot
  const l3 = (html, color = '#F7F3EC') => ({ e: mk(html, 't lab3'), line: ov.line(color, 2.5), dot: ov.dot(color, 6) });
  const L3 = {
    iron: l3('IRON'), leaves: l3('LEAVES'), sealed: l3('SEALED IN CLAY'), carbon: l3('CARBON', '#FFB547'),
    crystals: l3('HARD CRYSTALS<span class="s">IRON CARBIDE</span>'), softer: l3('SOFTER STEEL'),
    bars: l3('NO PATTERN', '#FF3B4E'), ore: l3('INDIAN ORE'), rice: l3('1 GRAIN OF RICE'), vana: l3('VANADIUM', '#86CFFF'),
    minesL: l3('ORE MINES', '#FF6A2E'),
  };
  const SAFE = { x0: 50, x1: 1030, capTop: 1300, capBot: 1500 };
  function show3(L, world, op, { dx = 160, dy = -120 } = {}) {
    const hide = () => { L.e.style.opacity = 0; L.line.setAttribute('opacity', 0); L.dot.setAttribute('opacity', 0); };
    if (op <= 0.001 || !world) return hide();
    const s = toScreen(world, camera);
    if (!s.front) return hide();
    let x = s.x + dx, y = s.y + dy;
    const w = L.e.offsetWidth, h = L.e.offsetHeight;
    x = Math.min(Math.max(x, SAFE.x0 + w / 2), SAFE.x1 - w / 2);
    y = Math.min(Math.max(y, 250 + h / 2), 1680 - h / 2);
    if (y + h / 2 > SAFE.capTop && y - h / 2 < SAFE.capBot) y = y > (SAFE.capTop + SAFE.capBot) / 2 ? SAFE.capBot + h / 2 + 4 : SAFE.capTop - h / 2 - 4;
    ov.place(L.e, x, y, { anchor: 'c', opacity: op });
    const ly = y + (s.y > y ? h / 2 + 6 : -h / 2 - 6);
    const k = Math.min(1, op * 1.4);
    const ex = lerp(x, s.x, k), ey = lerp(ly, s.y, k);
    L.line.setAttribute('points', `${x.toFixed(1)},${ly.toFixed(1)} ${ex.toFixed(1)},${ey.toFixed(1)}`); L.line.setAttribute('opacity', op * 0.9);
    L.dot.setAttribute('cx', s.x.toFixed(1)); L.dot.setAttribute('cy', s.y.toFixed(1)); L.dot.setAttribute('opacity', op * ramp(op, 0.6, 1));
  }
  const W3 = (setName, v) => v.clone().add(SETS[setName].position);
  if (Q.has('cover')) document.getElementById('overlay').style.display = 'none';

  function overlays(t, shot) {
    const S = (n) => startOf(n), E = (n) => endOf(n);
    const titleOn = Math.max(1 - ramp(t, A.but1 - 0.3, A.but1 - 0.05), ramp(t, A.lives_e + 0.2, D - 0.15));
    const tops = {
      title: titleOn, tag: Math.min(titleOn, fadeIn(t, -1, 0) + (t > A.legend - 0.2 ? 1 : 0)),
      y1750: fadeWin(t, A.y1750 - 0.15, S('crucible') - 0.05), stopped: fadeWin(t, A.stopped - 0.1, S('years')), nobody: fadeWin(t, A.nobody - 0.1, S('crucible') - 0.05),
      india: fadeWin(t, A.indiaw - 0.1, S('fire') - 0.05), crucSub: fadeWin(t, A.smiths1 - 0.1, S('fire') - 0.05),
      cake: fadeWin(t, A.cakes1 - 0.05, S('map') - 0.02), cakeSub: fadeWin(t, A.steel1 - 0.1, S('map') - 0.02),
      persia: fadeWin(t, A.persia - 0.12, S('anvil') - 0.02),
      hammer: fadeWin(t, A.hammered - 0.1, S('etch') - 0.03), hammerSub: fadeWin(t, A.days - 0.1, S('etch') - 0.03),
      acid: fadeWin(t, A.acid - 0.12, A.pattern1 + 0.2), watered: fadeWin(t, A.flowing - 0.1, S('micro') - 0.03),
      microTag: fadeWin(t, A.ripples - 0.1, S('flex') - 0.05),
      sharp: fadeWin(t, A.sharp - 0.1, A.brittle - 0.2), brittle: fadeWin(t, A.brittle - 0.1, S('faraday') - 0.03), brittleSub: fadeWin(t, A.brittle + 0.1, S('faraday') - 0.03),
      faraday: fadeWin(t, A.faraday - 0.1, S('duo') - 0.03), faradaySub: fadeWin(t, A.faraday + 0.1, S('duo') - 0.03), failed: fadeWin(t, A.failed - 0.05, S('duo') - 0.03),
      y1990: fadeWin(t, A.nineties - 0.12, A.metall - 0.15), verhoeven: fadeWin(t, A.metall - 0.1, A.smith3 - 0.2), verhoevenSub: fadeWin(t, A.metall, A.smith3 - 0.2),
      pendray: fadeWin(t, A.smith3 - 0.1, S('ore') - 0.03), pendraySub: fadeWin(t, A.smith3, S('ore') - 0.03),
      tile: fadeWin(t, A.vanadium - 0.12, S('rice') - 0.03), trace: fadeWin(t, A.tracew - 0.1, S('rice') - 0.03),
      perSword: fadeWin(t, A.persword - 0.1, S('bands') - 0.03), ppm: fadeWin(t, A.persword + 0.25, S('bands') - 0.03),
      rounds: fadeWin(t, A.every - 0.1, S('mine') - 0.03), roundN: fadeWin(t, A.every - 0.05, S('mine') - 0.03), bandsW: fadeWin(t, A.bands2 - 0.05, S('mine') - 0.03),
      mines: fadeWin(t, A.ranout - 0.1, S('lost') - 0.03), likely: fadeWin(t, A.ranout + 0.25, S('lost') - 0.03),
      same: fadeWin(t, A.recipe2 - 0.1, A.lost - 0.15), nopat: fadeWin(t, A.lost - 0.1, S('finale') - 0.05),
    };
    ov.place(el.plate, 0, 0, { anchor: 'tl', opacity: 0.75 * Math.max(...Object.values(tops)) });
    // the counter: 1750 in the drain shot, then up to 1950 over the time-lapse
    const yr = t < S('years') ? 1750 : Math.round(lerp(1750, 1950, ramp(t, S('years') + 0.15, A.nobody + 0.3, ease.inOut)));
    if (el.y1750.textContent !== String(yr)) el.y1750.textContent = String(yr);
    const nR = Math.max(PULSES.filter((p) => t > p - 0.05).length, 1);
    if (el.roundN.textContent !== '×' + nR) el.roundN.textContent = '×' + nR;
    place(el.title, 540, 330, tops.title);
    place(el.tag, 540, 425, tops.tag);
    place(el.y1750, 540, 400, tops.y1750, popScale(t, A.y1750 - 0.15));
    place(el.stopped, 540, 535, tops.stopped);
    place(el.nobody, 540, 545, tops.nobody, popScale(t, A.nobody - 0.1));
    place(el.india, 540, 360, tops.india, popScale(t, A.indiaw - 0.1)); place(el.crucSub, 540, 445, tops.crucSub);
    place(el.cake, 540, 360, tops.cake, popScale(t, A.cakes1 - 0.05)); place(el.cakeSub, 540, 445, tops.cakeSub);
    place(el.persia, 540, 360, tops.persia, popScale(t, A.persia - 0.12));
    place(el.hammer, 540, 360, tops.hammer, popScale(t, A.hammered - 0.1)); place(el.hammerSub, 540, 445, tops.hammerSub);
    place(el.acid, 540, 360, tops.acid, popScale(t, A.acid - 0.12)); place(el.watered, 540, 360, tops.watered, popScale(t, A.flowing - 0.1));
    place(el.microTag, 540, 330, tops.microTag);
    place(el.sharp, 540, 360, tops.sharp, popScale(t, A.sharp - 0.1));
    place(el.brittle, 540, 360, tops.brittle, popScale(t, A.brittle - 0.1)); place(el.brittleSub, 540, 445, tops.brittleSub);
    place(el.faraday, 540, 360, tops.faraday, popScale(t, A.faraday - 0.1)); place(el.faradaySub, 540, 445, tops.faradaySub);
    place(el.failed, 540, 560, tops.failed, popScale(t, A.failed - 0.05));
    place(el.y1990, 540, 400, tops.y1990, popScale(t, A.nineties - 0.12));
    place(el.verhoeven, 540, 360, tops.verhoeven, popScale(t, A.metall - 0.1)); place(el.verhoevenSub, 540, 445, tops.verhoevenSub);
    place(el.pendray, 540, 360, tops.pendray, popScale(t, A.smith3 - 0.1)); place(el.pendraySub, 540, 445, tops.pendraySub);
    place(el.trace, 540, 330, tops.trace);
    place(el.tile, 540, 520, tops.tile, popScale(t, A.vanadium - 0.12));
    place(el.perSword, 540, 360, tops.perSword, popScale(t, A.persword - 0.1)); place(el.ppm, 540, 445, tops.ppm);
    const lastP = PULSES.filter((p) => t > p).slice(-1)[0];
    place(el.rounds, 540, 330, tops.rounds); place(el.roundN, 540, 415, tops.roundN, lastP !== undefined ? popScale(t, lastP) : null);
    place(el.bandsW, 540, 540, tops.bandsW, popScale(t, A.bands2 - 0.05));
    place(el.mines, 540, 360, tops.mines, popScale(t, A.ranout - 0.1)); place(el.likely, 540, 445, tops.likely);
    place(el.same, 540, 360, tops.same, popScale(t, A.recipe2 - 0.1)); place(el.nopat, 540, 360, tops.nopat, popScale(t, A.lost - 0.1));
    // 3D labels
    const heroW = (v) => FU.hero.localToWorld(v.clone());
    const on = (name, a, b) => (shot === name ? fadeWin(t, a, b) : 0);
    show3(L3.iron, heroW(V3(0, 0.07, 0)), on('crucible', A.iron1 - 0.05, A.leaves - 0.05), { dx: 230, dy: -260 });
    show3(L3.leaves, heroW(V3(0, 0.1, 0)), on('crucible', A.leaves - 0.05, A.clay - 0.05), { dx: -230, dy: -250 });
    show3(L3.sealed, heroW(V3(0.04, 0.13, 0)), on('crucible', A.clay - 0.02, E('crucible') - 0.05), { dx: 200, dy: -230 });
    show3(L3.carbon, heroW(V3(0, 0.07, 0.0)), on('fire', A.carbon - 0.1, A.melted - 0.05), { dx: 230, dy: -300 });
    show3(L3.crystals, W3('micro', V3(0.05, 0.01, onBand(0.05, 0))), on('micro', A.crystals1 - 0.1, E('micro') - 0.05), { dx: 170, dy: -300 });
    show3(L3.softer, W3('micro', V3(0.12, 0.0, onBand(0.12, 0) + BAND_SP * 0.5)), on('micro', A.softer - 0.1, E('micro') - 0.05), { dx: -150, dy: 260 });
    show3(L3.bars, W3('desk', V3(0.2, 0.012, 0.21)), on('faraday', A.failed + 0.1, E('faraday') - 0.03), { dx: -180, dy: 250 });
    show3(L3.ore, ore.group.localToWorld(V3(0.04, 0.05, 0.03)), on('ore', A.indian - 0.1, A.vanadium - 0.3), { dx: 160, dy: -330 });
    show3(L3.rice, rice.mesh.getWorldPosition(V3(0, 0, 0)), on('rice', A.rice - 0.12, E('rice') - 0.05), { dx: 120, dy: 300 });
    show3(L3.vana, W3('micro', V3(0.25, 0.004, onBand(0.25, 1))), on('bands', S('bands') + 0.1, A.bands2 - 0.2), { dx: 120, dy: 330 });
    show3(L3.minesL, W3('forge', mapPt(78.4, 17.4)), on('mine', A.minesw - 0.1, A.ranout + 0.2), { dx: -220, dy: 300 });
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = { FU, FG,
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(3)), tgt: c.tgt.toArray().map((v) => +v.toFixed(3)) }; },
    scarf: () => ({ contact: scarf.sim.contact }),
    last: () => lastCam,
    sw: (s) => swordPt(s).toArray().map((v) => +v.toFixed(3)), swp: () => [sword.group.parent ? sword.group.parent.position.toArray() : null, sword.group.position.toArray(), sword.group.rotation.toArray()],
  };
  const FAST = [[-1, 4.5], [startOf('finale') - 0.1, D + 1], [startOf('map'), endOf('map')], [endOf('etch') - 0.5, startOf('micro') + 0.9],
    [A.brittle - 0.4, endOf('flex')], [A.smith3 - 0.5, A.smith3 + 0.2], [A.iron1 - 0.35, A.clay + 0.3]];
  for (const tb of BLOWS) FAST.push([tb - 0.17, tb + 0.25]);
  for (const tp of PULSES) FAST.push([tp - 0.05, tp + 0.3]);
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.024, vignette: 0.32, exposure: 1.0, bloom: Number(Q.get('bloom') ?? 0.2), bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      const K = Math.max(1, Number(Q.get('blur') ?? 3));
      for (const [a, b] of FAST) if (t > a && t < b) return K;
      return 1;
    },
    look(t) {
      const shot = shotAt(t)[0], set = setOf[shot];
      if (Q.has('nodof')) return {};
      if (Q.has('focus')) return { dof: { focus: Number(Q.get('focus')), range: Number(Q.get('range') ?? 1), max: 12 } };
      const c = cameraFor(shot, t); const f = c.pos.distanceTo(c.tgt);
      if (set === 'studio') return { dof: { focus: f, range: (shot === 'rice' ? 0.3 : 0.22) * f, max: 10 } };
      if (shot === 'map' || shot === 'mine') return { dof: { focus: f, range: 0.35 * f, max: 9 } };
      if (set === 'micro') return { dof: { focus: f, range: 0.4 * f, max: 8 } };
      return { dof: { focus: f, range: 0.32 * f, max: 9 } };
    },
  };
}

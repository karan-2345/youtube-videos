// scenes/3d/Tunguska.js -- "the Siberian blast with no crater" as one 3D world, cut on the words.
//   taiga   the forest at dawn, 30 June 1908 (units: 1 = 10 m; the burst 8 km above the origin): the fireball, the
//           flash, the shock that flattens the forest (the hook); the fallen butterfly from above; the standing,
//           stripped trees at the centre; 1927 (time-lapse, Kulik on a fallen trunk); the theories; the return.
//   post    the Vanavara trading post 65 km south: the porch, the man, the sky splitting, the heat, the blast.
//   globe   Earth at night, the glowing sky over Europe; london: a rooftop at midnight, a man reading a newspaper.
//   air     high over the taiga: the stony asteroid, the air in front of it, the break-up 8 km up.
//   side    a cut-away diorama: the blast coming down from above, poles at the centre, trees flat around them.
//   space   Earth from space with near-Earth rocks; then the return to frame 0.
// Everything is a pure function of t; the last shot runs the hook's own clock (tau) into frame 0.
import * as THREE from 'three';
import { track, ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry, freeze } from '/scenes/3d/lib/common.js';
import { buildSky, buildGround, heightAt, fogU, groundU, fallRadius, R_POLES } from '/scenes/3d/lib/world.js';
import { buildForest, frontRadius } from '/scenes/3d/lib/trees.js';
import { buildMeteor, buildBurst, buildSmokes, buildDebris, buildPuffs } from '/scenes/3d/lib/blast.js';
import { buildPost } from '/scenes/3d/lib/post.js';
import { buildLondon } from '/scenes/3d/lib/london.js';
import { buildEarth } from '/scenes/3d/lib/earth.js';
import { buildSky as buildStars } from '/scenes/3d/lib/stars.js';
import { buildAsteroid, buildAirCap, buildComet, buildBlackHole, buildShip } from '/scenes/3d/lib/rocks.js';
import { buildPeople } from '/scenes/3d/lib/human.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const DEG = Math.PI / 180;

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, W / HH, 0.5, 30000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);            // the hook's clock, continuous over the loop

  // ================================================================== the taiga
  const taiga = new THREE.Group(); scene.add(taiga);
  const sky = buildSky(); scene.add(sky.dome);
  sky.dome.onBeforeRender = (r, s, cam) => { sky.dome.position.copy(cam.position); sky.dome.updateMatrixWorld(); sky.dome.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, sky.dome.matrixWorld); };
  const ground = buildGround({}); taiga.add(ground.mesh);
  const forest = buildForest();
  const FU = forest.U;

  // where things are
  const B = V3(0, 800, 0);                                   // the burst point, 8 km up
  const SRC = V3(0.742, 0.574, 0.346).normalize();           // towards where it came from (ESE, 35 degrees up)
  const HOOK_AZ = Math.atan2(0.94, -0.35);                   // the hook camera sits SSW of the centre
  const HOOK_R = 2250;
  const hookXZ = (u) => { const r = HOOK_R - 7 * u; return [Math.cos(HOOK_AZ) * r, Math.sin(HOOK_AZ) * r]; };
  const T_B = A.exploded + 0.1;                              // the burst (hook clock)
  const V_MET = 230;                                         // the fireball's apparent speed (units/s)
  // the blast front: reaches the hook camera's forest at about 6.4 s
  const K_FRONT = Math.sqrt(HOOK_R * HOOK_R + 800 * 800) / Math.pow(6.45 - T_B, 0.55);
  FU.uK.value = K_FRONT; FU.uHb.value = 800;

  // forest patches (each a few thousand instanced trees; frustum culling skips the ones out of view)
  const [hx, hz] = hookXZ(0);
  const toC = Math.atan2(-hz, -hx);                          // direction from the hook camera towards the centre
  const P_HOOK = forest.makePatch({ cx: hx, cz: hz, rIn: 0, rOut: 75, density: 1.5, a0: toC - 0.36, a1: toC + 0.42, seed: 3, lodR: 32 });
  const P_HOOK2 = forest.makePatch({ cx: hx, cz: hz, rIn: 60, rOut: 520, density: 0.24, a0: toC - 0.34, a1: toC + 0.4, seed: 4, kinds: 'far', shadows: false });
  const P_HOOKB = new THREE.Group();
  const P_CENTRE = forest.makePatch({ cx: 0, cz: 0, rIn: 0, rOut: 160, density: 0.17, seed: 7, lodR: 0 });
  taiga.add(P_HOOK, P_HOOK2, P_HOOKB, P_CENTRE);
  

  // lights
  const SUN = fogU.uSunDir.value.copy(V3(0.912, 0.242, -0.332)).normalize();
  const sunL = new THREE.DirectionalLight(col('#FFCF98'), 3.2);
  const hemi = new THREE.HemisphereLight(col('#8FA8CC'), col('#30301E'), 0.9);
  const flashL = new THREE.DirectionalLight(col('#FFE6C8'), 0);
  for (const L of [sunL, flashL]) {
    L.castShadow = true; L.shadow.mapSize.set(2048, 2048);
    const c = L.shadow.camera; c.left = -60; c.right = 60; c.top = 60; c.bottom = -60; c.near = 1; c.far = 3000;
    L.shadow.bias = -0.0004; L.shadow.normalBias = 0.05;
  }
  scene.add(sunL, sunL.target, hemi, flashL, flashL.target);

  const met = buildMeteor(); taiga.add(met.group);
  const burst = buildBurst(); scene.add(burst.group);
  const smokes = buildSmokes(46, 1100, 9); taiga.add(smokes.mesh);
  const debris = buildDebris(2200, 21); taiga.add(debris.mesh);
  const puffs = buildPuffs(700, 33); taiga.add(puffs.mesh);

  // ---------------------------------------------------------------- the Vanavara trading post (65 km south)
  const POSTP = V3(300, 0, 6500); POSTP.y = heightAt(POSTP.x, POSTP.z);
  const post = buildPost(); post.group.scale.setScalar(0.1); post.group.position.copy(POSTP); taiga.add(post.group);
  freeze(post.group, [post.parts.axe, post.parts.door, ...post.parts.boards.map((b) => b.m), ...post.parts.shutters.map((x) => x.g)]);
  const people = buildPeople(4, 3);
  post.group.add(people.group);
  const manRig = new THREE.Group(); post.group.add(manRig);         // tumbling pivot for the throw
  manRig.add(people.group);
  people.dress(0, { coat: '#C9BFA6', trousers: '#2E2A26', boot: '#1E1712', skin: '#D2A07A', hair: '#4A3524', beard: '#3E2C1E', hat: 'flatcap', hatC: '#3A3430', collar: '#C9BFA6' });
  const SEAT = post.porchSeat.clone();                                // metres, in the post's frame
  const seatW = (v = SEAT) => post.group.localToWorld(v.clone());
  const P_POST = forest.makePatch({ cx: POSTP.x, cz: POSTP.z, rIn: 2.2, rOut: 55, density: 0.4, seed: 11, lodR: 9,
    keep: (x, z) => { const dx = x - POSTP.x, dz = z - POSTP.z; return dx * dx + dz * dz > 3.0 * 3.0 && !(dz < -0.9 && dz > -3 && Math.abs(dx) < 2.2); } });
  const P_POST2 = forest.makePatch({ cx: POSTP.x, cz: POSTP.z, rIn: 60, rOut: 420, density: 0.16, a0: -Math.PI / 2 - 0.8, a1: -Math.PI / 2 + 0.8, seed: 12, kinds: 'far' });
  taiga.add(P_POST, P_POST2);
  const T_BP = A.split1 - 0.12;                                       // the burst, as seen from the post
  const K_POST = Math.sqrt(6500 * 6500 + 800 * 800) / Math.pow(A.blast1 + 0.02 - T_BP, 0.55);

  // ================================================================== London, midnight (metres, scaled to units)
  const london = buildLondon(); london.group.scale.setScalar(0.1); scene.add(london.group);
  freeze(london.group, [london.paper]);
  const lPeople = buildPeople(2, 5); london.group.add(lPeople.group);
  lPeople.dress(0, { coat: '#2E2C2A', trousers: '#26241F', boot: '#141110', skin: '#E2B795', hair: '#5A4030', beard: '#5A4030', hat: 'bowler', hatC: '#1C1A18', collar: '#E9E4D8', ocoat: true });
  const READ = london.reader;
  const lMoon = new THREE.DirectionalLight(col('#C8D0E0'), 0.0);
  const lLamp = new THREE.PointLight(col('#FFB060'), 0, 6, 1.5);
  lMoon.castShadow = true; lMoon.shadow.mapSize.set(1024, 1024);
  for (const k of ['left', 'bottom']) lMoon.shadow.camera[k] = -3; for (const k of ['right', 'top']) lMoon.shadow.camera[k] = 3; lMoon.shadow.camera.far = 400;
  london.group.add(lMoon, lMoon.target); scene.add(lLamp);

  // ================================================================== space: Earth at night (the glowing sky), near-Earth rocks
  const spaceG = new THREE.Group(); scene.add(spaceG);
  const earth = buildEarth(600); spaceG.add(earth.group);
  earth.u.uCity.value = 0;                                          // 1908: no city lights to speak of from space
  const stars = buildStars(renderer, { nStars: 9000, seed: 7, gain: 0.6 }); spaceG.add(stars.group);
  const glowU = { uSrc: { value: new THREE.Vector3() }, uSpread: { value: 0 }, uSun: earth.u.uSun, uC: { value: new THREE.Vector3() }, uT: { value: 0 } };
  const glowShell = new THREE.Mesh(new THREE.SphereGeometry(600 * 1.018, 160, 80), new THREE.ShaderMaterial({
    uniforms: glowU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform vec3 uSrc, uSun, uC; uniform float uSpread, uT; varying vec3 vW, vN;
      float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      void main(){
        vec3 n = normalize(vW - uC), V = normalize(cameraPosition - vW);
        float d = acos(clamp(dot(n, normalize(uSrc)), -1., 1.));
        float lat = asin(clamp(n.y, -1., 1.)) * 57.2958, lon = atan(n.z, n.x);
        float band = smoothstep(36., 46., lat) * (1. - smoothstep(66., 74., lat));
        float reach = mix(0.05, 1.25, uSpread);
        float m = (1. - smoothstep(reach * 0.75, reach, d)) * band;
        float st = 0.55 + 0.45 * vn(vec2(lon * 24., lat * 0.7 + uT * 0.05)) * vn(vec2(lon * 9., lat * 0.3));
        float night = smoothstep(0.15, -0.15, dot(n, normalize(uSun)));
        float rim = pow(1. - max(dot(normalize(vN), V), 0.), 1.5);
        vec3 c = vec3(0.75, 0.78, 0.95) * (0.5 + rim) + vec3(0.5, 0.3, 0.1) * rim;
        gl_FragColor = vec4(c * m * st * night * 0.55, 1.);
      }`,
  }));
  glowShell.frustumCulled = false; spaceG.add(glowShell);
  const SITE = { tung: [60.9, 101.9], london: [51.5, -0.1], mid: [57, 50] };
  const sunDirSpace = () => { const v = earth.site(23, -150).sub(earth.group.position).normalize(); return v; };
  const rocksOut = [0, 1, 2].map((k) => { const a = buildAsteroid({ R: [9, 5, 14][k], seed: 30 + k }); spaceG.add(a.group); return a; });
  const spaceSun = new THREE.DirectionalLight(col('#FFF2E0'), 3.5); spaceG.add(spaceSun, spaceSun.target);

  // ================================================================== 1927: Kulik
  const kPeople = buildPeople(2, 9); kPeople.group.scale.setScalar(0.1); taiga.add(kPeople.group);
  kPeople.dress(0, { coat: '#3E3A30', trousers: '#2E2C28', boot: '#1A1510', skin: '#D9A982', hair: '#2A2018', beard: '#2A2018', hat: 'flatcap', hatC: '#2A2A26', collar: '#3E3A30' });
  const KUL_AZ = HOOK_AZ + 0.12, KUL_R = 118;
  const KUL = V3(Math.cos(KUL_AZ) * KUL_R, 0, Math.sin(KUL_AZ) * KUL_R); KUL.y = heightAt(KUL.x, KUL.z) + 0.05;
  const kLog = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 2.2, 12), new THREE.MeshStandardMaterial({ color: '#6E6A62', roughness: 0.95 }));
  kLog.rotation.set(0, -KUL_AZ, Math.PI / 2); kLog.position.copy(KUL).add(V3(0, 0.0, 0)); kLog.castShadow = kLog.receiveShadow = true; taiga.add(kLog);
  const KUL2 = V3(Math.cos(HOOK_AZ + 0.6) * 22, 0, Math.sin(HOOK_AZ + 0.6) * 22); KUL2.y = heightAt(KUL2.x, KUL2.z);
  // radial arrows on the ground pointing away from the centre (the 'radial' shot)
  const arrowM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.1, 0.55, 0.12), transparent: true, opacity: 0, depthWrite: false });
  const radial = new THREE.Group(); taiga.add(radial);
  for (let k = 0; k < 16; k++) {
    const a = k / 16 * Math.PI * 2 + 0.1;
    const g = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 3.5), arrowM); shaft.position.x = 0.5; g.add(shaft);
    const head = new THREE.Mesh(new THREE.ConeGeometry(9, 20, 3), arrowM); head.rotation.z = -Math.PI / 2; head.position.x = 1; g.add(head);
    g.userData.a = a; radial.add(g);
  }
  const ringM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.6, 0.4), transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
  const spot = new THREE.Mesh(new THREE.RingGeometry(24, 30, 64), ringM); spot.rotation.x = -Math.PI / 2; taiga.add(spot);

  // ================================================================== the theories (ghostly, in the sky over the centre)
  const comet = buildComet(), bhole = buildBlackHole(), ship = buildShip();
  for (const o of [comet.group, bhole.group, ship.group]) taiga.add(o);
  ship.group.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.transparent = true; } });
  bhole.core.material.transparent = true;

  // ================================================================== the asteroid
  const rock = buildAsteroid({ R: 3, seed: 7 }); taiga.add(rock.group);
  const cap = buildAirCap(); taiga.add(cap.mesh);
  const V_ROCK = 640;                                              // apparent speed along its path (units/s)
  const rockAt = (t) => B.clone().addScaledVector(SRC, V_ROCK * (A.burst + 0.05 - t));
  const T_RB = A.burst + 0.05;                                      // the break-up

  // ================================================================== the cut-away (the blast coming down)
  const sideG = new THREE.Group(); scene.add(sideG);
  const slabM = new THREE.MeshStandardMaterial({ color: '#5A4630', roughness: 1 });
  slabM.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWS;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n vWS = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWS; float h1(float x){ return fract(sin(x * 127.1) * 43758.5); }')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { float y = vWS.y; float band = floor((y + sin(vWS.x * 0.01) * 8.) / 28.);
          vec3 c = mix(vec3(0.22, 0.15, 0.09), vec3(0.4, 0.3, 0.2), h1(band));
          c = mix(c, vec3(0.12, 0.1, 0.06), smoothstep(-30., -5., y));           // dark peat and roots at the top
          c *= 0.85 + 0.3 * h1(floor(vWS.x * 0.2) + floor(y * 0.2) * 31.);
          diffuseColor.rgb = c; }`);
  };
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2400, 1600, 180), slabM); slab.position.set(700, -800, 0); slab.receiveShadow = true; sideG.add(slab);
  const turf = new THREE.Mesh(new THREE.BoxGeometry(2200, 4, 180), new THREE.MeshStandardMaterial({ color: '#2A3A1E', roughness: 1 })); turf.position.set(700, -1.5, 0); sideG.add(turf);
  const P_SIDE = forest.makePatch({ cx: 700, cz: 0, rIn: 0, rOut: 1100, density: 0.00022, a0: -Math.PI, a1: Math.PI, seed: 17, flat: true, scale: 95,
    poleR: 230, fallR: 5000, keep: (x, z) => Math.abs(z) < 60 && x > -380 && x < 1780 });
  sideG.add(P_SIDE);
  const T_SIDE = startOf('side') - 0.8;                             // the burst on the cut-away's clock (slowed: the front sweeps out over ~4 s)
  const K_SIDE = 800 / Math.pow(A.came + 0.25 - T_SIDE, 0.55);      // the front touches the ground under it on "came down"
  const sideArrows = [];
  for (let k = 0; k < 7; k++) {
    const g = new THREE.Group();
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 1.5, 0.35), transparent: true, opacity: 0, depthWrite: false });
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 120, 8), m); sh.position.y = -60; g.add(sh);
    const hd = new THREE.Mesh(new THREE.ConeGeometry(26, 60, 12), m); hd.rotation.x = Math.PI; hd.position.y = -140; g.add(hd);
    g.userData = { ang: -Math.PI / 2 + k * 0.2, m };                // from straight down, swinging out towards +x
    sideG.add(g); sideArrows.push(g);
  }

  // ================================================================== shots
  const shake = (t, t0, amp, dec = 3) => { const k = Math.max(0, t - t0); return t < t0 ? V3(0, 0, 0) : V3(Math.sin(k * 61) + 0.5 * Math.sin(k * 97), Math.sin(k * 73 + 1) + 0.5 * Math.sin(k * 131), 0).multiplyScalar(amp * Math.exp(-k * dec)); };
  const T_HIT = 6.45;   // the front reaches the hook camera
  function hookCam(u) {
    const [x, z] = hookXZ(u);
    const y = heightAt(x, z) + 8.5 + 0.25 * u + 1.6 * ramp(u, T_HIT - 0.1, T_HIT + 0.7);
    const pos = V3(x, y, z);
    // look towards the centre, pitched up ~6 degrees; tilt up a little as the fireball climbs
    const pitch = (12 + 1.5 * ramp(u, T_B, T_B + 4)) * DEG;
    const yaw = toC + 0.035 + 0.015 * Math.sin(u * 0.4);
    const fwd = V3(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch));
    const tgt = pos.clone().addScaledVector(fwd, 1000);
    const sh = shake(u, T_HIT - 0.05, 0.9, 2.4).add(shake(u, T_B + 0.05, 0.35, 4));
    return { pos: pos.add(V3(sh.x * 0.25, sh.y * 0.2, 0)), tgt: tgt.add(V3(sh.x * 9, sh.y * 7, 0)), fov: 55 };
  }
  function cameraFor(shot, t) {
    if (shot === 'sky' || shot === 'return') return hookCam(tau(t));
    if (shot === 'aerial') {
      const u = t - startOf('aerial');
      const az = HOOK_AZ + 0.25 + 0.035 * u, R = 3900 + 240 * u, h = 4400 + 420 * u;
      return { pos: V3(Math.cos(az) * R, h, Math.sin(az) * R), tgt: V3(-150, 0, -200), fov: 50 };
    }
    if (shot === 'center') {
      // swoop down into the standing dead trees at the centre, ending at eye level among them, the sky behind
      const u = ramp(t, startOf('center'), endOf('center') - 0.25, ease.inOut);
      const az = HOOK_AZ + 0.55 + 0.3 * u;
      const R = lerp(150, 32, u), h = lerp(45, 0.4, Math.pow(u, 0.8));
      const x = Math.cos(az) * R, z = Math.sin(az) * R;
      const pos = V3(x, heightAt(x, z) + h, z);
      const tgt = V3(0, heightAt(0, 0) + lerp(-12, 1.4, u), 0);
      return { pos, tgt, fov: lerp(50, 48, u), near: 0.05 };
    }
    if (shot === 'post') {
      // establishing: from the north-east, the man on the porch steps hooping a barrel, the house and the forest
      const u = ramp(t, startOf('post'), endOf('post'), ease.inOut);
      const S = seatW();
      const pos = S.clone().add(V3(0.95 - 0.25 * u, 0.22 - 0.04 * u, -1.15 + 0.3 * u));
      const tgt = S.clone().add(V3(-0.12, 0.1, 0.12));
      return { pos, tgt, fov: 46, near: 0.02 };
    }
    if (shot === 'north') {
      // behind him on the porch, looking north over his head as the sky splits
      const u = ramp(t, startOf('north'), endOf('north'), ease.inOut);
      const S = seatW();
      const pos = S.clone().add(V3(0.0, 0.13 - 0.01 * u, 0.17 - 0.04 * u));
      const tgt = S.clone().add(V3(0.0, 0.5 + 0.25 * ramp(t, A.split1 - 0.2, A.split1 + 0.8), -3.0));
      return { pos, tgt, fov: 50, near: 0.02 };
    }
    if (shot === 'heatc') {
      const u = ramp(t, startOf('heatc'), endOf('heatc'), ease.inOut);
      const S = seatW();
      const pos = S.clone().add(V3(-0.1 + 0.04 * u, 0.1, -0.34 + 0.06 * u));
      const tgt = S.clone().add(V3(0.0, 0.085, 0.0));
      return { pos, tgt, fov: 42, near: 0.01 };
    }
    if (shot === 'thrown') {
      const S = seatW();
      const sh = shake(t, A.blast1 + 0.02, 0.03, 2.5);
      const u = ramp(t, startOf('thrown'), endOf('thrown'), ease.inOut);
      const pos = S.clone().add(V3(0.85 - 0.04 * u, 0.16, 0.68 + 0.04 * u)).add(sh);
      const tgt = S.clone().add(V3(0.11, 0.05, 0.22)).add(sh.clone().multiplyScalar(3));
      return { pos, tgt, fov: 46, near: 0.02 };
    }
    if (shot === 'globe') {
      // London rooftops at midnight under a bright northern sky (a slow push over the chimneys)
      const u = ramp(t, startOf('globe'), endOf('globe'), ease.inOut);
      const pos = london.group.localToWorld(V3(-6 + 4 * u, 23 - 2 * u, 22 - 6 * u));
      const tgt = london.group.localToWorld(V3(6, 22 + 3 * u, -80));
      return { pos, tgt, fov: 50, near: 0.05 };
    }
    if (shot === 'years') {
      const u = ramp(t, startOf('years'), endOf('years'), ease.inOut);
      const R = lerp(150, 128, u), az = KUL_AZ - 0.35 + 0.12 * u;
      const pos = V3(Math.cos(az) * R, 0, Math.sin(az) * R); pos.y = heightAt(pos.x, pos.z) + lerp(2.2, 1.4, u);
      const tgt = V3(Math.cos(az + 0.5) * 60, 0, Math.sin(az + 0.5) * 60); tgt.y = heightAt(tgt.x, tgt.z) + 2;
      return { pos, tgt, fov: 50, near: 0.05 };
    }
    if (shot === 'expedition') {
      const u = ramp(t, startOf('expedition'), endOf('expedition'), ease.inOut);
      const out = V3(Math.cos(KUL_AZ), 0, Math.sin(KUL_AZ));
      const side = V3(-out.z, 0, out.x);
      const pos = KUL.clone().addScaledVector(out, 0.62 - 0.1 * u).addScaledVector(side, -0.085).add(V3(0, 0.2, 0));
      const tgt = KUL.clone().addScaledVector(out, -1.6).add(V3(0, 0.1, 0));
      return { pos, tgt, fov: 46, near: 0.02 };
    }
    if (shot === 'radial') {
      const u = ramp(t, startOf('radial'), endOf('radial') + 0.3, ease.inOut);
      const az = KUL_AZ + 0.2 * u;
      const R = lerp(140, 300, u), h = lerp(25, 900, Math.pow(u, 1.2));
      const pos = V3(Math.cos(az) * R, heightAt(0, 0) + h, Math.sin(az) * R);
      return { pos, tgt: V3(0, heightAt(0, 0), 0).addScaledVector(V3(Math.cos(az), 0, Math.sin(az)), lerp(60, 0, u)), fov: 50, near: 0.1 };
    }
    if (shot === 'poles') {
      const u = ramp(t, startOf('poles'), endOf('poles'), ease.inOut);
      const az = HOOK_AZ + 0.6 + 0.25 * u;
      const pos = V3(Math.cos(az) * lerp(34, 26, u), 0, Math.sin(az) * lerp(34, 26, u)); pos.y = heightAt(pos.x, pos.z) + 0.35;
      return { pos, tgt: V3(0, heightAt(0, 0) + 1.3, 0), fov: 48, near: 0.02 };
    }
    if (shot === 'guess') {
      const u = ramp(t, startOf('guess'), endOf('guess'), ease.inOut);
      const pos = V3(-14, 0, 8); pos.y = heightAt(pos.x, pos.z) + 0.3;
      return { pos, tgt: pos.clone().add(V3(-100, 62 + 8 * u, -25 + 10 * u)), fov: 52, near: 0.02 };
    }
    if (shot === 'entry') {
      const P0 = rockAt(t), fwd = SRC.clone().negate();
      const side = new THREE.Vector3().crossVectors(fwd, V3(0, 1, 0)).normalize();
      const u = ramp(t, startOf('entry'), endOf('entry'), ease.inOut);
      const pos = P0.clone().addScaledVector(side, lerp(24, 16, u)).addScaledVector(fwd, lerp(-12, 2, u)).add(V3(0, lerp(-7, -4, u), 0));
      return { pos, tgt: P0.clone().addScaledVector(fwd, 3).add(V3(0, 3.5, 0)), fov: 42, near: 0.2 };
    }
    if (shot === 'breakup') {
      const u = ramp(t, startOf('breakup'), endOf('breakup'), ease.out);
      const P0 = rockAt(startOf('breakup')), fwd = SRC.clone().negate();
      const side = new THREE.Vector3().crossVectors(fwd, V3(0, 1, 0)).normalize();
      const pos = B.clone().addScaledVector(side, lerp(60, 1900, u)).add(V3(0, lerp(10, -650, u), 0)).addScaledVector(fwd, lerp(-30, -600, u));
      return { pos, tgt: B.clone().add(V3(0, lerp(0, -330, u), 0)), fov: 46, near: 0.5 };
    }
    if (shot === 'side') {
      const u = ramp(t, startOf('side'), endOf('side'), ease.inOut);
      return { pos: V3(lerp(400, 430, u), lerp(390, 370, u), lerp(2700, 2600, u)), tgt: V3(lerp(400, 430, u), lerp(390, 350, u), 0), fov: 40, near: 1 };
    }
    if (shot === 'space') {
      const u = ramp(t, startOf('space'), endOf('space'), ease.inOut);
      const C = earth.group.position;
      const surf = earth.site(30, 70).sub(C).normalize();
      const east = new THREE.Vector3().crossVectors(V3(0, 1, 0), surf).normalize();
      const pos = C.clone().addScaledVector(surf, 600 + 230 + 15 * u);
      const tgt = pos.clone().addScaledVector(east, 100).addScaledVector(surf, -lerp(60, 55, u)).add(V3(0, 12, 0));
      return { pos, tgt, fov: 50, near: 0.5, far: 20000, up: surf };
    }
    if (shot === 'london') {
      const u = ramp(t, startOf('london'), endOf('london'), ease.inOut);
      const R = london.group.localToWorld(READ.pos.clone());
      const pos = R.clone().add(V3(0.08 - 0.03 * u, 0.13 + 0.01 * u, 0.36 - 0.08 * u));
      const tgt = R.clone().add(V3(-0.02, 0.2 + 0.05 * u, -0.6));
      return { pos, tgt, fov: 48, near: 0.02 };
    }
    return { pos: V3(0, 1000, 3000), tgt: V3(0, 0, 0), fov: 50 };
  }

  // ================================================================== overlays
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };
  const el = {
    plate: ov.el('', 'plate'),
    date: ov.el('SIBERIA · 30 JUNE 1908 · 7:17 AM', 't lab2'),
    x1000: ov.el('×1,000', 't xl amb'), hiro: ov.el('HIROSHIMA BOMBS', 't mid2'), mt: ov.el('10–15 MEGATONS · ESTIMATES VARY', 't lab2'),
    trees: ov.el('80,000,000', 't title amb'), treesLab: ov.el('TREES FLATTENED · 2,150 km²', 't lab2'),
    nocrater: ov.el('NO CRATER', 't big hot'),
    year: ov.el('1908', 't xl amb'), yearLab: ov.el('NO SCIENTIST CAME FOR 19 YEARS', 't lab2'),
    kulik: ov.el('LEONID KULIK', 't mid2'), kulik2: ov.el('FIRST EXPEDITION · 1927', 't lab2 amb'),
    onespot: ov.el('ALL POINTING AWAY FROM ONE SPOT', 't lab2 amb'),
    nocr2: ov.el('NO CRATER', 't big hot'), standing: ov.el('STILL STANDING', 't mid2'), standLab: ov.el('THE “TELEGRAPH-POLE FOREST”', 't lab2'),
    th1: ov.el('A COMET?', 't big cool'), th2: ov.el('A BLACK HOLE?', 't mid'), th3: ov.el('AN ALIEN SHIP?', 't mid good'), decades: ov.el('DECADES OF GUESSES', 't lab2'),
    model: ov.el('COMPUTER MODEL', 't lab2 cool'),
    stony: ov.el('STONY ASTEROID', 't mid2'), m60: ov.el('~60 m WIDE', 't big amb'), m60b: ov.el('ABOUT A 20-STOREY BUILDING', 't lab2'),
    speed: ov.el('~15 km/s', 't big hot'), speedb: ov.el('ABOUT 54,000 km/h', 't lab2'),
    wall: ov.el('AIR PILES UP LIKE A WALL', 't lab2 amb'),
    km8: ov.el('8 km UP', 't big amb'), km8b: ov.el('IT BURST IN THE AIR', 't lab2'),
    fromAbove: ov.el('THE BLAST CAME DOWN', 't mid2'), scaleNote: ov.el('CUT-AWAY · TREES NOT TO SCALE', 't lab2 dim'),
    sStand: ov.el('STANDING', 't lab2 good'), sFlat: ov.el('FLATTENED', 't lab2 hot'), nocr3: ov.el('NO CRATER', 't big hot'),
    vana: ov.el('VANAVARA', 't mid2'), vana2: ov.el('TRADING POST · 65 km FROM THE BLAST', 't lab2 amb'),
  };
  function overlays(t, shot) {
    const tops = [fadeWin(t, startOf('years'), endOf('expedition')), fadeWin(t, A.nocrater - 0.2, endOf('poles')), fadeWin(t, A.decades - 0.1, endOf('guess')), fadeWin(t, A.models - 0.2, endOf('breakup')), fadeWin(t, A.came - 0.2, endOf('side')), fadeWin(t, A.man - 0.1, A.split1 - 0.1), fadeWin(t, A.thousand - 0.15, A.flattened - 0.12), fadeWin(t, A.eighty - 0.2, A.but0 - 0.14), fadeWin(t, A.but0, startOf("post"))];
    ov.place(el.plate, 0, 0, { anchor: 'tl', opacity: 0.75 * Math.max(...tops.map((v) => v || 0)) });
    place(el.date, 540, 300, t > D - 0.6 ? fadeIn(t, D - 0.6, D) : fadeWin(t, -1, A.exploded + 0.1, 0.2));
    place(el.x1000, 540, 360, fadeWin(t, A.thousand - 0.15, A.flattened - 0.12), popScale(t, A.thousand - 0.15));
    place(el.hiro, 540, 480, fadeWin(t, A.thousand + 0.35, A.flattened - 0.12));
    place(el.mt, 540, 565, fadeWin(t, A.thousand + 0.6, A.flattened - 0.12));
    const cnt = Math.round(80e6 * ramp(t, A.eighty - 0.1, A.trees0 + 0.3, ease.out));
    el.trees.textContent = cnt.toLocaleString('en-US');
    place(el.trees, 540, 360, fadeWin(t, A.eighty - 0.2, A.but0 - 0.14), popScale(t, A.trees0 + 0.3));
    place(el.treesLab, 540, 465, fadeWin(t, A.eighty, A.but0 - 0.14));
    place(el.nocrater, 540, 380, fadeWin(t, A.crater0 - 0.25, startOf('post')), popScale(t, A.crater0 - 0.25));
    place(el.vana, 540, 330, fadeWin(t, A.man - 0.1, A.split1 - 0.1));
    place(el.vana2, 540, 420, fadeWin(t, A.sixty - 0.15, A.split1 - 0.1), popScale(t, A.sixty - 0.15));
    // 1927
    const yr = Math.round(1908 + 19 * ramp(t, startOf('years') + 0.2, endOf('years') - 0.3, ease.inOut));
    el.year.textContent = String(yr);
    place(el.year, 540, 360, fadeWin(t, startOf('years'), endOf('years')), popScale(t, endOf('years') - 0.3));
    place(el.yearLab, 540, 470, fadeWin(t, A.noone, endOf('years')));
    place(el.kulik, 540, 330, fadeWin(t, A.leonid - 0.1, endOf('expedition')));
    place(el.kulik2, 540, 415, fadeWin(t, A.leonid + 0.2, endOf('expedition')));
    place(el.onespot, 540, 330, fadeWin(t, A.spot - 0.3, endOf('radial')));
    place(el.nocr2, 540, 360, fadeWin(t, A.nocrater - 0.2, A.dead - 0.1), popScale(t, A.nocrater - 0.2));
    place(el.standing, 540, 340, fadeWin(t, A.dead - 0.05, endOf('poles')), popScale(t, A.standing1 - 0.1));
    place(el.standLab, 540, 430, fadeWin(t, A.standing1 - 0.1, endOf('poles')));
    // the theories
    place(el.decades, 540, 330, fadeWin(t, A.decades - 0.1, A.comet - 0.2));
    place(el.th1, 540, 360, fadeWin(t, A.comet - 0.15, A.hole - 0.25), popScale(t, A.comet - 0.15));
    place(el.th2, 540, 360, fadeWin(t, A.hole - 0.25, A.alien - 0.3), popScale(t, A.hole - 0.25));
    place(el.th3, 540, 360, fadeWin(t, A.alien - 0.25, endOf('guess')), popScale(t, A.alien - 0.25));
    // the asteroid
    place(el.model, 540, 300, fadeWin(t, A.models - 0.2, A.stony + 0.3));
    place(el.stony, 540, 320, fadeWin(t, A.stony - 0.1, A.hit - 0.2));
    place(el.m60, 540, 420, fadeWin(t, A.sixtym - 0.1, A.hit - 0.2), popScale(t, A.sixtym - 0.1));
    place(el.m60b, 540, 520, fadeWin(t, A.sixtym + 0.3, A.hit - 0.2));
    place(el.speed, 540, 360, fadeWin(t, A.fast - 0.2, A.pushed - 0.1), popScale(t, A.fast - 0.2));
    place(el.speedb, 540, 465, fadeWin(t, A.fast, A.pushed - 0.1));
    place(el.wall, 540, 330, fadeWin(t, A.pushed, startOf('breakup')));
    place(el.km8, 540, 360, fadeWin(t, A.eight - 0.15, endOf('breakup')), popScale(t, A.eight - 0.15));
    place(el.km8b, 540, 465, fadeWin(t, A.eight + 0.2, endOf('breakup')));
    // the cut-away
    place(el.fromAbove, 540, 300, fadeWin(t, A.came - 0.2, A.underneath - 0.1));
    place(el.scaleNote, 540, 1580, fadeWin(t, startOf('side') + 0.1, endOf('side')));
    if (shot === 'side') {
      const st = toScreen(V3(80, 200, 0), camera), fl = toScreen(V3(700, 90, 0), camera);
      place(el.sStand, Math.min(Math.max(st.x, 160), 920), Math.max(st.y - 110, 260), fadeWin(t, A.underneath - 0.1, A.nothing - 0.2));
      place(el.sFlat, Math.min(Math.max(fl.x, 160), 920), Math.max(fl.y - 110, 260), fadeWin(t, A.stayed, A.nothing - 0.2));
    } else { el.sStand.style.opacity = 0; el.sFlat.style.opacity = 0; }
    place(el.nocr3, 540, 360, fadeWin(t, A.crater2 - 0.3, endOf('side')), popScale(t, A.crater2 - 0.3));
  }

  // ================================================================== update
  let lastShot = null;
  const HOOKS = new Set(['sky', 'return']), POSTS = new Set(['post', 'north', 'heatc', 'thrown']);
  // the man on the porch: working at the barrel, looking up, the heat (hands at his shirt), thrown off the porch
  function poseMan(t) {
    people.begin();
    const S = SEAT;
    const look = ramp(t, A.saw - 0.1, A.split1 + 0.3);
    const heat = ramp(t, A.heat - 0.1, A.shirt + 0.2);
    const tb = A.blast1 + 0.02, k = Math.max(0, t - tb);
    const work = (1 - look) * Math.sin(t * 7.5);
    let pose = { x: S.x, y: S.y - 0.45, z: S.z, yaw: Math.PI / 2, sit: true,
      arms: [0.9 + 0.25 * work - 0.5 * heat, 0.7 - 0.2 * work + 1.55 * heat, 0.8 - 0.2 * work - 0.4 * heat, 0.8 + 1.5 * heat, 0.15 - 0.42 * heat, 0.2 - 0.47 * heat],
      lean: 0.25 - 0.35 * look - 0.15 * heat + 0.04 * Math.sin(t * 13) * heat, headTilt: 0.15 - 0.45 * look + 0.25 * heat, headTurn: -0.15 * heat * Math.sin(t * 9),
      mouth: 0.1 + 0.4 * look * (1 - heat * 0.3) + 0.3 * heat };
    manRig.position.set(0, 0, 0); manRig.rotation.set(0, 0, 0);
    if (t > tb) {
      // thrown about 6 m: a short arc to the south-east, tumbling, then lying on the ground
      const f = Math.min(k / 0.75, 1);
      const land = THREE.MathUtils.smoothstep(k, 0.6, 0.85);
      const pivot = V3(S.x, S.y + 0.6, S.z);
      const tgtP = V3(S.x + 2.2, 0.35, S.z + 5.2);
      const p = pivot.clone().lerp(tgtP, ease.out(f)); p.y += 1.6 * Math.sin(Math.PI * f) * (1 - land);
      manRig.position.copy(p).sub(pivot);
      manRig.rotation.set(-1.45 * ease.out(Math.min(k / 0.6, 1)), 0, 0.3 * Math.sin(k * 3) * (1 - land));
      manRig.position.y -= 0.35 * land;
      pose = { ...pose, sit: false, arms: [2.6 - 1.6 * land, 0.4, 2.2 - 1.2 * land, 0.6, 0.6, 0.5], lean: -0.3, thigh: 0.6 * (1 - land), knee: 0.5, headTilt: -0.3, mouth: 0.6 };
    }
    manRig.updateMatrixWorld(true);
    people.set(0, pose);
    people.commit();
  }
  function setSpace(shot, t) {
    earth.setSun(sunDirSpace()); earth.set({ t, spin: 0 });
    glowU.uC.value.copy(earth.group.position);
    glowU.uSrc.value.copy(earth.site(...SITE.tung).sub(earth.group.position).normalize());
    glowU.uSpread.value = shot === 'globe' ? ramp(t, A.nights - 0.2, A.glowed + 0.6, ease.inOut) : 0;
    glowU.uT.value = t;
    glowShell.visible = shot === 'globe';
    stars.group.visible = true;
  }
  function setLondon(t) {
    lPeople.begin();
    const R = READ.pos;
    const breathe = 0.02 * Math.sin(t * 1.7);
    lPeople.set(0, { x: R.x, y: R.y, z: R.z, yaw: -Math.PI / 2, arms: [0.85 + breathe, 1.15, 0.85 - breathe, 1.15, 0.32, 0.32], lean: 0.08, headTilt: 0.32 + 0.03 * Math.sin(t * 0.9), headTurn: 0.05 * Math.sin(t * 0.6), mouth: 0.1 });
    lPeople.commit();
    // the paper: in front of his chest, tilted towards his face
    const P = R.clone().add(V3(0, 1.22, 0.44));
    london.paper.position.copy(P); london.paper.rotation.set(-0.55, Math.PI, 0.02 * Math.sin(t * 1.3));
    const NORTH = V3(0.35, 1.0, 0.55).normalize();
    lMoon.position.copy(london.group.localToWorld(R.clone().add(V3(0, 40, -120))).clone()); lMoon.target.position.copy(london.group.localToWorld(R.clone()));
    lMoon.position.set(0, 0, 0).copy(london.group.localToWorld(R.clone())).addScaledVector(NORTH, 50);
    lMoon.intensity = 2.4;
    lLamp.position.copy(london.group.localToWorld(V3(2.5, 18.2, 4.5))); lLamp.intensity = 0;
    sunL.intensity = 0; hemi.intensity = 0.8; hemi.color.set('#8A96B4'); hemi.groundColor.set('#141210');
    fogU.uFogCol.value.set('#1A2232'); fogU.uSunFogCol.value.set('#2A2A34'); fogU.uFogDen.value = 0.004; fogU.uFogH.value = 200;
    sky.u.uSplitDir.value.set(0, 0.2, -1).normalize();
  }
  function setSide(t, dt, K) {
    const Rs = K * Math.pow(Math.max(dt, 0), 0.55);
    for (const g of sideArrows) {
      const a = g.userData.ang;
      const dir = V3(Math.cos(a), Math.sin(a), 0);
      const p = B.clone().addScaledVector(dir, Rs - 40);
      // only where the front is still above the ground
      const ok = dt > 0 && p.y > 40 && Rs > 150;
      g.position.copy(p); g.quaternion.setFromUnitVectors(V3(0, -1, 0), dir);
      g.userData.m.opacity = ok ? 0.95 * ramp(t, A.came - 0.2, A.came + 0.3) * (1 - ramp(t, A.nothing - 0.3, A.nothing + 0.2)) : 0;
    }
  }
  function setExtras(shot, t, c) {
    // Kulik
    kPeople.begin();
    if (shot === 'expedition') {
      const look = Math.sin((t - startOf('expedition')) * 1.2) * 0.35;
      kPeople.set(0, { x: KUL.x * 10, y: (KUL.y + 0.04) * 10, z: KUL.z * 10, yaw: -KUL_AZ + Math.PI, arms: [0.1, 0.3, 0.15, 0.25, 0.08, 0.08], lean: 0.05, headTilt: 0.05, headTurn: look, mouth: 0.1 });
    } else if (shot === 'poles') {
      const ph = (t - startOf('poles')) * 4.2;
      const p = KUL2.clone().add(V3(0, 0, 0)).lerp(V3(0, KUL2.y, 0), 0.04 * (t - startOf('poles')));
      kPeople.set(0, { x: p.x * 10, y: heightAt(p.x, p.z) * 10, z: p.z * 10, yaw: -Math.atan2(-p.z, -p.x), phase: ph, walk: 0.8, arms: [0.1 + 0.3 * Math.sin(ph + Math.PI) * 0.8, 0.25, 0.1 + 0.3 * Math.sin(ph) * 0.8, 0.25, 0.05, 0.05], lean: 0.06, headTilt: -0.25 });
    }
    kPeople.commit();
    kLog.visible = shot === 'expedition' || shot === 'years' || shot === 'radial';
    // the radial arrows and the spot
    const ra = shot === 'radial' ? ramp(t, A.pointed, A.pointed + 0.7) : 0;
    radial.visible = ra > 0; spot.visible = shot === 'radial';
    arrowM.opacity = 0.6 * ra; ringM.opacity = 0.9 * ramp(t, A.spot - 0.2, A.spot + 0.3);
    for (const g of radial.children) {
      const a = g.userData.a, r0 = 60 + 120 * (1 - ra) + 40, len = 220 * ra;
      const x = Math.cos(a) * r0, z = Math.sin(a) * r0;
      g.position.set(x, heightAt(x, z) + 3, z); g.rotation.set(0, -a, 0); g.scale.set(len, 1, 1);
      g.children[1].position.x = 1; g.children[1].scale.set(1 / Math.max(len, 1), 1, 1);
    }
    spot.position.set(0, heightAt(0, 0) + 3, 0);
    // the theories
    const gu = shot === 'guess';
    const show = (t0, t1) => gu ? Math.max(0, Math.min(ramp(t, t0, t0 + 0.4), 1 - ramp(t, t1 - 0.3, t1))) : 0;
    const base = c.pos.clone();
    const inward = V3(-1, 0, -0.2).normalize(); const az = Math.atan2(-inward.z, -inward.x);
    const aC = show(A.comet - 0.3, A.hole - 0.15), aH = show(A.hole - 0.25, A.alien - 0.25), aS = show(A.alien - 0.3, endOf('guess') + 0.1);
    comet.group.visible = aC > 0; bhole.group.visible = aH > 0; ship.group.visible = aS > 0;
    comet.group.position.copy(base).addScaledVector(inward, 110).add(V3(10, 85 - 20 * (t - A.comet), 0)); comet.group.rotation.set(0.2, -az + 0.5, 0.6); comet.U.uA.value = aC; comet.U.uT.value = t;
    comet.nuc.material.opacity = aC; comet.nuc.material.transparent = true; comet.group.scale.setScalar(3.2);
    bhole.group.position.copy(base).addScaledVector(inward, 90).add(V3(0, 70, 0)); bhole.U.uA.value = aH; bhole.U.uT.value = t; bhole.core.material.opacity = aH; bhole.group.scale.setScalar(7 + 0.5 * Math.sin(t * 3));
    ship.group.position.copy(base).addScaledVector(inward, 100).add(V3(-8, 75 - 6 * (t - A.alien), 0)); ship.group.rotation.set(0.35, t * 0.8, 0.12); ship.group.scale.setScalar(5);
    ship.group.traverse((o) => { if (o.material) o.material.opacity = aS; });
    // the asteroid
    const onRock = shot === 'entry' || shot === 'breakup';
    rock.group.visible = onRock && t < T_RB + 1.2; cap.mesh.visible = onRock && t < T_RB;
    if (onRock) {
      const P0 = rockAt(Math.min(t, T_RB)), fwd = SRC.clone().negate();
      rock.group.position.copy(P0); rock.group.quaternion.setFromUnitVectors(V3(0, 0, 1), fwd);
      rock.mesh.rotation.set(t * 0.3, t * 0.2, 0);
      const heat = ramp(t, A.hit - 0.3, A.pushed + 0.5), wall = ramp(t, A.pushed - 0.1, A.wall + 0.3);
      rock.set({ heat, crack: ramp(t, A.wall, A.rock + 0.1), flat: 0.6 * ramp(t, A.wall - 0.2, T_RB), burst: t > T_RB ? Math.min((t - T_RB) / 1.0, 1) : -1, t,
        wire: 1 - ramp(t, A.stony - 0.3, A.stony + 0.4), front: fwd });
      cap.mesh.position.copy(P0).addScaledVector(fwd, 3.2); cap.mesh.quaternion.setFromUnitVectors(V3(0, 0, 1), fwd);
      cap.mesh.scale.setScalar(lerp(3.4, 5.2, wall)); cap.U.uI.value = 0.05 * heat + 0.28 * wall; cap.U.uT.value = t;
      met.group.visible = true;
      met.set({ pos: P0.clone().addScaledVector(fwd, -2), dir: fwd, speed: V_ROCK, since: 0, t, glow: 0.05 * heat + 0.08 * wall, fade: 0.35 * heat, trailLen: 1200, size: 20 });
      met.head.visible = false;
    }
    // near-Earth rocks
    if (shot === 'space') {
      const u = t - startOf('space');
      const fw0 = c.tgt.clone().sub(c.pos).normalize(); const sd = fw0.clone().negate().add(c.up ? c.up.clone().multiplyScalar(0.8) : V3(0, 1, 0)).normalize();
      spaceSun.position.copy(c.pos).addScaledVector(sd, 500); spaceSun.target.position.copy(c.pos); const sideV0 = new THREE.Vector3().crossVectors(fw0, c.up || V3(0, 1, 0)).normalize(); earth.setSun(fw0.clone().multiplyScalar(-0.4).addScaledVector(sideV0, 1.0).normalize());
      const fw = c.tgt.clone().sub(c.pos).normalize(), sideV = new THREE.Vector3().crossVectors(fw, V3(0, 1, 0)).normalize();
      [[60, -14, 30, 0.6], [140, 20, -40, -0.4], [95, 26, 55, 0.3]].forEach(([d, up, lat, sp], k) => {
        rocksOut[k].group.position.copy(c.pos).addScaledVector(fw, d).addScaledVector(sideV, lat * 0.6 - sp * 12 * u).add(V3(0, up, 0));
        rocksOut[k].mesh.rotation.set(u * 0.2 * (k + 1), u * 0.13, 0);
        rocksOut[k].set({ heat: 0, crack: 0, flat: 0, burst: -1, t, wire: 0 });
      });
    }
    for (const r of rocksOut) r.group.visible = shot === 'space';
  }
  function update(t, opt = {}) {
    const frameT = opt.frameT ?? t;
    const shot = shotAt(frameT)[0];
    const c = cameraFor(shot, t);
    camera.position.copy(c.pos); if (c.up) camera.up.copy(c.up); else camera.up.set(0, 1, 0); camera.lookAt(c.tgt);
    const near = c.near ?? 0.5, far = c.far ?? 30000;
    if (camera.fov !== c.fov || camera.near !== near || camera.far !== far) { camera.fov = c.fov; camera.near = near; camera.far = far; camera.updateProjectionMatrix(); }
    const hook = HOOKS.has(shot), atPost = POSTS.has(shot);
    const inSpace = shot === 'space', inLondon = shot === 'london' || shot === 'globe';
    // defaults every frame (frames render in any order on several workers: no state may leak between shots)
    sunL.intensity = 3.2; hemi.intensity = 0.9; hemi.color.set('#8FA8CC'); hemi.groundColor.set('#30301E');
    fogU.uFogCol.value.set('#6F7C98'); fogU.uSunFogCol.value.set('#C8865A');
    lMoon.intensity = 0; lLamp.intensity = 0;
    taiga.visible = !inSpace && !inLondon; sky.dome.visible = !inSpace; spaceG.visible = inSpace; london.group.visible = inLondon;
    if (inSpace) { setSpace(shot, t); hemi.intensity = 0.05; }
    if (inLondon) setLondon(t);
    sky.u.uNight.value = inLondon ? 1 : 0;
    // ---------------------------------------------------------------- the blast clock for this shot
    let dt, K = K_FRONT;
    const u = hook ? tau(t) : t;
    if (hook) dt = u - T_B;
    else if (atPost) { dt = t - T_BP; K = K_POST; }
    else if (shot === 'side') { dt = t - T_SIDE; K = K_SIDE; }
    else if (shot === 'entry' || shot === 'breakup') dt = -10;
    else dt = 100;
    const tl = hook ? tau(t) : t;                              // clocks that must match across the loop seam
    FU.uNow.value = dt; FU.uT.value = tl; FU.uLie.value = 0; FU.uK.value = K;
    groundU.uNow.value = hook ? dt : (atPost ? -1 : dt);
    const KSHOTS = new Set(['years', 'expedition', 'radial', 'poles', 'guess']);
    FU.uBare.value = KSHOTS.has(shot) ? 1 : 0;
    FU.uAge.value = groundU.uAge.value = KSHOTS.has(shot) ? (shot === 'years' ? ramp(t, startOf('years'), endOf('years')) : 1) : 0;
    groundU.uSnow.value = shot === 'years' ? [0.35, 0.95, 1.6, 2.25, 2.85].reduce((a, c0) => Math.max(a, Math.exp(-(((t - startOf('years')) - c0) ** 2) / 0.018)), 0) : 0;
    groundU.uBurn.value = KSHOTS.has(shot) ? 0.35 : shot === 'center' ? 0.55 : 1;
    const fr = frontRadius(dt, K, 800);
    groundU.uFront.value = dt > 0 ? (fr > 0 ? fr : -1) : -1;
    if (dt > 50) groundU.uFront.value = 1e9;
    groundU.uGlowFire.value = 0;
    groundU.uCanopyK.value = shot === 'aerial' ? 1.7 : 1;
    // the terrain grid is centred where the camera looks (fixed per shot: no swimming)
    if (hook) { const [x, z] = hookXZ(0); ground.mesh.position.set(x + 260, 0, z - 700); }
    else if (atPost) ground.mesh.position.set(POSTP.x, 0, POSTP.z - 150);
    else if (shot === 'aerial' || shot === 'radial' || shot === 'entry' || shot === 'breakup') ground.mesh.position.set(c.pos.x * 0.5, 0, c.pos.z * 0.5);
    else { const c0 = cameraFor(shot, startOf(shot)).pos, c1 = cameraFor(shot, endOf(shot) - 0.01).pos; ground.mesh.position.set((c0.x + c1.x) / 2, 0, (c0.z + c1.z) / 2); }
    // meteor and burst (only seen from the hook camera)
    const flying = u < T_B;
    const headPos = flying ? B.clone().addScaledVector(SRC, V_MET * (T_B - u)) : B.clone();
    met.set({ pos: headPos, dir: SRC.clone().negate(), speed: V_MET, since: flying ? 0 : dt, t: tl, glow: flying ? 1 : 0,
      fade: hook ? 1 : 0, burstK: 0, trailLen: 5200, size: 420 + 200 * ramp(u, T_B - 1.5, T_B) });
    met.group.visible = hook;
    const isBreak = shot === 'breakup', isSide = shot === 'side';
    burst.group.visible = (hook && dt > 0) || (atPost && fr > 5000) || (isBreak && t > T_RB) || (isSide && dt > 0);
    if (isBreak) burst.set({ B, dt: t - T_RB, t, front: -1, K: K_FRONT, wallA: 0, flashI: t > T_RB ? 0.7 * Math.exp(-(t - T_RB) * 4) + 0.05 : 0, shockA: 0.05 });
    else if (isSide) burst.set({ B, dt, t, front: -1, K, wallA: 0, shockA: dt > 0 ? 1.4 * Math.exp(-dt * 0.2) : 0, flashI: dt > 0 ? 0.8 * Math.exp(-dt * 3) + 0.05 : 0 });
    else burst.set({ B, dt, t, front: fr, K, wallH: atPost ? 14 : 55, wallA: 1 });
    if (isSide) burst.fb.scale.multiplyScalar(0.6);
    burst.shock.material.uniforms.uFloor.value = isSide ? 2 : -30;
    if (isBreak) { burst.flash.visible = false; burst.shock.visible = false; }
    if (atPost) { burst.fb.visible = false; burst.flash.visible = false; burst.shock.visible = false; }
    smokes.mesh.visible = (shot === 'aerial' || shot === 'center');
    smokes.U.uT.value = t;
    debris.mesh.visible = (hook && dt > 3) || (atPost && t > A.blast1 - 0.3);
    if (hook && dt > 3) {
      const [cx0, cz0] = hookXZ(T_HIT);
      debris.U.uC.value.set(cx0 + Math.cos(toC) * 35, heightAt(cx0, cz0) + 1, cz0 + Math.sin(toC) * 35);
      debris.U.uBox.value.set(45, 10, 45); debris.U.uSpeed.value = 330;
    } else if (atPost) {
      const S = seatW(); debris.U.uC.value.set(S.x, S.y + 0.3, S.z); debris.U.uBox.value.set(5, 1.2, 5); debris.U.uSpeed.value = 2600;
    }
    debris.U.uFront.value = fr;
    puffs.mesh.visible = atPost && t > A.blast1 - 0.2;
    if (atPost) {
      const S = seatW();
      puffs.U.uC.value.set(S.x, S.y + 0.15, S.z + 0.2); puffs.U.uBox.value.set(1.6, 0.35, 1.6); puffs.U.uDir.value.set(0.25, 0, 1).normalize();
      puffs.U.uT.value = t; puffs.U.uStart.value = A.blast1 + 0.02 - 0.05; puffs.U.uSpeed.value = 30; puffs.U.uDrift.value = 2.2; puffs.U.uSize.value = 0.3; puffs.U.uLife.value = 1.8; puffs.U.uA.value = 0.45;
    }
    // ---------------------------------------------------------------- lights
    const metI = hook && flying ? 1.5 * Math.exp(-(T_B - u) * 0.9) + 0.4 : 0;
    const flashI = hook && dt > 0 ? 28 * Math.exp(-dt * 3.2) + 2.2 * Math.exp(-dt * 0.45) : 0;
    const postI = atPost ? 16 * ramp(t, A.split1 - 0.1, A.split1 + 0.5) * (1 - 0.5 * ramp(t, A.blast1, A.offporch + 0.4)) * (0.9 + 0.1 * Math.sin(t * 23)) : 0;
    const Ls = flying ? headPos : B;
    let focus = V3(0, 0, 0);
    if (hook) focus = c.pos.clone().add(V3(Math.cos(toC) * 45, 0, Math.sin(toC) * 45));
    else if (KSHOTS.has(shot)) focus = shot === 'radial' ? V3(0, 0, 0) : (shot === 'expedition' ? KUL.clone() : V3(c.pos.x * 0.6, 0, c.pos.z * 0.6));
    else if (isSide) focus = V3(700, 0, 0);
    else if (atPost) focus = seatW();
    else focus = c.tgt.clone();
    const sunDir = isSide ? V3(0.35, 0.55, 0.75).normalize() : SUN;
    flashL.position.copy(focus).addScaledVector(Ls.clone().sub(focus).normalize(), 1500); flashL.target.position.copy(focus);
    flashL.intensity = hook ? (metI + flashI) * 2.2 : postI;
    flashL.color.set(atPost ? '#FF8A40' : '#FFE6C8');
    flashL.castShadow = flashL.intensity > 0.3;
    sunL.position.copy(focus).addScaledVector(sunDir, 1500); sunL.target.position.copy(focus);
    if (inSpace) sunL.intensity = 0;
    sunL.castShadow = !flashL.castShadow;
    const shadowBox = hook ? 70 : atPost ? 3 : shot === 'expedition' ? 4 : shot === 'poles' || shot === 'guess' ? 40 : isSide ? 1200 : 220;
    for (const L of [sunL, flashL]) {
      const cam = L.shadow.camera; if (cam.right !== shadowBox) { cam.left = -shadowBox; cam.right = shadowBox; cam.top = shadowBox; cam.bottom = -shadowBox; cam.updateProjectionMatrix(); }
      L.shadow.normalBias = atPost ? 0.002 : 0.05; L.shadow.bias = atPost ? -0.0002 : -0.0004;
    }
    fogU.uFlashPos.value.copy(Ls);
    fogU.uFlashCol.value.setRGB(1.0, 0.75, 0.5).multiplyScalar(hook ? (metI * 0.5 + flashI * 0.5) : postI * 0.08);
    if (!inLondon) { fogU.uFogDen.value = shot === 'aerial' ? 0.00004 : 0.0001; fogU.uFogH.value = 160; }
    fogU.uMist.value = shot === 'aerial' ? 0.2 : 1;
    fogU.uDust.value = hook ? 0.55 * ramp(u, T_HIT - 0.25, T_HIT + 0.15) * Math.exp(-Math.max(0, u - T_HIT) * 0.35)
      : atPost ? 0.3 * ramp(t, A.blast1 - 0.05, A.blast1 + 0.25) * Math.exp(-Math.max(0, t - A.blast1) * 0.9) : 0;
    sky.u.uT.value = tl;
    sky.u.uSplit.value = atPost ? ramp(t, A.split1 - 0.1, A.split1 + 0.7, ease.out) * (1 - 0.6 * ramp(t, A.blast1, A.offporch + 0.5)) : 0;
    if (!inLondon) sky.u.uSplitDir.value.copy(B).sub(POSTP).normalize();
    // ---------------------------------------------------------------- the trading post
    post.group.visible = atPost;
    if (atPost) {
      poseMan(t);
      const tb = A.blast1 + 0.02, k = Math.max(0, t - tb);
      const ax = post.parts.axe, S = SEAT;
      if (t < tb) { ax.position.set(S.x + 0.55, 0.0, S.z - 0.75); ax.rotation.set(0.0, 0.4, 0.28); }
      else { ax.position.set(S.x + 0.55 + 1.5 * k, 0.9 * Math.sin(Math.min(k / 0.5, 1) * Math.PI) * (k < 0.5 ? 1 : 0), S.z - 0.75 + 4.5 * Math.min(k, 0.6)); ax.rotation.set(k * 9, 0.4, 0.28 + k * 6); if (k > 0.6) ax.rotation.set(Math.PI / 2, 0.4, 0); }
      for (const bd of post.parts.boards) {
        const kk = Math.max(0, k - 0.02 * bd.seed);
        bd.m.position.copy(bd.p0).add(V3(1.5 * (bd.seed - 0.5) * kk, 2.4 * kk - 3.5 * kk * kk + 0.3 * kk * (bd.seed), 8 * kk));
        if (bd.m.position.y < 0.05) bd.m.position.y = 0.05;
        bd.m.rotation.set(kk * 6 * bd.seed, kk * 4, kk * 9 * (bd.seed - 0.5));
      }
      for (const sh of post.parts.shutters) sh.g.rotation.y = sh.ry + sh.s * (t > tb ? 1.9 * Math.min(1, k * 6) * (1 - 0.15 * Math.sin(k * 14) * Math.exp(-k * 3)) : 0);
      post.parts.door.rotation.y = 0;
    }
    // ---------------------------------------------------------------- what is visible
    P_HOOK.visible = P_HOOK2.visible = P_HOOKB.visible = hook;
    P_CENTRE.visible = shot === 'center' || KSHOTS.has(shot);
    sideG.visible = isSide; P_SIDE.visible = isSide;
    if (isSide) { taiga.visible = false; setSide(t, dt, K); }
    setExtras(shot, t, c);
    P_POST.visible = P_POST2.visible = atPost;
    scene.updateMatrixWorld(true);
    overlays(frameT, shot);
    lastShot = shot;
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.met = met; window.cam = camera; window.earth = earth; window.kp = kPeople; window.KUL = KUL; window.slab = slab; window.sunL = sunL; window.hemi = hemi;
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; },
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.025, vignette: 0.3, exposure: 1.0, bloom: Number(Q.get('bloom') ?? 0.2), bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      const K = Math.max(1, Number(Q.get('blur') ?? 3));
      const s = shotAt(t)[0];
      if (s === 'sky' || s === 'return') return K;
      if (s === 'thrown' && t > A.blast1 - 0.1 && t < A.offporch + 0.6) return K;
      if (s === 'entry' || s === 'breakup' || s === 'space') return Math.min(K, 2);
      return 1;
    },
    look(t) {
      const s = shotAt(t)[0];
      if (s === 'sky' || s === 'return') {
        const dt = tau(t) - T_B;
        const white = dt > 0 ? 0.92 * Math.exp(-dt * 5.5) : 0;
        return { fade: white, fadeColor: '#FFF6EA', exposure: 1.0 - 0.25 * Math.exp(-Math.max(dt, 0) * 1.2) * (dt > 0 ? 1 : 0) };
      }
      return {};
    },
  };
}

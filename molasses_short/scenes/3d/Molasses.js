// scenes/3d/Molasses.js -- the Great Molasses Flood (Boston, 15 January 1919) as one 3D world, cut on the words.
//   world   Commercial Street in the North End (lib/street.js), the tank (lib/tank.js) and the flood: a shallow-water
//           simulation of 2.3 million gallons let go at once (lib/sim.js, drawn by lib/flood.js), run at setup.
//   desk    1925: the court's finding, a gavel; a blueprint that an engineer signs and stamps (lib/rooms.js).
//   pour    a thick rope of molasses pouring into a barrel (lib/rooms.js).
// Every shot picks its own simulated time (slow motion where the words need it). Everything is a pure function of t.
// The loop: the hook starts with the tank already leaking at the seam (rivets popping) on a winter noon; the last
// shot (a summer day decades later) turns back into that winter noon, the tank dissolving back in, and the camera
// lands on the hook's own path (tau = t - D).
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry, syrupGloss } from '/scenes/3d/lib/common.js';
import { buildSky, buildOcean } from '/scenes/3d/lib/ocean.js';
import { buildPeople, dressFor, stand, walkPose, runPose, struggle, reach } from '/scenes/3d/lib/figures.js';
import { simulate, probe as probeSim } from '/scenes/3d/lib/sim.js';
import { buildFlood, groundY } from '/scenes/3d/lib/flood.js';
import { buildTank, SEAM, THETA_B } from '/scenes/3d/lib/tank.js';
import { buildStreet } from '/scenes/3d/lib/street.js';
import { buildDesk, buildPour } from '/scenes/3d/lib/rooms.js';
import { TANK, EL, STREET } from '/scenes/3d/lib/layout.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, W / HH, 0.1, 6000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);           // the hook's clock, continuous over the loop
  const T_BURST = A.burstw - 0.06;                          // the tank goes on "burst"

  // ================================================================== the flood (simulated once, here)
  const sim = simulate();
  const flood = buildFlood(sim);
  window.__sim = sim;

  // ================================================================== looks: winter noon, dusk, night, summer
  const LOOK = {
    winter: { top: '#3F6FA6', mid: '#9DBAD6', low: '#E6DCCB', haze: '#D3D6D6', sun: '#FFE0B8', sunDir: V3(-0.42, 0.40, -0.81).normalize(), cloud: 0.55,
      sunI: 2.7, hemi: ['#A8BCD4', '#6A6058', 0.55], fog: '#C9CED2', fogD: 700, snow: 1, night: 0, deep: '#16303C', shallow: '#2A4A50', exposure: 1.0 },
    dusk: { top: '#20284A', mid: '#6A5A78', low: '#F08A4A', haze: '#B07A6A', sun: '#FF7A3A', sunDir: V3(-0.7, 0.035, -0.71).normalize(), cloud: 0.7,
      sunI: 1.1, hemi: ['#5A6A9A', '#3A2A2A', 0.45], fog: '#7A5A60', fogD: 520, snow: 1, night: 0.35, deep: '#101828', shallow: '#2A2A38', exposure: 1.15 },
    night: { top: '#050A18', mid: '#0E1A34', low: '#2A2E4A', haze: '#1A2034', sun: '#9AB0FF', sunDir: V3(0.3, 0.55, 0.78).normalize(), cloud: 0.25,
      sunI: 0.7, hemi: ['#30406A', '#141018', 0.55], fog: '#141A2A', fogD: 380, snow: 1, night: 1, deep: '#060A14', shallow: '#0A1220', exposure: 2.2 },
    summer: { top: '#2E63B4', mid: '#88B4E2', low: '#F0DEC2', haze: '#E6D8C2', sun: '#FFE8C4', sunDir: V3(-0.25, 0.78, -0.57).normalize(), cloud: 0.9,
      sunI: 3.8, hemi: ['#9CC0EA', '#8A7A60', 0.8], fog: '#DCD6CA', fogD: 800, snow: 0, night: 0, deep: '#1A3A4A', shallow: '#2E6A6A', exposure: 0.95 },
  };
  const mixLook = (a, b, u) => {
    const o = {};
    for (const k of Object.keys(a)) {
      const va = a[k], vb = b[k];
      if (typeof va === 'number') o[k] = lerp(va, vb, u);
      else if (typeof va === 'string') o[k] = '#' + col(va).lerp(col(vb), u).getHexString();
      else if (va.isVector3) o[k] = va.clone().lerp(vb, u).normalize();
      else if (Array.isArray(va)) o[k] = [ '#' + col(va[0]).lerp(col(vb[0]), u).getHexString(), '#' + col(va[1]).lerp(col(vb[1]), u).getHexString(), lerp(va[2], vb[2], u)];
    }
    return o;
  };

  // ================================================================== sets
  const SETS = { world: new THREE.Group(), desk: new THREE.Group(), pour: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.desk.position.set(0, -1000, 0);
  SETS.pour.position.set(60, -1000, 0);

  // ---------------------------------------------------------------- the world
  const sky = buildSky(LOOK.winter); SETS.world.add(sky);
  const ocean = buildOcean({ ...LOOK.winter, amp: 0.18, land: null }); ocean.position.y = -1.36; SETS.world.add(ocean);
  const OU = ocean.material.uniforms, SU = sky.material.uniforms;
  OU.uShip.value.set(0, 0, 0, 0); OU.uShip2.value.set(0, 0, 0, -1);
  const street = buildStreet({ stainTex: flood.stainTex });
  SETS.world.add(street.group);
  const tank = buildTank(); SETS.world.add(tank.group);
  SETS.world.add(flood.group);
  const sun = new THREE.DirectionalLight(col('#FFE0B8'), 3.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.05; SETS.world.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(col('#A8C2E0'), col('#6A6058'), 0.75); SETS.world.add(hemi);
  // rescuers' lanterns (night)
  const lanterns = [0, 1, 2].map(() => { const l = new THREE.PointLight('#FFB060', 0, 14, 1.6); SETS.world.add(l); return l; });
  const lanternMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 10, 8), new THREE.MeshStandardMaterial({ emissive: '#FFB860', emissiveIntensity: 8, color: '#000' }), 3);
  lanternMesh.frustumCulled = false; SETS.world.add(lanternMesh);
  // the sweet smell rising on summer days: soft amber wisps
  const wispMat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uA: { value: 0 } },
    vertexShader: `attribute vec4 aW; uniform float uT; varying float vA; varying vec2 vUv;
      void main(){ vUv = uv; float life = fract(uT * 0.12 + aW.w); vA = sin(life * 3.14159);
        vec3 c = aW.xyz + vec3(sin(uT * 0.5 + aW.w * 30.) * 0.6 * life, life * 4.5, cos(uT * 0.4 + aW.w * 20.) * 0.6 * life);
        vec4 mv = modelViewMatrix * vec4(c, 1.); float s = 0.6 + 1.6 * life; mv.xy += position.xy * s; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uA; uniform float uT; varying float vA; varying vec2 vUv;
      void main(){ vec2 p = vUv - 0.5; float r = length(p); float a = smoothstep(0.5, 0.0, r) * vA * uA;
        a *= 0.6 + 0.4 * sin(atan(p.y, p.x) * 3. + uT + r * 12.);
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.25) * a * 0.55, a * 0.5); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const NW = 260;
  const wispGeo = new THREE.InstancedBufferGeometry(); wispGeo.copy(new THREE.PlaneGeometry(1, 1)); wispGeo.instanceCount = NW;
  { const a = new Float32Array(NW * 4); const r = mulberry(9); for (let i = 0; i < NW; i++) { a[i * 4] = -60 + r() * 100; a[i * 4 + 1] = r() * 0.3; a[i * 4 + 2] = -9 + r() * 30; a[i * 4 + 3] = r(); }
    wispGeo.setAttribute('aW', new THREE.InstancedBufferAttribute(a, 4)); }
  const wisps = new THREE.Mesh(wispGeo, wispMat); wisps.frustumCulled = false; SETS.world.add(wisps);
  // the collar of syrup round a stuck man (a meniscus)
  const collarMat = flood.mat;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.12, 12, 32), syrupGloss(new THREE.MeshPhysicalMaterial({ color: '#0E0402', roughness: 0.16, envMapIntensity: 0.4 })));
  collar.rotation.x = Math.PI / 2; collar.scale.set(1, 1, 0.45); SETS.world.add(collar); void collarMat;

  // ---------------------------------------------------------------- people
  const N = 48;
  const ppl = buildPeople(N, 19);
  SETS.world.add(ppl.group);
  const rp = mulberry(31);
  const IDX = { walk: 0, run: 14, stuck: 17, resc: 23, paint: 26, summer: 27 };     // 14 walkers, 3 runners, 6 stuck, 3 rescuers, 1 painter, 21 summer
  for (let i = 0; i < 14; i++) ppl.dress(i, dressFor(i % 3 === 2 ? 'woman1919' : i % 4 === 1 ? 'worker1919' : 'man1919', rp));
  for (let i = 14; i < 17; i++) ppl.dress(i, dressFor('man1919', rp));
  for (let i = 17; i < 23; i++) ppl.dress(i, dressFor(i % 2 ? 'worker1919' : 'man1919', rp));
  for (let i = 23; i < 26; i++) ppl.dress(i, dressFor('worker1919', rp));
  ppl.dress(26, { ...dressFor('worker1919', rp), coat: '#C8C0B0', hat: 'flatcap', hatC: '#5A5048' });
  for (let i = 27; i < N; i++) ppl.dress(i, dressFor('summer', rp));
  const jit = Array.from({ length: N }, () => ({ a: rp(), b: rp(), c: rp(), sc: 0.94 + 0.12 * rp() }));
  // the winter walkers: lanes along the sidewalks, walking at their own pace (positions are functions of tau)
  const WALK = Array.from({ length: 14 }, (_, i) => ({ z: i % 2 ? -7.2 + jit[i].a * 0.8 : 6.8 + jit[i].a * 0.9, x0: -50 + jit[i].b * 70, v: (i % 3 === 0 ? -1 : 1) * (1.1 + 0.4 * jit[i].c) }));

  // ---------------------------------------------------------------- the small sets
  const desk = buildDesk(); SETS.desk.add(desk.group);
  const pour = buildPour(); SETS.pour.add(pour.group);
  const deskEnv = (() => { const s2 = new THREE.Scene(); const sk = buildSky({ top: '#2A2018', mid: '#5A4030', low: '#8A6040', haze: '#4A3828', sun: '#FFD8A0', sunDir: V3(-0.5, 0.6, 0.3).normalize(), cloud: 0 }); sk.onBeforeRender = () => {}; s2.add(sk); return pmrem.fromScene(s2, 0.04, 0.1, 10000).texture; })();
  const roomBG = col('#060504');

  // ================================================================== sim clocks per shot (slow motion where the words need it)
  const SIMT = {
    hookB: (t) => 0.72 + (t - startOf('hookB')) * 0.33,
    hookC: (t) => 2.4 + (t - startOf('hookC')) * 0.95,
    hookD: (t) => 7.2 + (t - startOf('hookD')) * 0.45,
    smash: (t) => 2.5 + (t - startOf('smash')) * 0.62,
    el: (t) => 0.5 + (t - startOf('el')) * 0.58,
    fire: (t) => 2.25 + (t - startOf('fire')) * 0.55,
    stuck: (t) => 11 + (t - startOf('stuck')) * 0.3,
    dusk: (t) => 12.6 + (t - startOf('dusk')) * 0.25,
    toll: (t) => 13.7 + (t - startOf('toll')) * 0.2,
  };
  const simFor = (shot, t) => {
    if (shot === 'hookA') return tau(t) - T_BURST;
    if (shot === 'rivets') return (t - (startOf('smash') - 0.12));
    if (SIMT[shot]) return SIMT[shot](t);
    if (shot === 'ret') return 0.6 + (t - startOf('ret')) * 1.1;
    return -99;
  };
  // the front of the flood along the street (for the runner): the largest x where it is deeper than 0.25 m
  const FRONT = [];
  {
    const F = new Float32Array(sim.N * 4);
    const { sample } = await import('/scenes/3d/lib/sim.js');
    for (let s = 0; s <= 12; s += 0.1) {
      sample(sim, s, F);
      let fx = 0;
      for (let x = 0; x < 80; x += 0.5) if (probeSim(sim, F, x, -1.5).d > 0.25) fx = x;
      FRONT.push(fx);
    }
  }
  const frontX = (s) => { const f = Math.max(0, Math.min(FRONT.length - 1.001, s * 10)); const i = Math.floor(f); return lerp(FRONT[i], FRONT[i + 1], f - i); };

  // ================================================================== cameras
  // the hook's opening path (keys in tau): across Commercial Street, under the El, looking up at the tank
  const HOOKCAM = [
    [-3.0, V3(-29.5, 2.1, -7.0), V3(-2.5, 9.6, 26)],
    [0.0, V3(-30.2, 2.15, -7.2), V3(-2.2, 9.4, 26)],
    [2.5, V3(-32.0, 2.3, -7.5), V3(-1.8, 8.8, 26)],
    [4.1, V3(-36.0, 4.4, -7.8), V3(-4, 5.0, 18)],
  ];
  function hookCam(ta) {
    let i = 0; while (i < HOOKCAM.length - 2 && ta > HOOKCAM[i + 1][0]) i++;
    const [t0, p0, g0] = HOOKCAM[i], [t1, p1, g1] = HOOKCAM[i + 1];
    const u = clamp01((ta - t0) / (t1 - t0)), e = i === HOOKCAM.length - 2 ? ease.inOut(u) : u;
    return { pos: p0.clone().lerp(p1, e), tgt: g0.clone().lerp(g1, e), fov: 46 };
  }
  const RUN_V = 6.2;
  const runnerX = (t) => {
    const s = SIMT.hookC(t), caught = A.run + 0.05;
    const gap = 5.5 * (1 - ramp(t, startOf('hookC'), caught, ease.linear));
    return frontX(s) + Math.max(0, gap) - (t > caught ? (t - caught) * 0.0 : 0);
  };
  const shellPt = (th, y, out) => V3(TANK.x + Math.cos(th) * (TANK.r + out), y, TANK.z + Math.sin(th) * (TANK.r + out));
  const SEAM_TH = tank.rivetsData[0].th;
  const STUCK_AT = V3(-16, 0, -1.5);
  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0));
    const L = (a, b, k = u) => a.clone().lerp(b, ease.inOut(k));
    switch (name) {
      case 'hookA': { const c = hookCam(tau(t)); const sh = shake(t, T_BURST, 0.06); c.pos.add(sh); return c; }
      case 'hookB': return { pos: L(V3(-6, 1.4, 0), V3(-7.2, 1.7, -0.6)), tgt: L(V3(-19.4, 5.0, 14.9), V3(-21, 5.0, 15.5)), fov: 46 };
      case 'hookC': {
        const xr = runnerX(t);
        return { pos: V3(xr + 6.8, 1.45, -3.6).add(shake(t, A.run, 0.03)), tgt: V3(xr - 6, 2.4, -0.4), fov: 50 };
      }
      case 'hookD': return { pos: L(V3(-8, 3.2, -6.5), V3(-8.8, 3.6, -6.8)), tgt: L(V3(-16, 0.8, -1), V3(-16.5, 0.9, -0.8)), fov: 46 };
      case 'tankUp': {
        const a = { pos: shellPt(Math.PI + 0.25, 1.4, 4.0), tgt: shellPt(Math.PI + 0.1, 10, 0) };
        const b = { pos: V3(-20, 4, 100), tgt: V3(0, 8, 25) };
        const k = ramp(t, s0 + 0.2, A.storey + 0.1, ease.inOut);
        return { pos: a.pos.clone().lerp(b.pos, k), tgt: a.tgt.clone().lerp(b.tgt, k), fov: lerp(56, 44, k) };
      }
      case 'tankFill': {
        const a0 = 2.3 + 0.35 * ease.inOut(u);
        return { pos: V3(TANK.x + Math.cos(a0) * 72, 9 - 1.5 * u, TANK.z + Math.sin(a0) * 72), tgt: V3(TANK.x, 7.0, TANK.z), fov: 40 };
      }
      case 'pour': { const g = SETS.pour.position; return { pos: L(V3(0.95, 1.25, 1.05).add(g), V3(0.82, 1.18, 0.9).add(g)), tgt: L(V3(0.3, 1.08, -0.2).add(g), V3(0.3, 1.0, -0.2).add(g)), fov: 34 }; }
      case 'seam': return { pos: L(shellPt(SEAM_TH - 0.09, 5.4, 1.5), shellPt(SEAM_TH - 0.1, 4.4, 1.35)), tgt: L(shellPt(SEAM_TH, 4.9, 0), shellPt(SEAM_TH, 3.9, 0)), fov: 42 };
      case 'paint': return { pos: L(V3(-27, 3.2, 12), V3(-25.5, 3.0, 12.5)), tgt: L(V3(-2, 8.0, 26), V3(-2, 7.0, 26)), fov: 44 };
      case 'hide': return { pos: L(shellPt(THETA_B + 0.55, 6.2, 2.4), shellPt(THETA_B + 0.52, 5.4, 2.1)), tgt: L(shellPt(THETA_B + 0.48, 5.8, 0), shellPt(THETA_B + 0.45, 4.8, 0)), fov: 46 };
      case 'street': return { pos: L(V3(-42, 1.8, 0.8), V3(-38, 1.8, 0.9)), tgt: L(V3(0, 7.5, 16), V3(2, 7.2, 16)), fov: 46 };
      case 'rivets': {
        const k = ramp(t, A.mgun - 0.4, endOf('rivets'), ease.in);
        const c = { pos: L(shellPt(SEAM_TH - 0.25, 2.0, 1.6), shellPt(SEAM_TH - 0.27, 2.4, 2.2)), tgt: L(shellPt(SEAM_TH, 2.6, 0), shellPt(SEAM_TH, 2.9, 0)), fov: 42 };
        c.pos.add(shake(t, A.shot, 0.012 + 0.03 * k));
        return c;
      }
      case 'smash': return { pos: L(V3(-22, 2.5, 2), V3(-23, 2.8, 1.4)), tgt: L(V3(-36, 3.8, 20), V3(-37, 3.4, 20.5)), fov: 46 };
      case 'el': return { pos: L(V3(-5.5, 1.6, -5.2), V3(-4.8, 1.7, -5.4)).add(shake(t, startOf('el') + (1.0 - 0.5) / 0.58, 0.05)), tgt: L(V3(9, 7.8, 2.5), V3(9, 7.4, 2.5)), fov: 52 };
      case 'fire': return { pos: L(V3(30, 2.4, 10), V3(31, 2.8, 10.5)), tgt: L(V3(34, 3.5, 32), V3(35, 3.0, 33)), fov: 48 };
      case 'stuck': {
        const a = -2.35 + 0.25 * ease.inOut(u);
        return { pos: STUCK_AT.clone().add(V3(Math.cos(a) * 2.7, 1.55, Math.sin(a) * 2.7)), tgt: STUCK_AT.clone().add(V3(0, 1.25, 0)), fov: 40 };
      }
      case 'dusk': return { pos: L(V3(-25, 3.0, -7.0), V3(-24, 3.4, -6.8)), tgt: L(V3(-16, 1.0, -0.5), V3(-16, 1.1, -0.3)), fov: 44 };
      case 'toll': return { pos: L(V3(-22, 3.6, -3), V3(-27, 15, 24)), tgt: L(V3(-12, 1.0, 0), V3(-13, 0, 3)), fov: 46 };
      case 'court': { const g = SETS.desk.position; return { pos: L(V3(0.35, 1.3, 1.1).add(g), V3(0.25, 1.2, 0.98).add(g)), tgt: L(V3(-0.32, 0.8, 0.22).add(g), V3(-0.28, 0.82, 0.26).add(g)), fov: 38 }; }
      case 'sign': {
        const g = SETS.desk.position;
        const a = { pos: V3(1.02, 1.22, 0.86), tgt: V3(0.8, 0.79, 0.33) };
        const b = { pos: V3(0.7, 1.05, 0.95), tgt: V3(0.34, 0.88, 0.1) };
        const k = ramp(t, A.before - 0.3, A.built, ease.inOut);
        return { pos: a.pos.clone().lerp(b.pos, k).add(g), tgt: a.tgt.clone().lerp(b.tgt, k).add(g), fov: lerp(34, 38, k) };
      }
      case 'summer': return { pos: L(V3(-40, 1.65, -5.6), V3(-30, 1.75, -5.2)), tgt: L(V3(0, 3.5, 14), V3(-2, 4.5, 18)), fov: 44 };
      case 'ret': {
        // from the summer street onto the hook's own path (tau = t - D) by the loop point
        const sp = { pos: V3(-30, 1.75, -5.2).lerp(V3(-24, 1.85, -6.2), ease.out(u)), tgt: V3(-2, 4.5, 18) };
        const hc = hookCam(tau(t));
        const k = ramp(t, s0 + 0.4, D - 0.25, ease.inOut);
        return { pos: sp.pos.clone().lerp(hc.pos, k), tgt: sp.tgt.clone().lerp(hc.tgt, k), fov: lerp(44, hc.fov, k) };
      }
    }
    return { pos: V3(0, 10, -40), tgt: V3(0, 5, 30), fov: 40 };
  }
  function shake(t, t0, a) {
    if (t < t0) return V3(0, 0, 0);
    const k = a * Math.exp(-(t - t0) * 1.2);
    return V3(Math.sin(t * 37) + Math.sin(t * 23.1) * 0.5, Math.sin(t * 41 + 1) + Math.sin(t * 17.3) * 0.5, Math.sin(t * 29 + 2) * 0.6).multiplyScalar(k);
  }
  const setOf = (shot) => (shot === 'pour' ? 'pour' : shot === 'court' || shot === 'sign' ? 'desk' : 'world');

  // ================================================================== overlays
  const el = {
    scrim: ov.el('', ''),
    year: ov.el('1919', 't big'), yearLab: ov.el('BOSTON · NORTH END', 't label'),
    wave: ov.el('≈ 8 M WAVE', 't mid'), waveLab: ov.el('ABOUT 25 FEET · ESTIMATES VARY', 't label'),
    mph: ov.el('35 MPH', 't big'), mphLab: ov.el('56 KM/H · FASTER THAN ANY SPRINTER', 't label'),
    tall: ov.el('15 M TALL', 't mid'), tallLab: ov.el('50 FEET · 5 STOREYS', 't label'),
    gal: ov.el('2.3 MILLION', 't mid'), galLab: ov.el('GALLONS OF MOLASSES · 8.7 MILLION LITRES', 't label'),
    alc: ov.el('→ ALCOHOL', 't mid'), alcLab: ov.el('FERMENTED INTO INDUSTRIAL ALCOHOL', 't label'),
    leak: ov.el('LEAKING', 't mid acc'), leakLab: ov.el('FROM THE VERY FIRST FILLING', 't label'),
    painted: ov.el('PAINTED BROWN', 't mid'), hidden: ov.el('HIDDEN, NOT FIXED', 't mid acc'),
    date: ov.el('JANUARY 15, 1919', 't mid'), dateLab: ov.el('12:30 PM', 't label'),
    fireLab: ov.el('ENGINE 31 FIREHOUSE', 't label'),
    elLab: ov.el('THE ELEVATED RAILWAY', 't label'),
    thick: ov.el('4× THICKER', 't mid'), thickLab: ov.el('AS IT COOLED IN THE EVENING', 't label'),
    dead: ov.el('21 DEAD', 't big acc'), deadLab: ov.el('ABOUT 150 INJURED', 't label'),
    yr25: ov.el('1925', 't mid'), resp: ov.el('COMPANY FOUND RESPONSIBLE', 't small'),
    eng: ov.el('AN ENGINEER MUST SIGN', 't small'), engLab: ov.el('BEFORE A PERMIT IS GIVEN', 't label'),
    later: ov.el('DECADES LATER', 't mid'), laterLab: ov.el('HOT SUMMER DAYS IN THE NORTH END', 't label'),
    recon: ov.el('RECONSTRUCTION', 't label'),
  };
  el.mph.style.color = P.amber; el.wave.style.color = P.amber; el.gal.style.color = P.amber; el.thick.style.color = P.cool;
  el.eng.style.color = P.good; el.alc.style.color = P.amber;
  el.recon.style.fontSize = '30px'; el.recon.style.opacity = 0.0;
  Object.assign(el.scrim.style, { width: '1080px', height: '780px', background: 'linear-gradient(rgba(4,6,8,0.55), rgba(4,6,8,0.3) 52%, rgba(4,6,8,0))' });
  el.scrim.parentNode.insertBefore(el.scrim, el.scrim.parentNode.firstChild);
  const lines = { storeys: [0, 1, 2, 3, 4, 5].map(() => ov.line(P.ink, 3)) };
  const storeyLab = [1, 2, 3, 4, 5].map((k) => ov.el(String(k), 't label'));
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };

  // ================================================================== environment (sky reflections), updated when the look changes
  const envScene = new THREE.Scene(); const envSky = buildSky(LOOK.winter); envSky.onBeforeRender = () => {}; envScene.add(envSky);
  let envRT = null, envKey = '';
  function updateEnv(L) {
    const key = [L.top, L.mid, L.low, L.sun, L.haze, L.sunDir.x.toFixed(2), L.sunDir.y.toFixed(2)].join();
    if (key === envKey) return;
    envKey = key;
    const U2 = envSky.material.uniforms;
    U2.uTop.value.set(L.top); U2.uMid.value.set(L.mid); U2.uLow.value.set(L.low); U2.uHaze.value.set(L.haze); U2.uSunCol.value.set(L.sun); U2.uSunDir.value.copy(L.sunDir); U2.uCloud.value = L.cloud;
    envRT = pmrem.fromScene(envScene, 0.02, 0.1, 10000, envRT ? { renderTarget: envRT } : {});
  }
  function applyLook(L) {
    for (const U of [OU, SU]) {
      U.uTop.value.set(L.top); U.uMid.value.set(L.mid); U.uLow.value.set(L.low); U.uHaze.value.set(L.haze); U.uSunCol.value.set(L.sun);
      U.uSunDir.value.copy(L.sunDir); U.uCloud.value = L.cloud;
    }
    OU.uDeep.value.set(L.deep); OU.uShallow.value.set(L.shallow); OU.uFogCol.value.set(L.haze); OU.uFogDist.value = L.fogD * 2;
    sun.color.set(L.sun); sun.intensity = L.sunI;
    hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
    scene.fog = new THREE.Fog(col(L.fog), L.fogD * 0.25, L.fogD * 1.6);
    updateEnv(L);
    scene.environment = envRT.texture;
    flood.U.uSunC.value.set(L.sun);
  }
  function aimSun(L, focus, ext) {
    Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: ext * 8 + 300 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(L.sunDir, ext * 4 + 120);
  }

  // ================================================================== update
  function lookFor(shot, t) {
    if (shot === 'dusk') {
      const a = ramp(t, startOf('dusk') + 0.1, A.glue, ease.inOut), b = ramp(t, A.glue, endOf('dusk'), ease.inOut);
      return b > 0 ? mixLook(LOOK.dusk, LOOK.night, b) : mixLook(LOOK.winter, LOOK.dusk, a);
    }
    if (shot === 'toll') return LOOK.night;
    if (shot === 'summer') return LOOK.summer;
    if (shot === 'ret') return mixLook(LOOK.summer, LOOK.winter, ramp(t, startOf('ret') + 0.5, D - 0.6, ease.inOut));
    return LOOK.winter;
  }
  let curShot = null, curLook = LOOK.winter;
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    curShot = shot;
    const setName = setOf(shot);
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    scene.fog = null; scene.background = null;
    ppl.begin();
    if (setName === 'world') updateWorld(t, shot);
    if (setName === 'desk') updateDesk(t, shot);
    if (setName === 'pour') updatePour(t);
    ppl.commit();
    scene.updateMatrixWorld(true);
    const cam = cameraFor(shot, t);
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    camera.near = setName === 'world' ? (['seam', 'rivets', 'hide', 'stuck'].includes(shot) ? 0.03 : 0.15) : 0.01;
    camera.far = setName === 'world' ? 6000 : 60;
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tgt);
    camera.updateMatrixWorld();
    // the flood's backlight needs the sun in view space
    flood.U.uSunV.value.copy(curLook.sunDir).transformDirection(camera.matrixWorldInverse);
    if (Q.has('cover')) return;                         // the cover: the shot as it is, without type
    if (opt.sub) return;
    overlays(t, shot);
  }

  // ---------------------------------------------------------------- the world
  function updateWorld(t, shot) {
    const L = lookFor(shot, t); curLook = L;
    applyLook(L);
    SU.uTime.value = t; OU.uT.value = tau(t);
    const s = simFor(shot, t);
    // the tank: grey and new in the flashback, then leaking, painted brown, bursting
    const grey = ['tankUp', 'tankFill', 'seam'].includes(shot);
    let paintY = grey ? 99 : -1, leak = 1, xray = 0, fillY = TANK.fill, dissolve = 0;
    if (shot === 'tankUp') leak = 0;
    if (shot === 'tankFill') { leak = 0; xray = ramp(t, startOf('tankFill') + 0.05, A.held + 0.3, ease.inOut) * (1 - ramp(t, A.molasses1 + 0.35, endOf('tankFill'), ease.inOut));
      fillY = 0.05 + (TANK.fill - 0.05) * ramp(t, A.held - 0.1, A.gallons + 0.3, ease.inOut); }
    if (shot === 'seam') leak = ramp(t, A.leaked - 0.3, endOf('seam') - 0.2, ease.inOut);
    if (shot === 'paint') paintY = lerp(TANK.h + 1.0, -0.6, ramp(t, A.painted - 0.15, A.sides - 1.6 , ease.inOut));
    if (shot === 'hide') leak = 0.55 + 0.45 * ramp(t, startOf('hide'), endOf('hide'), ease.linear);
    if (shot === 'summer') dissolve = 1;
    if (shot === 'ret') dissolve = 1 - ramp(t, startOf('ret') + 0.9, D - 0.5, ease.inOut);
    const elHit = { i: 2 * 24 + 18, to: V3(8.5, EL.y + 0.2, -3.2), s1: 1.0 };
    const sTank = shot === 'ret' ? tau(t) - T_BURST : s;
    tank.set({ s: sTank, paintY, leak, xray, fillY, dissolve, elHit, jets: !['summer'].includes(shot), rivetsOn: true });
    tank.group.visible = dissolve < 0.999;
    // the flood
    const ghost = shot === 'ret' ? fadeWin(t, startOf('ret'), D - 0.45, 0.6) * 0.85 : 0;
    const stiff = shot === 'dusk' ? 0.4 + 0.6 * ramp(t, A.night, A.glue_e + 0.2, ease.inOut) : shot === 'toll' ? 1 : shot === 'stuck' ? 0.4 : shot === 'hookD' ? 0.2 : 0;
    const showFlood = s >= 0 && !['summer'].includes(shot) && (shot !== 'ret' || ghost > 0.01);
    flood.set(showFlood ? s : -1, { stiff, glow: shot === 'toll' ? 0.2 : 1, ghost, drops: shot === 'ret' ? 0 : 1, flowT: ['dusk', 'toll'].includes(shot) ? 12 + (t - 47) * 0.05 * (1 - stiff) : s,
      debris: shot !== 'summer' && shot !== 'ret' });
    flood.mat.transparent = ghost > 0; flood.mat.depthWrite = ghost <= 0; flood.mat.opacity = 1;
    if (flood.mat.userData.wasT !== flood.mat.transparent) { flood.mat.needsUpdate = true; flood.mat.userData.wasT = flood.mat.transparent; }
    // the street: stains where the flood has passed (and long after: none on the summer day), snow, lights, the El
    const stainS = showFlood && ghost === 0 ? s : -1;
    const trainX = shot === 'street' ? lerp(-95, -10, ramp(t, startOf('street') - 0.6, endOf('street') + 0.5, ease.linear)) : shot === 'summer' ? lerp(60, -20, ramp(t, startOf('summer'), endOf('summer'), ease.linear)) : null;
    const bend = shot === 'el' ? ramp(s, 0.95, 1.4, ease.out) : ['fire', 'hookD', 'stuck', 'dusk', 'toll'].includes(shot) || (shot === 'hookC') ? 1 : 0;
    street.set({ stainS, snow: L.snow, night: L.night, train: trainX, bend: shot === 'hookA' || shot === 'hookB' || shot === 'smash' ? ramp(s, 0.95, 1.4, ease.out) : bend });
    // the wooden houses, the shed and the firehouse: moved along their recorded track once hit
    for (const [id, g] of Object.entries(street.houses)) {
      const h = sim.hits[id];
      const tr = h.track, f = Math.max(0, Math.min(sim.nSnap - 1.001, Math.max(0, s) * sim.hz)), i0 = Math.floor(f), w = f - i0;
      const gv = (k) => tr[i0 * 4 + k] + (tr[(i0 + 1) * 4 + k] - tr[i0 * 4 + k]) * w;
      const on = s > 0 && h.hit >= 0 && s > h.hit;
      const dx = on ? gv(0) : 0, dz = on ? gv(1) : 0, tilt = on ? gv(2) : 0, gone = on ? gv(3) : -1;
      const summerGone = shot === 'summer' || shot === 'ret';
      g.visible = !(gone > 0.9 && id !== 'fire') && !(summerGone && id !== 'fire');
      g.position.copy(g.userData.rest).add(V3(dx, -(gone > 0 ? Math.min(2.5, gone * 3.5) : 0), dz));
      const spin = id === 'fire' ? 0.12 : 0.5;
      g.rotation.set(tilt * 0.08 * Math.sign(dz || 1), tilt * spin * 0.3 * Math.sign(dx || 1), -tilt * 0.12 * Math.sign(dx || 1) - (gone > 0 && id !== 'fire' ? Math.min(0.6, gone) : 0));
      if (id !== 'fire' && gone > 0) g.scale.set(1, Math.max(0.2, 1 - gone * 0.6), 1); else g.scale.set(1, 1, 1);
    }
    // wisps of sweet air on the summer day
    wispMat.uniforms.uT.value = t;
    wispMat.uniforms.uA.value = shot === 'summer' ? ramp(t, A.smelled - 0.6, A.sweet + 0.3) : shot === 'ret' ? 1 - ramp(t, startOf('ret'), startOf('ret') + 1.2) : 0;
    wisps.visible = wispMat.uniforms.uA.value > 0.001;
    // lanterns
    const nightK = L.night;
    lanterns.forEach((l) => (l.intensity = 0)); lanternMesh.count = 0; collar.visible = false;
    people(t, shot, s, L);
    let focus = V3(-5, 0, 10), ext = 60;
    if (['seam', 'rivets', 'hide'].includes(shot)) { focus = shellPt(SEAM_TH, 3, 0); ext = 8; }
    if (shot === 'stuck') { focus = STUCK_AT.clone(); ext = 8; }
    if (shot === 'hookC') { focus = V3(runnerX(t), 0, -2); ext = 22; }
    if (shot === 'fire') { focus = V3(36, 0, 28); ext = 30; }
    if (shot === 'smash' || shot === 'hookB') { focus = V3(-32, 0, 14); ext = 30; }
    aimSun(L, focus, ext);
    void nightK;
  }

  // ---------------------------------------------------------------- people per shot
  function people(t, shot, s, L) {
    const ta = tau(t);
    const winterStreet = ['hookA', 'street', 'tankUp', 'paint', 'ret'].includes(shot);
    if (winterStreet) {
      const fadeR = shot === 'ret' ? 1 - ramp(t, startOf('ret') + 1.0, D - 0.4, ease.inOut) : 0;
      for (let i = 0; i < 14; i++) {
        const w = WALK[i], j = jit[i];
        const tt = shot === 'hookA' || shot === 'ret' ? ta : t;
        let x = w.x0 + w.v * tt, yaw = w.v > 0 ? 0 : Math.PI, pose = walkPose(tt * 5.2 * Math.abs(w.v) + i, 1);
        // after the burst in the hook they turn and run from it
        if (shot === 'hookA' && s > 0.3) { const k = ramp(s, 0.3, 0.9); yaw = lerp(yaw, w.z > 0 ? -Math.PI / 2 : Math.PI / 2 + 0.3, k) ; pose = runPose(tt * 9 + i, k); }
        x = ((x + 60) % 120 + 120) % 120 - 60;
        ppl.set(IDX.walk + i, { x, y: 0, z: w.z, yaw: -yaw + (shot === 'hookA' && s > 0.3 ? 0 : 0), scale: j.sc, ...pose, fade: fadeR });
      }
    }
    if (shot === 'hookC') {
      const xr = runnerX(t), caught = A.run + 0.05;
      const sink = ramp(t, caught - 0.1, caught + 0.6, ease.out);
      const sy = flood.surfY(xr, -2.2);
      ppl.set(IDX.run, { x: xr, y: sink > 0 ? -0.2 * sink : 0, z: -2.2, yaw: 0, ...runPose(t * 10.5, 1 - sink * 0.6), lean: 0.32 + 0.9 * sink, mol: t > caught - 0.15 ? sy + 0.2 + 0.6 * sink : -99 });
      for (let k = 1; k < 3; k++) {
        const x = xr + 3 + k * 4.5 + (t - startOf('hookC')) * 0.6;
        ppl.set(IDX.run + k, { x, y: 0, z: -2.2 + (k === 1 ? 2.8 : -1.6), yaw: 0, scale: jit[IDX.run + k].sc, ...runPose(t * 9.6 + k * 2, 1) });
      }
    }
    if (shot === 'hookD' || shot === 'stuck' || shot === 'dusk' || shot === 'toll') {
      // people stuck in the syrup: the man in the close-up, others around
      const spots = [STUCK_AT, V3(-11, 0, 2.5), V3(-20, 0, 3.5), V3(-6, 0, -3.2), V3(-24, 0, -4.2), V3(-3, 0, 4.5)];
      for (let k = 0; k < 6; k++) {
        const p = spots[k];
        const sy = flood.surfY(p.x, p.z);
        const depth = sy - groundY(p.x, p.z);
        // the harder they fight, the deeper they sink
        const sinkK = shot === 'stuck' ? ramp(t, A.harder - 0.3, A.sank + 0.4, ease.inOut) : shot === 'hookD' ? 0.2 : 1;
        const sink = (k === 0 ? 0.42 : 0.25) * sinkK;
        const amt = shot === 'stuck' ? 0.6 + 0.4 * ramp(t, A.fought - 0.5, A.fought + 0.3) : shot === 'dusk' || shot === 'toll' ? 0.25 * (1 - L.night * 0.6) : 0.8;
        const pose = k === 2 ? reach(t, k) : struggle(t * (0.6 + 0.6 * amt), k, amt);
        ppl.set(IDX.stuck + k, { x: p.x, y: -sink - Math.max(0, depth - 1.1) * 0.3, z: p.z, yaw: 0.6 + k * 1.3, scale: jit[IDX.stuck + k].sc, ...pose, mol: sy + 0.03 });
      }
      if (shot === 'stuck') { const sy = flood.surfY(STUCK_AT.x, STUCK_AT.z); collar.visible = true; collar.position.set(STUCK_AT.x, sy - 0.04, STUCK_AT.z); collar.scale.set(1 + 0.05 * Math.sin(t * 3), 1 + 0.05 * Math.sin(t * 2.2), 0.3); }
    }
    if (shot === 'dusk' || shot === 'toll') {
      // rescuers wading in from the sidewalk with lanterns, hardly moving
      for (let k = 0; k < 3; k++) {
        const z0 = -7.6, z1 = -2.2;
        const prog = ramp(t, startOf('dusk') + k * 0.3, endOf('toll'), ease.out) * (0.55 - k * 0.1);
        const p = V3(-18 + k * 2.2, 0, lerp(z0, z1, prog));
        const sy = flood.surfY(p.x, p.z);
        ppl.set(IDX.resc + k, { x: p.x, y: -0.15, z: p.z, yaw: -Math.PI / 2 + 0.3 * (k - 1), ...walkPose(t * 1.3 + k, 0.35), arms: [1.4, 0.6, 0.2, 0.3, 0.2, 0.1], lean: 0.35, mol: sy + 0.05 });
        const lp = V3(p.x + 0.35, 1.45, p.z + 0.25);
        lanterns[k].position.copy(lp); lanterns[k].intensity = 14 * L.night;
        lanternMesh.setMatrixAt(k, new THREE.Matrix4().makeTranslation(lp.x, lp.y, lp.z));
      }
      lanternMesh.count = L.night > 0.05 ? 3 : 0; lanternMesh.instanceMatrix.needsUpdate = true;
    }
    if (shot === 'paint') {
      // a painter on a bosun's chair, riding down with the paint line
      const y = Math.max(0.6, lerp(TANK.h + 0.5, -0.6, ramp(t, A.painted - 0.15, A.sides - 1.6, ease.inOut)) - 1.0);
      const p = shellPt(THETA_B - 0.55, y, 0.75);
      ppl.set(IDX.paint, { x: p.x, y: p.y - 0.5, z: p.z, yaw: Math.PI / 2 - (THETA_B - 0.55) + Math.PI, sit: true, arms: [2.2 + 0.4 * Math.sin(t * 9), 0.4, 0.4, 0.6, 0.1, 0.1], noHat: false });
    }
    if (shot === 'summer' || shot === 'ret') {
      const fadeS = shot === 'ret' ? ramp(t, startOf('ret') + 0.4, startOf('ret') + 1.6, ease.inOut) : 0;
      for (let i = 0; i < N - IDX.summer; i++) {
        const j = jit[IDX.summer + i];
        const z = i % 3 === 0 ? -7.0 + j.a : i % 3 === 1 ? 6.6 + j.a : -1 + j.a * 4;
        const v = (i % 2 ? 1 : -1) * (0.8 + 0.4 * j.b);
        let x = -70 + j.c * 100 + v * t; x = ((x + 60) % 120 + 120) % 120 - 60;
        const kid = i % 7 === 3;
        ppl.set(IDX.summer + i, { x, y: 0, z, yaw: v > 0 ? 0 : Math.PI, scale: kid ? 0.62 : j.sc, ...(kid ? runPose(t * 9 + i, 0.6) : walkPose(t * 4.6 + i, 0.9)), fade: fadeS });
      }
    }
  }

  // ---------------------------------------------------------------- desk, pour
  function updateDesk(t, shot) {
    scene.background = roomBG; scene.environment = deskEnv;
    curLook = LOOK.winter;
    desk.set({
      gavel: shot === 'court' ? clamp01((t - (A.guilty - 0.75)) / 1.1) : 1.2,
      sign: shot === 'sign' ? ramp(t, A.sign - 0.35, A.sign + 0.55, ease.linear) : 0,
      stamp: shot === 'sign' ? (t < A.plans - 0.3 ? 0 : (t - (A.plans - 0.3)) / 0.35) : 0,
      rise: shot === 'sign' ? ramp(t, A.before - 0.2, A.built + 0.2, ease.inOut) : 0,
    }, t);
  }
  function updatePour(t) {
    scene.background = roomBG; scene.environment = deskEnv; curLook = LOOK.winter;
    pour.set(t);
  }

  // ---------------------------------------------------------------- overlays
  function overlays(t, name) {
    const topOn = Math.max(
      fadeWin(t, A.y1919 - 0.15, A.wave1 - 0.45), fadeWin(t, A.taller - 0.2, A.rolled - 0.05), fadeWin(t, A.faster - 0.15, A.so1 - 0.15),
      fadeWin(t, A.tall - 0.1, A.held - 0.4), fadeWin(t, A.million - 0.1, A.thick1 - 0.2), fadeWin(t, A.alcohol - 0.5, A.leak - 0.15),
      fadeWin(t, A.leaked - 0.15, A.company1 - 0.15), fadeWin(t, A.painted - 0.1, A.nobody - 0.25), fadeWin(t, A.nobody, A.burst - 0.15),
      fadeWin(t, A.january - 0.2, A.rivets - 0.35), fadeWin(t, A.glue - 0.1, A.twentyone - 0.3), fadeWin(t, A.twentyone - 0.1, A.law - 0.15),
      fadeWin(t, A.court - 0.1, A.engineers - 0.3), fadeWin(t, A.engineers - 0.15, A.end - 0.15), fadeWin(t, A.decades - 0.2, A.asif - 0.2));
    ov.place(el.scrim, 0, 0, { anchor: 'tl', opacity: 0.85 * topOn });
    place(el.year, 540, 380, fadeWin(t, A.y1919 - 0.15, A.wave1 - 0.45), popScale(t, A.y1919 - 0.15));
    place(el.yearLab, 540, 490, fadeWin(t, A.y1919 + 0.1, A.wave1 - 0.45));
    place(el.wave, 540, 380, fadeWin(t, A.taller - 0.2, A.rolled - 0.05), popScale(t, A.taller - 0.2));
    place(el.waveLab, 540, 470, fadeWin(t, A.taller, A.rolled - 0.05));
    place(el.mph, 540, 390, fadeWin(t, A.faster - 0.15, A.so1 - 0.15), popScale(t, A.faster - 0.15));
    place(el.mphLab, 540, 500, fadeWin(t, A.faster + 0.1, A.so1 - 0.15));
    place(el.tall, 540, 380, fadeWin(t, A.tall - 0.1, A.held - 0.4), popScale(t, A.tall - 0.1));
    place(el.tallLab, 540, 470, fadeWin(t, A.storey - 0.1, A.held - 0.4));
    // the five storeys measured up the tank
    const stOn = name === 'tankUp' ? fadeWin(t, A.storey - 0.05, A.held - 0.4, 0.2) : 0;
    for (let k = 0; k <= 5; k++) {
      if (stOn <= 0) { setLine(lines.storeys[k], [{ x: 0, y: 0 }], 0); if (k) storeyLab[k - 1].style.opacity = 0; continue; }
      const y = TANK.h * k / 5;
      const appear = ramp(t, A.storey - 0.05 + k * 0.09, A.storey + 0.1 + k * 0.09);
      const a = toScreen(shellPt(THETA_B + 0.62, y, 0.3), camera), b = toScreen(shellPt(THETA_B - 0.5, y, 0.3), camera);
      setLine(lines.storeys[k], [a, { x: lerp(a.x, b.x, appear), y: lerp(a.y, b.y, appear) }], stOn * 0.9);
      if (k) { const m = toScreen(shellPt(THETA_B + 0.66, y - TANK.h / 10, 0.3), camera); place(storeyLab[k - 1], m.x - 30, m.y, stOn * appear); }
    }
    place(el.gal, 540, 380, fadeWin(t, A.million - 0.1, A.thick1 - 0.2), popScale(t, A.million - 0.1));
    place(el.galLab, 540, 470, fadeWin(t, A.gallons - 0.1, A.thick1 - 0.2));
    place(el.alc, 540, 380, fadeWin(t, A.alcohol - 0.5, A.leak - 0.15), popScale(t, A.alcohol - 0.5));
    place(el.alcLab, 540, 470, fadeWin(t, A.alcohol - 0.3, A.leak - 0.15));
    place(el.leak, 540, 380, fadeWin(t, A.leaked - 0.15, A.company1 - 0.15), popScale(t, A.leaked - 0.15));
    place(el.leakLab, 540, 470, fadeWin(t, A.firstday - 0.1, A.company1 - 0.15));
    place(el.painted, 540, 380, fadeWin(t, A.painted - 0.1, A.nobody - 0.25), popScale(t, A.painted - 0.1));
    el.painted.style.color = '#C9875A';
    place(el.hidden, 540, 380, fadeWin(t, A.nobody, A.burst - 0.15), popScale(t, A.nobody));
    place(el.date, 540, 380, fadeWin(t, A.january - 0.2, A.rivets - 0.35), popScale(t, A.january - 0.2));
    place(el.dateLab, 540, 470, fadeWin(t, A.afternoon - 0.1, A.rivets - 0.35));
    place(el.elLab, 540, 1700 - 40, name === 'el' ? fadeWin(t, A.elevated - 0.2, endOf('el')) : 0);
    place(el.fireLab, 540, 1700 - 40, name === 'fire' ? fadeWin(t, A.station - 0.25, endOf('fire')) : 0);
    place(el.thick, 540, 380, fadeWin(t, A.glue - 0.1, A.twentyone - 0.3), popScale(t, A.glue - 0.1));
    place(el.thickLab, 540, 470, fadeWin(t, A.glue + 0.1, A.twentyone - 0.3));
    place(el.dead, 540, 390, fadeWin(t, A.twentyone - 0.1, A.law - 0.15), popScale(t, A.twentyone - 0.1));
    place(el.deadLab, 540, 500, fadeWin(t, A.died - 0.2, A.law - 0.15));
    place(el.yr25, 540, 360, fadeWin(t, A.court - 0.1, A.engineers - 0.3), popScale(t, A.court - 0.1));
    place(el.resp, 540, 460, fadeWin(t, A.guilty - 0.1, A.engineers - 0.3), popScale(t, A.guilty - 0.1));
    place(el.eng, 540, 380, fadeWin(t, A.engineers - 0.15, A.end - 0.15), popScale(t, A.engineers - 0.15));
    place(el.engLab, 540, 470, fadeWin(t, A.sign, A.end - 0.15));
    place(el.later, 540, 380, fadeWin(t, A.decades - 0.2, A.asif - 0.2), popScale(t, A.decades - 0.2));
    place(el.laterLab, 540, 470, fadeWin(t, A.summer - 0.4, A.asif - 0.2));
    // the flood shots are a reconstruction
    const rOn = ['hookB', 'hookC', 'smash', 'el', 'fire'].includes(name) ? 0.7 : 0;
    ov.place(el.recon, 1040, 1700, { anchor: 'r', opacity: rOn });
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push(m.type + ': ' + (p.diagnostics.fragmentShader.log || p.diagnostics.vertexShader.log || p.diagnostics.programLog).slice(0, 400)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; },
    sim: (s, x, z) => { flood.set(s); return flood.probe(x, z); },
    hits: () => Object.fromEntries(Object.entries(sim.hits).map(([k, v]) => [k, [v.hit, v.gone]])),
    front: (s) => frontX(s),
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.024, vignette: 0.32, exposure: 1.0, bloom: 0.16, bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      const sh = shotAt(t)[0];
      if (['hookA', 'hookB', 'hookC', 'rivets', 'smash', 'el', 'fire'].includes(sh) && t > 2.4) return Math.max(1, Number(Q.get('blur') ?? 3));
      if (sh === 'ret' && t > D - 1.2) return Math.max(1, Number(Q.get('blur') ?? 3));
      return 1;
    },
    look(t) { const sh = shotAt(t)[0]; return { exposure: setOf(sh) === 'world' ? lookFor(sh, t).exposure : 1.0 }; },
  };
}

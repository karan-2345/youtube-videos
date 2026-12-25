// scenes/3d/Nostril.js -- "One of your nostrils is blocked right now, and your brain is doing it on purpose": the nasal cycle.
//   lib/human.js   the young man: a realistic textured face with muscles, wet eyes, hair, T-shirt, a pointing hand
//   lib/xray.js    the same head as clear glass, with brain and nerves      lib/nose.js   the inside of the nose, whole and cut
//   lib/vein.js    a vein whose muscle rings let go                         lib/cilia.js  the carpet of tiny hairs
//   lib/air.js     visible air                                              lib/props.js  rose, 700 balloons, bed
// The loop: 'last' runs face, air and camera on the clock u = t - D, 'face' on u = t: one take through frame 0.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { makeEnv, lamp } from './lib/env.js';
import { loadHuman, loadBody, Human, hairLights, makeShirt, makeArms, makeHand } from './lib/human.js';
import { Air } from './lib/air.js';
import { buildNose, NU } from './lib/nose.js';
import { NOISE } from './lib/common.js';

// a non-finite or absurd pixel (a rare shading singularity) never becomes a black dot in a bloom halo
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), COL = (c) => new THREE.Color(c);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, Q = new URLSearchParams(location.search);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const SS = Number(Q.get('ss') || 1.5), camera = new THREE.PerspectiveCamera(30, W / HH, 1, 600);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  for (const c of CUTS) if (!Number.isFinite(c[1])) throw new Error('shot without a time: ' + c[0]);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1] - 1e-6) s = c; return s[0]; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1], endOf = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const lin = (t, a, b) => clamp01((t - a) / (b - a)), soft = (u) => u * u * (3 - 2 * u), sm = (t, a, b) => soft(lin(t, a, b)), bell = (t, a, b, c, d) => sm(t, a, b) * (1 - sm(t, c, d));
  const fadeWin = (t, a, b, f = 0.2) => Math.max(0, Math.min(ramp(t, a, a + f, ease.out), 1 - ramp(t, b - f, b, ease.inOut)));
  const C = (px, py, pz, tx, ty, tz, fov = 30, o = {}) => ({ pos: V3(px, py, pz), tgt: V3(tx, ty, tz), fov, ...o });
  /** one smooth curve through [time, px, py, pz, tx, ty, tz, fov]: never stops at a key (cubic Hermite, uneven times) */
  const hermite = (t, K, n) => { let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const a = K[i - 1], b = K[i], h = b[0] - a[0], u = clamp01((t - a[0]) / h), m = (k, c) => { const p = K[Math.max(0, k - 1)], q = K[Math.min(K.length - 1, k + 1)]; return (q[c] - p[c]) / (q[0] - p[0]); };
    const u2 = u * u, u3 = u2 * u, v = []; for (let c = 1; c <= n; c++) v.push((2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * m(i - 1, c) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * m(i, c)); return v; };
  const spline = (t, K, o) => C(...hermite(t, K, 7), o);

  // ================================================================== light and backgrounds
  const ENV = {}, envOf = (k) => (ENV[k] ||= makeEnv(renderer, { red: { top: '#8d6866', mid: '#5a1c1e', low: '#2a0608', boxes: [[[0.75, 0.6, 0.75], 0.55, '#fff7f0', 3.0], [[-1, 0.25, 0.35], 0.38, '#ffe9e4', 1.7], [[0, 1, -0.4], 0.5, '#ffffff', 1.4]] },
    studio: { top: '#d9d3d1', mid: '#8f8482', low: '#3a2526', boxes: [[[0.75, 0.6, 0.75], 0.55, '#ffffff', 2.8], [[-1, 0.25, 0.35], 0.40, '#ffffff', 1.8], [[0, 1, -0.4], 0.5, '#ffffff', 1.4]] },
    white: { top: '#f4efed', mid: '#d5c8c5', low: '#a89896', boxes: [[[0.75, 0.6, 0.75], 0.55, '#ffffff', 2.4], [[-1, 0.3, 0.4], 0.45, '#ffffff', 1.6]] },
    night: { top: '#4a4648', mid: '#2a2224', low: '#1a0a0b', boxes: [[[-0.8, 0.7, 0.6], 0.42, '#f1f0f2', 2.6], [[0.9, 0.1, 0.4], 0.30, '#ff9a84', 0.5]] },
    wet: { top: '#5a3a3a', mid: '#2a1210', low: '#140405', boxes: [[[0.6, 0.7, 0.9], 0.4, '#fff4ee', 3.2], [[-1, 0.3, 0.6], 0.3, '#ffe9e4', 1.6]] } }[k]));
  /** a seamless studio paper: a glow behind the subject, darker to the edges */
  function backdrop() { const U = { uA: { value: COL('#c4141f') }, uB: { value: COL('#5a0610') }, uC: { value: new THREE.Vector2(0.5, 0.55) }, uR: { value: 0.75 } }; const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, depthTest: true, vertexShader: 'varying vec2 vU; void main(){ vU = position.xy * .5 + .5; gl_Position = vec4(position.xy, .99999, 1.); }', fragmentShader: 'uniform vec3 uA, uB; uniform vec2 uC; uniform float uR; varying vec2 vU; void main(){ vec2 d = (vU - uC) * vec2(.5625, 1.); float r = length(d) / uR; gl_FragColor = vec4(mix(uA, uB, smoothstep(0., 1., r)), 1.); }' })); m.frustumCulled = false; m.renderOrder = -50; m.userData.U = U; return m; }
  const S = {}, own = () => new THREE.Scene();
  let H = null, BODY = null; const human = async () => (H ||= new Human(await loadHuman(), {}));

  // ================================================================== air round the nose (cm, head space)
  const crv = (P) => new THREE.CatmullRomCurve3(P, false, 'centripetal');
  const cache = new Map(), curveAir = (key, mk) => (i, s, r) => { const k = key + i; let c = cache.get(k); if (!c) cache.set(k, (c = mk(r))); return c.getPointAt(s); };
  const inAir = (sd, key) => curveAir(key, (r) => { const a = (r[0] - 0.5) * 2, w = r[1], q = r[2] - 0.5; return crv([V3(sd * (4 + 7 * w) + a * 7, 66 + 9 * q + 3 * a, 38 + 8 * w), V3(sd * (2.6 + 3.2 * w) + a * 3.6, 69.5 + 5 * q + 1.4 * a, 28 + 2 * w), V3(sd * 1.5 + a * 1.2, 73.4 + 1.4 * q, 20.5), V3(sd * 1.05 + a * 0.26, 76.1 + 0.1 * q, 16.5 + 0.35 * q), V3(sd * 0.98 + a * 0.16, 77.6, 15.6 + 0.2 * q), V3(sd * 0.9, 79.0, 14.7)]); });
  const offAir = (sd, key) => curveAir(key, (r) => { const a = (r[0] - 0.5) * 2, w = r[1], q = r[2] - 0.5; return crv([V3(sd * (4 + 7 * w) + a * 6, 65 + 8 * q, 38 + 6 * w), V3(sd * (3 + 2 * w) + a * 3, 69.5 + 4 * q, 28), V3(sd * 1.5 + a * 0.6, 73.9 + 1.0 * q, 20.4), V3(sd * 1.04 + a * 0.16, 76.35, 16.75), V3(sd * (1.9 + 0.7 * w), 75.5 + 0.5 * a, 18.3 + 0.6 * w), V3(sd * (4.6 + 3.4 * w), 73.6 + 4.2 * a, 21.5 + 4 * w)]); });

  /** scent off a rose: thin wisps that leave the petals all over the flower and come together only inside the nostril (lazy: they wander and curl) */
  const scent = (sd, lazy, key) => curveAir(key, (r) => { const a = r[0] * 6.2832, w = Math.sqrt(r[1]) * 2.3, b = r[2] * 6.2832, e = 0.10 + 0.26 * Math.sqrt(r[3]), k = lazy ? 0.42 : 0.07, x0 = sd * 0.3 + w * Math.cos(a), z0 = 21.9 + w * 0.75 * Math.sin(a), y0 = 75.0 + 0.35 * r[3]; const P = [];
    for (let i = 0; i <= 22; i++) { const u = i / 22, v = Math.min(1, u / 0.84), g = v * v * (3 - 2 * v), h = Math.sin(Math.PI * Math.min(1, v * 1.02)), up = Math.max(0, u - 0.84) / 0.16; P.push(V3(lerp(x0, sd * 1.0 + e * Math.cos(b), g) + k * h * Math.sin(v * 8 + b), lerp(y0, 76.35, Math.pow(v, 1.5)) + (lazy ? 0.25 : 0.05) * h * Math.sin(v * 7 + a) + 1.7 * up, lerp(z0, 16.2 + 1.3 * e * Math.sin(b), g) - 0.7 * up + k * 0.6 * h * Math.cos(v * 8 + b))); }
    return crv(P); });

  // ================================================================== the sets, built when a shot first needs them
  const build = {
    async man() {
      const scene = own(), h = await human(); BODY ||= await loadBody(); const bd = backdrop(); scene.add(bd);
      const key = lamp('#fff3ea', 4.6, [38, 118, 62], 26, 2048, 320), rim = lamp('#ffece6', 2.2, [-60, 100, -40], 26, 1024, 320), rim2 = lamp('#ffe4e0', 1.2, [66, 92, -30], 26, 1024, 320), fill = new THREE.DirectionalLight('#ffe9e3', 0.9); fill.position.set(-50, 70, 60); fill.target.position.set(0, 78, 5); for (const l of [key, rim, rim2]) l.target.position.set(0, 77, 5); for (const l of [key, rim, rim2, fill]) scene.add(l, l.target);
      const shirt = makeShirt(BODY), handL = makeHand(BODY, h.U, {}), handR = makeHand(BODY, h.U, { mirror: true }); scene.add(handL, handR);
      const air = { inL: new Air(inAir(1, 'il'), { n: 64, seed: 11, width: 0.16, speck: 0.10, specks: 200 }), inR: new Air(inAir(-1, 'ir'), { n: 64, seed: 12, width: 0.16, speck: 0.10, specks: 200 }), offL: new Air(offAir(1, 'ol'), { n: 46, seed: 13, width: 0.16, speck: 0.10, specks: 130 }), offR: new Air(offAir(-1, 'or'), { n: 46, seed: 14, width: 0.16, speck: 0.10, specks: 130 }) }; for (const a of Object.values(air)) scene.add(a.group);
      // the swollen fold that fills a blocked nostril
      const plugM = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.42, clearcoat: 0.8, clearcoatRoughness: 0.22, emissive: '#3a0306', emissiveIntensity: 0.6 }), plug = {}; plugM.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE} varying vec3 vP;`).replace('#include <map_fragment>', '{ float n = vnoise3(vP * 4.), v1 = smoothstep(.07, .0, abs(vnoise3(vP * 3.2 + 4.) - .5)), v2 = smoothstep(.05, .0, abs(vnoise3(vP * 6.5) - .5)); vec3 c = mix(vec3(.62, .10, .11), vec3(.80, .22, .21), n); c = mix(c, vec3(.34, .012, .03), max(v1 * .75, v2 * .45)); diffuseColor.rgb = c; }'); };
      const pg = new THREE.SphereGeometry(1, 64, 48), pq = pg.attributes.position; for (let i = 0; i < pq.count; i++) { const v = V3().fromBufferAttribute(pq, i); v.multiplyScalar(1 + 0.10 * Math.sin(v.x * 3.1 + 1) * Math.sin(v.z * 3.7) + 0.05 * Math.sin(v.x * 7 + v.z * 5) * Math.sin(v.y * 6) - 0.10 * Math.exp(-((v.x - 0.15 * Math.sin(v.z * 3)) ** 2) * 30)); pq.setXYZ(i, v.x, v.y, v.z); } pg.computeVertexNormals();
      for (const [k, sd] of [['L', 1], ['R', -1]]) { const m = new THREE.Mesh(pg, plugM); m.userData.at = V3(sd * 0.99, 77.42, 15.55); m.rotation.z = -0.25 * sd; h.head.add(m); plug[k] = m; }
      return { scene, bd, key, rim, rim2, fill, shirt, handL, handR, air, plug, rose: null };
    },
    async xray() {
      const scene = own(), h = await human(), { buildXray } = await import('./lib/xray.js'); h.pose({}); const x = await buildXray(h), bd = backdrop(); bd.userData.U.uA.value.set('#5c0812'); bd.userData.U.uB.value.set('#1c0206'); scene.add(bd, x.group);
      const key = lamp('#fff4ee', 3.2, [40, 130, 50], 24, 2048, 320); key.target.position.set(0, 82, 5); const fill = new THREE.DirectionalLight('#ffd8d2', 1.0); fill.position.set(-40, 60, 60); scene.add(key, key.target, fill); scene.environment = envOf('red'); scene.environmentIntensity = 0.55; return { scene, x, bd };
    },
    async nose() {
      const scene = own(), N = await buildNose(); scene.add(N.group); scene.background = COL('#140304'); scene.environment = envOf('wet'); scene.environmentIntensity = 0.6;
      const key = lamp('#fff3ec', 3.2, [4, 9, 12], 7, 2048, 40); key.target.position.set(0, 2, -1); key.shadow.bias = -0.0008; key.shadow.normalBias = 0.02; const head = new THREE.PointLight('#fff0ea', 0, 12, 1.6), back = new THREE.PointLight('#ff8a78', 0, 9, 1.4); scene.add(key, key.target, head, back);
      // air through each side: past the folds, front to back; and the same squeezed by a swollen fold
      const thru = (sd, key2) => curveAir(key2, (r) => { const y = 0.35 + 3.3 * Math.pow(r[0], 0.9), x = sd * (0.32 + 0.30 * r[1] + (y < 0.6 ? 0.35 * r[2] : 0)), j = (r[2] - 0.5) * 0.25; return crv([V3(sd * 0.85 + j, 0.4 + 0.6 * r[0], 4.6), V3(sd * 0.80 + j * 0.6, 0.7 + 0.9 * r[0], 2.4), V3(x, y * 0.75 + 0.3, 0.6), V3(x, y, -1.2), V3(x, y * 0.95, -3), V3(sd * 0.55, y * 0.7 + 0.4, -5.6)]); });
      const air = { L: new Air(thru(1, 'tl'), { n: 70, seed: 21, width: 0.022, speck: 0.018, specks: 420, gusts: 1.8 }), R: new Air(thru(-1, 'tr'), { n: 70, seed: 22, width: 0.022, speck: 0.018, specks: 420, gusts: 1.8 }) }; for (const a of Object.values(air)) scene.add(a.group);
      // dust the wet lining catches, and droplets it gives to the air
      const dg = new THREE.SphereGeometry(1, 14, 10), dq = dg.attributes.position; for (let i = 0; i < dq.count; i++) { const v = V3().fromBufferAttribute(dq, i); v.multiplyScalar(1 + 0.35 * Math.sin(v.x * 6 + 1) * Math.sin(v.y * 5) * Math.sin(v.z * 7)); dq.setXYZ(i, v.x, v.y, v.z); } dg.computeVertexNormals(); const dust = new THREE.InstancedMesh(dg, new THREE.MeshPhysicalMaterial({ color: '#cfc6c2', roughness: 0.95 }), 90); dust.frustumCulled = false; scene.add(dust);
      const drops = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 18, 14), new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.03, metalness: 0, transparent: true, opacity: 0.42, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 2.2 }), 160); drops.frustumCulled = false; drops.renderOrder = 7; scene.add(drops);
      return { scene, N, key, head, back, air, dust, drops };
    },
    async vein() { const scene = own(), bd = backdrop(), v = (await import('./lib/vein.js')).buildVein(); bd.userData.U.uA.value.set('#a80f1b'); bd.userData.U.uB.value.set('#3c050c'); scene.add(bd, v.group); const key = lamp('#fff4ee', 3.4, [10, 16, 14], 11, 2048, 60); scene.add(key, key.target); scene.environment = envOf('red'); scene.environmentIntensity = 0.7; return { scene, v }; },
    async cilia() { const scene = own(), bd = backdrop(), v = (await import('./lib/cilia.js')).buildCilia(); bd.userData.U.uA.value.set('#8d0d18'); bd.userData.U.uB.value.set('#2a0308'); bd.userData.U.uC.value.set(0.5, 0.85); scene.add(bd, v.group); scene.fog = new THREE.Fog('#4a050d', 34, 72); const key = lamp('#fff4ee', 3.0, [16, 24, 26], 30, 2048, 110); scene.add(key, key.target); scene.environment = envOf('red'); scene.environmentIntensity = 0.5; return { scene, v, bd, key }; },
    async party() { const m = await set('man'), P = await import('./lib/props.js'), b = await P.buildBalloons(), a = startOf('party'); b.kept = b.clearLens((u) => cameraFor('party', u / 1.12 + a - 0.90), (endOf('party') - a + 0.90) * 1.12); m.scene.add(b.group); return { ...m, b }; },
    async rose() { const m = await set('man'), P = await import('./lib/props.js'); m.rose = P.buildRose(); m.scene.add(m.rose);
      m.scent = { R: new Air(scent(-1, false, 'sr'), { n: 34, seed: 31, width: 0.15, speck: 0.055, specks: 60, gusts: 1.5 }), L: new Air(scent(1, true, 'sl'), { n: 34, seed: 32, width: 0.15, speck: 0.055, specks: 60, gusts: 1.3 }) };
      for (const x of [m.scent.R, m.scent.L]) { x.U.uThin.value = 0.7; m.rose.parent.add(x.group); } return m; },
    async bed() { const scene = own(), P = await import('./lib/props.js'), b = P.buildBed(); scene.add(b.group); BODY ||= await loadBody(); await human(); const key = lamp('#f4f2f4', 2.5, [-120, 130, 82], 80, 2048, 420), fill = new THREE.DirectionalLight('#ffb3a6', 0.30), rim = lamp('#fff2ee', 0.55, [90, 130, 70], 80, 1024, 420); key.target.position.set(0, 70, 0); fill.position.set(70, 20, 50); scene.add(key, key.target, fill, rim, rim.target); const bd = backdrop(); bd.material.uniforms.uA.value.set('#7a141c'); bd.material.uniforms.uB.value.set('#1f0508'); scene.add(bd); scene.environment = envOf('night'); scene.environmentIntensity = 0.55; const m = await set('man'); return { scene, b, key, fill, rim, m }; },
  };
  const set = async (n) => (S[n] ||= await build[n]());
  const NEED = { face: 'man', press1: 'man', press2: 'man', harder: 'man', dive: 'man', ages: 'man', last: 'man', brain: 'xray', signal: 'xray', tunnel: 'nose', veins: 'nose', swellup: 'nose', swapit: 'nose', work: 'nose', drying: 'nose', resting: 'nose', over: 'nose', flood: 'vein', cilia: 'cilia', soak: 'cilia', party: 'party', scent: 'rose', scent2: 'rose', bedtime: 'bed', lownose: 'bed' };

  // ================================================================== how the man acts
  const blink = (t, T) => { let b = 0; for (const q of T) { const u = t - q; b = Math.max(b, u < 0 ? 0 : u < 0.09 ? soft(u / 0.09) : u < 0.26 ? 1 - soft((u - 0.09) / 0.17) : 0); } return b; };
  const both = (k, a) => ({ [k + 'Left']: a, [k + 'Right']: a }), sum = (...L) => { const o = {}; for (const l of L) for (const k in l) o[k] = (o[k] || 0) + l[k]; return o; };
  const UB = [-3.9, -1.95, 0.62];                                          // blinks of the take through frame 0 (u clock)
  const shift = (u) => sm(u, A.changing - D + 0.05, A.shifts - D + 0.35);  // 'changing shifts': the block moves from his right to his left
  function manAt(s, t) {
    const u = s === 'last' ? t - D : t, br = Math.sin(u * 2 * Math.PI / 3.2);
    const P = { w: {}, yaw: 0, pitch: 0, roll: 0, gx: 0, gy: 0, press: null, gl: 0, gr: 0, il: 0, ir: 0, ol: 0, or: 0, phase: u * 1.15, hand: null, plugL: 0, plugR: 0, pupil: 0.36 };
    const inhale = (a) => sum({ flareL: 0.8 * a, flareR: 0.8 * a }, both('browInnerUp', 0));
    if (s === 'face' || s === 'last') {
      const k = shift(u), sn = bell(u, 0.0, 0.5, 1.6, 2.6) + bell(u, -4.4, -3.8, -3.0, -2.4); delete P.w.browInnerUp;
      P.w = sum(both('eyeBlink', blink(u, UB)), { flareR: 0.75 * sn * k, flareL: 0.6 * sn * (1 - k), noseSneerLeft: 0.22 * sn * k, noseSneerRight: 0.20 * sn * (1 - k), browInnerUp: 0.25 * bell(u, -4.6, -4, -2.4, -1.8) }, both('browDown', 0.28 * bell(u, 0.6, 1.2, 2.4, 3)), both('mouthSmile', 0.28 * bell(u, -3.4, -2.8, -0.9, -0.1)));
      P.yaw = 0.05 * Math.sin(u * 0.9 + 0.3); P.pitch = -0.02 + 0.02 * Math.sin(u * 0.7) - 0.10 * sm(u, 0.4, 2.2); P.roll = 0.03 * Math.sin(u * 0.6 + 1); P.gx = -P.yaw * 0.9; P.gy = 0.02 - 0.14 * sm(u, 0.9, 2.0) - P.pitch * 0.4;
      P.gl = k * (0.85 + 0.2 * br); P.gr = (1 - k) * (0.85 + 0.2 * br); P.plugL = k; P.plugR = 1 - k; P.ir = k; P.or = 0.8 * (1 - k); P.il = 1 - k; P.ol = 0.8 * k;
    } else if (s === 'press1' || s === 'press2') {
      const L = s === 'press1', a = L ? A.press1 : A.then1, hit = L ? A.shut : A.other1 + 0.15, sd = L ? 1 : -1, k = sm(t, hit - 0.42, hit + 0.02), b0 = L ? A.breathe1 : A.because1 - 0.15, sn = L ? bell(t, b0, b0 + 0.35, 7.6, 8) : bell(t, b0, b0 + 0.4, 10.4, 10.8);
      P.press = [sd, k]; P.hand = { sd, k, from: 1 - sm(t, a - 0.5, hit) };
      P.w = sum(both('eyeBlink', blink(t, L ? [5.32] : [7.62, 9.55])), L ? { flareR: 0.9 * sn } : { flareL: 0.5 * sn, noseSneerLeft: 0.75 * sn, browDownLeft: 0.8 * sn, browDownRight: 0.65 * sn, mouthPressLeft: 0.5 * sn, mouthPressRight: 0.5 * sn, mouthFrownLeft: 0.25 * sn }, both('eyeSquint', L ? 0 : 0.45 * sn), both('mouthPress', 0.15));
      P.yaw = sd * 0.05 - (L ? 0.02 : -0.03) * sn; P.pitch = -0.07 * sn; P.gx = (L ? 0.10 : -0.08) * k; P.gy = -0.05 + 0.03 * Math.sin(t * 1.3); P.gl = 0.75; P.plugL = L ? 1 - k : 1; if (L) { P.ir = sn; } else { P.ol = 1.1 * sn; P.il = 0.22 * sn; } P.phase = t * (L ? 1.5 : 0.7);
    } else if (s === 'harder' || s === 'dive') {
      const sn = bell(t, A.oneside - 0.4, A.oneside + 0.2, 13.4, 13.9); P.w = sum(both('eyeBlink', blink(t, [10.9])), { flareR: 1.0 * sn, flareL: 0.35 * sn, noseSneerLeft: 0.5 * sn }, both('mouthPress', 0.2)); P.pitch = -0.10 - 0.02 * sn; P.gl = 0.95 + 0.12 * Math.sin(t * 5); P.plugL = 1; P.ir = 1; P.ol = 0.9; P.phase = t * 1.5; P.gy = -0.1;
    } else if (s === 'ages') {
      const a = startOf('ages'), T = [a + 0.15, a + 0.62, a + 1.02, a + 1.48, a + 1.72, a + 2.02], b = 1 - sm(t, T[0], T[0] + 0.55), c = sm(t, T[0], T[0] + 0.55) * (1 - sm(t, T[2] - 0.12, T[2] + 0.36)), o = sm(t, T[3] - 0.05, T[3] + 0.5); P.w = { age_baby: b, age_child: c, age_old: o }; P.w = sum(P.w, both('eyeBlink', blink(t, [a + 0.42, a + 1.30])), both('mouthSmile', 0.35 * b + 0.45 * c)); const f = Math.sin((t - a) * 2 * Math.PI / 1.02); P.gl = 0.95 * soft(clamp01(0.5 + 1.2 * f)); P.gr = 0.95 * soft(clamp01(0.5 - 1.2 * f)); P.yaw = lerp(-0.12, 0.12, lin(t, a, a + 2.2)); P.gx = -P.yaw; P.noShirt = true;
    } else if (s === 'party') {
      const a = startOf('party'), p = bell(t, a - 0.2, a + 0.05, a + 0.9, a + 1.3); P.w = sum(both('eyeBlink', blink(t, [37.6, 39.3, 40.75])), { mouthPucker: 0.65 * p, cheekPuff: 0.35 * p, browInnerUp: 0.55 * sm(t, a + 1.0, a + 1.9) }, both('eyeWide', 0.45 * bell(t, a + 1.0, a + 1.6, 40.9, 41.5)), both('browOuterUp', 0.4 * sm(t, a + 1.0, a + 1.9))); P.gy = 0.26 * bell(t, a + 0.5, a + 1.1, 38.6, 39.2) - 0.18 * sm(t, 39.2, 40) ; P.gx = 0.25 * Math.sin((t - a) * 2.1) * sm(t, a + 0.8, a + 1.6); P.yaw = P.gx * 0.5; P.pitch = -P.gy * 0.35;
    } else if (s === 'scent' || s === 'scent2') {
      const F = s === 'scent', sn = F ? bell(t, A.smells - 0.3, A.smells + 0.2, 57.4, 57.9) : bell(t, 57.0, 57.4, 59.2, 59.5); P.w = sum(both('eyeBlink', F ? Math.max(blink(t, [54.05]), 0.55 * bell(t, A.smells, A.smells + 0.4, 56.0, 56.35)) : 0.9 * sm(t, 57.1, 57.5)), { flareR: 0.9 * sn, flareL: 0.5 * sn, browInnerUp: 0.35 * sn }, both('mouthSmile', 0.42 * sn), both('browOuterUp', 0.25 * sn)); P.pitch = 0.05 - 0.06 * sn; P.yaw = F ? 0.10 : -0.12; P.gy = -0.35 * (1 - sm(t, 55.8, 56.2)) - 0.05; P.gx = -P.yaw * 0.5; P.gl = 0.7; P.roseAir = 1;
    } else if (s === 'bedtime' || s === 'lownose') {
      const r = sm(t, A.roll - 0.10, A.over2 + 0.42); P.rollover = r; const B = s === 'bedtime'; P.w = sum(both('eyeBlink', B ? Math.max(0.28 + 0.12 * Math.sin(t * 2), blink(t, [59.5, 60.4])) * (1 - r) + r * 0.9 : 0.93 + 0.05 * sm(t, 64, 65)), { noseSneerLeft: 0.5 * bell(t, 59.4, 59.8, 60.5, 60.9), noseSneerRight: 0.5 * bell(t, 59.4, 59.8, 60.5, 60.9), browInnerUp: 0.5 * (1 - r) }, both('browDown', 0.45 * bell(t, 59.2, 59.7, 61.0, 61.5)), both('mouthFrown', 0.35 * (1 - r)), both('mouthSmile', 0.3 * sm(t, 64.6, 65.6)));
      P.gx = B ? 0.35 * Math.sin((t - 58.9) * 1.7) * (1 - r) : 0; P.gy = 0.12; const f = sm(t, A.nostril, A.blocks + 0.15); P.gl = B ? 0.7 : 0.25 + 0.95 * f; P.gr = B ? 0.7 * (1 - r) : 0.45 * (1 - f); P.plugL = B ? 0 : f; P.plugR = B ? 0 : 0.6 * (1 - f); P.low = f; P.yaw = 0.05 * Math.sin(t * 2.4) * (1 - r);
    }
    return P;
  }
  function applyMan(m, P, t) {
    const w = { ...P.w }; for (const k in w) w[k] = Math.max(0, w[k]); H.pose({ w, yaw: P.yaw, pitch: P.pitch, roll: P.roll, gx: P.gx, gy: P.gy, press: P.press, pupil: P.pupil }); H.head.updateMatrix(); const HM = H.head.matrix, hp = (v) => v.applyMatrix4(HM), hd = (v) => v.transformDirection(HM); H.U.uGlowL.value = P.gl; H.U.uGlowR.value = P.gr;
    for (const [k, v] of [['L', P.plugL], ['R', P.plugR]]) { const q = m.plug[k], a = q.userData.at; q.visible = v > 0.02; q.position.copy(a); q.position.y += 0.55 * (1 - v); q.scale.set(0.43 * v + 0.01, 0.50 * v + 0.01, 0.62 * v + 0.01); }
    for (const [k, sd] of [['handL', 1], ['handR', -1]]) { const h = m[k], on = P.hand && P.hand.sd === sd; h.visible = !!on; if (on) { const f = P.hand.from, k2 = P.hand.k; h.bend(k2); h.aim(hp(V3(sd * (2.12 - 0.86 * k2 + 13 * f * f + 2.0 * f), 77.0 - 24 * f, 15.1 + 7 * f)), hd(V3(-sd, -0.45, -0.45)), hd(V3(-sd * 0.8, 1, -0.2))); } }
    const ar = m.air; ar.inL.set(P.phase, P.il); ar.inR.set(P.phase + 0.3, P.ir); ar.offL.set(P.phase * 0.8, P.ol); ar.offR.set(P.phase * 0.8 + 0.2, P.or); H.head.updateMatrix(); for (const x of Object.values(ar)) { x.U.uNr.value = 7; x.U.uTo.value = x === ar.inL || x === ar.inR ? 0.93 : 1; x.U.uH.value.copy(H.head.matrix); } void t;
  }
  const shirtTone = (o, k) => o.traverse((x) => { if (x.isMesh) x.material.color.copy(x.userData.c0 ||= x.material.color.clone()).multiplyScalar(k); });
  const MOOD = {
    red: { a: '#c1121e', b: '#4c040c', env: 'studio', ei: 0.30, key: 1.75, rim: 1.5, rim2: 1.0, fill: 0.22 }, deep: { a: '#a50e1a', b: '#33030a', env: 'studio', ei: 0.28, key: 1.65, rim: 1.7, rim2: 1.1, fill: 0.22 },
    white: { a: '#fbf7f5', b: '#d9cbc8', env: 'white', ei: 0.36, key: 1.55, rim: 0.8, rim2: 0.5, fill: 0.20 } };
  const mood = (m, k, cx = 0.5, cy = 0.56) => { const q = MOOD[k], U = m.bd.userData.U; U.uA.value.set(q.a); U.uB.value.set(q.b); U.uC.value.set(cx, cy); U.uR.value = k === 'white' ? 0.95 : 0.72; m.scene.environment = envOf(q.env); m.scene.environmentIntensity = q.ei; m.key.intensity = q.key; m.rim.intensity = q.rim; m.rim2.intensity = q.rim2; m.fill.intensity = q.fill; for (const a of Object.values(m.air)) a.U.uCol.value.set('#ffffff'); };

  // ================================================================== cameras
  // the take through frame 0, on the clock u
  const TAKE = [[-5.2, 7, 79.5, 104, 0, 78.4, 6, 27], [-3.6, 4, 79.4, 90, 0, 78.7, 7, 27], [-1.8, -5, 78.8, 69, 0, 79.2, 8, 27], [0, -5.5, 77.2, 53, 0, 79.4, 9, 27], [1.0, -1.5, 73.0, 43.0, 0.1, 79.3, 12, 27], [1.8, 2.2, 69.2, 38.0, 0.25, 79.3, 13.8, 27], [2.9, 3.4, 68.0, 35.5, 0.3, 79.3, 14.2, 26]];
  function cameraFor(s, t) {
    const a = startOf(s), b = endOf(s), k = lin(t, a, b);
    switch (s) {
      case 'face': return spline(t, TAKE);
      case 'last': return spline(t - D, TAKE);
      case 'brain': return spline(t, [[a - 0.4, 42, 97, 72, 0, 86.8, 5, 27], [A.brain0 + 0.2, 34, 93, 68, 0, 85.4, 6, 27], [b + 0.4, 23, 88, 62, 0, 84.2, 8, 27]]);
      case 'press1': return spline(t, [[a - 0.4, -9, 77, 76, 0.6, 77.2, 8, 26], [A.shut, -5, 77, 68, 0.5, 77.7, 9, 26], [b + 0.4, 1, 76, 58, 0.2, 78.0, 10, 26]]);
      case 'press2': return spline(t, [[a - 0.4, 17, 77, 70, -0.4, 77.4, 8, 26], [A.other1 + 0.2, 11, 77, 64, -0.3, 77.7, 9, 26], [b + 0.4, 5, 75.6, 52, 0, 78.0, 11, 26]]);
      case 'harder': case 'dive': return spline(t, [[startOf('harder') - 0.4, 4.0, 64.5, 32, 0.3, 77.2, 14.4, 26], [A.harder, 2.0, 66.0, 29.5, 0.1, 77.0, 14.8, 26], [A.through + 0.3, 0.2, 68.4, 25.5, -0.2, 76.9, 15.2, 26], [A.snot + 0.1, -0.75, 72.2, 19.3, -0.95, 77.3, 15.6, 28], [endOf('dive') - 0.12, -1.0, 75.9, 16.55, -0.95, 79.5, 14.9, 34], [endOf('dive') + 0.3, -1.0, 77.2, 15.9, -0.9, 81, 14.2, 36]], { near: 0.12 });
      case 'signal': return spline(t, [[a - 0.4, 38, 92, 40, 0.5, 86, 5, 28], [A.tells + 0.1, 30, 86, 40, 1.0, 82.6, 8, 28], [b + 0.4, 21, 79, 38, 1.4, 78.2, 13, 28]]);
      case 'ages': return C(lerp(-4, 4, k), 80, lerp(78, 71, k), 0, 80.2, 8, 26);
      case 'party': return spline(t, [[a - 0.5, 4, 81, 84, 0, 82.6, 6, 28], [A.ten + 0.7, 1, 82, 100, 0, 83.4, 6, 28], [A.enough, -6, 88, 150, 0, 84, 4, 28], [A.seven - 0.2, -11, 106, 270, 0, 82, 0, 28], [A.seven + 0.7, -12, 128, 410, 0, 80, 0, 28], [b + 0.5, -8, 132, 440, 0, 81, 0, 28]], { near: 5, far: 1600 });
      case 'scent': return spline(t, [[a - 0.4, -30, 80, 66, 0.4, 76.8, 12, 27], [A.because2 + 0.1, -23, 78.5, 61, 0.2, 77.3, 12.6, 27], [b + 0.4, -16, 77.4, 53, 0, 77.7, 13.4, 27]]);
      case 'scent2': return spline(t, [[a - 0.4, 27, 78.2, 57, 0, 77.6, 13, 27], [b + 0.4, 19, 77.2, 51, 0.2, 77.9, 13.6, 27]]);
      case 'bedtime': return spline(t, [[a - 0.4, -6, 66, 150, 0, 71, 0, 30], [A.roll, -2, 70, 132, 0, 73, 0, 30], [b + 0.4, 10, 73, 118, 3, 75, 0, 30]], { up: V3(0, 1, 0) });
      case 'lownose': return spline(t, [[a - 0.4, 74, 62, 22, 9, 78.8, 4.6, 27], [A.nostril, 60, 68, 15, 10, 78.6, 4.0, 26], [b + 0.4, 46, 72, 10.5, 12, 78.0, 3.0, 25]], { up: V3(0, 0, 1) });
      // inside the nose (cm, its own space)
      case 'tunnel': return spline(t, [[a - 0.3, -0.85, 0.55, 3.0, -0.84, 0.75, 1.0, 62, ], [a + 0.7, -0.82, 0.85, 1.7, -0.74, 1.25, -0.6, 62], [A.soft, -0.52, 1.75, 1.15, -0.86, 1.55, -1.6, 64], [A.folds1 + 0.5, -0.45, 1.85, 0.35, -0.98, 1.55, -2.2, 64], [b + 0.4, -0.42, 1.80, -0.55, -1.0, 1.45, -3.2, 64]], { near: 0.02, far: 40 });
      case 'veins': return spline(t, [[a - 0.4, 0.4, 2.3, 9.5, 0.75, 1.75, 0, 30], [A.veins1, 0.8, 1.7, 4.6, 0.95, 1.25, 0, 30], [b + 0.4, 0.86, 1.3, 2.75, 0.93, 1.06, 0, 30]], { near: 0.05, far: 60 });
      case 'swellup': return spline(t, [[a - 0.4, 0.3, 2.0, 8.6, 0.92, 1.65, 0, 30], [A.swells + 0.3, 0.55, 1.75, 7.6, 0.82, 1.5, 0, 30], [b + 0.4, 0.42, 1.5, 6.2, 0.70, 1.35, 0, 30]], { near: 0.05, far: 60 });
      case 'swapit': return spline(t, [[a - 0.4, 0.5, 2.6, 16.6, 0, 2.05, 0, 28], [b + 0.4, -0.5, 2.3, 14.4, 0, 2.0, 0, 28]], { near: 0.05, far: 60 });
      case 'resting': return spline(t, [[a - 0.4, -0.9, 2.2, 11.6, -0.55, 1.75, 0, 28], [b + 0.4, -0.8, 1.9, 9.4, -0.78, 1.5, 0, 28]], { near: 0.05, far: 60 });
      case 'over': return spline(t, [[a - 0.4, 0.2, 2.3, 13.6, 0.15, 1.9, 0, 28], [b + 0.4, 0.8, 2.0, 11.0, 0.55, 1.75, 0, 28]], { near: 0.05, far: 60 });
      case 'work': return spline(t, [[a - 0.4, -0.50, 1.80, 0.95, -0.88, 1.48, -1.9, 63], [A.clean, -0.45, 1.84, 0.42, -0.94, 1.45, -2.4, 62], [b + 0.4, -0.40, 1.78, -0.35, -1.0, 1.38, -3.0, 60]], { near: 0.02, far: 40 });
      case 'drying': return spline(t, [[a - 0.4, -0.36, 1.75, 0.4, -0.98, 1.05, -1.9, 58], [A.dries, -0.34, 1.65, 0.0, -1.0, 1.05, -2.2, 58], [b + 0.4, -0.38, 1.5, -0.65, -1.0, 1.0, -2.4, 56]], { near: 0.02, far: 40 });
      case 'flood': return spline(t, [[a - 0.4, 2.2, 1.6, 15.5, 0, 0.6, 0, 30], [A.pours, 1.0, 0.8, 14.5, 0, 0.2, 0, 30], [b + 0.4, -0.6, -0.2, 11.4, 0, -0.6, 0, 30]], { near: 0.2, far: 90 });
      case 'cilia': return spline(t, [[a - 0.4, -12, 11.0, 40, -1.5, 1.6, 10, 34], [A.sweep, -6, 9.6, 36, 0, 2.2, 11, 33], [b + 0.4, 2.0, 8.8, 31, 1.6, 2.8, 12, 32]], { near: 0.3, far: 120 });
      case 'soak': return spline(t, [[a - 0.4, 8, 9.6, 35, 1.0, 2.6, 11, 32], [b + 0.4, 0, 8.6, 30, 0.2, 3.0, 12, 32]], { near: 0.3, far: 120 });
    }
    throw new Error('no camera for ' + s);
  }

  // ================================================================== type on screen
  const el = (h, c) => ov.el(h, 't ' + c), T = {
    blocked: el('ONE SIDE<br>IS BLOCKED', 'plq'), purpose: el('YOUR BRAIN<br>DOES THIS', 'plq'), press: el('PRESS<br>ONE SIDE SHUT', 'plq'), other: el('NOW TRY<br>THE OTHER', 'plq'), open: el('EASY', 'lab redc'), hard: el('HARDER', 'lab card'), notsnot: el('NOT SNOT', 'plq'),
    folds: el('SOFT FOLDS<br>OF TISSUE', 'plq'), turb: el('YOUR TURBINATES', 'tag'), veins: el('PACKED<br>WITH VEINS', 'plq'), relax: el('THE VEIN<br>RELAXES', 'plq'), pours: el('BLOOD<br>POURS IN', 'plq'), room: el('BARELY ROOM<br>FOR AIR', 'plq'), signal: el('ONLY<br>ONE SIDE', 'plq'), hours: el('EVERY FEW HOURS', 'plq psm'), lapse: el('TIME-LAPSE', 'tag'), life: el('YOUR<br>WHOLE LIFE', 'plq'),
    clean: el('CLEAN', 'plq'), warm: el('WARM', 'plq'), wet: el('WET', 'plq'), ten: el('10,000', 'xl onw'), tenb: el('LITERS OF AIR A DAY', 'sub redc'), seven: el('700', 'xl onw'), sevenb: el('PARTY BALLOONS', 'sub redc'), dries: el('IT DRIES OUT', 'plq'), cilia: el('TINY HAIRS<br>SWEEP DUST OUT', 'plq psm'), slow: el('THEY<br>SLOW DOWN', 'plq'), rest: el('CLOSES<br>TO REST', 'plq'), wet2: el('WET AGAIN', 'plq'), takes: el('THE OTHER<br>TAKES OVER', 'plq'),
    fast: el('FAST AIR', 'plq'), slow2: el('SLOW AIR', 'plq'), roll: el('ROLL OVER', 'plq'), low: el('THE LOWER SIDE<br>BLOCKS', 'plq psm'), shifts: el('CHANGING<br>SHIFTS', 'plq') };
  // a plain clock face for the time-lapse
  const clock = ov.el('<svg width="250" height="250" viewBox="-125 -125 250 250"><circle r="112" fill="#fff"/><circle r="112" fill="none" stroke="#D5121E" stroke-width="13"/>' + Array.from({ length: 12 }, (_, i) => `<rect x="-3.5" y="-96" width="7" height="${i % 3 ? 12 : 22}" fill="#3D0409" transform="rotate(${i * 30})"/>`).join('') + '<rect id="ch" x="-6" y="-56" width="12" height="66" rx="3" fill="#3D0409"/><rect id="cm" x="-4" y="-86" width="8" height="98" rx="3" fill="#D5121E"/><circle r="9" fill="#3D0409"/></svg>', '');
  const cH = clock.querySelector('#ch'), cM = clock.querySelector('#cm');
  function overlay(t, s) {
    for (const e of Object.values(T)) e.style.opacity = 0; clock.style.opacity = 0;
    const show = (e, a, b, y, x = 540, f = 0.16) => { const o = fadeWin(t, a, b, f); if (o > 0.003) { ov.place(e, x, y, { anchor: 'c', opacity: o, dy: 16 * (1 - ramp(t, a, a + 0.28, ease.out)) }); } };
    const at = (n) => startOf(n), en = (n) => endOf(n);
    show(T.blocked, A.blocked - 0.12, en('face') - 0.02, 350); show(T.purpose, A.brain0 - 0.10, en('brain') - 0.02, 350);
    show(T.press, A.press1 - 0.02, en('press1') - 0.02, 350); show(T.other, A.then1, en('press2') - 0.02, 350);
    if (s === 'harder') { show(T.open, A.oneside, A.through_e + 0.05, 560, 270); show(T.hard, A.harder - 0.05, A.through_e + 0.05, 560, 810); }
    show(T.notsnot, A.snot - 0.12, en('dive') - 0.02, 400); show(T.folds, A.soft - 0.05, en('tunnel') - 0.02, 400); show(T.turb, A.folds1, en('tunnel') - 0.02, 590); show(T.veins, A.packed + 0.05, en('veins') - 0.02, 390);
    show(T.signal, A.oneside2 ?? A.side2 - 0.45, en('signal') - 0.02, 400); show(T.relax, A.relax - 0.05, A.blood2 + 0.1, 380); show(T.pours, A.blood2 + 0.1, en('flood') - 0.02, 380); show(T.room, A.barely - 0.10, en('swellup') - 0.02, 390);
    if (s === 'swapit') { const o = fadeWin(t, at('swapit'), en('swapit') + 0.3, 0.12); ov.place(clock, 540, 330, { anchor: 'c', opacity: o }); const h = 5 * soft(lin(t, A.every - 0.1, A.sides + 0.25)); cH.setAttribute('transform', `rotate(${(1 + h) * 30})`); cM.setAttribute('transform', `rotate(${h * 360})`); show(T.lapse, at('swapit') + 0.1, en('swapit') - 0.02, 1590); show(T.hours, A.every, en('swapit') - 0.02, 575); }
    show(T.life, A.doing - 0.05, en('ages') - 0.02, 330); show(T.clean, A.clean - 0.08, A.warm - 0.02, 400); show(T.warm, A.warm - 0.04, A.wet1 - 0.02, 400); show(T.wet, A.wet1 - 0.04, en('work') + 0.02, 400, 540, 0.12);
    show(T.ten, A.ten, A.enough + 0.1, 350); show(T.tenb, A.liters ?? A.ten + 0.5, A.enough + 0.1, 504); show(T.seven, A.seven - 0.06, en('party') - 0.02, 350); show(T.sevenb, A.seven + 0.4, en('party') - 0.02, 504);
    show(T.dries, A.dries - 0.08, en('drying') - 0.02, 400); show(T.cilia, A.hairs - 0.3, A.slow1 - 0.12, 380); show(T.slow, A.slow1 - 0.10, en('cilia') - 0.02, 380); show(T.rest, A.closes - 0.12, en('resting') - 0.02, 400); show(T.wet2, A.wet2 - 0.2, en('soak') - 0.02, 400); show(T.takes, A.other2 - 0.05, en('over') - 0.02, 400);
    show(T.fast, A.fast - 0.08, en('scent') - 0.02, 290); show(T.slow2, A.slow2 - 0.08, en('scent2') - 0.02, 290); show(T.roll, A.roll - 0.08, en('bedtime') - 0.02, 390); show(T.low, A.nostril, en('lownose') - 0.02, 390); show(T.shifts, A.changing - 0.10, D - 0.22, 310);
  }

  // ================================================================== one frame
  let active = null, shot = 'face'; const O = V3(0, 0, 0);
  async function update(t, { frameT = t } = {}) {
    const s = (shot = shotAt(frameT)), n = NEED[s], q = await set(n), a = startOf(s), b = endOf(s); active = q; const cam = cameraFor(s, t);
    if (NEED[s] === 'man' || n === 'party' || n === 'rose') {
      if (H.group.parent !== q.scene) q.scene.add(H.group); H.group.position.set(0, 0, 0); H.group.rotation.set(0, 0, 0); H.head.visible = true; if (q.shirt.parent !== H.group) H.group.add(q.shirt); const P = manAt(s, t); q.shirt.visible = !P.noShirt; H.U.uDress.value = P.noShirt ? 0 : 1; H.U.uDrop.value = s === 'ages' ? 5 : 0; shirtTone(q.shirt, 1); applyMan(q, P, t);
      mood(q, { face: 'red', last: 'red', harder: 'deep', dive: 'deep', press1: 'white', press2: 'white', ages: 'white', party: 'white', scent: 'red', scent2: 'deep' }[s]); if (S.party) S.party.b.group.visible = s === 'party'; if (s === 'party' && !q.arms) { q.arms = makeArms(BODY); q.shirt.add(q.arms); } if (q.arms) q.arms.visible = s === 'party'; if (S.man.rose) for (const x of [S.man.rose, S.man.scent.R.group, S.man.scent.L.group]) x.visible = n === 'rose';
      const c = s === 'party' ? 200 : 26; for (const l of [q.key, q.rim, q.rim2]) { const k = l.shadow.camera; if (k.right !== c) { k.left = k.bottom = -c; k.right = k.top = c; k.far = c === 200 ? 1200 : 320; k.updateProjectionMatrix(); } l.shadow.normalBias = c * 0.002; } q.key.position.set(38, 118, 62); if (s === 'party') { q.key.position.set(260, 420, 380); q.rim.intensity = 0.7; q.rim2.intensity = 0.4; S.party.b.set((t - (a - 0.90)) * 1.12); }
      if (n === 'rose') { const r = S.man.rose, F = s === 'scent'; r.position.set(F ? -0.3 : 0.3, 73.3, 22.0); r.scale.setScalar(0.74); r.rotation.set(0.10, 0.4, F ? -0.10 : 0.12); for (const x of Object.values(q.air)) x.set(0, 0); const sc = S.man.scent; sc.R.set(t * 2.6, F ? 0.29 * sm(t, a, A.fast) : 0.12); sc.L.set(t * 0.42, F ? 0.10 : 0.36 * sm(t, a - 0.6, A.slow2)); for (const x of [sc.R, sc.L]) x.U.uH.value.copy(H.head.matrix); }
      hairLights(q.scene, COL(s.startsWith('press') || s === 'ages' || s === 'party' ? '#8a8380' : '#5c4c4a'));
    } else if (n === 'xray') {
      H.group.position.set(0, 0, 0); H.pose({}); const B = s === 'brain'; q.x.set(t, { sig: B ? lin(t, A.brain0 + 0.1, A.purpose + 0.35) * 1.25 : lin(t, A.brain1, A.side2 + 0.15) * 1.3, side: 1, glow: B ? sm(t, a, A.brain0) * 0.9 + 0.1 : 1 - 0.5 * sm(t, A.veins2, b) });
    } else if (n === 'bed') {
      const m = q.m; if (H.group.parent !== q.scene) q.scene.add(H.group); if (m.shirt.parent !== H.group) H.group.add(m.shirt); m.shirt.visible = true; H.U.uDress.value = 1; H.U.uDrop.value = 0; const P = manAt(s, t), r = s === 'lownose' ? 1 : P.rollover; applyMan(m, P, t); for (const h of [m.handL, m.handR]) h.visible = false; shirtTone(m.shirt, 0.62);
      H.group.rotation.set(0, r * 1.50, 0); H.group.position.set(-3.2 * Math.sin(r * 1.5), -1.5 * r, 1.0 - 3.2 * (1 - Math.cos(r * 1.5)) + 3.4 * r + 1.2 * Math.sin(r * Math.PI)); q.b.duvet(r); if (s === 'lownose') { q.key.position.set(130, 150, 85); q.key.intensity = 1.9; q.fill.position.set(60, 40, -10); q.fill.intensity = 0.25; q.rim.position.set(-70, 130, 95); q.rim.intensity = 2.2; } else { q.key.position.set(-120, 130, 82); q.key.intensity = 2.5; q.fill.position.set(70, 20, 50); q.fill.intensity = 0.22; q.rim.position.set(90, 130, 70); q.rim.intensity = 0.55; } hairLights(q.scene, COL('#4a4244'));
    } else if (n === 'nose') {
      const N = q.N, sec = ['veins', 'swellup', 'swapit', 'resting', 'over'].includes(s); N.section(sec); NU.uTime.value = t; let sl = 0, sr = 0, fl = 0.3, fr = 0.3, dl = 0, dr = 0, wl = 1, wr = 1, gl = 0, gr = 0, aL = 0, aR = 0, hl = 0, kk = 3.2, bk = 0; q.dust.visible = q.drops.visible = false;
      if (s === 'tunnel') { hl = 4.2 * sm(t, a, a + 0.5); kk = 0; bk = 3; sl = 1; sr = 0.16; aR = 0.6; }
      if (s === 'veins') { const f = sm(t, A.fill - 0.15, A.blood1 + 0.25); sl = 0.22 + 0.16 * f + 0.02 * Math.sin(t * 5.6); sr = 0.8; fl = 0.12 + 0.95 * f; fr = 1; gl = 0.5 * f; }
      if (s === 'swellup') { const f = sm(t, A.fold2 - 0.05, A.barely + 0.15); sl = 0.12 + 0.95 * f + 0.015 * Math.sin(t * 5.6) * f; fl = 0.3 + 0.9 * f; sr = 0.1; gl = 0.6 * f; aL = 0.85 * (1 - 0.72 * f); aR = 0.3; }
      if (s === 'swapit') { const f = sm(t, A.switches - 0.25, A.sides + 0.30); sl = 1.05 - 0.97 * f; sr = 0.08 + 0.97 * f; fl = 1.1 - 0.9 * f; fr = 0.2 + 0.9 * f; gl = 0.55 * (1 - f); gr = 0.55 * f; aL = 0.9 * f; aR = 0.9 * (1 - f); }
      if (s === 'work' || s === 'drying') { hl = 3.2; kk = 0; bk = 3.2; sl = 1; sr = 0.16; aR = 1; }
      if (s === 'drying') { dr = sm(t, A.dries - 0.1, A.working + 0.5); wr = 1 - dr; aR = 1.2; }
      if (s === 'resting') { const f = sm(t, A.closes - 0.45, A.closes + 0.45); sr = 0.10 + 0.95 * f; fr = 0.25 + 0.9 * f; gr = 0.55 * f; sl = 0.95; fl = 1; aR = 0.9 * (1 - f); dr = 0.75; }
      if (s === 'over') { const f = sm(t, A.while1 - 0.1, A.other2 + 0.45); sl = 1.05 - 0.95 * f; fl = 1.1 - 0.9 * f; sr = 1.02; fr = 1.1; gr = 0.4; aL = 1.1 * f; }
      NU.uSw.value.set(sl, sr); NU.uFill.value.set(fl, fr); NU.uDry.value.set(dl, dr); NU.uWet.value.set(wl, wr); NU.uGlow.value.set(gl, gr); NU.uFar.value = sec ? 1 : 0.85; q.key.intensity = kk; q.key.visible = kk > 0; q.head.intensity = hl; q.head.position.copy(cam.pos).add(V3(0.06, 0.12, s === 'tunnel' ? 0.08 : 0.40)); q.back.intensity = bk; q.back.position.set(-0.6, 1.8, -3.6); N.fit();
      const warm = s === 'work' ? sm(t, A.warm - 0.1, A.warm + 0.4) : 0, sp = s === 'drying' ? 2.6 : s === 'tunnel' ? 0.6 : 1.35; q.air.L.set(t * sp, aL, sec ? 0.52 * sm(sl, 0.25, 0.75) : 0); q.air.R.set(t * sp, aR, sec ? 0.52 * sm(sr, 0.25, 0.75) : 0); for (const x of [q.air.L, q.air.R]) { x.U.uCol.value.set('#ffffff').lerp(COL('#ff9484'), warm); x.U.uW.value = sec ? 0.024 : 0.013; x.U.uNr.value = sec ? 0 : 0.55; x.U.uThin.value = 0.9; }
      if (s === 'work') workBits(q, t);
    } else if (n === 'vein') {
      const o = sm(t, A.relax + 0.05, A.pours + 0.35), f0 = A.blood2 - 0.1; q.v.set(t, o, 0.06 * (t - a) + 0.42 * Math.max(0, t - f0) - 0.0 + 0.10 * sm(t, f0, f0 + 0.5), 1);
    } else if (n === 'cilia') {
      const run = (x) => { const x0 = A.slow1 - 0.35, x1 = A.down1 + 0.35, w = x1 - x0, u = clamp01((x - x0) / w); return Math.min(x, x0) - startOf('cilia') + w * (u - (u * u * u - 0.5 * u * u * u * u) * 0.94) + Math.max(0, x - x1) * 0.06; };
      if (s === 'cilia') { const d = sm(t, A.slow1 - 0.45, A.down1 + 0.30), p = run(t); q.v.set(t, p * 1.5, p * 5.2, d); } else { const d = 1 - sm(t, A.rests - 0.05, A.wet2 + 0.25), x = t - a, w = b - a, p = x * 0.10 + 0.9 * w * Math.pow(clamp01(x / w), 2.4) / 2.4; q.v.set(t, p * 1.5 + 0.3, p * 5.2 + 3, d); }
    }
    camera.fov = cam.fov; camera.near = cam.near ?? 1; camera.far = cam.far ?? 600; camera.position.copy(cam.pos); camera.up.copy(cam.up || V3(0, 1, 0)); camera.lookAt(cam.tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    q.scene.updateMatrixWorld(true); overlay(frameT, s); void O; void toScreen;
  }
  // 'clean, warm and wet': dust flies in and sticks to the wet folds, droplets leave the lining for the air
  const RB = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }, M4 = new THREE.Matrix4(), QQ = new THREE.Quaternion();
  function workBits(q, t) {
    q.dust.visible = q.drops.visible = true; const a = startOf('work');
    for (let i = 0; i < 90; i++) { const t0 = a - 1.2 + 3.6 * RB(i, 1), fl = 0.9 + 0.5 * RB(i, 2), u = clamp01((t - t0) / fl), z = lerp(1.6, -0.3 - 2.6 * RB(i, 3), u), up = RB(i, 5) > 0.45, y = lerp(1.3 + 1.0 * RB(i, 4), up ? 1.52 + 0.05 * RB(i, 6) : 0.9 + 0.5 * RB(i, 6), soft(u)), x1 = up ? -(1.12 + 0.32 * RB(i, 7)) : -(0.92 - 0.10 * Math.abs(y - 1.1)), x = lerp(-0.42 - 0.2 * RB(i, 8), x1, soft(clamp01(u * 1.15 - 0.15))); const cd = camera.position.distanceTo(V3(x, y, z)), s = (0.012 + 0.016 * RB(i, 9)) * (t > t0 ? 1 : 0) * sm(cd, 0.25, 0.9) + 1e-5; QQ.setFromAxisAngle(V3(RB(i, 10) - 0.5, RB(i, 11) - 0.5, 0.3).normalize(), 6 * u + i); M4.compose(V3(x, y, z), QQ, V3(s, s, s)); q.dust.setMatrixAt(i, M4); } q.dust.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < 160; i++) { const t0 = A.wet1 - 0.35 + 0.8 * RB(i, 21), u = clamp01((t - t0) / 1.6), z = -0.2 - 2.4 * RB(i, 22) - 0.9 * u, y = 0.8 + 1.7 * RB(i, 23) + 0.25 * u, x = lerp(-0.95, -0.30 - 0.3 * RB(i, 24), Math.sqrt(u)), s = (0.008 + 0.018 * RB(i, 25)) * sm(u, 0, 0.12) * (t > t0 ? 1 : 0) + 1e-5; M4.compose(V3(x, y, z), QQ.identity(), V3(s, s, s)); q.drops.setMatrixAt(i, M4); } q.drops.instanceMatrix.needsUpdate = true;
  }
  const DOF = { face: [18, 9], last: [22, 9], press1: [26, 8], press2: [26, 8], harder: [9, 13], dive: [7, 13], ages: [28, 7], scent: [13, 11], scent2: [12, 12], bedtime: [70, 5], lownose: [20, 11], brain: [30, 8], signal: [18, 10], tunnel: [2.6, 5], work: [2.6, 5], drying: [2.1, 5.5], veins: [1.6, 9], swellup: [4, 7], swapit: [10, 5], resting: [6, 6], over: [8, 6], flood: [5, 9], cilia: [15, 9], soak: [15, 9], party: [220, 4] };
  function look(t) {
    const s = shotAt(t), c = cameraFor(s, t), d = DOF[s]; let f = c.pos.distanceTo(c.tgt); const nose = V3(0, 77.3, 16); if (['face', 'last', 'press1', 'press2', 'harder', 'dive', 'ages', 'scent', 'scent2'].includes(s)) f = Math.max(0.9, c.pos.clone().sub(nose).dot(c.pos.clone().sub(c.tgt).normalize())); if (s === 'party' || s === 'bedtime') f = c.pos.z - 14; if (s === 'lownose') f = Math.max(5, c.pos.x - 14);
    const w = ['press1', 'press2', 'ages', 'party'].includes(s); const dark = s === 'dive' ? sm(t, endOf('dive') - 0.22, endOf('dive') - 0.01) : s === 'tunnel' ? 1 - sm(t, startOf('tunnel'), startOf('tunnel') + 0.35) : 0;
    return { dof: Q.get('dof') === '0' ? undefined : { focus: f, range: d[0], max: d[1] * SS }, bloom: w ? 0.05 : 0.12, bloomThreshold: w ? 1.6 : 1.0, vignette: 0.25, exposure: s === 'bedtime' || s === 'lownose' ? 1.05 : 1.0, fade: dark, fadeColor: '#0c0203' };
  }
  const heavy = new Set(['flood', 'party', 'drying', 'dive', 'tunnel', 'work']), blurSamples = (t) => { const s = shotAt(t); const fast = s === 'party' || s === 'flood' || (s === 'bedtime' && t > A.roll - 0.2 && t < A.over2 + 0.6) || (s === 'press1' && t < A.shut + 0.1) || (s === 'press2' && t < A.other1 + 0.3); return Number(Q.get('mb') || (fast ? 5 : heavy.has(s) ? 3 : 2)); };
  window.dbg = { cam: (t) => cameraFor(shotAt(t), t), shot: shotAt, set: (n) => S[n], A, H: () => H, NU };
  window.shaderErrors = () => { const o = []; for (const p of renderer.info.programs) { const d = p.diagnostics; if (d && !d.runnable) o.push([p.name, (d.fragmentShader?.log || d.programLog || '').slice(0, 300)]); } return o; };
  return { get scene() { return active ? active.scene : own(); }, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, samples: 3, shutter: 0.5, jitter: Q.get('jit') !== '0', shadowOnce: true, grain: 0.018, vignette: 0.25, bloom: 0.12, bloomThreshold: 1.0, exposure: 1.0, dofTaps: 30, bg: '#14050a' } };
}

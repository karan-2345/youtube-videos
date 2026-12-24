// scenes/3d/Inca.js -- "These massive stones fit together so tightly that even a blade struggles to enter the gaps."
//   lib/stone.js   walls of real stones (geometry: tools/walls.py, surface: tools/bake_stone.py), each stone a body of its own
//   lib/world.js   sky, hills, earth and the light;  lib/dust.js  dust and flakes;  lib/knife.js  the blade
// The loop: 'home' and 'hook' are one take on one clock (u = t in the hook, u = t - D at the end): the stones drift apart at the
// end of the film and rush together again in its first two seconds.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { loadWall } from '/scenes/3d/lib/stone.js';
import { buildWorld, buildGrass, WU } from '/scenes/3d/lib/world.js';
import { buildDust, buildChips } from '/scenes/3d/lib/dust.js';
import { buildKnife } from '/scenes/3d/lib/knife.js';
import { buildPersonKit, pose, reach, armTo } from '/scenes/3d/lib/people.js';
import { buildStreet } from '/scenes/3d/lib/street.js';
import { buildBlock, buildCobbles, cobbleGeo, cobbleMat, buildIron } from '/scenes/3d/lib/yard.js';
import { buildFit, SPOTS, FW, FD, TH, BH, hT, hB } from '/scenes/3d/lib/fit.js';
import { buildChurch, loadSim } from '/scenes/3d/lib/church.js';
import { buildNest } from '/scenes/3d/lib/egg.js';
import { mulberry } from '/scenes/3d/lib/common.js';

// a non-finite or absurd pixel (a rare shading singularity) never becomes a black dot in a bloom halo
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, Q = new URLSearchParams(location.search);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const SS = Number(Q.get('ss') || 1.5), camera = new THREE.PerspectiveCamera(50, W / HH, 0.03, 6000);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1] - 1e-6) s = c; return s[0]; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1], endOf = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const lin = (t, a, b) => clamp01((t - a) / (b - a)), soft = (u) => u * u * (3 - 2 * u), S01 = (t, a, b) => soft(lin(t, a, b));
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(ramp(t, a, a + f, ease.out), 1 - ramp(t, b - f, b, ease.inOut)));
  const C = (px, py, pz, tx, ty, tz, fov = 40, roll = 0) => ({ pos: V3(px, py, pz), tgt: V3(tx, ty, tz), fov, roll });
  /** one smooth curve through [time, px, py, pz, tx, ty, tz, fov, roll]: never stops at a key (cubic Hermite, uneven times) */
  const spline = (t, K) => { let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const a = K[i - 1], b = K[i], h = b[0] - a[0], u = clamp01((t - a[0]) / h), g = (r, c) => r[c] ?? 0, m = (k, c) => { const p = K[Math.max(0, k - 1)], n = K[Math.min(K.length - 1, k + 1)], q = K[k]; if (p === q || n === q) return (g(n, c) - g(p, c)) / (n[0] - p[0]); const s0 = (g(q, c) - g(p, c)) / (q[0] - p[0]), s1 = (g(n, c) - g(q, c)) / (n[0] - q[0]); if (s0 * s1 <= 0) return 0; return 2 * s0 * s1 / (s0 + s1); };
    const u2 = u * u, u3 = u2 * u, v = []; for (let c = 1; c < 9; c++) v.push((2 * u3 - 3 * u2 + 1) * g(a, c) + (u3 - 2 * u2 + u) * h * m(i - 1, c) + (3 * u2 - 2 * u3) * g(b, c) + (u3 - u2) * h * m(i, c)); return C(...v); };
  const rnd = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };

  // ================================================================== the sets, built when a shot first needs them
  const S = {}, own = async () => { const scene = new THREE.Scene(); return { scene, w: await buildWorld(scene) }; };
  const B = {
    async wall() {
      const { scene, w } = await own(), hero = await loadWall('hero', { tint: '#E7EBED' }), pave = await loadWall('pave', { tint: '#EDE4D8', edgeW: 0.035, lichen: 0.4, stain: 0 });
      pave.mesh.rotation.x = -Math.PI / 2; pave.mesh.position.set(0, -0.012, 6.72); scene.add(hero.mesh, pave.mesh);
      const base = w.ground(60, 40, { rough: 0 }); base.position.set(0, -0.04, 12); scene.add(base);
      const fillM = new THREE.MeshStandardMaterial({ color: '#1E150F', roughness: 1 }); const back = new THREE.Mesh(new THREE.PlaneGeometry(12, 11), fillM); back.position.set(0, 4.5, -1.35); back.receiveShadow = true; scene.add(back);
      const knife = buildKnife(); scene.add(knife.group);
      const dust = await buildDust(5000), chips = buildChips(500, new THREE.MeshStandardMaterial({ color: '#8C7A66', roughness: 0.9 })); hookFx(hero, dust, chips); gripFx(hero, dust); const bars = buildBars(hero, scene); scene.add(dust.done(), chips.mesh);
      const kit = buildPersonKit(), her = kit.make({ woman: true, sweater: '#CFC3B2', trousers: '#3F2E23', shoe: '#33201A', skin: '#D3A888', hair: '#33201A' }); scene.add(her.root);
      return { scene, w, hero, pave, knife, dust, chips, back, her, bars };
    },
    async city() {
      const { scene, w } = await own(), wall = await loadWall('street'), paves = []; for (let i = 0; i < 4; i++) paves.push(await loadWall('pave', { tint: '#EDE4D8', edgeW: 0.035, lichen: 0.4, stain: 0 }));
      scene.add(buildStreet(w, wall, paves)); const her = buildPersonKit().make({ woman: true, sweater: '#CFC3B2', trousers: '#3F2E23', shoe: '#33201A', skin: '#C99B7C', hair: '#33201A' }); scene.add(her.root);
      return { scene, w, wall, her };
    },
    async giant() {
      const { scene, w } = await own(), T = [], kit = buildPersonKit(); const G = await loadWall('giant', { tint: '#F4F0EA', edgeW: 0.30, groove: 0.92, scale: 0.42, macroS: 0.045, lichen: 1.2, stain: 0.8 });
      // the zigzag: the same great wall, turned one way and the other, on three terraces
      const zig = (y, z, k, sh) => { for (let i = -2; i <= 2; i++) { const m = G.clone(); const a = (i + k) % 2 === 0 ? 0.42 : -0.42; m.rotation.set(-0.10, a, 0, 'YXZ'); m.position.set(sh + i * 25.8, y, z); scene.add(m); T.push(m); } };
      zig(0, 0, 0, 0); zig(7.2, -13, 1, 9); zig(13.6, -25, 0, -6);
      for (const [y, z] of [[7.1, -9.5], [13.4, -21.5], [20, -40]]) { const g = w.ground(160, y > 15 ? 40 : 13, { rough: 0.1, grass: 1 }); g.position.set(0, y - 0.2, z); scene.add(g); }
      const base = w.ground(300, 200, { rough: 0.0, grass: 1 }); base.position.set(0, -0.05, 60); scene.add(base); scene.add(buildGrass(9000, (i, r) => { const x = -26 + 52 * r(), z = 1.5 + 22 * r() ** 0.8, path = Math.abs(z - 5.6 - 0.8 * Math.sin(x * 0.2)); return path < 1.3 + 0.6 * r() ? null : [x, -0.06, z, 0.28 + 0.34 * r()]; }), buildGrass(3000, (i, r) => [-40 + 80 * r(), 7.0, -4.5 - 3 * r(), 0.5 + 0.4 * r()], 9));
      const him = kit.make({ sweater: '#7D6A59', trousers: '#2F251E', shoe: '#2A1B13', skin: '#B98A68', hair: '#22150E' }), her = kit.make({ woman: true, sweater: '#D9CDBB', trousers: '#4A382B', shoe: '#33201A', skin: '#C99B7C', hair: '#33201A' }); scene.add(him.root, her.root);
      const dust = await buildDust(600); for (let i = 0; i < 40; i++) dust.puff({ t: A.eventho - 3 + i * 0.14, p: [-8 + 16 * rnd(i, 1), 0.3, 4 + 8 * rnd(i, 2)], dir: [1, 0.12, 0], n: 3, speed: 1.6, spread: 0.3, size: 0.8, life: 3, a: 0.05, drag: 0.5 }); scene.add(dust.done());
      return { scene, w, G, him, her, dust };
    },
    async yard() {
      const { scene, w } = await own(), base = w.ground(140, 140, { rough: 0.05 }); base.position.y = 0; scene.add(base);
      // half a wall going up behind them, a ramp of earth against it
      const wall = await loadWall('street', { fresh: 0.35, lichen: 0.25, stain: 0.2 }); wall.mesh.position.set(1.5, -0.25, -7.5); wall.mesh.rotation.x = -0.05; scene.add(wall.mesh);
      wall.stones.forEach((q, i) => { const x = q.c[0], top = 2.3 + 1.35 * Math.sin(x * 0.42 + 0.9) + 0.6 * Math.sin(x * 1.1) + (rnd(i, 3) - 0.5) * 0.7; if (q.box[3] > top) wall.set(i, 0, -60, 0); }); wall.commit();
      const main = await buildBlock({ seed: 3, w: 1.3, h: 0.78, d: 0.9 }), b2 = await buildBlock({ seed: 5, w: 1.5, h: 0.72, d: 0.9, n: 50 }), b3 = await buildBlock({ seed: 8, w: 0.95, h: 0.6, d: 0.8, n: 50 }), b4 = await buildBlock({ seed: 11, w: 1.1, h: 0.7, d: 0.8, n: 50 });
      main.mesh.position.set(0, 0.39, 0); b2.mesh.position.set(-2.5, 0.36, -3.1); b2.mesh.rotation.y = 0.35; b3.mesh.position.set(2.1, 0.30, -2.2); b3.mesh.rotation.y = -0.5; b4.mesh.position.set(1.9, 0.35, -5.4); b2.U.uMix.value = 0.55; b3.U.uMix.value = 1; b4.U.uMix.value = 0.1; scene.add(main.mesh, b2.mesh, b3.mesh, b4.mesh);
      // the heap of river cobbles in front
      const r = mulberry(12), L = [], hx = 1.35, hz = 1.25; for (let i = 0; i < 900 && L.length < 300; i++) { const a = r() * 6.283, q = Math.sqrt(r()), R = 0.95, x = hx + Math.cos(a) * q * R, z = hz + Math.sin(a) * q * R * 0.8, s = 0.055 + 0.055 * r(), y = 0.44 * (1 - q * q) * (0.4 + 0.6 * r()) + s * 0.35; if (L.some((c) => (c[0] - x) ** 2 + ((c[1] - y) * 1.35) ** 2 + (c[2] - z) ** 2 < (0.80 * (c[3] + s)) ** 2)) continue; L.push([x, y, z, s, i]); }
      const cm = cobbleMat(); scene.add(buildCobbles(L, cm)); const pick = new THREE.Mesh(cobbleGeo(9, 30), cm); pick.castShadow = pick.receiveShadow = true; pick.scale.setScalar(0.094); scene.add(pick); const p2 = new THREE.Mesh(cobbleGeo(4, 20), cm); p2.scale.setScalar(0.085); p2.castShadow = true; scene.add(p2);
      const iron = buildIron(); scene.add(iron.group);
      const kit = buildPersonKit({ inca: true }), mk = (o) => { const p = kit.make({ skin: '#8E6A53', hair: '#120C08', trousers: '#5A3A26', soleC: '#3A2416', ...o }); scene.add(p.root); return p; };
      const m1 = mk({ sweater: '#E9DFCF', shoe: '#7A2F1E' }), m2 = mk({ sweater: '#8A6A50', shoe: '#3A2015', skin: '#7F5C47' }), m3 = mk({ sweater: '#D8C9B2', shoe: '#6A3A22' });
      const dust = await buildDust(3500), chips = buildChips(1200, new THREE.MeshStandardMaterial({ color: '#A79A8A', roughness: 0.9 })); yardFx(dust, chips); scene.add(dust.done(), chips.mesh);
      scene.add(buildGrass(900, (i, q) => { const a = q() * 6.283, d = 5 + 14 * q(); return [Math.cos(a) * d, 0, Math.sin(a) * d, 0.2 + 0.25 * q()]; }, 5));
      return { scene, w, wall, main, b2, b3, b4, pick, p2, iron, m1, m2, m3, dust, chips };
    },
    async fit() {
      const { scene, w } = await own(), base = w.ground(140, 140, { rough: 0.05 }); scene.add(base); const F = await buildFit(); F.group.position.set(0, 0.40, 0); scene.add(F.group);
      const under = await buildBlock({ seed: 21, w: 1.25, h: 0.44, d: 0.80, n: 60 }); under.U.uMix.value = 1; under.U.uTint.value.set('#C9C6C0'); under.mesh.position.set(0, 0.18, 0); scene.add(under.mesh);
      const wall = await loadWall('street', { fresh: 0.35, lichen: 0.25, stain: 0.2 }); wall.mesh.position.set(3.0, -0.25, -6.2); wall.mesh.rotation.x = -0.05; scene.add(wall.mesh); wall.stones.forEach((q, i) => { const x = q.c[0], top = 2.0 + 1.2 * Math.sin(x * 0.5 + 0.4) + (rnd(i, 3) - 0.5) * 0.7; if (q.box[3] > top || q.box[0] < -12) wall.set(i, 0, -60, 0); }); wall.commit();
      const kit = buildPersonKit({ inca: true }), mk = (o) => { const p = kit.make({ skin: '#8E6A53', hair: '#120C08', trousers: '#5A3A26', soleC: '#3A2416', ...o }); scene.add(p.root); return p; };
      const m1 = mk({ sweater: '#E9DFCF', shoe: '#7A2F1E' }), m2 = mk({ sweater: '#8A6A50', shoe: '#3A2015', skin: '#7F5C47' }); const cm = cobbleMat(), pick = new THREE.Mesh(cobbleGeo(9, 30), cm); pick.castShadow = pick.receiveShadow = true; pick.scale.setScalar(0.062); scene.add(pick);
      const dust = await buildDust(4000), chips = buildChips(1500, new THREE.MeshStandardMaterial({ color: '#B0A393', roughness: 0.9 })); fitFx(dust, chips, F); scene.add(dust.done(), chips.mesh);
      scene.add(buildGrass(700, (i, q) => { const a = q() * 6.283, d = 4 + 14 * q(); return [Math.cos(a) * d, 0, Math.sin(a) * d, 0.2 + 0.25 * q()]; }, 5));
      return { scene, w, F, m1, m2, pick, dust, chips };
    },
    async quake() {
      const { scene, w } = await own(), move = new THREE.Group(); scene.add(move); const base = w.ground(140, 140, { rough: 0.04 }); move.add(base); const wall = await loadWall('bricks', { tint: '#D9D4CC', pivot: -0.3, edgeW: 0.03, lichen: 0.3, stain: 0.4 }); wall.mesh.position.y = 0.30; scene.add(wall.mesh);
      const plinth = await buildBlock({ seed: 31, w: 3.5, h: 0.5, d: 1.2, n: 70, scale: 1 }); plinth.U.uMix.value = 1; plinth.mesh.position.set(0, 0.05, -0.3); move.add(plinth.mesh);
      const buf = new Float32Array(await loadSim('bricks')), dust = await buildDust(3000), bars = []; for (let j = 1; j < 9; j++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.021), new THREE.MeshBasicMaterial({ color: new THREE.Color('#B3281F'), transparent: true, depthTest: false })); m.renderOrder = 6; m.position.set(0, 0.30 + j * 0.4 - 0.0017 * j, 0.02); move.add(m); bars.push(m); }
      for (let i = 0; i < 150; i++) { const T = lerp(SIM0 + 0.5, endOf('slide'), rnd(i, 1)), j = 1 + Math.floor(8 * rnd(i, 2)); dust.puff({ t: T, p: [(rnd(i, 3) - 0.5) * 2.6, 0.30 + j * 0.4, 0.0], dir: [0, -0.1, 0.7], n: 5, speed: 0.35, spread: 0.5, size: 0.05, life: 1.1, a: 0.22, box: [0.1, 0, 0] }); } scene.add(dust.done());
      scene.add(buildGrass(900, (i, q) => { const a = q() * 6.283, d = 5 + 14 * q(); return [Math.cos(a) * d, 0, Math.sin(a) * d, 0.2 + 0.25 * q()]; }, 5)); return { scene, w, wall, move, buf, dust, bars };
    },
    async church() {
      const { scene, w } = await own(), base = w.ground(160, 160, { rough: 0.02 }); scene.add(base); const C2 = await buildChurch(w); scene.add(C2.group); const paves = []; for (let i = -1; i < 2; i++) { const p = await loadWall('pave', { tint: '#D9CDBE', edgeW: 0.035, lichen: 0.3, stain: 0 }); p.mesh.rotation.x = -Math.PI / 2; p.mesh.position.set(i * 8.8, -0.012, 7.2); scene.add(p.mesh); const p2 = p.clone(); p2.rotation.x = -Math.PI / 2; p2.position.set(i * 8.8, -0.012, 14.0); scene.add(p2); }
      const dust = await buildDust(9000), chips = buildChips(2600, new THREE.MeshStandardMaterial({ color: '#8C735B', roughness: 0.95 })); churchFx(dust, chips, C2); scene.add(dust.done(), chips.mesh);
      const him = buildPersonKit().make({ sweater: '#6B4A33', trousers: '#2B211A', shoe: '#1E140E', skin: '#9A7257', hair: '#1A110C' }); scene.add(him.root); return { scene, w, C2, dust, chips, him };
    },
    async egg() {
      const { scene, w } = await own(), N = buildNest(); N.group.scale.setScalar(0.02); N.group.position.set(0, 0.06, 0); scene.add(N.group); const b = await buildBlock({ seed: 41, w: 1.1, h: 0.6, d: 0.8, n: 60 }); b.U.uMix.value = 1; b.U.uTint.value.set('#C6CBCD'); b.mesh.position.set(0, -0.30 + 0.008, 0); scene.add(b.mesh); const base = w.ground(140, 140, { rough: 0.05 }); base.position.y = -0.6; scene.add(base); return { scene, w, N };
    },
  };
  const SIM0 = A.shakes - 0.25, SPLIT = A.split - 0.02;
  const NEED = { hook: 'wall', home: 'wall', twelve: 'wall', jig: 'wall', city: 'city', giant: 'giant', noiron: 'yard', cobble: 'yard', pound: 'yard', rest: 'fit', dust: 'fit', deeper: 'fit', again: 'fit', egg: 'egg', slide: 'quake', lock: 'wall', grip: 'wall', church: 'church' };
  const set = async (n) => (S[n] ||= await B[n]());

  // ================================================================== the hook: the wall flies together
  const HC = V3(0.02, 2.95, 0);                                         // the middle of the twelve-angled stone
  const arrive = (i, st) => { const r = Math.hypot(st.c[0] - HC.x, (st.c[1] - HC.y) * 0.8); return i === 0 ? A.together + 0.06 : lerp(0.40, 1.52, clamp01(1 - r / 5.0)) + 0.10 * (rnd(i, 1) - 0.5); };
  function openness(u, i, st) { const T = arrive(i, st), s = T - lerp(1.05, 1.35, rnd(i, 2)), w0 = A.without - D - 0.1 + 0.5 * rnd(i, 3); const op = S01(u, w0, 0.02); const c = clamp01((u - s) / (T - s)); return op * (1 - c * c * (0.55 + 0.45 * c)); }
  const qa = new THREE.Quaternion(), ax = V3(0, 0, 1);
  function hookWall(u, w, jx = 0, jy = 0) {
    w.stones.forEach((st, i) => { const o = openness(u, i, st), dx = st.c[0] - HC.x, dy = st.c[1] - HC.y, b = Math.sin(u * 0.9 + i * 2.1) * 0.02 * o, T = arrive(i, st), k = u > T ? Math.exp(-(u - T) * 26) * Math.sin((u - T) * 90) * 0.006 : 0;
      const g = i === 0 ? 0 : 0.30, z = i === 0 ? 2.05 : 0.10 + 0.95 * rnd(i, 4) ** 1.6; ax.set(rnd(i, 5) - 0.5, rnd(i, 6) - 0.5, (rnd(i, 7) - 0.5) * 0.7).normalize(); qa.setFromAxisAngle(ax, o * (i === 0 ? 0.16 : 0.20) * (0.4 + rnd(i, 8)));
      const tr = jx ? Math.sin(u * 61 + i * 1.7) : 0, tr2 = jy ? Math.sin(u * 73 + i * 2.9) : 0; w.set(i, o * (dx * g) + jx * tr, o * (dy * g * 0.8 + (i === 0 ? 0.12 : 0.05)) + b + jy * tr2, o * z + k, qa); });
    w.commit();
  }
  const part = (t) => S01(t, A.nocem - 0.42, A.nocem + 0.30) * (1 - ramp(t, endOf('hook') - 0.34, endOf('hook') - 0.06, ease.in));
  const JX = 0.884, JY = 2.66;                                             // the joint that the blade tries
  /** where the joint runs at height y: the right-hand side of the twelve-angled stone */
  const jx = (y, w = S.wall?.hero) => { if (!w) return JX; let best = JX; const r = w.stones[0].ring; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; if (p[0] > 0.7 && q[0] > 0.7 && (p[1] - y) * (q[1] - y) <= 0 && p[1] !== q[1]) best = Math.max(best - 1e9 * (best === JX), lerp(p[0], q[0], (y - p[1]) / (q[1] - p[1]))); } return best; };
  function hookFx(w, dust, chips) {
    w.stones.forEach((st, i) => { const T = arrive(i, st), r = st.ring, m = Math.max(3, Math.round(r.length / 9)); for (let k = 0; k < m; k++) { const p = r[Math.floor(rnd(i, 20 + k) * r.length)]; dust.puff({ t: T, p: [p[0], p[1], -0.01], dir: [0.25 * (p[0] - st.c[0]), 0.25 * (p[1] - st.c[1]), 1], n: i === 0 ? 8 : 4, speed: i === 0 ? 1.5 : 1.1, spread: 0.6, size: i === 0 ? 0.17 : 0.15, life: 1.4, a: i === 0 ? 0.20 : 0.11, box: [0.16, 0.10, 0] }); }
      if (i < 40) chips.burst({ t: T, p: [st.c[0], st.box[1], 0], dir: [0, 0.2, 1], n: 3, speed: 0.9, size: 0.010, floor: 0, box: 0.2 }); });
    for (let k = 0; k < 26; k++) dust.puff({ t: A.struggles - 0.05 + k * 0.05, p: [JX, bladeY(A.struggles + k * 0.05), -0.02], dir: [-0.2, -0.3, 1], n: 2, speed: 0.10, spread: 0.6, size: 0.008, life: 0.7, a: 0.4 });
  }
  const qb = new THREE.Quaternion();
  const bladeY = (t) => JY - 0.045 + 0.085 * S01(t, A.struggles - 0.1, A.gaps + 0.1) + 0.0016 * Math.sin(t * 47) * lin(t, A.struggles, A.struggles + 0.1);
  function poseKnife(t, k) {
    const inn = ramp(t, A.evena - 0.15, A.blade + 0.12, ease.out), out = ramp(t, A.gaps + 0.22, A.gaps + 0.72, ease.in), d = 0.30 * (1 - inn) + 0.42 * out; k.group.visible = d < 0.7 && t > A.evena - 0.2 && t < A.nocem + 0.2; if (!k.group.visible) return;
    const press = S01(t, A.blade + 0.05, A.struggles + 0.1) * (1 - out), wob = Math.sin(t * 31) * 0.5 + Math.sin(t * 47 + 1) * 0.5;
    const y = bladeY(t), dir = V3(0.16, 0.05, 1).normalize(); k.group.position.set(jx(y), y, -0.0375).addScaledVector(dir, d - 0.003 * press * Math.max(0, wob));
    qb.setFromUnitVectors(V3(1, 0, 0), dir); k.group.quaternion.copy(qb); k.group.rotateX(0.03 * wob * press); k.U.uBend.value = -0.0085 * press * (0.72 + 0.28 * wob);
  }

  // ================================================================== the yard
  /** the blows of the pounding stone: one on each stressed word, then quicker until the block has its shape */
  const HITS = (() => { const h = [A.pound + 0.10, A.pound + 0.62, A.chip1 + 0.06, A.chip2 + 0.06], z = A.shape + 0.1; let t = h[3] + 0.42; while (t < z) { h.push(t); t += 0.27; } return h; })();
  /** a stone thrown up by its own rebound, held for a moment, and let fall: two parabolas; T is the time between two blows */
  const swing = (u, T) => { const r = Math.min(0.56 * T, 0.32), f = Math.min(0.44 * T, 0.25), v = Math.max(0, T - u); return Math.min(1, T / 0.45) * (u < r ? 1 - (1 - Math.max(0, u) / r) ** 2 : v < f ? 1 - (1 - v / f) ** 2 : 1); };
  const blow = (t, H, p0 = 0.5) => { let i = -1; while (i + 1 < H.length && H[i + 1] <= t) i++; const a = i < 0 ? H[0] - p0 : H[i], b = i + 1 < H.length ? H[i + 1] : a + p0; return { k: i, up: swing(t - a, b - a), since: t - a }; };   // up: 0 on the stone, 1 at the top of the swing
  const BG = (o, P = 0.72) => (t) => { return swing((((t + o) / P) % 1 + 1) % 1 * P, P); };
  const bg2 = BG(0.2), bg3 = BG(0.47, 0.80);
  const GONE = [A.noiron + 0.12, A.noiron + 1.0];
  function yardFx(dust, chips) {
    HITS.forEach((T, k) => { const x = 0.10 + 0.30 * (rnd(k, 1) - 0.5) - (k > 3 ? 0.2 * (rnd(k, 5) - 0.5) : 0), z = -0.02 + 0.18 * (rnd(k, 2) - 0.5); chips.burst({ t: T, p: [x, 0.80, z], dir: [0, 0.75, 0.55], n: k < 4 ? 44 : 34, speed: 2.2, spread: 0.85, size: 0.0085, floor: 0.0, box: 0.03 }); dust.puff({ t: T, p: [x, 0.81, z], dir: [0, 0.35, 0.3], n: 16, speed: 0.9, spread: 0.9, size: 0.055, life: 0.9, a: 0.30, box: [0.03, 0.0, 0.03] }); });
    for (let k = 4; k < HITS.length; k++) for (let j = 0; j < 7; j++) { const a = rnd(k, j) * 6.28; chips.burst({ t: HITS[k] + 0.1 * rnd(j, k), p: [0.6 * Math.cos(a), 0.35 + 0.4 * rnd(j, k + 1), 0.42 * Math.sin(a)], dir: [Math.cos(a), 0.3, Math.sin(a)], n: 5, speed: 1.1, size: 0.022, floor: 0, box: 0.08 }); dust.puff({ t: HITS[k], p: [0.6 * Math.cos(a), 0.45, 0.45 * Math.sin(a)], dir: [Math.cos(a), 0.2, Math.sin(a)], n: 3, speed: 0.6, size: 0.14, life: 1.2, a: 0.14 }); }
    for (let i = 0; i < 60; i++) dust.puff({ t: lerp(GONE[0], GONE[1], i / 60), p: [0.32 - 0.5 * i / 60, 0.80, 0.22], dir: [0.9, 0.35, 0.25], n: 3, speed: 0.5, spread: 0.35, size: 0.022, life: 0.9, a: 0.42, box: [0.05, 0.01, 0.03] });
    for (let i = 0; i < 14; i++) { const T = startOf('noiron') - 1 + i * 0.72 - 0.2; if (T < endOf('pound')) dust.puff({ t: T, p: [-2.42, 0.78, -2.95], dir: [0, 0.5, 0.4], n: 8, speed: 0.7, spread: 0.8, size: 0.09, life: 1.1, a: 0.22 }); }
  }
  const hl = V3(0, 0, 0), hr = V3(0, 0, 0), pl = V3(1, -0.5, -0.5), pr = V3(-1, -0.5, -0.5);
  /** a mason bent over a block at (x, z), turned by ry, holding the cobble `cob` in both hands; he bends as far as his arms need */
  function mason(p, t, x, z, ry, bend0, cob, { size = 0.09, look = 0.25, step = 0.18 } = {}) {
    const R0 = size / p.root.scale.x, W = [V3(0, 0, 0), V3(0, 0, 0)], D = [V3(0, 0, 0), V3(0, 0, 0)], F = [V3(0, 0, 0), V3(0, 0, 0)], arm = p.bones.foreArmL.position.length() + p.bones.handL.position.length();
    // the palms close on the stone from both sides, a little behind it, with the fingers running forward along it
    const stand = (bend) => {
      pose(p, t, { idle: 0.6 }); p.root.position.set(x, 0, z); p.root.rotation.y = ry; p.bones.pelvis.position.z -= bend * 0.10; p.bones.pelvis.rotateX(bend * 0.45); p.bones.spine.rotateX(bend * 0.35); p.bones.chest.rotateX(bend * 0.25); p.bones.head.rotateX(-bend * 0.25 + look); for (const [s, k] of [['L', 1], ['R', -1]]) { p.bones['thigh' + s].rotateX(-bend * 0.45 + k * step); p.bones['shin' + s].rotateX(k > 0 ? 0.10 : 0.06); p.bones['thigh' + s].rotateZ(k * 0.06); }
      p.root.updateMatrixWorld(true); const C = p.root.worldToLocal(hl.copy(cob)); let far = -1;
      [1, -1].forEach((k, n) => { D[n].set(k, -0.12, -0.42).normalize(); F[n].set(-0.42 * k, -0.30, 1).normalize(); W[n].copy(C).addScaledVector(D[n], R0 * 0.97 + 0.014).addScaledVector(F[n], -0.062); far = Math.max(far, p.root.worldToLocal(p.bones[k > 0 ? 'upperArmL' : 'upperArmR'].getWorldPosition(hr)).distanceTo(W[n]) - 0.985 * arm); }); return far; };
    if (stand(bend0) > 0) { let a = bend0, b = bend0 + 0.45; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (stand(m) > 0) a = m; else b = m; } stand(b); }
    [1, -1].forEach((k, n) => armTo(p, k, { p: W[n].toArray(), f: F[n].toArray(), n: D[n].clone().negate().toArray() }));
  }

  // ================================================================== fitting one stone to another
  const BED = 0.40 + BH;                                                          // the height of the bed's rim
  const { LV, REST, POUND, SPOT } = (() => {
    let L0 = -1; for (let i = 0; i <= 60; i++) for (let j = 0; j <= 40; j++) { const x = (i / 30 - 1) * (FW / 2 - 0.016), z = (j / 20 - 1) * (FD / 2 - 0.016); L0 = Math.max(L0, hB(x, z) - hT(x, z)); }
    const lv = [1, 0.80, 0.58, 0.36, 0.16, 0].map((k) => k * L0);              // the level after each round of pounding
    // [touch-down, lift-off]: the first test, then quicker and quicker until it sits
    const t0 = A.again + 0.05, t1 = A.sat + 0.06, n = 4, w = [1.25, 1.0, 0.85, 0.72], W = w.reduce((a, b) => a + b, 0), rest = [[A.rested + 0.34, A.lifted + 0.02]], pound = [[A.pound2 + 0.12, A.pound2 + 0.62, A.pound2 + 1.10, A.deeper + 0.10]]; let t = t0;
    for (let k = 0; k < n; k++) { const d = (t1 - t0) * w[k] / W; if (k < n - 1) { rest.push([t + d * 0.30, t + d * 0.44]); pound.push([t + d * 0.74, t + d * 0.86, t + d * 0.98]); } else rest.push([t1, 1e9]); t += d; }
    const best = [0, ...SPOTS[0]]; return { LV: lv, REST: rest, POUND: pound, SPOT: best }; })();
  /** how high the upper block hangs above its resting place, the bed's level and the level of the last test */
  function fitState(t) {
    let L = LV[0], C = 1, lift = 1; POUND.forEach((P, k) => { const i = P.filter((T) => t >= T).length; if (i) L = lerp(LV[k], LV[k + 1], i / P.length); }); REST.forEach((r, k) => { if (t >= r[0]) C = Math.min(LV[k], LV[LV.length - 1] + (k === REST.length - 1 ? 0 : 1)); });
    const H = 0.40, n = REST.length; let k = 0; while (k + 1 < n && t > (REST[k][1] + REST[k + 1][0]) / 2) k++; const [a, b] = REST[k], Lk = LV[k === n - 1 ? n : k]; const fast = k > 0 ? 0.30 : 0.95, up = k > 0 ? 0.28 : 0.85, h = k > 0 ? 0.20 : H; let y = t < a ? h * (1 - ease.in(clamp01((t - a + fast) / fast))) : t < b ? 0 : h * ease.inOut(clamp01((t - b) / up)); if (t > a && t < a + 0.25) y += 0.0025 * Math.exp(-(t - a) * 22) * Math.abs(Math.sin((t - a) * 60));
    return { L, C, y: y + (y > 0.0005 ? Math.max(L, Lk) : Lk), k };
  }
  function fitFx(dust, chips, F) {
    REST.forEach(([T], k) => { const n = k === 0 ? 46 : k === REST.length - 1 ? 60 : 24; for (let i = 0; i < n; i++) { const s = rnd(i, k) < 0.5 ? 1 : -1, x = (rnd(i, k + 9) - 0.5) * FW, fr = rnd(i, k + 3) < 0.75; dust.puff({ t: T, p: fr ? [x, BED + hT(x, FD / 2) + 0.004, FD / 2] : [s * FW / 2, BED, (rnd(i, 5) - 0.5) * FD], dir: fr ? [0.3 * s * rnd(i, 7), 0.10, 1] : [s, 0.10, 0.2], n: 4, speed: k ? 0.40 : 0.55, spread: 0.25, size: 0.022, life: 0.9, a: 0.30, drag: 4 }); } });
    POUND.forEach((P, k) => P.forEach((T, j) => { const [x, z] = spotAt(k, j); chips.burst({ t: T, p: [x, BED + hB(x, z) + 0.01, z], dir: [0, 0.8, 0.45], n: k ? 14 : 34, speed: 1.35, spread: 0.8, size: 0.0048, floor: BED - 0.035, box: 0.018 }); dust.puff({ t: T, p: [x, BED + hB(x, z) + 0.012, z], dir: [0, 0.45, 0.25], n: k ? 9 : 18, speed: 0.55, spread: 0.9, size: 0.026, life: 0.8, a: 0.32, box: [0.02, 0, 0.02] }); }));
  }
  const spotAt = (k, j) => (k === 0 ? [SPOT[1] + 0.022 * (rnd(j, 71) - 0.5), SPOT[2] + 0.022 * (rnd(j, 72) - 0.5)] : [(rnd(k * 5 + j, 73) - 0.5) * 0.55, (rnd(k * 5 + j, 74) - 0.5) * 0.26]);
  /** a mason who steadies the hanging block with both hands on its end (side = +1 right, -1 left) */
  function steady(p, t, side, y) {
    const b = 0.42 - 0.22 * clamp01((y - BED) / 0.4); pose(p, t, { idle: 0.6 }); p.root.position.set(side * 0.93, 0, 0.03); p.root.rotation.y = -side * Math.PI / 2; p.bones.pelvis.rotateX(b * 0.5); p.bones.spine.rotateX(b * 0.4); p.bones.chest.rotateX(b * 0.2); p.bones.head.rotateX(0.10); for (const [s, k] of [['L', 1], ['R', -1]]) { p.bones['thigh' + s].rotateX(-b * 0.5 + k * 0.22); p.bones['shin' + s].rotateX(0.08); }
    p.root.updateMatrixWorld(true); const x = side * (FW / 2 + 0.050), h = y + 0.13; reach(p, 'L', hl.set(x, h, 0.03 - side * -0.13), pl.set(side * 0.5, -0.5, side * 1)); reach(p, 'R', hr.set(x, h, 0.03 - side * 0.13), pr.set(side * 0.5, -0.5, -side * 1)); for (const s of ['L', 'R']) p.bones['hand' + s].rotateX(-0.75);
  }

  // ================================================================== the walls: twelve corners, the ripple, the lines that lead nowhere
  const nbr = (w) => { if (w.nbr) return w.nbr; const R0 = w.stones[0].ring, L = []; w.stones.forEach((q, i) => { if (!i) return; if (q.ring.some((p) => R0.some((r) => Math.abs(p[0] - r[0]) + Math.abs(p[1] - r[1]) < 0.045))) L.push([Math.atan2(q.c[0] - HC.x, q.c[1] - HC.y), i]); }); return (w.nbr = L.sort((a, b) => a[0] - b[0]).map((q) => q[1])); };
  function twelveWall(t, w) { w.reset(); const L = nbr(w), n = L.length; L.forEach((i, k) => { const q = w.stones[i], dx = q.c[0] - HC.x, dy = q.c[1] - HC.y, l = Math.sqrt(dx * dx + dy * dy), T = lerp(A.shaped + 0.10, A.one1 + 0.08, k / (n - 1)), o = S01(t, A.neigh - 0.35, A.neigh + 0.20) * (1 - clamp01((t - T + 0.26) / 0.26) ** 2.2), b = t > T ? Math.exp(-(t - T) * 26) * Math.sin((t - T) * 90) * 0.006 : 0; w.set(i, dx / l * 0.16 * o, dy / l * 0.16 * o, 0.11 * o + b); }); const p = S01(t, startOf('twelve') + 0.1, A.twelve12 + 0.1) * (1 - S01(t, A.one1 + 0.05, A.one1 + 0.35)); w.set(0, 0, 0, 0.05 * p); w.commit(); }
  function jigWall(t, w) { const a = startOf('jig'), b = endOf('jig'); w.stones.forEach((q, i) => { const d = (q.c[0] + 4.2) * 0.62 + (q.c[1] - 3) * 0.18, u = (t - a + 0.15) * 2.05 - d, k = u > 0 && u < 1 ? Math.sin(Math.PI * u) ** 2 : 0; w.set(i, 0, 0, 0.15 * k); }); w.commit(); }
  /** straight bed joints of the jigsaw wall, each followed until it runs into the middle of a stone */
  function deadEnds(w) {
    if (w.dead) return w.dead; const inside = (x, y, q) => { let c = false; const r = q.ring; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > y) !== (r[j][1] > y) && x < (r[j][0] - r[i][0]) * (y - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; }, dist = (x, y, q) => q.ring.reduce((m, p) => Math.min(m, Math.hypot(p[0] - x, p[1] - y)), 9), C2 = [];
    w.stones.forEach((q) => { const N = q.nodes; N.forEach((p, k) => { const r = N[(k + 1) % N.length], [a, b] = p[0] < r[0] ? [p, r] : [r, p], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.42 || Math.abs(b[1] - a[1]) > 0.30 * L || a[0] < -1.7 || b[0] > 1.5 || a[1] < 1.35 || a[1] > 4.7) return; const ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L, e = [b[0] + ux * 0.16, b[1] + uy * 0.16], hit = w.stones.findIndex((s) => inside(e[0], e[1], s)); if (hit < 0 || dist(e[0], e[1], w.stones[hit]) < 0.06) return; C2.push({ a, b: e, L: L + 0.16, hit, ang: Math.atan2(uy, ux) }); }); });
    C2.sort((p, q) => q.L - p.L); const out = []; for (const c of C2) if (out.every((o) => Math.abs(o.a[1] - c.a[1]) > 0.22 || o.a[0] > c.b[0] + 0.1 || c.a[0] > o.b[0] + 0.1) && !out.some((o) => o.hit === c.hit)) out.push(c); return (w.dead = out.slice(0, 5).sort((p, q) => q.a[1] - p.a[1]));
  }
  function buildBars(w, scene) { const red = () => new THREE.MeshBasicMaterial({ color: new THREE.Color('#B3281F'), transparent: true, depthTest: false }); return deadEnds(w).map((d) => { const g = new THREE.Group(), l = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.026), red()), s = new THREE.Mesh(new THREE.PlaneGeometry(0.030, 0.20), red()); l.renderOrder = s.renderOrder = 6; g.add(l, s); g.position.set(d.a[0], d.a[1], 0.05); g.rotation.z = d.ang; g.visible = false; scene.add(g); return { g, l, s, d }; }); }
  const lockT = (k, n) => lerp(A.whilet + 0.05, A.follow - 0.05, k / Math.max(1, n - 1));
  function lockWall(t, w, bars) { w.reset(); const n = bars.length; bars.forEach((b, k) => { const T = lockT(k, n), u = clamp01((t - T) / 0.42), L = b.d.L, p = 1 - (1 - u) ** 2; b.g.visible = u > 0; b.l.scale.x = Math.max(1e-3, L * p); b.l.position.x = L * p / 2; b.s.position.x = L; b.s.scale.y = S01(t, T + 0.36, T + 0.46); b.s.visible = b.s.scale.y > 0; const h = t > T + 0.38 ? Math.exp(-(t - T - 0.38) * 9) : 0; w.set(b.d.hit, 0.010 * h, 0, 0.05 * S01(t, T + 0.30, T + 0.42) + 0.02 * h); }); w.commit(); }
  /** the wall in the shaking: every stone rocks a little against its neighbours as the wave goes by (exaggerated), and it dies away */
  /** the last shot: days go by, the sun swings over the wall twice and comes back to where the hook has it */
  // in the close-up the sun looks into the joint, so it shows where the stones touch instead of a black groove
  const [SX, SY, SZ] = [-0.45, 0.50, 0.95], sunIn = (k) => [lerp(-0.78, SX, k), lerp(0.58, SY, k), lerp(0.52, SZ, k)];
  const daySun = (t) => { const f = 6.28319 * 2 * S01(t, startOf('home') - 0.25, A.without - 0.12), c = Math.cos(f); return [-0.78 * c, 0.58 + 0.16 * (1 - c), 0.52 - 0.10 * (1 - c)]; };
  const quakeEnv = (t) => S01(t, startOf('grip') - 0.02, startOf('grip') + 0.25) * (1 - 0.94 * S01(t, A.soaks - 0.1, A.shaking + 0.35));
  function gripWall(t, w) { const e = quakeEnv(t), f = 6.283 * 2.6; w.stones.forEach((q, i) => { const p = f * t - q.c[0] * 1.6 - q.c[1] * 0.5 + 1.3 * (rnd(i, 31) - 0.5), a = 0.75 + 0.5 * rnd(i, 32); qa.setFromAxisAngle(ax.set(0, 0, 1), e * a * 0.0065 * Math.sin(p * 0.97 + i)); w.set(i, e * a * 0.011 * Math.sin(p), e * a * 0.0040 * Math.sin(p * 1.31 + 2 * i), e * a * 0.008 * Math.sin(p * 0.83 + 1.7 * i), qa); }); w.commit(); }
  function gripFx(w, dust) { for (let i = 0; i < 420; i++) { const q = w.stones[Math.floor(rnd(i, 41) * w.N)], p = q.ring[Math.floor(rnd(i, 42) * q.ring.length)]; if (Math.abs(p[0] - 0.5) > 1.8 || Math.abs(p[1] - 2.8) > 1.9) continue; const T = lerp(startOf('grip') + 0.1, A.shaking, rnd(i, 43) ** 1.3); dust.puff({ t: T, p: [p[0], p[1], -0.02], dir: [0, -0.35, 0.8], n: 4, speed: 0.30, spread: 0.5, size: 0.035, life: 1.0, a: 0.30, box: [0.05, 0.02, 0] }); } }
  function churchFx(dust, chips, C2) {
    C2.stones.forEach((q, i) => { const r = C2.rel[i]; if (r < 0) return; const T = SPLIT + r, [x, y] = q.c; dust.puff({ t: T, p: [x, y, 0.05], dir: [0, 0, 1], n: 6, speed: 1.2, spread: 0.7, size: 0.30, life: 1.8, a: 0.24, box: [0.3, 0.3, 0.1] }); const th = Math.sqrt(2 * Math.max(0.2, y) / 9.81); dust.puff({ t: T + th, p: [x * 1.08, 0.3, 1.0 + 0.25 * y], dir: [0.15 * x, i % 2 ? 1.5 : 0.5, 0.5], n: 13, speed: 2.4, spread: 0.7, size: 0.80, life: 2.5, a: 0.25, drag: 1.7, box: [0.5, 0.2, 0.5], dt: 0.12 }); chips.burst({ t: T, p: [x, y, 0.1], dir: [0, 0.1, 0.8], n: 11, speed: 1.7, size: 0.075, floor: 0, box: 0.3 }); });
    for (let i = 0; i < 60; i++) dust.puff({ t: A.quake50 + 0.4 * rnd(i, 1), p: [(rnd(i, 2) - 0.5) * 12, 1 + 6 * rnd(i, 3), 0.05], dir: [0, -0.4, 0.4], n: 3, speed: 0.6, spread: 0.4, size: 0.12, life: 1.2, a: 0.2 });
    for (let i = 0; i < 50; i++) dust.puff({ t: SPLIT + 3 + 3.5 * rnd(i, 4), p: [(rnd(i, 5) - 0.5) * 10, 0.6 + 1.5 * rnd(i, 6), 1.5 + 3 * rnd(i, 7)], dir: [0.6, 0.15, 0], n: 3, speed: 0.5, spread: 0.4, size: 1.0, life: 3, a: 0.05, drag: 0.6 });
  }

  // ================================================================== cameras
  function cameraFor(s, t) {
    const a = startOf(s), b = endOf(s);
    switch (s) {
      case 'hook': case 'home': { const u = s === 'home' ? t - D : t, hit = (T, k) => (u > T ? Math.exp(-(u - T) * 9) * Math.sin((u - T) * 60) * k : 0), sh = hit(A.together + 0.06, 0.028) + hit(1.25, 0.010);
        const c = spline(u, [[-5.4, 2.9, 1.25, 6.2, 0.4, 3.1, 0, 44], [-2.4, 2.0, 1.55, 8.4, 0.1, 3.3, 0, 42], [0, 1.0, 1.75, 9.6, 0.0, 3.05, 0, 41], [1.5, 0.75, 2.1, 7.7, 0.05, 2.95, 0, 40], [2.35, 0.80, 2.5, 4.4, 0.45, 2.80, 0, 38], [3.30, JX - 0.38, JY + 0.12, 0.72, JX + 0.02, JY, 0, 31], [A.struggles, JX - 0.42, JY + 0.09, 0.56, JX + 0.022, JY + 0.002, 0.01, 29], [A.gaps, JX - 0.40, JY + 0.10, 0.50, JX + 0.018, JY + 0.018, 0.01, 28], [A.nocem + 0.05, JX - 0.95, JY + 0.22, 2.35, JX - 0.34, JY + 0.05, 0, 38], [endOf('hook'), JX - 0.75, JY + 0.24, 2.85, JX - 0.42, JY + 0.08, 0, 38]]);
        c.pos.y += sh; c.tgt.y += sh * 0.6; return c; }
      case 'city': return spline(t, [[a, 3.4, 1.55, 2.6, -1.5, 2.1, 0.4, 46], [lerp(a, b, 0.5), 5.0, 1.6, 2.9, -2.2, 2.7, 0.6, 50], [b, 6.6, 1.7, 3.1, -2.8, 3.3, 0.8, 52]]);
      case 'giant': return spline(t, [[a, -5.5, 1.25, 11.5, 1.0, 3.2, 0, 50], [lerp(a, b, 0.55), -3.2, 1.9, 14.0, 0.8, 4.6, 0, 52], [b, -1.4, 2.9, 16.0, 0.6, 5.6, 0, 53]]);
      case 'noiron': return spline(t, [[a, 0.62, 1.16, 1.02, -0.06, 0.93, 0.05, 44], [b, 0.36, 1.08, 0.95, -0.08, 0.95, 0.0, 44]]);
      case 'cobble': return spline(t, [[a, 2.05, 0.95, 2.75, 1.25, 0.66, 1.0, 42], [A.river, 1.95, 1.05, 2.85, 1.20, 0.95, 0.9, 43], [b, 1.80, 1.15, 2.95, 1.12, 1.12, 0.8, 43]]);
      case 'pound': return spline(t, [[a, 1.05, 1.30, 2.10, 0.05, 1.12, -0.1, 42], [A.chip1, 0.80, 1.18, 1.75, 0.06, 1.02, -0.05, 41], [A.chip2 + 0.3, 0.80, 1.16, 1.75, 0.05, 0.98, -0.05, 41], [A.until1 + 0.5, 1.45, 1.35, 2.7, 0.0, 0.62, 0, 40], [b, 1.75, 1.35, 3.0, 0.0, 0.60, 0, 40]]);
      case 'rest': return spline(t, [[a, 1.15, 1.30, 4.60, 0.0, 1.06, 0, 42], [A.rested + 0.4, 0.70, 1.12, 3.90, 0.0, 0.98, 0, 41], [b, 0.35, 1.22, 3.30, 0.0, 1.00, 0, 40]]);
      case 'dust': return spline(t, [[a, 1.02, 1.62, 0.34, 0.02, 0.77, 0.02, 40], [A.crushed, 0.86, 1.52, 0.26, 0.04, 0.78, 0.0, 40], [b, 0.80, 1.36, 0.20, 0.10, 0.78, -0.01, 39]]);
      case 'deeper': return spline(t, [[a, 1.02, 1.22, 0.92, 0.10, 0.90, -0.12, 42], [b, 0.88, 1.12, 0.82, 0.14, 0.86, -0.08, 41]]);
      case 'again': return spline(t, [[a, 0.55, 1.02, 2.05, 0.0, 0.93, 0, 38], [A.topstone, 0.34, 0.96, 1.75, 0.0, 0.88, 0, 38], [b, 0.12, 0.90, 1.25, 0.0, 0.82, 0, 37]]);
      case 'twelve': return spline(t, [[a, 0.9, 2.3, 7.4, 0.02, 2.86, 0, 40], [A.corners, 0.35, 2.55, 6.4, 0.02, 2.82, 0, 40], [b, -0.35, 2.7, 5.9, 0.02, 2.82, 0, 40]]);
      case 'egg': return spline(t, [[a, 0.16, 0.36, 0.52, 0, 0.09, 0, 34], [b, 0.10, 0.30, 0.42, 0, 0.09, 0, 34]]);
      case 'jig': return spline(t, [[a, -3.4, 2.1, 1.9, -0.6, 3.0, 0, 48], [lerp(a, b, 0.5), -1.6, 2.4, 2.6, 0.9, 3.2, 0, 48], [b, 0.4, 2.6, 3.6, 1.6, 3.2, 0, 48]]);
      case 'slide': return spline(t, [[a, 1.5, 1.45, 7.6, 0, 2.15, 0, 43], [A.slide, 1.0, 1.7, 7.2, 0, 2.15, 0, 43], [b, 0.4, 1.9, 6.9, 0.0, 2.15, 0, 43]]);
      case 'lock': return spline(t, [[a, -0.5, 2.6, 6.9, -0.05, 2.95, 0, 40], [b, 0.1, 2.8, 5.9, -0.05, 2.95, 0, 40]]);
      case 'grip': return spline(t, [[a, 0.1, 2.7, 4.6, 0.3, 2.85, 0, 42], [A.grip + 0.25, 0.25, 2.75, 2.7, 0.6, 2.7, 0, 41], [A.friction + 0.3, 0.30, 2.82, 1.55, 0.80, 2.64, 0, 40], [b, 0.36, 2.80, 1.35, 0.82, 2.62, 0, 40]]);
      case 'church': { const c = spline(t, [[a, 1.6, 1.7, 15.5, 0.1, 4.35, 0, 46], [A.split + 0.4, 1.0, 1.7, 15.0, 0.0, 4.25, 0, 46], [A.oldinca, -0.7, 1.8, 12.6, 0.0, 3.3, 0, 45], [A.came, -2.9, 2.1, 8.6, 0.3, 2.5, 0, 44], [b, -3.6, 2.25, 7.0, 0.7, 2.45, 0, 44]]); const e = S01(t, A.quake50 - 0.05, A.quake50 + 0.2) * Math.exp(-Math.max(0, t - A.split - 0.8) * 1.3) * 0.05; c.pos.x += e * Math.sin(t * 41); c.pos.y += e * Math.sin(t * 53 + 1); c.tgt.x += e * 0.8 * Math.sin(t * 41 + 0.4); c.tgt.y += e * 0.8 * Math.sin(t * 53 + 1.3); return c; }
      default: return C(0.6, 1.9, 8, 0, 3, 0, 40);
    }
  }

  // ================================================================== overlays
  const el = { blade: ov.el('NOT EVEN<br>A BLADE', 't title'), cem: ov.el('NO CEMENT', 't title'), yr: ov.el('1450', 't title plq'), y500: ov.el('500+ YEARS', 't title plq'), cusco: ov.el('CUSCO, PERU', 't pill'), t100: ov.el('100+<br>TONNES', 't title plq'), sacs: ov.el('SACSAYHUAMÁN', 't pill'),
    twelve: ov.el('12 CORNERS', 't title plq'), iron: ov.el('NO IRON TOOLS', 't mid2 plq'), river: ov.el('RIVER STONES', 't mid plq'), tryf: ov.el('TRY THE FIT', 't mid plq'), dustT: ov.el('CRUSHED DUST', 't mid plq'), touch: ov.el('= TOUCHING', 't mid plq'), tight: ov.el('A TIGHT FIT', 't mid plq'), jig: ov.el('A STONE<br>JIGSAW', 't title plq'),
    square: ov.el('SQUARE BLOCKS', 't mid2 plq'), sim: ov.el('PHYSICS MODEL', 't pill'), noline: ov.el('NO STRAIGHT LINE', 't mid2 plq'), fric: ov.el('FRICTION', 't title plq'), exag: ov.el('MOVEMENT EXAGGERATED', 't pill'), santo: ov.el('SANTO DOMINGO, CUSCO', 't pill'), y1950: ov.el('1950', 't big plq'), cori: ov.el('INCA TEMPLE OF CORICANCHA', 't pill'), stand: ov.el('STILL<br>STANDING', 't title plq'), cent: ov.el('5 CENTURIES', 't title plq') };
  const put = (k, x, y, o, anchor = 'c', dy = 0) => { ov.place(el[k], x, y, { anchor, opacity: o, dy }); };
  const outl = [ov.line('rgba(40,22,12,0.75)', 17), ov.line('#F3ECE0', 8)], dots = [], nums = []; for (let i = 0; i < 12; i++) { dots.push([ov.dot('#5A3420', 19), ov.dot('#F3ECE0', 13)]); nums.push(ov.el(String(i + 1), 't num')); }
  /** from corner i of an outline, the direction that points into the stone, halfway between its two edges */
  const inward = (R, i) => { const n = R.length, c = R[i], a = R[(i + 5) % n], b = R[(i - 5 + n) % n], u = (p) => { const x = p[0] - c[0], y = p[1] - c[1], l = Math.hypot(x, y); return [x / l, y / l]; }, p = u(a), q = u(b); let x = p[0] + q[0], y = p[1] + q[1], l = Math.hypot(x, y) || 1; x /= l; y /= l; let ins = false; const X = c[0] + x * 0.05, Y = c[1] + y * 0.05; for (let k = 0, j = n - 1; k < n; j = k++) if ((R[k][1] > Y) !== (R[j][1] > Y) && X < (R[j][0] - R[k][0]) * (Y - R[k][1]) / (R[j][1] - R[k][1]) + R[k][0]) ins = !ins; return ins ? [x, y] : [-x, -y]; };
  /** the outline of the twelve-angled stone draws itself, corner by corner */
  function twelveLines(t) {
    const w = S.wall?.hero, show = shotAt(t) === 'twelve' && w; outl.forEach((l) => (l.style.opacity = 0)); dots.forEach((d) => d.forEach((c) => (c.style.opacity = 0))); nums.forEach((n) => (n.style.opacity = 0)); if (!show) return 0;
    const T0 = A.twelve12 - 0.55, T1 = A.corners + 0.45, u = clamp01((t - T0) / (T1 - T0)), fo = 1 - S01(t, A.neigh - 0.45, A.neigh - 0.1); if (u <= 0 || fo <= 0) return u > 0 ? 12 : 0; const R = w.stones[0].ring, C0 = w.corners, n = R.length, idx = C0.map((c) => { let b = 0, m = 9; R.forEach((p, i) => { const d = Math.hypot(p[0] - c[0], p[1] - c[1]); if (d < m) { m = d; b = i; } }); return b; }); camera.updateMatrixWorld();
    const st0 = idx[0], P = (i) => toScreen(V3(R[i % n][0], R[i % n][1], 0.06), camera), order = C0.map((c, i) => [((idx[i] - st0) % n + n) % n, i]).sort((p, q) => p[0] - q[0]), f = u * n, pts = []; for (let i = 0; i <= Math.min(n, Math.floor(f)); i++) { const p = P(st0 + i); pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`); } if (f < n) { const a = P(st0 + Math.floor(f)), b = P(st0 + Math.floor(f) + 1), k = f - Math.floor(f); pts.push(`${lerp(a.x, b.x, k).toFixed(1)},${lerp(a.y, b.y, k).toFixed(1)}`); }
    outl.forEach((l) => { l.setAttribute('points', pts.join(' ')); l.style.opacity = fo; }); let cnt = 0; const c0 = toScreen(V3(HC.x, 2.68, 0), camera); order.forEach(([o, i], k) => { const Tk = o / n, v = clamp01((u - Tk) * 7); if (u < Tk) return; cnt++; const p = toScreen(V3(C0[i][0], C0[i][1], 0.06), camera), s = v < 1 ? 1 + 0.9 * Math.sin(Math.PI * v) : 1; dots[k].forEach((c, j) => { c.setAttribute('cx', p.x.toFixed(1)); c.setAttribute('cy', p.y.toFixed(1)); c.setAttribute('r', ((j ? 13 : 19) * s).toFixed(1)); c.style.opacity = fo; });
      const [dx, dy] = inward(R, idx[i]); ov.place(nums[k], p.x + dx * 60, p.y - dy * 60, { anchor: 'c', opacity: fo * Math.min(1, v * 2) }); }); return cnt;
  }
  function overlays(t) {
    const s = shotAt(t), rise = (o) => 26 * (1 - o), e = endOf(s); for (const k in el) el[k].style.opacity = 0; const n12 = twelveLines(t);
    const T = (k, a, b, x, y, f = 0.2) => { const o = fadeWin(t, a, b, f); if (o > 0) put(k, x, y, o, 'c', rise(o)); return o; };
    if (s === 'hook') { T('blade', A.blade - 0.1, A.gaps + 0.45, 540, 420); T('cem', A.nocem - 0.05, e - 0.02, 540, 420); }
    if (s === 'city') { const y = Math.round(lerp(1450, 2026, lin(t, A.stood - 0.1, A.y500 - 0.12) ** 0.8)); if (el.yr.textContent !== String(y)) el.yr.textContent = y; T('yr', A.stood - 0.35, A.y500 - 0.02, 540, 420, 0.15); T('y500', A.y500 - 0.05, e + 0.3, 540, 420, 0.15); T('cusco', A.cusco - 0.1, e + 0.3, 540, 560); }
    if (s === 'giant') { T('t100', A.t100 - 0.1, e + 0.3, 540, 440); T('sacs', A.biggest - 0.1, e + 0.3, 540, 640); }
    if (s === 'twelve') { if (n12 && el.twelve.textContent !== n12 + (n12 > 1 ? ' CORNERS' : ' CORNER')) el.twelve.textContent = n12 + (n12 > 1 ? ' CORNERS' : ' CORNER'); if (n12) T('twelve', A.twelve12 - 0.55, A.neigh + 0.2, 540, 400, 0.15); }
    if (s === 'noiron') T('iron', A.noiron - 0.1, e + 0.3, 540, 300); if (s === 'cobble') T('river', A.river - 0.1, e + 0.3, 540, 1560);
    if (s === 'rest') T('tryf', A.rested - 0.05, A.lifted - 0.1, 540, 400); if (s === 'dust') { T('dustT', A.crushed - 0.1, e + 0.3, 540, 340); T('touch', A.touching - 0.05, e + 0.3, 540, 480); } if (s === 'again') T('tight', A.sat + 0.05, e + 0.3, 540, 380);
    if (s === 'jig') T('jig', A.jigsaw - 0.1, A.beaut - 0.1, 540, 420); if (s === 'slide') { T('square', A.square - 0.1, e + 0.3, 540, 290); T('sim', startOf(s) + 0.2, e + 0.3, 540, 1600); } if (s === 'lock') T('noline', A.nostr - 0.1, e + 0.3, 540, 340);
    if (s === 'grip') { T('fric', A.friction - 0.1, A.shaking + 0.25, 540, 420); T('exag', startOf(s) + 0.15, e + 0.3, 540, 1600); } if (s === 'church') { T('santo', startOf(s) + 0.05, A.oldinca - 0.3, 540, 1600); T('y1950', A.y1950 - 0.1, A.hidden, 540, 420); T('cori', A.hidden - 0.1, e + 0.3, 540, 1600); T('stand', A.still - 0.1, e + 0.3, 540, 420); }
    if (s === 'home') T('cent', A.five - 0.1, A.shakingg_e + 0.1, 540, 420);
  }

  // ================================================================== one frame
  let cur = null, sNow = 'hook', dof = null;
  const LAST = {};
  async function update(t, { sub = false, frameT = t } = {}) {
    const pt0 = performance.now();
    const s = shotAt(frameT), a = startOf(s); sNow = s; cur = await set(NEED[s]); st.scene = cur.scene; WU.uT.value = t; dof = null;
    LAST.scene = st.scene; LAST.t = t; LAST.ms = performance.now() - pt0;
    let c = cameraFor(s, t);
    if (NEED[s] === 'wall') {
      const { w, hero, knife, dust, chips, her, bars } = cur, u = s === 'home' ? t - D : t; knife.group.visible = false; hero.U.uDetail.value = 0; hero.U.uEdgeW.value = 0.05; her.root.visible = false; bars.forEach((b) => (b.g.visible = false));
      if (s === 'hook' || s === 'home') {
        const tremble = s === 'home' ? S01(t, A.shakingg - 0.5, A.shakingg) * (1 - S01(t, A.without - 0.3, A.without + 0.1)) : 0; hookWall(u, hero, 0.004 * tremble, 0.003 * tremble);
        if (s === 'hook' && t > 2.6) { const o = part(t); poseKnife(t, knife); if (o > 0) { hero.stones.forEach((q, i) => { const dx = q.c[0] - JX, dy = q.c[1] - JY; if (Math.abs(dx) < 3 && Math.abs(dy) < 3) hero.set(i, o * dx * 0.15, o * dy * 0.13, i === 0 ? 0.05 * o : 0); }); hero.commit(); } }
        if (u < 2.9) { her.root.visible = true; her.root.position.set(-0.82, 0, 3.1); her.root.rotation.y = Math.PI - 0.22; pose(her, u + 20, { idle: 1, breath: 0.4 * Math.sin(u * 1.6) }); her.bones.head.rotateX(-0.34); her.bones.chest.rotateX(-0.05); her.root.updateMatrixWorld(true); }
        const m = S01(u, 2.2, 3.3) * (1 - 0.75 * S01(u, A.gaps + 0.3, A.nocem)); hero.U.uDetail.value = m; w.light('late', lerp(0, JX, m), lerp(3.4, JY, m), 0, lerp(5.4, 0.62, m), { i: lerp(7.0, 5.0, m), a: 1.7, sun: s === 'home' ? daySun(t) : sunIn(m) }); hero.U.uEdgeW.value = lerp(0.05, 0.007, m); dust.update(u); chips.update(u); if (m > 0.4 && t < A.nocem - 0.4) dof = { focus: c.pos.distanceTo(V3(JX, JY, 0)), range: 0.22, max: 11 * S01(u, 2.7, 3.4) * (1 - S01(u, A.gaps + 0.2, A.nocem - 0.4)) };
      } else { chips.update(99); dust.update(s === 'grip' ? t : 999);
        if (s === 'twelve') { twelveWall(t, hero); w.light('late', 0, 3.0, 0, 4.2, { i: 5.6, a: 1.6 }); } if (s === 'jig') { jigWall(t, hero); w.light('gold', 0, 3.2, 0, 5.2, { sun: [-0.84, 0.40, 0.42], i: 6.2, a: 1.5, c: '#FFE3C6' }); } if (s === 'lock') { lockWall(t, hero, bars); w.light('late', 0, 3.0, 0, 4.2, { i: 4.8 }); }
        if (s === 'grip') { gripWall(t, hero); hero.U.uDetail.value = S01(t, A.grip, A.friction + 0.3); const k = S01(t, A.grip - 0.1, A.friction + 0.1); hero.U.uEdgeW.value = lerp(0.05, 0.012, k); w.light('late', 0.5, 2.8, 0, lerp(3.4, 1.5, k), { i: 5.6, a: 1.5, sun: sunIn(0.8 * k) }); } }
    }
    if (s === 'city') { const u = clamp01((t - a) / (endOf(s) - a)), th = lerp(0.50, 2.35, soft(u)); cur.w.light('noon', 0, 3.5, 1.6, 13, { sun: [Math.cos(th), 0.42 + 0.75 * Math.sin(th), 0.62], c: '#' + new THREE.Color('#FFCF9E').lerp(new THREE.Color('#FFEBD2'), Math.sin(th)).getHexString() }); WU.uT.value = u * 260; const p = cur.her; p.root.position.set(-0.9, 0, 0.50); p.root.rotation.y = Math.PI + 0.35; pose(p, 3 + t, { idle: 1, breath: 0.3 * Math.sin(t * 1.6) }); p.root.updateMatrixWorld(true); reach(p, 'R', V3(-1.02, 1.26, 0.075), V3(1, -0.7, 0.6)); p.bones.head.rotateX(-0.12); }
    if (s === 'giant') { cur.w.light('gold', 0, 5, -2, 30, { c: '#FFE6CB', sun: [-0.72, 0.46, 0.66], i: 5.8, a: 1.5 }); cur.dust.update(t); const { him, her } = cur; him.root.position.set(-1.1, 0, 5.2); him.root.rotation.y = Math.PI - 0.3; her.root.position.set(-0.15, 0, 5.5); her.root.rotation.y = Math.PI + 0.15; pose(him, 2 + t, { idle: 1 }); pose(her, 7 + t, { idle: 1 }); him.bones.head.rotateX(-0.42); her.bones.head.rotateX(-0.36); }
    if (NEED[s] === 'yard') {
      const Y = cur; Y.dust.update(t); Y.chips.update(t); Y.iron.group.visible = s === 'noiron'; Y.w.light('late', s === 'noiron' ? 0 : 0.4, 0.8, s === 'noiron' ? -1.5 : 0, s === 'noiron' ? 5 : 2.6);
      const c2 = V3(-2.42, 0.86 + 0.34 * bg2(t), -2.95), c3 = V3(1.75, 0.80 + 0.32 * bg3(t), -5.2); Y.p2.position.copy(c2); Y.m2.k0 ??= Y.m2.root.scale.x; Y.m2.root.scale.setScalar(Y.m2.k0 * (s === 'noiron' ? 0.88 : 1)); mason(Y.m2, t, -2.58, -3.55, 0.25, 0.72 - 0.18 * bg2(t), c2, { size: 0.085 }); mason(Y.m3, t + 3, 1.64, -5.80, 0.18, 0.72 - 0.18 * bg3(t), c3);
      Y.main.U.uMix.value = s === 'pound' ? lerp(0.0, 0.16, S01(t, A.pound, A.chip2 + 0.3)) + 0.84 * lin(t, A.chip2 + 0.35, A.shape + 0.15) : 0; Y.main.U.uDustK.value = 0.25; Y.m1.root.visible = s !== 'noiron'; const pk = Y.pick;
      if (s === 'noiron') { Y.iron.U.uGone.value = lin(t, ...GONE); Y.iron.ham.position.set(0.16, 0.845, 0.20); Y.iron.ham.rotation.set(0.02, 0.5, 0.05); Y.iron.chi.position.set(-0.13, 0.835, 0.10); Y.iron.chi.rotation.y = -0.45; pk.position.set(1.2, 0.36, 1.2); }
      if (s === 'cobble') { const g = S01(t, A.picked - 0.05, A.river + 0.35), p0 = V3(1.24, 0.555, 1.10), p = p0.clone().lerp(V3(1.13, 1.12, 0.95), g); p.y += 0.02 * Math.sin(t * 3) * g; pk.position.copy(p); pk.rotation.set(0.3 * g, 0.4 + 0.5 * g, 0.2 * g); mason(Y.m1, t, 1.12, 0.50, 0.12, lerp(1.30, 0.28, g), p, { look: lerp(0.0, 0.45, g) }); }
      if (s === 'pound') { const bl = blow(t, HITS), k = Math.max(0, bl.k), n = Math.min(HITS.length - 1, bl.k + 1), at = (i) => V3(0.10 + 0.30 * (rnd(i, 1) - 0.5) - (i > 3 ? 0.2 * (rnd(i, 5) - 0.5) : 0), 0.885, -0.02 + 0.18 * (rnd(i, 2) - 0.5)), p = at(k).lerp(at(n), S01(bl.since, 0, 0.25)); p.y += 0.36 * bl.up; p.z -= 0.08 * bl.up; pk.position.copy(p); pk.rotation.set(0.5 * bl.up, 0.4 + k, 0.2); mason(Y.m1, t, 0.06, -0.60, 0.03, 0.92 - 0.24 * bl.up, p, { look: 0.15 }); }
    }
    if (NEED[s] === 'fit') {
      const Y = cur, f = fitState(t), sat = t >= REST[REST.length - 1][0]; Y.F.U.uL.value = f.L; Y.F.U.uC.value = f.C; Y.F.U.uMark.value = s === 'dust' ? S01(t, A.crushed - 0.1, A.crushed + 0.35) : s === 'deeper' ? 1 : s === 'again' ? 0.8 : 0.0; Y.dust.update(t); Y.chips.update(t); Y.w.light('late', 0, 0.9, 0, 1.7);
      Y.F.top.position.y = BH + f.y; if (s === 'dust' || s === 'deeper') Y.F.top.position.y = 40; const ty = 0.40 + Y.F.top.position.y; Y.pick.visible = s === 'deeper'; Y.m2.root.visible = s === 'rest' || s === 'again'; Y.m1.root.visible = s !== 'dust';
      if (s === 'rest' || s === 'again') { steady(Y.m1, t, -1, ty); steady(Y.m2, t + 4, 1, ty); }
      if (s === 'deeper') { const H = POUND[0], bl = blow(t, H, 0.42), q = spotAt(0, Math.max(0, bl.k)), p = V3(q[0], BED + hB(q[0], q[1]) + 0.048 + 0.24 * bl.up, q[1] - 0.05 * bl.up); Y.pick.position.copy(p); Y.pick.rotation.set(0.4 * bl.up, 0.4, 0.2); mason(Y.m1, t, q[0] - 0.02, -0.62, 0.03, 0.72 - 0.16 * bl.up, p, { size: 0.062, look: 0.2 }); }
    }
    if (s === 'egg') { cur.w.light('late', 0, 0.05, 0, 0.32); const T = A.egg + 0.02, u = t - T, y = u < 0 ? 0.6 + 4.2 * clamp01(-u / 0.45) ** 1.5 : 0.6 - 0.18 * (1 - Math.exp(-u * 14)); const e = cur.N.egg; e.position.y = y; e.rotation.set(0.16 + 0.10 * Math.exp(-Math.max(0, u) * 6) * Math.sin(Math.max(0, u) * 24), 0.4, 0.12 + 0.08 * Math.exp(-Math.max(0, u) * 6) * Math.sin(Math.max(0, u) * 19)); dof = { focus: c.pos.distanceTo(V3(0, 0.08, 0)), range: 0.10, max: 9 }; }
    if (s === 'slide') {
      const { wall, buf, move, bars, dust } = cur, N = wall.N, K = 2 + N * 7, M = buf.length / K, f = Math.max(0, Math.min(M - 1.001, (t - SIM0) * 120)), i0 = Math.floor(f), k = f - i0, g = (o) => buf[i0 * K + o] * (1 - k) + buf[(i0 + 1) * K + o] * k, on = t > SIM0 ? 1 : 0; move.position.set(on * g(0), 0, on * g(1));
      for (let i = 0; i < N; i++) { const o = 2 + i * 7; qa.set(g(o + 3), g(o + 4), g(o + 5), g(o + 6)).normalize(); wall.set(i, on * g(o), on * g(o + 1), on * g(o + 2), qa); } wall.commit();
      bars.forEach((b, j) => { const T = A.slide + 0.05 + j * 0.13, u = clamp01((t - T) / 0.5), p = 1 - (1 - u) ** 2, s2 = j % 2 ? -1 : 1; b.visible = u > 0; b.scale.x = Math.max(1e-3, 2.64 * p); b.position.x = s2 * (-1.32 + 1.32 * p); b.material.opacity = 0.92; }); dust.update(t); cur.w.light('late', 0, 2, 0, 3.4); }
    if (s === 'church') { const { C2, him } = cur, sh = S01(t, A.quake50 - 0.05, A.quake50 + 0.2) * (1 - S01(t, A.split + 1.6, A.split + 2.6)); C2.update(t, SPLIT, sh); cur.dust.update(t); cur.chips.update(t); const k = S01(t, A.y1950, A.came); cur.w.light('murk', 0, 4, 1, 11, { i: lerp(3.8, 5.0, k), c: '#FFEBD8', haze: 1.4 }); him.root.position.set(1.55, 0, lerp(6.3, 7.0, S01(t, A.split + 0.2, A.split + 1.0))); him.root.rotation.y = Math.PI + 0.25; pose(him, t, { idle: 1 }); const g = S01(t, A.split + 0.25, A.split + 0.6) * (1 - S01(t, A.oldinca + 0.4, A.hidden + 0.7)); if (g > 0) { him.bones.spine.rotateX(0.22 * g); him.bones.head.rotateX(0.25 * g); him.root.updateMatrixWorld(true); const h = him.root.localToWorld(V3(0.08, lerp(0.85, 1.66, g), lerp(0.10, 0.24, g))); reach(him, 'L', h, V3(-1, -0.4, 0.2)); } }
    if (Q.has('cam')) c = C(...Q.get('cam').split(',').map(Number));
    camera.position.copy(c.pos); camera.up.set(Math.sin(c.roll || 0), Math.cos(c.roll || 0), 0); camera.lookAt(c.tgt); camera.fov = c.fov; const nd = Math.max(0.03, Math.min(0.3, c.pos.distanceTo(c.tgt) * 0.06)); camera.near = nd; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    if (!sub) overlays(t);
  }
  // motion-blur samples, by how fast things move: 1 where a frame is as good as still, up to 5 where stones fly
  const near = (t, L, a, b) => L.some((T) => t > T - a && t < T + b), RT = REST.flat().filter((T) => T < 1e8);
  const BLUR = { hook: (t) => (t < 1.85 ? 4 : t < 3.5 ? 3 : t > A.gaps + 0.15 ? 3 : 1), home: (t) => (t > A.without ? 3 : 1), twelve: (t) => (t > A.neigh - 0.35 && t < A.neigh + 0.2 ? 2 : t > A.shaped && t < A.one1 + 0.3 ? 2 : 1), cobble: () => 2, pound: (t) => (near(t, HITS, 0.16, 0.12) ? 4 : 2),
    rest: (t) => (near(t, RT, 0.35, 0.5) ? 2 : 1), deeper: (t) => (near(t, POUND[0], 0.16, 0.12) ? 3 : 2), again: (t) => (t < A.sat + 0.4 ? 3 : 1), egg: (t) => (t < A.egg + 0.4 ? 3 : 1), jig: () => 2, slide: (t) => (t < SIM0 ? 1 : 2), grip: (t) => (t < A.shaking ? 2 : 1), church: (t) => (t < A.quake50 - 0.05 ? 1 : t < SPLIT ? 2 : t < SPLIT + 2.1 ? 6 : t < A.hidden ? 2 : 1) };
  const st = { scene: new THREE.Scene(), camera, update, post: { ss: SS, msaa: 0, grain: 0.022, vignette: 0.32, bloom: 0.10, samples: 2, shutter: 0.5, dofTaps: 30 },
    blurSamples: (t) => (Q.has('blur') ? Number(Q.get('blur')) : (BLUR[shotAt(t)] || (() => 1))(t)), look: () => ({ exposure: 1.16, umber: 0.8, dof }) };
  window.dbg = { cam: (t) => { const c = cameraFor(shotAt(t), t); return { p: c.pos.toArray(), t: c.tgt.toArray(), fov: c.fov }; }, S, dev: { THREE, renderer, camera, LAST } };
  /** where a frame's time goes, in ms (node tools/capture.js eval 16.5 "prof()"): the whole scene, without shadows, bare geometry, and without each kind of object */
  window.prof = () => {
    const rt = new THREE.WebGLRenderTarget(Math.round(1080 * SS), Math.round(1920 * SS), { type: THREE.HalfFloatType }), px = new Uint16Array(4), sc = LAST.scene, o = { ss: SS };
    const one = () => { let b = 1e9; for (let i = 0; i < 2; i++) { const t0 = performance.now(); renderer.setRenderTarget(rt); renderer.render(sc, camera); renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, px); b = Math.min(b, performance.now() - t0); } return Math.round(b); };
    o.all = one(); o.tri = renderer.info.render.triangles; renderer.shadowMap.autoUpdate = false; o.noShadow = one(); sc.overrideMaterial = new THREE.MeshBasicMaterial(); o.bare = one(); sc.overrideMaterial = null;
    const L = []; sc.traverseVisible((m) => { if (m.isMesh || m.isPoints) L.push(m); }); const by = new Map(); L.forEach((m) => { const k = m.material; if (!by.has(k)) by.set(k, []); by.get(k).push(m); });
    o.by = []; for (const [k, M] of by) { M.forEach((m) => (m.visible = false)); const d = o.noShadow - one(); M.forEach((m) => (m.visible = true)); o.by.push([k.type.replace('Mesh', '').replace('Material', ''), '#' + (k.color?.getHexString?.() ?? ''), M.length, d]); } o.by = o.by.sort((a, b) => b[3] - a[3]).slice(0, 7);
    renderer.shadowMap.autoUpdate = true; renderer.setRenderTarget(null); rt.dispose(); return JSON.stringify(o); };
  window.shaderErrors = () => (renderer.info.programs || []).filter((p) => p.diagnostics && !p.diagnostics.runnable).map((p) => p.name + ': ' + JSON.stringify(p.diagnostics).slice(0, 600));
  return st;
}

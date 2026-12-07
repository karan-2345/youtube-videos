// scenes/3d/Ants.js -- the leaf-cutting ants' buried city, cut on the words:
//   site    the Brazilian cerrado: a trench cut down beside an abandoned nest, so the nest is seen cut open on the
//           trench wall; cement pours in and races down the tunnels (frame 0); the earth is dug away and the grey
//           cast stands in the pit (as big as a house); the cast lit in the order the cement reached it; the living
//           nest on the same wall (gardens, dumps, the wind drawing air through it); the loop back into the pour.
//   surface the nest's entrance and a foraging trail at ant scale (millimetres): the swarm, the column with leaves,
//           a leaf being cut.
//   under   inside the nest at ant scale: the queen on the fungus garden, the chewing, the sponge garden, eating the
//           fungus, weeding, the rubbish dump with its old workers.
//   prime   66 million years ago: the asteroid over a land of dinosaurs.
// Everything is a pure function of t; the site's clocks run on tau(t), continuous across the loop.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { generateNest, cutField, NEST, moundH } from '/scenes/3d/lib/nest.js';
import { buildSite, buildSky } from '/scenes/3d/lib/site.js';
import { buildSurface } from '/scenes/3d/lib/surface.js';
import { buildUnder } from '/scenes/3d/lib/under.js';
import { buildPrime } from '/scenes/3d/lib/prime.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, W / HH, 0.1, 3000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);            // continuous over the loop

  // ================================================================== sets
  const SETS = { site: new THREE.Group(), surface: new THREE.Group(), under: new THREE.Group(), prime: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  const SET_OF = { hook: 'site', dive: 'site', mound: 'surface', queen: 'under', trail: 'surface', cutleaf: 'surface', carry: 'surface',
    chew: 'under', garden: 'under', eat: 'under', weed: 'under', dumpflow: 'site', dump: 'under', away: 'site', breath: 'site',
    prime: 'prime', bars: 'under', outro: 'site' };

  // ---------------------------------------------------------------- the site
  const nest = generateNest(11);
  const field = cutField(nest, 100);
  const site = buildSite(P, nest, field);
  SETS.site.add(site.group);
  const sky = buildSky(); SETS.site.add(sky);
  const SU = site.U;
  const SUN_DIR = V3(-0.45, 0.72, 0.53).normalize();
  const sun = new THREE.DirectionalLight(col('#FFE6C4'), 3.4);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  SETS.site.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(col('#A9C4E4'), col('#8A4628'), 0.9); SETS.site.add(hemi);
  const siteEnv = (() => { const s = new THREE.Scene(); s.add(buildSky()); return pmrem.fromScene(s, 0.02, 0.1, 2000).texture; })();
  function aimSun(focus, ext) {
    Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: ext * 6 + 60 });
    sun.shadow.camera.updateProjectionMatrix();
    sun.target.position.copy(focus);
    sun.position.copy(focus).addScaledVector(SUN_DIR, ext * 3 + 30);
  }

  // ---------------------------------------------------------------- the surface (mm)
  const surf = buildSurface({ seed: 5 });
  SETS.surface.add(surf.group);
  const skyS = buildSky(); SETS.surface.add(skyS);
  const SUN_S = V3(0.5, 0.62, -0.6).normalize();
  const sunS = new THREE.DirectionalLight(col('#FFE4BE'), 3.6);
  sunS.castShadow = true; sunS.shadow.mapSize.set(2048, 2048); sunS.shadow.bias = -0.0004; sunS.shadow.normalBias = 0.4;
  SETS.surface.add(sunS, sunS.target);
  SETS.surface.add(new THREE.HemisphereLight(col('#B4CCEA'), col('#7A3C22'), 0.85));
  function aimSunS(focus, ext) {
    Object.assign(sunS.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 10, far: ext * 8 + 2000 });
    sunS.shadow.camera.updateProjectionMatrix();
    sunS.target.position.copy(focus);
    sunS.position.copy(focus).addScaledVector(SUN_S, ext * 4 + 900);
  }

  // ---------------------------------------------------------------- the nest at ant scale (mm)
  const und = buildUnder({ seed: 9 });
  SETS.under.add(und.group);
  const key = new THREE.SpotLight(col('#FFD2A2'), 9, 0, 0.75, 0.85, 0);
  key.castShadow = !Q.has('nokeyshadow'); key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.3;
  key.shadow.camera.near = 20; key.shadow.camera.far = 900;
  SETS.under.add(key, key.target);
  const rim = new THREE.DirectionalLight(col('#A8C0FF'), 1.4); SETS.under.add(rim, rim.target);
  const fill = new THREE.HemisphereLight(col('#8A6650'), col('#2A1408'), 0.7); SETS.under.add(fill);
  // floating motes in the chamber's air
  const motes = (() => {
    const n = 500, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
    let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    for (let i = 0; i < n; i++) { p[i * 3] = (r() - 0.5) * 300; p[i * 3 + 1] = -40 + r() * 150; p[i * 3 + 2] = (r() - 0.5) * 300; }
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ color: col('#FFE2B0').multiplyScalar(1.6), size: 0.35, sizeAttenuation: true, transparent: true, opacity: 0.5, depthWrite: false }));
    m.frustumCulled = false; return m;
  })();
  SETS.under.add(motes);

  // ---------------------------------------------------------------- 66 million years ago (m)
  const prime = buildPrime({ seed: 21 });
  SETS.prime.add(prime.group);

  // ================================================================== the hook camera (tau keys; the outro arrives on it)
  const HOOK = [
    [-3.6, V3(0.35, 1.75, 6.6), V3(0.0, -0.75, 0), 36],
    [0.0, V3(0.55, 1.45, 5.6), V3(0.02, -0.95, 0), 36],
    [2.4, V3(0.65, 1.15, 8.8), V3(0.0, -2.3, 0), 36],
    [4.6, V3(0.35, 0.9, 15.8), V3(0.0, -4.1, 0), 36],
    [6.8, V3(3.6, 6.6, 16.4), V3(0.0, -4.4, -0.3), 36],
    [10.0, V3(7.6, 5.6, 15.8), V3(0.0, -4.3, -0.4), 36],
    [15.3, V3(-6.2, 4.6, 15.2), V3(0.0, -4.2, -0.4), 36],
  ];
  const hookPos = new THREE.CatmullRomCurve3(HOOK.map((k) => k[1]), false, 'centripetal');
  const hookTgt = new THREE.CatmullRomCurve3(HOOK.map((k) => k[2]), false, 'centripetal');
  function hookCam(ta) {
    const ks = HOOK.map((k) => k[0]);
    let i = 0; while (i < ks.length - 2 && ta > ks[i + 1]) i++;
    const u = clamp01((ta - ks[i]) / (ks[i + 1] - ks[i]));
    const uu = Math.min(1, Math.max(0, (i + u) / (ks.length - 1)));
    return { pos: hookPos.getPoint(uu), tgt: hookTgt.getPoint(uu), fov: lerp(HOOK[i][3], HOOK[i + 1][3], u) };
  }

  // ================================================================== heroes at ant scale
  // the ant the camera rides beside on the trail: laden, homeward, near the middle of the column
  const carrier = (() => {
    let best = null, bs = 1e9;
    for (const a of surf.ants) {
      if (!a.laden || a.out) continue;
      const s0 = surf.antAt(a, startOf('carry')).s, s1 = surf.antAt(a, endOf('carry')).s;
      if (s1 > s0) continue;                                   // wrapped round the trail's end
      const score = Math.abs(a.lane - 3) * 3 + Math.abs(s0 - 640) * 0.2 + Math.abs(a.size - 1.0) * 40;
      if (score < bs) { bs = score; best = a; }
    }
    best.wobF = 0.6;
    return best;
  })();
  const H1 = { x: -38, z: 66, yaw: 0.35 };                    // the chewer
  const H2 = { x: -72, z: -18, yaw: -0.5 };                   // the eater
  const MOULD = { x: 34, z: -58 };                            // the patch being weeded
  for (const h of [H1, H2]) h.y = und.topH(h.x, h.z);
  { const sp = und.surfacePoint(MOULD.x, MOULD.z, 5); Object.assign(MOULD, { x: sp.x, y: sp.y, z: sp.z }); }
  const fwd = (yaw) => V3(Math.cos(yaw), 0, -Math.sin(yaw));
  const side = (yaw) => V3(Math.sin(yaw), 0, Math.cos(yaw));
  const QP = V3(und.QUEEN.x, und.topH(und.QUEEN.x, und.QUEEN.z) + 6, und.QUEEN.z);
  const GARDEN_END = { pos: V3(-10, und.topH(-10, 72) + 24, 72), tgt: V3(-16, und.topH(-16, 8) - 2, 8) };
  // the weeder: bites the mould crumb out, then walks off with it
  const WEED_GRAB = A.weed + 0.35;
  const weedPath = (t) => {
    const k = Math.max(0, t - WEED_GRAB);
    const d = 6 + k * 16;                                     // mm walked
    const a0 = 2.2;                                           // facing the patch, then turning away
    const yawW = a0 + Math.min(1, k * 1.2) * 2.6;
    const back = V3(MOULD.x, 0, MOULD.z).addScaledVector(fwd(a0), -10);
    const p = back.clone().addScaledVector(fwd(yawW), Math.max(0, d - 6) * 1.0);
    return { x: p.x, z: p.z, d: d };
  };
  // the old worker on the heap who drops a pellet
  const DROP_T = A.oldest + 0.55;
  const dumpPath = (t) => {
    const k = clamp01((t - startOf('dump')) / (DROP_T - startOf('dump')));
    const p = V3(-34, 0, 20).lerp(V3(-6, 0, -2), ease.out(k));
    return { x: p.x, z: p.z, d: k * 34 };
  };

  const cutP = (t) => lerp(0.3, 1, ramp(t, startOf('cutleaf'), A.cut_e - 0.05, ease.linear));

  // ================================================================== cameras per shot
  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0));
    const L = (a, b, k = u) => a.clone().lerp(b, ease.inOut(k));
    switch (name) {
      case 'hook': return hookCam(tau(t));
      case 'dive': return { pos: L(V3(2.6, 0.4, 11.8), V3(2.0, -6.4, 10.6)), tgt: L(V3(0.0, -1.6, 0), V3(0.0, -7.3, 0)), fov: 38 };
      case 'mound': return { pos: L(V3(80, 150, 120), V3(46, 56, 68)), tgt: L(V3(-34, 0, 2), V3(-12, 4, 2)), fov: 40 };
      case 'queen': {
        const a = 2.6 + 1.25 + u * 0.35;
        return { pos: QP.clone().add(V3(Math.cos(a) * 74, 30 - 6 * u, -Math.sin(a) * 74)), tgt: QP.clone().add(V3(3.2, -2, 3.2)), fov: 37 };
      }
      case 'trail': {
        const s = lerp(345, 312, ease.inOut(u));
        const p = surf.trailAt(s), q = surf.trailAt(s + 130);
        const c = V3(p.x, surf.groundH(p.x, p.z) + 22, p.z), g = V3(q.x, surf.groundH(q.x, q.z) + 6, q.z);
        return { pos: c, tgt: g, fov: 42 };
      }
      case 'cutleaf': {
        const c = surf.leafPt(surf.cutC.x, surf.cutC.y), h = surf.cutHead(cutP(t));
        const edge = V3(-Math.sin(surf.LEAF.yaw), 0, -Math.cos(surf.LEAF.yaw));
        const along = V3(Math.cos(surf.LEAF.yaw), 0, -Math.sin(surf.LEAF.yaw));
        // over the leaf, looking down across the cut (and past the edge to the ground far below), the jaws in the middle
        const f = c.clone().lerp(h, 0.55);
        const pos = f.clone().addScaledVector(edge, -22 + 3 * u).addScaledVector(along, 14).add(V3(0, 30 - 4 * u, 0));
        return { pos, tgt: f.add(V3(0, 1.5, 0)), fov: 36 };
      }
      case 'carry': {
        const a = surf.antAt(carrier, t), y = a.g.y;
        const f = fwd(a.heading), sd = side(a.heading), P0 = V3(a.x, y, a.z);
        const pos = P0.clone().addScaledVector(sd, -(30 - 4 * u)).addScaledVector(f, 14 + 6 * u).add(V3(0, 26, 0));
        return { pos, tgt: P0.clone().addScaledVector(f, 3).add(V3(0, 7, 0)), fov: 36 };
      }
      case 'chew': {
        const b = V3(H1.x, H1.y, H1.z), f = fwd(H1.yaw), sd = side(H1.yaw);
        const pos = b.clone().addScaledVector(f, 16 + 2 * u).addScaledVector(sd, 11 - u).add(V3(0, 5.5, 0));
        return { pos, tgt: b.clone().addScaledVector(f, 4.6).add(V3(0, 2.4, 0)), fov: 36 };
      }
      case 'garden': {
        // one continuous glide (a quadratic curve) from the room's edge down to the sponge's surface
        const k = ramp(t, s0 - 0.2, s1 + 0.15, ease.inOut);
        const bez = (a, m, b) => a.clone().multiplyScalar((1 - k) * (1 - k)).addScaledVector(m, 2 * (1 - k) * k).addScaledVector(b, k * k);
        const pos = bez(V3(15, 40, 140), V3(8, 56, 118), GARDEN_END.pos);
        const tgt = bez(V3(0, -42, -10), V3(-2, -14, -8), GARDEN_END.tgt);
        return { pos, tgt, fov: 40 };
      }
      case 'eat': {
        const b = V3(H2.x, H2.y, H2.z), f = fwd(H2.yaw), sd = side(H2.yaw);
        const pos = b.clone().addScaledVector(f, 14 + 2 * u).addScaledVector(sd, -18 + 2 * u).add(V3(0, 7, 0));
        return { pos, tgt: b.clone().addScaledVector(f, 5.5).add(V3(0, 2, 0)), fov: 36 };
      }
      case 'weed': {
        const w = weedPath(t), m = V3(MOULD.x, MOULD.y, MOULD.z);
        const c = V3(w.x, und.topH(w.x, w.z) + 2, w.z).lerp(m, 0.45);
        const a0 = 2.2, pos = c.clone().addScaledVector(side(a0), 40 + 6 * u).addScaledVector(fwd(a0), 18).add(V3(0, 30, 0));
        return { pos, tgt: c, fov: 36 };
      }
      case 'dump': {
        const w = dumpPath(t), y = und.heapH(w.x, w.z);
        return { pos: V3(w.x + 34, y + 26, w.z + 52).lerp(V3(w.x + 28, y + 22, w.z + 44), u), tgt: V3(w.x, y + 3, w.z), fov: 36 };
      }
      case 'bars': return { pos: GARDEN_END.pos.clone().add(V3(4, 6, 14 * u)), tgt: GARDEN_END.tgt, fov: 40 };
      case 'dumpflow': return { pos: L(V3(0.3, -2.2, 16.2), V3(0.2, -2.6, 15.0)), tgt: L(V3(0.1, -4.2, 0), V3(0.1, -4.4, 0)), fov: 36 };
      case 'away': return { pos: L(V3(-0.2, -2.6, 14.6), V3(-0.3, -2.9, 14.0)), tgt: L(V3(0.1, -4.4, 0), V3(0.1, -4.5, 0)), fov: 36 };
      case 'breath': {
        const k1 = ramp(t, s0, A.wind, ease.inOut), k2 = ramp(t, A.fresh - 0.5, A.sides + 0.3, ease.inOut);
        const pos = V3(0.1, 0.1, 6.0).lerp(V3(0.3, 0.55, 9.6), k1).lerp(V3(-0.9, 0.4, 9.4), k2);
        const tgt = V3(0.0, -0.45, 0).lerp(V3(0.1, 0.25, 0), k1).lerp(V3(-1.15, 0.1, 0), k2);
        return { pos, tgt, fov: 36 };
      }
      case 'prime': {
        const yaw = lerp(-0.2, 0.19, ramp(t, s0 + 1.2, A.asteroid + 0.1, ease.inOut));
        const pitch = lerp(0.02, 0.1, ramp(t, A.asteroid - 1.0, A.asteroid + 0.3, ease.inOut));
        const pos = V3(0, 0, 30 - 10 * u); pos.y = prime.landH(pos.x, pos.z) + 4.0;
        const dir = V3(Math.sin(yaw), Math.sin(pitch), -Math.cos(yaw));
        return { pos, tgt: pos.clone().add(dir.multiplyScalar(100)), fov: 50 };
      }
      case 'outro': {
        const a = { pos: V3(0.2, -1.6, 13.0), tgt: V3(0.0, -2.6, 0) };
        const h = hookCam(tau(t));
        const k = ramp(t, s0, D - 2.2, ease.inOut);
        return { pos: a.pos.clone().lerp(h.pos, k), tgt: a.tgt.clone().lerp(h.tgt, k), fov: 36 };
      }
    }
    return { pos: V3(0.2, -2.0, 15.5), tgt: V3(0.0, -4.0, 0), fov: 36 };
  }
  // depth of field per shot: focus on the target; k = blur (px) of what is far behind
  const DOF = { mound: 3, queen: 11, trail: 8, cutleaf: 13, carry: 8, chew: 16, garden: 4, eat: 16, weed: 11, dump: 10, bars: 30 };

  // ================================================================== the living cutaway: air through the mound, waste to the dumps
  const air = (() => {
    const GY = -0.56, gy = (x) => GY - 0.07 * Math.sin(x * 2.1) - 0.04 * Math.cos(x * 5.3);
    const pathFor = (sx, cx) => {        // sx: the edge opening, cx: the central shaft it leaves by
      const sg = Math.sign(sx), pts = [];
      pts.push(V3(sx + sg * 0.55, 0.32, 0.05), V3(sx, moundH(sx, 0) + 0.02, 0.05), V3(sx * 0.93, -0.3, 0.05), V3(sx * 0.86, -0.72, 0.05));
      for (let x = sx * 0.8; Math.abs(x - cx) > 0.06; x -= sg * 0.08) pts.push(V3(x, gy(x), 0.05));
      pts.push(V3(cx, gy(cx), 0.05), V3(cx, moundH(cx, 0), 0.05), V3(cx + 0.05, moundH(cx, 0) + 0.35, 0.05), V3(cx + 0.45, moundH(cx, 0) + 0.75, 0.05), V3(cx + 1.6, moundH(cx, 0) + 1.15, 0.05), V3(cx + 3.6, moundH(cx, 0) + 1.5, 0.05));
      return new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.3);
    };
    const paths = [pathFor(-2.42, -0.62), pathFor(2.5, 0.05)];
    const lens = paths.map((p) => p.getLength());
    const N = 150, mat = new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
    const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 8, 6), mat, N * 2);
    im.frustumCulled = false;
    const cFresh = col('#5FD6FF').multiplyScalar(2.2), cStale = col('#FF9A3C').multiplyScalar(2.2), cc = new THREE.Color();
    const M = new THREE.Matrix4();
    for (let i = 0; i < N * 2; i++) im.setColorAt(i, cFresh);
    // where along each path the air has passed through the nest (fresh -> stale): the bottom of the central shaft
    const midU = paths.map((p) => { let best = 0.5, by = 9; for (let i = 80; i <= 190; i++) { const q = p.getPointAt(i / 200); if (q.y < by) { by = q.y; best = i / 200; } } return best; });
    // wind streaks above the mound
    const NS = 46;
    const sMat = new THREE.ShaderMaterial({
      uniforms: { uA: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uA; varying vec2 vUv; void main(){ float k = smoothstep(0.0, 0.8, vUv.x) * (1.0 - smoothstep(0.85, 1.0, vUv.x)) * (1.0 - abs(vUv.y - 0.5) * 2.0); gl_FragColor = vec4(vec3(1.4, 1.5, 1.6) * k * uA, 1.0); }',
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const streaks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), sMat, NS);
    streaks.frustumCulled = false;
    const sd = []; for (let i = 0; i < NS; i++) sd.push({ y: 0.12 + (i * 0.618 % 1) * 1.5, ph: (i * 0.382) % 1, len: 0.5 + ((i * 0.77) % 1) * 0.7, sp: 2.4 + ((i * 0.53) % 1) * 1.2 });
    const g = new THREE.Group(); g.add(im, streaks);
    function update(t, k, kWind) {
      g.visible = k > 0.001 || kWind > 0.001;
      if (!g.visible) return;
      let n = 0;
      for (let pi = 0; pi < 2; pi++) {
        for (let i = 0; i < N; i++) {
          const u = ((i / N) + t * 0.42 / lens[pi] * 2.2) % 1;
          const p = paths[pi].getPointAt(u);
          const s = (0.75 + 0.5 * ((i * 0.618) % 1)) * k * (u < 0.02 ? u / 0.02 : 1) * (u > 0.94 ? (1 - u) / 0.06 : 1);
          M.makeScale(s, s, s).setPosition(p.x, p.y + 0.012 * Math.sin(i * 7.1 + t * 3), p.z);
          im.setMatrixAt(n, M);
          const w = clamp01((u - midU[pi] + 0.08) / 0.16);
          im.setColorAt(n, cc.copy(cFresh).lerp(cStale, w));
          n++;
        }
      }
      im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
      for (let i = 0; i < NS; i++) {
        const d = sd[i], span = 9;
        const x = -4.5 + ((d.ph * span + t * d.sp) % span);
        const y = moundH(Math.max(-2.6, Math.min(2.6, x)), 0) * (1 - d.y * 0.25) + d.y;
        M.makeScale(d.len, 0.012 + 0.006 * (i % 3), 1).setPosition(x, y, 0.4 + (i % 5) * 0.3);
        streaks.setMatrixAt(i, M);
      }
      streaks.instanceMatrix.needsUpdate = true;
      sMat.uniforms.uA.value = kWind * 0.5;
    }
    return { group: g, update, paths };
  })();
  SETS.site.add(air.group);

  // waste routes: from garden chambers on the cut face to the dumps, along the tunnels (Dijkstra on the nest graph)
  const routes = (() => {
    const N = nest.nodes, adj = N.map(() => []);
    for (const tn of nest.tunnels) for (let i = 1; i < tn.n.length; i++) {
      const a = tn.n[i - 1], b = tn.n[i], pa = N[a], pb = N[b];
      const d = Math.sqrt((pa[0] - pb[0]) ** 2 + (pa[1] - pb[1]) ** 2 + (pa[2] - pb[2]) ** 2);
      adj[a].push([b, d]); adj[b].push([a, d]);
    }
    const path = (s, e) => {
      const dist = new Float64Array(N.length).fill(1e9), prev = new Int32Array(N.length).fill(-1), done = new Uint8Array(N.length);
      dist[s] = 0;
      for (;;) {
        let u = -1, bd = 1e9; for (let i = 0; i < N.length; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; }
        if (u < 0 || u === e) break; done[u] = 1;
        for (const [v, d] of adj[u]) {
          const zp = Math.abs(N[v][2]) > 0.3 ? 4 : 1;          // keep to the tunnels in the cut where possible
          if (dist[u] + d * zp < dist[v]) { dist[v] = dist[u] + d * zp; prev[v] = u; }
        }
      }
      const out = []; for (let v = e; v >= 0; v = prev[v]) out.push(N[v]);
      return out.reverse();
    };
    const onFace = (c) => Math.abs(c.c[2]) < c.r[2] * 0.7;
    const gardens = nest.chambers.filter((c) => c.kind === 0 && onFace(c));
    const dumps = nest.chambers.filter((c) => c.kind === 1);
    const pick = [];
    for (let i = 0; i < gardens.length && pick.length < 5; i += Math.max(1, Math.floor(gardens.length / 5))) {
      const gch = gardens[i];
      let best = dumps[0], bd = 1e9; for (const d of dumps) { const dd = Math.abs(d.c[0] - gch.c[0]) + Math.abs(d.c[2]); if (dd < bd) { bd = dd; best = d; } }
      const pts = path(gch.node, best.node).map((p) => V3(p[0], p[1], 0.02));
      pts.unshift(V3(gch.c[0], gch.c[1], 0.02)); pts.push(V3(best.c[0], best.c[1], 0.02));
      pick.push(pts);
    }
    return { list: pick, gardens, dumps };
  })();

  // ================================================================== overlays
  const el = {
    cement: ov.el('LIQUID CEMENT', 't label'),
    nest: ov.el('AN ABANDONED ANT NEST', 't small'),
    brazil: ov.el('BRAZIL', 't label'),
    hw: ov.el('HIGHWAYS', 't small'), air: ov.el('AIR SHAFTS', 't small'), dumps: ov.el('RUBBISH DUMPS', 't small'), gardens: ov.el('GARDENS', 't small'),
    days: ov.el('3 DAYS', 't mid'), rooms: ov.el('1,000+ ROOMS', 't mid'), eight: ov.el('8 METERS', 't small'), ground: ov.el('GROUND LEVEL', 't label'),
    millions: ov.el('MILLIONS', 't mid'), leafcutter: ov.el('OF LEAFCUTTER ANTS', 't small'),
    alld: ov.el('ALL DAUGHTERS OF', 't small'), queen: ov.el('ONE QUEEN', 't mid'),
    highways: ov.el('CLEARED HIGHWAYS', 't small'),
    donteat: ov.el('THEY DON’T EAT THE LEAVES', 't small'), digest: ov.el('THEY CAN’T DIGEST THEM', 't small acc'),
    fungus: ov.el('A FUNGUS', 't mid'), sponge: ov.el('LIKE A SPONGE', 't small'),
    eatf: ov.el('THEY EAT THE FUNGUS', 't small mint'),
    weed: ov.el('WEEDING', 't mid'), mould: ov.el('MOULD', 't label'),
    rubbish: ov.el('RUBBISH DUMPS', 't small'), oldest: ov.el('THE OLDEST ANTS', 't small'),
    gardens2: ov.el('GARDENS', 't small'), dumps2: ov.el('DUMPS', 't small'),
    wind: ov.el('WIND →', 't small'), stale: ov.el('STALE AIR OUT', 't small'), fresh: ov.el('FRESH AIR IN', 't small'),
    mya: ov.el('66 MILLION YEARS AGO', 't mid2'), farmingL: ov.el('ANTS START FARMING', 't small'),
    bars: ov.el(`<div class="bars" style="width:1000px">
        <div class="row"><div class="who">ANTS</div><div class="bar ants"><div class="num nA">66,000,000 YEARS</div></div></div>
        <div class="row"><div class="who">HUMANS</div><div class="bar hum"></div><div class="num nH">12,000 YEARS</div></div>
        <div class="note">farming, to scale (the human bar is drawn far too thick: true to scale it would not show at all)</div></div>`, 't'),
  };
  {
    const st = document.createElement('style');
    st.textContent = `.bars{width:900px;font-weight:800;padding:40px 30px 46px;border-radius:28px;background:radial-gradient(ellipse at center,rgba(8,6,4,.86),rgba(8,6,4,.72) 55%,rgba(8,6,4,0) 100%)}.bars .row{display:flex;align-items:center;gap:22px;margin:26px 0}
      .bars .who{width:300px;flex:none;font-size:60px;text-align:right;letter-spacing:.02em}.bars .bar{height:84px;border-radius:8px;flex:none}
      .bars .ants{background:linear-gradient(90deg,#9CFFB8,#52E39A);box-shadow:0 0 30px rgba(82,227,154,.55);display:flex;align-items:center;justify-content:flex-end;overflow:hidden}.bars .nA{color:#0B2A16;text-shadow:none;padding-right:22px}
      .bars .hum{background:#FFB04A;width:4px;margin-right:16px;box-shadow:0 0 18px rgba(255,176,74,.8)}
      .bars .num{font-size:46px;white-space:nowrap}.bars .note{font-size:36px;font-weight:600;color:var(--ink-dim);margin-left:322px;width:640px;line-height:1.25;white-space:normal;text-align:left}`;
    document.head.appendChild(st);
  }
  el.hw.style.color = '#FFB04A'; el.air.style.color = '#7FE0FF'; el.dumps.style.color = '#FFC08F'; el.gardens.style.color = '#9CFFB8';
  el.rubbish.style.color = '#FFC08F'; el.dumps2.style.color = '#FFC08F'; el.gardens2.style.color = '#9CFFB8';
  el.stale.style.color = '#FFB070'; el.fresh.style.color = '#7FE0FF'; el.fungus.style.color = '#F4EEDC';
  const leaders = { cement: ov.line(P.ink, 4), house: ov.line('#FFFFFF', 6), ruler: ov.line('#FFFFFF', 5), ticks: ov.line('#FFFFFF', 4),
    queen: ov.line(P.ink, 4), mould: ov.line(P.ink, 4), r0: ov.line('#FFC08F', 7), r1: ov.line('#FFC08F', 7), r2: ov.line('#FFC08F', 7), r3: ov.line('#FFC08F', 7), r4: ov.line('#FFC08F', 7) };
  const routeLines = [leaders.r0, leaders.r1, leaders.r2, leaders.r3, leaders.r4];
  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const hideLine = (ln) => setLine(ln, [{ x: 0, y: 0 }], 0);
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.28) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };
  const word = (e, t, a, b, y, x = 540) => place(e, x, y, fadeWin(t, a - 0.1, b, 0.22), popScale(t, a - 0.1));

  // ================================================================== the site's state over time
  const DIG0 = A.dug - 0.05, DIG1 = A.dug + 2.1;
  const DIG_END = NEST.FLOOR + 0.32;
  const digAt = (t) => (t < DIG0 ? 3 : lerp(1.0, DIG_END, ease.inOut(clamp01((t - DIG0) / (DIG1 - DIG0)))));
  function updateSite(t, shot) {
    const ta = tau(t);
    SU.uTime.value = ta;
    sky.material.uniforms.uTime.value = ta;
    const live = ['dumpflow', 'away', 'breath', 'outro'].includes(shot);
    const fill = Math.pow(clamp01((ta + 1.3) / 5.8), 1.25) * 1.03;
    let dig = 3, liveK = 0, fillK = 0;
    if (shot === 'hook') { dig = digAt(t); fillK = fill; }
    else if (shot === 'dive') { dig = DIG_END; fillK = 1.1; }
    else if (shot === 'outro') { liveK = 1 - ramp(t, A.under2 + 0.05, A.under2 + 1.0, ease.inOut); fillK = t > D - 2.2 ? fill : 0; }
    else if (live) { liveK = 1; }
    SU.uDig.value = dig; SU.uFill.value = fillK; SU.uLive.value = liveK;
    const drop = shot === 'hook' ? ramp(t, 4.15, 4.9, ease.in) : shot === 'outro' ? 1 - ramp(t, D - 3.7, D - 2.4, ease.out) : 1;
    const flow = shot === 'hook' ? (1 - ramp(t, 4.0, 4.25)) : shot === 'outro' ? ramp(t, D - 2.15, D - 1.75) : 0;
    site.setHose(drop, ta < 0 && shot === 'hook' ? ramp(t, D - 2.15, D - 1.75) : flow);
    site.hose.visible = drop < 0.999;
    const castOn = (shot === 'hook' && t > DIG0 - 0.1) || shot === 'dive';
    site.castCh.mesh.visible = castOn; site.castTu.visible = castOn;
    const cavOn = dig > DIG_END + 0.01;
    site.cavCh.mesh.visible = cavOn; site.cavTu.visible = cavOn;
    site.block.visible = dig > -0.2 || shot !== 'hook';
    site.dirt.update(t, DIG0, DIG1 - 0.4, digAt);
    if (shot !== 'hook') site.dirt.mesh.visible = false;
    site.person.visible = castOn;
    site.person.position.set(3.2, NEST.FLOOR, 1.3); site.person.rotation.y = -0.9;
    const hi = (a) => (shot === 'hook' ? fadeWin(t, a - 0.1, A.hook_end + 0.2, 0.25) : 0);
    const hz = shot === 'dumpflow' ? fadeIn(t, A.rubbish - 0.2, A.rubbish + 0.3) : shot === 'away' ? 1 : 0;
    const hw = shot === 'away' ? 1 : 0;
    SU.uHi.value.set(hi(A.hiways), hi(A.shafts), Math.max(hi(A.dumps), hz), Math.max(hi(A.gardens), hw));
    SU.uGlow.value = shot === 'dive' ? 1 : 0;
    SU.uPulse.value = shot === 'dive' ? lerp(-0.05, 1.05, ramp(t, A.flowed - 0.2, A.rooms + 0.2, ease.linear)) : -1;
    if (shot === 'breath') air.update(t, fadeIn(t, A.breathe - 0.3, A.breathe + 0.4), fadeIn(t, A.wind - 0.3, A.wind + 0.5));
    else air.update(t, 0, 0);
    aimSun(V3(0, -4, -0.5), 14);
  }

  // ================================================================== ant-scale state over time
  function updateSurface(t, shot) {
    const cut = shot === 'cutleaf' ? {
      p: cutP(t), done: t > A.cut_e - 0.05,
      lift: ramp(t, A.cut_e - 0.05, endOf('cutleaf') + 0.2, ease.out),
    } : null;
    surf.update(t, { column: true, cut });
    skyS.material.uniforms.uTime.value = t;
    const focus = shot === 'mound' ? V3(-30, 0, 0) : camera.position.clone().lerp(camTarget, 0.8);
    aimSunS(focus, shot === 'mound' ? 260 : 120);
  }
  function updateUnder(t, shot) {
    const heroes = [], walkers = [];
    let mode = 'garden', grow = 1, mould = null;
    const clear = [{ x: H1.x, z: H1.z, r: 16 }, { x: H2.x, z: H2.z, r: 16 }, { x: MOULD.x, z: MOULD.z, r: 22 }, { x: camera.position.x, z: camera.position.z, r: 15 }];
    if (shot === 'chew') heroes.push({ pos: V3(H1.x, H1.y + 0.2, H1.z), yaw: H1.yaw, pitch: 0.1, scale: 1, phase: 0, amp: 0, ant: t * 8, mand: 0.12 + 0.22 * Math.abs(Math.sin(t * 13)) });
    if (shot === 'eat') heroes.push({ pos: V3(H2.x, H2.y + 0.2, H2.z), yaw: H2.yaw, pitch: -0.12, scale: 1, phase: 0, amp: 0, ant: t * 6, mand: 0.1 + 0.25 * Math.abs(Math.sin(t * 7)) });
    if (shot === 'weed') {
      const k = clamp01((t - WEED_GRAB) * 3);
      mould = { x: MOULD.x, y: MOULD.y, z: MOULD.z, r: 13 - 5 * k };
      walkers.push({ path: weedPath, size: 1.0, mand: t < WEED_GRAB ? 0.15 + 0.25 * Math.abs(Math.sin(t * 9)) : 0.12 });
    }
    if (shot === 'dump') { mode = 'dump'; walkers.push({ path: dumpPath, size: 0.95, tint: 0.5, mand: t < DROP_T ? 0.06 : 0.35 }); }
    if (shot === 'garden') grow = lerp(0.25, 1, ramp(t, startOf('garden'), A.sponge - 0.1, ease.inOut));
    const idx = und.update(t, { mode, grow, mould, heroes, walkers, queenOn: shot === 'queen' || shot === 'bars' || shot === 'garden', clear });
    // what the heroes hold
    if (shot === 'chew') {
      const k = ramp(t, startOf('chew'), endOf('chew'), ease.linear);
      und.inJaws(und.pieceLeaf, idx[0], V3(5.0, 2.1, 0), 0.62 * (1 - 0.45 * k), new THREE.Euler(0.3 * Math.sin(t * 9), 0.2, 1.2 + 0.15 * Math.sin(t * 13)));
      und.inJaws(und.pulp, idx[0], V3(5.15, 1.55, 0), 0.25 + 0.75 * k);
    }
    if (shot === 'eat') {
      const k = ramp(t, A.eatf, endOf('eat'), ease.inOut);
      const p = V3(H2.x, 0, H2.z).addScaledVector(fwd(H2.yaw), 6.3);
      und.mouthful.position.set(p.x, und.topH(p.x, p.z) + 0.2, p.z);
      und.mouthful.scale.setScalar(1.6 * (1 - 0.7 * k)); und.mouthful.visible = true; und.mouthful.quaternion.identity();
    }
    if (shot === 'weed' && t > WEED_GRAB) und.inJaws(und.crumb, idx[0], V3(5.4, 1.9, 0), 1.5);
    if (shot === 'dump') {
      if (t < DROP_T) und.inJaws(und.pellet, idx[0], V3(5.3, 1.9, 0), 1.25);
      else {
        // dropped: it tumbles down the heap's side and settles
        const k = clamp01((t - DROP_T) / 0.7), w = dumpPath(DROP_T);
        const p = V3(w.x, 0, w.z).add(V3(7 + 9 * ease.out(k), 0, 3 + 4 * ease.out(k)));
        und.pellet.position.set(p.x, und.heapH(p.x, p.z) + 1.25 + 6 * (1 - ease.out(Math.min(1, k * 2.2))) * (k < 0.45 ? 1 : 0), p.z);
        und.pellet.rotation.set(k * 6, k * 4, 0); und.pellet.scale.setScalar(1.25); und.pellet.visible = true;
      }
    }
    // the lights: a warm key over the garden (cooler, dimmer over the dump), a blue rim from behind
    const tg = camTarget.clone();
    key.position.copy(tg).add(V3(70, 230, 120)); key.target.position.copy(tg);
    key.intensity = mode === 'dump' ? 5.5 : 9; key.color.set(mode === 'dump' ? '#E8C8A0' : '#FFD2A2');
    rim.position.copy(tg).add(V3(-60, 80, -160)); rim.target.position.copy(tg);
    rim.intensity = mode === 'dump' ? 0.9 : 1.5;
    motes.position.y = Math.sin(t * 0.2) * 4; motes.rotation.y = t * 0.02;
  }
  function updatePrime(t) {
    const run = t < A.asteroid - 0.55 ? -1 : clamp01((t - (A.asteroid - 0.55)) / 0.95);
    const hit = A.asteroid + 0.4;
    const flash = t < hit ? 0 : Math.exp(-(t - hit) * 2.4) * (t - hit < 0.05 ? (t - hit) / 0.05 : 1);
    const fire = ramp(t, hit, hit + 2.2, ease.out);
    prime.update(t, { run: t < hit ? run : 2, flash, fire, look: ramp(t, A.asteroid - 0.4, A.asteroid + 0.6, ease.inOut), cam: camera.position });
  }

  // ================================================================== overlays per frame
  const scr = (p) => toScreen(p, camera);
  function updateOverlay(t, shot) {
    for (const e of Object.values(el)) e.style.opacity = 0;
    for (const ln of Object.values(leaders)) hideLine(ln);
    if (shot === 'hook') {
      const oc = fadeWin(t, A.poured - 0.1, A.abandoned + 0.2, 0.25);
      if (oc > 0) {
        const s = scr(site.NOZ.clone().add(V3(0.02, -0.25, -0.02)));
        place(el.cement, s.x - 300, s.y - 330, oc);
        setLine(leaders.cement, [{ x: s.x - 300, y: s.y - 300 }, { x: s.x - 18, y: s.y - 10 }], oc);
      }
      place(el.nest, 540, 330, fadeWin(t, A.abandoned - 0.1, A.dug + 0.4, 0.25), popScale(t, A.abandoned - 0.1));
      place(el.brazil, 540, 410, fadeWin(t, A.brazil - 0.1, A.dug + 0.4, 0.25));
      const hk = ramp(t, A.house - 0.6, A.house + 0.3, ease.inOut) * (1 - ramp(t, A.hiways - 0.2, A.hiways + 0.3));
      if (hk > 0) {
        const F = NEST.FLOOR, z = 0.2, F2 = F + 0.35;
        const pts = [V3(-3.4, F2, z), V3(-3.4, -3.0, z), V3(0, 0.4, z), V3(3.4, -3.0, z), V3(3.4, F2, z), V3(-3.4, F2, z)].map(scr);
        const segs = []; let total = 0;
        for (let i = 1; i < pts.length; i++) { const d = Math.sqrt((pts[i].x - pts[i - 1].x) ** 2 + (pts[i].y - pts[i - 1].y) ** 2); segs.push(d); total += d; }
        let left = total * ramp(t, A.house - 0.6, A.house + 0.1, ease.inOut);
        const out = [pts[0]];
        for (let i = 1; i < pts.length && left > 0; i++) {
          const k = Math.min(1, left / segs[i - 1]);
          out.push({ x: lerp(pts[i - 1].x, pts[i].x, k), y: lerp(pts[i - 1].y, pts[i].y, k) });
          left -= segs[i - 1];
        }
        setLine(leaders.house, out, hk);
      }
      const yy = [300, 400, 500, 600];
      place(el.hw, 540, yy[0], fadeWin(t, A.hiways - 0.1, A.hook_end + 0.25, 0.2), popScale(t, A.hiways - 0.1));
      place(el.air, 540, yy[1], fadeWin(t, A.shafts - 0.1, A.hook_end + 0.25, 0.2), popScale(t, A.shafts - 0.1));
      place(el.dumps, 540, yy[2], fadeWin(t, A.dumps - 0.1, A.hook_end + 0.25, 0.2), popScale(t, A.dumps - 0.1));
      place(el.gardens, 540, yy[3], fadeWin(t, A.gardens - 0.1, A.hook_end + 0.25, 0.2), popScale(t, A.gardens - 0.1));
    }
    if (shot === 'dive') {
      const e1 = endOf('dive');
      word(el.days, t, A.days, A.filling + 0.2, 330);
      // the rooms counter runs with the pulse
      const n = Math.round(1000 * ramp(t, A.filling, A.rooms_e, ease.inOut) / 10) * 10;
      el.rooms.textContent = n >= 1000 ? '1,000+ ROOMS' : `${n.toLocaleString('en-US')} ROOMS`;
      place(el.rooms, 540, 330, fadeWin(t, A.filling, A.eight - 0.15, 0.22), popScale(t, A.rooms_e - 0.05));
      // the ruler down the side of the cast: ground level to 8 m
      const rk = ramp(t, A.eight - 1.1, A.eight + 0.1, ease.inOut) * (1 - ramp(t, e1 - 0.25, e1));
      if (rk > 0) {
        const X = 965, at = (m) => ({ x: X, y: scr(V3(0, -m, 0)).y });
        const a = at(0), b = at(8 * rk);
        setLine(leaders.ruler, [a, b], 1);
        const tk = [];
        for (let m = 0; m <= 8 * rk + 0.001; m++) { const p = at(m); tk.push(p, { x: p.x - (m % 4 === 0 ? 34 : 20), y: p.y }, p); }
        setLine(leaders.ticks, tk, 1);
        ov.place(el.eight, X - 30, b.y + 40, { anchor: 'r', opacity: fadeIn(t, A.eight - 0.1, A.eight + 0.2) });
        ov.place(el.ground, X - 30, a.y - 34, { anchor: 'r', opacity: rk * (a.y > 120 ? 1 : 0) });
      }
    }
    if (shot === 'mound') {
      word(el.millions, t, A.millions, endOf('mound') + 0.3, 330);
      word(el.leafcutter, t, A.leafcutter, endOf('mound') + 0.3, 430);
    }
    if (shot === 'queen') {
      word(el.alld, t, A.alld, endOf('queen') + 0.3, 300);
      word(el.queen, t, A.queen, endOf('queen') + 0.3, 390);
      const oq = fadeIn(t, A.queen - 0.1, A.queen + 0.2);
      if (oq > 0) { const s = scr(QP.clone().add(V3(-4, 4, 0))); setLine(leaders.queen, [{ x: 540, y: 450 }, { x: s.x + 12, y: s.y + 18 }], oq); }
    }
    if (shot === 'trail') word(el.highways, t, A.cleared, endOf('trail') + 0.3, 330);
    if (shot === 'carry') {
      word(el.donteat, t, A.donteat, endOf('carry') + 0.3, 300);
      word(el.digest, t, A.digest, endOf('carry') + 0.3, 390);
    }
    if (shot === 'garden') {
      word(el.fungus, t, A.fungus, endOf('garden') + 0.3, 330);
      word(el.sponge, t, A.sponge, endOf('garden') + 0.3, 430);
    }
    if (shot === 'eat') word(el.eatf, t, A.eatf, endOf('eat') + 0.3, 330);
    if (shot === 'weed') {
      word(el.weed, t, A.weed, endOf('weed') + 0.3, 330);
      const om = fadeWin(t, startOf('weed') + 0.15, WEED_GRAB + 0.6, 0.2);
      if (om > 0) { const s = scr(V3(MOULD.x, MOULD.y + 1, MOULD.z)); place(el.mould, s.x + 170, s.y - 200, om); setLine(leaders.mould, [{ x: s.x + 150, y: s.y - 175 }, { x: s.x + 12, y: s.y - 12 }], om); }
    }
    if (shot === 'dumpflow') {
      word(el.rubbish, t, A.rubbish, endOf('dumpflow') + 0.3, 330);
      const k = ramp(t, A.rotten - 0.1, A.rotten + 1.2, ease.inOut), off = (t * 60) % 40;
      routes.list.forEach((pts, i) => {
        const ln = routeLines[i];
        const sp = pts.map(scr);
        const n = Math.max(2, Math.ceil(sp.length * k));
        setLine(ln, sp.slice(0, n), 0.95 * (k > 0 ? 1 : 0));
        ln.style.strokeDasharray = '14 26'; ln.style.strokeDashoffset = `${-off}`;
      });
    }
    if (shot === 'dump') word(el.oldest, t, A.oldest, endOf('dump') + 0.3, 330);
    if (shot === 'away') {
      const g = routes.gardens[Math.floor(routes.gardens.length / 2)], d = routes.dumps[0];
      const sg = scr(V3(g.c[0], g.c[1], 0)), sdm = scr(V3(d.c[0], d.c[1], 0));
      place(el.gardens2, sg.x, sg.y - 90, fadeIn(t, startOf('away'), startOf('away') + 0.3));
      place(el.dumps2, sdm.x, sdm.y + 90, fadeIn(t, startOf('away') + 0.15, startOf('away') + 0.45));
    }
    if (shot === 'breath') {
      const sw = scr(V3(-0.6, 1.05, 0.5));
      place(el.wind, sw.x, sw.y, fadeWin(t, A.wind - 0.1, A.fresh - 0.3, 0.22), popScale(t, A.wind - 0.1));
      const ss = scr(V3(-0.3, moundH(-0.3, 0) + 0.75, 0.05));
      place(el.stale, ss.x, ss.y - 40, fadeWin(t, A.stale - 0.1, endOf('breath') + 0.3, 0.22), popScale(t, A.stale - 0.1));
      const sf = scr(V3(-2.42, 0.62, 0.05));
      place(el.fresh, Math.max(250, sf.x + 40), sf.y - 60, fadeWin(t, A.fresh - 0.1, endOf('breath') + 0.3, 0.22), popScale(t, A.fresh - 0.1));
    }
    if (shot === 'prime') {
      word(el.farmingL, t, A.farming, A.asteroid - 0.4, 430);
      word(el.mya, t, A.sixty6, A.asteroid - 0.4, 330);
    }
    if (shot === 'bars') {
      const o = fadeIn(t, startOf('bars') + 0.05, startOf('bars') + 0.35);
      place(el.bars, 540, 800, o);
      const ka = ramp(t, A.farmers - 0.05, A.farmers + 0.9, ease.inOut);
      el.bars.querySelector('.ants').style.width = `${Math.round(640 * ka)}px`;
      el.bars.querySelector('.nA').style.opacity = ka;
      const kh = fadeIn(t, A.before - 0.1, A.before + 0.25);
      el.bars.querySelector('.hum').style.opacity = kh; el.bars.querySelector('.nH').style.opacity = kh;
      el.bars.querySelector('.note').style.opacity = fadeIn(t, A.before + 0.4, A.before + 0.8);
    }
  }

  // ================================================================== update
  const camTarget = V3();
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    const setName = SET_OF[shot];
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    scene.fog = null; scene.background = null; scene.environment = null;
    const cam = cameraFor(shot, t);
    camTarget.copy(cam.tgt);
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    if (setName === 'site') {
      scene.environment = siteEnv; scene.environmentIntensity = 0.6;
      scene.fog = new THREE.Fog(col('#BFD0DE'), 60, 420);
      camera.near = 0.05; camera.far = 3000;
      updateSite(t, shot);
    } else if (setName === 'surface') {
      scene.environment = siteEnv; scene.environmentIntensity = 0.55;
      scene.fog = new THREE.Fog(col('#C8D4DC'), 500, 2600);
      camera.near = 0.6; camera.far = 4000;
      updateSurface(t, shot);
    } else if (setName === 'under') {
      scene.environment = siteEnv; scene.environmentIntensity = 0.12;
      scene.fog = new THREE.FogExp2(col(shot === 'dump' ? '#120C08' : '#1C0E07'), 0.0028);
      camera.near = 0.4; camera.far = 1500;
      updateUnder(t, shot);
    } else if (setName === 'prime') {
      scene.fog = new THREE.Fog(col('#9A6458'), 180, 2400);
      camera.near = 0.3; camera.far = 6000;
      updatePrime(t);
    }
    scene.updateMatrixWorld(true);
    camera.updateProjectionMatrix();
    camera.lookAt(cam.tgt);
    camera.updateMatrixWorld(true);
    if (!opt.sub && !Q.has('cover')) updateOverlay(t, shot);
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 600)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; },
    nest: () => ({ chambers: nest.chambers.length, tunnels: nest.tunnels.length, nodes: nest.nodes.length, routes: routes.list.length }),
    tris: () => renderer.info.render.triangles,
    topH: (x, z) => +und.topH(x, z).toFixed(1),
    room: () => und.ROOM,
    casters: () => { const out = []; const b = new THREE.Box3();
      SETS.under.traverseVisible((o) => { if (o.isMesh && o.castShadow) { b.setFromObject(o); out.push([o.name || o.type, o.isInstancedMesh ? o.count : 1, b.min.toArray().map((v) => Math.round(v)), b.max.toArray().map((v) => Math.round(v))]); } });
      return { key: key.position.toArray().map((v) => Math.round(v)), tgt: key.target.position.toArray().map((v) => Math.round(v)), out }; },
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.02, vignette: 0.28, exposure: 1.0, bloom: 0.12, bloomThreshold: 1.2, bg: P.bg },
    blurSamples(t) {
      const s = shotAt(t)[0];
      const fast = (s === 'hook' && t > 4.3 && t < 7.2) || ['mound', 'trail', 'carry', 'cutleaf', 'weed', 'dump', 'chew', 'eat'].includes(s);
      return fast ? Math.max(1, Number(Q.get('blur') ?? 2)) : 1;
    },
    dof(t) {
      const s = shotAt(t)[0], k = DOF[s];
      if (!k || Q.get('dof') === '0') return null;
      return { focus: s === 'bars' ? 10 : camera.position.distanceTo(camTarget), k, maxR: k * 1.25 };
    },
    look(t) {
      const s = shotAt(t)[0];
      if (s === 'bars') return { exposure: lerp(1.0, 0.45, ramp(t, startOf('bars'), startOf('bars') + 0.4)) };
      if (s === 'prime') return { bloom: 0.2 };
      return {};
    },
  };
}

// scenes/3d/Banana.js -- "The banana you ate this week is a clone": one 3D world cut on the words.
//   shop      the supermarket display: one banana copies itself 1 -> 2 -> 4 -> ... -> 800 into every slot; red flashes
//             ("went wrong"), then the old-photo grade and every finger morphs into the fatter, straighter Gros Michel
//   field     the plantation: rows of banana plants (instanced, per-plant health / growth / glow), the 1950s wave of
//             death, boots / a machete / floodwater carrying the fungus, the Cavendish regrowing as clones, TR4
//   studio    the hero shots: the Gros Michel hand, the sliced banana (the specks), the old banana fading into the new
//   diorama   a soil block cut open under one plant: the corm, a shoot cut off and replanted, fungus threads into the roots
//   globe     the world: banana exports, Tropical Race 4 from Taiwan to Ecuador
// Everything is a pure function of t; the last seconds play the cloning backwards, so the last frame is frame 0.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { track, ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry } from '/scenes/3d/lib/common.js';
import { fingerGeometry, bananaMaterial, crownGeometry, crownMaterial, handLayout } from '/scenes/3d/lib/banana.js';
import { buildShop } from '/scenes/3d/lib/shop.js';
import { buildField, FARM, FARM_SIZE, FIELD_HALF, farmOrigin, groundH } from '/scenes/3d/lib/field.js';
import { buildStudio } from '/scenes/3d/lib/studio.js';
import { buildDiorama, CORM, BLOCK } from '/scenes/3d/lib/diorama.js';
import { buildEarth } from '/scenes/3d/lib/earth.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, W / HH, 0.01, 2000);
  scene.add(camera);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const roomEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const smooth = (a, b, x) => ramp(x, a, b, (u) => u * u * (3 - 2 * u));

  // ================================================================== sets
  const SETS = { shop: new THREE.Group(), field: new THREE.Group(), studio: new THREE.Group(), dio: new THREE.Group(), globe: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.shop.position.set(0, -1000, 0);
  SETS.studio.position.set(300, -1000, 0);
  SETS.dio.position.set(-300, -1000, 0);
  SETS.globe.position.set(0, -1000, 300);
  const inSet = (name, v) => v.clone().add(SETS[name].position);

  // ---------------------------------------------------------------- the studio, the soil diorama, the globe
  const studio = buildStudio(P); SETS.studio.add(studio.group);
  const dio = buildDiorama(P); SETS.dio.add(dio.group);
  const earth = buildEarth(); SETS.globe.add(earth.group);
  { const sun = new THREE.DirectionalLight('#FFF4E6', 2.8); sun.position.set(-3, 2.2, 3.2); const hemi = new THREE.HemisphereLight('#9CB8FF', '#0A1020', 0.55);
    SETS.globe.add(sun, sun.target, hemi); }

  // ---------------------------------------------------------------- the plantation
  const field = buildField(P, renderer); SETS.field.add(field.group);
  const FU = field.U, PU = field.plants.PU, REC = field.plants.rec;
  const fieldEnv = {};

  // ---------------------------------------------------------------- the shop and its clones
  const shop = buildShop(P); SETS.shop.add(shop.group);
  const slots = shop.slots;
  // the hero: a finger in the upper row of a front hand (bottom tier, top layer, middle)
  const heroSlot = slots.findIndex((s) => s.tier === 0 && s.layer === 1 && s.finger === 5 && Math.abs(new THREE.Vector3().setFromMatrixPosition(s.m).x) < 0.12);
  const heroM = slots[heroSlot].m;
  const heroPos = V3(0, 0, 0).applyMatrix4(heroM);
  // order the slots by distance from the hero: copies fly outwards, generation by generation
  const order = slots.map((s, i) => i).sort((a, b) => {
    const pa = V3(0, 0, 0).applyMatrix4(slots[a].m), pb = V3(0, 0, 0).applyMatrix4(slots[b].m);
    const da = a === heroSlot ? -1 : pa.distanceTo(heroPos) + (slots[a].hand === slots[heroSlot].hand ? -10 : 0);
    const db = b === heroSlot ? -1 : pb.distanceTo(heroPos) + (slots[b].hand === slots[heroSlot].hand ? -10 : 0);
    return da - db;
  });
  const NF = slots.length;
  const fGeoLo = fingerGeometry(30, 14), fGeoHi = fingerGeometry(120, 48);
  const aGlow = new THREE.InstancedBufferAttribute(new Float32Array(NF * 4), 4); aGlow.setUsage(THREE.DynamicDrawUsage);
  const aMorphI = new THREE.InstancedBufferAttribute(new Float32Array(NF), 1); aMorphI.setUsage(THREE.DynamicDrawUsage);
  fGeoLo.setAttribute('aGlow', aGlow); fGeoLo.setAttribute('aMorphI', aMorphI);
  const fMatI = bananaMaterial({ instanced: true });
  const fingers = new THREE.InstancedMesh(fGeoLo, fMatI, NF);
  fingers.castShadow = true; fingers.receiveShadow = true; fingers.frustumCulled = false;
  SETS.shop.add(fingers);
  const heroMat = bananaMaterial();
  const hero = new THREE.Mesh(fGeoHi, heroMat); hero.castShadow = true; hero.receiveShadow = true;
  SETS.shop.add(hero);
  const nHands = 1 + Math.max(...slots.map((s) => s.hand));
  const crowns = new THREE.InstancedMesh(crownGeometry(), crownMaterial(), nHands);
  crowns.castShadow = true; crowns.frustumCulled = false; SETS.shop.add(crowns);
  const handM = []; slots.forEach((s) => { handM[s.hand] = s.handM; });

  // generations: copy i (in birth order) is born from copy i - 2^(g-1)
  const GEN = [0, 1.30, 1.58, 1.82, A.clone, A.clone + 0.2, A.clone + 0.4, A.clone + 0.6, A.clone + 0.8, A.clone + 0.98, A.clone + 1.16];
  const rg = mulberry(5);
  const gen = new Int32Array(NF), parent = new Int32Array(NF), born = new Float32Array(NF), dur = new Float32Array(NF);
  const slotPos = [], slotQ = [];
  for (let i = 0; i < NF; i++) {
    const m = slots[order[i]].m, p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    m.decompose(p, q, s); slotPos.push(p); slotQ.push(q);
  }
  for (let i = 0; i < NF; i++) {
    const g = i === 0 ? 0 : Math.floor(Math.log2(i)) + 1;
    gen[i] = g; parent[i] = i === 0 ? 0 : i - (1 << (g - 1));
    born[i] = i === 0 ? -99 : GEN[Math.min(g, GEN.length - 1)] + (g > 3 ? rg() * 0.12 : 0);
    dur[i] = 0.3 + 0.3 * Math.min(1, slotPos[parent[i]].distanceTo(slotPos[i]) / 1.4);
  }
  const handOf = (i) => slots[order[i]].hand;
  const handLand = new Float32Array(nHands).fill(99), handFirst = new Float32Array(nHands).fill(99);
  for (let i = 0; i < NF; i++) {
    const h = handOf(i), land = i === 0 ? -99 : born[i] + dur[i];
    handFirst[h] = Math.min(handFirst[h], land);
  }
  // the hero's hand: its crown shows once a second finger lands
  { const h = handOf(0); let second = 99; for (let i = 1; i < NF; i++) if (handOf(i) === h) second = Math.min(second, born[i] + dur[i]); handFirst[h] = second; }

  // pose of copy i at clock tau (memoised per frame)
  const poseCache = new Map();
  const tmpQ = new THREE.Quaternion();
  function poseAt(i, tau) {
    const key = i * 1e5 + Math.round(tau * 1000);
    const c = poseCache.get(key); if (c) return c;
    let r;
    if (i === 0 || tau >= born[i] + dur[i]) r = { p: slotPos[i], q: slotQ[i], u: 1 };
    else {
      const from = poseAt(parent[i], Math.min(tau, born[i]));
      const u = clamp01((tau - born[i]) / dur[i]), e = ease.inOut(u);
      const p = from.p.clone().lerp(slotPos[i], e);
      p.y += Math.sin(Math.PI * e) * (0.04 + 0.22 * from.p.distanceTo(slotPos[i]));
      r = { p, q: from.q.clone().slerp(slotQ[i], e), u };
    }
    poseCache.set(key, r);
    return r;
  }

  // ================================================================== the clock of the cloning (the hook, and backwards at the end)
  const END0 = D - 4.6;                                    // the copies fly home over the last 4.6 s
  const HOOK_SPAN = A.shop + 0.15;                         // the forward cloning takes this long
  function cloneClock(t) {
    if (t < END0) return t;
    return HOOK_SPAN * clamp01((D - t) / (D - END0));
  }

  // ================================================================== cameras
  const shopW = (v) => v.clone().add(SETS.shop.position);
  const heroMid = V3(0.1, 0.03, 0).applyMatrix4(heroM);
  const dispC = shop.center.clone();
  function shopCam(tau, t) {
    // distance out from the hero along a direction that turns from front-left-above to straight down the aisle
    const d = track(tau, [[0, 0.33], [1.2, 0.34], [1.62, 0.42], [A.clone, 0.62], [2.5, 1.15], [3.0, 2.0], [3.5, 3.0], [A.shop + 0.1, 3.5]], { log: true, fn: ease.inOut });
    const w = smooth(1.15, A.shop + 0.1, tau);
    const d0 = V3(-0.9, 0.45, 0.2).normalize(), d1 = V3(-0.5, 0.3, 1).normalize();
    const dir = d0.clone().lerp(d1, w).normalize();
    const handC = heroMid.clone().add(V3(0, -0.01, 0.0));
    const tgt = heroMid.clone().lerp(handC, smooth(1.2, 1.9, tau)).lerp(dispC.clone().add(V3(0.1, 0.1, 0.1)), smooth(2.15, A.shop, tau));
    // a slow orbit in the macro so frame 0 already moves
    dir.applyAxisAngle(V3(0, 1, 0), 0.12 * Math.sin((t / D) * Math.PI * 2) - 0.06 * (1 - w));
    return { pos: tgt.clone().addScaledVector(dir, d), tgt, fov: lerp(30, 36, w), focus: d, k: clamp01(1 - w) * 20 + 4.0, roll: lerp(-0.75, 0, smooth(1.0, 2.6, tau)) };
  }
  // the slice: where the knife cuts, in studio coordinates (tw = along the banana, h = across it, flat)
  function sliceCut() {
    const sl = studio.slice, cp = sl.cutSp.p, ct = sl.cutSp.t;
    const p = V3(cp.x + sl.lie.position.x, sl.lie.position.y, sl.lie.position.z - cp.y);
    const tw = V3(ct.x, 0, -ct.y).normalize(), h = V3(ct.y, 0, ct.x).normalize();
    return { p, tw, h };
  }
  // a furrow in the middle farm (between two rows of plants) for the ground-level shots
  const ROWZ = farmOrigin(1, 1)[1] + 7 * FARM.sp;
  const bootX = (t) => -8 + 1.25 * (t - startOf('ground'));
  function cameraFor(name, t) {
    const s0 = startOf(name), s1 = endOf(name), u = clamp01((t - s0) / (s1 - s0));
    const L = (a, b, k = u) => a.clone().lerp(b, ease.inOut(k));
    switch (name) {
      case 'shop': case 'ask': {
        const tau = cloneClock(t);
        if (name === 'shop' && t > A.shop + 0.1) {
          // wide on the full stand; a slow push; then (old photo) a dolly in to one Gros Michel hand
          const base = shopCam(A.shop + 0.1, t);
          const push = smooth(A.shop, A.because0, t) * 0.5;
          const gmH = V3(0.1, 0.03, 0).applyMatrix4(slots[slots.findIndex((s) => s.tier === 1 && s.layer === 1 && s.finger === 2 && new THREE.Vector3().setFromMatrixPosition(s.m).x > 0.25)].m);
          const k = smooth(A.because0 - 0.4, A.ate2 + 0.1, t);
          const pos = base.pos.clone().add(V3(0, 0, -push)).lerp(gmH.clone().add(V3(0.32, 0.26, 0.42)), k);
          const tgt = base.tgt.clone().lerp(gmH, k);
          return { pos: shopW(pos), tgt: shopW(tgt), fov: lerp(36, 30, k), focus: pos.distanceTo(tgt), k: 2.2 + 12 * k };
        }
        if (name === 'ask' && t < END0) {
          const base = shopCam(A.shop + 0.1, t);
          const k = smooth(startOf('ask'), END0, t);
          const pos = base.pos.clone().add(V3(0.25 * Math.sin(k * 2), 0, -0.3 * k));
          return { pos: shopW(pos), tgt: shopW(base.tgt), fov: base.fov, focus: base.focus, k: base.k };
        }
        const c = shopCam(tau, t);
        return { pos: shopW(c.pos), tgt: shopW(c.tgt), fov: c.fov, focus: c.focus, k: c.k, roll: c.roll };
      }
      case 'wiped': return { pos: L(V3(12, 13, 52), V3(7, 10.5, 34)), tgt: L(V3(-4, 1, -12), V3(-6, 0.5, -24)), fov: 40, focus: 40, k: 0 };
      case 'again': return { pos: L(V3(30, 1.55, ROWZ), V3(22, 1.7, ROWZ)), tgt: L(V3(-10, 1.2, ROWZ - 0.3), V3(-10, 1.3, ROWZ - 0.3)), fov: 40, focus: 20, k: 1.5 };
      case 'rows': return { pos: L(V3(-48, 10, 52), V3(-44, 13, 48)), tgt: L(V3(-18, 0, 14), V3(-14, 0, 10)), fov: 42, focus: 40, k: 0 };
      case 'ground': {
        const bx = bootX(t);
        const pos = V3(bx - 2.1 + 0.9 * u, 0.5 + 0.12 * u, ROWZ + 0.55 - 0.05 * u);
        const tgt = V3(bx + 0.6 + 1.0 * smooth(A.tools - 0.3, A.flood, t), 0.14, ROWZ - 0.05);
        return { pos, tgt, fov: 44, focus: pos.distanceTo(tgt), k: 6 };
      }
      case 'farms': {
        const a = -0.6 + 0.35 * u;
        return { pos: V3(-20 + Math.cos(a) * 70, 52 - 6 * u, -20 + Math.sin(a) * 70), tgt: V3(-18, 0, -18), fov: 44, focus: 90, k: 0 };
      }
      case 'regrow': return { pos: L(V3(52, 5, 30), V3(44, 6.5, 24)), tgt: L(V3(4, 1, -4), V3(2, 1.5, -6)), fov: 40, focus: 40, k: 0 };
      case 'kills': return { pos: L(V3(-2, 7.5, ROWZ + 9), V3(-9, 8, ROWZ + 7)), tgt: L(V3(-38, 1.0, ROWZ - 10), V3(-42, 0.8, ROWZ - 12)), fov: 42, focus: 30, k: 0 };
      // ---- the studio
      case 'gm': case 'morph': {
        const tg = V3(0.015, 0.03, 0.0);
        const az = name === 'gm' ? lerp(0.55, 0.05, ease.inOut(u)) : lerp(-0.75, -0.35, ease.inOut(u));
        const el = name === 'gm' ? lerp(0.42, 0.3, u) : lerp(0.55, 0.42, u);
        const d = name === 'gm' ? lerp(0.62, 0.47, ease.inOut(u)) : lerp(0.58, 0.46, ease.inOut(u));
        const pos = tg.clone().add(V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(d));
        return { pos: inSet('studio', pos), tgt: inSet('studio', tg), fov: 38, focus: d, k: 9 };
      }
      case 'slice': {
        const c = sliceCut();
        const a = smooth(20.55, 21.5, t), b = smooth(21.5, endOf('slice'), t);
        const p0 = c.p.clone().addScaledVector(c.h, -0.24).add(V3(0, 0.2, 0)).addScaledVector(c.tw, 0.1);
        const p1 = c.p.clone().addScaledVector(c.tw, 0.13).addScaledVector(c.h, -0.04).add(V3(0, 0.05, 0));
        const p2 = c.p.clone().addScaledVector(c.tw, 0.085).addScaledVector(c.h, -0.02).add(V3(0, 0.03, 0));
        const pos = p0.clone().lerp(p1, a).lerp(p2, b).add(V3(0.02 * Math.sin(t * 0.7), 0, 0));
        const tgt = c.p.clone().add(V3(0, 0.012 * (1 - a), 0)).addScaledVector(c.tw, -0.01 * (1 - a));
        return { pos: inSet('studio', pos), tgt: inSet('studio', tgt), fov: lerp(36, 32, a), focus: pos.distanceTo(tgt), k: lerp(10, 16, a) };
      }
      // ---- the diorama (the cut face is at z = BLOCK.d / 2)
      case 'sucker': return { pos: inSet('dio', L(V3(1.9, 0.95, 5.0), V3(1.6, 0.8, 4.4))), tgt: inSet('dio', L(V3(0.35, 0.3, dio.FACE), V3(0.6, 0.3, dio.FACE))), fov: 38, focus: 3.8, k: 1.0 };
      case 'soil': return { pos: inSet('dio', L(V3(0.5, 0.25, 3.9), V3(0.2, 0.1, 3.3))), tgt: inSet('dio', L(V3(-0.15, -0.38, dio.FACE), V3(-0.05, -0.36, dio.FACE))), fov: 40, focus: 2.3, k: 0.8 };
      case 'wilt': return { pos: inSet('dio', L(V3(1.0, 0.6, 5.2), V3(1.8, 1.4, 7.6))), tgt: inSet('dio', L(V3(0, 0.4, 0.6), V3(0, 1.3, 0.4))), fov: 40, focus: 7, k: 0.6 };
      case 'resist': return { pos: inSet('dio', L(V3(-0.7, 0.3, 4.0), V3(-0.4, 0.2, 3.4))), tgt: inSet('dio', L(V3(-0.1, -0.35, dio.FACE), V3(0.0, -0.33, dio.FACE))), fov: 40, focus: 2.6, k: 0.8 };
      // ---- the globe
      case 'world': case 'asia': case 'spreadmap': {
        const d = name === 'world' ? lerp(4.7, 4.3, u) : name === 'asia' ? lerp(4.6, 3.7, smooth(49.2, endOf('asia'), t))
          : lerp(4.5, 3.05, smooth(57.3, 58.7, t)) + 0.5 * smooth(59.2, endOf('spreadmap'), t);
        const ty = name === 'spreadmap' ? lerp(0.32, 0.12, smooth(57.3, 58.7, t)) : 0.32;
        const tgt = V3(0, ty, 0), pos = V3(0.12 * Math.sin(t * 0.21), ty + 0.05, d);
        return { pos: inSet('globe', pos), tgt: inSet('globe', tgt), fov: 36, focus: d, k: 0 };
      }
    }
    return { pos: V3(0, -998, 5), tgt: V3(0, -999, 0), fov: 40, focus: 5, k: 0 };
  }
  const setOf = (name) => ({ shop: 'shop', ask: 'shop', wiped: 'field', again: 'field', rows: 'field', ground: 'field', farms: 'field', regrow: 'field', kills: 'field',
    gm: 'studio', slice: 'studio', morph: 'studio', sucker: 'dio', soil: 'dio', wilt: 'dio', resist: 'dio', world: 'globe', asia: 'globe', spreadmap: 'globe' }[name] || 'shop');

  // ================================================================== overlays
  const RED = '#FF5636', YEL = '#FFD23A', CY = P.cool;
  const scrim = ov.el('', '');
  Object.assign(scrim.style, { width: '1080px', height: '780px', background: 'linear-gradient(rgba(3,6,8,0.6), rgba(3,6,8,0.32) 55%, rgba(3,6,8,0))' });
  scrim.parentNode.insertBefore(scrim, scrim.parentNode.firstChild);
  const ICON = {
    comment: '<svg width="150" height="150" viewBox="0 0 24 24" style="filter:drop-shadow(0 4px 14px rgba(0,0,0,.7))"><path fill="#F7F3EC" d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/><circle cx="8" cy="10" r="1.5" fill="#15130F"/><circle cx="12" cy="10" r="1.5" fill="#15130F"/><circle cx="16" cy="10" r="1.5" fill="#15130F"/></svg>',
    share: '<svg width="150" height="150" viewBox="0 0 24 24" style="filter:drop-shadow(0 4px 14px rgba(0,0,0,.7))"><path fill="#F7F3EC" transform="translate(24,0) scale(-1,1)" d="M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11z"/></svg>',
    like: '<svg width="150" height="150" viewBox="0 0 24 24" style="filter:drop-shadow(0 4px 14px rgba(0,0,0,.7))"><path fill="#F7F3EC" d="M2 21h4V9H2v12zm20-11c0-1.1-.9-2-2-2h-6.3l.95-4.57.03-.32c0-.41-.17-.79-.44-1.06L13.17 2 6.59 8.59C6.22 8.95 6 9.45 6 10v9c0 1.1.9 2 2 2h9c.83 0 1.54-.5 1.84-1.22l3.02-7.05c.09-.23.14-.47.14-.73v-2z"/></svg>',
  };
  // [html, class, colour, x, y, in, out, pop]
  const LABS = [
    ['CLONE', 't big', CY, 540, 450, A.clone - 0.08, A.andthat, 1],
    ['SAME GENES · EVERY ONE', 't label', null, 540, 660, A.clone + 0.4, A.andthat],
    ["YOUR GRANDPARENTS’", 't small', '#F2E2C0', 540, 380, A.grand - 0.1, startOf('wiped'), 1],
    ['BANANA', 't mid', '#F2E2C0', 540, 470, A.grand + 0.1, startOf('wiped'), 1],
    ['FUNGUS', 't mid', RED, 540, 400, A.fungus0 - 0.05, A.y1950 - 0.05, 1],
    ['1950s', 't huge', RED, 540, 420, A.y1950 - 0.05, startOf('gm'), 1],
    ['WIPED OUT · AS AN EXPORT CROP', 't label', null, 540, 590, A.y1950 + 0.3, startOf('gm')],
    ['GROS MICHEL', 't mid', YEL, 540, 400, A.gros - 0.08, A.people - 0.1, 1],
    ['“BIG MIKE”', 't label', null, 540, 500, A.gros + 0.35, A.people - 0.1],
    ['PEOPLE WHO TASTED IT SAY', 't label', null, 540, 360, A.people - 0.05, startOf('again')],
    ['EVEN SWEETER', 't mid', YEL, 540, 470, A.sweeter - 0.08, startOf('again'), 1],
    ['NOW: THE CAVENDISH', 't label', null, 540, 360, A.now1 - 0.05, startOf('slice')],
    ['AGAIN', 't big', RED, 540, 480, A.again - 0.06, startOf('slice'), 1],
    ['NO SEEDS THAT GROW', 't mid2', null, 540, 400, A.noseeds - 0.08, startOf('sucker'), 1],
    ['JUST TINY SPECKS THAT NEVER GROW', 't label', CY, 540, 500, A.grow, startOf('sucker')],
    ['SHOOT', 't mid', CY, 540, 400, A.shoot - 0.05, startOf('rows'), 1],
    ['CUT · REPLANTED', 't label', null, 540, 500, A.cut + 0.1, startOf('rows')],
    ['SAME GENES', 't mid', CY, 540, 400, A.genes - 0.06, A.weak - 0.1, 1],
    ['SAME WEAKNESS', 't mid2', RED, 540, 400, A.weak - 0.06, startOf('soil'), 1],
    ['SOIL FUNGUS', 't mid2', RED, 540, 400, A.soil - 0.05, startOf('wilt'), 1],
    ['FUSARIUM', 't label', null, 540, 495, A.fungus2, startOf('wilt')],
    ['PANAMA DISEASE', 't mid2', RED, 540, 400, A.panama - 0.06, startOf('ground'), 1],
    ['BOOTS', 't mid', null, 540, 330, A.boots - 0.06, startOf('farms'), 1],
    ['TOOLS', 't mid', null, 540, 440, A.tools - 0.06, startOf('farms'), 1],
    ['FLOODWATER', 't mid', null, 540, 550, A.flood - 0.06, startOf('farms'), 1],
    ['FARM → FARM', 't mid2', RED, 540, 400, A.farm - 0.06, A.until + 0.3, 1],
    ['GROS MICHEL', 't small', '#CFC4B0', 540, 360, A.switched - 0.1, startOf('resist')],
    ['CAVENDISH', 't mid', YEL, 540, 460, A.cavendish - 0.06, startOf('resist'), 1],
    ['RESISTANT', 't mid', CY, 540, 400, A.couldnt - 0.06, startOf('regrow'), 1],
    ['CLONES AGAIN', 't mid2', CY, 540, 400, A.sameway - 0.06, startOf('world'), 1],
    ['99%', 't huge', YEL, 540, 400, A.almost - 0.06, startOf('asia'), 1],
    ['OF EXPORTS TO RICH COUNTRIES', 't label', null, 540, 545, A.almost + 0.3, startOf('asia')],
    ['ARE CAVENDISH CLONES', 't label', null, 540, 598, A.almost + 0.5, startOf('asia')],
    ['1990s', 't huge', RED, 540, 400, A.y1990 - 0.06, A.tropical - 0.1, 1],
    ['TROPICAL RACE 4', 't mid2', RED, 540, 400, A.tropical - 0.06, startOf('kills'), 1],
    ['A NEW STRAIN · ASIA', 't label', null, 540, 495, A.race4, startOf('kills')],
    ['KILLS THE CAVENDISH', 't mid2', RED, 540, 400, A.kills - 0.06, startOf('spreadmap'), 1],
    ['NO CURE', 't label', null, 540, 495, A.cav2 + 0.2, startOf('spreadmap')],
    ['2025', 't huge', RED, 540, 400, A.y2025 - 0.06, A.ecuador - 0.1, 1],
    ['ECUADOR', 't mid', RED, 540, 400, A.ecuador - 0.06, startOf('ask'), 1],
    ['#1 BANANA EXPORTER', 't small', YEL, 540, 500, A.biggest - 0.06, startOf('ask'), 1],
    ['TR4 IS NOW IN 26 COUNTRIES', 't label', null, 540, 590, A.earth - 0.5, startOf('ask')],
    [ICON.comment, '', null, 540, 330, A.tell - 0.1, A.send - 0.15, 1],
    ['WHICH BANANAS', 't mid2', YEL, 540, 480, A.comments - 0.1, A.send - 0.15, 1],
    ['DO YOU GET?', 't mid2', YEL, 540, 575, A.comments + 0.05, A.send - 0.15],
    ['TELL ME WHERE YOU LIVE', 't label', null, 540, 670, A.live - 0.1, A.send - 0.15],
    [ICON.like, '', null, 440, 330, A.send - 0.1, D - 0.55, 1],
    [ICON.share, '', null, 640, 330, A.send - 0.1, D - 0.55, 1],
    ['SEND THIS', 't mid', null, 540, 490, A.send - 0.08, D - 0.55, 1],
    ['TO SOMEONE WHO EATS', 't label', null, 540, 590, A.someone - 0.1, D - 0.55],
    ['ONE EVERY DAY', 't label', YEL, 540, 642, A.everyday - 0.1, D - 0.55],
  ].map(([html, cls, col, x, y, a, b, pop]) => { const e = ov.el(html, cls); if (col) e.style.color = col; return { e, x, y, a, b, pop }; });
  // the hook's top line ("YOUR BANANA IS A" ... CLONE) and the live copy counter; both come back at the very end
  const hookTop = ov.el('YOUR BANANA IS A', 't small'); hookTop.style.color = '#F7F3EC';
  const counter = ov.el('×1', 't small'); counter.style.color = CY;
  // labels that follow a point on the globe (TR4 years)
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.22 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };

  // ================================================================== update
  const m4 = new THREE.Matrix4(), one = V3(1, 1, 1), zero = V3(1e-5, 1e-5, 1e-5);
  const cyan = new THREE.Color(P.cool), red = new THREE.Color('#FF3020');
  let look = {};
  function updateShop(t, shot) {
    poseCache.clear();
    const tau = cloneClock(t);
    // the old-photo morph: every finger turns into a Gros Michel (a wave from the middle), the sign changes
    const old = shot === 'shop' ? smooth(A.once + 0.05, A.because0 + 0.15, t) : 0;
    const flash = shot === 'shop' ? Math.max(Math.exp(-Math.abs(t - A.wrong - 0.05) * 9), Math.exp(-Math.abs(t - A.once - 0.05) * 9)) * (t > A.wrong - 0.2 ? 1 : 0) : 0;
    const wave = (d) => Math.exp(-Math.pow((tau - 3.45 - d * 0.35) / 0.12, 2));     // the cyan check across the stand
    for (let i = 0; i < NF; i++) {
      const o = order[i];
      if (tau < born[i]) { m4.compose(slotPos[i], slotQ[i], zero); fingers.setMatrixAt(o, m4); aGlow.setXYZW(o, 0, 0, 0, 0); continue; }
      const p = poseAt(i, tau);
      m4.compose(p.p, p.q, one);
      fingers.setMatrixAt(o, m4);
      const age = tau - born[i];
      let g = i === 0 ? 0 : Math.exp(-age * 3.5) * 0.8;
      const dd = slotPos[i].distanceTo(slotPos[0]);
      g += wave(dd) * 0.9;
      const mi = clamp01(old * 1.6 - dd * 0.35);
      aMorphI.setX(o, mi);
      if (flash > 0.01) aGlow.setXYZW(o, red.r, red.g, red.b, flash * 3.4);
      else aGlow.setXYZW(o, cyan.r, cyan.g, cyan.b, g);
    }
    // the hero is drawn at full detail; its instance hides
    const p0 = poseAt(0, tau);
    m4.compose(slotPos[0], slotQ[0], zero); fingers.setMatrixAt(order[0], m4);
    hero.position.copy(p0.p); hero.quaternion.copy(p0.q);
    heroMat.userData.U.uMorph.value = clamp01(old * 1.6);
    heroMat.userData.U.uScan.value = tau < 1.25 ? ((tau * 0.9 + 0.05) % 1.15) - 0.05 : -1;
    heroMat.userData.U.uGlow.value.set(flash > 0.01 ? red.r : cyan.r, flash > 0.01 ? red.g : cyan.g, flash > 0.01 ? red.b : cyan.b,
      flash > 0.01 ? flash * 3.4 : Math.max(0, ...[1, 2, 3].map((g) => Math.exp(-Math.abs(tau - GEN[g]) * 7) * 0.8)));
    fingers.instanceMatrix.needsUpdate = true; aGlow.needsUpdate = true; aMorphI.needsUpdate = true;
    // crowns appear as their hand fills
    for (let h = 0; h < nHands; h++) {
      const a = clamp01((tau - handFirst[h] + 0.05) / 0.2);
      m4.copy(handM[h]); if (a < 1) m4.multiply(new THREE.Matrix4().makeScale(Math.max(1e-4, a), Math.max(1e-4, a), Math.max(1e-4, a)));
      crowns.setMatrixAt(h, m4);
    }
    crowns.instanceMatrix.needsUpdate = true;
    shop.sign.old.opacity = old; shop.sign.modern.opacity = 1 - old;
    // light: a flicker on "went wrong"
    const fl = shot === 'shop' && t > A.wrong - 0.1 && t < A.because0 ? 1 - 0.55 * Math.max(0, Math.sin(t * 61) * Math.sin(t * 23.7)) * fadeWin(t, A.wrong - 0.1, A.because0, 0.1) : 1;
    shop.key.intensity = 32 * fl; shop.fill.intensity = 0.45 * fl;
    look = { sepia: old * 0.82, keepRed: 1, scratch: old * 0.8, exposure: (1.0 - 0.32 * old) * (0.7 + 0.3 * fl), grain: 0.022 + 0.03 * old, vignette: 0.3 + 0.25 * old, tint: old > 0.01 ? '#FFF4E4' : '#ffffff' };
  }

  // ---------------------------------------------------------------- the plantation per shot
  const FLOOK = {
    old:   { sun: V3(0.4, 0.62, 0.35), sunC: '#FFE6C0', sunI: 3.0, top: '#5F8FC8', hor: '#E2E4DC', hemi: ['#C8D6E6', '#6A5638', 1.0], cloud: 0.5, storm: 0, fog: ['#D8D8CE', 0.0016] },
    gold:  { sun: V3(-0.75, 0.2, 0.25), sunC: '#FFC27A', sunI: 3.4, top: '#4F79B8', hor: '#F2C99A', hemi: ['#BFD0E8', '#6A4A2A', 0.75], cloud: 0.55, storm: 0, fog: ['#E9C9A0', 0.0018] },
    day:   { sun: V3(0.45, 0.7, 0.3), sunC: '#FFF0D8', sunI: 3.3, top: '#2F6EC2', hor: '#CFE2EE', hemi: ['#BCD5F2', '#5E4A30', 1.0], cloud: 0.45, storm: 0, fog: ['#C4D8E8', 0.0011] },
    storm: { sun: V3(0.3, 0.55, -0.4), sunC: '#E8E2D6', sunI: 1.2, top: '#56606B', hor: '#A9AFB2', hemi: ['#AEB8C2', '#4A3E30', 1.5], cloud: 1.0, storm: 1, fog: ['#9EA4A6', 0.0035] },
    aft:   { sun: V3(0.6, 0.4, 0.5), sunC: '#FFD9A6', sunI: 3.2, top: '#3C6FB2', hor: '#E6D8C0', hemi: ['#BFD0E8', '#6A5030', 0.9], cloud: 0.5, storm: 0, fog: ['#D6D2C4', 0.0012] },
    dusk:  { sun: V3(-0.8, 0.12, -0.45), sunC: '#FF9A50', sunI: 3.0, top: '#3A4E7A', hor: '#E8A070', hemi: ['#8C9CC0', '#4A3020', 0.6], cloud: 0.7, storm: 0.2, fog: ['#C88A60', 0.0022] },
  };
  const lookOfField = { wiped: 'old', again: 'gold', rows: 'day', ground: 'storm', farms: 'aft', regrow: 'day', kills: 'dusk' };
  const fieldFog = new THREE.FogExp2('#CADCE6', 0.004);
  for (const [k, L] of Object.entries(FLOOK)) {
    const s2 = new THREE.Scene(); const U2 = { ...FU, uTop: { value: new THREE.Color(L.top) }, uHor: { value: new THREE.Color(L.hor) },
      uSunDir: { value: L.sun.clone().normalize() }, uSunCol: { value: new THREE.Color(L.sunC) }, uCloud: { value: L.cloud }, uStorm: { value: L.storm } };
    const sk = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), field.sky.material.clone()); sk.material.uniforms = U2; s2.add(sk);
    fieldEnv[k] = pmrem.fromScene(s2, 0.02, 0.1, 1000).texture;
  }
  const infOff = () => { for (const v of FU.uInf.value) v.set(0, 0, 0, 0); };
  const recNear = (x, z) => { let b = 0, bd = 1e9; REC.forEach((r, i) => { const d = (r.x - x) ** 2 + (r.z - z) ** 2; if (d < bd) { bd = d; b = i; } }); return b; };
  const ORIGIN = REC[recNear(-22, 16)];
  function updateField(t, shot) {
    const Lk = FLOOK[lookOfField[shot]];
    FU.uTop.value.set(Lk.top); FU.uHor.value.set(Lk.hor); FU.uSunCol.value.set(Lk.sunC); FU.uSunDir.value.copy(Lk.sun).normalize();
    FU.uCloud.value = Lk.cloud; FU.uStorm.value = Lk.storm; FU.uTime.value = t; FU.uWet.value = 0; FU.uFlowR.value = 0;
    field.sun.color.set(Lk.sunC); field.sun.intensity = Lk.sunI;
    field.hemi.color.set(Lk.hemi[0]); field.hemi.groundColor.set(Lk.hemi[1]); field.hemi.intensity = Lk.hemi[2];
    fieldFog.color.set(Lk.fog[0]); fieldFog.density = Lk.fog[1]; scene.fog = fieldFog;
    scene.environment = fieldEnv[lookOfField[shot]]; scene.environmentIntensity = 0.6;
    const gm = ['wiped', 'ground', 'farms'].includes(shot) ? 1 : 0;
    PU.uGM.value = gm; PU.uBag.value = gm ? 0 : 1; PU.uTime.value = t; PU.uWind.value = shot === 'ground' ? 2.2 : 1;
    PU.uSun.value.copy(Lk.sun).normalize();
    infOff(); FU.uRed.value.set('#FF2A10');
    field.water.visible = false; field.machete.group.visible = false; for (const b of field.boots) b.visible = false; field.prints.visible = false;
    for (const r of REC) { r.health = 0; r.grow = 1; r.glow = 0; }
    const front = (r, cx, cz, rad, w = 10) => clamp01((rad - Math.sqrt((r.x - cx) ** 2 + (r.z - cz) ** 2)) / w);
    if (shot === 'wiped') {
      const rad = Math.max(0, 6 + (t - startOf('wiped')) * 26);
      FU.uInf.value[0].set(-6, -38, rad, 1); FU.uRed.value.set('#FF2A10').multiplyScalar(2.2);
      for (const r of REC) r.health = front(r, -6, -38, rad, 9);
      look = { sepia: 1, keepRed: 1, scratch: 0.8, exposure: 0.82, grain: 0.05, vignette: 0.55 };
    } else if (shot === 'again') {
      const rad = 4 + 9 * smooth(startOf('again'), endOf('again'), t);
      FU.uInf.value[0].set(-12, ROWZ - 2, rad, 1);
      for (const r of REC) r.health = front(r, -12, ROWZ - 2, rad - 3, 10) * 0.5;
    } else if (shot === 'rows' || shot === 'regrow') {
      const t0 = startOf(shot) + 0.05;
      const ox = shot === 'rows' ? ORIGIN.x : 30, oz = shot === 'rows' ? ORIGIN.z : 20;
      for (const r of REC) {
        const d = Math.sqrt((r.x - ox) ** 2 + (r.z - oz) ** 2) / FARM.sp;
        const b = t0 + d * 0.032;
        const a = clamp01((t - b) / 0.35);
        r.grow = a <= 0 ? 0 : ease.out(a) * (1 + 0.12 * Math.sin(Math.PI * a));
        r.glow = a > 0 ? Math.exp(-(t - b) * 2.5) * 1.2 : 0;
        if (shot === 'rows') {
          const wk = Math.exp(-Math.pow((t - A.weak - 0.1) / 0.18, 2)) + 0.6 * smooth(A.weak, A.weak + 0.3, t) * (0.6 + 0.4 * Math.sin(t * 9));
          if (t > A.weak - 0.4) r.glow = -wk * 1.3;
        }
      }
    } else if (shot === 'ground') {
      FU.uWet.value = smooth(A.flood - 0.1, A.flood + 0.4, t) * 0.8;
      for (const r of REC) { const d = Math.abs(r.z - ROWZ); r.health = d < 30 ? 0.25 + 0.2 * Math.sin(r.seed * 30) : 0; }
      // boots walking along the furrow, leaving glowing prints
      const s0 = startOf('ground'), stepT = 0.5;
      for (let f = 0; f < 2; f++) {
        const b = field.boots[f]; b.visible = true;
        const ph = (t - s0) / stepT - f * 1;                     // each foot steps every 2 * stepT
        const k = Math.floor(ph / 2), w = ph / 2 - k;            // w in [0,1): 0..0.5 planted, 0.5..1 swing
        const x0 = -8 + (k * 2 + f) * stepT * 1.25 + 0.3, sw = w > 0.5 ? ease.inOut((w - 0.5) * 2) : 0;
        const x = x0 + sw * 2 * stepT * 1.25;
        const z = ROWZ + (f ? 0.13 : -0.13);
        b.position.set(x, groundH(x, z) + 0.05 + Math.sin(sw * Math.PI) * 0.12, z);
        b.rotation.set(0, 0, w > 0.5 ? Math.sin(sw * Math.PI) * 0.35 - 0.1 * sw : 0);
      }
      field.prints.visible = true;
      const m = new THREE.Matrix4();
      for (let i = 0; i < field.NPR; i++) {
        const f = i % 2, k = Math.floor(i / 2);
        const x = -8 + (k * 2 + f) * 0.5 * 1.25 + 0.36, z = ROWZ + (f ? 0.13 : -0.13);
        const tPlant = s0 + (k * 2 + f + 1) * 0.5;                // when the foot lifts off this print
        m.makeTranslation(x, groundH(x, z) + 0.065, z); field.prints.setMatrixAt(i, m);
        field.prAge.setX(i, t > tPlant - 0.45 ? clamp01((t - tPlant + 0.45) / 0.6) : 0);
      }
      field.prints.instanceMatrix.needsUpdate = true; field.prAge.needsUpdate = true;
      // the machete in the soil by the next plant; the flood comes down the furrow
      field.machete.group.visible = true;
      field.machete.group.position.set(-3.4, groundH(-3.4, ROWZ - 0.55) + 0.32, ROWZ - 0.55);
      field.machete.group.rotation.set(0.2, 0.5, -1.2);
      field.machete.mud.material.emissive = new THREE.Color('#FF2A10'); field.machete.mud.material.emissiveIntensity = 1.4 * smooth(A.tools - 0.3, A.tools + 0.1, t);
      const fl = smooth(A.flood - 0.25, A.flood + 0.5, t);
      field.water.visible = fl > 0.001; field.water.position.set(bootX(t), groundH(-2, ROWZ) + 0.02 + 0.1 * fl, ROWZ);
      FU.uFront.value = bootX(t) - 3.5 + 7.5 * smooth(A.flood - 0.3, A.flood + 0.55, t);
      FU.uFlowR.value = fl; FU.uFlowDir.value.set(1, 0.15); FU.uWaterA.value = 0.75 + 0.2 * fl;
      FU.uInf.value[0].set(-6, ROWZ, 3 + 4 * (t - s0), 0.8);
    } else if (shot === 'farms') {
      const s0 = startOf('farms');
      let n = 0;
      for (let fx = 0; fx < FARM.n; fx++) for (let fz = 0; fz < FARM.n; fz++) {
        const [x0, z0] = farmOrigin(fx, fz);
        const d = fx + fz, st = s0 - 0.6 + d * 0.62, rad = Math.max(0, (t - st) * 26) + (d === 0 ? 30 : 0);
        const cx = x0 + (fx ? 0 : FARM_SIZE * 0.5), cz = z0 + (fz ? 0 : FARM_SIZE * 0.5);
        FU.uInf.value[n++].set(cx, cz, rad, 1);
        for (const r of REC) if (r.fx === fx && r.fz === fz) r.health = Math.max(r.health, front(r, cx, cz, rad, 14));
      }
      FU.uWet.value = 0.25;
    } else if (shot === 'kills') {
      const rad = 6 + 16 * (t - startOf('kills'));
      FU.uInf.value[0].set(-45, ROWZ - 12, rad, 1);
      for (const r of REC) r.health = front(r, -45, ROWZ - 12, rad, 16);
    }
  }

  // ---------------------------------------------------------------- the studio per shot
  const knifeQ = new THREE.Quaternion();
  function updateStudio(t, shot) {
    const H = studio.hand, SL = studio.slice;
    H.group.visible = shot !== 'slice'; SL.group.visible = shot === 'slice';
    studio.motesM.uniforms.uT.value = t; studio.motesM.uniforms.uPx.value = SS * 1.0;
    if (shot === 'gm' || shot === 'morph') {
      // the Gros Michel; in 'morph' a wave turns each finger into a Cavendish, and the old-photo grade lifts with it
      const m0 = startOf('morph');
      for (let i = 0; i < H.n; i++) {
        let mi = 1, g = 0;
        if (shot === 'morph') {
          const ti = A.switched - 0.1 + i * 0.13;
          mi = 1 - smooth(ti, ti + 0.45, t);
          g = Math.exp(-Math.pow((t - ti - 0.25) / 0.22, 2)) * 1.3;
        }
        H.aMorph.setX(i, mi); H.aGlow.setXYZW(i, cyan.r, cyan.g, cyan.b, g);
      }
      H.aMorph.needsUpdate = true; H.aGlow.needsUpdate = true;
      const old = shot === 'gm' ? 1 : 1 - smooth(A.switched - 0.1, A.cavendish + 0.1, t);
      H.mat.userData.U.uGMCol.value = old; H.mat.userData.U.uRipe.value = lerp(1.25, 1.12, old);
      studio.key.color.set('#FFD6A0').lerp(new THREE.Color('#FFF1DE'), 1 - old);
      studio.key.intensity = 26; studio.wallM.uniforms.uWarm.value = 0.6 + 0.4 * old;
      studio.shaftM.uniforms.uOp.value = 0.07 * old + 0.02; studio.motesM.uniforms.uOp.value = 0.5 + 0.5 * old;
      look = { sepia: 0.45 * old, keepRed: 1, scratch: 0.35 * old, exposure: 0.9, grain: 0.03 + 0.02 * old, vignette: 0.35 + 0.15 * old, tint: old > 0.01 ? '#FFF2E0' : '#ffffff' };
      void m0;
    } else {
      // the slice: the knife comes down through the banana, the far piece slides off, the cut face shows its specks
      const c = sliceCut();
      const dn = smooth(19.9, 20.22, t), up = smooth(20.42, 20.95, t);
      const edgeY = lerp(0.11, 0.0142, ease.in(clamp01((t - 19.9) / 0.32))) + up * 0.16;
      const rock = 0.06 * Math.sin(Math.PI * dn) * (1 - up);
      const bx = c.h.clone(), by = V3(0, 1, 0), bz = c.tw.clone().negate();
      knifeQ.setFromRotationMatrix(new THREE.Matrix4().makeBasis(bx, by, bz));
      studio.knife.quaternion.copy(knifeQ).multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), rock - 0.05 * up));
      studio.knife.position.copy(c.p).addScaledVector(bx, -0.1 + 0.025 * dn + 0.14 * up).setY(edgeY).addScaledVector(c.tw, 0.002);
      studio.knife.visible = t < 21.4;
      const sep = smooth(20.25, 20.9, t);
      SL.front.position.set(0, 0, 0);
      // move the far piece in the banana's own (lying) frame: along its axis and sideways
      const ct = SL.cutSp.t; const tl = V3(ct.x, ct.y, 0), hl = V3(ct.y, -ct.x, 0);          // finger-local axis and across
      SL.front.position.addScaledVector(tl, 0.04 * sep).addScaledVector(hl, -0.09 * sep);
      SL.front.rotation.set(0, 0, 0);
      SL.capU.uSpeck.value = smooth(A.noseeds - 0.1, A.noseeds + 0.35, t) * (0.75 + 0.25 * Math.sin((t - A.noseeds) * 7));
      studio.key.color.set('#FFF0DC'); studio.key.intensity = 46; studio.wallM.uniforms.uWarm.value = 0.5;
      studio.shaftM.uniforms.uOp.value = 0.0; studio.motesM.uniforms.uOp.value = 0.3;
      look = { sepia: 0, exposure: 1.0, grain: 0.024, vignette: 0.32 };
    }
  }

  // ---------------------------------------------------------------- the diorama per shot
  const dioM = new THREE.Matrix4(), dioQ = new THREE.Quaternion();
  const SUCK0 = V3(0.43, -0.1, BLOCK.d / 2 - 0.06);
  function setPlant(i, pos, rot, sc) { dioQ.setFromAxisAngle(V3(0, 1, 0), rot); dioM.compose(pos, dioQ, V3(sc, sc, sc)); dio.plants.mesh.setMatrixAt(i, dioM); }
  function updateDio(t, shot) {
    const U = dio.U, PU2 = dio.PU;
    U.uTime.value = t; PU2.uTime.value = t; PU2.uWind.value = 0.6;
    for (const k of ['uCorm', 'uHole', 'uSuckGlow', 'uCut', 'uInfR', 'uShield', 'uHyp', 'uFizz']) U[k].value = 0;
    dio.spade.visible = false;
    PU2.uGM.value = shot === 'soil' || shot === 'wilt' ? 1 : 0; PU2.uBag.value = 1 - PU2.uGM.value;
    setPlant(0, V3(CORM.x, 0, CORM.z), 0.6, 0.82);
    let health = 0, sGlow = 0, sScale = 0.26, sPos = SUCK0.clone(), sVis = shot === 'sucker';
    if (shot === 'sucker') {
      // the shoot glows; the spade cuts it off; it is lifted out and planted again, and starts to grow
      const g = smooth(A.shoot - 0.15, A.shoot + 0.1, t);
      sGlow = g * (0.8 + 0.2 * Math.sin(t * 8));
      U.uSuckGlow.value = g * (1 - smooth(A.oldone, A.oldone + 0.4, t));
      dio.spade.visible = t > A.shoot && t < A.oldone + 0.9;
      const sd = smooth(A.cut - 0.3, A.cut + 0.02, t), su = smooth(A.oldone - 0.05, A.oldone + 0.5, t);
      dio.spade.position.set(0.31, lerp(1.0, -0.42, ease.in(sd)) + 1.4 * su, BLOCK.d / 2 - 0.12);
      dio.spade.rotation.set(0, Math.PI / 2, 0.06 * (1 - sd));
      U.uCut.value = t > A.cut ? Math.exp(-(t - A.cut) * 4) * 1.2 : 0;
      U.uCutX.value = 0.31;
      const lift = smooth(A.oldone - 0.05, A.oldone + 0.45, t), over = smooth(A.oldone + 0.35, A.with - 0.05, t), down = smooth(A.with - 0.15, A.with + 0.12, t);
      sPos = SUCK0.clone().add(V3(0, 0.85 * lift - 0.85 * down + 0.04 * down, 0)).lerp(V3(1.2, SUCK0.y + 0.85 * (1 - down) + 0.04 * down, 0.75), over);
      U.uHole.value = smooth(A.oldone, A.oldone + 0.3, t);
      sScale = 0.26 + 0.24 * smooth(A.with, endOf('sucker') + 0.3, t);
      dio.lumpM.emissiveIntensity = sGlow * 0.6;
    } else if (shot === 'soil' || shot === 'wilt') {
      U.uHyp.value = shot === 'wilt' ? 1 : smooth(startOf('soil') + 0.2, A.found + 0.05, t);
      U.uInfR.value = shot === 'wilt' ? lerp(0.62, 1.0, smooth(31.33, 32.4, t)) : 0.62 * smooth(A.found, endOf('soil'), t);
      U.uCorm.value = shot === 'wilt' ? lerp(0.45, 1, smooth(31.33, 32.4, t)) : 0.45 * smooth(A.weak2 + 0.2, endOf('soil'), t);
      health = shot === 'wilt' ? lerp(0.15, 0.92, ease.inOut(smooth(31.35, 32.6, t))) : 0.15 * smooth(A.weak2, endOf('soil'), t);
    } else if (shot === 'resist') {
      // the same fungus reaches the Cavendish roots and fizzles out
      U.uHyp.value = smooth(startOf('resist') - 0.3, A.couldnt - 0.1, t) - 0.25 * smooth(A.kill, endOf('resist'), t);
      U.uShield.value = Math.exp(-Math.pow((t - A.couldnt - 0.05) / 0.3, 2)) * 1.2 + 0.35 * smooth(A.couldnt, A.kill, t);
      U.uFizz.value = smooth(A.couldnt + 0.05, A.kill + 0.1, t);
    }
    // the shoot (instance 1) follows its lump; hidden when not in the shot
    dio.sucker.visible = sVis;
    dio.sucker.position.copy(sPos); dio.sucker.scale.setScalar(sScale / 0.26);
    setPlant(1, sPos.clone().add(V3(0, 0.06, -0.02).multiplyScalar(sScale / 0.26)), 2.1, sVis ? sScale : 1e-4);
    dio.plants.set(0, health, 1, 0); dio.plants.set(1, 0, 1, sGlow * 0.9); dio.plants.commit();
    dio.plants.mesh.instanceMatrix.needsUpdate = true;
    look = { sepia: shot === 'soil' || shot === 'wilt' ? 0.25 : 0, keepRed: 1, exposure: 1.0, grain: 0.026, vignette: 0.38 };
  }

  // ---------------------------------------------------------------- the globe per shot
  const EXP = [[[-3.3, -79.9], [51.2, 4.4]], [[-3.3, -79.9], [59.9, 30.3]], [[-2.2, -79.9], [40.7, -74.0]], [[10.0, -83.0], [39.7, -75.5]],
    [[15.7, -88.6], [29.9, -90.0]], [[15.8, -87.0], [30.4, -88.9]], [[7.9, -76.6], [53.5, 10.0]], [[7.9, -76.6], [44.4, 8.9]],
    [[-3.3, -79.9], [31.2, 121.5]], [[7.1, 125.6], [35.6, 139.8]], [[7.1, 125.6], [25.2, 55.3]], [[7.1, 125.6], [37.5, 127.0]], [[9.9, -83.0], [50.9, -1.4]]];
  const arcs = EXP.map(([a, b]) => earth.arc(a, b));
  const srcs = [...new Map(EXP.map(([a]) => [a.join(), a])).values()].map((a) => earth.marker(a[0], a[1], '#FFD23A', 0.09));
  const TR = [
    { lat: 23.7, lon: 120.9, t: A.strain, lab: 'TAIWAN' }, { lat: -0.6, lon: 101.6, t: A.appeared - 0.05 }, { lat: 3.9, lon: 102.3, t: A.appeared + 0.15 },
    { lat: -12.6, lon: 131.1, t: 56.05, lab: '1997' }, { lat: -15.2, lon: 39.4, t: 56.25, lab: '2013' }, { lat: 7.9, lon: -76.6, t: 56.95, lab: '2019' },
    { lat: -5.0, lon: -80.6, t: 57.18, lab: '2021' }, { lat: 10.2, lon: -67.6, t: 57.4, lab: '2023' }, { lat: -3.4, lon: -79.9, t: A.ecuador - 0.05, big: true },
  ];
  for (const m of TR) m.mk = earth.marker(m.lat, m.lon, '#FF3A20', m.big ? 0.42 : 0.2);
  const GLABS = TR.filter((m) => m.lab).map((m) => ({ m, e: ov.el(m.lab, 't label'), out: m.lab === 'TAIWAN' ? startOf('kills') : m.t + 1.3 }));
  for (const g of GLABS) { g.e.style.color = '#FFB0A0'; g.e.style.fontSize = '44px'; }
  function globeSpin(t, shot) {
    if (shot === 'world') return [lerp(-72, -38, ease.inOut(smooth(startOf('world'), endOf('world'), t))), lerp(16, 22, smooth(startOf('world'), endOf('world'), t))];
    if (shot === 'asia') { const a = smooth(startOf('asia') - 0.05, 49.25, t); return [lerp(-38, 112, ease.inOut(a)) + 6 * smooth(49.25, endOf('asia'), t), lerp(22, 14, a)]; }
    const a = smooth(startOf('spreadmap'), 57.7, t);
    return [lerp(118, 281, ease.inOut(a)) + 1.5 * smooth(57.7, endOf('spreadmap'), t), lerp(14, 0, a)];
  }
  function updateGlobe(t, shot) {
    const [lon, lat] = globeSpin(t, shot);
    earth.setSpin(lon, lat);
    earth.U.uTime.value = t;
    earth.U.uBelt.value = shot === 'world' ? smooth(startOf('world'), A.and2 + 0.5, t) : 0;
    arcs.forEach((a, i) => {
      const t0 = A.and2 - 0.05 + i * 0.16;
      a.m.uniforms.uProg.value = shot === 'world' ? smooth(t0, t0 + 0.9, t) : shot === 'asia' ? 1 : 0;
      a.m.uniforms.uOp.value = shot === 'world' ? 1 : shot === 'asia' ? 1 - smooth(startOf('asia'), 49.0, t) : 0;
      a.m.uniforms.uT.value = t; a.mesh.visible = a.m.uniforms.uOp.value > 0.001;
    });
    for (const m of srcs) { m.m.uniforms.uA.value = shot === 'world' ? smooth(A.and2 - 0.2, A.and2 + 0.3, t) * 0.8 : shot === 'asia' ? 0.8 * (1 - smooth(startOf('asia'), 49.0, t)) : 0; m.m.uniforms.uPh.value = t * 0.6; }
    for (const m of TR) {
      const on = shot !== 'world' && t > m.t;
      m.mk.m.uniforms.uA.value = on ? Math.min(1, (t - m.t) / 0.15) * (1 + 1.5 * Math.exp(-(t - m.t) * 3)) : 0;
      m.mk.m.uniforms.uPh.value = (t - m.t) * (m.big ? 0.55 : 0.8); m.mk.m.uniforms.uBig.value = m.big ? 1 : 0;
      m.mk.mesh.visible = on;
    }
    look = { exposure: 1.0, grain: 0.024, vignette: 0.42, bloom: 0.22 };
  }

  let camDof = null;
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    const setName = setOf(shot);
    for (const [k, g] of Object.entries(SETS)) g.visible = k === setName;
    scene.environment = roomEnv; scene.environmentIntensity = 0.4; scene.background = new THREE.Color('#0B0A09'); scene.fog = null;
    look = {};
    if (setName === 'shop') { updateShop(t, shot); scene.fog = new THREE.Fog('#2A2620', 9, 30); }
    if (setName === 'field') updateField(t, shot);
    if (setName === 'studio') { updateStudio(t, shot); scene.environmentIntensity = 0.35; scene.background = new THREE.Color('#040303'); }
    if (setName === 'dio') { updateDio(t, shot); scene.environmentIntensity = 0.3; scene.background = new THREE.Color('#050708'); }
    if (setName === 'globe') { updateGlobe(t, shot); scene.environmentIntensity = 0.15; scene.background = new THREE.Color('#020409'); }
    scene.updateMatrixWorld(true);
    const cam = cameraFor(shot, t);
    if (Q.has('cam')) { const v = Q.get('cam').split(',').map(Number); const o = SETS[setName].position; cam.pos = V3(v[0], v[1], v[2]).add(o); cam.tgt = V3(v[3], v[4], v[5]).add(o); cam.focus = cam.pos.distanceTo(cam.tgt); if (v[6]) cam.fov = v[6]; }
    camera.position.copy(cam.pos); camera.fov = cam.fov;
    camera.near = Math.max(0.005, cam.focus * 0.05); camera.far = 400;
    camera.updateProjectionMatrix();
    camera.up.set(0, 1, 0); camera.lookAt(cam.tgt);
    if (cam.roll) camera.rotateZ(cam.roll);
    camera.updateMatrixWorld();
    if (setName === 'field') {
      field.plants.commit(camera, { nearR: shot === 'farms' ? 0 : shot === 'wiped' ? 30 : 42 });
      const f = cam.tgt.clone(), ext = shot === 'farms' ? 90 : shot === 'wiped' || shot === 'rows' || shot === 'regrow' ? 55 : shot === 'ground' ? 8 : 30;
      Object.assign(field.sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: ext * 6 + 200 });
      field.sun.shadow.camera.updateProjectionMatrix();
      field.sun.target.position.copy(f); field.sun.position.copy(f).addScaledVector(FU.uSunDir.value, ext * 3 + 60);
      field.sun.target.updateMatrixWorld(); field.sun.updateMatrixWorld();
      camera.near = shot === 'ground' ? 0.03 : 0.3; camera.far = 2600; camera.updateProjectionMatrix();
    }
    camDof = { focus: cam.focus, k: Q.has('nodof') ? 0 : cam.k * SS / 1.5, maxR: 12 };
    if (opt.sub || Q.has('cover')) return;
    overlays(t, shot);
  }

  function overlays(t, name) {
    let top = 0;
    for (const L of LABS) {
      const o = t > L.a - 0.3 && t < L.b + 0.3 ? fadeWin(t, L.a, L.b, 0.2) : 0;
      if (o <= 0) { if (L.e.style.opacity !== '0') L.e.style.opacity = 0; continue; }
      place(L.e, L.x, L.y, o, L.pop ? popScale(t, L.a) : null);
      if (L.y < 800) top = Math.max(top, o);
    }
    // the hook line: from frame 0 until "and that", and fading back in over the last half second (the loop)
    const endIn = ramp(t, D - 0.5, D - 0.05, ease.inOut);
    const hk = Math.max(t < A.andthat + 0.3 ? 1 - ramp(t, A.andthat - 0.2, A.andthat, ease.inOut) : 0, endIn);
    if (hk > 0) { place(hookTop, 540, 330, hk); top = Math.max(top, hk); } else hookTop.style.opacity = 0;
    const tau = cloneClock(t);
    let nb = 0; for (let i = 0; i < NF; i++) if (tau >= born[i] + dur[i] * 0.5 || i === 0) nb++;
    const co = shotAt(t)[0] === 'shop' || shotAt(t)[0] === 'ask' ? Math.max(t < A.andthat + 0.3 ? fadeWin(t, 1.2, A.andthat, 0.2) : 0, endIn * (nb > 1 ? 1 : 0)) : 0;
    if (co > 0 && nb > 1) { counter.textContent = '×' + nb; place(counter, 540, 575, co); } else counter.style.opacity = 0;
    ov.place(scrim, 0, 0, { anchor: 'tl', opacity: 0.85 * top });
    const gset = setOf(name) === 'globe';
    for (const g of GLABS) {
      let o = gset && t > g.m.t ? fadeWin(t, g.m.t + 0.05, g.out, 0.2) : 0;
      if (o > 0) {
        const w = earth.toWorld(g.m.lat, g.m.lon), n = w.clone().sub(earth.group.getWorldPosition(V3(0, 0, 0))).normalize();
        const facing = n.dot(camera.position.clone().sub(w).normalize());
        o *= clamp01((facing - 0.15) / 0.2);
        const sp = toScreen(w, camera);
        if (o > 0) { ov.place(g.e, sp.x + 26, sp.y - 34, { anchor: 'l', opacity: o }); continue; }
      }
      g.e.style.opacity = 0;
    }
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(3)), tgt: c.tgt.toArray().map((v) => +v.toFixed(3)) }; },
    info: () => ({ NF, nHands, heroSlot, hero: heroPos.toArray() }),
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.022, vignette: 0.3, exposure: 1.0, bloom: 0.16, bloomThreshold: 1.0, bg: P.bg, dof: true },
    dof: () => camDof,
    blurSamples(t) {
      for (const [a, b] of [[-1, A.shop + 0.4], [D - 4.8, D + 1]]) if (t > a && t < b) return Math.max(1, Number(Q.get('blur') ?? 3));
      return 1;
    },
    look: () => look,
  };
}

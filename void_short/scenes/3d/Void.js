// scenes/3d/Void.js -- the hidden void in the Great Pyramid, found with muons. One 3D world, cut on the words:
//   giza      the plateau at blue hour: Khufu's pyramid cut in half like a museum model (the rooms carved into the
//             cut face, the void above the Grand Gallery), Khafre and Menkaure behind it, muons raining from the
//             stars; the hand held out; the detectors and their fans of directions; the north face with its chevron
//             stones and the camera probe (and a pencil, for scale).
//   shower    the upper air (1 unit = 20 m): a cosmic ray hits the air ~15 km up and showers into muons.
//   macro     the emulsion film under a microscope, filling with tracks.      pov   the corridor through the probe.
// Everything is a pure function of t; the muon rain is periodic over the video and the last shot pulls back along the
// hook's own camera path, so the end flows into frame 0.
import * as THREE from 'three';
import { track, ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry } from '/scenes/3d/lib/common.js';
import { buildKhufu, K, ROOMS, ROOM, roomCentre, roomAt, VOID, halfAt, stoneAt, insidePyr, fixWinding, faceMaterial } from '/scenes/3d/lib/khufu.js';
import { buildNightSky, buildGround, buildOthers, groundH } from '/scenes/3d/lib/giza.js';
import { rain, buildStreaks } from '/scenes/3d/lib/muons.js';
import { buildShowerSet, showerStreaks, buildHand, buildFilms, buildLamp, buildDetectors, buildEmulsion, buildNorthFace, buildCorridor } from '/scenes/3d/lib/sets.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const CUTS = data.shots.cuts;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const col = (h) => new THREE.Color(h);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(36, W / HH, 0.5, 20000);
  scene.add(camera);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (name) => CUTS.find((c) => c[0] === name)[1];
  const endOf = (name) => { const i = CUTS.findIndex((c) => c[0] === name); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const tau = (t) => (t < D * 0.5 ? t : t - D);           // the hook's clock, continuous over the loop
  const win = (t, a, b, f = 0.25) => ramp(t, a - f, a + f * 0.6) * (1 - ramp(t, b - f * 0.6, b + f));
  const S = (n) => startOf(n), E = (n) => endOf(n);

  // ================================================================== sets
  const SETS = { giza: new THREE.Group(), shower: new THREE.Group(), macro: new THREE.Group(), pov: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);
  SETS.shower.position.set(0, -3000, 0);
  SETS.macro.position.set(0, -1000, 0);
  SETS.pov.position.set(300, -1000, 0);
  const SET_OF = { open: 'giza', shower: 'shower', hand: 'giza', stone: 'giza', count: 'giza', chamber: 'giza', macro: 'macro', fan: 'giza',
    north: 'giza', probe: 'giza', pov: 'pov', match: 'giza', inside: 'giza' };

  // ---------------------------------------------------------------- giza
  const sky = buildNightSky(P); SETS.giza.add(sky);
  const khufu = buildKhufu(P); SETS.giza.add(khufu.group);
  fixWinding(khufu.solid, V3(-40, 30, 0)); fixWinding({ geometry: khufu.ghost.geometry }, V3(40, 30, 0));
  const U = khufu.U;
  const ground = buildGround(P, U); SETS.giza.add(ground.mesh);
  const others = buildOthers(P, U); SETS.giza.add(others);
  const moon = new THREE.DirectionalLight(col('#A9BEE8'), 0.55); moon.position.set(-250, 600, -500); SETS.giza.add(moon);
  const flood = new THREE.DirectionalLight(col('#FFC08A'), 1.1); flood.position.set(260, 110, -620); SETS.giza.add(flood);
  const hemi = new THREE.HemisphereLight(col('#3A4E86'), col('#3A2A1C'), 0.85); SETS.giza.add(hemi);
  for (const L of [moon, flood]) { L.target.position.set(0, 40, 0); SETS.giza.add(L.target); }
  // lights that only work in one shot (always in the scene, so no shader is recompiled when they switch on)
  const handKey = new THREE.DirectionalLight(col('#FFD7B0'), 0); SETS.giza.add(handKey, handKey.target);
  const qcLamps = [new THREE.PointLight(col('#FFB86E'), 0, 14, 2), new THREE.PointLight(col('#FFB86E'), 0, 14, 2)];
  qcLamps[0].position.set(-2.1, 22.9, -2.3); qcLamps[1].position.set(-2.1, 22.9, 2.35); SETS.giza.add(...qcLamps);
  const GLOW = U.uGlow.value, GLOWC = U.uGlowCol.value;
  const VC = roomCentre('void'), QC = roomCentre('qc'), NFC = roomCentre('nfc'), GC = roomCentre('gallery');

  const lineList = (segs, color, width, bright = 1) => segs.map(([a, b]) => ({ a: V3(...a), b: V3(...b), t0: -1e4, v: 1e7, tail: 0, hold: 1e9, color, width, bright }));
  const B = K.B2, T = K.TOP, hT = halfAt(T);
  const ghostEdges = buildStreaks(lineList([[[0, 0, -B], [B, 0, -B]], [[B, 0, -B], [B, 0, B]], [[B, 0, B], [0, 0, B]], [[B, 0, -B], [hT, T, -hT]], [[B, 0, B], [hT, T, hT]],
    [[0, T, -hT], [hT, T, -hT]], [[hT, T, -hT], [hT, T, hT]], [[hT, T, hT], [0, T, hT]]], [0.5, 0.85, 1.0], 2.0, 0.55), { gain: 1.0, ss: SS });
  SETS.giza.add(ghostEdges.group);

  // ---------------------------------------------------------------- muons over the plateau (periodic over D)
  const wide = buildStreaks(rain({ n: 5200, seed: 11, period: D, box: [[-260, 300, -320], [320, 300, 260]], lambda: 30, pass: 0.08, v: 150, tail: 26, width: 2.0 }),
    { period: D, gain: 2.6, ss: SS });
  const sheet = buildStreaks(rain({ n: 5000, seed: 12, period: D, box: [[0.4, 160, -110], [4, 160, 110]], lambda: 26, pass: 0.06, v: 120, tail: 14, width: 2.4, tilt: 0.5 }),
    { period: D, gain: 2.6, ss: SS });
  SETS.giza.add(wide.group, sheet.group);
  // the stone shot: muons dying in the stone above the Grand Gallery, crossing the gallery unhindered (gold there)
  const inGal = (x, y, z) => roomAt(x, y, z, true) === ROOM.gallery;
  const galRain = buildStreaks(rain({ n: 1500, seed: 21, period: 0, box: [[0.25, 52, -46], [1.0, 66, 8]], lambda: 9, pass: 0.02, v: 34, tail: 3.2, width: 2.6, tilt: 0.35,
    times: Array.from({ length: 1500 }, (_, i) => S('stone') - 1 + (i / 1500) * 6.5), split: { inRoom: inGal, color: [1.0, 0.78, 0.35], gain: 1.6 } }), { gain: 2.4, ss: SS });
  SETS.giza.add(galRain.group);
  // the Queen's Chamber time-lapse: muons that make it all the way down, ending on the films
  const qcTimes = []; { const r = mulberry(5); for (let i = 0; i < 260; i++) qcTimes.push(A.months - 0.4 + Math.pow(r(), 1.4) * 1.6); }
  const qcRain = buildStreaks(rain({ n: 260, seed: 23, period: 0, box: [[-2.4, 30, -2.6], [-0.2, 30, 2.6]], lambda: 1e9, pass: 1, v: 30, tail: 2.5, width: 2.2, tilt: 0.25,
    times: qcTimes, floor: 21.73, stone: () => false }), { gain: 3.0, ss: SS });
  SETS.giza.add(qcRain.group);
  // the end: the only visitors, crossing the void
  const inVoid = (x, y, z) => roomAt(x, y, z) === ROOM.void;
  const voidRain = buildStreaks(rain({ n: 3400, seed: 27, period: D, box: [[0.1, 74, -42], [1.0, 74, 2]], lambda: 60, pass: 0.3, v: 30, tail: 3.0, width: 2.4, tilt: 0.3,
    split: { inRoom: inVoid, color: [1.0, 0.8, 0.4], gain: 1.5 } }), { period: D, gain: 2.4, ss: SS });
  SETS.giza.add(voidRain.group);

  // ---------------------------------------------------------------- the fans of directions from the detectors
  function fanLines(origin, a0, a1, n, colorBase, colorHot, t0, { maxLen = 400, heading = 1 } = {}) {
    const out = [];
    for (let i = 0; i < n; i++) {
      const a = a0 + (a1 - a0) * i / (n - 1);
      const d = V3(0, Math.cos(a), Math.sin(a) * heading).normalize();
      let Lexp = 0, s = 0, inside = false, exitS = maxLen, crossVoid = false;
      for (; s < maxLen; s += 0.5) {
        const p = origin.clone().addScaledVector(d, s);
        const ins = insidePyr(0, p.y, p.z);
        if (ins) inside = true;
        if (inside && !ins && p.y > 0) { exitS = s; break; }
        if (stoneAt(0, p.y, p.z, true)) Lexp += 0.5;
        if (roomAt(0, p.y, p.z) === ROOM.void) crossVoid = true;
      }
      const end = origin.clone().addScaledVector(d, Math.min(exitS + 6, maxLen));
      const base = 0.35 + 0.65 * Math.exp(-Lexp / 140);
      out.push({ a: origin.clone(), b: end, t0: t0 + i * 0.008, v: 140, tail: 0, hold: 1e9, color: crossVoid ? colorHot : colorBase, width: crossVoid ? 3.0 : 1.6, bright: crossVoid ? 2.0 : base });
    }
    return out;
  }
  const FILM_O = V3(0.35, 21.9, 0), KEK_O = V3(0.35, 21.9, 1.9), CEA_O = V3(0.35, 1.0, -132);
  const fanFilm = buildStreaks(fanLines(FILM_O, -1.05, 1.05, 85, [0.45, 0.85, 1.0], [1.0, 0.72, 0.3], A.counting - 0.1), { gain: 1.4, ss: SS });
  const fanKek = buildStreaks(fanLines(KEK_O, -1.0, 0.95, 70, [0.45, 0.55, 1.0], [1.0, 0.72, 0.3], A.two - 0.1), { gain: 1.4, ss: SS });
  const fanCea = buildStreaks(fanLines(CEA_O, 0.35, 1.25, 60, [0.4, 1.0, 0.65], [1.0, 0.72, 0.3], A.teams - 0.1), { gain: 1.4, ss: SS });
  SETS.giza.add(fanFilm.group, fanKek.group, fanCea.group);

  // ---------------------------------------------------------------- props: films, lamps, detectors, the hand, the north face
  const films = buildFilms(P); SETS.giza.add(films.mesh);
  const lamps = [buildLamp(), buildLamp()];
  lamps[0].position.set(-2.2, 21.7, -2.4); lamps[0].rotation.y = 0.6; lamps[1].position.set(-2.2, 21.7, 2.45); lamps[1].rotation.y = -0.6;
  for (const l of lamps) { l.scale.setScalar(0.9); SETS.giza.add(l); }
  const det = buildDetectors(P);
  det.kek.position.set(-1.9, 21.7, 1.9); det.kek.scale.setScalar(0.8); SETS.giza.add(det.kek);
  det.cea.position.set(2.0, 0, -132); SETS.giza.add(det.cea);
  const hand = buildHand(P);
  const HAND = V3(150, groundH(150, -318) + 1.25, -318);
  const toPyr = V3(0, 30, 0).sub(HAND).setY(0).normalize();
  hand.mesh.position.copy(HAND);
  hand.mesh.rotation.y = Math.atan2(-toPyr.x, -toPyr.z);   // fingers (-z local) toward the pyramid
  hand.mesh.rotation.x = -0.1;
  SETS.giza.add(hand.mesh);
  { const side = V3(-toPyr.z, 0, toPyr.x); handKey.position.copy(HAND).addScaledVector(toPyr, 1.0).addScaledVector(side, -0.7).add(V3(0, 1.4, 0)); handKey.target.position.copy(HAND); }
  // muons through the palm (on "one", on "hand", and one more)
  const palmHits = [A.one1 + 0.12, A.hand + 0.05, A.second + 0.75];
  const handMu = buildStreaks(palmHits.map((th, i) => {
    const dd = V3(0.12 - i * 0.1, -1, 0.06 * (i - 1)).normalize();
    const hit = HAND.clone().add(V3(0.006 * (i - 1), 0.017, -0.012 + 0.008 * i));
    return { a: hit.clone().addScaledVector(dd, -1.6), b: hit.clone().addScaledVector(dd, 0.7), t0: th - 1.6 / 1.3, v: 1.3, tail: 0.32, stopped: false, color: [0.7, 0.95, 1.0], width: 3.4, bright: 2.2, hold: 0 };
  }), { gain: 2.6, ss: SS, through: 0.45 });
  SETS.giza.add(handMu.group);
  const north = buildNorthFace(P); SETS.giza.add(north.group);
  // the probe goes in horizontally (south, +z) through the joint where the upper pair of chevrons meet
  const NF = V3(0, 0, -1);
  const PROBE_IN = V3(0, 22.45, north.zE - 0.004);
  const crack = new THREE.Mesh(new THREE.PlaneGeometry(0.0065, 0.62), new THREE.MeshBasicMaterial({ color: '#140E0A' }));
  crack.position.copy(PROBE_IN).add(V3(0, 0.05, -0.001)); crack.rotation.y = Math.PI; north.group.add(crack);
  // in the probe shot the east half is solid stone too (the cut-away would show through the face)
  const eastSolid = new THREE.Mesh(khufu.ghost.geometry, faceMaterial(P, U)); eastSolid.visible = false; SETS.giza.add(eastSolid);

  // ---------------------------------------------------------------- shower set
  const sh = buildShowerSet(P); SETS.shower.add(sh.group);
  const IMP = V3(0, 750, 0);
  const shw = showerStreaks(IMP, A.hit, { seed: 4, vFront: 560 });
  const showerPrim = buildStreaks(shw.primary, { gain: 2.6, ss: SS }); SETS.shower.add(showerPrim.group);
  const showerCas = buildStreaks(shw.cascade, { gain: 2.2, ss: SS }); SETS.shower.add(showerCas.group);
  const showerRain = buildStreaks(rain({ n: 900, seed: 31, period: 0, box: [[-160, 520, -160], [160, 520, 160]], lambda: 1e9, pass: 1, v: 260, tail: 60, width: 2.2,
    stone: () => false, floor: 1, times: Array.from({ length: 900 }, (_, i) => S('shower') - 2.5 + i / 900 * 6) }), { gain: 2.4, ss: SS });
  SETS.shower.add(showerRain.group);
  sh.flash.position.copy(IMP);

  // ---------------------------------------------------------------- macro and pov sets
  const emu = buildEmulsion(P); SETS.macro.add(emu.group);
  const cor = buildCorridor(P); SETS.pov.add(cor.group);

  // shader uniforms that live only after compile
  const hook = (mat, key) => { const orig = mat.onBeforeCompile; mat.onBeforeCompile = (s0) => { orig(s0); mat.userData[key] = s0; }; };
  hook(khufu.ghostMat, 'shader'); hook(films.mat, 'shader');
  const setU = (mat, name, v) => { if (mat.userData.shader) mat.userData.shader.uniforms[name].value = v; };

  // ================================================================== overlays
  const O = {};
  const ring = ov.el('', 'scope'); ring.style.width = '1080px'; ring.style.height = '1920px';
  const mk = (k, html, cls) => (O[k] = ov.el(html, 't ' + cls));
  mk('kicker', 'THE GREAT PYRAMID', 'label'); mk('title', 'A HIDDEN SPACE', 'title2'); mk('sub', 'NO ONE ALIVE HAS SEEN IT', 'sub');
  mk('q', '?', 'big acc'); mk('illu', 'ILLUSTRATION · MUONS SLOWED DOWN', 'label dim');
  mk('tiny', 'TINY PARTICLES', 'mid2'); mk('tinySub', 'FALLING FROM THE SKY', 'sub');
  mk('rock', 'THROUGH SOLID ROCK', 'mid2');
  mk('muons', 'MUONS', 'title cool'); mk('cosmic', 'COSMIC RAY', 'sub'); mk('cosmicSub', 'FROM DEEP SPACE', 'label');
  mk('alt', '~15 KM UP', 'sub'); mk('perSec', '≈ 1 EVERY SECOND', 'mid2 cool'); mk('perSecSub', 'THROUGH YOUR HAND', 'sub');
  mk('stops', 'STONE<br>STOPS SOME', 'mid2'); mk('empty', 'EMPTY SPACE<br>DOESN’T', 'mid2 acc'); mk('galLab', 'GRAND GALLERY', 'label');
  mk('count', 'COUNT WHAT<br>GETS THROUGH', 'mid2'); mk('xray', 'LIKE AN X-RAY', 'mid2 cool');
  mk('y2015', '2015', 'big'); mk('filmLab', 'SPECIAL FILM', 'sub'); mk('filmSub', 'NUCLEAR EMULSION', 'label'); mk('qcLab', 'QUEEN’S CHAMBER', 'sub');
  mk('months', 'MONTH 1', 'mid2'); mk('tracks', '0', 'big'); mk('tracksSub', 'MUON TRACKS', 'sub'); mk('micro', 'UNDER A MICROSCOPE', 'label');
  mk('galLab2', 'GRAND GALLERY', 'sub'); mk('tooMany', 'TOO MANY TRACKS', 'mid2 acc');
  mk('teams', '3 TEAMS<br>3 DETECTORS', 'mid2'); mk('tFilm', 'FILM', 'label'); mk('tKek', 'SCINTILLATORS', 'label'); mk('tCea', 'GAS DETECTORS', 'label');
  mk('y2017', '2017', 'big acc'); mk('len', 'AT LEAST 30 <span style="text-transform:none">m</span>', 'sub acc'); mk('unknown', 'SHAPE UNKNOWN', 'label');
  mk('nfcLab', 'A SMALLER CORRIDOR', 'sub'); mk('nfcSub', 'ABOUT 9 <span style="text-transform:none">m</span> LONG', 'label');
  mk('y2023', '2023', 'big'); mk('camLab', 'CAMERA · 5 <span style="text-transform:none">mm</span>', 'sub cool'); mk('penLab', 'PENCIL · 7 <span style="text-transform:none">mm</span>', 'sub');
  mk('povLab', 'CAMERA VIEW · 2023', 'label'); mk('match', 'RIGHT WHERE THE MUONS SAID', 'sub mint');
  mk('noone', 'NO ONE HAS<br>BEEN INSIDE', 'mid2'); mk('visitors', 'ITS ONLY VISITORS', 'sub'); mk('visitors2', 'MUONS', 'title cool');
  ring.style.background = 'radial-gradient(circle at 50% 46%, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 470px, rgba(0,0,0,0.92) 520px, #000 560px)';
  const lead = { a: ov.line('rgba(245,241,234,0.85)', 3), b: ov.line('rgba(245,241,234,0.85)', 3), dim: ov.line('rgba(255,181,71,0.95)', 5) };
  const dots = { a: ov.dot('#F5F1EA', 6), b: ov.dot('#F5F1EA', 6) };

  // ================================================================== cameras
  function camOpen(tt) {
    // the hook: a slow push toward the void at a three-quarter angle, a tilt up to the sky, then down into the stone;
    // tt < 0 is the end of the video pulling back to frame 0
    const az = track(tt, [[-8.7, 0.42], [-1.5, 0.6], [0, 0.62], [12.9, 0.5]], { fn: ease.inOut });
    const R = track(tt, [[-8.7, 46], [-4.4, 62], [-1.3, 290], [0, 330], [6.2, 270], [9.3, 250], [12.9, 120]], { fn: ease.inOut, log: true });
    const el = track(tt, [[-8.7, 0.03], [-1.3, 0.1], [0, 0.11], [12.9, 0.12]], { fn: ease.inOut });
    const ty = track(tt, [[-8.7, VC.y], [-4.4, VC.y], [-1.3, 60], [0, 60], [6.2, 57], [10.6, 70], [12.9, 104]]);
    const tz = track(tt, [[-8.7, VC.z + 1], [-4.4, VC.z], [-1.3, -14], [0, -14], [12.9, -24]]);
    const tgt = V3(-4, ty, tz);
    const pos = tgt.clone().add(V3(Math.cos(az) * R, Math.sin(el) * R + 4, -Math.sin(az) * R));
    const up = ramp(tt, A.fall - 0.5, A.sky + 0.25) * (1 - ramp(tt, A.pass - 0.3, A.solid + 0.1));
    tgt.y += up * 330;
    return { pos, tgt, fov: 34 };
  }
  function cameraFor(shot, t) {
    const k = (n) => clamp01((t - S(n)) / (E(n) - S(n)));
    switch (shot) {
      case 'shower': {
        const u = ramp(t, A.made - 0.45, A.rays + 0.2);
        const down = ramp(t, A.hit - 0.1, A.hit + 1.3);
        const pos = V3(lerp(30, -560, u), lerp(25, 430, u), lerp(60, 640, u));
        const tgt = V3(0, lerp(700, lerp(830, 470, down), u), lerp(-80, 0, u));
        pos.add(SETS.shower.position); tgt.add(SETS.shower.position);
        return { pos, tgt, fov: lerp(64, 52, u), near: 1, far: 20000 };
      }
      case 'hand': {
        const u = k('hand');
        const side = V3(-toPyr.z, 0, toPyr.x);
        const pos = HAND.clone().addScaledVector(toPyr, -0.46 + 0.06 * u).addScaledVector(side, 0.05 - 0.03 * u).add(V3(0, 0.1, 0));
        const tgt = HAND.clone().addScaledVector(toPyr, 2.0).add(V3(0, 0.0, 0));
        return { pos, tgt, fov: 50, near: 0.02, far: 8000 };
      }
      case 'stone': {
        const u = ramp(t, A.empty2 - 0.6, A.doesnt + 0.3);
        const tgt = V3(0, lerp(46, 38, u), lerp(-22, -21, u));
        const pos = tgt.clone().add(V3(lerp(78, 70, k('stone')), lerp(6, 3, u), lerp(-16, -9, k('stone'))));
        return { pos, tgt, fov: 38 };
      }
      case 'count': {
        const u = ramp(t, S('count'), A.getthrough, ease.inOut);
        const tgt = V3(0, lerp(38, 62, u), lerp(-21, -6, u));
        const pos = tgt.clone().add(V3(lerp(70, 300, u), lerp(3, 10, u), lerp(-9, -48, u)));
        return { pos, tgt, fov: 36 };
      }
      case 'chamber': {
        const u1 = ramp(t, S('chamber'), A.laid + 0.4), u2 = ramp(t, A.floor - 0.2, A.queens + 0.5), u3 = ramp(t, A.months - 0.4, E('chamber'));
        const tgtA = V3(-1.3, 22.0, 0.1), posA = V3(lerp(2.6, 2.2, u1), lerp(25.6, 25.0, u1), lerp(2.6, 1.6, u1));
        const tgtB = V3(-1, 26, -2), posB = V3(80, 34, -30);
        const tgtC = V3(-1.2, 22.4, 0), posC = V3(5.2, 24.4, 2.4);
        const pos = posA.clone().lerp(posB, u2), tgt = tgtA.clone().lerp(tgtB, u2);
        pos.lerp(posC, u3); tgt.lerp(tgtC, u3);
        if (u2 > 0 && u2 < 1) pos.x += Math.sin(u2 * Math.PI) * 10;
        return { pos, tgt, fov: lerp(52, 40, u2 * (1 - u3)), near: 0.05 };
      }
      case 'macro': {
        const u = k('macro'); const b = SETS.macro.position;
        return { pos: b.clone().add(V3(lerp(0.8, -0.6, u), lerp(-0.8, 0.9, u), lerp(17, 14.5, u))), tgt: b.clone().add(V3(lerp(0.8, -0.6, u), lerp(-0.5, 1.1, u), 0)), fov: 36, near: 0.1, far: 200 };
      }
      case 'fan': {
        const u1 = ramp(t, A.two - 0.5, A.detectors), u2 = ramp(t, A.y2017 - 0.4, A.long + 0.3);
        const tgt = V3(0, 42, -16), pos = V3(150, 52, -42);
        tgt.lerp(V3(0, 42, -56), u1); pos.lerp(V3(260, 70, -150), u1);
        tgt.lerp(V3(0, VC.y + 1, VC.z), u2); pos.lerp(V3(84, VC.y + 8, VC.z - 34), u2);
        return { pos, tgt, fov: 36 };
      }
      case 'north': {
        const u = ramp(t, S('north') - 0.2, E('north') + 0.4, ease.out);
        const tgt = V3(0, lerp(30, 23, u), lerp(-80, -90, u)), pos = V3(lerp(78, 44, u), lerp(46, 31, u), lerp(-28, -58, u));
        return { pos, tgt, fov: 36 };
      }
      case 'probe': {
        const u1 = ramp(t, S('probe'), A.slid - 0.1), u2 = ramp(t, A.slid - 0.2, A.thinner), u3 = ramp(t, A.thinner - 0.1, A.stones);
        const tgt = V3(0, 21.2, -100.5);
        const pos = V3(4, 23.5, -126).lerp(V3(2.5, 23.2, -119), u1);
        tgt.lerp(PROBE_IN, u2); pos.lerp(PROBE_IN.clone().addScaledVector(NF, 0.75).add(V3(0.32, 0.12, 0)), u2);
        pos.lerp(PROBE_IN.clone().addScaledVector(NF, 0.2).add(V3(0.17, 0.05, 0)), u3);
        tgt.lerp(PROBE_IN.clone().addScaledVector(NF, 0.05).add(V3(0.006, -0.004, 0)), u3);
        return { pos, tgt, fov: 38, near: lerp(0.2, 0.004, u2), far: lerp(8000, 300, u2) };
      }
      case 'pov': {
        const u = k('pov'); const b = SETS.pov.position;
        return { pos: b.clone().add(V3(0.1, 1.35, lerp(0.3, 1.2, u))), tgt: b.clone().add(V3(0, 1.2, 9)), fov: 92, near: 0.05, far: 100 };
      }
      case 'match': {
        const u = k('match');
        return { pos: V3(lerp(40, 46, u), lerp(26, 29, u), lerp(-70, -64, u)), tgt: V3(0, 22, -91), fov: 36 };
      }
      default: return camOpen(tau(t));
    }
  }

  // ================================================================== update
  function update(t, opt = {}) {
    const ft = opt.frameT ?? t;
    const shot = shotAt(ft)[0];
    const set = SET_OF[shot];
    for (const [k, g] of Object.entries(SETS)) g.visible = k === set;
    U.uT.value = t; sky.material.uniforms.uT.value = t;
    const tt = tau(t);
    const isOpenLike = shot === 'open' || shot === 'inside';
    const inChamber = shot === 'chamber';
    // the ghost half and its edges: seen in the wide shots, gone in the close ones
    let ghost = 1;
    if (shot === 'hand') ghost = 0.6;
    if (shot === 'probe') ghost = 0;
    if (shot === 'stone') ghost = 0.0;
    if (shot === 'count') ghost = ramp(t, S('count'), A.getthrough);
    if (inChamber) ghost = ramp(t, A.floor, A.queens + 0.4) * (1 - ramp(t, A.months - 0.3, A.months + 0.4));
    if (shot === 'north' || shot === 'match') ghost = 0.5;
    khufu.ghost.visible = ghost > 0.01;
    setU(khufu.ghostMat, 'uGhost', 0.06 * ghost);
    ghostEdges.set(t, { op: ghost });
    // muon systems
    wide.set(t, { op: shot === 'probe' ? 0 : (inChamber ? ghost : 1) });
    sheet.set(t, { op: (isOpenLike || shot === 'count' || shot === 'fan' || shot === 'north' || shot === 'match') ? 1 : (inChamber ? ghost : 0) });
    galRain.set(t, { op: shot === 'stone' || shot === 'count' ? 1 - ramp(t, A.counting, A.getthrough) : 0 });
    qcRain.set(t, { op: inChamber ? 1 : 0 });
    voidRain.set(t, { op: shot === 'inside' ? 1 - ramp(tt, -1.6, -0.3) : 0 });
    // fans
    const fanOp = shot === 'count' ? 1 - ramp(t, A.like - 0.2, A.like + 0.3) : shot === 'fan' ? 1 - ramp(t, A.y2017 - 0.2, A.announced) : 0;
    fanFilm.set(t, { op: fanOp }); fanKek.set(t, { op: shot === 'fan' ? fanOp : 0 }); fanCea.set(t, { op: shot === 'fan' ? fanOp : 0 });
    det.kekGlow.emissiveIntensity = shot === 'fan' ? 2.5 * ramp(t, A.two - 0.2, A.two + 0.3) : 0;
    det.ceaGlow.emissiveIntensity = shot === 'fan' ? 2.5 * ramp(t, A.teams - 0.2, A.teams + 0.3) : 0;
    det.kek.visible = shot === 'fan';
    det.cea.visible = shot === 'fan';
    // rooms: warm lamps; the Queen's Chamber brighter when we are in it; the corridor cyan when it is found
    ROOMS.forEach((r, i) => { GLOW[i] = 0.42; GLOWC[i].set(r.mat === 1 ? '#FF9A66' : '#FFB46A'); });
    const lampOn = inChamber ? 1 : 0;
    const flick = 1 + 0.06 * Math.sin(t * 40) * ramp(t, A.months - 0.3, A.months);
    for (const L of qcLamps) L.intensity = 9 * lampOn * flick;
    if (inChamber) GLOW[ROOM.qc] = 0.12;
    handKey.intensity = shot === 'hand' ? 2.4 : 0;
    hemi.intensity = shot === 'hand' ? 0.35 : 0.85;
    const nfcOn = shot === 'north' ? ramp(t, A.smaller - 0.2, A.corr) : shot === 'match' ? 1 : shot === 'inside' ? 1 - ramp(t, S('inside'), S('inside') + 1) : 0;
    GLOW[ROOM.nfc] = 0.42 + 0.75 * nfcOn; GLOWC[ROOM.nfc].lerp(col('#BFF4FF'), nfcOn);
    // the void: dark with a dashed outline in the hook; it lights up when it is announced (2017)
    let vGlow = 0.5, vLine = 1;
    if (shot === 'stone' || shot === 'count') vLine = shot === 'stone' ? 0 : ramp(t, A.like - 0.3, A.xrayw);
    if (shot === 'fan') { const a = ramp(t, A.y2017 - 0.2, A.announced + 0.3); vGlow = 0.5 + 2.5 * a; vLine = 1 + 1.4 * a; }
    if (shot === 'north' || shot === 'match') { vGlow = 1.5; vLine = 1.4; }
    if (shot === 'inside') { const a = 1 - ramp(tt, -2.6, -0.4); vGlow = 0.5 - 0.2 * a; vLine = 1 + 0.3 * a; }
    GLOW[ROOM.void] = vGlow; U.uVoidLine.value = vLine;
    U.uVoid.value = shot === 'stone' || (shot === 'count' && t < A.like - 0.3) ? 0 : 1;
    // X-ray: the sweep on "like an X-ray"
    if (shot === 'count') { const u = ramp(t, A.like - 0.15, A.xrayw + 0.45, ease.linear); U.uXray.value = u > 0 ? 1 : 0; U.uScan.value = lerp(150, -12, u); }
    else { U.uXray.value = 0; U.uScan.value = 300; }
    // films: laid on "laid" .. "floor"; their dots light up during the months
    films.mesh.visible = inChamber || shot === 'fan';
    films.set(0, inChamber ? ramp(t, A.laid - 0.3, A.floor + 0.2, ease.linear) : 1);
    setU(films.mat, 'uDots', inChamber ? ramp(t, A.months - 0.3, E('chamber')) : 0);
    for (const l of lamps) l.visible = inChamber || shot === 'fan';
    // the hand
    hand.mesh.visible = shot === 'hand';
    handMu.set(t, { op: shot === 'hand' ? 1 : 0 });
    let hit = 0; for (const th of palmHits) hit = Math.max(hit, Math.exp(-Math.abs(t - th) * 9) * (t > th - 0.05 ? 1 : 0.3));
    hand.U.uHitA.value = hit;
    // the north face patch, the probe and the pencil
    north.group.visible = shot === 'probe'; eastSolid.visible = shot === 'probe';
    {
      const ins = shot === 'probe' ? ramp(t, A.slid - 0.1, A.stones + 0.4, ease.inOut) : 0;
      const dirIn = NF.clone().negate();
      const headPos = PROBE_IN.clone().addScaledVector(NF, 0.09 - ins * 0.12);
      north.probe.position.copy(headPos); north.probe.lookAt(headPos.clone().add(dirIn));
      north.cable.position.set(0, 0, -0.5); north.head.position.set(0, 0, 0.006); north.probe.children[2].position.set(0, 0, 0.0121);
      north.probe.visible = shot === 'probe';
      north.pencil.visible = shot === 'probe' && t > A.thinner - 0.6;
      const pin = ramp(t, A.thinner - 0.5, A.pencil + 0.1);
      const penPos = PROBE_IN.clone().addScaledVector(NF, 0.112 + 0.15 * (1 - pin)).add(V3(0.0, -0.016, 0));
      north.pencil.position.copy(penPos); north.pencil.lookAt(penPos.clone().sub(dirIn)); north.pencil.rotateZ(0.3);
    }
    // ---- shower
    if (set === 'shower') {
      showerPrim.set(t, { op: 1 }); showerCas.set(t, { op: 1 });
      showerRain.set(t, { op: 1 - ramp(t, A.made, A.rays) });
      const fA = Math.exp(-Math.max(0, t - A.hit) * 4.5) * (t >= A.hit - 0.02 ? 1 : 0);
      sh.flash.material.uniforms.uA.value = fA; sh.flash.scale.setScalar(8 + 26 * clamp01((t - A.hit) * 3));
      sh.airMat.uniforms.uT.value = t;
    }
    // ---- macro
    if (set === 'macro') { emu.mat.uniforms.uShow.value = ramp(t, S('macro') - 0.1, A.tracks1 + 0.4, ease.linear); emu.mat.uniforms.uFocus.value = 0.5 + 0.25 * Math.sin((t - S('macro')) * 1.6); emu.gel.material.uniforms.uFocus.value = emu.mat.uniforms.uFocus.value; }
    // ---- pov
    if (set === 'pov') cor.led.position.copy(V3(0.1, 1.35, lerp(0.3, 1.2, clamp01((t - S('pov')) / (E('pov') - S('pov'))))));
    // ---- camera
    let c = cameraFor(shot, t);
    if (Q.get('cam')) { const v = Q.get('cam').split(',').map(Number); c = { pos: V3(v[0], v[1], v[2]), tgt: V3(v[3], v[4], v[5]), fov: v[6] || 36, near: v[7] || 0.05 }; }
    camera.near = c.near ?? 0.5; camera.far = c.far ?? 20000;
    camera.position.copy(c.pos); camera.lookAt(c.tgt); camera.fov = c.fov; camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (!opt.sub) overlays(ft, shot);
  }

  // ================================================================== overlays
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  function place(el, x, y, op, anchor = 'c', dy = 0) { if (op > 0.002) ov.place(el, x, y, { anchor, opacity: op, dy }); }
  function leader(line, dot, from, to, op) {
    if (!(op > 0.01)) { line.setAttribute('points', ''); dot.setAttribute('r', 0); return; }
    line.setAttribute('points', `${from.x},${from.y} ${to.x},${to.y}`); line.style.opacity = op;
    dot.setAttribute('cx', to.x); dot.setAttribute('cy', to.y); dot.setAttribute('r', 7); dot.style.opacity = op;
  }
  const sc = (v) => toScreen(v, camera);
  function overlays(t, shot) {
    for (const e of Object.values(O)) e.style.opacity = 0;
    ring.style.opacity = 0;
    for (const k of ['a', 'b']) leader(lead[k], dots[k], null, null, 0);
    lead.dim.setAttribute('points', '');
    if (Q.has('cover')) return;                    // the cover is a clean frame (tools/cover.py writes the title)
    const tt = tau(t);
    // ---- the hook (and its return at the very end)
    const hookIn = shot === 'inside' ? ramp(tt, -0.9, -0.1) : 1;
    const h0 = shot === 'open' ? 1 - ramp(t, A.weonly - 0.3, A.weonly + 0.15) : shot === 'inside' ? hookIn : 0;
    place(O.kicker, 540, 300, h0); place(O.title, 540, 405, h0);
    place(O.sub, 540, 510, h0 * (shot === 'inside' ? 1 : ramp(t, A.noone - 0.2, A.noone + 0.25)));
    if (shot === 'open' || shot === 'inside') { const vs = sc(VC.clone().setX(0.3)); if (vs.front) place(O.q, vs.x, vs.y, h0 * 0.95); }
    place(O.illu, 540, 1640, (shot === 'open' ? 1 - ramp(t, A.pass, A.rock) : shot === 'stone' ? win(t, S('stone'), E('stone')) : shot === 'inside' ? hookIn : 0) * 0.8);
    if (shot === 'open') {
      place(O.tiny, 540, 360, win(t, A.tiny - 0.1, A.pass - 0.3)); place(O.tinySub, 540, 450, win(t, A.fall - 0.2, A.pass - 0.3));
      place(O.rock, 540, 380, win(t, A.pass, S('shower') + 0.2));
    }
    if (shot === 'shower') {
      place(O.muons, 540, 420, win(t, A.muonw - 0.35, A.made + 0.1));
      const dir0 = V3(0.12, -1, 0.05).normalize();
      const head = IMP.clone().addScaledVector(dir0, -Math.max(0, (A.hit - t) * 750)).add(SETS.shower.position);
      const p = sc(head);
      const cOp = win(t, A.rays - 0.1, A.hit + 0.25) * (p.y > 120 && p.y < 1300 ? 1 : 0);
      if (p.front) { const x = Math.min(Math.max(p.x + 50, 120), 640), y = Math.min(Math.max(p.y, 330), 1200); place(O.cosmic, x, y, cOp, 'l'); place(O.cosmicSub, x, y + 58, cOp, 'l'); }
      const q = sc(IMP.clone().add(SETS.shower.position));
      const aOp = win(t, A.hit + 0.35, E('shower') + 0.2);
      if (q.front) { place(O.alt, Math.min(q.x + 300, 900), q.y, aOp, 'c'); leader(lead.a, dots.a, { x: Math.min(q.x + 190, 790), y: q.y }, { x: q.x, y: q.y }, aOp); }
    }
    if (shot === 'hand') { place(O.perSec, 540, 380, win(t, A.about - 0.1, E('hand') + 0.2)); place(O.perSecSub, 540, 470, win(t, A.hand - 0.25, E('hand') + 0.2)); }
    if (shot === 'stone') {
      place(O.stops, 540, 380, win(t, A.stone, A.empty2 - 0.3));
      const eo = win(t, A.empty2 - 0.2, E('stone') + 0.3); place(O.empty, 540, 380, eo);
      const g = sc(V3(0.2, GC.y + 2, GC.z)); if (g.front) { place(O.galLab, 160, 600, eo, 'l'); leader(lead.a, dots.a, { x: 300, y: 625 }, { x: g.x, y: g.y }, eo); }
    }
    if (shot === 'count') { place(O.count, 540, 380, win(t, A.counting - 0.1, A.like - 0.3)); place(O.xray, 540, 380, win(t, A.like - 0.1, E('count') + 0.3)); }
    if (shot === 'chamber') {
      place(O.y2015, 540, 400, win(t, A.y2015 - 0.2, A.special));
      const fo = win(t, A.special - 0.1, A.floor + 0.2);
      place(O.filmLab, 540, 380, fo); place(O.filmSub, 540, 455, fo);
      const q = sc(V3(0.3, 25, 0)); const qo = win(t, A.queens - 0.3, A.months - 0.2);
      if (q.front) { place(O.qcLab, 540, 420, qo); leader(lead.a, dots.a, { x: 540, y: 470 }, { x: q.x, y: q.y }, qo); }
      const mo = win(t, A.months - 0.25, E('chamber') + 0.2);
      if (mo > 0) { O.months.textContent = 'MONTH ' + Math.min(3, 1 + Math.floor(ramp(t, A.months - 0.2, E('chamber') - 0.1, ease.linear) * 3)); place(O.months, 540, 400, mo); }
    }
    if (shot === 'macro') {
      const n = 11e6 * Math.pow(ramp(t, S('macro') - 0.1, A.tracks1 + 0.4, ease.linear), 1.6);
      O.tracks.textContent = fmt(n); place(O.tracks, 540, 380, win(t, S('macro'), E('macro') + 0.3)); place(O.tracksSub, 540, 500, win(t, S('macro'), E('macro') + 0.3));
      place(O.micro, 540, 1620, win(t, S('macro'), E('macro') + 0.2) * 0.8);
    }
    if (shot === 'fan') {
      const g = sc(V3(0.3, GC.y - 3, GC.z + 4)); const go = win(t, A.above - 0.2, A.toomany);
      if (g.front) { place(O.galLab2, 300, 620, go, 'c'); leader(lead.a, dots.a, { x: 300, y: 660 }, { x: g.x, y: g.y }, go); }
      place(O.tooMany, 540, 380, win(t, A.toomany - 0.1, A.two - 0.2));
      const to = win(t, A.two - 0.1, A.y2017 - 0.3); place(O.teams, 540, 380, to);
      const f1 = sc(FILM_O), f2 = sc(KEK_O.clone().add(V3(0, 0, 3))), f3 = sc(CEA_O);
      if (f1.front) place(O.tFilm, f1.x - 30, f1.y + 50, to * ramp(t, A.two - 0.1, A.two + 0.2), 'r');
      if (f2.front) place(O.tKek, f2.x + 30, f2.y + 50, to * ramp(t, A.two, A.two + 0.3), 'l');
      if (f3.front) place(O.tCea, f3.x, f3.y + 50, to * ramp(t, A.teams, A.teams + 0.3), 'c');
      place(O.y2017, 540, 400, win(t, A.y2017 - 0.2, A.hidden2));
      const lo = win(t, A.least - 0.3, E('fan') + 0.2);
      const p0 = sc(V3(0.4, VOID.p0[1] - 1.5, VOID.p0[0])), p1 = sc(V3(0.4, VOID.p1[1] - 1.5, VOID.p1[0]));
      if (lo > 0 && p0.front && p1.front) {
        const k = ramp(t, A.least - 0.3, A.long);
        lead.dim.setAttribute('points', `${p0.x},${p0.y} ${lerp(p0.x, p1.x, k)},${lerp(p0.y, p1.y, k)}`); lead.dim.style.opacity = lo;
        place(O.len, (p0.x + p1.x) / 2, (p0.y + p1.y) / 2 + 70, lo);
      }
      const uo = win(t, A.announced, E('fan') + 0.2); const vs = sc(VC.clone().setX(0.3)); if (vs.front) place(O.unknown, vs.x, vs.y - 110, uo * 0.9);
    }
    if (shot === 'north') {
      const n = sc(V3(0.3, NFC.y + 1.5, NFC.z)); const no = win(t, A.smaller - 0.2, E('north') + 0.2);
      if (n.front) { place(O.nfcLab, 540, 400, no); place(O.nfcSub, 540, 470, no); leader(lead.a, dots.a, { x: 540, y: 510 }, { x: n.x, y: n.y }, no); }
    }
    if (shot === 'probe') {
      place(O.y2023, 540, 400, win(t, A.y2023 - 0.2, A.camera));
      const pr = sc(PROBE_IN.clone().addScaledVector(NF, 0.02)); const po = win(t, A.camera - 0.1, E('probe') + 0.2);
      if (pr.front) { place(O.camLab, 760, 560, po); leader(lead.a, dots.a, { x: 760, y: 600 }, { x: pr.x, y: pr.y }, po); }
      const pe = sc(north.pencil.position.clone()); const peo = win(t, A.pencil - 0.15, E('probe') + 0.2);
      if (pe.front) { place(O.penLab, 330, 1180, peo); leader(lead.b, dots.b, { x: 330, y: 1140 }, { x: pe.x, y: pe.y }, peo); }
    }
    if (shot === 'macro') ring.style.opacity = 1;
    if (shot === 'pov') { ring.style.opacity = 1; place(O.povLab, 540, 300, win(t, S('pov'), E('pov') + 0.1)); }
    if (shot === 'match') { const n = sc(V3(0.3, NFC.y + 1.5, NFC.z)); const mo = win(t, A.right - 0.15, E('match') + 0.2); place(O.match, 540, 420, mo); if (n.front) leader(lead.a, dots.a, { x: 540, y: 470 }, { x: n.x, y: n.y }, mo); }
    if (shot === 'inside') {
      place(O.noone, 540, 380, win(t, A.nobody - 0.1, A.yet + 0.3));
      const vo = win(t, A.visitors - 0.3, A.falling + 0.6) * (1 - hookIn);
      place(O.visitors, 540, 360, vo); place(O.visitors2, 540, 460, vo);
    }
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = cameraFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; },
    A, VC, QC, NFC, GC,
  };
  return {
    scene, camera, update,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.025, vignette: 0.32, exposure: 1.0, bloom: 0.2, bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      // 3 sub-frames where the camera moves fast (both sides of the loop point too, so the seam matches)
      const spans = [[-1, 1.0], [D - 4.2, D + 1], [A.fall - 0.6, A.solid + 0.4], [S('shower') - 0.1, A.rays + 0.4], [A.hit - 0.2, A.hit + 1.4],
        [S('count'), A.getthrough + 0.2], [A.floor - 0.3, A.queens + 0.6], [A.months - 0.5, E('chamber')], [A.two - 0.6, A.detectors + 0.2],
        [S('north') - 0.05, S('north') + 1.2], [A.slid - 0.3, A.stones + 0.1]];
      for (const [a, b] of spans) if (t > a && t < b) return Math.max(1, Number(Q.get('blur') ?? 3));
      return 1;
    },
    look(t) { return {}; },
  };
}

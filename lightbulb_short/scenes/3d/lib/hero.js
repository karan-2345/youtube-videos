// scenes/3d/lib/hero.js -- the one bulb the film is about: on its crimson hour counter, on a black desk, and the engineer who watches it.
// Shots: watch, dies, last (one take on the clock u), proud, sooner1 (the same desk, years earlier: he is proud of it, until the boss lights up behind him).
import * as THREE from 'three';
import { makeEnv } from './env.js';
import { makeBulb, makeCounter, heatLum, heatCol, ROOM } from './bulb.js';
import { V3, COL, mesh, lacquer, motes, spot, glow, plaster } from './noir.js';
import { hairLights } from './human.js';
import { suitMat } from './men.js';

export async function buildHero(X) {
  const bright = () => { const r = ROOM(); r.uBc.value = [new THREE.Color(7, 6.8, 6.6), new THREE.Color(5, 0.7, 0.55), new THREE.Color(1.2, 1.1, 1.05)]; r.uBd.value[0].set(-0.62, 0.42, 0.75).normalize(); return r; };
  const { renderer, A, D, startOf: at, endOf: en, sm, lin, bell, spline, soft, lerp } = X, scene = new THREE.Scene(), H = await X.human(), K = await X.men();
  scene.background = COL('#050102'); scene.environment = makeEnv(renderer, { top: '#2a0b0d', mid: '#120304', low: '#030001', boxes: [[[-0.8, 0.55, 0.6], 0.42, '#fff4ee', 1.7], [[1, 0.25, 0.1], 0.32, '#ff3a2c', 1.5], [[0.2, 0.5, 1], 0.22, '#ffe9e2', 0.7]] });
  const B = makeBulb({ order: 30, room: bright() }), C = makeCounter(), rig = new THREE.Group(); rig.add(B.group, C.group); rig.position.y = 8.55; scene.add(rig); const LAMP = V3(0, 8.55 + 6.3, 0);
  // the black desk mirrors them: a second, upside-down pair under a not quite opaque top
  const B2 = makeBulb({ order: 0, room: ROOM() }), C2 = makeCounter(), rig2 = new THREE.Group(); rig2.add(B2.group, C2.group); rig2.position.y = -8.55; rig2.scale.y = -1; scene.add(rig2); rig2.traverse((o) => { o.castShadow = false; o.receiveShadow = false; if (o.material && !o.material.isShaderMaterial) { o.material = o.material.clone(); o.material.side = THREE.DoubleSide; } });
  const dm = lacquer('#0d0305', { transparent: true, opacity: 1, roughness: 0.38 }), obc = dm.onBeforeCompile; dm.onBeforeCompile = (s, r) => { obc(s, r); s.fragmentShader = s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n gl_FragColor.a = mix(.50, 1., smoothstep(7., 17., length(vQ.xz - vec2(0., -54.))));'); };
  const desk = mesh(new THREE.PlaneGeometry(320, 150).rotateX(-Math.PI / 2), dm, 0, 0, 57, { cast: false, ro: 20 }); scene.add(desk, mesh(new THREE.PlaneGeometry(320, 80), new THREE.MeshBasicMaterial({ color: '#020001' }), 0, -40.2, -9, { cast: false }));
  const wall = mesh(new THREE.PlaneGeometry(600, 400), plaster('#3a0a0e'), 0, 60, -120, { cast: false }); scene.add(wall);
  const point = new THREE.PointLight('#ffb48c', 0, 0, 2); point.position.copy(LAMP); scene.add(point);
  const face = new THREE.DirectionalLight('#ffbf9c', 0); face.castShadow = true; face.shadow.mapSize.set(2048, 2048); const fc = face.shadow.camera; fc.left = fc.bottom = -20; fc.right = fc.top = 20; fc.near = 1; fc.far = 90; face.shadow.bias = -0.0008; face.shadow.normalBias = 0.05; scene.add(face, face.target);
  const front = spot('#fff0e8', 0, [-34, 52, 66], [0, 6, 0], { angle: 0.34, pen: 0.9, map: 1024, far: 160, decay: 0 }), rimL = new THREE.DirectionalLight('#ffeae2', 0.9), rimR = new THREE.DirectionalLight('#ff3524', 1.6); rimL.position.set(-60, 60, -70); rimR.position.set(70, 34, -50); for (const l of [rimL, rimR]) { l.target.position.set(0, 20, -20); scene.add(l, l.target); } scene.add(front, front.target);
  const dust = motes(260, [[-22, 0, -20], [22, 34, 30]], { size: 0.055, reach: 11 }); dust.userData.U.uLamp.value.copy(LAMP); scene.add(dust);
  // smoke that climbs inside the glass after the wire goes
  const man = new THREE.Group(), coat = K.suit(suitMat({ jacket: '#2f2c2d', lapel: '#232022', tie: '#5c0a12', stripe: 0 })); coat.position.set(0, 7.6, 2.2); man.add(coat); scene.add(man); coat.castShadow = true;
  // round wire glasses, each lens with a tiny picture of the glowing wire
  const spec = new THREE.Group(), wire = new THREE.MeshPhysicalMaterial({ color: '#b9b2ae', metalness: 1, roughness: 0.22 }), tb = (P, r = 0.055) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => V3(...p)), false, 'centripetal'), 40, r, 8), wire); m.castShadow = false; spec.add(m); return m; }, glint = [];
  for (const x of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.28, 0.075, 10, 72), wire); r.position.set(x * 3.12, 81.0, 15.75); r.rotation.y = x * 0.10; spec.add(r); const L = new THREE.Mesh(new THREE.SphereGeometry(7, 40, 20, 0, 6.2832, 0, 0.327).rotateX(Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#000', transparent: true, opacity: 0.05, roughness: 0.02, specularIntensity: 1, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false })); L.position.set(x * 3.12, 81.0, 15.75 - 6.62); L.renderOrder = 6; spec.add(L);
    const G = new THREE.Mesh(new THREE.TubeGeometry(B.path, 60, 0.16, 5), new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); G.scale.setScalar(0.17); G.scale.z = 0.01; G.renderOrder = 7; G.userData.x = x * 3.12; glint.push(G); spec.add(G); tb([[x * 5.36, 81.3, 15.5], [x * 6.6, 81.5, 13.5], [x * 7.35, 81.4, 8], [x * 7.6, 81.0, 4]], 0.06); }
  tb([[-0.86, 81.5, 15.95], [-0.45, 81.95, 16.35], [0.45, 81.95, 16.35], [0.86, 81.5, 15.95]], 0.07); H.head.add(spec);
  const boss = K.man({ k: 1, hands: true, light: 1 }); scene.add(boss.group); const bossGlow = glow('#ff9468', 90, 90, 0); scene.add(bossGlow);
  const both = (k, a) => ({ [k + 'Left']: a, [k + 'Right']: a }), add = (...L) => { const o = {}; for (const l of L) for (const k in l) o[k] = Math.max(0, (o[k] || 0) + l[k]); return o; };
  const blink = (t, T) => { let b = 0; for (const q of T) { const u = t - q; b = Math.max(b, u < 0 ? 0 : u < 0.08 ? soft(u / 0.08) : u < 0.24 ? 1 - soft((u - 0.08) / 0.16) : 0); } return b; };
  // the hours: a whole life runs by while the voice says 'yours never got that chance', then it slows into the hook's last few hours
  const RATE = 1.0, H0 = 994;
  const click = (h) => { const f = h - Math.floor(h), k = Math.min(1, Math.max(0, (f - 0.70) / 0.30)); return Math.floor(h) + k * k * (3 - 2 * k); };
  const hours = (u) => (u < 3.4 ? (u < -0.9 ? H0 + RATE * u - 990 * Math.pow(Math.min(1, Math.max(0, (-0.9 - u) / 1.45)), 1.6) : H0 + RATE * u) : 0);
  const flick = (u) => 1 - 0.10 * Math.exp(-Math.pow((u - 0.72) / 0.05, 2)) - 0.42 * Math.exp(-Math.pow((u - 1.70) / 0.05, 2)) - 0.30 * Math.exp(-Math.pow((u - 1.86) / 0.04, 2)) - 0.05 * Math.exp(-Math.pow((u + 0.6) / 0.05, 2)) + 0.012 * Math.sin(u * 31) * Math.sin(u * 17.3);
  const SNAP = A.hours1 - 0.02;
  function state(s, t) {
    if (s === 'watch' || s === 'last') { const u = s === 'last' ? t - D : t, on = s === 'last' ? sm(t, at('last') + 0.02, at('last') + 0.42) : 1; return { u, h: u > -0.9 ? click(hours(u)) : Math.max(0, hours(u)), heat: flick(u) * (0.1 + 0.9 * on) * (1 + 0.25 * bell(u, -2.6, -2.35, -2.3, -1.9)), hot: 0.05, on }; }
    if (s === 'dies') { const k = lin(t, at('dies'), SNAP); const v = 997.3 + 2.7 * Math.pow(k, 0.9), hot = Math.pow(k, 5) * 0.55, dead = t > SNAP; return { u: t, h: dead ? 1000 : click(Math.min(1000, v)), heat: dead ? (t - SNAP < 0.045 ? 1.55 : 0.62 * Math.exp(-(t - SNAP - 0.045) * 7)) : (1 + 0.30 * k * k) * (1 - 0.30 * bell(t, 7.95, 7.98, 8.0, 8.05) - 0.4 * bell(t, 8.17, 8.19, 8.21, 8.25)), hot: dead ? 0 : hot, cut: dead ? 0.006 + 0.012 * lin(t, SNAP, SNAP + 0.1) : -1, drop: dead ? 0.8 * (1 - Math.exp(-(t - SNAP) * 9) * Math.cos((t - SNAP) * 38)) : 0, dead: dead ? t - SNAP : -1 }; }
    return { u: t, h: 1800 + 700 * sm(t, A.spent, A.longer + 0.1), heat: 1 + 0.01 * Math.sin(t * 29), hot: 0 };
  }
  // the acting. Every mood is a mix of muscles; the moods cross-fade on the words, so the face tells the story by itself
  const MOOD = {
    intent: add(both('browDown', 0.55), both('eyeSquint', 0.35), both('mouthPress', 0.30), { browInnerUp: 0.15 }),
    worry: add({ browInnerUp: 0.95 }, both('browDown', 0.35), both('eyeWide', 0.20), both('mouthFrown', 0.55), both('mouthPress', 0.35)),
    dread: add({ browInnerUp: 1.15, jawOpen: 0.16 }, both('browOuterUp', 0.35), both('browDown', 0.20), both('eyeWide', 0.95), both('mouthFrown', 0.60)),
    flinch: add(both('browDown', 1.10), both('eyeSquint', 1.0), both('cheekSquint', 0.9), both('noseSneer', 0.7), both('mouthPress', 0.6), both('mouthFrown', 0.5)),
    grief: add({ browInnerUp: 1.25, mouthShrugUpper: 0.25, jawOpen: 0.07 }, both('browDown', 0.30), both('mouthFrown', 1.05), both('eyeSquint', 0.25)),
    pride: add(both('mouthSmile', 1.0), both('cheekSquint', 0.75), both('eyeSquint', 0.30), both('browOuterUp', 0.35), { browInnerUp: 0.25 }),
    shock: add({ browInnerUp: 0.85, jawOpen: 0.24 }, both('browOuterUp', 0.95), both('eyeWide', 1.10)),
    fear: add({ browInnerUp: 1.20 }, both('browDown', 0.45), both('eyeWide', 0.60), both('mouthFrown', 0.95), both('mouthPress', 0.50)),
  };
  /** moods by weight, a little stronger on one side, as real faces are */
  const mix = (o) => { const w = {}; for (const m in o) if (o[m] > 1e-4) for (const k in MOOD[m]) w[k] = (w[k] || 0) + MOOD[m][k] * o[m] * (k.endsWith('Left') ? 1.07 : k.endsWith('Right') ? 0.93 : 1); return w; };
  function act(s, t, S) {
    const u = S.u; let w = {}, yaw = 0, pitch = 0, roll = 0, gx = 0, gy = 0, pos = [0, -60.6, -27.5], pupil = 0.30;
    if (s === 'watch' || s === 'last') {
      // u < 0: 'Yours never got that chance' is said to the viewer, eye to eye, with a small shake of the head; then the eyes fall to the bulb
      const you = 1 - sm(u, -1.02, -0.62), shake = bell(u, -2.0, -1.8, -1.45, -1.15) * Math.sin((u + 2.0) * 10.5), jolt = bell(u, 1.66, 1.74, 1.80, 2.05), wor = sm(u, 0.75, 1.65), low = bell(u, 1.98, 2.22, 2.95, 3.35), dr = 0.75 * sm(u, 2.05, 2.9);
      yaw = 0.05 * Math.sin(u * 0.8 + 0.4) * (1 - you) + 0.085 * shake; pitch = 0.17 - 0.10 * you + 0.02 * Math.sin(u * 0.9) - 0.05 * jolt - 0.02 * dr; roll = 0.045 * Math.sin(u * 0.55 + 0.7) + 0.03 * you; gx = -yaw * 0.9; gy = lerp(-0.30 - 0.20 * low, -0.055, you); pos[1] -= 0.9 * sm(u, -0.5, 3.2); pos[2] += 1.8 * sm(u, -1.4, 3.2) + 0.3 * Math.sin(u * 1.1) - 0.5 * jolt;
      w = add(mix({ grief: 0.85 * you, intent: (1 - you) * (1 - 0.8 * wor), worry: (1 - you) * wor * (1 - dr), dread: Math.max(dr, 0.6 * jolt) }), both('eyeBlink', blink(u, [-2.22, -0.90, 0.55, 2.02])), both('eyeLookDown', (1 - you) * (0.40 + 0.30 * low))); pupil = 0.30 - 0.05 * dr; }
    else if (s === 'dies') {
      const d = S.dead, dead = d >= 0, dr = sm(t, at('dies') - 0.3, 8.05), fl = dead ? Math.min(1, d / 0.04) * (1 - sm(d, 0.17, 0.42)) : 0, gr = dead ? sm(d, 0.20, 0.50) : 0;
      yaw = 0.05 - 0.10 * fl; pitch = 0.17 - 0.17 * fl + 0.03 * gr - 0.02 * dr * (dead ? 0 : 1); roll = 0.05 * fl - 0.05 * gr; gy = -0.30 - 0.03 * gr; gx = -yaw * 0.8; pos[1] -= 1.1; pos[2] += 2.4 - 2.6 * fl - 0.5 * gr; pos[0] += dead ? 0 : 0.05 * Math.sin(t * 41) * dr;
      w = add(mix({ worry: 1 - dr, dread: dead ? 0.25 * (1 - Math.max(fl, gr)) : dr, flinch: fl, grief: gr }), both('eyeBlink', dead ? 0.95 * fl : 0), both('eyeLookDown', 0.35 * (1 - fl))); pupil = dead ? 0.42 : 0.24; }
    else {
      const p = s === 'proud', pr = 0.45 + 0.55 * sm(t, A.engineers - 0.1, A.years + 0.1), sh = p ? 0 : bell(t, A.now1 + 0.06, A.now1 + 0.16, A.now1 + 0.42, A.now1 + 0.80), fe = p ? 0 : sm(t, A.now1 + 0.40, A.now1 + 0.85), joy = p ? pr : 1 - sm(t, A.now1 + 0.02, A.now1 + 0.18), back = p ? 0 : bell(t, A.now1 + 0.20, A.now1 + 0.32, A.sooner - 0.12, A.sooner + 0.16), low = p ? 0 : sm(t, A.sooner - 0.02, A.sooner + 0.28), nod = p ? bell(t, A.years - 0.05, A.years + 0.18, A.years + 0.26, A.years + 0.6) : 0;
      yaw = 0.20 + 0.05 * Math.sin(t * 0.9) + 0.16 * back; pitch = 0.05 - 0.06 * pr * (p ? 1 : 0) + 0.10 * nod - 0.05 * sh + 0.15 * low; roll = 0.05 * Math.sin(t * 0.7) - 0.05 * fe; pos = [-4.4, -56.7 - 0.7 * fe, -26 + 0.8 * sh]; gx = 0.10 + 0.42 * back; gy = -0.10 - 0.24 * low;
      w = add(mix({ pride: joy * (p ? 1 : 1), shock: sh, fear: fe * (1 - 0.35 * low), grief: 0.45 * fe * low }), both('eyeBlink', blink(t, [31.95, 33.75, A.now1 + 0.03, A.sooner - 0.10])), both('eyeLookDown', 0.35 * low)); pupil = p ? 0.34 : 0.34 - 0.10 * Math.max(sh, fe); }
    // the skin folds with the muscles under it
    const L = (k) => ((w[k + 'Left'] || 0) + (w[k + 'Right'] || 0)) / 2, c1 = (x) => Math.min(1, Math.max(0, x)); H.U.uWr.value.set(c1(0.62 * (w.browInnerUp || 0) + 0.55 * L('browOuterUp') - 0.35 * L('browDown')), c1(0.95 * L('browDown') + 0.4 * L('noseSneer') + 0.12 * (w.browInnerUp || 0)), c1(0.75 * L('mouthSmile') + 0.55 * L('noseSneer') + 0.40 * L('mouthFrown') + 0.2 * L('cheekSquint')), c1(0.55 * L('eyeSquint') + 0.55 * L('cheekSquint'))); H.U.uWr2.value = c1(0.75 * L('mouthFrown'));
    man.position.set(...pos); man.updateMatrixWorld(true); H.pose({ w, yaw, pitch, roll, gx, gy, pupil });
  }
  const HERO = [[-2.7, 1.0, 12.4, 34, 0, 11.6, 0, 30], [-1.9, 2.4, 12.8, 44, 0, 10.4, 0, 30], [-0.9, 3.2, 13.6, 61, 0, 8.0, 0, 30], [0, 3.0, 14.2, 71, 0, 6.6, 0, 30], [1.4, 0.2, 13.2, 64, 0, 6.8, 0, 30], [3.4, -3.6, 11.6, 54.5, 0, 7.0, 0, 30]];
  const cam = (s, t) => {
    if (s === 'watch') return spline(t, HERO); if (s === 'last') return spline(t - D, HERO);
    if (s === 'dies') return spline(t, [[7.2, -2.6, 9.6, 60, 0, 6.9, 0, 30], [8.4, -0.6, 9.2, 55, 0, 6.9, 0, 30], [9.4, 0.4, 9.2, 53.6, 0, 6.9, 0, 30]]);
    if (s === 'proud') return spline(t, [[at('proud') - 0.2, 14, 18.2, 51, -0.8, 13.4, -9, 30], [33.2, 10.5, 18.6, 55, -0.6, 13.6, -9, 30], [en('proud') + 0.2, 7, 18.8, 58, 0.4, 13.8, -9, 30]]);
    return spline(t, [[at('sooner1') - 0.2, 6.8, 18.8, 58.4, 0.5, 13.9, -9, 30], [en('sooner1') + 0.2, 4.4, 18.8, 65, 2.0, 14.8, -9, 30]]);
  };
  return { scene, B, C, cam, up(s, t) {
    const S = state(s, t), workshop = s === 'proud' || s === 'sooner1', lum = Math.min(2.4, heatLum(S.heat)); if (H.group.parent !== man) man.add(H.group); H.group.position.set(0, 0, 0); H.group.rotation.set(0, 0, 0); H.head.visible = true; H.U.uDress.value = 2; act(s, t, S);
    for (const b of [B, B2]) b.set({ heat: S.heat, hot: S.hot, at: 0.62, cut: S.cut ?? -1, drop: S.drop ?? 0, soot: S.dead > 0 ? 0.30 * soft(Math.min(1, S.dead / 0.5)) : 0.02, halo: b === B2 ? 0.55 : 1 }); C.set(S.h); C2.set(S.h); B2.wu.uGain.value = 5;
    rig.visible = rig2.visible = true; C.group.visible = C2.group.visible = true;
    const c = heatCol(S.heat); point.color.copy(c); point.intensity = 420 * lum; face.color.copy(c).lerp(COL('#ffffff'), 0.25); face.intensity = (workshop ? 1.25 : 1.2) * Math.pow(Math.min(lum, s === 'dies' ? 1.12 : 1.45), 0.85); face.position.set(0, LAMP.y - 3, 4); face.target.position.copy(man.position).add(V3(0, 79.5, 14)); const dv = face.target.position.clone().sub(LAMP).normalize(); face.position.copy(face.target.position).addScaledVector(dv, -34); if (!workshop) face.position.y -= 1;
    for (const G of glint) { G.position.set(G.userData.x + 0.15, 79.75 - 0.75, 16.32); G.material.color.copy(c).multiplyScalar(1.6 * lum); }
    scene.environmentIntensity = 0.75; front.intensity = workshop ? 0.35 : 0.55; rimL.intensity = S.dead > 0 ? 0.55 : 0.75; rimR.intensity = S.dead > 0 ? 1.1 : 1.5;
    const bk = s === 'sooner1' ? sm(t, A.now1 + 0.02, A.now1 + 0.30) : 0; boss.group.visible = s === 'sooner1'; bossGlow.visible = bk > 0; if (boss.group.visible) { boss.group.position.set(8.5, -53, -84); boss.group.rotation.y = -0.12; boss.group.scale.setScalar(1); boss.set({ heat: bk * 1.02 * (1 - 0.25 * bell(t, A.now1 + 0.30, A.now1 + 0.33, A.now1 + 0.35, A.now1 + 0.40)), nod: 0.10 * sm(t, A.die2 - 0.1, A.sooner) , tilt: 0.02 }); boss.light.intensity = 110 * bk; bossGlow.position.set(9, 34, -108); bossGlow.userData.U.uK.value = 0.10 * bk; }
    wall.material.color.set(workshop ? '#4a0e13' : '#2a0609'); dust.userData.U.uT.value = S.u + 20; dust.userData.U.uK.value = 0.55 * Math.min(1.2, lum) + 0.02; hairLights(scene, COL('#3a2220').multiplyScalar(0.25 + 0.5 * lum));
  },
  look(s, t, c) { const f = c.pos.distanceTo(s === 'proud' || s === 'sooner1' ? V3(0, 15, -2) : LAMP); return { dof: { focus: f, range: s === 'dies' ? 16 : 30, max: s === 'dies' ? 9 : 6 }, bloom: s === 'dies' ? 0.065 + 0.085 * lin(t, SNAP - 0.06, SNAP + 0.02) : 0.13 }; },
  blur: (s, t) => (s === 'last' && t < at('last') + 1.7 ? 4 : s === 'dies' && t > SNAP - 0.05 && t < SNAP + 0.4 ? 4 : 2) };
}

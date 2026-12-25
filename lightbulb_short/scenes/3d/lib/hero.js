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
  const { renderer, A, D, startOf: at, endOf: en, sm, lin, bell, spline, soft } = X, scene = new THREE.Scene(), H = await X.human(), K = await X.men();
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
  function act(s, t, S) {
    const u = S.u; let w = {}, yaw = 0, pitch = 0, roll = 0, gx = 0, gy = 0, pos = [0, -60.6, -27.5], pupil = 0.30;
    if (s === 'watch' || s === 'last') { const look = bell(u, 1.95, 2.2, 3.0, 3.4); yaw = 0.05 * Math.sin(u * 0.8 + 0.4); pitch = 0.17 + 0.02 * Math.sin(u * 0.9) - 0.03 * sm(u, 1.6, 2.4); roll = 0.045 * Math.sin(u * 0.55 + 0.7); gx = -yaw * 0.8; gy = -0.30 - 0.22 * look; pos[1] -= 0.9 * sm(u, -0.5, 3.2); pos[2] += 1.8 * sm(u, -1.4, 3.2) + 0.3 * Math.sin(u * 1.1); w = add(both('eyeBlink', blink(u, [-1.55, 0.98])), both('browDown', 0.45 + 0.25 * sm(u, 1.6, 2.0)), both('eyeSquint', 0.30), { browInnerUp: 0.18 }, both('mouthPress', 0.2), both('eyeLookDown', 0.45 + 0.35 * look)); }
    else if (s === 'dies') { const d = S.dead, f = d >= 0 ? Math.exp(-d * 3.2) * Math.min(1, d / 0.05) : 0; yaw = 0.05; pitch = 0.17 - 0.12 * f; gy = -0.30 + 0.10 * f; pos[1] -= 1.1; pos[2] += 2.4 - 2.2 * (d > 0 ? soft(Math.min(1, d / 0.18)) : 0); w = add(both('eyeBlink', d >= 0 ? Math.max(0, bell(d, 0.03, 0.10, 0.16, 0.34)) : 0), both('eyeWide', 0.45 * sm(t, 7.7, 8.3) * (d >= 0 ? 0 : 1)), both('browDown', 0.5 - 0.3 * sm(t, 7.7, 8.3)), { browInnerUp: 0.45 * sm(t, 7.6, 8.3) }, both('eyeLookDown', 0.4 * (1 - f))); }
    else { const p = s === 'proud', fall = p ? 0 : sm(t, A.now1 + 0.10, A.now1 + 0.65), pr = sm(t, at('proud'), at('proud') + 0.7); yaw = 0.20 + 0.05 * Math.sin(t * 0.9); pitch = 0.05 - 0.05 * pr + 0.13 * fall; roll = 0.05 * Math.sin(t * 0.7) - 0.04 * fall; pos = [-4.6, -59.4, -26]; gx = 0.10 + (p ? 0 : 0.34 * bell(t, A.now1 + 0.18, A.now1 + 0.34, 9e9, 9e9 + 1)); gy = -0.06 - 0.16 * fall; const sml = p ? 0.55 * sm(t, A.engineers - 0.1, A.years) + 0.25 * bell(t, A.longer - 0.2, A.longer + 0.1, 40, 41) : 0.75 * (1 - fall);
      w = add(both('mouthSmile', sml), both('cheekSquint', sml * 0.5), both('eyeBlink', blink(t, [32.15, 33.75, A.now1 + 0.12])), { browInnerUp: 0.25 * pr + 0.55 * fall }, both('browOuterUp', 0.25 * pr * (1 - fall)), both('mouthFrown', 0.55 * fall), both('mouthPress', 0.35 * fall), both('browDown', 0.25 * fall)); }
    man.position.set(...pos); H.pose({ w, yaw, pitch, roll, gx, gy, pupil });
  }
  const HERO = [[-2.7, 1.0, 12.4, 34, 0, 11.6, 0, 30], [-1.9, 2.4, 12.8, 44, 0, 10.4, 0, 30], [-0.9, 3.2, 13.6, 61, 0, 8.0, 0, 30], [0, 3.0, 14.2, 71, 0, 6.6, 0, 30], [1.4, 0.2, 13.2, 64, 0, 6.8, 0, 30], [3.4, -3.6, 11.6, 54.5, 0, 7.0, 0, 30]];
  const cam = (s, t) => {
    if (s === 'watch') return spline(t, HERO); if (s === 'last') return spline(t - D, HERO);
    if (s === 'dies') return spline(t, [[7.2, -2.6, 9.6, 60, 0, 6.9, 0, 30], [8.4, -0.6, 9.2, 55, 0, 6.9, 0, 30], [9.4, 0.4, 9.2, 53.6, 0, 6.9, 0, 30]]);
    if (s === 'proud') return spline(t, [[at('proud') - 0.2, 15, 15.5, 44, -0.6, 10.6, -9, 30], [33.2, 11, 15.8, 52, -0.4, 11.0, -9, 30], [en('proud') + 0.2, 7, 16.0, 58, 0.4, 11.4, -9, 30]]);
    return spline(t, [[at('sooner1') - 0.2, 6.8, 16.0, 58.4, 0.5, 11.5, -9, 30], [en('sooner1') + 0.2, 4.4, 16.2, 65, 2.2, 13.0, -9, 30]]);
  };
  return { scene, B, C, cam, up(s, t) {
    const S = state(s, t), workshop = s === 'proud' || s === 'sooner1', lum = Math.min(2.4, heatLum(S.heat)); if (H.group.parent !== man) man.add(H.group); H.group.position.set(0, 0, 0); H.group.rotation.set(0, 0, 0); H.head.visible = true; H.U.uDress.value = 2; act(s, t, S);
    for (const b of [B, B2]) b.set({ heat: S.heat, hot: S.hot, at: 0.62, cut: S.cut ?? -1, drop: S.drop ?? 0, soot: S.dead > 0 ? 0.30 * soft(Math.min(1, S.dead / 0.5)) : 0.02, halo: b === B2 ? 0.55 : 1 }); C.set(S.h); C2.set(S.h); B2.wu.uGain.value = 5;
    rig.visible = rig2.visible = true; C.group.visible = C2.group.visible = true;
    const c = heatCol(S.heat); point.color.copy(c); point.intensity = 420 * lum; face.color.copy(c).lerp(COL('#ffffff'), 0.25); face.intensity = (workshop ? 1.25 : 1.2) * Math.pow(Math.min(lum, 1.45), 0.85); face.position.set(0, LAMP.y - 3, 4); face.target.position.copy(man.position).add(V3(0, 79.5, 14)); const dv = face.target.position.clone().sub(LAMP).normalize(); face.position.copy(face.target.position).addScaledVector(dv, -34); if (!workshop) face.position.y -= 1;
    for (const G of glint) { G.position.set(G.userData.x + 0.15, 79.75 - 0.75, 16.32); G.material.color.copy(c).multiplyScalar(1.6 * lum); }
    scene.environmentIntensity = 0.75; front.intensity = workshop ? 0.35 : 0.55; rimL.intensity = S.dead > 0 ? 0.55 : 0.75; rimR.intensity = S.dead > 0 ? 1.1 : 1.5;
    const bk = s === 'sooner1' ? sm(t, A.now1 + 0.02, A.now1 + 0.30) : 0; boss.group.visible = s === 'sooner1'; bossGlow.visible = bk > 0; if (boss.group.visible) { boss.group.position.set(8.5, -53, -84); boss.group.rotation.y = -0.12; boss.group.scale.setScalar(1); boss.set({ heat: bk * 1.02 * (1 - 0.25 * bell(t, A.now1 + 0.30, A.now1 + 0.33, A.now1 + 0.35, A.now1 + 0.40)), nod: 0.10 * sm(t, A.die2 - 0.1, A.sooner) , tilt: 0.02 }); boss.light.intensity = 110 * bk; bossGlow.position.set(9, 34, -108); bossGlow.userData.U.uK.value = 0.10 * bk; }
    wall.material.color.set(workshop ? '#4a0e13' : '#2a0609'); dust.userData.U.uT.value = S.u + 20; dust.userData.U.uK.value = 0.55 * Math.min(1.2, lum) + 0.02; hairLights(scene, COL('#3a2220').multiplyScalar(0.25 + 0.5 * lum));
  },
  look(s, t, c) { const f = c.pos.distanceTo(s === 'proud' || s === 'sooner1' ? V3(0, 15, -2) : LAMP); return { dof: { focus: f, range: s === 'dies' ? 16 : 30, max: s === 'dies' ? 9 : 6 }, bloom: 0.13 }; },
  blur: (s, t) => (s === 'last' && t < at('last') + 1.7 ? 4 : s === 'dies' && t > SNAP - 0.05 && t < SNAP + 0.4 ? 4 : 2) };
}

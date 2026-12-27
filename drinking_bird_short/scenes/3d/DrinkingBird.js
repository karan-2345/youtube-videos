// scenes/3d/DrinkingBird.js -- the drinking bird, one film: how it climbs, why it tips, how it resets, what runs it. setup(ctx) -> { scene, camera, update(t), post, look }
// Every shot is a camera (CAM), a light (LIT) and a state of the parts (update), all pure functions of time; the bird's motion comes from lib/sim.js.
import * as THREE from 'three';
import { buildType } from './lib/type.js';
import { buildRoom } from './lib/room.js';
import { buildBird, buildTumbler, TUM } from './lib/bird.js';
import { film, G, com, liquid, UMAX } from './lib/sim.js';
import { ENV } from './lib/optics.js';
import { points, vapour, dewdrops, leaving, drops, marker, jar } from './lib/fx.js';
import { buildFibres } from './lib/fibres.js';
import { V3, cl, mix, lin, sm, fadeWin, mulberry, hsh } from './lib/common.js';
import { ease } from '/scenes/web/runtime.js';

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a) s = n; return s; };
  const Q = new URLSearchParams(location.search), COVER = Q.get('cover') === '1', scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1080 / 1920, .5, 300);
  const type = buildType({ ov, data, A, st, en, D }), typeOnly0 = Q.get('type') === 'only';
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const room = await buildRoom(renderer, scene), bird = buildBird(room.tex), tum = buildTumbler(), F = film(A, D); scene.add(bird.root, bird.stand, tum.group);
  const headLight = new THREE.PointLight('#8fc6ff', 0, 14, 1.6), bulbLight = new THREE.PointLight('#ffb060', 0, 14, 1.6); scene.add(headLight, bulbLight);
  const P1 = points(420, { order: 4 }), P2 = points(260, { order: 9, soft: .35 }), DR = drops(), MK = marker(), MG = marker(), J = jar(room.tex.plaster), FB = buildFibres(-300); J.group.position.set(2.4, 0, 0); scene.add(P1.mesh, P2.mesh, DR.mesh, MK.mesh, MK.line, MG.mesh, J.group, FB.group);

  // ================================================================== the bird in every shot
  const u01 = (s, t) => lin(t, st(s), en(s));
  const DIP = 1.43, thMouth = (t) => mix(1.02, DIP, ease.inOut(lin(t, A.bottom - .1, A.lifts + .75))), story = (t) => F.story(t);
  const poseOf = (s, t) => { switch (s) {
    case 'hook': return F.cy(t); case 'last': return F.cy(t - D);
    case 'explode': return { th: .035 * Math.sin((t - st('explode')) * 2.1), up: .02, sl: .02 * Math.sin(t * 2.1 + 1) };
    case 'ruby': return F.tilt(t);
    case 'mouth': return { ...story(t), th: thMouth(t), up: UPT };
    case 'again': return F.cy(t - (A.again - .46) + F.HIT); case 'engine': return F.cy(t - (A.warmth - .35) + F.HIT); case 'notperp': return F.cy(t - (A.perpetual + .62) + F.HIT);
    case 'dry': return { th: .055, up: .06, sl: 0 }; case 'humid': return F.jar(t);
    default: return story(t); } };
  const UPT = story(A.over + .8).up;
  // vapour between "inside" and the end of "drain": simulated once with the very poses the film shows
  const V0 = st('inside') - .6, V1 = st('upright') + .2, vap = vapour((t) => poseOf(shotAt(t), t), A, V0, V1), dew = dewdrops(vap.dew); scene.add(dew.mesh);
  // the tube while vapour runs up through it: slugs of vapour, then a last thin stream of liquid running back along its floor
  const tubeAt = (s, t) => { if (s !== 'rush' && s !== 'drain' && s !== 'mouth') return {}; const a = A.rushes - .05, SL = []; if (t > a) for (let i = 0; i < 4; i++) { const u = (t - a - i * .46) / 1.55; if (u > 0 && u < 1.15) { const c = G.end - .5 + u * (G.mouth - G.end + 1.2), h = Math.min(.95, .30 + u * .9) * (.85 + .3 * hsh(i, 3)); SL.push([c, h]); } } const e = sm(t, A.evens - .10, A.evens + .75); return { slugs: SL, strat: mix(1, .62, e) * (1 - sm(t, A.liquid3 + .1, A.down_e + .1)), top: t > a ? 9 : undefined }; };

  // ================================================================== cameras: [position, target, fov, roll]
  const E = ease.inOut, L3 = (a, b, u) => a.map((x, i) => mix(x, b[i], u)), key = (t, K) => { if (t <= K[0][0]) return K[0]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) { const [a, ...p] = K[i - 1], [b, ...q] = K[i], u = E((t - a) / (b - a)); return [t, L3(p[0], q[0], u), L3(p[1], q[1], u), mix(p[2], q[2], u), mix(p[3] ?? 0, q[3] ?? 0, u)]; } return K[K.length - 1]; };
  const hero = (u) => key(u, [[-4.04, [15, 15.5, 80], [2.9, 6.6, 0], 24], [-1.75, [9, 14, 74], [2.8, 6.7, 0], 24], [-.35, [10, 12.2, 51], [3.9, 7.55, 0], 23], [.66, [9.4, 11.3, 44], [4.2, 6.7, 0], 22.5], [1.52, [4.5, 12.6, 66], [1.5, 7.2, 0], 24], [2.5, [-1, 13.2, 74], [2.7, 6.8, 0], 24], [3.6, [-5, 13.0, 71], [2.5, 6.9, 0], 24]]);
  const CAM = {
    hook: (t) => hero(t), last: (t) => hero(t - D),
    explode: (t) => key(t, [[st('explode'), [6, 10.5, 95], [.2, 7.0, 0], 24], [A.just - .1, [1, 10, 91], [0, 6.9, 0], 24], [en('explode') + .1, [-3, 8.0, 38], [0, 3.7, 0], 21]]),
    ruby: (t) => key(t, [[st('ruby'), [4.5, 5.6, 21], [0, 2.4, 0], 19.5], [en('ruby'), [-1.5, 4.3, 19], [0, 2.3, 0], 19]]),
    felt: (t) => key(t, [[st('felt'), [-7, 14.8, 34], [.6, 15.1, 0], 21], [A.wrapped - .2, [1, 15.4, 31], [.7, 15.1, 0], 21], [en('felt'), [5.2, 15.4, 26], [.8, 14.3, 0], 21]]),
    wetfelt: (t) => key(t, [[st('wetfelt'), [6.6, 16.6, 8.0], [.75, 14.35, .55], 17], [en('wetfelt'), [4.5, 16.3, 7.8], [.55, 14.45, .6], 15.5]]),
    macro: (t) => key(t, [[st('macro'), [2.4, -294.6, 17], [.2, -298.3, 0], 30], [en('macro'), [-2.0, -295.6, 14.5], [0, -297.9, 0], 30]]),
    cool: (t) => key(t, [[st('cool'), [7, 14.8, 56], [.9, 10.2, 0], 23], [en('cool'), [5, 12.4, 70], [.9, 6.6, 0], 24.5]]),
    inside: (t) => key(t, [[st('inside'), [4.4, 5.6, 20.5], [.1, 1.95, 0], 20.5], [A.space + .7, [3.4, 5.0, 18.5], [.1, 1.9, 0], 20.5], [en('inside'), [3.0, 14.8, 20], [.45, 13.6, 0], 20]]),
    condense: (t) => key(t, [[st('condense'), [3.0, 14.8, 20], [.45, 13.6, 0], 20], [en('condense'), [-3.2, 15.3, 12.4], [.0, 14.15, .2], 19.5]]),
    push: (t) => key(t, [[st('push'), [-4.8, 4.8, 18.5], [.05, 1.95, 0], 20.5], [en('push'), [-2.4, 5.4, 18.5], [.1, 2.7, 0], 20.5]]),
    climb: (t) => { const y = G.py + Math.max(-5, Math.min(4.6, liquid(story(t).up).top)), k = sm(t, A.climbs - .3, A.climbs + .7); return key(t, [[st('climb'), [3.6, y + .2, 16.5], [.25 - .95 * (1 - k), y - 1.15 + 1.6 * k, 0], 21], [en('climb'), [4.8, y + .5, 21], [.5 - 1.2 * (1 - k), y - 1.5 + 1.6 * k, 0], 21]]); },
    mass: (t) => key(t, [[st('mass'), [1.6, 9.0, 75], [2.2, 6.8, 0], 21.5], [en('mass'), [2.0, 8.8, 72], [2.7, 6.5, 0], 21]]),
    over: (t) => key(t, [[st('over'), [16.5, 7.6, 27], [4.6, 9.8, 0], 28, .05], [en('over'), [13.6, 8.6, 21.5], [5.7, 7.5, 0], 26, .02]]),
    mouth: (t) => key(t, [[st('mouth'), [-6.0, 5.8, 27], [-5.6, 5.0, 0], 19], [A.lifts, [-6.4, 7.0, 24], [-5.7, 6.7, 0], 18], [en('mouth'), [-6.9, 8.5, 15.5], [-6.3, 6.95, 0], 17.5]]),
    rush: (t) => key(t, [[st('rush'), [-5.6, 9.2, 13.5], [-4.6, 7.55, 0], 19, .30], [en('rush'), [4.2, 10.0, 15.5], [3.9, 8.7, 0], 20, .30]]),
    drain: (t) => key(t, [[st('drain'), [3.0, 12.6, 80], [1.0, 6.6, 0], 25, .10], [A.liquid3, [1.0, 12.2, 76], [.7, 6.8, 0], 24.5, .07], [en('drain') + .15, [-5.4, 10.4, 40], [-4.3, 6.4, 0], 22, .0]]),
    upright: (t) => key(t, [[st('upright'), [14, 8.4, 52], [4.0, 7.7, 0], 22.5], [en('upright'), [7.5, 12.4, 74], [2.2, 7.0, 0], 24]]),
    beak: (t) => key(t, [[st('beak'), [8.2, 14.2, 15], [2.1, 13.6, 0], 20], [en('beak'), [6.4, 15.4, 17], [1.5, 13.6, 0], 20.5]]),
    again: (t) => key(t, [[st('again'), [15, 36, 72], [1.3, 5.6, 0], 23], [en('again'), [9, 34, 76], [1.3, 5.6, 0], 23]]),
    engine: (t) => key(t, [[st('engine'), [-19, 10.4, 76], [2.0, 8.7, 0], 27], [en('engine'), [5, 15.5, 92], [2.9, 7.7, 0], 25]]),
    notperp: (t) => key(t, [[st('notperp'), [16.5, 11.2, 72], [3.0, 9.5, 0], 26.5], [en('notperp'), [13.5, 9.8, 65], [3.4, 8.6, 0], 25]]),
    dry: (t) => key(t, [[st('dry'), [10.5, 14.6, 27], [1.55, 13.3, 0], 24], [en('dry'), [9.0, 14.4, 25], [1.45, 13.5, 0], 23.5]]),
    humid: (t) => key(t, [[st('humid'), [-4, 17, 112], [2.4, 10.2, 0], 26.5], [en('humid'), [0, 15.5, 104], [2.4, 10.6, 0], 26.5]]),
  };
  // light: sun, front fill, wall sun, niche, wall tone, cool lamp at the head, warm lamp at the bulb
  const LIT0 = { sun: 1, fill: 1, wsun: 1, warm: 1, tone: [1, 1, 1], ch: 0, wb: 0, bloom: .08, exp: 1, dark: 0, soft: 1.1 };
  const LIT = { explode: { fill: 1.3 }, ruby: { soft: 2.2, warm: 1.15 }, felt: { soft: 2.0, fill: 1.25 }, wetfelt: { soft: 3, fill: 1.4 }, macro: { bloom: .12 }, cool: { ch: 26, wb: 30, sun: .72, tone: [.72, .86, .98], warm: .85, wsun: .55 }, inside: { ch: 14, wb: 14, sun: .8, soft: 2.4, tone: [.75, .86, .95], warm: .8, wsun: .5 }, condense: { ch: 22, sun: .75, soft: 2.6, tone: [.68, .84, 1.0], warm: .62, wsun: .4, fill: 1.2 },
    push: { wb: 26, soft: 2.6, tone: [.95, .92, .88], warm: 1.2, wsun: .8 }, climb: { soft: 2.4 }, mass: { fill: 1.3, wsun: .55, soft: 1.6 }, over: { soft: 1.6 }, mouth: { soft: 2.8, wb: 10, warm: 1.1 }, rush: { soft: 2.6 }, drain: { fill: 1.2 }, beak: { soft: 2.6, fill: 1.3 }, engine: { wb: 10, ch: 8 }, dry: { sun: 1.12, warm: 1.2, ch: 0, soft: 1.8, tone: [1.15, 1.0, .84] }, humid: { sun: .72, fill: 1.1, wsun: .35, warm: .75, tone: [.80, .92, .98] } };

  // ================================================================== what the small things need
  const R = mulberry(5), spots = []; for (let i = 0; i < 160; i++) { const y = .95 - 1.2 * R(), a = R() * 6.283, r = Math.sqrt(1 - y * y), n = V3(r * Math.cos(a), y, r * Math.sin(a)); spots.push([n.clone().multiplyScalar(1.68).add(V3(0, G.yH, 0)), n]); }
  const bspots = Array.from({ length: 60 }, () => { const u = .15 + .8 * R(), a = R() * 6.283, [cx, cy, r] = bird.beakAt(u), n = V3(.2, Math.cos(a), Math.sin(a)); return [V3(cx, cy + Math.cos(a) * r, Math.sin(a) * r), n]; });
  const q0 = new THREE.Quaternion(), tw = { p: V3(), n: V3() }, toW = (p, n) => { tw.p.copy(p); bird.body.localToWorld(tw.p); tw.n.copy(n).applyQuaternion(bird.body.quaternion); return tw; };
  const fspots = []; FB.L.forEach(([p, s]) => { for (let i = 0; i < 3; i++) { const a = R() * 6.28, h = .4 + .6 * R(), r = Math.sqrt(1 - h * h); fspots.push([V3(p.x + Math.cos(a) * r * s * .8, p.y + h * s * .8, p.z + Math.sin(a) * r * s * .8), V3(Math.cos(a) * r, h, Math.sin(a) * r)]); } });
  const fW = (p, n) => { tw.p.copy(p); tw.p.y += -300; tw.n.copy(n); return tw; };
  const EX = { x: 6.35, z: 0 };
  /** the beak's meetings with the water in a shot: [time, slow] */
  const cyHits = (off) => { const o = []; for (let k = -2; k < 5; k++) o.push([off + 4 * k, 1]); return o; };
  const HITS = { hook: cyHits(F.HIT), last: cyHits(D + F.HIT), over: [[F.story.hits[0], .55]], upright: [], again: cyHits(A.again - .46), engine: cyHits(A.warmth - .35), notperp: cyHits(A.perpetual + .62) };
  const level = (s, t) => (s === 'notperp' ? mix(TUM.lev, TUM.lev - .62, sm(t, st(s), en(s))) : s === 'dry' ? 2.2 : TUM.lev);
  const parts = [bird.felt, bird.feltIn, bird.hem, bird.beak, bird.fz, bird.bz, bird.d1, bird.d2, bird.eyes];

  let cur = 'hook', curDof = null;
  function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = cur = shotAt(frameT), v = [...CAM[s](t)], l = { ...LIT0, ...(LIT[s] || {}) }, macro = s === 'macro';
    camera.position.set(...v[1]); if (COVER) { v[1] = [7.8, 9.6, 33]; v[2] = [4.7, 11.0, 0]; v[3] = 25; v[4] = 0; camera.position.set(...v[1]); } camera.up.set(Math.sin(v[4] || 0), Math.cos(v[4] || 0), 0); camera.lookAt(...v[2]); camera.fov = v[3]; camera.near = macro ? .5 : 1.5; camera.far = macro ? 120 : 220; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    // ---- the bird
    const p = poseOf(s, t), ex = s === 'explode' ? 1 : 0, lift = s === 'explode' || s === 'ruby' ? 0 : 0, T = tubeAt(s, t);
    if (s === 'ruby') { bird.root.position.x = -Math.sin(p.th) * G.yB; } else bird.root.position.x = 0;
    const b = bird.pose({ ...p, ...T, wave: s === 'push' ? .10 * sm(t, A.warmer, A.warmer + .4) : (s === 'drain' || s === 'rush' || s === 'mouth') ? .06 : .05 * cl(Math.abs(p.om || 0)), waveT: t * 9, dy: s === 'ruby' ? -(Math.cos(p.th) - 1) * G.yB : 0 }); bird.root.updateMatrixWorld(true);
    // the ruby shot turns the glass about its own bulb: the shaders need the moved pivot
    if (s === 'ruby') { const dx = bird.root.position.x; bird.TU.uPiv.value.x = dx; b.bulb.x += dx; b.head.x += dx; }
    const w3 = (x, y, z = 0) => bird.at(x, y, z);
    const lab = { bulb: b.bulb.clone(), head: b.head.clone(), mouth: w3(0, G.end), beak: w3(3.2, 5.8), com: null, piv: V3(0, G.py, 0), col: w3(0, b.L.top) };
    { const c = com(p.up); lab.com = w3(c.x, c.y); }
    if (typeOnly) { type.draw(t, s, { camera, lab, p }); return; }

    // ---- light
    room.WU.uT.value = t; room.SU.uDark.value = l.dark; room.WU.uSoft.value = l.soft; room.WU.uSun.value = l.wsun; room.WU.uWarm.value = l.warm; room.WU.uTone.value.set(...l.tone); room.sun.intensity = 4.3 * l.sun; room.fill.intensity = .75 * l.fill; ENV.uKeyC.value.set('#ffdcae').multiplyScalar(9 * l.sun);
    headLight.intensity = l.ch * (s === 'cool' ? sm(t, A.head1 - .1, A.cooler + .3) : 1); headLight.position.copy(b.head).add(V3(1.2, 2.4, 3.6)); bulbLight.intensity = l.wb * (s === 'cool' ? sm(t, A.cooler + .2, A.body + .2) : 1); bulbLight.position.copy(b.bulb).add(V3(-1.8, 1.0, 3.6));

    // ---- which set
    room.group.visible = bird.root.visible = !macro; FB.group.visible = macro; ENV.uShift.value = macro ? -300 : 0;
    const noStand = s === 'ruby', xk = s === 'explode' ? sm(t, A.sealed + .10, A.nobattery + .1) : 0, xg = s === 'explode' ? ease.in(lin(t, A.just - .10, A.just + 1.0)) : 0; bird.stand.visible = !macro && !noStand && xg < .999; bird.near.visible = !['climb', 'mouth'].includes(s); if (s === 'push' || (s === 'inside' && t < A.ownvapor)) bird.stand.visible = false; tum.group.visible = !macro && !['explode', 'ruby', 'felt', 'wetfelt', 'inside', 'condense', 'push', 'climb', 'beak'].includes(s);
    // the exploded view: everything that is not the glass body moves off it, hangs there, and leaves
    const H = bird.head, inHead = s !== 'ruby'; H.visible = inHead && xg < .999; bird.pin.visible = s !== 'ruby' && xg < .999; bird.tail.visible = bird.pin.visible;
    H.position.set(3.7 * xk + 14 * xg, -.4 * xk + 2 * xg, 1.0 * xk); H.rotation.y = -.25 * xk; bird.hat.position.set(-.18 - 7.6 * xk - 16 * xg, G.yH + 1.47 - .9 * xk + 3 * xg, 0); bird.tail.position.set(-1.68 - 2.3 * xk - 12 * xg, G.yB + .55 + 1.2 * xk, 0); bird.pin.position.set(-3.3 * xk - 10 * xg, .3 * xk, 1.5 * xk); bird.stand.position.set(3.2 * xk + 12 * xg, -.0 * xk, -2.4 * xk);
    // felt: wraps itself on in "felt", cut open for the looks inside
    const wrap = s === 'felt' ? 1 - E(lin(t, A.wrapped - .55, A.wrapped + .75)) : 0, cut = s === 'felt' ? wrap : s === 'inside' || s === 'condense' || s === 'climb' || s === 'mass' || s === 'over' || s === 'mouth' || s === 'rush' || s === 'drain' ? 1 : s === 'cool' ? 0 : 0;
    const dry = s === 'dry' ? sm(t, st('dry') + .05, en('dry') - .15) : 0, wetK = s === 'felt' ? sm(t, A.wrapped + .5, A.wrapped + 1.1) : 1 - dry; bird.d1.userData.k = wetK; bird.d2.userData.k = s === 'felt' ? wetK : 1 - dry; bird.d1.setK(wetK); bird.d2.setK(bird.d2.userData.k); bird.cut(cut);
    for (const m of [bird.fm, bird.bmF]) { m.userData.U.uWet.value = wetK; m.userData.U.uWetY.value = 99; }
    if (s === 'beak') { const y = mix(-.9, 1.0, sm(t, st('beak') - .1, A.gotwet + .45)); bird.fm.userData.U.uWetY.value = G.yH + y; bird.bmF.userData.U.uWetY.value = 99; bird.d1.setK(0); }
    const cool = s === 'cool' ? sm(t, A.head1 - .1, A.cooler + .45) * .85 : s === 'inside' || s === 'condense' ? .8 : ['climb', 'mass', 'push'].includes(s) ? .35 : 0; for (const m of [bird.fm, bird.bmF, bird.rim.material]) m.userData.U.uCool.value = cool; for (const f of [bird.fz, bird.bz]) f.userData.U.uCool.value = cool;
    // a little warmth and cold in the vapour itself
    const hz = ['cool', 'inside', 'condense', 'push', 'climb'].includes(s) ? 1 : 0; bird.bm.uniforms.uHaze.value.set(1.0, .46, .14, .055 * hz); bird.hm.uniforms.uHaze.value.set(.22, .52, .80, .075 * hz); bird.bm.uniforms.uGlow.value = 1; 

    // ---- water, ripples, drops
    const lev = level(s, t); tum.setLevel(lev); { const a = w3(...bird.beakAt(.15).slice(0, 2)), c = w3(...bird.beakAt(1).slice(0, 2)); tum.wm.uniforms.uB0.value.copy(a); tum.wm.uniforms.uB1.value.copy(s === 'dry' ? V3(0, 99, 0) : c); }
    const rip = [], ev = [], bx = Math.cos(DIP) * 3.2 + Math.sin(DIP) * 5.76; if (HITS[s]) for (const [h, k] of HITS[s]) { if (t > h - .05 && t < h + 3.4) { rip.push([bx, 0, (t - h + .06) * k ** .5, 1]); ev.push({ t: h, x: bx, y: lev + .05, z: 0, n: 9, v: 26 * Math.sqrt(k), s: .055, slow: k }); } const dr = h + 1.02; if (k === 1) for (let i = 0; i < 2; i++) { const td = dr + i * .11, x = 6.6 - .5 * i; if (t > td && t < td + 2.4) { ev.push({ t: td, x, y: lev + 1.5 + 1.2 * i, z: .15 * (i ? 1 : -1), n: 1, s: .085, fall: true, slow: 1 }); rip.push([x, .15 * (i ? 1 : -1), t - td - Math.sqrt((1.5 + 1.2 * i) / 490), .55]); } } }
    if (s === 'upright') for (let i = 0; i < 4; i++) { const td = A.swings + .02 + i * .10, x = 6.75 - i * .42, h = 1.0 + 1.1 * i; ev.push({ t: td, x, y: lev + h, z: .2 * Math.sin(i * 2), n: 1, s: .10, fall: true, slow: .8 }); rip.push([x, .2 * Math.sin(i * 2), t - td - Math.sqrt(h / 392), .6]); }
    tum.wm.uniforms.uRip.value.forEach((q, i) => { const r = rip[i]; r ? q.set(r[0], r[1], r[2], r[3]) : q.set(0, 0, -1, 0); }); DR.set(t, ev, lev, TUM.ri - .1, TUM.x); if (!tum.group.visible) DR.mesh.visible = false;

    // ---- ruby and clear light on the stone
    const SU = room.SU; SU.uBulb.value.set(b.bulb.x, b.bulb.y, b.bulb.z, G.Rb); SU.uBh.value = b.L.lv; SU.uNeck0.value.copy(w3(0, G.yB + 1.6)); SU.uNeck1.value.copy(w3(0, G.yH - 1.4)); SU.uTum.value.set(tum.group.visible ? TUM.x : 400, 0, TUM.z, TUM.r); SU.uTl.value = lev;

    // ---- vapour, dew, water leaving, warmth
    P1.begin(); P2.begin(); const ob = { inside: sm(t, A.space - .15, A.space + .5), condense: 1, push: 1, climb: 1 - .4 * sm(t, A.climbs, A.climbs_e), mass: .30 * (1 - sm(t, en('mass') - 1.2, en('mass') - .3)), over: 0, mouth: .85, rush: 1, drain: 1 }[s] || 0, oh = { inside: sm(t, A.ownvapor - .7, A.ownvapor), condense: 1, climb: .8, mass: .30 * (1 - sm(t, en('mass') - 1.2, en('mass') - .3)), rush: 1, drain: 1 }[s] || 0;
    if (ob + oh > 0) vap.draw(P1, t, b.bulb, b.head, ob, oh, sm(t, A.rushes + .6, A.evens + .6)); dew.set(t, b.head, s === 'mass' ? 0 : 1); if (!['condense', 'push', 'climb'].includes(s)) dew.mesh.visible = false;
    if (T.slugs) for (let k = 0; k < T.slugs.length; k++) { const [c, h] = T.slugs[k]; for (let i = 0; i < 9; i++) { const y = c + (hsh(i, k) - .5) * 1.7 * h; if (y < G.end || y > G.mouth) continue; const q = w3(Math.sin(t * 7 + i * 2) * .13, y, Math.cos(t * 6 + i * 3) * .13); P1.add(q.x, q.y, q.z, .10, 1.9, .95, .32, 1); } }
    if (s === 'mouth') { const o = sm(t, A.lifts + .1, A.lifts + .7); for (let i = 0; i < 26; i++) { const u = (t * .42 + hsh(i, 1)) % 1, a = 6.28 * hsh(i, 2), r = 1.05 * (1 - u) ** 1.4 + .05; const q = w3(Math.cos(a) * r * .7 + .5 * (1 - u) * (1 - u), G.end - .25 * (1 - u) * hsh(i, 4) + .30 * u * u, Math.sin(a) * r); if (q.y < b.bulb.y + b.L.lv + .06) q.y = b.bulb.y + b.L.lv + .06 + .2 * hsh(i, 7); P1.add(q.x, q.y, q.z, .10, 1.9, .95, .32, o * Math.min(1, u * 5) * Math.min(1, (1 - u) * 6)); } }
    const lo = { wetfelt: .55, cool: sm(t, st('cool'), st('cool') + .4), engine: .9 * sm(t, A.powered - .2, A.powered + .6), beak: .4, last: .25, hook: .25 }[s] || 0; if (lo > 0) { leaving(P2, t, spots, toW, { o: lo, size: s === 'wetfelt' ? .028 : s === 'cool' ? .085 : .10, rate: s === 'hook' || s === 'last' ? .5 : 1, life: 1.9, rise: s === 'wetfelt' ? .8 : 1.6 }); }
    if (macro) { const k = sm(t, st('macro'), en('macro') + .4); FB.U.uCool.value = .75 * sm(t, A.carries, A.carries + .95); FB.set(k); leaving(P2, t, fspots, fW, { o: 1, size: .19, life: 2.1, rise: 6.0, rate: .52, from: [2.4, 1.15, .40], col: [.75, 1.1, 1.35] }); }
    if (s === 'engine') { const o = sm(t, A.warmth - .6, A.warmth + .3); for (let i = 0; i < 70; i++) { const u = (t * .30 + hsh(i, 1)) % 1, a = 6.28 * hsh(i, 2), e = (hsh(i, 3) - .5) * 1.7, r = 1.8 + 6.5 * (1 - u) ** 1.3; P2.add(b.bulb.x + Math.cos(a + u * .8) * r * Math.cos(e), Math.max(.3, b.bulb.y + Math.sin(e) * r * .7), b.bulb.z + Math.sin(a + u * .8) * r * Math.cos(e), .15, 2.0, .92, .28, .8 * o * Math.min(1, u * 5) * Math.min(1, (1 - u) * 7)); } }
    P1.end(); P2.end();

    // ---- centre of mass
    const mo = s === 'mass' ? sm(t, A.center - .05, A.center + .35) : s === 'over' ? 1 - sm(t, st('over') + .1, st('over') + .5) : 0; MK.mesh.visible = MK.line.visible = mo > .003; if (mo > .003) { const k = 1.9 * (1 + .25 * (1 - sm(t, A.center - .05, A.center + .5))); MK.mesh.position.copy(lab.com); MK.mesh.quaternion.copy(camera.quaternion); MK.mesh.scale.setScalar(k); MK.U.uO.value = mo; MK.U.uP.value = sm(t, A.topheavy - .2, A.topheavy + .3); MK.line.position.set(0, G.py + .8, 0); MK.line.scale.set(.075, 17, 1); MK.V.uO.value = mo * .75 * (s === 'mass' ? 1 : 0); const c0 = com(.1); MG.mesh.position.copy(w3(c0.x, c0.y)); MG.mesh.quaternion.copy(camera.quaternion); MG.mesh.scale.setScalar(1.5); MG.U.uO.value = mo * .34 * (s === 'mass' ? 1 : 0); } MG.mesh.visible = MK.mesh.visible;
    // ---- the jar
    J.group.visible = s === 'humid'; if (s === 'humid') { J.group.position.y = 26 * (1 - ease.out(lin(t, st('humid') - .25, st('humid') + .75))); const f = sm(t, A.air2 + .25, A.humid + .5); J.A.uniforms.uFog.value = .75 * f; J.B.uniforms.uFog.value = .62 * f; J.B.uniforms.uFogT.value = J.A.uniforms.uFogT.value = t * .012; }

    curDof = { wetfelt: { focus: camera.position.distanceTo(V3(.9, 15.0, 1.15)), range: 3.6, max: 7 }, macro: { focus: 15.2, range: 11, max: 9 }, beak: null }[s] || null;
    if (Q.get('type') !== 'none') type.draw(t, s, { camera, lab, p }); }
  window.dbg = { F, poseOf, bird, camera, shotAt, st, en, story, room, liquid, com, MK };
  // blur samples by how fast the picture moves
  const blurSamples = (t) => { const n = +(Q.get('samples') || 0); if (n) return n; const s = shotAt(t), a = poseOf(s, Math.max(st(s), t - .008)), b = poseOf(s, Math.min(en(s) - 1e-4, t + .008)), w = Math.abs(b.th - a.th) / .016; if (s === 'macro' || s === 'wetfelt') return 4; return w > 7 ? 8 : w > 4 ? 6 : w > 1.6 ? 4 : s === 'explode' || s === 'over' || s === 'humid' ? 4 : 3; };
  return { scene, camera, update, blurSamples, post: { ss: +(Q.get('ss') || 1.25), msaa: 0, grain: .016, vignette: .17, bloom: .08, tone: 'neutral', samples: 3, jitter: true, shadowOnce: true, dofTaps: 40 }, look: (t) => ({ dof: curDof, bloom: LIT[cur]?.bloom ?? LIT0.bloom }) };
}

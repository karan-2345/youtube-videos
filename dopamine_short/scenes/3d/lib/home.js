// scenes/3d/lib/home.js -- her room: a plain wall with a clock, a table with coffee, and the head that opens on a real brain with a switch in it.
// Shots: hook + last (one take on the clock u), flies, down, stops, eye, ear, noorgan, smile. Units: cm; she sits at the origin and looks along +z.
import * as THREE from 'three';
import { makeEnv } from './env.js';
import { V3, mesh, cl, mix, sm, lin, decay, hsh } from './common.js';
import { person, act, blinks, sway, sunlight, hairLights } from './people.js';
import { skinMaterial } from './human.js';
import { tex } from './brain.js';
import { makeClock, makeSwitch, makeMug, makeSplash, coffeeMat, surf, windowGobo } from './props.js';
import { rbox } from './geo.js';

export const WALL = .56;                       // the wall stands across the camera's usual way of looking

/** her head cut open: the two fresh faces (tools/brain.py slices), in the space of the head */
async function openFaces(P) {
  const J = await (await fetch('/assets/brain/head.json')).json(), [sa, sn, fa, fn] = await Promise.all([tex('/assets/brain/sag.webp', true), tex('/assets/brain/sag_n.webp'), tex('/assets/brain/floor.webp', true), tex('/assets/brain/floor_n.webp')]), g = new THREE.Group();
  const face = (map, n, O, U, W, flip = 1) => { // a rectangle: O corner, U along the picture's right, W along its up; normal map in that frame
    const q = new THREE.BufferGeometry(), N = V3().crossVectors(U, W).normalize().multiplyScalar(flip), p = [O, O.clone().add(U), O.clone().add(U).add(W), O.clone().add(W)]; q.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap((v) => v.toArray()), 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute([N, N, N, N].flatMap((v) => v.toArray()), 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); q.setIndex(flip < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]);
    const m = new THREE.MeshPhysicalMaterial({ map, normalMap: n, normalScale: new THREE.Vector2(flip, 1), roughness: .46, clearcoat: .35, clearcoatRoughness: .30, side: THREE.DoubleSide, alphaTest: .5, envMapIntensity: .8 }); const o = mesh(q, m); g.add(o); return o; };
  const [z0, z1] = J.z, [y0, y1] = J.y; face(sa, sn, V3(J.x, y0, z0), V3(0, 0, z1 - z0), V3(0, y1 - y0, 0), -1); face(fa, fn, V3(J.x + J.w, J.cut, z0), V3(0, 0, z1 - z0), V3(-J.w, 0, 0), -1);
  g.userData = { J, face, sa, sn, fa, fn }; return g;
}

export async function buildHome(X) {
  const { renderer, C, D, A, st, en, spline, pal } = X, scene = new THREE.Scene(); scene.background = new THREE.Color('#3a3d40');
  scene.environment = makeEnv(renderer, { top: '#8f979d', mid: '#5f6468', low: '#33322f', boxes: [[[-.75, .45, .6], .5, '#fff6ea', 3.0], [[.9, .3, .1], .35, '#e8eef6', 1.4], [[.2, .6, -1], .3, '#ffffff', 1.6]] });
  const room = new THREE.Group(); room.rotation.y = WALL; scene.add(room); const wall = mesh(new THREE.PlaneGeometry(700, 420), surf('#8b8a86', { kind: 'plaster', rough: .95, bump: .35 }), false); wall.position.set(0, 110, -82); room.add(wall); const skirt = mesh(rbox(700, 12, 2, .5), surf('#a3a19b', { rough: .7 }), false); skirt.position.set(0, -52, -81); room.add(skirt);
  const clock = makeClock(15); clock.position.set(-15, 111, -81.6); room.add(clock);
  const key = sunlight('#fff3e2', 2.5, [-62, 128, 104], [0, 74, 6], 42), rim = sunlight('#e6eefb', 1.7, [40, 118, -78], [0, 78, 0], 40, 0), sun = sunlight('#ffe9c8', 1.5, [0, 0, 0], [0, 80, -60], 130, 2048, 700), gobo = windowGobo({ w: 52, h: 84 }); scene.add(key, key.target, rim, rim.target, sun, sun.target, gobo); sun.shadow.radius = 5; key.shadow.radius = 5;
  const setSun = (az, el, k, col = '#ffe9c8') => { const T = V3(-14, 86, -82).applyAxisAngle(V3(0, 1, 0), WALL), d = V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyAxisAngle(V3(0, 1, 0), WALL); sun.target.position.copy(T); sun.position.copy(T).addScaledVector(d, 420); gobo.position.copy(T).addScaledVector(d, 300); gobo.lookAt(sun.position); sun.intensity = k; sun.color.set(col); };
  // she, and the corner of her head that lifts away
  const p = await person(X, 'woman'), H = p.human; scene.add(p.group); const faces = await openFaces(p), Jh = faces.userData.J; H.head.add(faces); const cutV = (w) => new THREE.Vector4(Jh.x, Jh.cut, 0, w), dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  const depthCut = (U) => { const d = dm.clone(); d.onBeforeCompile = (s) => { s.uniforms.uOpen = U; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 aRest; varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vR = aRest;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vR; uniform vec4 uOpen;').replace('void main() {', 'void main() { if (uOpen.w != 0. && ((vR.x > uOpen.x && vR.y > uOpen.y) == (uOpen.w > 0.))) discard;'); }; return d; };
  H.skin.customDepthMaterial = depthCut(H.U.uOpen); const lid = new THREE.Group(); H.head.add(lid); const U2 = { value: cutV(-1) }; { const s = new THREE.Mesh(H.geo, skinMaterial(H.D.T, { ...H.U, uOpen: U2 })); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; s.material.side = THREE.DoubleSide; s.customDepthMaterial = depthCut(U2); lid.add(s);
    const hm = H.hair.mesh.material, m2 = new THREE.ShaderMaterial({ uniforms: { ...hm.uniforms, uOpen: U2 }, side: THREE.DoubleSide, vertexShader: hm.vertexShader, fragmentShader: hm.fragmentShader }), h = new THREE.Mesh(H.hair.mesh.geometry, m2); h.frustumCulled = false; lid.add(h);
    const F = faces.userData, [z0, z1] = Jh.z, [y0, y1] = Jh.y, a = F.face(F.sa, F.sn, V3(Jh.x + .01, y0, z0), V3(0, 0, z1 - z0), V3(0, y1 - y0, 0), 1), b = F.face(F.fa, F.fn, V3(Jh.x + Jh.w, Jh.cut + .01, z0), V3(0, 0, z1 - z0), V3(-Jh.w, 0, 0), 1); lid.add(a, b); }
  const sw = makeSwitch(pal.accent2, pal.accent); sw.position.set(.02, 87.45, 7.2); H.head.add(sw); const swL = new THREE.PointLight(pal.accent2, 0, 14, 1.6); swL.position.set(4.5, 87.6, 7.2); H.head.add(swL);
  // the table and what stands on it
  const TY = 25.5, table = mesh(rbox(150, 3.2, 66, .5), surf('#8f7c64', { kind: 'wood', rough: .62, k: 1 })); table.position.set(0, TY - 1.6, 51); scene.add(table);
  const mugs = Array.from({ length: 6 }, (_, i) => { const g = new THREE.Group(), m = makeMug(['#c9c4ba', '#b9b4aa', '#d3cfc6'][i % 3]); g.add(m); const c = mesh(new THREE.CircleGeometry(3.72, 48).rotateX(-Math.PI / 2), coffeeMat(), false); g.add(c); g.userData.c = c; g.rotation.y = [.7, 2.2, -.6, 3.6, 1.4, 5.1][i]; g.position.set(...[[0, TY, 39], [19, TY, 45], [-18, TY, 47], [27, TY, 33], [8, TY, 55], [-27, TY, 36]][i]); scene.add(g); return g; });
  const flown = makeMug('#c9c4ba'), spl = await makeSplash(), air = new THREE.Group(); { const t = new THREE.Group(); t.rotation.z = -Math.PI / 2; flown.position.y = -9.2; flown.rotation.y = 2.4; t.add(flown); air.add(t, spl); } scene.add(air);
  // sound that comes in to the ear
  const rings = Array.from({ length: 5 }, () => { const m = mesh(new THREE.TorusGeometry(1, .012, 10, 128).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }), false, false); scene.add(m); return m; });
  const dust = (() => { const n = 90, g = new THREE.InstancedMesh(new THREE.SphereGeometry(.05, 8, 6), new THREE.MeshBasicMaterial({ color: '#fff3e0', transparent: true, opacity: .55 }), n), M = new THREE.Matrix4(); g.set = (u) => { for (let i = 0; i < n; i++) { M.makeTranslation(-34 + 68 * hsh(i) + 1.5 * Math.sin(u * .4 + i), 34 + 66 * hsh(i, 1) + 1.2 * Math.sin(u * .3 + i * 2), -54 + 46 * hsh(i, 2)); g.setMatrixAt(i, M); } g.instanceMatrix.needsUpdate = true; }; scene.add(g); return g; })();

  // ---- the clock of the take that loops: u = t in the hook, t - D in the last shot
  const uOf = (s, t) => (s === 'last' ? t - D : t), UP = A.flick1 + .06, DOWN = A.down - .04, HC = [[-3.2, 9, 81, 86, 0, 79.5, 6, 27], [-2.2, 24, 86, 85, .2, 80.8, 6, 27], [-1.0, 45, 95, 77, .8, 82.2, 6.4, 26.5], [0, 56, 98.5, 66, 1.2, 83.2, 6.6, 26], [1.2, 54, 98, 52, 1.2, 84.8, 6.8, 25.4], [2.2, 36, 93.2, 25, .9, 86.9, 7.1, 25], [2.95, 29.5, 91.2, 17.5, .8, 87.3, 7.2, 25]];
  const flick = (t, T, a, b) => (t < T ? a : mix(b, a, Math.exp(-(t - T) * 38) * Math.cos((t - T) * 46)));                                        // it snaps over and settles
  const CAM = {
    hook: (t) => spline(uOf('hook', t), HC), last: (t) => spline(uOf('last', t), HC),
    down: (t) => { const u = lin(t, st('down'), en('down')); return C(27 - 3 * u, 92.5 - 1.6 * u, 21 - 1.5 * u, .8, 87.2, 7.2, 24 - 1.5 * u); },
    flies: (t) => { const u = lin(t, st('flies'), en('flies')); return C(84 - 5 * u, 92 - 2 * u, 150 - 6 * u, 1, 67, 6, 30); },
    stops: (t) => { const u = lin(t, st('stops'), en('stops')); return C(56 - 13 * u, 74 + 2 * u, 128 - 8 * u, 1.5, 69, 14, 29); },
    eye: (t) => { const u = lin(t, st('eye'), en('eye')); return C(6.0 - 1.2 * u, 81.9, 39 - 2.6 * u, 2.95, 81.35, 13.6, 14.5); },
    ear: (t) => { const u = lin(t, st('ear'), en('ear')); return C(56 - 3 * u, 82 - .6 * u, 21 - 5 * u, 7.0, 79.6, 6.6, 18.5); },
    noorgan: (t) => { const u = lin(t, st('noorgan'), en('noorgan')); return C(30 - 4 * u, 84, 92 - 3 * u, -1.2, 83.2, 2, 28); },
    smile: (t) => { const u = lin(t, st('smile'), en('smile')); return C(33 + 6 * u, 85 + 1.5 * u, 86 - 3 * u, -2.2, 81.4, 2, 29); },
  };
  const FLY = st('flies'), days = (t) => 1.9 * Math.max(0, t - FLY - .02);                                                                                   // how many days have gone by
  function up(s, t, c, ft = t) {
    const u = uOf(s, t), take = s === 'hook' || s === 'last', open = take || s === 'down'; let f, arms = 'mug', pose = {}, tw = 1;
    const lift = s === 'last' ? sm(u, -2.35, -.95) : 1; H.U.uOpen.value.copy(cutV(open ? 1 : 0)); faces.visible = sw.visible = open; lid.visible = s === 'last' && lift < .995; { const k = lift, e = k * k; lid.position.set(2 + 24 * e, .2 + 9 * k + 24 * e, 1 - 4 * e); if (k < .001) lid.position.set(0, 0, 0); lid.rotation.set(0, 0, -.55 * e); }
    const k = s === 'hook' ? flick(t, UP, 0, 1) : s === 'down' ? flick(t, DOWN, 1, 0) : 0, lit = s === 'last' ? 0 : s === 'hook' && t < UP ? .0 : 1; sw.set(k, lit); swL.color.set(k > .5 ? '#3f78d8' : '#d8303c'); swL.intensity = open ? lit * (k > .5 ? 26 : 22) : 0;
    clock.set(10.155 + u / 3600, take || s === 'smile' ? Math.floor(u + 40) + 1 - Math.exp(-((u + 40) % 1) * 26) * Math.cos(((u + 40) % 1) * 40) : 24 + t); setSun(-.62, .50, 1.35); key.intensity = 2.5; key.color.set('#fff3e2'); scene.environmentIntensity = .72; wall.material.color.set('#8b8a86');
    if (take) f = act(H, { calm: 1, smile: .22 * (1 - sm(u, -.4, .8)), wonder: .30 * sm(u, .3, 1.2) }, { ...sway(u, .8), yaw: .16 + .05 * sm(u, -3, 0), gx: .24 - .10 * sm(u, -2.6, -.4), gy: .05, blink: blinks(u, [-1.75, 1.02]), pupil: .34 });
    if (s === 'down') f = act(H, { calm: 1 }, { yaw: .21 });
    mugs.forEach((m, i) => { m.visible = !open && (i === 0 ? s !== 'stops' : s === 'flies' && days(ft) > .24 + i * .30); m.userData.c.position.y = 7.6; }); air.visible = s === 'stops'; dust.visible = s === 'stops';
    if (s === 'flies') { const d = days(t), a = (d % 1), day = .5 - .5 * Math.cos(a * 6.2832 + 3.1416 * .75); setSun(-1.15 + 2.3 * a, .34 + .42 * Math.sin(a * 3.1416), 3.4 * Math.sin(Math.PI * a) ** .7, a < .2 || a > .8 ? '#ffc48e' : '#fff0d6'); key.intensity = 1.35 + 1.25 * day; key.color.set('#ffe9d2').lerp(new THREE.Color('#fff6ec'), day); scene.environmentIntensity = .50 + .26 * day; clock.set(10.15 + d * 24 * .42, 0, 1); mugs.forEach((m, i) => { const b = i === 0 ? 0 : .24 + i * .30, q = cl((d - b) / .30); m.userData.c.position.y = mix(8.0, 1.2, q); m.userData.c.scale.setScalar(q > .9 ? .94 : 1); });
      f = act(H, { calm: 1, smile: .75 }, { yaw: .20 + .10 * Math.sin(d * 9), pitch: .04 + .03 * Math.sin(d * 13), roll: .03 * Math.sin(d * 7), gx: .1 * Math.sin(d * 11), gy: -.08, blink: blinks(t, [FLY + .33, FLY + .84]) }); pose = { spine: [.05 + .012 * Math.sin(d * 8), .02 * Math.sin(d * 6), .012 * Math.sin(d * 10)] }; }
    if (s === 'stops') { const v = t - st('stops'), e = .55 * (1 - Math.exp(-v * 5)) + v * .10; air.position.set(20.5 - .5 * e, 58.0 - .7 * e, 42); air.rotation.set(.25 + .04 * e, 3.52 + .03 * e, .26 + .05 * e, 'YXZ'); air.scale.setScalar(1.0); spl.set(e * .7); spl.scale.set(1 + .035 * e, 1 + .01 * e, 1 + .02 * e); dust.set(v * .3); clock.set(10.155, 24.4 + .10 * v); arms = 'catch';
      f = act(H, { awe: 1, strain: .12 }, { yaw: .10, pitch: .10 + .004 * v, gx: .06, gy: -.34, pupil: .42 }); pose = { spine: [.10, .02, 0] }; setSun(-.62, .50, 1.6); }
    if (s === 'eye') { const l = sm(t, A.light - .16, A.light + .10); f = act(H, { calm: 1 }, { yaw: .02, gx: .05, gy: .005, w: { eyeWideLeft: -.12 }, pupil: mix(.60, .27, sm(t, A.light - .06, A.light + .34)) + .008 * Math.sin(t * 7), blink: 0 }); key.intensity = mix(.55, 3.0, l); rim.intensity = 1.2; }
    if (s === 'ear') f = act(H, { calm: 1, smile: .2 }, { yaw: .05, gx: .25, ...{} }); rings.forEach((r, i) => { r.visible = s === 'ear'; if (!r.visible) return; const q = ((t - st('ear')) * .95 + i / 5) % 1; r.position.set(9.4 + 13 * (1 - q) ** 1.3, 79.4, 6.0 + 1.5 * (1 - q)); r.scale.setScalar(.35 + 4.6 * (1 - q)); r.material.opacity = .55 * Math.min(1, q * 5, (1 - q) * 6); });
    if (s === 'noorgan') { const l = sm(t, A.organ - .25, A.organ + .1); f = act(H, { calm: 1 - l * .6, doubt: .95 * l }, { ...sway(t), yaw: .16 - .20 * l, roll: .07 * l, pitch: -.02, gx: .22 - .50 * sm(t, A.organ - .3, A.organ - .16), gy: .10 * l, blink: blinks(t, [A.organ - .30]) }); }
    if (s === 'smile') { const l = sm(t, st('smile') + .15, st('smile') + .9), b = sm(t, A.blame - .1, A.blame + .35); f = act(H, { calm: 1 - .3 * l, smile: .30 + .38 * l + .10 * b }, { ...sway(t), yaw: .24 - .06 * b, roll: .05 * b, pitch: .02, gx: .13, gy: .02, blink: blinks(t, [st('smile') + .55, A.blame + .2]) }); }
    const br = .35 * Math.sin(t * 1.5), M = arms === 'mug' ? { armL: { to: V3(9.6, TY + 4.4, 29.0), pole: V3(1, -.6, -.35), fingers: V3(-.22, .10, .97), palm: V3(-.96, -.05, -.24), shape: 'cup', k: .8 }, armR: { to: V3(-9.6, TY + 4.4, 29.0), pole: V3(-1, -.6, -.35), fingers: V3(.22, .10, .97), palm: V3(.96, -.05, -.24), shape: 'cup', k: .8 } }
      : { armL: { to: V3(20, 49, 31), pole: V3(1, -.8, -.2), fingers: V3(-.30, .45, .84), palm: V3(-.75, -.55, -.10), shape: 'open', k: .25, spread: .5 }, armR: { to: V3(-18, 47, 30), pole: V3(-1, -.8, -.2), fingers: V3(.10, .70, .70), palm: V3(.75, -.55, -.10), shape: 'open', k: .3, spread: .5 } };
    p.pose({ spine: [.02 + .004 * br, 0, 0], ...M, ...pose, puff: .04 + .04 * br, face: f, t }); hairLights(scene, new THREE.Color(.20, .20, .21).multiplyScalar(scene.environmentIntensity / .72));
  }
  const foc = (c, x, y, z) => c.pos.distanceTo(V3(x, y, z));
  return { scene, p, sw, clock, cam: (s, t) => CAM[s](t), up,
    look: (s, t, c) => ({ exposure: 1.18, bloom: s === 'flies' ? .04 : .06, dof: s === 'eye' ? { focus: foc(c, 2.9, 81.4, 14.4), range: 1.2, max: 5 } : s === 'smile' ? { focus: mix(foc(c, 0, 80, 14), foc(c, -56, 111, -62), sm(t, A.blame + .10, A.clock + .05)), range: 9, max: 6 } : s === 'flies' || s === 'stops' ? { focus: foc(c, 2, 66, 26), range: 34, max: 3 } : s === 'down' ? { focus: foc(c, 2, 87.4, 7.2), range: 3.4, max: 5 } : s === 'ear' ? { focus: foc(c, 7.6, 79.5, 6), range: 4, max: 5 } : { focus: foc(c, 1.5, 83, 11), range: 9, max: 5 } }),
    blur: (s, t) => (s === 'flies' ? 4 : s === 'hook' && Math.abs(t - UP) < .12 ? 5 : s === 'down' && Math.abs(t - DOWN) < .12 ? 5 : 2) };
}

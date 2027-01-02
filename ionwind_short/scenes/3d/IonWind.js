// scenes/3d/IonWind.js -- how an aeroplane flies on ionic wind (MIT, 2018), told as four problems: nothing may spin, air has no charge, ions are few, every gram counts.
// Sets: the sports hall with the aeroplane in flight, the plain house studio (engines, a cart on rails, the aeroplane opened up), the space between wire and strip, and the gas itself.
// In every side view the aeroplane flies to the left and the air goes to the right. Crimson is positive, blue is negative, white is moving air or electricity; nothing else has a colour.
import * as THREE from 'three';
import { ease } from '/scenes/web/runtime.js';
import { V3, cl, mix, lin, sm, fadeWin, hsh, mesh } from './lib/common.js';
import { buildEnv, grainTex, buildStudio, softShadows } from './lib/studio.js';
import { calm, buildMats } from './lib/materials.js';
import { buildSetMats } from './lib/parts.js';
import { buildPlane, POD, ROWS, STAGE, GAP, CHORD, SPAN } from './lib/plane.js';
import { buildHall, hallEnv } from './lib/hall.js';
import { buildType } from './lib/type.js';

const Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25), PI = Math.PI;

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }, shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };

  // ================================================================== light and room
  softShadows(); const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, .05, 200); scene.background = new THREE.Color(data.palette.bg);
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; await document.fonts.load('700 98px "Gelasio"');
  const G = grainTex(), S = buildSetMats(G), m = buildMats(G), room = buildStudio(G, 0), envStudio = buildEnv(renderer); scene.add(room.group);
  const key = new THREE.DirectionalLight('#fff6ec', 1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; const rim = new THREE.DirectionalLight('#e6ecf6', 0), fill = new THREE.DirectionalLight('#dfe6ee', 0); scene.add(key, key.target, rim, rim.target, fill, fill.target);

  // ================================================================== sets, each built when a shot first needs it
  const ctx = { G, S, m, renderer, scene, data }, P = buildPlane(ctx); calm(P.group); scene.add(P.group); let envHall = null;
  const BUILD = { hall: (c) => { const H = buildHall(c); scene.add(H.group); envHall = hallEnv(renderer, H); return H; } };
  const made = {}, need = (k) => { if (made[k]) return made[k]; const r = BUILD[k](ctx); made[k] = r; r.group.visible = false; calm(r.group); scene.add(r.group); return r; };
  const SETOF = { hook: 'hall', last: 'hall', lift: 'hall', launch: 'hall', level: 'hall', ten: 'hall', fly2: 'hall' };
  // ---------------------------------------------------------------- lights: where the key stands from `at`, how wide its shadow is, and the strength of everything
  const LIT = { hall: { k: 1.9, p: [-1.4, 7, 2.2], e: 1.5, r: .8, rp: [6, 4, -5], f: .25, fp: [-5, 2, 6], w: 3.4, sr: 26 }, stage: { k: 1.9, p: [-3, 6, 5], e: .80, r: 1.1, rp: [4, 3, -4], f: .2, fp: [4, 1, 6], w: 3, sr: 30 } };
  const light = (L, at, w = L.w, k = 1) => { key.intensity = L.k * k; key.position.set(at[0] + L.p[0], at[1] + L.p[1], at[2] + L.p[2]); key.target.position.set(...at); const d = Math.sqrt(L.p[0] ** 2 + L.p[1] ** 2 + L.p[2] ** 2), c = key.shadow.camera; if (c.right !== w || c.far !== d + w * 2 + 3) { Object.assign(c, { left: -w, right: w, top: w, bottom: -w, near: Math.max(.05, d - w * 2), far: d + w * 2 + 3 }); c.updateProjectionMatrix(); } key.shadow.normalBias = w * 2 / 2048 * 1.6; key.shadow.radius = L.sr; scene.environmentIntensity = L.e; for (const [l, i, q] of [[rim, L.r, L.rp], [fill, L.f, L.fp]]) { l.intensity = i; l.position.set(at[0] + q[0], at[1] + q[1], at[2] + q[2]); l.target.position.set(...at); } room.U.uDim.value = L.dim ?? 1; room.F.uFloor.value = L.floor ?? 1; };

  // ================================================================== cameras. C: target, distance, azimuth, elevation, lens, roll;  K: the eye and the point it looks at
  const C = (t, p, d, az, el, f = 30, ro = 0) => { const ce = Math.cos(el); return { t, c: 1, v: [p[0], p[1], p[2], Math.log(d), az, el, f, ro] }; }, K = (t, e, p, f = 40, ro = 0) => ({ t, c: 0, v: [...e, ...p, f, ro] });
  const track = (t, L) => { const E = { c: L[0].c }; if (t <= L[0].t) return { ...E, v: L[0].v }; for (let i = 0; i + 1 < L.length; i++) if (t <= L[i + 1].t) { const a = L[i], b = L[i + 1], h = b.t - a.t, u = (t - a.t) / h, p = L[i - 1], n = L[i + 2], u2 = u * u, u3 = u2 * u; return { ...E, v: a.v.map((A0, j) => { const B0 = b.v[j], m0 = p ? (B0 - p.v[j]) / (b.t - p.t) * h : (L.soft ? 0 : B0 - A0), m1 = n ? (n.v[j] - A0) / (n.t - a.t) * h : (L.soft ? 0 : B0 - A0); return (2 * u3 - 3 * u2 + 1) * A0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * B0 + (u3 - u2) * m1; }) }; } return { ...E, v: L[L.length - 1].v }; };
  const soft = (L) => { L.soft = true; return L; };
  /** where the eye is, what it looks at, lens, roll */
  const eye = (c) => { const v = c.v; if (!c.c) return { e: v.slice(0, 3), p: v.slice(3, 6), f: v[6], ro: v[7], d: Math.sqrt((v[0] - v[3]) ** 2 + (v[1] - v[4]) ** 2 + (v[2] - v[5]) ** 2) }; const d = Math.exp(v[3]), ce = Math.cos(v[5]); return { e: [v[0] + d * ce * Math.sin(v[4]), v[1] + d * Math.sin(v[5]), v[2] + d * ce * Math.cos(v[4])], p: v.slice(0, 3), f: v[6], ro: v[7], d }; };

  // ---------------------------------------------------------------- the flight: 4.8 m/s along the hall, with the small swaying of a light aeroplane in still air. u: seconds of the one take that the last shot and the hook share
  const VEL = 4.8, FY = 1.66, flyAt = (u) => ({ x: 9 - VEL * u, y: FY + .022 * Math.sin(u * 1.9), z: .03 * Math.sin(u * 1.1 + 1), rx: .020 * Math.sin(u * 1.45 + .4), ry: .012 * Math.sin(u * 1.1), rz: -.030 + .010 * Math.sin(u * 2.1) });      /* rz < 0: nose slightly up, it flies to -x */
  const HOOK = [K(-1.7, [-6.4, 1.25, 4.6], [.3, -.05, 0], 42, -.06), K(-.1, [-3.75, .98, 2.75], [.18, -.16, .04], 50, -.60), K(.80, [-2.75, .42, 1.75], [-.10, -.26, .03], 50, -.50), K(1.60, [-1.66, -.42, .42], [-.50, -.44, .03], 46, -.16), K(2.15, [-1.20, -.44, .34], [-.25, -.38, .30], 46, .02), K(2.85, [-.56, -.312, .60], [.10, -.30, 1.15], 50, .0), K(3.50, [-.02, -.300, .62], [.14, -.300, 1.6], 52, .0), K(4.10, [.46, -.285, .66], [.05, -.285, .95], 50, .0), K(4.70, [1.75, .05, .98], [-.15, -.22, .15], 48, .05), K(5.6, [5.4, .95, 1.75], [-.5, -.05, 0], 46, .16)];
  const inAir = (c, F) => ({ c: c.c, v: c.v.map((x, j) => (c.c ? (j === 0 ? x + F.x : j === 1 ? x + F.y : j === 2 ? x + F.z : x) : j === 0 || j === 3 ? x + F.x : j === 1 || j === 4 ? x + F.y : j === 2 || j === 5 ? x + F.z : x)) });
  const uOf = (s, t) => (s === 'last' ? t - D : t);
  function cam(s, t) { const a = st(s), b = en(s); if (Q.get('cam')) { const q = Q.get('cam').split(',').map(Number); return { c: 1, v: [q[0], q[1], q[2], Math.log(q[3]), q[4], q[5], q[6] || 30, q[7] || 0] }; } switch (s) {
    case 'hook': case 'last': { const u = uOf(s, t); return inAir(track(u, HOOK), flyAt(u)); }
    default: return { c: 1, v: [0, 1, 0, Math.log(5), .3, .1, 30, 0] }; } }
  let cur = '', curD = 1; const place = (c, q) => { const E = eye(q); c.position.set(...E.e); c.up.set(0, 1, 0); c.fov = E.f; c.near = Math.max(.008, E.d * .02); c.far = SETOF[cur] === 'hall' ? 90 : 130; c.lookAt(...E.p); if (E.ro) c.rotateZ(E.ro); c.updateProjectionMatrix(); c.updateMatrixWorld(true); curD = E.d; };

  // ================================================================== every frame
  const fog = new THREE.Fog('#565c60', 14, 95);
  const fly = (F) => { P.group.position.set(F.x, F.y, F.z); P.group.rotation.set(F.rx, F.ry, F.rz); };
  async function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = shotAt(frameT), set = SETOF[s] || 'stage'; cur = s; place(camera, cam(s, t)); if (typeOnly) { type.draw(t, s); return; }
    if (set !== 'stage') need(set); for (const k of Object.keys(made)) made[k].group.visible = k === set; room.group.visible = set === 'stage'; P.reset(); P.group.visible = true; scene.fog = set === 'hall' ? fog : null; scene.environment = set === 'hall' ? envHall : envStudio;
    if (set === 'hall') { const F = flyAt(uOf(s, t)); fly(F); light(LIT.hall, [F.x, F.y - .3, F.z]); }
    else { P.group.position.y = 1.2; light(LIT.stage, [0, 1, 0]); }
    if (Q.get('type') !== 'none') type.draw(t, s); scene.updateMatrixWorld(true);
  }

  // ================================================================== type and lens
  const vv = V3(), scr = (x, y, z, c = camera) => { vv.set(x, y, z).project(c); return [(vv.x + 1) * 540, (1 - vv.y) * 960]; };
  const type = buildType({ ov, data, A, st, en, D, scr });
  const DOF = { hook: (t, d) => [Math.max(.18, d * .8), 7], last: (t, d) => [Math.max(.18, d * .8), 7] };
  function look(t) { const s = cur, d = curD, q0 = DOF[s], q = typeof q0 === 'function' ? q0(t, d) : q0; return { dof: !q || q[1] < .05 || Q.get('dof') === '0' ? undefined : { focus: q[2] ?? d, range: q[0], max: q[1] * SS }, bloom: .05, bloomThreshold: 1.05, vignette: .24, exposure: SETOF[s] === 'hall' ? 1.15 : 1.3 }; }
  const pxMove = (t) => { const s = shotAt(t), h = 1 / 240, a = eye(cam(s, Math.max(st(s), t - h))), b = eye(cam(s, Math.min(en(s) - 1e-3, t + h))); const k = 1920 / (2 * Math.tan(a.f * PI / 360) * (a.d + b.d) / 2), dir = (E) => V3(E.p[0] - E.e[0], E.p[1] - E.e[1], E.p[2] - E.e[2]).normalize(); return dir(a).angleTo(dir(b)) * 1920 / (a.f * PI / 180) * .6 + Math.sqrt((a.e[0] - b.e[0]) ** 2 + (a.e[1] - b.e[1]) ** 2 + (a.e[2] - b.e[2]) ** 2) * k * .5; };
  const blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : Math.min(7, Math.max(2, Math.ceil(pxMove(t) / 3.2))));
  window.dbg = { P, made, LIT, key, rim, fill, scene, camera, room, cam, eye, pxMove, blurSamples, scr };
  return { scene, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .018, vignette: .24, bloom: .05, tone: 'neutral', samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true, dofTaps: 40, bg: 0x0c0e10, exposure: 1.3 } };
}

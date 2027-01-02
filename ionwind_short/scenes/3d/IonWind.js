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
import { buildRig, buildJet, AX } from './lib/rig.js';
import { buildPair } from './lib/pair.js';
import { buildGas } from './lib/gas.js';
import { buildPlates, buildCan, buildSeat } from './lib/bits.js';
import { buildConv, CV } from './lib/conv.js';
import { buildPlaneAir, buildArrows, buildLaunch, buildTrails } from './lib/extras.js';
import { buildType } from './lib/type.js';

const Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25), PI = Math.PI;

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }, shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };

  // ================================================================== light and room
  softShadows(); const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1080 / 1920, .05, 200); const BG = new THREE.Color(data.palette.bg); scene.background = BG;
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; await document.fonts.load('700 98px "Gelasio"');
  const G = grainTex(), S = buildSetMats(G), m = buildMats(G), room = buildStudio(G, 0), envStudio = buildEnv(renderer); scene.add(room.group);
  const key = new THREE.DirectionalLight('#fff6ec', 1); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; const rim = new THREE.DirectionalLight('#e6ecf6', 0), fill = new THREE.DirectionalLight('#dfe6ee', 0); scene.add(key, key.target, rim, rim.target, fill, fill.target);

  // ================================================================== sets, each built when a shot first needs it
  const ctx = { G, S, m, renderer, scene, data }, P = buildPlane(ctx), air = buildPlaneAir(), arrows = buildArrows(); let conv = null; calm(P.group); P.group.add(air.group, arrows.group); scene.add(P.group); let envHall = null;
  const thread = (r = .0011) => { const q = mesh(new THREE.CylinderGeometry(r, r, 1, 8).translate(0, .5, 0), S.paint('#c9c6bd', { roughness: .9 })); scene.add(q); q.visible = false; q.span = (a, b) => { const d = V3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); q.position.set(...a); q.scale.set(1, L, 1); q.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); q.visible = true; }; return q; }, TH = [0, 1, 2].map(() => thread());
  const BUILD = { plates: buildPlates, can: (c) => { const q = buildCan(c), b = new THREE.Group(); b.add(mesh(new THREE.CylinderGeometry(.10, .10, .80, 72).translate(0, .40, 0), S.paint('#4a5157', { roughness: .74 }, { k: 1.6 }))); b.position.set(CAN[0] - .0418, 0, 0); const post = mesh(new THREE.BoxGeometry(.024, 1.3, .024).translate(CAN[0], .59, -.045), m.graph ?? S.graph); q.group.add(b, post, mesh(new THREE.BoxGeometry(.024, .018, .05).translate(CAN[0], CAN[1] - .058, -.030), S.graph), mesh(new THREE.BoxGeometry(.24, .02, .24).translate(CAN[0], .01, -.045), S.graph)); return q; }, seat: buildSeat, launch: (c) => { const q = buildLaunch(c); q.group.position.x = LX; return q; }, trails: () => buildTrails(), pair: buildPair, gas: buildGas, rig: buildRig, jet: buildJet, hall: (c) => { const H = buildHall(c); scene.add(H.group); envHall = hallEnv(renderer, H); return H; } };
  conv = buildConv(ctx); calm(conv.group); P.group.add(conv.group); const made = {}, need = async (k) => { if (made[k]) return made[k]; const r = await BUILD[k](ctx); made[k] = r; r.group.visible = false; calm(r.group); scene.add(r.group); return r; };
  const SETOF = { hook: 'hall', last: 'hall', lift: 'hall', launch: 'hall', level: 'hall', ten: 'hall', fly2: 'hall', pull: 'plates', soda: 'can', seat: 'seat', weight: 'bench', lift: 'bench', rows: 'bench', pod: 'bench', volts: 'bench', prop: 'rig', cart: 'rig', still: 'rig', cart2: 'rig', jet: 'jet', wire: 'pair', field: 'pair', across: 'pair', neutral: 'gas', slam: 'gas', ions: 'gas', few: 'gas', bump: 'gas', flow: 'gas' };
  // ---------------------------------------------------------------- lights: where the key stands from `at`, how wide its shadow is, and the strength of everything
  const LIT = { plates: { k: 1.6, p: [-3, 8, 7], e: .85, r: 1.2, rp: [5, 4, -6], f: .25, fp: [5, 1, 6], w: 5.5, sr: 28 }, bench: { k: 1.55, p: [-2, 5, 4], e: .9, r: 1.3, rp: [3, 3, -4], f: .25, fp: [4, 1, 5], w: 2.9, sr: 26 }, nose: { k: 1.5, p: [-.6, 1.4, 1.5], e: .9, r: 1.1, rp: [.8, .8, -1], f: .3, fp: [1, .2, 1], w: .62, sr: 22 }, can: { k: 1.6, p: [-1.2, 3, 2.6], e: .9, r: 1.2, rp: [2, 2, -3], f: .3, fp: [2, .6, 3], w: 1.5, sr: 24 }, hall: { k: 1.9, p: [-1.4, 7, 2.2], e: 1.3, r: 1.9, rp: [-2.5, 4.7, -10], rc: '#ffe6c6', f: .25, fp: [-5, 2, 6], w: 3.4, sr: 26 }, rig: { k: 2.2, p: [-4, 8, 6], e: .85, r: 1.3, rp: [5, 4, -6], f: .25, fp: [5, 1, 6], w: 6, sr: 30 }, pair: { k: 1.35, p: [-20, 24, 30], e: .85, r: 1.4, rp: [22, 14, -26], f: .3, fp: [20, 4, 26], w: 24, sr: 24 }, gas: { k: 1, p: [-20, 30, 24], e: .8, r: 0, rp: [5, 4, -6], f: 0, fp: [5, 1, 6], w: 20, sr: 20 }, jet: { k: 2.0, p: [-3, 7, 6], e: .9, r: 1.2, rp: [5, 4, -6], f: .25, fp: [5, 1, 6], w: 5.5, sr: 26 }, stage: { k: 1.9, p: [-3, 6, 5], e: .80, r: 1.1, rp: [4, 3, -4], f: .2, fp: [4, 1, 6], w: 3, sr: 30 } };
  const RIM0 = rim.color.clone(); const light = (L, at, w = L.w, k = 1) => { key.intensity = L.k * k; key.position.set(at[0] + L.p[0], at[1] + L.p[1], at[2] + L.p[2]); key.target.position.set(...at); const d = Math.sqrt(L.p[0] ** 2 + L.p[1] ** 2 + L.p[2] ** 2), c = key.shadow.camera; if (c.right !== w || c.far !== d + w * 2 + 3) { Object.assign(c, { left: -w, right: w, top: w, bottom: -w, near: Math.max(.05, d - w * 2), far: d + w * 2 + 3 }); c.updateProjectionMatrix(); } key.shadow.normalBias = w * 2 / 2048 * 1.6; key.shadow.radius = L.sr; scene.environmentIntensity = L.e; for (const [l, i, q] of [[rim, L.r, L.rp], [fill, L.f, L.fp]]) { l.intensity = i; l.position.set(at[0] + q[0], at[1] + q[1], at[2] + q[2]); l.target.position.set(...at); } rim.color.set(L.rc ?? RIM0); room.U.uDim.value = L.dim ?? 1; room.F.uFloor.value = L.floor ?? 1; };

  // ================================================================== cameras. C: target, distance, azimuth, elevation, lens, roll;  K: the eye and the point it looks at
  const C = (t, p, d, az, el, f = 30, ro = 0) => { const ce = Math.cos(el); return { t, c: 1, v: [p[0], p[1], p[2], Math.log(d), az, el, f, ro] }; }, K = (t, e, p, f = 40, ro = 0) => ({ t, c: 0, v: [...e, ...p, f, ro] });
  const track = (t, L) => { const E = { c: L[0].c }; if (t <= L[0].t) return { ...E, v: L[0].v }; for (let i = 0; i + 1 < L.length; i++) if (t <= L[i + 1].t) { const a = L[i], b = L[i + 1], h = b.t - a.t, u = (t - a.t) / h, p = L[i - 1], n = L[i + 2], u2 = u * u, u3 = u2 * u; return { ...E, v: a.v.map((A0, j) => { const B0 = b.v[j], m0 = p ? (B0 - p.v[j]) / (b.t - p.t) * h : (L.soft ? 0 : B0 - A0), m1 = n ? (n.v[j] - A0) / (n.t - a.t) * h : (L.soft ? 0 : B0 - A0); return (2 * u3 - 3 * u2 + 1) * A0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * B0 + (u3 - u2) * m1; }) }; } return { ...E, v: L[L.length - 1].v }; };
  const soft = (L) => { L.soft = true; return L; };
  /** where the eye is, what it looks at, lens, roll */
  const eye = (c) => { const v = c.v; if (!c.c) return { e: v.slice(0, 3), p: v.slice(3, 6), f: v[6], ro: v[7], d: Math.sqrt((v[0] - v[3]) ** 2 + (v[1] - v[4]) ** 2 + (v[2] - v[5]) ** 2) }; const d = Math.exp(v[3]), ce = Math.cos(v[5]); return { e: [v[0] + d * ce * Math.sin(v[4]), v[1] + d * Math.sin(v[5]), v[2] + d * ce * Math.cos(v[4])], p: v.slice(0, 3), f: v[6], ro: v[7], d }; };

  // ---------------------------------------------------------------- the flight: 4.8 m/s along the hall, with the small swaying of a light aeroplane in still air. u: seconds of the one take that the last shot and the hook share
  const VEL = 4.8, FY = 1.66, flyAt = (u) => ({ x: 9 - VEL * u, y: FY + .022 * Math.sin(u * 1.9), z: .03 * Math.sin(u * 1.1 + 1), rx: .020 * Math.sin(u * 1.45 + .4), ry: .012 * Math.sin(u * 1.1), rz: -.030 + .010 * Math.sin(u * 2.1) });      /* rz < 0: nose slightly up, it flies to -x */
  const CAN = [-1.62, 1.262, 0], LX = 33, FLY = { lift: 1, rows: 1 }, BY = 1.75;
  const HOOK = [K(-1.7, [-7.4, 1.3, 6.3], [.2, -.45, .2], 46, -.04), K(-.1, [-3.7, -.42, 3.9], [.05, -.34, .28], 57, -.42), K(.80, [-2.9, -.30, 2.5], [-.12, -.46, .05], 53, -.44), K(1.60, [-1.66, -.42, .42], [-.50, -.50, .03], 46, -.16), K(2.15, [-1.20, -.44, .34], [-.25, -.38, .30], 46, .02), K(2.85, [-.56, -.312, .60], [.10, -.30, 1.15], 50, .0), K(3.50, [-.02, -.300, .62], [.14, -.300, 1.6], 52, .0), K(4.10, [.46, -.285, .66], [.05, -.285, .95], 50, .0), K(4.70, [1.75, .05, .98], [-.15, -.22, .15], 48, .05), K(5.6, [5.4, .95, 1.75], [-.5, -.05, 0], 46, .16)];
  const inAir = (c, F) => ({ c: c.c, v: c.v.map((x, j) => (c.c ? (j === 0 ? x + F.x : j === 1 ? x + F.y : j === 2 ? x + F.z : x) : j === 0 || j === 3 ? x + F.x : j === 1 || j === 4 ? x + F.y : j === 2 || j === 5 ? x + F.z : x)) });
  /* how it left the launcher, and the last stretch of a flight at its real speed */ const LT = st('launch') + .12, launchX = (t) => { const u = Math.max(0, t - LT); return 4.4 - (u < .42 ? 5.2 / .84 * u * u : 5.2 * (u - .21)); }, levelAt = (t) => { const u = t - st('level'); return { x: -12 - VEL * u, y: FY - .05 + .03 * Math.sin(u * 1.7), z: .04 * Math.sin(u), rx: .025 * Math.sin(u * 1.3 + 2), ry: .01 * Math.sin(u), rz: -.03 + .012 * Math.sin(u * 2) }; };
  const uOf = (s, t) => (s === 'last' ? t - D : t);
  function cam(s, t) { const a = st(s), b = en(s); if (Q.get('cam')) { const q = Q.get('cam').split(',').map(Number); return { c: 1, v: [q[0], q[1], q[2], Math.log(q[3]), q[4], q[5], q[6] || 30, q[7] || 0] }; } switch (s) {
    case 'hook': case 'last': { const u = uOf(s, t); return inAir(track(u, HOOK), flyAt(u)); }
    case 'pull': return track(t, soft([C(a, [.15, 2.55, 0], 17.5, -.50, .10, 36), C(A.pulls1, [.15, 2.6, 0], 15.5, -.30, .07, 36), C(b, [.95, 2.75, 0], 8.6, -.02, .03, 36)]));
    case 'fly2': { const F = flyAt(4 + t - a); return inAir(track(t, soft([C(a, [.0, -.24, 0], 4.6, -.62, .05, 40, -.05), C(b, [.1, -.24, 0], 4.0, -.24, .11, 40, -.02)])), F); }
    case 'soda': return track(t, soft([C(a, [-1.0, 1.02, 0], 3.5, -.84, .10, 38), C(A.can - .05, [-1.52, .93, 0], 1.30, -.74, .10, 34), C(b, [-1.56, .925, 0], 1.08, -.66, .10, 34)]));
    case 'weight': return track(t, soft([C(a, [.05, BY - .42, .0], 4.9, -.52, .50, 38, -.38), C(b, [.06, BY - .36, .05], 4.1, -.38, .60, 38, -.33)]));
    case 'lift': return track(t, soft([C(a, [0, BY - .22, .15], 4.9, -.80, .36, 38, -.30), C(b, [.03, BY - .24, .50], 4.2, -.52, .25, 38, -.19)]));
    case 'rows': return track(t, soft([C(a, [0, BY - .42, .1], 4.1, -.72, .02, 38, -.20), C(b, [0, BY - .46, .2], 3.3, -.42, -.07, 38, -.06)]));
    case 'pod': return track(t, soft([C(a, [-.12, BY + POD.y + .05, 0], 1.75, -.66, .12, 32), C(b, [-.36, BY + POD.y + .0, 0], 1.02, -.36, .30, 32)]));
    case 'volts': { const u = sm(t, a + .2, A.v40b), x = 0; return track(t, soft([C(a, [-.36, BY + POD.y, 0], 1.02, -.36, .30, 32), C(a + .9, [-.22, BY + POD.y - .01, 0], .66, -.30, .52, 32), C(A.v40b - .1, [.06, BY + POD.y - .01, 0], .62, .16, .50, 32), C(b, [.07, BY + POD.y + .01, 0], .74, .22, .42, 32)])); }
    case 'launch': return track(t, soft([K(a, [LX - 3.4, .85, 4.6], [LX + 1.3, 1.15, 0], 40, -.02), K(b, [LX - 4.6, 1.02, 3.7], [LX - .3, 1.45, 0], 42, -.06)]));
    case 'level': { const F = levelAt(t); return inAir(track(t, soft([C(a, [.35, -.15, 0], 6.2, 1.02, .10, 40, .03), C(b, [.15, -.22, 0], 5.3, .56, .13, 40, -.02)])), F); }
    case 'ten': return track(t, soft([K(a, [-25.0, 2.9, 4.2], [-8, 1.5, -.3], 40), K(b, [-26.5, 3.3, 4.6], [-8, 1.45, -.3], 40)]));
    case 'seat': return track(t, soft([C(a, [2.1, .62, .0], 3.7, .98, .16, 38), C(A.thrust, [1.95, .90, .0], 4.5, 1.06, .17, 38), C(b, [1.85, 1.10, 0], 5.0, 1.12, .17, 38)]));
    case 'prop': return track(t, soft([C(a, [-.9, 2.75, 0], 6.2, -1.02, .10, 40, -.05), C(b, [-.4, 2.65, 0], 7.4, -.66, .14, 40, -.02)]));
    case 'jet': return track(t, soft([C(a, [-.5, 2.9, 0], 8.6, -.72, .22, 36), C(b, [.5, 2.9, 0], 8.2, -.30, .18, 36)]));
    case 'cart': return track(t, soft([C(a, [.1, 2.2, 0], 11.5, -.30, .13, 36), C(b, [-1.9, 2.1, 0], 12.5, -.10, .10, 36)]));
    case 'still': return track(t, soft([C(a, [-.9, 2.9, 0], 7.6, -1.05, .05, 36), C(b, [-1.0, 3.0, 0], 5.6, -1.30, .03, 36)]));
    case 'cart2': return track(t, soft([C(a, [-.1, 2.35, 0], 9.4, -.62, .15, 36), C(b, [-.9, 2.45, 0], 11.4, -.24, .11, 36)]));
    case 'neutral': return track(t, soft([C(a, [0, -1, 0], 27, .30, .05, 36), C(b, [1.5, -1.5, 0], 19, .05, .0, 36)]));
    case 'wire': return track(t, [C(a, [5, 1.5, 0], 62, -.98, .34, 32), C(mix(a, b, .5), [5.6, .5, 0], 45, -.62, .20, 32), C(b, [5.8, .2, 0], 36, -.30, .10, 32)]);
    case 'field': return track(t, soft([C(a, [5.8, .2, 0], 36, -.30, .10, 32), C(b, [1.6, .1, 0], 15, -.06, .03, 32)]));
    case 'slam': case 'ions': return track(t, [C(st('slam'), [13.5, 1.3, 0], 18, .18, .05, 36, -.03), C(AV[0], [7.6, .5, 0], 17, .10, .04, 36), C(AV[1], [2.0, .3, 0], 20, .0, .04, 36), C(AV[2] + .1, [-3.2, .2, 0], 26, -.10, .05, 36), C(AV[3] + .35, [-5.6, .0, 0], 29, -.16, .05, 36, .02), C(en('ions'), [-1.0, .2, 0], 27, -.24, .06, 36, .02)]);
    case 'few': return track(t, soft([C(a, [0, 0, 0], 34, -.20, .06, 36), C(b, [0, 0, -6], 60, .08, .10, 36)]));
    case 'across': return track(t, soft([C(a, [3.2, .2, 0], 21, -.30, .10, 32), C(b, [5.4, .1, 0], 24, -.20, .12, 32)]));
    case 'bump': { const T = Math.min(3.9, t - a), q = [0, 0, 0]; for (let i = -6; i <= 6; i++) { const p = made.gas ? made.gas.ionAt(Math.max(0, Math.min(3.95, T + i * .075))) : [0, 0, 0]; for (let k = 0; k < 3; k++) q[k] += p[k] / 13; } const u = lin(t, a, b); return C(t, [q[0] + .7, q[1] - .5, q[2]], mix(25, 21, sm(t, a, a + 1.6)), mix(-.25, .12, u), .07, 36); }
    case 'flow': return track(t, soft([C(a, [2, 0, 0], 26, .0, .06, 36), C(b, [0, 0, -4], 62, -.30, .12, 36)]));
    default: return { c: 1, v: [0, 1, 0, Math.log(5), .3, .1, 30, 0] }; } }
  let cur = '', curD = 1; const place = (c, q) => { const E = eye(q); c.position.set(...E.e); c.up.set(0, 1, 0); c.fov = E.f; c.near = Math.max(.008, E.d * .02); c.far = SETOF[cur] === 'hall' ? 90 : SETOF[cur] === 'pair' || SETOF[cur] === 'gas' ? 240 : 130; c.lookAt(...E.p); if (E.ro) c.rotateZ(E.ro); c.updateProjectionMatrix(); c.updateMatrixWorld(true); curD = E.d; };

  // ---------------------------------------------------------------- between wire and strip, and in the gas itself
  const AV = [A.slams, A.into1 + .1, A.knocks + .02, A.more1 + .12];
  const pairAt = (t, s) => { const Q_ = made.pair; room.group.position.y = -46; if (s === 'across') Q_.set(t, camera, { lines: 1, la: .42, ions: t - st('across') + 1.1, charge: 1 }); else Q_.set(t, camera, { charge: sm(t, A.v40 - .1, A.v40 + .5), lines: sm(t, A.strong - .25, A.strong + .75) }); light(LIT.pair, [6, 0, 0]); };
  const gasAt = (t, s) => { const g = made.gas, a = st(s); light(LIT.gas, [0, 0, 0]); g.wind(t, camera, s === 'flow' ? sm(t, A.all - .25, A.back2 + .25) : 0); if (s === 'neutral') g.still(t); else if (s === 'slam' || s === 'ions') g.avalanche(t, AV, { drift: 1.5 }); else if (s === 'few') g.crowd(t); else if (s === 'bump') g.run(Math.min(3.95, t - a), t, eye(cam('bump', t)).e); else { const u = Math.max(0, t - a - .1); g.crowd(t, { drift: 27 * u * u / (u + .8), k: 1 - .30 * sm(t, A.all, en('flow')) }); } };
  // ---------------------------------------------------------------- the aeroplane in the studio: hung on two threads, taken apart, tied to things
  const hang = (x, y) => { P.group.position.set(x, y, 0); TH[0].span([x + .02, y + .02, -.75], [x + .02, y + 5, -.75]); TH[1].span([x + .02, y + .02, .75], [x + .02, y + 5, .75]); };
  const canAt = (t) => { const x = .55, y = CAN[1] + .0418 - POD.y, a = A.can, rock = sm(t, a - .1, a + .25) * (1 - sm(t, a + .9, a + 1.3)) * (.045 + .030 * Math.sin((t - a) * 11)) + .010 * sm(t, a + .2, a + .5) * Math.sin(t * 13) * (1 - sm(t, a + 1.1, a + 1.6)); hang(x, y); P.group.rotation.z = .003 * Math.sin(t * 9); made.can.set(CAN, [x - .655, CAN[1] + .0418, 0], .80 + Math.abs(Math.sin(rock)) * .0235, rock, -rock * .6); air.set(t, camera, { j: 1 }); light(LIT.can, [-1.3, 1.05, 0]); };
  const seatAt = (t) => { const S_ = made.seat, a = A.thrust, pull = .012 * Math.sin(t * 8.1) * sm(t, a - .8, a - .3); hang(-.35 + pull * .3, 1.72); S_.group.position.set(2.45, 0, 0); S_.group.rotation.y = 0; TH[2].span([-.35 + 1.80 + pull * .3, 1.72 + POD.y + .006, 0], [2.45 + .245, 1.10, 0]); air.set(t, camera, { j: 1 }); light(LIT.can, [1.2, 1.0, 0], 2.9); };
  const benchAt = (t, s) => { P.group.position.set(0, BY, 0); P.group.rotation.set(.012 * Math.sin(t * .9), 0, -.03 + .006 * Math.sin(t * 1.3)); TH[0].visible = TH[1].visible = false; const in_ = (k) => sm(t, A.rows - .15 + k * .115, A.rows + .42 + k * .115); P.bones.visible = s === 'weight' || s === 'lift'; P.U.uPeel.value = s === 'weight' ? SPAN * 1.02 * sm(t, st('weight') + .15, A.last + .55) : s === 'lift' ? SPAN * 1.02 * (1 - sm(t, st('lift') - .1, A.wings + .25)) : -1; P.pairs.forEach((p, k) => { const u = s === 'weight' || s === 'lift' ? 0 : s === 'rows' ? in_(k) : 1, e = 1 - u; p.visible = u > .001; p.position.set(1.5 * e * e, 0, 0); });
    if (s === 'lift') { air.set(t, camera, { w: sm(t, A.wings - .1, A.wings + .4) }); arrows.set(sm(t, A.lifting - .35, A.lifting + .35)); } if (s === 'pod' || s === 'volts') { conv.group.visible = true; P.U.uHalf.value = .04; P.U.uCut.value = s === 'pod' ? mix(-.67, .30, sm(t, A.nose - .05, A.holds + .55)) : .30; conv.set(s === 'volts' ? mix(.12, 1, sm(t, A.conv - .2, A.v40b + .15)) : 0, s === 'volts' ? 1 : 0); P.U.uPos.value = P.U.uNeg.value = s === 'volts' ? sm(t, A.v40b, A.v40b + .5) : 0; for (const p of P.pairs) p.visible = true; light(LIT.nose, [-.2, BY + POD.y, 0]); } else { light(LIT.bench, [0, BY - .1, 0]); } };
  // ---------------------------------------------------------------- and in the hall
  const hallAt = async (t, s) => { if (made.launch) made.launch.group.visible = s === 'launch'; if (made.trails) made.trails.group.visible = false; if (s === 'launch') { const L = await need('launch'), x = launchX(t), d = Math.max(0, x); L.group.visible = true; L.set(t, d, [LX + x - LX, 1.4, 0]); const u = Math.max(0, -x); fly({ x: LX + x - .25, y: L.at(x) + .305 - POD.y + .10 * sm(u, 0, 4), z: 0, rx: .03 * sm(u, 0, 1) * Math.sin(u * 2), ry: 0, rz: -.035 - .02 * sm(u, 0, 1) }); light(LIT.hall, [LX + 1.5, 1.2, -.6], 4.6); return; }
    if (s === 'level') { const F = levelAt(t); fly(F); air.set(t, camera, { j: 0 }); light(LIT.hall, [F.x, F.y - .3, F.z]); return; }
    if (s === 'ten') { const T = await need('trails'), a = st('ten'), g = (i) => sm(t, a - .75 + i * .135, a + .12 + i * .085); T.set(g); T.group.visible = true; const u = mix(0, 1, lin(t, a - .2, en('ten') + .35)); fly({ x: 2 - 11 * u, y: FY, z: -.2, rx: .02, ry: 0, rz: -.03 }); light(LIT.hall, [-4, 1.2, 0], 6); return; }
    const F = s === 'fly2' ? flyAt(4 + t - st('fly2')) : flyAt(uOf(s, t)); fly(F); light(LIT.hall, [F.x, F.y - .3, F.z]); };
  // ---------------------------------------------------------------- the cart on its rails. prop, cart, still: the engine;  cart2: the electrodes
  const spinA = (t) => { const t0 = st('still') + .1, t1 = A.nothing + .35, w = 16; if (t <= t0) return w * t; const T = t1 - t0, u = Math.min(1, (t - t0) / T); return w * t0 + w * T * (1 - (1 - u) ** 3) / 3 + .0; };
  const rigAt = (t, s) => { const R = made.rig, T = st('prop'); if (s === 'cart2') { const a = st('cart2'), x = -.34 * Math.max(0, t - a - .15) ** 2; R.pose(x, 'ion', { T: t, air: sm(t, a - .6, a + .5), camera }); R.U.uPos.value = R.U.uNeg.value = .9; light(LIT.rig, [x, 1.6, 0]); return; }
    const x = s === 'cart' ? -.95 * Math.max(0, t - A.pushes1 + .25) ** 2 : 0, f = s === 'still' ? 1 - sm(t, A.problem1 ?? st('still') + .5, st('still') + 1.25) : 1; R.pose(x, 'prop', { a: -spinA(t), fast: f, T: s === 'still' ? t - .0 : t, air: s === 'still' ? 1 - sm(t, st('still') + .5, A.nothing) : 1, camera }); light(LIT.rig, [x, 1.6, 0]); };

  // ================================================================== every frame
  const fog = new THREE.Fog('#565c60', 14, 95);
  const fly = (F) => { P.group.position.set(F.x, F.y, F.z); P.group.rotation.set(F.rx, F.ry, F.rz); };
  async function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = shotAt(frameT), set = SETOF[s] || 'bench'; cur = s; if (SETOF[s] === 'gas') await need('gas'); place(camera, cam(s, t)); if (typeOnly) { type.draw(t, s, H); return; }
    if (set !== 'bench') await need(set); for (const k of Object.keys(made)) made[k].group.visible = k === set; room.group.visible = set !== 'hall'; room.group.position.y = 0; room.floor.visible = true;  P.reset(); P.group.visible = true; scene.fog = set === 'hall' ? fog : null; scene.environment = set === 'hall' ? envHall : envStudio;
    for (const q of TH) q.visible = false; air.set(t, camera, { j: s === 'fly2' ? sm(t, st(s) - .2, st(s) + .4) : 0 }); arrows.set(0); if (conv) conv.group.visible = false; if (set === 'hall') await hallAt(t, s);
    else if (set === 'plates') { P.group.visible = false; made.plates.set(t - A.pulls1 + .05); light(LIT.plates, [0, 2.4, 0]); }
    else if (set === 'can') canAt(t); else if (set === 'seat') seatAt(t); else if (set === 'bench') benchAt(t, s);
    else if (set === 'rig') { P.group.visible = false; rigAt(t, s); }
    else if (set === 'pair') { P.group.visible = false; pairAt(t, s); }
    else if (set === 'gas') { P.group.visible = false; room.floor.visible = false; gasAt(t, s); }
    else if (set === 'jet') { P.group.visible = false; const J = made.jet; J.group.position.y = 2.9; J.set(t, camera); light(LIT.jet, [0, 2.9, 0]); }
    else throw new Error('no set for ' + s);
    if (Q.get('type') !== 'none') type.draw(t, s, H); scene.updateMatrixWorld(true);
  }

  // ================================================================== type and lens
  const vv = V3(), scr = (x, y, z, c = camera) => { vv.set(x, y, z).project(c); return [(vv.x + 1) * 540, (1 - vv.y) * 960]; };
  const type = buildType({ ov, data, A, st, en, D, scr });
  const H = { el: (t) => made.gas && made.gas.elAt(t), at: (x, y, z) => scr(x, BY + y, z), bumps: (t) => { const g = made.gas; if (!g) return '0'; const T = t - st('bump'), n = g.J.ion.filter((h) => h[0] <= T).length, u = lin(t, A.millions - .05, A.millions + .55); return u <= 0 ? n : u >= 1 ? 'MILLIONS' : Math.round(n * Math.pow(3e6 / n, u)).toLocaleString('en-US'); } };
  const DOF = { hook: (t, d) => [Math.max(.18, d * .8), 7], last: (t, d) => [Math.max(.18, d * .8), 7], prop: [5, 5], jet: [4, 5], cart: [8, 3], still: [3.5, 6], pull: [6, 4], neutral: [4.5, 7], wire: [14, 6], field: [8, 6], slam: [5.5, 6], ions: [6, 6], few: [14, 5], across: [7, 6], bump: [5, 7], flow: [14, 5], cart2: [6, 4], fly2: [3.2, 5], soda: (t, d) => [d * .32, 6], weight: [1.8, 5], lift: [2.6, 5], rows: [1.9, 5], pod: (t, d) => [d * .34, 6], volts: (t, d) => [d * .24, 6], launch: [2.2, 5], level: [2.5, 5], ten: [12, 3], seat: [2.2, 5] };
  function look(t) { const s = cur, d = curD, q0 = DOF[s], q = typeof q0 === 'function' ? q0(t, d) : q0; return { dof: !q || q[1] < .05 || Q.get('dof') === '0' ? undefined : { focus: q[2] ?? d, range: q[0], max: q[1] * SS }, bloom: .05, bloomThreshold: 1.05, vignette: .24, exposure: SETOF[s] === 'hall' ? 1.15 : 1.3 }; }
  const pxMove = (t) => { const s = shotAt(t), h = 1 / 240, a = eye(cam(s, Math.max(st(s), t - h))), b = eye(cam(s, Math.min(en(s) - 1e-3, t + h))); const k = 1920 / (2 * Math.tan(a.f * PI / 360) * (a.d + b.d) / 2), dir = (E) => V3(E.p[0] - E.e[0], E.p[1] - E.e[1], E.p[2] - E.e[2]).normalize(); return dir(a).angleTo(dir(b)) * 1920 / (a.f * PI / 180) * .6 + Math.sqrt((a.e[0] - b.e[0]) ** 2 + (a.e[1] - b.e[1]) ** 2 + (a.e[2] - b.e[2]) ** 2) * k * .5; };
  /* what moves by itself, whatever the camera does */ const LEAST = { jet: 4, cart: 3, still: 3, prop: 3, slam: 3, ions: 3, across: 3, bump: 4, flow: 5, cart2: 3, launch: 4, level: 3, fly2: 3 };
  const blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : Math.min(8, Math.max(shotAt(t) === 'still' && t < st('still') + 2 ? 8 : LEAST[shotAt(t)] || 2, Math.ceil(pxMove(t) / 3.2))));
  window.dbg = { P, made, LIT, key, rim, fill, scene, camera, room, cam, eye, pxMove, blurSamples, scr };
  return { scene, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .018, vignette: .24, bloom: .05, tone: 'neutral', samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true, dofTaps: 40, bg: 0x0c0e10, exposure: 1.3 } };
}

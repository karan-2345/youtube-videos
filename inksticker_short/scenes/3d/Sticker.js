// scenes/3d/Sticker.js -- how a sticker with no battery shows a picture and keeps it: the coil that takes power and data from a
// phone's magnetic field, the ink that needs no light of its own, and the polymer chains that hold the ink where it stopped.
// Five sets, from a shop counter down to the space between two particles; every shot is a camera, a light and the state of the parts.
import * as THREE from 'three';
import { ease, ramp } from '/scenes/web/runtime.js';
import { V3, cl, mix, lin, sm, fadeWin, decay, hsh, mesh, NOISE } from './lib/common.js';
import { buildEnvs, grainTex, buildRoom, buildCounter, gobo } from './lib/studio.js';
import { buildSticker, loadPics, H as SH, AY, AW, AH, CHIP, COIL } from './lib/sticker.js';
import { buildPhone, PH } from './lib/phone.js';
import { buildField } from './lib/field.js';
import { loadSim, buildMicro, PAD, SP } from './lib/micro.js';
import { buildNano } from './lib/nano.js';
import { buildTins, buildBeans, buildSwitch } from './lib/shelf.js';

const Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25), PI = Math.PI;

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }, shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };

  // ================================================================== light and air
  const scene = new THREE.Scene(), mk = () => new THREE.PerspectiveCamera(30, 1080 / 1920, .05, 200), camera = mk(), camera2 = mk(); scene.background = new THREE.Color('#0b0c0d');
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const G = grainTex(), envs = buildEnvs(renderer), pics = await loadPics(), room = buildRoom(G), counter = buildCounter(G); scene.environment = envs.day;
  const key = new THREE.SpotLight('#fff6ea', 3, 0, .30, .35, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.map = gobo('window'); const leaves = gobo('leaves'), plain = key.map; scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#ffffff', 0); scene.add(rim, rim.target);

  // ================================================================== the sets; each part is built the first time a shot needs it
  const sim = await loadSim(), M = new THREE.Group(), stk = buildSticker({ G, pics }), phone = buildPhone({ pics }), field = buildField(); M.add(room.mesh, counter, stk.group, phone.group, field.group); scene.add(M);
  const tinsBack = buildTins(G, [[-11.5, -21, .10, '#7d0a16'], [-1.6, -23, -.05, '#d9d5cc'], [8.6, -20.5, -.12, '#33383d'], [18.5, -23, .08, '#7d0a16'], [-21.5, -22, .05, '#33383d']]); M.add(tinsBack);
  const made = {}, need = (k) => { if (made[k]) return made[k]; let r; switch (k) {
    case 'micro': r = buildMicro({ sim, G }); break; case 'nano': r = buildNano({ G }); break; case 'switch': { r = buildSwitch(G); const w = new THREE.Group(); w.add(r.group); const wall = mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshStandardMaterial({ color: '#8c1220', roughness: .75 }), false, true); wall.position.z = -.42; w.add(wall); r.group = w; break; }
    case 'shelf': { const g = new THREE.Group(); g.add(buildTins(G, [[0, 0, 0, '#7d0a16'], [-10.6, -.6, .07, '#d9d5cc'], [10.4, -.8, -.06, '#33383d'], [20.6, -.4, .04, '#7d0a16'], [-21, -.4, -.03, '#33383d']]), buildBeans(G, 60, [1.5, 0, 6.6], [7, 2.2])); r = { group: g, side: [] }; for (const [x, z, ry, p] of [[-10.6, -.6, .07, 'tea'], [10.4, -.8, -.06, 'coffee']]) { const s = buildSticker({ G, pics }); s.show({ a: p }); s.explode(0); s.group.position.set(x + 3.225 * Math.sin(ry), 6.0, z + 3.225 * Math.cos(ry)); s.group.rotation.y = ry; g.add(s.group); r.side.push(s); } break; }
    case 'mem': r = buildMemory(pics); break; default: throw new Error('no part ' + k); } made[k] = r; r.group.visible = false; scene.add(r.group); return r; };

  // ---------------------------------------------------------------- lights, by name
  const LIT = {
    day: { k: 2.6, p: [-34, 44, 16], env: 'day', e: .62, r: .0, room: 1 }, low: { k: 2.6, p: [-40, 30, -14], env: 'day', e: .55, r: .5, rp: [20, 14, -30], room: .9 },
    dark: { k: .16, p: [-20, 46, 6], env: 'night', e: .62, r: .55, rp: [16, 16, -30], room: .05 }, macro: { k: .55, p: [-26, 40, -18], env: 'night', e: 1.0, r: 1.1, rp: [24, 14, -26], room: .02 },
    dusk: { k: .75, p: [-34, 40, 10], env: 'day', e: .22, r: .3, rp: [20, 14, -30], room: .25 }, shelf: { k: 3.0, p: [-30, 40, 44], env: 'day', e: .62, r: .0, room: 1 }, wall: { k: 3.4, p: [-30, 38, 40], env: 'day', e: .55, r: 0, room: 0 }, micro: { k: 1.2, p: [-30, 50, 30], env: 'day', e: .9, r: .6, rp: [20, 10, -30], room: 0 } };
  const lerpL = (a, b, u) => (u <= 0 ? a : u >= 1 ? b : { k: mix(a.k, b.k, u), p: a.p.map((v, i) => mix(v, b.p[i], u)), env: u < .5 ? a.env : b.env, e: u < .5 ? a.e * (1 - 1.6 * u) : b.e * (1 - 1.6 * (1 - u)), r: mix(a.r, b.r, u), rp: b.rp || a.rp, room: mix(a.room, b.room, u), leaf: b.leaf });
  const light = (L, at = [0, 0, 0], ang = .30) => { key.intensity = L.k; key.position.set(at[0] + L.p[0], at[1] + L.p[1], at[2] + L.p[2]); key.target.position.set(...at); key.angle = ang; key.map = L.leaf ? leaves : plain; const d = Math.sqrt(L.p[0] ** 2 + L.p[1] ** 2 + L.p[2] ** 2); key.shadow.camera.near = d - 34; key.shadow.camera.far = d + 34; scene.environment = envs[L.env]; scene.environmentIntensity = L.e; rim.intensity = L.r; if (L.rp) { rim.position.set(at[0] + L.rp[0], at[1] + L.rp[1], at[2] + L.rp[2]); rim.target.position.set(...at); } room.U.uDay.value = L.room; };

  // ================================================================== cameras: C(t, target, distance, azimuth, elevation, lens, roll)
  const C = (t, p, d, az, el, f = 30, ro = 0) => ({ t, v: [p[0], p[1], p[2], Math.log(d), az, el, f, ro] });
  const track = (t, K) => { if (t <= K[0].t) return K[0].v; for (let i = 0; i + 1 < K.length; i++) if (t <= K[i + 1].t) { const a = K[i], b = K[i + 1], h = b.t - a.t, u = (t - a.t) / h, p = K[i - 1], n = K[i + 2]; return a.v.map((A0, j) => { const B0 = b.v[j], m0 = p ? (B0 - p.v[j]) / (b.t - p.t) * h : (K.soft ? 0 : B0 - A0), m1 = n ? (n.v[j] - A0) / (n.t - a.t) * h : (K.soft ? 0 : B0 - A0), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * A0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * B0 + (u3 - u2) * m1; }); } return K[K.length - 1].v; };
  const soft = (K) => { K.soft = true; return K; };
  const S2W = (x, y, z = .056) => [x, z + .012, -y];                                      // from the lying sticker to the room
  const heroCam = (u) => track(u, [C(-2.6, [0, 0, .9], 31.5, -.22, .80), C(0, [0, 0, .75], 28.0, -.15, .84), C(2.7, [0, 0, .45], 25.6, .0, .90), C(5.7, [-.12, 0, -.05], 24.6, .11, .95)]);
  const EYE = [.70, 2.75], G0 = 1.85;                                                    // where the dive goes in (on the picture), and the gap between the opened layers
  const X0 = st('explode'), DV = st('dive') - .10, MI = A.hair - .52, IN = st('inside');       // the opened sticker; the dive starts; the micro world takes over
  const inkY = (t) => .056 + 3 * gap(t), gap = (t) => G0 * ease.inOut(lin(t, X0 + .02, X0 + .92)) * (t < st('pull') ? 1 : 0);
  const microCam = (t) => { return track(t, soft([C(MI - .30, [0, .9, 0], 46, .30, 1.02), C(MI + .30, [0, .9, 0], 21, .26, .72), C(A.hair + .42, [0, .5, 0], 14.5, .12, .40), C(A.positive + .55, [0, -.16, 0], 7.9, -.12, .12), C(A.floatin, [0, -.17, 0], 7.1, .08, .07), C(st('pull') + .3, [0, -.22, 0], 7.5, .10, .07), C(A.electrode + .3, [0, -.42, 0], 9.0, .06, .10), C(st('push') + .02, [0, -.33, 0], 8.9, -.02, .13), C(st('pixels') - .05, [0, .7, -.8], 21, -.02, 1.10), C(st('pixels') + .4, [0, .7, -1.2], 40, .0, 1.35)])); };
  const PX0 = st('pixels') - .22;
  function cam(s, t) { const a = st(s), b = en(s); switch (s) {
    case 'hero': return heroCam(t); case 'last': return heroCam(t - D);
    case 'thin': return track(t, soft([C(a - .1, [0, 2.2, 0], 27, .16, .20), C(b + .3, [0, 3.4, 0], 19.5, -.16, .07)]));
    case 'xray': return track(t, [C(a - .1, [0, 0, -.7], 28.5, .22, .84), C(A.socoil - .4, [0, 0, -.2], 25, .14, .95), C(b + .2, [-.5, 0, 1.3], 18.5, .02, .88)]);
    case 'coilrun': return track(t, [C(a - .1, S2W(-1.9, -3.84, .014), 3.0, .62, .42), C(mix(a, b, .5), S2W(-2.62, -3.2, .014), 2.6, .34, .46), C(b + .1, S2W(-2.72, -1.0, .014), 2.6, .12, .52)]);
    case 'fieldon': return track(t, [C(a - .1, [0, 2.6, 0], 33, PI + .52, .02), C(b + .1, [0, 2.6, 0], 27, PI + .30, .05)]);
    case 'flip': return track(t, [C(a - .1, [0, 2.0, 0], 17.5, PI - .62, .16), C(b + .1, [0, 1.9, 0], 14.5, PI - .30, .20)]);
    case 'electrons': return track(t, [C(a - .1, S2W(-2.76, -.35, .016), 1.55, -.30, .62), C(b + .1, S2W(-2.76, .35, .016), 1.05, -.12, .70)]);
    case 'chip': return track(t, [C(a - .1, S2W(0, -3.34, .05), 2.5, .42, .80), C(b + .1, S2W(0, -3.36, .05), 1.75, .16, 1.05)]);
    case 'code': return track(t, [C(a - .1, [0, 3.4, 1.4], 31, .50, .34), C(b + .1, [0, 3.2, 1.0], 26.5, .28, .42)]);
    case 'bits': return track(t, [C(a - .1, [0, .28, 0], 3.9, .20, .82), C(b + .1, [0, -.02, 0], 3.35, -.05, 1.05)]);
    case 'dark': return track(t, [C(a - .1, [-.42, 0, -.7], 54, .08, .98), C(b, [-.36, 0, -.6], 51, .03, 1.01), C(b + 3, [-.2, 0, -.5], 47, .0, 1.02)]);
    case 'sun': return track(t, [C(a - 2.7, [-.42, 0, -.7], 54, .08, .98), C(a, [-.36, 0, -.6], 51, .03, 1.01), C(A.light, [2.5, 0, .1], 31, .0, .98), C(b + .1, [3.5, 0, .3], 22.5, -.10, .86)]);
    case 'explode': case 'dive': { const e = [EYE[0], 0, -EYE[1]], k = DV + .02; return track(t, soft([C(X0 - .1, [0, .9, 0], 32, .28, .60), C(X0 + 1.0, [-.55, 2.4, 0], 38, .34, .37), C(k, [-.55, 2.45, 0], 37.4, .37, .37), C(k + .50, [e[0], inkY(t), e[2]], 5.0, .46, .62), C(MI + .32, [e[0], inkY(t), e[2]], .13, .30, 1.0)])); }
    case 'inside': case 'pull': case 'push': case 'drift': case 'both': if (s === 'drift') return track(t, [C(a - .1, [0, .10, 0], 9.6, -.10, .10), C(b + .1, [0, .06, 0], 7.4, .06, .08)]); if (s === 'both') return track(t, [C(a - .1, [PAD / 2, -.15, -.9], 17.5, -.16, .38), C(b + .1, [PAD / 2, -.15, -.9], 15.6, .06, .32)]); return microCam(t);
    case 'pixels': { const p = [1.41, 1.02], q = (u) => S2W(p[0] * u, mix(-.05, p[1], u), .055); return track(t, [C(PX0 - .1, q(1), .105, .0, 1.35), C(PX0 + .5, q(1), .42, .02, 1.30), C(PX0 + 1.3, q(1), 3.6, .05, 1.16), C(A.draws + .1, q(.45), 15.5, .08, 1.0), C(b - .25, q(0), 24.0, .10, .95), C(b + .3, q(0), 24.6, .10, .94)]); }
    case 'gone': return track(t, [C(a - .1, [0, .4, .3], 28, .32, .66), C(b + .1, [0, .3, .1], 24, .18, .72)]);
    case 'chains': return track(t, [C(a - .1, [.1, .3, 0], 21, .20, .12), C(b + .1, [0, .15, 0], 14.5, -.05, .06)]);
    case 'gap': return track(t, [C(a - .1, [0, 0, 0], 9.6, -.10, .08), C(b + .1, [0, 0, 0], 8.2, .06, .02)]);
    case 'press': case 'release': return track(t, [C(st('press') - .1, [0, 0, 0], 11.5, .08, .04), C(st('release') + .05, [0, .50, 0], 15.6, -.05, .02), C(st('both') + .1, [0, -.6, 0], 18.5, .06, .06)]);
    case 'switch': return track(t, [C(a - .1, [0, -2.0, 0], 39, .54, .10), C(b + .1, [0, -2.1, 0], 35.5, .40, .06)]);
    case 'called': return track(t, [C(a - .1, [.1, 0, .1], 25, -.12, .86), C(b + .1, [0, 0, .1], 23.4, .02, .90)]);
    case 'shelf': return track(t, soft([C(a - .3, [-9.5, 6.4, 2], 40, -.50, .10), C(A.onelabel - .15, [.4, 6.2, 3.2], 31, .10, .08), C(A.price + .6, [.2, 6.1, 3.2], 27.5, .02, .07), C(b + .2, [.1, 6.1, 3.2], 26, -.05, .06)]));
    default: throw new Error('no camera for ' + s); } }
  const place = (c, v, focus) => { const [x, y, z, ld, az, el, f, ro] = v, d = Math.exp(ld), ce = Math.cos(el); c.position.set(x + d * ce * Math.sin(az), y + d * Math.sin(el), z + d * ce * Math.cos(az)); c.up.set(0, 1, 0); c.fov = f; c.near = Math.max(.002, d * .045); c.far = d * 42 + 130; c.lookAt(x, y, z); if (ro) c.rotateZ(ro); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return d; };

  // ================================================================== clocks
  const FQ = 1.15, wave = (t) => Math.cos(2 * PI * FQ * (t - A.flips)), slosh = (t) => Math.sin(2 * PI * FQ * (t - A.flips)) / (2 * PI * FQ);   // the current, and how far the electrons have moved
  const CODE = '1101001011100101100101101001', RATE = 5.5, bitAt = (t, t0) => +CODE[((Math.floor((t - t0) * RATE) % CODE.length) + CODE.length) % CODE.length];
  const bitAmp = (t, t0) => { const x = (t - t0) * RATE, f = x - Math.floor(x), b1 = bitAt(t, t0), b0 = bitAt(t - 1 / RATE, t0); return mix(b0, b1, cl(f / .28)); };
  const hold = (t0, t1, u) => lin(u, t0, t1);
  // the phone in the hook: where its coil is above the counter (u = t in the hook, t - D in the last shot)
  const spl = (u, K) => track(u, K.map(([t, ...v]) => ({ t, v }))), heroTap = (u) => spl(u, [[-2.7, .5, 5.2, 21.5, -.02, .06], [-1.2, .4, 3.6, 15.2, -.05, .05], [0, .25, 2.2, 9.7, -.09, .035], [1.62, .0, .52, 4.75, -.12, .0], [2.1, .0, .46, 4.6, -.12, .0], [3.35, .0, .50, 4.65, -.12, .0], [4.1, .15, 1.9, 8.8, -.08, .02], [5.2, .5, 5.0, 20, -.02, .05], [6, .6, 7, 27, 0, .06]]);
  const WR = 1.66;                                                                        // the writing starts in the hook

  // ================================================================== what each shot shows
  const swapT = (t) => { const x = t - (A.pulls - .10) + 3.0; if (x >= 3) return x; const q = 2.9, r = ((3 - x) % (2 * q) + 2 * q) % (2 * q); return 3 - (r < q ? r : 2 * q - r) * .999; };
  const SETOF = (s) => (['inside', 'pull', 'push', 'drift', 'both'].includes(s) ? 'micro' : ['chains', 'gap', 'press', 'release'].includes(s) ? 'nano' : s === 'switch' ? 'switch' : s === 'shelf' ? 'shelf' : s === 'bits' ? 'mem' : 'M');
  let mixNow = null;                                                                      // { m, a, b }: two sets in one picture
  const mixAt = (t, s) => { if (s === 'dive' && t > MI) return { m: sm(t, MI, MI + .28), a: 'M', b: 'micro' }; if (s === 'pixels' && t < st('pixels') + .26) return { m: 1 - sm(t, st('pixels') - .02, st('pixels') + .26), a: 'M', b: 'micro' }; if (s === 'chains' && t < st('chains') + .30) return { m: 1 - sm(t, st('chains') - .01, st('chains') + .30), a: 'nano', b: 'micro' }; return null; };
  const lightsFor = (set, s, t) => { const a = st(s), b = en(s); switch (set === 'M' ? s : set) {
    case 'thin': light(LIT.low, [0, 3, 0]); break;
    case 'xray': light(lerpL(LIT.day, LIT.dark, sm(t, a - .05, a + .75))); break;
    case 'coilrun': case 'chip': case 'electrons': light(LIT.macro); break; case 'fieldon': case 'flip': case 'code': light(LIT.dark); break;
    case 'dark': light({ ...LIT.dark, k: .10, e: .34, r: .25 }); break;
    case 'sun': { const u = sm(t, A.sothe - .05, A.reflects + .28), k = mix(-30, 6, u) + 2.2 * Math.sin(t * .9); light({ k: 5.2 * u + .10, p: [-26 + 3 * Math.sin(t * .5), 46, 14], env: u < .12 ? 'night' : 'day', e: u < .12 ? .34 * (1 - u * 6) : .52 * (u - .1), r: 0, room: u, leaf: true }, [k * .5 + 2, 0, -k * .2], .36); break; }
    case 'gone': light(LIT.dusk); break;
    case 'called': { const u = lin(t, a - .1, b), day = .5 - .5 * Math.cos(2 * PI * (u * 1.15 + .30)); const an = mix(-1.25, 1.25, (u * 1.15 + .3) % 1); light({ k: .16 + 3.1 * Math.pow(day, 1.5), p: [40 * Math.sin(an), 10 + 38 * day, 16], env: 'day', e: .13 + .45 * day, r: 0, room: .1 + .9 * day }); break; }
    case 'switch': light(LIT.wall); break; case 'shelf': light(LIT.shelf, [0, 6, 0], .42); break; case 'micro': case 'nano': light(LIT.micro); break; case 'mem': light(LIT.macro); break;
    default: light(LIT.day); } };
  const showSet = (n) => { M.visible = n === 'M'; for (const k of Object.keys(made)) made[k].group.visible = n === k; if (n === 'shelf') { M.visible = true; } };

  const B0 = (dt) => [[-1.52 + dt, .05, .10], [1.52 - dt, -.05, -.10]];
  function nanoState(s, t) { // the pair closes on "press"; the others join it, and a new field drags them all down
    const g0 = 1.62 + .05 * Math.sin(t * 1.7), cl_ = sm(t, A.press - .05, A.press + .42), wob = (i) => .06 * (1 - cl_) * Math.sin(t * 1.3 + i * 2.1), half = mix(g0, 1.012, cl_); const rot = .12 * Math.sin(t * .7) + .1; const P = [[-half * Math.cos(rot), -half * Math.sin(rot) + wob(1), .0, t * .10], [half * Math.cos(rot), half * Math.sin(rot) + wob(2), .0, -t * .08]];
    const J = [[-.02, 1.76, .10], [-1.98, 1.72, -.62], [1.96, 1.92, -.5], [.95, 2.9, -1.35], [-.98, 3.0, -1.2], [-2.9, .15, -1.55], [2.95, .4, -1.7]], F = [[-.8, 4.6, -.9], [-4.6, 3.1, -2.4], [4.4, 3.4, -2.2], [2.4, 5.6, -3.4], [-2.6, 5.9, -3.2], [-5.0, -1.3, -3.6], [5.1, -1.0, -3.8]];
    J.forEach((q, i) => { const u = sm(t, A.press + .15 + .10 * i, A.outside + .10 + .08 * i), v = 1 - (1 - u) * (1 - u); P.push([mix(F[i][0], q[0], v) + .12 * (1 - u) * Math.sin(t * .8 + i), mix(F[i][1], q[1], v) + .12 * (1 - u) * Math.cos(t * .9 + i * 2), mix(F[i][2], q[2], v), t * .06 * (i % 2 ? 1 : -1)]); });
    const W0 = [[-3.2, -4.6, -1.8], [.4, -5.1, -1.2], [3.6, -4.4, -2.2], [-1.4, -6.6, -2.6], [2.0, -6.8, -2.4]]; const W = W0.map((q, i) => [q[0] + .12 * Math.sin(t * .7 + i), q[1] + .1 * Math.sin(t * .9 + i * 1.7), q[2], t * .05]);
    if (s === 'release') { const t0 = A.newfield - .02; P.forEach((p, i) => { const q = Math.max(0, t - t0 - .05 * hsh(i, 9) - .03 * i), y = 3.4 * q * q / (q + .30); p[1] -= y * (.8 + .5 * hsh(i, 3)); const sp = Math.min(1, y * .22); p[0] += (p[0] * .55 + (hsh(i, 4) - .5) * 1.2) * sp; p[3] += y * .5; }); W.forEach((p, i) => { const q = Math.max(0, t - t0 - .05 * i), y = 3.4 * q * q / (q + .30); p[1] += y * (.8 + .4 * hsh(i, 5)); p[0] += (i % 2 ? 1 : -1) * Math.min(1.6, y * .4); }); }
    return { black: P, white: W }; }

  let cur = '';
  async function update(t, { frameT = t } = {}) {
    const s = shotAt(frameT), a = st(s), b = en(s), set = SETOF(s); cur = s; mixNow = mixAt(frameT, s);
    const main = mixNow ? mixNow.a : set, d = place(camera, main === 'M' || !mixNow ? cam(s, t) : cam(s, t)); if (mixNow) { need(mixNow.a === 'M' ? mixNow.b : mixNow.a); if (mixNow.b !== 'M') need(mixNow.b); place(camera2, s === 'chains' ? track(t, [C(a - .4, [0, .10, 0], 7.4, .06, .08), C(a + .4, [0, .72, 0], 1.6, .10, .06)]) : microCam(t)); }
    if (set !== 'M') need(set);
    // ------------------------------------------------ the counter's parts, at rest
    stk.group.position.set(0, .012, 0); stk.group.rotation.set(-PI / 2, 0, 0); stk.group.scale.setScalar(1); stk.bend(0); stk.explode(0); stk.xray(0); stk.electrons(0, 0); stk.U.uGhost.value = 0; stk.U.uWake.value = 0; stk.U.uAmp.value = 0; stk.U.uLit.value = 0; stk.U.uBuzz.value = t; stk.U.uSoft.value = 0; stk.show({ a: 'kite' }); stk.parts.skin.visible = true; counter.visible = tinsBack.visible = true; phone.group.visible = false; phone.group.scale.setScalar(1); field.set({ a: 0 }); stk.group.visible = true;
    const fieldAt = (o) => { field.group.position.copy(phone.group.position).add(V3(...PH.tap).applyEuler(phone.group.rotation)); field.group.rotation.copy(phone.group.rotation); field.set(o); field.px(camera); };
    if (s === 'hero' || s === 'last') { const u = s === 'hero' ? t : t - D, [x, y, z, tilt, yaw] = heroTap(u); phone.group.visible = true; phone.touch([x, y, z], [-PI / 2 + tilt, 0, yaw]); phone.set({ kind: 'kite', on: 1.05, prog: lin(u, WR - .1, WR + 1.7) }); stk.show({ a: 'blank', b: 'kite', t: u - WR, from: [.5, .08], spd: 6.2, dur: .60, jit: .34 }); }
    if (s === 'thin') { const u = ease.inOut(lin(t, a, a + .95)), v = lin(t, a, b), f = t - a; stk.group.position.y = .012 + 3.55 * u; stk.group.rotation.set(-PI / 2 * (1 - u) - .06 * u, 0, 0); stk.group.rotation.order = 'YXZ'; stk.group.rotation.y = 1.62 * sm(t, a + .35, b + .15) * 1; const k = (.13 * Math.sin(5.2 * f) * Math.exp(-f * .55) + .035) * sm(t, a + .1, a + .7); stk.bend(k, [.35, .937]); }
    if (s === 'xray') stk.xray(lin(t, A.socoil - .62, A.copper + .16));
    if (['coilrun', 'electrons', 'chip'].includes(s)) stk.xray(1.2);
    if (s === 'coilrun') stk.U.uLit.value = .9 * Math.exp(-(((t - A.antenna) / .28) ** 2));
    if (['fieldon', 'flip', 'code'].includes(s)) { stk.xray(1.2); phone.group.visible = true; const hgt = s === 'fieldon' ? 5.0 : s === 'flip' ? 3.7 : 4.4, w = wave(t), amp = s === 'code' ? bitAmp(t, A.samefield) : 1; phone.touch([0, hgt + .06 * Math.sin(t * 1.3), s === 'code' ? .8 : .2], [-PI / 2 + (s === 'code' ? -.16 : .30), 0, .02 * Math.sin(t)]);
      phone.set({ kind: 'kite', on: s === 'code' ? .9 : .25, prog: s === 'code' ? lin(t, a, b + 2.2) : 0, clear: 1, amp: s === 'code' ? .75 * amp : .75 * Math.abs(w) * sm(t, a + .2, a + .7) }); tinsBack.visible = false; fieldAt({ a: s === 'code' ? 1.05 : 1.15, phase: s === 'code' ? .55 * Math.sin(t * 7) / 3 : slosh(t) * 6.0, amp: s === 'code' ? .10 + .95 * amp : .22 + .78 * Math.pow(Math.abs(w), .7), grow: s === 'fieldon' ? .02 + .985 * ease.out(lin(t, A.magfield - .35, A.fieldw + .35)) : 1, w: s === 'flip' ? .024 : .034 }); stk.U.uAmp.value = (s === 'fieldon' ? sm(t, A.fieldw, A.fieldw + .5) : 1) * (s === 'code' ? .9 * amp : .8 * Math.abs(w)); }
    if (s === 'electrons') { stk.U.uGhost.value = 1; stk.U.uAmp.value = .16 * Math.abs(wave(t)); stk.electrons(slosh(t) * .72, 1, -1.3, 1.5); }
    if (s === 'chip') { stk.U.uWake.value = lin(t, A.wakes + .02, A.wakes + .85); stk.U.uAmp.value = .25 + .2 * Math.abs(wave(t)); }
    if (s === 'dark' || s === 'sun') { stk.group.position.set(3.55, .012, .3); stk.group.rotation.set(-PI / 2, 0, -.10); phone.group.visible = true; phone.group.rotation.set(-PI / 2, 0, .07); phone.group.position.set(-3.75, .62, .5); phone.set({ kind: 'kite', on: mix(1.5, .55, sm(t, A.sothe, A.reflects + .3)), prog: 1 }); }
    if (s === 'explode' || (s === 'dive')) { stk.explode(gap(t)); stk.parts.skin.position.z = gap(t) * 4 + 9 * sm(t, DV + .02, DV + .55) ** 2; stk.parts.skin.visible = t < DV + .45; tinsBack.visible = false; stk.U.uSoft.value = .33 * sm(t, DV + .15, DV + .45); }
    if (s === 'pixels') { stk.show({ a: 'blank', b: 'kite', t: t - PX0 - .30, from: [1.41 / 5 + .5, (1.02 - AY) / 6.5 + .5], spd: 2.6 + 4 * sm(t, PX0 + 1, PX0 + 2), dur: .50, jit: .75 }); }
    if (s === 'gone') { const u = lin(t, a - .30, a + .98); phone.group.visible = u < 1; const k = u * u * (1.5 - .5 * u); phone.touch([.0 + 15 * k, .55 + 5.5 * k, 4.2 + 3.2 * k], [-PI / 2 - .12 + .1 * k, .10 * k, -.42 * k]); phone.set({ kind: 'kite', on: 1.0, prog: 1 }); }
    if (s === 'called') { /* the light alone moves */ }
    // ------------------------------------------------ the ink from the side
    const mi = made.micro; if (mi && (set === 'micro' || mixNow?.b === 'micro')) { const early = t < st('drift') - .5; if (early) { const x = swapT(t), on = sm(t, A.electrode - .22, A.electrode + .02) * (1 - sm(t, st('pixels') + .2, st('pixels') + .4)); mi.set({ state: (p) => (p === 0 ? { seq: 'swap', t: x, q: -1, on } : { seq: 'swap', t: x, q: 1, on: on * sm(t, A.electrode + .1, A.electrode + .4), mir: true }), sign: sm(t, A.positive - .1, A.positive + .25) * (1 - sm(t, A.up - .1, A.up + .2)), hairOn: t < A.positive + 1.1 && t > 20, hairUp: 4.2 * sm(t, A.positive - .15, A.positive + 1.1), rows: t > st('push') || t < A.positive + 1.55 ? 4 : 3 }); }
      else if (s === 'drift' || mixNow) { const x = Math.max(0, (Math.min(t, st('chains') - .02 + 0) - st('drift') - .32) * 1.75) + (t > st('chains') ? (t - st('chains')) * .3 : 0); mi.set({ state: (p) => ({ seq: 'loose', t: x, q: 0, on: 0, mir: p !== 0 }), hairOn: false, rows: 3, shake: 0 }); }
      else mi.set({ state: (p) => ({ seq: 'flip', t: 0.02 + .2 * (.5 + .5 * Math.sin(t * .8)), q: 0, on: 0, mir: p !== 0 }), hairOn: false, rows: 4, shake: 0 }); mi.top.visible = s !== 'both'; mi.pU.uH.value = 960 * SS; mi.pU.uFoc.value = s === 'inside' ? sm(t, A.positive - .1, A.positive + .25) - 2 * sm(t, A.negative - .15, A.negative + .20) + sm(t, A.floatin - .15, A.floatin + .25) : 0; }
    const na = made.nano; if (na && set === 'nano') { const S = nanoState(s, t), pu = sm(t, A.press - .30, A.press - .12) * (1 - sm(t, A.press + .75, A.press + .95)); na.set({ ...S, t: t * 1.15 + 20, push: [Math.sin(t * 9) * .5 + .5, s === 'press' ? pu : 0], pair: [S.black[0], S.black[1]] }); na.px(camera); na.U.uNear.value = d * .55; na.U.uFar.value = d + 9; }
    if (s === 'switch') { const t0 = A.switch - .02, u = t < t0 ? 1 - .10 * sm(t, t0 - .25, t0) : -1 + 1.9 * Math.exp(-(t - t0) * 34) + .10 * Math.exp(-(t - t0) * 16) * Math.sin((t - t0) * 70); made.switch.set(u); }
    if (s === 'bits') { const n = t - a; made.mem.set({ row: lin(t, a - .15, b - .10), amp: bitAmp(t, A.samefield), t }); }
    if (s === 'shelf') { stk.group.position.set(0, 6.0, 3.222); stk.group.rotation.set(0, 0, 0); const T1 = A.price - .62, T2 = A.product - .30, T3 = A.nothing + .02, q = { from: [.66, .05], spd: 25, dur: .27, jit: .08 }; stk.show(t < T2 ? { a: 'coffee', b: 'sale', t: t - T1, ...q } : t < T3 ? { a: 'sale', b: 'tea', t: t - T2, ...q } : { a: 'tea', b: 'blank', t: t - T3, ...q });
      const u = ease.out(lin(t, A.onelabel - .42, A.price - .66)), v = ease.in(lin(t, A.atall - .02, b + .25)), k = (1 - u) + v; phone.group.visible = k < .995; phone.touch([1.35 + 7 * k, 3.05 - 9 * k, 4.0 + 4.5 * k], [-.10 + .3 * k, -.16, -.32 - .25 * k]); phone.set({ kind: t < T2 - .12 ? 'price' : t < T3 - .12 ? 'product' : 'blank', on: .95, prog: t < T2 ? lin(t, T1 - .2, T1 + .5) : t < T3 ? lin(t, T2 - .1, T2 + .45) : lin(t, T3 - .1, T3 + .45) }); tinsBack.visible = false; }
    apply(mixNow ? mixNow.a : set, s, t);
    overlay(t, frameT, s); scene.updateMatrixWorld(true);
  }
  let last = [0, 0, 0]; const apply = (n, s, t) => { last = [n, s, t]; showSet(n); lightsFor(n, s, t); };
  const select = (i) => { if (!mixNow) return; const [, s, t] = last; const n = i === 1 ? mixNow.b : mixNow.a; showSet(n); lightsFor(n, s, t); };

  // ================================================================== type on screen
  const el = (h, c) => ov.el(h, 't ' + c), T = {
    nobat: el('NO BATTERY', 'plq'), stays: el('IT STAYS', 'plq'), nobat2: el('NO BATTERY<br>INSIDE', 'plq'),
    p1: el('PROBLEM 1', 'tag'), q1: el('WHERE’S THE<br>POWER?', 'plq'), ant: el('AN ANTENNA', 'plq'), mag: el('MAGNETIC FIELD', 'plq psm'), mhz: el('13.56 MILLION<br>TIMES A SECOND', 'plq psm'), slow: el('SLOWED DOWN', 'tag'), elec: el('IT PUSHES<br>ELECTRONS', 'plq'), wake: el('THE CHIP<br>WAKES UP', 'plq'),
    code: el('1', 'plq cnt'), code2: el('THE PICTURE,<br>BIT BY BIT', 'plq psm'),
    p2: el('PROBLEM 2', 'tag'), q2: el('TOO LITTLE<br>POWER TO GLOW', 'plq psm'), refl: el('IT REFLECTS<br>LIGHT', 'plq'), thick: el('LAYERS DRAWN THICKER', 'tag'),
    l4: el('CLEAR SKIN', 'lay card'), l3: el('INK CAPSULES', 'lay redc'), l2: el('ELECTRODES', 'lay card'), l1: el('ANTENNA + CHIP', 'lay card'), hair: el('A HUMAN HAIR', 'lab card'), plus: el('WHITE: +', 'wht'), minus: el('BLACK: −', 'crm'), big: el('PARTICLES DRAWN BIGGER', 'tag'),
    opp: el('OPPOSITES<br>ATTRACT', 'plq'), down: el('WHITE<br>DOWN', 'wht'), up: el('BLACK<br>UP', 'crm'), pix: el('PIXEL BY<br>PIXEL', 'plq'),
    p3: el('PROBLEM 3', 'tag'), q3: el('WHAT HOLDS<br>THE PICTURE?', 'plq psm'), what: el('IF NOTHING HELD THEM', 'tag'), poly: el('POLYMER<br>CHAINS', 'plq'), nofit: el('TOO BIG FOR<br>THE GAP', 'plq psm'), prs: el('PRESSED<br>TOGETHER', 'plq'), newf: el('UNTIL A<br>NEW FIELD', 'plq'),
    both: el('BOTH STAY PUT', 'plq psm'), nop: el('NO POWER', 'tag'), bi: el('BISTABLE', 'plq'), days: el('DAYS PASS, NO POWER USED', 'tag'), price: el('NEW PRICE', 'plq'), prod: el('NEW PRODUCT', 'plq psm'), bl: el('BLANK AGAIN', 'plq psm') };
  const leads = ['l4', 'l3', 'l2', 'l1'].map(() => { const l = ov.line('#ffffff', 4); l.style.filter = 'drop-shadow(0 1px 3px rgba(0,0,0,.6))'; return l; }), v = V3(), scr = (x, y, z, c = camera) => { v.set(x, y, z).project(c); return [(v.x + 1) * 540, (1 - v.y) * 960]; };
  function overlay(t, ft, s) {
    for (const e of Object.values(T)) e.style.opacity = 0; for (const l of leads) l.setAttribute('opacity', 0);
    const show = (e, a, b, y, x = 540, f = .12) => { const o = fadeWin(t, a, b, f); if (o > .003) { const w = e.offsetWidth / 2 + 24; ov.place(e, Math.min(1080 - w, Math.max(w, x)), y, { anchor: 'c', opacity: o, dy: 16 * (1 - ramp(t, a, a + .24, ease.out)) }); } }, e_ = (n) => en(n) - .02, prob = (n, e, a, b, y = 420) => { show(T['p' + n], a, b, y - 142); show(e, a, b, y); };
    show(T.nobat, .16, A.appears + .55, 330); show(T.stays, A.stays - .10, e_('hero'), 330); show(T.nobat2, A.nobatt - .12, e_('thin'), 380);
    prob(1, T.q1, A.problem - .30, A.socoil + .25); show(T.ant, A.antenna - .16, e_('coilrun'), 380); show(T.mag, A.magfield - .10, e_('fieldon'), 320); show(T.mhz, A.millions - .22, e_('flip'), 350); show(T.slow, st('flip') + .1, e_('electrons'), 1600); show(T.elec, A.electrons - .16, e_('electrons'), 380); show(T.wake, A.wakes - .02, e_('chip'), 380);
    if (s === 'code') { T.code.innerHTML = `<b>${bitAt(ft, A.samefield)}</b>`; show(T.code, st('code') + .12, e_('code'), 420); } show(T.code2, st('bits') + .10, e_('bits'), 360);
    prob(2, T.q2, A.little - .16, e_('dark'), 400); show(T.refl, A.reflects - .08, e_('sun'), 380); show(T.thick, X0 + .3, DV + .30, 1600);
    if (s === 'explode' || s === 'dive') { const L = [['l4', 4, -1.2, 3.6], ['l3', 3, -1.2, 2.5], ['l2', 2, -1.2, 2.5], ['l1', 1, -1.2, 3.55]]; L.forEach(([k, i, x, z], j) => { const o = fadeWin(t, X0 + .42 + .10 * j, DV + .30, .12); if (o < .003) return; const p = scr(x, .05 + gap(t) * i, z), e = T[k], w = e.offsetWidth, X = 44 + w / 2, Y = p[1] + 84; ov.place(e, X, Y, { anchor: 'c', opacity: o }); leads[j].setAttribute('points', `${p[0]},${Y - 30} ${p[0]},${p[1]}`); leads[j].setAttribute('opacity', o); }); }
    if (made.micro) { if (s === 'dive' || s === 'inside') { const c = mixNow ? camera2 : camera, p = scr(1.6, 3.1, -1.0, c); const o = fadeWin(t, A.hair - .20, A.positive + .22, .12); if (o > .003) { const hw = T.hair.offsetWidth / 2 + 24, hx = Math.min(1080 - hw, Math.max(hw, p[0])), hy = Math.max(300, p[1] - 190); ov.place(T.hair, hx, hy, { anchor: 'c', opacity: o }); leads[0].setAttribute('points', `${hx},${hy + 38} ${p[0]},${p[1]}`); leads[0].setAttribute('opacity', o); } } }
    show(T.plus, A.positive - .02, e_('inside'), 380, 300); show(T.minus, A.negative - .08, e_('inside'), 380, 780); show(T.big, A.positive + .2, e_('pull'), 1600); show(T.opp, A.attract - .30, A.pulls - .30, 380); show(T.down, A.pulls - .12, e_('pull') , 380, 300); show(T.up, A.pushup - .20, e_('push'), 380, 780); show(T.pix, A.pixel - .05, A.draws + .20, 340);
    prob(3, T.q3, A.sowhy - .10, e_('drift'), 400); show(T.what, st('drift') + .35, e_('drift'), 1600); show(T.poly, A.polymer - .16, e_('chains'), 380); show(T.nofit, A.cant - .10, e_('gap'), 380); show(T.prs, A.press - .10, e_('press'), 380); show(T.newf, A.newfield - .20, e_('release'), 380);
    show(T.both, A.both - .16, e_('both'), 330); show(T.nop, st('both') + .2, e_('both'), 1600); show(T.bi, A.bistab - .12, e_('called'), 340); show(T.days, st('called') + .12, e_('called'), 1600); show(T.price, A.price - .30, A.product - .26, 330); show(T.prod, A.product - .12, A.nothing + .02, 330); show(T.bl, A.nothing + .14, e_('shelf'), 330);
  }

  // ================================================================== lens
  const DOF = { hero: [22, 10], last: [22, 10], thin: [16, 8], xray: [16, 7], coilrun: [1.5, 13], fieldon: [60, 5], flip: [40, 5], electrons: [1.0, 3.6], chip: [1.2, 9], code: [50, 6], bits: [2.4, 9], dark: [40, 5], sun: [26, 8], explode: [30, 6], dive: [30, 6], inside: [4.5, 9], pull: [9, 9], push: [16, 7], pixels: [30, 5], gone: [22, 8], drift: [7, 9], chains: [10, 10], gap: [5, 10], press: [9, 10], release: [12, 9], both: [15, 8], switch: [14, 7], called: [20, 8], shelf: [22, 9] };
  function look(t) { const s = shotAt(t), c = cam(s, t), d = Math.exp(c[3]), q = DOF[s] || [20, 6]; let r = q[0]; if (s === 'dive' || s === 'pixels') r = Math.max(.004, d * 1.1); if (s === 'inside') r = d * .85; const dof = Q.get('dof') === '0' ? undefined : { focus: d, range: r, max: q[1] * SS }; const m = mixNow ? { m: mixNow.m, dof: { focus: Math.max(.1, camera2.position.distanceTo(V3(0, 0, 0))), range: 14, max: 6 * SS } } : undefined;
    return { dof, mix: m, bloom: ['fieldon', 'flip', 'code'].includes(s) ? .30 : .12, bloomThreshold: 1.25, vignette: .26, exposure: 1.0 }; }
  const pxMove = (t) => { const s = shotAt(t), h = 1 / 240, a = cam(s, Math.max(st(s), t - h)), b = cam(s, Math.min(en(s) - 1e-3, t + h)), d = Math.exp((a[3] + b[3]) / 2), k = 1920 / (2 * Math.tan(PI / 12) * d); return Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2) * k + Math.abs(b[3] - a[3]) * 700 + (Math.abs(b[4] - a[4]) + Math.abs(b[5] - a[5])) * 500; };
  const blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : Math.min(7, Math.max(2, Math.ceil(pxMove(t) / 3) + ({ gone: 2, release: 1, thin: 1, electrons: 1 }[shotAt(t)] || 0) + (Math.abs(t - A.switch) < .12 ? 5 : 0))));
  window.dbg = { made, scene, camera, camera2, stk, phone, field, cam: (t) => cam(shotAt(t), t), pxMove, blurSamples, key };
  return { scene, camera, camera2, select, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .018, vignette: .26, bloom: .12, samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true, dofTaps: 40, bg: 0x0b0c0d, exposure: 1 } };
}

/** the chip's memory: a field of cells on silicon that takes the picture row by row */
function buildMemory(pics) {
  const g = new THREE.Group(), U = { tP: { value: pics.kite }, uRow: { value: 0 }, uAmp: { value: 0 }, uTm: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: .6, roughness: .30 }); m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec2 vP; uniform sampler2D tP; uniform float uRow, uAmp, uTm; float litK; vec3 litC;`).replace('#include <color_fragment>', `{ const vec2 N = vec2(80., 104.); vec2 uv = vP / vec2(1.0, 1.3) + .5, p = uv * N, id = floor(p), f = fract(p), w = fwidth(p); bool in_ = uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.; vec2 e = abs(f - .5); float sq = smoothstep(.40 + w.x, .40 - w.x, max(e.x, e.y)); vec3 base = vec3(.085, .092, .105); litK = 0.; litC = vec3(0.);
        float row = N.y - 1. - id.y, wr = uRow * N.y, done = step(row, wr - 1.), now = step(row, wr) * (1. - done), col = step(id.x, fract(wr) * N.x); float on = max(done, now * col); if (in_) { float b = step(.5, textureLod(tP, (id + .5) / N, 1.6).r); base = mix(base, mix(vec3(.16, .17, .19), vec3(.30, .31, .33), h21(id)), sq); base *= 1. - .62 * on * (1. - b); litK = sq * on * b; litC = vec3(1., .95, .92); float head = now * exp(-abs(id.x - fract(wr) * N.x) * .22) + exp(-abs(row - wr) * .9) * .22; litC += vec3(1., .16, .12) * head * uAmp * 3.; litK = max(litK, sq * head * .8 * (.2 + uAmp)); }
        else { vec2 q = vP * 104.; float ln = smoothstep(.36, .30, abs(fract(q.x) - .5)) * step(abs(uv.x - .5), .5), lm = smoothstep(.36, .30, abs(fract(q.y) - .5)) * step(abs(uv.y - .5), .5); vec2 fq = fwidth(q); float aa = smoothstep(.27, .15, max(fq.x, fq.y)), k = mix(.36, max(ln, lm), aa); base = mix(base, vec3(.27, .255, .25), k * .75); float bl = step(.55, h21(floor(vP * vec2(9., 7.)))); base = mix(base, vec3(.20, .21, .235), bl * (1. - step(.01, k) * aa) * mix(.6, 1., aa)); } diffuseColor.rgb = base; }`)
      .replace('#include <opaque_fragment>', 'outgoingLight += litC * litK * 1.05;\n#include <opaque_fragment>'); };
  const q = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), m); q.rotation.x = -PI / 2; g.add(q); return { group: g, set({ row, amp, t }) { U.uRow.value = row; U.uAmp.value = amp; U.uTm.value = t; } };
}

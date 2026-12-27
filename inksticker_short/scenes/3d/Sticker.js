// scenes/3d/Sticker.js -- how a sticker with no battery shows a picture and keeps it: the coil that takes power and data from a
// phone's magnetic field, the ink that needs no light of its own, and the polymer chains that hold the ink where it stopped.
// Five sets, from a shop counter down to the space between two particles; every shot is a camera, a light and the state of the parts.
import * as THREE from 'three';
import { ease, ramp } from '/scenes/web/runtime.js';
import { V3, cl, mix, lin, sm, fadeWin, decay, hsh, mesh, NOISE } from './lib/common.js';
import { buildEnvs, grainTex, buildRoom, buildCafe, buildDome, buildCounter, buildOak, gobo, softShadows } from './lib/studio.js';
import { buildSticker, loadPics, H as SH, AY, AW, AH, CHIP, COIL } from './lib/sticker.js';
import { buildPhone, PH } from './lib/phone.js';
import { buildField } from './lib/field.js';
import { loadSim, buildMicro, PAD, SP } from './lib/micro.js';
import { buildNano } from './lib/nano.js';
import { buildTins, buildBeans, buildSwitch, buildCup, buildScoop, buildPlant } from './lib/shelf.js';
import { buildType } from './lib/type.js';

const Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25), PI = Math.PI;

export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; }, shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };

  // ================================================================== light and air
  const scene = new THREE.Scene(), mk = () => new THREE.PerspectiveCamera(30, 1080 / 1920, .05, 200), camera = mk(), camera2 = mk(); scene.background = new THREE.Color('#0c1a18'); softShadows();
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const G = grainTex(), envs = buildEnvs(renderer), pics = await loadPics(), room = buildRoom(), dome = buildDome(), counter = buildCounter(G); scene.environment = envs.day;
  const key = new THREE.SpotLight('#ffe6c4', 3, 0, .30, .35, 0); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 42; key.map = gobo('window'); const leaves = gobo('leaves'), plain = key.map, both = gobo('window'), bx = both.image.getContext('2d'), blendMap = (w) => { bx.filter = 'none'; bx.globalAlpha = 1; bx.drawImage(leaves.image, 0, 0); bx.globalAlpha = 1 - w; bx.drawImage(plain.image, 0, 0); both.needsUpdate = true; return both; }; scene.add(key, key.target);
  const rim = new THREE.DirectionalLight('#ffffff', 0); scene.add(rim, rim.target); const amber = new THREE.PointLight('#ff8a3c', 0, 0, 2); scene.add(amber);      // amber: what the phone's field would light up if it could be seen

  // ================================================================== the sets; each part is built the first time a shot needs it
  const sim = await loadSim(), M = new THREE.Group(), stk = buildSticker({ G, pics, metal: envs.metal }), phone = buildPhone({ pics }), field = buildField(); M.add(room.mesh, dome.mesh, counter, stk.group, phone.group, field.group); scene.add(M);
  // on the desk: a plant whose leaves throw their shadows into the picture, a cup of coffee, and the film's promise painted on the linoleum
  const desk = new THREE.Group(), plant = buildPlant(G, { n: 30, size: 8.2, seed: 2 }), cup = buildCup(G); plant.position.set(-8.4, 0, -10.6); plant.rotation.y = .6; cup.scale.setScalar(.86); cup.position.set(6.3, 0, -13.0); cup.rotation.y = 2.3; desk.add(plant, cup); M.add(desk); const paint = buildPaint(); M.add(paint.mesh);
  const made = {}, need = (k) => { if (made[k]) return made[k]; let r; switch (k) {
    case 'micro': r = buildMicro({ sim, G }); break; case 'nano': r = buildNano({ G }); break; case 'switch': r = buildSwitch(G); break;
    case 'shelf': { const g = new THREE.Group(), cafe = buildCafe(), c2 = buildCup(G, { glaze: '#e9dcc3', s: .92 }), sc = buildScoop(), pl = buildPlant(G, { n: 22, size: 6.2, seed: 7 }); g.add(cafe.mesh, buildOak(G), buildTins(G, [[0, 0, 0, '#c8452a', '#f3e4c8', 0], [-11.2, -1.6, .10, '#1f5a4a', '#e9b36a', 1], [11.4, -2.0, -.10, '#6f9dbd', '#f3e4c8', 1], [22.4, -1.6, .06, '#e8d9bb', '#c8452a', 0], [-22.6, -1.4, -.05, '#e8d9bb', '#1f5a4a', 0]]), buildBeans(G, 190, [-.2, 0, 7.8], [7.4, 2.5], 1.1)); c2.position.set(-9.6, 0, 7.2); c2.rotation.y = -.6; sc.position.set(-2.6, .15, 9.0); sc.rotation.y = 2.75; pl.position.set(8.6, 0, -11.5); g.add(c2, sc, pl); r = { group: g, side: [], cafe }; for (const [x, z, ry, p] of [[-11.2, -1.6, .10, 'tea'], [11.4, -2.0, -.10, 'coffee']]) { const s = buildSticker({ G, pics, metal: envs.metal }); s.show({ a: p }); s.explode(0); s.group.position.set(x + 3.225 * Math.sin(ry), 7.0, z + 3.225 * Math.cos(ry)); s.group.rotation.y = ry; g.add(s.group); r.side.push(s); } break; }
    case 'mem': r = buildMemory(pics); break; default: throw new Error('no part ' + k); } made[k] = r; r.group.visible = false; scene.add(r.group); return r; };

  // ---------------------------------------------------------------- lights, by name
  const LIT = {
    day: { k: 5.4, c: '#ffdfb2', p: [-33, 33, -15], env: 'day', e: .62, r: 0, room: 1, leaf: true }, low: { k: 5.8, c: '#ffd6a2', p: [-34, 28, 20], env: 'day', e: .60, r: 1.2, rc: '#ffc58c', rp: [20, 16, -30], room: 1 },
    bench: { k: 1.9, c: '#ffc08a', p: [-24, 40, 8], env: 'bench', e: 1.25, r: 1.3, rc: '#8fc6dc', rp: [18, 14, -28], room: 0 }, macro: { k: 3.0, c: '#ffd2a4', p: [-26, 36, -18], env: 'bench', e: 1.05, r: 1.8, rc: '#9ccfe2', rp: [24, 14, -26], room: 0 },
    dusk: { k: 5.0, c: '#ffbd80', p: [-40, 24, -8], env: 'day', e: .42, r: 0, room: .8, leaf: true }, shelf: { k: 4.6, c: '#ffdcae', p: [-34, 36, 40], env: 'cafe', e: .95, r: 1.5, rc: '#ffb070', rp: [26, 18, -24], room: 1 },
    wall: { k: 6.4, c: '#ffe6bd', p: [-34, 32, 34], env: 'day', e: .55, r: 0, room: 0 }, micro: { k: 3.4, c: '#ffe2ba', p: [-30, 50, 30], env: 'bench', e: 1.3, r: 3.4, rc: '#ff9250', rp: [26, 8, -22], room: 0 }, nano: { k: 3.4, c: '#ffe0b8', p: [-30, 50, 30], env: 'cafe', e: .8, r: 2.2, rc: '#7fd0c0', rp: [26, 6, -14], room: 0 } };
  const LIFT = .55, c1 = new THREE.Color(), c2 = new THREE.Color(), lerpL = (a, b, u) => (u <= 0 ? a : u >= 1 ? b : { k: mix(a.k, b.k, u) * (1 + LIFT * (1 - Math.abs(2 * u - 1))), lw: mix(a.leaf ? 1 : 0, b.leaf ? 1 : 0, u), c: '#' + c1.set(a.c).lerp(c2.set(b.c), u).getHexString(), p: a.p.map((v, i) => mix(v, b.p[i], u)), env: u < .5 ? a.env : b.env, e: u < .5 ? a.e * (1 - 1.7 * u) : b.e * (1 - 1.7 * (1 - u)), r: mix(a.r, b.r, u), rc: b.rc || a.rc, rp: b.rp || a.rp, room: mix(a.room, b.room, u), leaf: u < .5 ? a.leaf : b.leaf });
  const light = (L, at = [0, 0, 0], ang = .30) => { key.intensity = L.k; key.color.set(L.c || '#ffffff'); key.position.set(at[0] + L.p[0], at[1] + L.p[1], at[2] + L.p[2]); key.target.position.set(...at); key.angle = ang; key.map = L.lw > 0 && L.lw < 1 ? blendMap(L.lw) : L.leaf ? leaves : plain; const d = Math.sqrt(L.p[0] ** 2 + L.p[1] ** 2 + L.p[2] ** 2); key.shadow.camera.near = d - 34; key.shadow.camera.far = d + 34; scene.environment = envs[L.env]; scene.environmentIntensity = L.e; rim.intensity = L.r; rim.color.set(L.rc || '#ffffff'); if (L.rp) { rim.position.set(at[0] + L.rp[0], at[1] + L.rp[1], at[2] + L.rp[2]); rim.target.position.set(...at); } room.U.uDay.value = L.room; };

  // ================================================================== cameras: C(t, target, distance, azimuth, elevation, lens, roll)
  const C = (t, p, d, az, el, f = 30, ro = 0) => ({ t, v: [p[0], p[1], p[2], Math.log(d), az, el, f, ro] });
  const track = (t, K) => { if (t <= K[0].t) return K[0].v; for (let i = 0; i + 1 < K.length; i++) if (t <= K[i + 1].t) { const a = K[i], b = K[i + 1], h = b.t - a.t, u = (t - a.t) / h, p = K[i - 1], n = K[i + 2]; return a.v.map((A0, j) => { const B0 = b.v[j], m0 = p ? (B0 - p.v[j]) / (b.t - p.t) * h : (K.soft ? 0 : B0 - A0), m1 = n ? (n.v[j] - A0) / (n.t - a.t) * h : (K.soft ? 0 : B0 - A0), u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * A0 + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * B0 + (u3 - u2) * m1; }); } return K[K.length - 1].v; };
  const soft = (K) => { K.soft = true; return K; };
  const S2W = (x, y, z = .056) => [x, z + .012, -y];                                      // from the lying sticker to the room
  const heroCam = (u) => track(u, [C(-2.6, [0, 0, .4], 36.5, -.12, .80), C(0, [0, 0, .1], 34.0, -.075, .84), C(2.7, [0, 0, -.6], 29.6, .0, .90), C(5.7, [-.10, 0, -.8], 27.4, .06, .95)]);
  const EYE = [.70, 2.75], G0 = 1.85;                                                    // where the dive goes in (on the picture), and the gap between the opened layers
  const X0 = st('explode'), DV = st('dive') - .10, MI = A.hair - .52, IN = st('inside');       // the opened sticker; the dive starts; the micro world takes over
  const inkY = (t) => .056 + 3 * gap(t), gap = (t) => G0 * ease.inOut(lin(t, X0 + .02, X0 + .92)) * (t < st('pull') ? 1 : 0);
  const microCam = (t) => { return track(t, soft([C(MI - .30, [0, .9, 0], 46, .30, 1.02), C(MI + .30, [0, .9, 0], 21, .26, .72), C(A.hair + .42, [0, .5, 0], 14.5, .12, .40), C(A.positive + .55, [0, -.12, 0], 8.6, -.12, .12), C(A.floatin, [0, -.20, 0], 7.9, .08, .07), C(st('pull') + .3, [0, -.36, 0], 8.6, .10, .07), C(A.electrode + .3, [0, -.86, 0], 9.9, .06, .10), C(st('push') + .02, [0, -.78, 0], 9.8, -.02, .13), C(st('pixels') - .05, [0, .7, -.8], 21, -.02, 1.10), C(st('pixels') + .4, [0, .7, -1.2], 40, .0, 1.35)])); };
  const PX0 = st('pixels') - .22;
  function cam(s, t) { const a = st(s), b = en(s); switch (s) {
    case 'hero': return heroCam(t); case 'last': return heroCam(t - D);
    case 'thin': return track(t, soft([C(a - .1, [0, 2.2, 0], 27, .16, .20), C(b + .3, [0, 3.4, 0], 19.5, -.16, .07)]));
    case 'xray': return track(t, [C(a - .1, [0, 0, -1.9], 31, .20, .84), C(A.problem, [0, 0, -2.5], 30, .15, .90), C(A.socoil + .1, [0, 0, -1.5], 26.5, .08, .93), C(b + .2, [-.5, 0, 1.3], 18.5, .02, .88)]);
    case 'coilrun': return track(t, [C(a - .1, S2W(-1.9, -3.84, .014), 3.0, .62, .42), C(mix(a, b, .5), S2W(-2.62, -3.2, .014), 2.6, .34, .46), C(b + .1, S2W(-2.72, -1.0, .014), 2.6, .12, .52)]);
    case 'fieldon': return track(t, [C(a - .1, [0, 2.6, 0], 33, PI + .52, .02), C(b + .1, [0, 2.6, 0], 27, PI + .30, .05)]);
    case 'flip': return track(t, [C(a - .1, [0, 2.0, 0], 17.5, PI - .62, .16), C(b + .1, [0, 1.9, 0], 14.5, PI - .30, .20)]);
    case 'electrons': return track(t, [C(a - .1, S2W(-2.76, -.35, .016), 1.55, -.30, .62), C(b + .1, S2W(-2.76, .35, .016), 1.05, -.12, .70)]);
    case 'chip': return track(t, [C(a - .1, S2W(0, -3.34, .05), 2.5, .42, .80), C(b + .1, S2W(0, -3.36, .05), 1.75, .16, 1.05)]);
    case 'code': return track(t, [C(a - .1, [0, 3.4, 1.4], 31, .50, .34), C(b + .1, [0, 3.2, 1.0], 26.5, .28, .42)]);
    case 'bits': return track(t, [C(a - .1, [0, .28, 0], 3.9, .20, .82), C(b + .1, [0, -.02, 0], 3.35, -.05, 1.05)]);
    case 'dark': return track(t, [C(a - .1, [-.42, 0, -2.6], 54, .08, .98), C(b, [-.36, 0, -2.4], 52, .03, 1.01), C(b + 3, [-.2, 0, -2.0], 48, .0, 1.02)]);
    case 'sun': return track(t, [C(a - 2.7, [-.42, 0, -2.6], 54, .08, .98), C(a, [-.36, 0, -2.4], 52, .03, 1.01), C(A.light, [2.5, 0, .1], 31, .0, .98), C(b + .1, [3.5, 0, .3], 22.5, -.10, .86)]);
    case 'explode': case 'dive': { const e = [EYE[0], 0, -EYE[1]], k = DV + .02; return track(t, soft([C(X0 - .1, [0, .9, 0], 32, .28, .60), C(X0 + 1.0, [-1.55, 1.9, 0], 42.5, .34, .37), C(k, [-1.55, 1.95, 0], 41.8, .37, .37), C(k + .50, [e[0], inkY(t), e[2]], 5.0, .46, .62), C(MI + .32, [e[0], inkY(t), e[2]], .13, .30, 1.0)])); }
    case 'inside': case 'pull': case 'push': case 'drift': case 'both': if (s === 'drift') return track(t, [C(a - .1, [0, .42, 0], 12.6, -.10, .10), C(b + .1, [0, .30, 0], 10.4, .06, .08)]); if (s === 'both') return track(t, [C(a - .1, [PAD / 2, .45, -.9], 18.4, -.16, .38), C(b + .1, [PAD / 2, .42, -.9], 16.6, .06, .32)]); return microCam(t);
    case 'pixels': { const p = [1.41, 1.02], q = (u) => S2W(p[0] * u, mix(-.05, p[1], u), .055); return track(t, [C(PX0 - .1, q(1), .105, .0, 1.35), C(PX0 + .5, q(1), .42, .02, 1.30), C(PX0 + 1.3, q(1), 3.6, .05, 1.16), C(A.draws + .1, q(.45), 15.5, .08, 1.0), C(b - .25, q(0), 24.0, .10, .95), C(b + .3, q(0), 24.6, .10, .94)]); }
    case 'gone': return track(t, [C(a - .1, [-.1, .2, .5], 31, .24, .72), C(b + .1, [-.05, .1, .4], 27.5, .10, .80)]);
    case 'chains': return track(t, [C(a - .1, [.1, .3, 0], 21, .20, .12), C(b + .1, [0, .15, 0], 14.5, -.05, .06)]);
    case 'gap': return track(t, [C(a - .1, [0, 0, 0], 9.6, -.10, .08), C(b + .1, [0, 0, 0], 8.2, .06, .02)]);
    case 'press': case 'release': return track(t, [C(st('press') - .1, [0, 0, 0], 11.5, .08, .04), C(st('release') + .05, [0, .50, 0], 15.6, -.05, .02), C(st('both') + .1, [0, -.6, 0], 18.5, .06, .06)]);
    case 'switch': return track(t, [C(a - .1, [0, -2.9, 0], 43, .54, .10), C(b + .1, [0, -2.9, 0], 39.5, .40, .06)]);
    case 'called': return track(t, [C(a - .1, [.1, 0, -1.5], 29, -.12, .86), C(b + .1, [0, 0, -1.5], 27.4, .02, .90)]);
    case 'shelf': return track(t, soft([C(a - .3, [-9.0, 6.9, 2], 44, -.46, .13), C(A.onelabel - .15, [.4, 7.0, 3.2], 37, .11, .11), C(A.price + .6, [.2, 6.9, 3.2], 33.5, .03, .10), C(b + .2, [.1, 6.9, 3.2], 31.5, -.05, .09)]));
    default: throw new Error('no camera for ' + s); } }
  const place = (c, v, focus) => { const [x, y, z, ld, az, el, f, ro] = v, d = Math.exp(ld), ce = Math.cos(el); c.position.set(x + d * ce * Math.sin(az), y + d * Math.sin(el), z + d * ce * Math.cos(az)); c.up.set(0, 1, 0); c.fov = f; c.near = Math.max(.002, d * .045); c.far = d * 42 + 130; c.lookAt(x, y, z); if (ro) c.rotateZ(ro); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return d; };

  // ================================================================== clocks
  const FQ = 1.15, wave = (t) => Math.cos(2 * PI * FQ * (t - A.flips)), slosh = (t) => Math.sin(2 * PI * FQ * (t - A.flips)) / (2 * PI * FQ);   // the current, and how far the electrons have moved
  const CODE = '1101001011100101100101101001', RATE = 5.5, bitAt = (t, t0) => +CODE[((Math.floor((t - t0) * RATE) % CODE.length) + CODE.length) % CODE.length];
  const bitAmp = (t, t0) => { const x = (t - t0) * RATE, f = x - Math.floor(x), b1 = bitAt(t, t0), b0 = bitAt(t - 1 / RATE, t0); return mix(b0, b1, cl(f / .28)); };
  const hold = (t0, t1, u) => lin(u, t0, t1);
  // the phone in the hook: where its coil is above the counter (u = t in the hook, t - D in the last shot)
  const spl = (u, K) => track(u, K.map(([t, ...v]) => ({ t, v }))), heroTap = (u) => spl(u, [[-2.7, .7, 7.5, 21.0, .30, .10], [-1.2, .4, 4.4, 12.0, .26, .06], [0, .05, 2.3, 6.6, .14, .02], [1.02, .0, .56, 4.70, -.11, .0], [1.5, .0, .46, 4.6, -.12, .0], [3.35, .0, .50, 4.65, -.12, .0], [4.1, .15, 1.9, 8.8, -.08, .02], [5.2, .5, 5.0, 20, -.02, .05], [6, .6, 7, 27, 0, .06]]);
  const WR = 1.12, SW0 = .50;                                                             // the writing starts in the hook; the sweep up the phone's picture that leads into it

  // ================================================================== what each shot shows
  const swapT = (t) => { const x = t - (A.pulls - .10) + 3.0; if (x >= 3) return x; const q = 2.9, r = ((3 - x) % (2 * q) + 2 * q) % (2 * q); return 3 - (r < q ? r : 2 * q - r) * .999; };
  const SETOF = (s) => (['inside', 'pull', 'push', 'drift', 'both'].includes(s) ? 'micro' : ['chains', 'gap', 'press', 'release'].includes(s) ? 'nano' : s === 'switch' ? 'switch' : s === 'shelf' ? 'shelf' : s === 'bits' ? 'mem' : 'M');
  let mixNow = null;                                                                      // { m, a, b }: two sets in one picture
  const mixAt = (t, s) => { if (s === 'dive' && t > MI) return { m: sm(t, MI, MI + .28), a: 'M', b: 'micro' }; if (s === 'pixels' && t < st('pixels') + .26) return { m: 1 - sm(t, st('pixels') - .02, st('pixels') + .26), a: 'M', b: 'micro' }; if (s === 'chains' && t < st('chains') + .30) return { m: 1 - sm(t, st('chains') - .01, st('chains') + .30), a: 'nano', b: 'micro' }; return null; };
  const NIGHT = { k: .85, c: '#9cc4d8', p: [24, 40, -16], env: 'bench', e: .62, r: .8, rc: '#ff9a5c', rp: [-24, 12, -20], room: 0 };
  const lightsFor = (set, s, t) => { const a = st(s), b = en(s); switch (set === 'M' ? s : set) {
    case 'thin': light(LIT.low, [0, 3, 0]); break;
    case 'xray': light(lerpL(LIT.day, LIT.bench, sm(t, a + .10, a + 1.0))); break;
    case 'coilrun': case 'chip': case 'electrons': light(LIT.macro); break; case 'fieldon': case 'flip': case 'code': light(LIT.bench); break;
    case 'dark': light(NIGHT); break;
    case 'sun': { const u = sm(t, A.sothe - .05, A.reflects + .28), k = mix(-30, 6, u) + 2.2 * Math.sin(t * .9); light({ k: 6.4 * u + NIGHT.k * (1 - u), c: '#' + c1.set(NIGHT.c).lerp(c2.set('#ffdba8'), Math.min(1, u * 3)).getHexString(), p: [-26 + 3 * Math.sin(t * .5), 40, -10], env: u < .14 ? 'bench' : 'day', e: u < .14 ? NIGHT.e * (1 - u * 6) : .66 * (u - .1), r: NIGHT.r * (1 - u), rc: NIGHT.rc, rp: NIGHT.rp, room: u, leaf: true }, [k * .5 + 2, 0, -k * .2], .36); break; }
    case 'pixels': { const u = sm(t, A.pixel + .3, A.draws + .1); light({ ...LIT.day, k: mix(7.8, 5.4, u), e: mix(.95, .62, u) }); break; }                 // close to the ink the exposure opens up, as an eye would
    case 'gone': light(LIT.dusk); break;
    case 'called': { const u = lin(t, a - .1, b), day = .5 - .5 * Math.cos(2 * PI * (u * 1.15 + .30)); const an = mix(-1.25, 1.25, (u * 1.15 + .3) % 1); light({ k: .35 + 5.4 * Math.pow(day, 1.4), c: '#' + c1.set('#ff9a5c').lerp(c2.set('#ffe9cc'), sm(day, .15, .85)).getHexString(), p: [40 * Math.sin(an), 10 + 38 * day, -12], env: 'day', e: .16 + .50 * day, r: .9 * (1 - day), rc: '#7399b5', rp: [16, 22, -20], room: .1 + .9 * day, leaf: true }); break; }
    case 'switch': light(LIT.wall); break; case 'shelf': light(LIT.shelf, [0, 6, 0], .42); break; case 'micro': light(LIT.micro); break; case 'nano': light(LIT.nano); break; case 'mem': light(LIT.macro); break;
    default: light(LIT.day); } };
  const showSet = (n) => { M.visible = n === 'M'; if (n === 'micro') scene.background.setRGB(.022, .098, .108); else scene.background.set('#0c1a18'); for (const k of Object.keys(made)) made[k].group.visible = n === k; if (n === 'shelf') { M.visible = true; } };

  const B0 = (dt) => [[-1.52 + dt, .05, .10], [1.52 - dt, -.05, -.10]];
  function nanoState(s, t) { // the pair closes on "press"; the others join it, and a new field drags them all down
    const g0 = 1.62 + .05 * Math.sin(t * 1.7), cl_ = sm(t, A.press - .05, A.press + .42), wob = (i) => .06 * (1 - cl_) * Math.sin(t * 1.3 + i * 2.1), half = mix(g0, 1.012, cl_); const rot = .12 * Math.sin(t * .7) + .1; const P = [[-half * Math.cos(rot), -half * Math.sin(rot) + wob(1), .0, t * .10], [half * Math.cos(rot), half * Math.sin(rot) + wob(2), .0, -t * .08]];
    const J = [[-.02, 1.76, .10], [-1.98, 1.72, -.62], [1.96, 1.92, -.5], [.95, 2.9, -1.35], [-.98, 3.0, -1.2], [-2.9, .15, -1.55], [2.95, .4, -1.7]], F = [[-.8, 4.6, -.9], [-4.6, 3.1, -2.4], [4.4, 3.4, -2.2], [2.4, 5.6, -3.4], [-2.6, 5.9, -3.2], [-5.0, -1.3, -3.6], [5.1, -1.0, -3.8]];
    J.forEach((q, i) => { const u = sm(t, A.press + .15 + .10 * i, A.outside + .10 + .08 * i), v = 1 - (1 - u) * (1 - u); P.push([mix(F[i][0], q[0], v) + .12 * (1 - u) * Math.sin(t * .8 + i), mix(F[i][1], q[1], v) + .12 * (1 - u) * Math.cos(t * .9 + i * 2), mix(F[i][2], q[2], v), t * .06 * (i % 2 ? 1 : -1)]); });
    const W0 = [[-3.2, -4.6, -1.8], [.4, -5.1, -1.2], [3.6, -4.4, -2.2], [-1.4, -6.6, -2.6], [2.0, -6.8, -2.4]]; const W = W0.map((q, i) => [q[0] + .12 * Math.sin(t * .7 + i), q[1] + .1 * Math.sin(t * .9 + i * 1.7), q[2], t * .05]);
    if (s === 'release') { const t0 = A.newfield - .02; P.forEach((p, i) => { const q = Math.max(0, t - t0 - .05 * hsh(i, 9) - .03 * i), y = 3.4 * q * q / (q + .30); p[1] -= y * (.8 + .5 * hsh(i, 3)); const sp = Math.min(1, y * .22); p[0] += (p[0] * .55 + (hsh(i, 4) - .5) * 1.2) * sp; p[3] += y * .5; }); W.forEach((p, i) => { const q = Math.max(0, t - t0 - .05 * i), y = 3.4 * q * q / (q + .30); p[1] += y * (.8 + .4 * hsh(i, 5)); p[0] += (i % 2 ? 1 : -1) * Math.min(1.6, y * .4); }); }
    return { black: P, white: W }; }

  let cur = '';
  async function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = shotAt(frameT), a = st(s), b = en(s), set = SETOF(s); cur = s; mixNow = mixAt(frameT, s); if (typeOnly) { place(camera, cam(s, t)); if (s === 'dive') place(camera2, microCam(t)); type.draw(t, s, mixNow); return; }
    const main = mixNow ? mixNow.a : set, d = place(camera, main === 'M' || !mixNow ? cam(s, t) : cam(s, t)); if (mixNow) { need(mixNow.a === 'M' ? mixNow.b : mixNow.a); if (mixNow.b !== 'M') need(mixNow.b); place(camera2, s === 'chains' ? track(t, [C(a - .4, [0, .30, 0], 10.4, .06, .08), C(a + .4, [0, .72, 0], 1.6, .10, .06)]) : microCam(t)); }
    if (set !== 'M') need(set);
    // ------------------------------------------------ the counter's parts, at rest
    stk.group.position.set(0, .012, 0); stk.group.rotation.set(-PI / 2, 0, 0); stk.group.scale.setScalar(1); stk.bend(0); stk.explode(0); stk.xray(0); stk.electrons(0, 0); stk.U.uGhost.value = 0; stk.U.uWake.value = 0; stk.U.uAmp.value = 0; stk.U.uLit.value = 0; stk.U.uBuzz.value = t; stk.U.uSoft.value = 0; stk.show({ a: 'kite' }); stk.parts.skin.visible = true; counter.visible = room.mesh.visible = true; dome.mesh.visible = false; desk.visible = ['hero', 'last', 'thin', 'gone', 'called'].includes(s); plant.visible = cup.visible = s !== 'gone'; paint.mesh.visible = s === 'hero' || s === 'last'; amber.intensity = 0; stk.U.uPulse.value = -99; phone.group.visible = false; phone.group.scale.setScalar(1); field.set({ a: 0 }); stk.group.visible = true;
    const fieldAt = (o) => { field.group.position.copy(phone.group.position).add(V3(...PH.tap).applyEuler(phone.group.rotation)); field.group.rotation.copy(phone.group.rotation); field.set(o); field.px(camera, d); };
    if (s === 'hero' || s === 'last') { const u = s === 'hero' ? t : t - D, [x, y, z, tilt, yaw] = heroTap(u); phone.group.visible = true; phone.touch([x, y, z], [-PI / 2 + tilt, 0, yaw]); phone.set({ kind: 'kite', on: 1.0, prog: lin(u, SW0, WR + 1.7), band: mix(-.20, 1.75, lin(u, SW0, WR + .42)) }); paint.set(lin(u, -1.5, -.55)); stk.show({ a: 'blank', b: 'kite', t: u - WR, from: [.5, .22], spd: 5.0, dur: .58, jit: .32 }); }
    if (s === 'thin') { const u = ease.inOut(lin(t, a, a + .95)), v = lin(t, a, b), f = t - a; stk.group.position.y = .012 + 3.55 * u; stk.group.rotation.set(-PI / 2 * (1 - u) - .06 * u, 0, 0); stk.group.rotation.order = 'YXZ'; stk.group.rotation.y = 1.62 * sm(t, a + .35, b + .15) * 1; const k = (.13 * Math.sin(5.2 * f) * Math.exp(-f * .55) + .035) * sm(t, a + .1, a + .7); stk.bend(k, [.35, .937]); }
    if (s === 'xray') stk.xray(lin(t, A.socoil - .62, A.copper + .16));
    if (['coilrun', 'electrons', 'chip'].includes(s)) stk.xray(1.2);
    if (s === 'coilrun') { stk.U.uLit.value = .55 * Math.exp(-(((t - A.antenna) / .28) ** 2)); stk.U.uPulse.value = 150 * lin(t, a + .15, b + .1); stk.U.uPw.value = 3.4; }
    if (['fieldon', 'flip', 'code'].includes(s)) { stk.xray(1.2); phone.group.visible = true; const hgt = s === 'fieldon' ? 5.0 : s === 'flip' ? 3.7 : 4.4, w = wave(t), amp = s === 'code' ? bitAmp(t, A.samefield) : 1; phone.touch([0, hgt + .06 * Math.sin(t * 1.3), s === 'code' ? .8 : .2], [-PI / 2 + (s === 'code' ? -.16 : .30), 0, .02 * Math.sin(t)]);
      phone.set({ kind: 'kite', on: s === 'code' ? .9 : .5, prog: s === 'code' ? lin(t, a, b + 2.2) : 0, clear: 1, amp: s === 'code' ? .75 * amp : .75 * Math.abs(w) * sm(t, a + .2, a + .7) }); room.mesh.visible = false; dome.mesh.visible = true; dome.U.uGlow.value.set(s === 'code' ? -.42 : .42, -.02, s === 'code' ? -1 : 1); amber.position.set(0, hgt * .42, .2); amber.intensity = (s === 'code' ? 46 * amp : 40 * Math.abs(w) * sm(t, A.magfield - .3, A.fieldw + .3)); fieldAt({ a: s === 'code' ? 1.05 : 1.15, phase: s === 'code' ? .55 * Math.sin(t * 7) / 3 : slosh(t) * 6.0, amp: s === 'code' ? .10 + .95 * amp : .22 + .78 * Math.pow(Math.abs(w), .7), grow: s === 'fieldon' ? .02 + .985 * ease.out(lin(t, A.magfield - .35, A.fieldw + .35)) : 1, w: s === 'flip' ? .024 : .034 }); stk.U.uAmp.value = (s === 'fieldon' ? sm(t, A.fieldw, A.fieldw + .5) : 1) * (s === 'code' ? .9 * amp : .8 * Math.abs(w)); }
    if (s === 'electrons') { stk.U.uGhost.value = 1; stk.U.uAmp.value = .16 * Math.abs(wave(t)); stk.electrons(slosh(t) * .72, 1, -1.3, 1.5); }
    if (s === 'chip') { stk.U.uWake.value = lin(t, A.wakes + .02, A.wakes + .85); stk.U.uAmp.value = .25 + .2 * Math.abs(wave(t)); }
    if (s === 'dark' || s === 'sun') { stk.group.position.set(3.55, .012, .3); stk.group.rotation.set(-PI / 2, 0, -.10); phone.group.visible = true; phone.group.rotation.set(-PI / 2, 0, .07); phone.group.position.set(-3.75, .62, .5); phone.set({ kind: 'kite', on: mix(1.25, .62, sm(t, A.sothe, A.reflects + .3)), prog: 1 }); }
    if (s === 'explode' || (s === 'dive')) { stk.explode(gap(t)); stk.parts.skin.position.z = gap(t) * 4 + 9 * sm(t, DV + .02, DV + .55) ** 2; stk.parts.skin.visible = t < DV + .45; stk.U.uSoft.value = .33 * sm(t, DV + .15, DV + .45); }
    if (s === 'pixels') { stk.show({ a: 'blank', b: 'kite', t: t - PX0 - .30, from: [1.41 / 5 + .5, (1.02 - AY) / 6.5 + .5], spd: 2.6 + 4 * sm(t, PX0 + 1, PX0 + 2), dur: .50, jit: .75 }); }
    if (s === 'gone') { const u = lin(t, a - .30, a + .98); phone.group.visible = u < 1; const k = u * u * (1.5 - .5 * u); phone.touch([.0 + 15 * k, .55 + 5.5 * k, 4.2 + 3.2 * k], [-PI / 2 - .12 + .1 * k, .10 * k, -.42 * k]); phone.set({ kind: 'kite', on: 1.0, prog: 1 }); }
    if (s === 'called') { /* the light alone moves */ }
    // ------------------------------------------------ the ink from the side
    const mi = made.micro; if (mi && (set === 'micro' || mixNow?.b === 'micro')) { const early = t < st('drift') - .5; if (early) { const x = swapT(t), on = sm(t, A.electrode - .22, A.electrode + .02) * (1 - sm(t, st('pixels') + .2, st('pixels') + .4)); mi.set({ state: (p) => (p === 0 ? { seq: 'swap', t: x, q: -1, on } : { seq: 'swap', t: x, q: 1, on: on * sm(t, A.electrode + .1, A.electrode + .4), mir: true }), sign: sm(t, A.positive - .1, A.positive + .25) * (1 - sm(t, A.up - .1, A.up + .2)), glyph: 1 - sm(t, st('push') - .22, st('push') + .02), hairOn: t < A.positive + 1.1 && t > 20, hairUp: 4.2 * sm(t, A.positive - .15, A.positive + 1.1), rows: t > st('push') || t < A.positive + 1.55 ? 4 : 3 }); }
      else if (s === 'drift' || mixNow) { const x = Math.max(0, (Math.min(t, st('chains') - .02 + 0) - st('drift') - .32) * 1.75) + (t > st('chains') ? (t - st('chains')) * .3 : 0); mi.set({ state: (p) => ({ seq: 'loose', t: x, q: 0, on: 0, mir: p !== 0 }), hairOn: false, rows: 3, shake: 0 }); }
      else mi.set({ state: (p) => ({ seq: 'flip', t: 0.02 + .2 * (.5 + .5 * Math.sin(t * .8)), q: 0, on: 0, mir: p !== 0 }), hairOn: false, rows: 4, shake: 0 }); mi.top.visible = s !== 'both'; mi.pU.uH.value = 960 * SS; mi.pU.uFoc.value = s === 'inside' ? sm(t, A.positive - .1, A.positive + .25) - 2 * sm(t, A.negative - .15, A.negative + .20) + sm(t, A.floatin - .15, A.floatin + .25) : 0; }
    const na = made.nano; if (na && set === 'nano') { const S = nanoState(s, t), pu = sm(t, A.press - .30, A.press - .12) * (1 - sm(t, A.press + .75, A.press + .95)); na.set({ ...S, t: t * 1.15 + 20, push: [Math.sin(t * 9) * .5 + .5, s === 'press' ? pu : 0], pair: [S.black[0], S.black[1]] }); na.px(camera); na.U.uNear.value = d * .55; na.U.uFar.value = d + 9; }
    if (s === 'switch') { const t0 = A.switch - .02, u = t < t0 ? 1 - .10 * sm(t, t0 - .25, t0) : -1 + 1.9 * Math.exp(-(t - t0) * 34) + .10 * Math.exp(-(t - t0) * 16) * Math.sin((t - t0) * 70); made.switch.set(u); }
    if (s === 'bits') { const n = t - a; made.mem.set({ row: lin(t, a - .15, b - .10), amp: bitAmp(t, A.samefield), t }); }
    if (s === 'shelf') { stk.group.position.set(0, 7.0, 3.222); stk.group.rotation.set(0, 0, 0); const T1 = A.price - .62, T2 = A.product - .30, T3 = A.nothing + .02, q = { from: [.66, .05], spd: 25, dur: .27, jit: .08 }; stk.show(t < T2 ? { a: 'coffee', b: 'sale', t: t - T1, ...q } : t < T3 ? { a: 'sale', b: 'tea', t: t - T2, ...q } : { a: 'tea', b: 'blank', t: t - T3, ...q });
      const u = ease.out(lin(t, A.onelabel - .42, A.price - .66)), v = ease.in(lin(t, A.atall - .02, b + .25)), k = (1 - u) + v; phone.group.visible = k < .995; phone.touch([2.15 + 7 * k, 3.55 - 9 * k, 4.05 + 4.5 * k], [-.10 + .3 * k, -.16, -.50 - .25 * k]); phone.set({ kind: t < T2 - .12 ? 'price' : t < T3 - .12 ? 'product' : 'blank', on: .66, prog: t < T2 ? lin(t, T1 - .2, T1 + .5) : t < T3 ? lin(t, T2 - .1, T2 + .45) : lin(t, T3 - .1, T3 + .45) }); counter.visible = room.mesh.visible = false; }
    apply(mixNow ? mixNow.a : set, s, t);
    if (Q.get('type') !== 'none') type.draw(t, s, mixNow); scene.updateMatrixWorld(true);
  }
  let last = [0, 0, 0]; const apply = (n, s, t) => { last = [n, s, t]; showSet(n); lightsFor(n, s, t); };
  const select = (i) => { if (!mixNow) return; const [, s, t] = last; const n = i === 1 ? mixNow.b : mixNow.a; showSet(n); lightsFor(n, s, t); };

  // ================================================================== type on screen
  const v = V3(), scr = (x, y, z, c = camera) => { v.set(x, y, z).project(c); return [(v.x + 1) * 540, (1 - v.y) * 960]; };
  const coilAt = (t) => { const g = phone.group, h = (shotAt(t) === 'fieldon' ? 5.0 : 3.7) + .06 * Math.sin(t * 1.3); return [0, h, .2]; };
  const gapAt = (t) => { const [p, q] = nanoState('gap', t).black, l = Math.sqrt((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2), k = 1 / l; return [...scr(p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, p[2]), ...scr(q[0] - (q[0] - p[0]) * k, q[1] - (q[1] - p[1]) * k, q[2])]; };
  const type = buildType({ ov, data, A, st, en, D, scr, camera, camera2, gap, X0, DV, bitAt, wave, coilAt, gapAt });

  // ================================================================== lens
  const AO = { hero: 1, last: 1, thin: 1, gone: 1, called: 1, shelf: 1, sun: 1, dark: 1 }, DOF = { hero: [34, 8], last: [34, 8], thin: [16, 8], xray: [16, 7], coilrun: [1.5, 13], fieldon: [60, 5], flip: [40, 5], electrons: [1.0, 3.6], chip: [1.2, 9], code: [50, 6], bits: [2.4, 9], dark: [40, 5], sun: [26, 8], explode: [30, 6], dive: [30, 6], inside: [4.5, 9], pull: [9, 9], push: [16, 7], pixels: [30, 5], gone: [22, 8], drift: [7, 9], chains: [10, 10], gap: [5, 10], press: [9, 10], release: [12, 9], both: [15, 8], switch: [14, 7], called: [20, 8], shelf: [22, 9] };
  function look(t) { const s = shotAt(t), c = cam(s, t), d = Math.exp(c[3]), q = DOF[s] || [20, 6]; let r = q[0]; if (s === 'dive' || s === 'pixels') r = Math.max(.004, d * 1.1); if (s === 'inside') r = d * .85; const dof = Q.get('dof') === '0' ? undefined : { focus: s === 'hero' || s === 'last' ? d - 4 : d, range: r, max: q[1] * SS }; const m = mixNow ? { m: mixNow.m, dof: { focus: Math.max(.1, camera2.position.distanceTo(V3(0, 0, 0))), range: 14, max: 6 * SS } } : undefined;
    return { dof, mix: m, ao: AO[s] && Q.get('ao') !== '0' ? { radius: 1.3, strength: 1.15, bias: .05 } : undefined, bloom: ['fieldon', 'flip', 'code'].includes(s) ? .16 : .07, bloomThreshold: 1.15, vignette: .16, exposure: 1.0 }; }
  const pxMove = (t) => { const s = shotAt(t), h = 1 / 240, a = cam(s, Math.max(st(s), t - h)), b = cam(s, Math.min(en(s) - 1e-3, t + h)), d = Math.exp((a[3] + b[3]) / 2), k = 1920 / (2 * Math.tan(PI / 12) * d); return Math.sqrt((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2) * k + Math.abs(b[3] - a[3]) * 700 + (Math.abs(b[4] - a[4]) + Math.abs(b[5] - a[5])) * 500; };
  const blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : Math.min(7, Math.max(2, Math.ceil(pxMove(t) / 3) + ({ gone: 2, release: 1, thin: 1, electrons: 1 }[shotAt(t)] || 0) + (Math.abs(t - A.switch) < .12 ? 5 : 0))));
  window.dbg = { made, LIT, plant, cup, paint, dome, amber, rim, scene, camera, camera2, stk, phone, field, cam: (t) => cam(shotAt(t), t), pxMove, blurSamples, key };
  return { scene, camera, camera2, select, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .018, vignette: .16, bloom: .07, tone: 'neutral', contrast: .20, samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true, dofTaps: 40, bg: 0x0c1a18, exposure: 1 } };
}

/** the chip's memory: a field of cells on silicon that takes the picture row by row */
function buildMemory(pics) {
  const g = new THREE.Group(), U = { tP: { value: pics.kite }, uRow: { value: 0 }, uAmp: { value: 0 }, uTm: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: .6, roughness: .30 }); m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec2 vP; uniform sampler2D tP; uniform float uRow, uAmp, uTm; float litK; vec3 litC;`).replace('#include <color_fragment>', `{ const vec2 N = vec2(80., 104.); vec2 uv = vP / vec2(1.0, 1.3) + .5, p = uv * N, id = floor(p), f = fract(p), w = fwidth(p); bool in_ = uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.; vec2 e = abs(f - .5); float sq = smoothstep(.40 + w.x, .40 - w.x, max(e.x, e.y)); vec3 base = vec3(.030, .105, .095); litK = 0.; litC = vec3(0.);
        float row = N.y - 1. - id.y, wr = uRow * N.y, done = step(row, wr - 1.), now = step(row, wr) * (1. - done), col = step(id.x, fract(wr) * N.x); float on = max(done, now * col); if (in_) { float b = step(.5, textureLod(tP, (id + .5) / N, 1.6).r); base = mix(base, mix(vec3(.060, .185, .165), vec3(.115, .300, .260), h21(id)), sq); base *= 1. - .62 * on * (1. - b); litK = sq * on * b; litC = vec3(1., .72, .40); float head = now * exp(-abs(id.x - fract(wr) * N.x) * .22) + exp(-abs(row - wr) * .9) * .22; litC += vec3(1., .48, .14) * head * uAmp * 2.6; litK = max(litK, sq * head * .8 * (.2 + uAmp)); }
        else { vec2 q = vP * 26.; vec2 fq = fwidth(q) * .8; vec2 l2 = smoothstep(vec2(.13) + fq, vec2(.13) - fq, abs(fract(q) - .5)); float ln = l2.x * step(abs(uv.x - .5), .5), lm = l2.y * step(abs(uv.y - .5), .5), far = max(abs(vP.x) - .5, abs(vP.y) - .65); base = mix(vec3(.022, .080, .070), vec3(.034, .120, .100), step(.5, h21(floor(vP * vec2(7., 5.)) + 4.))); base = mix(base, vec3(.60, .30, .13), max(ln, lm) * (1. - .55 * smoothstep(.1, .9, far))); vec2 pd = abs(fract(vP * vec2(13., 9.)) - .5); if (ln + lm < .01 && uv.x * (1. - uv.x) < 0. && uv.y * (1. - uv.y) < 0.) base = mix(base, vec3(.58, .40, .20), step(max(pd.x, pd.y), .22) * .8); } diffuseColor.rgb = base; }`)
      .replace('#include <opaque_fragment>', 'outgoingLight += litC * litK * 1.05;\n#include <opaque_fragment>'); };
  const q = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), m); q.rotation.x = -PI / 2; g.add(q); return { group: g, set({ row, amp, t }) { U.uRow.value = row; U.uAmp.value = amp; U.uTm.value = t; } };
}

/** the promise, painted on the desk in ivory: a small NO over a very large BATTERY. set(u): it is there from the left up to u */
function buildPaint() {
  const w = 2048, h = 1024, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; const fit = (s, px, W, ls) => { x.font = `800 ${px}px 'Barlow Condensed'`; x.letterSpacing = ls; const k = W / x.measureText(s).width; x.font = `800 ${px * k}px 'Barlow Condensed'`; return px * k; };
  const p1 = fit('BATTERY', 600, w * .965, '-2px'), cap = p1 * .70, base = h - 40; x.fillText('BATTERY', w * .018, base); fit('NO', 260, w * .165, '4px'); x.fillText('NO', w * .024, base - cap - 46); x.fillRect(w * .225, base - cap - 46 - 88, w * .748, 12);
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; const U = { uW: { value: 1 } }, m = new THREE.MeshStandardMaterial({ color: '#f3e6cd', roughness: .62, transparent: true, alphaMap: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nuniform float uW;`).replace('#include <alphamap_fragment>', '#include <alphamap_fragment>\n{ float wr = vnoise(vAlphaMapUv * vec2(420., 210.)) * .5 + vnoise(vAlphaMapUv * vec2(90., 60.)) * .5; diffuseColor.a *= mix(1., smoothstep(.16, .34, wr), .55) * smoothstep(uW * 1.1, uW * 1.1 - .1, vAlphaMapUv.x); }'); };
  const q = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 4.1), m); q.rotation.x = -PI / 2; q.position.set(0, .006, -7.35); q.receiveShadow = true; return { mesh: q, set(u) { U.uW.value = u; } };
}

// scenes/3d/Bulb.js -- "This light bulb is about to die right on time": the light bulb cartel of 1924.
//   lib/bulb.js  bulbs, filaments, the hour counter      lib/men.js   the cartel: suits with glowing bulbs for heads      lib/noir.js  black rooms
//   lib/hero.js  the desk, the bulb, the engineer        lib/cartel.js  the round table, the map, the stamp, the blackout, the boss alone
//   lib/life.js  a room through 2,000 hours, the shop, 63 bulbs     lib/works.js  the test racks, the dial, the belt, two bulbs, the level
//   lib/micro.js the wire and its atoms                  lib/late.js   the mire, the fire station, the carbon wire
// Every set returns { scene, cam(shot, t), up(shot, t), look(shot, t, cam), blur(shot, t) } and is built when a shot first needs it.
// The loop: 'last' runs everything on the clock u = t - D, 'watch' on u = t: one take through frame 0.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { loadMen } from './lib/men.js';
import { loadHuman, loadBody, Human } from './lib/human.js';
import { makeOverlay } from './lib/words.js';

// a non-finite or absurd pixel (a rare shading singularity) never becomes a black dot in a bloom halo
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const CUTS = data.shots.cuts, D = data.duration, Q = new URLSearchParams(location.search); await document.fonts.load('700 100px Gelasio');
  const A = new Proxy(data.anchors, { get: (o, k) => { if (typeof k === 'string' && !(k in o)) throw new Error('no anchor ' + k); return o[k]; } });
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const SS = Number(Q.get('ss') || 1.25), camera = new THREE.PerspectiveCamera(30, W / HH, 1, 900); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  for (const c of CUTS) if (!Number.isFinite(c[1])) throw new Error('shot without a time: ' + c[0]);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1] - 1e-6) s = c; return s[0]; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1], endOf = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const lin = (t, a, b) => clamp01((t - a) / (b - a)), soft = (u) => u * u * (3 - 2 * u), sm = (t, a, b) => soft(lin(t, a, b)), bell = (t, a, b, c, d) => sm(t, a, b) * (1 - sm(t, c, d));
  const C = (px, py, pz, tx, ty, tz, fov = 30, o = {}) => ({ pos: V3(px, py, pz), tgt: V3(tx, ty, tz), fov, ...o });
  /** one smooth curve through [time, px, py, pz, tx, ty, tz, fov]: never stops at a key (cubic Hermite, uneven times) */
  const hermite = (t, K, n) => { let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const a = K[i - 1], b = K[i], h = b[0] - a[0], u = clamp01((t - a[0]) / h), m = (k, c) => { const p = K[Math.max(0, k - 1)], q = K[Math.min(K.length - 1, k + 1)]; return (q[c] - p[c]) / (q[0] - p[0]); };
    const u2 = u * u, u3 = u2 * u, v = []; for (let c = 1; c <= n; c++) v.push((2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * m(i - 1, c) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * m(i, c)); return v; };
  const spline = (t, K, o) => C(...hermite(t, K, 7), o);
  let HU = null, BODY = null; const X = { renderer, data, A, D, startOf, endOf, lin, soft, sm, bell, C, spline, hermite, lerp, clamp01, ease, ramp, camera, SS, men: loadMen, human: async () => (HU ||= new Human(await loadHuman(), { hair: '#15100e', iris: '#4a3a30' })), body: async () => (BODY ||= await loadBody()) };

  const from = (file, fn) => async () => (await import(`./lib/${file}.js`))[fn](X);
  const build = { hero: from('hero', 'buildHero'), cartel: from('cartel', 'buildCartel'), home: from('life', 'buildHome'), shop: from('life', 'buildShop'), grid: from('life', 'buildGrid'), lab: from('works', 'buildLab'), dial: from('works', 'buildDial'), belt: from('works', 'buildBelt'), pair: from('works', 'buildPair'), level: from('works', 'buildLevel'), micro: from('micro', 'buildMicro'), tar: from('late', 'buildTar'), station: from('late', 'buildStation') };
  const NEED = { watch: 'hero', table: 'cartel', lean: 'cartel', dies: 'hero', home: 'home', shop: 'shop', grid: 'grid', map: 'cartel', stamp: 'cartel', lab: 'lab', toolate: 'lab', proud: 'hero', sooner1: 'hero', dial: 'dial', coil: 'micro', atoms: 'micro', thin: 'micro', level: 'level', belt: 'belt', compare: 'pair', private: 'cartel', tar: 'tar', blackout: 'cartel', dark: 'station', station: 'station', near: 'station', gentle: 'micro', last: 'hero' };
  const S = {}, busy = {}, set = async (n) => S[n] || (S[n] = await (busy[n] ||= build[n]())); const words = makeOverlay(ov, X);
  let active = null; const cameraFor = (s, t) => S[NEED[s]].cam(s, t);
  async function update(t, { frameT = t } = {}) {
    const s = shotAt(frameT), q = await set(NEED[s]); active = q; const c = q.cam(s, t);
    camera.fov = c.fov; camera.near = c.near ?? 1; camera.far = c.far ?? 900; camera.position.copy(c.pos); camera.up.copy(c.up || V3(0, 1, 0)); camera.lookAt(c.tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    q.up(s, t, c); q.scene.updateMatrixWorld(true); words(frameT, s, camera, q);
  }
  function look(t) { const s = shotAt(t), q = S[NEED[s]]; if (!q) return {}; const l = q.look ? q.look(s, t, q.cam(s, t)) : {}; if (l.dof) l.dof = Q.get('dof') === '0' ? undefined : { ...l.dof, max: l.dof.max * SS }; return { bloom: 0.13, bloomThreshold: 1.0, vignette: 0.32, exposure: 1.0, fadeColor: '#050102', ...l }; }
  const blurSamples = (t) => { const s = shotAt(t), q = S[NEED[s]]; return Number(Q.get('mb') || Q.get('blur') || (q && q.blur ? q.blur(s, t) : 2)); };
  window.dbg = { cam: (t) => cameraFor(shotAt(t), t), shot: shotAt, set: (n) => S[n], A, NEED, toScreen: (x, y, z) => toScreen(V3(x, y, z), camera) };
  window.shaderErrors = () => { const o = []; for (const p of renderer.info.programs) { const d = p.diagnostics; if (d && !d.runnable) o.push([p.name, (d.fragmentShader?.log || d.vertexShader?.log || d.programLog || '').slice(0, 500)]); } return o; };
  return { get scene() { return active ? active.scene : new THREE.Scene(); }, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, samples: 2, shutter: 0.5, jitter: Q.get('jit') !== '0', shadowOnce: true, grain: 0.022, vignette: 0.32, bloom: 0.13, bloomThreshold: 1.0, exposure: 1.0, dofTaps: 30, bg: '#050102' } };
}

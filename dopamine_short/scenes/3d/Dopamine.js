// scenes/3d/Dopamine.js -- "Imagine a switch inside your head": dopamine and the sense of time.
//   lib/home.js     the woman, the head that opens on a real brain with a switch in it, the clock, the eye, the ear
//   lib/brain.js    the real brain (100-micron MRI), cut open level by level down to the two dark patches
//   lib/cells.js    dopamine, the dark cells, the tree of a million connections, the light in the fibre, the release
//   lib/mouse.js    the mouse, its box with two doors, the beeps         lib/rail.js     the gap that is felt shorter or longer
//   lib/table.js    the waiting room, the evening with a friend, the cake         lib/theatre.js  the patient who is awake
// Every set returns { scene, cam(shot, t), up(shot, t, cam), look(shot, t, cam), blur(shot, t) } and is built when a shot first needs it.
// The loop: 'last' runs on the clock u = t - D and the hook on u = t: one take through frame 0. Signal colours: blue = dopamine, time flies; crimson = switched off, time drags.
import * as THREE from 'three';
import { ramp, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { buildType } from './lib/type.js';

THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const CUTS = data.shots.cuts, D = data.duration, Q = new URLSearchParams(location.search); await document.fonts.load('700 100px Gelasio');
  const A = new Proxy(data.anchors, { get: (o, k) => { if (typeof k === 'string' && !(k in o)) throw new Error('no anchor ' + k); return o[k]; } });
  const SS = +(Q.get('ss') || 1.25), camera = new THREE.PerspectiveCamera(30, W / HH, 1, 900); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  for (const c of CUTS) if (!Number.isFinite(c[1])) throw new Error('shot without a time: ' + c[0]);
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1] - 1e-6) s = c; return s[0]; };
  const st = (n) => { const c = CUTS.find((q) => q[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const lin = (t, a, b) => clamp01((t - a) / (b - a)), soft = (u) => u * u * (3 - 2 * u), sm = (t, a, b) => soft(lin(t, a, b)), bell = (t, a, b, c, d) => sm(t, a, b) * (1 - sm(t, c, d));
  const C = (px, py, pz, tx, ty, tz, fov = 30, o = {}) => ({ pos: V3(px, py, pz), tgt: V3(tx, ty, tz), fov, ...o });
  /** one smooth curve through [time, px, py, pz, tx, ty, tz, fov]: never stops at a key (cubic Hermite, uneven times) */
  const hermite = (t, K, n) => { let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const a = K[i - 1], b = K[i], h = b[0] - a[0], u = clamp01((t - a[0]) / h), m = (k, c) => { const p = K[Math.max(0, k - 1)], q = K[Math.min(K.length - 1, k + 1)]; return (q[c] - p[c]) / (q[0] - p[0]); };
    const u2 = u * u, u3 = u2 * u, v = []; for (let c = 1; c <= n; c++) v.push((2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * m(i - 1, c) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * m(i, c)); return v; };
  const spline = (t, K, o) => C(...hermite(t, K, 7), o);
  const X = { renderer, data, A, D, st, en, lin, soft, sm, bell, C, spline, hermite, lerp, clamp01, ramp, camera, SS, Q, CUTS, pal: data.palette, cache: {} };

  const from = (file, fn) => async () => (await import(`./lib/${file}.js`))[fn](X);
  const build = { home: from('home', 'buildHome'), brain: from('brain', 'buildBrain'), mole: from('cells', 'buildMolecule'), cells: from('cells', 'buildCells'), mouse: from('mouse', 'buildMouse'), rail: from('rail', 'buildRail'), wait: from('table', 'buildWait'), table: from('table', 'buildTable'), theatre: from('theatre', 'buildTheatre') };
  const NEED = { hook: 'home', flies: 'home', down: 'home', stops: 'home', mouse: 'mouse', molecule: 'mole', eye: 'home', ear: 'home', noorgan: 'home', brain: 'brain', wait: 'wait', laugh: 'table', inside: 'brain', patches: 'brain', cell: 'cells', tree: 'cells', box: 'mouse', choose: 'mouse', fibre: 'mouse', flash: 'cells', gapS: 'rail', quiet: 'cells', gapL: 'rail', theatre: 'theatre', surge: 'theatre', cake: 'table', evening: 'table', smile: 'home', last: 'home' };
  if (Q.has('only')) for (const k in NEED) if (!Q.get('only').split(',').includes(NEED[k])) NEED[k] = Q.get('only').split(',')[0];
  const S = {}, busy = {}, set = async (n) => S[n] || (S[n] = await (busy[n] ||= build[n]()));
  let active = null, blank = new THREE.Scene(); const scr = (x, y, z) => { const p = V3(x, y, z).project(camera); return [540 + 540 * p.x, 960 - 960 * p.y]; };
  const type = buildType({ ov, data, A, st, en, D, scr, X, S });
  const FREE = Q.get('cam') ? Q.get('cam').split(',').map(Number) : null;      // ?cam=px,py,pz,tx,ty,tz,fov : a look from anywhere
  const camAt = (q, s, t) => (FREE ? C(...FREE) : q.cam(s, t));
  async function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = shotAt(frameT), q = await set(NEED[s]); active = q; const c = camAt(q, s, t);
    camera.fov = c.fov; camera.near = c.near ?? 1; camera.far = c.far ?? 900; camera.position.copy(c.pos); camera.up.copy(c.up || V3(0, 1, 0)); camera.lookAt(c.tgt); if (c.roll) camera.rotateZ(c.roll); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    if (typeOnly) { q.labels?.(s, t, c); type.draw(t, s, q); return; }
    q.up(s, t, c, frameT); q.scene.updateMatrixWorld(true); q.after?.(s, t, c); if (Q.get('type') !== 'none') type.draw(t, s, q); else document.getElementById('overlay')?.style.setProperty('display', 'none');
  }
  function look(t) { const s = shotAt(t), q = S[NEED[s]]; if (!q) return {}; const l = q.look ? q.look(s, t, camAt(q, s, t)) : {}; if (l.dof) l.dof = Q.get('dof') === '0' ? undefined : { ...l.dof, max: l.dof.max * SS }; return { bloom: .05, exposure: 1.2, ...l }; }
  const blurSamples = (t) => { const s = shotAt(t), q = S[NEED[s]]; return +(Q.get('samples') || (q && q.blur ? q.blur(s, t) : 2)); };
  window.dbg = { X, S, A, NEED, shot: shotAt, camera, toScreen: (x, y, z) => toScreen(V3(x, y, z), camera) };
  window.shaderErrors = () => { const o = []; for (const p of renderer.info.programs) { const d = p.diagnostics; if (d && !d.runnable) o.push([p.name, (d.fragmentShader?.log || d.vertexShader?.log || d.programLog || '').slice(0, 500)]); } return o; };
  return { get scene() { return active ? active.scene : blank; }, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .018, vignette: .24, bloom: .05, bloomThreshold: 1.0, tone: 'neutral', samples: 2, shutter: .5, jitter: true, shadowOnce: true } };
}

// scenes/3d/Seedvault.js -- "Deep inside an Arctic mountain, humanity is storing the future of food": 24 shots, one story.
//   lib/outside.js + lib/vault.js  the real mountain, the doorway, the tunnel and the hall (path-traced light: lib/gi.js)
//   lib/field.js                   wheat that grows, ripens, burns and turns to dust
//   lib/room.js                    an ordinary seed bank: jars on shelves, then war, flood and fire
//   lib/arctic.js                  the top of the world and the seeds that travel to it
//   lib/seeds.js                   seeds close up: the spill, the foil pouch, one grain that sleeps and sprouts
//   lib/life.js                    the worker in the parka, water in the tunnel
// The loop: 'home' flies the same spline that 'dive' starts on, on the clock t - D, so the last frame runs into frame 0.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { loadGI, IU } from '/scenes/3d/lib/gi.js';
import { buildVault } from '/scenes/3d/lib/vault.js';
import { buildOutside, OU } from '/scenes/3d/lib/outside.js';
import { buildRoom, RU } from '/scenes/3d/lib/room.js';
import { buildArctic, geo, AU } from '/scenes/3d/lib/arctic.js';
import { buildWorker, buildTrolley, buildWater, buildShade, WU } from '/scenes/3d/lib/life.js';
import { buildSeeds, SU } from '/scenes/3d/lib/seeds.js';
import { buildField, FI } from '/scenes/3d/lib/field.js';

// a non-finite or absurd pixel (a rare shading singularity) never becomes a black dot in a bloom halo
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const MOOD = {
  dusk:  { sun: [0.80, 0.14, 0.44], sunC: '#FFE4CE', i: 5.4, top: '#4C4B4B', mid: '#8E8884', low: '#DCC3AA', anti: '#7E7670', amb: 0.95, fog: 1.0 },
  noon:  { sun: [0.80, 0.30, 0.46], sunC: '#FFE3C8', i: 4.6, top: '#77777A', mid: '#B8B0A8', low: '#E9D3BC', anti: '#ABA19C', amb: 1.1, fog: 0.9 },
  harvest: { sun: [-0.62, 0.20, -0.76], sunC: '#FFDAB6', i: 5.6, top: '#8C8A88', mid: '#CDBFB0', low: '#F0D3B2', anti: '#B5A696', amb: 0.95, fog: 0.75 },
  smoke: { sun: [-0.80, 0.09, -0.60], sunC: '#FFC49C', i: 2.4, top: '#3C3835', mid: '#75695F', low: '#BC977B', anti: '#574C45', amb: 0.8, fog: 2.4 },
  storm: { sun: [-0.45, 0.16, -0.88], sunC: '#D8A27C', i: 0.9, top: '#1D1A18', mid: '#40372F', low: '#76604E', anti: '#2B2521', amb: 1.5, fog: 3.0 },
  macro: { sun: [-0.62, 0.34, -0.58], sunC: '#FFD4AE', i: 5.8, top: '#4A3F37', mid: '#6A584A', low: '#7A6453', anti: '#4F4339', amb: 0.62, fog: 0 },
};

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, P = data.palette, Q = new URLSearchParams(location.search);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const SS = Number(Q.get('ss') || 1.5), camera = new THREE.PerspectiveCamera(50, W / HH, 0.05, 900);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1] - 1e-6) s = c; return s[0]; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1], endOf = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const lin = (t, a, b) => clamp01((t - a) / (b - a)), soft = (u) => u * u * (3 - 2 * u);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(ramp(t, a, a + f, ease.out), 1 - ramp(t, b - f, b, ease.inOut)));
  const mixCam = (a, b, u) => ({ pos: a.pos.clone().lerp(b.pos, u), tgt: a.tgt.clone().lerp(b.tgt, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll || 0, b.roll || 0, u) });
  const C = (px, py, pz, tx, ty, tz, fov = 50, roll = 0) => ({ pos: V3(px, py, pz), tgt: V3(tx, ty, tz), fov, roll });
  const keys = (t, K) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return mixCam(K[i - 1][1], K[i][1], (K[i][2] || soft)(lin(t, K[i - 1][0], K[i][0]))); return K[K.length - 1][1]; };
  /** one smooth curve through [time, px, py, pz, tx, ty, tz, fov]: never stops at a key (cubic Hermite, uneven times) */
  const spline = (t, K) => { let i = 1; while (i < K.length - 1 && t > K[i][0]) i++; const a = K[i - 1], b = K[i], h = b[0] - a[0], u = clamp01((t - a[0]) / h), m = (k, c) => { const p = K[Math.max(0, k - 1)], n = K[Math.min(K.length - 1, k + 1)]; return (n[c] - p[c]) / (n[0] - p[0]); };
    const u2 = u * u, u3 = u2 * u, v = []; for (let c = 1; c < 8; c++) v.push((2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * m(i - 1, c) + (3 * u2 - 2 * u3) * b[c] + (u3 - u2) * h * m(i, c)); return C(...v); };

  // ================================================================== the sets, built when a shot first needs them
  const S = {}, col = (c) => new THREE.Color(c);
  const own = () => { const sc = new THREE.Scene(); return sc; };
  const build = {
    async out() { const L = await (await fetch('/assets/layout.json')).json(); const [giT, giH, ex] = await Promise.all([loadGI('tunnel'), loadGI('hall'), buildOutside()]); const scene = own(), v = await buildVault(L, giT, giH); scene.add(v.inner, ex.group); const wk = buildWorker(giH, v.rowsH), sh = [buildShade(0.62, 0.92), buildShade(0.34, 0.34)], tr = buildTrolley(giH, v.rowsH), wat = buildWater(giT, v.rowsT); wk.group.visible = tr.visible = wat.visible = false; tr.add(sh[0]); wk.group.add(sh[1]); scene.add(wk.group, tr, wat); return { scene, sh, v, ex, L, giT, giH, wk, tr, wat }; },
    async room() { const L = await (await fetch('/assets/layout.json')).json(), scene = own(), rm = buildRoom(L, await loadGI('room')); scene.add(rm.group); return { scene, rm }; },
    async arctic() { const scene = own(), g = await buildArctic(); scene.add(g.group); return { scene, g }; },
    async seeds() { const d = await buildSeeds(renderer); return { scene: d.A, hs: d.B, gs: d.G, d }; },
    async field() { const scene = own(), f = buildField(); scene.add(f.group); const hs = own(); hs.add(f.hero); return { scene, f, hs }; },
  };
  const NEED = { spill: 'seeds', pouch: 'seeds', grain: 'seeds', globe: 'arctic', banks: 'room', shell: 'room', drown: 'room', burn: 'room', wither: 'field', aleppo: 'field', regrow: 'field', storm: 'field', harvest1: 'field' };
  const set = async (n) => (S[n] ||= await build[n]());
  const mood = (m, k = 1, m2 = null) => { const a = MOOD[m], b = MOOD[m2 || m], u = 1 - k, mx = (x, y) => col(x).lerp(col(y), u); OU.uSun.value.set(...a.sun).lerp(V3(...b.sun), u).normalize(); OU.uSunC.value.copy(mx(a.sunC, b.sunC)).multiplyScalar(lerp(a.i, b.i, u)); for (const [n, c] of [['uTop', 'top'], ['uMid', 'mid'], ['uLow', 'low'], ['uAnti', 'anti']]) OU[n].value.copy(mx(a[c], b[c])); OU.uAmb.value = lerp(a.amb, b.amb, u); OU.uFogK.value = lerp(a.fog, b.fog, u); };

  // ================================================================== cameras
  const FLY = [[-3.4, 22, 14, 128, 3, 12, -10, 46], [-1.6, 11.5, 6.0, 70, 1.4, 8.2, -4, 47], [0, 4.6, 2.3, 33.5, 0.3, 4.9, 0, 49], [1.0, 1.0, 1.85, 16.5, 0, 3.0, 0, 52], [1.62, 0.05, 1.72, 6.6, 0, 1.75, -12, 58], [2.3, 0, 1.75, -19, 0, 1.7, -40, 66], [3.12, 0.02, 1.68, -52.4, 0, 1.55, -66, 62], [3.55, 0, 1.8, -61.5, 0, 1.75, -80, 62], [4.2, 0.02, 1.95, -69, 0, 1.75, -88, 62]];
  const tz = (t) => -72.6 + 1.25 * (t - startOf('fetch'));                       // the trolley's place along the aisle
  const lookAlong = (u) => spline(u, FLY);
  /** a camera over the globe: longitude, latitude, height (100 km), looking at longitude, latitude, height */
  const O = (lo, la, h, lo2, la2, h2 = 0, fov = 42) => ({ pos: geo(lo, la, h), tgt: geo(lo2, la2, h2), fov });
  const okey = (t, o) => { const p = o.pos, q = o.tgt; return [t, p.x, p.y, p.z, q.x, q.y, q.z, o.fov]; };
  function cameraFor(s, t) {
    const a = startOf(s), b = endOf(s);
    switch (s) {
      case 'dive': return lookAlong(t);
      case 'home': return lookAlong(t - D);
      case 'wide': return keys(t, [[a - 0.2, C(-46, 30, 128, -8, 46, -60, 50)], [b + 0.2, C(-34, 21, 104, -8, 47, -60, 50), ease.linear]]);
      case 'hall': return spline(t, [[a - 0.4, 0.15, 3.35, -60.2, 0, 2.4, -78, 60], [lerp(a, b, 0.5), 0.05, 2.5, -66.5, 0, 2.1, -86, 58], [b + 0.4, -0.25, 1.55, -73.5, -1.1, 1.55, -86, 52]]);
      case 'wither': return keys(t, [[a - 0.2, C(0.55, 1.35, 3.6, 0.02, 1.05, 0, 40)], [b + 0.2, C(0.22, 1.22, 2.95, -0.02, 1.08, 0, 40), ease.linear]]);
      case 'banks': return keys(t, [[a - 0.2, C(-0.75, 1.62, 1.55, -1.6, 1.62, -1.8, 46)], [b, C(0.0, 1.50, 2.75, 0, 1.52, -1.8, 50), soft]]);
      case 'shell': { const u = t - A.war, q = u > 0 ? 0.05 * Math.exp(-u * 4) : 0; return C(q * Math.sin(u * 70), 1.50 + q * Math.sin(u * 83 + 1), 2.75, q * 2 * Math.sin(u * 61), 1.52 + q * 2 * Math.cos(u * 77), -1.8, 50, q * 0.8 * Math.sin(u * 52)); }
      case 'drown': return C(0.02 * Math.sin(t * 3), 1.78 + 0.03 * Math.sin(t * 4), 2.75, 0, 1.36, -1.8, 50, 0.02 * Math.sin(t * 2.6));
      case 'burn': return keys(t, [[a, C(0, 1.50, 2.75, 0, 1.52, -1.8, 50)], [b, C(0, 1.50, 2.35, 0, 1.55, -1.8, 50), ease.linear]]);
      case 'globe': return spline(t, [okey(a - 0.6, O(6, 38, 15, 12, 60, 0, 42)), okey(A.norway, O(9, 47, 15, 14, 67, 0, 42)), okey(A.whole, O(4, 52, 21, 14, 74, 0, 44)), okey(A.island + 0.15, O(13, 69.5, 9.5, 15.5, 78.4, 0, 42)), okey(A.pole, O(19, 61.5, 25, 17, 80.2, 0, 46)), okey(b + 0.8, O(20, 61, 27, 17, 80.4, 0, 46))]);
      case 'spill': return keys(t, [[a - 0.1, C(3.6, 5.4, 11.2, -0.3, 2.6, -0.6, 40)], [b + 0.1, C(2.1, 4.6, 9.0, -0.3, 2.3, -0.6, 40), ease.linear]]);
      case 'pouch': return spline(t, [[a - 0.5, 4.2, 17.5, 11.5, 0, 6.5, 0, 42], [A.dried, 3.4, 16.4, 13.5, 0, 6.4, 0, 42], [A.foil, 1.6, 8.6, 20.5, 0, 6.2, 0, 42], [A.minus, 0.9, 7.2, 20.0, 0, 6.2, 0, 42], [b + 0.4, 0.2, 6.6, 18.2, 0, 6.1, 0, 42]]);
      case 'grain': return spline(t, [[a - 0.5, -2.2, 0.4, 13.0, -1.9, -0.1, 0, 40], [A.slows, -2.4, 0.1, 9.2, -2.15, -0.25, 0, 40], [A.life + 0.7, -2.2, 0.4, 9.6, -1.9, -0.1, 0, 40], [A.sprout, -0.6, 1.6, 21.5, -0.55, 1.0, 0, 40], [b + 0.5, -0.4, 2.2, 24.0, -0.55, 1.6, 0, 40]]);
      case 'cutaway': return spline(t, [[a - 0.4, 24, 4.5, 6, 0, 2.6, -14, 46], [A.failed, 27, 4.8, -8, 0, 2.6, -24, 48], [A.frozen1 + 0.35, 27, 5.0, -52, 0, 3.0, -62, 48], [A.mountain2 + 0.2, 42, 9, -66, 0, 9, -68, 50], [b + 0.4, 72, 17, -78, 0, 17, -70, 50]]);
      case 'once': return keys(t, [[a - 0.2, C(0.98, 1.95, -66.75, -1.12, 1.28, -68.80, 50)], [b + 0.2, C(0.92, 1.82, -67.05, -0.92, 1.26, -68.72, 47), ease.linear]]);
      case 'fetch': { const z = tz(t); return keys(t, [[a - 0.2, C(0.62, 1.62, z + 3.7, -0.02, 1.02, z - 0.6, 46)], [b + 0.2, C(0.34, 1.42, z + 3.0, 0, 1.0, z - 0.6, 46), ease.linear]]); }
      case 'backin': return keys(t, [[a - 0.2, C(-1.02, 1.98, -68.55, 1.08, 1.28, -70.66, 50)], [b + 0.2, C(-0.90, 1.80, -68.95, 1.20, 1.27, -70.60, 46), ease.linear]]);
      case 'aleppo': return keys(t, [[a - 0.2, C(-2.6, 2.7, 2.4, 1, 9, -80, 46)], [b + 0.2, C(1.4, 1.75, -0.6, 7, 9.5, -80, 34), ease.linear]]);
      case 'regrow': return keys(t, [[a - 0.2, C(0.0, 0.62, 0.55, 0, 0.55, -8, 50)], [b + 0.2, C(0.0, 1.22, 0.25, 0, 0.98, -8, 50)]]);
      case 'storm': return keys(t, [[a - 0.2, C(-0.5, 1.25, 0.9, 0, 1.9, -12, 50)], [b + 0.2, C(-0.15, 0.55, 0.45, 0, 0.75, -12, 50)]]);
      case 'harvest1': return keys(t, [[a - 0.2, C(-0.15, 0.48, 0.45, 0, 0.62, -12, 50)], [b + 0.2, C(0.15, 1.35, 0.1, 0, 1.3, -12, 52)]]);
      case 'thaw': return keys(t, [[a - 0.2, C(-9, 2.2, 27, 1.5, 6.4, 0, 48)], [b + 0.2, C(-6.5, 1.8, 24, 1.0, 5.6, 0, 48)]]);
      case 'leak': return spline(t, [[a - 0.4, 0.35, 1.45, -20.5, 0, 1.25, -4, 62], [A.ran, 0.15, 0.95, -19.4, 0, 1.05, -4, 62], [b + 0.4, -0.25, 0.42, -18.2, 0.05, 0.62, -8, 60]]);
      case 'lining': return spline(t, [[a - 0.4, 0, 1.7, -5.5, 0, 1.75, -30, 62], [b + 0.4, 0, 1.75, -13, 0, 1.75, -40, 60]]);
      default: return C(0, 1.7, -60, 0, 1.7, -80, 60);
    }
  }

  // ================================================================== overlays
  const el = {
    doom: ov.el('DOOMSDAY<br>VAULT', 't xl2'), svk: ov.el('SVALBARD, NORWAY', 't sub'), mil: ov.el('1.4 MILLION', 't title brn'), pk: ov.el('PACKETS OF SEEDS', 't mid2 brn'),
    tho: ov.el('OVER 1,000', 't title'), thos: ov.el('OTHER SEED BANKS', 't mid2'), war: ov.el('WAR', 't xl2'), flo: ov.el('FLOOD', 't xl2'), fir: ov.el('FIRE', 't xl2'),
    y08: ov.el('2008', 't xl2'), nor: ov.el('NORWAY', 't pill'), svl: ov.el('SVALBARD', 't pill'), svl2: ov.el('SVALBARD', 't pill'), nor2: ov.el('NORWAY', 't pill'), npl: ov.el('NORTH POLE', 't pill'), wrm: ov.el('WARMING ALMOST<br>4 TIMES FASTER<i>THAN THE WORLD AVERAGE</i>', 't mid2 plq'), bkp: ov.el('A BACKUP FOR<br>THE WHOLE WORLD', 't mid2'), hlf: ov.el('HALFWAY TO<br>THE POLE', 't mid2 plq'),
    dry: ov.el('DRIED', 't title plq'), sea: ov.el('SEALED IN FOIL', 't mid2 plq'), deg: ov.el('20 \u00b0C', 't xl2 plq'), emb: ov.el('THE LIVING PART', 't sub ink'), slo: ov.el('LIFE SLOWS DOWN', 't mid2'), yr: ov.el('0 YEARS', 't title'), est: ov.el('ESTIMATE FOR SOME CROPS', 't pill'),
    fr: ov.el('FROZEN ROCK<i>\u22123 to \u22124 \u00b0C ALL YEAR</i>', 't mid plq'), frt: ov.el('\u22123 to \u22124 \u00b0C ALL YEAR', 't sub'), pf: ov.el('POWER FAILURE', 't mid plq'), cutp: ov.el('CUTAWAY, TUNNEL SHORTENED', 't pill'),
    y15: ov.el('2015<i>FIRST SEEDS TAKEN OUT</i>', 't title plq'), y15s: ov.el('FIRST SEEDS TAKEN OUT', 't small brn'), syr: ov.el('SYRIA', 't title'), syrs: ov.el('SEED BANK NEAR ALEPPO', 't sub'), leb: ov.el('LEBANON<br>AND MOROCCO', 't mid2 brn'), y17: ov.el('FRESH SEEDS<i>SENT BACK FROM 2017</i>', 't mid plq'),
    y16: ov.el('2016', 't title brn'), y16s: ov.el('THE WATER NEVER<br>REACHED THE SEEDS', 't mid2 brn'), reb: ov.el('REBUILT<br>WATERTIGHT', 't mid brn'), fh: ov.el('THE FIRST HARVEST', 't mid2 brn'),
  };
  const way = ov.line('#F8F3EA', 5), dots = [0, 1, 2].map((i) => ov.dot(i === 1 ? '#CB9468' : '#F8F3EA', i === 1 ? 15 : 11)); way.setAttribute('stroke-dasharray', '2 14'); const lead = ov.line('#F8F3EA', 4), X_emb = V3(-0.34 * 11.5 * 0.60, -0.165 * 11.5 * 0.24, 0);
  const put = (k, x, y, o, anchor = 'c', dy = 0) => { ov.place(el[k], x, y, { anchor, opacity: o, dy }); };
  function overlays(t) {
    const s = shotAt(t), rise = (o) => 26 * (1 - o); for (const k in el) el[k].style.opacity = 0; way.setAttribute('opacity', 0); lead.setAttribute('opacity', 0); for (const d of dots) d.setAttribute('opacity', 0);
    const T = (k, a, b, x, y, f) => { const o = fadeWin(t, a, b, f); if (o > 0) put(k, x, y, o, 'c', rise(o)); return o; };
    if (s === 'wide') { T('doom', A.doomsday - 0.3, endOf(s) - 0.02, 540, 420, 0.22); T('svk', A.vaultw, endOf(s) - 0.02, 540, 590); }
    if (s === 'hall') { T('mil', A.million - 0.15, endOf(s) - 0.05, 540, 400, 0.2); T('pk', A.packets - 0.1, endOf(s) - 0.05, 540, 515); }
    if (s === 'banks') { T('tho', A.thousand - 0.15, A.some + 0.5, 540, 400); T('thos', A.banks - 0.35, A.some + 0.5, 540, 510); }
    if (s === 'shell') T('war', A.war - 0.02, endOf(s) + 1, 540, 420, 0.08); if (s === 'drown') T('flo', A.floods - 0.02, endOf(s) + 1, 540, 420, 0.08); if (s === 'burn') T('fir', A.fire - 0.02, endOf(s) + 1, 540, 420, 0.08);
    if (s === 'globe') { T('y08', A.y2008 - 0.1, A.backup - 0.25, 540, 400, 0.18); T('bkp', A.backup - 0.15, A.island - 0.35, 540, 410); T('hlf', A.halfway - 0.1, endOf(s) - 0.02, 540, 410);
      const lab = (k, lo, la, a, b, dy = -40) => { const o = fadeWin(t, a, b), p = toScreen(geo(lo, la, 0), camera), w = el[k].offsetWidth / 2 + 40; if (o > 0 && p.front && p.y > 560 && p.y < 1320) put(k, Math.min(1080 - w, Math.max(w, p.x)), p.y + dy, o); };
      lab('nor', 12, 65, A.norway, A.whole + 0.3, 0); lab('svl', 16.5, 78.3, A.whole, A.halfway - 0.1, -110);
      // the way from the north of Norway to the Pole, with the island in the middle of it
      const o = fadeWin(t, A.halfway - 0.15, endOf(s) - 0.02); if (o > 0) { const u = ease.inOut(lin(t, A.halfway - 0.1, A.pole + 0.05)), pts = []; for (let i = 0; i <= 40; i++) { const k = i / 40 * u, la = 70.4 + (90 - 70.4) * k, p = toScreen(geo(la < 78.24 ? lerp(24, 15.5, (la - 70.4) / 7.84) : 15.5, Math.min(la, 89.95), 0.02), camera); pts.push(`${p.x.toFixed(1)},${p.y.toFixed(1)}`); } way.setAttribute('points', pts.join(' ')); way.setAttribute('opacity', o);
        [[24, 70.4, 'nor2', 0.02, 'l'], [15.5, 78.24, 'svl2', 0.42, 'l'], [15.5, 89.9, 'npl', 0.96, 'l']].forEach(([lo, la, k, at0, an], i) => { const p = toScreen(geo(lo, la, 0.02), camera), oo = o * clamp01((u - at0) * 12); dots[i].setAttribute('cx', p.x); dots[i].setAttribute('cy', p.y); dots[i].setAttribute('opacity', oo); if (oo > 0) put(k, Math.min(p.x + 34, 1040 - el[k].offsetWidth), p.y + (i === 2 ? -44 : 0), oo, an); }); } }
    if (s === 'pouch') { T('dry', A.dried - 0.12, A.sealed - 0.1, 540, 400, 0.18); T('sea', A.sealed - 0.02, A.minus - 0.25, 540, 400, 0.18); const o = fadeWin(t, A.minus - 0.15, endOf(s) - 0.02); if (o > 0) { const v = Math.round(lerp(20, -18, ease.inOut(lin(t, A.minus - 0.1, A.minus + 0.75)))); el.deg.innerHTML = `${v < 0 ? '\u2212' : ''}${Math.abs(v)} \u00b0C`; put('deg', 540, 400, o); } }
    if (s === 'grain') { const o = fadeWin(t, startOf(s) + 0.25, A.slows - 0.05), p = toScreen(X_emb, camera); if (o > 0) { put('emb', p.x + 60, p.y + 330, o); lead.setAttribute('points', `${p.x + 60},${p.y + 296} ${p.x},${p.y + 20}`); lead.setAttribute('opacity', o); } T('slo', A.slows - 0.05, A.life + 0.95, 540, 400); const o2 = fadeWin(t, A.life + 1.05, endOf(s) - 0.02); if (o2 > 0) { el.yr.innerHTML = `${Math.round(1000 * lin(t, A.life + 1.05, A.sprout + 0.35) ** 1.4 / 10) * 10}`.replace('1000', '1,000') + ' YEARS'; put('yr', 540, 390, o2); } T('est', A.sprout - 0.2, endOf(s) - 0.02, 540, 1600); }
    if (s === 'cutaway') { T('pf', A.failed - 0.35, A.frozen1 + 0.5, 540, 400); T('fr', A.mountain2, endOf(s) - 0.03, 540, 400); T('cutp', startOf(s) + 0.2, endOf(s) - 0.03, 540, 1600); }
    if (s === 'once') { T('y15', A.worked - 0.2, endOf(s) - 0.02, 540, 400); }
    if (s === 'aleppo') { T('syr', A.warcut, endOf(s) - 0.02, 540, 380); T('syrs', A.warcut + 0.3, endOf(s) - 0.02, 540, 480); }
    if (s === 'regrow') T('leb', A.grew, endOf(s) + 0.1, 540, 400, 0.2);
    if (s === 'backin') T('y17', A.sent + 0.2, endOf(s) - 0.02, 540, 410);
    if (s === 'thaw') T('wrm', A.warming - 0.45, endOf(s) - 0.02, 540, 390);
    if (s === 'leak') { T('y16', A.y2016 - 0.1, A.ran + 0.75, 540, 400); T('y16s', A.ran + 0.8, endOf(s) - 0.02, 540, 420); }
    if (s === 'lining') T('reb', A.rebuilt - 0.1, endOf(s) - 0.02, 540, 410);
    if (s === 'harvest1') T('fh', A.firsth, endOf(s) - 0.02, 540, 400);
  }

  // ================================================================== one frame
  let cur = null, LK = {};
  const M4 = new THREE.Matrix4(), MOVED = [1163, 1775, ...Array.from({ length: 12 }, (_, i) => 1156 + (i < 7 ? i : i + 1))];
  async function update(t, { sub = false, frameT = t } = {}) {
    const s = shotAt(frameT), a = startOf(s), b = endOf(s), c = cameraFor(s, t), n = NEED[s] || 'out', X = await set(n); cur = X.scene;
    camera.fov = c.fov; camera.up.set(Math.sin(c.roll || 0), Math.cos(c.roll || 0), 0); camera.position.copy(c.pos); if (s === 'globe') camera.up.copy(c.pos).add(V3(0, 63.71, 0)).normalize(); camera.lookAt(c.tgt);
    LK = { exposure: 1, bloom: 0.14 }; const tw = s === 'home' ? t - D : t; OU.uT.value = tw; OU.uCloudT.value = tw * 0.006;
    if (n === 'out') {
      const { v, ex } = X, z = c.pos.z, inside = clamp01((5.5 - z) / 15), only = ['hall', 'once', 'fetch', 'backin', 'leak', 'lining'].includes(s); camera.near = inside > 0.5 || s === 'cutaway' ? 0.06 : 0.12; camera.far = only ? 140 : 45000;
      IU.uCut.value = s === 'cutaway' ? 0 : 1e3; ex.face.visible = s === 'cutaway'; ex.group.visible = !only; v.inner.visible = s !== 'wide' && s !== 'thaw'; OU.uFace.value = 1; OU.uVein.value = 0; OU.uSnowAdd.value = 0; OU.uGlow.value = 1; OU.uOpen.value = (s === 'dive' && t > 0.8) || s === 'cutaway' || s === 'leak' ? 1 : 0; IU.uTime.value = t; IU.uDark.value = -1e3; IU.uDim.value = 0.1; IU.uGain.value = 1; IU.uFrost.value = 1; IU.uHaze.value = 0.010; v.lining.visible = false; ex.flakes.visible = !only && inside < 0.9;
      ex.FU.uH.value = HH * SS / 2 / Math.tan(c.fov * Math.PI / 360); ex.FU.uAmt.value = 1;
      const u = s === 'home' ? t - D : t; ex.setOuter(s === 'dive' ? ramp(t, 0.72, 1.5, ease.inOut) : s === 'leak' ? 1 : 0); v.setDoor(s === 'dive' ? ramp(t, 2.86, 3.30, ease.out) : s === 'cutaway' ? 0 : 1); v.update(t);
      if (s === 'dive' || s === 'home') { mood('dusk'); LK.exposure = lerp(1.25, 0.34, soft(inside)); OU.uGlow.value = 1.9; } else if (s === 'wide') { mood('dusk'); LK.exposure = 1.25; OU.uGlow.value = 2.4; } else if (s === 'thaw') { mood('noon'); LK.exposure = 1.0; OU.uSnowAdd.value = -1.7 * lin(t, a - 0.1, b + 0.1); ex.FU.uAmt.value = 0; } else if (s === 'cutaway') { mood('dusk'); LK.exposure = lerp(0.42, 0.85, ramp(t, A.failed, A.frozen1 + 0.6)); } else LK.exposure = 0.33; if (s === 'leak') { mood('noon'); LK.exposure = 0.43; }
      if (s === 'cutaway') { IU.uDark.value = lerp(-4, 95, lin(t, A.failed, A.frozen1 + 0.35)); IU.uDim.value = 0.10; OU.uFace.value = 1 - ramp(t, A.failed, A.frozen1 + 0.3); OU.uVein.value = 1.15 * ramp(t, A.frozen1, A.mountain2 + 0.6); OU.uGlow.value = 1 - 0.95 * ramp(t, A.failed - 0.05, A.failed + 0.15); }
      if (s === 'lining') { v.lining.visible = true; IU.uRing.value = lerp(8, 34, soft(lin(t, a + 0.1, A.keep + 0.1))); }
      const { wk, tr, wat } = X, B = X.L.boxes; ex.group.visible = !only || s === 'leak'; v.endWall.visible = s === 'leak' || s === 'thaw'; wk.group.visible = ['once', 'fetch', 'backin'].includes(s); tr.visible = s === 'fetch'; wat.visible = s === 'leak'; for (const i of MOVED) v.setBox(i, v.boxHome(i));
      if (s === 'once') { // both hands on the box, and it slides out into the aisle
        const i = 1163, o = 0.52 * soft(lin(t, A.worked - 0.12, b + 0.1)), x = B[i][0] + o, y = B[i][1] + 0.012 * Math.sin(Math.min(1, o / 0.12) * 3.1416), z = B[i][2]; v.setBox(i, M4.compose(V3(x, y, z), new THREE.Quaternion(), V3(1, 1, 1))); const f = V3(-1, 0, 0);
        const px = -0.70 + o * 0.86, st = (x0, u0, u1) => { const u = lin(o / 0.52, u0, u1); return { x: px - (x0 + 0.447 * soft(u)), y: 0.05 * Math.sin(Math.PI * u), pitch: -0.25 * Math.sin(Math.PI * u) }; };
        wk.pose({ pos: V3(px, 0, z), yaw: Math.PI, hips: [0.95, -0.02], lean: 0.24 - o * 0.30, elbow: 0.35, hands: [V3(x + 0.215, y + 0.01, z + 0.222), V3(x + 0.215, y + 0.01, z - 0.222)], palm: [f, f], grip: [V3(0, 1, 0), V3(0, 1, 0)], look: [0, -0.32], feet: [st(-0.84, 0.45, 1), st(-0.50, 0.05, 0.6)] }); }
      if (s === 'fetch') { const z = tz(t); tr.position.set(0, 0, z); tr.rotation.y = 0; const q = new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -Math.PI / 2); MOVED.slice(2).forEach((i, k) => { const c2 = k % 2, r = Math.floor(k / 2) % 3, d = Math.floor(k / 6); v.setBox(i, M4.compose(V3((c2 - 0.5) * 0.415 + 0.004 * Math.sin(k * 7), 0.352 + r * 0.279, z + 0.33 - d * 0.64), q, V3(1, 1, 1))); });
        const ph = (t - a) * 1.25 / 0.60, w = wk.walk(ph, 0.62), hz = z - 0.68; wk.pose({ pos: V3(0, 0, hz - 0.50), yaw: -Math.PI / 2, hips: [0.935 + w.bob, 0], lean: 0.13, twist: 0.05 * Math.sin(ph * Math.PI), hands: [V3(0.23, 1.090, hz - 0.030), V3(-0.23, 1.090, hz - 0.030)], bar: true, elbow: 0.22, palm: [V3(0, -0.25, 1).normalize(), V3(0, -0.25, 1).normalize()], grip: [V3(-1, 0, 0), V3(1, 0, 0)], look: [0.10 * Math.sin((t - a) * 1.7), -0.05], feet: w.feet }); }
      if (s === 'backin') { const i = 1775, o = 0.50 * (1 - soft(lin(t, a - 0.1, A.back + 0.15))), x = B[i][0] - o, y = B[i][1] + 0.010 * Math.min(1, o / 0.1), z = B[i][2]; v.setBox(i, M4.compose(V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI), V3(1, 1, 1))); const f = V3(1, 0, 0), off = soft(lin(t, A.back + 0.2, b + 0.3));
        const px = 0.58 - o * 0.84 - off * 0.04, st = (x0, u0, u1) => { const u = lin(1 - o / 0.5, u0, u1); return { x: x0 - 0.42 * (1 - soft(u)) - px, y: 0.05 * Math.sin(Math.PI * u), pitch: -0.25 * Math.sin(Math.PI * u) }; };
        wk.pose({ pos: V3(px, 0, z), yaw: 0, hips: [0.95, 0], lean: 0.24 - o * 0.30 - off * 0.08, elbow: 0.35, hands: [V3(x - 0.225 - off * 0.20, y + 0.01 - off * 0.16, z - 0.222 - off * 0.02), V3(x - 0.225 - off * 0.20, y + 0.01 - off * 0.16, z + 0.222 + off * 0.02)], palm: [f, f], grip: [V3(0, 1, 0), V3(0, 1, 0)], look: [0, -0.32], feet: [st(0.70, 0.40, 0.95), st(0.40, 0.0, 0.55)] }); }
      if (s === 'leak') { const k = lin(t, a - 0.5, A.ran + 1.0), fz = lin(t, A.ran + 0.55, b + 0.1); WU.uF.value = 2 + 14.9 * (1 - (1 - k) ** 1.7); WU.uIceF.value = lerp(19, 3, soft(fz)); WU.uWt.value = t < A.ran + 0.55 ? t : A.ran + 0.55 + 0.5 * (1 - Math.exp(-(t - A.ran - 0.55) / 0.5)); }
      LK.ao = inside > 0.5 && !(s === 'dive' && t > 1.7 && t < 3.0) ? { radius: 0.35, strength: 1 } : s === 'cutaway' ? { radius: 0.9, strength: 0.9 } : null;   // outdoors the depth buffer is too coarse for it (bands)
    }
    if (n === 'arctic') { camera.near = 0.1; camera.far = 1500; AU.uAH.value = HH * SS / Math.tan(c.fov * Math.PI / 360) / 2; AU.uLand.value = ramp(t, A.norway - 0.2, A.backup); AU.uThin.value = 1 - 0.80 * ramp(t, A.whole + 0.3, A.island + 0.1); X.g.update(t, 1.15 * lin(t, A.norway, A.whole + 0.9), c.pos); LK.exposure = 1.0; LK.bloom = 0.16; }
    if (n === 'seeds') { const { d } = X; camera.near = 0.3; camera.far = 220; SU.uT.value = t; LK.ao = { radius: 0.5, strength: 1.1 };
      if (s === 'spill') { d.spillS.set(30 + (t - a) * 40); LK.exposure = 1.0; LK.dof = { focus: c.pos.distanceTo(V3(0, 1.8, 0.8)), range: 9, max: 10 }; }
      if (s === 'pouch') { cur = d.B; const f = 48 + (t - a) * 56, seal = ramp(t, A.sealed - 0.45, A.sealed + 0.02); d.pourS.set(f, (q) => q[1] < 6.4 || (q[1] < 10.6 && (Math.abs(q[2]) > 1.25 || Math.abs(q[0]) > 2.9))); d.pourS.group.visible = seal < 0.98; d.setPouch(seal); SU.uCold.value = lin(t, A.minus - 0.55, b + 0.2); const bk = ramp(t, A.sealed - 0.55, A.sealed) * (1 - ramp(t, A.sealed + 0.16, A.sealed + 0.6)); for (const m of d.bars) { m.position.set(0, 9.75, m.userData.s * lerp(3.4, 0.40, bk)); m.visible = bk > 0.01 && (m.userData.s < 0 || bk > 0.5); } LK.exposure = 1.0; LK.dof = { focus: c.pos.distanceTo(V3(0, 7, 1.2)), range: 16, max: 7 }; }
      if (s === 'grain') { cur = d.G; const sp = lin(t, A.sprout - 0.15, b + 0.1), cold = soft(lin(t, A.slows - 0.1, A.life + 1.0)) * (1 - soft(lin(t, A.sprout - 0.5, A.sprout + 0.2))); SU.uCold.value = cold; SU.uSnow.value = cold; const w = 6.5, t0 = A.slows - 0.1, tau = 0.55; SU.uPh.value = t < t0 ? w * (t - a) : w * (t0 - a) + w * tau * (1 - Math.exp(-(t - t0) / tau)) + 7 * Math.max(0, t - A.sprout + 0.4); SU.uLive.value = lerp(1, 0.10, soft(lin(t, t0, t0 + 1.6))) + 0.9 * soft(lin(t, A.sprout - 0.5, A.sprout + 0.1)); d.setSprout(ease.out(sp)); LK.exposure = 1.0; LK.ao = { radius: 0.6, strength: 0.8 }; }
    }
    if (n === 'room') {
      const { rm } = X; camera.near = 0.05; camera.far = 30; IU.uTime.value = t; IU.uDark.value = -1e3; IU.uFrost.value = 0; IU.uHaze.value = 0.012; IU.uGain.value = 1; RU.uFT.value = t; RU.uSun.value = 1; RU.uFlash.value = 0; RU.uFire.value = 0; RU.uDustA.value = 0; RU.uRH.value = HH * SS / 2 / Math.tan(c.fov * Math.PI / 360);
      rm.water.visible = s === 'drown'; rm.flames.visible = rm.sparks.visible = s === 'burn'; rm.grit.visible = s === 'shell'; LK.exposure = 1.75; LK.ao = { radius: 0.16, strength: 1 };
      if (s === 'banks') { rm.pose('rest', 0); LK.exposure = 2.15; }
      if (s === 'shell') { const u = Math.max(0, t - A.war + 0.02); rm.pose('shell', u * 0.9); rm.grit.material.uniforms.uK.value = u; RU.uFlash.value = u > 0 ? Math.exp(-u * 7) * 1.6 : 0; RU.uDustA.value = 1 - Math.exp(-u * 4); IU.uHaze.value = 0.012 + 0.022 * (1 - Math.exp(-u * 3)); RU.uSun.value = 0.55; IU.uGain.value = 0.8; LK.exposure = 1.5; }
      if (s === 'drown') { const wy = lerp(0.70, 1.42, lin(t, a - 0.1, b + 0.1)); rm.water.position.y = wy; rm.pose('drown', 1, t, wy); IU.uGain.value = 0.8; RU.uSun.value = 0.5; LK.exposure = 1.75; }
      if (s === 'burn') { RU.uFire.value = lerp(0.45, 1.0, lin(t, a, b)); IU.uGain.value = 0.16; RU.uSun.value = 0.05; rm.pose('rest', 0); LK.exposure = 0.62; LK.bloom = 0.20; IU.uHaze.value = 0.02; }
    }
    if (n === 'field') {
      const { f } = X; OU.uOpen.value = 0; OU.uFace.value = 1; OU.uVein.value = 0; OU.uSnowAdd.value = 0; camera.near = 0.05; camera.far = 40000; FI.uGrey.value = 0; FI.uBurn.value = 0; FI.uFire.value = 0; FI.uWind.value = 1; FI.uLit.value = 1; OU.uGlow.value = 0; f.bank.visible = s === 'aleppo'; f.smoke.visible = s === 'aleppo' || s === 'storm'; f.peaks.visible = s === 'regrow' || s === 'harvest1'; f.hills.visible = s !== 'storm'; f.stubble.visible = s === 'storm'; LK.bloom = 0.16; LK.ao = { radius: 0.12, strength: 0.8 };
      if (s === 'wither') { cur = X.hs; mood('macro'); FI.uDust.value = lin(t, A.croplost - 0.30, b + 0.95); f.hero.userData.pts.material.uniforms.uH.value = HH * SS / 2 / Math.tan(c.fov * Math.PI / 360); LK.exposure = 1.15; LK.ao = { radius: 0.10, strength: 1 }; LK.dof = { focus: c.pos.distanceTo(V3(0.1, 1.05, 0)), range: 0.8, max: 9 }; }
      if (s === 'aleppo') { mood('smoke'); FI.uGrow.value = 0.94; FI.uGrey.value = 0.35; FI.uW.value = 1 - ramp(t, A.warcut + 0.1, A.warcut + 0.9); FI.uFire.value = 1; LK.exposure = 1.25; }
      if (s === 'regrow') { mood('harvest'); FI.uGrow.value = lerp(0.08, 1, lin(t, a - 0.05, b - 0.1) ** 0.9); LK.exposure = 1.0; }
      if (s === 'storm') { mood('storm'); FI.uGrow.value = 0; FI.uBurn.value = 1; FI.uFire.value = 1.0; LK.exposure = 2.3; }
      if (s === 'harvest1') { mood('harvest'); const g = lin(t, a, b - 0.15); FI.uGrow.value = lerp(0.03, 1, g ** 0.85); FI.uBurn.value = 1 - ramp(t, a, a + 0.9); LK.exposure = lerp(0.8, 1.0, g); }
      const gn = FI.uGrow.value > 0.01; for (const m of [...f.near, ...f.mid, f.far]) m.visible = gn;
    }
    camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    if (!sub) overlays(t);
  }
  window.dbg = { A, S, cam: (t) => cameraFor(shotAt(t), t), renderer, FI, OU, IU };
  window.shaderErrors = () => { const out = []; for (const k in S) for (const sc of [S[k].scene, S[k].hs, S[k].gs]) sc?.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 700)); } }); return out; };
  return {
    get scene() { return cur; }, camera, update,
    post: { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.020, vignette: 0.30, exposure: 1, bloom: 0.14, bloomThreshold: 1.05, bg: P.bg },
    blurSamples(t) { if (Q.has('blur')) return Number(Q.get('blur')); const s = shotAt(t); if (s === 'dive') return t < 0.9 ? 2 : t < 1.5 ? 4 : t < 3.3 ? 8 : 4; if (s === 'spill') return 8; if (s === 'shell') return 4; if (s === 'pouch') return t < A.sealed ? 6 : 1; return ['drown', 'burn', 'globe', 'fetch', 'regrow', 'harvest1', 'home', 'hall', 'lining'].includes(s) ? 2 : 1; },
    look: () => LK,
  };
}

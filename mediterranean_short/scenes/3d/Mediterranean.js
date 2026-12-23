// scenes/3d/Mediterranean.js -- "Six million years ago the Mediterranean Sea dried up": five sets, one story.
//   lib/globe.js   the real relief from orbit, with a sea level that moves   (hook, gate, shut, fill, end)
//   lib/breach.js  the flood through Gibraltar, from a shallow-water run     (pour, flood)
//   lib/desert.js  the salt floor, a brine lake and an island as a mountain  (desert)
//   lib/nile.js    a block of Egypt: canyon, burial, Cairo                   (nile)
//   lib/drill.js   the 1970 drill ship over a cut-open sea                   (drill)
// The loop: in 'end' the strait closes and the sea starts to sink; frame 0 is the same camera and the same falling sea.
import * as THREE from 'three';
import { ramp, ease, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { mulberry } from '/scenes/3d/lib/common.js';
import { buildGlobe, geo, GU } from '/scenes/3d/lib/globe.js';
import { buildBreach, BU } from '/scenes/3d/lib/breach.js';
import { buildDesert, DU, SHORE } from '/scenes/3d/lib/desert.js';
import { buildNile, NU, DEEP } from '/scenes/3d/lib/nile.js';
import { buildDrill, RU, FLOOR, SALT0, SALT1 } from '/scenes/3d/lib/drill.js';
import { buildPeople, walkPose, SKIN } from '/scenes/3d/lib/human.js';
import { buildRobe, RBU } from '/scenes/3d/lib/robe.js';
import { buildPuffs } from '/scenes/3d/lib/fx.js';

// a non-finite or absurd pixel (a rare shading singularity) never becomes a black dot in a bloom halo
THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );',
  'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(48.)), diffuseColor.a);');
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts, P = data.palette;
  const Q = new URLSearchParams(location.search);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const SS = Number(Q.get('ss') || 1.5);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, W / HH, 0.05, 900);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1] - 1e-6) s = c; return s[0]; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1];
  const endOf = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const lin = (t, a, b) => clamp01((t - a) / (b - a)), soft = (u) => u * u * (3 - 2 * u);
  const fadeWin = (t, a, b, f = 0.25) => Math.max(0, Math.min(ramp(t, a, a + f, ease.out), 1 - ramp(t, b - f, b, ease.inOut)));

  const [globe, breach] = await Promise.all([buildGlobe(), buildBreach()]);
  const desert = buildDesert(), nile = buildNile(), drill = buildDrill();
  scene.add(globe.group, breach.group, desert.group, nile.group, drill.group);
  const sun = new THREE.DirectionalLight('#FFE0B0', 3.0), hemi = new THREE.HemisphereLight('#A9C0D4', '#8C7A62', 1.3); scene.add(sun, sun.target, hemi);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); { const c = sun.shadow.camera; c.left = c.bottom = -8; c.right = c.top = 8; c.near = 1; c.far = 60; } sun.shadow.normalBias = 0.02; sun.shadow.bias = -0.0004;
  // the traveller
  const ppl = buildPeople(1, 3), robe = buildRobe(); scene.add(ppl.group, robe.group);
  ppl.dress(0, { coat: '#7A3A1C', trousers: '#4A3A2A', boot: '#3A2416', skin: SKIN[2], hair: '#1A120C', beard: null, hat: 'turban', hatC: '#E6DCC6', collar: null });
  // water rising off the hot sea
  const vap = buildPuffs(420, { name: 'vapour' }); globe.group.add(vap.mesh);
  const vr = mulberry(9), VP = []; while (VP.length < 420) { const lo = -4 + vr() * 26, la = 32 + vr() * 11; if (globe.heightAt(lo, la) < -400 && !(lo < 1 && la > 38.3) && !(lo > 12 && la > 40.5)) VP.push([lo, la, vr(), 2.2 + vr() * 1.6, vr()]); }

  // ================================================================== clocks
  const U0 = -2.8, UL = 8.0, LOW = -2550;
  const drain = (u) => LOW * soft(lin(u, U0, U0 + UL));                                   // the hook's falling sea, and the end's
  const level = (t) => { const s = shotAt(t);
    if (s === 'hook') return drain(t);
    if (s === 'shut') return -1150 * soft(lin(t, A.sank - 0.1, A.dropped + 0.3)) - 1400 * soft(lin(t, A.dropped - 0.1, endOf('shut') + 0.25));
    if (s === 'fill') return LOW * (1 - lin(t, startOf('fill') - 0.2, A.twoyears + 0.3) ** 0.85);
    if (s === 'end') return drain(t - D);
    return 0; };
  const gateAt = (t) => { const s = shotAt(t); if (s === 'hook') return 1; if (s === 'shut') return ramp(t, A.moving + 0.1, A.shutw + 0.25); if (s === 'end') return ramp(t, A.ifdoor + 0.35, A.closed + 0.45); return 0; };
  const BITY = (t) => t < A.bored ? 2 : t < A.found ? lerp(-0.5, FLOOR - 0.3, soft(lin(t, A.bored - 0.35, A.seafloor + 0.15))) + (SALT0 - FLOOR - 0.6) * soft(lin(t, A.seafloor + 0.15, A.found + 0.1)) : lerp(SALT0 - 0.9, SALT0 - 4.2, soft(lin(t, A.saltw, A.layer + 0.6)));

  // ================================================================== cameras
  const mixCam = (a, b, u) => ({ pos: a.pos.clone().lerp(b.pos, u), tgt: a.tgt.clone().lerp(b.tgt, u), fov: lerp(a.fov, b.fov, u) });
  const keys = (t, K) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return mixCam(K[i - 1][1], K[i][1], (K[i][2] || soft)(lin(t, K[i - 1][0], K[i][0]))); return K[K.length - 1][1]; };
  const C = (px, py, pz, tx, ty, tz, fov) => ({ pos: V3(px, py, pz), tgt: V3(tx, ty, tz), fov });
  /** a camera over the globe: longitude, latitude, altitude (100 km) -> looks at longitude, latitude */
  const O = (lo, la, al, lo2, la2, fov = 40) => ({ pos: geo(lo, la, al / 11 * 1e5), tgt: geo(lo2, la2), fov });
  const START = O(-12.6, 33.6, 8.8, 8, 38), S1 = O(-9.4, 34.6, 7.2, 8, 37.6);
  const push = (t) => mixCam(START, S1, lin(t, -3, 6.6) );                                   // one steady push through the loop point
  const walkZ = (t) => 3.0 - 1.22 * (t - startOf('desert'));
  function cameraFor(s, t) {
    const a = startOf(s), b = endOf(s);
    switch (s) {
      case 'hook': return mixCam(push(t), O(-7.7, 35.0, 1.9, -3.4, 36.6, 40), ramp(t, A.until1 - 0.5, b + 0.3));
      case 'pour': return keys(t, [[a - 0.3, C(103, 5.6, 47.5, 63, 0.6, 57.6, 44)], [b + 0.3, C(86, 3.6, 52.6, 62, 0.2, 57.4, 42), ease.out]]);
      case 'gate': return keys(t, [[a - 0.3, O(-9.0, 34.9, 1.9, -3.6, 36.4)], [A.ocean, O(-9.6, 34.5, 2.7, -2.6, 36.7)], [b + 0.3, O(-9.2, 33.8, 5.6, 4, 38.6)]]);
      case 'shut': return keys(t, [[a - 0.3, O(-8.2, 34.9, 1.8, -2.8, 36.9)], [A.shutw + 0.2, O(-7.8, 35.0, 1.6, -2.8, 36.9)], [A.dropped, O(-5.0, 34.6, 4.2, 6.5, 39.4)], [b + 0.3, O(0.5, 34.4, 4.8, 9.5, 39.4)]]);
      case 'desert': { const z = walkZ(t); return keys(t, [[a - 0.3, C(1.0, 0.9, z + 4.6, -0.2, 1.35, z - 4, 40)], [A.blinding, C(1.7, 2.3, z + 7.2, 0.1, 1.9, z - 5, 42)], [A.islands + 0.1, C(2.0, 2.6, z + 11.5, 0.7, 3.4, z - 14, 47)], [b + 0.2, C(2.4, 2.8, z + 14, 1.2, 4.3, z - 14, 50)]]); }
      case 'nile': return keys(t, [[a - 0.3, C(-5.5, 9.5, 23, 0.6, 0.4, -3, 40)], [A.cutw, C(-3.5, 10, 28, 0.8, -1.0, -2, 40)], [A.buried, C(-1.5, 8.8, 32, 0.6, -2.4, -2, 41)], [b + 0.3, C(1.5, 8.0, 35, 0.4, -2.2, -2, 41)]]);
      case 'drill': return keys(t, [[a - 0.3, C(-6.5, 3.0, 18.5, -0.2, 4.2, -3, 42)], [A.bored - 0.35, C(-3.0, 2.0, 18.0, 0, 3.6, -2, 42)], [A.seafloor + 0.1, C(1.2, FLOOR + 2.0, 13.5, 0, FLOOR + 1.3, 0, 42)], [A.found + 0.15, C(1.6, SALT0 + 0.2, 10.5, 0, SALT0 - 0.6, 0, 42)], [A.layer - 0.1, C(1.8, SALT0 - 2.4, 11.5, 0, SALT0 - 2.4, 0, 42)], [A.thick - 0.2, C(0.6, -27.5, 68, 0, -28.5, 0, 42)], [b + 0.3, C(0.2, -27.5, 71, 0, -28.5, 0, 42)]]);
      case 'flood': return keys(t, [[a - 0.3, C(76, 1.6, 55.2, 62.5, -0.6, 57.6, 42)], [A.trickle, C(80, 2.6, 54.2, 63, -0.4, 57.4, 42)], [A.thousandx, C(103, 5.8, 47, 65, 0.2, 57.2, 44)], [b + 0.3, C(119, 9.5, 40, 68, -0.4, 56, 45)]]);
      case 'fill': return keys(t, [[a - 0.3, O(10.5, 31.2, 10.5, 15.6, 39.6)], [b + 0.3, O(7.0, 30.6, 12.5, 14.6, 39.2)]]);
      default: return mixCam(O(-8.4, 34.9, 1.8, -2.4, 37.05), push(t - D), ramp(t, A.closed - 0.1, D - 0.45));
    }
  }

  // ================================================================== overlays
  const el = {
    ago: ov.el('6 MILLION<br>YEARS AGO', 't mid acc'), dried: ov.el('DRIED UP', 't title'), exag: ov.el('HEIGHTS EXAGGERATED', 't pill'), gib: ov.el('GIBRALTAR', 't mid'),
    door: ov.el('ONLY ONE DOOR', 't mid'), gibs: ov.el('GIBRALTAR', 't sub'), med: ov.el('THE MEDITERRANEAN', 't sub'), atl: ov.el('ATLANTIC', 't sub'), heat: ov.el('MORE WATER<br>LEAVES THAN<br>COMES IN', 't mid2'),
    shut: ov.el('DOOR SHUT', 't mid'), lev: ov.el('0 m', 't title'), levs: ov.el('SEA LEVEL', 't sub'), deb: ov.el('HOW FAR IT FELL IS STILL DEBATED', 't pill'),
    floor: ov.el('THE SEA FLOOR', 't mid'), old: ov.el('OLD SHORELINE', 't small'), imag: ov.el('IMAGINED VIEW', 't pill'),
    nile: ov.el('THE NILE', 't mid'), cairo: ov.el('CAIRO TODAY', 't mid'), km: ov.el('1.5 KM', 't small'), nsc: ov.el('CITY NOT TO SCALE', 't pill'),
    y70: ov.el('1970', 't title acc'), salt: ov.el('SALT', 't title'), km3: ov.el('UP TO<br>3 KM', 't small'), nts: ov.el('NOT TO SCALE', 't pill'),
    way: ov.el('A WAY ACROSS', 't mid'), x1000: ov.el('1,000 TIMES', 't mid'), ama: ov.el('THE AMAZON', 't mid'), sim: ov.el('SIMULATED FLOOD, SPED UP', 't pill'),
    two: ov.el('LESS THAN<br>2 YEARS', 't mid'), again: ov.el('IF IT CLOSED<br>AGAIN', 't mid'),
  };
  el.salt.style.cssText += ';background:rgba(14,11,8,.74);padding:6px 34px 14px;text-shadow:none';
  // points along the island's old shoreline, for its label
  const shoreP = []; { const p = desert.isl.geometry.attributes.position; const cols = new Map(); for (let i = 0; i < p.count; i++) if (Math.abs(p.getY(i) - SHORE) < 45) { const k = Math.round(p.getX(i) / 100), c = cols.get(k); if (!c || p.getZ(i) > c.z) cols.set(k, V3(p.getX(i), p.getY(i), p.getZ(i))); } for (const v of cols.values()) shoreP.push(v.add(desert.isl.position)); }
  const lines = { door: ov.line(P.ink, 4), old: ov.line(P.ink, 4), km: ov.line(P.ink, 5), kt: ov.line(P.ink, 5), kb: ov.line(P.ink, 5), sa: ov.line(P.ink, 5), sb: ov.line(P.ink, 5), sc: ov.line(P.ink, 5) }, dot = ov.dot(P.ink, 9);
  const put = (k, x, y, o, anchor = 'c', dy = 0) => ov.place(el[k], x, y, { anchor, opacity: o, dy });
  const seg = (k, a, b, o) => { lines[k].setAttribute('points', `${a.x},${a.y} ${b.x},${b.y}`); lines[k].setAttribute('opacity', o); };
  const rise = (o) => (1 - o) * 18;
  function overlays(t) {
    const s = shotAt(t); for (const k in el) el[k].style.opacity = 0; for (const k in lines) lines[k].setAttribute('opacity', 0); dot.setAttribute('opacity', 0);
    const T = (k, a, b, x, y, f) => { const o = fadeWin(t, a, b, f); if (o > 0) put(k, x, y, o, 'c', rise(o)); return o; };
    if (s === 'hook') { T('ago', 0.25, A.dried - 0.08, 540, 420); T('dried', A.dried - 0.05, A.until1 + 0.1, 540, 420, 0.18); T('exag', 1.2, A.until1, 540, 1600); }
    if (s === 'pour') { T('gib', A.gib - 0.1, endOf('pour') - 0.05, 540, 400); }
    if (s === 'gate') { const o = T('door', A.onlyone - 0.1, A.hotsun - 0.15, 540, 420); const p = toScreen(geo(-5.6, 35.97, 0), camera); if (o > 0 && p.front) { seg('door', { x: 540, y: 490 }, { x: lerp(540, p.x, 1), y: lerp(490, p.y - 16, ease.inOut(lin(t, A.onlyone, A.onlyone + 0.5))) }, o); dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); dot.setAttribute('opacity', o * lin(t, A.onlyone + 0.4, A.onlyone + 0.55)); }
      T('heat', A.farmore - 0.35, endOf('gate') - 0.02, 540, 430); }
    if (s === 'shut') { T('shut', A.pushed, A.sank - 0.1, 540, 420); const o = fadeWin(t, A.sank + 0.05, endOf('shut') - 0.02); if (o > 0) { const m = -Math.round(level(t) / 10) * 10; el.lev.innerHTML = m >= 1000 ? 'OVER 1 KM' : `\u2212${m.toLocaleString('en-US')} m`; put('levs', 540, 330, o); put('lev', 540, 430, o); } T('deb', A.within, endOf('shut') - 0.02, 540, 1600); }
    if (s === 'desert') { T('floor', A.walked - 0.1, A.islands - 0.45, 540, 400); T('imag', A.walked, endOf('desert') - 0.02, 800, 1600); const o = fadeWin(t, A.islands + 0.35, endOf('desert') - 0.02); if (o > 0) { let best = 1e9, p = null; for (const v of shoreP) { const q = toScreen(v, camera), d = Math.abs(q.x - 440); if (d < best) { best = d; p = q; } } const r = put('old', 330, 330, o), u = ease.inOut(lin(t, A.islands + 0.45, A.islands + 0.9)); if (p) seg('old', { x: 330, y: 372 }, { x: lerp(330, p.x, u), y: lerp(372, p.y - 12, u) }, o); } }
    if (s === 'nile') { T('nile', A.nilew - 0.1, A.cutw + 0.7, 540, 380); T('cairo', A.kmhalf - 0.75, endOf('nile') - 0.02, 540, 380); T('nsc', A.kmhalf - 0.7, endOf('nile') - 0.02, 540, 1600); const o = fadeWin(t, A.kmhalf - 0.15, endOf('nile') - 0.02); if (o > 0) { const x = 0.74, u = ease.inOut(lin(t, A.kmhalf - 0.1, A.kmhalf + 0.7)), a = toScreen(V3(x, 0, 0.05), camera), b = toScreen(V3(x, -DEEP * u, 0.05), camera); seg('km', a, b, o); seg('kt', { x: a.x - 20, y: a.y }, { x: a.x + 20, y: a.y }, o); seg('kb', { x: b.x - 20, y: b.y }, { x: b.x + 20, y: b.y }, o); put('km', a.x + 24, a.y + (b.y - a.y) * 0.34, o, 'l'); } }
    if (s === 'drill') { T('y70', A.y1970 - 0.1, A.bored + 0.1, 540, 400); T('salt', A.found + 0.15, A.layer + 0.5, 540, 420, 0.15); T('nts', A.layer + 0.4, endOf('drill') - 0.02, 540, 1600); const o = fadeWin(t, A.three - 0.35, endOf('drill') - 0.02); if (o > 0) { const u = ease.inOut(lin(t, A.three - 0.3, A.three + 0.4)), x = 6.6, a = toScreen(V3(x, SALT0, 0), camera), b = toScreen(V3(x, lerp(SALT0, SALT1, u), 0), camera); seg('sa', a, b, o); seg('sb', { x: a.x - 20, y: a.y }, { x: a.x + 20, y: a.y }, o); seg('sc', { x: b.x - 20, y: b.y }, { x: b.x + 20, y: b.y }, o); el.km3.style.color = '#1B130C'; el.km3.style.textShadow = 'none'; for (const k of ['sa', 'sb', 'sc']) lines[k].setAttribute('stroke', '#1B130C'); const ok3 = fadeWin(t, A.three + 0.3, endOf('drill') - 0.02); put('km3', Math.min(a.x + 34, 1030 - el.km3.offsetWidth), (a.y + b.y) / 2 - 90, ok3, 'l'); } }
    if (s === 'flood') { T('way', A.foundway - 0.1, A.trickle + 0.35, 540, 400); const o = fadeWin(t, A.thousandx - 0.1, endOf('flood') - 0.02); if (o > 0) put('x1000', 540, 370, o, 'c', rise(o)); const o2 = fadeWin(t, A.amazon - 0.15, endOf('flood') - 0.02, 0.18); if (o2 > 0) put('ama', 540, 480, o2, 'c', rise(o2)); T('sim', A.trickle, endOf('flood') - 0.02, 540, 1600); }
    if (s === 'fill') { T('two', A.twoyears - 0.95, endOf('fill') - 0.02, 540, 380); }
    if (s === 'end') { T('again', A.ifdoor, A.slowly - 0.05, 540, 370); }
  }

  // ================================================================== one frame
  const SUNP = new THREE.Vector3();
  function update(t, { sub = false, frameT = t } = {}) {
    const s = shotAt(frameT), c = cameraFor(s, t); const orb = s === 'hook' || s === 'gate' || s === 'shut' || s === 'fill' || s === 'end', br = s === 'pour' || s === 'flood';
    globe.group.visible = orb; breach.group.visible = br; desert.group.visible = ppl.group.visible = robe.group.visible = s === 'desert'; nile.group.visible = s === 'nile'; drill.group.visible = s === 'drill';
    camera.fov = c.fov; camera.near = orb ? 0.03 : br ? 0.05 : 0.1; camera.far = s === 'desert' ? 60000 : 900;
    if (br) c.pos.y = Math.max(c.pos.y, breach.top(c.pos.x, c.pos.z, 90) + 0.5);
    camera.up.set(0, 1, 0); if (orb) camera.up.copy(c.pos).add(V3(0, 63.71, 0)).normalize(); camera.position.copy(c.pos); camera.lookAt(c.tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    vap.begin();
    if (orb) { const tw = s === 'end' ? t - D : t; GU.uT.value = tw; GU.uL.value = level(t); GU.uGate.value = gateAt(t); GU.uCam.value.copy(camera.position); GU.uFlow.value = s === 'gate' ? 1 : s === 'shut' ? 1 - ramp(t, A.moving + 0.3, A.shutw - 0.1) : s === 'fill' ? 0 : s === 'end' ? 1 - ramp(t, A.ifdoor + 0.3, A.closed + 0.1) : 0;
      GU.uHeat.value = s === 'gate' ? ramp(t, A.hotsun - 0.3, A.farmore) : 0;
      const va = s === 'gate' ? ramp(t, A.hotsun - 0.2, A.farmore + 0.2) : 0; if (va > 0) for (const [lo, la, p0, life, r] of VP) { const u = ((t / life + p0) % 1 + 1) % 1, q = geo(lo + u * 0.5, la, 1e5 / 11 * (0.04 + u * 0.75)); vap.add(q.x, q.y, q.z, 0.18 + 0.42 * u, 1.0, 0.95, 0.86, 0.085 * va * Math.sin(Math.PI * u), r * 6 + u, r); } }
    vap.commit();
    if (br) { const f = s === 'pour' ? lerp(84, 94, lin(t, startOf('pour'), endOf('pour'))) : (t < A.trickle ? lerp(0.5, 15, soft(lin(t, A.foundway - 0.9, A.trickle + 0.6))) : lerp(lerp(0.5, 15, soft(lin(t, A.foundway - 0.9, A.trickle + 0.6))), 93, lin(t, A.trickle, A.amazon) ** 1.1)); BU.uCam.value.copy(camera.position); breach.update(t, f); }
    if (s === 'desert') { DU.uCamD.value.copy(camera.position); DU.uT.value = t; DU.uGhost.value = ramp(t, A.islands + 0.1, A.islands + 0.8); const z = walkZ(t), ph = (t - startOf('desert')) * 1.22 / 1.36 * Math.PI * 2; const w = walkPose(ph, 0.9); w.arms = [0.35 + 0.1 * Math.sin(ph), 0.9, 0.15, 0.3, 0.02, 0.02]; ppl.begin(); ppl.set(0, { x: 0, y: 0, z, yaw: Math.PI / 2, ...w, lean: 0.05 }); ppl.commit(); robe.group.position.set(0, -0.035 * 0.9 * Math.abs(Math.cos(ph)), z); robe.group.rotation.y = Math.PI / 2; robe.group.rotation.x = 0; RBU.uPh.value = ph; RBU.uWind.value = 0.8 + 0.4 * Math.sin(t * 1.7);
      const sp = Math.sin(ph * 0.5); robe.staff.position.set(0.30 + 0.10 * sp, 0.86 + 0.03 * Math.max(0, Math.cos(ph * 0.5)), -0.40); robe.staff.rotation.z = -0.10 * sp; SUNP.copy(DU.uSun.value); sun.target.position.set(0, 0.8, z); sun.intensity = 3.0; hemi.intensity = 1.25; }
    if (s === 'nile') { NU.uCamN.value.copy(camera.position); NU.uT.value = t; NU.uCut.value = soft(lin(t, A.chase - 0.1, A.canyon + 0.2)); NU.uFill.value = soft(lin(t, A.canyon + 0.25, A.kmhalf - 0.35)); NU.uNow.value = ramp(t, A.kmhalf - 0.75, A.kmhalf + 0.25); NU.uEdge.value = ramp(t, A.buried - 0.1, A.kmhalf); nile.city.visible = NU.uNow.value > 0.01; }
    if (s === 'drill') { RU.uCamR.value.copy(camera.position); RU.uShow.value = ramp(t, A.layer, A.three); drill.update(t, BITY(t), ramp(t, A.found - 0.05, A.found + 0.15) * (1 - 0.6 * ramp(t, A.layer, A.three))); SUNP.copy(RU.uSun.value); sun.target.position.set(0, 2, -3); sun.intensity = 2.6; hemi.intensity = 1.1; }
    if (s === 'desert' || s === 'drill') { sun.position.copy(sun.target.position).addScaledVector(SUNP, 30); sun.target.updateMatrixWorld(); sun.updateMatrixWorld(); }
    if (!sub) overlays(t);
  }
  window.dbg = { A, cam: (t) => cameraFor(shotAt(t), t), level, scene, renderer };
  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 500)); } }); return out; };
  const EXP = { hook: 0.95, end: 0.95, gate: 0.95, shut: 0.95, fill: 0.95, pour: 0.98, flood: 0.98, desert: 0.88, nile: 1.05, drill: 1.0 };
  return {
    scene, camera, update,
    post: { ss: SS, msaa: 0, samples: 1, shutter: 0.5, grain: 0.022, vignette: 0.30, exposure: 1, bloom: 0.12, bloomThreshold: 1.05, bg: P.bg },
    blurSamples(t) { const s = shotAt(t); if (Q.has('blur')) return Number(Q.get('blur')); return (s === 'hook' && t > A.until1 + 0.2) || (s === 'drill' && t > A.bored - 0.3 && t < A.found) || (s === 'drill' && t > A.layer && t < A.thick) || s === 'pour' ? 2 : 1; },
    look(t) { const s = shotAt(t), o = { exposure: EXP[s], bloom: 0.12 }; if (s === 'drill' && t < A.bored) o.dof = null; return o; },
  };
}

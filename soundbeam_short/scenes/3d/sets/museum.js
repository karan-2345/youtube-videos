// scenes/3d/sets/museum.js -- two exhibits, each with its own panel overhead: one talks to the visitor in front of it, the next stays quiet. Units: cm.
import * as THREE from 'three';
import { mesh, cl, mix, lin, sm, hsh } from '../lib/common.js';
import { buildLights, buildPanel, PANEL } from '../lib/hall.js';
import { buildBeam } from '../lib/beam.js';
import { rbox, merge } from '../lib/geo.js';
import { metal, calm } from '../lib/materials.js';
import { guest, gazeAt } from '../lib/acting.js';
import { mood, V } from '../lib/people.js';
import { spline } from './hall.js';
const lathe = (pts, n = 96) => new THREE.LatheGeometry(pts.map(([a, b]) => new THREE.Vector2(Math.max(a, .001), b)), n), GAP = 250;

/** an ammonite: a tube that grows as it winds, with ribs; its centre at 0, in the xy plane */
function ammonite() {
  const T = 3.6, n = 900, m = 40, P = [], I = []; for (let i = 0; i <= n; i++) { const u = i / n, a = u * T * 2 * Math.PI, r = 1.15 * Math.exp(.1235 * a), w = r * .40, dr = .40; const rib = 1 + .075 * Math.pow(.5 + .5 * Math.cos(a * 17), 1.5) * Math.min(1, a / 5) * (u > .84 ? .35 : 1); for (let j = 0; j < m; j++) { const b = j / m * 2 * Math.PI, cr = Math.cos(b), cz = Math.sin(b), rr = r + w * cr * (1 + (rib - 1) * Math.max(0, cr + .6)), z = w * .86 * cz * rib; P.push(Math.cos(a) * rr, Math.sin(a) * rr, z); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * m + j, b = i * m + (j + 1) % m; I.push(a, a + m, b, b, a + m, b + m); } const c = P.length / 3; P.push(...(() => { let x = 0, y = 0, z = 0; for (let j = 0; j < m; j++) { x += P[(n * m + j) * 3]; y += P[(n * m + j) * 3 + 1]; z += P[(n * m + j) * 3 + 2]; } return [x / m, y / m, z / m]; })()); for (let j = 0; j < m; j++) I.push(n * m + j, c, n * m + (j + 1) % m);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
export async function buildMuseum(X) {
  const { A, D, st, en, G, env, PP } = X, scene = new THREE.Scene(); scene.background = new THREE.Color('#111315'); scene.environment = env; const T = { tex: G };
  const L = buildLights(scene, { key: 2.5, rim: 1.5, env: .62, size: 200, from: [-180, 360, 330], rfrom: [260, 300, -160], at: [GAP / 2, 110, 0] }), paint = (color, o = {}, x = {}) => metal({ color, metalness: 0, roughness: .9, envMapIntensity: .7, ...o }, { ...T, k: .012, rough: .04, bump: .03, dirt: .04, low: .6, ...x });
  const wall = mesh(new THREE.PlaneGeometry(1500, 460, 8, 4), paint('#73767a', {}, { fHead: '', col: `{ vec2 a = (vOP.xy - vec2(0., -40.)) / vec2(95., 120.), b = (vOP.xy - vec2(${GAP}., -40.)) / vec2(95., 120.); diffuseColor.rgb *= .60 + .70 * (exp(-dot(a, a)) + exp(-dot(b, b))); float jx = abs(fract((vOP.x - ${GAP / 2}.) / ${GAP}. + .5) - .5) * ${GAP}.; diffuseColor.rgb *= 1. - .25 * smoothstep(.8, .3, jx); }` })); wall.position.set(0, 230, -170); scene.add(wall);
  const floor = mesh(new THREE.PlaneGeometry(1500, 1100, 12, 10).rotateX(-Math.PI / 2), metal({ color: '#5d5a55', metalness: 0, roughness: .78, envMapIntensity: .6 }, { ...T, k: .01, rough: .05, bump: 0, dirt: .06, low: .55, col: '{ vec2 p = vOP.xz / vec2(120., 14.); p.x += .5 * mod(floor(p.y), 2.); vec2 c = floor(p); float fw = length(fwidth(vOP.xz)); float n = h21(c + 7.); vec2 e = abs(fract(p) - .5) * vec2(120., 14.); float l = max(smoothstep(59.6, 59.9, e.x), smoothstep(6.75, 6.95, e.y)); diffuseColor.rgb *= (.84 + .26 * n) * (1. - .45 * l * smoothstep(1.6, .3, fw)); }' }), false); floor.position.set(0, 0, 260); scene.add(floor);
  const sk = mesh(new THREE.BoxGeometry(1500, 11, 2), paint('#54575a')); sk.position.set(0, 5.5, -169); scene.add(sk);
  // plinths, labels and what stands on them
  const pl = paint('#a7a6a2', { roughness: .85 }), steel = metal({ color: '#8d9296', roughness: .42 }, { ...T, k: .2, bump: 0, dirt: .03 }), card = metal({ color: '#d5d1c8', metalness: 0, roughness: .9 }, { ...T, k: .2, bump: 0, dirt: .01, low: .8, col: '{ vec2 q = vOP.xy; float r = 0.; if (abs(q.x) < 8.6) { float y = (5.6 - q.y) / 1.5; float i = floor(y), f = fract(y); float w = i < .5 ? 5.4 : (8.6 - 3.4 * h21(vec2(i, 3.))); if (i >= 0. && i < 7. && q.x > -8.6 && q.x < -8.6 + 2. * w * .95) r = smoothstep(.22, .30, f) * smoothstep(i < .5 ? .85 : .58, i < .5 ? .78 : .50, f) * step(.12, h21(floor(vec2(q.x * 1.6, i)) + 5.)); } diffuseColor.rgb *= 1. - .72 * r; }' });
  for (const x of [0, GAP]) { const p = mesh(rbox(64, 92, 64, .8, 3), pl); p.position.set(x, 46, -78); scene.add(p); const c = mesh(rbox(20, 15, .8, .2, 2), card); c.position.set(x, 82, -45.2); c.rotation.x = -.10; scene.add(c); }
  const stone = metal({ color: '#8f8474', metalness: 0, roughness: .84 }, { ...T, k: .10, rough: .08, bump: .30, dirt: .30, low: .5, col: '{ float r = length(vOP.xy); diffuseColor.rgb *= .72 + .5 * smoothstep(1., 17., r); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.20, .165, .125), .5 * smoothstep(.45, .7, fbm(vOP.xy * .22 + vOP.z * .3))); }' }), amm = mesh(ammonite(), stone); amm.position.set(-2, 92 + 27, -78); amm.rotation.set(0, .28, -.55); scene.add(amm); const base = mesh(rbox(17, 2, 13, .4, 2), steel); base.position.set(-1, 93, -78); scene.add(base); for (const s of [-1, 1]) { const r = mesh(new THREE.CylinderGeometry(.55, .55, 9, 14), steel); r.position.set(-1 + s * 6, 97, -78); r.rotation.z = -s * .35; scene.add(r); }
  const clay = metal({ color: '#a0765a', metalness: 0, roughness: .86 }, { ...T, k: .06, rough: .08, bump: .10, dirt: .20, low: .5, col: '{ float y = vOP.y, a = atan(vOP.z, vOP.x); float d = smoothstep(.35, .15, abs(y - 34.) - 1.1) + smoothstep(.35, .15, abs(y - 20.) - .5) + smoothstep(.35, .15, abs(y - 41.5) - .4); float zz = abs(fract(a * 14. / 6.28318) - .5) * 2.; d += smoothstep(.5, .3, abs(y - 24.6 - 5.4 * zz) - .55); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.040, .034, .030), clamp(d, 0., 1.) * (.70 + .25 * fbm(vOP.xy * .5))); }' });
  const amp = mesh(lathe([[0, 0], [5.2, 0], [6, .8], [5.6, 2], [4.2, 3.2], [6.4, 8], [11, 17], [14.2, 27], [14.4, 33], [12.4, 39], [8.4, 43.5], [5.4, 46], [4.9, 52], [5.6, 56.5], [7.4, 58], [7.4, 59.4], [6.2, 59.6], [4.4, 57], [3.9, 50]]), clay); amp.position.set(GAP, 92, -78); scene.add(amp); for (const s of [-1, 1]) { const h = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(s * 5.2, 54, 0), V(s * 9.5, 55.5, 0), V(s * 13.4, 50, 0), V(s * 13.6, 43, 0), V(s * 11.6, 38.6, 0)]), 40, 1.15, 12), clay); h.position.copy(amp.position); scene.add(h); }
  // panels and beams: the first one speaks, the second one is off
  const p1 = buildPanel(G), p2 = buildPanel(G); p1.cans(false); p2.cans(false); p2.group.position.x = GAP; scene.add(p1.group, p2.group); const beam = buildBeam(); beam.group.position.x = p1.group.position.x = 52; p2.group.position.x = GAP + 56; scene.add(beam.group);
  const ben = await PP.make('ben'), mia = await PP.make('mia');
  const cam = (s, t) => { const a = spline(t, [[st('museum') - .1, -112, 190, 312, 34, 200, -34, 42], [A.talk, -76, 178, 276, 36, 166, -40, 40], [A.quietw + .2, -60, 172, 268, 38, 158, -40, 40]]), q = sm(t, A.you - .02, A.quietw + .12), b = [GAP - 66 + 9 * lin(t, A.you, en('quiet')), 169, 268, GAP + 32, 155, -40, 40], k = a.map((v, i) => mix(v, b[i], q)); return { p: k.slice(0, 3), at: k.slice(3, 6), fov: k[6] }; };
  function up(s, t) {
    for (const p of [ben, mia]) { if (p.group.parent !== scene) scene.add(p.group); p.group.visible = true; }
    const l = gazeAt(t, [[58, -.10, .22, -.05, -.20], [A.talk + .3, -.05, .16, 0, -.12], [62, .05, .20, .05, -.2], [66, .05, .2, .05, -.2]]), q = guest(t, 'ben', { look: l, m: { joy: .55 * sm(t, A.talk, A.talk + .5), calm: 1 }, hold: false }); ben.stand(t, { ...q, x: 52, z: -8, turn: Math.PI + .62 });
    const r = guest(t, 'mia', { look: { yaw: .06, pitch: .20, gx: .04, gy: -.2 }, m: { think: .7 }, hold: false }); mia.stand(t, { ...r, x: GAP + 56, z: -6, turn: Math.PI + .66 });
    beam.set(t, { red: .9 * sm(t, A.one2 - .30, A.one2 + .15), blue: .35, phR: t * 5.2, lenR: 14, phB: t * 10, dust: .4, front: 1e4, frontR: 620 * lin(t, A.one2 - .30, A.talk + .1), near: .55 }); return {};
  }
  calm(scene); return { scene, amb: new THREE.Color(.13, .135, .14), cam, up };
}

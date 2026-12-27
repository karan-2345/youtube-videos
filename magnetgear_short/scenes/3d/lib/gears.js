// scenes/3d/lib/gears.js -- the machines: the rig with its bearings and motor, the magnet wheel and the toothed wheel of the pair, the
// rings of small magnets, the inner rotor, the ring of 26 steel pieces, and the housing that opens round the whole gear.
import * as THREE from 'three';
import { merge, rbox, turnedZ, ringZ, tileGeo, plateGeo, ringHoles, screwGeo, screwRing, toothRing, contacts } from './geo.js';
import { metal, RED, BLUE } from './metal.js';

const TAU = Math.PI * 2; export const shadow = (m) => { m.castShadow = m.receiveShadow = true; return m; }; export const mesh = (g, m) => shadow(new THREE.Mesh(g, m));
const M4 = new THREE.Matrix4(), E = new THREE.Euler(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);

/** n parts on a ring, each posable: .set(i, { a: angle, dr: outwards, z, s: scale, spin }), .fx(i, r, g, b, bright) */
export function ringOf(geo, mat, n, colors = null) {
  const g = geo.clone(), fx = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(0), 4); for (let i = 0; i < n; i++) fx.setW(i, 1); fx.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aFx', fx);
  const m = shadow(new THREE.InstancedMesh(g, mat, n)); m.frustumCulled = false; if (colors) for (let i = 0; i < n; i++) m.setColorAt(i, colors[i % colors.length]);
  const o = { mesh: m, n, set(i, { a = i * TAU / n, dr = 0, dt = 0, z = 0, s = 1, rx = 0 } = {}) { E.set(0, 0, a); Q.setFromEuler(E); V.set(Math.cos(a) * dr - Math.sin(a) * dt, Math.sin(a) * dr + Math.cos(a) * dt, z); M4.compose(V, Q, ONE.setScalar(Math.max(s, 1e-4))); if (rx) M4.multiply(new THREE.Matrix4().makeRotationX(rx)); m.setMatrixAt(i, M4); m.instanceMatrix.needsUpdate = true; }, fx(i, r, gg, b, w = 1) { fx.setXYZW(i, r, gg, b, w); fx.needsUpdate = true; }, calm(w = 1) { for (let i = 0; i < n; i++) fx.setXYZW(i, 0, 0, 0, w); fx.needsUpdate = true; }, home() { for (let i = 0; i < n; i++) o.set(i); } };
  o.home(); return o;
}

/** the stand: an upright plate with a flanged bearing at every height in ys, on a ribbed foot. Everything sits behind z = -0.5 */
export function buildRig(m, ys, floor, { w = 1.24, motor = null, r = .125 } = {}) {
  const g = new THREE.Group(), top = Math.max(...ys) + .62, h = top - floor, z = -.92; g.add(mesh(rbox(w, h, .16, .035).translate(0, floor + h / 2, z), m.plate), mesh(merge([rbox(w + .9, .16, 1.5, .04).translate(0, floor + .08, z + .1), rbox(.12, 1.0, .62, .03).translate(-w * .38, floor + .62, z - .38), rbox(.12, 1.0, .62, .03).translate(w * .38, floor + .62, z - .38)]), m.cast));
  const S = [], sc = screwGeo(.045); for (const x of [-1, 1]) for (const y of [floor + .42, ...ys.flatMap((q) => [q - .44, q + .44])]) S.push(sc.clone().translate(x * (w / 2 - .10), y, z + .08)); for (const x of [-1, 1]) S.push(screwGeo(.06).rotateX(-Math.PI / 2).translate(x * (w / 2 + .28), floor + .16, z + .5));
  for (const y of ys) { g.add(mesh(turnedZ([[.40, z + .08], [.40, z + .14], [.385, z + .155], [.27, z + .155], [.25, z + .28], [.235, z + .30], [r + .05, z + .30], [r + .05, z + .24]], 96).translate(0, y, 0), m.turned), mesh(turnedZ([[r + .05, z + .24], [r + .012, z + .265], [r + .012, z + .20]], 64).translate(0, y, 0), m.bronze)); S.push(screwRing(6, .33, z + .155, .030).translate(0, y, 0)); }
  if (motor !== null) { const P = [[.44, z - .10], [.44, z - 1.22], [.36, z - 1.34], [0, z - 1.34]].reverse(); g.add(mesh(turnedZ(P, 96).translate(0, motor, 0), m.cast)); const fins = []; for (let i = 0; i < 26; i++) { const a = i * TAU / 26; fins.push(new THREE.BoxGeometry(.10, .018, .95).translate(.47, 0, z - .66).rotateZ(a)); } g.add(mesh(merge(fins).translate(0, motor, 0), m.cast)); }
  g.add(mesh(merge(S), m.screw)); return g;
}

/** the steel body both wheels of the pair share: hub, web with round windows, rim up to r = 0.79. Front face at z = +T/2 */
export const T = .42;
function wheelBody(m) {
  const g = new THREE.Group(), h = T / 2; g.add(mesh(ringZ(.655, .788, -h, h, .014, 160), m.turned), mesh(plateGeo(.26, .665, .17, ringHoles(7, .472, .118), .010), m.turnedDark), mesh(turnedZ([[.285, -.24], [.30, -.225], [.30, h - .012], [.285, h + .004], [.205, h + .004], [.195, h - .01], [.135, h - .01], [.135, h + .02]], 96), m.turned));
  g.add(mesh(screwRing(7, .245, h + .004, .021, .22), m.screw), mesh(turnedZ([[.122, -.80], [.122, h + .02], [.176, h + .02], [.186, h + .03], [.186, h + .052], [.172, h + .064], [.10, h + .064], [.088, h + .088], [.052, h + .088], [.030, h + .062], [0, h + .058]], 72), m.shaft)); return g;
}
/** a wheel with 16 magnets in its rim: .mag is posable */
export function buildWheel(m) { const g = new THREE.Group(); g.add(wheelBody(m)); const mag = ringOf(tileGeo(.792, 1.0, TAU / 16 * .955, T - .01, .013), m.magnet(.896, .150), 16, [RED, BLUE]); g.add(mag.mesh); return { group: g, mag }; }

/** the toothed wheel: involute teeth that can glow where they rub and wear away. Its own axis at (0, side): the pitch point is the origin */
export function buildToothed(m, geo, side) {
  const U = { uHot: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, uWear: { value: 0 }, uOil: { value: 0 }, uTrail: { value: 0 }, uMe: { value: new THREE.Vector2(0, side) }, uSide: { value: side } };
  const mat = metal({ color: '#b9bec2', metalness: 1, roughness: .30 }, { tex: m.G, k: 1.5, rough: .07, bump: 0, dirt: .03, uniforms: U,
    vHead: 'attribute vec3 aW; uniform float uWear; varying vec3 vFW; varying float vWr; float hh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); } float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hh(i), hh(i + vec3(1, 0, 0)), f.x), mix(hh(i + vec3(0, 1, 0)), hh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hh(i + vec3(0, 0, 1)), hh(i + vec3(1, 0, 1)), f.x), mix(hh(i + vec3(0, 1, 1)), hh(i + vec3(1, 1, 1)), f.x), f.y), f.z); }',
    vert: `{ float n = vn(position * vec3(9., 9., 11.)) * .6 + vn(position * vec3(24., 24., 30.)) * .4; vWr = aW.x * uWear * (.35 + 1.1 * n); transformed.xy -= aW.yz * vWr * .034; vFW = (modelMatrix * vec4(transformed, 1.)).xyz; }`,
    fHead: 'uniform vec4 uHot[3]; uniform vec2 uMe; uniform float uWear, uOil, uTrail, uSide; varying vec3 vFW; varying float vWr; vec3 ember(float h){ return vec3(1.9, .34, .045) * h + vec3(1.6, 1.1, .5) * h * h * h; }',
    col: `{ float w = clamp(vWr * 1.6, 0., 1.), n = fbm(vOP.xy * 34. + vOP.z * 27.), p = smoothstep(.50, .66, fbm(vec2(vOP.x * 60. + vOP.z * 40., vOP.y * 60. - vOP.z * 33.))); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.24, .205, .185) * (.55 + .9 * n), w * .88); diffuseColor.rgb *= 1. - .72 * p * w; float o = uOil * smoothstep(.86, 1.0, length(vOP.xy)); diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.72, .52, .30), o * (.45 + .5 * smoothstep(.35, .65, fbm(vOP.xy * 5. + vOP.z * 3.)))); }`,
    nrm: `{ float w = clamp(vWr * 1.6, 0., 1.); if (w > .01) { vec2 q = vOP.xy * 40. + vOP.z * vec2(31., 23.); float e = .5; normal = normalize(normal + w * .9 * (vec3(fbm(q + vec2(e, 0.)) - fbm(q - vec2(e, 0.)), fbm(q + vec2(0., e)) - fbm(q - vec2(0., e)), 0.))); } }`,
    emit: `{ float h = 0., nr = 0.; for (int i = 0; i < 3; i++) { vec2 d = vFW.xy - uHot[i].xy; h += uHot[i].w * exp(-dot(d, d) / .0016); nr = max(nr, step(.001, uHot[i].w) * exp(-dot(d, d) / .010)); } float fl = smoothstep(.90, .97, length(vOP.xy)); h *= .55 + .7 * vnoise(vec2(vOP.z * 26., length(vOP.xy) * 60.)); float ex = smoothstep(.05, -.10, vFW.x) * smoothstep(-.62, -.10, vFW.x) * smoothstep(.94, 1.02, length(vOP.xy)) * uTrail * nr; h = h * fl + ex * .30 * (.6 + .6 * vnoise(vOP.xy * 30.)); totalEmissiveRadiance += ember(clamp(h, 0., 1.6)); }` });
  const f0 = mat.onBeforeCompile; mat.onBeforeCompile = (sh, r) => { f0(sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n { float w = clamp(vWr * 1.6, 0., 1.); metalnessFactor = mix(metalnessFactor, .55, w); roughnessFactor = mix(roughnessFactor, .82, w); float o = uOil * smoothstep(.86, 1.0, length(vOP.xy)) * smoothstep(.30, .55, fbm(vOP.xy * 5. + vOP.z * 3.)); roughnessFactor = mix(roughnessFactor, .07, o); }'); };
  const g = new THREE.Group(), body = wheelBody(m), ring = mesh(geo, mat); g.add(body, ring); return { group: g, ring, body, U };
}
export { toothRing, contacts };

/** a ring wheel with magnets on its inside: n magnets o0..o1, iron out to back, a back plate, a thick output shaft */
export function buildRing(m, { n, o0, o1, back, T: D = .5, plate = true }) {
  const g = new THREE.Group(), h = D / 2, mag = ringOf(tileGeo(o0, o1 - .002, TAU / n * (n > 20 ? .93 : .955), D - .012, n > 20 ? .007 : .011), m.magnet((o0 + o1) / 2, n > 20 ? 0 : .105), n, [BLUE, RED]);      // colour = the pole that faces the gap
  const iron = mesh(ringZ(o1 + .002, back, -h, h, .014, 200), m.turned); g.add(iron, mag.mesh); const N = n > 20 ? 22 : 16; g.add(mesh(screwRing(N, (o1 + back) / 2 + .004, h - .010, .026, Math.PI / N), m.screw));
  if (plate) g.add(mesh(turnedZ([[.36, -h - .42], [.36, -h - .19], [.40, -h - .16], [back - .02, -h - .16], [back, -h - .14], [back, -h + .002]], 200), m.turnedDark), mesh(turnedZ([[back - .05, -h - .03], [.20, -h - .03]], 200), m.turnedDark));
  return { group: g, mag, iron, D };
}

/** the inner rotor: shaft, steel core, 8 big magnets */
export function buildRotor(m, { n = 8, D = .5 } = {}) {
  const g = new THREE.Group(), h = D / 2; g.add(mesh(plateGeo(.15, .618, D, ringHoles(8, .425, .082, Math.PI / 8), .012, 64), m.turned), mesh(plateGeo(.10, .60, D * .86, [], 0, 48), m.dark), mesh(turnedZ([[.255, h], [.255, h + .028], [.243, h + .040], [.165, h + .040]], 96), m.turned), mesh(screwRing(8, .208, h + .040, .018), m.screw));
  const shaft = mesh(turnedZ([[.150, -.62], [.150, h + .040], [.150, h + .16], [.138, h + .172], [.07, h + .172], [.045, h + .145], [0, h + .14]], 72), m.shaft); g.add(shaft, mesh(rbox(.055, .022, .12, .006).translate(0, .150, h + .100), m.shaft));
  const mag = ringOf(tileGeo(.622, .80, TAU / n * .955, D - .012, .012), m.magnet(.711, .135), n, [RED, BLUE]); g.add(mag.mesh); return { group: g, mag, shaft };
}

/** 26 blocks of laminated steel in a ring; the thin aluminium ring that holds them sits behind */
export function buildPieces(m, { n = 26, s0 = .832, s1 = .958, sw = .5, D = .5 } = {}) {
  const g = new THREE.Group(), p = ringOf(tileGeo(s0, s1, TAU / n * sw, D, .008), m.piece, n), cage = mesh(ringZ(.822, .972, -D / 2 - .105, -D / 2 - .012, .008, 180), m.brushed); g.add(p.mesh, cage); return { group: g, p, cage };
}

/** the housing: a turned casting that opens along a wedge a0..a1 (radians), with bright cut faces. .open(a0, a1) */
export function buildHousing(m) {
  const U = { uA: { value: new THREE.Vector2(0, 0) } };
  const inA = 'uniform vec2 uA; bool gone(vec2 p){ float w = uA.y - uA.x, a = mod(atan(p.y, p.x) - uA.x, 6.2831853); return a < w; }';
  const shell = metal({ color: '#31373c', metalness: .75, roughness: .38, side: THREE.DoubleSide }, { tex: m.G, k: 4, rough: .08, bump: .010, dirt: .06, uniforms: U, fHead: inA, col: 'if (gone(vOP.xy)) discard;' });
  const bright = metal({ color: '#c6cbce', metalness: 1, roughness: .24, side: THREE.DoubleSide }, { tex: m.G, k: 1.2, rough: .05, bump: 0, dirt: .02, uniforms: U, fHead: inA, col: 'if (gone(vOP.xy)) discard;' });
  // closed profiles [r, z], counter-clockwise: the barrel with its front and back covers
  const barrel = [[1.36, -.62], [1.52, -.62], [1.52, .50], [1.36, .50]], front = [[.22, .40], [.34, .40], [.34, .56], [.60, .60], [1.36, .50], [1.60, .50], [1.60, .64], [1.30, .66], [.62, .76], [.44, .98], [.22, .98]], backC = [[.47, -.98], [.62, -.98], [.70, -.80], [1.60, -.78], [1.60, -.62], [1.36, -.62], [.60, -.66], [.47, -.66]];
  const g = new THREE.Group(), close = (P) => [...P, P[0]]; g.add(mesh(merge([turnedZ(close(barrel), 160), turnedZ(close(backC), 160), turnedZ(close(front), 160)]), shell));
  const fins = []; for (let z = -.50; z < .45; z += .115) fins.push(turnedZ(close([[1.515, z - .018], [1.66, z - .012], [1.66, z + .012], [1.515, z + .018]]), 160)); g.add(mesh(merge(fins), shell)); g.add(mesh(merge([ringZ(.205, .222, .42, .985, .003, 96), ringZ(.455, .474, -.985, -.65, .003, 96), ringZ(1.355, 1.362, -.60, .49, .001, 120)]), bright));
  // screws round both covers
  const sc = []; for (let i = 0; i < 16; i++) { const a = (i + .5) * TAU / 16; sc.push([a, screwGeo(.038).translate(1.545, 0, .64).rotateZ(a)]); } const screws = sc.map(([a, q]) => { const o = mesh(q, m.screw); o.userData.a = a; g.add(o); return o; });
  // the cut faces: the profiles as flat plates, hatched like a drawing
  const cutM = metal({ color: '#d8dbdd', metalness: .75, roughness: .34, side: THREE.DoubleSide }, { tex: m.G, k: 1.5, bump: 0, dirt: .02, col: `{ vec2 q = vOP.xy; float h = abs(fract((q.x + q.y) * 9.) - .5), w = fwidth((q.x + q.y) * 9.); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.55, .012, .03), .92 * smoothstep(.13 + w, .13 - w, h)); }` });
  const shape = (P) => new THREE.ShapeGeometry(new THREE.Shape(P.map(([r, z]) => new THREE.Vector2(r, z)))); const finP = []; for (let z = -.50; z < .45; z += .115) finP.push([[1.515, z - .018], [1.66, z - .012], [1.66, z + .012], [1.515, z + .018]]);
  const face = merge([shape(barrel), shape(front), shape(backC), ...finP.map(shape)]); const mk = () => { const o = mesh(face, cutM), h = new THREE.Group(); o.rotation.x = Math.PI / 2; h.add(o); g.add(h); return h; }; const c0 = mk(), c1 = mk();
  return { group: g, open(a0, a1) { U.uA.value.set(a0, a1); const on = a1 - a0 > .004; c0.visible = c1.visible = on; c0.rotation.z = a0; c1.rotation.z = a1; for (const s of screws) { const a = ((s.userData.a - a0) % TAU + TAU) % TAU; s.visible = !(a < a1 - a0 + .03 || a > TAU - .03); } } };
}

/** arrows that lie in the plane of the machine: .put(i, x, y, z, angle, length, r, g, b) */
export function buildArrows(cap = 60) {
  const s = new THREE.Shape(); s.moveTo(0, .20); s.lineTo(.52, .20); s.lineTo(.52, .46); s.lineTo(1, 0); s.lineTo(.52, -.46); s.lineTo(.52, -.20); s.lineTo(0, -.20); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: .16, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 });
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .35, metalness: .1, emissive: '#ffffff', emissiveIntensity: .0 }); mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vColor.rgb * .30;'); };
  const m = new THREE.InstancedMesh(g, mat, cap); m.frustumCulled = false; m.renderOrder = 12; m.castShadow = true; const c = new THREE.Color(); let n = 0;
  return { mesh: m, begin() { n = 0; }, put(x, y, z, a, len, w, r, gg, b) { if (n >= cap || Math.abs(len) < 1e-3) return; E.set(0, 0, a); Q.setFromEuler(E); V.set(x, y, z); ONE.set(len, w, w); M4.compose(V, Q, ONE); ONE.setScalar(1); m.setMatrixAt(n, M4); m.setColorAt(n, c.setRGB(r, gg, b)); n++; }, commit() { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
}

/** metal dust: small flakes that fall and turn. add(x, y, z, size, turn, r, g, b) */
export function buildFlakes(cap = 500) {
  const g = new THREE.OctahedronGeometry(1, 0); g.scale(1, .5, .16); const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 1, roughness: .35 }), cap); m.frustumCulled = false; m.castShadow = true; const c = new THREE.Color(); let n = 0;
  return { mesh: m, begin() { n = 0; }, add(x, y, z, s, q, r = .75, gg = .77, b = .8) { if (n >= cap) return; E.set(q, q * 1.7, q * .6); Q.setFromEuler(E); M4.compose(V.set(x, y, z), Q, ONE.setScalar(s)); ONE.setScalar(1); m.setMatrixAt(n, M4); m.setColorAt(n, c.setRGB(r, gg, b)); n++; }, commit() { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } };
}

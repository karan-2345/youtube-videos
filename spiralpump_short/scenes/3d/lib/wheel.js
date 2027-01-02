// scenes/3d/lib/wheel.js -- the spiral pump: a paddle wheel whose clear pipe winds inwards to the axle. It turns about z, counter-clockwise seen from +z.
//   buildCoil(M)    the clear pipe on the wheel, all in the vertex shader (uN loops, any number), with the plugs of water from plugs.js inside
//   buildWheel(M)   paddles, spokes, rims, hub, the scoop at the open mouth, the clips that hold the loops, buckets (the wheel before the pump)
//   buildStand(M)   the pier, the bearing, the axle and the sleeve that turns on one side and stands still on the other, whole or cut open
//   buildHose(M)    the pipe that has no sleeve yet: one end turns, the other does not, so it wrings itself shut
import * as THREE from 'three';
import { patch, mesh, V3, cl, sm, hsh } from './common.js';
import { merge, rbox, turnedZ, ringZ, screwRing } from './geo.js';
import { WATER, waterU, noiseTex } from './flow.js';
import { R0, PITCH, CURL, RH, path } from './plugs.js';

const TAU = 2 * Math.PI;
export const RO = .066, RI = .055, PLUGS = 8, RIM = 1.33, PAD = 1.68;                  // the pipe outside and inside; the rims; the tips of the paddles
const f = (x) => x.toFixed(5);
export const GLSL_PATH = `const float R0 = ${f(R0)}, TAU2 = 6.2831853, CURL = ${f(CURL)}, RH = ${f(RH)}, PIT = ${f(PITCH)}; uniform float uN;
  float Rof(float a){ float e = uN * TAU2, b = R0 - PIT * a / TAU2; if (a <= e) return b; float q = clamp((a - e) / CURL, 0., 1.), re = R0 - PIT * (e + CURL) / TAU2; return b - (re - RH) * q * q * (3. - 2. * q); }
  vec3 Pof(float a){ float r = Rof(a); return vec3(r * cos(a), -r * sin(a), 0.); }`;

/** the look of water behind clear plastic, shared by the coil, the hill pipe and the sleeve */
export const TUBEWATER = `${WATER}
  // k: across the pipe -1 .. 1; q: along it, carried with the water; top: metres below the surface
  vec4 tubeWater(sampler2D tN, float k, float q, float top, float fr, float seed){
    float c0 = sqrt(max(1. - k * k, 0.)); vec2 p = vec2(q, k * ${f(RI)} + seed * .37); vec3 a = texture2D(tN, p * vec2(.9, 3.0)).rgb, b = texture2D(tN, p * vec2(2.1, 5.2) + .31).rgb, n = clamp((mix(a, b, .45) - .5) * 1.3 + .5, 0., 1.);
    vec3 deep = vec3(.004, .044, .165), mid = vec3(.016, .125, .360); vec3 c = mix(mid, deep, .34 + .60 * c0 - .45 * (n.r - .5)); c += mid * .50 * smoothstep(.62, .95, n.b);
    c += vec3(.20, .42, .62) * smoothstep(.030, .004, top) * (.6 + .5 * c0);                    // the bright skin at the surface
    c += vec3(.05, .13, .22) * pow(abs(k), 5.);                                                  // light creeping in along the wall
    return vec4(c * uLit, .97); }`;

export const pale = { color: '#c9d0d3', roughness: .62, metalness: 0 };                          // the far half of the clear pipe: pale, so blue reads as water and pale as air
export const glassMat = (U, o) => { const m = patch(new THREE.MeshPhysicalMaterial({ color: '#dfe9ee', roughness: .16, metalness: 0, transparent: true, opacity: .13, envMapIntensity: .9, depthWrite: false }), { uniforms: U, ...o, frag: { ...(o.frag || {}),
  '#include <opaque_fragment>': `{ float fz = pow(max(1. - abs(dot(normal, normalize(vViewPosition))), 0.), 2.6); diffuseColor.a = clamp(.05 + .62 * fz + .30 * dot(outgoingLight, vec3(.10)), 0., .85); outgoingLight = min(outgoingLight, vec3(1.25)); }\n #include <opaque_fragment>` } }); m.userData.wet = true; return m; };

export function buildCoil(M) {
  const U = { uN: { value: 5 }, uP: { value: Array.from({ length: PLUGS }, () => new THREE.Vector4(-9, -9, 0, 0)) }, uQ: { value: Array.from({ length: PLUGS }, () => new THREE.Vector4()) }, uPress: { value: 0 }, uPulse: { value: -9 }, uPulseK: { value: 0 }, uCrim: { value: new THREE.Color('#a80f1c') }, tN: { value: noiseTex() }, ...waterU(), uA1: { value: 1 }, uFocus: { value: 0 }, uGlow: { value: 0 } };
  const RN = 720, tube = (f0, f1, K) => { const P = [], I = []; for (let i = 0; i <= RN; i++) for (let k = 0; k <= K; k++) P.push(i / RN, f0 + (f1 - f0) * k / K, 0); for (let i = 0; i < RN; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + 1, c = a + K + 1, d = c + 1; I.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(V3(), 1.6); return g; };
  // position.x = 0..1 along the pipe, position.y = the angle round it (0 faces +z)
  const head = `varying vec4 vC; varying float vWy, vTy; uniform float uA1; ${GLSL_PATH} vec3 cN;
    vec3 coil(float r){ float a = position.x * (uN * TAU2 + CURL) * uA1; vec3 c = Pof(a), T = normalize(Pof(a + .004) - Pof(a - .004)), B = vec3(-T.y, T.x, 0.); cN = vec3(0., 0., 1.) * cos(position.y) + B * sin(position.y); vec3 p = c + cN * r; vC = vec4(a, sin(position.y), Rof(a), cos(position.y)); vWy = (modelMatrix * vec4(p, 1.)).y; vTy = (mat3(modelMatrix) * T).y; return p; }`;
  const vert = (r, sg = 1) => ({ '#include <beginnormal_vertex>': `vec3 cP = coil(${f(r)}); vec3 objectNormal = cN * ${f(sg)};`, '#include <begin_vertex>': 'vec3 transformed = cP;' });
  // which plug is at angle a, and how far under its surface: x = signed distance (m) into the water, y = plug index, z = pressure of the air here
  const look = `varying vec4 vC; varying float vWy, vTy; uniform vec4 uP[${PLUGS}], uQ[${PLUGS}]; uniform float uPress, uPulse, uPulseK; uniform vec3 uCrim;
    vec3 inPlug(){ float a = vC.x, best = -9., id = -1.; float st = smoothstep(.12, .42, abs(vTy)), ty = max(abs(vTy), .25); for (int i = 0; i < ${PLUGS}; i++){ vec4 p = uP[i]; if (p.x < -5.) continue; float da = (a - p.x) * vC.z, db = (p.y - a) * vC.z; 
        float ha = clamp((p.z - vWy) / ty, -.25, .25), hb = clamp((p.w - vWy) / ty, -.25, .25); if (abs(da) < .22 && uQ[i].z > .5) da = mix(da, ha, st); if (abs(db) < .22 && uQ[i].w > .5) db = mix(db, hb, st); float d = min(da, db); if (d > best){ best = d; id = float(i); } } return vec3(best, id, 0.); }
    uniform float uFocus, uGlow; float airP(){ float a = vC.x, pr = 0., bd = 99., id = -1.; for (int i = 0; i < ${PLUGS}; i++){ if (uP[i].x < -5.) continue; float d = a - uP[i].y; if (d > -.02 && d < bd){ bd = d; pr = uQ[i].x; id = uQ[i].y; } } if (uFocus > .5) pr = abs(id - uFocus) < .5 ? uGlow : 0.; return pr; }`;
  const group = new THREE.Group(), backG = tube(Math.PI * .5, Math.PI * 1.5, 10), frontG = tube(-Math.PI * .5, Math.PI * .5, 12);
  const crim = `{ float p = uPress * smoothstep(.0, 1., airP()); float w = uPulseK * exp(-pow((vC.x - uPulse) * 1.6, 2.)); diffuseColor.rgb = mix(diffuseColor.rgb, uCrim * .95, clamp(p * .92 + w, 0., .96)); }`;
  const back = new THREE.Mesh(backG, patch(new THREE.MeshStandardMaterial({ ...pale, side: THREE.DoubleSide }), { uniforms: U, vHead: head, vert: vert(RO), fHead: look, frag: { '#include <color_fragment>': `#include <color_fragment>\n ${crim}` } }));
  back.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { uniforms: U, vHead: head, vert: { '#include <begin_vertex>': `vec3 transformed = coil(${f(RO)});` } });
  const wm = new THREE.ShaderMaterial({ transparent: true, depthWrite: true, uniforms: U, vertexShader: `${head} varying vec3 vN, vV; void main(){ vec3 p = coil(${f(RI)}); vec4 mv = modelViewMatrix * vec4(p, 1.); vN = normalMatrix * cN; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN, vV; uniform sampler2D tN; ${look} ${TUBEWATER}
      void main(){ vec3 w = inPlug(); if (w.x < 0.) { float p = uPress * smoothstep(.0, 1., airP()), pw = uPulseK * exp(-pow((vC.x - uPulse) * 1.6, 2.)); float al = clamp(p * .5 + pw * .8, 0., .9); if (al < .01) discard; gl_FragColor = vec4(uCrim * (.70 + 1.1 * pw) * uLit, al); return; }
        int i = int(w.y + .5); vec4 q = uQ[i]; float al = (vC.x - uP[i].x) * vC.z; vec4 c = tubeWater(tN, vC.y, al, w.x, 0., q.y); vec3 N = normalize(vN), V = normalize(vV); c.rgb += vec3(.85, .92, 1.) * pow(max(dot(reflect(-V, N), normalize(vec3(.30, .80, .52))), 0.), 26.) * .30 * uLit; gl_FragColor = c; }` });
  const water = new THREE.Mesh(frontG, wm); water.renderOrder = 4; water.userData.water = 1;
  const glass = new THREE.Mesh(frontG, glassMat(U, { vHead: head, vert: vert(RO) })); glass.renderOrder = 5;
  for (const m of [back, water, glass]) { m.frustumCulled = false; group.add(m); } back.castShadow = back.receiveShadow = true; 
  /** S: what plugs.js says at this instant; n: loops */
  function set(n, S) { U.uN.value = n; const p = path(n); for (let i = 0; i < PLUGS; i++) { const q = S && S.P[i], P = U.uP.value[i], Q = U.uQ.value[i]; if (!q) { P.set(-9, -9, 0, 0); Q.set(0, 0, 0, 0); continue; } const full = q.b >= S.len - .01; P.set(p.a(Math.max(0, q.a)), full ? p.aMax + .3 : p.a(q.b), q.ya, q.yb); Q.set(q.pr / 5.3, q.id % 17, q.a > .02 ? 1 : 0, full ? 0 : 1); } }
  return { group, U, set, back, water, glass };
}

/** weathered timber: long grain along the local axis ax */
export function timber(ax = 'z', color = '#8d8880') {
  return patch(new THREE.MeshStandardMaterial({ color, roughness: .88 }), { uniforms: { tN: { value: noiseTex() } }, vHead: 'varying vec3 vLP; varying float vId;', vert: { '#include <begin_vertex>': `#include <begin_vertex>\n vLP = position; vId = 0.;\n #ifdef USE_INSTANCING\n vId = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.9, 78.2, 37.7))) * 437.5);\n #endif` }, fHead: 'varying vec3 vLP; varying float vId; uniform sampler2D tN;', frag: { '#include <color_fragment>': `#include <color_fragment>
    { vec3 q = vLP + vId * 3.; ${ax === 'z' ? 'float l = q.z; vec2 c = q.xy;' : ax === 'x' ? 'float l = q.x; vec2 c = q.yz;' : 'float l = q.y; vec2 c = q.xz;'} float s = c.x + c.y * .83; float a = texture2D(tN, vec2(l * .35, s * 2.6)).r, b = texture2D(tN, vec2(l * .9, s * 11.)).g, d = texture2D(tN, vec2(l * .5 + .3, s * 7.)).b; diffuseColor.rgb *= .52 + .55 * a + .38 * b; diffuseColor.rgb *= 1. - .45 * smoothstep(.62, .92, d); }` } });
}

export function buildWheel(M) {
  const g = new THREE.Group(), pad = timber('z', '#8f8a81'), sp = timber('x', '#827d75'), add = (geo, m) => { const q = mesh(geo, m); g.add(q); return q; }, inst = (geo, m, L) => { const q = new THREE.InstancedMesh(geo, m, L.length); L.forEach((x, i) => q.setMatrixAt(i, x)); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; g.add(q); return q; };
  const rotZ = (a, x, y, z) => new THREE.Matrix4().makeRotationZ(a).multiply(new THREE.Matrix4().makeTranslation(x, y, z)), NP = 14, NS = 7;
  // two rims of bent timber with a steel band, spokes between the hub and the rims, paddles on brackets
  const Z1 = -.155, Z2 = -.70;
  for (const z of [Z1, Z2]) { add(ringZ(RIM - .085, RIM, z - .024, z + .024, .006, 160), timber('y', '#827d75')); add(ringZ(RIM, RIM + .010, z - .020, z + .020, .002, 160), M.plate); }
  inst(rbox(1.14, .085, .036, .006), sp, Array.from({ length: NS * 2 }, (_, i) => rotZ((i % NS) / NS * TAU + .2, .14 + .57, 0, i < NS ? Z1 : Z2)));
  const paddles = inst(rbox(.40, .030, .66, .006), pad, Array.from({ length: NP }, (_, i) => rotZ((i + .5) / NP * TAU, PAD - .20, 0, -.43)));
  inst(rbox(.30, .022, .030, .004), M.plate, Array.from({ length: NP * 2 }, (_, i) => rotZ((i % NP + .5) / NP * TAU, RIM + .06, -.026, i < NP ? Z1 - .012 : Z2 + .012)));
  inst(screwRing(1, 0, 0, .012), M.screw, Array.from({ length: NP * 4 }, (_, i) => rotZ((i % NP + .5) / NP * TAU, RIM + .02 + .12 * (i >= NP * 2), .016, [Z1 - .012, Z2 + .012][Math.floor(i / NP) % 2]).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2))));
  // the hub: a steel drum the spokes run into, a cap with bolts, and the elbow that takes the pipe into the hollow axle
  add(turnedZ([[0, -.78], [.150, -.78], [.158, -.772], [.158, -.10], [.150, -.092], [.115, -.092], [.115, .052], [.108, .060], [0, .060]].map(([r, z]) => [r, z]), 96), M.turnedDark); add(ringZ(.115, .215, Z1 - .034, Z1 + .034, .006, 96), M.plate); add(ringZ(.115, .215, Z2 - .034, Z2 + .034, .006, 96), M.plate); add(screwRing(NS * 2, .187, Z1 + .034, .013), M.screw); add(screwRing(6, .078, .060, .013), M.screw);
  // the scoop at the open mouth: it looks forwards, along the way it moves
  const scoop = new THREE.Group(); { const pr = [[RI, -.05], [RO + .010, -.05], [RO + .012, .0], [.092, .07], [.150, .20], [.158, .214], [.150, .214], [.084, .07], [RI + .004, .0], [RI, -.05]]; const s = mesh(turnedZ(pr.map(([r, z]) => [r, z]), 56), M.copper); s.rotation.x = -Math.PI / 2; scoop.add(s); const c = mesh(ringZ(RO, RO + .016, -.055, -.020, .003, 48), M.plate); c.rotation.x = -Math.PI / 2; scoop.add(c); scoop.position.set(R0, 0, 0); } g.add(scoop);
  // clips that hold every loop to the spokes
  const clipG = new THREE.TorusGeometry(RO + .006, .0075, 8, 20, Math.PI).rotateY(Math.PI / 2).rotateX(Math.PI / 2), legG = merge([-1, 1].map((k) => new THREE.BoxGeometry(.013, .013, .13).translate(0, k * (RO + .006), -.066))), clip = new THREE.InstancedMesh(merge([clipG, legG]), M.screw, NS * 6); clip.castShadow = true; clip.frustumCulled = false; g.add(clip);
  const m4 = new THREE.Matrix4(); function clips(n) { let i = 0; for (let k = 0; k < 6; k++) for (let j = 0; j < NS; j++) { const an = j / NS * TAU + .2, a = ((-an % TAU) + TAU) % TAU + k * TAU, on = a > .12 ? sm(n * TAU - a, .0, .25) : 0; const r = R0 - PITCH * a / TAU; m4.makeRotationZ(an).multiply(new THREE.Matrix4().makeTranslation(r, 0, 0)).multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)); if (on < .01) m4.scale(V3(0, 0, 0)); else m4.scale(V3(on, on, on)); clip.setMatrixAt(i++, m4); } clip.instanceMatrix.needsUpdate = true; }
  // ---- before the pump: twelve wooden buckets on the front rim, open forwards
  const buckets = new THREE.Group(), NB = 12, BL = []; { const wood = timber('y', '#8b867d'), body = merge([rbox(.26, .030, .28, .004).translate(0, -.15, 0), rbox(.022, .31, .28, .004).translate(-.12, 0, 0), rbox(.022, .31, .28, .004).translate(.12, 0, 0), rbox(.24, .31, .020, .004).translate(0, 0, -.13), rbox(.24, .31, .020, .004).translate(0, 0, .13)]), band = merge([-.09, .09].map((y) => merge([rbox(.272, .022, .292, .003).translate(0, y, 0)]))); for (let i = 0; i < NB; i++) { const b = new THREE.Group(), o = mesh(body, wood); b.add(o); const bd = mesh(merge([-.09, .09].flatMap((y) => [rbox(.270, .022, .006, .001).translate(0, y, .144), rbox(.006, .022, .286, .001).translate(.134, y, 0), rbox(.006, .022, .286, .001).translate(-.134, y, 0)])), M.plate); b.add(bd); b.userData.a = (i + .25) / NB * TAU; b.rotation.z = b.userData.a; b.position.set(Math.cos(b.userData.a) * 1.36, Math.sin(b.userData.a) * 1.36, .055); buckets.add(b); BL.push(b); } } g.add(buckets); buckets.visible = false;
  return { group: g, scoop, clips, clip, buckets: { group: buckets, list: BL, n: NB }, paddles, NP };
}

/** hatched steel for a cut face */
export const cutMat = (color = '#c9cdd0') => patch(new THREE.MeshStandardMaterial({ color, roughness: .5, metalness: .1, side: THREE.DoubleSide, emissive: '#1b1d1f' }), { vHead: 'varying vec3 vLP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLP = position;' }, fHead: 'varying vec3 vLP;', frag: { '#include <color_fragment>': `#include <color_fragment>
  { float q = (vLP.y + vLP.z) * 90., w = fwidth(q); diffuseColor.rgb *= 1. - .38 * smoothstep(.5 + w, .5 - w, abs(fract(q) - .5) * 2.) * clamp(1.2 - w, 0., 1.); }` } });

export const AX = { bear: -1.05, s0: -1.40, s1: -1.86, out: -1.90 };       // the bearing, the sleeve's two ends, where the pipe that stands still begins
export function buildStand(M, stoneGeo, stoneMat) {
  const g = new THREE.Group(), add = (geo, m, p = g) => { const q = mesh(geo, m); p.add(q); return q; };
  // a pier of dressed stone, built in four courses, standing at the edge of the stream
  const H = [.40, .36, .38, .34]; let y = -.215; H.forEach((h, i) => { const n = i % 2 ? 2 : 1, D = 1.14 + i * .035, W = .62 + i * .05; for (let k = 0; k < n; k++) { const d = D / n, q = add(stoneGeo(W, h - .012, d - .010, i * 5.1 + k * 2.3), stoneMat); q.position.set(0, y - h / 2, -1.48 - D / 2 + d * (k + .5) + .01); } y -= h; });
  // the bearing: a cast block with a cap, two bolts, and the steel axle in it
  const block = (z, w = .15) => { add(rbox(.40, .055, w, .012).translate(0, -.187, z), M.cast); add(rbox(.21, .15, w * .86, .02).translate(0, -.10, z), M.cast); add(ringZ(.066, .118, z - w * .42, z + w * .42, .008, 64), M.cast); for (const k of [-1, 1]) add(screwRing(1, 0, 0, .017).rotateX(-Math.PI / 2).translate(k * .155, -.160, z), M.screw); };
  block(AX.bear);
  const turning = new THREE.Group(); g.add(turning); add(turnedZ([[0, -1.30], [.060, -1.30], [.060, -.76], [0, -.76]], 64), M.turnedDark, turning); add(ringZ(.06, .088, -.90, -.86, .006, 48), M.plate, turning);
  // ---- the sleeve: the clear end of the axle's pipe turns, two discs guide it, waxed twine seals it; round it the iron housing stands still
  const s0 = AX.s0, s1 = AX.s1, prof = [[.072, s0], [.150, s0], [.150, s0 - .035], [.116, s0 - .045], [.116, s1 + .06], [.150, s1 + .05], [.150, s1 + .015], [.094, s1 + .015], [.094, s1], [.056, s1], [.056, s1 + .055], [.090, s1 + .075], [.090, s0 - .030], [.072, s0 - .030], [.072, s0]];      // outside and back along the bore
  const P2 = prof.slice().reverse();      // turnedZ wants the solid on its left
  const whole = new THREE.Group(), half = new THREE.Group(), inner = new THREE.Group(); g.add(whole, half, inner); const hol = (a0, aL) => turnedZ(P2, 96, a0, aL); add(hol(0, TAU), M.cast, whole);
  add(hol(Math.PI / 2, Math.PI), M.cast, half); { const s = new THREE.Shape(); prof.forEach(([r, z], i) => (i ? s.lineTo(z, r) : s.moveTo(z, r))); s.closePath(); const f1 = new THREE.ShapeGeometry(s); const toYZ = (geo, k) => { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getX(i), r = p.getY(i); p.setXYZ(i, .0005, k * r, z); } geo.computeVertexNormals(); const n = geo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 1, 0, 0); return geo; }; const cm = cutMat(); const f2 = f1.clone(); add(toYZ(f1, 1), cm, half); add(toYZ(f2, -1), cm, half); }
  for (const p of [whole, half]) { add(rbox(.34, .05, .10, .01).translate(p === half ? -.0 : 0, -.190, (s0 + s1) / 2), M.cast, p); add(rbox(.16, .09, .085, .01).translate(0, -.135, (s0 + s1) / 2), M.cast, p); for (const k of [-1, 1]) add(screwRing(1, 0, 0, .016).rotateX(-Math.PI / 2).translate(k * .135, -.165, (s0 + s1) / 2), M.screw, p); }
  add(screwRing(6, .128, 0, .012).translate(0, 0, s0), M.screw, whole);
  // what turns inside
  const spin = new THREE.Group(); inner.add(spin); const discG = (z) => { const holes = Array.from({ length: 6 }, (_, i) => { const a = i / 6 * TAU; return [Math.cos(a) * .073, Math.sin(a) * .073, .0075]; }); return [ringZ(.054, .0885, z - .010, z + .010, .003, 72), merge(holes.map(([x, y, r]) => new THREE.CylinderGeometry(r, r, .0212, 14).rotateX(Math.PI / 2).translate(x, y, z)))]; };
  for (const z of [s0 - .075, s1 + .125]) { const [a, b] = discG(z); add(a, M.brass, spin); add(b, M.dark, spin); }
  const wax = new THREE.MeshStandardMaterial({ color: '#c9c1ac', roughness: .8 }), pk = []; for (let i = 0; i < 7; i++) pk.push(new THREE.TorusGeometry(.0722, .0168, 12, 72).translate(0, 0, s0 - .118 - i * .0278)); add(merge(pk), patch(wax, { vHead: 'varying vec3 vLP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLP = position;' }, fHead: 'varying vec3 vLP;', frag: { '#include <color_fragment>': '#include <color_fragment>\n { float a = atan(vLP.y, vLP.x); float tw = sin(a * 74. + (length(vLP.xy) - .072) * 260.); diffuseColor.rgb *= .80 + .22 * smoothstep(-.6, .8, tw); }' } }), inner);
  const tubeP = clearTube([[0, 0, -1.26], [0, 0, -1.45], [0, 0, -1.65], [0, 0, s1 + .075]], { side: [1, 0, 0], stripes: true, ro: .054, ri: .045 }); spin.add(tubeP.back, tubeP.stripe); inner.add(tubeP.water, tubeP.glass);
  return { group: g, whole, half, inner, spin, turning, tube: tubeP, cutOpen(on) { whole.visible = !on; half.visible = on; }, showSleeve(on) { whole.visible = on && whole.visible; half.visible = on && half.visible; inner.visible = on; } };
}

/** a clear pipe that stands still, along a curve, with slugs of water in it (the hill pipe, the sleeve's middle). tex: slugs as a texture, see slugTex() */
export function clearTube(pts, { side = [0, 0, 1], ro = .080, ri = .068, step = .03, stripes = false, seg = 12, curve = null } = {}) {
  const c = curve || new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)), false, 'centripetal'); c.arcLengthDivisions = 1200; const len = c.getLength(), n = Math.ceil(len / step), sd = (s, t) => V3(...(typeof side === 'function' ? side(s, len, t) : side)).normalize();
  const F = []; for (let i = 0; i <= n; i++) { const u = i / n, p = c.getPointAt(u), t = c.getTangentAt(u), S = sd(u * len, t), N = S.clone().addScaledVector(t, -S.dot(t)).normalize(), B = V3().crossVectors(t, N); F.push([p, t, N, B, u * len]); }
  const strip = (f0, f1, r, K) => { const P = [], Nn = [], Q = [], I = []; F.forEach(([p, t, N, B, s]) => { for (let k = 0; k <= K; k++) { const a = f0 + (f1 - f0) * k / K, ca = Math.cos(a), sa = Math.sin(a), nx = N.x * ca + B.x * sa, ny = N.y * ca + B.y * sa, nz = N.z * ca + B.z * sa; P.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); Nn.push(nx, ny, nz); const ty = Math.sign(t.y || 1) * Math.max(.42, Math.abs(t.y)); Q.push(s, sa, s + ny * r / ty * Math.min(1, Math.abs(t.y) * 3)); } }); for (let i = 0; i < F.length - 1; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + 1, d = a + K + 1, e = d + 1; I.push(a, b, d, b, e, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 3)); g.setIndex(I); return g; };
  const U = { ...waterU(), tN: { value: noiseTex() }, tS: { value: null }, uLen: { value: len }, uS0: { value: -9 }, uS1: { value: 1e4 }, uCrim: { value: new THREE.Color('#a80f1c') }, uPress: { value: 0 } }, vHead = 'attribute vec3 aQ; varying vec3 vQ;', vert = { '#include <begin_vertex>': '#include <begin_vertex>\n vQ = aQ;' }, cutF = 'if (vQ.x < uS0 || vQ.x > uS1) discard;';
  const back = new THREE.Mesh(strip(Math.PI / 2, Math.PI * 1.5, ro, seg), patch(new THREE.MeshStandardMaterial({ ...pale, side: THREE.DoubleSide }), { uniforms: U, vHead, vert, fHead: 'varying vec3 vQ; uniform float uS0, uS1;', frag: { '#include <color_fragment>': `#include <color_fragment>\n ${cutF}` } })); back.castShadow = back.receiveShadow = true;
  const fg = strip(-Math.PI / 2, Math.PI / 2, ri, seg), water = new THREE.Mesh(fg, new THREE.ShaderMaterial({ transparent: true, depthWrite: true, side: THREE.DoubleSide, uniforms: U, vertexShader: 'attribute vec3 aQ; varying vec3 vQ, vN, vV; void main(){ vQ = aQ; vec4 mv = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vQ, vN, vV; uniform sampler2D tN, tS; uniform float uLen, uS0, uS1; ${TUBEWATER}
      void main(){ ${cutF} vec4 s = texture2D(tS, vec2(vQ.z / uLen, .5)); if (s.r < 0.) discard; vec4 c = tubeWater(tN, vQ.y, s.g, s.r, 0., s.b); vec3 N = normalize(vN), V = normalize(vV); c.rgb += vec3(.85, .92, 1.) * pow(max(dot(reflect(-V, N), normalize(vec3(.30, .80, .52))), 0.), 26.) * .30 * uLit; gl_FragColor = c; }` })); water.renderOrder = 4;
  const gg = strip(-Math.PI / 2, Math.PI / 2, ro, seg), glass = new THREE.Mesh(gg, glassMat(U, { vHead, vert, fHead: 'varying vec3 vQ; uniform float uS0, uS1;', frag: { '#include <color_fragment>': `#include <color_fragment>\n ${cutF}` } })); glass.renderOrder = 5;
  const out = { group: new THREE.Group(), back, water, glass, U, len, curve: c, F, frame(s) { const u = cl(s / len), p = c.getPointAt(u), t = c.getTangentAt(u), S = sd(s, t), N = S.addScaledVector(t, -S.dot(t)).normalize(); return { p, t, n: N, b: V3().crossVectors(t, N) }; } };
  if (stripes) { const L = []; for (const a of [0, 2.094, 4.189]) L.push(new THREE.BoxGeometry(.004, .012, len * .98).translate(ro + .001, 0, -1.26 - len / 2).rotateZ(a)); out.stripe = new THREE.Mesh(merge(L), new THREE.MeshStandardMaterial({ color: '#2b3034', roughness: .7 })); }
  for (const m of [back, water, glass]) { m.frustumCulled = false; out.group.add(m); } return out;
}
/** slugs along a pipe as a small float texture: r = metres into the water (negative in air), g = place inside the slug, b = its number. list: [[from, to, id], ...] along the pipe */
export function slugTex(N = 1024) {
  const a = new Float32Array(N * 4), t = new THREE.DataTexture(a, N, 1, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { tex: t, set(len, list) { for (let i = 0; i < N; i++) { const s = (i + .5) / N * len; let d = -9, g = 0, id = 0; for (const [p, q, k] of list) { const x = Math.min(s - p, q - s); if (x > d) { d = x; g = s - p; id = k; } } a[i * 4] = Math.max(-1, Math.min(1, d)); a[i * 4 + 1] = g; a[i * 4 + 2] = id; a[i * 4 + 3] = 1; } t.needsUpdate = true; } };
}

/** the pipe before there was a sleeve: from z0 (turned by tw radians) to z1 (standing still). It winds up, narrows and shuts */
export function buildHose(z0 = -1.24, z1 = -2.06) {
  const L = z0 - z1, NZ = 220, K = 40, P = [], I = []; for (let i = 0; i <= NZ; i++) for (let k = 0; k <= K; k++) P.push(i / NZ, k / K * TAU, 0); for (let i = 0; i < NZ; i++) for (let k = 0; k < K; k++) { const a = i * (K + 1) + k, b = a + 1, c = a + K + 1, d = c + 1; I.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length), 3)); g.setIndex(I); g.boundingSphere = new THREE.Sphere(V3(0, 0, (z0 + z1) / 2), 2);
  const U = { uTw: { value: 0 }, uSh: { value: 0 }, uWob: { value: 0 } }, head = `varying vec2 vH; uniform float uTw, uSh, uWob;
    vec3 hose(float u, float a){ float e = smoothstep(.02, .22, u) * smoothstep(.98, .78, u), k = uSh * e; float r1 = .070 * (1. + .10 * k), r2 = .070 * (1. - .94 * k); float gr = 1. + .05 * k * sin(a * 6.); vec2 q = vec2(cos(a) * r1, sin(a) * r2) * gr; float tw = uTw * (1. - smoothstep(.04, .96, u)); float c = cos(tw), s = sin(tw); q = vec2(c * q.x - s * q.y, s * q.x + c * q.y); float w = u * 9.; vec2 off = uWob * e * vec2(sin(w + 1.) , .6 * cos(w * 1.1)); return vec3(q + off, ${f(z0)} - u * ${f(L)}); }`;
  const vert = { '#include <beginnormal_vertex>': `float hu = position.x, ha = position.y; vec3 hP = hose(hu, ha), hA = hose(hu, ha + .03) - hose(hu, ha - .03), hB = hose(hu + .004, ha) - hose(hu - .004, ha); vec3 objectNormal = normalize(cross(hB, hA)); if (dot(objectNormal.xy, hP.xy - .5 * (hose(hu, ha + 3.14159) + hP).xy + 1e-6) < 0.) objectNormal = -objectNormal; vH = vec2(hu, ha);`, '#include <begin_vertex>': 'vec3 transformed = hP;' };
  const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ color: '#c6cccf', roughness: .6, side: THREE.DoubleSide }), { uniforms: U, vHead: head, vert, fHead: 'varying vec2 vH;', frag: { '#include <color_fragment>': `#include <color_fragment>
    { float q = vH.y / 6.2831853 * 4.; float s = abs(fract(q) - .5) * 2.; float w = fwidth(q) * 2.; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.035, .12, .30), smoothstep(.70 - w, .70 + w, s)); }` } }));
  m.customDepthMaterial = patch(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { uniforms: U, vHead: head, vert: { '#include <begin_vertex>': 'vH = vec2(0.); vec3 transformed = hose(position.x, position.y);' } }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return { mesh: m, U };
}

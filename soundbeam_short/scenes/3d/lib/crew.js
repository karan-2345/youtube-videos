// scenes/3d/lib/crew.js -- people from head to shoes (built by tools/crew.py on MakeHuman's own rig): the realistic head of
// human.js on a body in a uniform shirt, tie, shoulder boards, trousers and shoes, with hands that can hold on to things.
//   const p = new Crew(DATA, HEAD, HANDSKIN, { wear: 'shirt' | 'jumper', roll, shirt, trousers, shoes, face: {...} });  p.pose({ root, spine, armL, armR, legL, legR, face })
// Arms and legs reach for points in the space of p.group (two-bone solver); cloth flutters in the wind (p.wind). Units: cm.
import * as THREE from 'three';
import { NOISE } from './common.js';
import { Human, skinMaterial } from './human.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), ax = (v, a) => new THREE.Quaternion().setFromAxisAngle(v, a), D2 = Math.PI / 180;
const CREW = {};
export async function loadCrew(base = '/assets/man/') {
  if (CREW[base]) return CREW[base]; const J = await (await fetch(base + 'crew.json')).json(), B = await (await fetch(base + 'crew.bin')).arrayBuffer();
  const C = { float32: Float32Array, uint32: Uint32Array, uint16: Uint16Array }, out = { J };
  for (const [k, m] of Object.entries(J.arrays)) out[k] = new C[m.type](B, m.off, m.len);
  return (CREW[base] = out);
}

/** a geometry of the crew file; mirrored for the other side of the body */
function part(C, name, mirror) {
  const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.BufferAttribute(a, k), B = C.J.bones; let P = C[name + '_pos'], N = C[name + '_nor'], I = C[name + '_tri'], S = C[name + '_si'];
  if (mirror) { P = P.slice(); N = N.slice(); for (let i = 0; i < P.length; i += 3) { P[i] *= -1; N[i] *= -1; } I = I.slice(); for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; }
    const map = B.map((b) => (b.endsWith('.L') ? B.indexOf(b.slice(0, -1) + 'R') : b.endsWith('.R') ? B.indexOf(b.slice(0, -1) + 'L') : B.indexOf(b))); S = S.map((j) => map[j]); }
  g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(N, 3)); g.setAttribute('skinIndex', f(S, 4)); g.setAttribute('skinWeight', f(C[name + '_sw'], 4)); g.setAttribute('aO', f(C[name + '_ao'], 1)); g.setIndex(f(I, 1));
  const n = P.length / 3; g.setAttribute('aS', f(C[name + '_s'] || new Float32Array(n), 1)); if (C[name + '_uv']) { g.setAttribute('uv', f(C[name + '_uv'], 2)); g.setAttribute('aRest', f(new Float32Array(n * 3).fill(999), 3)); g.setAttribute('aThin', f(new Float32Array(n), 1)); }
  return g;
}

const BUMP = `
  // tilt the normal by a height field known only on screen (Mikkelsen); h in cm
  vec3 bumpN(vec3 p, vec3 n, float h){ vec3 sx = dFdx(p), sy = dFdy(p); vec3 r1 = cross(sy, n), r2 = cross(n, sx); float d = dot(sx, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(d) * n - g + 1e-9 * n); }`;
/** woven cloth that the wind can shake. kind: 'shirt' (placket, pockets, seams), 'plain', 'board' (four white bars), 'collar' */
export function cloth(W, { color = '#f3f1ee', kind = 'plain', rough = 0.86, sheen = 0.3, cut = 9, weave = 0.5, side = THREE.DoubleSide, bars = 4, flutter = 1 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: rough, metalness: 0, sheen, sheenRoughness: 0.55, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.4), side, envMapIntensity: 0.9 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, W, { uCut: { value: cut } });
    const FL = `uniform float uWind, uWT, uPuff; uniform vec3 uFlow;
      float flut(vec3 r, float s){ vec3 q = r * vec3(.10, .055, .10) - uFlow * uWT * 1.0; float a = vnoise3(q) - .5; vec3 q2 = r * vec3(.23, .10, .23) - uFlow * uWT * 1.9 + 7.; float b = vnoise3(q2) - .5; return a * 2.6 + b * 1.15; }`;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${NOISE}\n${FL}\n attribute float aO, aS; varying float vO, vS; varying vec3 vC; varying vec3 vVP;`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n vO = aO; vS = aS; vC = position; { float tk = aS >= 0. ? 1. : ${kind === 'knit' || kind === 'rib' ? '0.' : 'smoothstep(16., 30., position.y) + smoothstep(12., -8., position.y)'}; transformed += normalize(objectNormal) * ${flutter.toFixed(2)} * tk * (uWind * flut(position, aS) + uPuff); }`)
      .replace('#include <project_vertex>', '#include <project_vertex>\n vVP = mvPosition.xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${FL}\n${BUMP}\n uniform float uCut; uniform float uFrost; varying float vO, vS; varying vec3 vC; varying vec3 vVP;
      float ln(float x, float w){ return smoothstep(w, w * .35, abs(x)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n if (${kind === 'rib' ? 'false' : 'vS > uCut'}${kind === 'knit' ? '' : kind === 'shirt' ? ' || (vS < 0. && vC.y < 14.8 && abs(vC.x) < 26.)' : kind === 'trousers' ? ' || vC.y > 18.5 || vC.y < -72.8' : ''}) discard;
        float hC = 0.; float dk = 1.; float fw = length(fwidth(vC));
        ${kind === 'shirt' ? `if (vC.z > 0. && vS < 0.) { float x = vC.x, y = vC.y; float ed = smoothstep(1.75, 1.60, abs(x)); hC += .11 * ed; dk *= 1. - .30 * ln(abs(x) - 1.75, .10) - .16 * ln(abs(x) - 1.38, .06) * step(.3, fract(y * 3.2));
            float by = mod(y - 3.5, 8.6) - 4.3; float r = length(vec2(x, by)); hC += .12 * smoothstep(.56, .48, r); dk *= 1. - .40 * ln(r - .56, .10) - .55 * smoothstep(.10, .05, length(vec2(abs(x) - .13, abs(by) - .13)));
            vec2 p = vec2(abs(x) - 9.2, y - 42.); vec2 e = abs(p - vec2(0., -.2)) - vec2(4.6, 5.6); float box = max(e.x, e.y); hC += .08 * smoothstep(.06, -.06, box); dk *= 1. - .30 * ln(box, .10) - .15 * ln(box + .35, .06) * step(.3, fract((p.x + p.y) * 3.2));
            float fl = p.y - 3.4 + .9 * (1. - abs(p.x) / 4.6); dk *= 1. - .30 * ln(fl, .10) * step(box, 0.); float pb = length(vec2(p.x, p.y - 3.35)); hC += .1 * smoothstep(.50, .42, pb); dk *= 1. - .35 * ln(pb - .5, .09); }` : ''}
        ${kind === 'trousers' ? `{ float y = vC.y + 70.6; hC += .14 * smoothstep(.10, -.10, y); dk *= 1. - .28 * ln(y, .12) - .14 * smoothstep(-1.7, -2.2, y); }   // the hem, folded over and stitched` : ''}
        ${kind === 'board' ? `{ float u = vS * 9.2; float b = 0.; for (int i = 0; i < ${bars}; i++) b = max(b, smoothstep(.36, .30, abs(u - 8.1 + float(i) * 1.18))); vec3 sil = vec3(.80, .79, .77) * (.75 + .5 * step(.5, fract((vC.z * 3. + u * 2.)))); diffuseColor.rgb = mix(diffuseColor.rgb, sil, b); hC += .06 * b; }` : ''}
        ${kind === 'knit' ? `{ // stocking stitch: columns of little Vs, and ribs along the hem; seen only from near, a soft grain from further away
            float an = atan(vC.x, vC.z - 1.), hem = smoothstep(6.6, 6.2, vC.y) * step(vS, -.5); vec2 q = vS < -.5 ? vec2(an * 17. / .52, vC.y / .40) : vec2(atan(vC.z, vC.y - 45.) * 7. / .52, vS * 52. / .40);
            float cx = fract(q.x) - .5, v = fract(q.y - abs(cx) * 1.1), k = smoothstep(.34, .10, fw) * (1. - hem); float st = (1. - smoothstep(.16, .5, abs(cx))) * .35 + .65 * smoothstep(0., .35, v) * smoothstep(1., .65, v); hC += k * .085 * st; dk *= 1. - .34 * k * (1. - st);
            float rb = cos(an * 6.2832 * 21.) * .5 + .5, kr = smoothstep(.9, .25, fw) * hem; hC += .16 * kr * rb; dk *= 1. - .34 * kr * (1. - rb); hC -= .20 * smoothstep(.5, .0, abs(vC.y - 6.5)) * step(vS, -.5); }` : ''}
        ${kind === 'rib' ? `{ float rb = cos(vS * 6.2832 / .62) * .5 + .5, k = smoothstep(.45, .12, fw); hC += .11 * k * rb; dk *= 1. - .40 * k * (1. - rb); }` : ''}
        { vec2 q = vec2(vC.x + vC.z * .7, vC.y + vC.z * .2) * 15.; float k = smoothstep(.055, .015, fw) * ${weave.toFixed(2)}; vec2 c = fract(q) - .5; float th = mod(floor(q.x) + floor(q.y), 2.); hC += k * .010 * (th > .5 ? cos(c.x * 3.14) : cos(c.y * 3.14)); dk *= 1. - .22 * k * smoothstep(.30, .5, max(abs(c.x), abs(c.y))); }
        float mw = smoothstep(.9, .2, fw); hC += mw * (.10 * (vnoise3(vC * vec3(.9, .45, .9)) - .5) + .035 * (vnoise3(vC * 2.6 + 9.) - .5));
        diffuseColor.rgb *= dk * (.97 + .06 * vnoise3(vC * .35));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.93, .94, .96), uFrost * smoothstep(.45, .75, vnoise3(vC * 1.1) * .6 + vnoise3(vC * 6.) * .4) * .55);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal = bumpN(vVP, normal, hC + ${flutter.toFixed(2)} * uWind * flut(vC, vS));`)
      .replace('#include <aomap_fragment>', '{ float a = mix(1., vO, .85); reflectedLight.indirectDiffuse *= a; reflectedLight.directDiffuse *= mix(1., a, .45); reflectedLight.indirectSpecular *= a; }')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(1.);');
  };
  const key = ['cloth', kind, weave, bars, flutter].join(); m.customProgramCacheKey = () => key; return m;
}

const FLEX = { rest: { f: [[12, 18, 10], [16, 22, 12], [18, 24, 12], [20, 24, 12]], t: [[0, 0], [8, 0], [10, 0]] }, grip: { f: [[52, 62, 34], [58, 66, 36], [62, 66, 36], [66, 64, 34]], t: [[18, -14], [16, -2], [24, 2]] },
  fist: { f: [[70, 95, 55], [74, 98, 58], [78, 98, 58], [80, 94, 52]], t: [[26, -26], [28, -4], [40, 4]] }, open: { f: [[-6, 6, 4], [-4, 6, 4], [-4, 8, 4], [-2, 10, 6]], t: [[-10, 8], [-4, 0], [-4, 0]] }, pinch: { f: [[42, 46, 22], [66, 78, 40], [74, 84, 46], [78, 84, 46]], t: [[20, -22], [10, -6], [14, 0]] }, cup: { f: [[6, 14, 10], [8, 16, 12], [10, 18, 12], [12, 20, 14]], t: [[-16, 14], [-2, 0], [6, 0]] }, poke: { f: [[14, 14, 6], [62, 88, 50], [70, 92, 54], [74, 90, 50]], t: [[24, -20], [24, -4], [30, 2]] } };

export class Crew {
  constructor(C, HD, BT, { wear = 'shirt', face = {}, roll = false, shirt = null, trousers = '#323849', tie = null, boards = 0, shoes = '#1a1816', socks = '#15161a', scale = 1 } = {}) {
    this.C = C; this.group = new THREE.Group(); this.group.scale.setScalar(scale); this.scale = scale; const J = C.J; this.B = J.bones; this.bi = Object.fromEntries(J.bones.map((b, i) => [b, i])); this.hd = J.head.map((p) => V(...p)); this.tl = J.tail.map((p) => V(...p));
    this.bones = J.bones.map((b, i) => { const o = new THREE.Bone(); o.name = b; return o; }); this.bones.forEach((o, i) => { const p = J.parent[i]; if (p < 0) { o.position.copy(this.hd[i]); this.group.add(o); } else { o.position.copy(this.hd[i]).sub(this.hd[p]); this.bones[p].add(o); } });
    this.group.updateMatrixWorld(true); this.skel = new THREE.Skeleton(this.bones);
    const W = (this.W = { uWind: { value: 0 }, uWT: { value: 0 }, uPuff: { value: 0 }, uFlow: { value: V(0, 1.1, 0) }, uFrost: { value: 0 } }), sc = shirt || '#f1efec';
    const add = (g, m) => { const o = new THREE.SkinnedMesh(g, m); o.bind(this.skel, new THREE.Matrix4()); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; this.group.add(o); return o; };
    this.parts = {}; const P = this.parts, knit = wear === 'jumper';
    if (knit) { const km = cloth(W, { color: sc, kind: 'knit', cut: 1.90, rough: 0.95, sheen: 0.55, weave: 0, flutter: 0.4 }); P.shirt = add(part(C, 'jumper'), km); P.hem = add(part(C, 'hem'), km); const rm = cloth(W, { color: sc, kind: 'rib', rough: 0.95, sheen: 0.55, weave: 0, flutter: 0 }); P.collar = add(part(C, 'band'), rm); P.cuffL = add(part(C, 'ribL'), rm); P.cuffR = add(part(C, 'ribL', true), rm); }
    else { const shirtM = cloth(W, { color: sc, kind: 'shirt', cut: roll ? 1.36 : 1.90 });
    P.shirt = add(part(C, 'shirt'), shirtM); P.collar = add(part(C, 'collar'), cloth(W, { color: sc, kind: 'collar', flutter: 0.25 }));
    const cuff = roll ? 'rollL' : 'cuffL', cm = cloth(W, { color: sc, flutter: 0.5 }); P.cuffL = add(part(C, cuff), cm); P.cuffR = add(part(C, cuff, true), cm); }
    const tm = cloth(W, { color: trousers, kind: 'trousers', rough: 0.92, sheen: 0.45, flutter: 0.7 }); P.trousers = add(part(C, 'trousers'), tm);
    const leather = new THREE.MeshPhysicalMaterial({ color: shoes, roughness: 0.58, clearcoat: 0.12, clearcoatRoughness: 0.5 }), rubber = new THREE.MeshStandardMaterial({ color: '#0a0a0b', roughness: 0.8 });
    const sk = cloth(W, { color: socks, flutter: 0 }); add(part(C, 'sockL'), sk); add(part(C, 'sockL', true), sk);
    const strap = leather.clone(); strap.onBeforeCompile = (q) => { q.vertexShader = q.vertexShader.replace('#include <skinning_vertex>', 'transformed += normalize(objectNormal) * .35;\n#include <skinning_vertex>').replace('#include <project_vertex>', '#include <project_vertex>\n { vec4 nb = projectionMatrix * vec4(mvPosition.xy, mvPosition.z + min(5., -mvPosition.z * .2), 1.); gl_Position.z = nb.z / nb.w * gl_Position.w; }'); }; strap.customProgramCacheKey = () => 'strap'; if (!knit) P.belt = add(part(C, 'belt'), strap);   /* the belt is drawn a little nearer than it is, so that the cloth never breaks through it */ for (const mir of [false, true]) { add(part(C, 'shoeL', mir), leather); add(part(C, 'soleL', mir), rubber); }
    if (boards) { const bm = cloth(W, { color: '#0e1014', kind: 'board', bars: boards, flutter: 0.3 }); P.bL = add(part(C, 'boardL'), bm); P.bR = add(part(C, 'boardL', true), bm); }
    // the head, and hands in the same skin
    this.human = new Human(HD, face); this.human.U.uDress.value = 2; this.group.add(this.human.group); this.human.group.matrixAutoUpdate = false;
    const hu = { ...this.human.U, uGlowL: { value: 0 }, uGlowR: { value: 0 }, uAge: { value: 0 }, uFlush: { value: 0 }, uScalp: { value: 0 }, uOpenHand: { value: 1 } }; this.HU = hu;
    P.handL = add(part(C, 'handL'), skinMaterial(BT, hu)); P.handR = add(part(C, 'handL', true), skinMaterial(BT, hu)); P.handL.material.normalScale.set(1, -1); P.handR.material.normalScale.set(-1, -1);
    if (tie) this.makeTie(tie); else this.human.U.uDress.value = knit ? 2 : 3;   // a T-shirt under the open collar
    // rest frames of the limbs
    const h = (b) => this.hd[this.bi[b]]; this.limb = {};
    for (const s of ['L', 'R']) { const a = [h('upperarm01.' + s), h('lowerarm01.' + s), h('wrist.' + s)], l = [h('upperleg01.' + s), h('lowerleg01.' + s), h('foot.' + s)];
      for (const [k, p, b, hx] of [['arm' + s, a, ['upperarm01.' + s, 'lowerarm01.' + s, 'wrist.' + s], null], ['leg' + s, l, ['upperleg01.' + s, 'lowerleg01.' + s, 'foot.' + s], V(1, 0, 0)]]) {
        const d1 = p[1].clone().sub(p[0]), d2 = p[2].clone().sub(p[1]), L1 = d1.length(), L2 = d2.length(); d1.normalize(); d2.normalize(); const ha = hx || V().crossVectors(d1, d2).normalize();
        this.limb[k] = { L1, L2, b, q1: this.frame(d1, ha).invert(), q2: this.frame(d2, ha).invert() }; } }
    const H = J.hand; this.palm = V(...H.palm); this.across = V(...H.across); this.fdir = V(...H.fingers); this.hq = { L: this.frame(this.fdir, this.palm).invert(), R: this.frame(V(-this.fdir.x, this.fdir.y, this.fdir.z), V(-this.palm.x, this.palm.y, this.palm.z)).invert() };
    this.last = {};
  }
  /** a rotation whose x runs along a and whose z is as close to b as it can be */
  frame(a, b) { const x = a.clone().normalize(), z = b.clone().addScaledVector(x, -b.dot(x)).normalize(), y = V().crossVectors(z, x); return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); }
  bone(n) { return this.bones[this.bi[n]]; }
  set(n, q) { this.bone(n).quaternion.copy(q); }
  /** give a bone a rotation in group space */
  aim(n, q) { const o = this.bone(n), p = o.parent; const w = Q(); this.groupQ(p, w); o.quaternion.copy(w.invert().multiply(q)); }
  groupQ(o, out) { const L = []; while (o && o !== this.group) { L.push(o.quaternion); o = o.parent; } out.identity(); for (let i = L.length - 1; i >= 0; i--) out.multiply(L[i]); return out; }
  groupP(n, off = null) { let o = this.bone(n); const p = off ? off.clone() : V(); while (o && o !== this.group) { p.applyQuaternion(o.quaternion).add(o.position); o = o.parent; } return p; }
  /** a point fixed to a bone, given where it is in the rest pose -> where it is now (group space) */
  at(n, x, y, z) { return this.groupP(n, V(x, y, z).sub(this.hd[this.bi[n]])); }

  reach(k, T, pole) {
    const l = this.limb[k], S = this.groupP(l.b[0]), n = T.clone().sub(S); let d = n.length(); n.normalize(); d = Math.min(l.L1 + l.L2 - 0.15, Math.max(Math.abs(l.L1 - l.L2) + 0.5, d)); const ca = (l.L1 * l.L1 + d * d - l.L2 * l.L2) / (2 * l.L1 * d), sa = Math.sqrt(Math.max(0, 1 - ca * ca)); const p = pole.clone().addScaledVector(n, -pole.dot(n)).normalize();
    const E = S.clone().addScaledVector(n, l.L1 * ca).addScaledVector(p, l.L1 * sa), W = S.clone().addScaledVector(n, d), d1 = E.clone().sub(S).normalize(), d2 = W.clone().sub(E).normalize(), h = V().crossVectors(d1, d2).normalize();
    this.aim(l.b[0], this.frame(d1, h).multiply(l.q1));
    if (k[0] === 'a') { // the arm's twist is shared out along the upper arm, so that the shoulder's cloth is not wrung
      const s = k[3], i = this.bi[l.b[0]], a = this.tl[i].clone().sub(this.hd[i]).normalize(), o = this.bone(l.b[0]), q = o.quaternion, c = q.x * a.x + q.y * a.y + q.z * a.z, tw = new THREE.Quaternion(a.x * c, a.y * c, a.z * c, q.w).normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w); (this.twist ||= {})[s] = 2 * Math.acos(Math.min(1, tw.w)) * Math.sign(c * q.w) / D2;
      const half = Q().slerp(tw, 0.85), sw = q.clone().multiply(half.clone().invert()); o.quaternion.copy(sw); this.set('upperarm02.' + s, half); }
    this.aim(l.b[1], this.frame(d2, h).multiply(l.q2)); return { E, W, d2 };
  }
  hand(s, { fingers, palm, shape = 'rest', k = 1, spread = 0 }, d2) {
    if (fingers) { const q = this.frame(fingers, palm).multiply(this.hq[s]); // share the twist with the forearm
      const rel = this.groupQ(this.bone('lowerarm01.' + s), Q()).invert().multiply(q), a = this.tl[this.bi['lowerarm02.' + s]].clone().sub(this.hd[this.bi['lowerarm01.' + s]]).normalize(), tw = Q(rel).set(a.x * (rel.x * a.x + rel.y * a.y + rel.z * a.z), a.y * (rel.x * a.x + rel.y * a.y + rel.z * a.z), a.z * (rel.x * a.x + rel.y * a.y + rel.z * a.z), rel.w).normalize(); if (tw.w < 0) tw.set(-tw.x, -tw.y, -tw.z, -tw.w);
      this.set('lowerarm02.' + s, Q().slerp(tw, 0.62)); this.aim('wrist.' + s, q); }
    else { this.set('lowerarm02.' + s, Q()); this.set('wrist.' + s, Q()); }
    const mir = s === 'R', fx = (v) => (mir ? V(v.x, -v.y, -v.z) : v), pn = this.palm, F = typeof shape === 'string' ? FLEX[shape] : shape, R = FLEX.open;
    for (let i = 1; i <= 5; i++) for (let j = 1; j <= 3; j++) { const n = `finger${i}-${j}.L`, d = this.tl[this.bi[n]].clone().sub(this.hd[this.bi[n]]).normalize(); let q;
      if (i > 1) { const a = V().crossVectors(d, pn).normalize(), an = R.f[i - 2][j - 1] + (F.f[i - 2][j - 1] - R.f[i - 2][j - 1]) * k; q = ax(fx(a), an * D2); if (j === 1 && spread) q.multiply(ax(fx(pn), spread * (3.4 - i) * D2 * 4)); }
      else { const a = V().crossVectors(d, this.across).normalize(), b = V().crossVectors(d, pn).normalize(), u = R.t[j - 1], v = F.t[j - 1]; q = ax(fx(a), (u[0] + (v[0] - u[0]) * k) * D2).multiply(ax(fx(b), (u[1] + (v[1] - u[1]) * k) * D2)); }
      this.set(`finger${i}-${j}.${s}`, q); }
  }
  /** root: { p: V3 (the pelvis), q: Quaternion }; spine: [bend forward, turn, lean] in radians for the whole back;
   *  armL/R: { to: V3 (wrist), pole: V3, fingers, palm, shape, k, clav: [x, y, z] }; legL/R: { to: V3 (ankle), pole, foot: V3 (where the toes point), up }; face: see Human.pose */
  pose({ root = {}, spine = [0, 0, 0], spread = [0.14, 0.24, 0.24, 0.22, 0.16], armL, armR, legL, legR, face = null, wind = 0, puff = 0, t = 0, tie = null, neck = 0 } = {}) {
    const e = new THREE.Euler(), rb = this.bones[0]; rb.quaternion.copy(root.q || Q()); const piv = V(0, 11.3, 0.5); rb.position.copy(this.hd[0]).sub(piv).applyQuaternion(rb.quaternion).add(root.p || piv);
    ['spine05', 'spine04', 'spine03', 'spine02', 'spine01'].forEach((b, i) => this.set(b, Q().setFromEuler(e.set(spine[0] * spread[i], spine[1] * spread[i], spine[2] * spread[i], 'XYZ')))); if (neck) this.set('neck01', ax(V(1, 0, 0), neck));
    for (const [s, a, l] of [['L', armL, legL], ['R', armR, legR]]) {
      const c = (a && a.clav) || [0, 0, 0]; this.set('clavicle.' + s, Q().setFromEuler(e.set(c[0], c[1], c[2] * (s === 'L' ? 1 : -1), 'XYZ')));
      this.set('shoulder01.' + s, Q()); if (a && a.to) { this.reach('arm' + s, a.to, a.pole || V(0, -1, -0.4)); this.set('shoulder01.' + s, Q().slerp(this.bone('upperarm01.' + s).quaternion, 0.38)); const r = this.reach('arm' + s, a.to, a.pole || V(0, -1, -0.4)); this.last['arm' + s] = r; this.hand(s, a, r.d2); } else { for (const n of ['upperarm01', 'lowerarm01']) this.set(n + '.' + s, Q()); this.hand(s, a || {}); }
      if (l && l.to) { const r = this.reach('leg' + s, l.to, l.pole || V(0, 0.2, 1)); this.last['leg' + s] = r; if (l.foot) { const f = this.tl[this.bi['foot.' + s]].clone().sub(this.hd[this.bi['foot.' + s]]); f.y = 0; const q0 = this.frame(V(f.x * 0.0, 0, 1), V(0, 1, 0)).invert(); this.aim('foot.' + s, this.frame(l.foot, l.up || V(0, 1, 0)).multiply(q0)); } else this.set('foot.' + s, Q()); }
      else for (const n of ['upperleg01', 'lowerleg01', 'foot']) this.set(n + '.' + s, Q());
    }
    this.W.uWind.value = wind; this.W.uPuff.value = puff; this.W.uWT.value = t;
    this.group.updateMatrixWorld(true);
    // the head rides on the top of the back
    const q = this.groupQ(this.bone('spine01'), Q()); if (neck) q.multiply(ax(V(1, 0, 0), neck * 0.8)); const pivot = V(0, 66, 0.8), p = this.at('spine01', pivot.x, pivot.y, pivot.z), g = this.human.group; g.matrix.compose(p.sub(pivot.applyQuaternion(q)), q, V(1, 1, 1)); g.matrixWorldNeedsUpdate = true; g.updateWorldMatrix(true, false);
    if (face) this.human.pose(face); else this.human.group.updateMatrixWorld(true);
    if (this.tie) this.poseTie(tie || {}, t);
  }
  /** where a point of the head is, in world space (rest coordinates of the head) */
  headPoint(x, y, z) { return V(x, y, z).applyMatrix4(this.human.head.matrixWorld); }

  makeTie(color) {
    const n = 40, m = 7, g = new THREE.BufferGeometry(), P = new Float32Array(n * m * 3), S = new Float32Array(n * m * 2), I = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { S[(i * m + j) * 2] = i / (n - 1); S[(i * m + j) * 2 + 1] = (j / (m - 1)) * 2 - 1; if (i < n - 1 && j < m - 1) { const a = i * m + j, b = a + m; I.push(a, b, b + 1, a, b + 1, a + 1); } }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.BufferAttribute(S, 2)); g.setIndex(I);
    const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, sheen: 0.8, sheenRoughness: 0.35, sheenColor: new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.35), side: THREE.DoubleSide });
    mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec2 aT; varying vec2 vT2;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vT2 = aT;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec2 vT2;').replace('#include <color_fragment>', '#include <color_fragment>\n { float d = sin((vT2.x * 46. + vT2.y * 3.6) * 3.14159 * 1.6); diffuseColor.rgb *= .92 + .10 * d * smoothstep(.12, .03, fwidth(vT2.x * 46.)); }'); };
    mat.customProgramCacheKey = () => 'crew-tie'; this.tie = new THREE.Mesh(g, mat); this.tie.castShadow = this.tie.receiveShadow = true; this.tie.frustumCulled = false; this.group.add(this.tie); this.tieN = n; this.tieM = m;
    const k = new THREE.SphereGeometry(1, 20, 16), p = k.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), x = p.getX(i), z = p.getZ(i), b = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.7), r = Math.min(1, Math.sqrt(x * x + z * z) + 1e-6); p.setXYZ(i, b(x / r) * Math.pow(r, 0.45) * (1.45 + 0.42 * y), b(y) * 1.75, b(z / r) * Math.pow(r, 0.45) * (0.72 + 0.14 * y)); } k.computeVertexNormals(); this.knot = new THREE.Mesh(k, mat.clone()); this.knot.material.onBeforeCompile = () => {}; this.knot.material.customProgramCacheKey = () => 'crew-knot'; this.knot.castShadow = this.knot.receiveShadow = true; this.group.add(this.knot);
  }
  /** wind: 0 lies on the chest .. 1 streams along dir (group space) with waves running down it */
  poseTie({ wind = 0, dir = V(0, 0, -1), up = null, wave = 1, seed = 0 }, t) {
    const n = this.tieN, m = this.tieM, C = this.C, P = this.tie.geometry.attributes.position.array, X = [], v = V(), tmp = V(); const K = C.tie_pos.length / 3; this.skel.bones.forEach((b) => 0);
    const inv = new THREE.Matrix4().copy(this.group.matrixWorld).invert(), M = this.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(inv, b.matrixWorld).multiply(new THREE.Matrix4().makeTranslation(-this.hd[i].x, -this.hd[i].y, -this.hd[i].z)));
    const sk = (i) => { v.set(0, 0, 0); for (let k = 0; k < 4; k++) { const w = C.tie_sw[i * 4 + k]; if (w) v.addScaledVector(tmp.set(C.tie_pos[i * 3], C.tie_pos[i * 3 + 1], C.tie_pos[i * 3 + 2]).applyMatrix4(M[C.tie_si[i * 4 + k]]), w); } return v.clone(); };
    const lie = Array.from({ length: K }, (_, i) => sk(i)), q = this.groupQ(this.bone('spine01'), Q()), side = V(1, 0, 0).applyQuaternion(q), nrm = V(0, 0, 1).applyQuaternion(q), dn = V(0, -1, 0).applyQuaternion(q); const len = 47, ds = len / (n - 1); { const o = lie[0].clone().addScaledVector(dn, -1.2); lie[0].copy(o); lie[1].copy(o).addScaledVector(dn, 1.25); } let p = lie[0].clone().addScaledVector(nrm, 0.2);
    const D0 = dir.clone().normalize(), U0 = (up || nrm).clone().addScaledVector(D0, -(up || nrm).dot(D0)).normalize(), S0 = V().crossVectors(D0, U0);
    for (let i = 0; i < n; i++) { const u = i / (n - 1), f = u * (K - 1), a = Math.min(K - 2, Math.floor(f)); const L = lie[a].clone().lerp(lie[a + 1], f - a); if (wind <= 0.001) { X.push(L); continue; }
      if (i) { const w = u * len, ph = w * 0.20 - t * 44 + seed, am = wave * Math.min(1, w / 14); const d = D0.clone().addScaledVector(U0, am * (0.62 * Math.sin(ph) + 0.30 * Math.sin(ph * 1.7 + 1.1)) + 0.30 * Math.exp(-w / 6)).addScaledVector(S0, am * 0.42 * Math.sin(ph * 0.63 + 2.)); d.lerp(nrm, 0.55 * Math.exp(-w / 3)); p = p.clone().addScaledVector(d.normalize(), ds); } X.push(L.lerp(p, wind)); }
    for (let i = 0; i < n; i++) { const u = i / (n - 1), a = X[Math.max(0, i - 1)], b = X[Math.min(n - 1, i + 1)], T = b.clone().sub(a).normalize(); let sd = side.clone(); if (wind > 0) { const S1 = S0.clone().multiplyScalar(Math.sign(S0.dot(side)) || 1), w = u * len, tw = Math.sin(w * 0.11 - t * 23 + seed) * 0.9 * wave * wind; sd.lerp(S1, wind * 0.8).applyAxisAngle(T, tw * Math.min(1, w / 12)); } sd.addScaledVector(T, -sd.dot(T)).normalize(); const N = V().crossVectors(sd, T).multiplyScalar(-1);
      let hw = 1.45 + 2.55 * Math.pow(u, 0.85); if (u > 0.91) hw *= Math.max(0.02, 1 - (u - 0.91) / 0.09); for (let j = 0; j < m; j++) { const y = (j / (m - 1)) * 2 - 1, k = (i * m + j) * 3, z = 0.28 * (1 - y * y); P[k] = X[i].x + sd.x * y * hw + N.x * z; P[k + 1] = X[i].y + sd.y * y * hw + N.y * z; P[k + 2] = X[i].z + sd.z * y * hw + N.z * z; } }
    this.tie.geometry.attributes.position.needsUpdate = true; this.tie.geometry.computeVertexNormals(); this.knot.position.copy(lie[0]).addScaledVector(nrm, 0.55).addScaledVector(dn, -0.2); this.knot.quaternion.copy(q);
  }
}

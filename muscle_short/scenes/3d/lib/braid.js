// scenes/3d/lib/braid.js -- the artificial muscle: a rubber bladder in a woven sleeve, as the real geometry of threads that cannot stretch.
//
// Every thread is its own strip of yarn that goes over and under the others. Its place on the tube is fixed by how far along the THREAD you are (s), not by how far
// along the tube: a thread turns by k radians per unit of its own length, whatever happens. So where the rubber makes the tube wide (radius r), a piece of thread
// has to spend  k r  of every unit of its length on going round, and only  sqrt(1 - (k r)^2 - r'^2)  is left for going along: the tube gets shorter because it
// gets wider, by exactly the amount the threads dictate. Nothing here is scaled. r(s) is worked out on the CPU (128 samples), the vertex shader does the rest.
// The same table can follow any centre line (a limp muscle that sags). Rest angle 21 degrees: 25 % shorter is 1.99 times wider, as on Festo's 40 mm muscle.
import * as THREE from 'three';
import { NOISE, V3, cl, mix, hsh, mesh, strands, STRAND_VERT } from './common.js';
import { lathe, turned, cyl, box, hexNut, merge } from './parts.js';
import { metal } from './materials.js';

export const A0 = 21 * Math.PI / 180, MAXE = .25, M = 128;
const VERT = `uniform highp sampler2D uTab; uniform float uS, uK, uAmp, uW, uTh, uN, uThin; uniform vec2 uHi[4]; uniform vec2 uHiS[4]; uniform float uHiA;
  vec4 row(float s, int j){ float x = clamp(s / uS, 0., 1.) * ${M - 1}.; int i = int(min(floor(x), ${M - 2}.)); float f = x - float(i); return mix(texelFetch(uTab, ivec2(i, j), 0), texelFetch(uTab, ivec2(i + 1, j), 0), f); }
  varying float vS, vA, vHiV, vStr; varying vec3 vTan;`;
const STRAND = `attribute vec4 aF; varying vec4 vC;
  void strand(out vec3 P, out vec3 Nn){ float s = position.z * uS, dir = aF.y, th = aF.x + dir * uK * s; vec4 c = row(s, 0), a = row(s, 1), b = row(s, 2); vec3 T = normalize(b.xyz), N1 = normalize(a.xyz), B = cross(T, N1);
    vec3 er = cos(th) * N1 + sin(th) * B, et = -sin(th) * N1 + cos(th) * B; float u = 2. * uK * s * uN / 6.2831853, w = cos(3.14159265 * u), h = dir * uAmp * clamp(w * 1.25, -1., 1.), dh = abs(w * 1.25) < 1. ? -dir * uAmp * 1.25 * 3.14159265 * sin(3.14159265 * u) * 2. * uK * uN / 6.2831853 : 0.;
    vec3 t = normalize(T * b.w + er * (a.w + dh) + et * dir * uK * c.w), n = normalize(er - T * a.w / max(b.w, .2)); n = normalize(n - t * dot(n, t)); vec3 sd = cross(n, t);
    vHiV = 0.; for (int i = 0; i < 4; i++) if (uHi[i].x * dir > .5 && abs(abs(uHi[i].x) - 1. - aF.w) < .25) vHiV = max(vHiV, step(uHiS[i].x, s) * step(s, uHiS[i].y)); vHiV *= uHiA;
    float wk = uW * (1. + .05 * (aF.z - .5)) * mix(uThin, 1., vHiV); P = c.xyz + er * (c.w + h + .0015 * vHiV) + sd * position.x * wk * .5 + n * position.y * uTh * .5; Nn = normalize(sd * position.x * uTh * .9 + n * position.y * (uTh * .45 + uW * .30)); vC = vec4(position.x, position.y, aF.z, dir); vS = s; vA = th; vStr = h / uAmp; vTan = t; }`;
const SKIN = `uniform float uIn; void skin(out vec3 P, out vec3 Nn){ float s = position.y * uS, th = position.x * 6.2831853; vec4 c = row(s, 0), a = row(s, 1), b = row(s, 2); vec3 T = normalize(b.xyz), N1 = normalize(a.xyz), B = cross(T, N1), er = cos(th) * N1 + sin(th) * B; P = c.xyz + er * max(.001, c.w - uIn); Nn = normalize(er - T * a.w / max(b.w, .2)); vS = s; vA = th; vStr = c.w; vTan = T; vHiV = 0.; }`;
const CUT = `uniform vec4 uCut; uniform vec2 uCutS, uSeen; varying float vS, vA, vHiV, vStr; varying vec3 vTan;
  void cutOpen(){ if (vS < uSeen.x || vS > uSeen.y) discard; if (uCut.y > .001) { float d = abs(mod(vA - uCut.x + 3.14159265, 6.2831853) - 3.14159265); if (d < uCut.y * smoothstep(uCutS.x - uCut.z, uCutS.x + uCut.z, vS) * (1. - smoothstep(uCutS.y - uCut.z, uCutS.y + uCut.z, vS))) discard; } }`;
let pid = 0;

/** N threads each way, r0 the radius at rest (to the middle of the threads), L0 the length at rest, sleeve = false: the bare rubber */
export function buildMuscle(G, { N = 28, r0 = .34, L0 = 8, w = .047, th = .020, per = 4, cs = 10, sleeve = true, ferr = .42, rubber = '#8a0f1a', yarn = '#d9cfba', wall = .035 } = {}) {
  const k = Math.sin(A0) / r0, S = L0 / Math.cos(A0), cross = 2 * k * S * N / (2 * Math.PI), segs = Math.ceil(cross * per), tab = new Float32Array(M * 4 * 3), tex = new THREE.DataTexture(tab, M, 3, THREE.RGBAFormat, THREE.FloatType); tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.needsUpdate = true;
  const U = { uTab: { value: tex }, uS: { value: S }, uK: { value: k }, uN: { value: N }, uAmp: { value: th * .58 }, uW: { value: w }, uTh: { value: th }, uThin: { value: 1 }, uCut: { value: new THREE.Vector4(0, 0, .02, 0) }, uCutS: { value: new THREE.Vector2(0, S) }, uSeen: { value: new THREE.Vector2(-1, S + 1) },
    uHi: { value: Array.from({ length: 4 }, () => new THREE.Vector2(0, 0)) }, uHiS: { value: Array.from({ length: 4 }, () => new THREE.Vector2(-1, S + 1)) }, uHiA: { value: 0 }, uFam: { value: new THREE.Vector2(0, 0) }, uBlue: { value: new THREE.Color('#1a4a96') }, uP: { value: 0 }, uR0: { value: r0 }, uBr: { value: sleeve ? 1 : 0 }, tG: { value: G } };
  const group = new THREE.Group(), fix = (o) => { o.frustumCulled = false; return o; };

  // ---------------------------------------------------------------- the threads
  let yarns = null;
  if (sleeve) {
    const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (let i = 0; i <= segs; i++) for (let j = 0; j < cs; j++) { const a = (j + .5) / cs * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = (x, e) => Math.sign(x) * Math.abs(x) ** e; P.push(q(c, .62), q(s, .8), i / segs); } for (let i = 0; i < segs; i++) for (let j = 0; j < cs; j++) { const a = i * cs + j, b = i * cs + (j + 1) % cs, c = a + cs, d = b + cs; I.push(a, b, c, c, b, d); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(P.length).fill(.577), 3)); g.setIndex(I);
    const F = []; for (const d of [1, -1]) for (let i = 0; i < N; i++) F.push(i / N * Math.PI * 2, d, hsh(i, d + 3), i); g.setAttribute('aF', new THREE.InstancedBufferAttribute(new Float32Array(F), 4)); g.instanceCount = 2 * N;
    const m = new THREE.MeshStandardMaterial({ color: yarn, roughness: .66, metalness: 0, envMapIntensity: .85, side: THREE.DoubleSide }), key = 'yarn' + (++pid);
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT}\n${STRAND}`).replace('#include <beginnormal_vertex>', 'vec3 sP, sN; strand(sP, sN); vec3 objectNormal = sN;').replace('#include <begin_vertex>', 'vec3 transformed = sP;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${CUT}\n varying vec4 vC; uniform vec2 uFam; uniform vec3 uBlue; uniform sampler2D tG;`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n cutOpen();')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float fw = fwidth(vC.x) + 1e-5, blue = max(vHiV, vC.w > 0. ? uFam.x : uFam.y); float fil = vC.x * 5. + vS * 26. + vC.z * 9., tw = .5 + .5 * cos(fil * 3.14159265); float fine = smoothstep(.34, .06, fw);
          diffuseColor.rgb *= .90 + .18 * vC.z + .10 * (texture2D(tG, vec2(vS * .9, vC.z * 7.)).r - .5); diffuseColor.rgb = mix(diffuseColor.rgb, uBlue * (.85 + .3 * vC.z), blue);
          diffuseColor.rgb *= mix(1., mix(.66, 1.06, tw), fine * .75); diffuseColor.rgb *= mix(.60, 1., smoothstep(-1., .35, vStr)) * mix(1., .60, smoothstep(.62, 1., abs(vC.x))) * (vC.y < -.2 ? .45 : 1.);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .58, blue);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { vec3 tv = normalize((viewMatrix * vec4(vTan, 0.)).xyz), sv = normalize(cross(normal, tv)); float f2 = (vC.x * 5. + vS * 26. + vC.z * 9.) * 3.14159265; normal = normalize(normal + (sv * .9 + tv * .35) * sin(f2) * .42 * smoothstep(.34, .06, fwidth(vC.x))); }`)
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(.8);'); };
    m.customProgramCacheKey = () => key; yarns = fix(mesh(g, m));
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT}\n${STRAND}`).replace('#include <begin_vertex>', 'vec3 sP, sN; strand(sP, sN); vec3 transformed = sP;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${CUT}`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n cutOpen();'); }; dm.customProgramCacheKey = () => key + 'd'; yarns.customDepthMaterial = dm; group.add(yarns);
  }

  // ---------------------------------------------------------------- the rubber: outside, inside, and the two cut edges
  const nU = 72, nV = Math.min(260, Math.max(120, Math.round(L0 * 26))), rg = new THREE.PlaneGeometry(1, 1, nU, nV).translate(.5, .5, 0), skinMat = (inner) => { const V = { ...U, uIn: { value: sleeve ? th * 1.15 + (inner ? wall : 0) : (inner ? wall : 0) } }, m = new THREE.MeshStandardMaterial({ color: rubber, roughness: .58, metalness: 0, envMapIntensity: .8, side: THREE.DoubleSide }), key = 'skin' + (++pid); m.userData.U = V;
    const prep = (sh) => { Object.assign(sh.uniforms, V); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT}\n${SKIN}`).replace('#include <beginnormal_vertex>', 'vec3 sP, sN; skin(sP, sN); vec3 objectNormal = sN;'); };
    m.onBeforeCompile = (sh) => { prep(sh); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = sP;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${CUT}\n uniform float uK, uN, uW, uP, uR0, uBr, uThin; uniform sampler2D tG;`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n cutOpen();')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float str = clamp(vStr / uR0 - 1., 0., 2.); float pa = (vA - uK * vS) * uN / 6.2831853, pb = (vA + uK * vS) * uN / 6.2831853, da = abs(fract(pa) - .5), db = abs(fract(pb) - .5);   /* .5: under a thread, 0: in the middle of a gap */
          float cA = sqrt(max(.05, 1. - uK * uK * vStr * vStr)), gap = 6.2831853 * vStr / uN * cA, hw = .5 * uW / gap; float ea = .5 - da - hw, eb = .5 - db - hw;      /* distance to the edge of the next thread, in gaps */
          float shade = smoothstep(-.02, .20, ea) * smoothstep(-.02, .20, eb); diffuseColor.rgb *= mix(1., mix(.30, 1.12, shade), uBr * uThin);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.15 + vec3(.13, .020, .018), (1. - uBr) * smoothstep(0., 1.7, str)); diffuseColor.rgb *= 1. + (texture2D(tG, vec2(vA * .6, vS * .35)).g - .5) * .16;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { vec3 T = normalize((viewMatrix * vec4(vTan, 0.)).xyz), E = normalize(cross(T, normal)); float q = uP * uBr * uThin * .85; vec3 na = normalize(E * 1. - T * uK * vStr), nb = normalize(E + T * uK * vStr); vec3 b = na * sin((fract(pa) - .5) * 6.2831853) * smoothstep(-.02, .1, eb) + nb * sin((fract(pb) - .5) * 6.2831853) * smoothstep(-.02, .1, ea); normal = normalize(normal + b * q * .55); }`)
        .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(.8);'); };
    m.customProgramCacheKey = () => key; const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dm.onBeforeCompile = (sh) => { prep(sh); sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', 'vec3 sP, sN; skin(sP, sN); vec3 transformed = sP;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${CUT}`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n cutOpen();'); }; dm.customProgramCacheKey = () => key + 'd'; return [m, dm]; };
  const [oM, oD] = skinMat(false), [iM] = skinMat(true), outer = fix(mesh(rg, oM)), inner = fix(mesh(rg, iM, false)); outer.customDepthMaterial = oD; inner.visible = false; iM.color.set(rubber).multiplyScalar(.62); group.add(outer, inner);
  const edge = new THREE.BufferGeometry(), eP = new Float32Array((M * 2) * 2 * 3), eN = new Float32Array(eP.length), eI = []; for (let q = 0; q < 2; q++) for (let i = 0; i + 1 < M; i++) { const a = (q * M + i) * 2; eI.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } edge.setAttribute('position', new THREE.BufferAttribute(eP, 3)); edge.setAttribute('normal', new THREE.BufferAttribute(eN, 3)); edge.setIndex(eI);
  const eM = new THREE.MeshStandardMaterial({ color: new THREE.Color(rubber).lerp(new THREE.Color('#e9b0a8'), .42), roughness: .8, side: THREE.DoubleSide }), edges = fix(mesh(edge, eM)); edges.visible = false; group.add(edges);

  // ---------------------------------------------------------------- state
  const rs = new Float32Array(M), dr = new Float32Array(M), dz = new Float32Array(M), zs = new Float32Array(M), ds = S / (M - 1), fs = ferr / Math.cos(A0);
  const P0 = V3(), D0 = V3(0, -1, 0), N0 = V3(0, 0, 1), ends = [{ p: V3(), d: V3() }, { p: V3(), d: V3() }]; let len = L0, last = {};
  const wide = (e) => Math.sin(Math.acos(Math.cos(A0) * (1 - e))) / k;
  const smooth5 = (x) => { x = cl(x); return x * x * x * (x * (6 * x - 15) + 10); };
  /** r(s) for a contraction e in the middle of the tube. front: how far along the air has come (0..1), soft its width; shape(s01) overrides everything */
  function fill(e, { front = 2, soft = .25, shape = null, slim = 0 } = {}) {
    for (let i = 0; i < M; i++) { const s = i * ds, d = Math.min(s - fs, S - fs - s), u = i / (M - 1); let r; if (shape) r = shape(u, s); else { const en = front > 1.5 ? e : e * smooth5((front - u) / soft + .5), R = wide(en) - r0, l = Math.max(.25 * r0, 2.5 * R); r = r0 + R * smooth5(d / l); } rs[i] = r - slim * smooth5(d / (r0 * 2)); }
    let z = 0; for (let i = 0; i < M; i++) { const a = rs[Math.max(0, i - 1)], b = rs[Math.min(M - 1, i + 1)]; dr[i] = (b - a) / (ds * (i === 0 || i === M - 1 ? 1 : 2)); dz[i] = Math.sqrt(Math.max(.05, 1 - (sleeve ? (k * rs[i]) ** 2 : Math.sin(A0) ** 2) - dr[i] * dr[i])); if (i) z += (dz[i] + dz[i - 1]) / 2 * ds; zs[i] = z; } return z; }
  const solve = (L, o) => { let a = 0, b = .36; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; fill(m, o) > L ? (a = m) : (b = m); } return (a + b) / 2; };
  const api = { group, U, S, L0, r0, k, N, yarns, outer, inner, edges, ends, rs, zs, dz, get len() { return len; }, wide, get e() { return last.e; },
    /** e: contraction, or len: the length to have; from, dir: where the near end is and which way the tube runs; curve(z, len) -> {p, t}: any centre line; press: how hard the air pushes (rubber bulges out of the gaps) */
    set({ e = 0, len: L, from = [0, 0, 0], dir = [0, -1, 0], up = [0, 0, 1], curve = null, press, stretch = 1, ...o } = {}) {
      if (L !== undefined) e = solve(L, o); len = fill(e, o) * stretch; last = { e }; U.uP.value = press ?? cl(e / .2); P0.set(...from); D0.set(...dir).normalize(); N0.set(...up).addScaledVector(D0, -N0.dot(D0)).normalize(); const p = V3(), t = V3(), n = N0.clone();
      for (let i = 0; i < M; i++) { const z = zs[i] * stretch; if (curve) { const c = curve(z, len); p.set(...c.p); t.set(...c.t).normalize(); n.addScaledVector(t, -n.dot(t)).normalize(); } else { p.copy(P0).addScaledVector(D0, z); t.copy(D0); }
        tab.set([p.x, p.y, p.z, rs[i]], i * 4); tab.set([n.x, n.y, n.z, dr[i]], (M + i) * 4); tab.set([t.x, t.y, t.z, dz[i] * stretch], (2 * M + i) * 4); if (i === 0) { ends[0].p.copy(p); ends[0].d.copy(t).negate(); } if (i === M - 1) { ends[1].p.copy(p); ends[1].d.copy(t); } }
      tex.needsUpdate = true; const cut = U.uCut.value.y > .001; inner.visible = edges.visible = cut;
      if (cut) { const [ac, hw, sf] = U.uCut.value.toArray(), [c0, c1] = U.uCutS.value.toArray(), B = V3(), T = V3(), A = V3(), er = V3(); for (let q = 0; q < 2; q++) for (let i = 0; i < M; i++) { const s = i * ds, op = smooth(c0 - sf, c0 + sf, s) * (1 - smooth(c1 - sf, c1 + sf, s)) * hw, an = ac + (q ? 1 : -1) * op; A.fromArray(tab, (M + i) * 4); T.fromArray(tab, (2 * M + i) * 4); B.crossVectors(T, A); er.copy(A).multiplyScalar(Math.cos(an)).addScaledVector(B, Math.sin(an)); const o = (q * M + i) * 6, Ro = rs[i] - (sleeve ? th * 1.15 : 0), Ri = Ro - wall * (op > .01 ? 1 : 0); for (let c = 0; c < 3; c++) { eP[o + c] = tab[i * 4 + c] + er.getComponent(c) * Ro; eP[o + 3 + c] = tab[i * 4 + c] + er.getComponent(c) * Ri; } B.multiplyScalar(Math.cos(an)).addScaledVector(A, -Math.sin(an)).multiplyScalar(q ? -1 : 1); for (let c = 0; c < 3; c++) eN[o + c] = eN[o + 3 + c] = B.getComponent(c); } edge.attributes.position.needsUpdate = edge.attributes.normal.needsUpdate = true; }
      return api; },
    /** open the front: centre angle, half width, from s0 to s1 (fractions of the thread) */
    cut(c = 0, hw = 0, s0 = .1, s1 = .9, soft = .12) { U.uCut.value.set(c, hw, soft, 0); U.uCutS.value.set(s0 * S, s1 * S); },
    /** colour threads blue: [[dir * (index + 1), s0, s1], ...] */
    hi(list, a = 1) { for (let i = 0; i < 4; i++) { const q = list[i]; U.uHi.value[i].set(q ? q[0] : 0, 0); U.uHiS.value[i].set(q ? q[1] ?? -1 : -1, q ? q[2] ?? S + 1 : -1); } U.uHiA.value = a; },
    /** a point of the sleeve: angle th, place s along the thread, out: distance from the threads */
    at(th, s, out = 0) { const x = cl(s / S) * (M - 1), i = Math.min(M - 2, Math.floor(x)), f = x - i, g = (o, c) => mix(tab[(o * M + i) * 4 + c], tab[(o * M + i + 1) * 4 + c], f), C = V3(g(0, 0), g(0, 1), g(0, 2)), A = V3(g(1, 0), g(1, 1), g(1, 2)).normalize(), T = V3(g(2, 0), g(2, 1), g(2, 2)).normalize(), B = V3().crossVectors(T, A), r = g(0, 3) + out; return C.addScaledVector(A, Math.cos(th) * r).addScaledVector(B, Math.sin(th) * r); } };
  return api;
}
const smooth = (a, b, x) => { const u = cl((x - a) / (b - a)); return u * u * (3 - 2 * u); };

/** a crimped end: y = 0 is the end of the sleeve, the ferrule reaches back over it, the fitting stands up along +y. kind: 'eye', 'rod' or 'hose' */
export function buildEnd(m, r0, { ferr = .42, kind = 'eye', scale = 1 } = {}) {
  const g = new THREE.Group(), R = r0 * 1.20, H = ferr * 1.02, n = 96, rows = [[0, r0 * 1.03], [.02, R * .97], [.06, R], [.16, R * .985], [.20, R * .965], [.34, R * .965], [.38, R * .985], [.52, R * .985], [.56, R * .965], [.70, R * .965], [.74, R * .985], [.94, R], [.98, R * .97], [1, R * .84]];
  const prof = []; for (let i = 0; i + 1 < rows.length; i++) { const [a, ra] = rows[i], [b, rb] = rows[i + 1]; prof.push([ra, -H + H * 1.16 * a], [rb, -H + H * 1.16 * b]); } const P = [], I = []; prof.forEach(([r, y], i) => { for (let j = 0; j <= n; j++) { const a = j / n * Math.PI * 2, q = r < R * .95 && i > 4 && i < prof.length - 4 ? 1 - .012 * Math.abs(Math.cos(a * 4)) ** 3 : 1; P.push(Math.cos(a) * r * q, y, Math.sin(a) * r * q); } if (i % 2) for (let j = 0; j < n; j++) { const a = (i - 1) * (n + 1) + j, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); } });
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); fg.setIndex(I); fg.computeVertexNormals(); const y0 = H * .16; g.add(mesh(fg, m.ferrule));
  g.add(mesh(lathe([[R * .84, y0], [0, y0]], 48), m.ferrule), mesh(cyl(r0 * .74, r0 * .55, 0, y0 + r0 * .27, 0, 'y', 6), m.nut)); let y = y0 + r0 * .55;
  if (kind === 'eye' || kind === 'rod') { g.add(mesh(cyl(r0 * .30, r0 * 1.0, 0, y + r0 * .45, 0), m.ferrule)); if (kind === 'eye') { const e = merge([new THREE.TorusGeometry(r0 * .48, r0 * .17, 20, 48).translate(0, y + r0 * 1.35, 0)]); g.add(mesh(e, m.ferrule)); g.userData.eye = y + r0 * 1.35; } else g.userData.eye = y + r0 * .95; }
  g.userData.top = y; return g;
}
const Y = V3(0, 1, 0);
/** stand a fitting on the end of a muscle */
export const seat = (g, end) => { g.position.copy(end.p); g.quaternion.setFromUnitVectors(Y, end.d); return g; };

// ================================================================== air that can be seen: short white streaks that fade at both ends
const AIR_FRAG = `varying vec4 vS; varying vec3 vSide, vTo; varying float vFw; uniform float uA; void main(){ float e = 1. - vS.x * vS.x, a = smoothstep(0., .45, vS.y) * smoothstep(1., .72, vS.y); a *= e * vFw * uA * (.45 + .55 * vS.z); if (a < .004) discard; gl_FragColor = vec4(vec3(1.05, 1.08, 1.12) * a, a); }`;
/** n streaks of `pts` points; path(i, u, out) -> where streak i's air is after u (0..1) of its way */
export function buildAir(n, { pts = 14, w = .012 } = {}) {
  const F = new Float32Array(n * pts * 3), mat = new THREE.ShaderMaterial({ uniforms: { uW: { value: w }, uPx: { value: .0006 }, uA: { value: 1 } }, vertexShader: STRAND_VERT, fragmentShader: AIR_FRAG, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), s = strands(n, pts, { mat }); s.mesh.renderOrder = 6; const o = [0, 0, 0];
  return { mesh: s.mesh, U: mat.uniforms, set(t, path, { rate = 1, tail = .12, a = 1 } = {}) { mat.uniforms.uA.value = a; s.mesh.visible = a > .003; if (!s.mesh.visible) return; for (let i = 0; i < n; i++) { const h = (t * rate * (.75 + .5 * hsh(i, 2)) + hsh(i, 1)) % 1; for (let j = 0; j < pts; j++) { const u = cl(h * (1 + tail) - tail * (1 - j / (pts - 1))); path(i, u, o); F.set(o, (i * pts + j) * 3); } } s.set(F); } };
}

// scenes/3d/lib/stone.js -- the rattleback, the slab it stands on, the light, and the recorded motion (tools/rattle.py).
// One small world, lit by one window and a skylight, all of it in these shaders: the stone is a single implicit function (FIELD, the same as in
// tools/rattle.py), so its shadow on the slab, the dark crease round the contact point and its reflection are computed from the very solid that
// was simulated. Units: cm. The simulation has z up; three.js has y up: (x, y, z) -> (x, z, -y).
import * as THREE from 'three';
import { NOISE, V3, cl, mix, sm } from './common.js';

export async function loadSim() {
  const get = async (f) => (await fetch('/assets/sim/' + f)).arrayBuffer(), meta = await (await fetch('/assets/sim/meta.json')).json(), runs = {};
  await Promise.all(Object.keys(meta.runs).map(async (k) => { runs[k] = new Float32Array(await get(k + '.bin')); }));
  const raw = await get('stone.bin'), [nv, nf] = new Uint32Array(raw, 0, 2), geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(raw, 8, nv * 3), 3)); geo.setIndex(new THREE.BufferAttribute(new Uint32Array(raw, 8 + nv * 12, nf * 3), 1)); geo.computeBoundingSphere();
  return { meta, runs, geo, grains: new Float32Array(await get('grains.bin')) };
}

// ---------------------------------------------------------------- the recorded motion
const C = 15;                                                                       // columns: x y z qw qx qy qz cx cy N Fx Fy wz spinE rockE
export function player({ meta, runs }) {
  const rate = meta.rate, h = meta.h, S2T = new THREE.Matrix4().set(1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1);
  const yaws = {}; for (const k in runs) { const r = runs[k], n = r.length / C, y = new Float64Array(n); for (let i = 0; i < n; i++) { const [a, b, c, d] = r.subarray(i * C + 3, i * C + 7); let v = Math.atan2(2 * (b * c + a * d), 1 - 2 * (c * c + d * d)); if (i) v += Math.round((y[i - 1] - v) / (2 * Math.PI)) * 2 * Math.PI; y[i] = v; } yaws[k] = y; }
  /** the state of run k at simulated time s, placed on the table: turned by `turn` about the vertical and moved by (ox, oy) */
  function at(k, s, { turn = 0, ox = 0, oy = 0 } = {}) {
    const r = runs[k], n = r.length / C, f = Math.min(n - 1.001, Math.max(0, s * rate)), i = Math.floor(f), u = f - i, v = new Float64Array(C); let sg = 0; for (let j = 3; j < 7; j++) sg += r[i * C + j] * r[i * C + C + j]; sg = sg < 0 ? -1 : 1;
    for (let j = 0; j < C; j++) v[j] = r[i * C + j] * (1 - u) + r[i * C + C + j] * u * (j >= 3 && j < 7 ? sg : 1);
    const c = Math.cos(turn), z = Math.sin(turn), T = (x, y) => [c * x - z * y + ox, z * x + c * y + oy], q = new THREE.Quaternion(v[4], v[5], v[6], v[3]).normalize().premultiply(new THREE.Quaternion(0, 0, Math.sin(turn / 2), Math.cos(turn / 2)));
    const [x, y] = T(v[0], v[1]), M = new THREE.Matrix4().multiplyMatrices(S2T, new THREE.Matrix4().compose(V3(x, y, v[2]), q, V3(1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(0, 0, -h)));
    const [cx, cy] = T(v[7], v[8]), F = [c * v[10] - z * v[11], z * v[10] + c * v[11]];
    return { M, yaw: yaws[k][i] * (1 - u) + yaws[k][i + 1] * u + turn, x, y, pos: V3(x, v[2], -y), contact: V3(cx, 0, -cy), N: v[9], F, wz: v[12], spinE: v[13], rockE: v[14], pt: (a, b, d) => V3(a, b, d).applyMatrix4(M) };
  }
  return { at, meta, n: (k) => runs[k].length / C / rate };
}

// ---------------------------------------------------------------- the light and the solid, in GLSL
const g = (x) => (Number.isInteger(x) ? x + '.' : String(x));
export function glsl(meta) {
  const s = meta.shape, c = Math.cos(s.SKEW), z = Math.sin(s.SKEW);
  return `
  ${NOISE}
  uniform mat4 uInv[2]; uniform float uOn[2]; uniform vec3 uL; uniform vec4 uBead; uniform float uT, uGobo, uGlass, uUnder;
  float smax_(float a, float b, float k){ float h = max(k - abs(a - b), 0.) / k; return max(a, b) + h * h * h * k / 6.; }
  float FIELD(vec3 p){
    float u = ${g(c)} * p.x + ${g(z)} * p.y, v = ${g(-z)} * p.x + ${g(c)} * p.y; float gu = u / ${g(s.R1)}, gv = v / ${g(s.R2)};
    float base = (.5 * (u * gu + v * gv) - p.z) / sqrt(1. + gu * gu + gv * gv);
    float ax = abs(p.x) / ${g(s.L)}, ay = abs(p.y) / ${g(s.W)}; float q = pow(max(ax, 1e-4), 2.2) + pow(max(ay, 1e-4), 1.9) + 1e-9;
    float gx = 2.2 * pow(max(ax, 1e-4), 1.2) / ${g(s.L)}, gy = 1.9 * pow(max(ay, 1e-4), .9) / ${g(s.W)}; float r = sqrt(q);
    float side = (r - 1.) * 2. * r / sqrt(gx * gx + gy * gy + 1e-4); float top = p.z - ${g(s.TOP)} + ${g(s.DOME)} * (ax * ax + ay * ay);
    return smax_(smax_(side, top, ${g(s.KT)}), base, ${g(s.KB)}); }
  vec3 FGRAD(vec3 p){ vec2 e = vec2(.004, 0.); return normalize(vec3(FIELD(p + e.xyy) - FIELD(p - e.xyy), FIELD(p + e.yxy) - FIELD(p - e.yxy), FIELD(p + e.yyx) - FIELD(p - e.yyx))); }
  // where a ray (body frame) runs through the stone's box, grown by m
  vec2 boxHit(vec3 o, vec3 d, float m){ vec3 c = vec3(0., 0., ${g(s.TOP / 2)}), b = vec3(${g(s.L)}, ${g(s.W)}, ${g(s.TOP / 2)}) + m; vec3 k = 1. / (d + vec3(1e-6)), a = -k * (o - c), e = abs(k) * b; vec3 n = a - e, f = a + e; return vec2(max(max(n.x, n.y), n.z), min(min(f.x, f.y), f.z)); }
  // light left at world point p, towards a light in direction l that is w wide (tangent of its half angle)
  float shadowOf(vec3 p, vec3 l, float w){ float all = 1.; if (uBead.w > 0.) { vec3 b = uBead.xyz - p; float t = dot(b, l); if (t > 0.) { float r = length(b - l * t); all *= smoothstep(-1., 1., (r - uBead.w) / (w * t + .02)); } }
    for (int k = 0; k < 2; k++) { if (uOn[k] < .5) continue; vec3 o = (uInv[k] * vec4(p, 1.)).xyz, d = mat3(uInv[k]) * l; vec2 h = boxHit(o, d, .15 + w * 9.); if (h.x > h.y || h.y < 0.) continue;
      float t = max(h.x, .02), res = 1.; for (int i = 0; i < 26; i++) { float f = FIELD(o + d * t); res = min(res, f / (w * t + .004)); if (res < -1. || t > h.y) break; t += clamp(abs(f) * .8, .05 + t * .035, 1.6); }
      res = clamp(res, -1., 1.); all *= .25 * (1. + res) * (1. + res) * (2. - res); }
    return all; }
  // how much of the soft light from the room the stone leaves at p on the slab (normal n)
  float aoOf(vec3 p, vec3 n){ float all = 1.;
    for (int k = 0; k < 2; k++) { if (uOn[k] < .5) continue; vec3 o = (uInv[k] * vec4(p, 1.)).xyz, d = mat3(uInv[k]) * n; vec3 q = abs(o - vec3(0., 0., 1.)) - vec3(${g(s.L)}, ${g(s.W)}, 1.); if (length(max(q, 0.)) > 5.5) continue;
      float a = 0., h = .035, w = .20; for (int i = 0; i < 7; i++) { a += w * clamp(1. - FIELD(o + d * h) / h, 0., 1.); h *= 2.05; w *= .93; } all *= clamp(1. - a, 0., 1.); }
    return all; }
  // ---- the room as a mirror sees it: a tall window, a skylight, a pale card opposite, dark walls. ro: roughness (blurs every edge)
  float pane(vec2 q, vec2 h, float s){ vec2 a = smoothstep(h + s, h - s, abs(q)); return a.x * a.y; }
  vec3 ROOM(vec3 d, float ro){
    float s = .018 + ro * .85, k = 1. / (1. + ro * 2.2); vec3 c = mix(vec3(.040, .037, .034), vec3(.105, .098, .088), smoothstep(-.3, 1., d.y)); c += vec3(.05, .043, .035) * smoothstep(.2, -.6, d.y);
    vec3 W = uL, U = normalize(cross(vec3(0., 1., 0.), W)), V = cross(W, U); float f = dot(d, W);
    if (f > .05) { vec2 q = vec2(dot(d, U), dot(d, V)) / f; float bars = (1. - .92 * smoothstep(.022 + s * .5, .022 - s * .5 + 1e-4, abs(q.x))) * (1. - .92 * smoothstep(.02 + s * .5, .02 - s * .5 + 1e-4, abs(abs(q.y) - .19))); c += vec3(8.6, 7.9, 6.9) * k * pane(q, vec2(.30, .56), s) * mix(bars, .86, clamp(ro * 4., 0., 1.)); }
    vec3 S = normalize(vec3(-.10, 1., -.16)); vec3 SU = normalize(vec3(1., .1, 0.)), SV = cross(SU, S); f = dot(d, S);
    if (f > .05) { vec2 q = vec2(dot(d, SU), dot(d, SV)) / f; float b = 1. - .9 * smoothstep(.012 + s * .5, .012 - s * .5 + 1e-4, abs(q.x)); c += vec3(2.7, 2.62, 2.5) * k * pane(q, vec2(.21, .115), s) * mix(b, .9, clamp(ro * 4., 0., 1.)); }
    vec3 R = normalize(vec3(.82, .28, .62)); f = dot(d, R); if (f > .05) { vec3 RU = normalize(cross(vec3(0., 1., 0.), R)), RV = cross(R, RU); vec2 q = vec2(dot(d, RU), dot(d, RV)) / f; c += vec3(.62, .50, .40) * k * pane(q, vec2(.34, .5), s + .10); }
    if (uUnder > .001) { vec3 B = normalize(vec3(.05, -.78, .50)); f = dot(d, B); if (f > .05) { vec3 BU = normalize(cross(vec3(1., 0., 0.), B)), BV = cross(B, BU); vec2 q = vec2(dot(d, BU), dot(d, BV)) / f; c += uUnder * vec3(3.0, 2.8, 2.5) * k * pane(q, vec2(.17, 1.05), s + .10); }
      B = normalize(vec3(-.05, -.62, -.70)); f = dot(d, B); if (f > .05) { vec3 BU = normalize(cross(vec3(1., 0., 0.), B)), BV = cross(B, BU); vec2 q = vec2(dot(d, BU), dot(d, BV)) / f; c += uUnder * (vec3(1.05, .72, .50) * k * pane(q, vec2(.34, 1.1), s + .22) + .10); } }
    return c; }
  // the window's own light on things: two by three panes with soft bars, and the shade of a plant outside that hardly moves
  float gobo(vec3 p){ vec3 U = normalize(cross(vec3(0., 1., 0.), uL)), V = cross(uL, U); vec2 q = vec2(dot(p, U), dot(p, V)) - vec2(1.0, -1.5);
    float w = smoothstep(24., 17., abs(q.x)) * smoothstep(27., 17., abs(q.y)); w *= 1. - .50 * smoothstep(1.7, .25, abs(q.x + 9.5)); w *= 1. - .50 * smoothstep(1.7, .25, abs(abs(q.y - 1.) - 9.6));
    vec2 l = q * .17 + vec2(sin(uT) * .10, cos(uT) * .07); float n = vnoise(l + 3.) * .62 + vnoise(l * 2.3 + vec2(sin(uT + 1.) * .12, 0.) + 9.) * .38; float leaf = smoothstep(.50, .66, n) * smoothstep(3., 17., length(q - vec2(2., 0.))); w *= 1. - .62 * leaf;
    return mix(1., w, uGobo); }
  const vec3 KEY = vec3(3.35, 3.02, 2.58);
  vec3 AMB(vec3 n){ return mix(vec3(.135, .118, .100), vec3(.238, .256, .272), n.y * .5 + .5); }
  // ---- honed limestone
  vec3 slab(vec2 p, float fw, out float gloss){
    float a = fbm(p * .085 + 4.), b = fbm(p * .33 + vec2(a * 3., -a * 2.)), c = vnoise(p * 1.9 + b * 4.); vec3 col = mix(vec3(.168, .147, .126), vec3(.282, .252, .220), smoothstep(.25, .75, a * .55 + b * .5)); col *= .93 + .14 * c * smoothstep(1.2, .3, fw);
    float v = abs(vnoise(p * .16 + vec2(b * 1.6, a * 2.2) + 20.) - .5); col = mix(col, vec3(.36, .325, .285), .42 * smoothstep(.016 + fw * .1, .002, v) * smoothstep(.40, .62, vnoise(p * .11 + 60.))); float v2 = abs(vnoise(p * .23 + vec2(-b * 1.9, a) + 47.) - .5); col = mix(col, vec3(.120, .105, .096), .34 * smoothstep(.011 + fw * .1, .001, v2) * smoothstep(.42, .62, vnoise(p * .09 + 33.)));
    float gr = 1.; { float k = smoothstep(.12, .03, fw); if (k > 0.) { mat2 ro = mat2(.8, .6, -.6, .8); col *= 1. + k * .13 * (vnoise(ro * p * 5.1) + vnoise(p * 7.7 + 3.) - 1.); float pit = 0.; { vec2 g = p * 1.7, c0 = floor(g); for (int j = 0; j < 4; j++) { vec2 c1 = c0 + vec2(float(j % 2), float(j / 2)) - step(fract(g), vec2(.5)); vec2 h = vec2(h21(c1 + 3.7), h21(c1 + 91.3)); float rr = .03 + .09 * h.x * h.y; vec2 e = (g - c1 - .5 - (h - .5) * .7) * mat2(.8, .6, -.6, .8); e.x *= .45 + h.x * .6; pit = max(pit, smoothstep(rr, rr * .45, length(e) + .035 * (vnoise(p * 13.) - .5)) * step(.74, h21(c1 + 17.)) * smoothstep(.35, .65, vnoise(p * .22 + 5.))); } } col *= 1. - .40 * k * pit; gr -= pit * k * .8; } float k2 = smoothstep(.02, .006, fw); if (k2 > 0.) { mat2 ro = mat2(.8, .6, -.6, .8); col *= 1. + k2 * .14 * (vnoise(ro * p * 37.) + vnoise(p * 51.) - 1.); } }
    gloss = gr * (.72 + .4 * b); return col; }
  vec3 pcg(vec3 p){ uvec3 v = uvec3(ivec3(p) + 4096); v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return vec3(v & 0xffffu) / 65535.; }
  float sn3(vec3 p){ vec3 i = floor(p), f = p - i; f = f * f * f * (f * (f * 6. - 15.) + 10.); float s = 0.; for (int k = 0; k < 8; k++) { vec3 o = vec3(float(k % 2), float((k / 2) % 2), float(k / 4)), w = mix(1. - f, f, o); s += w.x * w.y * w.z * dot(pcg(i + o) * 2. - 1., p - i - o); } return s; }      // gradient noise: no blocks
  // small crystals: one to a cell, each with its own place, length, direction and brightness
  float laths(vec3 p, float few){ vec3 c0 = floor(p), f = fract(p); float m = 0.; for (int i = 0; i < 8; i++) { vec3 c = c0 + vec3(float(i % 2), float((i / 2) % 2), float(i / 4)) - step(f, vec3(.5)); vec3 h = pcg(c); if (h.x < few) continue; vec3 k = pcg(c + 733.); vec3 d = p - c - .5 - (vec3((h.x - few) / (1. - few), h.yz) - .5) * .7, ax = normalize(k - .5 + 1e-3); float a = dot(d, ax), e = sqrt(max(dot(d, d) - a * a, 0.) + a * a * mix(.6, .06, h.y)), z = mix(.05, .17, h.z * h.z); m = max(m, smoothstep(z, z * .55, e) * (.35 + .65 * k.x)); } return m; }
  // the polished stone's own colour: charcoal basalt with a mottled ground, pale feldspar needles and a few dull green grains
  vec3 basalt(vec3 p, float fw, out float dull){
    float m = .5 + .62 * sn3(p * vec3(.55, .8, .8)) + .34 * sn3(p * 1.9 + 5.) + .20 * sn3(p * 4.6 + 9.); vec3 c = mix(vec3(.0195, .0198, .0210), vec3(.0375, .0368, .0360), smoothstep(.15, .85, m)); dull = .5 * clamp(m, 0., 1.);
    float k = smoothstep(.10, .02, fw); if (k > 0.) { float f = max(laths(p * 5.2, .30), .8 * laths(p * 9. + 70., .30) * smoothstep(.06, .015, fw)); c = mix(c, vec3(.200, .192, .178), f * .55 * k); float o = laths(p * 3.6 + 310., .78); c = mix(c, vec3(.052, .062, .042), o * .8 * k); } return c; }
  `;
}

export function buildStones(sim, { count = 2 } = {}) {
  const U = { uInv: { value: [new THREE.Matrix4(), new THREE.Matrix4()] }, uOn: { value: [0, 0] }, uL: { value: V3(-.62, .62, -.50).normalize() }, uT: { value: 0 }, uGobo: { value: 1 }, uGlass: { value: 0 }, uUnder: { value: 0 }, uDim: { value: 1 }, uBead: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const G = glsl(sim.meta), VS = `varying vec3 vP, vB; void main(){ vB = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`, S = sim.meta.shape, sc = Math.cos(S.SKEW), sz = Math.sin(S.SKEW);
  const group = new THREE.Group(), stones = [];
  for (let k = 0; k < count; k++) {
    const u = { ...U, uGhost: { value: 0 }, uRings: { value: 0 }, uMe: { value: k }, uB2W: { value: new THREE.Matrix4() } };
    const mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, transparent: true, side: THREE.DoubleSide, fragmentShader: `${G}
      uniform float uGhost, uRings, uDim; uniform mat4 uB2W; varying vec3 vP, vB;
      vec3 table(vec3 p, vec3 d, float ro){ if (uGlass > .5 || d.y > -.002) return ROOM(d, ro); float t = -p.y / d.y; vec3 q = p + d * t; float gl; vec3 c = slab(q.xz, .15 + ro, gl); float s = shadowOf(q + vec3(0., .01, 0.), uL, .11); float a = aoOf(q, vec3(0., 1., 0.)); vec3 l = c * (KEY * uL.y * s * gobo(q) + AMB(vec3(0., 1., 0.)) * a); return mix(l, ROOM(d, ro), smoothstep(34., 80., length(q.xz))); }
      void main(){
        vec3 n = FGRAD(vB), N = normalize(mat3(uB2W) * n), V = normalize(cameraPosition - vP); float fw = length(fwidth(vB)); if (dot(N, V) < 0. && uGhost < .01) N = normalize(N - 1.02 * dot(N, V) * V); float nv = clamp(abs(dot(N, V)), 0., 1.);
        float dull; vec3 alb = basalt(vB, fw, dull); vec3 R = reflect(-V, N); if (uGhost > .5 && dot(N, V) < 0.) R = reflect(-V, -N);
        float go = gobo(vP), nl = max(dot(N, uL), 0.); if (uBead.w > 0.) { vec3 b = uBead.xyz - vP; float t = dot(b, uL); if (t > 0.) nl *= smoothstep(-1., 1., (length(b - uL * t) - uBead.w) / (.11 * t + .02)); }
        // light sent back up by the bright slab on the belly, less near the contact
        float low = uGlass > .5 ? .5 : smoothstep(0., 2.6, vP.y); vec3 bounce = vec3(.215, .19, .165) * mix(.16, 1., low) * go; vec3 amb = mix(uGlass > .5 ? vec3(.42, .38, .34) : bounce, vec3(.27, .26, .25), N.y * .5 + .5);
        vec3 col = alb * (KEY * nl * go + amb); float F = .05 + .95 * pow(1. - nv, 5.) * .75; col += F * table(vP, R, .030 + .03 * dull);
        // ---- the inlay: a copper hand from the middle to a copper disc at one end, with an ivory ring round it
        float tp = smoothstep(.55, .8, n.z); if (tp > 0.) { float aa = max(fw * .8, .012); float disc = length(vB.xy - vec2(6.05, 0.)) - .60, hand = max(abs(vB.y) - .075, abs(vB.x - 2.7) - 2.75), hub = length(vB.xy) - .23; float cu = min(min(disc, hand), hub), iv = abs(length(vB.xy - vec2(6.05, 0.)) - .87) - .085;
          float mc = smoothstep(aa, -aa, cu) * tp, mi = smoothstep(aa, -aa, iv) * tp, gr = max(smoothstep(.07 + aa, .02, abs(cu)) * (1. - mc), smoothstep(.05 + aa, .01, abs(iv)) * (1. - mi)) * tp; col *= 1. - .6 * gr;
          float br = vnoise(vec2(atan(vB.y, vB.x - 6.05) * 3., length(vB.xy - vec2(6.05, 0.)) * 60.)); vec3 H = normalize(uL + V); float sp = pow(max(dot(N, H), 0.), 26.); vec3 cc = vec3(.80, .435, .265) * (.92 + .16 * br * smoothstep(.05, .01, fw)); vec3 cop = cc * (.40 * KEY * nl * go + .75 * amb + .55 * table(vP, R, .30) + 1.1 * sp * go); vec3 ivo = vec3(.72, .665, .575) * (KEY * nl * go * .78 + amb) + F * table(vP, R, .05);
          col = mix(col, ivo, mi); col = mix(col, cop, mc); }
        // ---- the bowl's height lines, as copper rings (the picture's own drawing, not part of the stone)
        if (uRings > .001 && n.z < .2) { vec2 q = vec2(${g(sc)} * vB.x + ${g(sz)} * vB.y, ${g(-sz)} * vB.x + ${g(sc)} * vB.y); float h = sqrt((q.x * q.x / ${g(2 * S.R1)} + q.y * q.y / ${g(2 * S.R2)})) / .163; float a = fwidth(h) * .75, d = abs(fract(h + .5) - .5); float ring = smoothstep(.055 + a, .055 - a * .3, d) * step(.5, h) * smoothstep(6.45, 6.15, h) * smoothstep(uRings * 7.2, uRings * 7.2 - .8, h); float inB = smoothstep(.06, .02, abs(q.x * q.x / ${g(2 * S.R1)} + q.y * q.y / ${g(2 * S.R2)} - vB.z)); col = mix(col, vec3(1.02, .56, .34), ring * inB * .92); }
        float al = 1.; if (uGhost > .001) { float rim = pow(1. - nv, 2.2); vec3 gc = vec3(.62, .57, .50) * (.16 + 1.25 * rim) + .10 * ROOM(R, .1); float ga = clamp(.13 + .80 * rim, 0., 1.); if (uRings > .001) { float w = max(col.r - col.b * 1.6, 0.); ga = max(ga, clamp(w * 1.2, 0., .85)); gc = mix(gc, col, clamp(w * 1.4, 0., 1.)); } al = mix(1., ga, uGhost); col = mix(col, gc, uGhost); }
        if (!(dot(col, vec3(1.)) < 3e3)) col = vec3(1.); gl_FragColor = vec4(col * uDim, al); }` });
    const m = new THREE.Mesh(sim.geo, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 5; m.visible = false; group.add(m);
    stones.push({ mesh: m, u, /** put the stone where the recording says */ pose(p) { m.visible = true; U.uOn.value[k] = 1; m.matrix.copy(p.M); m.matrixWorldNeedsUpdate = true; u.uB2W.value.copy(p.M); U.uInv.value[k].copy(p.M).invert(); }, hide() { m.visible = false; U.uOn.value[k] = 0; } });
  }
  // ---- the slab: a round table, its edge far behind; tiled so that no triangle ever crosses the camera's plane
  const slabGeo = new THREE.CircleGeometry(62, 96, 0, Math.PI * 2); slabGeo.dispose(); const tg = new THREE.PlaneGeometry(124, 124, 24, 24); tg.rotateX(-Math.PI / 2);
  const slabMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: `${G}
      uniform float uDim; varying vec3 vP, vB;
      void main(){ float rad = length(vP.xz); if (rad > 58.) discard; vec3 V = normalize(cameraPosition - vP), N = vec3(0., 1., 0.); float fw = length(fwidth(vP.xz)), gl; vec3 alb = slab(vP.xz, fw, gl); vec3 P = vP + vec3(0., .004, 0.);
        float s = shadowOf(P, uL, .115), ao = aoOf(P, N), go = gobo(vP); vec3 col = alb * (KEY * uL.y * s * go + AMB(N) * ao);
        // honed stone: a soft reflection, strong only when you look along it
        float nv = clamp(V.y, 0., 1.), F = (.034 + .80 * pow(1. - nv, 4.2)) * gl; vec3 R = reflect(-V, N); vec3 rc = min(ROOM(R, .17), vec3(1.05, .98, .88)); float hit = 0.;
        for (int k = 0; k < 2; k++) { if (uOn[k] < .5) continue; vec3 o = (uInv[k] * vec4(P, 1.)).xyz, d = mat3(uInv[k]) * R; vec2 h = boxHit(o, d, .5); if (h.x > h.y || h.y < 0.) continue; float t = max(h.x, .01), res = 1.; for (int i = 0; i < 24; i++) { float f = FIELD(o + d * t); res = min(res, f / (.045 * t + .01)); if (res < -1. || t > h.y) break; t += clamp(abs(f) * .85, .03 + t * .03, 1.5); } hit = max(hit, 1. - smoothstep(-1., 1., res)); }
        rc = mix(rc, vec3(.030, .029, .028), hit); col += F * rc * mix(1., ao, .5);
        col *= mix(1., .30, smoothstep(24., 58., rad)); if (!(dot(col, vec3(1.)) < 3e3)) col = vec3(1.); gl_FragColor = vec4(col * uDim, 1.); }` });
  const slab = new THREE.Mesh(tg, slabMat); slab.frustumCulled = false; slab.renderOrder = 1; group.add(slab);
  // ---- the room behind: charcoal plaster with the window's light across it, far out of focus
  const wall = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...U, uWarm: { value: 0 } }, vertexShader: VS, fragmentShader: `${G}
      uniform float uDim, uWarm; varying vec3 vP, vB; void main(){ vec3 d = normalize(vB); float n = fbm(d.xy * 7. + d.z * 5.) * .5 + fbm(d.zy * 19. + d.x * 11.) * .5; vec3 c = mix(vec3(.044, .045, .044), vec3(.080, .081, .078), smoothstep(-.35, .7, d.y)) * (.72 + .55 * n);
        float az = atan(d.x, -d.z); vec2 q = vec2(az - .28 - d.y * .55, d.y - .30); float w = smoothstep(.40, .30, abs(q.x)) * smoothstep(.36, .22, abs(q.y)); w *= 1. - .7 * smoothstep(.05, .015, abs(q.x)); w *= 1. - .7 * smoothstep(.04, .012, abs(abs(q.y) - .13)); c += vec3(.185, .165, .138) * w * (.72 + .5 * n); c += vec3(.040, .048, .048) * exp(-pow(length(vec2(az + .75, d.y - .05)) * 1.5, 2.)); { // seen from below: the pale plaster of the ceiling and the upper wall, with the window's panes lying across it
          vec3 k = mix(vec3(.060, .061, .060), vec3(.128, .125, .118), smoothstep(-.35, .9, d.y)) * (.80 + .4 * n); vec2 g = vec2(d.x * .86 + d.z * .5, -d.x * .5 + d.z * .86) / max(d.y, .12); vec2 h = g - vec2(-.05, .02); float pn = smoothstep(.46, .30, abs(h.x)) * smoothstep(.62, .40, abs(h.y)); pn *= 1. - .55 * smoothstep(.055, .012, abs(h.x)); pn *= 1. - .55 * smoothstep(.055, .012, abs(abs(h.y) - .20)); k += vec3(.150, .136, .116) * pn * step(.02, d.y) * smoothstep(.02, .3, d.y);
          float az2 = atan(d.x, -d.z); k += vec3(.12, .108, .092) * smoothstep(.9, .1, abs(d.y - .1 - .25 * sin(az2 * 1.5 + 1.))) * .5; c = mix(c, k, uWarm); }
        gl_FragColor = vec4(c * uDim, 1.); }` })); wall.renderOrder = 0; wall.frustumCulled = false; group.add(wall);
  wall.onBeforeRender = (r, s, cam) => { wall.position.copy(cam.position); wall.updateMatrixWorld(); wall.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, wall.matrixWorld); };
  return { group, stones, slab, wall, U, G, VS };
}

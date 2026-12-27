// scenes/3d/lib/ring.js -- the vortex ring, drawn from the solved flow (tools/ring2d.py, ring3d.py) and never from a torus.
//
//   RingData.open()          the recording: track (where the core is), flow maps per stored moment, motes
//   buildRing(data)          { mesh, set({...}) }: a volume of dyed water. Every ray marches through it; at every step the flow map says
//                            where that bit of water was before the push, and the dye painted there (crimson in the tube, white round
//                            the lip, in uneven threads) gives its colour. So the swirl, the sheets and the spiral are the water's own.
//   buildMotes(data)         drifting specks with trails (their own past positions)
//
// Local units: one unit = the tube's diameter, +y = the way the ring travels (z in the solver), the lip of the tube at y = 0.
import * as THREE from 'three';
import { mulberry } from './common.js';

const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const DT = 1 / 40;

export class RingData {
  async open() {
    const j = async (f) => (await fetch(f)).json(), base = '/renders/cache/ring/';
    this.tr = await j(base + 'track.json'); this.n = this.tr.n; this.cache = new Map(); return this;
  }
  lerp(a, s) { const f = Math.min(this.n - 1.001, Math.max(0, s / DT)), i = Math.floor(f); return a[i] + (a[i + 1] - a[i]) * (f - i); }
  z(s) { return this.lerp(this.tr.z, s); } r(s) { return this.lerp(this.tr.r, s); } v(s) { return this.lerp(this.tr.v, s); }
  // half the thickness of the body of water that travels along: from its measured volume (tools/measure.py), .30 at moment 10
  a(s) { const K = [[4, 2.24], [6, 2.244], [10, 2.406], [16, 2.573], [22, 2.737], [28, 2.90]]; let i = 0; while (i < K.length - 2 && s > K[i + 1][0]) i++; const u = Math.min(1, Math.max(0, (s - K[i][0]) / (K[i + 1][0] - K[i][0]))), V = K[i][1] + (K[i + 1][1] - K[i][1]) * u; return .30 * Math.sqrt((V / this.r(s)) / (2.406 / this.r(10))); }
  dye(k) { return this.get('dye', k); } map(k) { return this.get('map', k); } thr(k) { return this.get('thr', k); }
  async get(dir, n) {
    const k = dir + n; if (this.cache.has(k)) return this.cache.get(k);
    const r = await fetch(`/renders/cache/ring/${dir}/${String(n).padStart(4, '0')}.bin`); if (!r.ok) throw new Error('no flow map ' + k);
    const b = await r.arrayBuffer(); this.cache.set(k, b); while (this.cache.size > 6) this.cache.delete(this.cache.keys().next().value); return b;
  }
}

// a tiling value-noise volume: the unevenness of the dye before the push
function noise3(n = 48, seed = 3, L = [[6, .5], [12, .3], [24, .2]]) {
  const g = mulberry(seed), out = new Float32Array(n * n * n);
  for (const [m, w] of L) { const c = new Float32Array(m * m * m).map(() => g()), at = (i, j, k) => c[((k % m) * m + (j % m)) * m + (i % m)];
    for (let k = 0, q = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++, q++) { const s = (v) => { const f = v * m / n, a = Math.floor(f), u = f - a; return [a, u * u * (3 - 2 * u)]; }, [x, a] = s(i), [y, b] = s(j), [z, e] = s(k);
      const l = (p, r, t) => p + (r - p) * t; out[q] += w * l(l(l(at(x, y, z), at(x + 1, y, z), a), l(at(x, y + 1, z), at(x + 1, y + 1, z), a), b), l(l(at(x, y, z + 1), at(x + 1, y, z + 1), a), l(at(x, y + 1, z + 1), at(x + 1, y + 1, z + 1), a), b), e); } }
  const t = new THREE.Data3DTexture(new Uint8Array(out.map((v) => Math.max(0, Math.min(255, v * 255)))), n, n, n); t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}

const VERT = 'uniform mat4 uMesh; varying vec3 vP; void main(){ vP = (uMesh * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
const FRAG = (brk) => `precision highp float; precision highp sampler3D; varying vec3 vP;
  uniform sampler2D tA, tB; uniform sampler3D tN, tS; uniform vec4 uWin;          // window: 1/R, w0, 1/height of the map; uWin.w = texels per unit
  uniform float uBack, uPix, uT, uPist, uTop, uFade; uniform vec3 uCam, uLit, uKey, uAmb, uRed, uWht, uRim; uniform vec4 uDye;    // uDye: tube bulk, tube wall, white, thread contrast
  uniform vec4 uCut;                                                          // swept half-angle, sheet angle, sheet strength, volume strength outside the sweep
  uniform vec4 uDyS; float gSh = 0., uTopK = 1.; uniform vec4 uWob, uThr, uLay; uniform float uFar, uStep, uSeed, uSheetW, uExt, uShade; uniform vec2 uKnife; uniform vec4 uCore, uPat, uTh, uTk; uniform sampler2D tC, tD; uniform vec4 uDW; uniform float uDyOn, uRag;
  uniform mat4 uProjV; ${brk ? 'uniform sampler3D tX, tY; uniform float uBox, uZH, uXm; ' : ''}
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  float ss(float a, float b, float x){ x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
  vec2 uvOf(vec2 q){ return vec2((q.x * uWin.w + .5) * uWin.x, (q.y - uWin.y) * uWin.z); }
  // the sheet of light is looked at closely: read its map through a smooth curve instead of straight pieces, or every fine line has steps
  vec4 cubic(sampler2D m, vec2 uv){ ivec2 sz = textureSize(m, 0); vec2 x = uv * vec2(sz) - .5, i = floor(x), f = x - i; vec4 wx = vec4(((-.5 * f.x + 1.) * f.x - .5) * f.x, (1.5 * f.x - 2.5) * f.x * f.x + 1., ((-1.5 * f.x + 2.) * f.x + .5) * f.x, (.5 * f.x - .5) * f.x * f.x), wy = vec4(((-.5 * f.y + 1.) * f.y - .5) * f.y, (1.5 * f.y - 2.5) * f.y * f.y + 1., ((-1.5 * f.y + 2.) * f.y + .5) * f.y, (.5 * f.y - .5) * f.y * f.y); vec4 o = vec4(0.);
    for (int b = 0; b < 4; b++) for (int a = 0; a < 4; a++) o += texelFetch(m, clamp(ivec2(i) + ivec2(a - 1, b - 1), ivec2(0), sz - 1), 0) * wx[a] * wy[b]; return o; }
  float coreAt(vec3 p){ ${brk ? 'vec3 bx = vec3(p.x, p.z, p.y - uZH) / uBox + .5; vec2 Y = texture(tX, bx).rg; return Y.r + Y.g;' : ''} return ss(uCore.z + .07, uCore.z - .09, length(vec2(length(p.xz) - uCore.x, p.y - uCore.y))); }
  // threads on the ring's body: dashes let in round the core a little while ago, and carried (turned, sheared, wound) by the flow since
  vec2 threads(vec2 q, vec2 n){ vec4 c = texture2D(tC, uvOf(q)); float ph = atan(n.y, n.x) / 6.28318; vec2 a = c.xy - vec2(uCore.x, 0.), b = c.zw - vec2(uCore.x, 0.);
    vec3 pa = vec3(ph * uTk.x, atan(a.y, a.x) / 6.28318 * uTk.y, length(a) * uTk.z), pb = vec3(ph * uTk.x + .37, atan(b.y, b.x) / 6.28318 * uTk.y + .5, length(b) * uTk.z + .3);
    // the seam of the angle is no seam in the picture: both counts of turns are whole numbers, and the texture repeats
    vec2 na = vec2(textureLod(tS, pa, 0.).r, textureLod(tS, pa * vec3(2., 1., 1.) + vec3(.21, .4, .6), 0.).r), nb = vec2(textureLod(tS, pb, 0.).r, textureLod(tS, pb * vec3(2., 1., 1.) + vec3(.21, .4, .6), 0.).r);
    return .5 + ((na - .5) * uTh.x + (nb - .5) * uTh.y) / sqrt(uTh.x * uTh.x + uTh.y * uTh.y + 1e-4); }
  // the dye that was painted at P0 before the push; w = how far one sample reaches in that picture (threads finer than that melt into their mean)
  vec2 paint(vec3 P0, float R0, float w, float cm, float core){
    bool don = uCore.w > 0. && gSh < .5; vec4 uDye = gSh < .5 ? uDye : uDyS, uThr = gSh < .5 ? uThr : vec4(1.55, .3, -9., .30), uPat = gSh < .5 ? uPat : vec4(.28, .66, .5, .12); float e = clamp(w, .012, .30), tube = ss(.5 + .5 * e, .5 - .5 * e, R0) * ss(.5 * e + .01, -.5 * e, P0.y);
    vec3 n = P0 / max(R0, 1e-3); float k = 1. - ss(.10, .5, w * uThr.y * 6.);
    // threads: long along the tube, a few degrees wide, so once rolled up they run round the ring's body with the flow
    float th = texture(tN, vec3(P0.x * uThr.x, P0.y * uThr.y, P0.z * uThr.x)).r, tf = texture(tN, vec3(P0.x * uThr.x * 2.4 + .3, P0.y * uThr.y * 2.1 + .5, P0.z * uThr.x * 2.4)).r;
    float s = mix(.45, ss(.30, .74, .62 * th + .38 * tf), k); float tube0 = tube, wall = ss(uThr.w - e, uThr.w + .11, R0); tube *= ss(uThr.z - .25 - e, uThr.z + e, P0.y);
    float red = tube * (uDye.x * mix(1., .35 + 1.3 * s, uDye.w) + uDye.y * wall * mix(1., .12 + 2.0 * s * s, uDye.w));
    float ring = (1. - tube0) * ss(.16 + .5 * e, .11 - .5 * e, length(vec2(R0 - .5, max(P0.y, 0.)))) * ss(-.62 - e, -.42 + e, P0.y);        // the still water round the lip
    float tw = texture(tN, vec3(P0.x * uThr.x * .9 + .7, P0.y * uThr.y * .9 + .2, P0.z * uThr.x * .9)).r, sw = mix(uPat.z, ss(uPat.x, uPat.y, tw), k);
    float white = uDye.z * ring * mix(1., .15 + 1.6 * sw, uDye.w);
    if (uLay.w > .001) { float q = (P0.y - uLay.x) / uLay.y, f = abs(q - floor(q + .5)) * uLay.y; float e2 = max(w * .7, .006); white = max(white, uLay.w * ss(uLay.z + e2, uLay.z - e2, f) * min(1., uLay.z * 2.2 / (uLay.z + e2)) * step(-.5, q) * (1. - tube) * step(.1, P0.y) * uTopK); }
    float far = don ? ss(uFar, uFar * 2.6, w) : ss(.09, .34, w); vec2 mean = don ? core * vec2(uDye.x + .45 * uDye.y, uDye.z * uPat.w) : vec2(cm * (uDye.x + .55 * uDye.y), white * .12 + .10 * uDye.z * cm); return mix(vec2(red, white), mean, far);
  }
  // dye at a point of the ring's frame; g returns the map's stretch
  vec2 dyeAt(vec3 p, float px, out float dist){ float px0 = px;
    ${brk ? 'vec3 bx = vec3(p.x, p.z, p.y - uZH) / uBox + .5; dist = max(0., length(p.xz) - 1.45); if (any(lessThan(bx, vec3(.004))) || any(greaterThan(bx, vec3(.996)))) return vec2(0.); vec2 Y = mix(texture(tX, bx).rg, texture(tY, bx).rg, uXm); return vec2(Y.r * (uDye.x + .45 * uDye.y), Y.g * uTh.w + .07 * Y.r);' : ''}
    float gB = 1.;
    // the faint unevenness of a real ring: tilted and out of round by a per cent or two
    ${brk ? '' : 'float an = atan(p.z, p.x); p.y += (uWob.x * cos(an + uWob.z) + uWob.y * cos(2. * an + 1.3 + uWob.w)) * ss(0., .45, length(p.xz)); p.xz *= 1. + uWob.y * .8 * cos(3. * an - uWob.z) + uWob.x * .5 * cos(2. * an + 2.);'}
    float r = length(p.xz), yc = max(p.y, uWin.y + .004); bool don = uCore.w > 0. && gSh < .5; if (!don) px = max(px, .62 / uWin.w); vec2 q = vec2(r, yc); vec4 b = texture2D(tB, uvOf(q)); float dc = length(vec2(r - uCore.x, p.y - uCore.y)); dist = don ? max(0., dc - uCore.z - .17) : uLay.w > .001 ? 0. : b.z; if (dist > .012 || r > 1.18 || p.y > uTop) { dist = max(dist, max(r - 1.18, p.y - uTop)); return vec2(0.); }
    ${brk ? '' : 'if (don) q -= uBack * b.xy; else { vec4 b2 = texture2D(tB, uvOf(q - .5 * uBack * b.xy)); q -= uBack * b2.xy; }'} vec4 a = don ? vec4(0.) : gSh > .5 ? cubic(tA, uvOf(q)) : texture2D(tA, uvOf(q)); float R0 = max(a.x, 1e-3);
    vec2 n = p.xz / max(r, 1e-4); dist = 0.; vec2 tn = vec2(.5); float core = 0., out_ = 1.;
    if (don) { out_ = ss(uCore.z + .17, uCore.z + .08, dc); if (dc < uCore.z + .15) tn = threads(q, n); core = ss(uCore.z + .06, uCore.z - .10 - uRag * .6, dc - (tn.x - .5) * uRag * uTh.z) * mix(.55, 1.25, ss(uCore.z, .04, dc)); }
    uTopK = ss(uTop, uTop - .5, p.y); if (don && core <= 0.) return vec2(0.);
    // the old ring: its dye is wound finer than the eye can see, so its body has one mean colour, and the threads show the motion
    vec2 y = don ? core * vec2(uDye.x + .45 * uDye.y, uDye.z * uPat.w) : paint(vec3(n.x * R0, a.y + (p.y - yc), n.y * R0), R0, px * a.z * gB, a.w, core);
    if (don && uTh.z > 0. && core > 0.) { float m = ss(uCore.z + .04, uCore.z - .08, dc) * (ss(uTk.w, uTk.w + .09, tn.y) + .35 * ss(uTk.w - .06, uTk.w + .02, tn.y * .6 + tn.x * .4)) * core * uTh.z; y.x = y.x * mix(1., .42 + 1.25 * ss(.28, .72, tn.x), uTh.z) * (1. - .85 * min(m, 1.)); y.y = y.y * (1. - .5 * uTh.z) + m * uTh.w; }
    if (gSh > .5 && uDyOn > .5) { // the sheet of light: the dye's own edges, carried by the flow (tools/dyelines.py)
      vec2 D = textureLod(tD, vec2(q.x * uDW.w * uDW.x, (q.y - uDW.y) * uDW.w * uDW.z), max(0., log2(px0 * .75 * uDW.w))).rg; float w = max(px, .62 / uWin.w) * a.z, wl = mix(ss(uDyS.w - .30, uDyS.w + .05, R0), .62, ss(.10, .40, w)); y = vec2(D.r * (uDyS.x + uDyS.y * wl), max(D.g * uDyS.z, y.y * uLay.w * (1. - D.r))); }
    return y * out_;
  }
  float meanAt(vec3 p){ float r = length(p.xz); if (r > 1.19 || p.y > uTop) return 0.; if (p.y < uWin.y + .01) return r < .5 && p.y > uPist && uWin.y > -.61 ? 1. : 0.; return texture2D(tA, uvOf(vec2(r, p.y))).a; }
  void main(){
    vec3 ro = uCam, rd = normalize(vP - uCam); float RB = ${brk ? '1.42' : '1.20'};
    float a = dot(rd.xz, rd.xz), b = dot(ro.xz, rd.xz), c = dot(ro.xz, ro.xz) - RB * RB, h = b * b - a * c; if (h < 0.) discard; h = sqrt(h);
    float t0 = max((-b - h) / a, .02), t1 = (-b + h) / a, ylo = ${brk ? 'uZH - 1.45' : 'uPist'}, ta = (ylo - ro.y) / rd.y, tb = (uTop - ro.y) / rd.y; t0 = max(t0, min(ta, tb)); t1 = min(t1, max(ta, tb)); if (t1 <= t0) discard;
    float jit = fract(hash(gl_FragCoord.xy) + uSeed), T = 1., t = t0; vec3 C = vec3(0.); vec3 L = uLit; float mu = dot(rd, L), ph = .55 + .9 * pow(max(.5 + .5 * mu, 0.), 3.);
    // the sheet of light: a plane through the ring's axis; the dye it cuts glows
    vec3 sn = vec3(-sin(uCut.y), 0., cos(uCut.y)); float den = dot(rd, sn), ts = (uKnife.x - dot(ro, sn)) / (abs(den) < 1e-4 ? 1e-4 : den); bool shOn = uCut.z > .003 && ts > t0 && ts < t1; vec3 shC = vec3(0.); float shA = 0.;
    if (shOn) { vec3 p = ro + rd * ts; float d; float px = uPix * ts / max(abs(den), .25); gSh = 1.; vec2 y = dyeAt(p, px, d); gSh = 0.; float ed = ss(uWin.y - .02, uWin.y + .30, p.y); if (uWin.y < -.55) ed = 1.;
      vec3 k = uRed * 2.3 * min(y.x, 2.2) + uWht * 1.7 * min(y.y, 1.6); shA = clamp(1. - exp(-(y.x * 2.2 + y.y * 3.0) * 1.6), 0., 1.) * uCut.z * ed; shC = k / max(y.x + y.y, .25) * .62 * shA; shC += k * .10 * uCut.z * ed; }
    float st = uStep; int miss = 0; t += st * jit;
    for (int i = 0; i < ${brk ? 170 : 230}; i++) {
      if (t > t1 || T < .035) break;
      if (shOn && t >= ts) { C += T * shC; T *= 1. - shA; shOn = false; }
      vec3 p = ro + rd * t;
      float vis = 1.; if (uCut.x < 1.5707) { float da = atan(p.z, p.x) - uCut.y; da = abs(mod(da + 1.5708, 3.14159) - 1.5708);  // the angle from the sheet's plane
        vis = mix(uCut.w, 1., ss(uCut.x + .02, uCut.x - .02, da)); }
      vis *= ss(uWin.y, uWin.y + .35, p.y + (uWin.y < -.55 ? 1. : 0.)) * (1. - uKnife.y * ss(-.004, .004, dot(p, sn) - uKnife.x));
      if (vis < .003) { t += st; continue; }               // cut away: nothing to look up
      float d; vec2 y = dyeAt(p, max(uPix * t, st * .95), d);
      if (d > .012) { t += st * max(1., floor(d * .92 / st)); continue; }              // whole steps, so that every ray keeps its own offset
      float dn = y.x + y.y;
      if (dn > .002) {
        dn *= vis; if (dn > .002) {
        // light that got this far through the dye above it (the mean dye at three points towards the light)
        float li, rimk = 0.; if (uCore.w > 0.) { float sh = coreAt(p + L * .03) * .05 + coreAt(p + L * .09) * .07 + coreAt(p + L * .17) * .09 + coreAt(p + L * .28) * .13 + coreAt(p + L * .44) * .18 + coreAt(p + L * .66) * .24; li = exp(-sh * uCore.w * uShade);
          vec2 g = vec2(length(p.xz) - uCore.x, p.y - uCore.y); vec3 nn = normalize(vec3(p.xz * g.x / max(length(p.xz), 1e-3), g.y).xzy + 1e-5); ${brk ? 'float e = .02; nn = -normalize(vec3(coreAt(p + vec3(e, 0., 0.)) - coreAt(p - vec3(e, 0., 0.)), coreAt(p + vec3(0., e, 0.)) - coreAt(p - vec3(0., e, 0.)), coreAt(p + vec3(0., 0., e)) - coreAt(p - vec3(0., 0., e))) + 1e-5);' : ''} rimk = pow(clamp(1. - abs(dot(nn, rd)), 0., 1.), 3.) * (.35 + .65 * clamp(nn.y * .5 + .5, 0., 1.)); }
        else { float sh = 0., q0 = .02 + .11 * jit; for (int m = 0; m < 5; m++) sh += meanAt(p + L * (q0 + .11 * float(m))) * .11; li = exp(-sh * (uDye.x * 9. + uDye.y * 2.4) * uShade); }
        vec3 al = (uRed * y.x + uWht * y.y) / (y.x + y.y); vec3 lit = uKey * ph * li + uAmb * (.55 + .45 * p.y / max(length(p), 1e-3)) + uRim * rimk;
        float al_ = 1. - exp(-dn * st * uExt); C += T * al * lit * al_; T *= 1. - al_ * .93; } }
      t += st;
    }
    if (shOn) { C += T * shC; T *= 1. - shA; }
    float A = (1. - T) * uFade; if (A < .001 && max(C.r, C.g) < .0005) discard; gl_FragColor = vec4(C * uFade, A);
  }`;

export function buildRing(data, { brk = false } = {}) {
  // the flow maps come in two sizes: the first moments, seen from very close, are finer
  const mk = (wr, wz, tex) => ({ wr, wz, tex, A: new THREE.DataTexture(new Float32Array(wr * wz * 4), wr, wz, THREE.RGBAFormat, THREE.FloatType), B: new THREE.DataTexture(new Uint16Array(wr * wz * 4), wr, wz, THREE.RGBAFormat, THREE.HalfFloatType) }), T1 = mk(data.tr.wr, data.tr.wz, data.tr.tex); let T0 = null, tC = new THREE.DataTexture(new Uint16Array(T1.wr * T1.wz * 4), T1.wr, T1.wz, THREE.RGBAFormat, THREE.HalfFloatType);
  const { wr, wz, tex, A: tA, B: tB } = T1, soft = (L) => { for (const x of L) { x.minFilter = x.magFilter = THREE.LinearFilter; x.generateMipmaps = false; x.wrapS = x.wrapT = THREE.ClampToEdgeWrapping; } }; soft([tA, tB, tC]);
  const v = (x) => ({ value: x }), U = { tC: v(tC), tD: v(null), uDW: v(new THREE.Vector4()), uDyOn: v(0), uRag: v(.07), uTh: v(new THREE.Vector4(1, 0, 0, 1)), uTk: v(new THREE.Vector4(7, 1, 1.5, .60)), tA: v(tA), tB: v(tB), tN: v(noise3()), tS: v(noise3(48, 8, [[6, .5], [12, .32], [24, .18]])), uWin: v(new THREE.Vector4(1 / wr, 0, tex / wz, tex)), uBack: v(0), uPix: v(.001), uT: v(0), uPist: v(-3), uTop: v(3), uFade: v(1), uCam: v(V3()), uLit: v(V3(0, 1, 0)),
    uKey: v(new THREE.Color(1.75, 1.66, 1.55)), uAmb: v(new THREE.Color(.13, .19, .26)), uRim: v(new THREE.Color(.30, .52, .78)), uRed: v(new THREE.Color(.74, .018, .030)), uWht: v(new THREE.Color(.74, .75, .77)), uDyS: v(new THREE.Vector4(.16, .8, .8, .55)), uDye: v(new THREE.Vector4(.10, .9, .9, 1)), uCut: v(new THREE.Vector4(9, 0, 0, 0)),
    uThr: v(new THREE.Vector4(1.55, .3, -9, .30)), uLay: v(new THREE.Vector4(0, 1, .02, 0)), uWob: v(new THREE.Vector4(.012, .008, .6, 2.)), uStep: v(.0112), uSeed: v(0), uSheetW: v(.02), uFar: v(.3), uCore: v(new THREE.Vector4(.68, 0, .3, 0)), uPat: v(new THREE.Vector4(.28, .66, .5, .12)), uExt: v(34), uShade: v(1), uKnife: v(V2(0, 0)), uProjV: v(new THREE.Matrix4()), tX: v(null), tY: v(null), uXm: v(0), uMesh: v(new THREE.Matrix4()), uBox: v(3), uZH: v(0) };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: FRAG(brk), side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
  mat.glslVersion = null; const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.9, 1, 2.9), mat); mesh.frustumCulled = false; mesh.renderOrder = 20; let at = -1; const inv = new THREE.Matrix4(), q = V3();
  // the breakup: maps in three dimensions, back to the moment the 3D run began; f = which map, with a fraction
  const D3 = []; const seek3 = async (f, n, mx) => { const at3 = async (i) => { let e = D3.find((x) => x.i === i); if (e) { e.u = performance.now(); return e.t; }
      const r = await fetch(`/renders/cache/break/map/${String(i).padStart(4, '0')}.bin`); if (!r.ok) throw new Error('no break map ' + i); const b = new Uint8Array(await r.arrayBuffer());
      if (D3.length < 3) { const t = new THREE.Data3DTexture(b, mx, mx, mx); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; e = { t }; D3.push(e); } else { e = D3.reduce((a, c) => (c.u < a.u ? c : a)); e.t.image.data = b; } e.i = i; e.u = performance.now(); e.t.needsUpdate = true; return e.t; };
    const i = Math.min(n - 2, Math.max(0, Math.floor(f))); U.tX.value = await at3(i); U.tY.value = await at3(i + 1); U.uXm.value = Math.min(1, Math.max(0, f - i)); };
  return { mesh, U, seek3, async seek(s) {                                   // bring the water to moment s
      const k = Math.min(data.n - 1, Math.max(0, Math.round(s / DT)));
      if (k !== at) { const b = await data.map(k), fine = b.byteLength !== wr * wz * 24; if (fine && !T0) { T0 = mk(770, 1560, 640); soft([T0.A, T0.B]); } const T = fine ? T0 : T1, n = T.wr * T.wz * 4; T.A.image.data.set(new Float32Array(b, 0, n)); T.B.image.data.set(new Uint16Array(b, n * 4, n)); T.A.needsUpdate = T.B.needsUpdate = true; U.tA.value = T.A; U.tB.value = T.B;
        U.uWin.value.set(1 / T.wr, 0, T.tex / T.wz, T.tex); this.h = T.wz / T.tex; if (U.uTh.value.z > 0) { tC.image.data.set(new Uint16Array(await data.thr(k))); tC.needsUpdate = true; } at = k; }
      { const w = (o) => { const f = ((s / DT + o) % 96) / 96; return 1 - Math.abs(2 * f - 1); }; U.uTh.value.x = w(0); U.uTh.value.y = w(48); }
      U.uBack.value = s - k * DT; U.uWin.value.y = data.tr.w0[k]; this.s = s;
      if (U.uCut.value.z > .003 && !brk) { if (!data.dyeInfo) data.dyeInfo = await (await fetch('/renders/cache/ring/dye.json')).json(); const I = data.dyeInfo, fine = k <= I.fine, W = fine ? I.a : I.b;
        if (this.dk !== k) { const b = new Uint8Array(await data.dye(k)); let T = (this.tD ??= {})[fine]; if (!T) { T = this.tD[fine] = new THREE.DataTexture(b, W.wr, W.wz, THREE.RGFormat, THREE.UnsignedByteType); T.minFilter = THREE.LinearMipmapLinearFilter; T.magFilter = THREE.LinearFilter; T.generateMipmaps = true; T.anisotropy = 4; T.unpackAlignment = 1; T.wrapS = T.wrapT = THREE.ClampToEdgeWrapping; } T.image.data = b; T.needsUpdate = true; U.tD.value = T; this.dk = k; }
        U.uDW.value.set(1 / W.wr, fine ? I.a.w0 : data.tr.z[k] - I.b.below, 1 / W.wz, W.tex); U.uDyOn.value = 1; } else U.uDyOn.value = 0;
      U.uTop.value = data.tr.w0[k] + this.h - .01; },
    // call after the camera and the ring's group are placed
    aim(cam, lightWorld, seed = 0) { mesh.updateWorldMatrix(true, false); const lo = Math.max(U.uPist.value, brk ? U.uZH.value - 1.5 : U.uWin.value.y - (U.uWin.value.y < -.55 ? 9 : 0)), hi = brk ? U.uZH.value + 1.5 : U.uTop.value; mesh.scale.y = hi - lo; mesh.position.y = (hi + lo) / 2; mesh.updateMatrix(); mesh.updateMatrixWorld(true); U.uMesh.value.copy(mesh.matrix);
      inv.copy(mesh.parent.matrixWorld).invert(); U.uCam.value.copy(cam.position).applyMatrix4(inv); U.uLit.value.copy(lightWorld).transformDirection(inv); U.uPix.value = 2 * Math.tan(cam.fov * Math.PI / 360) / 1920 * 1.1; U.uSeed.value = seed; } };
}

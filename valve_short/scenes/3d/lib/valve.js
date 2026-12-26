// scenes/3d/lib/valve.js -- a block of machined steel with the channel milled into it, water behind glass, and its fittings.
//
//   loadPlan()                 the distance fields of the channel (assets/valve/plan.bin, made by tools/flow.py)
//   FlowSeq(name)              one recorded piece of water (renders/cache/flow/<name>): dye frames and tracer particles
//   buildValve({...})          group with .set({...}) for one frame. Local units: one unit = the width of the channel, +y = the easy way
//
// The channel is not a mesh: the front face marches every ray through the 2D plan (a height field with rounded corners), so
// walls, floor, their shadows and the water's thickness are exact at any size, and a cut can grow without rebuilding anything.
import * as THREE from 'three';
import { NOISE } from './common.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const U = 0.1;                                              // world units in one channel width
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

export async function loadPlan(name = 'plan') {
  const j = await (await fetch(`/assets/valve/${name}.json`)).json(), b = await (await fetch(`/assets/valve/${name}.bin`)).arrayBuffer();
  const t = new THREE.DataTexture(new Uint16Array(b), j.w, j.h, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return { ...j, tex: t };
}

export class FlowSeq {
  constructor(name) { this.name = name; this.meta = null; this.buf = new Map(); this.tex = [0, 1].map(() => null); this.at = [-1, -1]; }
  async open() {
    if (this.meta) return this; const base = `/renders/cache/flow/${this.name}/`;
    this.meta = await (await fetch(base + 'seq.json')).json(); this.p = new Uint16Array(await (await fetch(base + 'p.bin')).arrayBuffer());
    this.tex = [0, 1].map(() => { const t = new THREE.DataTexture(new Uint8Array(this.meta.w * this.meta.h * 4), this.meta.w, this.meta.h, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; return t; }); return this;
  }
  async frame(i) { if (this.buf.has(i)) return this.buf.get(i); const r = await fetch(`/renders/cache/flow/${this.name}/f${String(i).padStart(5, '0')}.bin`); if (!r.ok) throw new Error(`no water frame ${this.name} ${i}`); const a = new Uint8Array(await r.arrayBuffer()); this.buf.set(i, a); if (this.buf.size > 6) this.buf.delete(this.buf.keys().next().value); return a; }
  /** bring both textures to film time t; sets .mix (how far between the two frames) */
  async seek(t) {
    await this.open(); const m = this.meta, f = Math.min(m.frames - 1.001, Math.max(0, (t - m.t0) * m.fps)), a = Math.floor(f), want = [a, a + 1]; this.f = f; this.mix = f - a;
    if (this.at[1] === want[0]) { this.tex.reverse(); this.at.reverse(); }
    for (const k of [0, 1]) if (this.at[k] !== want[k]) { this.tex[k].image.data.set(await this.frame(want[k])); this.tex[k].needsUpdate = true; this.at[k] = want[k]; }
    return this;
  }
}

// ---------------------------------------------------------------------------------------------------- the front face
const MODES = {
  valve: `vec4 pm = texture2D(tPlan, (p - uPl.xy) / uPl.zw); float d = pm.a;
    if (uAll < .5) { float k = p.x > 0. ? 2. * floor((p.y + 3.7 + 2.25) / 9.) : 2. * floor((p.y - 4.5 + 3.7 + 2.25) / 9.) + 1.; int i = int(clamp(k, 0., 10.)); float pr = uProg[i]; float lp = max(pm.g, pm.b - pr); if (pr < .01) lp = 9.; float mr = uCut.z > .5 && p.y > uCut.y ? length(p - uCut.xy) - .5 : pm.r; float h = clamp(.5 + .5 * (lp - mr) / .22, 0., 1.); d = lp + (mr - lp) * h - .22 * h * (1. - h); if (lp < mr + .1) gHot = smoothstep(1.6, 0., pr - pm.b); }`,
  pipe: 'float d = abs(p.x) - .5;',
  fins: `float d = abs(p.x) - .5; { float y = p.y - uOff, k = floor(y / 1.5), s = mod(k, 2.) < .5 ? 1. : -1., yc = (k + .5) * 1.5; float e = .52 - uFin * .62; vec2 q = vec2(abs(y - yc) - .11, e - s * p.x); float w = length(max(q + .04, 0.)) + min(max(q.x, q.y) + .04, 0.) - .04; d = max(d, -w); }`,
  flap: 'float d = texture2D(tPlan, (p - uPl.xy) / uPl.zw).r;',
};

export const WATERCOL = { deep: [0.0035, 0.040, 0.150], lite: [0.030, 0.175, 0.420], foam: [0.80, 0.90, 0.98], red: [0.40, 0.006, 0.014] };

const STEEL = { env: null }; export const setSteelEnv = (t) => { STEEL.env = t; };
function faceMaterial(mode, { plan, G, metal = '#c3c8cc', dep = 1.05, fil = .24, cutface = false }) {
  const Un = { tPlan: { value: plan ? plan.tex : null }, uPl: { value: plan ? new THREE.Vector4(plan.x[0], plan.y[0], plan.x[1] - plan.x[0], plan.y[1] - plan.y[0]) : new THREE.Vector4(0, 0, 1, 1) }, tF0: { value: null }, tF1: { value: null }, uMix: { value: 0 }, uF: { value: new THREE.Vector4(0, 0, 1, 1) }, tG: { value: G },
    uProg: { value: new Float32Array(11).fill(99) }, uAll: { value: 1 }, uFin: { value: 1 }, uOff: { value: 0 }, uWet: { value: 1 }, uDep: { value: dep }, uFil: { value: fil }, uCamL: { value: V3() }, uLitL: { value: V3(-.4, .5, .77) }, uSunK: { value: 1 }, uLit: { value: 1 }, uDye: { value: 1 }, uFlow: { value: 1 }, uHot: { value: 0 }, uCut: { value: V3() }, uTime: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: metal, metalness: 1, roughness: .34, envMap: STEEL.env });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, Un);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL, vVP, vTx, vTy, vTz;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = position; vVP = (modelViewMatrix * vec4(position, 1.)).xyz; vTx = (modelViewMatrix * vec4(1., 0., 0., 0.)).xyz; vTy = (modelViewMatrix * vec4(0., 1., 0., 0.)).xyz; vTz = (modelViewMatrix * vec4(0., 0., 1., 0.)).xyz;');
    let f = sh.fragmentShader; const rep = (a, b) => { if (!f.includes(a)) throw new Error('valve shader: no ' + a); f = f.replace(a, b); };
    rep('#include <common>', `#include <common>
      ${NOISE}
      varying vec3 vL, vVP, vTx, vTy, vTz; uniform mat4 projectionMatrix;
      uniform sampler2D tPlan, tF0, tF1, tG; uniform vec4 uPl, uF; uniform float uMix, uProg[11], uAll, uFin, uOff, uWet, uDep, uFil, uSunK, uLit, uDye, uFlow, uHot, uTime; uniform vec3 uCamL, uLitL, uCut; float gHot = 0.;
      float Sd(vec2 p){ ${MODES[mode]} return d; }
      float Hz(float s){ float k = uFil - min(s, uFil); return uDep - uFil + sqrt(max(uFil * uFil - k * k, 0.)); }
      vec4 fl(vec2 p){ vec2 uv = (p - uF.xy) / uF.zw; if (uv.y < 0. || uv.y > 1.) return vec4(0., 0., .2, .5); return mix(texture2D(tF0, uv), texture2D(tF1, uv), uMix); }
      // how red the water is: a front that moves through the loop, never a slow blend (red over blue would pass through purple)
      float redOf(float g, vec2 q){ float th = .16 + .30 * abs(fract(q.y / 4.5 + .10) - .5) * 2. + .10 * (texture2D(tG, q * .045).g - .5); return smoothstep(th - .045, th + .045, g); }
      vec4 flw(vec2 q){ float s = -Sd(q); if (s < .04) { const float e = .02; vec2 g = vec2(Sd(q + vec2(e, 0.)) + s, Sd(q + vec2(0., e)) + s) / e; q -= g / max(length(g), .3) * (.04 - max(s, -.03)); } return fl(q); }   // at a wall, look a little further in: the recording is empty behind it
      vec3 gN, gHit; float gIn, gSh, gAO, gLen, gS, hotE = 0.; vec2 gQ; vec3 gR; float gTop;`);
    rep('#include <map_fragment>', `#include <map_fragment>
      ${mode === 'flap' ? 'if (texture2D(tPlan, (vL.xy - uPl.xy) / uPl.zw).g > 0.) discard;' : ''}
      { vec2 p = vL.xy; float d0 = Sd(p); hotE = gHot; vec3 rd = normalize(vL - uCamL); gIn = 0.; gSh = 1.; gAO = 1.; gLen = 0.; gHit = vec3(p, 0.); gN = vec3(0., 0., 1.); gQ = p; gR = rd; gTop = d0; gS = 0.;
        if (d0 < 0.) { gIn = 1.; vec3 r = refract(rd, vec3(0., 0., 1.), mix(1., .75, uWet)); gR = r; float l = max(length(r.xy), 1e-4), rz = max(-r.z, .05), t = 0., s = -d0; vec2 q = p; bool hit = false;
          for (int i = 0; i < 16; i++) { float h = Hz(s), z = t * rz; if (z >= h - .004) { hit = true; break; } t += max(min(s / l * .92, (h - z) / rz * mix(.75, 1., step(uFil, s))), .010); q = p + r.xy * t; s = -Sd(q); if (s <= .002) { hit = true; break; } }
          float z = min(t * rz, uDep); gHit = vec3(q, -z); gLen = t; gQ = q; const float e = ${mode === 'flap' ? '.45' : '.025'}; vec2 g = vec2(Sd(q + vec2(e, 0.)) - Sd(q - vec2(e, 0.)), Sd(q + vec2(0., e)) - Sd(q - vec2(0., e))) / (2. * e); g /= max(length(g), ${mode === 'flap' ? '1.' : '.2'}); s = max(s, 0.); gS = s;
          float k = uFil - min(s, uFil), dh = k / sqrt(max(uFil * uFil - k * k, 1e-4)); gN = z < uDep - uFil - .02 ? normalize(vec3(-g, .03)) : normalize(vec3(-g * min(dh, 9.), 1.));
          // the light's way out of the channel, and how much of the room this spot sees
          vec2 L = uLitL.xy / max(uLitL.z, .15); float op = 1.; for (int i = 1; i <= 5; i++) { float u = float(i) / 5.; float sd = -Sd(q + L * z * u); op = min(op, smoothstep(-.10, .10 + .16 * u, sd + .03)); } gSh = op;
          gAO = mix(1., .34 + .66 * smoothstep(0., .55, s), smoothstep(0., .8, z)) * mix(1., .70, z / uDep);
        } else { float b = .075, e = .02; if (d0 < b) { vec2 g = vec2(Sd(p + vec2(e, 0.)) - d0, Sd(p + vec2(0., e)) - d0) / e; float u = 1. - d0 / b; gN = normalize(vec3(-g * u * 1.1, 1.)); } gAO = mix(.80, 1., smoothstep(0., .25, d0)); }
      }
      { float fw = fwidth(vL.y);                                       // tool marks: arcs of the face mill on top, rings that follow the wall inside
        if (gIn < .5) { ${cutface ? `float hv = (vL.x + vL.y) * 5.5; float ln = smoothstep(.16, .10, abs(fract(hv) - .5)) * smoothstep(.12, .03, fw); diffuseColor.rgb *= 1. - .34 * ln; diffuseColor.rgb *= .92 + .16 * texture2D(tG, vL.xy * .11).g;` : `float a = (vL.y - sqrt(max(30. - vL.x * vL.x, 0.))) * 3.1, k = smoothstep(.22, .05, fw * 3.1); float w = sin(a * 6.2832); gN = normalize(gN + vec3(vL.x * .16, -1., 0.) * w * .014 * k); vec4 n = texture2D(tG, vec2(a * .05, vL.x * .02)); diffuseColor.rgb *= .94 + .10 * n.r + .05 * w * k;`} }
        else { float w = sin(gS * 62.) * smoothstep(.10, .03, fw) * (1. - uWet * .5); gN = normalize(gN + vec3(w * .06, w * .05, 0.)); diffuseColor.rgb *= .90 + .06 * w; } }`);
    rep('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n roughnessFactor = ${cutface ? 'gIn < .5 ? .55 : .5' : 'gIn < .5 ? .315 + .035 * texture2D(tG, mat2(.8, .6, -.6, .8) * vL.xy * .093).g + .035 * texture2D(tG, mat2(.47, -.88, .88, .47) * vL.xy * .041).g : .40'};`);
    rep('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(vTx * gN.x + vTy * gN.y + vTz * gN.z);');
    rep('#include <lights_fragment_end>', `#include <lights_fragment_end>\n reflectedLight.directDiffuse *= gSh; reflectedLight.directSpecular *= gSh; reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= mix(gAO, gAO * gAO, uWet); if (gIn > .5) reflectedLight.indirectSpecular += (1. - uWet) * vec3(.075, .083, .092) * gAO * (.6 + .4 * gN.y - .3 * gN.x);`);
    rep('#include <opaque_fragment>', `
      if (gIn > .5 && uWet > .002) {
        vec3 deep = vec3(${WATERCOL.deep}), lite = vec3(${WATERCOL.lite}), foam = vec3(${WATERCOL.foam}), red = vec3(${WATERCOL.red}); vec3 c = outgoingLight; float L = gLen;
        vec4 f0 = flw(gQ), bot = f0; float swirl = (bot.a - .5) * 2.;
        c *= exp(-vec3(2.6, 1.05, .42) * L * .95) * (1. + 1.6 * uFlow * (abs(swirl) * .5 + swirl * .35));                      // the steel seen through the water, with light that plays on it
        float fog = 1. - exp(-L * 1.25); float sp = bot.b * uFlow; vec3 body = mix(deep, lite, .16 + .50 * smoothstep(.10, .62, sp)); c = mix(c, body * uLit, fog * .80);
        // dye and torn water in three layers, back to front, so it has depth when the camera moves
        for (int i = 2; i >= 0; i--) { float zl = (.12 + .30 * float(i)) * uDep; float tl = zl / max(-gR.z, .05); if (tl > L) continue; vec2 q = vL.xy + gR.xy * tl; vec4 a = flw(q); float s = max(-Sd(q), 0.), v = (a.a - .5) * 2.; float dim = mix(1., .52, float(i) / 2.) * mix(.62, 1., smoothstep(0., .30, s));
          float w = smoothstep(.22, .85, a.r) * uDye, rr = redOf(a.g, q) * uDye; vec3 wc = foam * (.80 + .55 * v) * dim * uLit; vec3 rc = red * (.62 + .75 * smoothstep(-.6, .9, v) + .75 * a.r) * mix(.82, 1.35, smoothstep(.3, 1., a.g)) * dim * uLit * 1.05;
          c = mix(c, rc, rr * .72); c = mix(c, wc, w * mix(.62, .34, rr));
          c += lite * uFlow * .55 * max(v, 0.) * dim * (1. - rr) * uLit; }
        c += mix(lite * .55, red * .5, redOf(f0.g, gQ)) * smoothstep(.10, .0, -gTop) * uLit;                                        // light creeping in along the rim
        outgoingLight = mix(outgoingLight, c, uWet); }
      outgoingLight += vec3(2.4, .42, .05) * uHot * smoothstep(.16, 0., abs(gTop)) * hotE;
      if (!(dot(outgoingLight, vec3(1.)) < 9e2)) outgoingLight = vec3(1.);
      #include <opaque_fragment>
      { vec3 v = vVP + vTx * (gHit.x - vL.x) + vTy * (gHit.y - vL.y) + vTz * gHit.z; vec4 cp = projectionMatrix * vec4(v, 1.); gl_FragDepth = clamp(cp.z / cp.w * .5 + .5, 0., 1.); }`);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'face-' + mode + (cutface ? 'c' : ''); m.userData.U = Un; return m;
}

/** the front face as a mesh; .sync() must run after the group is placed and the camera is set (it does so by itself before each draw) */
export function buildFace(mode, w, h, y0, opt) {
  const mat = faceMaterial(mode, opt), mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, y0 + h / 2, 0), mat), inv = new THREE.Matrix4(), n = new THREE.Matrix3(); mesh.receiveShadow = true; mesh.userData.U = mat.userData.U;
  mesh.onBeforeRender = (r, s, cam) => { inv.copy(mesh.matrixWorld).invert(); mat.userData.U.uCamL.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv); if (mesh.userData.sun) mat.userData.U.uLitL.value.copy(mesh.userData.sun).applyMatrix3(n.setFromMatrix4(inv)).normalize(); };
  return mesh;
}

// ---------------------------------------------------------------------------------------------------- tracer particles
/** the recorded particles of a sequence as thin bright streaks and bubbles inside the channel (a child of the valve's group) */
export function buildTracers(cap = 4400) {
  const quad = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.attributes.position = quad.attributes.position;
  const a = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4); a.setUsage(THREE.DynamicDrawUsage); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aA', a); g.setAttribute('aB', b); g.instanceCount = 0;
  const Un = { uK: { value: 1 }, uLit: { value: 1 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: Un,
    vertexShader: `attribute vec4 aA, aB; varying vec2 vQ; varying float vL, vA, vB; uniform float uK; void main(){ vec4 mv = modelViewMatrix * vec4(aA.xyz, 1.); vec2 d = (modelViewMatrix * vec4(aB.xy, 0., 0.)).xy * .5; float sc = length(modelViewMatrix[0].xyz); float l = length(d); vec2 u = l > 1e-7 ? d / l : vec2(0., 1.); float r0 = aA.w * sc, r = max(r0, -mv.z * .00052); vB = aB.w; vA = aB.z * uK * min(1., r0 / r + .25); float L = min(l, r * 26.); vL = L / r; vA /= 1. + .10 * vL; vQ = position.xy; mv.xy += u * position.x * (r + L) + vec2(-u.y, u.x) * position.y * r; gl_Position = vA < .004 || mv.z > -.06 ? vec4(0., 0., -2., 1.) : projectionMatrix * mv; }`,
    fragmentShader: `varying vec2 vQ; varying float vL, vA, vB; uniform float uLit; void main(){ vec2 q = vec2(sign(vQ.x) * max(abs(vQ.x) * (1. + vL) - vL, 0.), vQ.y); float r = length(q); if (r > 1.) discard; float a; vec3 c; if (vB > .5) { float rim = smoothstep(.5, .95, r); c = mix(vec3(.35, .60, .90), vec3(.95, .99, 1.06), rim) + vec3(2.) * smoothstep(.36, .08, length(q - vec2(-.3, .4))); a = smoothstep(1., .85, r) * mix(.30, .95, rim); } else { a = (1. - r) * (1. - r) * 1.5 * (1. - .75 * abs(vQ.x)); c = vec3(.86, .94, 1.04); } a = min(a * vA, 1.); if (a < .004) discard; gl_FragColor = vec4(c * uLit, a); }` })); m.frustumCulled = false; m.renderOrder = 4;
  const h = (i, k) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
  return { mesh: m, U: Un, /** seq: a FlowSeq that has been sought; off: where the sequence's y = 0 lies in the block; clip(x, y) -> false hides one */
    draw(seq, { off = 0, streak = 1.5, bright = 1, y0 = -99, y1 = 99, dep = 1.05, size = 1, keep = 1 } = {}) { const M = seq.meta, n = M.np, f = Math.floor(seq.f), u = seq.f - f, P = seq.p, A = a.array, B = b.array, H = (M.y[1] - M.y[0]) / 65535; let c = 0; const i0 = f * n * 3, i1 = Math.min(f + 1, M.frames - 1) * n * 3;
      for (let i = 0; i < n && c < cap; i++) { const p = i0 + i * 3, q = i1 + i * 3; if (P[p + 2] !== P[q + 2] || h(i, 7) > keep) continue; const X0 = P[p] / 65535 * 8.6 - 4.3, Y0 = P[p + 1] * H + M.y[0] + off, dx = P[q] / 65535 * 8.6 - 4.3 - X0, dy = P[q + 1] * H + M.y[0] + off - Y0; const Y = Y0 + dy * u; if (Y < y0 || Y > y1 || dx * dx + dy * dy > 4) continue;
        const big = h(i, 1) < .10, k = c * 4; A[k] = X0 + dx * u; A[k + 1] = Y; A[k + 2] = -(.06 + .60 * h(i, 2)) * dep; A[k + 3] = (big ? .035 + .035 * h(i, 3) : .014 + .010 * h(i, 3)) * size; B[k] = dx * streak * (big ? .4 : 1.6); B[k + 1] = dy * streak * (big ? .4 : 1.6); B[k + 2] = bright * (.45 + .55 * h(i, 4)); B[k + 3] = big ? 1 : 0; c++; }
      g.instanceCount = c; for (const t of [a, b]) { t.clearUpdateRanges(); t.addUpdateRange(0, Math.max(4, c * 4)); t.needsUpdate = true; } m.visible = c > 0; } };
}

// ---------------------------------------------------------------------------------------------------- block, rails, glass, fittings
export const HW = 4.75, Y0 = -6, Y1 = 51, YM = 22.5;
const merge = (L) => mergeGeometries(L.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
export function hexGeo(r, h, ch = .08) { const pts = [[0, 0], [r * .93, 0], [r, ch * h], [r, h * (1 - ch)], [r * .93, h], [0, h]].map(([x, y]) => new THREE.Vector2(x, y)); const g = new THREE.LatheGeometry(pts, 6).toNonIndexed(); g.computeVertexNormals(); return g; }
export function lathe(pts, n = 64) { const g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n); return g; }
/** a turned part with crisp edges: every step of the profile gets its own normals */
export function turned(pts, n = 64) { const L = []; for (let i = 0; i + 1 < pts.length; i++) L.push(lathe([pts[i], pts[i + 1]], n)); return merge(L); }
export function capScrew() { return merge([turned([[0, 0], [.27, 0], [.27, .30], [.24, .33], [.15, .33]], 24), (() => { const g = new THREE.CylinderGeometry(.15, .15, .16, 6, 1, true).toNonIndexed(); g.scale(-1, 1, 1); g.translate(0, .25, 0); g.computeVertexNormals(); return g; })(), new THREE.CircleGeometry(.15, 6).rotateX(-Math.PI / 2).translate(0, .17, 0), lathe([[.27, 0], [.42, 0], [.42, .05], [.27, .05]], 24)]); }

export function buildValve({ plan, G, mats, mode = 'valve', y0 = Y0, y1 = Y1 }) {
  const g = new THREE.Group(); g.scale.setScalar(U); const H = y1 - y0, face = buildFace(mode, HW * 2 - .16, H - .16, y0 + .08, { plan, G }); g.add(face);
  // the block behind the face: a back plate and a rim round the front, hollow where the channel is (the face draws that part itself)
  const os = new THREE.Shape(), cr = .10, hw = HW, ym = (y0 + y1) / 2, hh = H / 2; os.moveTo(-hw + cr, -hh); os.lineTo(hw - cr, -hh); os.lineTo(hw, -hh + cr); os.lineTo(hw, hh - cr); os.lineTo(hw - cr, hh); os.lineTo(-hw + cr, hh); os.lineTo(-hw, hh - cr); os.lineTo(-hw, -hh + cr); os.closePath();
  const ih = new THREE.Path(); ih.moveTo(-hw + .1, -hh + .1); ih.lineTo(-hw + .1, hh - .1); ih.lineTo(hw - .1, hh - .1); ih.lineTo(hw - .1, -hh + .1); ih.closePath(); os.holes.push(ih);
  const rim = new THREE.ExtrudeGeometry(os, { depth: 1.45, bevelEnabled: false }).translate(0, ym, -1.451), back = new RoundedBoxGeometry(HW * 2, H, 1.7, 3, .10).translate(0, ym, -2.15);
  const body = new THREE.Mesh(merge([rim, back]), mats.steel); body.castShadow = body.receiveShadow = true; g.add(body);
  // the clamping rails, each a bar with a chamfer and a row of cap screws
  const rail = (sx) => { const shape = new THREE.Shape(); const a = [[-.52, 0], [.52, 0], [.52, .62], [.42, .72], [-.40, .72], [-.52, .60]]; a.forEach(([x, z], i) => (i ? shape.lineTo(x * sx, z) : shape.moveTo(x * sx, z))); shape.closePath(); const e = new THREE.ExtrudeGeometry(shape, { depth: H - .3, bevelEnabled: false }); e.applyMatrix4(new THREE.Matrix4().makeBasis(V3(1, 0, 0), V3(0, 0, 1), V3(0, 1, 0))); { const p = e.index ? e.toNonIndexed() : e; const q = p.attributes.position.array; for (let i = 0; i < q.length; i += 9) for (let k = 0; k < 3; k++) { const t = q[i + 3 + k]; q[i + 3 + k] = q[i + 6 + k]; q[i + 6 + k] = t; } p.computeVertexNormals(); p.translate(sx * (HW - .56), y0 + .15, 0); return p; } };
  const rails = new THREE.Mesh(merge([rail(1), rail(-1)]), mats.dark); rails.castShadow = rails.receiveShadow = true; g.add(rails);
  const nB = Math.max(3, Math.round(H / 4.5)), scr = new THREE.InstancedMesh(capScrew().rotateX(Math.PI / 2), mats.bolt, nB * 2), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(); for (let i = 0; i < nB * 2; i++) { const s = i % 2 ? 1 : -1, y = y0 + 1.6 + (H - 3.2) * Math.floor(i / 2) / (nB - 1); q.setFromAxisAngle(V3(0, 0, 1), i * 1.7); M4.compose(V3(s * (HW - .56), y, .72), q, V3(1, 1, 1)); scr.setMatrixAt(i, M4); } scr.castShadow = true; g.add(scr);
  // the glass: only its reflections are drawn, added over what lies behind it, and a bright polished edge
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(HW * 2 - 2.2, H - .5).translate(0, (y0 + y1) / 2, .42), mats.glass); glass.renderOrder = 8; g.add(glass);
  const tr = buildTracers(); g.add(tr.mesh);
  const set = (o = {}) => { const S = face.userData.U; if (o.flow) { S.tF0.value = o.flow.tex[0]; S.tF1.value = o.flow.tex[1]; S.uMix.value = o.flow.mix; const m = o.flow.meta, off = o.off || 0; S.uF.value.set(m.x[0], m.y[0] + off, m.x[1] - m.x[0], m.y[1] - m.y[0]); tr.draw(o.flow, { off, streak: o.streak ?? 1.5, bright: o.bright ?? 1, y0: o.ya ?? -99, y1: o.yb ?? 99, size: o.size ?? 1, keep: o.keep ?? 1 }); } else tr.mesh.visible = false;
    S.uWet.value = o.wet ?? 1; S.uDye.value = o.dye ?? 1; S.uFlow.value = o.flowK ?? 1; S.uFin.value = o.fin ?? 1; S.uOff.value = o.off ?? 0; S.uHot.value = o.hot ?? 0; if (o.cut) S.uCut.value.set(o.cut[0], o.cut[1], 1); else S.uCut.value.z = 0; S.uLit.value = o.lit ?? 1; tr.U.uLit.value = o.lit ?? 1; if (tr.mesh.visible) tr.mesh.visible = S.uWet.value > .5;
    if (o.prog) { S.uAll.value = 0; S.uProg.value.set(o.prog); } else S.uAll.value = 1; glass.visible = o.glass ?? true; rails.visible = scr.visible = o.rails ?? true; };
  return { group: g, face, glass, rails, screws: scr, body, tracers: tr, set };
}

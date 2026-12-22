// scenes/3d/lib/props.js -- everything the builders used (metres):
//   buildWells     seven half-cut shafts (dug, lined with timber, packed with rubble) and all 42 finished stone legs
//   buildScaffold  the legend's brick scaffold: tiers of arched bays round the tomb and the dome
//   buildElephant  a sculpted elephant (one distance-field mesh, walked in the vertex shader) with a red saddle cloth
//   buildCart      a timber wagon with a block of white marble
//   buildClampSet  close-up: marble slabs on a brick wall and the iron clamp that ties them
//   buildBlockSet  close-up: a stone block sinking into wet sand
//   buildFlyers    bricks and marble slabs on their way to the walls
//   buildGhost     the tomb as points of light
import * as THREE from 'three';
import { NOISE, mulberry, patch, tint, DEG } from './common.js';
import { ellipsoid, roundCone, smin, meshSDF } from './sdf.js';
import { mergeGeos } from './human.js';
import { slab, YP, HALF, MINX } from './taj.js';
import { WU, WELL_R, WELL_Z0, WELL_BOT, wellX } from './world.js';

const box = (w, h, d, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
const cyl = (r0, r1, h, s = 12) => new THREE.CylinderGeometry(r0, r1, h, s);
const shadow = (m) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m; };

/** Rough stones in mortar: colour from 2D cells (p in metres). */
export const RUBBLE = `
  vec3 rubble(vec2 p, float s){
    vec2 q = p / s, c = floor(q), f = fract(q); float d1 = 9., d2 = 9.; vec2 id = c;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 o = vec2(float(i), float(j)); vec2 h = vec2(h21(c + o + 3.1), h21(c + o + 11.7)); vec2 r = o + 0.15 + 0.7 * h - f; r.y *= 1.25; float d = max(abs(r.x) + 0.4 * abs(r.y), abs(r.y) + 0.35 * abs(r.x)); if (d < d1) { d2 = d1; d1 = d; id = c + o; } else if (d < d2) d2 = d; }
    float w = fwidth(q.x) + 0.02, e = smoothstep(0.05, 0.12 + w, d2 - d1), h = h21(id + 1.7);
    vec3 st = mix(vec3(0.44, 0.38, 0.31), vec3(0.62, 0.56, 0.47), h); st = mix(st, vec3(0.45, 0.22, 0.14), step(0.78, h21(id + 5.)) * 0.75);
    st *= (0.82 + 0.3 * vnoise(p * 9.)) * (0.8 + 0.25 * smoothstep(0., 0.4, d2 - d1));
    return mix(vec3(0.30, 0.265, 0.215), st, e); }`;
const WOOD = `
  vec3 wood(vec2 p, float w){ float b = floor(p.x / w), f = fract(p.x / w), h = h21(vec2(b, 3.)); float g = vnoise(vec2(p.x * 26. + h * 90., p.y * 1.4 + h * 50.)) * 0.6 + vnoise(vec2(p.x * 70., p.y * 3.)) * 0.4;
    vec3 c = mix(vec3(0.19, 0.105, 0.052), vec3(0.38, 0.235, 0.125), g * 0.75 + h * 0.3); return c * (0.45 + 0.55 * smoothstep(0.0, 0.07, min(f, 1. - f))); }`;

// ---------------------------------------------------------------- wells
export function buildWells() {
  const G = new THREE.Group(); G.name = 'wells';
  const U = { uLine: { value: new Float32Array(7).fill(0) }, uFill: { value: new Float32Array(7).fill(-99) }, uLeg: { value: 1e6 }, uGlow: { value: 0 }, uDig: WU.uDig, uT: WU.uT };
  const IDX = 'attribute float aI; varying float vI; varying vec3 vWP, vNw; varying float vA;';
  const std = (o, frag) => patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, ...o }), { uniforms: U, vHead: IDX,
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vI = aI; vWP = (modelMatrix * vec4(position, 1.)).xyz; vNw = normal; vA = 0.;' },
    fHead: `${RUBBLE}\n${WOOD}\n uniform float uLine[7], uFill[7], uDig[7], uT; varying float vI; varying vec3 vWP, vNw; varying float vA;
      float pick(float a[7]){ int k = int(vI + 0.5); for (int i = 0; i < 7; i++) if (i == k) return a[i]; return 0.; }`, frag });
  const idx = (g, i) => { g.setAttribute('aI', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill(i), 1)); return g; };
  // the inside of each shaft: timber lining down to uLine, below it the bare wet sand
  const mIn = std({ side: THREE.BackSide, roughness: 0.85 }, { '#include <color_fragment>': `#include <color_fragment>
      if (vWP.y < pick(uDig) || vWP.z > ${(WELL_Z0 + 0.01).toFixed(2)}) discard;
      float cx = (vI - 3.) * 14.; float a = atan(vWP.z - ${WELL_Z0.toFixed(1)}, vWP.x - cx) * ${WELL_R.toFixed(2)};
      vec3 sand = mix(vec3(0.60, 0.46, 0.29), vec3(0.22, 0.165, 0.11), smoothstep(-7., -10.5, vWP.y)) * (0.75 + 0.4 * vnoise(vec2(a * 2., vWP.y * 4.)));
      vec3 wd = wood(vec2(a, vWP.y), 0.42) * mix(1., 0.62, smoothstep(-8., -11., vWP.y)); float ry = mod(-vWP.y, 3.2); wd = mix(wd, wood(vec2(vWP.y, a), 0.5) * 1.15, step(ry, 0.45)); wd *= 1. - 0.5 * smoothstep(0.7, 0.45, ry) * step(0.45, ry);
      float ln = pick(uLine) + 0.4 * (h21(vec2(floor(a / 0.42), 1.)) - 0.5); vec3 c = mix(sand, wd, step(ln, vWP.y));
      float dep = clamp((-1. - vWP.y) / 32., 0., 1.); diffuseColor.rgb = c * mix(1.15, 0.6, dep);` });
  // the packed filling, cut in half: stones, mortar, iron bars
  const mFill = std({}, { '#include <color_fragment>': `#include <color_fragment>
      if (vWP.y > pick(uFill) + 0.35 * (vnoise(vec2(vWP.x * 2., vI)) - 0.5) || vWP.y < pick(uDig)) discard;
      vec3 c = rubble(vWP.xy + vI * 7., 0.62); float cx = (vI - 3.) * 14.; vec2 b = vec2(mod(vWP.x - cx + 40., 1.5) - 0.75, mod(vWP.y + 1.2 * floor((vWP.x - cx + 40.) / 1.5), 3.6) - 1.8);
      float ir = step(max(abs(b.x) - 0.07, abs(b.y) - 1.0), 0.); c = mix(c, vec3(0.115, 0.095, 0.085) * (0.8 + 0.5 * vnoise(vWP.xy * 14.)), ir);
      float edge = smoothstep(${(WELL_R - 0.34).toFixed(2)}, ${(WELL_R - 0.28).toFixed(2)}, abs(vWP.x - cx)); c = mix(c, wood(vWP.xy, 0.5) * 1.1, edge);
      float fresh = smoothstep(1.6, 0., pick(uFill) - vWP.y); c = mix(c, c * vec3(0.62, 0.58, 0.54), fresh * 0.6);
      diffuseColor.rgb = c * mix(1.05, 0.8, clamp((-1. - vWP.y) / 32., 0., 1.));` });
  const half = new THREE.Group(); half.name = 'half'; const tops = [];
  const inG = [], fG = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.CylinderGeometry(WELL_R, WELL_R, 34, 40, 1, true, Math.PI / 2, Math.PI); g.translate(wellX(i), -17.5, WELL_Z0); inG.push(idx(g, i));
    const f = new THREE.PlaneGeometry(2 * WELL_R, 34); f.translate(wellX(i), -17.5, WELL_Z0 - 0.02); fG.push(idx(f, i));
    const d = new THREE.CircleGeometry(WELL_R, 28, 0, Math.PI); d.rotateX(-Math.PI / 2); const t = new THREE.Mesh(idx(d, i), null); tops.push(t); half.add(t);
  }
  const merge = (list) => { let n = 0; const ar = list.map((g) => g.toNonIndexed()); for (const g of ar) n += g.attributes.position.count; const o = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['aI', 1]]) { const a = new Float32Array(n * s); let c = 0; for (const g of ar) { a.set(g.attributes[k].array, c); c += g.attributes[k].array.length; } o.setAttribute(k, new THREE.BufferAttribute(a, s)); } return o; };
  const inM = new THREE.Mesh(merge(inG), mIn), fM = new THREE.Mesh(merge(fG), mFill); inM.receiveShadow = true; for (const m of [inM, fM]) { m.frustumCulled = false; half.add(m); }
  const mTop = std({}, { '#include <color_fragment>': '#include <color_fragment>\n vec3 c = rubble(vWP.xz * 1.0 + vI * 3., 0.6); diffuseColor.rgb = c * vec3(0.7, 0.66, 0.6);' });
  tops.forEach((t) => { t.material = mTop; t.frustumCulled = false; });
  G.add(half);
  // the 42 legs, whole
  const legG = new THREE.CylinderGeometry(WELL_R - 0.12, WELL_R - 0.05, 30, 36, 1); legG.translate(0, -16.2, 0);
  const mLeg = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), { uniforms: U,
    vHead: 'varying vec3 vWP, vO; varying float vS;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vO = position; vWP = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vS = instanceMatrix[3].x + instanceMatrix[3].z * 1.7;' },
    fHead: `${RUBBLE}\n${WOOD}\n uniform float uLeg, uGlow; varying vec3 vWP, vO; varying float vS; float hoop = 0.;`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
        if (vWP.z > uLeg) discard; float a = atan(vO.z, vO.x) * 2.6; vec2 p = vec2(a, vO.y) + vS;
        vec3 c = rubble(p, 0.78) * 1.12; float ry = mod(-vO.y + 0.6, 6.0); hoop = step(ry, 0.55); c = mix(c, wood(vec2(vO.y, a), 0.6) * 1.05, hoop); c *= 1. - 0.45 * smoothstep(1.0, 0.55, ry) * (1. - hoop);
        diffuseColor.rgb = c;`,
      '#include <emissivemap_fragment>': '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.78, 0.5) * uGlow;' } });
  const legs = shadow(new THREE.InstancedMesh(legG, mLeg, 42)); const M = new THREE.Matrix4(); let n = 0;
  for (let j = 0; j < 6; j++) for (let i = 0; i < 7; i++) { M.makeTranslation(wellX(i), 0, 35 - j * 14); legs.setMatrixAt(n++, M); }
  legs.name = 'legs'; G.add(legs);
  // a wooden windlass over each shaft: two trestles, a drum, a rope and a basket
  const wood = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.85 }), { vHead: 'varying vec3 vO;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvO = position;' }, fHead: 'varying vec3 vO;', frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.7 + 0.5 * vnoise3(vO * vec3(3., 3., 24.)) * vnoise3(vO * vec3(9., 2., 9.)) * 2.;' } });
  const pole = (a, b, r, c = '#6B4526') => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = cyl(r, r * 1.1, d.length(), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())); g.translate(...A.add(B).multiplyScalar(0.5).toArray()); return tint(g, c); };
  const wl = [];
  for (const s of [-1, 1]) { wl.push(pole([s * 3.25, 0, -0.9], [s * 3.1, 2.3, 0], 0.09), pole([s * 3.25, 0, 0.6], [s * 3.1, 2.3, 0], 0.09)); }
  wl.push(pole([-3.5, 2.25, 0], [3.5, 2.25, 0], 0.1), pole([-0.7, 2.25, 0], [0.7, 2.25, 0], 0.2, '#8A6238'), pole([3.5, 2.25, 0], [3.5, 1.75, 0.3], 0.04));
  const wGeo = mergeGeos(wl), winches = [], ropes = [], bask = [];
  const bkG = mergeGeos([tint(new THREE.LatheGeometry([[0, 0], [0.42, 0.02], [0.55, 0.5], [0.5, 0.5], [0.38, 0.06], [0, 0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 16), '#9A7440'), tint(new THREE.SphereGeometry(0.42, 12, 6, 0, 6.3, 0, 1.4).translate(0, 0.28, 0), '#5E4A33')]);
  const rpG = cyl(0.035, 0.035, 1, 6); rpG.translate(0, -0.5, 0); tint(rpG, '#B79B6A');
  for (let i = 0; i < 7; i++) { const w = shadow(new THREE.Mesh(wGeo, wood)); w.position.set(wellX(i), -1.05, WELL_Z0 - 0.55); const r = shadow(new THREE.Mesh(rpG, wood)), b = shadow(new THREE.Mesh(bkG, wood)); r.position.set(wellX(i), 1.2, WELL_Z0 - 0.75); winches.push(w); ropes.push(r); bask.push(b); G.add(w, r, b); }
  // stones falling into the shafts
  const st = (() => { const g = new THREE.IcosahedronGeometry(0.36, 3), p = g.attributes.position, q = mulberry(41), cut = Array.from({ length: 13 }, () => { const n = new THREE.Vector3(q() - 0.5, q() - 0.5, q() - 0.5).normalize(); return [n, 0.21 + 0.09 * q()]; }), v = new THREE.Vector3();   // quarry rubble: a lump split along a dozen planes, its faces a little rough
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [n, d] of cut) { const o = v.dot(n) - d; if (o > 0) v.addScaledVector(n, -o * 0.94); } const k = 1 + 0.035 * Math.sin(v.x * 31 + v.y * 17) * Math.sin(v.y * 29 + v.z * 23); p.setXYZ(i, v.x * k * 1.15, v.y * k * 0.88, v.z * k); } g.computeVertexNormals(); return g; })(), stM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, flatShading: true }), NS = 7 * 14, stones = shadow(new THREE.InstancedMesh(st, stM, NS)); G.add(stones);
  const rr = mulberry(41), SD = Array.from({ length: NS }, () => [rr(), rr(), rr(), rr()]); SD.forEach((q, i) => stones.setColorAt(i, new THREE.Color().setHSL(0.07, 0.16 + 0.2 * (q[3] > 0.8), 0.32 + q[0] * 0.25)));
  const E = new THREE.Euler(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3();
  /** s: { t, half (show the cut shafts), dig[7], line[7], fill[7], legs (bool), leg (clip z), pour (0..1), winch, glow } */
  function set(s) {
    half.visible = !!s.half; legs.visible = !!s.legs; U.uLeg.value = s.leg ?? 1e6; U.uGlow.value = s.glow ?? 0;
    WU.uShafts.value = s.half ? 1 : 0;
    for (let i = 0; i < 7; i++) {
      if (s.half) { WU.uDig.value[i] = s.dig[i]; U.uLine.value[i] = s.line[i]; U.uFill.value[i] = s.fill[i]; tops[i].position.set(wellX(i), s.fill[i] - 0.05, WELL_Z0); tops[i].visible = s.fill[i] > s.dig[i] + 0.1; }
      const on = !!s.winch; winches[i].visible = ropes[i].visible = bask[i].visible = on;
      if (on) { const lo = Math.max(s.dig[i], s.fill[i]) + 0.6, u = 0.5 - 0.5 * Math.cos(s.t * 1.9 + i * 1.7), y = -0.4 + (lo + 0.4) * u; bask[i].position.set(wellX(i) + 0.05 * Math.sin(s.t * 3 + i), y, WELL_Z0 - 0.75); ropes[i].scale.set(1, Math.max(1.2 - y - 0.4, 0.1), 1); }
    }
    stones.visible = (s.pour ?? 0) > 0.01;
    if (stones.visible) { const M2 = new THREE.Matrix4();
      for (let k = 0; k < NS; k++) { const i = k % 7, q = SD[k], u = (s.t * 0.95 + q[0] * 3) % 1, y0 = 1.0, y1 = s.fill[i] + 0.3, y = y0 - (y0 - y1) * u * u; E.set(q[1] * 6 + s.t * 5, q[2] * 6 + s.t * 4, 0); Q.setFromEuler(E); const sc = (0.6 + q[3]) * s.pour; P.set(wellX(i) + (q[1] - 0.5) * 3.4, y, WELL_Z0 - 0.5 - q[2] * 1.5); M2.compose(P, Q, S.set(sc, sc, sc)); stones.setMatrixAt(k, M2); } stones.instanceMatrix.needsUpdate = true; }
  }
  return { group: G, set, U };
}

// ---------------------------------------------------------------- the brick scaffold
export function buildScaffold() {
  const U = { uTop: { value: 0 }, uT: WU.uT, uCutS: { value: 1e6 } };
  const W = 4.6, H = 5.1, bay = mergeGeos([tint(slab(-W / 2, W / 2, 0, H - 0.35, 2.3, [{ cx: 0, y0: 0.001, w: 1.45, ys: 2.3, rise: 1.75 }]), '#ffffff'), tint(box(W, 0.35, 3.3, 0, H - 0.18, -1.0), '#6a4a2a')]);
  const mat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }), { uniforms: U,
    vHead: 'varying vec3 vWP, vO, vNl;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vO = position; vNl = normal; vWP = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;' },
    fHead: `uniform float uTop; varying vec3 vWP, vO, vNl;`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float top = uTop + (h21(floor(vWP.xz / 2.3)) - 0.5) * 5. + (h21(floor(vec2(vWP.x + vWP.z, vWP.y) / vec2(0.9, 0.36))) - 0.5) * 2.2; if (vWP.y > top) discard;
      if (diffuseColor.r > 0.6) { vec2 p = abs(vNl.z) > 0.5 ? vO.xy : abs(vNl.y) > 0.5 ? vO.xz : vO.zy; vec2 q = p / vec2(0.62, 0.24); q.x += 0.5 * mod(floor(q.y), 2.); vec2 f = fract(q), w = fwidth(q) * 0.9; vec2 e = smoothstep(vec2(0.), vec2(0.06, 0.15) + w, f) * smoothstep(vec2(0.), vec2(0.06, 0.15) + w, 1. - f);
        float h = h21(floor(q) + floor(vWP.xz / 4.6)); vec3 b = mix(vec3(0.36, 0.13, 0.07), vec3(0.58, 0.27, 0.15), h) * (0.8 + 0.35 * vnoise(vWP.xy * 0.7 + vWP.z)); diffuseColor.rgb = mix(b, vec3(0.42, 0.34, 0.26), (1. - e.x * e.y) * 0.6 * clamp(1.4 - w.y * 2., 0., 1.)); }
      else diffuseColor.rgb = vec3(0.22, 0.14, 0.08) * (0.7 + 0.6 * vnoise(vec2(vWP.x * 1.5 + vWP.z * 1.5, vO.y * 20.)));` } });
  const list = [], ring = (half, cham, y0, lv) => {
    const c = half - cham, sides = []; for (let k = 0; k < 4; k++) { const f = k * Math.PI / 2; sides.push([f, half, 2 * c]); sides.push([f + Math.PI / 4, (half + c) / Math.SQRT2, cham * Math.SQRT2]); }
    for (const [f, d, L] of sides) { const n = Math.max(1, Math.round(L / W)); for (let i = 0; i < n; i++) for (let l = 0; l < lv; l++) list.push([f, d, (i - (n - 1) / 2) * (L / n), y0 + l * H, L / n / W]); } };
  ring(35.5, 9.5, YP, 6); ring(24, 7, YP + 6 * H, 2); ring(18.5, 6.5, YP + 8 * H, 1); ring(16.5, 6, YP + 9 * H, 1); ring(12, 4.5, YP + 10 * H, 1); ring(8, 3, YP + 11 * H, 1);
  const mesh = shadow(new THREE.InstancedMesh(bay, mat, list.length)); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  list.forEach(([f, d, u, y, sx], i) => { Q.setFromAxisAngle(up, f); M.compose(new THREE.Vector3(Math.sin(f) * d + Math.cos(f) * u, y, Math.cos(f) * d - Math.sin(f) * u), Q, new THREE.Vector3(sx, 1, 1)); mesh.setMatrixAt(i, M); });
  mesh.name = 'scaffold';
  const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  dm.onBeforeCompile = (sh) => { sh.uniforms.uTop = U.uTop; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vY = (modelMatrix * instanceMatrix * vec4(position, 1.)).y;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTop; varying float vY;').replace('#include <logdepthbuf_fragment>', '#include <logdepthbuf_fragment>\n if (vY > uTop) discard;'); };
  mesh.customDepthMaterial = dm;
  return { mesh, U, top: YP + 12 * H + 3 };
}

// ---------------------------------------------------------------- the elephant
const rotEll = (c, r, ax, ay, az) => { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(ax, ay, az)).invert().elements, f = ellipsoid([0, 0, 0], r); return (x, y, z) => { x -= c[0]; y -= c[1]; z -= c[2]; return f(m[0] * x + m[4] * y + m[8] * z, m[1] * x + m[5] * y + m[9] * z, m[2] * x + m[6] * y + m[10] * z); }; };
export function buildElephant() {
  const body = [ellipsoid([0, 1.98, 0], [1.35, 0.90, 0.78]), ellipsoid([-0.82, 1.92, 0], [0.80, 0.84, 0.70]), ellipsoid([0.78, 1.95, 0], [0.78, 0.86, 0.68])];
  const head = [ellipsoid([1.78, 2.42, 0], [0.56, 0.58, 0.46]), ellipsoid([1.72, 2.83, 0.17], [0.32, 0.28, 0.25]), ellipsoid([1.72, 2.83, -0.17], [0.32, 0.28, 0.25]), roundCone([1.2, 2.3, 0], [1.75, 2.4, 0], 0.62, 0.45), ellipsoid([1.98, 2.05, 0], [0.36, 0.26, 0.24])];
  const tk = [[2.12, 2.32], [2.40, 1.95], [2.52, 1.50], [2.53, 1.05], [2.47, 0.66], [2.52, 0.36], [2.68, 0.24]], tr = [0.29, 0.235, 0.19, 0.155, 0.125, 0.105, 0.085], trunk = tk.slice(1).map((q, i) => roundCone([...tk[i], 0], [...q, 0], tr[i], tr[i + 1]));
  const legs = []; for (const s of [-1, 1]) { legs.push(smin2(roundCone([0.86, 1.55, s * 0.40], [0.90, 0.80, s * 0.42], 0.36, 0.25), roundCone([0.90, 0.80, s * 0.42], [0.88, 0.16, s * 0.42], 0.25, 0.265), 0.08)); legs.push(smin2(roundCone([-0.90, 1.55, s * 0.38], [-0.82, 0.80, s * 0.40], 0.42, 0.25), roundCone([-0.82, 0.80, s * 0.40], [-0.96, 0.16, s * 0.40], 0.25, 0.26), 0.08)); }
  function smin2(a, b, k) { return (x, y, z) => smin(a(x, y, z), b(x, y, z), k); }
  const ears = [-1, 1].map((s) => rotEll([1.38, 2.22, s * 0.68], [0.40, 0.52, 0.055], s * -0.16, s * 0.62, 0.12));
  const tail = roundCone([-1.58, 2.2, 0], [-1.75, 1.0, 0], 0.07, 0.035), tuft = ellipsoid([-1.77, 0.86, 0], [0.06, 0.18, 0.05]);
  const socket = [-1, 1].map((s) => ellipsoid([2.05, 2.5, s * 0.40], [0.11, 0.09, 0.08]));
  const fn = (x, y, z) => {
    let d = 9; for (const f of body) d = smin(d, f(x, y, z), 0.35); let h = 9; for (const f of head) h = smin(h, f(x, y, z), 0.14);
    if (x > 1.9) { let t = 9; for (const f of trunk) t = smin(t, f(x, y, z), 0.05); if (t < 0.6) t += 0.007 * Math.sin(y * 70 + x * 14) * (y < 2.0 ? 1 : 0); h = smin(h, t, 0.16); }
    for (const f of socket) h = Math.max(h, -f(x, y, z) - 0.02);
    d = smin(d, h, 0.22); let l = 9; for (const f of legs) l = Math.min(l, f(x, y, z)); l = Math.max(l, 0.0 - y); d = smin(d, l, 0.16);
    for (const f of ears) d = smin(d, f(x, y, z), 0.05); d = smin(d, tail(x, y, z), 0.06); return Math.min(d, tuft(x, y, z)); };
  const geo = meshSDF(fn, [[-2.0, -0.08, -1.25], [2.95, 3.3, 1.25]], 0.05);
  const U = { uHip: { value: new THREE.Vector4() }, uKnee: { value: new THREE.Vector4() }, uTrk: { value: new THREE.Vector2() }, uEar: { value: 0 } };
  const mat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 }), { uniforms: U,
    vHead: `uniform vec4 uHip, uKnee; uniform vec2 uTrk; uniform float uEar; varying vec3 vO; varying vec3 vNo;
      vec2 r2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
      void bend(inout vec3 p, inout vec3 n){
        vec3 o = p; bool fr = o.x > 0.; vec2 ax = fr ? vec2(0.88, 0.42) : vec2(-0.9, 0.40);
        float w = smoothstep(0.56, 0.36, length((vec2(o.x, abs(o.z)) - ax) * vec2(0.85, 1.))) * smoothstep(1.75, 1.15, o.y); if (o.x > 1.7 || o.x < -1.5) w = 0.;
        int k = (fr ? 0 : 2) + (o.z > 0. ? 1 : 0); float h = uHip[k] * w, kn = uKnee[k] * w * smoothstep(0.95, 0.65, o.y);
        vec2 piv = vec2(ax.x, 0.80); p.xy = piv + r2(p.xy - piv, kn); n.xy = r2(n.xy, kn); piv = vec2(ax.x, 1.62); p.xy = piv + r2(p.xy - piv, h); n.xy = r2(n.xy, h);
        float tw = smoothstep(2.05, 2.35, o.x) * smoothstep(2.3, 0.4, o.y); piv = vec2(2.2, 2.2); p.xy = piv + r2(p.xy - piv, uTrk.x * tw); p.z += uTrk.y * tw * tw * 0.5;
        float ew = smoothstep(0.56, 0.82, abs(o.z)) * smoothstep(1.0, 1.2, o.x) * smoothstep(1.95, 1.7, o.x) * smoothstep(1.55, 1.75, o.y); p.x -= uEar * ew * 0.22; p.z += sign(o.z) * uEar * ew * 0.16;
        float cl = step(abs(o.x + 0.05), 0.78) * step(1.42, o.y); p += n * 0.035 * cl; }`,
    vert: { '#include <beginnormal_vertex>': 'vec3 objectNormal = normal; vec3 pB = position; vO = position; vNo = normal; bend(pB, objectNormal);', '#include <begin_vertex>': 'vec3 transformed = pB;' },
    fHead: 'varying vec3 vO, vNo;', frag: { '#include <color_fragment>': `#include <color_fragment>
      float wr = vnoise3(vO * vec3(9., 22., 9.)) * 0.5 + vnoise3(vO * vec3(26., 50., 26.)) * 0.3 + vnoise3(vO * 70.) * 0.2, big = vnoise3(vO * 2.2);
      vec3 c = mix(vec3(0.115, 0.098, 0.088), vec3(0.27, 0.235, 0.21), wr) * (0.8 + 0.35 * big); c = mix(c, vec3(0.42, 0.28, 0.23), smoothstep(0.62, 0.85, vnoise3(vO * 14.)) * smoothstep(1.6, 2.1, vO.x) * 0.5);
      c = mix(c, vec3(0.33, 0.25, 0.17), smoothstep(0.7, 0.05, vO.y) * 0.55); if (vO.y < 0.14 && abs(vO.x) < 1.5) c = mix(c, vec3(0.45, 0.40, 0.33), smoothstep(0.5, 0.6, vnoise(vec2(atan(vO.z, vO.x - 0.88) * 5., 1.))) * 0.6);
      vec2 q = vec2(vO.x + 0.05, vO.y - 1.42); if (abs(q.x) < 0.78 && q.y > 0.) { float b = min(0.78 - abs(q.x), q.y); vec2 fl = vec2(q.x, vO.z * 0.8 + vO.y); float pt = smoothstep(0.10, 0.07, length(fract(fl * 4.) - 0.5) - 0.06 * cos(6. * atan(fract(fl.y * 4.) - 0.5, fract(fl.x * 4.) - 0.5)));
        c = mix(vec3(0.40, 0.035, 0.03), vec3(0.62, 0.40, 0.14), max(pt * 0.8, step(b, 0.13) * step(0.03, b))) * (0.75 + 0.3 * vnoise(q * 40.)); }
      diffuseColor.rgb = c;` } });
  mat.customDepthMaterial = null;
  const G = new THREE.Group(); G.name = 'elephant'; const m = shadow(new THREE.Mesh(geo, mat)); G.add(m);
  const iv = new THREE.MeshStandardMaterial({ color: '#D8CBAE', roughness: 0.35 }), dk = new THREE.MeshStandardMaterial({ color: '#0B0705', roughness: 0.12 });
  for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([[2.10, 2.08, s * 0.2], [2.42, 1.80, s * 0.29], [2.78, 1.68, s * 0.32], [3.05, 1.80, s * 0.28]].map((p) => new THREE.Vector3(...p))), g = new THREE.TubeGeometry(c, 24, 0.062, 10); const p = g.attributes.position, uv = g.attributes.uv, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { const u = uv.getX(i), q = c.getPoint(u); v.fromBufferAttribute(p, i).sub(q).multiplyScalar(1 - 0.85 * u * u).add(q); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); G.add(shadow(new THREE.Mesh(g, iv)));
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.052, 14, 10), dk); e.position.set(2.05, 2.5, s * 0.385); G.add(e); }
  /** ph: the walk's phase (one stride = 2 pi); amt 0..1 */
  function set(ph, amt, t) {
    const L = [[0, 0], [1, Math.PI], [2, -Math.PI / 2], [3, Math.PI / 2]];                  // a four-beat walk: the hind foot follows the front of its side
    for (const [k, o] of L) { const p = ph + o; U.uHip.value.setComponent(k, 0.27 * amt * Math.sin(p)); U.uKnee.value.setComponent(k, (k < 2 ? -1 : -0.8) * 0.62 * amt * Math.max(0, Math.cos(p)) ** 1.4); }
    U.uTrk.value.set(0.10 * Math.sin(t * 1.3) + 0.08, 0.35 * Math.sin(ph * 0.5)); U.uEar.value = 0.5 + 0.5 * Math.sin(t * 2.3) * Math.sin(t * 0.7 + 1);
    m.position.y = 0.02 * Math.sin(ph * 2) * amt; m.rotation.x = 0.022 * Math.sin(ph) * amt;
  }
  return { group: G, set, stride: 2.0 };
}
export function buildCart() {
  const G = new THREE.Group(); G.name = 'cart'; const w = [], W1 = '#7A5230', W2 = '#5C3B20';
  w.push(tint(box(5.4, 0.16, 0.3, 0, 1.0, 0.85), W2), tint(box(5.4, 0.16, 0.3, 0, 1.0, -0.85), W2)); for (let i = 0; i < 9; i++) w.push(tint(box(0.52, 0.1, 2.3, -2.45 + i * 0.61, 1.13, 0), i % 2 ? W1 : '#6C4728'));
  for (const x of [-1.6, 1.6]) { const a = cyl(0.09, 0.09, 2.9, 10); a.rotateX(Math.PI / 2); a.translate(x, 0.68, 0); w.push(tint(a, W2)); }
  for (const s of [-1, 1]) { const b = box(4.6, 0.12, 0.12, 4.7, 1.0, s * 0.72); w.push(tint(b, W1)); }
  const mw = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.85 }), { vHead: 'varying vec3 vO;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvO = position;' }, fHead: 'varying vec3 vO;', frag: { '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.55 + 0.75 * (vnoise3(vO * vec3(2.5, 24., 24.)) * 0.6 + vnoise3(vO * vec3(5., 60., 60.)) * 0.4);' } });
  G.add(shadow(new THREE.Mesh(mergeGeos(w), mw)));
  const wp = []; { const d = cyl(0.68, 0.68, 0.2, 32); d.rotateX(Math.PI / 2); wp.push(tint(d, W1)); const h = cyl(0.16, 0.18, 0.42, 14); h.rotateX(Math.PI / 2); wp.push(tint(h, W2)); const r = new THREE.TorusGeometry(0.67, 0.035, 8, 36); wp.push(tint(r, '#2A2422')); for (const s of [-1, 1]) for (const y of [-0.28, 0.28]) wp.push(tint(box(1.15, 0.1, 0.05, 0, y, s * 0.11), W2)); }
  const wg = mergeGeos(wp), wheels = []; for (const x of [-1.6, 1.6]) for (const s of [-1, 1]) { const q = shadow(new THREE.Mesh(wg, mw)); q.position.set(x, 0.68, s * 1.32); wheels.push(q); G.add(q); }
  const bg = new THREE.BoxGeometry(3.9, 1.45, 1.75, 40, 16, 18), p = bg.attributes.position; { const n = (x, y, z) => Math.sin(x * 9.1 + y * 5.3) * Math.sin(y * 11.7 + z * 7.9) * Math.sin(z * 10.3 + x * 6.1); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.022 * n(x, y, z) + 0.012 * n(x * 3, y * 3, z * 3); const ed = Math.max(0, Math.abs(x) / 1.95 + Math.abs(y) / 0.725 + Math.abs(z) / 0.875 - 2.2) * 0.12; p.setXYZ(i, x * (1 + k - ed), y * (1 + k - ed), z * (1 + k - ed)); } bg.computeVertexNormals(); }
  const mm = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }), { vHead: 'varying vec3 vO;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvO = position;' }, fHead: 'varying vec3 vO;', frag: { '#include <color_fragment>': `#include <color_fragment>
      float n = vnoise3(vO * 1.4) * 0.6 + vnoise3(vO * 3.4) * 0.4, v = smoothstep(0.05, 0., abs(n - 0.5)); float ch = vnoise3(vec3(vO.x * 16. + vO.y * 14., vO.y * 5., vO.z * 14.)); diffuseColor.rgb = mix(vec3(0.76, 0.735, 0.69), vec3(0.86, 0.845, 0.81), n) * (0.86 + 0.2 * ch); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.43, 0.44), v * 0.4);` } });
  const b = shadow(new THREE.Mesh(bg, mm)); b.position.set(-0.1, 1.92, 0); G.add(b);
  const rp = []; for (const x of [-1.2, 1.0]) { const s = new THREE.Shape(); const c = new THREE.CatmullRomCurve3([[0, 1.18, -1.0], [0, 2.66, -0.92], [0, 2.7, 0.92], [0, 1.18, 1.0]].map((q) => new THREE.Vector3(x + q[0], q[1], q[2])), false, 'catmullrom', 0.02); rp.push(tint(new THREE.TubeGeometry(c, 40, 0.035, 7), '#A98D5C')); }
  G.add(shadow(new THREE.Mesh(mergeGeos(rp), mw)));
  return { group: G, set: (x) => wheels.forEach((q) => { q.rotation.z = -x / 0.68; }) };
}

// ---------------------------------------------------------------- close-up: slabs, slots and the iron clamp
export function buildClampSet() {
  const G = new THREE.Group(); G.name = 'clamp';
  const mBrick = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), { vHead: 'varying vec3 vO, vNl;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvO = position; vNl = normal;' }, fHead: 'varying vec3 vO, vNl;', frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 p = abs(vNl.z) > 0.5 ? vO.xy : abs(vNl.y) > 0.5 ? vec2(vO.x, vO.z * 1.0) : vO.zy; vec2 s = abs(vNl.y) > 0.5 ? vec2(0.20, 0.115) : vec2(0.20, 0.052); vec2 q = p / s; q.x += 0.5 * mod(floor(q.y), 2.); vec2 f = fract(q); vec2 e = smoothstep(vec2(0.), vec2(0.05, 0.14), f) * smoothstep(vec2(0.), vec2(0.05, 0.14), 1. - f); float h = h21(floor(q));
      vec3 b = mix(vec3(0.37, 0.115, 0.06), vec3(0.58, 0.24, 0.13), h) * (0.72 + 0.35 * vnoise(p * 60.) + 0.2 * vnoise(p * 160.)); diffuseColor.rgb = mix(vec3(0.60, 0.53, 0.43) * (0.8 + 0.3 * vnoise(p * 120.)), b, e.x * e.y);` } });
  const wall = shadow(new THREE.Mesh(box(3.4, 1.8, 0.9, 0, -0.9, -0.45), mBrick)); G.add(wall);
  // slabs: a polished front with inlay, a sawn top with slots for the clamp's feet
  const slabM = (seed) => patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.25 }), { vHead: 'varying vec3 vO, vNl;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvO = position; vNl = normal;' }, fHead: 'varying vec3 vO, vNl;', frag: { '#include <color_fragment>': `#include <color_fragment>
      vec3 q = vO * 2.2 + ${seed.toFixed(1)}; float n = vnoise3(q) * 0.55 + vnoise3(q * 2.3) * 0.3 + vnoise3(q * 5.1) * 0.15, v = smoothstep(0.035, 0., abs(n - 0.5)); vec3 c = mix(vec3(0.80, 0.775, 0.725), vec3(0.90, 0.88, 0.84), n); c = mix(c, vec3(0.42, 0.43, 0.45), v * 0.35);
      if (vNl.z > 0.5) { vec2 p = vO.xy; float x = p.x; float b1 = step(abs(p.y + 0.13), 0.006) + step(abs(p.y + 0.40), 0.006); float st = 0.055 * sin(x * 9.); float vine = smoothstep(0.009, 0.006, abs(p.y + 0.265 - st)); vec2 cell = vec2(mod(x + 0.1745, 0.349) - 0.1745, p.y + 0.265 - 0.055 * sin(floor((x + 0.1745) / 0.349) * 0.349 * 9.)); float an = atan(cell.y, cell.x), rr = length(cell); float fl = smoothstep(0.004, 0., rr - (0.045 + 0.022 * cos(an * 6.))); float ct = step(rr, 0.014);
        vec2 lf = vec2(mod(x, 0.1163) - 0.058, (p.y + 0.265 - st) - 0.03 * sign(sin(x * 27.))); float leaf = step(length(lf * vec2(1., 2.0)) , 0.024); c = mix(c, vec3(0.05, 0.13, 0.075), max(vine, leaf) * 0.95); c = mix(c, vec3(0.52, 0.10, 0.04) * (0.7 + 0.6 * rr / 0.06), fl); c = mix(c, vec3(0.75, 0.55, 0.2), ct); c = mix(c, vec3(0.05), clamp(b1, 0., 1.)); }
      else c *= 0.9 + 0.12 * vnoise(vO.xz * vec2(120., 14.));
      diffuseColor.rgb = c;` } });
  const T = 0.2, mk = (x0, x1, slotX, seed) => {                            // top outline with a slot, extruded down
    const s = new THREE.Shape(), a = 0.055; s.moveTo(x0, 0); s.lineTo(x1, 0); s.lineTo(x1, T); s.lineTo(x0, T); s.closePath();
    const low = new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }); low.rotateX(Math.PI / 2); low.translate(0, -0.05, 0);
    const u = s.clone(); const h = new THREE.Path(); const [p, q] = slotX; h.moveTo(p, T / 2 - a / 2); h.lineTo(p, T / 2 + a / 2); h.lineTo(q, T / 2 + a / 2); h.lineTo(q, T / 2 - a / 2); h.closePath(); u.holes.push(h);
    const up = new THREE.ExtrudeGeometry(u, { depth: 0.044, bevelEnabled: false }); up.rotateX(Math.PI / 2); return mergeGeos([tint(low, '#fff'), tint(up, '#fff')]); };
  const left = shadow(new THREE.Mesh(mk(-1.05, -0.003, [-0.33, -0.012], 3), slabM(3))), right = shadow(new THREE.Mesh(mk(0.003, 1.05, [0.012, 0.33], 8), slabM(8))); G.add(left, right);
  const iron = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.85 }), { vHead: 'varying vec3 vO;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvO = position;' }, fHead: 'varying vec3 vO; float gh = 0.;', frag: { '#include <color_fragment>': '#include <color_fragment>\n float hm = vnoise3(vO * 60.) * 0.5 + vnoise3(vO * 24.) * 0.5; diffuseColor.rgb = mix(vec3(0.19, 0.17, 0.155), vec3(0.50, 0.46, 0.43), hm); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.12, 0.05), smoothstep(0.62, 0.8, vnoise3(vO * 17. + 4.)) * 0.5);' } });
  const cs = new THREE.Shape(); { const L = 0.315, t = 0.034, f = 0.10; cs.moveTo(-L, -f); cs.lineTo(-L + t, -f); cs.lineTo(-L + t, 0); cs.lineTo(L - t, 0); cs.lineTo(L - t, -f); cs.lineTo(L, -f); cs.lineTo(L, t); cs.lineTo(-L, t); cs.closePath(); }
  const cg = new THREE.ExtrudeGeometry(cs, { depth: 0.042, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 3 }); cg.translate(0, 0, -0.021);
  const clamp = shadow(new THREE.Mesh(cg, iron)); G.add(clamp);
  /** slide 0..1: the right slab arrives; drop 0..1: the clamp is driven home. */
  function set(slide, drop) { right.position.set((1 - slide) * 0.95, 0, (1 - slide) * 0.55); right.rotation.y = -(1 - slide) * 0.35; left.position.set(0, 0, 0); clamp.position.set(0, -0.018 + (1 - drop) * 0.75, T / 2); clamp.rotation.z = (1 - drop) * 0.35; }
  return { group: G, set };
}

// ---------------------------------------------------------------- close-up: a block sinks into wet sand
export function buildBlockSet() {
  const G = new THREE.Group(); G.name = 'block';
  const U = { uD: { value: 0 }, uTl: { value: 0 }, uT: WU.uT, uSize: { value: 1.5 } };
  const g = new THREE.PlaneGeometry(26, 26, 260, 260); g.rotateX(-Math.PI / 2);
  const HF = `${NOISE}\n uniform float uD, uT, uSize; float box2(vec2 p){ vec2 q = abs(p) - uSize; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
    float sh(vec2 p){ float d = box2(p); float r = 0.045 * sin(p.x * 5.2 + 1.8 * vnoise(p * 0.9) * 3. + p.y * 0.8) * (0.6 + 0.8 * vnoise(p * 0.6)) + 0.16 * (vnoise(p * 0.45) - 0.5) + 0.03 * (vnoise(p * 6.) - 0.5);
      float k = smoothstep(0., 0.5, uD); float bowl = -uD * 0.30 * exp(-max(d, 0.) * 1.1), rim = 0.34 * k * exp(-pow((d - 0.62) / 0.42, 2.)) * (0.7 + 0.6 * vnoise(p * 2.2)); r *= 1. - 0.7 * k * exp(-max(d, 0.) * 0.9);
      return r + bowl + rim - 0.55 * smoothstep(9., 13., length(p)); }`;
  const m = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), { uniforms: U, vHead: `${HF}\n varying vec3 vP;`,
    vert: { '#include <beginnormal_vertex>': 'vec2 P0 = position.xz; float h0 = sh(P0), e = 0.05; vec3 objectNormal = normalize(vec3(h0 - sh(P0 + vec2(e, 0.)), e, h0 - sh(P0 + vec2(0., e))));', '#include <begin_vertex>': 'vec3 transformed = vec3(position.x, h0, position.z); vP = transformed;' },
    fHead: `uniform float uD, uT, uSize; varying vec3 vP; float wt = 0., pud = 0.; float box2(vec2 p){ vec2 q = abs(p) - uSize; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 p = vP.xz; float d = box2(p), g1 = vnoise(p * 42.), g2 = vnoise(p * 110.), n = fbm(p * 0.7); float lvl = -0.10 + 0.13 * smoothstep(0.05, 1.0, uD);
      pud = smoothstep(lvl + 0.02, lvl - 0.05, vP.y) * smoothstep(3.6, 2.6, d) * smoothstep(0.03, 0.25, uD); wt = clamp(smoothstep(0.35, -0.2, vP.y - n * 0.2) + smoothstep(2.8, 0.2, d) * smoothstep(0., 0.4, uD), 0., 1.);
      vec3 c = mix(vec3(0.52, 0.40, 0.255), vec3(0.62, 0.49, 0.325), n) * (0.72 + 0.3 * g1 + 0.24 * g2); c = mix(c, vec3(0.225, 0.158, 0.095) * (0.75 + 0.3 * g1 + 0.2 * g2), wt * 0.85); c = mix(c, vec3(0.085, 0.068, 0.045), pud); diffuseColor.rgb = c;`,
      '#include <roughnessmap_fragment>': 'float roughnessFactor = mix(mix(0.9, 0.42, wt), 0.04, pud);',
      '#include <normal_fragment_maps>': '#include <normal_fragment_maps>\n { vec2 q = vP.xz * 5. ; float rp = sin(box2(vP.xz) * 11. - uT * 7.) * 0.035; normal = normalize(mix(normal, normalize((viewMatrix * vec4(rp, 1., rp * 0.6, 0.)).xyz), pud)); }' } });
  const s = new THREE.Mesh(g, m); s.receiveShadow = true; s.frustumCulled = false; G.add(s);
  const bg = new THREE.BoxGeometry(3, 3, 3, 30, 30, 30), p = bg.attributes.position; { const n = (x, y, z) => Math.sin(x * 6.1 + y * 3.7) * Math.sin(y * 7.3 + z * 4.9) * Math.sin(z * 6.9 + x * 4.1); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ed = Math.max(0, (Math.abs(x) + Math.abs(y) + Math.abs(z)) / 1.5 - 2.25) * 0.05; const k = 1 + 0.008 * n(x, y, z) + 0.004 * n(x * 3, y * 3, z * 3) - ed; p.setXYZ(i, x * k, y * k, z * k); } bg.computeVertexNormals(); }
  const bm = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), { uniforms: U, vHead: 'varying vec3 vO, vWP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvO = position; vWP = (modelMatrix * vec4(position, 1.)).xyz;' }, fHead: 'uniform float uTl; varying vec3 vO, vWP;', frag: { '#include <color_fragment>': `#include <color_fragment>
      float n = vnoise3(vO * 1.1) * 0.6 + vnoise3(vO * 2.9) * 0.4, v = smoothstep(0.04, 0., abs(n - 0.5)); vec3 an = abs(normalize(cross(dFdx(vO), dFdy(vO)))); vec2 q = an.y > 0.6 ? vO.xz : an.x > an.z ? vO.zy : vO.xy; float ch = vnoise(vec2(q.x * 3. + q.y * 26., q.y * 5. - q.x * 7.)); vec2 eb = 1.5 - abs(q); float mg = smoothstep(0.16, 0.18, min(eb.x, eb.y));
      vec3 c = mix(vec3(0.74, 0.715, 0.665), vec3(0.85, 0.83, 0.79), n) * mix(0.98, 0.80 + 0.3 * ch, mg); c = mix(c, vec3(0.42, 0.43, 0.44), v * 0.35); float mud = smoothstep(0.55, 0.0, vWP.y - uTl - 0.35 * vnoise(q * 3.)); diffuseColor.rgb = mix(c, vec3(0.20, 0.14, 0.085), mud * 0.85);` } });
  const b = shadow(new THREE.Mesh(bg, bm)); G.add(b);
  function set(d, tilt) { U.uD.value = d; b.position.set(0, 1.42 - d * 1.5, 0); b.rotation.set(tilt * 0.5, 0.0, tilt); U.uTl.value = G.position.y; }
  return { group: G, set, block: b };
}

// ---------------------------------------------------------------- bricks and slabs in the air
export function buildFlyers(NB = 420, NM = 300) {
  const r = mulberry(9), G = new THREE.Group(); G.name = 'flyers';
  const bm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), mm = new THREE.MeshStandardMaterial({ color: '#E2DCD0', roughness: 0.4 });
  const B = shadow(new THREE.InstancedMesh(box(1.25, 0.5, 0.65), bm, NB)), S = shadow(new THREE.InstancedMesh(box(3.0, 1.9, 0.3), mm, NM)); G.add(B, S);
  const per = (u) => { const L = [[43, 0], [10.1, 1]], tot = 4 * 53.1; let q = u * tot; const k = Math.floor(q / 53.1); q -= k * 53.1; const f = k * Math.PI / 2; let d, a, o; if (q < 43) { d = 28.65; a = f; o = q - 21.5; } else { d = (28.65 + 21.5) / Math.SQRT2; a = f + Math.PI / 4; o = q - 43 - 5.05; } return { x: Math.sin(a) * d + Math.cos(a) * o, z: Math.cos(a) * d - Math.sin(a) * o, a }; };
  const bs = Array.from({ length: NB }, () => { const p = per(r()); B.setColorAt(bs_i++, new THREE.Color().setHSL(0.03 + r() * 0.02, 0.6, 0.24 + r() * 0.14)); return { ...p, ph: r(), v: 0.75 + r() * 0.5, s: r() * 6 }; });
  const ms = Array.from({ length: NM }, () => { const p = per(r()), dome = r() < 0.35, y = dome ? 40 + r() * 20 : YP + 1 + r() * 20, a = dome ? r() * Math.PI * 2 : p.a, R = dome ? 13.8 * Math.sqrt(Math.max(0.05, 1 - ((y - 45) / 17) ** 2)) : 0; return { x: dome ? Math.sin(a) * R : p.x, z: dome ? Math.cos(a) * R : p.z, a, y, on: (y / 74 * 0.85 + r() * 0.2) / 1.3, sp: r() * 2 - 1, d: 18 + r() * 26 }; });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), V = new THREE.Vector3(), E = new THREE.Euler(), O = new THREE.Matrix4().makeScale(0, 0, 0);
  function set(t, build, amtB, skin, amtM) {
    B.visible = amtB > 0.01; S.visible = amtM > 0.01;
    if (B.visible) { bs.forEach((b, i) => { const u = (t * b.v + b.ph) % 1, e = u * u * (3 - 2 * u), yt = Math.min(build + 1.2, 62), k = yt > 31 ? Math.max(0.2, 1 - (yt - 31) / 48) * 0.62 : 1; const x1 = b.x * k, z1 = b.z * k, x0 = b.x * 1.42, z0 = b.z * 1.42; P.set(x0 + (x1 - x0) * e, YP + (yt - YP) * Math.min(1, e * 1.15) + Math.sin(u * Math.PI) * 7, z0 + (z1 - z0) * e); E.set(b.s + t * 2 * (1 - e), b.a + (1 - e) * 3, 0); const s = amtB * Math.min(1, u * 6) * Math.min(1, (1 - u) * 9); M.compose(P, Q.setFromEuler(E), V.set(s, s, s)); B.setMatrixAt(i, M); }); B.instanceMatrix.needsUpdate = true; }
    if (S.visible) { ms.forEach((b, i) => { const k = (skin - b.on + 0.2) / 0.2; if (k <= 0 || k >= 1) { S.setMatrixAt(i, O); return; } const e = 1 - (1 - k) ** 2.4, d = (1 - e) * b.d; P.set(b.x + Math.sin(b.a) * (d + 0.2), b.y + (1 - e) * 9 * b.sp, b.z + Math.cos(b.a) * (d + 0.2)); E.set((1 - e) * b.sp * 1.4, b.a + (1 - e) * b.sp * 1.8, (1 - e) * b.sp); const s = amtM * Math.min(1, k * 5); M.compose(P, Q.setFromEuler(E), V.set(s, s, s)); S.setMatrixAt(i, M); }); S.instanceMatrix.needsUpdate = true; }
  }
  return { group: G, set };
}
let bs_i = 0;

/** The tomb she was promised: points of light sampled on the real model, rising from the ground. */
export function buildGhost(taj, N = 90000) {
  const r = mulberry(3), pos = new Float32Array(N * 3), rnd = new Float32Array(N); let n = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3();
  const src = [[taj.body, 0.72], [taj.plinth, 0.10], ...taj.mins.map((m) => [m, 0.045])];
  for (const [m, f] of src) { const p = m.geometry.attributes.position, T = p.count / 3, cum = new Float32Array(T); let s = 0; for (let i = 0; i < T; i++) { a.fromBufferAttribute(p, i * 3); b.fromBufferAttribute(p, i * 3 + 1); c.fromBufferAttribute(p, i * 3 + 2); s += Math.min(ab.subVectors(b, a).cross(ac.subVectors(c, a)).length(), 6) + 0.02; cum[i] = s; }
    const cnt = Math.min(Math.floor(N * f), N - n); for (let q = 0; q < cnt; q++) { const u = r() * s; let lo = 0, hi = T - 1; while (lo < hi) { const md = (lo + hi) >> 1; if (cum[md] < u) lo = md + 1; else hi = md; } a.fromBufferAttribute(p, lo * 3); b.fromBufferAttribute(p, lo * 3 + 1); c.fromBufferAttribute(p, lo * 3 + 2); let x = r(), y = r(); if (x + y > 1) { x = 1 - x; y = 1 - y; } a.addScaledVector(b.sub(a), x).addScaledVector(c.sub(ab.copy(a)), 0); a.addScaledVector(ac.fromBufferAttribute(p, lo * 3 + 2).sub(new THREE.Vector3().fromBufferAttribute(p, lo * 3)), y); a.add(m.position); pos.set([a.x, a.y, a.z], n * 3); rnd[n++] = r(); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos.slice(0, n * 3), 3)); g.setAttribute('aR', new THREE.BufferAttribute(rnd.slice(0, n), 1));
  const U = { uK: { value: 0 }, uA: { value: 0 }, uT: WU.uT, uPx: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aR; uniform float uK, uT, uPx; varying float vA; void main(){ float ar = uK * 1.25 - position.y / 74. * 0.95 - aR * 0.28; float k = clamp(ar * 3.5, 0., 1.); k = 1. - (1. - k) * (1. - k) * (1. - k);
      vec3 p = position; float an = aR * 40. + uT * 0.6; p.xz += vec2(cos(an), sin(an)) * (1. - k) * (6. + 22. * fract(aR * 7.)); p.y = mix(-2., p.y, k) + 0.15 * sin(uT * 1.4 + aR * 50.); vA = smoothstep(0., 0.25, ar) * (0.35 + 0.65 * fract(aR * 13.)) * (0.8 + 0.4 * sin(uT * 3. + aR * 90.)) + (1. - k) * 0.4 * step(0.001, ar);
      vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = mv.z > -0.3 ? 0. : clamp(uPx * (0.6 + 0.9 * fract(aR * 5.)), 1., 7.); }`,
    fragmentShader: 'uniform float uA; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d) * vA * uA; if (a < 0.003) discard; gl_FragColor = vec4(vec3(1.0, 0.86, 0.66), a); }' });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 8; pts.name = 'ghost';
  return { mesh: pts, U };
}

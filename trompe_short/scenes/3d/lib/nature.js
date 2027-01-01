// scenes/3d/lib/nature.js -- what grows and stands round every river of these films (from ram_short and spiralpump_short): photographed rock and grass on
// any slope, stones, spruces (some of them golden larches here), grass with flowers, the real Jungfrau range and the sky. world.js lays them out.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch, mulberry, vnoise, fbm, NOISE } from './common.js';
import { noiseTex } from './flow.js';


const mix = (a, b, u) => a + (b - a) * u;
export const SUN = new THREE.Vector3(.72, .58, .52).normalize();
export const SNOW = { value: 0 }, GOLD = { value: 0 }, GOLDW = { value: .001 };
// rock and ground that stand in the lower river, seen through the cut at z = CUTZ: the water between the cut and them tints them, as section.js does for its own walls
export const CUTZ = { value: 99 };
const DROWN = { head: 'uniform float uCutZ;', frag: `if (uCutZ < 50. && vW.y < -5. && vW.z < uCutZ) { vec3 rdw = normalize(vW - cameraPosition); float Lw = (uCutZ - vW.z) / max(-rdw.z, .05); vec3 exw = exp(-vec3(1.36, .68, .35) * Lw);
      outgoingLight = mix(outgoingLight, outgoingLight * exw + vec3(.0135, .070, .178) * (1. - exw), smoothstep(-5., -5.05, vW.y)); }\n#include <opaque_fragment>` };
/** takes some colour out of a material: the meadow is the stage here, and the blue in the pipe has to be the strongest colour in the picture */
export const dull = (k, m) => { const f = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { f(sh, r); const c = '#include <lights_physical_fragment>'; if (!sh.fragmentShader.includes(c)) throw new Error('dull: no light chunk'); sh.fragmentShader = sh.fragmentShader.replace(c, `diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(.2126, .7152, .0722))), diffuseColor.rgb, ${k});\n` + c); }; return m; };

// ---------------------------------------------------------------- shared looks
export const TRI = `uniform sampler2D tG, tGn, tR, tRn, tC, tCn, tN;
  vec4 tri(sampler2D a, sampler2D b, vec3 p, vec3 w){ vec4 r = vec4(0.); if (w.x > .008) r += vec4(texture2D(a, p.zy).rgb, texture2D(b, p.zy).b) * w.x; if (w.y > .008) r += vec4(texture2D(a, p.xz).rgb, texture2D(b, p.xz).b) * w.y; if (w.z > .008) r += vec4(texture2D(a, p.xy).rgb, texture2D(b, p.xy).b) * w.z; return r; }
  vec3 triN(sampler2D b, vec3 p, vec3 w){ vec2 x = vec2(0.), y = vec2(0.), z = vec2(0.); if (w.x > .008) x = texture2D(b, p.zy).rg - .5; if (w.y > .008) y = texture2D(b, p.xz).rg - .5; if (w.z > .008) z = texture2D(b, p.xy).rg - .5; return vec3(0., x.y, x.x) * w.x + vec3(y.x, 0., -y.y) * w.y + vec3(z.x, z.y, 0.) * w.z; }
  float lum(vec3 c){ return dot(c, vec3(.35, .5, .15)); }`;
export const V = { vHead: 'varying vec3 vW; varying vec3 vWN;', chunk: (inst) => ({ '#include <fog_vertex>': `#include <fog_vertex>
  { vec4 q = vec4(transformed, 1.); vec3 nn = objectNormal;
  #ifdef USE_INSTANCING
    q = instanceMatrix * q; nn = mat3(instanceMatrix) * nn;
  #endif
  vW = (modelMatrix * q).xyz; vWN = normalize(mat3(modelMatrix) * nn); }` }) };

export async function loadTextures() {
  const L = new THREE.TextureLoader(), t = {}; await Promise.all([['tG', 'grass_ground'], ['tR', 'rock_face_04'], ['tC', 'cliff_side']].flatMap(([k, n]) => [[k, n, true], [k + 'n', n + '_n', false]]).map(async ([k, n, srgb]) => { const x = await L.loadAsync(`/assets/materials/${n}.webp`); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.anisotropy = 2; if (srgb) x.colorSpace = THREE.SRGBColorSpace; t[k] = { value: x }; })); t.tN = { value: noiseTex() }; t.tN.value.minFilter = THREE.LinearMipmapNearestFilter; t.tN.value.needsUpdate = true;   // blending two sizes of the noise cost a third of every frame
  { const c = t.tN.value.clone(); c.minFilter = THREE.LinearMipmapLinearFilter; c.needsUpdate = true; t.tNL = { value: c }; }      // for the water, where the jump from one size to the next draws a line across the river
  return t;
}
export const ROCKC = `vec3 rockCol(vec3 p, vec3 wn, out vec3 dn, out float rh, float sc){ vec3 w = pow(abs(wn), vec3(4.)); w /= w.x + w.y + w.z; vec4 a = vec4(0.), b = vec4(0.); vec3 na = vec3(0.), nb = vec3(0.), P = p * .55 * sc, Q = p * .16 * sc + .3, n;   // colour, height and slope in one visit to each texture
  if (w.x > .008) { n = texture2D(tRn, P.zy).rgb; a += vec4(texture2D(tR, P.zy).rgb, n.b) * w.x; na += vec3(0., n.g - .5, n.r - .5) * w.x; n = texture2D(tCn, Q.zy).rgb; b += vec4(texture2D(tC, Q.zy).rgb, n.b) * w.x; nb += vec3(0., n.g - .5, n.r - .5) * w.x; }
  if (w.y > .008) { n = texture2D(tRn, P.xz).rgb; a += vec4(texture2D(tR, P.xz).rgb, n.b) * w.y; na += vec3(n.r - .5, 0., .5 - n.g) * w.y; n = texture2D(tCn, Q.xz).rgb; b += vec4(texture2D(tC, Q.xz).rgb, n.b) * w.y; nb += vec3(n.r - .5, 0., .5 - n.g) * w.y; }
  if (w.z > .008) { n = texture2D(tRn, P.xy).rgb; a += vec4(texture2D(tR, P.xy).rgb, n.b) * w.z; na += vec3(n.rg - .5, 0.) * w.z; n = texture2D(tCn, Q.xy).rgb; b += vec4(texture2D(tC, Q.xy).rgb, n.b) * w.z; nb += vec3(n.rg - .5, 0.) * w.z; }
  float l = lum(a.rgb) * 1.5 * .55 + lum(b.rgb) * .75; rh = a.a * .6 + b.a * .4;
  dn = na * 1.5 + nb * 1.3; float m = texture2D(tN, p.xz * .05 + p.y * .03).r; vec3 c = mix(vec3(.235, .235, .240), vec3(.345, .322, .290), m) * (.22 + 2.5 * l); float strat = texture2D(tN, vec2(p.x * .02 + p.z * .015, p.y * .16)).b; return c * (.80 + .35 * strat); }`;

export function groundMaterial(T, U) {
  return dull('.66', patch(new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0 }), { uniforms: { ...T, ...U, uCutZ: CUTZ }, vHead: V.vHead + ' attribute vec2 aWet; varying vec2 vWet;', vert: { ...V.chunk(), '#include <begin_vertex>': '#include <begin_vertex>\n vWet = aWet;' },
    fHead: `varying vec3 vW, vWN; varying vec2 vWet; uniform float uSnow; ${TRI} ${ROCKC} vec3 gN = vec3(0.); float gR = .95; uniform vec2 uHole; ${DROWN.head}`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
      if (uHole.x > .5 && length(vW.xz - vec2(-1.5, 0.)) < 1.06 || uHole.y > .5 && length(vW.xz - vec2(4.3, 0.)) < 1.48) discard;      // the bell mouth and the second shaft go through it
      { float dist = length(vViewPosition), far = smoothstep(18., 70., dist); vec3 wn = normalize(vWN); float slope = 1. - wn.y; float big = texture2D(tN, vW.xz * .011).r, mid = texture2D(tN, vW.xz * .07 + 3.1).r, fin = texture2D(tN, vW.xz * .6).g;
        float bank = smoothstep(.9, .15, vWet.x + (fin - .5) * .35); vec3 dn = vec3(0.), rock = vec3(.2); float rh = .5; if (bank > .002 || slope + .15 + (mid - .5) * .34 > .33) rock = rockCol(vW, wn, dn, rh, 1.);   /* rock is dear: only where there can be any */
        vec3 g1 = texture2D(tG, vW.xz * .34).rgb, g2 = texture2D(tG, vW.xz * .061 + .37).rgb; float gl = mix(lum(g1), lum(g2), .35 + .45 * far); vec3 grass = mix(vec3(.030, .070, .010), vec3(.205, .245, .070), smoothstep(.02, .32, gl) * .75 + .25 * mid); grass = mix(grass, vec3(.19, .185, .070), smoothstep(.50, .72, big + .22 * (mid - .5)) * .5); grass *= .62 + .75 * mid;
        vec3 gn = vec3(texture2D(tGn, vW.xz * .34).r - .5, 0., -(texture2D(tGn, vW.xz * .34).g - .5));
        float rk = smoothstep(.33, .45, slope + (rh - .5) * .30 + (mid - .5) * .34); rk = max(rk, bank * .92);
        vec3 c = mix(grass, rock, rk); gN = mix(gn * 1.2, dn, rk) * (1. - .55 * far); float dirt = smoothstep(.60, .72, fin * .5 + mid * .5 + .1 * slope) * (1. - rk); c = mix(c, vec3(.115, .080, .050) * (.6 + gl * 2.), dirt * .16);
        float wet = vWet.y; { float k = smoothstep(1. - uSnow * 1.25, 1.12 - uSnow * 1.25, wn.y * .75 + .25 * mid + .12 * fin) * step(.001, uSnow); c = mix(c, vec3(.80, .84, .90), k * (1. - wet)); gN *= 1. - .7 * k; } c *= mix(1., .42, wet); gR = mix(mix(.96, .82, rk), .46, wet); c *= .72 + .40 * rh * rk + .28 * (1. - rk);
        diffuseColor.rgb = c; }`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = gR;',
      '#include <normal_fragment_maps>': '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(gN, 0.)).xyz * 1.3);', '#include <opaque_fragment>': DROWN.frag } }));
}
export function rockMaterial(T, { moss = .6, wetY = -99, tint = '#ffffff', scale = 1, local = false } = {}) {
  return patch(new THREE.MeshStandardMaterial({ color: tint, roughness: .9 }), { uniforms: { ...T, uMoss: { value: moss }, uWetY: { value: wetY }, uSnow: SNOW, uCutZ: CUTZ }, vHead: V.vHead, vert: V.chunk(),
    fHead: `varying vec3 vW, vWN; uniform float uMoss, uWetY, uSnow; ${DROWN.head} ${TRI} ${ROCKC} vec3 gN = vec3(0.); float gR = .9;`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 wn = normalize(vWN); float rh; vec3 c = rockCol(vW, wn, gN, rh, ${scale.toFixed(2)}); float n = texture2D(tN, vW.xz * .9 + vW.y * .5).r, f = texture2D(tN, vW.xz * 5. + vW.y * 3.).g; float m = uMoss * smoothstep(.50, .66, n * .62 + wn.y * .28 + rh * .12); c = mix(c, mix(vec3(.040, .075, .010), vec3(.15, .205, .035), f), m); gN *= 1. - .6 * m;
        float wet = smoothstep(uWetY + .16, uWetY - .02, vW.y + (n - .5) * .22); c *= mix(1., .40, wet); gR = mix(.88, .22, wet); c = mix(c, vec3(.80, .84, .90), step(.001, uSnow) * smoothstep(1. - uSnow * 1.2, 1.15 - uSnow * 1.2, wn.y * .8 + .2 * n) * (1. - wet)); diffuseColor.rgb *= c; }`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = gR;', '#include <normal_fragment_maps>': '#include <normal_fragment_maps>\n normal = normalize(normal + (viewMatrix * vec4(gN, 0.)).xyz * 1.5);', '#include <opaque_fragment>': DROWN.frag } });
}
export function rockGeo(seed, det = 4, cuts = 9) {
  const g = mergeVertices(new THREE.IcosahedronGeometry(1, det * 3).deleteAttribute('uv').deleteAttribute('normal')), p = g.attributes.position, R = mulberry(seed), C = []; for (let i = 0; i < cuts; i++) { const a = R() * 6.283, y = R() * 2 - 1, r = Math.sqrt(1 - y * y); C.push([Math.cos(a) * r, y, Math.sin(a) * r, .50 + .32 * R()]); }
  for (let i = 0; i < p.count; i++) { let x = p.getX(i), y = p.getY(i), z = p.getZ(i); for (const [a, b, c, d] of C) { const k = x * a + y * b + z * c - d; if (k > 0) { x -= a * k * .97; y -= b * k * .97; z -= c * k * .97; } } const n = 1 + .16 * (fbm(x * 1.7 + seed, y * 1.7 + z * 1.3, 4) - .47) + .05 * (vnoise(x * 9 + seed, z * 9 + y * 7) - .5); p.setXYZ(i, x * n, y * n, z * n); } g.computeVertexNormals(); return g;
}

// ---------------------------------------------------------------- spruces
export function needles() {
  const W = 256, H = 256, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), R = mulberry(77); g.lineCap = 'round';
  const nd = (x, y, a, l, s) => { g.strokeStyle = `rgb(${70 + 90 * s | 0},${120 + 95 * s | 0},${60 + 50 * s | 0})`; g.lineWidth = 2.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
  const tw = (x, y, a, len, w, d) => { const n = Math.max(4, len / 6 | 0); for (let i = 0; i < n; i++) { const X = x + Math.cos(a) * len / n, Y = y + Math.sin(a) * len / n; g.strokeStyle = '#4a3826'; g.lineWidth = w * (1 - i / n) + .6; g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); const u = i / n; for (const s of [-1, 1]) for (const q of [0, 1]) nd(X, Y, a + s * (.75 + .5 * R()) + q * .2 * s, (11 + 5 * R()) * (1 - .4 * u), .15 + .85 * R()); if (d && i % 2 && i < n - 2) for (const s of [-1, 1]) tw(X, Y, a + s * (.62 + .2 * R()), len * (.46 - .30 * u), w * .5, d - 1); x = X; y = Y; a += (R() - .5) * .05; } };
  tw(W / 2, H - 4, -Math.PI / 2, H - 22, 5, 1); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function spruceGeo(seed, tiers, per, segs, wide = .30) {
  const R = mulberry(seed), P = [], N = [], U = [], C = [], I = [], H = 1; const push = (x, y, z, nx, ny, nz, u, v, c) => { P.push(x, y, z); N.push(nx, ny, nz); U.push(u, v); C.push(c); return P.length / 3 - 1; };
  for (let k = 0; k < 6; k++) { const a = k / 6 * 6.283, b = (k + 1) / 6 * 6.283, r = .013; const i0 = push(Math.cos(a) * r, 0, Math.sin(a) * r, Math.cos(a), 0, Math.sin(a), -1, 0, .4), i1 = push(Math.cos(b) * r, 0, Math.sin(b) * r, Math.cos(b), 0, Math.sin(b), -1, 0, .4), i2 = push(0, H * .96, 0, Math.cos(a), 0, Math.sin(a), -1, 1, .6); I.push(i0, i2, i1); }
  for (let t = 0; t < tiers; t++) { const u = t / (tiers - 1), y0 = .10 + .88 * Math.pow(u, .92), L = (.170 * Math.pow(1 - u, .85) + .020) * (.88 + .24 * R()), n = Math.max(4, Math.round(per * (1 - .45 * u))); const off = R() * 6.28;
    for (let k = 0; k < n; k++) { const a = off + (k + .5 * R()) / n * 6.283, ca = Math.cos(a), sa = Math.sin(a), len = L * (.62 + .60 * R()), w = len * wide, dr = .55 - .75 * u + .25 * R(), rise = .04 + .5 * u, tn = .62 + .5 * R(); let pr = null; for (let s = 0; s <= segs; s++) { const v = s / segs, r = len * v, y = y0 + len * (rise * v - dr * v * v), hw = w * (1 + .1 * R()); const i0 = push(ca * r - sa * hw, y - .012 * v, sa * r + ca * hw, ca * .7 - sa * .3, .62, sa * .7 + ca * .3, 0, v, (.22 + .78 * v) * tn), i1 = push(ca * r + sa * hw, y - .012 * v, sa * r - ca * hw, ca * .7 + sa * .3, .62, sa * .7 - ca * .3, 1, v, (.22 + .78 * v) * tn); if (pr) I.push(pr[0], pr[1], i0, pr[1], i1, i0); pr = [i0, i1]; } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('aIn', new THREE.Float32BufferAttribute(C, 1)); g.setIndex(I); return g;
}
export function spruceMat(tex, U) {
  return dull('.82', patch(new THREE.MeshStandardMaterial({ roughness: .9, side: THREE.DoubleSide }), { uniforms: { tLeaf: { value: tex }, uGold: GOLD, uGoldW: GOLDW, ...U }, vHead: 'attribute float aIn; varying float vIn; varying vec2 vU; varying float vH, vTi; uniform float uWind;', vert: { '#include <begin_vertex>': `#include <begin_vertex>
      vIn = aIn; vU = uv; vH = position.y; vec4 ip = instanceMatrix[3]; vTi = fract(sin(dot(ip.xz, vec2(12.98, 78.23))) * 437.5); transformed.x += position.y * position.y * .012 * sin(uWind * 6.2832 + ip.x * .3 + ip.z * .2); transformed.y += .004 * aIn * sin(uWind * 2. * 6.2832 + position.x * 30. + ip.x);`, '#include <beginnormal_vertex>': '#include <beginnormal_vertex>' },
    fHead: 'varying float vIn; varying vec2 vU; varying float vH, vTi; uniform sampler2D tLeaf; uniform float uSnow, uGold, uGoldW;', frag: { '#include <color_fragment>': `#include <color_fragment>
      if (vU.x < -.5) diffuseColor.rgb = vec3(.10, .070, .048); else { vec4 l = texture2D(tLeaf, vU); if (l.a < .60) discard; float s = dot(l.rgb, vec3(.33)); vec3 a = mix(vec3(.006, .017, .009), vec3(.055, .100, .036), s * s * 2.6); a = mix(a, a * vec3(1.35, 1.10, .70), vTi * .7); if (vTi > 1. - uGold) a = mix(a, mix(vec3(.050, .034, .008), vec3(.40, .245, .045), s * s * 2.4) * (.8 + .5 * fract(vTi * 37.)), smoothstep(0., uGoldW, vTi - 1. + uGold)); diffuseColor.rgb = a * mix(.34, 1.45, vIn) * mix(.75, 1.1, vH); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .79, .86), .8 * uSnow * smoothstep(.25, .8, vIn)); }`,
      '#include <normal_fragment_begin>': 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' } }));
}
// ---------------------------------------------------------------- grass with a few small flowers
export const blade = (n, seed, fl) => { const r = mulberry(seed), P = [], N = [], C = [], I = []; for (let b = 0; b < n; b++) { const a = r() * 6.283, d = .07 * Math.sqrt(r()), x = Math.cos(a) * d, z = Math.sin(a) * d, H = .10 + .16 * r(), le = .02 + .09 * r(), w = .0032 + .0022 * r(), q = r() * 6.283, cx = Math.cos(q), cz = Math.sin(q), i0 = P.length / 3; for (let s = 0; s <= 3; s++) { const v = s / 3, ww = w * (1 - v * .92); for (const k of [-1, 1]) { P.push(x + cx * le * v * v - cz * ww * k, H * v, z + cz * le * v * v + cx * ww * k); N.push(cx * .35, .9, cz * .35); C.push(v, 0); } } for (let s = 0; s < 3; s++) { const o = i0 + s * 2; I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
        if (fl && b < 4) { const i1 = P.length / 3, fy = H + .012, fx = x + cx * le, fz = z + cz * le; P.push(fx, fy, fz); N.push(0, 1, 0); C.push(1, 2); for (let k = 0; k <= 10; k++) { const g = k / 10 * 6.283, rr = k % 2 ? .016 : .009; P.push(fx + Math.cos(g) * rr, fy + .004, fz + Math.sin(g) * rr); N.push(Math.cos(g) * .3, 1, Math.sin(g) * .3); C.push(1, 1); if (k < 10) I.push(i1, i1 + k + 2, i1 + k + 1); } } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aG', new THREE.Float32BufferAttribute(C, 2)); g.setIndex(I); return g; };
export const grassMat = (U) => dull('.70', patch(new THREE.MeshStandardMaterial({ roughness: .85, side: THREE.DoubleSide }), { uniforms: U, vHead: 'attribute vec2 aG; varying vec2 vG; varying float vR; uniform float uWind;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vG = aG; vec4 ip = instanceMatrix[3]; vR = fract(sin(dot(ip.xz, vec2(41.3, 17.9))) * 917.3); { float b = aG.x * aG.x * .030; transformed.x += b * sin(uWind * 3. * 6.2832 + ip.x * 1.3 + ip.z * .7); transformed.z += b * .6 * sin(uWind * 4. * 6.2832 + ip.z * 1.9); }' }, fHead: 'varying vec2 vG; varying float vR; uniform float uSnow;', frag: { '#include <color_fragment>': `#include <color_fragment>
        { vec3 c = mix(vec3(.022, .050, .008), mix(vec3(.14, .225, .040), vec3(.24, .25, .075), vR), vG.x); if (vG.y > .5) c = vG.y > 1.5 ? vec3(.75, .55, .12) : (vR > .5 ? vec3(.62, .02, .03) : vec3(.86, .86, .84)); diffuseColor.rgb = mix(c, vec3(.78, .82, .88), uSnow * smoothstep(.1, .7, vG.x)); }`, '#include <normal_fragment_begin>': 'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;' } }));
// ---------------------------------------------------------------- the range and the sky
export async function addRange(group, set, T) {
  { const h = await (await fetch('/assets/range/range.json')).json(), H = new Float32Array(await (await fetch('/assets/range/range.bin')).arrayBuffer()), tex = await new THREE.TextureLoader().loadAsync('/assets/range/range_n.webp'); tex.flipY = false; tex.anisotropy = 8; const { nx, nz } = h, P = new Float32Array(nx * nz * 3), Uv = new Float32Array(nx * nz * 2), I = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, u = i / (nx - 1), v = j / (nz - 1); P[k * 3] = mix(h.x0, h.x1, u); P[k * 3 + 1] = H[k]; P[k * 3 + 2] = mix(h.z0, h.z1, v); Uv[k * 2] = u; Uv[k * 2 + 1] = v; } for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; I.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(Uv, 2)); g.setIndex(I);
    const m = new THREE.ShaderMaterial({ uniforms: { tM: { value: tex }, tN: T.tN, tR: T.tR, tRn: T.tRn, uSun: { value: SUN }, uHaze: { value: new THREE.Color(.47, .57, .80) }, uDay: { value: 1 } }, vertexShader: 'varying vec3 vP; varying vec2 vU; void main(){ vP = position; vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 vP; varying vec2 vU; uniform sampler2D tM, tN, tR, tRn; uniform vec3 uSun, uHaze; uniform float uDay;
        vec4 t3(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z; }
        void main(){ vec3 m = texture2D(tM, vU).rgb; vec3 n = vec3(m.r * 2. - 1., 0., m.g * 2. - 1.); n.y = sqrt(max(0., 1. - dot(n, n))); vec3 w = pow(abs(n), vec3(3.)); w /= w.x + w.y + w.z; float sl = 1. - n.y;
        float a = texture2D(tN, vP.xz * .0021).r, big = t3(tN, vP * .0045, w).r, b = t3(tN, vP * .013, w).g; vec3 rk = t3(tR, vP * .0052, w).rgb; vec3 q = vP * .0052; vec2 nx = texture2D(tRn, q.zy).rg - .5, ny = texture2D(tRn, q.xz).rg - .5, nz = texture2D(tRn, q.xy).rg - .5; vec3 dn = vec3(0., nx.y, nx.x) * w.x + vec3(ny.x, 0., -ny.y) * w.y + vec3(nz.x, nz.y, 0.) * w.z;
        float hy = vP.y + (a - .5) * 220. + (big - .5) * 160.; float rock = smoothstep(.02, .14, sl - mix(.36, .20, smoothstep(120., 460., hy)) + (big - .5) * .55 + (rk.g - .35) * .25);
        float tr = t3(tN, vP * .034, w).g; vec3 wood = mix(vec3(.006, .014, .008), vec3(.036, .062, .022), smoothstep(.25, .75, tr * .65 + b * .35)), grass = mix(vec3(.040, .060, .016), vec3(.085, .098, .034), b); vec3 col = mix(wood, grass, smoothstep(.0, .12, max((hy - 330.) * .0016, a * .6 + big * .4 - .56)) * .85); vec3 rc = mix(vec3(.10, .10, .108), vec3(.20, .185, .17), a) * (.35 + 1.9 * rk.g); col = mix(col, rc, rock); n = normalize(n + dn * mix(.25, 1.3, rock));
        float sn = smoothstep(500., 700., vP.y + (a - .5) * 240. + (b - .5) * 90. - sl * 330. + 80.) * smoothstep(.62, .44, sl + (b - .5) * .22 + (rk.g - .35) * .25); col = mix(col, vec3(.86, .89, .94), sn);
        float d = max(dot(n, uSun), 0.) * m.b; vec3 lit = col * (vec3(3.3, 3.0, 2.6) * d + vec3(.34, .46, .70) * (.55 + .45 * n.y)); float dist = length(vP - cameraPosition); float hz = 1. - exp(-dist * .00022 * mix(1.8, .45, smoothstep(-50., 700., vP.y))); lit = mix(lit, uHaze * .95, hz); gl_FragColor = vec4(lit * uDay, 1.); }` }); const r = new THREE.Mesh(g, m); r.frustumCulled = false; group.add(r); set.range = r; }
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { tN: T.tN, uSun: { value: SUN }, uDrift: { value: 0 }, uDay: { value: 1 }, uWarm: { value: 0 } }, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z = p.w * .999999; }',
    fragmentShader: `varying vec3 vD; uniform sampler2D tN; uniform vec3 uSun; uniform float uDrift, uDay, uWarm; float cl(vec2 p){ return texture2D(tN, p * .11).r * .62 + texture2D(tN, p * .37 + .2).r * .24 + texture2D(tN, p * .9 + .6).g * .14; }
      void main(){ vec3 d = normalize(vD); float y = max(d.y, 0.); vec3 c = mix(vec3(.50, .66, .86), vec3(.055, .165, .46), pow(y, .52)); c = mix(c, vec3(.95, .55, .28), uWarm * exp(-y * 5.)); float s = max(dot(d, uSun), 0.); c += vec3(1., .85, .62) * (pow(s, 6.) * .10 + pow(s, 60.) * .25) + vec3(9., 8.2, 6.8) * smoothstep(.99965, .9998, s);
        vec2 p = d.xz / (d.y + .16) + vec2(uDrift, uDrift * .3); float k = cl(p), k2 = cl(p + normalize(uSun.xz) * .10); float den = smoothstep(.475, .66, k) * smoothstep(.01, .16, d.y); vec3 cc = mix(vec3(1.06, 1.04, 1.02), vec3(.52, .60, .72), smoothstep(-.06, .10, k2 - k + .02 + (k - .56) * .35)); c = mix(c, cc, den * .93); if (d.y < 0.) c = mix(vec3(.42, .54, .66), vec3(.13, .16, .10), smoothstep(0., -.12, d.y)); 
        // the night: a dark blue with stars
        vec3 nn = mix(vec3(.010, .018, .045), vec3(.002, .005, .018), y); c = mix(nn * (1. - .5 * den), c, uDay); gl_FragColor = vec4(c, 1.); }` })); sky.frustumCulled = false; sky.renderOrder = -10; group.add(sky); set.sky = sky;
}

// ---------------------------------------------------------------- only what the camera or the shadow map can see: set.cull(camera, { target, dir, half }, zMax)
export function addCull(group, set) {
  { const L = []; group.traverse((m) => { if (!m.isInstancedMesh || m.count < 24) return; m.geometry.computeBoundingSphere(); const bs = m.geometry.boundingSphere, all = m.instanceMatrix.array.slice(0, m.count * 16), n = m.count, S = new Float32Array(n * 4), M4 = new THREE.Matrix4(), c = new THREE.Vector3(); for (let i = 0; i < n; i++) { M4.fromArray(all, i * 16); c.copy(bs.center).applyMatrix4(M4); S[i * 4] = c.x; S[i * 4 + 1] = c.y; S[i * 4 + 2] = c.z; S[i * 4 + 3] = bs.radius * M4.getMaxScaleOnAxis() * 1.05; } m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); L.push([m, all, n, S, new Uint32Array(n), new Float64Array(n)]); });
    const F = new THREE.Frustum(), PM = new THREE.Matrix4(), v = new THREE.Vector3();
    /** cam: the camera (matrices up to date); sun: { target, dir, half }: the shadow map's box */
    set.cull = (cam, sun, zMax = 1e9) => { PM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); F.setFromProjectionMatrix(PM); const pl = F.planes, R0 = sun.half * 1.45;
      const cx = cam.matrixWorld.elements[12], cy = cam.matrixWorld.elements[13], cz = cam.matrixWorld.elements[14];
      for (const [m, all, n, S, ids, key] of L) { let k = 0; const out = m.instanceMatrix.array, near = m.userData.near; for (let i = 0; i < n; i++) { const x = S[i * 4], y = S[i * 4 + 1], z = S[i * 4 + 2], r = S[i * 4 + 3]; if (z - r > zMax) continue; let ok = true; for (let q = 0; q < 6; q++) { const p = pl[q], nn = p.normal; if (nn.x * x + nn.y * y + nn.z * z + p.constant < -r * 1.1 - .02) { ok = false; break; } }
          if (!ok && m.castShadow) { v.set(x - sun.target[0], y - sun.target[1], z - sun.target[2]); const a = v.dot(sun.dir), d2 = v.lengthSq() - a * a, q = R0 + r; ok = d2 < q * q; }
          if (ok) { ids[k++] = i; key[i] = (x - cx) * (x - cx) + (y - cy) * (y - cy) + (z - cz) * (z - cz); } }
        ids.subarray(0, k).sort((a, b) => key[a] - key[b]);                                  // nearest first, so what stands behind is never shaded
        for (let j = 0; j < k; j++) { const a = ids[j] * 16, b = j * 16; for (let q = 0; q < 16; q++) out[b + q] = all[a + q]; } m.count = k; m.visible = k > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, k * 16); m.instanceMatrix.needsUpdate = true; } }; }
}

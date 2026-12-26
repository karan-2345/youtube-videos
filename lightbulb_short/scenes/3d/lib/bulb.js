// scenes/3d/lib/bulb.js -- light bulbs, the hero of every set. Units: cm; the origin is where the glass meets the screw base, +y into the glass.
//   makeBulb({ shape, soot, base }) -> { group, U (uLit, uSoot...), fil, set({ heat, hot, cut, sag }) }     a full bulb: glass, stem, wires, coiled filament, screw base
//   makeCounter() -> the crimson hour counter it stands on: set(hours)                 bulbField(n, ...) -> hundreds of bulbs in a few draw calls
//   heatCol(h) -> the light of a filament at heat h (0 cold, 1 normal, 1.3 overdriven) as a THREE.Color
import * as THREE from 'three';
import { NOISE, patch } from './common.js';

export const HEAT_GLSL = `vec3 heatC(float h){ vec3 a = vec3(1., .07, .012), b = vec3(1., .27, .07), c = vec3(1., .60, .37), d = vec3(1., .85, .73);
  return h < .45 ? mix(a, b, h / .45) : h < 1. ? mix(b, c, (h - .45) / .55) : mix(c, d, clamp((h - 1.) / .4, 0., 1.)); }`;
const hA = [1, 0.07, 0.012], hB = [1, 0.27, 0.07], hC = [1, 0.60, 0.37], hD = [1, 0.85, 0.73], mix3 = (a, b, u) => a.map((v, i) => v + (b[i] - v) * u);
export const heatCol = (h, k = 1) => { const c = h < 0.45 ? mix3(hA, hB, Math.max(0, h) / 0.45) : h < 1 ? mix3(hB, hC, (h - 0.45) / 0.55) : mix3(hC, hD, Math.min(1, (h - 1) / 0.4)); return new THREE.Color(c[0] * k, c[1] * k, c[2] * k); };
/** how much light a filament gives at heat h (1 at normal) */
export const heatLum = (h) => Math.pow(Math.max(0, h), 3.2);

// what the glass mirrors: a dim room and up to three soft windows (set per scene: ROOM.uBd etc.)
export const ROOM = () => ({ uTop: { value: new THREE.Color('#1a0507') }, uLow: { value: new THREE.Color('#050102') },
  uBd: { value: [new THREE.Vector3(-0.75, 0.45, 0.6).normalize(), new THREE.Vector3(0.9, 0.25, 0.35).normalize(), new THREE.Vector3(0.1, 0.9, -0.4).normalize()] },
  uBs: { value: [new THREE.Vector2(0.34, 0.55), new THREE.Vector2(0.10, 0.75), new THREE.Vector2(0.6, 0.3)] },
  uBc: { value: [new THREE.Color(1.5, 1.45, 1.42), new THREE.Color(1.5, 0.22, 0.18), new THREE.Color(0.35, 0.33, 0.32)] } });
const GLASS_FRAG = `uniform vec3 uTop, uLow; uniform vec3 uBd[3]; uniform vec2 uBs[3]; uniform vec3 uBc[3]; uniform float uSoot, uSide, uFade, uRim, uCrack; varying vec3 vN, vW, vP; varying vec4 vLit;
  ${NOISE}
  vec3 room(vec3 d){ vec3 c = mix(uLow, uTop, smoothstep(-.5, .9, d.y)); for (int i = 0; i < 3; i++) { vec3 w = uBd[i]; float k = dot(d, w); if (k < .12) continue; vec3 r = normalize(cross(vec3(0., 1., 0.), w)), u = cross(w, r); vec2 q = vec2(dot(d, r), dot(d, u)) / k / uBs[i]; vec2 a = abs(q);
      float m = smoothstep(1., .90, a.x) * smoothstep(1., .93, a.y); if (i == 0) m *= smoothstep(.03, .07, a.x) * smoothstep(.02, .05, abs(a.y - .34)); c += uBc[i] * m; } return c; }
  void main(){ vec3 V = normalize(cameraPosition - vW), N = normalize(vN) * uSide; if (dot(N, V) < 0.) N = -N; float nv = clamp(dot(N, V), 0., 1.), f = pow(1. - nv, 5.); float F = .045 + .9 * f;
    vec3 c = room(reflect(-V, N)) * F * (uSide > 0. ? 1. : .55);
    // the filament's own ghost in the glass, and the glow the wall catches
    vec3 L = normalize(vLit.xyz - vW); vec3 H = normalize(L + V); float g = pow(max(abs(dot(normalize(vN), H)), 0.), 220.) * (uSide > 0. ? .25 : .9);
    vec3 warm = mix(vec3(1., .27, .10), vec3(1., .66, .46), clamp(vLit.w, 0., 1.)); c += warm * vLit.w * (g * .9 + .010 + .10 * pow(1. - nv, 3.));
    float a = uRim * (.10 * (1. - nv) + .62 * smoothstep(.42, .02, nv)); float so = uSoot * smoothstep(3.6, 8.6, vP.y + 1.2 * vnoise3(vP * .7)) * (.75 + .3 * vnoise3(vP * 2.3)); a = clamp(a + so, 0., .96); c *= 1. - .5 * so; c += warm * vLit.w * so * .012;
    gl_FragColor = vec4(c * uFade, a * uFade); }`;
const glassMat = (U, side, inst) => new THREE.ShaderMaterial({ uniforms: { ...U, uSide: { value: side } }, side: side > 0 ? THREE.FrontSide : THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: `varying vec3 vN, vW, vP; varying vec4 vLit; uniform float uLit; uniform vec3 uLamp; ${inst ? 'attribute float aLit;' : ''} void main(){ vP = position; mat4 M = modelMatrix${inst ? ' * instanceMatrix' : ''}; vN = normalize(mat3(M) * normal); vec4 w = M * vec4(position, 1.); vW = w.xyz; vLit = vec4((M * vec4(uLamp, 1.)).xyz, ${inst ? 'aLit * uLit' : 'uLit'}); gl_Position = projectionMatrix * viewMatrix * w; }`, fragmentShader: GLASS_FRAG });

const spl = (P, n) => new THREE.SplineCurve(P.map((p) => new THREE.Vector2(...p))).getPoints(n).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
export const SHAPES = {
  pear: { prof: [[1.34, 0], [1.38, 0.7], [1.52, 1.6], [1.95, 2.8], [2.58, 4.1], [3.05, 5.4], [3.22, 6.6], [3.06, 7.75], [2.56, 8.7], [1.76, 9.4], [0.85, 9.8], [0.38, 9.98], [0.24, 10.2], [0.15, 10.5], [0.0, 10.62]], lamp: [0, 6.3, 0], stem: 3.5 },
  globe: { prof: [[1.34, 0], [1.40, 0.6], [1.75, 1.4], [2.75, 2.5], [3.65, 4.0], [4.0, 5.6], [3.75, 7.2], [3.0, 8.5], [1.9, 9.3], [0.8, 9.65], [0.3, 9.8], [0.16, 10.15], [0, 10.3]], lamp: [0, 5.6, 0], stem: 3.0 },
  hand: { prof: [[1.34, 0], [1.40, 0.6], [1.72, 1.5], [2.35, 2.7], [2.86, 4.1], [3.06, 5.5], [2.98, 6.7], [2.62, 7.8], [1.98, 8.65], [1.15, 9.2], [0.62, 9.45], [0.40, 9.75], [0.26, 10.3], [0.12, 10.75], [0, 10.85]], lamp: [0, 5.4, 0], stem: 2.4 },
};
export const envelope = (shape = 'pear', n = 96, seg = 80) => new THREE.LatheGeometry(spl(SHAPES[shape].prof, n), seg);

/** a coil of wire along a curve: aS runs 0..1 along it */
export function coilGeo(curve, { turns = 70, R = 0.075, r = 0.017, seg = 14, ring = 7, wobble = 0 } = {}) {
  const n = turns * seg, P = [], Nn = [], S = [], I = [], fr = curve.computeFrenetFrames(Math.min(n, 1500), false), m = fr.tangents.length - 1, at = (u, o) => { const f = u * m, i = Math.min(m - 1, Math.floor(f)), k = f - i, c = curve.getPointAt(u); const b = fr.normals[i].clone().lerp(fr.normals[i + 1], k).normalize(), d = fr.binormals[i].clone().lerp(fr.binormals[i + 1], k).normalize(), a = u * turns * 2 * Math.PI, e = R * (1 + wobble * Math.sin(u * 37)) * Math.min(1, Math.min(u, 1 - u) * turns * 0.8); return o.copy(c).addScaledVector(b, Math.cos(a) * e).addScaledVector(d, Math.sin(a) * e); };
  const p = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), a = new THREE.Vector3(1, 0, 0), b = new THREE.Vector3();
  for (let i = 0; i <= n; i++) { const u = i / n; at(u, p); at(Math.min(1, u + 1e-4), q); if (u > 0.9999) { at(u - 1e-4, t); t.subVectors(p, t); } else t.subVectors(q, p); t.normalize(); a.addScaledVector(t, -a.dot(t)); if (a.lengthSq() < 1e-4) a.crossVectors(t, up); a.normalize(); b.crossVectors(t, a);
    for (let j = 0; j < ring; j++) { const g = j / ring * 2 * Math.PI, x = Math.cos(g), y = Math.sin(g); Nn.push(a.x * x + b.x * y, a.y * x + b.y * y, a.z * x + b.z * y); P.push(p.x + r * (a.x * x + b.x * y), p.y + r * (a.y * x + b.y * y), p.z + r * (a.z * x + b.z * y)); S.push(u); } }
  for (let i = 0; i < n; i++) for (let j = 0; j < ring; j++) { const A = i * ring + j, B = i * ring + (j + 1) % ring; I.push(A, B, A + ring, B, B + ring, A + ring); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I); return g;
}
/** the glowing wire: uHeat the whole coil, uHot (where, how much) a thin spot running hotter, uCut (where, how wide) the break, uDrop how far the broken ends fall */
export const wireMat = (U) => new THREE.ShaderMaterial({ uniforms: U, vertexShader: `attribute float aS; varying float vS; varying vec3 vN, vV; uniform vec2 uCut; uniform float uDrop, uTh; void main(){ vS = aS; vec3 p = position; float d = aS - uCut.x, e = exp(-abs(d) * 7.) * step(.0001, uDrop); p.y -= uDrop * e * e; p.x += sign(d) * uDrop * .45 * e; p += normal * uTh; vec4 mv = modelViewMatrix * vec4(p, 1.); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `${HEAT_GLSL} varying float vS; varying vec3 vN, vV; uniform vec2 uHot, uCut; uniform float uHeat, uGain; void main(){ if (abs(vS - uCut.x) < uCut.y) discard; float q = (vS - uHot.x) * 26.; float h = uHeat * (1. + uHot.y * exp(-q * q)) * mix(.62, 1., smoothstep(0., .07, min(vS, 1. - vS))); float nv = max(dot(normalize(vN), normalize(vV)), 0.); vec3 c = heatC(h) * pow(max(h, 0.), 3.2) * uGain * (.72 + .28 * nv); c += vec3(.050, .046, .045) * (.25 + nv * nv); gl_FragColor = vec4(min(c, vec3(60.)), 1.); }` });
export const wireU = () => ({ uHeat: { value: 1 }, uHot: { value: new THREE.Vector2(0.5, 0) }, uCut: { value: new THREE.Vector2(0.5, -1) }, uDrop: { value: 0 }, uGain: { value: 15 }, uTh: { value: 0 } });

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** the coil's path: an M hung from two hooks, or the hairpin loops of an old carbon lamp */
export const PATHS = {
  pear: () => new THREE.CatmullRomCurve3([V(-1.45, 5.55, 0.1), V(-1.2, 6.35, 0.18), V(-0.86, 7.0, 0.2), V(-0.45, 6.45, 0.26), V(0, 5.95, 0.3), V(0.45, 6.45, 0.26), V(0.86, 7.0, 0.2), V(1.2, 6.35, 0.18), V(1.45, 5.55, 0.1)], false, 'centripetal'),
  hand: () => { const P = []; for (let i = 0; i <= 64; i++) { const u = i / 64, a = (u - 0.5) * 2; const y = 7.6 - 3.9 * Math.pow(Math.abs(a), 1.9) + 1.0 * Math.cos(a * Math.PI * 2.5) * (1 - Math.abs(a)); P.push(V(1.35 * Math.sin(a * Math.PI * 1.55) * (1 - 0.35 * Math.abs(a) ** 3), y - 0.6, 0.62 * Math.cos(a * Math.PI * 1.5) * (1 - Math.abs(a)))); } return new THREE.CatmullRomCurve3(P); },
};

let baseG = null;
function screwGeo() {
  if (baseG) return baseG; const n = 96, m = 90, P = [], I = []; const y0 = -2.62, y1 = -0.35;
  for (let i = 0; i <= m; i++) for (let j = 0; j <= n; j++) { const y = y0 + (y1 - y0) * i / m, a = j / n * 2 * Math.PI, e = Math.min(1, i / 6, (m - i) / 6), r = 1.27 + 0.085 * e * Math.sin(2 * Math.PI * y / 0.40 - a); P.push(r * Math.cos(a), y, -r * Math.sin(a)); }
  for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + 1, c = a + n + 1; I.push(a, b, c, b, c + 1, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return (baseG = g);
}
export const nickel = (o = {}) => new THREE.MeshPhysicalMaterial({ color: '#c9bfb8', metalness: 1, roughness: 0.27, ...o });
export function makeBase() {
  const g = new THREE.Group(), nk = nickel(), mk = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  mk(screwGeo(), nk); mk(new THREE.LatheGeometry([[1.27, -0.36], [1.36, -0.30], [1.40, -0.12], [1.47, 0.06], [1.45, 0.20], [1.37, 0.24]].map((p) => new THREE.Vector2(...p)), 72), nk);
  mk(new THREE.LatheGeometry([[0.45, -3.12], [0.62, -3.02], [1.05, -2.74], [1.26, -2.62]].map((p) => new THREE.Vector2(...p)), 48), new THREE.MeshPhysicalMaterial({ color: '#0a0808', roughness: 0.15, clearcoat: 1 })); mk(new THREE.LatheGeometry([[0, -3.32], [0.30, -3.27], [0.46, -3.12]].map((p) => new THREE.Vector2(...p)), 32), nk); return g;
}

/** one complete bulb */
export function makeBulb({ shape = 'pear', room = ROOM(), base = true, coil = {}, order = 10 } = {}) {
  const S = SHAPES[shape], g = new THREE.Group(), U = { ...room, uLit: { value: 1 }, uLamp: { value: V(...S.lamp) }, uSoot: { value: 0 }, uFade: { value: 1 }, uRim: { value: 1 }, uCrack: { value: 0 } }, geo = envelope(shape), back = new THREE.Mesh(geo, glassMat(U, -1)), front = new THREE.Mesh(geo, glassMat(U, 1)); back.renderOrder = order; front.renderOrder = order + 4; g.add(back, front);
  // the glass stem with its pinch, the lead-in wires, the two hooks
  const sg = new THREE.LatheGeometry(spl([[1.05, 0.05], [0.62, 0.5], [0.42, 1.2], [0.36, S.stem - 0.5], [0.40, S.stem], [0.22, S.stem + 0.25], [0.12, S.stem + 1.1], [0.16, S.stem + 1.35], [0, S.stem + 1.5]], 50), 36), UU = { ...U, uRim: { value: 1.2 } }, sb = new THREE.Mesh(sg, glassMat(UU, -1)), sf = new THREE.Mesh(sg, glassMat(UU, 1)); sb.renderOrder = order + 1; sf.renderOrder = order + 2; const stem = new THREE.Group(); stem.add(sb, sf); g.add(stem);
  const wire = nickel({ roughness: 0.4, color: '#8d8580' }), tube = (P, r) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => V(...p)), false, 'centripetal'), 40, r, 7), wire); stem.add(o); return o; };
  const path = PATHS[shape === 'hand' ? 'hand' : 'pear'](), A = path.getPointAt(0), B = path.getPointAt(1), h = S.stem;
  for (const [E, s] of [[A, -1], [B, 1]]) tube([[0.16 * s, 0.4, 0], [0.18 * s, h - 0.1, 0], [0.30 * s, h + 0.35, 0.02], [E.x * 0.9, E.y - 0.35, E.z], [E.x, E.y + 0.02, E.z]], 0.034);
  if (shape !== 'hand') for (const s of [-1, 1]) tube([[0.05 * s, h + 1.3, 0], [0.35 * s, h + 2.0, 0.08], [0.80 * s, h + 3.42, 0.2], [0.87 * s, h + 3.62, 0.26], [0.92 * s, h + 3.45, 0.2]], 0.020); else tube([[0, h + 1.3, 0], [0.02, h + 2.6, 0.1], [0.05, 6.55, 0.35], [0.1, 6.7, 0.55]], 0.020);
  const wu = wireU(), fil = new THREE.Mesh(coilGeo(path, shape === 'hand' ? { turns: 2, R: 0.0, r: 0.040, seg: 160, ring: 10, ...coil } : { turns: 74, ...coil }), wireMat(wu)); fil.frustumCulled = false; g.add(fil);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), haloMat()); halo.position.set(...S.lamp); halo.renderOrder = order + 3; halo.scale.setScalar(16); g.add(halo);
  const bs = base ? makeBase() : null; if (bs) g.add(bs);
  return { group: g, U, wu, fil, stem, halo, base: bs, glass: [back, front], lamp: V(...S.lamp), path,
    set({ heat = 1, hot = 0, at = 0.62, cut = -1, drop = 0, soot, lit, halo: ha = 1 } = {}) { wu.uHeat.value = heat; wu.uHot.value.set(at, hot); wu.uCut.value.set(at, cut); wu.uDrop.value = drop; const l = lit ?? heatLum(heat); U.uLit.value = Math.min(l, 2.2); if (soot !== undefined) U.uSoot.value = soot; halo.material.uniforms.uC.value.copy(heatCol(heat, 0.055 * l * ha)); halo.visible = l > 0.001; } };
}
export const haloMat = () => new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(0.1, 0.06, 0.04) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2. - 1.; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); vec2 s = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz)); c.xy += position.xy * s; gl_Position = projectionMatrix * c; }',
  fragmentShader: 'varying vec2 vU; uniform vec3 uC; void main(){ float r = length(vU), a = max(0., 1. - r); a = a * a * (.35 + 3.2 * exp(-r * r * 26.)); gl_FragColor = vec4(uC * a, 1.); }' });

// ---------------------------------------------------------------- the hour counter
let digits = null;
function digitTex(red) { const c = document.createElement('canvas'); c.width = 256; c.height = 2560; const x = c.getContext('2d'); x.fillStyle = red ? '#8d0a14' : '#0b0909'; x.fillRect(0, 0, 256, 2560); x.fillStyle = '#fbf4ef'; x.font = '700 232px Gelasio'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; for (let i = 0; i < 10; i++) { x.save(); x.translate(128, i * 256 + 208); x.fillText(String(i), 0, 0); x.restore(); x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(0, i * 256, 256, 3); x.fillStyle = '#fbf4ef'; } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapT = THREE.RepeatWrapping; return t; }
export function rbox(w, h, d, r = 0.2, s = 5) { const S = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; S.moveTo(-a, -h / 2); S.lineTo(a, -h / 2); S.absarc(a, -b, r, -Math.PI / 2, 0); S.lineTo(w / 2, b); S.absarc(a, b, r, 0, Math.PI / 2); S.lineTo(-a, h / 2); S.absarc(-a, b, r, Math.PI / 2, Math.PI); S.lineTo(-w / 2, -b); S.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); const be = Math.min(r * 0.6, d * 0.2), g = new THREE.ExtrudeGeometry(S, { depth: d - 2 * be, bevelEnabled: true, bevelSize: be, bevelThickness: be, bevelOffset: -be, bevelSegments: s, curveSegments: 12 }); g.translate(0, 0, -d / 2 + be); return g; }
export const enamel = (color, o = {}) => patch(new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.08, ...o }), { vHead: 'varying vec3 vQ;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vQ = position;' }, fHead: 'varying vec3 vQ;', frag: { '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n { float n = vnoise3(vQ * 1.7); roughnessFactor *= .8 + .5 * n; diffuseColor.rgb *= .88 + .16 * vnoise3(vQ * .8 + 4.); }' } });
export function engraved(text, w, h, { size = 150, color = '#fbf4ef', spacing = '12px', px = 160 } = {}) { const c = document.createElement('canvas'); c.width = Math.round(w * px); c.height = Math.round(h * px); const x = c.getContext('2d'); x.font = `700 ${size}px Gelasio`; x.letterSpacing = spacing; x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; text.split('\n').forEach((l, i, L) => x.fillText(l, c.width / 2, c.height * (i + 0.5) / L.length)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, depthWrite: false })); m.renderOrder = 2; return m; }
export function makeCounter({ n = 4, color = '#a50d18', label = 'HOURS' } = {}) {
  const g = new THREE.Group(), mk = (geo, m, y = 0, z = 0, x = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  digits ||= [digitTex(false), digitTex(true)]; const wd = 1.72, W = n * wd + 0.5, nk = nickel(), en = enamel(color), blk = new THREE.MeshPhysicalMaterial({ color: '#0b0809', roughness: 0.3, clearcoat: 0.6 });
  // porcelain-black socket, the crimson case, a nickel frame, the drums behind a glass
  mk(new THREE.LatheGeometry([[2.35, -3.4], [2.35, -2.9], [1.98, -2.7], [1.90, -0.95], [2.02, -0.75], [2.02, -0.45], [1.62, -0.38], [1.55, -0.60]].map((p) => new THREE.Vector2(...p)), 72), blk);
  const H = 5.2, cy = -3.35 - H / 2, D = 4.6; const back = mk(rbox(W + 1.9, H, D, 0.55), en, cy, 0); back.name = 'case';
  const fr = new THREE.Shape(), a = W / 2 + 0.28, b = 1.52; fr.moveTo(-a, -b); fr.lineTo(a, -b); fr.lineTo(a, b); fr.lineTo(-a, b); fr.closePath(); const ho = new THREE.Path(), a2 = W / 2 - 0.02, b2 = 1.20; ho.moveTo(-a2, -b2); ho.lineTo(-a2, b2); ho.lineTo(a2, b2); ho.lineTo(a2, -b2); ho.closePath(); fr.holes.push(ho); const wy = cy + 0.55, fz = D / 2; mk(new THREE.ExtrudeGeometry(fr, { depth: 0.50, bevelEnabled: true, bevelSize: 0.09, bevelThickness: 0.09, bevelSegments: 4 }), nickel({ color: '#7d746f', roughness: 0.36 }), wy, fz - 0.02);
  mk(new THREE.BoxGeometry(W, 2.44, 0.05), new THREE.MeshBasicMaterial({ color: '#020101' }), wy, fz + 0.005);
  // the window shows a shallow slice of each drum: a curved strip
  const drums = []; for (let i = 0; i < n; i++) { const R = 2.0, th = 0.62, geo = new THREE.CylinderGeometry(R, R, wd - 0.10, 40, 1, true, -th, 2 * th); geo.rotateZ(Math.PI / 2); const uv = geo.attributes.uv, ps = geo.attributes.position; for (let k = 0; k < uv.count; k++) { const y = ps.getY(k), z = Math.sqrt(Math.max(0, R * R - y * y)); ps.setZ(k, z); uv.setXY(k, (ps.getX(k) + (wd - 0.10) / 2) / (wd - 0.10), Math.atan2(y, z)); } geo.computeVertexNormals(); const nn = geo.attributes.normal; for (let k = 0; k < nn.count; k++) nn.setXYZ(k, 0, ps.getY(k) / R, ps.getZ(k) / R);
    const m = new THREE.MeshPhysicalMaterial({ map: digits[0].clone(), roughness: 0.55, side: THREE.DoubleSide, emissive: '#ffffff', emissiveIntensity: 0.32 }); m.map.needsUpdate = true; m.emissiveMap = m.map; const o = mk(geo, m, wy, fz - 1.56, (i - (n - 1) / 2) * wd); o.scale.z = 1; drums.push(o); }
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.05, 2.38), new THREE.MeshPhysicalMaterial({ color: '#000', transparent: true, opacity: 0.10, roughness: 0.03, clearcoat: 1, envMapIntensity: 1.3 })); gl.position.set(0, wy, fz + 0.52); gl.renderOrder = 3; g.add(gl);
  if (label) { const l = engraved(label, 5.0, 0.95, label.length > 6 ? { size: 92, spacing: '6px' } : { size: 118, spacing: '30px' }); l.position.set(0, cy - H / 2 + 0.92, fz + 0.012); g.add(l); }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const s = mk(new THREE.SphereGeometry(0.20, 20, 12), nk, cy + sy * (H / 2 - 0.55), fz - 0.02, sx * (W / 2 + 0.55)); s.scale.z = 0.5; }
  return { group: g, drums, W: W + 1.9, H, cy, wy, fz, set(v) { let carry = 0; for (let i = n - 1; i >= 0; i--) { const p = Math.pow(10, n - 1 - i), d = v / p; let x; if (i === n - 1) x = d; else { const lo = v % p; carry = Math.max(0, lo - (p - 1)); x = Math.floor(d) + carry; } const k = ((x % 10) + 10) % 10, m = drums[i].material.map; m.matrixAutoUpdate = false; m.matrix.setUvTransform(0, 1 - (k + 0.5) / 10, 1, 0.088, 0, 0, 0); } } };
}

// ---------------------------------------------------------------- many bulbs at once (test wall, factory belt, shop): glass, wire, base and halo, instanced; lit per bulb
export function bulbField(n, { shape = 'pear', room = ROOM(), glass = true, seg = 26, order = 10, gain = 15 } = {}) {
  const g = new THREE.Group(), geo = envelope(shape, 26, seg), S = SHAPES[shape], lit = new Float32Array(n).fill(1), hot = new Float32Array(n).fill(1); const U = { ...room, uLit: { value: 1 }, uLamp: { value: V(...S.lamp) }, uSoot: { value: 0 }, uFade: { value: 1 }, uRim: { value: 1 }, uCrack: { value: 0 } };
  const inst = (gg, m, ro) => { const o = new THREE.InstancedMesh(gg, m, n); o.frustumCulled = false; o.renderOrder = ro; g.add(o); return o; }; const aLit = new THREE.InstancedBufferAttribute(lit, 1), aHot = new THREE.InstancedBufferAttribute(hot, 1); const L = [];
  if (glass) { const g1 = geo.clone(); g1.setAttribute('aLit', aLit); L.push(inst(g1, glassMat(U, -1, true), order), inst(g1, glassMat(U, 1, true), order + 4)); }
  const wg = coilGeo(PATHS.pear(), { turns: 26, R: 0.10, r: 0.042, seg: 7, ring: 4 }); wg.setAttribute('aLit', aHot); L.push(inst(wg, new THREE.ShaderMaterial({ uniforms: { uGain: { value: gain } }, vertexShader: 'attribute float aLit; varying float vH; void main(){ vH = aLit; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: `${HEAT_GLSL} varying float vH; uniform float uGain; void main(){ gl_FragColor = vec4(heatC(vH) * pow(max(vH, 0.), 3.2) * uGain + vec3(.02), 1.); }` }), 0));
  const bg = new THREE.LatheGeometry([[0, -3.3], [0.45, -3.1], [1.26, -2.62], [1.33, -2.4], [1.20, -2.2], [1.34, -2.0], [1.20, -1.8], [1.34, -1.6], [1.20, -1.4], [1.34, -1.2], [1.20, -1.0], [1.34, -0.8], [1.24, -0.5], [1.42, -0.2], [1.45, 0.2]].map((p) => new THREE.Vector2(...p)), 24); const bm = inst(bg, nickel({ roughness: 0.32 }), 0); bm.castShadow = true; L.push(bm);
  const hg = new THREE.PlaneGeometry(1, 1); hg.setAttribute('aLit', aHot); const hm = new THREE.ShaderMaterial({ uniforms: { uS: { value: 15 }, uK: { value: 0.055 }, uLamp: { value: V(...S.lamp) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float aLit; varying float vH; varying vec2 vU; uniform float uS; uniform vec3 uLamp; void main(){ vH = aLit; vU = uv * 2. - 1.; vec4 c = modelViewMatrix * instanceMatrix * vec4(uLamp, 1.); float s = length((modelMatrix * instanceMatrix)[0].xyz); c.xy += position.xy * s * uS * step(.01, aLit); gl_Position = projectionMatrix * c; }', fragmentShader: `${HEAT_GLSL} varying float vH; varying vec2 vU; uniform float uK; void main(){ float r = length(vU), a = max(0., 1. - r); a = a * a * (.35 + 3.2 * exp(-r * r * 26.)); gl_FragColor = vec4(heatC(vH) * pow(max(vH, 0.), 3.2) * uK * a, 1.); }` }); L.push(inst(hg, hm, order + 3));
  return { group: g, U, halo: hm.uniforms, n, bases: bm, setAt(i, m) { for (const o of L) o.setMatrixAt(i, m); }, heat(i, h) { hot[i] = h; lit[i] = Math.min(2.2, heatLum(h)); }, commit(mats = true) { if (mats) for (const o of L) o.instanceMatrix.needsUpdate = true; aLit.needsUpdate = aHot.needsUpdate = true; } };
}

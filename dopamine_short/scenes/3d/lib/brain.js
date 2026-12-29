// scenes/3d/lib/brain.js -- a real human brain (tools/brain.py, from a 100-micron scan of a donor's brain, CC0): its folded surface with the vessels that run in
// the grooves, and a level that sinks through it and shows the fresh cut at every height, down to the two dark patches in the midbrain.
// Units: cm; x to the person's left, y up, z to the front; the origin is the anterior commissure, about the middle of the brain.
import * as THREE from 'three';
import { NOISE } from './common.js';
import { makeEnv } from './env.js';
import { sunlight } from './people.js';
import { V3, mesh, mix, sm, lin } from './common.js';
import { surf, steel, lathe } from './props.js';

const bin = async (n) => { const J = await (await fetch(`/assets/brain/${n}.json`)).json(), B = await (await fetch(`/assets/brain/${n}.bin`)).arrayBuffer(), T = { float32: Float32Array, uint32: Uint32Array, int16: Int16Array, uint8: Uint8Array }, o = {}; for (const [k, m] of Object.entries(J.arrays)) o[k] = new T[m.type](B, m.off, m.len); return o; };
const tex = async (u, srgb) => { const t = await new THREE.TextureLoader().loadAsync(u); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; return t; };
export { tex };

const RAMP = (R) => `vec3 flesh(float n){ vec3 c = vec3(${R[0].slice(1).join(',')}); ${R.slice(1).map((r, i) => `c = mix(c, vec3(${r.slice(1).join(',')}), clamp((n - ${R[i][0].toFixed(3)}) / ${(r[0] - R[i][0]).toFixed(3)}, 0., 1.));`).join(' ')} return pow(c, vec3(2.2)); }`;
const SNF = (P) => `float nigra(vec3 m){ float x = abs(m.x), d = 99.; vec2 q = vec2(x, m.y); ${P.slice(0, -1).map((a, i) => { const b = P[i + 1]; return `{ vec2 a = vec2(${a[0].toFixed(2)}, ${a[1].toFixed(2)}), e = vec2(${(b[0] - a[0]).toFixed(2)}, ${(b[1] - a[1]).toFixed(2)}); float u = clamp(dot(q - a, e) / dot(e, e), 0., 1.); d = min(d, length(q - a - u * e) - 2.3 * pow(sin(3.1416 * ((${i}. + u) / ${P.length - 1}. * .86 + .07)), .6)); }`; }).join(' ')}
    return smoothstep(.55, -.75, d) * smoothstep(-19.5, -17., m.z) * smoothstep(-6.5, -9., m.z); }`;

/** the brain: { group, U } with U.uCut (cm: everything above is gone), U.uFine (0..1: the sharp section at the level of the dark patches) */
let ONE = null;
export async function loadBrain() {
  if (ONE) return ONE; const [B, S, J, vol, ax, axn] = await Promise.all([bin('brain'), bin('vessels'), fetch('/assets/brain/vol.json').then((r) => r.json()), fetch('/assets/brain/vol.bin').then((r) => r.arrayBuffer()), tex('/assets/brain/axial.webp', true), tex('/assets/brain/axial_n.webp', false)]);
  const [w, h, d] = J.dim, T = new THREE.Data3DTexture(new Uint8Array(vol), w, h, d); T.format = THREE.RedFormat; T.type = THREE.UnsignedByteType; T.minFilter = T.magFilter = THREE.LinearFilter; T.unpackAlignment = 1; T.needsUpdate = true; return (ONE = { B, S, J, T, ax, axn });
}
export async function makeBrain({ gloss = 1 } = {}) {
  const { B, S, J, T, ax, axn } = await loadBrain(), [w, h, d] = J.dim, U = { uCut: { value: 99 }, uFine: { value: 0 }, uGlow: { value: 0 }, uVol: { value: T }, uAx: { value: ax }, uAxN: { value: axn }, uCor: { value: V3(...J.corner) }, uDim: { value: V3(w, h, d).multiplyScalar(J.step) }, uTint: { value: 1 } };
  const VOL = `uniform highp sampler3D uVol; uniform vec3 uCor, uDim; float scan(vec3 m){ return texture(uVol, (m - uCor) / uDim).r * 1.8; } ${RAMP(J.ramp)} ${SNF(J.sn)}`, group = new THREE.Group();
  // the surface
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(B.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(B.nor, 3, true)); g.setAttribute('aB', new THREE.BufferAttribute(Uint8Array.from({ length: B.ao.length * 3 }, (_, i) => [B.ao, B.near, B.dep][i % 3][Math.floor(i / 3)]), 3, true)); g.setIndex(new THREE.BufferAttribute(B.tri, 1));
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .40, metalness: 0, clearcoat: .35 * gloss, clearcoatRoughness: .28, side: THREE.DoubleSide, envMapIntensity: .9 });
  m.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 aB; varying vec3 vB, vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = aB; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n uniform float uCut, uTint; varying vec3 vB, vP; float gAo; float hB;
      vec3 bumpB(vec3 p, vec3 n, float h){ vec3 sx = dFdx(p), sy = dFdy(p), r1 = cross(sy, n), r2 = cross(n, sx); float d = dot(sx, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(d) * n - g + 1e-9 * n); }`)
      .replace('#include <color_fragment>', `if (vP.y > uCut) discard;
        { float fw = length(fwidth(vP)), a = vnoise3(vP * 1.1), b = vnoise3(vP * 4.3 + 3.), c = vnoise3(vP * 15.), dep = vB.z; gAo = vB.x; float groove = smoothstep(.05, .42, dep);
          vec3 crown = mix(vec3(.75, .545, .49), vec3(.81, .625, .565), a), deep = vec3(.47, .205, .185); vec3 col = mix(crown, deep, .85 * groove); col *= .93 + .14 * b;
          // capillaries: a fine red net that thins out on the crowns
          float n1 = abs(vnoise3(vP * 5.2 + 2.6 * vnoise3(vP * 3.1)) - .5), n2 = abs(vnoise3(vP * 11. + 9. + 2. * b) - .5), k = smoothstep(.10, .02, fw); float net = smoothstep(.030, .004, n1) * .55 + smoothstep(.030, .006, n2) * .30; col = mix(col, vec3(.42, .085, .075), net * k * (.55 + .45 * groove));
          diffuseColor.rgb = col * col * 1.12 * uTint; hB = .010 * (b - .5) + .0035 * k * (c - .5); if (!gl_FrontFacing) diffuseColor.rgb = vec3(.115, .030, .026); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = .36 + .16 * vnoise3(vP * 3.) + .2 * (1. - gAo);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpB(-vViewPosition, normal, hB);')
      .replace('#include <aomap_fragment>', '{ float a = pow(gAo, .8), n = vB.y; vec3 c = pow(vec3(a), vec3(.75, 1.15, 1.2)); reflectedLight.indirectDiffuse *= c; reflectedLight.directDiffuse *= mix(vec3(1.), c, .55); float sp = a * a * n; reflectedLight.indirectSpecular *= sp; reflectedLight.directSpecular *= mix(.25, 1., sp); clearcoatSpecularIndirect *= sp; clearcoatSpecularDirect *= mix(.1, 1., sp); }'); };
  m.customProgramCacheKey = () => 'brain'; const surf = new THREE.Mesh(g, m); surf.castShadow = surf.receiveShadow = true; const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); dm.onBeforeCompile = (s) => { s.uniforms.uCut = U.uCut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vY = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying float vY; uniform float uCut;').replace('void main() {', 'void main() { if (vY > uCut) discard;'); }; surf.customDepthMaterial = dm; group.add(surf);
  // the vessels
  { const n = S.rad.length, K = 7, P = [], N = [], I = [], C = [], R = []; let o = 0; const q = (i) => V3(S.pos[i * 3], S.pos[i * 3 + 1], S.pos[i * 3 + 2]); for (const L of S.len) { let u = V3(.3, .8, .5); for (let i = 0; i < L; i++) { const p = q(o + i), t = q(o + Math.min(L - 1, i + 1)).sub(q(o + Math.max(0, i - 1))).normalize(); u = u.addScaledVector(t, -u.dot(t)).normalize(); const v = V3().crossVectors(t, u); for (let k = 0; k < K; k++) { const a = k / K * 6.2832, e = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(v, Math.sin(a)); N.push(e.x, e.y, e.z); e.multiplyScalar(S.rad[o + i]).add(p); P.push(e.x, e.y, e.z); C.push(S.kind[o + i]); if (i) { const b = (o + i) * K, k2 = (k + 1) % K; I.push(b - K + k, b - K + k2, b + k, b - K + k2, b + k2, b + k); } } } o += L; }
    const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); vg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); vg.setAttribute('aK', new THREE.Float32BufferAttribute(C, 1)); vg.setIndex(I); const vm = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: .32, clearcoat: .4, clearcoatRoughness: .25, side: THREE.DoubleSide }); vm.onBeforeCompile = (s) => { s.uniforms.uCut = U.uCut; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute float aK; varying float vK; varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vK = aK; vP = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n uniform float uCut; varying float vK; varying vec3 vP;`).replace('#include <color_fragment>', 'if (vP.y > uCut) discard; diffuseColor.rgb = mix(vec3(.36, .030, .024), vec3(.100, .024, .040), vK) * (.8 + .4 * vnoise3(vP * 6.));'); }; const v = new THREE.Mesh(vg, vm); v.castShadow = v.receiveShadow = true; v.customDepthMaterial = dm; group.add(v); }
  // the cut: a sheet at the height uCut that shows what the scan holds there; near the level of the patches the sharp slice takes over
  const cm = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: .46, clearcoat: .30, clearcoatRoughness: .35, side: THREE.DoubleSide, envMapIntensity: .8 });
  cm.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n ${VOL} varying vec3 vP; uniform float uCut, uFine, uGlow; uniform sampler2D uAx, uAxN; float gH; vec3 gN; float gF, gSn; vec4 gA;
      vec3 bumpC(vec3 p, vec3 n, float h){ vec3 sx = dFdx(p), sy = dFdy(p), r1 = cross(sy, n), r2 = cross(n, sx); float d = dot(sx, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(d) * n - g + 1e-9 * n); }`)
      .replace('#include <color_fragment>', `vec3 mm = vec3(-vP.x, vP.z, uCut) * 10.; float n = scan(mm); gSn = nigra(mm); vec2 uv = vec2((mm.x + 73.) / 146., (mm.y + 107.) / 184.); gA = texture2D(uAx, uv); gF = uFine; float cov = mix(max(n / .46, gSn * 1.2), gA.a * 2., gF); if (cov < 1.) discard;
        { float f1 = vnoise(vP.xz * 2.9), f2 = vnoise(vP.xz * 17.); vec3 c = flesh(n + (f2 - .5) * .05) * (.93 + .14 * f1); c = mix(c, vec3(.008, .005, .005), gSn * (.80 + .18 * f2)); c = mix(c, gA.rgb, gF); diffuseColor.rgb = c * .92; gH = .035 * smoothstep(.40, .80, n) + .012 * n + .003 * f2;
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.55, .75, 1.5) + vec3(.006, .020, .055), gSn * uGlow * .8); }`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n { vec3 a = bumpC(-vViewPosition, normal, gH); vec3 t = texture2D(uAxN, uv).xyz * 2. - 1.; vec3 b = normalize((viewMatrix * vec4(normalize(vec3(-t.x, t.z * 1.6, -t.y)), 0.)).xyz); normal = normalize(mix(a, b, gF)); }')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += vec3(.02, .10, .34) * gSn * uGlow;'); };
  cm.customProgramCacheKey = () => 'brain-cut'; const cap = new THREE.Mesh(new THREE.PlaneGeometry(14.6, 18.4).rotateX(-Math.PI / 2).translate(0, 0, -1.5), cm); cap.receiveShadow = true; cap.castShadow = false; group.add(cap);
  const set = (y, fine = 0) => { U.uCut.value = y; U.uFine.value = fine; cap.position.y = 0; cap.visible = y < 8.6; if (cap.visible) { cap.position.y = y; } };
  set(99); return { group, U, set, surf, cap };
}

/** shots: brain (it turns, whole), inside + patches (one dive: the level sinks to the midbrain, then the camera goes down to the two dark patches) */
export async function buildBrain(X) {
  const { renderer, C, spline, st, en, A } = X, scene = new THREE.Scene(); scene.background = new THREE.Color('#2b2f32'); scene.environment = makeEnv(renderer, { top: '#8f979d', mid: '#4c5155', low: '#232425', boxes: [[[-.75, .45, .6], .5, '#fff6ea', 3.2], [[.9, .3, .1], .35, '#e8eef6', 1.4], [[.2, .9, -.4], .4, '#ffffff', 2.2]] }); scene.environmentIntensity = .7;
  const key = sunlight('#fff3e4', 2.6, [-22, 34, 26], [0, 0, 0], 13, 2048, 90), rim = sunlight('#e9f0fb', 1.8, [24, 20, -24], [0, 0, 0], 12, 0); key.shadow.radius = 5; scene.add(key, key.target, rim, rim.target); const B = await makeBrain(); scene.add(B.group);
  const bench = mesh(new THREE.CylinderGeometry(120, 120, 1, 96), surf('#6f7274', { kind: 'plaster', rough: .9, bump: .2, k: 2 }), false); bench.position.y = -14.5; scene.add(bench); scene.fog = new THREE.Fog('#2b2f32', 60, 150);
  const st1 = steel({ rough: .4 }), stand = new THREE.Group(); stand.add(mesh(lathe([[0, 0], [5.2, 0], [5.2, .5], [5.0, .8], [1.1, 1.0], [.45, 1.6], [.38, 3], [.38, 8.6]], 96), st1)); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5, c = new THREE.CatmullRomCurve3([V3(0, 6.4, 0), V3(Math.sin(a) * 1.6, 7.0, Math.cos(a) * 1.6), V3(Math.sin(a) * 3.0, 8.4, Math.cos(a) * 3.0), V3(Math.sin(a) * 3.7, 9.9, Math.cos(a) * 3.7)]); stand.add(mesh(new THREE.TubeGeometry(c, 30, .16, 12), st1)); } stand.position.set(0, -14, -2.2); scene.add(stand);
  { const q = mesh(new THREE.CircleGeometry(2.6, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2a0d0b', roughness: .8 }), false); q.position.set(0, -4.2, -2.6); B.group.add(q); }
  const T1 = st('inside'), T2 = st('patches'), LV = -1.15, K = [[T1, 30, 24, 40, 0, .5, -1.2, 25], [T1 + .8, 23, 33, 33, 0, .3, -1.4, 25], [T2 - .2, 9, 41, 15, 0, -.6, -1.7, 24], [T2 + 1.05, 2.2, 31, 4.5, 0, LV, -1.9, 22], [T2 + 2.4, 0, 19.5, .9, 0, LV, -1.93, 21], [en('patches'), -.5, 16.2, .5, -.10, LV, -1.95, 21]];
  const level = (t) => { const u = lin(t, T1 + .10, T2 + .02), e = u * u * (3 - 2 * u); return mix(8.9, LV, e); };
  return { scene, B, cam: (s, t) => { if (X.Q.get('bc')) return C(...X.Q.get('bc').split(',').map(Number)); if (s === 'brain') { const u = lin(t, st('brain'), en('brain')), a = .95 - .55 * u; return C(Math.sin(a) * (58 - 7 * u), 15 + 2 * u, Math.cos(a) * (58 - 7 * u), 0, .4, -1.2, 29.5); } return spline(t, K); },
    up: (s, t) => { if (s === 'brain') B.set(99); else { const y = level(t); B.set(y, sm(t, T2 + .02, T2 + .5)); } B.U.uGlow.value = 0; },
    look: (s, t, c) => ({ exposure: 1.12, bloom: .04, dof: s === 'brain' ? { focus: c.pos.length() - 6, range: 9, max: 3 } : { focus: c.pos.distanceTo(V3(0, level(t), -1.9)), range: 7, max: 3 } }), blur: () => 2 };
}

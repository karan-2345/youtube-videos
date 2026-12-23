// scenes/3d/lib/organs.js -- a heart that beats (sculpted: two ventricles, two atria, the aorta with its arch and
// branches, the pulmonary trunk, the venae cavae, coronary arteries over a fat-streaked muscle), and a stomach with
// the first loops of gut that churns and bubbles. Built in the glass figure's rest space (metres, facing +z).
import * as THREE from 'three';
import { ellipsoid, roundCone, capsule, smin, smax, meshSDF } from './sdf.js';
import { NOISE, mulberry } from './common.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const HEART_C = [0.014, 1.232, 0.034];

// ---------------------------------------------------------------- the heart (local units: 1 = 0.1 m, centre at 0)
const vent = roundCone([-0.05, 0.12, -0.02], [0.24, -0.5, 0.18], 0.36, 0.13);          // left and right ventricles: a leaning cone
const rvent = roundCone([-0.2, 0.05, 0.1], [0.12, -0.42, 0.22], 0.25, 0.1);
const latr = ellipsoid([0.2, 0.37, -0.16], [0.21, 0.16, 0.18]), lapp = ellipsoid([0.31, 0.31, 0.02], [0.11, 0.075, 0.12]);
const ratr = ellipsoid([-0.31, 0.29, 0.02], [0.17, 0.22, 0.2]), rapp = ellipsoid([-0.2, 0.36, 0.17], [0.13, 0.085, 0.08]);
const arc = (pts, r0, r1) => { const f = []; for (let i = 0; i < pts.length - 1; i++) { const u = i / (pts.length - 1), v = (i + 1) / (pts.length - 1); f.push(roundCone(pts[i], pts[i + 1], r0 + (r1 - r0) * u, r0 + (r1 - r0) * v)); } return f; };
const curve = (P, n) => new THREE.CatmullRomCurve3(P.map((p) => V3(...p))).getPoints(n).map((p) => p.toArray());
const AORTA = arc(curve([[-0.04, 0.3, 0.02], [-0.09, 0.52, 0.06], [-0.06, 0.72, 0.03], [0.08, 0.81, -0.08], [0.19, 0.7, -0.2], [0.2, 0.42, -0.29]], 14), 0.115, 0.085);
const BRANCH = [[-0.05, 0.75, 0.0, -0.13, 1.0, 0.0], [0.04, 0.79, -0.05, 0.03, 1.04, -0.06], [0.12, 0.78, -0.12, 0.17, 1.02, -0.13]].map((b) => capsule(b.slice(0, 3), b.slice(3), 0.036));
const PULM = arc(curve([[0.02, 0.22, 0.24], [0.07, 0.42, 0.22], [0.12, 0.56, 0.08], [0.2, 0.58, -0.08]], 9), 0.1, 0.075);
const PULML = capsule([0.13, 0.57, 0.02], [0.44, 0.53, -0.1], 0.056), PULMR = capsule([0.1, 0.55, 0.0], [-0.4, 0.5, -0.14], 0.054);
const SVC = capsule([-0.3, 0.38, -0.02], [-0.27, 0.86, -0.02], 0.07), IVC = capsule([-0.29, 0.18, -0.08], [-0.24, -0.38, -0.14], 0.07);
const min = Math.min;

function muscle(x, y, z) {
  let d = smin(vent(x, y, z), rvent(x, y, z), 0.1);
  // the groove between the ventricles, where the main coronary artery runs
  const g = x - 0.02 - 0.42 * (0.12 - y) + 0.1 * z;
  d += 0.028 * Math.exp(-(g * g) / 0.0022) * (z > -0.1 ? 1 : 0) * (y < 0.2 ? 1 : 0);
  return d;
}
function atria(x, y, z) {
  let d = smin(smin(latr(x, y, z), lapp(x, y, z), 0.05), smin(ratr(x, y, z), rapp(x, y, z), 0.05), 0.04);
  if (d < 0.05 && d > -0.05) d += 0.008 * Math.sin(x * 60 + y * 25) * Math.sin(z * 55 + x * 9);     // the crinkled ears
  return d;
}
function vessels(x, y, z) {
  let d = 1e9;
  for (const f of AORTA) d = min(d, f(x, y, z));
  for (const f of BRANCH) d = smin(d, f(x, y, z), 0.03);
  let p = 1e9; for (const f of PULM) p = min(p, f(x, y, z));
  p = smin(smin(p, PULML(x, y, z), 0.05), PULMR(x, y, z), 0.05);
  return [d, p, min(SVC(x, y, z), IVC(x, y, z))];
}
function core(x, y, z) {
  const m = muscle(x, y, z), a = atria(x, y, z), v = vessels(x, y, z);
  return smin(smin(m, a, 0.035), smin(min(v[0], v[1]), v[2], 0.02), 0.03);
}
// coronary arteries: paths dropped onto the muscle, as thin raised tubes
function project(p) { const e = 0.004; for (let i = 0; i < 10; i++) { const d = core(p.x, p.y, p.z); if (Math.abs(d) < 1e-3) break; const g = V3(core(p.x + e, p.y, p.z) - core(p.x - e, p.y, p.z), core(p.x, p.y + e, p.z) - core(p.x, p.y - e, p.z), core(p.x, p.y, p.z + e) - core(p.x, p.y, p.z - e)).normalize(); p.addScaledVector(g, -d); } return p; }
function coronaries() {
  const r = mulberry(5), T = [], root = (y) => 0.02 + 0.42 * (0.12 - y);
  const lad = []; for (let i = 0; i <= 14; i++) { const y = 0.2 - i * 0.05; lad.push(V3(root(y) + 0.012 * Math.sin(i * 1.7), y, 0.5)); }
  T.push([lad, 0.02, 0.009]);
  for (let k = 0; k < 7; k++) { const s = k % 2 ? 1 : -1, i0 = 1 + k * 1.6 | 0, a = lad[i0].clone(), pts = [a]; for (let j = 1; j < 7; j++) pts.push(V3(a.x + s * (0.05 * j) + 0.012 * (r() - 0.5), a.y - 0.035 * j - 0.05 * j * j * 0.05, 0.5 - 0.05 * j)); T.push([pts, 0.013, 0.004]); }
  const rca = []; for (let i = 0; i <= 10; i++) { const a = i / 10; rca.push(V3(-0.08 - 0.36 * Math.sin(a * 1.6), 0.24 - 0.42 * a * a, 0.42 - 0.5 * a)); }
  T.push([rca, 0.019, 0.009]);
  const cx = []; for (let i = 0; i <= 8; i++) { const a = i / 8; cx.push(V3(0.06 + 0.36 * Math.sin(a * 1.6), 0.22 - 0.1 * a, 0.36 - 0.6 * a)); }
  T.push([cx, 0.016, 0.007]);
  return T.map(([pts, r0, r1]) => { pts.forEach(project); const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, pts.length * 5, 1, 7); const p = g.attributes.position, uv = g.attributes.uv, q = V3(), v = V3();
    for (let i = 0; i < p.count; i++) { const u = uv.getX(i); c.getPointAt(Math.min(1, u), q); v.fromBufferAttribute(p, i).sub(q).multiplyScalar(r0 + (r1 - r0) * u).add(q); p.setXYZ(i, v.x, v.y, v.z); }
    g.deleteAttribute('uv'); return g; });
}

const HEART_V = `
  attribute vec3 aKind; varying vec3 vN, vV, vP, vK; uniform float uSq, uAt;
  void main(){
    vec3 p = position, n = normal; vK = aKind; vP = position;
    float base = smoothstep(0.32, -0.45, p.y);
    // the squeeze: the ventricles shorten towards the base, narrow and wring a little; the atria answer just before
    float s = uSq * base * (1. - aKind.y);
    float a = 0.22 * s * (0.3 - p.y);
    p.xz = mat2(cos(a), -sin(a), sin(a), cos(a)) * p.xz;
    p.xz *= 1. - 0.13 * s; p.y += 0.12 * s * (0.3 - p.y);
    p += n * (0.03 * uSq * aKind.y * smoothstep(0.2, 0.6, p.y) - 0.035 * uAt * aKind.x);
    vec4 w = modelMatrix * vec4(p, 1.); vN = normalize(mat3(modelMatrix) * n); vV = cameraPosition - w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w; }`;
const HEART_F = `
  varying vec3 vN, vV, vP, vK; uniform float uGlow, uA; uniform vec3 uKey, uKey2; ${NOISE}
  void main(){
    vec3 N = normalize(vN), V = normalize(vV);
    vec3 q = vP * 46.; float b0 = vnoise3(q);
    N = normalize(N - 0.32 * vec3(vnoise3(q + vec3(.4, 0., 0.)) - b0, vnoise3(q + vec3(0., .4, 0.)) - b0, vnoise3(q + vec3(0., 0., .4)) - b0));
    // muscle fibres winding round the ventricles, streaks of ivory fat along the grooves, paler vessels
    float fibre = vnoise3(vec3(vP.x * 9. + vP.y * 16., vP.y * 60. - vP.x * 34., vP.z * 20.));
    float fat = smoothstep(0.52, 0.78, vnoise3(vP * 7. + 3.) + 0.22 * smoothstep(0.02, 0.2, vP.y) - 0.1);
    vec3 col = mix(vec3(0.30, 0.036, 0.026), vec3(0.50, 0.085, 0.055), fibre);
    col = mix(col, vec3(0.72, 0.47, 0.3), fat * 0.75 * (1. - vK.y) * (1. - vK.x * 0.6));
    col = mix(col, vec3(0.36, 0.07, 0.065) * (0.8 + 0.4 * fibre), vK.x);
    col = mix(col, vec3(0.50, 0.16, 0.11) * (0.85 + 0.3 * fibre), vK.y);
    col = mix(col, vec3(0.55, 0.03, 0.02), vK.z);
    float ndl = dot(N, normalize(uKey)), wrap = max((ndl + 0.35) / 1.35, 0.), nd2 = max(dot(N, normalize(uKey2)), 0.);
    float f = pow(1. - max(dot(N, V), 0.), 3.);
    vec3 H = normalize(normalize(uKey) + V), H2 = normalize(normalize(uKey2) + V);
    float sp = pow(max(dot(N, H), 0.), 70.) * 1.1 + pow(max(dot(N, H2), 0.), 40.) * 0.35;        // wet
    vec3 c = col * (0.16 + 1.5 * wrap + 0.5 * nd2) + vec3(1., 0.93, 0.85) * sp + vec3(0.9, 0.32, 0.2) * f * 0.35;
    c += col * vec3(1.3, 0.6, 0.4) * uGlow * (0.5 + 1.2 * f);
    gl_FragColor = vec4(c * uA, 1.);
  }`;

export function buildHeart({ h = 0.017 } = {}) {
  const surf = meshSDF(core, [[-0.62, -0.72, -0.5], [0.56, 1.1, 0.5]], h);
  const kind = (g, cor) => { const p = g.attributes.position, k = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), m = muscle(x, y, z), a = atria(x, y, z), v = vessels(x, y, z), w = min(v[0], v[1], v[2]);
    const am = 1 / (1 + Math.exp((a - Math.min(m, w)) / 0.012)), vm = 1 / (1 + Math.exp((w - Math.min(m, a)) / 0.012)); k[i * 3] = am; k[i * 3 + 1] = vm; k[i * 3 + 2] = cor; } g.setAttribute('aKind', new THREE.BufferAttribute(k, 3)); return g; };
  const parts = [kind(surf, 0)];
  for (const c of coronaries()) parts.push(kind(c, 1));
  const geo = mergeGeometries(parts.map((g) => { const n = g.index ? g : g; return n; }));
  const U = { uSq: { value: 0 }, uAt: { value: 0 }, uGlow: { value: 0 }, uA: { value: 1 }, uKey: { value: V3(-0.5, 0.7, 0.7) }, uKey2: { value: V3(0.9, 0.1, 0.2) } };
  const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U, vertexShader: HEART_V, fragmentShader: HEART_F }));
  mesh.scale.setScalar(0.1); mesh.position.set(...HEART_C); mesh.frustumCulled = false;
  return { mesh, U };
}

/** The squeeze at `s` seconds after a beat: the atria, then the ventricles (a quick push and a slower release). */
export function squeeze(s, per) {
  const v = (x) => (x < 0 ? 0 : x < 0.11 ? Math.sin(x / 0.11 * Math.PI / 2) : x < 0.24 ? 1 : x < 0.5 ? 0.5 + 0.5 * Math.cos((x - 0.24) / 0.26 * Math.PI) : 0);
  const a = (x) => (x > per - 0.17 ? Math.sin((x - per + 0.17) / 0.17 * Math.PI) : 0);
  return { sq: v(s), at: a(s) };
}

// ---------------------------------------------------------------- stomach and gut
const ST = arc(curve([[0.0, 1.215, -0.01], [0.012, 1.178, 0.0], [0.058, 1.165, 0.012], [0.072, 1.118, 0.024], [0.052, 1.068, 0.036], [0.008, 1.052, 0.038], [-0.03, 1.066, 0.03]], 16), 0.011, 0.011);
const ST_R = [0.0075, 0.0085, 0.014, 0.027, 0.034, 0.038, 0.04, 0.041, 0.04, 0.037, 0.033, 0.029, 0.026, 0.022, 0.018, 0.014, 0.011];
function buildST() { const P = curve([[0.0, 1.215, -0.01], [0.012, 1.178, 0.0], [0.05, 1.165, 0.012], [0.068, 1.118, 0.022], [0.05, 1.066, 0.034], [0.006, 1.05, 0.036], [-0.034, 1.066, 0.028]], 16); const f = []; for (let i = 0; i < 16; i++) f.push(roundCone(P[i], P[i + 1], ST_R[i], ST_R[i + 1])); return (x, y, z) => { let d = 1e9; for (const g of f) d = smin(d, g(x, y, z), 0.012); return d; }; }
void ST; void smax;

const GUT_V = `varying vec3 vN, vV, vP; uniform float uChurn, uPh; ${NOISE}
  void main(){ vec3 p = position; vP = p;
    float w = sin(p.y * 95. + uPh * 6.2832) * 0.5 + sin(p.x * 120. - uPh * 6.2832 * 2.) * 0.3 + (vnoise3(p * 45. + 0.6 * vec3(sin(uPh * 6.2832), 1. - cos(uPh * 6.2832), sin(uPh * 12.5664))) - 0.5) * 0.9;
    p += normal * uChurn * 0.0042 * w;
    vec4 q = modelMatrix * vec4(p, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`;
const GUT_F = `varying vec3 vN, vV, vP; uniform vec3 uCol, uDeep; uniform float uA, uGlow; ${NOISE}
  void main(){ vec3 N = normalize(vN), V = normalize(vV); float f = pow(1. - abs(dot(N, V)), 1.8);
    float rug = vnoise3(vP * vec3(150., 60., 150.)); float k = max(dot(N, normalize(vec3(-0.4, 0.8, 0.6))), 0.);
    vec3 c = mix(uDeep, uCol, 0.25 + 0.75 * f) * (0.1 + 0.28 * k + 1.0 * f + 0.22 * rug) * uGlow; gl_FragColor = vec4(c * uA, 1.); }`;

export function buildGut() {
  const U = { uCol: { value: new THREE.Color('#E9B48E') }, uDeep: { value: new THREE.Color('#5A2A18') }, uA: { value: 1 }, uGlow: { value: 0.7 }, uChurn: { value: 0 }, uPh: { value: 0 } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: GUT_V, fragmentShader: GUT_F, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const st = new THREE.Mesh(meshSDF(buildST(), [[-0.07, 0.99, -0.05], [0.13, 1.24, 0.1]], 0.0032), mat);
  // the small intestine: a folded coil below the stomach
  const r = mulberry(9), pts = [];
  for (let i = 0; i <= 60; i++) { const u = i / 60, row = Math.floor(u * 7), v = u * 7 - row, s = row % 2 ? 1 - v : v; pts.push(V3((s - 0.5) * 0.15 * (1 - 0.35 * Math.abs(u - 0.4)), 1.035 - u * 0.12 + 0.012 * Math.sin(v * 9 + row), 0.03 + 0.022 * Math.sin(v * 7 + row * 2.1) + 0.006 * (r() - 0.5))); }
  const U2 = { ...U, uGlow: { value: 0.3 } };
  const gut = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 420, 0.0098, 12), new THREE.ShaderMaterial({ uniforms: U2, vertexShader: GUT_V, fragmentShader: GUT_F, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  // bubbles rising in the stomach; t runs 0..78 over the film, so every rate is a whole number of turns in 78 (the loop)
  const N = 46, bub = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), new THREE.ShaderMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, uniforms: { uA: { value: 0 } },
    vertexShader: 'varying vec3 vN, vV; void main(){ vec4 q = modelMatrix * instanceMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal); vV = cameraPosition - q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }',
    fragmentShader: 'varying vec3 vN, vV; uniform float uA; void main(){ vec3 N = normalize(vN), V = normalize(vV); float f = pow(1. - max(dot(N, V), 0.), 2.2); float s = pow(max(dot(N, normalize(vec3(-0.4, 0.8, 0.5) + V)), 0.), 60.); gl_FragColor = vec4(vec3(1., 0.88, 0.74) * (0.95 * f + 1.6 * s + 0.03) * uA, 1.); }' }), N);
  bub.frustumCulled = false;
  const seeds = Array.from({ length: N }, () => [r(), r(), r(), r()]);
  const M = new THREE.Matrix4();
  function bubbles(t, amt) {
    bub.material.uniforms.uA.value = amt; bub.visible = amt > 0.01;
    if (!bub.visible) return;
    seeds.forEach(([a, b, c, d], i) => {
      const sp = Math.round(78 * (0.55 + 0.7 * d)) / 78, u = (t * sp + a * 7) % 1, y = 1.045 + u * 0.115, R = 0.0022 + 0.0052 * c * c;
      const cx = 0.03 + 0.036 * Math.min(1, (y - 1.045) / 0.05), cz = 0.03 - 0.01 * u, w = 0.026 * Math.sin(Math.PI * Math.min(1, 0.2 + u * 0.8));
      const an = b * 6.28 + Math.sin(t * 2 * Math.PI * 62 / 78 + i) * 0.4, k = Math.min(1, u * 8, (1 - u) * 8);
      M.makeScale(R * k + 1e-6, R * k + 1e-6, R * k + 1e-6).setPosition(cx + Math.cos(an) * w * (0.3 + 0.7 * c), y, cz + Math.sin(an) * w * 0.7); bub.setMatrixAt(i, M);
    });
    bub.instanceMatrix.needsUpdate = true;
  }
  st.renderOrder = 6; gut.renderOrder = 5; bub.renderOrder = 7;
  for (const m of [st, gut]) m.frustumCulled = false;
  const g = new THREE.Group(); g.add(st, gut, bub);
  return { group: g, U, U2, bubbles };
}

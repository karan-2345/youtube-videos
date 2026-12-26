// scenes/3d/lib/yard.js -- the masons' yard: a rough boulder that is pounded into a dressed block, river cobbles, and the iron tools they did NOT have.
//   buildBlock({ w, h, d, seed })  -> { mesh, U } : U.uMix 0 = rough boulder, 1 = dressed block (it goes patch by patch, as flakes come off)
//   buildCobbles(n, place)         -> a heap of smooth river stones;  cobbleGeo(seed), cobbleMat()
//   buildIron()                    -> a hammer and a chisel that rust away (U.uGone)
import * as THREE from 'three';
import { patch, mulberry, vnoise } from './common.js';
import { stoneMaterial } from './stone.js';
import { WU } from './world.js';
import { mergeVertices, mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const n3 = (x, y, z) => (vnoise(x + 31.7, y + z * 0.73 + 11.3) + vnoise(y + 7.1 + x * 0.41, z + 53.9) + vnoise(z + 91.3 + y * 0.37, x + 17.7)) / 1.5 - 1;
/** six faces of a rounded box, n x n each; f(p, dir) moves every point */
function boxGrid(w, h, d, n) {
  const P = [], F = [], ix = []; const faces = [[0, 1, 2, 1], [0, 1, 2, -1], [2, 1, 0, 1], [2, 1, 0, -1], [0, 2, 1, 1], [0, 2, 1, -1]], S = [w / 2, h / 2, d / 2];
  for (const [a, b, c, s] of faces) { const o = P.length; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const e = (t) => { const u = 2 * t - 1; return Math.sign(u) * (1 - (1 - Math.abs(u)) ** 1.35); }; const p = [0, 0, 0]; p[a] = S[a] * e(i / n); p[b] = S[b] * e(j / n); p[c] = S[c] * s; P.push(p); F.push([a, b, c, s]); }
    const flip = (a === 0 && b === 1) || (a === 2 && b === 1 && false) ? s > 0 : a === 2 ? s < 0 : s < 0; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = o + j * (n + 1) + i, r = q + 1, t = q + n + 1, u = t + 1; if (flip) ix.push(q, r, t, r, u, t); else ix.push(q, t, r, r, t, u); } }
  return { P, F, ix, S };
}
function shapeNormals(pos, ix, n) {                                                  // smooth normals across the seams between the faces
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); const N = g.attributes.normal, key = {}, K = [];
  for (let i = 0; i < n; i++) { const k = `${Math.round(pos[i * 3] * 2e4)},${Math.round(pos[i * 3 + 1] * 2e4)},${Math.round(pos[i * 3 + 2] * 2e4)}`; K.push(k); const v = (key[k] ||= [0, 0, 0]); v[0] += N.getX(i); v[1] += N.getY(i); v[2] += N.getZ(i); }
  const o = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = key[K[i]], l = Math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2) || 1; o.set([v[0] / l, v[1] / l, v[2] / l], i * 3); } return o;
}
export async function buildBlock({ w = 1.25, h = 0.78, d = 0.85, seed = 1, n = 90, tint = '#F2ECE4', scale = 1.3 } = {}) {
  const { P, F, ix, S } = boxGrid(w, h, d, n), N = P.length, A = new Float32Array(N * 3), B = new Float32Array(N * 3), uv = new Float32Array(N * 2), ed = new Float32Array(N), wh = new Float32Array(N), sd = seed * 13.7;
  const R = 0.055; for (let i = 0; i < N; i++) { const p = P[i], f = F[i], q = [0, 1, 2].map((k) => Math.sign(p[k]) * Math.max(0, Math.abs(p[k]) - (S[k] - R))), l = Math.sqrt(q[0] ** 2 + q[1] ** 2 + q[2] ** 2) || 1, c = p.map((v, k) => Math.sign(v) * Math.min(Math.abs(v), S[k] - R));
    const dir = q.map((v) => v / l), r = p.map((v, k) => c[k] + dir[k] * R);                                        // rounded box
    const uu = [f[0], f[1]].map((k) => Math.abs(p[k]) / S[k]), puff = 0.020 * (1 - uu[0] ** 4) * (1 - uu[1] ** 4) + 0.010 * n3(r[0] * 3 + sd, r[1] * 3, r[2] * 3); for (let k = 0; k < 3; k++) B[i * 3 + k] = r[k] + dir[k] * puff;
    const s = [r[0] / S[0], r[1] / S[1], r[2] / S[2]], m = Math.sqrt(s[0] ** 2 + s[1] ** 2 + s[2] ** 2), rd = 0.42 + 0.58 * Math.min(1, 1.22 / m) * 1.0, big = 0.19 * n3(s[0] * 1.3 + sd, s[1] * 1.3, s[2] * 1.3 + 4) + 0.085 * n3(s[0] * 3.1 + 9, s[1] * 3.1 + sd, s[2] * 3.1), g = n3(s[0] * 5 + 2, s[1] * 5 + sd, s[2] * 5 + 7), facet = 0.045 * Math.round(g * 2.2) / 2.2 + 0.018 * n3(s[0] * 11, s[1] * 11 + sd, s[2] * 11);
    const kk = 1.10 * rd + big + facet; for (let k = 0; k < 3; k++) A[i * 3 + k] = s[k] * S[k] * kk + dir[k] * 0.035;
    if (A[i * 3 + 1] < -S[1]) A[i * 3 + 1] = -S[1]; uv[i * 2] = p[f[0]] * f[3] * 1.0; uv[i * 2 + 1] = p[f[1]]; ed[i] = 0.4; wh[i] = Math.min(0.99, Math.max(0, 0.5 + 0.62 * n3(s[0] * 2.3 + 40, s[1] * 2.3 + sd, s[2] * 2.3) + 0.16 * n3(s[0] * 9, s[1] * 9, s[2] * 9) - 0.12 * s[1])); }
  const g = new THREE.BufferGeometry(), f32 = (a, k) => new THREE.BufferAttribute(a, k); g.setAttribute('position', f32(A, 3)); g.setAttribute('normal', f32(shapeNormals(A, ix, N), 3)); g.setAttribute('pB', f32(B, 3)); g.setAttribute('nB', f32(shapeNormals(B, ix, N), 3)); g.setAttribute('uv', f32(uv, 2)); g.setAttribute('aEdge', f32(ed, 1)); g.setAttribute('aId', f32(new Float32Array(N), 1)); g.setAttribute('aRnd', f32(new Float32Array(N).fill((seed * 0.377) % 1), 1)); g.setAttribute('aSide', f32(new Float32Array(N), 1)); g.setAttribute('aWhen', f32(wh, 1)); g.setIndex(ix);
  const mat = await stoneMaterial({ morph: true, tint, scale, lichen: 0.9, stain: 0.3, joint: 0, fresh: 1 }), mesh = new THREE.Mesh(g, mat); mesh.customDepthMaterial = mat.userData.dep; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return { mesh, mat, U: mat.userData.U, S };
}

export function cobbleGeo(seed = 1, det = 24) {
  const g = new THREE.SphereGeometry(1, det * 2, det), p = g.attributes.position, r = mulberry(seed), a = 0.78 + 0.3 * r(), b = 0.60 + 0.25 * r(), sd = seed * 5.3; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.10 * n3(x * 1.1 + sd, y * 1.1, z * 1.1) + 0.025 * n3(x * 3 + sd, y * 3, z * 3); p.setXYZ(i, x * k, y * k * b, z * k * a); }
  const uv = g.attributes.uv.clone(); g.deleteAttribute('uv'); g.computeVertexNormals(); const N = g.attributes.normal, w = det * 2 + 1; for (let j = 0; j <= det; j++) { const q0 = j * w, q1 = q0 + w - 1; const v = [N.getX(q0) + N.getX(q1), N.getY(q0) + N.getY(q1), N.getZ(q0) + N.getZ(q1)], l = Math.hypot(...v); for (const q of [q0, q1]) N.setXYZ(q, v[0] / l, v[1] / l, v[2] / l); } g.setAttribute('uv', uv); return g;
}
/** water-worn: smooth, dark, fine-grained, freckled, with pale veins */
export function cobbleMat(tint = '#8E8377') {
  const m = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.62 }), U = { uM: WU.uTexM, uScar: { value: 0 } }; m.userData.U = U;
  return patch(m, { uniforms: U, vHead: 'varying vec3 vL; varying float vS;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vL = position; vS = 0.;\n#ifdef USE_INSTANCING\n vS = instanceMatrix[3].x * 3.7 + instanceMatrix[3].z * 5.1; vL += vS;\n#endif' }, fHead: 'varying vec3 vL; varying float vS; uniform sampler2D uM; uniform float uScar; float cR = 0.;', frag: {
    '#include <color_fragment>': `#include <color_fragment>\n { float a = vnoise3(vL * 2.3), b = vnoise3(vL * 9.), c = vnoise3(vL * 46.), d = vnoise3(vL * 120.); float t = fract(sin(floor(vS * 3.)) * 43.7); vec3 k = diffuseColor.rgb * mix(vec3(.80, .74, .68), vec3(1.16, 1.12, 1.06), t) * (.62 + .5 * a) * (.86 + .28 * b); k *= .80 + .40 * c; k = mix(k, k * 1.7 + .03, smoothstep(.74, .86, d) * .6); float v = abs(vnoise3(vL * vec3(1.7, 3.3, 1.7) + 9.) - .5); k = mix(k, vec3(.55, .50, .43), 0.); diffuseColor.rgb = k; cR = b * .3 + c * .2; }`,
    '#include <roughnessmap_fragment>': 'float roughnessFactor = roughness - .12 + .4 * cR;' } });
}
export function buildCobbles(list, mat = cobbleMat()) {          // list: [x, y, z, size, seed]
  const kinds = 5, G = new THREE.Group(), by = Array.from({ length: kinds }, () => []); list.forEach((c, i) => by[i % kinds].push(c)); const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  by.forEach((L, k) => { if (!L.length) return; const im = new THREE.InstancedMesh(cobbleGeo(k + 2, 14), mat, L.length); L.forEach((c, i) => { const r = mulberry(c[4] ?? i * 7 + k); e.set((r() - 0.5) * 0.6, r() * 6.28, (r() - 0.5) * 0.6); q.setFromEuler(e); M.compose(new THREE.Vector3(c[0], c[1], c[2]), q, new THREE.Vector3(1, 1, 1).multiplyScalar(c[3])); im.setMatrixAt(i, M); }); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; G.add(im); }); return G;
}

export function buildIron() {
  const g = new THREE.Group(), U = { uGone: { value: 0 }, uM: WU.uTexM };
  const mk = (color, metal, rough) => { const m = new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough }); return patch(m, { uniforms: U, vHead: 'varying vec3 vL;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vL = (modelMatrix * vec4(position, 1.)).xyz;' }, fHead: 'varying vec3 vL; uniform float uGone;', frag: {
    '#include <clipping_planes_fragment>': '#include <clipping_planes_fragment>\n float ds = vnoise3(vL * 34.) * .55 + vnoise3(vL * 110.) * .3 + vnoise3(vL * 340.) * .15; float gk = uGone * 1.5 - .25 - .3 * (vL.x * 1.2); if (ds < gk) discard;',
    '#include <color_fragment>': '#include <color_fragment>\n float rs = smoothstep(.16, .0, ds - gk); diffuseColor.rgb = mix(diffuseColor.rgb * (.7 + .5 * vnoise3(vL * 70.)), vec3(.30, .115, .05) * (.6 + .9 * vnoise3(vL * 160.)), clamp(rs + .20 * step(.62, vnoise3(vL * 45.)), 0., 1.));',
    '#include <metalnessmap_fragment>': 'float metalnessFactor = metalness * (1. - rs);', '#include <roughnessmap_fragment>': 'float roughnessFactor = mix(roughness + .25 * (vnoise3(vL * 90.) - .5), .95, rs);' } }); };
  const iron = mk('#8B8680', 1, 0.42), wood = mk('#7A5233', 0, 0.6), rb = (w, h, d, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2); const q = new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r * 0.7, bevelThickness: r, bevelSegments: 3 }); q.translate(0, 0, -(d - 2 * r) / 2); return q; };
  const ham = new THREE.Group(), hd = new THREE.Mesh(rb(0.045, 0.045, 0.125, 0.005), iron), sh = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0155, 0.33, 20, 12), wood); sh.rotation.z = Math.PI / 2; sh.position.x = -0.165; ham.add(hd, sh); ham.position.set(0, 0.023, 0);
  const chi = new THREE.Group(), pr = [[0, 0], [0.0125, 0.001], [0.0135, 0.008], [0.0105, 0.02], [0.0100, 0.15]].map((p) => new THREE.Vector2(...p)), body = new THREE.Mesh(new THREE.LatheGeometry(pr, 8), iron), tip = new THREE.Mesh(new THREE.CylinderGeometry(0.0145, 0.010, 0.05, 4, 1), iron); tip.scale.set(1, 1, 0.22); tip.rotation.y = 0; tip.position.y = 0.172; const cg = new THREE.Group(); cg.add(body, tip); cg.rotation.z = Math.PI / 2; cg.position.set(0.09, 0.0115, 0); chi.add(cg);
  g.add(ham, chi); g.traverse((c) => { if (c.isMesh) c.castShadow = c.receiveShadow = true; }); return { group: g, ham, chi, U };
}

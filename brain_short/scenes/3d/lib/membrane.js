// scenes/3d/lib/membrane.js -- a close-up of a nerve cell's skin: the lipid bilayer (two sheets of round heads with
// wavy tails between them), two sodium-potassium pumps standing through it, sodium ions (gold, the "salt") being
// carried out, three at a time, and potassium (violet) carried in, two at a time. Each pump stroke flashes a little
// warm burst at its inner end: the energy each reset costs. Outside (where the sodium goes) is +y.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const PUMPS = [V(-0.2, 0, 0.3), V(4.4, 0, -1.6), V(-4.6, 0, -2.8)];
export const STROKE = 1.05;            // seconds per pump cycle

/** where the k-th sodium of pump p's stroke c is at time t (0 = waiting inside, 1 = released outside) */
function naPath(p, c, k, t, rnd0, out) {
  const pc = PUMPS[p];
  const t0 = c * STROKE + p * 0.37;
  const u = (t - t0) / STROKE;                       // 0..1 = carried through
  const ang = k * 2.1 + p, rr = 0.22;
  if (u < 0) {                                        // waiting below, drifting in
    const w = Math.min(1, -u / 2.2);
    out.set(pc.x + Math.cos(ang) * (rr + w * 1.8), -1.15 - w * 1.4, pc.z + Math.sin(ang) * (rr + w * 1.8));
    out.x += 0.06 * Math.sin(t * 3.1 + rnd0 * 20); out.y += 0.05 * Math.sin(t * 2.3 + rnd0 * 11);
  } else if (u < 1) {
    const s = u * u * (3 - 2 * u);
    out.set(pc.x + Math.cos(ang) * rr * (1 - 0.6 * Math.sin(Math.PI * s)), -1.15 + 2.5 * s, pc.z + Math.sin(ang) * rr * (1 - 0.6 * Math.sin(Math.PI * s)));
  } else {                                            // released: drift away outside
    const w = 1 - Math.exp(-(u - 1) * 0.9);
    out.set(pc.x + Math.cos(ang + 0.5) * (rr + w * 2.4), 1.35 + w * 1.6, pc.z + Math.sin(ang + 0.5) * (rr + w * 2.4));
    out.x += 0.05 * Math.sin(t * 2.7 + rnd0 * 17);
  }
  return out;
}
function kPath(p, c, k, t, rnd0, out) {
  const pc = PUMPS[p];
  const t0 = c * STROKE + p * 0.37 + STROKE * 0.45;
  const u = (t - t0) / STROKE;
  const ang = k * 3.1 + 1 + p, rr = 0.2;
  if (u < 0) {
    const w = Math.min(1, -u / 2.2);
    out.set(pc.x + Math.cos(ang) * (rr + w * 1.6), 1.25 + w * 1.3, pc.z + Math.sin(ang) * (rr + w * 1.6));
    out.y += 0.05 * Math.sin(t * 2.1 + rnd0 * 9);
  } else if (u < 1) {
    const s = u * u * (3 - 2 * u);
    out.set(pc.x + Math.cos(ang) * rr, 1.25 - 2.45 * s, pc.z + Math.sin(ang) * rr);
  } else {
    const w = 1 - Math.exp(-(u - 1) * 0.9);
    out.set(pc.x + Math.cos(ang - 0.4) * (rr + w * 2.2), -1.2 - w * 1.5, pc.z + Math.sin(ang - 0.4) * (rr + w * 2.2));
  }
  return out;
}

export function buildMembrane(P, env, rnd, { t0 = 0, t1 = 5 } = {}) {
  const g = new THREE.Group();
  // ---- bilayer: heads on a hex grid (two sheets), tails between, a hole at each pump
  const heads = [], tails = [];
  const sp = 0.27;
  for (let iz = -26; iz <= 20; iz++) for (let ix = -32; ix <= 32; ix++) {
    const x = ix * sp + (iz & 1) * sp * 0.5, z = iz * sp * 0.87;
    if (PUMPS.some((p) => (x - p.x) ** 2 + (z - p.z) ** 2 < 0.62 * 0.62)) continue;
    if (z > 0.95) continue;                 // the cut edge: we look at the sheet from the side, through its cut
    heads.push([x, z, rnd()]);
  }
  const NH = heads.length;
  const headGeo = new THREE.SphereGeometry(0.125, 12, 9);
  const headMat = new THREE.MeshStandardMaterial({ color: P.lipid, roughness: 0.35, metalness: 0.0, envMap: env, envMapIntensity: 0.9 });
  const headMesh = new THREE.InstancedMesh(headGeo, headMat, NH * 2);
  const tailGeo = (() => {
    const pts = [];
    for (let i = 0; i <= 8; i++) pts.push(V(0.03 * Math.sin(i * 1.3), -i / 8 * 0.62, 0.03 * Math.cos(i * 1.1)));
    const a = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.022, 5);
    const b = a.clone(); b.translate(0.06, 0, 0.02);
    return mergeGeometries([a, b]);
  })();
  const tailMat = new THREE.MeshStandardMaterial({ color: '#3B4A63', roughness: 0.6, envMap: env, envMapIntensity: 0.4 });
  const tailMesh = new THREE.InstancedMesh(tailGeo, tailMat, NH * 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s1 = V(1, 1, 1);
  heads.forEach(([x, z, r], i) => {
    for (const side of [1, -1]) {
      const y = side * 0.78;
      const k = i * 2 + (side > 0 ? 0 : 1);
      q.setFromEuler(new THREE.Euler(side > 0 ? 0 : Math.PI, r * 6, 0));
      m4.compose(V(x, y, z), q, s1); headMesh.setMatrixAt(k, m4);
      m4.compose(V(x, y - side * 0.1, z), q, s1); tailMesh.setMatrixAt(k, m4);
      headMesh.setColorAt(k, new THREE.Color(P.lipid).multiplyScalar(0.75 + 0.4 * r));
    }
  });
  g.add(headMesh, tailMesh);

  // ---- pumps: knobbly proteins through the sheet, with a glowing channel
  const pumpGeo = (() => {
    const geo = new THREE.IcosahedronGeometry(1, 5);
    const p = geo.attributes.position, v = V();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const lump = 1 + 0.07 * Math.sin(v.x * 7 + v.y * 3) * Math.sin(v.z * 6 - v.y * 4) + 0.05 * Math.sin(v.y * 11 + v.x * 5);
      const waist = 1 - 0.12 * Math.exp(-v.y * v.y * 6);
      v.set(v.x * 0.62 * lump * waist, v.y * 1.55 * lump, v.z * 0.62 * lump * waist);
      p.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    return geo;
  })();
  const pumpU = { uSqueeze: { value: 0 } };
  const pumpMat = new THREE.MeshPhysicalMaterial({ color: P.pump, roughness: 0.32, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3,
    envMap: env, envMapIntensity: 1.0, emissive: new THREE.Color(P.pump), emissiveIntensity: 0.12, transparent: true, opacity: 0.88 });
  const pumps = PUMPS.map((pc) => {
    const m = new THREE.Mesh(pumpGeo, pumpMat);
    m.position.copy(pc); m.renderOrder = 10;
    g.add(m);
    return m;
  });
  // energy bursts at the inner end of each pump (sprites)
  const burstMat = (col) => new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(col) }, uAmt: { value: 0 } },
    vertexShader: `varying vec2 vU; void main(){ vU = uv - .5; vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.); mv.xy += position.xy; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAmt; varying vec2 vU; void main(){ float r = length(vU) * 2.;
      float a = exp(-r * r * 14.) * 2. + exp(-r * 5.) * 0.4; gl_FragColor = vec4(uCol * a * uAmt * (1. - smoothstep(.8, 1., r)), 1.); }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  const bursts = PUMPS.map((pc) => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.2), burstMat(P.tungsten));
    b.position.set(pc.x, -1.45, pc.z); b.renderOrder = 20; g.add(b); return b;
  });

  // ---- ions
  const NC = Math.ceil((t1 - t0) / STROKE) + 6;
  const naGeo = new THREE.SphereGeometry(0.15, 18, 12), kGeo = new THREE.SphereGeometry(0.185, 18, 12);
  const naMat = new THREE.MeshStandardMaterial({ color: P.sodium, roughness: 0.25, metalness: 0.1, envMap: env, envMapIntensity: 1.1,
    emissive: new THREE.Color(P.sodium), emissiveIntensity: 0.35 });
  const kMat = new THREE.MeshStandardMaterial({ color: P.potassium, roughness: 0.25, envMap: env, envMapIntensity: 1.1,
    emissive: new THREE.Color(P.potassium), emissiveIntensity: 0.25 });
  const naList = [], kList = [];
  for (let p = 0; p < PUMPS.length; p++) for (let c = -2; c < NC; c++) {
    for (let k = 0; k < 3; k++) naList.push([p, c, k, rnd()]);
    for (let k = 0; k < 2; k++) kList.push([p, c, k, rnd()]);
  }
  // background ions: a cloud of sodium outside, potassium inside (where each belongs at rest)
  const bgNa = [], bgK = [];
  for (let i = 0; i < 38; i++) bgNa.push([V((rnd() * 2 - 1) * 8, 1.6 + rnd() * 3.5, -rnd() * 9 + 1.2), rnd()]);
  for (let i = 0; i < 22; i++) bgK.push([V((rnd() * 2 - 1) * 8, -1.6 - rnd() * 3.5, -rnd() * 9 + 1.2), rnd()]);
  const naMesh = new THREE.InstancedMesh(naGeo, naMat, naList.length + bgNa.length);
  const kMesh = new THREE.InstancedMesh(kGeo, kMat, kList.length + bgK.length);
  naMesh.frustumCulled = kMesh.frustumCulled = false;
  g.add(naMesh, kMesh);

  const tmp = V();
  function update(t) {
    const tl = t - t0;
    naList.forEach(([p, c, k, r], i) => { naPath(p, c, k, tl, r, tmp); m4.makeTranslation(tmp.x, tmp.y, tmp.z); naMesh.setMatrixAt(i, m4); });
    bgNa.forEach(([p, r], i) => { m4.makeTranslation(p.x + 0.1 * Math.sin(tl * 1.3 + r * 40), p.y + 0.1 * Math.sin(tl * 1.1 + r * 23), p.z); naMesh.setMatrixAt(naList.length + i, m4); });
    kList.forEach(([p, c, k, r], i) => { kPath(p, c, k, tl, r, tmp); m4.makeTranslation(tmp.x, tmp.y, tmp.z); kMesh.setMatrixAt(i, m4); });
    bgK.forEach(([p, r], i) => { m4.makeTranslation(p.x + 0.1 * Math.sin(tl * 1.2 + r * 40), p.y + 0.1 * Math.sin(tl * 1.4 + r * 23), p.z); kMesh.setMatrixAt(kList.length + i, m4); });
    naMesh.instanceMatrix.needsUpdate = true; kMesh.instanceMatrix.needsUpdate = true;
    PUMPS.forEach((pc, p) => {
      const ph = ((tl - p * 0.37) / STROKE) % 1, phase = ph < 0 ? ph + 1 : ph;
      const sq = Math.sin(phase * Math.PI * 2);
      pumps[p].scale.set(1 - 0.05 * sq, 1 + 0.03 * sq, 1 - 0.05 * sq);
      pumps[p].rotation.y = 0.15 * sq;
      bursts[p].material.uniforms.uAmt.value = Math.exp(-phase * 7) * 1.2;
    });
  }
  /** the world position of the sodium the label follows (pump 0, a stroke in mid-flight at time t) */
  function trackedNa(t, out) { const c = Math.floor((t - t0) / STROKE - 0.35); return naPath(0, c, 0, t - t0, 0.5, out); }
  return { group: g, update, trackedNa, pumps, bursts, naMesh, kMesh };
}

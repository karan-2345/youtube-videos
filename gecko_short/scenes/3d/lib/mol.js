// scenes/3d/lib/mol.js -- where a pad meets the ceiling, at the scale of atoms (1 unit ~ 1 angstrom). A cartoon.
// Above: the ceiling's mineral lattice (cool). Below: the pad's keratin, chains of beads (warm), rising until it almost
// touches. Then: glowing threads of pull between facing atoms; electron clouds that slosh to one side and back
// (red where electrons crowd, blue where they thin out), each pair in step, so the facing sides always attract.
import * as THREE from 'three';
import { mulberry } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, k) => a + (b - a) * k;

const CLOUD_V = `
  attribute float iPh, iSide;
  uniform float uT, uAmp, uOn, uW;
  varying vec3 vL, vN, vV; varying float vS, vA;
  void main(){
    float sh = uAmp * sin(uT * uW + iPh);                       // electrons pushed down (sh < 0) or up (sh > 0)
    vS = sh; vL = position;
    vec3 p = position * 1.0 + vec3(0., sh * 1.5, 0.);
    vec4 wp = modelMatrix * instanceMatrix * vec4(p, 1.);
    vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    vA = uOn;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const CLOUD_F = `
  varying vec3 vL, vN, vV; varying float vS, vA;
  void main(){
    float ndv = max(dot(normalize(vN), normalize(vV)), 0.);
    float rim = pow(max(1. - ndv, 0.), 1.4);
    float q = normalize(vL).y * sign(vS) * min(abs(vS) / 0.45, 1.);   // > 0 where electrons crowd
    vec3 base = vec3(0.5, 0.85, 1.0);
    vec3 neg = vec3(1.0, 0.32, 0.26), pos = vec3(0.3, 0.55, 1.0);
    float k = smoothstep(0.05, 0.4, abs(q));
    vec3 c = mix(base, q > 0. ? neg : pos, k);
    float a = (0.08 + 0.5 * rim) * (1. + 1.3 * k) * vA;
    gl_FragColor = vec4(c, min(a, 0.75));
  }`;
const THREAD_V = `
  attribute float iPh, iK;
  uniform float uT, uAmp, uW;
  varying float vI; varying vec3 vN, vV;
  void main(){
    float sh = abs(sin(uT * uW + iPh));
    vI = iK * (0.55 + 0.45 * sh * step(0.01, uAmp) + 0.45 * (1. - step(0.01, uAmp)));
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.);
    vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const THREAD_F = `
  uniform vec3 uCol; uniform float uOn;
  varying float vI; varying vec3 vN, vV;
  void main(){
    float f = pow(max(abs(dot(normalize(vN), normalize(vV))), 0.), 2.);
    gl_FragColor = vec4(uCol * (0.35 + f) * vI * uOn * 1.8, 1.);
  }`;

export function buildMol({ D, A }) {
  const rnd = mulberry(777);
  const group = new THREE.Group();
  const P = (x, y, z) => V3(x, y, z);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3();

  // the ceiling's lattice: layers of large and small atoms (a silicate, roughly)
  const ceilAtoms = [];
  const ZF = 3, ZB = -20, XL = 30;
  for (let k = 0; k < 6; k++) for (let z = ZF; z > ZB; z -= 2.7) for (let x = -XL; x < XL; x += 3.1) {
    const ox = (k & 1) ? 1.55 : 0, oz = (Math.round((z - ZF) / 2.7) & 1) ? 0.8 : 0;
    const big = ((Math.round(x / 3.1) + Math.round(z / 2.7) + k) % 3) !== 0;
    ceilAtoms.push({ p: P(x + ox + oz + (rnd() - 0.5) * 0.25, 1.75 + k * 2.55 + (rnd() - 0.5) * 0.15, z + (rnd() - 0.5) * 0.25), r: big ? 1.32 : 0.82, big, k });
  }
  // small bonding atoms between the big ones in the bottom two layers
  const sphere = new THREE.SphereGeometry(1, 24, 16);
  const ceilMat = new THREE.MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25, sheen: 0.2, sheenColor: new THREE.Color('#DDE8FF') });
  const ceilMesh = new THREE.InstancedMesh(sphere, ceilMat, ceilAtoms.length);
  const cA = new THREE.Color('#8FA4C4'), cB = new THREE.Color('#C8D4E4'), tmpC = new THREE.Color();
  ceilAtoms.forEach((a, i) => {
    M.compose(a.p, Q.identity(), S.setScalar(a.r)); ceilMesh.setMatrixAt(i, M);
    tmpC.copy(a.big ? cA : cB).multiplyScalar(0.92 + 0.12 * rnd()); ceilMesh.setColorAt(i, tmpC);
  });
  ceilMesh.frustumCulled = false; group.add(ceilMesh);

  // the pad's keratin: layers of zigzag chains along x, each bead with a small side group; bonds as cylinders
  const ker = new THREE.Group(); group.add(ker);
  const kerAtoms = [], bonds = [];
  const NL = 4;
  for (let l = 0; l < NL; l++) for (let z = ZF - 0.4, zi = 0; z > ZB; z -= 3.2, zi++) {
    const y0 = -1.85 - l * 3.4, off = (zi + l) % 2 ? 0.95 : 0;
    let prev = null;
    for (let x = -XL, i = 0; x < XL; x += 1.9, i++) {
      const up = (i % 2 === 0);
      const p = P(x + off, y0 + (up ? 0.32 : -0.32) + 0.12 * Math.sin(x * 0.4 + zi), z + 0.15 * Math.sin(x * 0.7 + l));
      const kind = i % 3;                                          // N, C(alpha), C(carbonyl): three colours
      const a = { p, r: kind === 0 ? 0.95 : 1.05, kind, top: l === 0 && up, l };
      kerAtoms.push(a);
      if (prev) bonds.push([prev.p, p, 0.32]);
      // side groups: below for "down" beads, above (toward the gap) rarely
      if (!up && rnd() < 0.7) { const q = p.clone().add(P(0.25 * (rnd() - 0.5), -1.55, 0.6 * (rnd() - 0.5))); kerAtoms.push({ p: q, r: 0.72, kind: 3, top: false, l }); bonds.push([p, q, 0.24]); }
      if (kind === 2 && rnd() < 0.5) { const q = p.clone().add(P(0, up ? 0.2 : -0.3, 1.35)); kerAtoms.push({ p: q, r: 0.68, kind: 4, top: false, l }); bonds.push([p, q, 0.22]); }
      prev = a;
    }
  }
  const kerMat = new THREE.MeshPhysicalMaterial({ roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.3, sheen: 0.3, sheenColor: new THREE.Color('#FFE6C4') });
  const kerMesh = new THREE.InstancedMesh(sphere, kerMat, kerAtoms.length);
  const kc = ['#E9C38E', '#F3E2C4', '#C98E5A', '#FFF1DC', '#D96B4E'].map((c) => new THREE.Color(c));
  kerAtoms.forEach((a, i) => {
    M.compose(a.p, Q.identity(), S.setScalar(a.r)); kerMesh.setMatrixAt(i, M);
    tmpC.copy(kc[a.kind]).multiplyScalar(0.9 + 0.14 * rnd()); kerMesh.setColorAt(i, tmpC);
  });
  kerMesh.frustumCulled = false; ker.add(kerMesh);
  const cyl = new THREE.CylinderGeometry(1, 1, 1, 14, 1, true);
  const bondMesh = new THREE.InstancedMesh(cyl, new THREE.MeshPhysicalMaterial({ color: '#D8C3A0', roughness: 0.4, clearcoat: 0.3 }), bonds.length);
  const up = V3(0, 1, 0);
  bonds.forEach(([a, b, r], i) => {
    const d = b.clone().sub(a), L = d.length();
    Q.setFromUnitVectors(up, d.normalize());
    M.compose(a.clone().add(b).multiplyScalar(0.5), Q, S.set(r, L, r)); bondMesh.setMatrixAt(i, M);
  });
  bondMesh.frustumCulled = false; ker.add(bondMesh);

  // electron clouds on the atoms facing the gap (the near rows only)
  const U = { uT: { value: 0 }, uAmp: { value: 0 }, uOn: { value: 0 }, uW: { value: Math.PI * 2 * 0.8 } };
  const cloudMat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: CLOUD_V, fragmentShader: CLOUD_F, transparent: true, depthWrite: false });
  const csph = new THREE.SphereGeometry(1, 32, 20);
  const phaseAt = (x, z) => 0.45 * x + 1.7 * Math.sin(z * 0.8) + 0.3 * z;   // pairs across the gap share a phase
  const topCeil = ceilAtoms.filter((a) => a.k === 0 && a.big && a.p.z > -12);
  const topKer = kerAtoms.filter((a) => a.top && a.p.z > -12);
  const nearC = topCeil.filter((a) => a.p.z > 0.5), nearK = topKer.filter((a) => a.p.z > 0.5);
  const mkClouds = (atoms, side, parent) => {
    const g = csph.clone(); const ph = new Float32Array(atoms.length), sd = new Float32Array(atoms.length);
    atoms.forEach((a, i) => { ph[i] = phaseAt(a.p.x, a.p.z); sd[i] = side; });
    g.setAttribute('iPh', new THREE.InstancedBufferAttribute(ph, 1)); g.setAttribute('iSide', new THREE.InstancedBufferAttribute(sd, 1));
    const m = new THREE.InstancedMesh(g, cloudMat, atoms.length);
    atoms.forEach((a, i) => { M.compose(a.p, Q.identity(), S.setScalar(a.r * 1.4)); m.setMatrixAt(i, M); });
    m.frustumCulled = false; m.renderOrder = 5; parent.add(m); return m;
  };
  mkClouds(nearC, 1, group); mkClouds(nearK, -1, ker);
  // electrons: little bright dots buzzing inside each cloud, crowding to one side and back
  const EU = { ...U, uH: { value: 960 } };
  const mkElectrons = (atoms, parent) => {
    const NE = 9, n = atoms.length * NE, pos = new Float32Array(n * 3), c = new Float32Array(n * 4), sd = new Float32Array(n * 3);
    atoms.forEach((a, i) => { for (let j = 0; j < NE; j++) { const m = i * NE + j; c.set([a.p.x, a.p.y, a.p.z, a.r], m * 4); sd.set([rnd() * 6.28, rnd() * 6.28, rnd() * 6.28], m * 3); c[m * 4 + 3] = a.r; pos.set([phaseAt(a.p.x, a.p.z), 0, 0], m * 3); } });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aC', new THREE.BufferAttribute(c, 4)); g.setAttribute('aSd', new THREE.BufferAttribute(sd, 3));
    const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: EU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 aC; attribute vec3 aSd; uniform float uT, uAmp, uOn, uW, uH; varying float vA;
        void main(){
          float sh = uAmp * sin(uT * uW + position.x);
          float r = aC.w;
          vec3 o = vec3(sin(uT * 3.1 + aSd.x * 3.), sin(uT * 2.3 + aSd.y * 3.) , sin(uT * 3.7 + aSd.z * 3.));
          o = normalize(o + 1e-4) * r * (1.05 + 0.2 * sin(uT * 4.3 + aSd.x));
          o.y = o.y * (1. - 0.6 * abs(sh) / 0.48) + sh / 0.48 * r * 1.1;
          vec4 mv = viewMatrix * modelMatrix * vec4(aC.xyz + o, 1.);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = mv.z > -0.3 ? 0. : min(0.85 * projectionMatrix[1][1] * uH / -mv.z, 60.);
          vA = uOn;
        }`,
      fragmentShader: `varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float g = exp(-dot(d, d) * 18.); gl_FragColor = vec4(vec3(0.8, 0.97, 1.0) * g * vA * 2.2, 1.); }` }));
    pts.frustumCulled = false; pts.renderOrder = 7; parent.add(pts);
    pts.onBeforeRender = (renderer) => { const v = new THREE.Vector2(); renderer.getDrawingBufferSize(v); EU.uH.value = v.y / 2; };
    return pts;
  };
  mkElectrons(nearC, group); mkElectrons(nearK, ker);

  // threads of pull: each top keratin atom to the nearest ceiling atom above it
  const pairs = topKer.map((a) => { let b = null, bd = 1e9; for (const c of topCeil) { const d = (c.p.x - a.p.x) ** 2 + (c.p.z - a.p.z) ** 2; if (d < bd) { bd = d; b = c; } } return { a, b, ok: bd < 2.2 * 2.2 }; }).filter((q) => q.ok);
  const TU = { uT: U.uT, uAmp: U.uAmp, uW: U.uW, uCol: { value: new THREE.Color('#7FE0FF') }, uOn: { value: 0 } };
  const tg = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
  const tph = new Float32Array(pairs.length), tk = new Float32Array(pairs.length);
  pairs.forEach((q, i) => { tph[i] = phaseAt(q.a.p.x, q.a.p.z); tk[i] = 0.7 + 0.3 * rnd(); });
  tg.setAttribute('iPh', new THREE.InstancedBufferAttribute(tph, 1)); tg.setAttribute('iK', new THREE.InstancedBufferAttribute(tk, 1));
  const threads = new THREE.InstancedMesh(tg, new THREE.ShaderMaterial({ uniforms: TU, vertexShader: THREAD_V, fragmentShader: THREAD_F, transparent: true,
    depthWrite: false, blending: THREE.AdditiveBlending }), pairs.length);
  threads.frustumCulled = false; threads.renderOrder = 6; group.add(threads);
  const poseThreads = (ky) => pairs.forEach((q, i) => {
    const a = q.a.p.clone().add(V3(0, ky + q.a.r * 0.75, 0)), b = q.b.p.clone().add(V3(0, -q.b.r * 0.75, 0));
    const d = b.clone().sub(a), L = Math.max(d.length(), 0.01);
    Q.setFromUnitVectors(up, d.clone().normalize());
    M.compose(a.clone().add(b).multiplyScalar(0.5), Q, S.set(0.17, L, 0.17)); threads.setMatrixAt(i, M);
  });

  // the hero pair (the close-up on the sloshing electrons): near the front, a little right of centre
  let hero = pairs[0], hs = -1e9; for (const q of pairs) { const s = q.a.p.z * 2 - Math.abs(q.a.p.x - 1.2); if (s > hs) { hs = s; hero = q; } }

  // a dark backdrop with a faint cool glow behind the gap
  const back = new THREE.Mesh(new THREE.SphereGeometry(300, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; void main(){ float g = exp(-pow(vD.y / 0.2, 2.)) * smoothstep(0.5, -0.9, vD.z);
      gl_FragColor = vec4(vec3(0.02, 0.022, 0.03) + vec3(0.025, 0.06, 0.09) * g, 1.); }` }));
  group.add(back);
  // lights
  const key = new THREE.DirectionalLight('#FFE0B8', 2.2); key.position.set(0.7, 0.5, 0.9); group.add(key, key.target);
  const fill = new THREE.DirectionalLight('#9CC4FF', 0.8); fill.position.set(-0.8, -0.2, 0.6); group.add(fill, fill.target);
  const rim = new THREE.DirectionalLight('#7FE0FF', 1.2); rim.position.set(0.1, 0.05, -1); group.add(rim, rim.target);
  group.add(new THREE.HemisphereLight('#C8D8FF', '#4A3020', 0.25));

  // the pad's rise: from far below to almost touching; a small lift on "tug"
  const kerY = (t) => lerp(-7, 0, sstep(A.touch - 0.75, A.molecules2 + 0.2, t)) + 0.35 * sstep(A.tug - 0.2, A.tug + 0.5, t);
  function update(shot, t) {
    U.uT.value = t;
    ker.position.y = kerY(t);
    poseThreads(ker.position.y);
    threads.instanceMatrix.needsUpdate = true;
    TU.uOn.value = sstep(A.pull1 - 0.3, A.eachother + 0.2, t) * (1 + 0.6 * sstep(A.tug - 0.3, A.tug + 0.3, t));
    U.uOn.value = sstep(A.electrons - 0.4, A.electrons + 0.4, t);
    U.uAmp.value = 0.12 * sstep(A.electrons - 0.4, A.electrons + 0.4, t) + 0.36 * sstep(A.always - 0.3, A.shifting + 0.2, t);
  }
  function heroInfo(t) {
    const sh = U.uAmp.value * Math.sin(t * U.uW.value + phaseAt(hero.a.p.x, hero.a.p.z));
    return { a: hero.a.p.clone().add(V3(0, kerY(t), 0)), b: hero.b.p.clone(), ra: hero.a.r, rb: hero.b.r, sh, amp: U.uAmp.value };
  }
  function heroMid(t) { return hero.a.p.clone().add(V3(0, kerY(t), 0)).lerp(hero.b.p, 0.5); }
  function camera(name, t) {
    // wide on the two surfaces meeting; along them while the threads appear; in on one pair for the electrons; out
    const k1 = sstep(24.0, 26.6, t), k2 = sstep(26.8, 29.0, t), k3 = sstep(29.2, 31.0, t), k4 = sstep(33.0, 35.6, t);
    const hm = heroMid(t);
    let pos = P(9, -3, 56).lerp(P(5, -1.5, 44), k1).lerp(P(-2.5, -1, 38), k2);
    let tgt = P(1, 0.5, -4).lerp(P(0.5, 0.3, -4), k1).lerp(P(0, 0.2, -3), k2);
    pos.lerp(hm.clone().add(P(2.6, -0.8, 20)), k3); tgt.lerp(hm.clone().add(P(0, 0, -0.5)), k3);
    pos.lerp(P(4, -1.5, 46), k4); tgt.lerp(P(0.5, 0.3, -4), k4);
    return { pos, tgt, fov: 34 };
  }
  function dof(name, t, f) { return { focus: f, range: 0.35 * f, max: 8 }; }
  const env = (renderer) => {
    const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene();
    s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({ side: THREE.BackSide,
      vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'varying vec3 vD; void main(){ vec3 c = mix(vec3(0.03, 0.03, 0.04), vec3(0.3, 0.34, 0.42), smoothstep(-0.3, 0.9, vD.y)); c += vec3(2., 1.7, 1.3) * pow(max(dot(vD, normalize(vec3(0.7, 0.5, 0.9))), 0.), 10.); gl_FragColor = vec4(c, 1.); }' })));
    return pm.fromScene(s, 0.04).texture;
  };
  return { group, update, camera, dof, env, heroMid, heroInfo };
}

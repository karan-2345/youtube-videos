// scenes/3d/lib/animals.js -- the town's animals (they went underground too): sheep, goats, donkeys, and the raiders' horses.
// One instanced herd per kind, posed by a small rig: body, neck + head (grazing / looking), four two-part legs, a tail.
// Local frame: forward = +x, up = +y. yaw = -PI/2 faces +z.
//   buildHerd(kind, N, U) -> { group, set(i, pose), begin(), commit(), dress(i, coat), saddle(i) -> Matrix4 }
//   pose: { x, y, z, yaw, phase, walk (0 still .. 1 walk .. 2 gallop), graze (0..1), turn (head yaw), scale }
import * as THREE from 'three';
import { tint, mulberry } from './common.js';
import { underLit } from './lamplight.js';
import { mergeGeos } from './figures.js';

const W = '#ffffff';
const SPEC = {
  sheep: { L: 0.95, H: 0.72, R: 0.3, leg: 0.46, neck: 0.25, head: 0.2, legR: 0.035, coats: ['#E9E1CF', '#DCD2BC', '#E4DCC8', '#5A4A3E', '#D8CEB8'] },
  goat: { L: 0.85, H: 0.7, R: 0.22, leg: 0.5, neck: 0.3, head: 0.2, legR: 0.033, coats: ['#2A221E', '#4A3A2E', '#6A5440', '#1E1A18', '#8A7258'] },
  donkey: { L: 1.15, H: 1.08, R: 0.3, leg: 0.68, neck: 0.42, head: 0.36, legR: 0.045, coats: ['#6E665E', '#5A5048', '#7E7268', '#4E4640'] },
  horse: { L: 1.55, H: 1.5, R: 0.36, leg: 0.95, neck: 0.62, head: 0.5, legR: 0.055, coats: ['#5A3420', '#3A2418', '#1E1614', '#7A4A2A', '#8A847A'] },
};

function geos(kind) {
  const S = SPEC[kind], M = mergeGeos;
  // body: a long ellipsoid, a little deeper at the chest; sheep get a lumpy fleece
  const body = new THREE.SphereGeometry(1, 24, 14); body.scale(S.L * 0.55, S.R * (kind === 'sheep' ? 1.22 : 1.0), S.R * (kind === 'sheep' ? 1.25 : 0.95));
  { const p = body.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (S.L * 0.55); p.setY(i, p.getY(i) * (1 + 0.12 * x) - 0.02 * x * x);
    if (kind === 'sheep') { const k = 1 + 0.07 * Math.sin(p.getX(i) * 31) * Math.sin(p.getY(i) * 29) * Math.sin(p.getZ(i) * 27); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } } }
  body.computeVertexNormals();
  const parts = [tint(body, W)];
  if (kind === 'horse') {
    // saddle and blanket (the raiders')
    const sad = new THREE.SphereGeometry(0.3, 14, 8, 0, Math.PI * 2, 0, Math.PI * 0.32); sad.scale(1.1, 0.6, 1.05); sad.translate(0.05, S.R * 0.82, 0); parts.push(tint(sad, '#3A2216'));
    const bl = new THREE.CylinderGeometry(S.R * 1.02, S.R * 1.02, 0.5, 18, 1, true, -Math.PI * 0.62, Math.PI * 1.24); bl.rotateZ(Math.PI / 2); bl.rotateX(Math.PI / 2); bl.translate(0.02, 0.02, 0);
    bl.rotateY(0); parts.push(tint(bl, '#7A1E18'));
  }
  if (kind === 'donkey') {
    // panniers
    for (const s of [-1, 1]) { const pa = new THREE.BoxGeometry(0.38, 0.32, 0.16); pa.translate(0.05, -0.02, s * (S.R + 0.08)); parts.push(tint(pa, '#8A6A3A')); }
    const st = new THREE.BoxGeometry(0.4, 0.04, S.R * 2.3); st.translate(0.05, S.R * 0.95, 0); parts.push(tint(st, '#6A4A2A'));
  }
  const bodyG = M(parts);
  // neck + head, pivoting at the withers (local origin), pointing forward-up
  const hp = [];
  const neck = new THREE.CylinderGeometry(S.R * 0.42, S.R * 0.62, S.neck, 12); neck.translate(0, S.neck / 2, 0); neck.rotateZ(-0.75); hp.push(tint(neck, W));
  const hx = Math.sin(0.75) * S.neck, hy = Math.cos(0.75) * S.neck;
  const skull = new THREE.SphereGeometry(1, 16, 10); skull.scale(S.head * 0.5, S.head * 0.32, S.head * 0.28); skull.rotateZ(-0.9); skull.translate(hx + S.head * 0.22, hy - S.head * 0.12, 0);
  hp.push(tint(skull, kind === 'sheep' ? '#2A2420' : W));
  const muz = new THREE.SphereGeometry(1, 12, 8); muz.scale(S.head * 0.24, S.head * 0.2, S.head * 0.2); muz.translate(hx + S.head * 0.5, hy - S.head * 0.42, 0);
  hp.push(tint(muz, kind === 'donkey' ? '#C8C0B4' : kind === 'sheep' ? '#2A2420' : '#3A3430'));
  for (const s of [-1, 1]) {
    const eye = new THREE.SphereGeometry(S.head * 0.045, 6, 5); eye.translate(hx + S.head * 0.3, hy - S.head * 0.02, s * S.head * 0.2); hp.push(tint(eye, '#0A0808'));
    const earL = kind === 'donkey' ? 0.32 : kind === 'horse' ? 0.15 : 0.12;
    const ear = new THREE.ConeGeometry(S.head * 0.09, earL, 6); ear.rotateX(s * (kind === 'sheep' ? 1.3 : 0.35)); ear.translate(hx + S.head * 0.05, hy + S.head * 0.12 + earL * 0.4, s * S.head * 0.16);
    hp.push(tint(ear, kind === 'sheep' ? '#2A2420' : W));
    if (kind === 'goat') { const horn = new THREE.TorusGeometry(0.1, 0.018, 6, 10, Math.PI * 0.9); horn.rotateY(Math.PI / 2); horn.rotateX(0); horn.translate(hx - 0.02, hy + 0.12, s * 0.05); hp.push(tint(horn, '#8A7A62')); }
  }
  if (kind === 'goat') { const bd = new THREE.ConeGeometry(0.03, 0.12, 6); bd.rotateZ(Math.PI); bd.translate(hx + S.head * 0.4, hy - S.head * 0.6, 0); hp.push(tint(bd, '#3A3028')); }
  if (kind === 'horse' || kind === 'donkey') {
    // mane along the neck
    for (let k = 0; k < 8; k++) { const u = k / 7; const m = new THREE.BoxGeometry(0.05, 0.12, 0.04); m.rotateZ(-0.75); m.translate(Math.sin(0.75) * S.neck * u - 0.06, Math.cos(0.75) * S.neck * u + S.R * 0.45, 0); hp.push(tint(m, kind === 'horse' ? '#1A1210' : '#3A3430')); }
    if (kind === 'horse') { const br = new THREE.TorusGeometry(S.head * 0.21, 0.012, 4, 14); br.rotateY(Math.PI / 2); br.rotateZ(-0.9); br.translate(hx + S.head * 0.4, hy - S.head * 0.32, 0); hp.push(tint(br, '#2A1A10')); }
  }
  const headG = M(hp);
  // legs: upper from the shoulder/hip (local origin) down, lower from the knee
  const up = new THREE.CapsuleGeometry(S.legR * 1.5, S.leg * 0.48, 3, 8); up.translate(0, -S.leg * 0.24, 0);
  const upG = tint(up, W);
  const lo = new THREE.CapsuleGeometry(S.legR, S.leg * 0.44, 3, 8); lo.translate(0, -S.leg * 0.22, 0);
  const hoof = new THREE.CylinderGeometry(S.legR * 1.1, S.legR * 1.35, 0.06, 8); hoof.translate(0.01, -S.leg * 0.5 + 0.03, 0);
  const loG = M([tint(lo, kind === 'sheep' ? '#2A2420' : W), tint(hoof, '#141010')]);
  // tail
  const tl = kind === 'horse' ? 0.7 : kind === 'donkey' ? 0.5 : 0.16;
  const tail = new THREE.CylinderGeometry(kind === 'horse' ? 0.07 : 0.025, kind === 'horse' ? 0.04 : 0.02, tl, 8); tail.translate(0, -tl / 2, 0);
  const tailG = tint(tail, kind === 'horse' ? '#1A1210' : W);
  return { body: bodyG, head: headG, up: upG, lo: loG, tail: tailG };
}

export function buildHerd(kind, N, U, seed = 3) {
  const S = SPEC[kind], G = geos(kind), r = mulberry(seed);
  const PER = { body: 1, head: 1, up: 4, lo: 4, tail: 1 };
  const group = new THREE.Group(); group.name = kind;
  const meshes = {};
  for (const k of Object.keys(PER)) {
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: kind === 'horse' ? 0.6 : 0.95, metalness: 0 });
    underLit(mat, U, {
      vHead: 'varying vec3 vOP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvOP = position;' }, fHead: 'varying vec3 vOP;',
      frag: { '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= ${kind === 'sheep' ? '0.82 + 0.3 * vnoise3(vOP * 38.)' : kind === 'goat' ? '0.85 + 0.25 * vnoise3(vOP * vec3(12., 70., 12.))' : '0.9 + 0.12 * vnoise3(vOP * 20.)'};` },
    });
    const m = new THREE.InstancedMesh(G[k], mat, N * PER[k]);
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < N * PER[k]; i++) m.setColorAt(i, new THREE.Color(1, 1, 1));
    meshes[k] = m; group.add(m);
  }
  const coats = [];
  function dress(i, c) {
    const col = new THREE.Color(c ?? S.coats[Math.floor(r() * S.coats.length)]);
    coats[i] = col;
    for (const k of Object.keys(PER)) for (let j = 0; j < PER[k]; j++) meshes[k].setColorAt(i * PER[k] + j, col);
    for (const k of Object.keys(PER)) meshes[k].instanceColor.needsUpdate = true;
  }
  for (let i = 0; i < N; i++) dress(i);
  const used = new Uint8Array(N), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const tr = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), rz = (a) => new THREE.Matrix4().makeRotationZ(a), ry = (a) => new THREE.Matrix4().makeRotationY(a);
  const mul = (a, b) => new THREE.Matrix4().multiplyMatrices(a, b), sc = (s) => new THREE.Matrix4().makeScale(s, s, s);
  const saddles = Array.from({ length: N }, () => new THREE.Matrix4());
  function set(i, s) {
    used[i] = 1;
    const ph = s.phase ?? 0, wk = s.walk ?? 0, gal = Math.max(0, wk - 1);
    const bob = 0.03 * Math.min(1, wk) * Math.abs(Math.sin(ph * 2)) * S.H + gal * 0.08 * S.H * Math.sin(ph);
    const pitch = gal * 0.08 * Math.sin(ph + 0.6);
    const root = mul(mul(mul(tr(s.x, s.y ?? 0, s.z), ry(s.yaw ?? 0)), sc(s.scale ?? 1)), tr(0, S.H - S.R * 0.2 + bob, 0));
    const body = mul(root, rz(pitch));
    meshes.body.setMatrixAt(i, body);
    saddles[i].copy(mul(body, tr(0.05, S.R * 0.9, 0)));
    const g = s.graze ?? 0;
    const head = mul(mul(mul(body, tr(S.L * 0.42, S.R * 0.35, 0)), new THREE.Matrix4().makeRotationY(s.turn ?? 0)), rz(-1.25 * g + 0.08 * Math.sin(ph * 2) * Math.min(1, wk) + 0.05 * Math.sin((s.t ?? 0) * 1.7 + i)));
    meshes.head.setMatrixAt(i, head);
    meshes.tail.setMatrixAt(i, mul(mul(body, tr(-S.L * 0.52, S.R * 0.4, 0)), rz(-0.35 - 0.2 * gal + 0.1 * Math.sin((s.t ?? 0) * 3 + i * 1.3))));
    // legs: a trot (diagonal pairs) blending into a gallop (front pair, then hind pair)
    const legs = [[S.L * 0.36, -1, 0], [S.L * 0.36, 1, Math.PI], [-S.L * 0.36, -1, Math.PI], [-S.L * 0.36, 1, 0]];
    legs.forEach(([lx, side, off], j) => {
      const p = ph + off * (1 - Math.min(1, gal)) + (lx > 0 ? 0 : 1.2) * Math.min(1, gal) + (side > 0 ? 0.3 : 0) * Math.min(1, gal);
      const amp = 0.38 * Math.min(1, wk) + 0.35 * gal;
      const swing = amp * Math.sin(p);
      const lift = Math.max(0, Math.cos(p)) * (0.5 * Math.min(1, wk) + 0.6 * gal);
      const hip = mul(mul(body, tr(lx, -S.R * 0.3, side * S.R * 0.55)), rz(swing - pitch));
      meshes.up.setMatrixAt(i * 4 + j, hip);
      meshes.lo.setMatrixAt(i * 4 + j, mul(mul(hip, tr(0, -S.leg * 0.48, 0)), rz((lx > 0 ? -1 : 1) * lift)));
    });
  }
  function begin() { used.fill(0); }
  function commit() {
    for (let i = 0; i < N; i++) if (!used[i]) for (const k of Object.keys(PER)) for (let j = 0; j < PER[k]; j++) meshes[k].setMatrixAt(i * PER[k] + j, zero);
    for (const k of Object.keys(PER)) meshes[k].instanceMatrix.needsUpdate = true;
  }
  return { group, set, begin, commit, dress, saddle: (i) => saddles[i], N, spec: S };
}

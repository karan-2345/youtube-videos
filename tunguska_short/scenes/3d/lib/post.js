// scenes/3d/lib/post.js -- the Vanavara trading post, 1908 (built in metres; the scene scales it to world units).
// A log house with notched corners, a shingled gable roof and a porch along its east side with steps, posts and a rail;
// a storehouse on stilts, a woodpile, a fence of split rails, a barrel being hooped with an axe beside it, a yard of
// trodden earth and grass. Local frame: north is -z, east is +x; the porch steps come down at the north end.
//   buildPost() -> { group, parts: { barrel, axe, door, boards[], shutters[] }, porchSeat: Vector3, yaw }
import * as THREE from 'three';
import { mulberry, patch } from './common.js';
import { fogged } from './world.js';

function woodMat(hex, { rough = 0.85, grain = 18, dir = 'x' } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(hex), roughness: rough, metalness: 0 });
  return fogged(m, {
    vHead: 'varying vec3 vOP;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOP = position;' },
    fHead: 'varying vec3 vOP;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 q = vOP; ${dir === 'x' ? 'q = q.yzx;' : dir === 'z' ? 'q = q.xyz;' : 'q = q.zxy;'}
        float g = vnoise3(vec3(q.x * ${grain.toFixed(1)}, q.y * ${grain.toFixed(1)}, q.z * 1.2));
        float g2 = vnoise3(vec3(q.x * 70., q.y * 70., q.z * 3.));
        diffuseColor.rgb *= 0.62 + 0.5 * g + 0.18 * g2; }` },
  });
}

export function buildPost() {
  const group = new THREE.Group();
  const r = mulberry(1908);
  const logM = woodMat('#6A5646', { grain: 9, dir: 'x' }), logZ = woodMat('#6A5646', { grain: 9, dir: 'z' });
  const plankM = woodMat('#66564A', { grain: 30, dir: 'x' }), plankZ = woodMat('#66564A', { grain: 30, dir: 'z' });
  const shingleM = woodMat('#5A4A3E', { grain: 40, dir: 'z', rough: 0.9 });
  const darkM = new THREE.MeshStandardMaterial({ color: '#141210', roughness: 0.6 });
  const glassM = new THREE.MeshStandardMaterial({ color: '#1A2228', roughness: 0.05, metalness: 0.1, emissive: '#000000' });
  const add = (geo, mat, x, y, z, ry = 0, rz = 0, rx = 0) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
  };
  const W = 7, Dp = 5, Hw = 2.7, R0 = 0.14;                   // house: 7 m (x) by 5 m (z), walls 2.7 m
  // log walls: stacked logs, the ends sticking out at the corners
  for (let i = 0; i < 11; i++) {
    const y = 0.25 + i * R0 * 1.75;
    const off = i % 2 ? R0 * 0.85 : 0;
    for (const z of [-Dp / 2, Dp / 2]) add(new THREE.CylinderGeometry(R0 * (0.95 + 0.1 * r()), R0, W + 0.6, 10), logM, 0, y + off * 0, z, 0, Math.PI / 2);
    for (const x of [-W / 2, W / 2]) add(new THREE.CylinderGeometry(R0 * (0.95 + 0.1 * r()), R0, Dp + 0.6, 10), logZ, x, y + R0 * 0.87, 0, 0, 0, Math.PI / 2);
  }
  // gables and the roof (two shingled slopes along x), eaves overhang
  const ridgeH = Hw + 1.7;
  for (const z of [-1, 1]) {
    const slope = new THREE.BoxGeometry(W + 1.4, 0.08, Dp / 2 + 0.9);
    const m = add(slope, shingleM, 0, (Hw + ridgeH) / 2 + 0.15, z * (Dp / 4 + 0.35), 0, 0, -z * Math.atan2(1.7, Dp / 2));
    // shingle courses (thin strips) for texture
    for (let k = 0; k < 9; k++) {
      const s = new THREE.Mesh(new THREE.BoxGeometry(W + 1.42, 0.03, 0.06), shingleM);
      s.position.set(0, 0.05, (k / 8 - 0.5) * (Dp / 2 + 0.8)); m.add(s);
    }
  }
  const gab = new THREE.Shape(); gab.moveTo(-Dp / 2, 0); gab.lineTo(Dp / 2, 0); gab.lineTo(0, 1.7); gab.lineTo(-Dp / 2, 0);
  for (const x of [-W / 2, W / 2]) { const g = new THREE.ExtrudeGeometry(gab, { depth: 0.12, bevelEnabled: false }); g.translate(0, 0, -0.06); add(g, plankZ, x, Hw + 0.1, 0, Math.PI / 2); }
  // chimney
  add(new THREE.BoxGeometry(0.6, 1.6, 0.6), new THREE.MeshStandardMaterial({ color: '#6A5A50', roughness: 0.95 }), -1.6, ridgeH + 0.2, 0.6);
  // windows (north and east walls) with frames and shutters
  const shutters = [];
  const windowAt = (x, z, ry) => {
    const f = add(new THREE.BoxGeometry(0.9, 0.8, 0.12), plankM, x, 1.5, z, ry);
    add(new THREE.BoxGeometry(0.75, 0.65, 0.04), glassM, x + Math.sin(ry) * 0.05, 1.5, z + Math.cos(ry) * 0.05, ry);
    for (const s of [-1, 1]) {
      const sh = new THREE.Group(); sh.position.set(x + Math.cos(ry) * s * 0.45 + Math.sin(ry) * 0.08, 1.5, z - Math.sin(ry) * s * 0.45 + Math.cos(ry) * 0.08); sh.rotation.y = ry;
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 0.04), plankZ); p.position.x = s * 0.21; p.castShadow = true; sh.add(p);
      group.add(sh); shutters.push({ g: sh, s, ry });
    }
    return f;
  };
  windowAt(-1.5, -Dp / 2 - 0.16, Math.PI); windowAt(1.6, -Dp / 2 - 0.16, Math.PI); windowAt(W / 2 + 0.16, 1.2, Math.PI / 2);
  // the door on the east wall
  const door = add(new THREE.BoxGeometry(0.08, 1.9, 0.95), plankM, W / 2 + 0.16, 1.4, -0.6);
  // porch along the east side: floor 0.55 m up, posts, rail, its own little roof
  const PX = W / 2 + 0.2, PW = 1.7;
  add(new THREE.BoxGeometry(PW, 0.1, Dp + 0.4), plankZ, PX + PW / 2, 0.55, 0);
  for (let k = 0; k < 14; k++) add(new THREE.BoxGeometry(PW, 0.02, 0.005), darkM, PX + PW / 2, 0.605, -Dp / 2 + k * (Dp + 0.4) / 14);
  for (const z of [-Dp / 2, -0.2, Dp / 2]) add(new THREE.CylinderGeometry(0.08, 0.09, 2.4, 8), logM, PX + PW - 0.1, 1.75, z);
  add(new THREE.BoxGeometry(0.08, 0.08, Dp - 1.2), plankZ, PX + PW - 0.1, 1.45, 0.6);
  for (let k = 0; k < 10; k++) add(new THREE.BoxGeometry(0.05, 0.85, 0.05), plankZ, PX + PW - 0.1, 1.0, -0.2 + k * 0.29);
  add(new THREE.BoxGeometry(PW + 0.4, 0.06, Dp + 0.8), shingleM, PX + PW / 2, 3.0, 0, 0, -0.22);
  // steps at the north end of the porch, going down to the north
  for (let k = 0; k < 3; k++) add(new THREE.BoxGeometry(PW - 0.2, 0.12, 0.32), plankM, PX + PW / 2, 0.42 - k * 0.17, -Dp / 2 - 0.35 - k * 0.3);
  // the storehouse on stilts (labaz) to the south-east, a woodpile, barrels
  const lab = new THREE.Group(); lab.position.set(9, 0, 6); group.add(lab);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.2, 8), logM); p.position.set(x * 1.1, 1.1, z * 0.9); p.castShadow = true; lab.add(p); }
  for (let i = 0; i < 6; i++) for (const z of [-1, 1]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.8, 8), logM); l.rotation.z = Math.PI / 2; l.position.set(0, 2.3 + i * 0.2, z * 1.0); l.castShadow = true; lab.add(l); }
  const lr = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.08, 2.8), shingleM); lr.position.set(0, 3.7, 0); lr.rotation.z = 0.15; lr.castShadow = true; lab.add(lr);
  for (let i = 0; i < 40; i++) {
    const l = add(new THREE.CylinderGeometry(0.09 + 0.03 * r(), 0.1, 1.0, 7), woodMat('#8A6A48', { grain: 20, dir: 'y' }), -5.2 + (i % 8) * 0.0, 0.12 + Math.floor(i / 8) * 0.19, -1.8 + (i % 8) * 0.22, 0, 0, Math.PI / 2);
    l.position.x = -W / 2 - 0.8;
  }
  // the barrel being hooped, and the axe leaning on it
  const barrel = new THREE.Group(); barrel.position.set(PX + PW + 0.7, 0, -Dp / 2 - 1.3); group.add(barrel);
  const bg = new THREE.CylinderGeometry(0.33, 0.33, 0.85, 20, 6);
  const bp = bg.attributes.position; for (let i = 0; i < bp.count; i++) { const y = bp.getY(i); const k = 1 + 0.12 * (1 - (y / 0.425) ** 2); bp.setX(i, bp.getX(i) * k); bp.setZ(i, bp.getZ(i) * k); }
  bg.computeVertexNormals();
  const bm = new THREE.Mesh(bg, woodMat('#7E5E3E', { grain: 25, dir: 'y' })); bm.position.y = 0.43; bm.castShadow = true; barrel.add(bm);
  for (const y of [0.12, 0.3, 0.56, 0.74]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.355 + 0.03 * (1 - Math.abs(y - 0.43) / 0.43), 0.012, 6, 28), new THREE.MeshStandardMaterial({ color: '#3A3530', roughness: 0.4, metalness: 0.7 })); h.rotation.x = Math.PI / 2; h.position.y = y; barrel.add(h); }
  const axe = new THREE.Group();
  const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.75, 8), woodMat('#9A7A52', { grain: 30, dir: 'y' })); haft.position.y = 0.375; axe.add(haft);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.1, 0.025), new THREE.MeshStandardMaterial({ color: '#5A5A5E', roughness: 0.35, metalness: 0.9 })); blade.position.set(0.07, 0.72, 0); axe.add(blade);
  axe.traverse((o) => { o.castShadow = true; });
  group.add(axe);
  // split-rail fence to the north (its boards fly in the blast)
  const boards = [];
  for (let k = 0; k < 14; k++) {
    const x = -6 + k * 1.6, z = -9.5 + 0.3 * Math.sin(k);
    add(new THREE.CylinderGeometry(0.06, 0.07, 1.3, 6), logM, x, 0.65, z);
    for (const y of [0.45, 0.95]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.05), plankM); b.position.set(x + 0.8, y, z); b.castShadow = true; group.add(b);
      boards.push({ m: b, p0: b.position.clone(), seed: r() });
    }
  }
  // the yard: trodden earth around the house, grass beyond, a path
  const yard = new THREE.Mesh(new THREE.CircleGeometry(16, 64), fogged(new THREE.MeshStandardMaterial({ color: '#4A3F30', roughness: 1 }), {
    vHead: 'varying vec3 vOP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOP = position;' }, fHead: 'varying vec3 vOP;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { float d = length(vOP.xy); float n = vnoise(vOP.xy * 1.3), n2 = vnoise(vOP.xy * 9.);
        vec3 grass = mix(vec3(0.16, 0.2, 0.07), vec3(0.28, 0.3, 0.12), n2);
        vec3 earth = mix(vec3(0.2, 0.15, 0.1), vec3(0.32, 0.25, 0.17), n2);
        float e = 1. - smoothstep(5., 9. + 3. * n, d);
        diffuseColor.rgb = mix(grass, earth, e) * (0.75 + 0.5 * n);
        diffuseColor.a = 1. - smoothstep(12., 16., d); }` },
  }));
  yard.material.transparent = true;
  yard.rotation.x = -Math.PI / 2; yard.position.y = 0.01; yard.receiveShadow = true; group.add(yard);
  return {
    group, parts: { barrel, axe, door, boards, shutters, bm },
    // where the man sits: the top step at the north end of the porch, facing north
    porchSeat: new THREE.Vector3(PX + PW / 2, 0.45, -Dp / 2 - 0.25),
  };
}

// scenes/3d/lib/nest.js -- the fungus garden: a chamber under the mound with a comb of chewed grass.
//
//   buildNest(P)  { group, comb, nodules, straw, workers, set({...}) }
//     chamber   a cave of red soil (back faces), with tunnel mouths.
//     comb      the fungus comb: a sponge of thin walls (a gyroid inside a lumpy blob), tan, darker in its depths.
//     nodules   the fungus's little white fruit (Termitomyces nodules) on the comb's crests; they grow on cue.
//     straw     bits of dry grass: a pile on the comb that whitens with mycelium, and pieces carried in.
//     workers   termites on and around the comb; carriers walk in from the tunnel with grass.
// Units: metres. The comb is about 18 cm across; a worker is 5.6 mm long.
import * as THREE from 'three';
import { NOISE, BUMP, mulberry, smooth } from './common.js';
import { meshSDF, ellipsoid as sdEll, smin } from './sdf.js';
import { Termites, JAW } from './termite.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);

// value noise in JS (3D) for the comb field
function h3(x, y, z) { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); }
function vn3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(ix, iy, iz), h3(ix + 1, iy, iz), fx), L(h3(ix, iy + 1, iz), h3(ix + 1, iy + 1, iz), fx), fy),
    L(L(h3(ix, iy, iz + 1), h3(ix + 1, iy, iz + 1), fx), L(h3(ix, iy + 1, iz + 1), h3(ix + 1, iy + 1, iz + 1), fx), fy), fz);
}

export const FLOOR = (x, z) => 0.003 * (vn3(x * 40, 0, z * 40) - 0.5);

export function buildNest(P) {
  const group = new THREE.Group();

  // ---------------------------------------------------------------- the chamber
  const ch = new THREE.IcosahedronGeometry(1, 6);
  {
    const p = ch.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = vn3(x * 3 + 5, y * 3, z * 3) - 0.5, n2 = vn3(x * 9, y * 9 + 2, z * 9) - 0.5;
      const k = 1 + 0.12 * n + 0.04 * n2;
      let X = x * 0.34 * k, Y = y * 0.17 * k + 0.07, Z = z * 0.28 * k;
      if (Y < 0.0) Y = -0.002 + 0.004 * n2;               // a flat floor
      p.setXYZ(i, X, Y, Z);
    }
    ch.computeVertexNormals();
  }
  const MOUTHS = [V(-0.3, 0.035, 0.06), V(0.27, 0.06, -0.12), V(0.05, 0.15, -0.24)];
  const wallU = { uMouth0: { value: MOUTHS[0] }, uMouth1: { value: MOUTHS[1] }, uMouth2: { value: MOUTHS[2] } };
  const wallM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.96, side: THREE.BackSide });
  wallM.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wallU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n ${BUMP}\n varying vec3 vO; uniform vec3 uMouth0, uMouth1, uMouth2; float gh; float mo;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float fw = length(fwidth(vO));
        vec2 c1 = cell2(vO.xz * 900. + vO.y * 300.);
        float pel = (1. - smoothstep(0.15, 0.7, c1.x)) * smoothstep(0.0012, 0.0004, fw);
        float n = vnoise3(vO * 30.), n2 = vnoise3(vO * 140.);
        vec3 col = mix(vec3(0.42, 0.19, 0.09), vec3(0.62, 0.32, 0.16), n);
        col *= 0.8 + 0.3 * n2 + 0.15 * pel * c1.y;
        // the floor is trodden, paler and smoother
        col = mix(col, vec3(0.58, 0.35, 0.2), smoothstep(0.02, 0.0, vO.y) * 0.5);
        mo = 0.;
        mo = max(mo, 1. - smoothstep(0.018, 0.026, distance(vO, uMouth0)));
        mo = max(mo, 1. - smoothstep(0.02, 0.03, distance(vO, uMouth1)));
        mo = max(mo, 1. - smoothstep(0.016, 0.024, distance(vO, uMouth2)));
        col *= 1. - 0.92 * mo;
        // small pores everywhere (the walls are full of galleries)
        vec2 c2 = cell2(vO.xy * 60. + vO.z * 40.);
        col *= 1. - 0.6 * (1. - smoothstep(0.08, 0.16, c2.x)) * step(0.7, c2.y);
        gh = 0.0008 * n + 0.00025 * n2 + 0.00015 * pel - 0.004 * mo;
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, gh, 1.0);');
  };
  wallM.customProgramCacheKey = () => 'nest-wall';
  const chamber = new THREE.Mesh(ch, wallM); chamber.receiveShadow = true; group.add(chamber);

  // ---------------------------------------------------------------- the comb (a sponge in a lumpy blob)
  const L = 0.011, K = 2 * Math.PI / L;
  const lobes = [sdEll([0, 0.035, 0], [0.085, 0.045, 0.065]), sdEll([0.05, 0.028, 0.03], [0.055, 0.035, 0.045]), sdEll([-0.055, 0.025, -0.02], [0.05, 0.032, 0.05])];
  const blob = (x, y, z) => {
    let d = lobes[0](x, y, z); d = smin(d, lobes[1](x, y, z), 0.02); d = smin(d, lobes[2](x, y, z), 0.02);
    d += 0.006 * (vn3(x * 60, y * 60, z * 60) - 0.5);
    return Math.max(d, -y + 0.0005);                     // sits on the floor
  };
  const field = (x, y, z) => {
    const b = blob(x, y, z);
    if (b > 0.004) return b;
    const wx = x + 0.0025 * (vn3(x * 140, y * 140, z * 140) - 0.5), wy = y + 0.0025 * (vn3(x * 140 + 7, y * 140, z * 140) - 0.5), wz = z;
    const g = Math.sin(K * wx) * Math.cos(K * wy) + Math.sin(K * wy) * Math.cos(K * wz) + Math.sin(K * wz) * Math.cos(K * wx);
    const sheet = (Math.abs(g) - 0.42) / (K * 1.45);
    // the outer crust is closed in places, so it reads as a lumpy comb, not a lattice
    const crust = Math.abs(b + 0.0012) - 0.0009;
    const shell = vn3(x * 45, y * 45, z * 45) > 0.55 ? crust : 1;
    return Math.max(b, Math.min(sheet, shell));
  };
  const combGeo = meshSDF(field, [[-0.15, -0.002, -0.1], [0.12, 0.085, 0.1]], 0.0017, {
    attrSize: 1, attrs: (x, y, z, out, o) => { out[o] = Math.max(0, -blob(x, y, z)); },
  });
  combGeo.setAttribute('aDepth', new THREE.BufferAttribute(combGeo.userData.extra, 1));
  const combU = { uMyc: { value: 0 } };
  const combM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  combM.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, combU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n attribute float aDepth; varying float vD; varying vec3 vO;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vD = aDepth; vO = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n ${BUMP}\n varying float vD; varying vec3 vO; uniform float uMyc; float gh;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float n = vnoise3(vO * 260.), n2 = vnoise3(vO * 900.);
        float dep = smoothstep(0.0, 0.02, vD);
        vec3 col = mix(vec3(0.74, 0.6, 0.42), vec3(0.5, 0.36, 0.22), smoothstep(0.3, 0.8, n));
        col = mix(col, vec3(0.2, 0.12, 0.07), dep * 0.85);
        // older comb at the bottom is darker; fresh comb on top is paler
        col = mix(col, vec3(0.84, 0.74, 0.58), smoothstep(0.04, 0.075, vO.y) * 0.35);
        // white mycelium in fluffy patches
        float my = smoothstep(0.62, 0.8, vnoise3(vO * 420.) * 0.7 + n2 * 0.3) * (1. - dep);
        col = mix(col, vec3(0.95, 0.93, 0.88), my * 0.7);
        col *= 0.85 + 0.25 * n2;
        gh = 0.00018 * n2 + 0.0003 * n;
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, gh, 1.0);')
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n reflectedLight.indirectDiffuse *= 1. - 0.8 * smoothstep(0., 0.015, vD); reflectedLight.directDiffuse *= 1. - 0.6 * smoothstep(0.004, 0.02, vD);');
  };
  combM.customProgramCacheKey = () => 'nest-comb';
  const comb = new THREE.Mesh(combGeo, combM); comb.castShadow = true; comb.receiveShadow = true; group.add(comb);

  // standing spots on the comb crests (upward, outer surface)
  const cp = combGeo.attributes.position, cn = combGeo.attributes.normal, dep = combGeo.userData.extra;
  const crest = [];
  for (let i = 0; i < cp.count; i += 3) if (cn.getY(i) > 0.75 && dep[i] < 0.0025 && cp.getY(i) > 0.02) crest.push(i);
  const rn = mulberry(41);

  // ---------------------------------------------------------------- nodules
  const NOD = 520;
  const nodG = new THREE.IcosahedronGeometry(1, 2);
  const nodM = new THREE.MeshPhysicalMaterial({ color: C('#F4EEE2'), roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3, sheen: 0.6, sheenColor: C('#FFFFFF') });
  const nodules = new THREE.InstancedMesh(nodG, nodM, NOD); nodules.castShadow = true; nodules.receiveShadow = true; nodules.frustumCulled = false;
  const nodData = Array.from({ length: NOD }, () => {
    const i = crest[Math.floor(rn() * crest.length)];
    return { p: V(cp.getX(i), cp.getY(i), cp.getZ(i)), n: V(cn.getX(i), cn.getY(i), cn.getZ(i)), r: 0.0007 + 0.0011 * rn() ** 2, birth: rn(), k: rn() };
  });

  // ---------------------------------------------------------------- straw
  const strawG = new THREE.CylinderGeometry(0.00026, 0.0003, 1, 6, 1); strawG.rotateZ(Math.PI / 2);   // along x, length 1
  const strawU = { uMyc: { value: 0 } };
  const strawM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  strawM.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, strawU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vO; varying vec3 vI;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position; vI = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n varying vec3 vO; varying vec3 vI; uniform float uMyc;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float ang = atan(vO.z, vO.y);
        float rib = 0.85 + 0.15 * sin(ang * 8.);
        vec3 col = mix(vec3(0.86, 0.7, 0.4), vec3(0.7, 0.52, 0.27), vnoise(vec2(vO.x * 30., ang) + vI.xz * 900.)) * rib;
        float on = step(0.01, vI.y) * step(vI.y, 0.12);
        float my = smoothstep(0.35, 0.75, vnoise(vec2(vO.x * 60., ang * 2.) + vI.xz * 700.) * 0.5 + uMyc * 0.9 - 0.2);
        col = mix(col, vec3(0.97, 0.96, 0.92), my * uMyc);
        diffuseColor.rgb = col;`);
  };
  strawM.customProgramCacheKey = () => 'nest-straw';
  const STRAW = 220;
  const straw = new THREE.InstancedMesh(strawG, strawM, STRAW); straw.castShadow = true; straw.receiveShadow = true; straw.frustumCulled = false;
  // a pile on top of the comb, at its highest crest
  let topI = crest[0]; for (const i of crest) if (cp.getY(i) > cp.getY(topI)) topI = i;
  const PILE = V(cp.getX(topI), cp.getY(topI), cp.getZ(topI));
  const pile = Array.from({ length: 150 }, () => {
    const a = rn() * 6.283, r = Math.sqrt(rn()) * 0.018;
    return { p: PILE.clone().add(V(Math.cos(a) * r, 0.0006 + rn() * 0.003 * (1 - r / 0.018), Math.sin(a) * r)), rot: [rn() * 0.5, rn() * 6.283, rn() * 0.5], len: 0.004 + 0.005 * rn() };
  });

  // ---------------------------------------------------------------- workers
  const workers = new Termites(46, { hi: true });
  group.add(workers.mesh);
  const qUp = new THREE.Quaternion(), qYaw = new THREE.Quaternion(), UP = V(0, 1, 0);
  const sitters = Array.from({ length: 22 }, () => {
    const i = crest[Math.floor(rn() * crest.length)];
    const n = V(cn.getX(i), cn.getY(i), cn.getZ(i));
    return { p: V(cp.getX(i), cp.getY(i), cp.getZ(i)), n, yaw: rn() * 6.283, seed: rn(), s: 0.9 + 0.2 * rn() };
  });
  // carriers: from the tunnel mouth along the floor to the comb's foot, and back
  const MOUTH = MOUTHS[0];
  const carriers = Array.from({ length: 20 }, (_, k) => ({ ph: k / 20 + rn() * 0.02, off: (rn() - 0.5) * 0.012, seed: rn(), s: 0.95 + 0.1 * rn() }));
  const PATH = [V(MOUTH.x + 0.01, 0, MOUTH.z), V(-0.2, 0, 0.07), V(-0.13, 0, 0.06), V(-0.085, 0, 0.045)];
  const pathCurve = new THREE.CatmullRomCurve3(PATH);
  const pathLen = pathCurve.getLength();

  group.add(nodules, straw);
  const ob = new THREE.Object3D(), mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3();

  /** grow: nodules (0..1); myc: mycelium on the straw pile (0..1); walk: metres walked; pileOn: pile size 0..1. */
  function set({ t = 0, W = 1, grow = 1, myc = 0, walk = 0, pileOn = 1, sunV = null }) {
    combU.uMyc.value = myc; strawU.uMyc.value = myc;
    // nodules
    let n = 0;
    for (const d of nodData) {
      const g = smooth(d.birth * 0.85, d.birth * 0.85 + 0.15, grow);
      if (g <= 0.001) continue;
      ob.position.copy(d.p).addScaledVector(d.n, d.r * 0.6 * g);
      ob.quaternion.identity(); ob.scale.set(d.r * g, d.r * g * 0.92, d.r * g);
      ob.updateMatrix(); nodules.setMatrixAt(n++, ob.matrix);
    }
    nodules.count = n; nodules.instanceMatrix.needsUpdate = true;
    // straw: the pile, then pieces in the carriers' jaws
    let s = 0;
    const nPile = Math.round(pile.length * pileOn);
    for (let i = 0; i < nPile; i++) {
      const b = pile[i];
      ob.position.copy(b.p); ob.rotation.set(b.rot[0], b.rot[1], b.rot[2]); ob.scale.set(b.len, 1, 1); ob.updateMatrix(); straw.setMatrixAt(s++, ob.matrix);
    }
    workers.begin();
    for (const w of sitters) {
      qUp.setFromUnitVectors(UP, w.n); qYaw.setFromAxisAngle(UP, w.yaw + 0.25 * Math.sin(t * W * 7 + w.seed * 6)); q.copy(qUp).multiply(qYaw);
      workers.add({ p: w.p, q, s: w.s, phase: 0, walk: 0.1, seed: w.seed, jaw: 0.9 });
    }
    for (const c of carriers) {
      const u = ((walk / (pathLen * 2) + c.ph) % 1 + 1) % 1;
      const inb = u < 0.5;
      const v = inb ? u * 2 : 2 - u * 2;
      const p = pathCurve.getPointAt(Math.min(0.999, Math.max(0.001, v)));
      const tg = pathCurve.getTangentAt(Math.min(0.999, Math.max(0.001, v)));
      if (!inb) tg.negate();
      const side = V(-tg.z, 0, tg.x);
      p.addScaledVector(side, c.off + (inb ? 0.004 : -0.004));
      p.y = FLOOR(p.x, p.z);
      const yaw = Math.atan2(-tg.z, tg.x);
      workers.add({ p, yaw, s: c.s, phase: walk / 0.0016 + c.seed * 9, walk: 1, seed: c.seed, jaw: 0.3 });
      if (inb) {
        ob.position.copy(p); ob.rotation.set(0, yaw, 0); ob.scale.setScalar(c.s); ob.updateMatrixWorld(true);
        const jp = ob.localToWorld(JAW.clone());
        ob.position.copy(jp); ob.rotation.set(0, yaw + Math.PI / 2 + 0.3 * (c.seed - 0.5), 0.12); ob.scale.set(0.006, 1, 1); ob.updateMatrix(); straw.setMatrixAt(s++, ob.matrix);
      }
    }
    straw.count = s; straw.instanceMatrix.needsUpdate = true;
    workers.commit(t, W, sunV);
  }
  return { group, chamber, comb, nodules, straw, workers, set, PILE, MOUTH, MOUTHS, wallM, combM };
}

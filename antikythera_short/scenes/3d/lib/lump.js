// scenes/3d/lib/lump.js -- the lump the divers brought up (centimetres): sea concretion over the corroded machine.
//   buildLump(uni) -> { group, mesh, pieces[3], gear, setSplit(k), planes }
// A rounded slab (superellipsoid, 24 x 40 x 15 cm) with lumpy displacement, pits and the relief of the four-spoked
// main wheel showing on its face (as on fragment A). For the museum it also comes as three pieces that fit together
// (the same surface clipped by two planes) which drift apart as the lump cracks; piece 0 carries a corroded gear
// whose teeth show in the broken face.
import * as THREE from 'three';
import { mulberry, vnoise, fbm } from './common.js';
import { crustMat, bronzeMat } from './bronze.js';
import { gearGeometry } from './machine.js';

const DIM = { a: 12.2, b: 20.0, c: 7.4, p: 3.2 };

function lumpGeometry() {
  const g = new THREE.IcosahedronGeometry(1, 48);
  const p = g.attributes.position, rel = new Float32Array(p.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    // superellipsoid radius along v
    const s = Math.pow(Math.pow(Math.abs(v.x / DIM.a), DIM.p) + Math.pow(Math.abs(v.y / DIM.b), DIM.p) + Math.pow(Math.abs(v.z / DIM.c), DIM.p), -1 / DIM.p);
    const q = v.clone().multiplyScalar(s);
    // lumpy concretion: big lumps, small knobs, pits
    const n = fbm(q.x * 0.09 + 3, q.y * 0.09 + q.z * 0.07, 4) - 0.5, k = fbm(q.x * 0.45 + q.z * 0.3, q.y * 0.45 + 7, 3) - 0.5;
    const pit = Math.max(0, vnoise(q.x * 0.8 + q.z * 0.5, q.y * 0.8) - 0.78) * 6;
    let d = n * 3.6 + k * 1.0 - pit * 0.6;
    // the wheel in relief on the front face (rim, four spokes, hub)
    let r = 0;
    if (v.z > 0.25) {
      const x = q.x, y = q.y - 0.6, rr = Math.sqrt(x * x + y * y), a = Math.atan2(y, x);
      const rim = Math.exp(-((rr - 6.2) ** 2) / 0.28);
      const sp = Math.max(0, Math.cos(4 * (a - 0.3))) ** 40 * (rr < 6.0 ? 1 : 0) * (rr > 0.6 ? 1 : 0);
      const hub = Math.exp(-(rr * rr) / 0.6);
      const teeth = Math.exp(-((rr - 6.55) ** 2) / 0.06) * (0.6 + 0.4 * Math.sin(a * 224));
      r = Math.min(1, rim + sp * 0.9 + hub + teeth * 0.6) * Math.min(1, (v.z - 0.25) * 3);
      d = d * (1 - 0.7 * r) + r * 0.55 - 0.7 * (rr < 6.0 ? 1 : 0) * Math.min(1, (v.z - 0.25) * 3) * (1 - r) * 0.6;
    }
    rel[i] = r;
    const nrm = v.clone();
    p.setXYZ(i, q.x + nrm.x * d, q.y + nrm.y * d, q.z + nrm.z * d);
  }
  g.setAttribute('relief', new THREE.BufferAttribute(rel, 1));
  g.computeVertexNormals();
  return g;
}

export function buildLump(uni) {
  const group = new THREE.Group();
  const geo = lumpGeometry();
  const mat = crustMat(uni);
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'lump';
  group.add(mesh);
  // the three pieces (museum): two cut planes through the lump, local frame
  // the lump splits along a layer (parallel to the plates, just above the main wheel) and the upper layer breaks in two
  const P1 = new THREE.Plane(new THREE.Vector3(0.008, 0.004, -1).normalize(), 1.42);    // keeps z < ~1.35 (the layer with the wheel)
  const P2 = new THREE.Plane(new THREE.Vector3(1, 0.25, 0).normalize(), -0.8);        // splits the upper layer left / right
  const defs = [[[P1, 1]], [[P1, -1], [P2, 1]], [[P1, -1], [P2, -1]]];
  const pieces = defs.map((def, i) => {
    const m = crustMat(uni);
    const planesW = def.map(() => new THREE.Plane());
    m.clippingPlanes = planesW; m.clipShadows = true;
    const pm = new THREE.Mesh(geo, m); pm.castShadow = true; pm.receiveShadow = true; pm.name = 'piece' + i;
    const g = new THREE.Group(); g.add(pm); group.add(g);
    return { g, mesh: pm, def, planesW };
  });
  // a corroded gear inside piece 0, cut by the same plane (its teeth show in the broken face)
  const gU = Object.assign({}, uni, { uCorr: { value: 0.45 } });     // the gear in the break: bronze shows through
  const gmat = bronzeMat(gU, { color: '#A87A40', rough: 0.35 });
  gmat.clippingPlanes = pieces[0].planesW;
  const gear = new THREE.Mesh(gearGeometry(224, { th: 0.3, spokes: 4, seed: 4 }), gmat);
  gear.position.set(0, 0.6, 1.0); gear.rotation.z = 0.3; gear.castShadow = true; gear.receiveShadow = true;
  pieces[0].g.add(gear);
  const gear2 = new THREE.Mesh(gearGeometry(64, { th: 0.25, spokes: 3, seed: 5 }), gmat);
  gear2.position.set(0, 0.6, 0.55); pieces[0].g.add(gear2);
  // the inside of the break: a dark, rough fill just under the cut (so the lower layer reads solid)
  const fillM = crustMat(uni); fillM.clippingPlanes = pieces[0].planesW;
  const fillG = new THREE.CircleGeometry(1, 96, 0, Math.PI * 2); { const q = new THREE.PlaneGeometry(2, 2, 90, 140); fillG.copy(q); }
  { const p = fillG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, (fbm(x * 6 + 2, y * 9, 4) - 0.5) * 0.5 + (vnoise(x * 30, y * 40) - 0.5) * 0.12); } fillG.computeVertexNormals(); }
  const fillMat = new THREE.MeshStandardMaterial({ color: '#2A261C', roughness: 1 });
  fillMat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = position.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ;\nfloat hq(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }')
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n if (pow(abs(vQ.x) * 1.04, 3.2) + pow(abs(vQ.y) * 1.03, 3.2) > 0.93) discard;')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.6 + 0.8 * hq(floor(vQ * 140.)) * 0.5 + 0.3 * sin(vQ.x * 40. + vQ.y * 23.) * 0.2;');
  };
  const fill = new THREE.Mesh(fillG, fillMat); fill.receiveShadow = true;
  fill.scale.set(12.6, 20.2, 1); fill.position.set(0, 0, 0.45); fill.material.clippingPlanes = pieces[0].planesW.concat([]); fill.userData.outline = true; pieces[0].g.add(fill);
  const tmp = new THREE.Plane();
  /** Split: k 0 (whole) .. 1 (apart). Pieces drift and tilt; clip planes follow their pieces. */
  function setSplit(k, on = true) {
    mesh.visible = !on;
    for (const pc of pieces) pc.g.visible = on;
    if (!on) return;
    const off = [[0, 0, 0, 0, 0], [7.5, 1.5, 2.6, 0.05, 0.32], [-8.0, -1.2, 2.2, -0.06, -0.3]];
    pieces.forEach((pc, i) => {
      const o = off[i];
      pc.g.position.set(o[0] * k, o[1] * k, o[2] * k);
      pc.g.rotation.set(o[3] * k, o[4] * k, i ? (i - 1.5) * 0.08 * k : 0);
      pc.g.updateMatrixWorld(true);
      pc.def.forEach(([pl, sgn], j) => {
        tmp.copy(pl); if (sgn < 0) tmp.negate();
        pc.planesW[j].copy(tmp).applyMatrix4(pc.g.matrixWorld);
      });
    });
  }
  setSplit(0, false);
  return { group, mesh, pieces, gear, gear2, setSplit, mat };
}

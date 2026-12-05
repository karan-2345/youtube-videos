// scenes/3d/lib/construct.js -- the building site, 1959-1967: tower cranes (lattice mast, jib, counter-jib, cab,
// the hook on its cable), the casting yard's rows of identical precast rib segments, and a segment on the hook.
import * as THREE from 'three';
import { mulberry } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function lattice(members, a, b, w, n, out) {
  // a square lattice girder from a to b (width w): 4 chords, rungs and diagonals
  const d = b.clone().sub(a), L = d.length(); d.normalize();
  const up = Math.abs(d.y) > 0.9 ? V3(1, 0, 0) : V3(0, 1, 0);
  const s1 = up.clone().cross(d).normalize().multiplyScalar(w / 2), s2 = d.clone().cross(s1).normalize().multiplyScalar(w / 2);
  const corners = [s1.clone().add(s2), s1.clone().sub(s2), s1.clone().negate().sub(s2), s1.clone().negate().add(s2)];
  for (const c of corners) out.push([a.clone().add(c), b.clone().add(c), members.chord]);
  for (let k = 0; k <= n; k++) {
    const p = a.clone().addScaledVector(d, L * k / n);
    for (let i = 0; i < 4; i++) {
      out.push([p.clone().add(corners[i]), p.clone().add(corners[(i + 1) % 4]), members.rung]);
      if (k < n) out.push([p.clone().add(corners[i]), p.clone().addScaledVector(d, L / n).add(corners[(i + 1) % 4]), members.diag]);
    }
  }
}

export function buildCrane(height = 72, jib = 52, color = '#E3A126') {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.55, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2A2C2E, roughness: 0.6, metalness: 0.4 });
  const mast = [], top = [];
  lattice({ chord: 0.32, rung: 0.16, diag: 0.12 }, V3(0, 0, 0), V3(0, height, 0), 2.2, Math.round(height / 2.6), mast);
  const slew = new THREE.Group(); slew.position.y = height; g.add(slew);
  lattice({ chord: 0.26, rung: 0.12, diag: 0.1 }, V3(0, 0.6, 0), V3(jib, 0.6, 0), 1.6, Math.round(jib / 2.4), top);
  lattice({ chord: 0.26, rung: 0.12, diag: 0.1 }, V3(0, 0.6, 0), V3(-16, 0.6, 0), 1.6, 7, top);
  // the tower head and its ties
  top.push([V3(0, 0, 0), V3(0, 9, 0), 0.4], [V3(0, 9, 0), V3(jib * 0.7, 1.4, 0), 0.12], [V3(0, 9, 0), V3(-15, 1.4, 0), 0.12]);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const inst = (list, parent) => {
    const im = new THREE.InstancedMesh(box, mat, list.length);
    list.forEach(([a, b, th], i) => {
      const mid = a.clone().add(b).multiplyScalar(0.5), d = b.clone().sub(a), L = d.length();
      im.setMatrixAt(i, new THREE.Matrix4().compose(mid, new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), d.normalize()), V3(th, th, L + th)));
    });
    im.castShadow = true; parent.add(im);
  };
  inst(mast, g); inst(top, slew);
  const cw = new THREE.Mesh(new THREE.BoxGeometry(5, 3, 2.4), new THREE.MeshStandardMaterial({ color: 0x8A8478, roughness: 0.9 })); cw.position.set(-13, -1, 0); cw.castShadow = true; slew.add(cw);
  const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.2), mat); cab.position.set(1.8, -1.2, 1.8); slew.add(cab);
  const cabW = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.0, 2.25), dark); cabW.position.set(1.8, -0.9, 1.8); slew.add(cabW);
  const trolley = new THREE.Group(); slew.add(trolley);
  const tr = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.6, 1.8), dark); trolley.add(tr);
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 4), dark); trolley.add(cable);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.1, 0.5), mat); trolley.add(hook);
  /** slew angle (rad), trolley distance along the jib, hook drop below the jib */
  function pose(angle, reach, drop) {
    slew.rotation.y = angle;
    trolley.position.set(reach, -0.2, 0);
    cable.scale.y = Math.max(0.1, drop); cable.position.y = -drop / 2;
    hook.position.y = -drop - 0.4;
  }
  pose(0, jib * 0.6, 10);
  const hookWorld = () => hook.getWorldPosition(V3(0, 0, 0)).add(V3(0, -0.6, 0));
  return { group: g, pose, hookWorld, height, jib };
}

/** One precast rib segment (about 4.5 m): a curved T section, the same mould every time. */
export function segmentGeometry() {
  const sh = new THREE.Shape();
  // the cross-section: a flange 1.6 m wide and a web 1.1 m deep (metres)
  sh.moveTo(-0.8, 0); sh.lineTo(0.8, 0); sh.lineTo(0.8, -0.18); sh.lineTo(0.22, -0.3); sh.lineTo(0.16, -1.1); sh.lineTo(-0.16, -1.1); sh.lineTo(-0.22, -0.3); sh.lineTo(-0.8, -0.18); sh.closePath();
  const R = 75.2, L = 4.5;
  const path = new THREE.CatmullRomCurve3(Array.from({ length: 7 }, (_, i) => { const a = (i / 6 - 0.5) * L / R; return V3(0, R * Math.cos(a) - R, R * Math.sin(a)); }));
  const g = new THREE.ExtrudeGeometry(sh, { steps: 10, bevelEnabled: false, extrudePath: path });
  g.computeVertexNormals();
  return g;
}

export function buildYard() {
  const group = new THREE.Group();
  const conc = new THREE.MeshStandardMaterial({ color: 0xB4AEA2, roughness: 0.92 });
  conc.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSp = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSp; float hh(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }')
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 0.88 + 0.16 * hh(floor(vSp * 18.));');
  };
  const geo = segmentGeometry();
  const rows = 7, cols = 14, n = rows * cols;
  const im = new THREE.InstancedMesh(geo, conc, n);
  const r = mulberry(4);
  let i = 0;
  for (let a = 0; a < rows; a++) for (let b = 0; b < cols; b++) {
    const m = new THREE.Matrix4().compose(V3(-48 + b * 7.2 + (r() - 0.5) * 0.2, 1.35, -128 - a * 5.2), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), Math.PI / 2 + (r() - 0.5) * 0.02), V3(1, 1, 1));
    im.setMatrixAt(i++, m);
  }
  im.castShadow = true; im.receiveShadow = true;
  group.add(im);
  // timber dunnage under each row
  const tim = new THREE.InstancedMesh(new THREE.BoxGeometry(102, 0.25, 0.3), new THREE.MeshStandardMaterial({ color: 0x7A5634, roughness: 0.9 }), rows * 2);
  for (let a = 0; a < rows; a++) for (const s of [-1, 1]) tim.setMatrixAt(a * 2 + (s > 0 ? 1 : 0), new THREE.Matrix4().makeTranslation(-1, 0.12, -128 - a * 5.2 + s * 1.2));
  group.add(tim);
  const lifted = new THREE.Mesh(geo, conc); lifted.castShadow = true; group.add(lifted);
  return { group, lifted, geo, rows: im };
}

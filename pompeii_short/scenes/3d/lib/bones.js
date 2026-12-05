// lib/bones.js -- a simplified skeleton for the crouching figure, placed on the same joints as figure.py's capsules.
// Blender coordinates (z up, the figure faces -y) are converted to three.js (x, z, -y).
import * as THREE from 'three';

const B = (x, y, z) => new THREE.Vector3(x, z, -y);

function seg(group, mat, a, b, r, knob = 1.7) {
  const d = b.clone().sub(a), L = d.length();
  const c = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r * 0.8, L, 10, 1), mat);
  c.position.copy(a).addScaledVector(d, 0.5);
  c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  group.add(c);
  for (const p of [a, b]) { const s = new THREE.Mesh(new THREE.SphereGeometry(r * knob * 0.6, 12, 8), mat); s.position.copy(p); group.add(s); }
}

export function buildSkeleton(mat) {
  const g = new THREE.Group();
  // skull and jaw
  const skull = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), mat);
  skull.scale.set(0.062, 0.088, 0.08); skull.position.copy(B(0, -.135, .70)); g.add(skull);
  const face = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), mat);
  face.scale.set(0.045, 0.05, 0.045); face.position.copy(B(0, -.18, .655)); g.add(face);
  // spine
  const spine = new THREE.CatmullRomCurve3([B(0, .10, .13), B(0, .118, .30), B(0, .07, .44), B(0, -.02, .55), B(0, -.10, .62)]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(spine, 40, 0.012, 8), mat));
  for (let i = 0; i <= 22; i++) {
    const v = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.019, 0.012, 10), mat);
    const p = spine.getPoint(i / 22), tng = spine.getTangent(i / 22);
    v.position.copy(p); v.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tng); g.add(v);
  }
  // ribs: arcs round the chest, opening at the front
  for (let k = 0; k < 7; k++) {
    const z = 0.33 + k * 0.026, sp = spine.getPoint(0.42 + k * 0.045);
    const rx = 0.085 + 0.02 * Math.sin(Math.PI * (k + 1) / 8), ry = 0.075;
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const a = -Math.PI * 0.85 + i / 24 * Math.PI * 1.7;          // from the back round the side, both sides
      pts.push(new THREE.Vector3(sp.x + rx * Math.sin(a), z - 0.03 * (1 - Math.cos(a)), sp.z + ry * (1 - Math.cos(a))));
    }
    // pts are in three.js already (x, height, front = +z)
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.0065, 6), mat));
  }
  // pelvis
  const pel = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.018, 8, 24), mat);
  pel.position.copy(B(0, .075, .14)); pel.rotation.x = Math.PI / 2 - 0.5; g.add(pel);
  // legs (right knee a little higher, as in figure.py)
  for (const [s, kz, ky] of [[-1, .405, -.275], [1, .43, -.25]]) {
    const hip = B(s * .09, .04, .13), knee = B(s * .135, ky, kz), ank = B(s * .105, -.315, .065);
    seg(g, mat, hip, knee, 0.017); seg(g, mat, knee, ank, 0.014);
    seg(g, mat, B(s * .125, ky + .02, kz - .02), B(s * .115, -.30, .08), 0.007, 1.2);
    seg(g, mat, ank, B(s * .12, -.45, .03), 0.010, 1.3);
  }
  // arms, hands to the face
  for (const [s, dz] of [[-1, 0.0], [1, -0.018]]) {
    const sh = B(s * .16, -.0, .505), el = B(s * .19, -.21, .41 + dz), wr = B(s * .072, -.31, .585 + dz), pal = B(s * .045, -.295, .652 + dz);
    seg(g, mat, B(0, .0, .52), sh, 0.008, 1.2);   // collarbone
    seg(g, mat, sh, el, 0.013); seg(g, mat, el, wr, 0.010); seg(g, mat, wr, pal, 0.008, 1.3);
    for (let i = 0; i < 4; i++) {
      const ox = s * (.022 + .0165 * i);
      seg(g, mat, pal, B(ox, -.300, .735 + dz), 0.004, 1.4);
    }
  }
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return g;
}

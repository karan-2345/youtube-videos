// scenes/3d/lib/fly.js -- a blowfly (green bottle fly) at macro scale, 1 unit = 1 cm (body ~1.05 cm long).
// Metallic iridescent green thorax and abdomen with black bristles, big dark-red faceted eyes, veined glassy wings,
// six legs posed by two-bone IK onto feet the walker plants on any surface. Body frame: +x forward, +y up, +z right.
import * as THREE from 'three';
import { patch, mulberry, DEG, clamp, sstep, mix, n1 } from './common.js';

function wingTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 224;
  const g = c.getContext('2d');
  g.clearRect(0, 0, 512, 224);
  // membrane: the wing outline (root at the left, tip at the right)
  const outline = new Path2D();
  outline.moveTo(6, 112);
  outline.bezierCurveTo(60, 70, 200, 18, 360, 30);
  outline.bezierCurveTo(470, 38, 512, 90, 500, 128);
  outline.bezierCurveTo(488, 170, 380, 204, 250, 200);
  outline.bezierCurveTo(140, 196, 60, 160, 6, 120);
  g.fillStyle = 'rgba(205,215,225,0.20)'; g.fill(outline);
  g.save(); g.clip(outline);
  // smoky tint near the root
  const gr = g.createLinearGradient(0, 0, 300, 0); gr.addColorStop(0, 'rgba(90,80,60,0.35)'); gr.addColorStop(1, 'rgba(90,80,60,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 224);
  // veins
  g.strokeStyle = 'rgba(40,28,18,0.95)'; g.lineCap = 'round';
  const vein = (w, pts) => { g.lineWidth = w; g.beginPath(); g.moveTo(...pts[0]); for (let i = 1; i < pts.length; i += 3) g.bezierCurveTo(...pts[i], ...pts[i + 1], ...pts[i + 2]); g.stroke(); };
  vein(5, [[6, 110], [120, 70], [260, 36], [380, 34]]);                      // costa (leading edge)
  vein(3.2, [[10, 112], [140, 86], [300, 60], [470, 70]]);                   // R2+3
  vein(3.0, [[14, 116], [160, 104], [320, 92], [500, 112]]);                 // R4+5
  vein(2.8, [[20, 120], [170, 128], [300, 132], [420, 116]]);                // M bending to the tip
  vein(2.6, [[30, 126], [150, 150], [260, 170], [330, 196]]);                // CuA
  vein(2.2, [[240, 98], [250, 108], [262, 120], [270, 130]]);                // crossveins
  vein(2.2, [[330, 120], [336, 140], [344, 156], [350, 170]]);
  g.restore();
  g.strokeStyle = 'rgba(40,30,20,0.6)'; g.lineWidth = 2; g.stroke(outline);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

const LEGS = [
  // hip (body frame), foot home (body frame, on the ground plane y = -h), segment lengths femur, tibia, tarsus
  { hip: [0.25, -0.08, 0.06], home: [0.50, 0, 0.27], L: [0.21, 0.22, 0.19] },
  { hip: [0.15, -0.10, 0.08], home: [0.10, 0, 0.40], L: [0.23, 0.24, 0.20] },
  { hip: [0.05, -0.09, 0.07], home: [-0.30, 0, 0.35], L: [0.25, 0.27, 0.21] },
];

export function buildFly({ seed = 3 } = {}) {
  const rnd = mulberry(seed);
  const group = new THREE.Group();          // placed by the caller (body frame)
  const body = new THREE.Group(); group.add(body);

  const U = { uShell: { value: 0 } };
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#1f8a3e'), metalness: 0.75, roughness: 0.32, iridescence: 0.85, iridescenceIOR: 1.45,
    iridescenceThicknessRange: [260, 620], clearcoat: 0.7, clearcoatRoughness: 0.12, envMapIntensity: 1.6,
  });
  patch(bodyMat, {
    uniforms: U,
    vHead: 'varying vec3 vObj;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vObj = position;' },
    fHead: 'varying vec3 vObj; uniform float uShell; float hB;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float bands = smoothstep(0.80, 1.0, abs(sin(vObj.x * 9.0)));
        float pits = vnoise3(vObj * 60.);
        diffuseColor.rgb *= (0.75 + 0.35 * fbm(vObj.xz * 6.)) * (1. - 0.45 * bands);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.12, 0.08), uShell);
        hB = pits * 0.5 + bands * 0.5;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float hx = dFdx(hB), hy = dFdy(hB);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx); float det = dot(dpdx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * 0.004); }`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.75, uShell);`,
      '#include <metalnessmap_fragment>': `#include <metalnessmap_fragment>
        metalnessFactor = mix(metalnessFactor, 0.0, uShell);`,
    },
    key: 'flybody',
  });
  const eyeMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#6e140c'), roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2, sheen: 0.4, sheenColor: new THREE.Color('#ff6040') });
  patch(eyeMat, {
    uniforms: U,
    vHead: 'varying vec3 vObj;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vObj = position;' },
    fHead: 'varying vec3 vObj; uniform float uShell; float hB;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec3 d = normalize(vObj);
        vec2 sp = vec2(atan(d.z, d.x), asin(clamp(d.y, -1., 1.))) * 26.;
        vec4 c = cell(sp);
        hB = 1. - c.x * c.x;
        diffuseColor.rgb *= 0.75 + 0.35 * h21(c.zw);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.18, 0.10, 0.07), uShell);`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 dpdx = dFdx(-vViewPosition), dpdy = dFdy(-vViewPosition); float hx = dFdx(hB), hy = dFdy(hB);
          vec3 r1 = cross(dpdy, normal), r2 = cross(normal, dpdx); float det = dot(dpdx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (hx * r1 + hy * r2) * 0.004); }`,
    },
    key: 'flyeye',
  });
  const faceMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#4a4a44'), roughness: 0.45, metalness: 0.6, sheen: 0.5, sheenColor: new THREE.Color('#d0d0c8') });
  const legMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#0d0d0c'), roughness: 0.42, clearcoat: 0.4, sheen: 0.7, sheenRoughness: 0.5, sheenColor: new THREE.Color('#8a8a80') });
  const hairMat = new THREE.MeshStandardMaterial({ color: new THREE.Color('#080808'), roughness: 0.4 });
  const wingTex = wingTexture();
  const wingMat = new THREE.MeshPhysicalMaterial({ map: wingTex, transparent: true, side: THREE.DoubleSide, depthWrite: true, alphaTest: 0.05, roughness: 0.15,
    metalness: 0, iridescence: 1.0, iridescenceIOR: 1.35, iridescenceThicknessRange: [200, 900], envMapIntensity: 2.2, clearcoat: 0 });
  const mats = { bodyMat, eyeMat, faceMat, legMat, hairMat, wingMat };

  const ell = (r, c, mat, segW = 36, segH = 24) => {
    const g = new THREE.SphereGeometry(1, segW, segH); g.scale(...r);
    const m = new THREE.Mesh(g, mat); m.position.set(...c); m.castShadow = true; m.receiveShadow = true; body.add(m); return m;
  };
  // thorax, abdomen (pointed a little at the rear), head
  const thorax = ell([0.235, 0.195, 0.20], [0.15, 0.09, 0], bodyMat);
  const abdG = new THREE.SphereGeometry(1, 36, 24);
  { const p = abdG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setX(i, x * (x < 0 ? 1.12 : 1)); p.setY(i, p.getY(i) * (1 - 0.15 * Math.max(0, -x))); } abdG.computeVertexNormals(); }
  abdG.scale(0.27, 0.165, 0.215);
  const abdomen = new THREE.Mesh(abdG, bodyMat); abdomen.position.set(-0.24, 0.05, 0); abdomen.rotation.z = 0.12; abdomen.castShadow = true; body.add(abdomen);
  const headG = new THREE.Group(); headG.position.set(0.44, 0.07, 0); body.add(headG);
  const headCore = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20).scale(0.085, 0.135, 0.15), faceMat); headG.add(headCore);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28).scale(0.115, 0.15, 0.11), eyeMat);
    eye.position.set(0.01, 0.015, s * 0.085); eye.rotation.y = -s * 0.25; eye.castShadow = true; headG.add(eye);
    // antenna + arista
    const an = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.09, 6), faceMat);
    an.position.set(0.10, 0.02, s * 0.028); an.rotation.z = 1.9; headG.add(an);
    const ar = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.004, 0.11, 4), hairMat);
    ar.position.set(0.13, 0.02, s * 0.045); ar.rotation.set(s * 0.5, 0, 1.2); headG.add(ar);
  }
  // proboscis with its sponge pad (dabs the nectar)
  const prob = new THREE.Group(); prob.position.set(0.06, -0.09, 0); headG.add(prob);
  { const st = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.12, 8), legMat); st.position.y = -0.06; prob.add(st);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8).scale(1, 0.5, 1.3), faceMat); pad.position.y = -0.125; prob.add(pad); }
  // halteres
  for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), faceMat); h.position.set(-0.02, 0.15, s * 0.16); body.add(h); }

  // bristles: instanced black spikes over the thorax, abdomen rear and head
  {
    const cone = new THREE.ConeGeometry(0.0055, 1, 4, 1); cone.translate(0, 0.5, 0);
    const N = 230, im = new THREE.InstancedMesh(cone, hairMat, N);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), d = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
    let k = 0;
    const put = (c, r, n, len, back, ymin) => {
      for (let i = 0; i < n && k < N; i++) {
        let x, y, z; do { x = rnd() * 2 - 1; y = rnd() * 2 - 1; z = rnd() * 2 - 1; } while (x * x + y * y + z * z > 1 || y < ymin);
        d.set(x, y, z).normalize();
        p.set(c[0] + d.x * r[0], c[1] + d.y * r[1], c[2] + d.z * r[2]);
        const nrm = new THREE.Vector3(d.x / r[0], d.y / r[1], d.z / r[2]).normalize();
        nrm.x -= back; nrm.normalize();
        q.setFromUnitVectors(Y, nrm);
        const l = len * (0.5 + rnd());
        s.set(1 + l * 4, l, 1 + l * 4);
        M.compose(p, q, s); im.setMatrixAt(k++, M);
      }
    };
    put([0.16, 0.09, 0], [0.22, 0.17, 0.18], 120, 0.085, 0.9, -0.15);
    put([-0.30, 0.04, 0], [0.30, 0.16, 0.21], 80, 0.05, 1.4, -0.3);
    put([0.46, 0.09, 0], [0.10, 0.15, 0.13], 30, 0.04, -0.4, 0.2);
    im.count = k; im.castShadow = true;
    body.add(im);
  }

  // wings: a flat veined membrane, root at the origin, extending along -x
  const wingGeo = new THREE.PlaneGeometry(0.80, 0.35); wingGeo.rotateX(-Math.PI / 2); wingGeo.translate(-0.40, 0, 0);
  { const uv = wingGeo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); }
  const wings = [-1, 1].map((s) => {
    const pivot = new THREE.Group(); pivot.position.set(0.10, 0.25, s * 0.10); body.add(pivot);
    const w = new THREE.Mesh(wingGeo, wingMat); w.renderOrder = 5;
    if (s < 0) w.scale.z = -1;
    pivot.add(w);
    return { pivot, s, mesh: w };
  });

  // legs: femur, tibia, tarsus as tapered cylinders, plus a little claw pad
  const segGeo = new THREE.CylinderGeometry(0.75, 1, 1, 8, 1); segGeo.translate(0, 0.5, 0);
  const legs = [];
  for (const side of [1, -1]) LEGS.forEach((Ld, i) => {
    const parts = [0.03, 0.021, 0.013].map((r) => { const m = new THREE.Mesh(segGeo, legMat); m.castShadow = true; m.userData.r = r; group.add(m); return m; });
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6).scale(1.4, 0.5, 1), legMat); group.add(pad);
    legs.push({ side, i, Ld, parts, pad, hip: new THREE.Vector3(Ld.hip[0], Ld.hip[1], side * Ld.hip[2]) });
  });

  // ------------------------------------------------------------------ posing
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  function seg(m, A, B, r) {
    _d.copy(B).sub(A); const l = _d.length();
    m.position.copy(A); _q.setFromUnitVectors(Y, _d.normalize()); m.quaternion.copy(_q); m.scale.set(r, Math.max(l, 1e-4), r);
  }
  const bodyM = new THREE.Matrix4(), bodyInv = new THREE.Matrix4();
  /** body pose in the parent's space: P (position of the body origin), F (forward), Up */
  function setBody(P, F, Up) {
    const z = new THREE.Vector3().crossVectors(F, Up).normalize();      // right
    const y = new THREE.Vector3().crossVectors(z, F).normalize();
    const x = new THREE.Vector3().crossVectors(y, z).normalize();
    bodyM.makeBasis(x, y, z).setPosition(P);
    body.matrixAutoUpdate = false; body.matrix.copy(bodyM);
    bodyInv.copy(bodyM).invert();
  }
  const hipW = new THREE.Vector3(), knee = new THREE.Vector3(), ankle = new THREE.Vector3(), pole = new THREE.Vector3(), dir = new THREE.Vector3(), perp = new THREE.Vector3();
  /** feet: 6 points (parent space) in leg order [R1 R2 R3 L1 L2 L3]; footN: surface normal at each foot */
  function setLegs(feet, footN = null) {
    const upB = new THREE.Vector3().setFromMatrixColumn(bodyM, 1);
    const ctr = new THREE.Vector3().setFromMatrixPosition(bodyM);
    legs.forEach((lg, k) => {
      hipW.copy(lg.hip).applyMatrix4(bodyM);
      const F = feet[k], n = footN ? footN[k] : upB;
      const [l1, l2, l3] = lg.Ld.L;
      // the tarsus lies along the surface, pointing away from the body
      dir.copy(F).sub(ctr); dir.addScaledVector(n, -dir.dot(n)); if (dir.lengthSq() < 1e-8) dir.set(1, 0, 0); dir.normalize();
      ankle.copy(F).addScaledVector(dir, -l3 * 0.9).addScaledVector(n, l3 * 0.35);
      // two-bone IK hip -> ankle, knee up and out
      _a.copy(ankle).sub(hipW); let d = _a.length();
      const dd = clamp(d, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
      _a.normalize();
      const ca = (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
      pole.copy(upB).multiplyScalar(1.0).add(_b.copy(dir).multiplyScalar(0.5));
      perp.copy(pole).addScaledVector(_a, -pole.dot(_a)).normalize();
      knee.copy(hipW).addScaledVector(_a, l1 * ca).addScaledVector(perp, l1 * sa);
      const ankle2 = _b.copy(hipW).addScaledVector(_a, dd);
      seg(lg.parts[0], hipW, knee, lg.parts[0].userData.r);
      seg(lg.parts[1], knee, ankle2, lg.parts[1].userData.r);
      seg(lg.parts[2], ankle2, F, lg.parts[2].userData.r);
      lg.pad.position.copy(F); lg.pad.quaternion.setFromUnitVectors(Y, n);
    });
  }
  /** legs hanging in the air (flight) or kicking: angles from the body frame */
  function airFeet(t, mode = 'dangle', amp = 1) {
    const out = [];
    legs.forEach((lg, k) => {
      const h = lg.hip;
      const ph = k * 1.7 + (lg.side > 0 ? 0 : 2.1);
      let fx, fy, fz;
      if (mode === 'dangle') { fx = h.x + (lg.i - 1) * 0.18 - 0.08; fy = -0.38 - 0.02 * Math.sin(t * 3 + ph); fz = h.z + lg.side * 0.16; }
      else { // kick: fast irregular strokes
        const s1 = n1(t * 7 + ph, k + 1), s2 = n1(t * 9 + ph * 2, k + 7);
        fx = h.x + (lg.i - 1) * 0.35 + s1 * 0.25 * amp; fy = -0.15 + s2 * 0.25 * amp; fz = h.z + lg.side * (0.38 + 0.15 * n1(t * 5 + ph, k + 3) * amp);
      }
      out.push(new THREE.Vector3(fx, fy, fz).applyMatrix4(bodyM));
    });
    return out;
  }
  /** wings: 'rest' (folded back over the abdomen), 'flap' (beating), with a spread amount */
  function setWings(t, mode = 'rest', spread = 0) {
    for (const w of wings) {
      w.pivot.rotation.set(0, 0, 0);
      if (mode === 'flap') {
        const ph = t * 190 * Math.PI * 2;
        w.pivot.rotation.y = -w.s * (70 * DEG);                       // out to the side
        w.pivot.rotation.x = w.s * Math.sin(ph) * 75 * DEG;             // stroke
        w.pivot.rotation.z = Math.cos(ph) * 25 * DEG;
      } else {
        w.pivot.rotation.y = -w.s * (18 + 40 * spread) * DEG;
        w.pivot.rotation.x = -w.s * (7 + 10 * spread) * DEG;
        w.pivot.rotation.z = -(2 + 6 * spread) * DEG;
      }
    }
  }
  function setShell(a) { U.uShell.value = a; wingMat.opacity = 1 - a * 0.4; }
  function setHead(yaw, pitch, probe = 0) { headG.rotation.set(0, yaw, pitch); prob.rotation.z = -0.4 + probe * 0.5; prob.scale.y = 0.8 + 0.4 * probe; }

  setWings(0); setHead(0, 0);
  return { group, body, legs, setBody, setLegs, airFeet, setWings, setShell, setHead, LEGS, mats, bodyM };
}

// ------------------------------------------------------------------------------------------------ walking on a surface
// A walker moves the fly over a surface given as a function of flat 2D coordinates: surf(x, y) -> {P, N} (parent space).
// The path is a function of time returning {x, y, heading, speed}; the feet step in a tripod gait and stay planted.
export function makeWalker(fly, surf, { h = 0.21, stepT = 0.22, legScale = 1 } = {}) {
  const homes = [];
  for (const side of [1, -1]) for (const Ld of LEGS) homes.push([Ld.home[0] * legScale, side * Ld.home[2] * legScale]);
  const groupOf = (k) => ((k % 3) + (k >= 3 ? 1 : 0)) % 2;      // tripods: R1 L2 R3 / L1 R2 L3
  function footFlat(pose, k) {
    const [fx, fz] = homes[k], c = Math.cos(pose.heading), s = Math.sin(pose.heading);
    // body frame: +x forward along heading, +z right => flat: forward (c, s), right (s, -c)... (y up the lobe)
    return [pose.x + c * fx - s * fz, pose.y + s * fx + c * fz];   // right of heading = (-s, c) in flat coords
  }
  return function (t, path, opts = {}) {
    const pose = path(t);
    // feet: planted at the pose of mid-stance; swing between plants
    const feet = [], fN = [];
    for (let k = 0; k < 6; k++) {
      const off = groupOf(k) * stepT * 0.5;
      const cyc = Math.floor((t - off) / stepT), ph = (t - off) / stepT - cyc;
      const plantA = footFlat(path(off + (cyc - 0.25) * stepT), k);
      const plantB = footFlat(path(off + (cyc + 0.75) * stepT), k);
      let fx, fy, lift = 0;
      if (ph < 0.5) { fx = plantA[0]; fy = plantA[1]; }
      else { const u = sstep(0.5, 1.0, ph); fx = mix(plantA[0], plantB[0], u); fy = mix(plantA[1], plantB[1], u);
        lift = Math.sin(u * Math.PI) * Math.min(1, Math.hypot(plantB[0] - plantA[0], plantB[1] - plantA[1]) / 0.04) * 0.07; }
      const S = surf(fx, fy);
      feet.push(S.P.clone().addScaledVector(S.N, lift + 0.01)); fN.push(S.N.clone());
    }
    if (opts.override) opts.override(feet, fN);
    // body: above the averaged surface, facing the heading
    const S0 = surf(pose.x, pose.y);
    const up = new THREE.Vector3();
    for (const n of fN) up.add(n);
    up.add(S0.N.clone().multiplyScalar(2)).normalize();
    const c = Math.cos(pose.heading), s = Math.sin(pose.heading);
    const Fp = surf(pose.x + c * 0.2, pose.y + s * 0.2).P, Bp = surf(pose.x - c * 0.2, pose.y - s * 0.2).P;
    const F = Fp.sub(Bp); F.addScaledVector(up, -F.dot(up)).normalize();
    const bob = Math.sin(t / stepT * Math.PI * 2) * 0.008 * (pose.speed > 0.02 ? 1 : 0);
    const P = S0.P.clone().addScaledVector(up, h + bob);
    fly.setBody(P, F, up);
    fly.setLegs(feet, fN);
    return { P, F, up, feet, pose };
  };
}

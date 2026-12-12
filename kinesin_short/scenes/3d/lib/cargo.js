// scenes/3d/lib/cargo.js -- what the walkers carry, in nanometres, each one ready to be cut open:
//   vesicle        a ~90 nm bubble of membrane packed with freshly made proteins
//   mitochondrion  a ~1.1 um capsule: outer membrane, inner membrane folded into glowing cristae
//   autophagosome  a wrinkled double-membrane bag of worn-out parts (dynein takes it back to be recycled)
// A cut is a plane in the object's own frame (uCutN, uCutD): the shells are discarded beyond it, the contents beyond
// it are hidden, and a ring shows the membrane edge-on.
import * as THREE from 'three';
import { meshSDF, ellipsoid, smin } from './sdf.js';
import { proteinMat } from './cell.js';
import { patch } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function shellMat({ color, rim, opacity = 0.32, side = THREE.FrontSide, bump = 0.9, freq = 0.55, U, wrinkle = 0, emiss = 0.25 }) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.25, metalness: 0, transparent: true, opacity, side, depthWrite: false,
    clearcoat: 1, clearcoatRoughness: 0.15, iridescence: 0.6, iridescenceIOR: 1.4, iridescenceThicknessRange: [200, 600] });
  const S = { uRimC: { value: new THREE.Color(rim) }, uBumpS: { value: bump }, uFreqS: { value: freq }, uEm: { value: emiss } };
  m.userData.S = S;
  patch(m, {
    uniforms: { ...U, ...S },
    vHead: 'varying vec3 vLoc; uniform float uWrinkle;',
    vert: { '#include <begin_vertex>': `#include <begin_vertex>
      vLoc = position;
      { float w = sin(position.x * 0.11 + position.y * 0.07) * sin(position.z * 0.09 - position.x * 0.05) + 0.5 * sin(position.y * 0.23 + position.z * 0.17);
        transformed += normal * w * uWrinkle; }` },
    fHead: `uniform vec3 uCutN, uRimC; uniform float uCutD, uBumpS, uFreqS, uEm; varying vec3 vLoc;
      vec3 bumpN2(vec3 sp, vec3 sn, float hh){ vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx);
        float det = dot(sx, r1); vec2 dh = vec2(dFdx(hh), dFdy(hh)); return normalize(abs(det) * sn - sign(det) * (dh.x * r1 + dh.y * r2)); }`,
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (dot(vLoc, uCutN) > uCutD) discard;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float hh = (vnoise3(vLoc * uFreqS) * 0.6 + vnoise3(vLoc * uFreqS * 3.1) * 0.4) * uBumpS; normal = bumpN2(-vViewPosition, normal, hh); }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float fr = pow(1. - clamp(abs(dot(normal, normalize(vViewPosition))), 0., 1.), 2.2);
          totalEmissiveRadiance += uRimC * (fr * 0.9 + 0.08) * uEm * 4.; }`,
    },
  });
  return m;
}

/** A disc on the cut plane that shows the membrane edge-on (a bilayer: two bright head layers, a darker core). */
function cutRing(color, U, { layers = 1 } = {}) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uIn: { value: 0.9 }, uCol: { value: new THREE.Color(color) }, uLayers: { value: layers }, uAlpha: { value: 1 },
      uRo: { value: 1 }, uD: { value: 0 }, uR: { value: 1 }, uTh: { value: 1 } },
    side: THREE.DoubleSide, transparent: true,
    vertexShader: 'varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uIn, uLayers, uAlpha, uRo, uD, uR, uTh; uniform vec3 uCol; varying vec2 vQ;
      void main(){ float r = length(vQ); if (r < uIn || r > 1.) discard;
        float rr = r * uRo;
        float u = clamp((uR - sqrt(rr * rr + uD * uD)) / uTh, 0., 1.);   // true depth into the membrane, 0 at the surface
        float k = u * uLayers; float f = fract(k);
        float heads = smoothstep(0.0, 0.18, f) * (1. - smoothstep(0.18, 0.36, f)) + smoothstep(0.64, 0.82, f) * (1. - smoothstep(0.82, 1.0, f));
        vec3 c = uCol * (0.35 + 1.6 * heads);
        gl_FragColor = vec4(c, uAlpha); }`,
  });
  const m = new THREE.Mesh(new THREE.CircleGeometry(1, 128), mat);
  m.frustumCulled = false;
  return m;
}

function blobGeos(rnd, sizes) {
  return sizes.map((r0) => {
    const parts = Array.from({ length: 3 }, () => ellipsoid([(rnd() - 0.5) * r0, (rnd() - 0.5) * r0, (rnd() - 0.5) * r0], [r0 * (0.55 + 0.4 * rnd()), r0 * (0.55 + 0.4 * rnd()), r0 * (0.55 + 0.4 * rnd())]));
    const f = (x, y, z) => { let d = 1e9; for (const p of parts) d = smin(d, p(x, y, z), r0 * 0.6); return d; };
    const e = r0 * 2;
    return meshSDF(f, [[-e, -e, -e], [e, e, e]], r0 * 0.22);
  });
}

/** A bubble of membrane with contents. kind: 'vesicle' | 'auto'. */
export function buildBubble(P, rnd, { R = 45, kind = 'vesicle', n = 150 } = {}) {
  const g = new THREE.Group();
  const U = { uCutN: { value: V3(0, 0, 1) }, uCutD: { value: 1e4 }, uWrinkle: { value: kind === 'auto' ? 3.2 : 0 } };
  const isV = kind === 'vesicle';
  const col = isV ? P.ves : P.auto, rim = isV ? P.ves_rim : P.auto_rim;
  const geo = new THREE.SphereGeometry(R, 96, 64);
  const back = new THREE.Mesh(geo, shellMat({ color: col, rim, opacity: isV ? 0.22 : 0.4, side: THREE.BackSide, U, emiss: isV ? 0.12 : 0.08 }));
  const front = new THREE.Mesh(geo, shellMat({ color: col, rim, opacity: isV ? 0.3 : 0.55, U, emiss: isV ? 0.22 : 0.12 }));
  back.renderOrder = 10; front.renderOrder = 12;
  g.add(back, front);
  let inner = null;
  if (!isV) {             // the autophagosome's second membrane
    const gi = new THREE.SphereGeometry(R * 0.88, 72, 48);
    inner = new THREE.Mesh(gi, shellMat({ color: '#8E8496', rim: '#C8B8E0', opacity: 0.3, U, emiss: 0.08 }));
    inner.renderOrder = 11; g.add(inner);
  }
  // membrane proteins dotted over the surface (they ride the cut too)
  const memb = blobGeos(rnd, [2.2, 3.0]);
  const membMat = proteinMat({ color: '#ffffff', rim: rim, rimAmt: 0.4, bump: 0.3, freq: 1.4 });
  const mIt = [];
  const mMesh = memb.map((gg) => { const m = new THREE.InstancedMesh(gg, membMat, 40); m.frustumCulled = false; g.add(m); return m; });
  for (let i = 0; i < 80; i++) {
    const v = V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
    mIt.push({ m: i % 2, k: Math.floor(i / 2), p: v.multiplyScalar(R + 0.5), c: new THREE.Color(isV ? (i % 3 ? P.prot2 : P.prot4) : '#A09080') });
  }
  // contents: fresh proteins (vesicle) or debris (autophagosome)
  const sizes = isV ? [2.6, 3.4, 4.2] : [3.5, 5.5, 7.5];
  const cg = blobGeos(rnd, sizes);
  const cMat = proteinMat({ color: '#ffffff', rim: isV ? '#D8FFE0' : '#E0D0C0', rimAmt: 0.5, bump: isV ? 0.4 : 0.9, freq: isV ? 1.5 : 0.8,
    glow: 0 });
  const per = Math.ceil(n / cg.length);
  const cMesh = cg.map((gg) => { const m = new THREE.InstancedMesh(gg, cMat, per); m.frustumCulled = false; g.add(m); return m; });
  const cIt = [];
  const palette = isV ? [P.cargo1, P.cargo2, P.cargo3, P.cargo1] : ['#7A6A5C', '#5C5A66', '#8A7660', '#6E5E58'];
  for (let i = 0; i < per * cg.length; i++) {
    let p; do { p = V3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); } while (p.length() > 1);
    p.multiplyScalar(R * (isV ? 0.8 : 0.72));
    cIt.push({ m: i % cg.length, k: Math.floor(i / cg.length), p, rot: new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6),
      sc: isV ? 0.8 + 0.5 * rnd() : 0.6 + 0.9 * rnd(), c: new THREE.Color(palette[i % palette.length]).multiplyScalar(isV ? 0.8 + 0.5 * rnd() : 0.7 + 0.4 * rnd()), w: rnd() * 6.28 });
  }
  const ring = cutRing(isV ? '#E8D8FF' : '#C0B0A0', U, { layers: isV ? 1 : 2 });
  ring.visible = false; g.add(ring);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = V3(1, 1, 1), E = new THREE.Euler();
  for (const it of cIt) cMesh[it.m].setColorAt(it.k, it.c);
  for (const it of mIt) mMesh[it.m].setColorAt(it.k, it.c);
  [...cMesh, ...mMesh].forEach((m) => { if (m.instanceColor) m.instanceColor.needsUpdate = true; });
  const thick = isV ? 3.5 : 7;
  /** cut: 0 = whole, 1 = opened to the middle. n = plane normal (local). phase: jiggle clock (radians). */
  function update({ cut = 0, normal = V3(0, 0, 1), phase = 0, glow = 0 } = {}) {
    const d = R * (1 - 1.08 * cut);                    // plane distance from the centre
    U.uCutN.value.copy(normal).normalize(); U.uCutD.value = cut > 0 ? d : 1e4;
    for (const it of cIt) {
      const hidden = cut > 0 && it.p.dot(U.uCutN.value) > d - 1;
      E.set(it.rot.x + 0.3 * Math.sin(phase + it.w), it.rot.y + 0.3 * Math.cos(phase * 1.3 + it.w), it.rot.z);
      Q.setFromEuler(E); S.setScalar(hidden ? 0 : it.sc);
      const p = it.p.clone().add(V3(Math.sin(phase * 2 + it.w) * 0.8, Math.cos(phase * 2.6 + it.w) * 0.8, Math.sin(phase * 1.7 + it.w * 2) * 0.8));
      M.compose(p, Q, S); cMesh[it.m].setMatrixAt(it.k, M);
    }
    for (const it of mIt) {
      const hidden = cut > 0 && it.p.dot(U.uCutN.value) > d;
      Q.setFromUnitVectors(V3(0, 1, 0), it.p.clone().normalize()); S.setScalar(hidden ? 0 : 1);
      M.compose(it.p, Q, S); mMesh[it.m].setMatrixAt(it.k, M);
    }
    [...cMesh, ...mMesh].forEach((m) => { m.instanceMatrix.needsUpdate = true; });
    cMat.userData.U.uGlow.value = glow;
    // the cut face only once the cut is through the membrane (a shallow cut through a thick shell reads as a target)
    const through = R - d;
    ring.visible = cut > 0 && d < R && d > -R && through > thick * 0.9;
    ring.material.uniforms.uAlpha.value = Math.min(1, Math.max(0, (through - thick * 0.9) / (thick * 0.8)));
    if (ring.visible) {
      const ro = Math.sqrt(Math.max(R * R - d * d, 0.01)), ri = Math.sqrt(Math.max((R - thick) * (R - thick) - d * d, 0));
      ring.scale.setScalar(ro); ring.material.uniforms.uIn.value = ri / ro;
      const RU = ring.material.uniforms; RU.uRo.value = ro; RU.uD.value = d; RU.uR.value = R; RU.uTh.value = thick;
      ring.position.copy(U.uCutN.value).multiplyScalar(d);
      ring.quaternion.setFromUnitVectors(V3(0, 0, 1), U.uCutN.value);
    }
  }
  update();
  return { group: g, R, U, update, front, back, inner, cMat };
}

// ---------------------------------------------------------------- the mitochondrion
export function buildMito(P, rnd, { R = 150, L = 900 } = {}) {
  const g = new THREE.Group();
  const U = { uCutN: { value: V3(0, 0, 1) }, uCutD: { value: 1e5 }, uWrinkle: { value: 0 } };
  const cap = new THREE.CapsuleGeometry(R, L, 24, 96); cap.rotateZ(Math.PI / 2);
  const outer = new THREE.Mesh(cap, shellMat({ color: P.mito, rim: '#FFB89A', opacity: 0.42, U, bump: 1.2, freq: 0.12, emiss: 0.2 }));
  const outerB = new THREE.Mesh(cap, shellMat({ color: P.mito, rim: '#FF9A7A', opacity: 0.3, side: THREE.BackSide, U, bump: 1.2, freq: 0.12, emiss: 0.1 }));
  const capI = new THREE.CapsuleGeometry(R - 14, L - 10, 24, 96); capI.rotateZ(Math.PI / 2);
  const inner = new THREE.Mesh(capI, shellMat({ color: '#FF8C5A', rim: '#FFD0A0', opacity: 0.5, side: THREE.DoubleSide, U, bump: 1.0, freq: 0.15, emiss: 0.25 }));
  outer.renderOrder = 14; outerB.renderOrder = 9; inner.renderOrder = 10;
  // cristae: wavy folded shelves of inner membrane reaching in from the wall (an SDF, meshed once)
  const shelves = [];
  for (let x = -L / 2 - R * 0.6; x <= L / 2 + R * 0.6; x += 46 + 18 * rnd()) {
    shelves.push({ x, a: rnd() * Math.PI * 2, reach: 0.55 + 0.35 * rnd(), tilt: (rnd() - 0.5) * 0.5, wob: rnd() * 6 });
  }
  const Ri = R - 14;
  const inside = (x, y, z) => {            // distance to the inner capsule (negative inside)
    const cx = Math.max(-L / 2, Math.min(L / 2, x));
    return Math.sqrt((x - cx) * (x - cx) + y * y + z * z) - Ri;
  };
  const crista = (x, y, z) => {
    let d = 1e9;
    for (const s of shelves) {
      const dx = x - s.x - s.tilt * y - 6 * Math.sin(z * 0.05 + s.wob) - 4 * Math.sin(y * 0.07 + s.wob);
      if (Math.abs(dx) > 30) continue;
      // a plate 9 nm thick, open in the middle (it reaches in from the wall by `reach` of the radius)
      const plate = Math.abs(dx) - 4.5;
      const rr = Math.sqrt(y * y + z * z);
      const ang = Math.atan2(z, y) - s.a;
      const reachR = Ri * (1 - s.reach) * (0.75 + 0.25 * Math.cos(ang * 2));
      const hole = reachR - rr;
      d = Math.min(d, Math.max(plate, hole));
    }
    return Math.max(d, inside(x, y, z) + 2);
  };
  const cg = meshSDF(crista, [[-L / 2 - R, -R, -R], [L / 2 + R, R, R]], 3.2);
  const crMat = shellMat({ color: P.crista, rim: '#FFE0B0', opacity: 0.9, side: THREE.DoubleSide, U, bump: 0.8, freq: 0.3, emiss: 0.45 });
  crMat.depthWrite = true;
  const cr = new THREE.Mesh(cg, crMat); cr.renderOrder = 8;
  // the matrix: a dim glow inside with granules
  const matrix = new THREE.Mesh(capI, new THREE.ShaderMaterial({
    uniforms: { ...U, uAmt: { value: 1 } }, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uCutN; uniform float uCutD, uAmt; varying vec3 vL;
      void main(){ if (dot(vL, uCutN) > uCutD) discard; gl_FragColor = vec4(vec3(0.5, 0.12, 0.04) * 0.25 * uAmt, 1.); }`,
  }));
  matrix.renderOrder = 7;
  g.add(matrix, cr, outerB, inner, outer);
  function update({ cut = 0, normal = V3(0, 0, 1), glow = 0 } = {}) {
    const d = R * (1 - 1.05 * cut);
    U.uCutN.value.copy(normal).normalize(); U.uCutD.value = cut > 0 ? d : 1e5;
    crMat.userData.S.uEm.value = 0.45 + glow;
  }
  update();
  return { group: g, R, L, U, update, crMat, outer, inner };
}

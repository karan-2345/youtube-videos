// scenes/3d/lib/tank.js -- the molasses tank: 6 courses x 24 riveted steel plates (instanced), a shallow roof with a
// vent and a railing, a ladder, a concrete footing, the syrup inside (for the x-ray), the special seam whose rivets pop
// (machine-gun fire) with jets of syrup from the holes, and the burst: plates peel and fly, the roof drops.
//   buildTank() -> { group, set(o), U, popAt(i), SEAM }
// Shader uniforms (U): uPaintY (world y above which the plates are painted brown; > top = all grey), uLeak (0..1 how
// far the leak streaks have run), uXray (0..1), uDissolve (0..1), uWet (gloss of the streaks).
import * as THREE from 'three';
import { patch, syrupGloss } from './common.js';
import { TANK } from './layout.js';

const RINGS = 6, SEGS = 24, HC = TANK.h / RINGS, DT = Math.PI * 2 / SEGS;
export const THETA_B = -Math.PI / 2;              // the breach faces the street (-z)
export const SEAM = { theta: THETA_B, n: 46, y0: 0.35, y1: HC * 2 - 0.25 };

export function buildTank() {
  const group = new THREE.Group();
  group.position.set(TANK.x, 0, TANK.z);
  const U = { uPaintY: { value: 99 }, uLeak: { value: 0 }, uXray: { value: 0 }, uDissolve: { value: 0 }, uWet: { value: 1 }, uSeamHide: { value: 1 },
    uRust: { value: 0.6 }, uT: { value: 0 } };
  // ---- plates
  const plateGeo = new THREE.CylinderGeometry(TANK.r, TANK.r, HC + 0.04, 10, 6, true, 0, DT + 0.012);
  plateGeo.translate(0, HC / 2, 0);
  const NPL = RINGS * SEGS;
  const aId = new THREE.InstancedBufferAttribute(new Float32Array(NPL * 3), 3);
  plateGeo.setAttribute('aId', aId);
  const plateMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.35, side: THREE.DoubleSide, transparent: true });
  patch(plateMat, {
    uniforms: U,
    vHead: 'attribute vec3 aId; varying vec3 vId; varying vec2 vUv2; varying vec3 vWP2;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vId = aId; vUv2 = uv;',
      '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP2 = (modelMatrix * instanceMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: `uniform float uPaintY, uLeak, uXray, uDissolve, uWet, uSeamHide, uRust, uT; varying vec3 vId; varying vec2 vUv2; varying vec3 vWP2;
      float paintK = 0., streak = 0., rivB = 0., rivAO = 1.; vec2 rivN = vec2(0.);
      const float R = ${TANK.r.toFixed(2)}, HC = ${HC.toFixed(4)}, DT = ${DT.toFixed(6)};
      // a row of rivets along a line: returns (dome height, gradient)
      vec3 rivetRow(vec2 p, float along, float across, float pitch){
        float a = mod(along, pitch) - pitch * 0.5; float b = across;
        float r2 = a * a + b * b, rr = 0.019;
        float h = sqrt(max(0., 1. - r2 / (rr * rr)));
        vec2 g = r2 < rr * rr ? -vec2(a, b) / (rr * rr * max(h, 0.15)) : vec2(0.);
        return vec3(h, g);
      }`,
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (uDissolve > 0.001 && vnoise3(vWP2 * 1.7) * 0.7 + vnoise3(vWP2 * 9.) * 0.3 < uDissolve) discard;`,
      '#include <color_fragment>': `#include <color_fragment>
        float ring = vId.x, seg = vId.y, rnd = vId.z;
        float W = R * DT;
        float s = vUv2.x * W, y = vUv2.y * HC;            // metres across / up the plate
        float ty = ring * HC + y;                         // height on the tank (moves with the plate)
        float th = (seg + vUv2.x + mod(ring, 2.) * 0.5) * DT;
        // rivets: two rows along each vertical lap seam, one along the top seam
        vec3 r1 = rivetRow(vec2(s, y), y, s - 0.035, 0.085), r2 = rivetRow(vec2(s, y), y, s - 0.105, 0.085);
        vec3 r3 = rivetRow(vec2(s, y), y, s - (W - 0.035), 0.085);
        vec3 r4 = rivetRow(vec2(s, y), s, y - (HC - 0.04), 0.09), r5 = rivetRow(vec2(s, y), s, y - 0.04, 0.09);
        // the special seam (its rivets are real geometry) is left bare here
        float isSeam = step(abs(seg - ${(((THETA_B + Math.PI * 2) % (Math.PI * 2)) / DT).toFixed(1)}), 0.5) * step(ring, 1.5) * uSeamHide;
        rivB = max(max(max(r1.x, r2.x) * (1. - isSeam), r3.x), max(r4.x, r5.x));
        rivN = (r1.x > 0. ? r1.yz * (1. - isSeam) : vec2(0.)) + (r2.x > 0. ? r2.yz * (1. - isSeam) : vec2(0.)) + r3.yz + vec2(r4.z, r4.y) + vec2(r5.z, r5.y);
        rivAO = 1. - 0.5 * (smoothstep(0.03, 0.0, abs(s - 0.07) - 0.045) * 0.0);
        // lap seams: a dark line and the edge of the next plate
        float seamL = smoothstep(0.022, 0.0, s) + smoothstep(W - 0.022, W, s) + smoothstep(0.02, 0.0, y) + smoothstep(HC - 0.02, HC, y);
        // grey primer steel with mill scale and rust bloom
        vec3 steel = vec3(0.17, 0.18, 0.185) * (0.82 + 0.25 * fbm(vec2(th * R, ty) * vec2(1.3, 1.1) + rnd * 9.));
        steel = mix(steel, vec3(0.22, 0.24, 0.255), smoothstep(0.55, 0.8, fbm(vec2(th * R, ty) * 4.)) * 0.5);
        float rust = smoothstep(0.56, 0.82, fbm(vec2(th * R * 2.5, ty * 1.2) + 31.)) * uRust;
        rust += smoothstep(0.04, 0.0, abs(y - HC + 0.08)) * fbm(vec2(th * R * 9., ty)) * uRust * 0.8;
        // rust runs below the seams and rivet rows (long, thin, vertical)
        float run = smoothstep(0.6, 0.85, vnoise(vec2(th * R * 14., ty * 0.35) + 5.)) * smoothstep(1.4, 0.0, mod(HC - y, HC)) * uRust;
        rust += run * 0.8;
        steel *= 0.78 + 0.42 * rnd;                       // each plate rolled a little differently
        steel = mix(steel, vec3(0.30, 0.13, 0.05), clamp(rust, 0., 1.) * 0.75);
        // brown paint: brushed vertically, applied from the top down to uPaintY (a ragged wet edge)
        float edge = uPaintY + 0.18 * (fbm(vec2(th * R * 3., 0.)) - 0.5);
        paintK = smoothstep(edge - 0.02, edge + 0.02, ty);
        vec3 paint = vec3(0.062, 0.026, 0.013) * (0.85 + 0.25 * vnoise(vec2(th * R * 40., ty * 2.)) + 0.1 * fbm(vec2(th * R, ty) * 2.));
        vec3 base = mix(steel, paint, paintK);
        base *= 1. - 0.55 * clamp(seamL, 0., 1.);
        // leak streaks: from the lap seams, running down; their length grows with uLeak; a bulge at the head
        {
          float col = th * R * 9.;                      // ~11 cm columns
          float ci = floor(col), cf = fract(col) - 0.5;
          float hsh = fract(sin(ci * 12.9898 + ring * 78.233) * 43758.5453);
          float wdt = 0.1 + 0.3 * fract(hsh * 7.1);
          float src = (ring + 1.) * HC - 0.05;          // the seam above this plate
          float len = (0.4 + 2.6 * fract(hsh * 3.7)) * uLeak;
          float on = step(0.55, hsh) * step(0.0, src - ty) * step(src - ty, len);
          float head = smoothstep(0.25, 0.0, abs((src - len) - ty) - 0.0) * step(0.0, (src - ty) - len + 0.08);
          float w = wdt * (1. + 0.6 * head) * (0.8 + 0.4 * vnoise(vec2(ci, ty * 3.)));
          streak = on * smoothstep(w, w * 0.4, abs(cf + 0.08 * sin(ty * 4. + hsh * 20.)));
          // the vertical seams weep too
          float vs = smoothstep(0.08, 0.0, s - 0.0) * step(0.6, fract(rnd * 5.3)) * step(HC - y, 0.2 + 2.4 * uLeak);
          streak = max(streak, vs * 0.8);
        }
        vec3 syrup = vec3(0.045, 0.014, 0.004);
        base = mix(base, syrup, streak * mix(0.92, 0.35, paintK));
        diffuseColor.rgb = base;
        diffuseColor.a = 1. - uXray * 0.86;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        {
          // rivet domes, dents (oil-canning) and brush strokes
          vec2 g = rivN * 0.9;
          float th = (vId.y + vUv2.x + mod(vId.x, 2.) * 0.5) * DT;
          g += vec2(fbm(vec2(th * R, vId.x * HC + vUv2.y * HC) * 0.6) - 0.5) * 0.0;
          vec3 nT = normalize(vec3(-g.x, -g.y, 1.));
          // tangent frame on the cylinder (approx in view space via derivatives)
          vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
          vec2 dux = dFdx(vUv2), duy = dFdy(vUv2);
          vec3 T = normalize(dpx * duy.y - dpy * dux.y), B = normalize(-dpx * duy.x + dpy * dux.x);
          normal = normalize(normal + (T * nT.x + B * nT.y) * 0.85);
        }`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.62, 0.55, paintK);
        roughnessFactor = mix(roughnessFactor, 0.08, streak * uWet);`,
      '#include <metalnessmap_fragment>': `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.45, 0.0, max(paintK, streak));`,
      '#include <lights_physical_fragment>': `#include <lights_physical_fragment>
        material.specularF90 = mix(material.specularF90, 0.35, max(paintK, streak));`,
    },
  });
  const plates = new THREE.InstancedMesh(plateGeo, plateMat, NPL);
  plates.castShadow = true; plates.receiveShadow = true; plates.frustumCulled = false;
  plates.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const rest = [];
  for (let k = 0; k < RINGS; k++) for (let j = 0; j < SEGS; j++) {
    const i = k * SEGS + j;
    const th = (j + (k % 2) * 0.5) * DT;
    aId.setXYZ(i, k, j, ((i * 0.6180339) % 1));
    rest.push({ k, j, th, y: k * HC });
  }
  aId.needsUpdate = true;
  group.add(plates);
  // ---- roof (shallow cone), vent, railing, ladder, footing
  const roofMat = new THREE.MeshStandardMaterial({ color: '#4A4440', roughness: 0.6, metalness: 0.3 });
  const roof = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(TANK.r + 0.15, 1.6, 48, 2, true), roofMat); cone.position.y = 0.8; roof.add(cone);
  const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 1.0, 16), roofMat); vent.position.y = 1.9; roof.add(vent);
  const ventCap = new THREE.Mesh(new THREE.ConeGeometry(1.0, 0.5, 16), roofMat); ventCap.position.y = 2.6; roof.add(ventCap);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(TANK.r - 0.1, 0.03, 4, 96), new THREE.MeshStandardMaterial({ color: '#2A2624', roughness: 0.5, metalness: 0.6 }));
  rail.rotation.x = Math.PI / 2; rail.position.y = 0.95; roof.add(rail);
  for (let k = 0; k < 40; k++) { const a = k / 40 * Math.PI * 2; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.0, 4), rail.material); p.position.set(Math.cos(a) * (TANK.r - 0.1), 0.45, Math.sin(a) * (TANK.r - 0.1)); roof.add(p); }
  roof.position.y = TANK.h; roof.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  group.add(roof);
  const ladder = new THREE.Group();
  {
    const m = rail.material;
    for (const s of [-0.25, 0.25]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.05, TANK.h + 1, 0.06), m); r.position.set(s, (TANK.h + 1) / 2, 0); ladder.add(r); }
    for (let y = 0.3; y < TANK.h + 0.9; y += 0.3) { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.5, 4), m); r.rotation.z = Math.PI / 2; r.position.set(0, y, 0); ladder.add(r); }
    const a = -Math.PI / 2 + 0.9; ladder.position.set(Math.cos(a) * (TANK.r + 0.35), 0, Math.sin(a) * (TANK.r + 0.35)); ladder.rotation.y = -a + Math.PI / 2;
    ladder.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }
  group.add(ladder);
  const footing = new THREE.Mesh(new THREE.CylinderGeometry(TANK.r + 0.5, TANK.r + 0.7, 0.5, 64), new THREE.MeshStandardMaterial({ color: '#77736C', roughness: 0.9 }));
  footing.position.y = -0.2; footing.receiveShadow = true; group.add(footing);
  // the outlet pipe toward the pier
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 20, 12), roofMat); pipe.rotation.x = Math.PI / 2; pipe.position.set(4, 0.6, TANK.r + 10); group.add(pipe);
  // ---- the syrup inside (x-ray / filling)
  const fillMat = new THREE.MeshPhysicalMaterial({ color: '#120502', roughness: 0.2, envMapIntensity: 0.4, emissive: '#4A1804', emissiveIntensity: 0.5 });
  const fill = new THREE.Mesh(new THREE.CylinderGeometry(TANK.r - 0.06, TANK.r - 0.06, 1, 64, 1), fillMat);
  fill.visible = false; group.add(fill);
  // ---- the special seam's rivets (they pop) and their jets
  const rivGeo = new THREE.SphereGeometry(0.024, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); rivGeo.rotateX(Math.PI / 2);
  const shank = new THREE.CylinderGeometry(0.012, 0.012, 0.06, 6); shank.rotateX(Math.PI / 2); shank.translate(0, 0, -0.03);
  const rivMat = new THREE.MeshStandardMaterial({ color: '#3A3634', roughness: 0.5, metalness: 0.6 });
  const NR = SEAM.n * 2;
  const rivets = new THREE.InstancedMesh(rivGeo, rivMat, NR); rivets.castShadow = true; rivets.frustumCulled = false;
  const shanks = new THREE.InstancedMesh(shank, rivMat, NR); shanks.frustumCulled = false;
  group.add(rivets, shanks);
  const R0 = [];
  {
    const thS = Math.round(((THETA_B + Math.PI * 2) % (Math.PI * 2)) / DT) * DT; // the seam's plate starts here
    for (let i = 0; i < SEAM.n; i++) for (let c = 0; c < 2; c++) {
      const y = SEAM.y0 + (SEAM.y1 - SEAM.y0) * (i + 0.5) / SEAM.n;
      const ring = Math.floor(y / HC);
      const th = thS + (ring % 2) * 0.5 * DT + DT - (0.035 + c * 0.07) / TANK.r;   // the double row at the plate's uv.x = 0 edge
      // popping order: bottom to top in a rattling burst (machine-gun), with a few early ones
      const ord = i + c * 0.5;
      const early = [5, 11, 17, 23].includes(i) && c === 0;
      const tp = early ? -2.6 + [5, 11, 17, 23].indexOf(i) * 0.17 : -1.55 + 1.45 * (ord / SEAM.n) + 0.03 * Math.sin(i * 7.1);
      R0.push({ th, y, tp, c, i, vx: 4 + 5 * ((i * 0.37) % 1), vy: 1 + 3 * ((i * 0.71) % 1), sp: 20 + 15 * ((i * 0.53) % 1) });
    }
  }
  const ND = 60 * 40;
  const jetGeo = new THREE.IcosahedronGeometry(1, 1);
  const jetMat = new THREE.MeshPhysicalMaterial({ color: '#080302', roughness: 0.16, envMapIntensity: 0.3, specularColor: new THREE.Color('#B07040'), emissive: '#5A2006', emissiveIntensity: 0.06 });
  syrupGloss(jetMat);
  const jets = new THREE.InstancedMesh(jetGeo, jetMat, ND); jets.frustumCulled = false; jets.castShadow = true;
  group.add(jets);

  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(1, 1, 1);
  const up = new THREE.Vector3(0, 1, 0);
  /** o: { s (sim time; < 0 before the burst), paintY, leak, xray, fillY, dissolve, jets (bool), rivetsOn (bool) } */
  function set(o) {
    const s = o.s ?? -99;
    U.uPaintY.value = o.paintY ?? 99; U.uLeak.value = o.leak ?? 0; U.uXray.value = o.xray ?? 0; U.uDissolve.value = o.dissolve ?? 0;
    U.uWet.value = o.wet ?? 1;
    plateMat.depthWrite = (o.xray ?? 0) < 0.05;
    roofMat.transparent = false;
    // plates: at rest, or bursting (s >= 0)
    for (const r of rest) {
      const i = r.k * SEGS + r.j;
      let dth = r.th + DT / 2 - THETA_B; dth = Math.atan2(Math.sin(dth), Math.cos(dth));
      const f = Math.cos(dth / 2) ** 2;                     // 1 on the breach side, 0 behind
      if (s <= 0) {
        // the bulge before it goes: the breach side swells a little, trembling
        const b = s > -3 ? (1 - Math.min(1, -s / 3)) * 0.05 * f : 0;
        const tr = s > -3 ? Math.sin(s * 90 + i) * 0.006 * f * (1 - Math.min(1, -s / 3)) : 0;
        E.set(0, Math.PI / 2 - r.th - DT, 0); Q.setFromEuler(E);       // three's cylinder angle runs the other way
        P.set(Math.cos(r.th + DT / 2) * (b + tr), r.y, Math.sin(r.th + DT / 2) * (b + tr));
        M.compose(P, Q, S.set(1 + b / TANK.r, 1, 1 + b / TANK.r)); plates.setMatrixAt(i, M);
        continue;
      }
      // after: each plate swings out about its bottom edge (a petal), and the front ones are thrown
      const hs = (r.k + 0.5) * HC, mid = r.th + DT / 2;
      const out = new THREE.Vector3(Math.cos(mid), 0, Math.sin(mid));
      const delay = (1 - f) * 0.35 + r.k * 0.03;
      const a = Math.max(0, s - delay);
      const throwV = f > 0.6 ? (3 + 4 * f) * (0.6 + 0.4 * ((i * 0.618) % 1)) : 0;
      const swing = Math.min(Math.PI / 2 * (0.25 + 0.75 * f), a * (1.2 + 3 * f));
      let px = 0, py = 0, pz = 0, tum = 0;
      if (throwV > 0) {
        const vy = 2 + 3 * ((i * 0.37) % 1);
        let tt = a; const tLand = (vy + Math.sqrt(vy * vy + 2 * 9.81 * hs)) / 9.81;
        tt = Math.min(tt, tLand);
        px = throwV * tt; py = vy * tt - 0.5 * 9.81 * tt * tt; pz = 0; tum = tt * (2 + 3 * ((i * 0.29) % 1));
      } else {
        py = -Math.min(r.y, a * a * 4.9) * (1 - f) * 0.8;   // the back of the tank slumps as the rings below give
      }
      // the rotation: about the plate's tangent axis (outward swing), plus tumble for thrown plates
      const tangent = new THREE.Vector3(-Math.sin(mid), 0, Math.cos(mid));
      Q.setFromAxisAngle(up, Math.PI / 2 - r.th - DT);
      const sw = new THREE.Quaternion().setFromAxisAngle(tangent, -(swing + tum));
      const qq = sw.clone().multiply(Q);
      // pivot: the bottom of the plate on the shell
      const pivot = new THREE.Vector3(Math.cos(mid) * TANK.r, r.y, Math.sin(mid) * TANK.r);
      const restC = new THREE.Vector3(0, r.y, 0);
      const rel = restC.clone().sub(pivot).applyQuaternion(sw);
      P.copy(pivot).add(rel).addScaledVector(out, px).add(new THREE.Vector3(0, Math.max(py, -r.y), 0));
      M.compose(P, qq, S.set(1, 1, 1));
      if (o.elHit && i === o.elHit.i) {
        // this plate is thrown into the Elevated's girders and stays wedged there
        const u = Math.min(1, s / o.elHit.s1);
        const to = o.elHit.to.clone().sub(new THREE.Vector3(TANK.x, 0, TANK.z));
        const from = new THREE.Vector3(Math.cos(mid) * TANK.r, r.y + HC / 2, Math.sin(mid) * TANK.r);
        const pp = from.clone().lerp(to, u); pp.y += Math.sin(u * Math.PI) * 3.5;
        const spin = new THREE.Quaternion().setFromEuler(new THREE.Euler(u * 2.4 + (u >= 1 ? 0 : 0), 0.4 * u, u * 1.1));
        const q2 = spin.multiply(Q);
        // the plate's own origin is the tank axis: offset so its centre lands on the target
        const cOff = new THREE.Vector3(Math.cos(mid) * TANK.r, HC / 2, Math.sin(mid) * TANK.r).applyQuaternion(new THREE.Quaternion().copy(q2).multiply(Q.clone().invert()));
        P.copy(pp).sub(cOff);
        M.compose(P, q2, S.set(1, 1, 1));
      }
      plates.setMatrixAt(i, M);
    }
    plates.instanceMatrix.needsUpdate = true;
    roof.position.y = s > 0 ? Math.max(1.0, TANK.h - 4.9 * Math.max(0, s - 0.25) ** 2) : TANK.h;
    roof.rotation.set(s > 0 ? Math.min(0.35, Math.max(0, s - 0.25) * 0.5) : 0, 0, s > 0 ? -Math.min(0.2, Math.max(0, s - 0.3) * 0.3) : 0);
    roof.visible = !(o.dissolve > 0.98);
    ladder.visible = s <= 0.4 && !(o.dissolve > 0.98);
    footing.visible = true;
    // the syrup inside
    fill.visible = (o.xray ?? 0) > 0.01 && s < 0;
    if (fill.visible) { const h = Math.max(0.01, o.fillY ?? TANK.fill); fill.scale.y = h; fill.position.y = h / 2; }
    // the seam's rivets and the jets from their holes
    let kj = 0;
    for (let n = 0; n < R0.length; n++) {
      const R = R0[n];
      const age = s - R.tp;
      const outv = new THREE.Vector3(Math.cos(R.th), 0, Math.sin(R.th));
      let p;
      if (o.rivetsOn === false || s > 0.6) { rivets.setMatrixAt(n, M.makeScale(0, 0, 0)); shanks.setMatrixAt(n, M.makeScale(0, 0, 0)); }
      else {
        const a = Math.max(0, age);
        const d = R.sp * a, fy = R.vy * a - 4.9 * a * a;
        p = new THREE.Vector3(Math.cos(R.th) * (TANK.r + 0.012), R.y, Math.sin(R.th) * (TANK.r + 0.012)).addScaledVector(outv, d).add(new THREE.Vector3(-Math.sin(R.th) * R.vx * a * 0.2, fy, Math.cos(R.th) * R.vx * a * 0.2));
        E.set(a * 30, -R.th + Math.PI / 2, a * 17); Q.setFromEuler(E);
        const vis = age < 0.9 ? 1 : 0;
        M.compose(p, Q, S.set(vis, vis, vis)); rivets.setMatrixAt(n, M); shanks.setMatrixAt(n, M);
      }
      // jet: a stream of beads along the parabola from the hole, flowing out
      if (o.jets !== false && age > 0 && s < 0.25 && kj < ND - 40) {
        const head = Math.min(1, age * 3);
        const v0 = Math.sqrt(2 * 9.81 * Math.max(0.5, TANK.fill - R.y)) * (0.3 + 0.12 * Math.sin(n * 7.31));
        // each hole squirts a little differently (sideways and up/down), and the stream wobbles
        const side = 0.35 * Math.sin(n * 3.71 + 1.3) + 0.06 * Math.sin(s * 23 + n), up0 = 0.25 * Math.sin(n * 5.17) + 0.05;
        const dir = outv.clone().add(new THREE.Vector3(-Math.sin(R.th) * side, up0, Math.cos(R.th) * side)).normalize();
        const v = dir.multiplyScalar(v0);
        for (let q = 0; q < 40; q++) {
          // continuous near the hole, breaking into drops further out
          if (q > 24 && (q % 3) !== 0) continue;
          const tq = (q + ((s * 12) % 1)) / 40 * 0.6 * head;
          const base = new THREE.Vector3(Math.cos(R.th) * TANK.r, R.y, Math.sin(R.th) * TANK.r);
          const pp = base.addScaledVector(v, tq).add(new THREE.Vector3(0, -4.9 * tq * tq, 0));
          if (pp.y < 0.02) continue;
          const vel = v.clone().add(new THREE.Vector3(0, -9.81 * tq, 0)).normalize();
          Q.setFromUnitVectors(up, vel);
          const rr = (0.03 + 0.006 * Math.sin(q * 2.3 + s * 20)) * (q > 24 ? 1.25 : 0.55 + q / 50);
          const st = q > 24 ? 1.6 : 4.5;
          M.compose(pp, Q, S.set(rr, rr * st, rr)); jets.setMatrixAt(kj++, M);
        }
      }
    }
    jets.count = kj;
    rivets.instanceMatrix.needsUpdate = true; shanks.instanceMatrix.needsUpdate = true; jets.instanceMatrix.needsUpdate = true;
  }
  /** World position on the shell at angle th, height y (for cameras). */
  const shellAt = (th, y, out = 0) => new THREE.Vector3(TANK.x + Math.cos(th) * (TANK.r + out), y, TANK.z + Math.sin(th) * (TANK.r + out));
  return { group, set, U, plates, shellAt, rivetsData: R0, fill };
}

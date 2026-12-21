// scenes/3d/lib/macro.js -- soil at the scale of a hair. Units: 1 = 10 micrometres.
//   hyphae   translucent fungal threads (~5 um) with cross walls and streaming cytoplasm, weaving between soil grains
//   hair     a human hair (~70 um) with its overlapping cuticle scales
//   rootTip  a fir root tip in its white fungal mantle; hyphae fan out into the soil; water and nutrients ride in,
//            sugar rides out (particles along the hyphae)
//   grains   mineral grains (quartz, feldspar) and dark organic crumbs
import * as THREE from 'three';
import { patch, mulberry, vnoise as jvn } from './common.js';
import { taperTube, mergeGeos } from './trees.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// a wandering path from a, heading dir, for len (units), avoiding nothing; returns points
export function wander(a, dir, len, { step = 0.6, turn = 0.18, seed = 1, bias = null } = {}) {
  const R = mulberry(seed), pts = [a.clone()], p = a.clone(), d = dir.clone().normalize();
  const n = Math.max(3, Math.round(len / step));
  for (let i = 0; i < n; i++) {
    d.add(V3(R() - 0.5, (R() - 0.5) * 0.6, R() - 0.5).multiplyScalar(turn * 2));
    if (bias) d.addScaledVector(bias, 0.05);
    d.normalize(); p.addScaledVector(d, len / n); pts.push(p.clone());
  }
  return pts;
}

export function hyphaMaterial({ glow = 0.0 } = {}) {
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xf4f1ea, roughness: 0.32, transmission: 0, transparent: true, opacity: 0.9,
    clearcoat: 0.5, clearcoatRoughness: 0.3, depthWrite: true });
  patch(mat, {
    uniforms: { uGlow: { value: glow }, uTime: { value: 0 }, uFlow: { value: 1 }, uGlowCol: { value: new THREE.Color('#9FF0FF') } },
    vHead: 'varying vec2 vHU;', fHead: 'varying vec2 vHU; uniform float uGlow, uTime, uFlow; uniform vec3 uGlowCol;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvHU = uv;' },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        // septa (cross walls) every ~2 units, granular cytoplasm streaming along the thread
        float sep = smoothstep(0.06, 0.0, abs(fract(vHU.y * 0.5) - 0.5) - 0.44);
        float gran = vnoise(vec2(vHU.x * 6., vHU.y * 4. - uTime * 1.6 * uFlow));
        diffuseColor.rgb *= mix(vec3(0.93, 0.92, 0.88), vec3(0.78, 0.8, 0.76), 0.35 * gran) * (1. - 0.25 * sep);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float rim = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.);
          float gran = vnoise(vec2(vHU.x * 6., vHU.y * 4. - uTime * 1.6 * uFlow));
          totalEmissiveRadiance += uGlowCol * uGlow * (0.35 + 0.9 * rim + 0.8 * smoothstep(0.6, 0.9, gran)); }`,
    },
  });
  mat.customProgramCacheKey = () => 'hypha1';
  return mat;
}

export function buildHyphae(paths, { r = 0.25, glow = 0 } = {}) {
  const geos = paths.map((pts, i) => taperTube(pts, pts.map((_, k) => r * (1 - 0.25 * (k / pts.length)) * (pts.r ?? 1)), { radial: 8, cap: true, seed: i }));
  const mesh = new THREE.Mesh(mergeGeos(geos), hyphaMaterial({ glow }));
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

export function buildHair({ len = 140, r = 3.5 } = {}) {
  const pts = [], radii = [];
  for (let i = 0; i <= 80; i++) { const u = i / 80; pts.push(V3(-len / 2 + len * u, 0.8 * Math.sin(u * 2.2), 0.6 * Math.sin(u * 3.1 + 1))); radii.push(r * (1 + 0.03 * Math.sin(u * 17))); }
  const geo = taperTube(pts, radii, { radial: 40 });
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.38, clearcoat: 0.7, clearcoatRoughness: 0.25, sheen: 0.5, sheenColor: new THREE.Color('#d8b090') });
  patch(mat, {
    vHead: 'varying vec2 vHrU;', fHead: 'varying vec2 vHrU;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvHrU = uv;' },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        // cuticle: overlapping scales with wavy free edges, pointing to the tip
        float a = vHrU.x * 6.2832, along = vHrU.y;
        float edge = along * 1.3 + 0.45 * vnoise(vec2(a * 2.2, along * 0.6)) + 0.15 * sin(a * 3.);
        float sc = fract(edge);
        diffuseColor.rgb *= mix(vec3(0.3, 0.18, 0.1), vec3(0.5, 0.33, 0.2), smoothstep(0.0, 0.85, sc)) * (0.85 + 0.3 * vnoise(vec2(a * 8., along * 2.)));`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float a = vHrU.x * 6.2832, along = vHrU.y;
          float sc = fract(along * 1.3 + 0.45 * vnoise(vec2(a * 2.2, along * 0.6)) + 0.15 * sin(a * 3.));
          float h = smoothstep(0.0, 0.9, sc) - smoothstep(0.92, 1.0, sc);
          vec3 vp = -vViewPosition; vec3 dpx = dFdx(vp), dpy = dFdy(vp); float dhx = dFdx(h), dhy = dFdy(h);
          vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dhx * r1 + dhy * r2) * 0.18); }`,
    },
  });
  mat.customProgramCacheKey = () => 'hair1';
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

export function buildGrains({ n = 160, box = [[-60, -30, -60], [60, 4, 20]], seed = 3, size = [1.5, 14], avoid = null } = {}) {
  const geo = new THREE.IcosahedronGeometry(1, 3), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = V3(p.getX(i), p.getY(i), p.getZ(i));
    const k = 1 + 0.25 * (jvn(v.x * 1.7 + 3, v.y * 1.7 + v.z) - 0.5) + 0.1 * (jvn(v.x * 5 + 1, v.z * 5 + v.y * 3) - 0.5);
    p.setXYZ(i, v.x * k, v.y * k * 0.8, v.z * k);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.45, transmission: 0, clearcoat: 0.3 });
  patch(mat, {
    vHead: 'varying vec3 vGP;', fHead: 'varying vec3 vGP;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvGP = position;' },
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float n = vnoise(vGP.xy * 3. + vGP.z), f = vnoise(vGP.yz * 14. + 2.);
      diffuseColor.rgb *= 0.75 + 0.35 * n + 0.2 * f;` },
  });
  mat.customProgramCacheKey = () => 'grain1';
  const R = mulberry(seed), mesh = new THREE.InstancedMesh(geo, mat, n), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const s = size[0] + (size[1] - size[0]) * Math.pow(R(), 2.2);
    let pos, tries = 0;
    do { pos = V3(box[0][0] + (box[1][0] - box[0][0]) * R(), box[0][1] + (box[1][1] - box[0][1]) * R(), box[0][2] + (box[1][2] - box[0][2]) * R()); }
    while (avoid && avoid(pos, s) && ++tries < 30);
    mesh.setMatrixAt(i, new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6, R() * 6, R() * 6)), V3(s, s * (0.7 + 0.4 * R()), s * (0.8 + 0.3 * R()))));
    const k = R();
    if (k < 0.45) c.setRGB(0.55 + 0.2 * R(), 0.48 + 0.15 * R(), 0.38 + 0.1 * R());          // quartz / feldspar
    else if (k < 0.8) c.setRGB(0.16 + 0.08 * R(), 0.1 + 0.05 * R(), 0.06);                // organic crumbs
    else c.setRGB(0.36, 0.2 + 0.05 * R(), 0.1);                                             // iron-stained
    mesh.setColorAt(i, c);
  }
  mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}

/** A fir root tip (pointing -x from the origin), its fungal mantle and the hyphae fanning out into the soil. */
export function buildRootTip({ seed = 5 } = {}) {
  const g = new THREE.Group();
  const R = mulberry(seed);
  // the root: a club-shaped tip (ectomycorrhizal tips are swollen and short), 40 units across (~0.4 mm)
  const pts = [], radii = [];
  for (let i = 0; i <= 40; i++) { const u = i / 40, x = -u * 140; pts.push(V3(x, 4 * Math.sin(u * 2), 3 * Math.sin(u * 1.4))); radii.push(18 + 3 * Math.sin(u * 9) + (u > 0.85 ? -18 * ((u - 0.85) / 0.15) ** 2 : 0)); }
  pts.reverse(); radii.reverse();
  const rootGeo = taperTube(pts, radii.map((r) => Math.max(r, 0.5)), { radial: 40, cap: true, wobble: 0.06, seed });
  const mantleMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.6, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff') });
  patch(mantleMat, {
    uniforms: { uGlow: { value: 0 }, uSugar: { value: 0 }, uTime: { value: 0 } },
    vHead: 'varying vec2 vMU; varying vec3 vMP;', fHead: 'varying vec2 vMU; varying vec3 vMP; uniform float uGlow, uSugar, uTime;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvMU = uv; vMP = position;' },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        // woven hyphal mantle: white felt over a cream root
        float a = vMU.x * 6.2832;
        float w1 = vnoise(vec2(a * 9. + vMU.y * 0.25, vMU.y * 0.5)), w2 = vnoise(vec2(a * 13. - vMU.y * 0.3, vMU.y * 0.7 + 4.));
        float felt = smoothstep(0.45, 0.75, max(w1, w2));
        diffuseColor.rgb *= mix(vec3(0.72, 0.58, 0.4), vec3(0.97, 0.96, 0.93), 0.55 + 0.45 * felt);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float s = fract(vMU.y * 0.02 + uTime * 0.35);
          totalEmissiveRadiance += vec3(1.0, 0.72, 0.25) * uSugar * (0.25 + 0.75 * smoothstep(0.85, 1.0, s)) * 0.6;
          totalEmissiveRadiance += vec3(0.6, 0.95, 1.0) * uGlow * 0.3; }`,
    },
  });
  mantleMat.customProgramCacheKey = () => 'mantle1';
  const root = new THREE.Mesh(rootGeo, mantleMat); root.castShadow = true; root.receiveShadow = true; g.add(root);
  // hyphae fanning out from the mantle into the soil (the "extramatrical mycelium")
  const paths = [], ends = [];
  for (let k = 0; k < 46; k++) {
    const u = 0.1 + 0.8 * R(), x = -140 * (1 - u) * 0.98, a = R() * Math.PI * 2;
    const rr = 18 + 3 * Math.sin(u * 9);
    const p0 = V3(x, Math.cos(a) * rr, Math.sin(a) * rr);
    const dir = V3((R() - 0.5) * 0.6, Math.cos(a), Math.sin(a)).normalize();
    const L = 60 + 160 * R();
    const pts2 = wander(p0, dir, L, { step: 3, turn: 0.12, seed: seed * 100 + k });
    paths.push(pts2); ends.push({ pts: pts2, L });
    // a side branch
    if (R() < 0.6) { const j = Math.floor(pts2.length * (0.3 + 0.5 * R())); const sb = wander(pts2[j], V3(R() - 0.5, R() - 0.5, R() - 0.5), 30 + 60 * R(), { step: 3, turn: 0.15, seed: seed * 300 + k }); sb.r = 0.8; paths.push(sb); }
  }
  const hyph = buildHyphae(paths, { r: 0.7, glow: 0.15 }); g.add(hyph);
  // the mantle's own fuzz: short hyphae lying over the root surface
  const fz = [];
  for (let k = 0; k < 260; k++) {
    const u = 0.04 + 0.92 * R(), x = -140 * (1 - u) * 0.99, a = R() * Math.PI * 2, rr = 18 + 3 * Math.sin(u * 9) + 0.3;
    if (u > 0.85 && R() < 0.5) continue;
    const p0 = V3(x, Math.cos(a) * rr, Math.sin(a) * rr), tdir = V3((R() - 0.5) * 2, -Math.sin(a), Math.cos(a)).normalize();
    const pts = [p0]; const p = p0.clone(), d = tdir.clone();
    for (let i = 0; i < 6; i++) { d.add(V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.5)).normalize(); p.addScaledVector(d, 2.2); const rad = Math.hypot(p.y, p.z); if (rad < rr) { p.y *= rr / rad; p.z *= rr / rad; } pts.push(p.clone()); }
    pts.r = 0.5 + 0.4 * R(); fz.push(pts);
  }
  g.add(buildHyphae(fz, { r: 0.5, glow: 0.05 }));
  return { group: g, root, mantleMat, hyph, paths: ends };
}

/** Particles that ride along paths (CPU-placed each frame, exactly on the threads): inbound (far end -> root) carry
 *  water (blue) and nutrients (green); outbound carry sugar (gold). update(t, inAmt, outAmt). */
export function pathParticles(paths, { n = 300, seed = 7, size = 2.2, outShare = 0.38 } = {}) {
  const R = mulberry(seed);
  const cum = paths.map((P) => { const c = [0]; for (let i = 1; i < P.pts.length; i++) c.push(c[i - 1] + P.pts[i].distanceTo(P.pts[i - 1])); return c; });
  const parts = [];
  for (let i = 0; i < n; i++) parts.push({ k: Math.floor(R() * paths.length), ph: R(), sp: 0.12 + 0.16 * R(), type: R() < 0.5 ? 0 : 1, out: R() < outShare, sz: 0.7 + 0.6 * R() });
  const pos = new Float32Array(n * 3), colA = new Float32Array(n * 3);
  const geo = new THREE.BufferGeometry();
  const pa = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), ca = new THREE.BufferAttribute(colA, 3).setUsage(THREE.DynamicDrawUsage);
  const sza = new THREE.BufferAttribute(new Float32Array(parts.map((q) => q.sz)), 1);
  geo.setAttribute('position', pa); geo.setAttribute('aCol', ca); geo.setAttribute('aSz', sza);
  geo.boundingSphere = new THREE.Sphere(V3(), 1e5);
  const U = { uPixH: { value: 1920 }, uSize: { value: size }, uLift: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 aCol; attribute float aSz; uniform float uPixH, uSize, uLift; varying vec3 vC;
      void main(){ vec4 mv = viewMatrix * modelMatrix * vec4(position, 1.); mv.xyz += normalize(-mv.xyz) * uLift; vC = aCol; gl_Position = projectionMatrix * mv;
        gl_PointSize = mv.z > -0.5 ? 0. : min(56., uSize * aSz * uPixH / -mv.z); }`,
    fragmentShader: 'varying vec3 vC; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d); float a = exp(-r * 22.) + 0.3 * exp(-r * 6.); gl_FragColor = vec4(vC * a, 1.); }',
  });
  const pts = new THREE.Points(geo, mat); pts.frustumCulled = false;
  const cW = new THREE.Color('#5EC8FF'), cN = new THREE.Color('#A6FF6E'), cS = new THREE.Color('#FFC35A');
  return {
    points: pts, U,
    update(t, inAmt, outAmt) {
      parts.forEach((q, i) => {
        const P = paths[q.k].pts, c = cum[q.k], L = c[c.length - 1];
        const u = (q.ph + t * q.sp) % 1;
        const s = (q.out ? u : 1 - u) * L;
        let j = 1; while (j < c.length - 1 && c[j] < s) j++;
        const f = (s - c[j - 1]) / Math.max(1e-6, c[j] - c[j - 1]);
        const a = P[j - 1], b = P[j];
        pos[i * 3] = a.x + (b.x - a.x) * f; pos[i * 3 + 1] = a.y + (b.y - a.y) * f; pos[i * 3 + 2] = a.z + (b.z - a.z) * f;
        const amt = (q.out ? outAmt : inAmt) * Math.min(1, u / 0.08, (1 - u) / 0.08) * 2.2;
        const cc = q.out ? cS : q.type ? cN : cW;
        colA[i * 3] = cc.r * amt; colA[i * 3 + 1] = cc.g * amt; colA[i * 3 + 2] = cc.b * amt;
      });
      pa.needsUpdate = true; ca.needsUpdate = true;
    },
  };
}

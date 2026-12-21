// scenes/3d/lib/sword.js -- a Persian shamshir: a strongly curved wootz blade with a procedural "watered" pattern,
// a gilded steel crossguard, a walrus-ivory grip and a pistol-grip pommel cap.
//
// Sword space: the guard at the origin, the blade along +x (arc length L), the blade plane is xy with its flats facing
// +-z, the edge on the convex (+y) side, the tip curving down (-y). The blade's own coordinates go to the shader as
// aBlade = (along [m], across [m, + toward the edge], face): the pattern is painted in those, so it stays on the steel
// whatever the sword does (bend, heat, etch).
import * as THREE from 'three';
import { patch, NOISE } from '/scenes/3d/lib/common.js';

import { BLADE, frame, halfT, vAt } from '/scenes/3d/lib/blade.js';
export { BLADE };

/** The centre line, its normal (toward the edge) and the half-widths at arc parameter s in [0, 1] (as Vector2s). */
export function bladeFrame(s) {
  const f = frame(s);
  return { c: new THREE.Vector2(f.cx, f.cy), t: new THREE.Vector2(f.tx, f.ty), n: new THREE.Vector2(f.nx, f.ny), edge: f.edge, spine: f.spine, T: f.T };
}

// ---------------------------------------------------------------- the watered steel (GLSL, shared with the micro set)
export const WOOTZ = `
  // contour field of a wootz blade, in blade metres: lines run along the length and curl like water
  float wootzF(vec2 q){
    vec2 p = q * vec2(24., 30.);
    vec2 w = vec2(fbm(p * 0.6 + vec2(1.7, 9.2)), fbm(p * 0.6 + vec2(8.3, 2.8))) - 0.5;
    vec2 p2 = p + w * 2.4;
    float n = fbm(p2 * vec2(0.8, 1.3) + 4.1);
    float m = fbm(p2 * 2.3 + 11.7);
    return q.y * 250. + n * 7.5 + m * 2.2 + 1.1 * sin(q.x * 47. + n * 5.);
  }
  // 0..1 brightness of the etched surface (bright cementite bands made of grains, dark matrix)
  float wootz(vec2 q){
    float F = wootzF(q);
    float fw = max(fwidth(F), 1e-4);
    float s = sin(F * 6.2832 + 0.8 * (vnoise(q * 160.) - 0.5));
    float band = smoothstep(-0.35 - fw * 3., 0.35 + fw * 3., s);
    float gs = 1500.;
    float gfw = fwidth(q.x * gs) + fwidth(q.y * gs);
    float g = vnoise(q * gs) * 0.6 + vnoise(q * gs * 2.3 + 7.) * 0.4;
    float gk = 1. - smoothstep(0.5, 1.5, gfw);                 // grains fade out where they would alias
    float bright = band * mix(0.78, 0.62 + 0.3 * g, gk) + (1. - band) * mix(0.14, 0.08 + 0.12 * g, gk);
    return clamp(bright, 0., 1.);
  }
`;

const BUMP = `
  vec3 bumpN(vec3 pos, vec3 nrm, float h){
    vec3 sx = dFdx(pos), sy = dFdy(pos); vec3 r1 = cross(sy, nrm), r2 = cross(nrm, sx);
    float det = dot(sx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
    return normalize(abs(det) * nrm - g);
  }
  vec3 heatCol(float k){ // blackbody-ish: dull red -> orange -> yellow-white, HDR
    vec3 c = mix(vec3(0.6, 0.02, 0.0), vec3(1.6, 0.35, 0.03), smoothstep(0.0, 0.45, k));
    c = mix(c, vec3(3.2, 1.6, 0.45), smoothstep(0.45, 0.85, k));
    return mix(c, vec3(5., 4., 2.6), smoothstep(0.85, 1., k)) * smoothstep(0., 0.12, k);
  }
`;

/** The blade material. U.uPattern: 0 plain polished steel, 1 etched watered steel. uMask = (front, soft, dir): the pattern
 *  shows where dir*(front - along) > 0 (dir +1 grows from the guard, -1 from the tip). uHeat: forge glow. uWet: acid film. */
export function bladeMaterial(extra = {}) {
  const U = {
    uPattern: { value: 1 }, uMask: { value: new THREE.Vector3(10, 0.03, 1) }, uHeat: { value: 0 }, uWet: { value: new THREE.Vector3(-1, -1, 0) },
    uScale: { value: 1 }, uScaleUp: { value: 0 }, uGhost: { value: 0 }, uBend: { value: 0 }, uDust: { value: 0 },
  };
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 1, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04,
    envMapIntensity: 1, ...extra });
  patch(mat, {
    uniforms: U,
    vHead: 'attribute vec3 aBlade; varying vec3 vBlade; uniform float uBend;',
    vert: { '#include <begin_vertex>': `#include <begin_vertex>
      vBlade = aBlade;
      // flex across the flats (a cantilever held at the hilt): z = uBend * u^2 (3 - u) / 2
      float bu = aBlade.x / ${BLADE.L.toFixed(3)};
      transformed.z += uBend * bu * bu * (3. - bu) * 0.5;
      transformed.x -= uBend * uBend * bu * bu * bu * 0.6 / ${BLADE.L.toFixed(3)};` },
    fHead: `varying vec3 vBlade; uniform float uPattern, uHeat, uScale, uScaleUp, uGhost, uDust; uniform vec3 uMask, uWet; ${WOOTZ} ${BUMP}
      float gPat, gMask, gWet, gScale, gDust;`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 q = vBlade.xy + vec2(0., vBlade.z * 0.0013);
        float wz = wootz(q);
        float fr = uMask.z * (uMask.x - vBlade.x) + 0.012 * (fbm(vBlade.xy * vec2(40., 90.)) - 0.5);
        gMask = smoothstep(0., uMask.y, fr);
        float pat = mix(0.5, wz, uPattern * gMask);
        pat = mix(pat, wz, uGhost * 0.6);
        gPat = pat;
        // the polished plain steel has long grinding lines; the etched steel is grey-dark with bright bands
        float lines = vnoise(vec2(vBlade.x * 30., vBlade.y * 2600.)) * 0.6 + vnoise(vec2(vBlade.x * 9., vBlade.y * 900.)) * 0.4;
        vec3 plain = vec3(0.62, 0.63, 0.65) * (0.9 + 0.16 * lines);
        vec3 etched = mix(vec3(0.2, 0.2, 0.215), vec3(0.66, 0.67, 0.69), pat);
        float k = uPattern * gMask; k = max(k, uGhost * 0.55);
        diffuseColor.rgb = mix(plain, etched, k);
        // forge scale: a dark oxide skin on hot iron
        gScale = uScale * smoothstep(0.35, 0.75, fbm(vBlade.xy * vec2(70., 110.) + 3.));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.045, 0.04), uScale * (0.75 + 0.25 * gScale));
        float wf = vBlade.x - uWet.x;                            // the acid film: from the guard up to the wet front
        gWet = uWet.z * smoothstep(0.02, -0.01, wf) * smoothstep(uWet.y - 0.06, uWet.y + 0.02, vBlade.x);
        // dust settling over the years (only on the upward face, vBlade.z > 0)
        gDust = uDust * step(0., vBlade.z) * (0.55 + 0.45 * smoothstep(0.3, 0.8, vnoise(vBlade.xy * 1400.))) * (0.7 + 0.3 * fbm(vBlade.xy * 60.));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.39, 0.34), gDust);`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        float kk = uPattern * gMask;
        roughnessFactor = mix(0.16 + 0.05 * lines, mix(0.46, 0.24, gPat), kk);
        roughnessFactor = mix(roughnessFactor, 0.75, uScale);
        roughnessFactor = mix(roughnessFactor, 0.95, gDust);`,
      '#include <metalnessmap_fragment>': '#include <metalnessmap_fragment>\n metalnessFactor *= 1. - gDust;',
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        normal = bumpN(-vViewPosition, normal, (uPattern * gMask * gPat + uScale * gScale * 4.) * 0.00025 + lines * 0.00002);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        float hk = uHeat * (0.82 + 0.18 * fbm(vBlade.xy * vec2(25., 60.) + 1.3)) * (1. - 0.45 * uScale * gScale);
        totalEmissiveRadiance += heatCol(hk);`,
      'material.clearcoat = clearcoat;': 'material.clearcoat = clearcoat * gWet * (1. - gDust);',
    },
  });
  return { mat, U };
}

function stripGeo(rows, cols, fn) {
  // rows x cols grid of points from fn(i, j) -> {p: Vector3, b: [along, across, face]}
  const pos = [], bl = [], uv = [], idx = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const r = fn(i, j); pos.push(r.p.x, r.p.y, r.p.z); bl.push(...r.b); uv.push(i / (rows - 1), j / (cols - 1));
  }
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
    const a = i * cols + j, b = a + 1, c = a + cols, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aBlade', new THREE.Float32BufferAttribute(bl, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** The blade as three strips (two flats, the spine), so the edge stays a crisp crease. */
export function bladeGeometry({ ns = 220, nv = 22 } = {}) {
  const { L } = BLADE;
  const F = []; for (let i = 0; i < ns; i++) F.push(bladeFrame(i / (ns - 1)));
  const at = (f, v, side) => {
    const off = f.spine + (f.edge - f.spine) * v;
    return new THREE.Vector3(f.c.x + f.n.x * off, f.c.y + f.n.y * off, side * halfT(f.T, v));
  };
  const faces = [1, -1].map((side) => stripGeo(ns, nv, (i, j) => {
    const v = vAt(j, nv), f = F[i];
    const p = at(f, v, side);
    return { p, b: [i / (ns - 1) * L, f.spine + (f.edge - f.spine) * v, side] };
  }));
  // flip the -z face so its triangles face outward
  const ix = faces[1].index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; }
  faces[1].computeVertexNormals();
  const na = 9;
  const spine = stripGeo(ns, na, (i, j) => {
    const f = F[i], a = Math.PI * (0.5 - j / (na - 1));        // +z -> -z around the back
    const r = halfT(f.T, 0);
    const p = new THREE.Vector3(f.c.x + f.n.x * (f.spine - r * 0.35 * Math.cos(a)), f.c.y + f.n.y * (f.spine - r * 0.35 * Math.cos(a)), r * Math.sin(a));
    return { p, b: [i / (ns - 1) * L, f.spine, Math.sin(a)] };
  });
  const six = spine.index.array; for (let k = 0; k < six.length; k += 3) { const t = six[k + 1]; six[k + 1] = six[k + 2]; six[k + 2] = t; }
  spine.computeVertexNormals();
  return [faces[0], faces[1], spine];
}

// ---------------------------------------------------------------- hilt
function hiltMaterials() {
  const steel = new THREE.MeshPhysicalMaterial({ color: 0x24262b, metalness: 1, roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.15 });
  // gold koftgari: arabesque inlay on the dark steel
  patch(steel, {
    vHead: 'varying vec3 vLoc;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLoc = position;' },
    fHead: 'varying vec3 vLoc; float gGold;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec3 p = vLoc * 260.;
        float a = sin(p.x + 2.2 * sin(p.y * 0.9 + p.z * 0.7)) * sin(p.y * 1.1 + 2.0 * sin(p.z * 0.8 + p.x * 0.6)) + 0.35 * sin(p.z * 1.7 + p.x);
        gGold = smoothstep(0.55, 0.8, abs(a));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.72, 0.34), gGold);`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.22, gGold);',
    },
  });
  const ivory = new THREE.MeshPhysicalMaterial({ color: 0xE9DDC3, roughness: 0.38, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.25, sheen: 0.4, sheenColor: new THREE.Color(0xfff2dc) });
  patch(ivory, {
    vHead: 'varying vec3 vLoc;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLoc = position;' },
    fHead: 'varying vec3 vLoc;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float gr = fbm(vec2(vLoc.x * 40., length(vLoc.yz) * 900.)) ;
        float st = vnoise(vec2(vLoc.x * 6., atan(vLoc.y, vLoc.z) * 3.));
        diffuseColor.rgb *= mix(vec3(0.9, 0.84, 0.74), vec3(1.04, 1.0, 0.95), gr) * (0.94 + 0.08 * st);`,
    },
  });
  return { steel, ivory };
}

/** The whole sword. Returns { group, blade (Group of 3 meshes), mat, U, hilt }. */
export function buildSword({ materialExtra = {} } = {}) {
  const group = new THREE.Group();
  const { mat, U } = bladeMaterial(materialExtra);
  const blade = new THREE.Group();
  for (const g of bladeGeometry()) { const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; blade.add(m); }
  group.add(blade);
  const { steel, ivory } = hiltMaterials();
  const hilt = new THREE.Group(); group.add(hilt);
  // crossguard: a bar across the blade (along y) with teardrop finials and langets over the blade
  const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.0068, 0.105, 8, 16), steel); bar.position.set(-0.006, 0.0, 0); hilt.add(bar);
  for (const sgn of [1, -1]) {
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 20, 14), steel); fin.scale.set(1, 1.25, 1); fin.position.set(-0.01, sgn * 0.066, 0); hilt.add(fin);
    const tipk = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.016, 14), steel); tipk.position.set(-0.012, sgn * 0.083, 0); tipk.rotation.z = sgn > 0 ? 0 : Math.PI; hilt.add(tipk);
  }
  const lang = new THREE.Shape(); lang.moveTo(0, -0.011); lang.quadraticCurveTo(0.03, -0.004, 0.036, 0); lang.quadraticCurveTo(0.03, 0.004, 0, 0.011); lang.lineTo(0, -0.011);
  const lg = new THREE.ExtrudeGeometry(lang, { depth: 0.0016, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0007, bevelSegments: 2 });
  for (const sgn of [1, -1]) { const m = new THREE.Mesh(lg, steel); m.position.set(-0.002, 0.0, sgn * (BLADE.T0 * 0.5 + 0.0002) + (sgn < 0 ? -0.0016 : 0)); hilt.add(m); }
  const boss = new THREE.Mesh(new THREE.SphereGeometry(0.0125, 20, 14), steel); boss.scale.set(1.1, 1.3, 0.8); boss.position.set(-0.008, 0, 0); hilt.add(boss);
  // grip: a gently curved ivory tube, thicker in the middle; the pommel bends toward the edge (+y)
  const pts = []; for (let i = 0; i <= 20; i++) { const u = i / 20; pts.push(new THREE.Vector3(-0.018 - u * 0.105, 0.004 * Math.sin(u * Math.PI) + 0.02 * Math.pow(u, 3), 0)); }
  const curve = new THREE.CatmullRomCurve3(pts);
  const tg = new THREE.TubeGeometry(curve, 48, 1, 20, false);
  const p = tg.attributes.position, nrm = tg.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const seg = Math.floor(i / 21), u = seg / 48, c = curve.getPointAt(Math.min(u, 1));
    const r = 0.0125 + 0.0028 * Math.sin(u * Math.PI) - 0.0012 * u;
    const nx = nrm.getX(i), ny = nrm.getY(i), nz = nrm.getZ(i);
    p.setXYZ(i, c.x + nx * r, c.y + ny * r * 1.12, c.z + nz * r * 0.82);
  }
  tg.computeVertexNormals();
  const grip = new THREE.Mesh(tg, ivory); grip.castShadow = true; hilt.add(grip);
  const fer = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0128, 0.012, 24), steel); fer.rotation.z = Math.PI / 2; fer.position.set(-0.021, 0.0005, 0); fer.scale.set(1, 1, 0.82); hilt.add(fer);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), steel);
  cap.position.set(-0.126, 0.021, 0); cap.rotation.z = Math.PI / 2 + 0.55; cap.scale.set(1, 1.15, 0.85); hilt.add(cap);
  const capB = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 14, 10), steel); capB.position.set(-0.137, 0.028, 0); hilt.add(capB);
  hilt.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return { group, blade, mat, U, hilt, steel, ivory };
}

/** Edge line (world-free, sword space): points along the edge for collision/labels. */
export function edgePoint(s, out = new THREE.Vector3()) {
  const f = bladeFrame(s);
  return out.set(f.c.x + f.n.x * f.edge, f.c.y + f.n.y * f.edge, 0);
}

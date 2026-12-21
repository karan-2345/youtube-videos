// scenes/3d/lib/village.js -- the town on top: a Cappadocian village at golden hour, cut along z = 0 with the rest.
//
// Ground: flat dusty earth at the cut, rolling plateau further back, fields and dry grass, holes where the shafts and
// the hidden entrance open. Houses: cut-stone (tuff ashlar) blocks with flat earth roofs, timber beam ends, arched
// doors, courtyard walls; the 1963 man's house is cut open like the rock (its walls show a flat cut). Beyond: fairy
// chimneys, a far rim of hills, the snow cone of Mount Erciyes, a warm low sun and a deep blue sky.
import * as THREE from 'three';
import { patch, mulberry, fbm } from './common.js';
import { HOUSE, ENTRY, SHAFTS, STREET_Z } from './layout.js';

export const SUN_DIR = new THREE.Vector3(-0.62, 0.30, -0.73).normalize();    // low, behind the village, to the left

// ground height: exactly 0 near the cut and the village, gentle rises further back, real hills far away
export function groundY(x, z) {
  const near = Math.min(1, Math.max(0, (-z - 30) / 80)) * Math.min(1, Math.max(0.0, (Math.abs(x) - 40) / 60 + (-z - 30) / 120));
  const hills = (fbm(x * 0.0021 + 3.1, z * 0.0021 - 1.7, 5) - 0.42) * 120 + (fbm(x * 0.0007, z * 0.0007 + 9, 3) - 0.4) * 260;
  const mid = (fbm(x * 0.012, z * 0.012, 3) - 0.5) * 6;
  const far = Math.min(1, Math.max(0, (-z - 600) / 3000)) + Math.min(1, Math.max(0, (Math.abs(x) - 800) / 3000));
  return near * mid + Math.min(1, far) * Math.max(-20, hills);
}

const GROUND_GLSL = `
  uniform vec4 uHoles[8]; uniform vec4 uRects[4];
  float groundHole(vec3 p){
    for (int i = 0; i < 8; i++) { vec4 h = uHoles[i]; if (h.w > 0. && length(p.xz - h.xz) < h.w) return 1.; }
    for (int i = 0; i < 4; i++) { vec4 r = uRects[i]; if (r.z > r.x && p.x > r.x && p.x < r.z && p.z > r.y && p.z < r.w) return 1.; }
    return 0.;
  }
`;

function groundMaterial(U) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  patch(mat, {
    uniforms: U,
    vHead: 'varying vec3 vWP;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: GROUND_GLSL + 'varying vec3 vWP; uniform float uCutZ;',
    frag: {
      '#include <clipping_planes_fragment>': '#include <clipping_planes_fragment>\n if (vWP.z > uCutZ || groundHole(vWP) > 0.5) discard;',
      '#include <color_fragment>': `#include <color_fragment>
        {
          vec2 p = vWP.xz; float dist = length(cameraPosition - vWP);
          // dusty ochre earth, packed paler along the street and paths, darker where damp, dry grass in tufts
          float n1 = vnoise(p * 0.35), n2 = vnoise(p * 2.1), n3 = vnoise(p * 9.0), n4 = vnoise(p * 37.);
          vec3 soil = mix(vec3(0.56, 0.42, 0.29), vec3(0.66, 0.52, 0.37), n1);
          soil *= 0.86 + 0.18 * n2 + 0.08 * (n3 - 0.5);
          float street = exp(-pow((p.y - ${STREET_Z.toFixed(2)}) / 3.2, 2.)) * smoothstep(60., 30., abs(p.x));
          soil = mix(soil, vec3(0.7, 0.6, 0.47), street * 0.5);
          float grass = smoothstep(0.58, 0.8, vnoise(p * 0.9 + 3.) * 0.7 + n3 * 0.3) * (1. - street);
          soil = mix(soil, mix(vec3(0.55, 0.5, 0.28), vec3(0.42, 0.4, 0.2), n4), grass * 0.65);
          // pebbles and grit up close
          float peb = smoothstep(0.82, 0.9, vnoise(p * 23.)); soil = mix(soil, vec3(0.78, 0.72, 0.62) * (0.8 + 0.3 * n4), peb * 0.6 * smoothstep(30., 4., dist));
          soil *= 0.92 + 0.12 * n4 * smoothstep(20., 2., dist);
          // far away: a patchwork of fields (wheat stubble, ploughed, green) and darker hills
          float far = smoothstep(150., 900., dist);
          vec2 fc = floor(p / vec2(90., 60.) + vnoise(p * 0.004) * 2.);
          float pick = fract(sin(dot(fc, vec2(12.9898, 78.233))) * 43758.5453);
          vec3 field = pick < 0.35 ? vec3(0.72, 0.58, 0.36) : pick < 0.6 ? vec3(0.48, 0.36, 0.25) : pick < 0.8 ? vec3(0.52, 0.5, 0.3) : vec3(0.62, 0.5, 0.34);
          field *= 0.85 + 0.2 * vnoise(p * 0.05);
          soil = mix(soil, field, far * 0.85);
          diffuseColor.rgb = soil;
        }`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float dist = length(cameraPosition - vWP); float k = smoothstep(25., 2., dist) * 0.35;
          vec2 e = vec2(0.02, 0.); vec2 p = vWP.xz;
          float h0 = vnoise(p * 9.) + 0.5 * vnoise(p * 31.); float hx = vnoise((p + e.xy) * 9.) + 0.5 * vnoise((p + e.xy) * 31.); float hz = vnoise((p + e.yx) * 9.) + 0.5 * vnoise((p + e.yx) * 31.);
          vec3 g = vec3(h0 - hx, 0., h0 - hz) / 0.02 * k * 0.02; normal = normalize(normal + (viewMatrix * vec4(g, 0.)).xyz); }`,
    },
  });
  return mat;
}

// ---------------------------------------------------------------- the ashlar material (houses)
function stoneMaterial(U, { cut = false } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.9, metalness: 0, side: cut ? THREE.DoubleSide : THREE.FrontSide });
  patch(mat, {
    uniforms: U,
    vHead: 'varying vec3 vWP; varying vec3 vWN;',
    vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: 'varying vec3 vWP; varying vec3 vWN; uniform float uCutZ; float mortar = 0.;',
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>\n ${cut ? 'if (vWP.z > uCutZ) discard;' : ''}`,
      '#include <color_fragment>': `#include <color_fragment>
        {
          vec3 an = abs(vWN);
          float kind = vColor.r > 0.99 && vColor.g > 0.99 ? 0. : 1.;     // white vertex colour = ashlar; otherwise flat colour
          if (kind < 0.5 && an.y < 0.6) {
            vec2 uv = an.x > an.z ? vWP.zy : vWP.xy;
            float row = floor(uv.y / 0.34);
            float off = fract(sin(row * 91.7) * 4375.85) * 0.6;
            float len = 0.5 + 0.25 * fract(sin(row * 13.1) * 937.2);
            float bx = (uv.x + off) / len, col = floor(bx);
            float fx = fract(bx), fy = fract(uv.y / 0.34);
            float h = fract(sin(row * 17.3 + col * 47.9) * 4375.85);
            vec3 c = mix(vec3(0.78, 0.67, 0.52), vec3(0.86, 0.76, 0.62), h);
            c = mix(c, vec3(0.74, 0.58, 0.48), step(0.82, h) * 0.6);
            c = mix(c, vec3(0.62, 0.58, 0.52), step(h, 0.12) * 0.5);
            c *= 0.9 + 0.12 * vnoise(vWP.xy * 6. + vWP.zz * 3.);
            float mx = min(fx, 1. - fx) * len, my = min(fy, 1. - fy) * 0.34;
            mortar = 1. - smoothstep(0.008, 0.022, min(mx, my));
            c = mix(c, vec3(0.5, 0.44, 0.36), mortar);
            c *= mix(0.78, 1., smoothstep(0., 0.9, vWP.y - ${'0.0'}));     // grime at the foot
            diffuseColor.rgb = c;
          } else if (kind < 0.5) {
            diffuseColor.rgb = vec3(0.6, 0.5, 0.38) * (0.85 + 0.2 * vnoise(vWP.xz * 3.));   // earth roof
          }
          ${cut ? 'if (!gl_FrontFacing) { diffuseColor.rgb = vec3(0.62, 0.53, 0.42) * (0.9 + 0.1 * vnoise(vWP.xy * 8.)); }' : ''}
        }`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        ${cut ? 'if (!gl_FrontFacing) normal = (viewMatrix * vec4(0., 0., 1., 0.)).xyz;' : ''}`,
    },
  });
  return mat;
}

// ---------------------------------------------------------------- geometry helpers
const W = new THREE.Color(1, 1, 1);
function colored(geo, c) {
  const n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
function merge(list) {
  const arrs = list.map((g) => (g.index ? g.toNonIndexed() : g));
  let n = 0; for (const g of arrs) n += g.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const g of arrs) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.color) col.set(g.attributes.color.array, o * 3); else col.fill(1, o * 3, (o + g.attributes.position.count) * 3);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}
const box = (x0, y0, z0, x1, y1, z1, c = W) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return colored(g, c); };

/** One house: walls of ashlar with an arched door and windows, a flat earth roof with a parapet, beam ends. */
function houseParts(o, r, { doorSide = 'z', cut = false } = {}) {
  const { x0, x1, z0, z1 } = o, h = o.h, t = o.wall ?? 0.5;
  const P = [], dark = new THREE.Color(0.06, 0.045, 0.035), wood = new THREE.Color(0.24, 0.15, 0.09);
  const wallX = (x, za, zb, holes) => {          // a wall in the yz plane at x (thickness t), with openings [z0, z1, y0, y1]
    const segs = [[za, zb]];
    const zs = [za, ...holes.flatMap((hh) => [hh[0], hh[1]]), zb];
    for (let i = 0; i < zs.length - 1; i += 2) P.push(box(x - t / 2, 0, zs[i], x + t / 2, h, zs[i + 1]));
    for (const hh of holes) { P.push(box(x - t / 2, 0, hh[0], x + t / 2, hh[2], hh[1])); P.push(box(x - t / 2, hh[3], hh[0], x + t / 2, h, hh[1])); }
    return segs;
  };
  const wallZ = (z, xa, xb, holes) => {
    const xs = [xa, ...holes.flatMap((hh) => [hh[0], hh[1]]), xb];
    for (let i = 0; i < xs.length - 1; i += 2) P.push(box(xs[i], 0, z - t / 2, xs[i + 1], h, z + t / 2));
    for (const hh of holes) { P.push(box(hh[0], 0, z - t / 2, hh[1], hh[2], z + t / 2)); P.push(box(hh[0], hh[3], z - t / 2, hh[1], h, z + t / 2)); }
  };
  const dz = o.doorZ ?? (z0 + z1) / 2;
  const front = Math.min(z1, cut ? 1.0 : z1);
  if (doorSide === 'x1') {
    wallX(x1, z0, front, [[dz - 0.55, dz + 0.55, 0.0, 2.05], [dz - 3.0, dz - 2.3, 1.2, 1.9]]);
    wallX(x0, z0, front, [[dz - 0.4, dz + 0.4, 1.3, 1.9]]);
  } else {
    wallX(x1, z0, front, [[(z0 + z1) / 2 - 0.35, (z0 + z1) / 2 + 0.35, 1.3, 1.95]]);
    wallX(x0, z0, front, []);
  }
  if (doorSide === 'none' && !cut) wallZ(z1, x0 - t / 2, x1 + t / 2, [[x0 + 1.0, x0 + 1.65, 1.25, 1.95], [x1 - 1.65, x1 - 1.0, 1.25, 1.95]]);
  if (doorSide === 'z') {
    const dx = x0 + (x1 - x0) * (0.3 + 0.4 * r());
    wallZ(z1, x0 - t / 2, x1 + t / 2, [[dx - 0.55, dx + 0.55, 0.0, 2.05], [dx + 1.3, dx + 1.95, 1.25, 1.95].filter(() => true)].filter((hh) => hh[1] < x1 - 0.3));
    // the door leaf, recessed, and an arched stone head
    P.push(box(dx - 0.5, 0, z1 - 0.12, dx + 0.5, 2.0, z1 - 0.04, wood));
    const arch = new THREE.TorusGeometry(0.6, 0.12, 6, 12, Math.PI); arch.translate(dx, 2.05, z1 + 0.02); P.push(colored(arch, new THREE.Color(0.84, 0.74, 0.6)));
    P.push(box(dx - 0.55, 2.0, z1 - t / 2, dx + 0.55, 2.6, z1 + t / 2));
  }
  if (doorSide === 'z0') {
    const dx = o.doorX;
    wallZ(z0, x0 - t / 2, x1 + t / 2, [[dx - 0.6, dx + 0.6, 0.0, 2.05]]);
    const arch = new THREE.TorusGeometry(0.62, 0.11, 6, 12, Math.PI); arch.translate(dx, 2.05, z0 - t / 2 - 0.02); P.push(colored(arch, new THREE.Color(0.84, 0.74, 0.6)));
  } else if (!cut) wallZ(z0, x0 - t / 2, x1 + t / 2, []);
  else wallZ(z0, x0 - t / 2, x1 + t / 2, [[x0 + 2.2, x0 + 2.9, 1.3, 1.95]]);
  // roof slab (earth) and a parapet, timber beam ends below the eaves
  const roofC = new THREE.Color(0.995, 0.99, 0.99);                    // not pure white: the shader paints it as an earth roof
  P.push(box(x0 - t / 2 - 0.08, h, z0 - t / 2 - 0.08, x1 + t / 2 + 0.08, h + 0.28, (cut ? 1.0 : z1 + t / 2 + 0.08), new THREE.Color(0.58, 0.48, 0.36)));
  P.push(box(x0 - t / 2 - 0.08, h + 0.28, z0 - t / 2 - 0.08, x0 + 0.1, h + 0.62, (cut ? 1.0 : z1 + t / 2 + 0.08)));
  P.push(box(x1 - 0.1, h + 0.28, z0 - t / 2 - 0.08, x1 + t / 2 + 0.08, h + 0.62, (cut ? 1.0 : z1 + t / 2 + 0.08)));
  P.push(box(x0, h + 0.28, z0 - t / 2 - 0.08, x1, h + 0.62, z0 + 0.1));
  if (!cut) P.push(box(x0, h + 0.28, z1 - 0.1, x1, h + 0.62, z1 + t / 2 + 0.08));
  for (let x = x0 + 0.4; x < x1 - 0.2; x += 0.7) {
    const b = new THREE.CylinderGeometry(0.07, 0.08, 0.35, 6); b.rotateX(Math.PI / 2); b.translate(x, h - 0.12, (cut ? -99 : z1 + t / 2 + 0.12)); if (!cut) P.push(colored(b, wood));
  }
  // a chimney stub
  if (r() < 0.6) { const cx = x0 + 0.6 + (x1 - x0 - 1.2) * r(); P.push(box(cx - 0.25, h + 0.28, z0 + 0.5, cx + 0.25, h + 1.2, z0 + 1.0)); }
  return P;
}

// ---------------------------------------------------------------- fairy chimneys and far hills
function fairyChimney(r) {
  const h = 8 + r() * 14, rb = 2.4 + r() * 2.5;
  const prof = [];
  for (let i = 0; i <= 14; i++) { const u = i / 14; prof.push(new THREE.Vector2(rb * (1 - u) ** 0.8 * (0.92 + 0.08 * Math.sin(u * 20 + r() * 6)) + 0.35, u * h)); }
  const g = new THREE.LatheGeometry(prof, 14); colored(g, new THREE.Color(0.84, 0.72, 0.58));
  const cap = new THREE.SphereGeometry(0.9 + r() * 0.5, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1.3, 0.8, 1.2); cap.translate(0, h - 0.1, 0); colored(cap, new THREE.Color(0.32, 0.27, 0.24));
  return merge([g, cap]);
}

// ---------------------------------------------------------------- build
export function buildVillage({ renderer, cutZ = 0 }) {
  const group = new THREE.Group(); group.name = 'village';
  const r = mulberry(1963);
  const U = {
    uHoles: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uRects: { value: Array.from({ length: 4 }, () => new THREE.Vector4(0, 0, 0, 0)) },
    uCutZ: { value: cutZ },
  };
  SHAFTS.forEach((s, i) => U.uHoles.value[i].set(s.x, 0, s.z, s.r + 0.02));
  U.uRects.value[0].set(-31.8, -1.25, -27.6, 0.1);                  // the entrance stairs' mouth (inside the hut)
  U.uRects.value[1].set(-9.95, -1.95, -8.05, -0.85);                  // the cellar stairs inside the house

  // ground: a fine near patch and a coarse far plateau (both stop at the cut)
  const gMat = groundMaterial(U);
  const near = new THREE.PlaneGeometry(160, 90, 320, 180); near.rotateX(-Math.PI / 2); near.translate(0, 0, -45);
  { const p = near.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i))); near.computeVertexNormals(); }
  const nearM = new THREE.Mesh(near, gMat); nearM.receiveShadow = true; nearM.name = 'groundNear'; group.add(nearM);
  const far = new THREE.PlaneGeometry(16000, 14000, 220, 200); far.rotateX(-Math.PI / 2); far.translate(0, 0, -7000);
  { const p = far.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const inNear = Math.abs(x) < 78 && z > -88; p.setY(i, inNear ? -0.6 : groundY(x, z) - 0.05); } far.computeVertexNormals(); }
  const farM = new THREE.Mesh(far, gMat); farM.receiveShadow = true; farM.name = 'groundFar'; group.add(farM);
  // the plateau in front of the cut, for the views from high up only (it rises into place as the camera climbs)
  const front = new THREE.PlaneGeometry(16000, 7000, 160, 70); front.rotateX(-Math.PI / 2); front.translate(0, 0, 3500.5);
  { const p = front.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, groundY(x, z) - 0.08); } front.computeVertexNormals(); }
  const fMat = groundMaterial({ ...U, uCutZ: { value: 1e6 } });   // its own copy: the plain ground stops at the cut
  const frontM = new THREE.Mesh(front, fMat); frontM.receiveShadow = false; frontM.name = 'groundFront'; frontM.position.y = -3000; group.add(frontM);

  // houses: rows behind the cut along two streets, the man's house cut open, the entrance hut
  const sMat = stoneMaterial(U), cMat = stoneMaterial(U, { cut: true });
  const parts = [];
  const lots = [];
  for (let x = -60; x < 60; x += 0) {
    const w = 6 + r() * 4; const zb = STREET_Z - 2.5 - 6 - r() * 3, zf = STREET_Z - 2.5;
    if (!(x + w > HOUSE.x0 - 1 && x < HOUSE.x1 + 1)) lots.push({ x0: x, x1: x + w, z0: zb, z1: zf, h: 3.2 + r() * 1.4 + (r() < 0.25 ? 3 : 0), door: 'z' });
    x += w + 1.5 + r() * 3;
  }
  for (let x = -62; x < 62; x += 0) {
    const w = 6 + r() * 5; const zf = STREET_Z - 18, zb = zf - 7 - r() * 4;
    lots.push({ x0: x, x1: x + w, z0: zb, z1: zf, h: 3.4 + r() * 1.6 + (r() < 0.3 ? 3 : 0), door: 'z' });
    x += w + 2 + r() * 4;
  }
  // houses facing the cut side of the street (backs to us) leave the strip by the cut open, except a few low walls
  for (let x = -54; x < 58; x += 0) {
    const w = 5 + r() * 4;
    const clear = (x + w > HOUSE.x0 - 3 && x < HOUSE.x1 + 3) || (x + w > -6 && x < 4) || (x < ENTRY.x1 + 3 && x + w > ENTRY.x0 - 3);
    if (!clear && r() < 0.55) lots.push({ x0: x, x1: x + w, z0: -7.5 - r() * 1.5, z1: -3.2, h: 3.0 + r() * 1.2, door: 'none' });
    x += w + 2 + r() * 5;
  }
  for (const L of lots) for (const g of houseParts({ ...L }, r, { doorSide: L.door })) parts.push(g);
  const houses = new THREE.Mesh(merge(parts), sMat); houses.castShadow = true; houses.receiveShadow = true; houses.name = 'houses'; group.add(houses);
  // the man's house (cut open)
  const mParts = houseParts({ x0: HOUSE.x0, x1: HOUSE.x1, z0: HOUSE.z0, z1: HOUSE.z1, h: HOUSE.h, wall: HOUSE.wall, doorZ: HOUSE.doorZ }, r, { doorSide: 'x1', cut: true });
  // the entrance hut: a plain stone room over the stairs, cut open, its door in the back wall (towards the street)
  for (const g of houseParts({ x0: ENTRY.x0, x1: ENTRY.x1, z0: ENTRY.z0, z1: ENTRY.z1, h: ENTRY.h, wall: 0.5, doorX: ENTRY.doorX }, r, { doorSide: 'z0', cut: true })) mParts.push(g);
  const manHouse = new THREE.Mesh(merge(mParts), cMat); manHouse.castShadow = true; manHouse.receiveShadow = true; manHouse.name = 'manHouse'; group.add(manHouse);

  // fairy chimneys on the slopes behind the town, hills and Erciyes far away
  const fc = []; const rf = mulberry(77);
  for (let i = 0; i < 46; i++) {
    const a = rf(), x = (rf() - 0.5) * 900, z = -140 - rf() * 700;
    if (Math.abs(x) < 60 && z > -200) continue;
    const g = fairyChimney(rf); g.translate(x, groundY(x, z) - 1.5, z); fc.push(g);
    if (a < 0.5) { const g2 = fairyChimney(rf); g2.scale(0.7, 0.7, 0.7); g2.translate(x + 9 * (rf() - 0.5) + 6, groundY(x, z) - 1, z + 8 * (rf() - 0.5)); fc.push(g2); }
  }
  const chim = new THREE.Mesh(merge(fc), sMat); chim.castShadow = true; chim.receiveShadow = true; group.add(chim);
  const ercMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  patch(ercMat, {
    vHead: 'varying vec3 vOP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vOP = position;' },
    fHead: 'varying vec3 vOP;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float sn = smoothstep(0.6, 0.68, vOP.y / 1700. + 0.1 * (vnoise(vOP.xz * 0.004) - 0.5) + 0.08 * (vnoise(vec2(atan(vOP.z, vOP.x) * 14., 0.)) - 0.5));
      diffuseColor.rgb = mix(vec3(0.42, 0.36, 0.33), vec3(0.95, 0.95, 1.0), sn);`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
      gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.86, 0.66, 0.56), 0.5 - 0.2 * smoothstep(0.5, 1.0, vOP.y / 1700.));` },
  });
  // a broad stratovolcano: concave flanks, a blunt summit (lathe profile, local y 0 .. 1700)
  const prof = []; for (let i = 0; i <= 24; i++) { const h = i / 24; prof.push(new THREE.Vector2(h < 1 ? 7200 * Math.pow(1 - h, 1.9) + 260 * (1 - h) + 90 : 0.01, h * 1700 - (h > 0.93 ? (h - 0.93) * 900 : 0))); }
  const erc = new THREE.LatheGeometry(prof, 72);
  { const p = erc.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); const a = Math.atan2(z, x); const k = 1 + 0.07 * Math.sin(a * 7) + 0.05 * Math.sin(a * 17 + 1) + 0.03 * Math.sin(a * 31); p.setX(i, x * k); p.setZ(i, z * k); p.setY(i, y * (1 + 0.04 * Math.sin(a * 5 + 2))); } erc.computeVertexNormals(); }
  const ercM = new THREE.Mesh(erc, ercMat); ercM.position.set(-6800, -60, -16500); group.add(ercM);

  // sky dome: golden hour, sun disc and glow (follows the camera)
  const skyU = { uSun: { value: SUN_DIR.clone() }, uDay: { value: 1 }, uNight: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(30000, 48, 24), new THREE.ShaderMaterial({
    uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * 0.99999; }',
    fragmentShader: `
      uniform vec3 uSun; uniform float uDay, uNight; varying vec3 vD;
      void main(){
        float y = vD.y, mu = dot(vD, uSun);
        vec3 zen = vec3(0.10, 0.22, 0.48), hor = vec3(1.0, 0.62, 0.36), low = vec3(0.98, 0.78, 0.6);
        vec3 c = mix(hor, zen, smoothstep(-0.02, 0.45, y));
        c = mix(c, low, exp(-abs(y) * 22.) * 0.5);
        c += vec3(1.0, 0.55, 0.22) * pow(max(mu, 0.), 6.) * 0.9 + vec3(1.0, 0.75, 0.45) * pow(max(mu, 0.), 60.) * 2.0;
        c += vec3(40., 30., 18.) * smoothstep(0.9993, 0.9997, mu);
        c = mix(c, c * vec3(0.7, 0.62, 0.6), smoothstep(0.0, -0.2, y));
        vec3 night = mix(vec3(0.02, 0.03, 0.07), vec3(0.06, 0.08, 0.16), smoothstep(0.4, -0.05, y));
        c = mix(c * uDay, night, uNight);
        gl_FragColor = vec4(c * 1.15, 1.);
      }`,
  }));
  sky.name = 'sky'; sky.frustumCulled = false; sky.renderOrder = -10;
  sky.onBeforeRender = (rnd, sc, cam) => { sky.position.copy(cam.position); sky.updateMatrixWorld(); sky.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, sky.matrixWorld); };
  group.add(sky);

  // light
  const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.78, 0.55), 3.2);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -45; sc.right = 45; sc.top = 32; sc.bottom = -32; sc.near = 1; sc.far = 260;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;
  sun.position.copy(SUN_DIR).multiplyScalar(120).add(new THREE.Vector3(0, 0, -12)); sun.target.position.set(0, 0, -12);
  const hemi = new THREE.HemisphereLight(new THREE.Color(0.55, 0.65, 0.9), new THREE.Color(0.42, 0.32, 0.22), 0.65);
  const bounce = new THREE.DirectionalLight(new THREE.Color(1.0, 0.7, 0.45), 0.55); bounce.position.set(0.3, 0.5, 1.0);
  group.add(sun, sun.target, hemi, bounce);

  // stone collars round the shaft mouths (the deep one is the town's well, with a windlass)
  const collar = []; const coll = new THREE.Color(0.8, 0.7, 0.56);
  for (const s of SHAFTS) {
    const ring = new THREE.CylinderGeometry(s.r + 0.32, s.r + 0.38, 0.62, 24, 1, true); ring.translate(s.x, 0.31, s.z); collar.push(colored(ring, coll));
    const inner = new THREE.CylinderGeometry(s.r + 0.02, s.r + 0.02, 0.62, 24, 1, true); inner.scale(-1, 1, 1); inner.translate(s.x, 0.31, s.z); collar.push(colored(inner, coll));
    const top = new THREE.RingGeometry(s.r + 0.02, s.r + 0.35, 24); top.rotateX(-Math.PI / 2); top.translate(s.x, 0.62, s.z); collar.push(colored(top, coll));
  }
  const cm = new THREE.Mesh(merge(collar), cMat); cm.castShadow = true; cm.receiveShadow = true; group.add(cm);

  return { group, sun, hemi, bounce, sky, skyU, U, houses, manHouse, gMat, sMat, cMat, frontM };
}

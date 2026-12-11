// scenes/3d/lib/comb.js -- honeycomb, built cell by cell.  Units: centimetres.
//
// A comb is a hex lattice (pointy-top cells, vertical side walls, like a real comb hanging in a hive) of instanced
// pieces: one wall per lattice edge (a thin plate with a rounded bead along the rim), one post per lattice vertex
// (fills the joints, rounds the inner corners), a pyramid base per cell, and per-cell fills (honey with a concave
// meniscus, packed pollen) and wax caps. Wall and fill heights are per instance (aH) so build fronts, filling and
// growth are just numbers. `polyTubes` are cells as tubes whose cross-section morphs circle -> polygon (the "melting"
// theory, and the shape lab). Shared uniforms (MODE) switch every material to blueprint or thermal output.
import * as THREE from 'three';
import { patch, mulberry } from './common.js';

export const PITCH = 0.55;                    // centre-to-centre, cm (a worker cell is about 5.4 mm across)
export const SQ3 = Math.sqrt(3);
export const MODE = {                         // shared by every material in the Short
  uBlue: { value: 0 },                        // 0 -> 1: wax darkens into a blueprint
  uTherm: { value: 0 },                       // 1: materials write their temperature (0..1) as grey; post colours it
  uHeatC: { value: new THREE.Vector3() },     // a hot spot (the bees' cluster) for the wax's temperature
  uHeatR: { value: 2.0 },
  uHeatAmt: { value: 0.0 },
};

/** Centre of cell (i, j). Rows are horizontal; odd rows shift half a cell. */
export function hexCenter(i, j, a = PITCH) { return [a * (i + 0.5 * (j & 1)), a * SQ3 / 2 * j]; }

// ---------------------------------------------------------------- geometries (z: top * height + position.z)
function geo(pos, nrm, top, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('top', new THREE.Float32BufferAttribute(top, 1));
  g.setIndex(idx);
  return g;
}

/** A wall: unit length along x (scale it), thickness t along y, rising along z, a bead of radius rb on top. */
export function wallGeometry(t, rb, seg = 7) {
  const prof = [[-t / 2, 0, 0, -1, 0], [-t / 2, -rb * 0.55, 1, -1, 0]];
  for (let k = 0; k <= seg; k++) {
    const a = Math.PI * (1.12 - 1.24 * k / seg);
    prof.push([rb * Math.cos(a), rb * Math.sin(a) * 0.9, 1, Math.cos(a), Math.sin(a)]);
  }
  prof.push([t / 2, -rb * 0.55, 1, 1, 0], [t / 2, 0, 0, 1, 0]);
  const pos = [], nrm = [], top = [], idx = [];
  for (const x of [-0.5, 0.5]) for (const [y, z, tp, ny, nz] of prof) { pos.push(x, y, z); nrm.push(0, ny, nz); top.push(tp); }
  const n = prof.length;
  for (let k = 0; k < n - 1; k++) idx.push(k, n + k, k + 1, k + 1, n + k, n + k + 1);
  return geo(pos, nrm, top, idx);
}

/** A post at a lattice vertex: a cylinder with a dome. */
export function postGeometry(r, rb, seg = 10) {
  const prof = [[r, 0, 0, 1, 0], [r, -rb * 0.5, 1, 1, 0]];
  for (let k = 0; k <= 4; k++) { const p = Math.PI / 2 * (1 - k / 4); prof.push([rb * Math.sin(p) + 1e-4, rb * Math.cos(p) * 0.9, 1, Math.sin(p), Math.cos(p)]); }
  const pos = [], nrm = [], top = [], idx = [];
  for (let s = 0; s <= seg; s++) {
    const a = s / seg * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
    for (const [rr, z, tp, nr, nz] of prof) { pos.push(rr * c, rr * sn, z); nrm.push(nr * c, nr * sn, nz); top.push(tp); }
  }
  const n = prof.length;
  for (let s = 0; s < seg; s++) for (let k = 0; k < n - 1; k++) {
    const a = s * n + k, b = (s + 1) * n + k;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return geo(pos, nrm, top, idx);
}

/** The bottom of a cell: a shallow six-sided pyramid (points back into the comb). */
export function baseGeometry(R, depth) {
  const pos = [0, 0, -depth], nrm = [0, 0, 1], top = [0], idx = [];
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + k * Math.PI / 3;
    pos.push(R * Math.cos(a), R * Math.sin(a), 0); nrm.push(-0.25 * Math.cos(a), -0.25 * Math.sin(a), 1); top.push(0);
  }
  for (let k = 0; k < 6; k++) idx.push(0, 1 + k, 1 + (k + 1) % 6);
  return geo(pos, nrm, top, idx);
}

/** A fill (honey / pollen): a hex prism; its top is concave (a meniscus) and sits at height aH. */
export function fillGeometry(R, men) {
  const pos = [], nrm = [], top = [], idx = [];
  const ring = (z, tp, nz, scale) => { const s = pos.length / 3; for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; pos.push(R * scale * Math.cos(a), R * scale * Math.sin(a), z); nrm.push(Math.cos(a) * (1 - nz), Math.sin(a) * (1 - nz), nz); top.push(tp); } return s; };
  const b = ring(0, 0, 0, 1), t1 = ring(0, 1, 0, 1), t2 = ring(0, 1, 1, 1), t3 = ring(-men * 0.6, 1, 1, 0.6);
  const c = pos.length / 3; pos.push(0, 0, -men); nrm.push(0, 0, 1); top.push(1);
  for (let k = 0; k < 6; k++) {
    const k1 = (k + 1) % 6;
    idx.push(b + k, b + k1, t1 + k, b + k1, t1 + k1, t1 + k);
    idx.push(t2 + k, t2 + k1, t3 + k, t2 + k1, t3 + k1, t3 + k);
    idx.push(t3 + k, t3 + k1, c);
  }
  return geo(pos, nrm, top, idx);
}

/** A wax cap over a full cell: a low dome. */
export function capGeometry(R, dome) {
  const pos = [0, 0, dome], nrm = [0, 0, 1], top = [1], idx = [];
  for (const [rr, z] of [[0.55, dome * 0.75], [1.0, 0]]) for (let k = 0; k < 6; k++) {
    const a = Math.PI / 6 + k * Math.PI / 3;
    pos.push(R * rr * Math.cos(a), R * rr * Math.sin(a), z); nrm.push(Math.cos(a) * rr * 0.5, Math.sin(a) * rr * 0.5, 1); top.push(1);
  }
  for (let k = 0; k < 6; k++) { const k1 = (k + 1) % 6; idx.push(0, 1 + k, 1 + k1, 1 + k, 7 + k, 7 + k1, 1 + k, 7 + k1, 1 + k1); }
  return geo(pos, nrm, top, idx);
}

// ---------------------------------------------------------------- materials
const VHEAD = `attribute float top; attribute float aH; uniform float uD; varying vec3 vWPos; varying float vTop;`;
const VBEGIN = `#include <begin_vertex>
  transformed.z = top * uD * aH + position.z;
  vTop = top;`;
const VWORLD = `#include <worldpos_vertex>
  { vec4 wp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wp = instanceMatrix * wp;
  #endif
    vWPos = (modelMatrix * wp).xyz; }`;
const FHEAD = `varying vec3 vWPos; varying float vTop; uniform float uBlue, uTherm, uHeatR, uHeatAmt; uniform vec3 uHeatC; uniform float uGlow; uniform vec3 uGlowCol;`;

/** Wax: warm, a little translucent (glows where it is thin and at grazing angles), with blueprint/thermal modes. */
export function waxMaterial({ color = '#D9A23C', rim = '#F2CE78', glow = 0.12, rough = 0.38, D = 1.1, heat = 0.56, ao = 0.3 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.0 });
  const U = { uD: { value: D }, uGlow: { value: glow }, uGlowCol: { value: new THREE.Color('#FF9A2E') }, uRim: { value: new THREE.Color(rim) }, ...MODE };
  m.userData.U = U;
  return patch(m, {
    uniforms: U, vHead: VHEAD, fHead: FHEAD + 'uniform vec3 uRim;',
    vert: { '#include <begin_vertex>': VBEGIN, '#include <worldpos_vertex>': VWORLD },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float wn = vnoise3(vWPos * 6.0) * 0.6 + vnoise3(vWPos * 23.0) * 0.4;
        diffuseColor.rgb *= 0.82 + 0.3 * wn;
        diffuseColor.rgb = mix(diffuseColor.rgb, uRim, vTop * vTop * 0.45);
        diffuseColor.rgb *= mix(${ao.toFixed(2)}, 1.0, vTop);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);
          totalEmissiveRadiance += uGlowCol * diffuseColor.rgb * uGlow * (0.45 + 0.9 * fr + 0.5 * vTop); }`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        { vec3 bp = vec3(0.012, 0.03, 0.06) * (0.6 + 0.4 * vTop);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, bp, uBlue);
          float d = length(vWPos - uHeatC);
          float h = ${heat.toFixed(3)} + 0.08 * vTop + uHeatAmt * 0.38 * exp(-d * d / (uHeatR * uHeatR));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(h), uTherm); }`,
    },
  });
}

/** Honey: deep amber, glossy, lit from within. Pollen: matte, coloured per instance. */
export function fillMaterial({ D = 1.1 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.06, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 3.0 });
  const U = { uD: { value: D }, uGlow: { value: 0.45 }, uGlowCol: { value: new THREE.Color('#FF8A1C') }, ...MODE };
  m.userData.U = U;
  return patch(m, {
    uniforms: U, vHead: VHEAD + ' attribute float aK; varying float vKind;', fHead: FHEAD + ' varying float vKind;',
    vert: { '#include <begin_vertex>': VBEGIN + '\n vKind = aK;', '#include <worldpos_vertex>': VWORLD },
    frag: {
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.1, 0.85, vKind);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 1.5);
          totalEmissiveRadiance += uGlowCol * diffuseColor.rgb * uGlow * (1.0 - vKind) * (0.35 + 0.8 * fr); }`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.02, 0.05, 0.09), uBlue);
        { float d = length(vWPos - uHeatC); gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.55 + uHeatAmt * 0.3 * exp(-d * d / (uHeatR * uHeatR))), uTherm); }`,
    },
  });
}

// ---------------------------------------------------------------- the comb
/**
 * buildComb({ cols, rows, inside(x, y) -> signed distance inside the outline (cm, > 0 inside), fill(cell) ->
 *   { kind: 'honey'|'pollen'|'empty', level, cap, color }, D, wall, bead, seed })
 * Comb-local frame: x right, y up, z out of the face (walls rise from z = 0 to z = D).
 */
export function buildComb(o) {
  const a = o.pitch ?? PITCH, D = o.D ?? 1.1, t = o.wall ?? 0.03, rb = o.bead ?? 0.034;
  const R = a / SQ3;                                     // lattice vertex radius
  const cells = [], byKey = new Map();
  for (let j = o.j0 ?? 0; j < (o.j0 ?? 0) + o.rows; j++) for (let i = o.i0 ?? 0; i < (o.i0 ?? 0) + o.cols; i++) {
    const [x, y] = hexCenter(i, j, a);
    const s = o.inside(x, y);
    if (s < -a * 0.2) continue;
    const c = { i, j, x, y, s, h: Math.max(0.08, Math.min(1, (s + a * 0.2) / (o.front ?? 2.2))), k: cells.length };
    cells.push(c); byKey.set(i + ',' + j, c);
  }
  // unique edges and vertices
  const edges = new Map(), verts = new Map();
  const key = (x, y) => Math.round(x * 2000) + ',' + Math.round(y * 2000);
  for (const c of cells) {
    for (let k = 0; k < 6; k++) {
      const a0 = Math.PI / 6 + k * Math.PI / 3, a1 = a0 + Math.PI / 3;
      const x0 = c.x + R * Math.cos(a0), y0 = c.y + R * Math.sin(a0), x1 = c.x + R * Math.cos(a1), y1 = c.y + R * Math.sin(a1);
      const mk = key((x0 + x1) / 2, (y0 + y1) / 2);
      const e = edges.get(mk);
      if (e) { e.h = Math.max(e.h, c.h); e.cells.push(c); } else edges.set(mk, { x: (x0 + x1) / 2, y: (y0 + y1) / 2, ang: Math.atan2(y1 - y0, x1 - x0), h: c.h, cells: [c] });
      const vk = key(x0, y0);
      const v = verts.get(vk);
      if (v) { v.h = Math.max(v.h, c.h); v.cells.push(c); } else verts.set(vk, { x: x0, y: y0, h: c.h, cells: [c] });
    }
  }
  const E = [...edges.values()], V = [...verts.values()];
  const group = new THREE.Group();
  const wax = o.waxMat || waxMaterial({ D, ...(o.wax || {}) });
  const fillM = o.fillMat || fillMaterial({ D });
  const inst = (g, mat, n) => {
    const m = new THREE.InstancedMesh(g, mat, Math.max(1, n));
    g.setAttribute('aH', new THREE.InstancedBufferAttribute(new Float32Array(Math.max(1, n)).fill(1), 1));
    m.frustumCulled = false; m.castShadow = !!o.shadows; m.receiveShadow = !!o.shadows; group.add(m); return m;
  };
  const walls = inst(wallGeometry(t, rb), wax, E.length);
  const posts = inst(postGeometry(t * 0.62, rb * 1.02), wax, V.length);
  const bases = inst(baseGeometry(R * 0.98, 0.16), wax, cells.length);
  const fills = inst(fillGeometry(R * 0.86 - t * 0.5, 0.05), fillM, cells.length);
  const caps = inst(capGeometry(R * 0.98, 0.05), o.capMat || wax, cells.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), zAxis = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1);
  const L = R * 1.0 + 0.002;
  E.forEach((e, k) => { q.setFromAxisAngle(zAxis, e.ang); m4.compose(new THREE.Vector3(e.x, e.y, 0), q, new THREE.Vector3(L, 1, 1)); walls.setMatrixAt(k, m4); });
  V.forEach((v, k) => { m4.makeTranslation(v.x, v.y, 0); posts.setMatrixAt(k, m4); });
  cells.forEach((c, k) => { m4.makeTranslation(c.x, c.y, 0); bases.setMatrixAt(k, m4); fills.setMatrixAt(k, m4); caps.setMatrixAt(k, m4); });
  const col = new THREE.Color();
  const kindA = new THREE.InstancedBufferAttribute(new Float32Array(cells.length), 1);
  fills.geometry.setAttribute('aK', kindA);
  for (const c of cells) {
    const f = o.fill ? o.fill(c) : { kind: 'empty' };
    c.kind = f.kind; c.level = f.level ?? 0; c.cap = !!f.cap && c.h > 0.99;
    col.set(f.color || (f.kind === 'pollen' ? '#E8A33A' : '#B9600E'));
    fills.setColorAt(c.k, col);
    kindA.array[c.k] = f.kind === 'pollen' ? 1 : 0;
  }
  const H = { walls: walls.geometry.attributes.aH, posts: posts.geometry.attributes.aH, fills: fills.geometry.attributes.aH, caps: caps.geometry.attributes.aH };
  /** Heights: wallH(e) per edge from its cells; fill levels; caps hidden (scale 0) unless capped. */
  function apply(hOf = (c) => c.h, levelOf = (c) => (c.kind === 'empty' ? 0 : c.level), capOf = (c) => c.cap) {
    E.forEach((e, k) => { let h = 0; for (const c of e.cells) h = Math.max(h, hOf(c)); H.walls.array[k] = Math.max(0.02, h); });
    V.forEach((v, k) => { let h = 0; for (const c of v.cells) h = Math.max(h, hOf(c)); H.posts.array[k] = Math.max(0.02, h); });
    for (const c of cells) {
      const hc = hOf(c), lv = Math.min(levelOf(c), hc * 0.96);
      H.fills.array[c.k] = Math.max(0.0, lv);
      if (lv > 0.01) m4.makeTranslation(c.x, c.y, 0); else m4.makeScale(0, 0, 0);
      fills.setMatrixAt(c.k, m4);
      const cp = capOf(c);
      H.caps.array[c.k] = hc;
      if (cp > 0) { m4.compose(new THREE.Vector3(c.x, c.y, -0.04 * (1 - cp)), q.identity(), one.set(cp, cp, 1)); }
      else m4.makeScale(0, 0, 0);
      caps.setMatrixAt(c.k, m4);
    }
    for (const h of Object.values(H)) h.needsUpdate = true;
    fills.instanceMatrix.needsUpdate = true; caps.instanceMatrix.needsUpdate = true;
  }
  apply();
  if (fills.instanceColor) fills.instanceColor.needsUpdate = true;
  return { group, cells, byKey, edges: E, verts: V, walls, posts, bases, fills, caps, wax, fillM, apply, D, a, R };
}

function mergeGeos(list) {
  const pos = [], nrm = [], idx = []; let off = 0;
  for (const g0 of list) {
    const g = g0.index ? g0 : g0;
    const p = g.attributes.position, nn = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nrm.push(nn.getX(i), nn.getY(i), nn.getZ(i)); }
    const ix = g.index ? Array.from(g.index.array) : Array.from({ length: p.count }, (_, i) => i);
    for (const i of ix) idx.push(i + off);
    off += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setIndex(idx);
  return g;
}

// ---------------------------------------------------------------- a far comb: one slab, cells drawn by a shader
/** The face of a comb as a flat slab whose shader draws the cells (rims, dark depths, honey). For combs far away. */
export function slabComb(cy, w, h, inside, { color = '#D9A23E', seed = 1 } = {}) {
  const shape = new THREE.Shape();
  const N = 120, pts = [];
  for (let k = 0; k < N; k++) {
    // from the centre (0, cy) out along each direction to where inside() crosses 0
    const u = k / N * Math.PI * 2, dx = Math.cos(u) * w, dy = Math.sin(u) * h;
    let lo = 0, hi = 1.5;
    for (let it = 0; it < 30; it++) { const m = (lo + hi) / 2; if (inside(dx * m, cy + dy * m) > 0) lo = m; else hi = m; }
    const x = dx * lo, y = cy + dy * lo, l = pts[pts.length - 1];
    if (!l || Math.hypot(x - l[0], y - l[1]) > 0.15) pts.push([x, y]);     // no zero-length edges (NaN normals)
  }
  if (Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.15) pts.pop();
  pts.forEach(([x, y], k) => (k === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
  // two faces (front at z = +1.1, back at z = -1.1) and an edge strip with explicit normals
  const f1 = new THREE.ShapeGeometry(shape, 4); f1.translate(0, 0, 1.1);
  const f2 = new THREE.ShapeGeometry(shape, 4); f2.rotateY(Math.PI); f2.translate(0, 0, -1.1);
  const ep = [], en = [], ei = [], n = pts.length;
  pts.forEach(([x, y], k) => {
    const [xa, ya] = pts[(k + n - 1) % n], [xb, yb] = pts[(k + 1) % n];
    let nx = yb - ya, ny = -(xb - xa); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    ep.push(x, y, 1.1, x, y, -1.1); en.push(nx, ny, 0, nx, ny, 0);
    const k1 = (k + 1) % n; ei.push(2 * k, 2 * k + 1, 2 * k1, 2 * k1, 2 * k + 1, 2 * k1 + 1);
  });
  const f3 = new THREE.BufferGeometry();
  f3.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3)); f3.setAttribute('normal', new THREE.Float32BufferAttribute(en, 3));
  f3.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(ep.length / 3 * 2).fill(0), 2)); f3.setIndex(ei);
  const g = mergeGeos([f1, f2, f3]);
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.5 });
  m.userData.U = { ...MODE };
  patch(m, {
    uniforms: m.userData.U,
    vHead: 'varying vec3 vLP; varying vec3 vWPos;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLP = position; vWPos = (modelMatrix * vec4(position, 1.0)).xyz;' },
    fHead: 'varying vec3 vLP; varying vec3 vWPos; uniform float uBlue, uTherm;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 p = vLP.xy / ${PITCH.toFixed(3)};
        vec2 r = vec2(1.0, 1.7320508);
        vec2 h = r * 0.5;
        vec2 a = mod(p, r) - h, b = mod(p - h, r) - h;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        vec2 id = p - gv;
        vec2 q = abs(gv.yx);
        float e = 0.5 - max(dot(q, normalize(vec2(1.0, 1.7320508))), q.x);
        float rim = 1.0 - smoothstep(0.02, 0.07, e);
        float honey = step(0.45, fract(sin(dot(id, vec2(12.9, 78.2)) + ${seed}.0) * 4375.5));
        vec3 deep = mix(vec3(0.35, 0.16, 0.03), vec3(0.75, 0.33, 0.05), honey);
        float face = step(0.5, abs(vNormal.z));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(deep, diffuseColor.rgb * 1.15, rim), face);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.55, 0.15) * 0.25;`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.012, 0.03, 0.06), uBlue);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.3), uTherm);`,
    },
  });
  return new THREE.Mesh(g, m);
}

// ---------------------------------------------------------------- the blueprint: hex lines drawn over a comb face
/** A plane whose shader draws the lattice's walls as glowing lines (gold or blueprint blue), revealed by a wave. */
export function hexLines(w, h, { pitch = PITCH, color = '#FFC94A' } = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uOp: { value: 0 }, uCol: { value: new THREE.Color(color) }, uWave: { value: 0 }, uC: { value: new THREE.Vector2() },
      uW: { value: 0.035 }, uGlow: { value: 2.5 }, uFill: { value: 0 }, uFillCol: { value: new THREE.Color('#1A3A60') }, uOne: { value: new THREE.Vector2(9999, 9999) }, uOneAmt: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uOp, uWave, uW, uGlow, uFill, uOneAmt; uniform vec3 uCol, uFillCol; uniform vec2 uC, uOne; varying vec2 vP;
      void main(){
        // pointy-top lattice: cell centres at pitch*(i + j/2), pitch*sqrt3/2*j
        vec2 p = vP / ${pitch.toFixed(4)};
        vec2 r = vec2(1.0, 1.7320508), hh = r * 0.5;
        vec2 a = mod(p, r) - hh, b = mod(p - hh, r) - hh;
        vec2 gv = dot(a, a) < dot(b, b) ? a : b;
        vec2 id = p - gv;
        vec2 q = abs(gv);
        float e = 0.5 - max(dot(q, vec2(0.5, 0.8660254)), q.x);      // distance to the cell's edge (pitch units)
        float line = 1.0 - smoothstep(uW * 0.5, uW, e);
        float glow = exp(-e * 18.0) * 0.5;
        float d = length(vP - uC);
        float rev = smoothstep(uWave, uWave - 1.2, d);
        float one = (1.0 - smoothstep(0.0, 0.08, length(id * ${pitch.toFixed(4)} - uOne))) * uOneAmt;
        float L = (line + glow) * max(rev, one * 1.5);
        vec3 c = uCol * uGlow * L + uFillCol * uFill * (1.0 - line) * 0.5;
        float al = clamp(max(L, uFill * 0.85), 0.0, 1.0) * uOp;
        gl_FragColor = vec4(c, al);
      }`,
    transparent: true, depthWrite: false, blending: THREE.NormalBlending,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  return mesh;
}

// ---------------------------------------------------------------- poly tubes: circle -> polygon cells
/**
 * Instanced tubes (one per cell). Per instance: aPoly = (sides n, morph 0 circle .. 1 polygon, apothem, rotation),
 * aH2 = (height, wall thickness, glow, -). The cross-section is computed in the vertex shader, so a cell can melt
 * from a circle into a hexagon, or be a triangle or a square, all with one geometry.
 */
export function polyTubes(n, { color = '#DDA640', seg = 72 } = {}) {
  const pos = [], ph = [], kind = [], idx = [];
  // profile: inner wall (k=0), rim (k=1..5), outer wall (k=6)
  const prof = [[0, 0], [0, 1], [0.25, 1], [0.5, 1], [0.75, 1], [1, 1], [1, 0]];
  for (let s = 0; s <= seg; s++) {
    const a = s / seg * Math.PI * 2;
    for (let k = 0; k < prof.length; k++) { pos.push(0, 0, 0); ph.push(a); kind.push(prof[k][0], prof[k][1], k); }
  }
  const P = prof.length;
  for (let s = 0; s < seg; s++) for (let k = 0; k < P - 1; k++) { const a = s * P + k, b = (s + 1) * P + k; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0), 3));
  g.setAttribute('phi', new THREE.Float32BufferAttribute(ph, 1));
  g.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 3));
  g.setIndex(idx);
  g.setAttribute('aPoly', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  g.setAttribute('aH2', new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4));
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.42 });
  const U = { uGlowCol: { value: new THREE.Color('#FF3B1F') }, uWarm: { value: 0 }, ...MODE };
  m.userData.U = U;
  patch(m, {
    uniforms: U,
    vHead: `attribute float phi; attribute vec3 kind; attribute vec4 aPoly; attribute vec4 aH2; varying float vGlow; varying float vRimK; varying vec3 vWPos;
      float polyR(float a, float n, float ap){ float s = 6.2831853 / n; float x = mod(a - aPoly.w, s) - s * 0.5; return ap / cos(x); }`,
    vert: {
      '#include <beginnormal_vertex>': `
        float n = aPoly.x, mo = aPoly.y, ap = aPoly.z, H = aH2.x, T = aH2.y;
        float s = 6.2831853 / n; float xx = mod(phi - aPoly.w, s) - s * 0.5;
        float rPoly = ap / cos(xx);
        float rc = mix(ap * 1.0, rPoly, mo);
        float nAng = mix(phi, phi - xx, mo);
        vec3 objectNormal = vec3(cos(nAng), sin(nAng), 0.0);
        float rr = kind.x, up = kind.y;
        float bead = (kind.z > 0.5 && kind.z < 5.5) ? 1.0 : 0.0;
        float ba = 3.14159 * (kind.z - 1.0) / 4.0;
        if (bead > 0.5) objectNormal = normalize(vec3(-cos(ba) * cos(nAng), -cos(ba) * sin(nAng), sin(ba)));
        if (kind.z < 0.5) objectNormal = -objectNormal;`,
      '#include <begin_vertex>': `
        float rad = rc - T * (1.0 - rr);
        float z = up * H;
        if (bead > 0.5) { rad = rc - T * 0.5 - cos(ba) * T * 0.6; z = H + sin(ba) * T * 0.5; }
        vec3 transformed = vec3(cos(phi) * rad, sin(phi) * rad, z);
        vGlow = aH2.z; vRimK = up;
        { vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
          vWPos = (modelMatrix * wp).xyz; }`,
    },
    fHead: 'varying float vGlow; varying float vRimK; varying vec3 vWPos; uniform vec3 uGlowCol; uniform float uWarm, uTherm, uBlue, uHeatR, uHeatAmt; uniform vec3 uHeatC;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= 0.85 + 0.25 * vnoise3(vWPos * 8.0);`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float fr = pow(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);
          totalEmissiveRadiance += vec3(1.0, 0.6, 0.18) * diffuseColor.rgb * 0.16 * (0.5 + fr);
          totalEmissiveRadiance += uGlowCol * vGlow * (0.6 + 0.4 * vRimK);
          totalEmissiveRadiance += vec3(1.0, 0.45, 0.1) * uWarm * 1.2 * (0.4 + fr); }`,
      '#include <dithering_fragment>': `#include <dithering_fragment>
        { float d = length(vWPos - uHeatC); float h = 0.56 + 0.06 * vRimK + uHeatAmt * 0.38 * exp(-d * d / (uHeatR * uHeatR));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(h), uTherm); }`,
    },
  });
  const mesh = new THREE.InstancedMesh(g, m, n);
  mesh.frustumCulled = false;
  const A1 = g.attributes.aPoly, A2 = g.attributes.aH2;
  const m4 = new THREE.Matrix4();
  return {
    mesh,
    set(k, { x = 0, y = 0, z = 0, sides = 6, morph = 1, ap = 0.25, rot = Math.PI / 6, h = 1, wall = 0.03, glow = 0, hide = false }) {
      A1.setXYZW(k, sides, morph, ap, rot); A2.setXYZW(k, h, wall, glow, 0);
      if (hide) m4.makeScale(0, 0, 0); else m4.makeTranslation(x, y, z);
      mesh.setMatrixAt(k, m4);
    },
    commit() { A1.needsUpdate = true; A2.needsUpdate = true; mesh.instanceMatrix.needsUpdate = true; },
  };
}

// scenes/3d/lib/ant.js -- a leaf-cutting ant (Atta worker, about 10 mm long; units are millimetres), instanced.
// The body is one smooth distance-field mesh (heart-shaped head with its spines, the spiny thorax, the two waist
// nodes, the gaster); legs, antennae and mandibles are tapered tubes with a bone id, animated in the vertex shader:
// a tripod gait (front and hind legs of one side with the middle leg of the other), feet planted while the body moves
// over them, antennae that wave, mandibles that open and close. The queen is the same build, bigger and heavier.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { meshSDF, ellipsoid, roundCone, smin } from './sdf.js';
import { patch, mulberry } from './common.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

function bodyParts(queen) {
  const P = [];
  const sym = (fn) => { P.push(fn(1)); P.push(fn(-1)); };
  const g = queen ? { gc: [-6.4, 2.7, 0], gr: [4.4, 3.0, 3.1] } : { gc: [-4.0, 2.25, 0], gr: [1.95, 1.5, 1.6] };
  P.push(ellipsoid(g.gc, g.gr));                                          // gaster
  P.push(ellipsoid([-2.2, 2.0, 0], [0.55, 0.55, 0.68]));                  // postpetiole
  P.push(ellipsoid([-1.5, 2.05, 0], [0.42, 0.55, 0.42]));                 // petiole
  P.push(roundCone([-1.05, 2.05, 0], [-1.9, 2.0, 0], 0.22, 0.2));
  P.push(roundCone([-1.0, 2.1, 0], [0.9, 2.42, 0], queen ? 0.85 : 0.55, queen ? 1.0 : 0.78));   // mesosoma
  if (queen) P.push(ellipsoid([0.0, 2.85, 0], [1.3, 0.8, 0.95]));         // the queen's big thorax
  P.push(roundCone([1.25, 2.45, 0], [1.85, 2.55, 0], 0.32, 0.36));        // neck
  sym((s) => ellipsoid([2.72, 2.62, 0.62 * s], [1.15, 1.05, 0.95]));      // head lobes
  P.push(ellipsoid([3.25, 2.45, 0], [0.95, 0.88, 1.1]));                  // face
  if (!queen) {
    sym((s) => roundCone([0.75, 2.85, 0.5 * s], [0.95, 3.45, 0.95 * s], 0.2, 0.05));    // pronotal spines
    sym((s) => roundCone([0.0, 2.7, 0.28 * s], [-0.08, 3.15, 0.45 * s], 0.14, 0.04));   // mesonotal
    sym((s) => roundCone([-0.78, 2.45, 0.28 * s], [-1.25, 3.0, 0.45 * s], 0.13, 0.04)); // propodeal
  }
  sym((s) => roundCone([2.05, 3.25, 0.95 * s], [1.72, 3.75, 1.28 * s], 0.15, 0.04));    // occipital spines
  sym((s) => ellipsoid([3.15, 2.8, 1.12 * s], [0.26, 0.24, 0.16]));                       // eyes
  return { P, box: queen ? [[-11.2, -0.4, -3.6], [5.2, 6.0, 3.6]] : [[-6.4, 0.4, -2.0], [5.2, 4.2, 2.0]] };
}

const BASE = { body: '#9C4A24', head: '#8C3F1D', gaster: '#6B3016', leg: '#A85C31', eye: '#0B0806', mand: '#5A2210' };

function colorAt(x, y, z, queen) {
  const C = (h) => new THREE.Color(h);
  for (const s of [1, -1]) {
    const dx = x - 3.15, dy = y - 2.8, dz = z - 1.12 * s;
    if (dx * dx + dy * dy + dz * dz < 0.12) return C(BASE.eye);
  }
  if (x < (queen ? -2.2 : -2.6)) return C(BASE.gaster);
  if (x > 1.9) return C(BASE.head);
  return C(BASE.body);
}

/** Tapered tube between two points (a cylinder plus a joint ball), with a bone id and a pivot. */
function segment(a, b, ra, rb, radial, bone, pivot, color) {
  const d = b.clone().sub(a), len = d.length();
  const g = new THREE.CylinderGeometry(rb, ra, len, radial, 1, true);
  g.translate(0, len / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize());
  g.applyQuaternion(q); g.translate(a.x, a.y, a.z);
  const s = new THREE.SphereGeometry(ra * 1.02, radial, Math.max(3, radial >> 1));
  s.translate(a.x, a.y, a.z);
  const out = [g, s];
  for (const geo of out) {
    geo.deleteAttribute('uv');
    const n = geo.attributes.position.count;
    geo.setAttribute('aBone', new THREE.BufferAttribute(new Float32Array(n).fill(bone), 1));
    const pv = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pv[i * 3] = pivot.x; pv[i * 3 + 1] = pivot.y; pv[i * 3 + 2] = pivot.z; }
    geo.setAttribute('aPivot', new THREE.BufferAttribute(pv, 3));
    const c = new THREE.Color(color), cc = new Float32Array(n * 3); for (let i = 0; i < n; i++) { cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  }
  return out;
}

/** The whole ant: body (bone 0), legs L1 R1 L2 R2 L3 R3 (bones 1-6), antennae (7, 8), mandibles (9, 10). */
export function antGeometry({ h = 0.2, radial = 6, queen = false } = {}) {
  const { P, box } = bodyParts(queen);
  const k = 0.32;
  const f = (x, y, z) => { let d = 1e9; for (const p of P) d = smin(d, p(x, y, z), k); return d; };
  const body = meshSDF(f, box, h);
  body.deleteAttribute?.('uv');
  {
    const n = body.attributes.position.count, p = body.attributes.position;
    body.setAttribute('aBone', new THREE.BufferAttribute(new Float32Array(n), 1));
    body.setAttribute('aPivot', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const cc = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const c = colorAt(p.getX(i), p.getY(i), p.getZ(i), queen); cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b; }
    body.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  }
  const parts = [body];
  // legs: hip, coxa end, knee, ankle, foot (per side; s = -1 left, +1 right)
  const LEGS = [
    [[0.75, 1.85, 0.42], [1.0, 1.4, 0.75], [1.9, 2.65, 2.0], [2.9, 0.65, 2.6], [3.6, 0.02, 2.95]],
    [[0.0, 1.8, 0.45], [0.0, 1.35, 0.82], [0.2, 2.75, 2.6], [0.3, 0.65, 3.5], [0.55, 0.02, 4.1]],
    [[-0.7, 1.85, 0.42], [-0.8, 1.35, 0.82], [-1.9, 2.85, 2.5], [-3.0, 0.65, 3.4], [-3.8, 0.02, 3.95]],
  ];
  const qs = queen ? 1.25 : 1;
  LEGS.forEach((L, li) => {
    for (const s of [-1, 1]) {
      const bone = 1 + li * 2 + (s > 0 ? 1 : 0);
      const pts = L.map(([x, y, z]) => V3(x * (queen && x < 0 ? 1.15 : 1), y * (queen ? 1.12 : 1), z * s * qs));
      const r = [[0.3, 0.26], [0.22, 0.17], [0.15, 0.12], [0.1, 0.06]];
      for (let i = 0; i < 4; i++) parts.push(...segment(pts[i], pts[i + 1], r[i][0], r[i][1], radial, bone, pts[0], BASE.leg));
    }
  });
  for (const s of [-1, 1]) {
    const base = V3(3.75, 2.78, 0.55 * s), elbow = V3(2.85, 4.25, 1.55 * s), mid = V3(3.8, 4.45, 2.15 * s), tip = V3(4.75, 4.05, 2.55 * s);
    const bone = s < 0 ? 7 : 8;
    parts.push(...segment(base, elbow, 0.11, 0.09, radial, bone, base, BASE.leg));
    parts.push(...segment(elbow, mid, 0.08, 0.08, radial, bone, base, BASE.leg));
    parts.push(...segment(mid, tip, 0.09, 0.13, radial, bone, base, BASE.leg));
    const mb = V3(3.95, 2.15, 0.5 * s), mm = V3(4.6, 2.1, 0.42 * s), mt = V3(5.0, 2.0, 0.02 * s);
    parts.push(...segment(mb, mm, 0.3, 0.22, radial, s < 0 ? 9 : 10, mb, BASE.mand));
    parts.push(...segment(mm, mt, 0.22, 0.06, radial, s < 0 ? 9 : 10, mb, BASE.mand));
  }
  const g = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  g.computeBoundingSphere();
  return g;
}

const ANIM = `
  attribute float aBone; attribute vec3 aPivot; attribute vec4 aGait;
  vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
  vec3 rotZ(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z); }
  // one bone's pose: yaw about the pivot, pitch for the antennae, and the foot's lift
  void antPose(out float yaw, out float pitch, out float lift){
    yaw = 0.0; pitch = 0.0; lift = 0.0;
    float b = aBone;
    if (b > 0.5 && b < 6.5) {
      float side = mod(b, 2.0) > 0.5 ? -1.0 : 1.0;
      float grp = (abs(b - 1.0) < 0.1 || abs(b - 4.0) < 0.1 || abs(b - 5.0) < 0.1) ? 0.0 : 1.0;
      float s = fract(aGait.x / 6.2831853 + grp * 0.5);
      float a = s < 0.5 ? aGait.y * (1.0 - 4.0 * s) : aGait.y * (-1.0 + 2.0 * smoothstep(0.5, 1.0, s));
      yaw = a * side;
      lift = s < 0.5 ? 0.0 : sin((s - 0.5) * 6.2831853) * step(0.001, aGait.y);
    } else if (b > 6.5 && b < 8.5) {
      float side = b < 7.5 ? -1.0 : 1.0;
      yaw = side * 0.22 * sin(aGait.z + side);
      pitch = 0.16 * sin(aGait.z * 1.37 + side * 2.0);
    } else if (b > 8.5) {
      float side = b < 9.5 ? -1.0 : 1.0;
      yaw = -side * aGait.w * 0.5;
    }
  }
`;

/** Ant material: chitin with a clear coat; instance colour = age tint. */
export function antMaterial({ roughness = 0.42 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness, metalness: 0, clearcoat: 0.55, clearcoatRoughness: 0.32, sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#E8A070') });
  return patch(m, {
    vHead: ANIM,
    vert: {
      '#include <beginnormal_vertex>': `#include <beginnormal_vertex>
        { float yw, pt, lf; antPose(yw, pt, lf); objectNormal = rotY(rotZ(objectNormal, pt), yw); }`,
      '#include <begin_vertex>': `#include <begin_vertex>
        { float yw, pt, lf; antPose(yw, pt, lf);
          vec3 q = transformed - aPivot;
          q = rotY(rotZ(q, pt), yw);
          float r = clamp(length(q.xz) / 3.5, 0.0, 1.0);
          q.y += lf * 0.95 * r;
          transformed = aPivot + q; }`,
    },
  });
}

/** A crowd of ants (instanced): begin(), put(...) per ant, commit(). */
export class AntCrowd {
  constructor(geo, mat, max) {
    this.max = max;
    this.gait = new Float32Array(max * 4);
    geo = geo.clone();
    this.ga = new THREE.InstancedBufferAttribute(this.gait, 4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('aGait', this.ga);
    this.mesh = new THREE.InstancedMesh(geo, mat, max);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.M = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(0, 0, 0, 'YXZ'); this.c = new THREE.Color();
    for (let i = 0; i < max; i++) this.mesh.setColorAt(i, this.c.set(1, 1, 1));
    this.n = 0;
  }
  begin() { this.n = 0; }
  /** pos (Vector3), yaw (rad, 0 = facing +x), pitch, roll, scale, gait phase, stride amplitude, antenna phase, mandible open, tint */
  put(pos, yaw, { pitch = 0, roll = 0, scale = 1, phase = 0, amp = 0, ant = 0, mand = 0, tint = 1 } = {}) {
    if (this.n >= this.max) return -1;
    const i = this.n++;
    this.e.set(roll, yaw, pitch, 'YZX');
    this.q.setFromEuler(this.e);
    this.M.compose(pos, this.q, new THREE.Vector3(scale, scale, scale));
    this.mesh.setMatrixAt(i, this.M);
    this.gait[i * 4] = phase; this.gait[i * 4 + 1] = amp; this.gait[i * 4 + 2] = ant; this.gait[i * 4 + 3] = mand;
    this.mesh.setColorAt(i, this.c.setRGB(tint, tint * (0.96 + 0.04 * tint), tint * (0.92 + 0.08 * tint)));
    return i;
  }
  matrixOf(i, out) { this.mesh.getMatrixAt(i, out); return out; }
  commit() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    this.ga.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- leaf fragments (carried) and the leaves they come from
/** A cut leaf fragment: the grip at the origin, the piece standing up (+y), the cut edge an arc. Size ~ 6 x 6 mm. */
export function fragmentGeometry(seed = 1) {
  const R = mulberry(seed);
  const shape = new THREE.Shape();
  const n = 26, rx = 3.0 + R() * 0.8, ry = 5.2 + R() * 1.4;
  for (let i = 0; i <= n; i++) {
    const a = Math.PI * i / n;                      // a half disc: the arc bitten out by the ant
    const wob = 1 + 0.05 * Math.sin(i * 1.7 + seed);
    const x = -Math.cos(a) * rx * wob, y = Math.sin(a) * ry * wob;
    if (i === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  shape.lineTo(-rx, 0);
  const g = new THREE.ShapeGeometry(shape, 1);
  // a gentle curl
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.05 * p.getX(i) * p.getX(i) - 0.02 * p.getY(i) * p.getY(i));
  g.computeVertexNormals();
  return g;
}

export function leafMaterial({ color = '#4F8A2E', back = 0.35, scale = 1, axisX = false } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.35, side: THREE.DoubleSide });
  return patch(m, {
    vHead: 'varying vec2 vLeaf;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvLeaf = position.xy;' },
    fHead: `varying vec2 vLeaf; uniform float uBack;`,
    uniforms: { uBack: { value: back } },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { vec2 p = vLeaf / ${scale.toFixed(3)}; ${axisX ? 'p = p.yx;' : ''}
          vec3 base = diffuseColor.rgb;
          // the blade: broad soft mottling, a fine cell grain, darker towards the margin
          float mott = vnoise(p * 0.7 + 3.0), cells = vnoise(p * 7.0);
          vec3 c = base * (0.82 + 0.3 * mott) * (0.9 + 0.16 * cells);
          // the vein network: midrib, paired side veins, and a fine net of small veins between them
          float mid = 1.0 - smoothstep(0.05, 0.16, abs(p.x));
          float sv = abs(fract((p.y - abs(p.x) * 0.9) * 0.55) - 0.5) * 2.0;
          float side = (1.0 - smoothstep(0.04, 0.11, sv)) * smoothstep(0.1, 0.35, abs(p.x));
          float n1 = abs(vnoise(p * 2.6 + 7.0) - 0.5), n2 = abs(vnoise(p * 5.1 + 2.0) - 0.5);
          float net = (1.0 - smoothstep(0.012, 0.035, n1)) * 0.7 + (1.0 - smoothstep(0.01, 0.025, n2)) * 0.35;
          // the areoles between the small veins bulge a little: darker at their rims
          c *= 0.9 + 0.14 * smoothstep(0.03, 0.2, min(n1, n2 * 1.6));
          vec3 vein = base * 1.55 + vec3(0.07, 0.08, 0.0);
          c = mix(c, vein, clamp(max(mid, side * 0.85) + net * 0.26, 0.0, 1.0));
          diffuseColor.rgb = c; }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * uBack;`,
    },
  });
}

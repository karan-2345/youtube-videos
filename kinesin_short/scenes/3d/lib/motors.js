// scenes/3d/lib/motors.js -- the walkers, in nanometres: kinesin-1 (two motor heads, neck linkers, a coiled-coil stalk
// and the light chains that grip the cargo) walking hand over hand; cytoplasmic dynein (two ring-shaped AAA+ heads on
// long stalks, walking the other way); and ATP, the fuel (adenine, ribose, three phosphates).
//
// Everything is posed from a step phase: phase n.u = step n, fraction u. Hand over hand: at step n the trailing head
// (site n) swings past the leading head (site n+1) and lands on site n+2 -- one 8 nm step for the motor, 16 nm for the
// head that moves (Yildiz et al. 2004). Shapes are simplified, not atomic structures.
import * as THREE from 'three';
import { meshSDF, ellipsoid, smin, capsule, sphere } from './sdf.js';
import { proteinMat, siteX, SITE_Y } from './cell.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- per-frame tubes
/** A tube with a fixed number of rings, re-posed every frame from a curve function c(u) -> Vector3. */
export class Strand {
  constructor(mat, { seg = 40, rad = 7, r = 0.6, taper = null } = {}) {
    this.seg = seg; this.rad = rad; this.r = r; this.taper = taper;
    const n = (seg + 1) * (rad + 1);
    this.pos = new Float32Array(n * 3); this.nrm = new Float32Array(n * 3);
    const idx = [];
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) {
      const a = i * (rad + 1) + j, b = a + rad + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    this.geo = new THREE.BufferGeometry();
    const uv = new Float32Array(n * 2);
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; uv[k * 2] = i / seg; uv[k * 2 + 1] = j / rad; }
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    this.pa = new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage);
    this.na = new THREE.BufferAttribute(this.nrm, 3).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.pa); this.geo.setAttribute('normal', this.na); this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, mat); this.mesh.frustumCulled = false;
    this._t = V3(0, 0, 0); this._n = V3(0, 0, 0); this._b = V3(0, 0, 0); this._p = V3(0, 0, 0); this._q = V3(0, 0, 0);
  }
  /** c(u, out) fills a point; off(u) -> [dx, dy] offset in the tube's normal plane (for twisted strands). */
  set(c, off = null) {
    const { seg, rad } = this;
    let prevN = null;
    for (let i = 0; i <= seg; i++) {
      const u = i / seg;
      c(u, this._p);
      c(Math.min(1, u + 1e-3), this._q); this._t.copy(this._q).sub(this._p);
      if (this._t.lengthSq() < 1e-12) { c(Math.max(0, u - 1e-3), this._q); this._t.copy(this._p).sub(this._q); }
      this._t.normalize();
      // parallel-transported normal
      if (!prevN) { this._n.set(0, 0, 1); if (Math.abs(this._t.z) > 0.9) this._n.set(1, 0, 0); }
      else this._n.copy(prevN);
      this._n.addScaledVector(this._t, -this._n.dot(this._t)).normalize();
      prevN = this._n.clone();
      this._b.crossVectors(this._t, this._n);
      let cx = this._p.x, cy = this._p.y, cz = this._p.z;
      if (off) { const [dx, dy] = off(u); cx += this._n.x * dx + this._b.x * dy; cy += this._n.y * dx + this._b.y * dy; cz += this._n.z * dx + this._b.z * dy; }
      const r = this.r * (this.taper ? this.taper(u) : 1);
      for (let j = 0; j <= rad; j++) {
        const a = j / rad * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
        const nx = this._n.x * ca + this._b.x * sa, ny = this._n.y * ca + this._b.y * sa, nz = this._n.z * ca + this._b.z * sa;
        const k = (i * (rad + 1) + j) * 3;
        this.pos[k] = cx + nx * r; this.pos[k + 1] = cy + ny * r; this.pos[k + 2] = cz + nz * r;
        this.nrm[k] = nx; this.nrm[k + 1] = ny; this.nrm[k + 2] = nz;
      }
    }
    this.pa.needsUpdate = true; this.na.needsUpdate = true;
  }
}

const bez = (p0, p1, p2, p3, u, out) => {
  const v = 1 - u;
  return out.set(0, 0, 0).addScaledVector(p0, v * v * v).addScaledVector(p1, 3 * v * v * u).addScaledVector(p2, 3 * v * u * u).addScaledVector(p3, u * u * u);
};

// ---------------------------------------------------------------- kinesin
let HEAD_GEO = null, TAIL_GEO = null;
function headGeo() {
  if (HEAD_GEO) return HEAD_GEO;
  // a motor head: about 7.5 x 4.5 x 4.5 nm, an arrowhead-ish core with lobes (local x = forward along the track)
  const parts = [
    [ellipsoid([0, 0, 0], [3.5, 2.1, 2.1]), 0],
    [ellipsoid([1.7, 1.0, 0.7], [1.7, 1.3, 1.4]), 0.9],
    [ellipsoid([-1.9, 0.6, -0.5], [1.7, 1.4, 1.5]), 0.9],
    [ellipsoid([0.3, -1.3, 0.2], [2.4, 1.0, 1.6]), 0.8],
    [ellipsoid([-0.6, 1.7, 0.4], [1.2, 0.9, 1.0]), 0.7],
  ];
  const f = (x, y, z) => { let d = 1e9; for (const [p, k] of parts) d = smin(d, p(x, y, z), k); return d + 0.06 * Math.sin(x * 4.1 + z * 2.3) * Math.sin(y * 3.7 - x * 1.9); };
  HEAD_GEO = meshSDF(f, [[-5, -3.2, -3.2], [5, 3.6, 3.4]], 0.17);
  return HEAD_GEO;
}
function tailGeo() {
  if (TAIL_GEO) return TAIL_GEO;
  // the light chains: a small cluster of elongated domains that splay out and grip the cargo (local +y = cargo)
  const parts = [[capsule([0, -1.5, 0], [0, 2.5, 0], 1.2), 0]];
  for (let k = 0; k < 5; k++) {
    const a = k / 5 * Math.PI * 2;
    parts.push([capsule([Math.cos(a) * 1.2, 2.2, Math.sin(a) * 1.2], [Math.cos(a) * 4.6, 4.8, Math.sin(a) * 4.6], 1.0), 0.8]);
    parts.push([sphere([Math.cos(a) * 4.8, 5.2, Math.sin(a) * 4.8], 1.25), 0.6]);
  }
  const f = (x, y, z) => { let d = 1e9; for (const [p, k] of parts) d = smin(d, p(x, y, z), k); return d; };
  TAIL_GEO = meshSDF(f, [[-7, -3, -7], [7, 7.5, 7]], 0.25);
  return TAIL_GEO;
}

export function kinesinMats(P, { faulty = false } = {}) {
  return {
    head: proteinMat({ color: faulty ? P.faulty : P.kin, rim: faulty ? '#FF9A8A' : '#FFD9A0', rimAmt: 0.55, bump: 0.22, freq: 1.1, glowCol: faulty ? P.faulty : P.kin }),
    head2: proteinMat({ color: faulty ? P.faulty : P.kin, rim: faulty ? '#FF9A8A' : '#FFD9A0', rimAmt: 0.55, bump: 0.22, freq: 1.1, glowCol: faulty ? P.faulty : P.kin }),
    neck: proteinMat({ color: faulty ? '#FF8A70' : P.kin2, rim: '#FFE6B0', rimAmt: 0.4, bump: 0.2, freq: 2.5 }),
    stalk: proteinMat({ color: faulty ? '#E8705A' : P.kin2, rim: '#FFE6B0', rimAmt: 0.45, bump: 0.25, freq: 2.2 }),
    tail: proteinMat({ color: P.klc, rim: '#E9FFB0', rimAmt: 0.45, bump: 0.35, freq: 1.8 }),
  };
}

export function buildKinesin(P, { mats = null, stalkSeg = 44 } = {}) {
  const M = mats || kinesinMats(P);
  const g = new THREE.Group();
  const headA = new THREE.Mesh(headGeo(), M.head), headB = new THREE.Mesh(headGeo(), M.head2);
  const tail = new THREE.Mesh(tailGeo(), M.tail);
  const linkA = new Strand(M.neck, { seg: 14, rad: 6, r: 0.42 }), linkB = new Strand(M.neck, { seg: 14, rad: 6, r: 0.42 });
  const s1 = new Strand(M.stalk, { seg: stalkSeg, rad: 7, r: 0.62 }), s2 = new Strand(M.stalk, { seg: stalkSeg, rad: 7, r: 0.62 });
  const hip = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10), M.neck);
  g.add(headA, headB, tail, linkA.mesh, linkB.mesh, s1.mesh, s2.mesh, hip);
  for (const o of [headA, headB, tail, hip]) o.frustumCulled = false;
  const K = { group: g, headA, headB, tail, linkA, linkB, s1, s2, hip, M, hipPos: V3(0, 0, 0), heads: [V3(0, 0, 0), V3(0, 0, 0)],
    moving: 0, swing: 0, anchor: V3(0, 0, 0) };
  return K;
}

const _a = V3(0, 0, 0), _b = V3(0, 0, 0), _c = V3(0, 0, 0), _d = V3(0, 0, 0), _e = new THREE.Euler(), _q = new THREE.Quaternion();

/**
 * Pose a kinesin on a track.
 *   phase   steps taken (n + u); site s0 + n is the trailing head at the start of step n
 *   track   { y, z } of the microtubule (walking along +x on its top protofilament), dir = +1 (or -1 to walk -x)
 *   anchor  world point where the light chains grip the cargo
 *   o.detach (0..1) lifts the whole motor off the track (the faulty one falls off); o.jit Brownian wobble
 */
export function poseKinesin(K, phase, track, anchor, o = {}) {
  const dir = o.dir ?? 1, s0 = o.s0 ?? 0, ty = track.y, tz = track.z;
  const n = Math.floor(phase), u = phase - n;
  const w = ss(0.34, 0.86, u);                        // the swing
  const lift = Math.sin(Math.PI * w);
  const side = (n % 2 === 0) ? 1 : -1;
  const sx = (s) => dir * siteX(s0 + s);
  // trailing head (moving): site n -> n+2 ; leading: site n+1
  const xm = sx(n) + (sx(n + 2) - sx(n)) * w, xl = sx(n + 1);
  const unbind = ss(0.22, 0.36, u) * (1 - ss(0.82, 0.95, u));
  const det = o.detach ?? 0;
  const pm = _a.set(xm, ty + SITE_Y + 6.8 * lift + 0.6 * unbind + det * 9, tz + side * 4.6 * lift + det * 3);
  const pl = _b.set(xl, ty + SITE_Y + det * 11, tz + det * 2);
  if (o.jit) { pm.add(o.jit(1)); pl.add(o.jit(2)); }
  // which mesh is which: head A sits on even sites
  const aMoves = (n % 2 === 0);
  const hm = aMoves ? K.headA : K.headB, hl = aMoves ? K.headB : K.headA;
  hm.position.copy(pm); hl.position.copy(pl);
  _e.set(side * 0.55 * lift + det * 0.6, (dir < 0 ? Math.PI : 0) + side * 0.35 * lift, 0.5 * lift * dir + det * 0.8, 'XYZ'); hm.quaternion.setFromEuler(_e);
  _e.set(det * -0.5, dir < 0 ? Math.PI : 0, det * -0.6, 'XYZ'); hl.quaternion.setFromEuler(_e);
  K.heads[0].copy(K.headA.position); K.heads[1].copy(K.headB.position);
  K.moving = aMoves ? 0 : 1; K.swing = w; K.u = u; K.n = n;
  // hip: between the heads, rising a little as the back head swings through
  const hip = K.hipPos.set((xm + xl) / 2, ty + SITE_Y + 5.6 + 1.3 * lift + det * 10, tz + 0.3 * side * 4.6 * lift + det * 3);
  K.hip.position.copy(hip);
  // neck linkers: from the top of each head to the hip
  const link = (st, h) => {
    const top = _c.copy(h.position).add(V3(-1.0 * dir, 2.0, 0).applyQuaternion(h.quaternion));
    const mid = _d.copy(top).lerp(hip, 0.5); mid.y += 1.2;
    const t0 = top.clone(), m0 = mid.clone(), h0 = hip.clone();
    st.set((uu, out) => { const v = 1 - uu; return out.set(0, 0, 0).addScaledVector(t0, v * v).addScaledVector(m0, 2 * v * uu).addScaledVector(h0, uu * uu); });
  };
  link(K.linkA, K.headA); link(K.linkB, K.headB);
  // the stalk: a two-stranded coiled coil from the hip up to the light chains, bending as the hip lurches forward
  const top = K.anchor.copy(anchor);
  const toTop = top.clone().sub(hip);
  const L = toTop.length();
  const p1 = hip.clone().add(V3(0, L * 0.38, 0)), p2 = top.clone().addScaledVector(toTop.clone().normalize(), -L * 0.3);
  p2.x -= (o.lean ?? 3) * dir;
  const c = (uu, out) => bez(hip, p1, p2, top, uu, out);
  const pitch = L / 14 * Math.PI * 2;
  K.s1.set(c, (uu) => [Math.cos(uu * pitch) * 0.75, Math.sin(uu * pitch) * 0.75]);
  K.s2.set(c, (uu) => [-Math.cos(uu * pitch) * 0.75, -Math.sin(uu * pitch) * 0.75]);
  // light chains at the top, facing the cargo
  K.tail.position.copy(top);
  const up = o.cargoDir ? o.cargoDir.clone().normalize() : toTop.clone().normalize();
  _q.setFromUnitVectors(V3(0, 1, 0), up); K.tail.quaternion.copy(_q);
  K.tail.position.addScaledVector(up, -3.5);
  return K;
}

// ---------------------------------------------------------------- dynein
let RING_GEO = null, MTBD_GEO = null;
function ringGeo() {
  if (RING_GEO) return RING_GEO;
  // the AAA+ ring: six lobes round a hole (13 nm across), the linker arching over one face, and the C-terminal cap
  const parts = [];
  for (let k = 0; k < 6; k++) {
    const a = k / 6 * Math.PI * 2;
    parts.push([ellipsoid([Math.cos(a) * 4.6, Math.sin(a) * 4.6, 0], [2.6, 2.6, 2.4]), 0.9]);
  }
  parts.push([capsule([-4.5, -1.5, 2.8], [4.2, 2.4, 2.6], 1.3), 0.8]);
  parts.push([ellipsoid([0, 0, -2.4], [3.0, 3.0, 1.2]), 0.8]);
  const hole = (x, y, z) => Math.hypot(x, y) - 1.8;
  const f = (x, y, z) => { let d = 1e9; for (const [p, k] of parts) d = smin(d, p(x, y, z), k); return Math.max(d, -hole(x, y, z)) + 0.05 * Math.sin(x * 3.3 + y * 2.1); };
  RING_GEO = meshSDF(f, [[-8.5, -8.5, -4.5], [8.5, 8.5, 5]], 0.26);
  return RING_GEO;
}
function mtbdGeo() {
  if (MTBD_GEO) return MTBD_GEO;
  const f = (x, y, z) => smin(ellipsoid([0, 0, 0], [1.7, 1.3, 1.5])(x, y, z), ellipsoid([0.6, 0.8, 0], [1.0, 1.0, 1.0])(x, y, z), 0.6);
  MTBD_GEO = meshSDF(f, [[-2.5, -2, -2.2], [2.5, 2.4, 2.2]], 0.18);
  return MTBD_GEO;
}

export function buildDynein(P) {
  const head = proteinMat({ color: P.dyn, rim: '#E2C8FF', rimAmt: 0.55, bump: 0.45, freq: 1.4, glowCol: P.dyn });
  const thin = proteinMat({ color: P.dyn2, rim: '#E2C8FF', rimAmt: 0.45, bump: 0.2, freq: 2.0 });
  const g = new THREE.Group();
  const rings = [new THREE.Mesh(ringGeo(), head), new THREE.Mesh(ringGeo(), head)];
  const feet = [new THREE.Mesh(mtbdGeo(), thin), new THREE.Mesh(mtbdGeo(), thin)];
  const stalks = [new Strand(thin, { seg: 16, rad: 6, r: 0.5 }), new Strand(thin, { seg: 16, rad: 6, r: 0.5 })];
  const tails = [new Strand(thin, { seg: 30, rad: 8, r: 1.3 }), new Strand(thin, { seg: 30, rad: 8, r: 1.3 })];
  const rod = new Strand(proteinMat({ color: P.dyn3, rim: '#D8E8FF', rimAmt: 0.45, bump: 0.35, freq: 1.2 }), { seg: 30, rad: 10, r: 2.6, taper: (u) => 0.85 + 0.3 * Math.sin(u * 40) * 0.2 });
  g.add(...rings, ...feet, ...stalks.map((s) => s.mesh), ...tails.map((s) => s.mesh), rod.mesh);
  for (const o of [...rings, ...feet]) o.frustumCulled = false;
  return { group: g, rings, feet, stalks, tails, rod, mat: head };
}

/** Dynein walking toward -x (the minus end, back to the cell body) on a track; the cargo hangs from `anchor`. */
export function poseDynein(Dn, phase, track, anchor, o = {}) {
  const ty = track.y, tz = track.z, s0 = o.s0 ?? 0;
  const n = Math.floor(phase), u = phase - n;
  const w = ss(0.3, 0.85, u), lift = Math.sin(Math.PI * w);
  const sx = (s) => -(siteX(s0 + s));                 // walking to -x
  const mv = ((n % 2) + 2) % 2, st = 1 - mv;
  const footX = [0, 0];
  footX[mv] = sx(n) + (sx(n + 2) - sx(n)) * w;
  footX[st] = sx(n + 1);
  const zoff = [6.5, -6.5];
  const hub = V3((footX[0] + footX[1]) / 2 - 6, ty + 38 + 1.2 * lift, tz);
  for (let k = 0; k < 2; k++) {
    const l = k === mv ? lift : 0;
    const foot = V3(footX[k], ty + 14.3 + 4.5 * l, tz + zoff[k] * 0.35);
    Dn.feet[k].position.copy(foot);
    // the ring sits up and behind its foot on a 15 nm stalk, tilted; the moving one swings (the power stroke)
    const ring = V3(footX[k] + 8 + 3 * l, ty + 27 + 2.5 * l, tz + zoff[k]);
    Dn.rings[k].position.copy(ring);
    Dn.rings[k].lookAt(ring.clone().add(V3(0.4 + 0.3 * l, -0.2, (k ? -1 : 1) * 0.9)));
    const f0 = foot.clone(), r0 = ring.clone().add(V3(-2.5, -3.5, 0));
    Dn.stalks[k].set((uu, out) => out.copy(f0).lerp(r0, uu));
    const r1 = ring.clone().add(V3(1.5, 4.5, 0)), h0 = hub.clone(), mid = r1.clone().lerp(h0, 0.5).add(V3(4, 6, 0));
    Dn.tails[k].set((uu, out) => { const v = 1 - uu; return out.set(0, 0, 0).addScaledVector(r1, v * v).addScaledVector(mid, 2 * v * uu).addScaledVector(h0, uu * uu); });
  }
  // the tails join and run up a dynactin-like rod to the cargo
  const a0 = hub.clone(), a1 = anchor.clone();
  const m = a0.clone().lerp(a1, 0.5).add(V3(5, 0, 0));
  Dn.rod.set((uu, out) => { const v = 1 - uu; return out.set(0, 0, 0).addScaledVector(a0, v * v).addScaledVector(m, 2 * v * uu).addScaledVector(a1, uu * uu); });
  Dn.hub = hub;
  return Dn;
}

// ---------------------------------------------------------------- ATP
/** A glowing ATP molecule (ball-and-stick, ~1.6 nm): adenine, ribose, three phosphates. The last phosphate is its
 *  own group so it can break off (ATP -> ADP + phosphate: the energy for one step). */
export function buildATP(P) {
  const g = new THREE.Group(), pi = new THREE.Group();
  const col = { C: '#E8F3FF', N: '#7FB0FF', O: '#FF7A6A', P: '#FFC23A' };
  const mats = {};
  for (const [k, c] of Object.entries(col)) mats[k] = new THREE.MeshStandardMaterial({ color: c, roughness: 0.3, emissive: c, emissiveIntensity: 0.9 });
  const bondMat = new THREE.MeshStandardMaterial({ color: '#FFF4D0', roughness: 0.4, emissive: '#FFE7A0', emissiveIntensity: 0.6 });
  const sph = new THREE.SphereGeometry(1, 12, 8), cyl = new THREE.CylinderGeometry(1, 1, 1, 8);
  const S = 0.16;                                          // nm per angstrom-ish layout unit
  const atoms = [];
  const at = (el, x, y, z, parent = g) => { const m = new THREE.Mesh(sph, mats[el]); m.position.set(x * S, y * S, z * S); m.scale.setScalar(el === 'P' ? 0.32 : el === 'C' ? 0.24 : 0.25); parent.add(m); atoms.push(m); return m; };
  const bond = (a, b, parent = g) => {
    const p = a.position.clone(), q = b.position.clone(); const m = new THREE.Mesh(cyl, bondMat);
    m.position.copy(p).lerp(q, 0.5); m.scale.set(0.07, p.distanceTo(q), 0.07);
    m.quaternion.setFromUnitVectors(V3(0, 1, 0), q.clone().sub(p).normalize()); parent.add(m); return m;
  };
  // adenine: a hexagon fused to a pentagon
  const hex = [], pen = [];
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; hex.push(at(k % 2 ? 'N' : 'C', -5 + Math.cos(a) * 1.4, Math.sin(a) * 1.4, 0)); }
  for (let k = 0; k < 6; k++) bond(hex[k], hex[(k + 1) % 6]);
  const pA = at('N', -2.3, 1.3, 0), pB = at('C', -1.6, 0, 0), pC = at('N', -2.3, -1.3, 0);
  bond(hex[0], pA); bond(pA, pB); bond(pB, pC); bond(pC, hex[5]);
  bond(hex[2], at('N', -6.3, 2.4, 0));
  // ribose
  const r = [at('C', 0, 0, 0.6), at('C', 1.2, 0.8, 1.0), at('C', 2.2, 0, 0.3), at('O', 1.6, -1.2, 0.0), at('C', 0.3, -1.3, 0.3)];
  bond(pB, r[0]); for (let k = 0; k < 5; k++) bond(r[k], r[(k + 1) % 5]);
  bond(r[1], at('O', 1.4, 2.0, 1.8));
  // phosphates
  let prev = r[2];
  const Ps = [];
  for (let k = 0; k < 3; k++) {
    const par = k === 2 ? pi : g;
    const o = at('O', 3.3 + k * 2.6, 0.5, 0, par);
    const p = at('P', 4.6 + k * 2.6, 0, 0, par);
    at('O', 4.6 + k * 2.6, 1.4, 0.4, par); at('O', 4.6 + k * 2.6, -1.0, 1.0, par);
    if (k === 2) { at('O', 6.0 + k * 2.6, -0.4, -0.6, par); bond(o, p, par); }
    else { bond(prev, o); bond(o, p); }
    prev = p; Ps.push(p);
  }
  g.add(pi);
  return { group: g, pi, mats, bondMat, setGlow(v) { for (const m of Object.values(mats)) m.emissiveIntensity = v; bondMat.emissiveIntensity = v * 0.7; } };
}

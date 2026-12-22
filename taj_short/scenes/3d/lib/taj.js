// scenes/3d/lib/taj.js -- the Taj Mahal, at full size (metres), built from closed solids so it can be cut open.
//   Local frame: y = 0 is the riverside terrace, the plinth is 6.7 m high, the finial ends at 73 m; the four sides are
//   alike. Every vertex carries aT = (pattern type, occlusion) and uv in metres (or texture units), so one shader draws
//   plain ashlar, calligraphy, arabesques, chevrons, net vaults, screens and gilding.
//   Uniforms shared by every part (TU):
//     uBuild  brick rises to this height (local y); above it nothing is drawn, and the raw top shows brick
//     uSkin   0 bare brick .. 1 all marble (panels arrive from the bottom up)
//     uCut    z of the section plane: everything in front of it is removed and the solids show their insides
//   A back face seen through a cut is a solid's inside, so it is painted as the cut surface itself: the pattern is
//   looked up where the view ray meets the cutting plane.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';


export const YP = 6.7, HALF = 47.75, BODY = 28.65, FACE = 21.5, ROOF = YP + 21, DRUM = 39.5, TOP = 73;
export const MINX = 44.2, INNER_R = 8.9, INNER_SPRING = 20.2, INNER_TOP = 31;
const T = { plain: 0, callig: 1, vine: 2, chevron: 3, black: 4, jali: 5, frieze: 6, gold: 7, vault: 8, minaret: 9, arcade: 10, dome: 11, floor: 12, core: 13 };


// ---------------------------------------------------------------- geometry collector
class Bag {
  constructor() { this.p = []; this.n = []; this.uv = []; this.t = []; }
  add(geo, type, ao = 1, uvf = null) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
      this.p.push(x, y, z); this.n.push(N.getX(i), N.getY(i), N.getZ(i));
      const uv = uvf ? uvf(x, y, z, U ? U.getX(i) : 0, U ? U.getY(i) : 0) : [U ? U.getX(i) : 0, U ? U.getY(i) : 0];
      this.uv.push(uv[0], uv[1]);
      this.t.push(type, typeof ao === 'function' ? ao(x, y, z) : ao);
    }
    return this;
  }
  /** Another bag, moved by a matrix. */
  merge(b, m) {
    const v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
    for (let i = 0; i < b.p.length; i += 3) {
      v.set(b.p[i], b.p[i + 1], b.p[i + 2]).applyMatrix4(m); this.p.push(v.x, v.y, v.z);
      v.set(b.n[i], b.n[i + 1], b.n[i + 2]).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z);
    }
    for (const x of b.uv) this.uv.push(x); for (const x of b.t) this.t.push(x);
    return this;
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(this.t, 2));
    return g;
  }
}
const M4 = () => new THREE.Matrix4();
const at = (x, y, z, ry = 0) => M4().makeRotationY(ry).setPosition(x, y, z);

// ---------------------------------------------------------------- the Mughal arch (four-centred, a small ogee tip)
/** Half width at height v above the springing (0..1) of an arch with rise 1: 1 at v = 0, 0 at v = 1. */
function archHalf(v) { return v <= 0 ? 1 : v >= 1 ? 0 : Math.pow(1 - Math.pow(v, 2.15), 0.62) * (1 - 0.10 * v); }
function archPath(path, cx, y0, w, ys, rise, seg = 12, cw = false) {
  const pts = [[cx - w, y0], [cx - w, ys]];
  for (let i = 1; i < seg; i++) { const v = Math.sin((i / seg) * Math.PI / 2); pts.push([cx - w * archHalf(v), ys + rise * v]); }
  pts.push([cx, ys + rise * 1.03]);
  for (let i = seg - 1; i >= 1; i--) { const v = Math.sin((i / seg) * Math.PI / 2); pts.push([cx + w * archHalf(v), ys + rise * v]); }
  pts.push([cx + w, ys], [cx + w, y0]);
  if (cw) pts.reverse();
  pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath();
  return path;
}
/** A slab in the xy plane (front face at z = 0, going back to -d) with arched holes. */
export function slab(x0, x1, y0, y1, d, arches) {
  const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath();
  for (const a of arches) s.holes.push(archPath(new THREE.Path(), a.cx, a.y0, a.w, a.ys, a.rise, 12, true));
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -d);
  return g;
}
/** The vaulted lining of a niche: a half-octagon plan that closes to the arch's tip. Opens toward +z. */
function lining(bag, a, D, ao = 0.55) {
  const rows = 22, cols = 16, pos = [], uv = [], idx = [];
  const H = a.ys - a.y0;
  for (let j = 0; j <= rows; j++) {
    const s = j / rows; let y, k;
    if (s < 0.4) { y = a.y0 + H * (s / 0.4); k = 1; } else { const v = Math.sin(((s - 0.4) / 0.6) * Math.PI / 2); y = a.ys + a.rise * v; k = Math.max(archHalf(v), 0.002); }
    for (let i = 0; i <= cols; i++) {
      const f = (i / cols) * Math.PI, ca = Math.cos(f), sa = Math.sin(f);
      const e = 1 / Math.pow(Math.pow(Math.abs(ca), 5) + Math.pow(Math.abs(sa), 5), 1 / 5);         // a softened square plan
      pos.push(a.cx - a.w * 0.985 * k * ca * e, y, -D * Math.pow(k, 0.8) * sa * e); uv.push(i / cols, s);
    }
  }
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const q = j * (cols + 1) + i; idx.push(q, q + cols + 2, q + 1, q, q + cols + 1, q + cols + 2); }
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  // faces must look out of the niche (toward +z in the middle)
  const n = g.attributes.normal; const mid = Math.floor(rows * 0.2) * (cols + 1) + cols / 2;
  if (n.getZ(mid) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } g.computeVertexNormals(); }
  bag.add(g, T.vault, (x, y, z) => ao + (1 - ao) * Math.max(0, 1 + z / D) ** 1.5);
  const b = g.clone(), ix = b.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; }   // closed: a back, 3 cm behind
  b.computeVertexNormals(); b.translate(0, 0.02, -0.03); bag.add(b, T.vault, 0.4);
}
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
/** A flat band (its own thin solid) lying on a face at z = z0; uv runs along it in band widths. */
function band(bag, x0, y0, x1, y1, w, z0, type, proud = 0.05) {
  const L = Math.hypot(x1 - x0, y1 - y0), g = new THREE.BoxGeometry(L, w, proud * 2);
  bag.add(g.translate(0, 0, 0), type, 1, (x, y) => [(x + L / 2) / w, y / w + 0.5]);
  const m = M4().makeRotationZ(Math.atan2(y1 - y0, x1 - x0)).setPosition((x0 + x1) / 2, (y0 + y1) / 2, z0);
  const n = g.attributes.position.count === 24 ? 36 : 36, p0 = bag.p.length - n * 3, v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m);
  for (let i = p0; i < bag.p.length; i += 3) {
    v.set(bag.p[i], bag.p[i + 1], bag.p[i + 2]).applyMatrix4(m); bag.p[i] = v.x; bag.p[i + 1] = v.y; bag.p[i + 2] = v.z;
    v.set(bag.n[i], bag.n[i + 1], bag.n[i + 2]).applyMatrix3(nm); bag.n[i] = v.x; bag.n[i + 1] = v.y; bag.n[i + 2] = v.z;
  }
}
/** The spandrels: the area between an arch and its rectangular frame, a thin plate with arabesques. */
function spandrel(bag, a, x0, x1, y1, z0) {
  const s = new THREE.Shape(); s.moveTo(x0, a.ys); s.lineTo(x0, y1); s.lineTo(x1, y1); s.lineTo(x1, a.ys); s.lineTo(a.cx + a.w * 1.03, a.ys);
  for (let i = 1; i < 12; i++) { const v = Math.sin((i / 12) * Math.PI / 2); s.lineTo(a.cx + a.w * 1.03 * archHalf(v), a.ys + a.rise * 1.03 * v); }
  s.lineTo(a.cx, a.ys + a.rise * 1.06);
  for (let i = 11; i >= 1; i--) { const v = Math.sin((i / 12) * Math.PI / 2); s.lineTo(a.cx - a.w * 1.03 * archHalf(v), a.ys + a.rise * 1.03 * v); }
  s.lineTo(a.cx - a.w * 1.03, a.ys); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }); g.translate(0, 0, z0 - 0.01);
  const W = (x1 - x0) / 2;
  bag.add(g, T.vine, 1, (x, y) => [Math.abs(x - a.cx) / W, (y - a.ys) / (y1 - a.ys)]);
}
const lathe = (prof, seg = 48) => new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y)), seg);
/** A closed shell of revolution from an outer and an inner profile (both bottom-up). */
function shell(outer, inner, seg = 72) { return lathe([...outer, ...inner.slice().reverse(), outer[0]], seg); }
function smooth(keys, n) {
  const c = new THREE.CatmullRomCurve3(keys.map(([r, y]) => new THREE.Vector3(r, y, 0)), false, 'centripetal');
  return c.getPoints(n).map((p) => [Math.max(p.x, 0), p.y]);
}
const DOME_KEYS = [[12.3, 0], [12.95, 1.6], [13.5, 4], [13.55, 6.4], [13.1, 9.5], [11.85, 12.5], [10.0, 15], [7.35, 17.5], [4.5, 19.6], [2.35, 21.1], [1.0, 22.3]];

/** Lotus petals and the gilded finial on top of any dome (r = neck radius, h = finial height). */
function finial(bag, y, s) {
  bag.add(lathe([[0, y - 0.95 * s], [2.6 * s, y - 0.9 * s], [2.9 * s, y - 0.5 * s], [1.5 * s, y + 0.5 * s], [0.9 * s, y + 1.4 * s], [0, y + 1.5 * s]], 20), T.plain, 0.9);
  const g = [[0, 1.3], [0.35, 1.35], [0.3, 2.2], [0.85, 2.8], [0.9, 3.3], [0.3, 3.9], [0.25, 4.4], [0.62, 4.8], [0.62, 5.3], [0.2, 5.8], [0.17, 6.4], [0.42, 6.8], [0.4, 7.1], [0.13, 7.5], [0.1, 8.6], [0.0, 9.4]];
  bag.add(lathe(g.map(([r, q]) => [r * s, y + q * s]), 14), T.gold, 1);
}
/** A domed kiosk (chhatri): octagonal floor, eight columns with arches, a wide eave, a dome and a finial. */
function chhatri(bag, r, hCol, s = 1) {
  bag.add(lathe([[0, 0], [r * 1.16, 0], [r * 1.16, 0.5 * s], [r * 1.05, 0.7 * s], [0, 0.7 * s]], 8), T.plain, 0.95);
  const y0 = 0.7 * s, y1 = y0 + hCol, side = 2 * r * Math.sin(Math.PI / 8);
  for (let i = 0; i < 8; i++) {
    const f = (i + 0.5) / 8 * Math.PI * 2, d = r * Math.cos(Math.PI / 8);
    const s2 = slab(-side / 2, side / 2, 0, hCol, 0.34 * s, [{ cx: 0, y0: 0.001, w: side * 0.39, ys: hCol * 0.56, rise: hCol * 0.3 }]);
    const b = new Bag(); b.add(s2, T.plain, 0.9);
    bag.merge(b, at(Math.sin(f) * d, y0, Math.cos(f) * d, f));
  }
  bag.add(lathe([[0, y1 - 0.15 * s], [r * 1.52, y1 - 0.25 * s], [r * 1.54, y1 - 0.12 * s], [r * 1.0, y1 + 0.45 * s], [0, y1 + 0.45 * s]], 8), T.plain, 0.95);
  const yb = y1 + 0.45 * s;
  bag.add(lathe([[0, yb], [r * 1.02, yb], [r * 1.02, yb + 0.7 * s], [0, yb + 0.7 * s]], 32), T.frieze, 1, (x, y, z) => [Math.atan2(z, x) * 4, (y - yb) / (0.7 * s)]);
  const k = r / 13.0, dome = smooth(DOME_KEYS.map(([a, b]) => [a * k, b * k + yb + 0.7 * s]), 24);
  bag.add(lathe([[0, yb + 0.7 * s], ...dome, [0, dome[dome.length - 1][1]]], 32), T.dome, 1);
  finial(bag, dome[dome.length - 1][1], k * 1.05);
  return dome[dome.length - 1][1];
}
/** A slim engaged shaft with chevrons that ends in a pinnacle above the parapet. */
function guldasta(bag, x, z, y0, y1, r = 0.5) {
  const g = new THREE.CylinderGeometry(r, r, y1 - y0, 8); g.translate(x, (y0 + y1) / 2, z);
  bag.add(g, T.chevron, 1, (px, py, pz, u) => [u * 6, py / (r * 1.5)]);
  const b = new Bag();
  b.add(lathe([[0, 0], [r * 1.5, 0], [r * 1.7, 0.25], [r * 0.9, 0.55], [r * 0.85, 1.5], [r * 1.5, 1.8], [r * 1.3, 2.3], [r * 0.5, 2.8], [0.05, 3.7], [0, 3.8]], 10), T.plain, 1);
  bag.merge(b, at(x, y1, z));
}
function merlons(bag, L, y, h = 1.0, w = 1.15) {     // a parapet of leaf-shaped merlons along x, centred, front at z = 0
  const n = Math.floor(L / w), s = new THREE.Shape(); s.moveTo(-w * 0.42, 0); s.lineTo(w * 0.42, 0); s.quadraticCurveTo(w * 0.46, h * 0.6, 0, h); s.quadraticCurveTo(-w * 0.46, h * 0.6, -w * 0.42, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false, curveSegments: 3 });
  for (let i = 0; i < n; i++) { const c = g.clone(); c.translate((i - (n - 1) / 2) * w, y, -0.3); bag.add(c, T.plain, 1); }
}

// ---------------------------------------------------------------- the tomb itself (y = 0 at the plinth's top)
function wing(bag, cx, wHalf, d, H, aw) {
  const A = [{ cx, y0: 0.9, w: aw, ys: 5.2, rise: 3.6 }, { cx, y0: 11.0, w: aw, ys: 15.2, rise: 3.6 }];
  bag.add(slab(cx - wHalf, cx + wHalf, 0, H, d, A), T.plain, 1);
  for (const a of A) {
    lining(bag, a, d - 0.12, 0.5);
    spandrel(bag, a, cx - aw * 1.12, cx + aw * 1.12, a.ys + a.rise * 1.2, 0.02);
    const x0 = cx - aw * 1.28, x1 = cx + aw * 1.28, yt = a.ys + a.rise * 1.2 + 0.35;
    band(bag, x0, a.y0 - 0.2, x0, yt, 0.42, 0.03, T.black); band(bag, x1, a.y0 - 0.2, x1, yt, 0.42, 0.03, T.black); band(bag, x0 - 0.21, yt, x1 + 0.21, yt, 0.42, 0.03, T.black);
    band(bag, cx - aw * 0.4, a.y0 + 2.1, cx + aw * 0.4, a.y0 + 2.1, 4.0, -(d - 0.3), T.jali, 0.12);      // the screen at the back
  }
  band(bag, cx - wHalf, 10.42, cx + wHalf, 10.42, 0.6, 0.03, T.frieze);
  band(bag, cx - wHalf, H - 0.7, cx + wHalf, H - 0.7, 0.9, 0.05, T.frieze);
  band(bag, cx - wHalf, 0.45, cx + wHalf, 0.45, 0.9, 0.06, T.frieze);
}
function tomb() {
  const bag = new Bag(), H = 21, dW = 3.4, dP = 8.2, PW = 10.2, PH = 26.6;
  // the core: an octagonal block with the chamber through it and a pocket behind each great arch
  const h = BODY - dW, m = FACE - dW * (Math.SQRT2 - 1), pw = PW, pd = BODY + 1 - dP;
  const s = new THREE.Shape();
  const side = [[m, -h], [h, -m], [h, -pw], [pd, -pw], [pd, pw], [h, pw], [h, m]];
  const rot = ([x, z], k) => (k === 0 ? [x, z] : k === 1 ? [-z, x] : k === 2 ? [-x, -z] : [z, -x]);
  const out = []; for (let k = 0; k < 4; k++) for (const q of side.slice(k === 0 ? 0 : 1)) out.push(rot(q, k));
  out.slice(0, -1).forEach(([x, z], i) => (i ? s.lineTo(x, z) : s.moveTo(x, z))); s.closePath();
  const hole = new THREE.Path(); for (let i = 0; i <= 8; i++) { const f = -(i + 0.5) / 8 * Math.PI * 2, R = INNER_R / Math.cos(Math.PI / 8); i ? hole.lineTo(Math.cos(f) * R, Math.sin(f) * R) : hole.moveTo(Math.cos(f) * R, Math.sin(f) * R); }
  s.holes.push(hole);
  const core = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false }); core.rotateX(-Math.PI / 2);
  bag.add(core, T.core, 0.8);
  // one side: the great arch (pishtaq) between two wings; then the chamfered corner
  const one = new Bag();
  for (const q of [-1, 1]) wing(one, q * (PW + (FACE - PW) / 2), (FACE - PW) / 2, dW, H, 2.75);
  const P = new Bag(), a = { cx: 0, y0: 0.6, w: 6.6, ys: 11.6, rise: 8.4 };
  P.add(slab(-PW, PW, 0, PH, dP, [a]), T.plain, 1);
  lining(P, a, dP - 0.2, 0.42);
  spandrel(P, a, -7.0, 7.0, 21.2, 0.02);
  for (const q of [-1, 1]) { band(P, q * 8.4, 0.4, q * 8.4, 23.6, 1.7, 0.05, T.callig); band(P, q * 7.25, 0.4, q * 7.25, 22.1, 0.22, 0.05, T.black); band(P, q * 9.55, 0.4, q * 9.55, 24.7, 0.22, 0.05, T.black); }
  band(P, -9.25, 22.8, 9.25, 22.8, 1.7, 0.055, T.callig); band(P, -7.3, 21.75, 7.3, 21.75, 0.22, 0.05, T.black); band(P, -9.6, 24.1, 9.6, 24.1, 0.22, 0.05, T.black);
  band(P, -PW, 25.5, PW, 25.5, 1.3, 0.05, T.frieze);
  band(P, -2.0, 3.6, 2.0, 3.6, 6.0, -(dP - 0.75), T.jali, 0.14); band(P, -2.0, 11.0, 2.0, 11.0, 4.0, -(dP - 0.8), T.jali, 0.14);
  merlons(P, PW * 2, PH, 1.0);
  one.merge(P, at(0, 0, 1.0));
  for (const q of [-1, 1]) { guldasta(one, q * PW, 0.9, 0, PH + 1.6, 0.55); guldasta(one, q * FACE, -0.1, 0, H + 2.6, 0.5); const mm = new Bag(); merlons(mm, FACE - PW, H, 0.9); one.merge(mm, at(q * (PW + (FACE - PW) / 2), 0, 0)); }
  const cl = (BODY - FACE) * Math.SQRT2, cor = new Bag();
  wing(cor, 0, cl / 2, dW, H, 2.5); { const mm = new Bag(); merlons(mm, cl, H, 0.9); cor.merge(mm, M4()); }
  const cd = (BODY + FACE) / Math.SQRT2;
  for (let k = 0; k < 4; k++) {
    const f = k * Math.PI / 2;
    bag.merge(one, at(Math.sin(f) * BODY, 0, Math.cos(f) * BODY, f));
    bag.merge(cor, at(Math.sin(f + Math.PI / 4) * cd, 0, Math.cos(f + Math.PI / 4) * cd, f + Math.PI / 4));
  }
  // the drum and the outer dome: a marble skin on a thick brick shell, hollow inside
  const yR = H, yD = DRUM - YP, dome = smooth(DOME_KEYS.map(([r, y]) => [r, y + yD]), 44);
  const drum = [[12.6, yR - 0.4], [12.6, yR + 1.2], [12.2, yR + 1.5], [12.2, yD - 1.9], [12.7, yD - 1.6], [12.7, yD - 0.3], [12.3, yD]];
  const outer = [...drum, ...dome.slice(1)], skinIn = outer.map(([r, y], i) => [Math.max(r - 0.95, 0), y - (i > drum.length + 26 ? 0.75 : 0)]);
  bag.add(shell(outer, skinIn, 96), T.dome, 1);
  const brickIn = outer.map(([r, y], i) => [Math.max(r - 3.4, 0), y - (i > drum.length + 22 ? 2.6 * (i - drum.length - 22) / 22 : 0)]);
  bag.add(shell(skinIn.map(([r, y]) => [Math.max(r - 0.02, 0), y - 0.02]), brickIn, 96), T.core, 0.85);
  { const g = shell([[12.26, yD - 6.4], [12.26, yD - 5.1]], [[12.1, yD - 6.4], [12.1, yD - 5.1]], 96); bag.add(g, T.callig, 1, (x, y, z, u) => [u * 58, (y - yD + 6.4) / 1.3]); }
  { const g = shell([[12.76, yD - 1.5], [12.76, yD - 0.4]], [[12.6, yD - 1.5], [12.6, yD - 0.4]], 96); bag.add(g, T.frieze, 1, (x, y, z, u) => [u * 72, (y - yD + 1.5) / 1.1]); }
  finial(bag, dome[dome.length - 1][1], 0.98);
  // the inner dome: the low ceiling people see from inside
  const ys = INNER_SPRING - YP, yt = INNER_TOP - YP, inP = [], ouP = [];
  for (let i = 0; i <= 24; i++) { const v = i / 24, y = ys + (yt - ys) * Math.sin(v * Math.PI / 2), r = INNER_R * Math.cos(v * Math.PI / 2) ** 0.9; inP.push([i === 24 ? 0 : r, y]); }
  for (let i = 0; i <= 24; i++) { const v = i / 24, y = ys + (yt + 1.9 - ys) * Math.sin(v * Math.PI / 2), r = (INNER_R + 1.9) * Math.cos(v * Math.PI / 2) ** 0.8; ouP.push([i === 24 ? 0 : Math.max(r, 0), y]); }
  bag.add(shell(ouP, inP, 72), T.vault, 0.9, (x, y, z, u) => [u * 4, 0.45 + 0.5 * (y - ys) / (yt - ys)]);
  // roof kiosks
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const c = new Bag(); chhatri(c, 4.3, 5.2, 1.15); bag.merge(c, at(x * 17.6, H, z * 17.6)); }
  // the chamber: a floor, the marble screen and the two tombstones (cenotaphs)
  { const g = shell([[4.6, 0], [4.6, 2.1]], [[4.45, 0], [4.45, 2.1]], 8); bag.add(g, T.jali, 1, (x, y, z, u) => [u * 14, y / 2.1]); }
  for (const [zz, k] of [[0, 1], [-2.1, 1.12]]) for (const [w, hh, d, y] of [[3.4, 0.55, 1.7, 0.27], [2.8, 0.5, 1.25, 0.8], [2.4, 0.7, 0.8, 1.35]]) bag.add(box(w * k, hh * k, d * k, 0, y * k, zz), T.frieze, 1, (x, y2) => [x, (y2 - (y - hh / 2) * k) / hh]);
  return bag;
}
function minaret() {
  const bag = new Bag();
  const r = (y) => 3.35 - 1.05 * (y / 34);
  bag.add(lathe([[0, -0.5], [4.4, -0.5], [4.4, 1.0], [3.9, 1.3], [0, 1.3]], 8), T.plain, 1);
  bag.add(lathe([[0, 0], ...Array.from({ length: 24 }, (_, i) => [r(i / 23 * 34), i / 23 * 34]), [0, 34]], 40), T.minaret, 1, (x, y, z, u) => [u * 18, y]);
  for (const y of [11.6, 22.8, 33.4]) {
    const R = r(y);
    bag.add(lathe([[0, y - 1.7], [R * 1.0, y - 1.7], [R * 1.1, y - 1.0], [R * 1.45, y - 0.2], [R * 1.5, y], [0, y]], 32), T.vault, 0.8, (x, yy, z, u) => [u * 9, 0.5 + 0.4 * (yy - y + 1.7) / 1.7]);
    bag.add(lathe([[R * 1.42, y], [R * 1.5, y], [R * 1.5, y + 1.05], [R * 1.42, y + 1.05], [R * 1.42, y]], 32), T.jali, 1, (x, yy, z, u) => [u * 16, (yy - y) / 1.05]);
  }
  const c = new Bag(); chhatri(c, 2.25, 3.0, 0.62); bag.merge(c, at(0, 33.4, 0));
  return bag;
}
function plinth() {
  const bag = new Bag(), H2 = HALF;
  for (let k = 0; k < 4; k++) { /* sides carry the arcade pattern through uv */ }
  const g = new THREE.BoxGeometry(H2 * 2, YP, H2 * 2); g.translate(0, YP / 2, 0);
  bag.add(g, T.arcade, 1, (x, y, z) => [Math.abs(Math.abs(x) - H2) < 0.01 ? z : x, y]);
  // type by facing: the top is a floor (done in the shader by the normal)
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const c = new THREE.CylinderGeometry(6.4, 6.4, YP + 0.02, 8); c.rotateY(Math.PI / 8); c.translate(x * MINX, YP / 2 + 0.01, z * MINX); bag.add(c, T.arcade, 1, (px, py, pz, u) => [u * 8 * 4.9, py]); }
  for (let k = 0; k < 4; k++) {     // a low pierced parapet round the edge
    const b = new Bag(), p = new THREE.BoxGeometry(2 * MINX - 12, 0.95, 0.22); p.translate(0, YP + 0.47, H2 - 0.12); b.add(p, T.jali, 1, (x, y) => [x / 1.6, (y - YP) / 0.95]);
    bag.merge(b, M4().makeRotationY(k * Math.PI / 2));
  }
  return bag;
}

// ---------------------------------------------------------------- drawn textures: script, arabesque, frieze
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = '#000'; x.fillRect(0, 0, w, h); draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
/** R = black stone inlay, G = red (carnelian), B = green (jade). */
function makeTextures() {
  const callig = canvasTex(2048, 256, (x, w, h) => {      // tall script-like strokes: decorative, it does not spell anything
    const r = mulberry(21); x.strokeStyle = '#f00'; x.fillStyle = '#f00'; x.lineCap = 'round'; x.lineJoin = 'round';
    x.lineWidth = 8; x.strokeRect(-10, 10, w + 20, h - 20);
    for (let px = 14; px < w - 30; px += 20 + r() * 26) {
      x.lineWidth = 9 + r() * 5; const k = r();
      if (k < 0.5) { const y0 = 40 + r() * 20, y1 = 190 + r() * 20; x.beginPath(); x.moveTo(px, y0); x.lineTo(px + 3, y1); x.stroke(); if (r() < 0.6) { x.beginPath(); x.moveTo(px + 3, y1); x.quadraticCurveTo(px + 26, y1 + 26, px + 52, y1 - 8); x.stroke(); } } else {
        const y = 90 + r() * 90, q = 40 + r() * 50; x.beginPath(); x.moveTo(px, y); x.bezierCurveTo(px + q * 0.3, y + 44, px + q * 0.9, y + 40, px + q, y - 16); x.stroke();
        if (r() < 0.6) { x.beginPath(); x.arc(px + q * 0.5, y - 28, 6, 0, 7); x.fill(); }
      }
    }
  });
  const vine = canvasTex(1024, 1024, (x, w, h) => {
    const r = mulberry(5); x.lineCap = 'round';
    const curl = (cx, cy, R, a0, dir, dep) => {
      x.strokeStyle = '#00f'; x.lineWidth = 5 + dep * 3; x.beginPath();
      for (let i = 0; i <= 40; i++) { const u = i / 40, a = a0 + dir * u * 5.2, q = R * (1 - u * 0.86); const px = cx + Math.cos(a) * q, py = cy + Math.sin(a) * q; i ? x.lineTo(px, py) : x.moveTo(px, py); } x.stroke();
      for (let k = 0; k < 7; k++) { const u = k / 7, a = a0 + dir * u * 5.2, q = R * (1 - u * 0.86) + 14; x.fillStyle = k % 3 ? '#00f' : '#0f0'; x.beginPath(); x.ellipse(cx + Math.cos(a) * q, cy + Math.sin(a) * q, 15, 7, a + 0.8, 0, 7); x.fill(); }
      for (let p = 0; p < 6; p++) { const a = p / 6 * 6.283; x.fillStyle = '#0f0'; x.beginPath(); x.ellipse(cx + Math.cos(a) * 17, cy + Math.sin(a) * 17, 13, 8, a, 0, 7); x.fill(); } x.fillStyle = '#f00'; x.beginPath(); x.arc(cx, cy, 8, 0, 7); x.fill();
    };
    for (const [cx, cy, R, a, d] of [[830, 200, 150, 2, 1], [560, 160, 110, 3, -1], [880, 520, 120, 1, -1], [350, 110, 80, 3, 1], [690, 390, 90, 2, 1], [930, 760, 80, 1, 1], [180, 80, 60, 3, -1], [900, 930, 60, 1, -1], [470, 330, 60, 2, -1], [780, 620, 60, 2, 1], [985, 90, 60, 1, 1], [690, 90, 60, 2, 1], [450, 60, 45, 1, -1], [980, 380, 70, 4, 1], [610, 290, 50, 0, 1], [260, 60, 40, 1, 1], [990, 660, 60, 4, 1], [860, 640, 45, 1, -1], [990, 830, 50, 4, -1], [80, 50, 40, 2, 1], [380, 210, 45, 2, 1], [560, 420, 40, 3, 1], [760, 730, 40, 3, 1], [860, 850, 40, 3, 1]]) curl(cx, cy, R, a, d, 1);
  });
  const frieze = canvasTex(1024, 256, (x, w, h) => {
    for (let i = 0; i < 4; i++) {
      const cx = 128 + i * 256; x.strokeStyle = '#00f'; x.lineWidth = 9; x.beginPath(); x.moveTo(cx - 128, 128); x.bezierCurveTo(cx - 80, 20, cx - 50, 236, cx, 128); x.bezierCurveTo(cx + 50, 20, cx + 80, 236, cx + 128, 128); x.stroke();
      for (let p = 0; p < 8; p++) { const a = p / 8 * 6.283; x.fillStyle = i % 2 ? '#0f0' : '#f00'; x.beginPath(); x.ellipse(cx + Math.cos(a) * 32, 128 + Math.sin(a) * 32, 26, 13, a, 0, 7); x.fill(); }
      x.fillStyle = '#00f'; x.beginPath(); x.arc(cx, 128, 13, 0, 7); x.fill();
    }
    x.fillStyle = '#f00'; x.fillRect(0, 8, w, 14); x.fillRect(0, h - 22, w, 14);
  });
  return { callig, vine, frieze };
}

// ---------------------------------------------------------------- the shader
export const TU = {
  uBuild: { value: 1e4 }, uSkin: { value: 1 }, uCut: { value: 1e6 }, uCapL: { value: 1 }, uT: { value: 0 }, uWarm: { value: 0 }, uWet: { value: -1e4 },
};
const STAGE = `
  float bh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  // the raw top of the brickwork: a stepped, uneven line
  float topLine(vec3 q){ vec2 c = floor(q.xz / 2.4); return uBuild + (bh(c) - 0.5) * 2.2 + (bh(floor(q.xz / 0.7) + 9.) - 0.5) * 0.7; }`;
let TEX = null;
export function tajMaterial({ y0 = 0, red = false, white = false, cut = null } = {}) {
  TEX = TEX || makeTextures();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1 });
  const U = Object.assign({ tCal: { value: TEX.callig }, tVine: { value: TEX.vine }, tFri: { value: TEX.frieze }, uY0: { value: y0 } }, TU);
  if (red || white) { U.uBuild = { value: 1e4 }; U.uSkin = { value: 1 }; U.uCut = cut || { value: 1e6 }; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aT; varying vec2 vT, vQ; varying vec3 vL, vLN, vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vT = aT; vQ = uv; vL = position; vLN = normal; vWP = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}
      uniform float uBuild, uSkin, uCut, uCapL, uT, uY0, uWarm, uWet; uniform sampler2D tCal, tVine, tFri;
      varying vec2 vT, vQ; varying vec3 vL, vLN, vWP; float gRough = 0.42, gMetal = 0., gBrick = 0.; vec3 gBump = vec3(0.);
      ${STAGE}
      vec3 brickCol(vec2 p, float s, out float mortar){      // courses s high, staggered
        vec2 q = p / vec2(s * 2.6, s); q.x += 0.5 * mod(floor(q.y), 2.); vec2 c = floor(q), f = fract(q);
        vec2 w = fwidth(q) * 0.8; vec2 e = smoothstep(vec2(0.), vec2(0.05, 0.13) + w, f) * smoothstep(vec2(0.), vec2(0.05, 0.13) + w, 1. - f);
        mortar = 1. - e.x * e.y; float fade = clamp(1.3 - max(w.x, w.y) * 1.6, 0., 1.); mortar *= fade;
        float h = bh(c);
        vec3 b = mix(vec3(0.40, 0.125, 0.065), vec3(0.62, 0.25, 0.13), h); b = mix(b, vec3(0.30, 0.11, 0.075), step(0.86, bh(c + 7.)) * 0.8);
        b *= 0.82 + 0.3 * vnoise(p * 6.);
        return mix(b, vec3(0.62, 0.54, 0.44), mortar * 0.85); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 q = vL + vec3(0., uY0, 0.); float ty = vT.x;
        if (vWP.z > uCut) discard;
        if (q.y > topLine(q)) discard;
        vec3 an = abs(vLN); vec2 fp = an.y > 0.75 ? q.xz : an.x > an.z ? vec2(q.z, q.y) : vec2(q.x, q.y);
        if (abs(ty - 11.) < 0.5 || abs(ty - 9.) < 0.5 || abs(ty - 12.6) < 0.2) fp = vec2(atan(vL.z, vL.x) * max(length(vL.xz), 0.01), q.y);
        // --- marble: big slabs, faint grey veins, a warm drift from block to block
        vec2 cs = abs(ty - 11.) < 0.5 ? vec2(1.9, 0.85) : vec2(2.2, 0.95); vec2 g = fp / cs; g.x += 0.5 * mod(floor(g.y), 2.); vec2 ci = floor(g), cf = fract(g); vec2 fw = fwidth(g);
        float jw = max(max(fw.x * 1.2, fw.y * 1.2), 0.0);
        float joint = 1. - smoothstep(0.012, 0.012 + fw.x * 1.5, min(cf.x, 1. - cf.x)) * smoothstep(0.022, 0.022 + fw.y * 1.5, min(cf.y, 1. - cf.y)); joint *= clamp(1.2 - jw * 2.4, 0., 1.);
        float hb = bh(ci); float vn = fbm(fp * vec2(0.55, 0.9) + hb * 40.); float vein = smoothstep(0.06, 0., abs(vn - 0.5)) * smoothstep(0.35, 0.9, hb);
        vec3 mar = mix(vec3(0.815, 0.785, 0.725), vec3(0.875, 0.85, 0.80), hb) * (0.93 + 0.12 * vn);
        mar = mix(mar, vec3(0.52, 0.52, 0.52), vein * 0.28); mar *= 1. - joint * (abs(ty - 11.) < 0.5 ? 0.10 : 0.17);
        mar *= 1. - 0.10 * smoothstep(0.55, 0.85, fbm(fp * vec2(0.9, 0.12) + 3.));                        // rain streaks
        ${red ? 'mar = mix(vec3(0.33, 0.105, 0.06), vec3(0.45, 0.165, 0.095), hb) * (0.85 + 0.3 * vn) * (1. - joint * 0.3);' : ''}
        gRough = ${red ? '0.85' : '0.38 + 0.12 * vn'};
        vec3 blk = ${red ? 'vec3(0.75, 0.72, 0.66)' : 'vec3(0.045, 0.043, 0.045)'}, carn = vec3(0.50, 0.10, 0.045), jade = vec3(0.07, 0.17, 0.10);
        vec3 c = mar;
        if (ty > 0.5 && ty < 1.5) { vec3 k = texture2D(tCal, vec2(vQ.x * 0.125, vQ.y)).rgb; c = mix(mar * 1.03, blk, k.r); }
        else if (ty > 1.5 && ty < 2.5) { vec3 k = texture2D(tVine, vec2(clamp(vQ.x, 0.01, 0.99), clamp(vQ.y, 0.01, 0.99))).rgb; c = mix(mix(mix(mar, jade, k.b), carn, k.g), blk, k.r); }
        else if (ty > 2.5 && ty < 3.5) { float ch = fract(vQ.y + abs(fract(vQ.x) - 0.5)); float w = fwidth(vQ.y) * 1.5; float s = smoothstep(0.5 - w, 0.5 + w, abs(ch - 0.5) * 2.); c = mix(mar, mix(blk, vec3(0.42, 0.24, 0.09), step(0.5, fract(vQ.y * 0.5))), s * 0.72 * clamp(1.4 - w * 1.5, 0.35, 1.)); }
        else if (ty > 3.5 && ty < 4.5) c = mix(mar, blk, 0.88);
        else if (ty > 4.5 && ty < 5.5) {                      // pierced marble screen: a hexagonal lattice over the dark
          vec2 h = vQ * vec2(20., 20.); h.x += 0.5 * mod(floor(h.y), 2.); vec2 f = fract(h) - 0.5; float d = max(abs(f.x), abs(f.y) * 0.6 + abs(f.x) * 0.5);
          float w = fwidth(h.x) + 0.02; float hol = smoothstep(0.36 + w, 0.36 - w, d); hol = mix(hol, 0.55, smoothstep(0.5, 1.4, w)); c = mix(mar * 0.96, mar * 0.13, hol); }
        else if (ty > 5.5 && ty < 6.5) { vec3 k = texture2D(tFri, vec2(vQ.x * 0.25, clamp(vQ.y, 0.01, 0.99))).rgb; c = mix(mix(mix(mar, jade, k.b * 0.9), carn, k.g * 0.9), blk, k.r * 0.9); }
        else if (ty > 6.5 && ty < 7.5) { c = vec3(0.86, 0.58, 0.22); gRough = 0.28; gMetal = 1.; }
        else if (ty > 7.5 && ty < 8.5) {                      // net vault: crossing ribs toward the tip
          vec2 v = vec2(vQ.x * 7., (vQ.y - 0.4) * 12.); float a1 = abs(fract(v.x + v.y * 0.5) - 0.5), a2 = abs(fract(v.x - v.y * 0.5) - 0.5); float w = fwidth(v.x) + fwidth(v.y) * 0.5;
          float rib = (1. - smoothstep(0.04, 0.04 + w, min(a1, a2))) * smoothstep(0.42, 0.5, vQ.y) * clamp(1.4 - w * 2.5, 0., 1.);
          float cell = min(a1, a2) * 2.; c = mar * (0.9 + 0.16 * cell * smoothstep(0.4, 0.5, vQ.y)); c = mix(c, mar * 1.12, rib * 0.5); c *= 1. - 0.25 * rib * (1. - cell); }
        else if (ty > 8.5 && ty < 9.5) { vec2 gg = vQ / vec2(1., 1.); gg.x += 0.5 * mod(floor(gg.y), 2.); vec2 ff = fract(gg), w = fwidth(gg); float j = 1. - smoothstep(0.012, 0.012 + w.x * 1.4, min(ff.x, 1. - ff.x)) * smoothstep(0.022, 0.022 + w.y * 1.4, min(ff.y, 1. - ff.y)); c = mix(mar, blk, j * 0.42 * clamp(1.5 - w.y * 2.4, 0.12, 1.)); }
        else if (ty > 9.5 && ty < 10.5) {
          if (an.y > 0.75) { vec2 t2 = q.xz / 1.9; vec2 a = abs(fract(t2) - 0.5); float st = max(a.x, a.y) , di = a.x + a.y; vec2 w = fwidth(t2); float ln = smoothstep(0.025 + w.x, 0.025, abs(di - 0.42)); c = mix(mar * 0.97, ${red ? 'mar * 0.7' : 'vec3(0.34, 0.17, 0.12)'}, ln * 0.55 * clamp(1.3 - w.x * 3., 0.15, 1.)); }
          else {                                                 // the plinth's blind arcade, drawn with its own light and shade
            float P = 4.9; float x = mod(vQ.x + P * 0.5, P) - P * 0.5, y = vQ.y; float w = fwidth(vQ.x) + fwidth(vQ.y);
            float v = clamp((y - 3.0) / 1.9, 0., 1.); float hw = 1.55 * pow(1. - pow(v, 2.15), 0.62); float in1 = smoothstep(w, -w, abs(x) - hw) * step(0.5, y) * step(y, 4.95);
            float rec = smoothstep(w, -w, max(abs(x) - 2.05, abs(y - 3.0) - 2.62)); float ed = smoothstep(0.16 + w, 0.1, abs(max(abs(x) - 2.05, abs(y - 3.0) - 2.62)));
            c = mar * (1. - 0.06 * rec) * (1. - 0.30 * in1 * (0.55 + 0.45 * smoothstep(0.7, 0., hw - abs(x)))); c = mix(c, mix(mar, blk, 0.55), ed * 0.6);
            vec3 k = texture2D(tFri, vec2(vQ.x * 0.2, clamp((y - 5.75) / 0.8, 0.01, 0.99))).rgb; float fb = step(5.75, y) * step(y, 6.55); c = mix(c, mix(mix(c, jade, k.b), carn, k.g), fb * 0.8); } }
        // --- the brick under it: panels arrive from the bottom up
        float pan = bh(floor(fp / vec2(3.0, 1.9)) + 3.7); float arrive = uSkin * 1.3 - (q.y / 74. * 0.85 + pan * 0.22); float isM = ${red ? '1.' : 'step(0., arrive)'};
        if (ty > 12.5) isM *= step(0.9, uSkin);                                             // the core shows brick until all is done
        float mo; vec3 br = brickCol(fp, 0.34, mo); br *= 0.9 + 0.25 * vnoise(fp * 0.35);
        if (ty > 6.5 && ty < 7.5 && isM < 0.5) discard;
        vec2 pf = fract(fp / vec2(3.0, 1.9)); float pe = min(min(pf.x, 1. - pf.x) * 3.0, min(pf.y, 1. - pf.y) * 1.9);
        gBrick = 1. - isM; c = mix(br, c * mix(1., 0.82 + 0.18 * smoothstep(0., 0.12, pe), step(uSkin, 0.985)), isM); gRough = mix(0.92, gRough, isM); gMetal *= isM;
        c *= mix(1., vT.y, 0.85);
        // mud and wet up to the flood line (the sinking tomb)
        float wl = uWet + (fbm(vWP.xz * 0.4 + vWP.y) - 0.5) * 3.; float wet = smoothstep(wl + 1.2, wl - 1.2, vWP.y); c = mix(c, vec3(0.20, 0.135, 0.075) * (0.8 + 0.4 * vn), wet * 0.82); gRough = mix(gRough, 0.3, wet);
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = gRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gMetal;')
      .replace('#include <opaque_fragment>', `
        if (!gl_FrontFacing) {                                 // the inside of a solid, seen through a cut
          vec3 rd = normalize(vWP - cameraPosition); vec3 ph; vec2 pp;
          float s = (uBuild - uY0 + (vWP.y - vL.y) - cameraPosition.y) / (abs(rd.y) < 1e-3 ? -1e-3 : rd.y); ph = cameraPosition + rd * s; pp = ph.xz;
          float m2; vec3 cap = brickCol(pp, 0.8, m2) * (0.85 + 0.3 * vnoise(pp * 0.5));
          if (uBuild < 900.) outgoingLight = cap * uCapL * 0.75;
        } else outgoingLight *= 1. + uWarm * vec3(0.10, 0.03, -0.04);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'taj' + (red ? 'r' : '');
  // the shadow has to follow the cut and the height of the walls
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  d.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL, vWP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vL = position; vWP = (modelMatrix * vec4(position, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uBuild, uCut, uY0; varying vec3 vL, vWP; ${STAGE}`)
      .replace('#include <logdepthbuf_fragment>', '#include <logdepthbuf_fragment>\n if (vWP.z > uCut) discard; if (vL.y + uY0 > topLine(vL + vec3(0., uY0, 0.))) discard;');
  };
  d.customProgramCacheKey = () => 'tajd';
  m.userData.depth = d;
  return m;
}
function meshOf(bag, mat) { const m = new THREE.Mesh(bag.geo(), mat); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = mat.userData.depth; m.frustumCulled = false; return m; }

/** The whole building. set({ lean (rad, outward), fall: [k, angle] }) poses the towers. */
export function buildTaj() {
  const group = new THREE.Group(); group.name = 'taj';
  const mP = tajMaterial({ y0: 0 }), mT = tajMaterial({ y0: YP });
  const pl = meshOf(plinth(), mP), body = meshOf(tomb(), mT); body.position.y = YP;
  group.add(pl, body);
  const mb = minaret(), mins = [];
  for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) { const m = meshOf(mb, mT); m.position.set(x * MINX, YP, z * MINX); m.userData.dir = new THREE.Vector3(z, 0, -x).normalize(); group.add(m); mins.push(m); }
  function set({ lean = 0, fall = null } = {}) {
    mins.forEach((m, i) => { let a = lean; if (fall && fall[0] === i) a += fall[1]; m.quaternion.setFromAxisAngle(m.userData.dir, a); });
  }
  set({});
  return { group, plinth: pl, body, mins, set, mats: [mP, mT] };
}
/** The section face at z = uCut: a plane drawn only where the view ray has entered a solid it has not left again
 *  (a stencil count of back and front faces), so walls, shells and vaults show solid brick with their marble skin. */
export function buildCap(taj) {
  const G = new THREE.Group(); G.name = 'cap';
  const mk = (side, op, y0) => {
    const m = new THREE.ShaderMaterial({ side, depthWrite: false, depthTest: false, colorWrite: false, uniforms: { uCut: TU.uCut },
      vertexShader: 'varying float vZ; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vZ = w.z; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'varying float vZ; uniform float uCut; void main(){ if (vZ > uCut) discard; gl_FragColor = vec4(1.); }' });
    m.stencilWrite = true; m.stencilFunc = THREE.AlwaysStencilFunc; m.stencilFail = m.stencilZFail = m.stencilZPass = op; return m;
  };
  const inc = mk(THREE.BackSide, THREE.IncrementWrapStencilOp), dec = mk(THREE.FrontSide, THREE.DecrementWrapStencilOp);
  for (const src of [taj.plinth, taj.body]) for (const mt of [inc, dec]) { const m = new THREE.Mesh(src.geometry, mt); m.position.copy(src.position); m.renderOrder = -4; m.frustumCulled = false; G.add(m); }
  // the outer radius of drum and dome by height, for the marble skin on the cut edge
  const N = 256, a = new Float32Array(N), prof = smooth(DOME_KEYS.map(([r, y]) => [r, y + DRUM]), 200);
  for (let i = 0; i < N; i++) { const y = 26 + (i / (N - 1)) * 38; let r = y < 29.4 ? 12.6 : y < 37.6 ? 12.2 : 12.7; if (y >= DRUM) { r = 0; for (let k = 1; k < prof.length; k++) if (y <= prof[k][1]) { r = prof[k][0]; break; } } a[i] = r; }
  const tex = new THREE.DataTexture(a, N, 1, THREE.RedFormat, THREE.FloatType); tex.needsUpdate = true;
  const m = new THREE.ShaderMaterial({ uniforms: { uCut: TU.uCut, uL: TU.uCapL, tR: { value: tex } }, side: THREE.DoubleSide,
    vertexShader: 'uniform float uCut; varying vec3 vP; void main(){ vP = vec3(position.xy, uCut); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
    fragmentShader: `${NOISE}
      float bh(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      uniform float uL; uniform sampler2D tR; varying vec3 vP;
      void main(){
        vec2 p = vP.xy; float s = 0.62; vec2 q = p / vec2(s * 2.6, s); q.x += 0.5 * mod(floor(q.y), 2.); vec2 c = floor(q), f = fract(q), w = fwidth(q);
        vec2 e = smoothstep(vec2(0.), vec2(0.05, 0.13) + w, f) * smoothstep(vec2(0.), vec2(0.05, 0.13) + w, 1. - f);
        vec3 b = mix(vec3(0.36, 0.115, 0.06), vec3(0.56, 0.23, 0.12), bh(c)) * (0.8 + 0.35 * vnoise(p * 1.7)); b = mix(b, vec3(0.60, 0.52, 0.42), (1. - e.x * e.y) * 0.8);
        if (p.y < ${YP.toFixed(2)}) { float st = vnoise(p * 1.5) * 0.6 + vnoise(p * 3.7) * 0.4; b = mix(vec3(0.24, 0.16, 0.10), vec3(0.45, 0.34, 0.24), smoothstep(0.35, 0.62, st)) * (0.8 + 0.4 * vnoise(p * 6.)); }
        float r = p.y > 27.75 ? texelFetch(tR, ivec2(clamp((p.y - 26.) / 38. * 255., 0., 255.), 0), 0).r : 28.65;
        if (p.y > 6.7 && (abs(p.x) > r - (p.y > 27.75 ? 0.95 : 0.55) && abs(p.x) < r + 0.4 || p.y > 61.)) b = vec3(0.80, 0.77, 0.71) * (0.94 + 0.08 * vnoise(p));
        if (p.y < 6.7 && abs(p.x) > 47.1) b = vec3(0.80, 0.77, 0.71);
        gl_FragColor = vec4(b * uL, 1.);
      }` });
  m.stencilWrite = true; m.stencilFunc = THREE.NotEqualStencilFunc; m.stencilRef = 0; m.stencilFail = m.stencilZFail = m.stencilZPass = THREE.ZeroStencilOp;
  const g = new THREE.PlaneGeometry(130, 90); g.translate(0, 40, 0);
  const pl = new THREE.Mesh(g, m); pl.renderOrder = -3; pl.frustumCulled = false; G.add(pl);
  return G;
}
/** The red sandstone guest house (jawab) beside the tomb: a long hall, a great arch, three white domes. */
export function buildJawab() {
  const red = new Bag(), white = new Bag(), H = 14, L = 28, D = 11;
  const g = box(L * 2, H, D * 2 - 4, 0, H / 2, -2); red.add(g, T.plain, 1);
  const f = new Bag();
  for (const q of [-1, 1]) { const a = { cx: q * 18.5, y0: 0.4, w: 4.2, ys: 6, rise: 4 }; f.add(slab(q > 0 ? 9 : -L, q > 0 ? L : -9, 0, H, 4, [a]), T.plain, 1); lining(f, a, 3.8, 0.4); spandrel(f, a, a.cx - 5, a.cx + 5, 11.2, 0.03); }
  const a = { cx: 0, y0: 0.3, w: 5.4, ys: 9.5, rise: 6 }; f.add(slab(-9, 9, 0, 20, 5, [a]), T.plain, 1); lining(f, a, 4.8, 0.35); spandrel(f, a, -6.4, 6.4, 16.6, 0.03); band(f, -7.4, 0.4, -7.4, 18.2, 0.5, 0.04, T.black); band(f, 7.4, 0.4, 7.4, 18.2, 0.5, 0.04, T.black); band(f, -7.6, 18.2, 7.6, 18.2, 0.5, 0.04, T.black);
  merlons(f, 18, 20); red.merge(f, at(0, 0, D));
  for (const [x, k] of [[0, 0.62], [-17, 0.5], [17, 0.5]]) {
    const yb = H + (x ? 1.5 : 3), dd = smooth(DOME_KEYS.map(([r, y]) => [r * k, y * k + yb]), 28);
    red.add(lathe([[0, H - 0.5], [12.4 * k, H - 0.5], [12.4 * k, yb], [0, yb]], 40), T.plain, 1);
    white.add(lathe([[0, yb], ...dd, [0, dd[dd.length - 1][1]]], 48), T.dome, 1); finial(white, dd[dd.length - 1][1], k * 0.95);
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const c = new Bag(); chhatri(c, 2, 3, 0.7); const tw = new THREE.CylinderGeometry(2.4, 2.4, H + 2, 8); tw.translate(x * L, (H + 2) / 2, z * D - 1); red.add(tw, T.plain, 1); white.merge(c, at(x * L, H + 2, z * D - 1)); }
  const G = new THREE.Group(); G.name = 'jawab';
  const mr = tajMaterial({ red: true }), mw = tajMaterial({ white: true }); G.add(meshOf(red, mr), meshOf(white, mw));
  return G;
}

/** One bay of the red sandstone river wall: 7.5 m long, a blind arch, a white inlay line. Front faces +z; top at y = 0. */
export function buildWallBay(cut) {
  const b = new Bag(), a = { cx: 0, y0: -8.6, w: 2.3, ys: -4.6, rise: 2.2 };
  b.add(slab(-3.75, 3.75, -13, 0.9, 1.4, [a]), T.plain, 1); lining(b, a, 1.1, 0.5);
  b.add(box(7.5, 13, 1.2, 0, -6.5, -2.0), T.plain, 0.8);
  band(b, -3.75, -1.0, 3.75, -1.0, 0.35, 0.04, T.black); band(b, -3.75, 0.65, 3.75, 0.65, 0.5, 0.05, T.frieze);
  spandrel(b, a, -2.75, 2.75, -1.75, 0.02);
  const m = tajMaterial({ red: true, cut }); return { geo: b.geo(), mat: m };
}

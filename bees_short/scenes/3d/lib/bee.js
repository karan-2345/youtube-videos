// scenes/3d/lib/bee.js -- honey bees (Apis mellifera workers), instanced.  Units: centimetres; a worker is ~1.3 cm.
//
// Bee-local frame: x forward (head at +x), y up (back), z to the bee's right. Every bee is built from shared parts:
// head, compound eyes, a fuzzy thorax, a striped abdomen (lathe), leg and antenna segments (tapered cylinders), four
// veined wings and pollen loads. Legs are placed with two-bone IK on a tripod gait, so walking bees step properly;
// flying bees spread their wings and beat them (the capture's motion blur turns that into a haze).
import * as THREE from 'three';
import { patch } from './common.js';
import { MODE } from './comb.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function abdomenGeometry() {
  const prof = [[0, 0.0], [0.02, 0.07], [0.06, 0.13], [0.12, 0.17], [0.22, 0.2], [0.34, 0.205], [0.46, 0.19], [0.56, 0.16],
    [0.64, 0.12], [0.7, 0.075], [0.74, 0.03], [0.755, 0.0]];
  const pts = prof.map(([x, r]) => new THREE.Vector2(Math.max(r, 0.0005), x));
  const g = new THREE.LatheGeometry(pts, 20);
  // lathe is around y: turn it so the axis is -x (from the waist back to the sting), flatten a little
  g.rotateZ(Math.PI / 2);
  g.scale(1, 0.88, 1);
  return g;
}

function wingTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, 256, 96);
  // membrane
  g.fillStyle = '#6a6a6a';
  g.beginPath(); g.moveTo(4, 48); g.bezierCurveTo(60, 8, 200, 6, 250, 40); g.bezierCurveTo(254, 60, 200, 90, 120, 88); g.bezierCurveTo(60, 86, 20, 70, 4, 48); g.fill();
  // veins
  g.strokeStyle = '#fff'; g.lineWidth = 3;
  const vein = (pts) => { g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); };
  vein([[4, 46], [90, 26], [170, 22]]); g.lineWidth = 2;
  vein([[4, 50], [80, 48], [150, 44], [200, 40]]); vein([[10, 54], [90, 66], [160, 70]]);
  vein([[90, 26], [100, 47], [92, 66]]); vein([[150, 24], [150, 44], [160, 70]]); vein([[120, 25], [128, 46]]);
  vein([[170, 22], [200, 40], [170, 62]]);
  g.strokeStyle = '#ddd'; g.lineWidth = 3; g.beginPath(); g.moveTo(4, 48); g.bezierCurveTo(60, 8, 200, 6, 250, 40); g.bezierCurveTo(254, 60, 200, 90, 120, 88); g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4;
  return t;
}

function wingGeometry() {
  // a unit wing in the x-z plane, hinge at the origin, the tip at x = -1 (wing points back), width along +z (outward)
  const g = new THREE.PlaneGeometry(1, 0.38, 8, 3);
  g.rotateX(-Math.PI / 2);
  g.translate(-0.5, 0, 0.12);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 1 - uv.getX(i), uv.getY(i));
  return g;
}

const THERM = (heat) => `#include <dithering_fragment>
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(${heat.toFixed(2)}), uTherm);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.012, 0.03, 0.06), uBlue);`;

function beeMaterials() {
  const U = { ...MODE };
  const fHead = 'uniform float uTherm, uBlue; varying vec3 vLoc;';
  const vHead = 'varying vec3 vLoc;';
  const vert = { '#include <begin_vertex>': '#include <begin_vertex>\n vLoc = position;' };
  const chitin = patch(new THREE.MeshPhysicalMaterial({ color: '#1A1009', roughness: 0.45, sheen: 0.35, sheenColor: new THREE.Color('#8A6A3E'), sheenRoughness: 0.6 }),
    { uniforms: U, vHead, fHead, vert, frag: { '#include <dithering_fragment>': THERM(0.74) } });
  const thorax = patch(new THREE.MeshPhysicalMaterial({ color: '#3E2810', roughness: 0.9, sheen: 0.55, sheenColor: new THREE.Color('#D9A55A'), sheenRoughness: 0.5 }),
    { uniforms: U, vHead, fHead, vert, frag: {
      '#include <color_fragment>': `#include <color_fragment>
        diffuseColor.rgb *= 0.75 + 0.5 * vnoise3(vLoc * 90.0);`,
      '#include <dithering_fragment>': THERM(0.86) } });
  const abd = patch(new THREE.MeshPhysicalMaterial({ color: '#FFFFFF', roughness: 0.45, sheen: 0.3, sheenColor: new THREE.Color('#C9A06A'), sheenRoughness: 0.5, clearcoat: 0.4, clearcoatRoughness: 0.35 }),
    { uniforms: U, vHead, fHead, vert, frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { float u = clamp(-vLoc.x / 0.755, 0.0, 1.0);          // 0 at the waist, 1 at the sting
          float sgm = u * 6.2 - 0.25; float f = fract(sgm); float idx = floor(sgm);
          vec3 amber = vec3(0.62, 0.33, 0.07), dark = vec3(0.05, 0.03, 0.015), hairb = vec3(0.7, 0.55, 0.32);
          vec3 c = mix(amber, dark, smoothstep(0.38, 0.46, f));
          c = mix(c, hairb, (1.0 - smoothstep(0.0, 0.08, f)) * step(0.5, idx) * 0.8);
          c = mix(c, dark, smoothstep(0.62, 0.8, u));
          c = mix(vec3(0.55, 0.36, 0.14), c, smoothstep(0.03, 0.09, u));
          diffuseColor.rgb = c * (0.85 + 0.3 * vnoise3(vLoc * 70.0)); }`,
      '#include <dithering_fragment>': THERM(0.71) } });
  const eye = patch(new THREE.MeshStandardMaterial({ color: '#0E0A08', roughness: 0.18, metalness: 0.1 }),
    { uniforms: U, vHead, fHead, vert, frag: {
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        { vec2 p = vec2(atan(vLoc.z, vLoc.x) * 9.0, vLoc.y * 18.0);
          vec2 r = vec2(1.0, 1.732), h = r * 0.5; vec2 a = mod(p, r) - h, b = mod(p - h, r) - h;
          vec2 gv = dot(a, a) < dot(b, b) ? a : b; roughnessFactor = 0.12 + 0.5 * smoothstep(0.3, 0.5, length(gv)); }`,
      '#include <dithering_fragment>': THERM(0.69) } });
  const leg = patch(new THREE.MeshStandardMaterial({ color: '#1C120A', roughness: 0.55 }),
    { uniforms: U, vHead, fHead, vert, frag: { '#include <dithering_fragment>': THERM(0.60) } });
  const wingTex = wingTexture();
  const wing = new THREE.MeshPhysicalMaterial({ color: '#B8C2CA', roughness: 0.12, metalness: 0, transparent: true, opacity: 0.3, alphaMap: wingTex,
    side: THREE.DoubleSide, depthWrite: false, iridescence: 0.9, iridescenceIOR: 1.5, iridescenceThicknessRange: [200, 700] });
  patch(wing, { uniforms: U, vHead, fHead, vert, frag: { '#include <dithering_fragment>': `#include <dithering_fragment>
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.5), uTherm); gl_FragColor.a *= 1.0 - 0.7 * uTherm;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.012, 0.03, 0.06), uBlue);` } });
  const pollen = patch(new THREE.MeshStandardMaterial({ color: '#F2A12A', roughness: 0.9 }),
    { uniforms: U, vHead, fHead, vert, frag: {
      '#include <color_fragment>': '#include <color_fragment>\n diffuseColor.rgb *= 0.8 + 0.4 * vnoise3(vLoc * 40.0);',
      '#include <dithering_fragment>': THERM(0.65) } });
  const fuzz = (thr, col) => patch(new THREE.MeshStandardMaterial({ color: col, roughness: 1.0 }),
    { uniforms: U, vHead, fHead, vert, frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float fz = vnoise3(vLoc * 150.0) * 0.6 + vnoise3(vLoc * 310.0) * 0.4;
        if (fz < ${thr.toFixed(2)}) discard;
        diffuseColor.rgb *= 0.7 + 0.6 * fz;`,
      '#include <dithering_fragment>': THERM(0.82) } });
  return { chitin, thorax, abd, eye, leg, wing, pollen, fuzzA: fuzz(0.5, '#B07E3E'), fuzzB: fuzz(0.62, '#D8AE6A') };
}

// ---------------------------------------------------------------- anatomy (bee-local, cm)
const LEGS = [   // coxa, femur, tibia, tarsus lengths, foot rest (x, z)
  { c: V(0.29, -0.1, 0.05), l: [0.2, 0.21, 0.17], foot: [0.5, 0.27] },
  { c: V(0.2, -0.12, 0.07), l: [0.24, 0.25, 0.2], foot: [0.16, 0.38] },
  { c: V(0.11, -0.11, 0.07), l: [0.3, 0.32, 0.25], foot: [-0.26, 0.33] },
];
const GROUND = -0.29;
const HANG = [[0.7, 0.06, 0.1], [0.12, -0.24, 0.34], [-0.22, -0.3, 0.28]];

/**
 * buildBees(n) -> { group, set(k, state), commit() }.
 * state: { pos, fwd, up (world vectors), hang (0..1: front legs up, the rest dangling), gait (radians, advances with distance walked), stride (0..1), fly (0..1),
 *   flap (radians), ant (antenna wiggle phase), head (pitch), pump, scale, pollen, hide }
 */
export function buildBees(n, { shadows = false } = {}) {
  const M = beeMaterials();
  const group = new THREE.Group();
  const sph = new THREE.SphereGeometry(1, 18, 12);
  const segG = new THREE.CylinderGeometry(0.7, 1, 1, 7, 1); segG.rotateZ(-Math.PI / 2); segG.translate(0.5, 0, 0);
  const mk = (g, m, count) => { const im = new THREE.InstancedMesh(g, m, count); im.frustumCulled = false; im.castShadow = shadows; group.add(im); return im; };
  const parts = {
    head: mk(sph, M.chitin, n), eye: mk(sph, M.eye, 2 * n), thorax: mk(sph, M.thorax, n), abd: mk(abdomenGeometry(), M.abd, n),
    seg: mk(segG, M.leg, 24 * n), wing: mk(wingGeometry(), M.wing, 4 * n), pollen: mk(sph, M.pollen, 2 * n),
    fuzzA: mk(sph, M.fuzzA, n), fuzzB: mk(sph, M.fuzzB, n),
  };
  parts.wing.renderOrder = 5;
  const B = new THREE.Matrix4(), L = new THREE.Matrix4(), T = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const X = V(1, 0, 0), tmp = V(0, 0, 0), sc = V(1, 1, 1);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0);
  function put(im, k, pos, quat, scale) { L.compose(pos, quat, scale); T.multiplyMatrices(B, L); im.setMatrixAt(k, T); }
  function seg(k, a, b, r) {
    tmp.subVectors(b, a); const len = tmp.length(); tmp.divideScalar(len || 1);
    q.setFromUnitVectors(X, tmp); put(parts.seg, k, a, q, sc.set(len, r, r));
  }
  function ik(c, t, l1, l2, pole) {
    const d = t.clone().sub(c); let dl = d.length();
    dl = Math.min(Math.max(dl, Math.abs(l1 - l2) + 1e-3), l1 + l2 - 1e-3);
    const dir = d.normalize();
    const a = (l1 * l1 - l2 * l2 + dl * dl) / (2 * dl), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const pp = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    return [c.clone().add(dir.clone().multiplyScalar(a)).add(pp.multiplyScalar(h)), c.clone().add(dir.multiplyScalar(dl))];
  }
  const basis = new THREE.Matrix4();
  function set(k, s) {
    if (s.hide) {
      for (const [im, m] of [[parts.head, 1], [parts.eye, 2], [parts.thorax, 1], [parts.abd, 1], [parts.seg, 24], [parts.wing, 4], [parts.pollen, 2], [parts.fuzzA, 1], [parts.fuzzB, 1]])
        for (let i = 0; i < m; i++) im.setMatrixAt(k * m + i, zero);
      return;
    }
    const f = s.fwd.clone().normalize(), u0 = s.up.clone().normalize();
    const r = f.clone().cross(u0).normalize(), u = r.clone().cross(f).normalize();
    basis.makeBasis(f, u, r);
    B.copy(basis).setPosition(s.pos); if ((s.scale ?? 1) !== 1) B.multiply(new THREE.Matrix4().makeScale(s.scale, s.scale, s.scale));
    const fly = s.fly ?? 0, pump = s.pump ?? 0;
    const lift = fly * 0.12;
    // body
    q.setFromEuler(e.set(0, 0, 0));
    put(parts.thorax, k, V(0.2, 0.03, 0), q, V(0.2, 0.17, 0.165));
    put(parts.fuzzA, k, V(0.2, 0.035, 0), q, V(0.215, 0.185, 0.18));
    put(parts.fuzzB, k, V(0.2, 0.04, 0), q, V(0.23, 0.2, 0.195));
    q.setFromEuler(e.set(0, 0, (s.head ?? 0) - 0.35));
    put(parts.head, k, V(0.45, 0.0, 0), q, V(0.1, 0.15, 0.16));
    for (const sd of [-1, 1]) put(parts.eye, 2 * k + (sd > 0 ? 1 : 0), V(0.46, 0.04, 0.115 * sd), q, V(0.07, 0.115, 0.05));
    q.setFromEuler(e.set(0, 0, 0.12 + 0.25 * fly));
    put(parts.abd, k, V(0.04, -0.01, 0), q, V(1 + 0.04 * pump, 1 - 0.03 * pump, 1 - 0.03 * pump));
    // antennae (2 segments each)
    let si = 24 * k;
    for (const sd of [-1, 1]) {
      const w = Math.sin((s.ant ?? 0) + (sd > 0 ? 1.3 : 0)), w2 = Math.sin((s.ant ?? 0) * 1.7 + sd);
      const a0 = V(0.52, 0.07, 0.035 * sd), a1 = a0.clone().add(V(0.07, 0.1 + 0.02 * w, 0.06 * sd));
      const a2 = a1.clone().add(V(0.24 + 0.03 * w2, -0.04 + 0.08 * w, (0.07 + 0.05 * w2) * sd));
      seg(si++, a0, a1, 0.012); seg(si++, a1, a2, 0.011);
    }
    // mandibles
    for (const sd of [-1, 1]) seg(si++, V(0.5, -0.1, 0.03 * sd), V(0.55, -0.17, 0.012 * sd), 0.016);
    // legs: tripod gait (L1 R2 L3 | R1 L2 R3)
    const g = s.gait ?? 0, stride = (s.stride ?? 0) * 0.09;
    LEGS.forEach((lg, li) => {
      for (const sd of [-1, 1]) {
        const side = sd < 0 ? 0 : 1;
        const ph = g + ((li + side) % 2) * Math.PI;
        const c = lg.c.clone(); c.z *= sd;
        let fx = lg.foot[0], fz = lg.foot[1] * sd, fy = GROUND;
        const cp = ((ph % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
        if (cp < Math.PI) fx += stride * (1 - 2 * cp / Math.PI);                 // stance: slides back
        else { const u2 = (cp - Math.PI) / Math.PI; fx += stride * (-1 + 2 * u2); fy += 0.08 * Math.sin(u2 * Math.PI) * (stride > 0.001 ? 1 : 0); }
        if (fly > 0) {   // tucked in flight
          fx = lg.c.x + (fx - lg.c.x) * (1 - fly) - 0.18 * fly * (li + 1) * 0.6; fz = c.z + (fz - c.z) * (1 - 0.7 * fly); fy = GROUND + (fy - GROUND) * (1 - fly) - 0.08 * fly;
        }
        if (s.hang) {   // hanging from an edge above the head: front legs reach up, the others dangle
          const hg = HANG[li], hz = hg[2] * sd + 0.03 * Math.sin((s.ant ?? 0) * 0.4 + li + sd);
          fx += (hg[0] - fx) * s.hang; fy += (hg[1] - fy) * s.hang; fz += (hz - fz) * s.hang;
        }
        const foot = V(fx, fy, fz);
        const ankle = foot.clone().add(V(0, 0.07, 0)).add(V(fx - c.x, 0, fz - c.z).normalize().multiplyScalar(-lg.l[2] * 0.75));
        const [knee, ank] = ik(c, ankle, lg.l[0], lg.l[1], V(0, 1, 0).add(V(0, 0, sd * 0.6)));
        seg(si++, c, knee, 0.03); seg(si++, knee, ank, li === 2 ? 0.032 : 0.024); seg(si++, ank, foot, 0.013);
        // a pollen load on the hind legs
        const pk = 2 * k + side;
        if (li === 2 && s.pollen) put(parts.pollen, pk, knee.clone().lerp(ank, 0.55), q.identity(), V(0.07, 0.06, 0.06));
        else if (li === 2) parts.pollen.setMatrixAt(pk, zero);
      }
    });
    // wings: folded back over the abdomen, or spread and beating
    const fl = s.flap ?? 0;
    [[0.25, 0.16, 0.06, 0.86], [0.18, 0.15, 0.055, 0.6]].forEach(([wx, wy, wz, len], wi) => {
      for (const sd of [-1, 1]) {
        const yawRest = 0.1 + wi * 0.05, yawFly = 1.35 - wi * 0.15;
        const yaw = (yawRest + (yawFly - yawRest) * fly) * sd;
        const roll = (0.08 + fly * 0.9 * Math.sin(fl + wi * 0.4)) * -sd;
        e.set(roll, -yaw, 0.05 * (1 - fly), 'YXZ'); q.setFromEuler(e);
        const flip = sd < 0 ? 1 : -1;
        put(parts.wing, 4 * k + wi * 2 + (sd > 0 ? 1 : 0), V(wx, wy, wz * sd), q, V(len, 1, len * flip));
      }
    });
  }
  function commit() { for (const im of Object.values(parts)) im.instanceMatrix.needsUpdate = true; }
  for (let k = 0; k < n; k++) set(k, { hide: true });
  commit();
  return { group, parts, set, commit, mats: M };
}

/** A bee walking on a surface: a smooth wandering path that comes back to its start after `period` seconds. */
export function wanderer(seed, { cx = 0, cy = 0, rx = 3, ry = 3, period = 60, laps = 1, pause = 0.5 } = {}) {
  let s = seed * 9301 + 49297;
  const r = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const fx = [1 + Math.floor(r() * 2), 2 + Math.floor(r() * 2)], fy = [1 + Math.floor(r() * 2), 2 + Math.floor(r() * 3)];
  const px = [r() * 6.28, r() * 6.28], py = [r() * 6.28, r() * 6.28], ax = [0.7, 0.3], ay = [0.6, 0.4];
  const stop = Math.floor(2 + r() * 3), stopPh = r() * 6.28;
  // u(t): the path parameter, which stalls a few times per lap (bees stop and start)
  const U = (t) => { const w = (t / period) * 2 * Math.PI * laps; return w - pause * Math.sin(stop * w + stopPh) / stop; };
  const P = (t) => {
    const u = U(t);
    return [cx + rx * (ax[0] * Math.sin(fx[0] * u + px[0]) + ax[1] * Math.sin(fx[1] * u + px[1])),
            cy + ry * (ay[0] * Math.sin(fy[0] * u + py[0]) + ay[1] * Math.sin(fy[1] * u + py[1]))];
  };
  const G = Math.max(1, Math.round(18 * Math.max(rx, ry)));   // gait radians per radian of path: whole, so the loop closes
  return (t) => {
    const [x, y] = P(t), [x2, y2] = P(t + 0.12), [x0, y0] = P(t - 0.12);
    const dx = x2 - x0, dy = y2 - y0, sp = Math.sqrt(dx * dx + dy * dy) / 0.24;
    return { x, y, dx, dy, speed: sp, gait: U(t) * G };
  };
}

// scenes/3d/lib/surface.js -- the nest's entrance and a foraging trail at ant scale (units: millimetres).
// Red cerrado soil with grains and pebbles, the crater of excavated soil pellets round the entrance hole, a cleared
// trail (the "highway") winding off through towering dry grass, ants marching out empty and back with leaf pieces,
// and a leaf on a shrub where one ant cuts a half-disc out of the edge.
import * as THREE from 'three';
import { patchW, mulberry, fbm as jfbm, vnoise as jvn } from './common.js';
import { antGeometry, antMaterial, AntCrowd, fragmentGeometry, leafMaterial } from './ant.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

// ---------------------------------------------------------------- the ground: one height function for mesh and ants
export const TRAIL_L = 1200;
/** The trail's centre line: s = 0 at the entrance, running out along -x. */
export function trailAt(s) {
  return V3(-s, 0, 38 * Math.sin(s / 170) + 22 * Math.sin(s / 71 + 1.3) - 22 * Math.sin(1.3));
}
function trailDist(x, z) {
  // distance from (x, z) to the trail line (the line is a function of -x, so sample near s = -x)
  let best = 1e9, bs = 0;
  const s0 = Math.max(0, -x);
  for (let k = -3; k <= 3; k++) {
    const s = Math.max(0, s0 + k * 10), p = trailAt(s);
    const d = Math.sqrt((p.x - x) * (p.x - x) + (p.z - z) * (p.z - z));
    if (d < best) { best = d; bs = s; }
  }
  return { d: best, s: bs };
}
const HOLE_R = 16;
export function groundInfo(x, z) {
  const r = Math.sqrt(x * x + z * z);
  const tr = trailDist(x, z);
  const onTrail = 1 - smooth(18, 34, tr.d);                       // 1 on the cleared strip
  const berm = smooth(20, 32, tr.d) * (1 - smooth(32, 50, tr.d));  // the swept edge
  let h = (jfbm(x * 0.045, z * 0.045, 4) - 0.5) * 7 + (jvn(x * 0.25, z * 0.25) - 0.5) * 1.2;
  h *= 1 - 0.75 * onTrail;
  h += berm * 2.2;
  // the crater of excavated soil round the entrance (a ring mound), the hole in its middle
  const ring = Math.exp(-((r - 46) * (r - 46)) / (2 * 26 * 26)) * 22 + Math.exp(-(r * r) / (2 * 110 * 110)) * 10;
  const lumps = (jfbm(x * 0.09 + 3, z * 0.09, 3) - 0.5) * 6 * smooth(140, 40, r);
  h += ring + lumps;
  const holeK = 1 - smooth(HOLE_R - 2, HOLE_R + 7, r);
  h = h * (1 - holeK) + holeK * (h - 70 * smooth(HOLE_R + 7, 2, r));
  const mound = smooth(150, 60, r);
  return { h, onTrail: onTrail * (1 - smooth(60, 30, r)), mound, hole: holeK, s: tr.s, d: tr.d };
}
export const groundH = (x, z) => groundInfo(x, z).h;

const SOIL_FRAG = `
  varying vec3 vInfo; uniform vec3 cSoil, cSoilDark, cTrail, cPellet;
  float fbm3(vec3 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++){ s += a * vnoise3(p); p = p * 2.07 + 11.3; a *= .5; } return s; }
`;

export function buildSurface({ seed = 5 } = {}) {
  const group = new THREE.Group();
  const R = mulberry(seed);
  const U = { uTime: { value: 0 }, uWind: { value: 0 } };
  const LEAF = { pos: V3(-420, 70, -150), len: 120, wid: 64, yaw: 0.35 };

  // ------------------------------------------------ ground mesh
  const SZ = 1500, N = 360;
  const gg = new THREE.PlaneGeometry(SZ, SZ, N, N); gg.rotateX(-Math.PI / 2); gg.translate(-SZ * 0.32, 0, 0);
  const gp = gg.attributes.position, info = new Float32Array(gp.count * 3);
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i), g = groundInfo(x, z);
    gp.setY(i, g.h); info[i * 3] = g.onTrail; info[i * 3 + 1] = g.mound; info[i * 3 + 2] = g.hole;
  }
  gg.setAttribute('aInfo', new THREE.BufferAttribute(info, 3));
  gg.computeVertexNormals();
  const soilMat = patchW(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92 }), {
    uniforms: { cSoil: { value: new THREE.Color('#A34A26') }, cSoilDark: { value: new THREE.Color('#5E2614') }, cTrail: { value: new THREE.Color('#B9673A') }, cPellet: { value: new THREE.Color('#C26A3C') } },
    vHead: 'attribute vec3 aInfo; varying vec3 vInfo;',
    vBegin: 'vInfo = aInfo;',
    fHead: SOIL_FRAG,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { vec3 p = vW;
          float n1 = fbm3(p * 0.08), n2 = vnoise3(p * 0.9), n3 = vnoise3(p * 3.1);
          vec3 c = mix(cSoilDark, cSoil, smoothstep(0.25, 0.75, n1));
          c *= 0.82 + 0.3 * n2;
          // grains: quartz glints and dark crumbs
          float q = smoothstep(0.86, 0.92, vnoise3(p * 1.7 + 7.0));
          c = mix(c, vec3(0.86, 0.80, 0.72), q * 0.55);
          c *= 1.0 - 0.35 * smoothstep(0.8, 0.95, vnoise3(p * 2.3 + 3.0));
          // the swept trail: smoother, paler, packed by millions of feet
          c = mix(c, cTrail * (0.9 + 0.15 * n2), vInfo.x * 0.75);
          // the crater: loose pellets of fresh subsoil, paler and more orange
          float pel = smoothstep(0.35, 0.6, vnoise3(p * 0.85 + 2.0));
          c = mix(c, cPellet * (0.75 + 0.4 * pel), vInfo.y * 0.7);
          // the hole: dark
          c *= 1.0 - 0.9 * vInfo.z;
          diffuseColor.rgb = c; }`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.95, 0.78, vInfo.x);`,
    },
  });
  const ground = new THREE.Mesh(gg, soilMat);
  ground.receiveShadow = true;
  group.add(ground);

  // ------------------------------------------------ grains, pebbles and the crater's pellets
  {
    const geo = new THREE.IcosahedronGeometry(1, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)); v.multiplyScalar(0.8 + 0.4 * jvn(v.x * 2 + 5, v.y * 2 + v.z * 3)); p.setXYZ(i, v.x, v.y * 0.7, v.z); }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, color: '#ffffff' });
    const MAX = 9000;
    const im = new THREE.InstancedMesh(geo, mat, MAX);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    let n = 0;
    const cols = ['#8E3A1E', '#B4582E', '#6E2C16', '#C98A55', '#D8CFC0', '#4E2412'];
    while (n < MAX) {
      const x = -SZ * 0.32 + (R() - 0.5) * SZ * 0.9, z = (R() - 0.5) * SZ * 0.9;
      const g = groundInfo(x, z);
      if (g.hole > 0.2) continue;
      const crater = g.mound > 0.3;
      if (!crater && R() < 0.55) continue;
      if (g.onTrail > 0.5 && R() < 0.93) continue;
      const s = crater ? 0.9 + R() * 0.9 : (R() < 0.85 ? 0.5 + R() * 1.4 : 2 + R() * 3.5);
      e.set(R() * 6, R() * 6, R() * 6); q.setFromEuler(e);
      M.compose(V3(x, g.h + s * 0.25, z), q, V3(s, s, s));
      im.setMatrixAt(n, M);
      c.set(crater ? (R() < 0.7 ? '#C26A3C' : '#A84E28') : cols[Math.floor(R() * cols.length)]);
      im.setColorAt(n, c.multiplyScalar(0.8 + R() * 0.35));
      n++;
    }
    im.castShadow = true; im.receiveShadow = true;
    group.add(im);
  }

  // ------------------------------------------------ dry grass: towering blades (instanced, wind in the shader)
  {
    const SEG = 9;
    const blade = new THREE.PlaneGeometry(1, 1, 1, SEG); blade.translate(0, 0.5, 0);
    const bp = blade.attributes.position;
    for (let i = 0; i < bp.count; i++) {
      const y = bp.getY(i), x = bp.getX(i);
      const w = Math.pow(1 - y, 0.7) * (0.95 + 0.05 * y);
      bp.setX(i, x * w);
      bp.setZ(i, -0.02 * x * x);       // folded along the midrib
    }
    blade.computeVertexNormals();
    const MAX = 2600;
    const geo = blade;
    const mat = patchW(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.7, side: THREE.DoubleSide }), {
      uniforms: U,
      vHead: 'uniform float uTime, uWind; attribute vec4 aBlade; varying float vY; varying vec4 vBl;',
      vBegin: `vY = position.y; vBl = aBlade;
        { float y = position.y;
          float bend = aBlade.y * y * y;                          // the blade's own curve
          float sway = (sin(uTime * (1.3 + aBlade.z) + aBlade.w * 6.28) * 0.05 + sin(uTime * 3.1 + aBlade.w * 13.0) * 0.015) * y * y * (0.4 + uWind);
          transformed.z += bend + sway;
          transformed.y -= 0.5 * bend * bend; }`,
      fHead: 'varying float vY; varying vec4 vBl;',
      frag: {
        '#include <color_fragment>': `#include <color_fragment>
          { float k = vBl.x;                                        // 0 green-gold, 1 straw
            vec3 base = mix(vec3(0.42, 0.42, 0.16), vec3(0.78, 0.62, 0.34), k);
            vec3 tip = mix(vec3(0.70, 0.60, 0.30), vec3(0.92, 0.82, 0.58), k);
            vec3 c = mix(base * 0.6, tip, smoothstep(0.0, 0.9, vY));
            c *= 0.85 + 0.25 * vnoise(vec2(vW.x * 0.02, vY * 30.0));
            diffuseColor.rgb = c; }`,
        '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
          totalEmissiveRadiance += diffuseColor.rgb * 0.18 * smoothstep(0.2, 1.0, vY);`,
      },
    });
    const im = new THREE.InstancedMesh(geo, mat, MAX);
    const aB = new Float32Array(MAX * 4);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    let n = 0;
    while (n < MAX) {
      // clumps: a tuft centre, then blades fanning out of it
      const cx = -SZ * 0.32 + (R() - 0.5) * SZ * 0.95, cz = (R() - 0.5) * SZ * 0.95;
      const g0 = groundInfo(cx, cz);
      if (g0.d < 55 || Math.sqrt(cx * cx + cz * cz) < 170) continue;
      if (Math.sqrt((cx - LEAF.pos.x) * (cx - LEAF.pos.x) + (cz - LEAF.pos.z) * (cz - LEAF.pos.z)) < 75) continue;
      const nb = 14 + Math.floor(R() * 16), kStraw = R() < 0.7 ? 0.6 + R() * 0.4 : R() * 0.4;
      for (let j = 0; j < nb && n < MAX; j++) {
        const x = cx + (R() - 0.5) * 18, z = cz + (R() - 0.5) * 18;
        const hgt = 160 + R() * 340, wid = 3 + R() * 3.5;
        e.set((R() - 0.5) * 0.5, R() * 6.28, (R() - 0.5) * 0.5); q.setFromEuler(e);
        M.compose(V3(x, groundH(x, z) - 2, z), q, V3(wid, hgt, hgt));
        im.setMatrixAt(n, M);
        aB[n * 4] = kStraw + (R() - 0.5) * 0.2; aB[n * 4 + 1] = 0.08 + R() * 0.3; aB[n * 4 + 2] = R() * 0.6; aB[n * 4 + 3] = R();
        n++;
      }
    }
    geo.setAttribute('aBlade', new THREE.InstancedBufferAttribute(aB, 4));
    im.castShadow = false; im.receiveShadow = true;
    group.add(im);
  }

  // ------------------------------------------------ litter: a few dead leaves and twigs off the trail
  {
    const leaf = new THREE.PlaneGeometry(1, 1, 6, 6);
    const lp = leaf.attributes.position;
    for (let i = 0; i < lp.count; i++) { const x = lp.getX(i), y = lp.getY(i); const w = Math.sqrt(Math.max(0, 1 - 4 * y * y)) * 0.5; lp.setX(i, x * 2 * w); lp.setZ(i, 0.12 * x * x + 0.08 * y * y); }
    leaf.rotateX(-Math.PI / 2); leaf.computeVertexNormals();
    const im = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, side: THREE.DoubleSide }), 140);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    let n = 0;
    while (n < 140) {
      const x = -SZ * 0.32 + (R() - 0.5) * SZ * 0.9, z = (R() - 0.5) * SZ * 0.9, g = groundInfo(x, z);
      if (g.d < 40 || g.mound > 0.2) continue;
      const s = 25 + R() * 45;
      e.set((R() - 0.5) * 0.3, R() * 6.28, (R() - 0.5) * 0.3); q.setFromEuler(e);
      M.compose(V3(x, g.h + 1.2, z), q, V3(s * 0.55, 1, s));
      im.setMatrixAt(n, M); im.setColorAt(n, c.set(R() < 0.5 ? '#7A4A26' : '#9C6A38').multiplyScalar(0.7 + R() * 0.4)); n++;
    }
    im.receiveShadow = true; im.castShadow = true;
    group.add(im);
  }

  // ------------------------------------------------ the shrub and the leaf being cut
  // a big leaf, nearly level, its right edge toward the camera; the cut is a circle round the cutter's waist
  const leafW = (u) => LEAF.wid * 0.5 * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, Math.max(0, u)))), 0.75) * (1 - 0.25 * u);
  const CUT = { u: 0.55, r: 7.2 };                      // the cut circle's centre: on the edge at u, inset by 3 mm
  const cutC = new THREE.Vector2(LEAF.len * CUT.u, leafW(CUT.u) - 3.0);
  const cutU = { uCutC: { value: cutC }, uCutR: { value: CUT.r }, uCutA0: { value: 0 }, uCutA: { value: 0 }, uCutDone: { value: 0 } };
  const leafGroup = new THREE.Group();
  {
    const g = new THREE.PlaneGeometry(1, 1, 60, 30); g.translate(0.5, 0, 0);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i), v = p.getY(i) * 2;          // v in -1..1
      const x = u * LEAF.len, y = v * leafW(u);
      p.setXYZ(i, x, y, 0.004 * y * y - 0.0012 * (x - LEAF.len * 0.5) * (x - LEAF.len * 0.5) + 2.5);
    }
    g.computeVertexNormals();
    const m = leafMaterial({ color: '#2F6119', back: 0.12, scale: 5, axisX: true });
    const base = m.onBeforeCompile;
    m.onBeforeCompile = (sh) => {
      base(sh);
      Object.assign(sh.uniforms, cutU);
      sh.fragmentShader = sh.fragmentShader.replace('varying vec2 vLeaf;', `varying vec2 vLeaf; uniform vec2 uCutC; uniform float uCutR, uCutA0, uCutA, uCutDone;`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          { vec2 d = vLeaf - uCutC; float r = length(d);
            float ang = atan(d.y, d.x);
            float along = mod(ang - uCutA0, 6.2831853);         // from the start of the cut, round inside the leaf
            if (uCutDone > 0.5 && r < uCutR) discard;
            if (abs(r - uCutR) < 0.22 && along < uCutA) discard; }`);
    };
    // the leaf's own coordinates in mm (vLeaf = position.xy)
    const leaf = new THREE.Mesh(g, m);
    leaf.rotation.x = -Math.PI / 2;                     // lying flat, +y of the leaf -> -z of the world
    leaf.castShadow = true; leaf.receiveShadow = true;
    leafGroup.add(leaf);
    // the stalk and the stem down to the ground; two more leaves on the same shrub
    const stemMat = new THREE.MeshStandardMaterial({ color: '#5E4A2A', roughness: 0.8 });
    const curve = new THREE.CatmullRomCurve3([V3(-6, 0, 0), V3(-30, -15, 4), V3(-50, -60, 10), V3(-60, -LEAF.pos.y - 5, 12)]);
    const st = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 2.2, 8), stemMat); st.castShadow = true;
    leafGroup.add(st);
    const st2 = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.8, 8, 8), stemMat); st2.rotation.z = Math.PI / 2; st2.position.set(-3, 0, 0);
    leafGroup.add(st2);
    for (const [px, py, pz, ry, rz, s] of [[-45, -25, 30, 2.2, 0.25, 0.8], [-52, 18, -25, -2.4, -0.3, 0.9], [-55, -45, -10, 3.0, 0.4, 0.7]]) {
      const l2 = new THREE.Mesh(g, leafMaterial({ color: '#2F6119', back: 0.2, scale: 5, axisX: true }));
      l2.rotation.set(-Math.PI / 2 + rz, ry, 0); l2.position.set(px, py, pz); l2.scale.setScalar(s);
      l2.castShadow = true; l2.receiveShadow = true;
      leafGroup.add(l2);
    }
  }
  leafGroup.position.copy(LEAF.pos); leafGroup.rotation.y = LEAF.yaw;
  leafGroup.updateMatrixWorld(true);
  group.add(leafGroup);
  /** A point on the leaf (leaf mm, x along, y across) in world space, the leaf's top surface. */
  const leafPt = (x, y) => {
    const z = 0.004 * y * y - 0.0012 * (x - LEAF.len * 0.5) * (x - LEAF.len * 0.5) + 2.5;
    return leafGroup.localToWorld(V3(x, z, -y));
  };

  // ------------------------------------------------ ants and their leaf pieces
  const antGeo = antGeometry({ h: 0.2, radial: 6 });
  const crowd = new AntCrowd(antGeo, antMaterial(), 900);
  group.add(crowd.mesh);
  const FR = 6, fragGeos = [];
  for (let i = 0; i < FR; i++) fragGeos.push(fragmentGeometry(i + 3));
  const fragMat = leafMaterial({ color: '#ffffff', back: 0.28 });
  fragMat.vertexColors = false;
  const frags = fragGeos.map((g) => { const m = new THREE.InstancedMesh(g, fragMat, 160); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; });
  const fragN = new Int32Array(FR);
  const FRAG_COLS = ['#4E8F2C', '#5C9A34', '#3E7A22', '#78A63A', '#6A9C2E', '#A9B84A', '#E4A1B8', '#E8C64A'];

  // the column: each ant has a lane, a speed, a start and a direction (out = empty, in = laden)
  // the column: ants keep to lanes (laden ones homeward in the middle, empty ones outward at the edges), evenly spaced
  // in each lane and all at the lane's pace, so no ant walks through another
  const LANES = [[-10, false, 17], [-3.5, false, 16], [3, false, 18], [9.5, false, 17], [-16.5, true, 30], [15.5, true, 28]];
  const ants = [];
  for (const [lane, out, v] of LANES) {
    const n = out ? 48 : 68;
    for (let k = 0; k < n; k++) {
      const laden = !out && R() < 0.88;
      const size = laden ? 0.85 + R() * 0.25 : 0.7 + R() * 0.35;
      ants.push({ out, laden, size, lane, wob: R() * 6.28, wobF: 0.5 + R() * 0.6, v,
        s0: (k + (R() - 0.5) * 0.3) / n * TRAIL_L, frag: Math.floor(R() * FR), fc: FRAG_COLS[R() < 0.9 ? Math.floor(R() * 6) : 6 + Math.floor(R() * 2)], tilt: (R() - 0.5) * 0.5, ph: R() * 6.28 });
    }
  }
  // round the entrance: ants on radial paths into and out of the hole (spokes clear of the trail)
  const milling = [];
  for (let k = 0; k < 20; k++) {
    const th = (k / 20) * Math.PI * 2 + 0.07;
    const dd = Math.abs(((th - Math.PI) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
    if (dd < 0.45) continue;                                  // the trail leaves toward -x
    const out = k % 2 === 0, v = out ? 26 : 18;
    for (let j = 0; j < 9; j++) milling.push({ th, out, v, r0: j * 25 + R() * 6, size: 0.7 + R() * 0.35, ph: R() * 6.28, laden: !out && R() < 0.7, frag: Math.floor(R() * FR), fc: FRAG_COLS[Math.floor(R() * 6)] });
  }

  /** Where ant a is at time t (on the trail): x, z, yaw (facing its way), heading (the path's), ground pose. */
  function antAt(a, t) {
    let s = a.out ? a.s0 + a.v * t : a.s0 - a.v * t;
    s = ((s % TRAIL_L) + TRAIL_L) % TRAIL_L;
    const p = trailAt(s), p2 = trailAt(s + 1);
    let tx = p2.x - p.x, tz = p2.z - p.z; const tl = Math.sqrt(tx * tx + tz * tz); tx /= tl; tz /= tl;
    const lane = a.lane * Math.min(1, s / 140 + 0.15) + 1.6 * Math.sin(t * a.wobF + a.wob);
    const x = p.x - tz * lane, z = p.z + tx * lane;
    const heading = Math.atan2(-tz, tx) + (a.out ? Math.PI : 0);
    const yaw = heading + 0.12 * Math.cos(t * a.wobF + a.wob);
    return { x, z, yaw, heading, s, g: poseOnGround(x, z, yaw, a.size) };
  }
  const STRIDE = 4.9;                                   // mm per gait cycle at scale 1 (feet planted)
  const tmpM = new THREE.Matrix4(), fragL = new THREE.Matrix4(), cc = new THREE.Color();
  function poseOnGround(x, z, yaw, size) {
    const fx = Math.cos(yaw) * 4 * size, fz = -Math.sin(yaw) * 4 * size;
    const hf = groundH(x + fx, z + fz), hb = groundH(x - fx, z - fz);
    const h = groundH(x, z);
    return { y: Math.max(h, (hf + hb) * 0.5), pitch: Math.atan2(hf - hb, 8 * size) };
  }
  function addFrag(i, k, col, wob, scale = 1, extra = null) {
    const m = frags[k];
    if (fragN[k] >= 160) return;
    crowd.matrixOf(i, tmpM);
    // in the mandibles, standing up and leaning back over the body like a sail
    fragL.makeRotationZ(1.05 + wob * 0.12);
    fragL.premultiply(new THREE.Matrix4().makeTranslation(4.9, 2.2, 0));
    if (extra) fragL.premultiply(extra);
    fragL.scale(V3(scale, scale, scale));
    tmpM.multiply(fragL);
    m.setMatrixAt(fragN[k], tmpM); m.setColorAt(fragN[k], cc.set(col));
    fragN[k]++;
  }

  /** Pose everything for time t. opts.column (bool) shows the trail, opts.cut = {p, done, lift} the leaf cut. */
  function update(t, { column = true, cut = null, solo = null } = {}) {
    U.uTime.value = t;
    crowd.begin(); fragN.fill(0);
    if (column) {
      for (const a of ants) {
        const { x, z, yaw, g } = antAt(a, t);
        crowd.put(V3(x, g.y, z), yaw, { pitch: g.pitch, scale: a.size, phase: (a.out ? a.s0 + a.v * t : a.s0 + a.v * t) / (STRIDE * a.size) * 6.2832, amp: 0.36, ant: t * 9 + a.ph, mand: a.laden ? 0.05 : 0.25 + 0.2 * Math.sin(t * 3 + a.ph) });
        if (a.laden) addFrag(crowd.n - 1, a.frag, a.fc, Math.sin(t * 2.3 + a.ph) + a.tilt);
      }
      for (const m of milling) {
        const span = 225, rr = 8 + ((((m.out ? m.r0 + m.v * t : m.r0 - m.v * t) % span) + span) % span);
        const th = m.th + 0.0025 * rr + 0.05 * Math.sin(t * 0.9 + m.ph);
        const x = Math.cos(th) * rr, z = Math.sin(th) * rr;
        const yaw = -th + (m.out ? 0 : Math.PI) + 0.1 * Math.sin(t * 1.3 + m.ph);
        const g = poseOnGround(x, z, yaw, m.size);
        crowd.put(V3(x, g.y, z), yaw, { pitch: g.pitch, scale: m.size, phase: (m.r0 + m.v * t) / (STRIDE * m.size) * 6.28, amp: 0.36, ant: t * 8 + m.ph, mand: m.laden ? 0.05 : 0.2 });
        if (m.laden) addFrag(crowd.n - 1, m.frag, m.fc, Math.sin(t * 2.1 + m.ph));
      }
    }
    if (cut) {
      // the cutter: its waist pinned at the circle's centre, its head sweeping the cut
      const ang = cutU.uCutA0.value + cut.p * CUT_SPAN;
      cutU.uCutA.value = cut.done ? 7 : cut.p * CUT_SPAN;
      cutU.uCutDone.value = cut.done ? 1 : 0;
      const c = leafPt(cutC.x, cutC.y);
      const head = leafPt(cutC.x + Math.cos(ang) * CUT.r, cutC.y + Math.sin(ang) * CUT.r);
      const dx = head.x - c.x, dz = head.z - c.z;
      const yaw = Math.atan2(-dz, dx);
      // waist at local x = -1.6: shift the ant back so the mandible tips sit on the cut
      const base = c.clone().add(V3(Math.cos(yaw), 0, -Math.sin(yaw)).multiplyScalar(-(-2.2)));
      base.y = c.y - 0.1 + (cut.lift || 0) * 1.2;
      crowd.put(base, yaw, { pitch: -0.08 + (cut.lift || 0) * 0.25, scale: 1.0, phase: 0, amp: 0.0, ant: t * 11, mand: 0.25 + 0.25 * Math.sin(t * 52) });
      if (cut.done) {
        // the freed half-disc, lifted in the mandibles
        const k = 0;
        addFrag(crowd.n - 1, k, '#4C8A2A', -0.4 + (1 - (cut.lift || 0)) * -1.1, 1.6);
      }
      cutState.head = head; cutState.center = c;
    }
    if (solo) for (const s of solo) crowd.put(s.pos, s.yaw, s);
    crowd.commit();
    for (let k = 0; k < FR; k++) { frags[k].count = fragN[k]; frags[k].instanceMatrix.needsUpdate = true; if (frags[k].instanceColor) frags[k].instanceColor.needsUpdate = true; }
  }
  const CUT_SPAN = Math.PI * 1.27;
  // the cut starts where the circle leaves the leaf's edge
  cutU.uCutA0.value = Math.PI * 0.863;
  const cutState = { head: V3(), center: V3() };

  /** Where the cutter's jaws are when the cut is fraction p done (world). */
  const cutHead = (p) => { const a = cutU.uCutA0.value + p * CUT_SPAN; return leafPt(cutC.x + Math.cos(a) * CUT.r, cutC.y + Math.sin(a) * CUT.r); };
  return { group, U, update, cutHead, ants, antAt, trailAt, groundH, leafPt, leafGroup, LEAF, cutState, crowd, cutC, CUT };
}

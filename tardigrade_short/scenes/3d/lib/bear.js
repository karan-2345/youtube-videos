// scenes/3d/lib/bear.js -- the water bear (tardigrade): a signed-distance sculpture meshed once with surface nets,
// then posed on the CPU every frame (walk cycle, the tun: legs and head pulled in, the body shrunk and folded, a
// poke that dents it), with claws on every foot and a translucent cuticle shader: tiny papillae, granules and the
// gut seen through the skin (a few parallax layers), light scattering through thin parts, eyespots.
//
// Units: the animal is about 1.0 long (0.5 mm): head toward +x, back toward +y, the feet touch y = GROUND.
//   buildBear({ res, seed }) -> { group, mesh, mat, U, pose({ walk, amp, tun, squish, squishAt, look }), footAt }
import * as THREE from 'three';
import { smin, smax, surfaceNets } from './sdf.js';
import { patch } from './common.js';

export const GROUND = -0.272;

// ---------------------------------------------------------------- the sculpture
function ell(cx, cy, cz, rx, ry, rz) {
  return (x, y, z) => {
    const px = (x - cx) / rx, py = (y - cy) / ry, pz = (z - cz) / rz;
    const k0 = Math.sqrt(px * px + py * py + pz * pz);
    const qx = px / rx, qy = py / ry, qz = pz / rz;
    const k1 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    return k1 < 1e-9 ? -Math.min(rx, ry, rz) : k0 * (k0 - 1) / k1;
  };
}
function cone(a, b, ra, rb) {
  const bax = b[0] - a[0], bay = b[1] - a[1], baz = b[2] - a[2];
  const l2 = bax * bax + bay * bay + baz * baz, rr = ra - rb, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const pax = x - a[0], pay = y - a[1], paz = z - a[2];
    const yv = pax * bax + pay * bay + paz * baz, z0 = yv - l2;
    const xx = pax * l2 - bax * yv, xy = pay * l2 - bay * yv, xz = paz * l2 - baz * yv;
    const x2 = xx * xx + xy * xy + xz * xz, y2 = yv * yv * l2, z2 = z0 * z0 * l2;
    const k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(z0) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - rb;
    if (Math.sign(yv) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - ra;
    return (Math.sqrt(x2 * a2 * il2) + yv * rr) * il2 - ra;
  };
}

// four pairs of stubby legs: three along the belly, the fourth pointing back from the rear end
export const LEGS = [];
for (const s of [1, -1]) {
  [0.205, 0.005, -0.185].forEach((x, i) => LEGS.push({
    hip: [x, -0.045, s * 0.105], knee: [x + 0.004, -0.165, s * 0.192], foot: [x - 0.008, -0.243, s * 0.222],
    r: [0.07, 0.057, 0.047], side: s, pair: i,
  }));
  LEGS.push({ hip: [-0.31, -0.06, s * 0.07], knee: [-0.41, -0.145, s * 0.1], foot: [-0.47, -0.205, s * 0.112], r: [0.06, 0.049, 0.041], side: s, pair: 3 });
}
// the gait: a slow wave from back to front on each side, the two sides half a cycle apart
for (const L of LEGS) L.phase = (L.side > 0 ? 0 : 0.5) + (3 - L.pair) * 0.22;

const HEAD = ell(0.365, -0.005, 0, 0.155, 0.13, 0.135);
const SNOUT = cone([0.43, -0.022, 0], [0.515, -0.042, 0], 0.07, 0.042);
const SEGS = [ell(0.18, 0.008, 0, 0.17, 0.168, 0.182), ell(-0.01, 0.018, 0, 0.176, 0.178, 0.196),
  ell(-0.19, 0.01, 0, 0.166, 0.168, 0.186), ell(-0.34, -0.012, 0, 0.13, 0.138, 0.148)];
const BOUND = ell(-0.01, -0.03, 0, 0.62, 0.3, 0.33);
const CREASES = [0.275, 0.088, -0.103, -0.272];
const LEGF = LEGS.map((L) => {
  const a = cone(L.hip, L.knee, L.r[0], L.r[1]), b = cone(L.knee, L.foot, L.r[1], L.r[2]);
  const ax = L.foot[0] - L.hip[0], ay = L.foot[1] - L.hip[1], az = L.foot[2] - L.hip[2], il = 1 / (ax * ax + ay * ay + az * az);
  return (x, y, z) => {
    let d = smin(a(x, y, z), b(x, y, z), 0.025);
    const t = ((x - L.hip[0]) * ax + (y - L.hip[1]) * ay + (z - L.hip[2]) * az) * il;   // telescoping rings
    if (t > 0.25 && t < 1.05) { const u = Math.sin(t * Math.PI * 4.2); d += 0.006 * Math.max(0, u) ** 2; }
    return d;
  };
});
const LIP = (x, y, z) => {                    // the round mouth ring at the tip of the snout (a torus facing forward)
  const px = x - 0.522, py = y + 0.043, q = Math.sqrt(py * py + z * z) - 0.028;
  return Math.sqrt(px * px + q * q) - 0.0125;
};

function bodyDist(x, y, z) {
  let d = smin(HEAD(x, y, z), SNOUT(x, y, z), 0.05);
  for (const s of SEGS) d = smin(d, s(x, y, z), 0.075);
  d = smax(d, -(y + 0.155), 0.07);                                   // a flatter belly
  if (y > -0.11) for (const c of CREASES) { const u = (x - c) / 0.016; d += 0.0075 * Math.exp(-u * u); }
  d = smin(d, LIP(x, y, z), 0.012);
  const mx = x - 0.536, my = y + 0.043;                              // the mouth opening at the tip of the snout
  d = smax(d, -(Math.sqrt(mx * mx + my * my + z * z) - 0.022), 0.008);
  return d;
}
function legsDist(x, y, z) { let d = 1e9, id = -1; for (let i = 0; i < 8; i++) { const v = LEGF[i](x, y, z); if (v < d) { d = v; id = i; } } return [d, id]; }
function bearDist(x, y, z) {
  const b = BOUND(x, y, z);
  if (b > 0.06) return b;
  return smin(bodyDist(x, y, z), legsDist(x, y, z)[0], 0.04);
}

// ---------------------------------------------------------------- the cuticle
export function bearMaterial(opts = {}) {
  const U = {
    uDry: { value: 0 }, uGlow: { value: opts.glow ?? 0.25 }, uSSS: { value: opts.sss ?? 1.0 }, uBump: { value: 1.0 },
    uBase: { value: new THREE.Color(opts.base ?? '#EAD6BE') }, uDeep: { value: new THREE.Color('#A86A3E') },
    uGut: { value: new THREE.Color('#7C8A3A') }, uSssCol: { value: new THREE.Color(opts.sssCol ?? '#FFC898') },
    uDryCol: { value: new THREE.Color('#6E4C30') }, uThinK: { value: 9.0 }, uRimCol: { value: new THREE.Color(opts.rim ?? '#FFC890') },
  };
  const m = new THREE.MeshPhysicalMaterial({
    color: 0xffffff, roughness: 0.46, metalness: 0, clearcoat: 0.45, clearcoatRoughness: 0.18,
    sheen: 0.35, sheenRoughness: 0.5, sheenColor: new THREE.Color('#FFCFA0'), envMapIntensity: 0.8,
  });
  patch(m, {
    uniforms: U,
    vHead: 'attribute vec3 rest; attribute float thick; varying vec3 vRest; varying float vThick; varying vec3 vVObj;',
    vert: {
      '#include <begin_vertex>': `#include <begin_vertex>
        vRest = rest; vThick = thick;
        vVObj = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz - position;`,
    },
    fHead: `uniform float uDry, uGlow, uSSS, uBump, uThinK; uniform vec3 uBase, uDeep, uGut, uSssCol, uDryCol, uRimCol;
      varying vec3 vRest; varying float vThick; varying vec3 vVObj;
      vec3 perturbN(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float fd) {
        vec3 vSigmaX = normalize(dFdx(surf_pos)); vec3 vSigmaY = normalize(dFdy(surf_pos));
        vec3 R1 = cross(vSigmaY, surf_norm); vec3 R2 = cross(surf_norm, vSigmaX);
        float fDet = dot(vSigmaX, R1) * fd;
        vec3 vGrad = sign(fDet) * (dHdxy.x * R1 + dHdxy.y * R2);
        return normalize(abs(fDet) * surf_norm - vGrad);
      }
      float bumpH(vec3 p) {
        float pap = smoothstep(0.45, 0.85, vnoise3(p * 95.));                 // papillae: little round bumps
        float fine = vnoise3(p * 230. + 4.);
        float wr = abs(vnoise3(p * vec3(70., 16., 16.) + 9.) - 0.5);          // dry folds, mostly across the body
        float tr = abs(vnoise3(p * vec3(48., 9., 9.) + 2.) - 0.5);           // fine folds across the body, always
        return (pap * 0.6 + fine * 0.25 + (1. - smoothstep(0.0, 0.12, tr)) * 0.5) * (1. - 0.5 * uDry) + uDry * (1. - smoothstep(0.0, 0.18, wr)) * 1.4;
      }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec3 Vo = normalize(vVObj);
        float acc = 0., gutA = 0.;
        for (int i = 0; i < 4; i++) {
          float d = 0.02 + float(i) * 0.035;
          vec3 q = vRest - Vo * d;
          acc += smoothstep(0.62, 0.86, vnoise3(q * 75. + 3. + float(i) * 7.)) * (0.3 + float(i) * 0.12);
          float ax = length(q.yz * vec2(1.25, 1.));
          gutA += smoothstep(0.1, 0.035, ax) * smoothstep(-0.36, -0.2, q.x) * smoothstep(0.34, 0.2, q.x) * 0.32;
        }
        vec3 base = uBase * (0.88 + 0.22 * vnoise3(vRest * 9.));
        base = mix(base, uBase * vec3(0.92, 0.72, 0.55), smoothstep(0.05, -0.2, vRest.y) * 0.5);   // a warmer belly
        base = mix(base, uGut, clamp(gutA, 0., 1.) * 0.4);
        base = mix(base, uDeep, clamp(acc, 0., 1.) * 0.45);
        float eye = 0.;
        for (int s = -1; s <= 1; s += 2) eye += 1. - smoothstep(0.011, 0.019, length(vRest - vec3(0.452, 0.056, 0.074 * float(s))));
        base = mix(base, vec3(0.04, 0.025, 0.03), clamp(eye, 0., 1.));
        vec3 dryc = uDryCol * (0.72 + 0.45 * vnoise3(vRest * 34.)) * (0.85 + 0.3 * acc);
        diffuseColor.rgb = mix(base, dryc, uDry);`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float hb = bumpH(vRest) * 0.0032 * uBump; normal = perturbN(-vViewPosition, normal, vec2(dFdx(hb), dFdy(hb)), faceDirection); }`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.9, uDry);`,
      '#include <clearcoat_normal_fragment_begin>': `#include <clearcoat_normal_fragment_begin>`,
      '#include <lights_fragment_end>': `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        {
          float thin = exp(-vThick * uThinK);
          for (int i = 0; i < NUM_DIR_LIGHTS; i++) {
            vec3 Ld = directionalLights[i].direction; vec3 Lc = directionalLights[i].color;
            float back = clamp(dot(geometryViewDir, -Ld) * 0.8 + 0.2, 0., 1.); back = back * back * back;
            float wrap = clamp((dot(geometryNormal, Ld) + 0.6) / 1.6, 0., 1.);
            reflectedLight.indirectDiffuse += material.diffuseColor * uSssCol * Lc * (back * (0.2 + 1.3 * thin) * 0.7 + wrap * (0.05 + 0.35 * thin) * 0.35) * uSSS * (1. - 0.85 * uDry);
          }
        }
        #endif`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float ndv = abs(dot(normalize(vNormal), normalize(vViewPosition)));
          float rim = pow(max(1. - ndv, 0.), 2.5);
          totalEmissiveRadiance += diffuseColor.rgb * uRimCol * uGlow * (rim * 1.2 + 0.12 * exp(-vThick * 6.)) * (1. - 0.75 * uDry); }`,
    },
  });
  return { mat: m, U };
}

// ---------------------------------------------------------------- claws (two double claws per foot)
function clawGeometry() {
  const pts = [];
  for (let i = 0; i <= 8; i++) { const u = i / 8, a = u * 1.5; pts.push(new THREE.Vector3(Math.sin(a) * 0.06, 0.004 - (1 - Math.cos(a)) * 0.045 + 0.02 * u, 0)); }
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.0085, 7, false);
  const p = g.attributes.position, n = p.count;
  // taper to a point
  for (let i = 0; i < n; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    let best = 0, bd = 1e9;
    for (let k = 0; k < pts.length; k++) { const d = v.distanceToSquared(pts[k]); if (d < bd) { bd = d; best = k; } }
    const c = pts[best], s = 1 - 0.85 * (best / (pts.length - 1));
    v.sub(c).multiplyScalar(s).add(c); p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- the animal
export function buildBear(opts = {}) {
  const h = opts.res ?? 0.0058;
  const box = [[-0.6, -0.3, -0.3], [0.6, 0.235, 0.3]];
  const ATT = 6;                       // legId, legW, legT, headW, thick, ventral
  const r = surfaceNets(bearDist, box, h, {
    attrSize: ATT,
    attrs: (x, y, z, out, o) => {
      const db = bodyDist(x, y, z), [dl, id] = legsDist(x, y, z);
      const w = 1 - smooth(-0.035, 0.03, dl - db);
      const L = LEGS[id];
      const ax = L.foot[0] - L.hip[0], ay = L.foot[1] - L.hip[1], az = L.foot[2] - L.hip[2];
      const t = ((x - L.hip[0]) * ax + (y - L.hip[1]) * ay + (z - L.hip[2]) * az) / (ax * ax + ay * ay + az * az);
      out[o] = id; out[o + 1] = w; out[o + 2] = Math.min(1, Math.max(0, t));
      out[o + 3] = smooth(0.25, 0.34, x) * (1 - w);
      out[o + 5] = smooth(-0.06, -0.15, y);
    },
  });
  const nv = r.nv;
  const pos = new Float32Array(r.pos.slice(0, nv * 3));
  const ex = r.extra;
  // thickness: how far until we come out the other side (straight in, against the normal)
  for (let v = 0; v < nv; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2], nx = r.nrm[v * 3], ny = r.nrm[v * 3 + 1], nz = r.nrm[v * 3 + 2];
    let s = 0.012, th = 0.45;
    for (; s < 0.45; s += 0.014) if (bearDist(x - nx * s, y - ny * s, z - nz * s) > 0) { th = s; break; }
    ex[v * ATT + 4] = th;
  }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(new Float32Array(pos), 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', posAttr);
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(r.nrm), 3).setUsage(THREE.DynamicDrawUsage));
  geo.setAttribute('rest', new THREE.BufferAttribute(pos, 3));
  const th = new Float32Array(nv); for (let v = 0; v < nv; v++) th[v] = ex[v * ATT + 4];
  geo.setAttribute('thick', new THREE.BufferAttribute(th, 1));
  geo.setIndex(Array.from(r.idx.slice(0, r.ni)));
  geo.computeBoundingSphere();
  geo.boundingSphere.radius *= 1.3;

  const { mat, U } = bearMaterial(opts);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = true;
  const group = new THREE.Group();
  group.add(mesh);

  const clawMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#3A2416'), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.15 });
  const claws = new THREE.InstancedMesh(clawGeometry(), clawMat, 32);
  claws.castShadow = true;
  group.add(claws);

  const N = new Float32Array(nv * 3);
  const swing = new Float32Array(8), lift = new Float32Array(8);
  const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3();
  const footPos = LEGS.map(() => new THREE.Vector3());
  const footYaw = new Float32Array(8);
  const P = geo.attributes.position.array;
  const squishC = new THREE.Vector3();

  function deformPoint(x, y, z, L, w, lt, hw, ventral, st, out) {
    const tun = st.tun;
    if (L >= 0 && w > 0) {
      const Lg = LEGS[L], hx = Lg.hip[0], hy = Lg.hip[1], hz = Lg.hip[2];
      const a = swing[L] * w, c = Math.cos(a), s = Math.sin(a);
      const dx = x - hx, dz = z - hz;
      x = hx + dx * c + dz * s; z = hz - dx * s + dz * c;
      y += lift[L] * lt * w;
      if (tun > 0) {
        const k = tun * w;
        x += (hx + (x - hx) * 0.15 - x) * k;
        y += (hy + 0.03 + (y - hy) * 0.15 - y) * k;
        z += (hz * 0.55 + (z - hz) * 0.15 - z) * k;
      }
    }
    if (st.look && hw > 0) {                         // the head turns a little (yaw about a point in the neck)
      const a = st.look * hw, c = Math.cos(a), s = Math.sin(a), dx = x - 0.27;
      x = 0.27 + dx * c + z * s; z = -dx * s + z * c;
    }
    if (tun > 0) {
      if (hw > 0) { const k = tun * hw; x -= k * 0.13; y *= 1 - 0.22 * k; z *= 1 - 0.22 * k; }
      // the barrel: shorter, a little taller, folded across, flatter underneath
      const bw = 1 - (L >= 0 ? w : 0);
      const rr = Math.sqrt(y * y + z * z) + 1e-6, ang = Math.atan2(z, y);
      const fold = Math.sin(x * 62 + 1.7 * Math.sin(ang * 3)) * 0.65 + Math.sin(ang * 11 + x * 9) * 0.35;
      const rad = 1 + tun * bw * 0.055 * fold * Math.min(1, rr / 0.08);
      y *= rad; z *= rad;
      x *= 1 - 0.36 * tun;
      y = y * (1 + 0.06 * tun) + 0.035 * tun - ventral * 0.02 * tun;
      const sh = 1 - 0.2 * tun;
      x *= sh; y *= sh; z *= sh;
      y -= 0.148 * tun;                              // settles onto the ground
    }
    if (st.sway) { z += st.sway * x * 0.05; }
    if (st.squish > 0) {                             // a poke: a soft dent around the point, the body bulges away
      const dx = x - squishC.x, dy = y - squishC.y, dz = z - squishC.z, d2 = dx * dx + dy * dy + dz * dz;
      const f = st.squish * Math.exp(-d2 / 0.012);
      x -= st.sqDir[0] * f * 0.09; y -= st.sqDir[1] * f * 0.09; z -= st.sqDir[2] * f * 0.09;
      const g = st.squish * 0.04 * Math.exp(-d2 / 0.08);
      z += Math.sign(z) * g * 0.3; y += g * 0.2;
    }
    out[0] = x; out[1] = y; out[2] = z;
  }

  const o3 = [0, 0, 0];
  function pose(st = {}) {
    st = { walk: 0, amp: 1, tun: 0, look: 0, sway: 0, squish: 0, sqDir: [0, -1, 0], ...st };
    if (st.squishAt) squishC.set(...st.squishAt);
    for (let L = 0; L < 8; L++) {
      const ph = 2 * Math.PI * (st.walk + LEGS[L].phase);
      const k = LEGS[L].pair === 3 ? 0.5 : 1;
      swing[L] = st.amp * 0.3 * k * Math.sin(ph) * (1 - st.tun);
      lift[L] = st.amp * 0.05 * k * Math.max(0, Math.cos(ph)) * (1 - st.tun);
    }
    for (let v = 0; v < nv; v++) {
      const e = v * ATT;
      deformPoint(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], ex[e] | 0, ex[e + 1], ex[e + 2], ex[e + 3], ex[e + 5], st, o3);
      P[v * 3] = o3[0]; P[v * 3 + 1] = o3[1]; P[v * 3 + 2] = o3[2];
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    // claws follow their foot
    let ci = 0;
    for (let L = 0; L < 8; L++) {
      const Lg = LEGS[L];
      deformPoint(Lg.foot[0], Lg.foot[1] - Lg.r[2] * 0.7, Lg.foot[2], L, 1, 1, 0, 1, st, o3);
      footPos[L].set(o3[0], o3[1], o3[2]);
      const back = Lg.pair === 3;
      const sc = Math.max(0, 1 - st.tun * 1.6) * (back ? 0.85 : 1);
      for (let k = 0; k < 4; k++) {
        const spread = (k - 1.5) * 0.32 * Lg.side;
        const yaw = (back ? Math.PI : 0) + spread + swing[L];
        tmpQ.setFromEuler(new THREE.Euler(0, yaw, back ? 0.5 : -0.15));
        tmpP.set(o3[0] + Math.cos(spread) * 0.012 * (back ? -1 : 1), o3[1], o3[2] + (k - 1.5) * 0.012);
        tmpS.setScalar(sc * (k === 1 || k === 2 ? 1.1 : 0.85));
        tmpM.compose(tmpP, tmpQ, tmpS);
        claws.setMatrixAt(ci++, tmpM);
      }
    }
    claws.instanceMatrix.needsUpdate = true;
  }
  pose({});
  return { group, mesh, claws, mat, U, pose, footPos, nv };
}

function smooth(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

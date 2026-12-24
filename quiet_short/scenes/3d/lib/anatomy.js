// scenes/3d/lib/anatomy.js -- what is inside the glass figure (lib/body.js, rest pose, metres, feet on y = 0, facing +z):
// a frosted skeleton (spine, ribs and sternum, collarbones, shoulder blades, pelvis, the long bones with their joint
// ends, kneecaps, the bones of the hands and feet),
//
// Every part is built in rest-world coordinates and hung on its bone, so it follows the figure's pose.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ellipsoid, roundCone, capsule, sphere, smin, smax, meshSDF } from './sdf.js';
import { JOINTS } from './body.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- skeleton parts (distance fields per bone)
function ribSDF(yk, a, b, r, arc) {
  // a rib: an elliptical hoop in xz around the chest, sloping down to the front, open at the sternum (or, for the
  // floating ribs, only the back part: arc < 1)
  const m = Math.min(a, b);
  return (x, y, z) => {
    const q = (Math.sqrt((x / a) ** 2 + ((z + 0.005) / b) ** 2) - 1) * m;
    const dy = y - (yk - 0.055 * Math.max(0, z) / b + 0.01 * Math.max(0, -z) / b);
    let d = Math.sqrt(q * q + dy * dy * 1.6) - r;
    const ang = Math.atan2(x < 0 ? -x : x, -z) / Math.PI;     // 0 at the spine, 1 at the sternum
    if (ang > arc) d = Math.max(d, (ang - arc) * 0.3);
    if (ang < 0.06) d = Math.max(d, (0.06 - ang) * 0.3);
    return d;
  };
}

function boneGroups() {
  const G = [];
  const add = (bone, box, fn, h = 0.0032) => G.push({ bone, box, fn, h });
  // spine: 24 vertebrae (bodies with a spinous process), an S curve
  const verts = [];
  for (let i = 0; i < 24; i++) {
    const u = i / 23, y = 1.535 - u * 0.53;
    const z = -0.038 + 0.014 * Math.sin(u * Math.PI * 2 - 0.6) - 0.01 * u;
    const r = 0.011 + 0.011 * u;
    verts.push({ y, z, r, bone: y > 1.44 ? 'neck' : y > 1.16 ? 'chest' : y > 1.02 ? 'spine' : 'pelvis' });
  }
  for (const b of ['neck', 'chest', 'spine', 'pelvis']) {
    const vs = verts.filter((v) => v.bone === b);
    if (!vs.length) continue;
    const parts = vs.map((v) => ({ e: ellipsoid([0, v.y, v.z], [v.r, 0.0085, v.r * 0.8]), p: capsule([0, v.y, v.z - v.r * 0.6], [0, v.y - 0.008, v.z - v.r * 0.6 - 0.024], 0.0045),
      t: capsule([-v.r * 1.4, v.y, v.z - v.r * 0.5], [v.r * 1.4, v.y, v.z - v.r * 0.5], 0.0035) }));
    const ys = vs.map((v) => v.y);
    add(b, [[-0.05, Math.min(...ys) - 0.03, -0.12], [0.05, Math.max(...ys) + 0.02, 0.0]], (x, y, z) => {
      let d = 1;
      for (const q of parts) d = Math.min(d, smin(q.e(x, y, z), smin(q.p(x, y, z), q.t(x, y, z), 0.004), 0.005));
      return d;
    });
  }
  // rib cage and sternum
  const ribs = [];
  for (let k = 0; k < 12; k++) {
    const u = k / 11;
    const a = 0.075 + 0.07 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.62);
    const b = 0.07 + 0.026 * Math.sin(u * Math.PI * 0.7);
    ribs.push(ribSDF(1.405 - u * 0.255, a, b, 0.0048, k < 7 ? 1 : k < 10 ? 0.86 - (k - 7) * 0.05 : 0.5));
  }
  const sternum = roundCone([0, 1.405, 0.08], [0, 1.215, 0.095], 0.014, 0.008);
  add('chest', [[-0.16, 1.08, -0.1], [0.16, 1.45, 0.11]], (x, y, z) => {
    let d = sternum(x, y, z) + 0.004 * 0;
    d = Math.max(d, Math.abs(z - 0.088 - 0.07 * (1.405 - y)) - 0.004);
    for (const r of ribs) d = Math.min(d, r(x, y, z));
    return d;
  }, 0.0028);
  for (const s of [1, -1]) {
    const L = s > 0 ? 'L' : 'R';
    // collarbone and shoulder blade
    const cl = roundCone([0.018 * s, 1.425, 0.058], [0.158 * s, 1.432, 0.0], 0.0062, 0.0075);
    const sc = ellipsoid([0.095 * s, 1.32, -0.082], [0.052, 0.072, 0.005]);
    const spineOfScap = capsule([0.05 * s, 1.36, -0.085], [0.16 * s, 1.4, -0.06], 0.004);
    add('chest', [[s > 0 ? 0 : -0.19, 1.22, -0.11], [s > 0 ? 0.19 : 0, 1.46, 0.08]],
      (x, y, z) => Math.min(cl(x, y, z), smin(sc(x, y, z), spineOfScap(x, y, z), 0.008)));
    // upper arm: humerus with its round head and the elbow
    const J = (n) => JOINTS[n + L];
    const hum = roundCone([0.182 * s, 1.37, -0.005], [0.248 * s, 1.125, -0.024], 0.011, 0.008);
    const humHead = sphere([0.175 * s, 1.38, -0.004], 0.021);
    const elbow = ellipsoid([0.25 * s, 1.115, -0.025], [0.018, 0.011, 0.012]);
    add('upperArm' + L, [[s > 0 ? 0.14 : -0.29, 1.09, -0.06], [s > 0 ? 0.29 : -0.14, 1.41, 0.03]],
      (x, y, z) => smin(smin(hum(x, y, z), humHead(x, y, z), 0.012), elbow(x, y, z), 0.01));
    // forearm: radius and ulna
    const rad = roundCone([0.252 * s, 1.1, -0.014], [0.288 * s, 0.875, 0.032], 0.0065, 0.009);
    const uln = roundCone([0.248 * s, 1.1, -0.034], [0.282 * s, 0.872, 0.008], 0.0075, 0.0055);
    add('foreArm' + L, [[s > 0 ? 0.22 : -0.31, 0.85, -0.06], [s > 0 ? 0.31 : -0.22, 1.12, 0.06]],
      (x, y, z) => Math.min(rad(x, y, z), uln(x, y, z)));
    // hand: wrist, metacarpals, finger bones (inside the glass fingers), thumb
    const hb = [];
    for (const [z, len] of [[0.049, 0.07], [0.031, 0.079], [0.013, 0.074], [-0.004, 0.06]]) {
      const x0 = 0.293 * s;
      hb.push(capsule([0.29 * s, 0.858, 0.02 + (z - 0.02) * 0.4], [x0, 0.775, z], 0.0035));
      hb.push(capsule([x0, 0.768, z], [x0 + 0.002 * s, 0.772 - len * 0.55, z + 0.004], 0.0033));
      hb.push(capsule([x0 + 0.002 * s, 0.766 - len * 0.55, z + 0.005], [x0 - 0.002 * s, 0.776 - len, z + 0.011], 0.0028));
    }
    hb.push(capsule([0.289 * s, 0.85, 0.04], [0.29 * s, 0.8, 0.068], 0.0038));
    hb.push(capsule([0.29 * s, 0.794, 0.07], [0.292 * s, 0.772, 0.077], 0.0032));
    hb.push(ellipsoid([0.289 * s, 0.862, 0.024], [0.01, 0.009, 0.02]));
    add('hand' + L, [[s > 0 ? 0.26 : -0.32, 0.67, -0.03], [s > 0 ? 0.32 : -0.26, 0.88, 0.1]],
      (x, y, z) => { let d = 1; for (const f of hb) d = Math.min(d, f(x, y, z)); return d; }, 0.0024);
    // leg: femur (head, neck, shaft, knee), kneecap, tibia and fibula, foot
    const fem = roundCone([0.098 * s, 0.9, -0.004], [0.1 * s, 0.53, 0.008], 0.0135, 0.011);
    const femNeck = capsule([0.098 * s, 0.9, -0.004], [0.072 * s, 0.93, 0.0], 0.009);
    const femHead = sphere([0.068 * s, 0.932, 0.0], 0.02);
    const troch = sphere([0.112 * s, 0.905, -0.006], 0.014);
    const knee = ellipsoid([0.1 * s, 0.515, 0.008], [0.03, 0.02, 0.024]);
    add('thigh' + L, [[s > 0 ? 0.03 : -0.15, 0.48, -0.05], [s > 0 ? 0.15 : -0.03, 0.97, 0.05]],
      (x, y, z) => smin(smin(smin(fem(x, y, z), femNeck(x, y, z), 0.01), Math.min(femHead(x, y, z), troch(x, y, z)), 0.008), knee(x, y, z), 0.014));
    const pat = ellipsoid([0.1 * s, 0.505, 0.046], [0.016, 0.02, 0.007]);
    const tib = roundCone([0.1 * s, 0.49, 0.01], [0.102 * s, 0.1, -0.006], 0.0125, 0.0085);
    const tibTop = ellipsoid([0.1 * s, 0.49, 0.006], [0.028, 0.012, 0.022]);
    const fib = roundCone([0.12 * s, 0.47, -0.01], [0.118 * s, 0.085, -0.018], 0.005, 0.005);
    const ank = ellipsoid([0.104 * s, 0.075, -0.012], [0.02, 0.016, 0.024]);
    const heel = ellipsoid([0.104 * s, 0.045, -0.04], [0.016, 0.02, 0.024]);
    const toes = [];
    for (let k = 0; k < 5; k++) {
      const x = (0.086 + k * 0.009) * s, zt = 0.165 - k * 0.012 - (k > 0 ? 0.004 : 0);
      toes.push(capsule([0.104 * s, 0.055, 0.0], [x, 0.022, zt - 0.04], 0.004));
      toes.push(capsule([x, 0.022, zt - 0.036], [x, 0.016, zt], k === 0 ? 0.0058 : 0.0038));
    }
    add('shin' + L, [[s > 0 ? 0.06 : -0.15, 0.06, -0.05], [s > 0 ? 0.15 : -0.06, 0.53, 0.065]],
      (x, y, z) => Math.min(pat(x, y, z), smin(smin(tib(x, y, z), tibTop(x, y, z), 0.012), fib(x, y, z), 0.005)), 0.0034);
    add('foot' + L, [[s > 0 ? 0.06 : -0.15, 0.0, -0.07], [s > 0 ? 0.15 : -0.06, 0.1, 0.18]],
      (x, y, z) => { let d = smin(ank(x, y, z), heel(x, y, z), 0.012); for (const f of toes) d = smin(d, f(x, y, z), 0.004); return d; }, 0.0026);
  }
  // skull: the cranium (a shell), the eye sockets with their rims, cheekbones and their arches, the upper jaw with the
  // nose opening, the lower jaw, and two rows of teeth
  {
    const cran = ellipsoid([0, 1.642, -0.014], [0.069, 0.087, 0.087]);
    const orbits = [1, -1].map((s) => sphere([0.03 * s, 1.613, 0.072], 0.0175));
    const rims = [1, -1].map((s) => sphere([0.03 * s, 1.613, 0.07], 0.0172));
    const cheek = [1, -1].map((s) => ellipsoid([0.044 * s, 1.596, 0.058], [0.012, 0.009, 0.009]));
    const arch = [1, -1].map((s) => capsule([0.05 * s, 1.597, 0.05], [0.066 * s, 1.6, -0.006], 0.0042));
    const maxilla = ellipsoid([0, 1.578, 0.064], [0.029, 0.02, 0.018]);
    const nasal = ellipsoid([0, 1.594, 0.083], [0.0085, 0.013, 0.012]);
    const nbone = roundCone([0, 1.628, 0.079], [0, 1.607, 0.088], 0.004, 0.0035);
    const jaw = [];
    for (const s2 of [1, -1]) {
      jaw.push(capsule([0.012 * s2, 1.534, 0.072], [0.05 * s2, 1.547, 0.008], 0.0055));
      jaw.push(capsule([0.05 * s2, 1.547, 0.008], [0.055 * s2, 1.588, -0.008], 0.0055));
    }
    jaw.push(ellipsoid([0, 1.534, 0.074], [0.014, 0.009, 0.007]));
    const teeth = [];
    for (let k = 0; k < 14; k++) {
      const a = (k / 13 - 0.5) * 2.5;
      const x = Math.sin(a) * 0.024, z = 0.081 - (1 - Math.cos(a)) * 0.03;
      const w = Math.abs(a) < 0.35 ? 0.0028 : 0.0034;
      teeth.push(capsule([x, 1.5705, z], [x, 1.5625, z + 0.001], w));
      teeth.push(capsule([x * 0.96, 1.5565, z - 0.002], [x * 0.96, 1.5495, z - 0.002], w * 0.9));
    }
    add('head', [[-0.085, 1.52, -0.11], [0.085, 1.735, 0.1]], (x, y, z) => {
      let d = Math.abs(cran(x, y, z)) - 0.0032;
      d = Math.max(d, 1.592 - y + 0.25 * Math.max(0, -z));          // open underneath
      for (const o of orbits) d = smax(d, -o(x, y, z), 0.003);
      for (const r of rims) d = Math.min(d, Math.max(Math.abs(r(x, y, z)) - 0.0026, 0.074 - z));
      for (let i = 0; i < 2; i++) d = smin(d, Math.min(cheek[i](x, y, z), arch[i](x, y, z)), 0.006);
      d = smin(d, smax(maxilla(x, y, z), -nasal(x, y, z), 0.003), 0.006);
      d = Math.min(d, nbone(x, y, z));
      for (const j of jaw) d = smin(d, j(x, y, z), 0.004);
      for (const t of teeth) d = Math.min(d, t(x, y, z));
      return d;
    }, 0.0017);
  }
  // pelvis: two wings (shells), the sacrum, the sockets and the pubic arch
  const bowl = ellipsoid([0, 0.985, -0.018], [0.122, 0.07, 0.066]);
  const sac = roundCone([0, 1.0, -0.06], [0, 0.9, -0.05], 0.03, 0.012);
  const pub = capsule([-0.04, 0.89, 0.045], [0.04, 0.89, 0.045], 0.009);
  const rings = [1, -1].map((s) => ellipsoid([0.065 * s, 0.9, 0.02], [0.038, 0.032, 0.03]));
  add('pelvis', [[-0.15, 0.85, -0.1], [0.15, 1.07, 0.08]], (x, y, z) => {
    let shell = Math.abs(bowl(x, y, z)) - 0.0045;
    shell = Math.max(shell, y - 1.045 - 0.04 * Math.abs(x) * 0);
    shell = Math.max(shell, 0.945 - y + 0.25 * Math.max(0, z));
    shell = Math.max(shell, -(Math.abs(x) - 0.05 + Math.max(0, z) * 0.6) - (z > 0.0 ? 0 : 1));
    let d = smin(shell, sac(x, y, z), 0.01);
    d = smin(d, pub(x, y, z), 0.008);
    return d;
  });
  return G;
}

const BONE_VS = /* glsl */`
  varying vec3 vN, vV, vR, vW;
  void main(){ vR = position; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w; }`;
const BONE_FS = /* glsl */`
  uniform vec3 uCol; uniform float uAlpha, uSolid; uniform vec4 uHot;       // uHot: a glowing joint (world xyz, strength)
  varying vec3 vN, vV, vR, vW;
  float hb(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float nb(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(hb(i), hb(i + vec3(1,0,0)), f.x), mix(hb(i + vec3(0,1,0)), hb(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(hb(i + vec3(0,0,1)), hb(i + vec3(1,0,1)), f.x), mix(hb(i + vec3(0,1,1)), hb(i + vec3(1,1,1)), f.x), f.y), f.z); }
  void main(){
    vec3 N = normalize(vN), V = normalize(vV);
    float ndv = abs(dot(N, V)), f = pow(1. - ndv, 2.);
    float key = max(dot(N, normalize(vec3(-0.4, 0.8, 0.6))), 0.);
    float grain = 0.75 + 0.4 * nb(vR * vec3(260., 60., 260.)) + 0.2 * nb(vR * 60.);
    vec3 c = uCol * mix(0.11 + 0.34 * key + 0.75 * f, 0.10 + 0.85 * key + 0.3 * f, uSolid) * grain;
    vec3 d = vW - uHot.xyz; c += vec3(1., 0.82, 0.62) * uHot.w * exp(-dot(d, d) / 0.0016) * (0.5 + 1.2 * f);
    gl_FragColor = vec4(c * uAlpha, 1.);
  }`;

/** The skeleton, one merged mesh per bone of the glass figure. `solid` 0..1 turns the glow into shaded ivory. */
export function buildAnatomy(B) {
  const boneU = { uCol: { value: new THREE.Color('#F2E2CC') }, uAlpha: { value: 0.5 }, uSolid: { value: 0 }, uHot: { value: new THREE.Vector4(0, 0, 0, 0) } };
  const boneMat = new THREE.ShaderMaterial({ uniforms: boneU, vertexShader: BONE_VS, fragmentShader: BONE_FS,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const preMat = new THREE.ShaderMaterial({ vertexShader: BONE_VS, fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }', colorWrite: false, transparent: true });
  const byBone = {};
  for (const g of boneGroups()) (byBone[g.bone] = byBone[g.bone] || []).push(meshSDF(g.fn, g.box, g.h));
  const bones = [];
  for (const [bone, geos] of Object.entries(byBone)) {
    const m = new THREE.Mesh(mergeGeometries(geos), boneMat); m.renderOrder = 4; m.frustumCulled = false;
    const j = JOINTS[bone], holder = new THREE.Group(); holder.position.set(-j[0], -j[1], -j[2]); holder.add(m); B.bones[bone].add(holder);
    m.name = bone; bones.push(m);
    const pre = new THREE.Mesh(m.geometry, preMat); pre.renderOrder = 3.5; pre.frustumCulled = false; m.add(pre);        // only the nearest bone shows
  }
  return { boneU, boneMat, bones };
}

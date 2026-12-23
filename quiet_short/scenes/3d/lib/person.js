// scenes/3d/lib/person.js -- dressed people on the same skeleton as the glass figure (lib/body.js), so both share one
// set of poses: a knitted sweater, trousers, shoes and hands are each their own closed distance-field mesh wrapped round
// the body (clean hems and cuffs, skin that runs on inside them), skinned together; the head is the sculpted hero head
// (lib/head.js: a man's or a woman's own face, hair and living eyes).
//   const kit = buildPersonKit();  const p = kit.make({ woman, sweater, trousers, shoe, skin, hair, iris, narrow });
//   pose with sitPose(p, t, {...}) or pose(p, t, { walk, phase }); p.fade(o) fades the whole person
import * as THREE from 'three';
import { PARTS, JOINTS, BONES, skinWeights, makeSkeleton, mergeGeos } from './body.js';
import { ellipsoid, roundCone, smin, smax, meshSDF } from './sdf.js';
import { patch, vnoise } from './common.js';
import { buildHead } from './head.js';
import { SH, SHELL_GLSL } from './chamber.js';

const NECK = 1.478;
const has = (names) => PARTS.filter((p) => names.some((n) => p.bone.startsWith(n)));
const trunk = has(['chest', 'spine', 'pelvis', 'upperArm', 'thigh']), arms = has(['upperArm', 'foreArm']), legs = has(['pelvis', 'thigh', 'shin', 'spine']), hands = has(['hand', 'foreArm']), feet = has(['foot']);
const U = (L, soft = 1) => (x, y, z) => { let d = 1e9; for (const p of L) d = smin(d, p.f(x, y, z), Math.max(p.k * soft, 0.012)); return d; };
const waistF = U(has(['chest', 'spine', 'pelvis', 'thigh']), 1.15), trunkF = U(trunk, 1.15), armF = U(arms, 1.15), legF = U(legs, 1.4), handF = U(hands), footF = U(feet, 1.3);
const n2 = (a, b) => vnoise(a + 50, b + 50) - 0.5, bell = (y, c, w) => Math.exp(-(((y - c) / w) ** 2));
/** a sharp-topped, soft-bottomed fold: broken, wandering ridges rather than regular rings */
const fold = (u, v) => { const w = vnoise(u + 50 + 0.8 * n2(v * 1.7, u * 0.6), v + 31), r = 1 - Math.abs(2 * w - 1); return r * r - 0.33; };

const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function sweater(x, y, z) {
  const b0 = trunkF(x, y, z), b1 = armF(x, y, z), base = smin(b0, b1, 0.002 + 0.045 * sst(1.16, 1.3, y));      // sleeves join the body only at the armpit
  if (base > 0.05) return base;
  const ax = Math.abs(x), s = Math.sign(x), edge = 0.165 + 0.045 * sst(1.15, 1.0, y), onArm = y < 1.16 && b1 < waistF(x, y, z), wa = y < 1.16 ? (onArm ? 1 : 0) : sst(edge - 0.012, edge + 0.018, ax) * sst(1.42, 1.3, y);
  let ta = 0, tb = 0;
  if (wa > 0) { const ang = Math.atan2(z, ax - 0.235);
    ta = 0.0115 + 0.0075 * fold(y * 30 + ang * 0.7 * s, ang * 0.55 + 3 * s) * (bell(y, 1.11, 0.075) + 0.75 * bell(y, 0.97, 0.05)) + 0.004 * n2(y * 18, ang * 1.4 + s);
    ta -= 0.0095 * sst(1.12, 1.27, y); ta -= (ta - 0.002) * 0.9 * bell(y, 1.11, 0.045) * sst(0.1, 0.8, Math.sin(ang)); const cuff = sst(0.947, 0.935, y); ta = ta * (1 - cuff) + 0.0085 * cuff; }
  if (wa < 1) { const ang = Math.atan2(x, z);
    tb = 0.0125 + 0.008 * n2(x * 11 + y * 7, y * 13 - x * 5) * sst(1.42, 1.25, y);
    tb += 0.008 * fold(y * 19 + ax * 7 + n2(x * 6, 3), ang * 0.8) * bell(y, 0.985, 0.06);                // bunched above the hem
    tb += 0.006 * fold((ax - 0.08) * 26 - y * 17, y * 5 + s) * bell(y, 1.29, 0.07) * bell(ax, 0.14, 0.045); // drawn from the armpit
    const hem = sst(0.935, 0.917, y); tb = tb * (1 - hem) + 0.019 * hem;
    tb -= 0.0035 * sst(1.32, 1.42, y); }
  let d = base - (ta * wa + tb * (1 - wa));
  d = smax(d, y - (NECK - 0.018 + 0.25 * Math.max(0, -z) - 0.12 * Math.max(0, z)), 0.006);
  return smax(d, (onArm && y < 1.1 ? 0.892 : 0.872) - y, 0.007);
}
const collar = (x, y, z) => { const q = Math.sqrt((x / 0.059) ** 2 + ((z + 0.014) / 0.063) ** 2) - 1, yy = y - (NECK - 0.016 + 0.25 * Math.max(0, -z) - 0.2 * Math.max(0, z)); return Math.sqrt((q * 0.058) ** 2 + (yy * 0.75) ** 2) - 0.0105; };
const nape = ellipsoid([0, NECK - 0.045, -0.052], [0.072, 0.05, 0.042]);
const jumper = (x, y, z) => smin(smin(sweater(x, y, z), nape(x, y, z), 0.02), collar(x, y, z), 0.004);
function trousers(x, y, z) {
  const s = x < 0 ? -1 : 1;
  const base = smin(legF(x, y, z), roundCone([0.098 * s, 0.86, 0], [0.104 * s, 0.03, -0.008], 0.084, 0.0655)(x, y, z), 0.03);
  if (base > 0.06) return base;
  const ax = Math.abs(x), ang = Math.atan2(z, ax - 0.1);
  let t = 0.0085 + 0.0075 * fold(y * 22 + ang * 0.8, ang * 0.5 + 5 * s) * (bell(y, 0.5, 0.085) + 0.9 * bell(y, 0.14, 0.05)) + 0.007 * n2(y * 10, x * 24 + z * 16);
  t -= 0.0105 * sst(0.85, 0.89, y);                                                             // slim under the sweater
  t += 0.009 * fold(y * 20 - ax * 16, ang * 0.7 + s) * bell(y, 0.88, 0.06) * (z > -0.02 ? 1 : 0.4);        // across the lap
  t += 0.0035 * bell(ax, 0.1, 0.006) * (z > 0 ? 1 : 0.5) * (y < 0.8 ? 1 : 0);                            // a pressed crease
  const d = smax(base - t, -Math.max(ax - 0.0045, y - 0.8), 0.01);                                          // two legs, not one web
  return smax(smax(d, y - 0.985, 0.006), 0.072 - y, 0.004);
}
function shoe(x, y, z) {
  let d = footF(x, y, z) - 0.0095; const s = Math.sign(x);
  d = smin(d, roundCone([0.104 * s, 0.05, -0.02], [0.107 * s, 0.032, 0.14], 0.042, 0.032)(x, y, z), 0.03);
  return Math.max(smax(d, y - 0.095, 0.01), 0.014 - y);
}
function sole(x, y, z) { const s = Math.sign(x); return smax(Math.max(ellipsoid([0.106 * s, 0.0, 0.055], [0.052, 0.5, 0.142])(x, y, z), -y), y - 0.021, 0.003); }
const wrist = (x, y, z) => smax(handF(x, y, z), y - 0.955, 0.004);

const VH = 'attribute float aReg; varying float vReg; varying vec3 vRest; varying vec3 vWP; varying vec3 vWN;';
function cloth(cols) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0 });
  patch(m, {
    uniforms: { ...SH, uC: { value: cols.map((c) => new THREE.Color(c)) } }, vHead: VH,
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vReg = aReg; vRest = position;', '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: `varying float vReg; varying vec3 vRest; varying vec3 vWP; varying vec3 vWN; uniform vec3 uC[5]; float gR = 0.9, gSkin = 0., gH = 0.; ${SHELL_GLSL}
      vec3 clothBump(vec3 sp, vec3 sn, vec2 dH, float fd) { vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 R1 = cross(sy, sn), R2 = cross(sn, sx); float det = dot(sx, R1) * fd; vec3 g = sign(det) * (dH.x * R1 + dH.y * R2); return normalize(abs(det) * sn - g); }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { float r = vReg; vec3 p = vRest; vec3 c; float fw = length(fwidth(p));
          if (r < 0.5) { gSkin = 1.; c = uC[0] * (0.92 + 0.12 * vnoise3(p * 700.)); c *= mix(vec3(1.), vec3(1.06, 0.84, 0.78), 0.5 * vnoise3(p * 38.) + 0.35 * (1. - smoothstep(0.7, 0.78, p.y))); gR = 0.52;
          } else if (r < 1.5) {                                   // knit: columns of little V stitches, ribs at hem, cuff and collar; they melt into an even wool when too small to draw
            bool arm = abs(p.x) > 0.17 + 0.045 * smoothstep(1.15, 1., p.y) && p.y < 1.36; float a = atan(p.x - (arm ? sign(p.x) * 0.235 : 0.), p.z); float rad = arm ? 20. : 58.;
            float u = a * rad, v = p.y * 215. + abs(fract(u) - .5) * 1.4; float st = smoothstep(0.05, 0.5, abs(fract(v) - .5)) * smoothstep(0.02, 0.35, 0.5 - abs(fract(u) - .5));
            float rib = max(1. - smoothstep(arm ? 0.936 : 0.917, arm ? 0.94 : 0.922, p.y), smoothstep(1.449, 1.453, p.y + 0.25 * min(p.z, 0.) + 0.15 * max(p.z, 0.))); st = mix(st, smoothstep(0.08, 0.45, abs(fract(u * 1.15) - .5)), rib);
            float k = 1. - smoothstep(0.0003, 0.0009, fw); st = mix(0.55, st, k); gH = st * 0.0006 * k * k + 0.0016 * vnoise3(p * 55.);
            c = uC[1] * (0.74 + 0.34 * st) * (0.92 + 0.16 * vnoise3(p * 24.)); gR = 0.95;
          } else if (r < 2.5) { float k = 1. - smoothstep(0.0009, 0.002, fw); float tw = mix(0.5, 0.5 + 0.5 * sin((p.x + p.y * 0.9 + p.z) * 1700.), k); gH = 0.0018 * vnoise3(p * vec3(40., 60., 40.)); c = uC[2] * (0.86 + 0.12 * tw) * (0.86 + 0.28 * vnoise3(p * 30.)); gR = 0.88; }
          else if (r < 3.5) { c = uC[3] * (0.8 + 0.35 * vnoise3(p * 60.)); gR = 0.36; float w = abs(p.y - 0.03); c *= 0.75 + 0.25 * smoothstep(0., 0.003, w); } else { c = uC[4]; gR = 0.8; }
          diffuseColor.rgb = c; }`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = gR;',
      '#include <normal_fragment_maps>': '#include <normal_fragment_maps>\n normal = clothBump(-vViewPosition, normal, vec2(dFdx(gH), dFdy(gH)), faceDirection);',
      '#include <opaque_fragment>': `outgoingLight += diffuseColor.rgb * uShellCol * shellAt(vWP, vWN) * 1.6;
        { float f = pow(1. - max(dot(normal, normalize(vViewPosition)), 0.), 2.5); outgoingLight += diffuseColor.rgb * f * (gSkin > .5 ? vec3(0.5, 0.2, 0.12) : vec3(0.55)) * (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse); }   // wool's soft bright edge
        #include <opaque_fragment>`,
    },
  });
  return m;
}

export function buildPersonKit({ h = 0.0056 } = {}) {
  const B3 = (x, y0, y1, z0, z1) => [[-x, y0, z0], [x, y1, z1]];
  const parts = [[jumper, B3(0.35, 0.86, NECK + 0.03, -0.17, 0.17), h, 1], [trousers, B3(0.24, 0.06, 1.0, -0.17, 0.16), h, 2], [shoe, B3(0.18, 0, 0.11, -0.11, 0.21), 0.0042, 3], [sole, B3(0.18, -0.008, 0.03, -0.11, 0.21), 0.0042, 4], [wrist, [[0.2, 0.67, -0.06], [0.34, 0.97, 0.12]], 0.0032, 0], [wrist, [[-0.34, 0.67, -0.06], [-0.2, 0.97, 0.12]], 0.0032, 0]];
  const gs = parts.map(([f, b, hh]) => meshSDF(f, b, hh)), geo = mergeGeos(gs), reg = new Float32Array(geo.attributes.position.count); let o = 0;
  gs.forEach((g, i) => { const n = g.attributes.position.count; reg.fill(parts[i][3], o, o + n); o += n; });
  geo.setAttribute('aReg', new THREE.BufferAttribute(reg, 1)); skinWeights(geo, true);
  function make({ woman = false, sweater: sw = '#E4D8C6', trousers: tr = '#4A3528', shoe: sh = '#3A2416', soleC = '#1C120C', skin = '#D9A982', hair = '#2E1C12', iris = '#6B4A30', narrow = woman ? 0.82 : 0.86, size = woman ? 0.95 : 1, bob = 0.045 } = {}) {
    const { bones, skeleton } = makeSkeleton(), root = new THREE.Group(); root.add(bones.pelvis);
    const mat = cloth([skin, sw, tr, sh, soleC]);
    const m = new THREE.SkinnedMesh(geo, mat); m.bind(skeleton, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; root.add(m);
    for (const s of ['L', 'R']) { bones['upperArm' + s].position.x *= narrow; bones['upperArm' + s].position.y -= 0.014; }   // sloping shoulders
    root.scale.setScalar(size);
    const head = buildHead({ woman, skin, hair, iris, stubble: 0, full: 1, bob, hide: ['moust'], res: 0.0026, fine: 0.0009 });
    head.group.rotation.y = -Math.PI / 2; head.group.scale.setScalar(woman ? 0.9 : 0.925); head.group.position.set(0, 1.464 - JOINTS.head[1], -0.002); bones.head.add(head.group);
    const restQ = Object.fromEntries(BONES.map((b) => [b, bones[b].quaternion.clone()])), mats = [mat, ...head.group.children.map((c) => c.material)], hairM = head.group.children[1].material;
    root.visible = false;
    return { root, bones, mesh: m, head, mat, lungPivot: new THREE.Group(), mats: { u: { uBreath: { value: 0 } } }, look: head.look,
      fade(op) { root.visible = op > 0.003; const tr2 = op < 0.997; for (const q of mats) { if (q !== hairM && q.transparent !== tr2) { q.transparent = tr2; q.needsUpdate = true; } q.opacity = op; } },
      resetPose() { for (const b of BONES) bones[b].quaternion.copy(restQ[b]); bones.pelvis.position.set(...JOINTS.pelvis); } };
  }
  return { make, geo };
}

// scenes/3d/lib/hiker.js -- a walker's lower legs: leather hiking boots (lugged rubber sole, toe rand, stitched
// panels, padded collar, laces) and jeans to the knee, with a slow-motion walk. Boots are meshed from distance
// fields; the gait is keyframed per foot (heel strike, roll, toe-off, swing) and the legs follow by two-bone IK.
import * as THREE from 'three';
import { patch, mulberry } from './common.js';
import { ellipsoid, roundCone, capsule, smin, meshSDF } from './sdf.js';
import { taperTube, mergeGeos } from './trees.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// boot space: x forward (toe), y up (sole at 0), z to the side; heel at x ~ -0.06, toe at x ~ 0.245
function bootSDF() {
  const foot2 = (x, z) => {
    const h = Math.sqrt((x / 0.05) ** 2 + (z / 0.041) ** 2) - 1;
    const f = Math.sqrt(((x - 0.15) / 0.098) ** 2 + ((z - 0.004) / 0.052) ** 2) - 1;
    return smin(h * 0.045, f * 0.05, 0.05);
  };
  const forefoot = ellipsoid([0.148, 0.05, 0.003], [0.094, 0.043, 0.049]);
  const instep = capsule([0.085, 0.062, 0], [0.025, 0.135, 0], 0.046);
  const heel = ellipsoid([0.002, 0.072, 0], [0.056, 0.07, 0.045]);
  const shaft = roundCone([0.014, 0.1, 0], [0.03, 0.188, 0], 0.051, 0.049);
  const collar = ellipsoid([0.026, 0.184, 0], [0.052, 0.022, 0.05]);
  return (x, y, z) => {
    const d2 = foot2(x, z) - 0.006, dy = Math.abs(y - 0.0175) - 0.0175;
    const sole = Math.hypot(Math.max(d2, 0), Math.max(dy, 0)) + Math.min(Math.max(d2, dy), 0) - 0.004;
    let up = smin(forefoot(x, y, z), instep(x, y, z), 0.03);
    up = smin(up, heel(x, y, z), 0.03); up = smin(up, shaft(x, y, z), 0.025); up = smin(up, collar(x, y, z), 0.012);
    up = Math.max(up, 0.03 - y);                 // the upper sits on the sole
    return smin(sole, up, 0.006);
  };
}

let BOOT_GEO = null;
function bootGeo() {
  if (BOOT_GEO) return BOOT_GEO;
  BOOT_GEO = meshSDF(bootSDF(), [[-0.075, -0.004, -0.07], [0.26, 0.22, 0.07]], 0.0032);
  return BOOT_GEO;
}

function bootMaterial(leather = '#7A4B2A') {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  patch(mat, {
    uniforms: { uLeather: { value: new THREE.Color(leather) }, uMud: { value: 0.35 } },
    vHead: 'varying vec3 vBP;', fHead: 'varying vec3 vBP; uniform vec3 uLeather; uniform float uMud;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvBP = position;' },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec3 p = vBP;
        float n = vnoise(p.xz * 180. + p.y * 60.), n2 = vnoise(p.xy * 420.);
        // nubuck leather with a darker scuffed toe; panels separated by stitch lines
        vec3 lea = uLeather * (0.82 + 0.3 * n) * mix(1.0, 0.7, smoothstep(0.17, 0.235, p.x) * smoothstep(0.09, 0.05, p.y));
        float panel = abs(p.y - (0.055 + 0.6 * max(p.x - 0.04, 0.) * max(p.x - 0.04, 0.))) ;   // a sweeping side panel
        vec3 c = lea;
        c = mix(c, uLeather * 0.55, smoothstep(0.004, 0.0, abs(panel - 0.012)) * step(p.x, 0.2));
        float stitch = smoothstep(0.0012, 0.0, abs(panel - 0.006)) * step(0.5, fract(p.x * 220.)) * step(p.x, 0.2);
        c = mix(c, vec3(0.85, 0.72, 0.45), stitch * 0.8);
        // collar padding (dark fabric) and the pull loop
        c = mix(c, vec3(0.09, 0.075, 0.07) * (0.8 + 0.4 * n2), smoothstep(0.168, 0.176, p.y));
        // toe rand and sole: dark rubber, lugs on the sole's side
        float rand = smoothstep(0.155, 0.175, p.x) * smoothstep(0.07, 0.055, p.y);
        c = mix(c, vec3(0.12, 0.10, 0.09), rand * 0.9);
        float sole = smoothstep(0.036, 0.031, p.y);
        float lug = step(0.5, fract(atan(p.z, p.x - 0.09) * 9.)) * smoothstep(0.012, 0.02, p.y);
        vec3 rub = mix(vec3(0.06, 0.055, 0.05), vec3(0.13, 0.12, 0.11), lug * 0.6 + 0.2 * n2);
        c = mix(c, rub, sole);
        // mid-sole band (lighter)
        c = mix(c, vec3(0.32, 0.27, 0.2), smoothstep(0.002, 0.0, abs(p.y - 0.033)) * 0.8);
        // dried mud on the welt and sole
        float mud = smoothstep(0.55, 0.75, vnoise(p.xz * 60. + p.y * 30.)) * smoothstep(0.075, 0.02, p.y) * uMud;
        c = mix(c, vec3(0.2, 0.14, 0.09), mud);
        diffuseColor.rgb *= c;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.62, 0.9, smoothstep(0.036, 0.031, vBP.y));`,
    },
  });
  mat.customProgramCacheKey = () => 'boot1';
  return mat;
}

function laceGeo() {
  // laces zig-zag across the instep between eyelet pairs (boot space)
  const geos = [];
  const eyelets = [];
  for (let i = 0; i < 6; i++) {
    const u = i / 5;
    const x = 0.13 - 0.105 * u, y = 0.085 + 0.095 * u * (0.85 + 0.15 * u);
    const half = 0.026 + 0.004 * u;
    eyelets.push([V3(x, y, -half), V3(x, y, half)]);
  }
  for (let i = 0; i < 5; i++) {
    for (const [a, b] of [[eyelets[i][0], eyelets[i + 1][1]], [eyelets[i][1], eyelets[i + 1][0]]]) {
      const pts = []; for (let k = 0; k <= 8; k++) { const u = k / 8; const p = a.clone().lerp(b, u); p.y += 0.012 * Math.sin(Math.PI * u) + 0.004; p.x += 0.002 * Math.sin(Math.PI * u); pts.push(p); }
      geos.push(taperTube(pts, pts.map(() => 0.0028), { radial: 6 }));
    }
  }
  // the bow
  for (const s of [-1, 1]) {
    const c = V3(0.03, 0.188, 0), pts = [];
    for (let k = 0; k <= 12; k++) { const a = k / 12 * Math.PI * 2; pts.push(V3(c.x + 0.012 * Math.sin(a) + 0.008, c.y + 0.008 + 0.006 * (1 - Math.cos(a)), c.z + s * (0.022 * (1 - Math.cos(a)) * 0.5 + 0.004))); }
    geos.push(taperTube(pts, pts.map(() => 0.0026), { radial: 6 }));
  }
  const g = mergeGeos(geos);
  const mm = [];
  for (const [a, b] of eyelets) for (const p of [a, b]) {
    const t = new THREE.TorusGeometry(0.0045, 0.0017, 6, 12); t.rotateY(Math.PI / 2); t.translate(p.x, p.y + 0.002, p.z);
    mm.push(t.toNonIndexed());
  }
  return { lace: g, eyelets: mm };
}

function denimMaterial() {
  // indigo twill with a fabric sheen; uv: x = around the leg (0.25 inseam/outseam side, 0.75 the other side), y = metres
  // along the shin (shin: -0.09 hem .. 0.49 knee) or 1 + metres along the thigh (thigh: 0.95 .. 1.45)
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.86, sheen: 0.55, sheenRoughness: 0.6, sheenColor: new THREE.Color('#566a92') });
  patch(mat, {
    vHead: 'varying vec2 vDU;', fHead: `varying vec2 vDU;
      float creaseH(vec2 uv, out float seam){
        float a = uv.x * 6.2832, thigh = step(0.8, uv.y), y = uv.y - thigh;
        float sd = min(abs(uv.x - 0.25), abs(uv.x - 0.75)) * 6.2832 * 0.064;           // arc distance to a side seam (m)
        seam = exp(-sd * sd / (0.0024 * 0.0024));
        float soft = 0.55 * vnoise(vec2(a * 1.3 + y * 6., y * 26. + thigh * 7.)) + 0.3 * vnoise(vec2(a * 2.6, y * 55. + 3.)) + 0.1 * vnoise(vec2(a * 5., y * 140.));
        float stack = (1. - thigh) * smoothstep(0.13, -0.02, y);
        float knee = (1. - thigh) * smoothstep(0.34, 0.46, y) + thigh * smoothstep(0.08, -0.03, y);
        float back = pow(max(-cos(a), 0.), 1.5);
        float hem = (1. - thigh) * smoothstep(-0.064, -0.069, y);
        return soft * 0.35 + stack * 0.55 * (0.5 + 0.5 * sin(y * 170. + 2.2 * sin(a * 2.) + 3. * soft))
             + knee * back * 0.6 * (0.5 + 0.5 * sin(y * 210. + 1.5 * sin(a * 3.)))
             + 0.25 * seam + 0.35 * hem;
      }`,
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvDU = uv;' },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float seam; float hf = creaseH(vDU, seam);
        float thigh = step(0.8, vDU.y), y = vDU.y - thigh;
        float tw = step(0.5, fract(vDU.x * 520. + vDU.y * 600.));
        float sl = vnoise(vec2(vDU.x * 60., vDU.y * 1200.));
        vec3 c = mix(vec3(0.055, 0.085, 0.16), vec3(0.13, 0.18, 0.29), 0.3 * tw + 0.5 * sl);
        c = mix(c, vec3(0.26, 0.32, 0.42), smoothstep(0.62, 0.95, hf) * 0.55);                       // wear on the ridges of folds
        c = mix(c, vec3(0.3, 0.36, 0.46), smoothstep(0.7, 0.95, vnoise(vec2(vDU.x * 3., y * 18. + thigh * 5.))) * 0.3);
        // topstitching: two rows of gold thread beside each side seam, and round the hem
        float sd = min(abs(vDU.x - 0.25), abs(vDU.x - 0.75)) * 6.2832 * 0.064;
        float row = smoothstep(0.0007, 0.0002, abs(sd - 0.0035)) + smoothstep(0.0007, 0.0002, abs(sd - 0.0062));
        float hemRow = (1. - thigh) * smoothstep(0.0008, 0.0002, abs(y + 0.078));
        float dash = step(0.38, fract(vDU.y * 330.)), dashA = step(0.38, fract(vDU.x * 6.2832 * 0.064 * 330.));
        c = mix(c, vec3(0.78, 0.52, 0.2), clamp(row * dash + hemRow * dashA, 0., 1.) * 0.9 * (1. - (1. - thigh) * step(0.55, y)));
        c *= 1. - 0.25 * seam;
        c = mix(c, vec3(0.2, 0.15, 0.1), (1. - thigh) * smoothstep(-0.03, -0.09, y) * 0.35);     // dusty hem
        diffuseColor.rgb *= c;`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
      { float seam; float h = creaseH(vDU, seam);
        vec3 vp = -vViewPosition; vec3 dpx = dFdx(vp), dpy = dFdy(vp); float dhx = dFdx(h), dhy = dFdy(h);
        vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
        normal = normalize(abs(det) * normal - sign(det) * (dhx * r1 + dhy * r2) * 0.0095); }`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
      roughnessFactor = 0.84;`,
      // backlight catching the cloth's edge (the sun is behind the walker)
      '#include <lights_fragment_end>': `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          { vec3 V = normalize(vViewPosition), L = directionalLights[0].direction;
            float rim = pow(1. - clamp(dot(normal, V), 0., 1.), 4.) * clamp(dot(-V, L), 0., 1.);
            reflectedLight.directDiffuse += directionalLights[0].color * rim * (diffuseColor.rgb * 0.9 + vec3(0.02, 0.025, 0.035)); }
        #endif`,
    },
  });
  mat.customProgramCacheKey = () => 'denim3';
  return mat;
}

/** A cloth tube along +y: r(y, a) gives the radius at height y and angle a (a = 0 forward, pi back); smooth normals. */
function clothTube(y0, y1, n, radial, rFn, uvY = 0) {
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const y = y0 + (y1 - y0) * i / n;
    for (let j = 0; j <= radial; j++) {
      const a = (j / radial) * Math.PI * 2, r = rFn(y, a);
      pos.push(Math.cos(a) * r, y, -Math.sin(a) * r); uv.push(j / radial, y + uvY);
    }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  g.computeVertexNormals();
  const nr = g.attributes.normal;                       // weld the normals across the uv seam
  for (let i = 0; i <= n; i++) { const a = i * (radial + 1), b = a + radial; const x = nr.getX(a) + nr.getX(b), y = nr.getY(a) + nr.getY(b), z = nr.getZ(a) + nr.getZ(b), l = Math.hypot(x, y, z); nr.setXYZ(a, x / l, y / l, z / l); nr.setXYZ(b, x / l, y / l, z / l); }
  return g;
}
const bump = (x, a, b, c, d) => Math.min(Math.max((x - a) / (b - a), 0), 1) * Math.min(Math.max((d - x) / (d - c), 0), 1);
function legGeo() {
  // shin space: ankle at origin, knee at +y 0.45; straight-leg jeans: the calf fills the back, the knee pushes the front,
  // the fabric stacks in folds over the boot and flares into a hem round the collar
  return clothTube(-0.09, 0.452, 90, 48, (y, a) => {
    const fwd = Math.cos(a), back = Math.max(-fwd, 0);
    let r = 0.06;
    r += 0.013 * Math.pow(Math.min(Math.max((0.05 - y) / 0.13, 0), 1), 1.3);                    // flare over the boot collar
    r += 0.011 * Math.pow(back, 1.3) * Math.sin(Math.PI * Math.min(Math.max((y - 0.08) / 0.3, 0), 1));   // calf
    r += 0.006 * Math.pow(back, 1.2) * bump(y, -0.03, 0.02, 0.08, 0.13);                       // room for the boot's collar
    r += 0.004 * Math.pow(Math.max(fwd, 0), 3) * bump(y, 0.38, 0.44, 0.47, 0.5);                // kneecap
    r -= 0.002 * Math.abs(Math.sin(a)) * bump(y, 0.1, 0.2, 0.35, 0.42);                          // the leg is a little flatter side to side
    const st = Math.min(Math.max((0.13 - y) / 0.15, 0), 1);
    r += 0.0055 * st * Math.sin(y * 170 + 2.2 * Math.sin(a * 2) + 1.3 * Math.sin(a * 5 + y * 30));   // stacked folds
    r -= 0.003 * Math.pow(back, 2) * bump(y, 0.34, 0.4, 0.46, 0.49) * (0.5 + 0.5 * Math.sin(y * 210 + 1.5 * Math.sin(a * 3)));   // behind the knee
    r += 0.002 * Math.sin(a * 3 + y * 9) * Math.sin(y * 23);                                     // soft drape
    if (y < -0.072) r -= 0.004 * (1 - Math.cos(Math.PI * Math.min(1, (-0.072 - y) / 0.018)));  // the rolled hem edge
    return r;
  });
}
function thighGeo() {
  // thigh space: knee at the origin, hip at +y 0.46
  return clothTube(-0.003, 0.46, 60, 48, (y, a) => {
    const fwd = Math.cos(a), back = Math.max(-fwd, 0), u = Math.min(Math.max(y / 0.46, 0), 1);
    let r = 0.061 + 0.034 * u * u * (3 - 2 * u);
    r += 0.006 * Math.pow(Math.max(fwd, 0), 2) * Math.sin(Math.PI * u);                         // the front of the thigh
    r += 0.004 * Math.pow(back, 1.5) * u;
    r -= 0.003 * Math.pow(back, 2) * bump(y, -0.05, -0.02, 0.05, 0.09) * (0.5 + 0.5 * Math.sin(y * 200 + 1.4 * Math.sin(a * 3)));
    r += 0.0018 * Math.sin(a * 4 + y * 11) * Math.sin(y * 19 + 1);
    return r;
  }, 1);
}

/** One leg (boot + shin + thigh). pose(ankle, footRot, hip) places it. */
function buildLeg(mats) {
  const g = new THREE.Group();
  const foot = new THREE.Group(); g.add(foot);
  const boot = new THREE.Mesh(bootGeo(), mats.boot); boot.castShadow = true; foot.add(boot);
  const lace = new THREE.Mesh(mats.laceGeo.lace, mats.lace); lace.castShadow = true; foot.add(lace);
  const eye = new THREE.Mesh(mats.eyeGeo, mats.metal); foot.add(eye);
  const shin = new THREE.Mesh(mats.legGeo, mats.denim); shin.castShadow = true; g.add(shin);
  const thigh = new THREE.Mesh(mats.thighGeo, mats.denim); thigh.castShadow = true; g.add(thigh);
  const kg = new THREE.SphereGeometry(1, 32, 20); { const u = kg.attributes.uv, p = kg.attributes.position; for (let i = 0; i < u.count; i++) { u.setX(i, (u.getX(i) + 0.5) % 1); u.setY(i, 0.62 + 0.03 * p.getY(i)); } }   // same twill as the tubes; v 0.55..0.75 = the knee piece (no topstitch)
  const kneeM = new THREE.Mesh(kg, mats.denim); kneeM.scale.set(0.0612, 0.062, 0.0604); kneeM.castShadow = true; g.add(kneeM);
  const ANKLE = V3(0.012, 0.13, 0);           // ankle joint in boot space
  const LS = 0.45, LT = 0.46;
  const tmp = new THREE.Vector3(), up = V3(0, 1, 0);
  return {
    group: g, foot,
    /** heel position (ground point under the heel), pitch (toe up +), yaw (walk direction), hip position (world) */
    pose(heel, pitch, yaw, hip) {
      foot.position.copy(heel);
      foot.rotation.set(0, yaw, 0, 'YXZ');
      foot.rotateZ(pitch);
      foot.updateMatrix(); foot.updateMatrixWorld(true);
      const ankle = ANKLE.clone().applyMatrix4(foot.matrix);
      // two-bone IK in the walk plane: knee forward
      const d = hip.clone().sub(ankle), L = Math.min(d.length(), LS + LT - 1e-3);
      const a = Math.acos(Math.min(1, Math.max(-1, (LS * LS + L * L - LT * LT) / (2 * LS * L))));
      const fwd = V3(Math.cos(yaw), 0, -Math.sin(yaw));
      const dn = d.clone().normalize();
      const side = dn.clone().cross(fwd).normalize();
      const knee = ankle.clone().addScaledVector(dn.clone().applyAxisAngle(side, a), LS);
      shin.position.copy(ankle);
      shin.quaternion.setFromUnitVectors(up, tmp.copy(knee).sub(ankle).normalize());
      thigh.position.copy(knee);
      thigh.quaternion.setFromUnitVectors(up, tmp.copy(hip).sub(knee).normalize());
      kneeM.position.copy(knee); kneeM.quaternion.copy(thigh.quaternion).slerp(shin.quaternion, 0.5);
    },
  };
}

export function buildHiker() {
  const lg = laceGeo();
  const mats = {
    boot: bootMaterial(), denim: denimMaterial(), lace: new THREE.MeshStandardMaterial({ color: 0xB0742C, roughness: 0.8 }),
    metal: new THREE.MeshStandardMaterial({ color: 0x8a7d6a, metalness: 0.9, roughness: 0.35 }),
    laceGeo: lg, eyeGeo: mergeEyelets(lg.eyelets), legGeo: legGeo(), thighGeo: thighGeo(),
  };
  const group = new THREE.Group();
  const R = buildLeg(mats), L = buildLeg(mats);
  group.add(R.group, L.group);
  // gait (walker time w, seconds at normal speed): one step 0.55 s, one full stride (same foot) 1.36 m, along +x.
  // The right foot strikes at w = 0 at x = 0; the left foot strikes half a period later, half a stride ahead.
  const STEP = 0.55, PERIOD = 2 * STEP, SF = 1.36;
  const footAt = (w, half) => {
    const ph0 = w / PERIOD - half * 0.5, n = Math.floor(ph0), ph = ph0 - n;
    let x = n * SF + half * SF * 0.5, y = 0, pitch = 0;
    if (ph < 0.6) {
      if (ph < 0.1) pitch = 0.26 * (1 - ph / 0.1) ** 2;            // heel strike -> flat
      if (ph > 0.4) pitch = -0.7 * ((ph - 0.4) / 0.2) ** 1.6;       // heel off, toe-off
    } else {
      const u = (ph - 0.6) / 0.4, s = u * u * (3 - 2 * u);
      x += s * SF;
      y = 0.07 * Math.sin(Math.PI * u) ** 1.2;
      pitch = -0.7 * (1 - u) ** 2.2 + 0.26 * Math.max(0, u - 0.72) / 0.28;
    }
    return { x, y, pitch };
  };
  const hipAt = (w) => V3(w / PERIOD * SF - 0.3, 0.9 + 0.025 * Math.cos(w / STEP * Math.PI * 2), 0);
  return {
    group, mats,
    /** w: walker time; origin: where the right heel strikes at w = 0; yaw: walking direction (0 = +x) */
    pose(w, origin, yaw = 0) {
      const rot = (v) => v.applyAxisAngle(V3(0, 1, 0), yaw).add(origin);
      const hip = hipAt(w);
      for (const [leg, f, zz] of [[R, footAt(w, 0), 0.095], [L, footAt(w, 1), -0.095]]) {
        let hx = f.x, hy = f.y;
        if (f.pitch < 0) { hx += 0.17 * (1 - Math.cos(-f.pitch)); hy += 0.17 * Math.sin(-f.pitch); }  // pivot on the ball
        leg.pose(rot(V3(hx, hy, zz)), f.pitch, yaw, rot(V3(hip.x, hip.y, zz * 0.85)));
      }
    },
    footAt, hipAt,
  };
}

function mergeEyelets(list) {
  const g = new THREE.BufferGeometry();
  let n = 0; for (const t of list) n += t.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3);
  let o = 0; for (const t of list) { pos.set(t.attributes.position.array, o * 3); nor.set(t.attributes.normal.array, o * 3); o += t.attributes.position.count; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}

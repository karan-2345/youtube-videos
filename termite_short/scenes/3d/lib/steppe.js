// scenes/3d/lib/steppe.js -- the Ice Age north: woolly mammoths walking through blowing snow.
//
//   buildSteppe(P)  { group, skyU, herd, set({t, W, walk}) }
//     mammoth   one surface-nets mesh (domed head, shoulder hump, sloping back, a skirt of long hair, trunk, legs)
//               animated in the vertex shader: legs swing from the hips (per-vertex leg id and weight), the trunk
//               sways, the hair skirt swings. Long shaggy fur in the shader; ivory tusks curl out and up.
//     snow      a wind-scoured plain, falling and drifting snow, cold low light.
import * as THREE from 'three';
import { NOISE, BUMP, mulberry, fbm, tube } from './common.js';
import { meshSDF, ellipsoid as sdE, capsule, roundCone, smin } from './sdf.js';
import { skyUniforms, buildSky } from './savanna.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);

const HIPS = [[0.85, 1.75, 0.46], [0.85, 1.75, -0.46], [-1.05, 1.65, 0.46], [-1.05, 1.65, -0.46]];

function vn(x, y, z) {
  const h = (a, b, c) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); };
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  let fx = x - ix, fy = y - iy, fz = z - iz; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h(ix, iy, iz), h(ix + 1, iy, iz), fx), L(h(ix, iy + 1, iz), h(ix + 1, iy + 1, iz), fx), fy),
    L(L(h(ix, iy, iz + 1), h(ix + 1, iy, iz + 1), fx), L(h(ix, iy + 1, iz + 1), h(ix + 1, iy + 1, iz + 1), fx), fy), fz);
}

function mammothGeometry() {
  const torso = sdE([0, 2.05, 0], [1.55, 0.98, 0.92]);
  const hump = sdE([0.65, 2.72, 0], [0.8, 0.62, 0.62]);
  const rear = sdE([-1.0, 1.92, 0], [0.85, 0.85, 0.85]);
  const head = sdE([1.82, 2.72, 0], [0.62, 0.72, 0.55]);
  const dome = sdE([1.72, 3.25, 0], [0.42, 0.38, 0.4]);
  const skirt = sdE([-0.05, 1.45, 0], [1.6, 0.8, 1.05]);
  const trunk = [capsule([2.3, 2.45, 0], [2.5, 1.7, 0], 0.24), roundCone([2.5, 1.7, 0], [2.48, 0.9, 0], 0.2, 0.14), roundCone([2.48, 0.9, 0], [2.62, 0.35, 0], 0.14, 0.1)];
  const legs = HIPS.map((h) => roundCone([h[0], h[1], h[2]], [h[0] + 0.05, 0.18, h[2]], 0.36, 0.3));
  const feet = HIPS.map((h) => sdE([h[0] + 0.07, 0.16, h[2]], [0.34, 0.18, 0.32]));
  const ears = [sdE([1.55, 2.95, 0.5], [0.18, 0.26, 0.08]), sdE([1.55, 2.95, -0.5], [0.18, 0.26, 0.08])];
  const tail = capsule([-1.75, 2.1, 0], [-1.95, 1.5, 0], 0.07);
  const f = (x, y, z) => {
    let d = smin(torso(x, y, z), hump(x, y, z), 0.35);
    d = smin(d, rear(x, y, z), 0.4);
    d = smin(d, head(x, y, z), 0.3); d = smin(d, dome(x, y, z), 0.25);
    // the skirt of long hair, ragged at the hem
    const sk = skirt(x, y, z) + (y < 1.2 ? 0.08 * (vn(x * 9, 0, z * 9) - 0.3) : 0);
    d = smin(d, Math.max(sk, 0.78 - y + 0.12 * vn(x * 7, 1, z * 7)), 0.2);
    for (const t of trunk) d = smin(d, t(x, y, z), 0.12);
    for (let i = 0; i < 4; i++) { d = smin(d, legs[i](x, y, z), 0.2); d = smin(d, feet[i](x, y, z), 0.08); }
    for (const e of ears) d = smin(d, e(x, y, z), 0.08);
    d = smin(d, tail(x, y, z), 0.1);
    // shaggy surface
    return d + 0.03 * (vn(x * 6, y * 1.5, z * 6) - 0.5);
  };
  const g = meshSDF(f, [[-2.2, -0.05, -1.25], [2.95, 3.75, 1.25]], 0.045, {
    attrSize: 3,
    attrs: (x, y, z, out, o) => {
      // which leg moves this vertex, and how much (0 at the hip, 1 at the foot; the skirt stays)
      let best = -1, bd = 1e9;
      for (let i = 0; i < 4; i++) { const h = HIPS[i]; const d = Math.sqrt((x - h[0]) ** 2 + (z - h[2]) ** 2); if (d < bd) { bd = d; best = i; } }
      const inLeg = Math.max(0, Math.min(1, (0.5 - bd) / 0.15));
      const w = inLeg * Math.max(0, Math.min(1, (1.35 - y) / 0.6));
      const tr = Math.max(0, Math.min(1, (x - 2.25) / 0.3)) * Math.max(0, Math.min(1, (2.4 - y) / 1.8));
      out[o] = best; out[o + 1] = w; out[o + 2] = tr;
    },
  });
  const ex = g.userData.extra, n = ex.length / 3;
  const a = new Float32Array(n * 3); a.set(ex);
  g.setAttribute('aRig', new THREE.BufferAttribute(a, 3));
  return g;
}

function tuskGeometry() {
  const parts = [];
  for (const s of [1, -1]) {
    const pts = [V(2.25, 2.2, 0.3 * s), V(2.75, 1.55, 0.52 * s), V(3.35, 1.3, 0.78 * s), V(3.9, 1.55, 0.82 * s), V(4.15, 2.05, 0.55 * s), V(4.0, 2.4, 0.15 * s)];
    const c = new THREE.CatmullRomCurve3(pts), pp = c.getPoints(40);
    parts.push(tube(pp, pp.map((_, i) => 0.11 * (1 - i / pp.length) ** 0.8 + 0.015), 10));
  }
  const pos = [], nrm = [], idx = []; let off = 0;
  for (const p of parts) {
    pos.push(...p.attributes.position.array); nrm.push(...p.attributes.normal.array);
    for (const i of p.index.array) idx.push(i + off); off += p.attributes.position.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setIndex(idx);
  return g;
}

// the snow plain's height: long low swells, small drifts, hills far out (the herd stands on it)
export const steppeH = (x, z) => 1.2 * (fbm(x * 0.01, z * 0.01, 3) - 0.5) + 0.12 * (fbm(x * 0.15, z * 0.15, 2) - 0.5)
  + 40 * Math.max(0, (Math.sqrt(x * x + z * z) - 400) / 1100) ** 2 * fbm(x * 0.004, z * 0.004, 2);

export function buildSteppe(P) {
  const group = new THREE.Group();
  const skyU = skyUniforms();
  skyU.uTop.value.set('#4A5F82'); skyU.uMid.value.set('#9AA6BA'); skyU.uLow.value.set('#E7B9A2'); skyU.uHaze.value.set('#B9BFCB');
  skyU.uSunCol.value.set('#FFB48A'); skyU.uSunDir.value.set(0.62, 0.1, -0.78).normalize(); skyU.uCloud.value = 1.0; skyU.uSunSize.value = 2.5;
  group.add(buildSky(skyU));

  // snow plain
  const g = new THREE.PlaneGeometry(2, 2, 220, 220); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getZ(i);
    const x = Math.sign(u) * Math.abs(u) ** 2.2 * 1500, z = Math.sign(v) * Math.abs(v) ** 2.2 * 1500;
    p.setXYZ(i, x, steppeH(x, z), z);
  }
  g.computeVertexNormals();
  // snow: wind-carved sastrugi, sparkle, dry grass poking through, and the herd's trampled trails with footprints
  const trail = Array.from({ length: 5 }, () => new THREE.Vector4(0, 0, 1, 0));
  const sm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.92, specularIntensity: 0.22, envMapIntensity: 0.8 });
  sm.onBeforeCompile = (sh) => {
    sh.uniforms.uTr = { value: trail };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n ${BUMP}\n varying vec3 vW; uniform vec4 uTr[5]; float gh;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vW.xz;
        float dist = length(vW - cameraPosition);
        // sastrugi: wind ridges, mildly stretched across the wind, at three sizes
        float r1 = vnoise(vec2(q.x * 0.35 + q.y * 0.12, q.y * 0.9));
        float r2 = vnoise(vec2(q.x * 1.6 + q.y * 0.5, q.y * 3.2));
        float s2 = vnoise(q * 7.);
        float drift = vnoise(q * 0.05);
        vec3 col = vec3(0.97, 0.97, 0.98) * (0.9 + 0.1 * s2) * (0.94 + 0.08 * drift);
        // wind-packed crust: slightly greyer, glazed patches between the ridges
        col *= 1. - 0.07 * smoothstep(0.55, 0.8, vnoise(q * 0.4 + 3.1));
        // glints of ice crystals
        vec2 gc = cell2(q * 40.); col += vec3(1.4) * step(0.985, gc.y) * (1. - smoothstep(0.05, 0.12, gc.x)) * smoothstep(40., 8., dist);
        // tufts of dry grass poking through the snow: speckles of straw and dark stems in patches
        float patchG = smoothstep(0.55, 0.75, vnoise(q * 0.16 + 7.3)) * smoothstep(0.35, 0.65, vnoise(q * 1.1));
        float stems = smoothstep(0.5, 0.75, vnoise(vec2(q.x * 30., q.y * 8.))) * patchG;
        col = mix(col, mix(vec3(0.62, 0.52, 0.34), vec3(0.28, 0.22, 0.15), smoothstep(0.6, 0.9, vnoise(q * 13.))), clamp(stems * 1.3, 0., 0.85));
        // the herd's trail: trampled grey snow with two rows of deep round footprints behind each mammoth
        float tr = 0., prints = 0.;
        for (int i = 0; i < 5; i++) {
          vec4 T = uTr[i];
          float dz = (q.y - T.y) / T.z, behind = T.x - q.x;
          float band = smoothstep(1.1, 0.55, abs(dz)) * smoothstep(-0.6, 0.6, behind) * smoothstep(90., 20., behind);
          tr = max(tr, band);
          float row = abs(abs(dz) - 0.42);
          float fx = fract((q.x + step(0., dz) * 0.55 * T.z) / (1.1 * T.z)) - 0.5;
          float pr = smoothstep(0.26, 0.12, length(vec2(fx * 1.1 * T.z, row * T.z)) / T.z) * smoothstep(-0.2, 0.8, behind) * smoothstep(90., 10., behind);
          prints = max(prints, pr);
        }
        col = mix(col, col * vec3(0.84, 0.85, 0.88), tr * 0.6);
        col = mix(col, vec3(0.62, 0.66, 0.74), prints * 0.65);
        gh = 0.14 * r1 + 0.035 * r2 + 0.006 * s2 - 0.05 * tr * vnoise(q * 3.) - 0.09 * prints;
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, gh, 1.0);');
  };
  sm.customProgramCacheKey = () => 'steppe-snow';
  const snowG = new THREE.Mesh(g, sm); snowG.receiveShadow = true; group.add(snowG);

  // the herd
  const mg = mammothGeometry();
  const NH = 5;
  const iPh = new THREE.InstancedBufferAttribute(new Float32Array(NH * 2), 2);
  mg.setAttribute('iPh', iPh);
  const U = { uTime: { value: 0 }, uW: { value: 1 } };
  const fur = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.9, sheen: 0.45, sheenColor: C('#C99A70'), sheenRoughness: 0.55, envMapIntensity: 0.5 });
  fur.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec3 aRig; attribute vec2 iPh; uniform float uTime, uW; varying vec3 vO; varying float vSk;
        vec2 rot2(vec2 v, float a){ float c = cos(a), s = sin(a); return vec2(c * v.x - s * v.y, s * v.x + c * v.y); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vO = position;
        float leg = aRig.x, w = aRig.y, tr = aRig.z;
        // lateral sequence walk: LH, LF, RH, RF a quarter apart
        float ph = iPh.x + (leg < 0.5 ? 0.25 : leg < 1.5 ? 0.75 : leg < 2.5 ? 0. : 0.5) * 6.2832;
        float sw = 0.32 * sin(ph) * iPh.y;
        vec3 hip = leg < 0.5 ? vec3(0.85, 1.75, 0.46) : leg < 1.5 ? vec3(0.85, 1.75, -0.46) : leg < 2.5 ? vec3(-1.05, 1.65, 0.46) : vec3(-1.05, 1.65, -0.46);
        vec3 d = transformed - hip;
        d.xy = rot2(d.xy, sw * w);
        // bend the knee a little on the swing
        d.y += 0.12 * max(0., cos(ph)) * w * w * iPh.y;
        transformed = hip + d;
        // the trunk sways and curls
        vec3 tb = vec3(2.35, 2.4, 0.);
        vec3 dt = transformed - tb;
        dt.xy = rot2(dt.xy, tr * (0.12 * sin(iPh.x * 0.5 + 1.) + 0.1));
        dt.xz = rot2(dt.xz, tr * 0.15 * sin(iPh.x * 0.5));
        transformed = mix(transformed, tb + dt, step(0.001, tr));
        // the hair skirt swings
        vSk = smoothstep(1.4, 0.8, position.y) * (1. - w);
        transformed.x += vSk * 0.06 * sin(iPh.x * 2. + position.z * 2.);
        transformed.y += 0.04 * sin(iPh.x * 2.) * iPh.y;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n ${BUMP}\n varying vec3 vO; varying float vSk; float gh;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float st = vnoise3(vec3(vO.x * 28., vO.y * 2.2, vO.z * 28.)) * 0.65 + vnoise3(vec3(vO.x * 70., vO.y * 5., vO.z * 70.)) * 0.35;
        vec3 col = mix(vec3(0.11, 0.065, 0.04), vec3(0.34, 0.21, 0.12), st);
        col = mix(col, vec3(0.46, 0.32, 0.2), smoothstep(2.6, 3.4, vO.y) * 0.35);
        col *= 0.75 + 0.35 * smoothstep(0.2, 0.9, vnoise3(vO * 3.));
        // snow caught in the fur on the back
        col = mix(col, vec3(0.9, 0.92, 0.96), smoothstep(0.75, 0.95, vnoise3(vO * 9.)) * smoothstep(2.4, 3.2, vO.y) * 0.7);
        gh = 0.03 * st;
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, gh, 1.0);');
  };
  fur.customProgramCacheKey = () => 'mammoth-fur';
  const herd = new THREE.InstancedMesh(mg, fur, NH); herd.castShadow = true; herd.receiveShadow = true; herd.frustumCulled = false;
  const tg = tuskGeometry();
  const ivory = new THREE.MeshStandardMaterial({ color: C('#E8DCC0'), roughness: 0.4 });
  const tusks = new THREE.InstancedMesh(tg, ivory, NH); tusks.castShadow = true; tusks.frustumCulled = false;
  group.add(herd, tusks);
  const rh = mulberry(14);
  const members = Array.from({ length: NH }, (_, i) => ({ x0: [-3.5, 1.5, -7.5, 3, -4][i], z: [0, -13, -6, -30, -48][i], s: [1.0, 0.95, 0.68, 1.05, 0.95][i], ph: rh() * 6.28, sp: 1 }));

  // snow in the air: streaks blowing sideways
  const NS = 14000;
  const rs = mulberry(3);
  const sp = new Float32Array(NS * 3), sa = new Float32Array(NS);
  for (let i = 0; i < NS; i++) { sp.set([(rs() - 0.5) * 90, rs() * 22, -40 + rs() * 62], i * 3); sa[i] = rs(); }
  const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sgeo.setAttribute('aR', new THREE.BufferAttribute(sa, 1));
  const smat = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uCam: { value: V(0, 0, 0) } },
    vertexShader: `attribute float aR; uniform float uT; varying float vA;
      void main(){ vec3 p = position; p.x = mod(p.x - uT * (9. + 6. * aR) + 45., 90.) - 45.; p.y = mod(p.y - uT * (2.2 + aR), 22.);
        p.z += sin(uT * 1.3 + aR * 30.) * 0.6; vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = clamp(60. / -mv.z, 1., 9.); vA = smoothstep(80., 6., -mv.z) * smoothstep(0.6, 3., -mv.z); }`,
    fragmentShader: `varying float vA; void main(){ float r = length(gl_PointCoord - .5); gl_FragColor = vec4(vec3(1.) * smoothstep(.5, .1, r) * vA * 0.9, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const snow = new THREE.Points(sgeo, smat); snow.frustumCulled = false; group.add(snow);

  const o = new THREE.Object3D();
  function set({ t = 0, W = 1, walk = 0 }) {
    U.uTime.value = t; U.uW.value = W;
    smat.uniforms.uT.value = t;
    members.forEach((m, i) => {
      // a stride is about 2.2 m at full size
      const x = m.x0 + walk * m.sp;
      o.position.set(x, steppeH(x, m.z) - 0.12 * m.s, m.z); o.rotation.set(0, 0, 0); o.scale.setScalar(m.s); o.updateMatrix();
      trail[i].set(x + 0.9 * m.s, m.z, m.s, 0);
      herd.setMatrixAt(i, o.matrix); tusks.setMatrixAt(i, o.matrix);
      iPh.setXY(i, (walk / (2.2 * m.s)) * 6.2832 + m.ph, 1);
    });
    herd.instanceMatrix.needsUpdate = true; tusks.instanceMatrix.needsUpdate = true; iPh.needsUpdate = true;
  }
  return { group, skyU, herd, tusks, snow, set, members };
}

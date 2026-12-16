// scenes/3d/lib/moss.js -- the moss forest at half-millimetre scale. A giant moss leaf as the floor (seen this close it
// is a sheet of long cells full of green chloroplasts, a midrib, a film of water on top, light glowing through it),
// moss shoots all around (stems with spiralling leaves that curl up against the stem as the moss dries), dew drops
// that shrink away, warm backlight, bokeh, a falling raindrop and its splash.
// Units: the water bear is about 1 long (0.5 mm); leaves are 3-5 long, shoots 12-25 tall.
import * as THREE from 'three';
import { NOISE, patch, mulberry } from './common.js';

// the hero leaf: length along x (base at -14, tip at +14), concave across z
export const LEAF = { x0: -16, x1: 15, w: 3.4 };
export function leafHalfWidth(x) { const u = (x - LEAF.x0) / (LEAF.x1 - LEAF.x0); return LEAF.w * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, 0.8))), 0.7); }
export function leafY(x, z) { return 0.05 * z * z - 0.0012 * (x - 2) * (x - 2) + 0.12 * Math.sin(x * 0.21); }

const LEAF_GLSL = `
  // long leaf cells in rows (brick pattern), chloroplasts as dots inside each cell
  vec3 leafCells(vec2 p, float dry, out float wall) {
    vec2 cs = vec2(0.11, 0.034);
    vec2 q = p / cs; float row = floor(q.y); q.x += mod(row, 2.) * 0.5 + h21(vec2(row, 3.)) * 0.3;
    vec2 f = fract(q), id = floor(q);
    vec2 e = min(f, 1. - f) * cs;
    float ed = min(e.x * 0.45, e.y);
    wall = 1. - smoothstep(0.0015, 0.0045, ed);
    // chloroplasts: a few round grains per cell
    float ch = 0.;
    for (int k = 0; k < 4; k++) {
      vec2 c = vec2(0.18 + 0.64 * h21(id + float(k) * 7.1), 0.22 + 0.56 * h21(id * 1.7 + float(k) * 3.3));
      vec2 d = (f - c) * cs;
      ch = max(ch, 1. - smoothstep(0.0045, 0.0075, length(d * vec2(0.9, 1.))));
    }
    vec3 green = mix(vec3(0.03, 0.2, 0.01), vec3(0.08, 0.3, 0.02), h21(id));
    vec3 cellc = mix(vec3(0.16, 0.42, 0.05), vec3(0.24, 0.5, 0.08), h21(id + 2.));
    vec3 c = mix(cellc, green, ch * (1. - dry * 0.5));
    vec3 dc = mix(vec3(0.42, 0.3, 0.11), vec3(0.26, 0.17, 0.07), ch);
    c = mix(c, dc, dry);
    c = mix(c, mix(vec3(0.62, 0.8, 0.32), vec3(0.62, 0.5, 0.3), dry), wall * 0.75);
    return c;
  }`;

function leafMaterial(U, hero) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.08, sheen: 0.3, sheenColor: new THREE.Color('#E8FFD0'),
    side: THREE.DoubleSide, envMapIntensity: 0.9 });
  return patch(m, {
    uniforms: U,
    vHead: `attribute vec2 aLeaf; varying vec2 vLeaf; varying vec3 vOb; uniform float uDry, uCurl;
      ${hero ? '' : 'attribute vec4 aVar; varying vec4 vVar;'}`,
    vert: {
      '#include <begin_vertex>': `#include <begin_vertex>
        vLeaf = aLeaf; vOb = position;
        ${hero ? '' : `vVar = aVar;
        // dry moss: each leaf folds up against its stem and its edges roll in
        float cu = uCurl * (0.7 + 0.5 * aVar.x);
        float ang = cu * 1.05 * aLeaf.x;
        float cz = cos(ang), sz = sin(ang);
        transformed = vec3(transformed.x * cz - transformed.y * sz, transformed.x * sz + transformed.y * cz, transformed.z * (1. - 0.45 * cu));
        transformed.y += abs(transformed.z) * cu * 0.8;`}`,
    },
    fHead: `uniform float uDry, uWet, uSun; varying vec2 vLeaf; varying vec3 vOb; ${hero ? '' : 'varying vec4 vVar;'}
      ${LEAF_GLSL}`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float wall;
        ${hero ? `vec2 lp = vOb.xz;` : `vec2 lp = vec2(vLeaf.x * 4.0, vLeaf.y * 0.9) + vVar.zw * 10.;`}
        float dry = clamp(uDry ${hero ? '' : '* (0.75 + 0.5 * vVar.y)'}, 0., 1.);
        vec3 c = leafCells(lp, dry, wall);
        float mid = 1. - smoothstep(0.0, ${hero ? '0.22' : '0.06'}, abs(vLeaf.y) * ${hero ? '1.' : '1.'});
        c = mix(c, mix(vec3(0.5, 0.62, 0.2), vec3(0.5, 0.36, 0.16), dry), mid * 0.65);
        float edge = smoothstep(0.82, 1.0, abs(vLeaf.y));
        c = mix(c, c * vec3(1.1, 1.05, 0.7), edge * 0.6);
        ${hero ? '' : 'c *= 0.45 + 0.45 * vVar.x;'}
        diffuseColor.rgb = c;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.3, 0.85, uDry);`,
      '#include <clearcoat_normal_fragment_maps>': `#include <clearcoat_normal_fragment_maps>`,
      '#include <lights_fragment_end>': `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
        { vec3 Ld = directionalLights[0].direction; vec3 Lc = directionalLights[0].color;
          float through = clamp(-dot(normal, Ld) * (gl_FrontFacing ? 1. : -1.), 0., 1.);
          float toward = pow(clamp(dot(normalize(vViewPosition), Ld) * 0.5 + 0.5, 0., 1.), 2.);
          reflectedLight.indirectDiffuse += material.diffuseColor * vec3(0.9, 1.2, 0.5) * Lc * (0.06 + toward * through * 1.2) * 0.6 * (1. - 0.7 * uDry); }
        #endif`,
    },
  });
  // (clearcoat follows uWet in the caller)
}

function leafGeometry(segL, segW, len, wid, cup, bend) {
  const g = new THREE.PlaneGeometry(1, 1, segL, segW);
  const p = g.attributes.position, n = p.count;
  const lf = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const u = p.getX(i) + 0.5, v = p.getY(i) * 2;             // u 0..1 along, v -1..1 across
    const hw = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.75)), 0.8) * wid * 0.5;
    const x = u * len, z = v * hw;
    const y = cup * v * v * hw + bend * u * u * len;
    p.setXYZ(i, x, y, z);
    lf[i * 2] = u; lf[i * 2 + 1] = v;
  }
  g.setAttribute('aLeaf', new THREE.BufferAttribute(lf, 2));
  g.computeVertexNormals();
  return g;
}

export function buildMoss({ seed = 3 } = {}) {
  const rnd = mulberry(seed);
  const group = new THREE.Group();
  const U = { uDry: { value: 0 }, uWet: { value: 1 }, uCurl: { value: 0 }, uSun: { value: 1 } };

  // ---- the hero leaf (the floor the water bear walks on)
  const SL = 220, SW = 60;
  const hg = new THREE.PlaneGeometry(1, 1, SL, SW);
  {
    const p = hg.attributes.position, n = p.count, lf = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const u = p.getX(i) + 0.5, v = p.getY(i) * 2;
      const x = LEAF.x0 + u * (LEAF.x1 - LEAF.x0);
      const z = v * leafHalfWidth(x);
      p.setXYZ(i, x, leafY(x, z), z);
      lf[i * 2] = u; lf[i * 2 + 1] = v;
    }
    hg.setAttribute('aLeaf', new THREE.BufferAttribute(lf, 2));
    hg.computeVertexNormals();
  }
  const heroMat = leafMaterial(U, true);
  const hero = new THREE.Mesh(hg, heroMat);
  hero.receiveShadow = true; hero.castShadow = true;
  group.add(hero);

  // ---- moss shoots around: stems with spiralling leaves (instanced)
  const shoots = [];
  for (let i = 0; i < 64; i++) {
    let x, z;
    do { x = -30 + rnd() * 60; z = -34 + rnd() * 44; } while (Math.abs(z) < 4.5 && x > -18 && x < 17);
    const h = 14 + rnd() * 14;
    shoots.push({ x, z, y0: -18 - rnd() * 4, h, lean: (rnd() - 0.5) * 0.25, leanZ: (rnd() - 0.5) * 0.25 });
  }
  // a few shoots right next to the leaf for foreground framing
  shoots.push({ x: 3, z: 6.5, y0: -16, h: 21, lean: -0.08, leanZ: 0.05 }, { x: -6, z: -7, y0: -17, h: 24, lean: 0.06, leanZ: -0.05 },
    { x: 11, z: -6, y0: -15, h: 18, lean: 0.1, leanZ: 0.05 }, { x: -13, z: 5.5, y0: -16, h: 22, lean: -0.05, leanZ: 0.08 });
  const lg = leafGeometry(10, 4, 1, 1, 0.35, 0.18);
  const NPS = 34;
  const nL = shoots.length * NPS;
  const lv = new Float32Array(nL * 4);
  const leaves = new THREE.InstancedMesh(lg, leafMaterial(U, false), nL);
  leaves.castShadow = true; leaves.receiveShadow = true;
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), T = new THREE.Vector3(), E = new THREE.Euler();
  let li = 0;
  const stemG = new THREE.CylinderGeometry(0.22, 0.32, 1, 10, 6); stemG.translate(0, 0.5, 0);
  const stems = new THREE.InstancedMesh(stemG, new THREE.MeshStandardMaterial({ color: new THREE.Color('#4A3A18'), roughness: 0.6 }), shoots.length);
  stems.castShadow = true;
  shoots.forEach((s, si) => {
    const up = new THREE.Vector3(s.lean, 1, s.leanZ).normalize();
    Q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), up);
    M.compose(T.set(s.x, s.y0, s.z), Q, S.set(1, s.h, 1)); stems.setMatrixAt(si, M);
    for (let k = 0; k < NPS; k++) {
      const f = k / NPS, y = s.y0 + s.h * (0.25 + 0.75 * f);
      const yaw = k * 2.39996 + si;
      const L = (3.2 + rnd() * 1.4) * (1 - 0.45 * f * f), Wd = L * 0.32;
      const incl = 0.25 + 0.55 * f + (rnd() - 0.5) * 0.2;     // younger leaves near the top point more upward
      E.set(0, yaw, incl, 'YZX'); Q.setFromEuler(E);
      const base = new THREE.Vector3(s.x, y, s.z).addScaledVector(up, 0).add(new THREE.Vector3(s.lean * (y - s.y0), 0, s.leanZ * (y - s.y0)));
      M.compose(base, Q, S.set(L, L, Wd));
      leaves.setMatrixAt(li, M);
      lv.set([rnd(), rnd(), rnd(), rnd()], li * 4);
      li++;
    }
  });
  lg.setAttribute('aVar', new THREE.InstancedBufferAttribute(lv, 4));
  group.add(leaves, stems);

  // ---- dew: drops on the hero leaf and on the leaves around
  const ND = 70;
  const dewMat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#1A2A12'), roughness: 0.02, transparent: true, opacity: 0.6, clearcoat: 1, clearcoatRoughness: 0.01,
    envMapIntensity: 1.6, depthWrite: false, ior: 1.33 });
  dewMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 nv = normalize(vNormal); float ndv = abs(dot(nv, normalize(vViewPosition))); float rim = pow(max(1. - ndv, 0.), 2.5);
        // a liquid lens: the bright sky behind is focused into the lower half, the top mirrors the dark moss
        float low = smoothstep(0.15, -0.75, nv.y);
        totalEmissiveRadiance += vec3(1.0, 0.95, 0.7) * low * ndv * 1.3 + vec3(0.7, 0.9, 0.5) * rim * 0.5 + vec3(0.12, 0.25, 0.06) * (1. - low) * 0.5;
        diffuseColor.a = clamp(0.55 + rim * 0.4, 0., 1.); }`);
  };
  const dew = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 40, 24), dewMat, ND);
  dew.renderOrder = 4;
  const dews = [];
  for (let i = 0; i < ND; i++) {
    let x, z, y, r;
    if (i < 26) { x = -12 + rnd() * 24; z = (rnd() * 2 - 1) * leafHalfWidth(x) * 0.8; if (Math.abs(z) < 0.9 && x > -6 && x < 8) z += 1.4 * Math.sign(z || 1); y = leafY(x, z); r = 0.12 + Math.pow(rnd(), 2) * 0.55; }
    else { const s = shoots[Math.floor(rnd() * shoots.length)]; x = s.x + (rnd() - 0.5) * 3; z = s.z + (rnd() - 0.5) * 3; y = s.y0 + s.h * (0.4 + rnd() * 0.55); r = 0.2 + rnd() * 0.5; }
    dews.push({ x, y, z, r, th: rnd() });
  }
  const dM = new THREE.Matrix4();
  function setDew(k) {                       // k: 1 = full, 0 = evaporated (small ones go first)
    for (let i = 0; i < ND; i++) {
      const d = dews[i], s = Math.max(0, Math.min(1, (k - d.th * 0.5) / 0.5)) * d.r;
      dM.makeScale(s, s * 0.82, s); dM.setPosition(d.x, d.y + s * 0.74, d.z);
      dew.setMatrixAt(i, dM);
    }
    dew.instanceMatrix.needsUpdate = true;
    dew.visible = k > 0.01;
  }
  setDew(1);
  group.add(dew);

  // ---- the sky behind the moss: a warm, blurry glow with bokeh
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), new THREE.ShaderMaterial({
    uniforms: { uDry: U.uDry, uSunDir: { value: new THREE.Vector3(-0.4, 0.5, -0.8).normalize() } }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} uniform float uDry; uniform vec3 uSunDir; varying vec3 vD;
      void main(){
        float y = vD.y;
        vec3 low = mix(vec3(0.004, 0.012, 0.003), vec3(0.02, 0.012, 0.005), uDry), mid = mix(vec3(0.03, 0.08, 0.015), vec3(0.12, 0.07, 0.025), uDry), top = mix(vec3(0.16, 0.3, 0.07), vec3(0.45, 0.3, 0.12), uDry);
        vec3 c = mix(low, mid, smoothstep(-0.4, 0.1, y)); c = mix(c, top, smoothstep(0.05, 0.6, y));
        float s = max(dot(vD, normalize(uSunDir)), 0.);
        c += vec3(1.0, 0.85, 0.55) * (pow(s, 14.) * 2.2 + pow(s, 3.) * 0.18) * (1. + uDry * 0.6);
        c *= 0.8 + 0.3 * fbm(vD.xz * 6. + vD.y * 3.);
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  sky.renderOrder = -10;
  group.add(sky);
  const NB = 70, bp = new Float32Array(NB * 3), bs = new Float32Array(NB);
  for (let i = 0; i < NB; i++) { const a = -2.6 + rnd() * 2.2, e = rnd() * 0.7 - 0.05, r = 120 + rnd() * 100; bp.set([Math.cos(a) * r * Math.cos(e), Math.sin(e) * r, Math.sin(a) * r * Math.cos(e)], i * 3); bs[i] = rnd(); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(bp, 3)); bg.setAttribute('aS', new THREE.BufferAttribute(bs, 1));
  const bokeh = new THREE.Points(bg, new THREE.ShaderMaterial({
    uniforms: { uAmt: { value: 1 }, uDry: U.uDry }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'attribute float aS; varying float vS; void main(){ vS = aS; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = 30. + 90. * aS; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `uniform float uAmt, uDry; varying float vS; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q) * 2.; if (d > 1.) discard;
      float a = smoothstep(1.0, 0.85, d) * (0.55 + 0.45 * smoothstep(0.6, 0.95, d));
      vec3 c = mix(vec3(0.75, 1.0, 0.55), vec3(1.0, 0.85, 0.55), vS * 0.6 + uDry * 0.5);
      gl_FragColor = vec4(c * a * 0.32 * uAmt * (0.4 + vS), 1.); }`,
  }));
  bokeh.frustumCulled = false; bokeh.renderOrder = -9;
  group.add(bokeh);

  // ---- the raindrop and its splash
  const rainMat = dewMat.clone(); rainMat.opacity = 0.3; rainMat.onBeforeCompile = dewMat.onBeforeCompile;
  const rain = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 48), rainMat); rain.renderOrder = 4; rain.visible = false;
  group.add(rain);
  const NSp = 40;
  const splash = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 16, 12), rainMat, NSp); splash.renderOrder = 4; splash.visible = false;
  const spd = []; for (let i = 0; i < NSp; i++) { const a = rnd() * 6.283; spd.push({ a, v: 3 + rnd() * 5, up: 3 + rnd() * 6, r: 0.06 + rnd() * 0.16 }); }
  function setSplash(at, u) {                 // u: seconds since impact
    splash.visible = u > 0 && u < 1.2;
    for (let i = 0; i < NSp; i++) {
      const s = spd[i], x = Math.cos(s.a) * s.v * u, z = Math.sin(s.a) * s.v * u, y = s.up * u - 14 * u * u;
      const r = s.r * Math.max(0, 1 - u / 1.1);
      dM.makeScale(r, r, r); dM.setPosition(at.x + x, at.y + Math.max(y, 0) + r, at.z + z);
      splash.setMatrixAt(i, dM);
    }
    splash.instanceMatrix.needsUpdate = true;
  }
  group.add(splash);
  // a film of water spreading over the leaf after the raindrop lands
  const film = new THREE.Mesh(new THREE.CircleGeometry(1, 64), new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#CFF3FF'), roughness: 0.02, transparent: true, opacity: 0.18, clearcoat: 1, envMapIntensity: 2.0, depthWrite: false }));
  film.rotation.x = -Math.PI / 2; film.renderOrder = 3; film.visible = false;
  group.add(film);

  return { group, U, hero, heroMat, leaves, stems, dew, setDew, sky, bokeh, rain, splash, setSplash, film };
}

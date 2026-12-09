// scenes/3d/lib/karoo.js -- Namaqualand from the air: a plain dotted with heuweltjies (old termite mounds, about
// 20-30 m across and a metre or two high, evenly spaced), in spring flower.
//
//   buildKaroo(P)  { group, skyU, mound(i, j) -> {x, z, R, H}, ring, set({t, ringOn}) }
// The mound grid is the same in JS (heights) and GLSL (colours): a jittered grid with a float-safe hash.
import * as THREE from 'three';
import { NOISE, BUMP, mulberry, fbm, smooth } from './common.js';
import { skyUniforms, buildSky } from './savanna.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);
const S = 54;            // grid spacing (m)

function hash2(x, y) {    // Dave Hoskins' hash without sine (float-safe), in JS
  const f = (v) => v - Math.floor(v);
  let a = f(x * 0.1031), b = f(y * 0.1031), c = f(x * 0.1031);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d; b += d; c += d;
  return [f((a + b) * c), f((a + c) * b)];
}
const HASH_GLSL = `
  vec2 hh2(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }`;
// (the GLSL above is (p3.x + p3.y) * p3.z and (p3.x + p3.z) * p3.y, as in JS)

export function moundAt(i, j) {
  const [hx, hy] = hash2(i + 50, j + 50);
  const [hr] = hash2(i + 91, j + 17);
  return { x: (i + 0.5 + (hx - 0.5) * 0.5) * S, z: (j + 0.5 + (hy - 0.5) * 0.5) * S, R: 10 + 6 * hr, H: 0.9 + 1.2 * hr };
}
export function karooHeight(x, z) {
  let h = 6 * (fbm(x * 0.003 + 4, z * 0.003 - 2, 3) - 0.5) + 0.6 * (fbm(x * 0.03, z * 0.03, 2) - 0.5);
  const i0 = Math.floor(x / S), j0 = Math.floor(z / S);
  for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) {
    const m = moundAt(i, j);
    const r = Math.sqrt((x - m.x) ** 2 + (z - m.z) ** 2) / m.R;
    if (r < 1) h += m.H * (1 - r * r) ** 2;
  }
  return h;
}

export function buildKaroo(P) {
  const group = new THREE.Group();
  const skyU = skyUniforms();
  skyU.uTop.value.set('#3F78C0'); skyU.uMid.value.set('#9EC0E0'); skyU.uLow.value.set('#F0D6B0'); skyU.uHaze.value.set('#E8D2B4');
  skyU.uSunCol.value.set('#FFD9A0'); skyU.uSunDir.value.set(-0.55, 0.42, -0.72).normalize(); skyU.uCloud.value = 0.5;
  group.add(buildSky(skyU));

  const SEG = 420, RAD = 2400;
  const g = new THREE.PlaneGeometry(2, 2, SEG, SEG); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getZ(i);
    const x = Math.sign(u) * Math.abs(u) ** 2.1 * RAD, z = Math.sign(v) * Math.abs(v) ** 2.1 * RAD;
    p.setXYZ(i, x, karooHeight(x, z), z);
  }
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n ${BUMP}\n ${HASH_GLSL}\n varying vec3 vW; float gh;
      // distance (in mound radii) to the nearest heuweltjie, and its id
      vec2 heu(vec2 q){
        vec2 c = floor(q / ${S}.); float best = 9.; float id = 0.;
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++){
          vec2 cc = c + vec2(float(i), float(j));
          vec2 h = hh2(cc + 50.); float hr = hh2(cc + vec2(91., 17.)).x;
          vec2 m = (cc + 0.5 + (h - 0.5) * 0.5) * ${S}.;
          float r = length(q - m) / (10. + 6. * hr);
          if (r < best){ best = r; id = hr; }
        }
        return vec2(best, id);
      }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vW.xz; float fw = length(fwidth(vW));
        vec2 hm = heu(q + vec2(vnoise(q * 0.08), vnoise(q * 0.08 + 5.)) * 3.);
        float r = hm.x;
        float n1 = fbm(q * 0.004), n2 = vnoise(q * 0.05), n3 = vnoise(q * 0.6);
        float near = smoothstep(3., 0.6, fw * 20.);
        // the matrix: red-brown sand under a dense speckle of grey-green shrubs; from high up the shrubs average into
        // a darker, patchy olive-brown (never a flat colour)
        vec3 sand = mix(vec3(0.6, 0.33, 0.18), vec3(0.7, 0.42, 0.24), n2);
        vec2 sc = cell2(q * 0.75);
        float shrub = (1. - smoothstep(0.2, 0.5, sc.x)) * step(0.35, sc.y);
        vec3 shrubC = mix(vec3(0.26, 0.29, 0.19), vec3(0.4, 0.41, 0.27), sc.y);
        float cover = 0.32 + 0.3 * vnoise(q * 0.09 + 2.) + 0.18 * vnoise(q * 0.31);       // shrub cover, patchy
        vec3 avg = mix(sand, shrubC * 1.05, cover);
        vec3 col = mix(avg, mix(sand, shrubC, shrub), near);
        // bush clumps a few metres across: the dark speckle that shows from the air
        float mid = smoothstep(16., 5., fw * 20.) * (1. - near * 0.6);
        vec2 sc3 = cell2(q * 0.21 + 3.7);
        float clump = (1. - smoothstep(0.12, 0.42, sc3.x)) * step(0.42, sc3.y);
        col = mix(col, shrubC * (0.7 + 0.3 * sc3.y), clump * mid * 0.8);
        // spring flowers in drifts: Namaqualand daisies, orange with yellow and white
        float fl = smoothstep(0.58, 0.8, fbm(q * 0.012 + 3.) + 0.2 * n2) * (0.55 + 0.45 * vnoise(q * 0.2 + 9.));
        vec2 fc = cell2(q * 2.3 + 7.);
        float dot1 = (1. - smoothstep(0.15, 0.45, fc.x));
        vec3 fcol = fc.y < 0.6 ? vec3(0.96, 0.42, 0.04) : (fc.y < 0.85 ? vec3(0.98, 0.76, 0.1) : vec3(0.95, 0.94, 0.88));
        col = mix(col, mix(col, fcol, dot1), fl * near);
        col = mix(col, vec3(0.9, 0.42, 0.08), fl * (1. - near) * 0.7);
        // heuweltjies: a paler, bare, slightly raised crown (fine calcrete-rich soil) inside a ring of greener,
        // denser bushes and succulents; from the air a polka-dot pattern, at low level a soft-edged clearing
        float crown = 1. - smoothstep(0.3, 0.8, r);
        float ring = smoothstep(0.45, 0.82, r) * (1. - smoothstep(0.92, 1.22, r));
        vec3 crownC = mix(vec3(0.63, 0.5, 0.37), vec3(0.72, 0.6, 0.46), n3) * (0.9 + 0.15 * vnoise(q * 0.25 + hm.y * 9.));
        col = mix(col, crownC, crown * 0.62 * (1. - 0.45 * clump * mid));
        vec3 succ = mix(vec3(0.24, 0.33, 0.16), vec3(0.36, 0.44, 0.22), vnoise(q * 0.35 + hm.y * 30.));
        succ = mix(succ, vec3(0.56, 0.3, 0.52), smoothstep(0.7, 0.9, vnoise(q * 0.9 + hm.y * 30.)) * 0.5 * near);
        col = mix(col, succ, ring * (0.55 + 0.3 * near));
        // a dark trace of burrows on some crowns
        col *= 1. - 0.2 * crown * smoothstep(0.6, 0.85, vnoise(q * 1.3)) * near;
        col *= 0.86 + 0.24 * n1;
        gh = 0.15 * shrub * near + 0.06 * n3 + 0.1 * ring * vnoise(q * 2.);
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, gh, 1.0);');
  };
  m.customProgramCacheKey = () => 'karoo-ground';
  const ground = new THREE.Mesh(g, m); ground.receiveShadow = true; group.add(ground);

  // shrubs close to the hero mound (at the origin cell), for the low pass
  const rs = mulberry(66);
  const hero = moundAt(0, 0);
  const NSH = 4200;
  const sg = new THREE.IcosahedronGeometry(1, 2);
  { const pp = sg.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i), y = pp.getY(i), z = pp.getZ(i); const k = 0.7 + 0.55 * Math.abs(Math.sin(x * 5.1 + 1) * Math.sin(y * 4.3 + 2) * Math.sin(z * 6.7)); pp.setXYZ(i, x * k, y * k, z * k); } sg.computeVertexNormals(); }
  const smat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  smat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n varying vec3 vO;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n float lf = vnoise3(vO * 6.) * 0.6 + vnoise3(vO * 17.) * 0.4; diffuseColor.rgb *= 0.55 + 0.7 * lf; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.3, 0.2), smoothstep(0.1, -0.6, vO.y) * 0.6);');
  };
  smat.customProgramCacheKey = () => 'karoo-shrub';
  const shrubs = new THREE.InstancedMesh(sg, smat, NSH); shrubs.castShadow = true; shrubs.receiveShadow = true;
  const o = new THREE.Object3D(), cc = new THREE.Color();
  for (let i = 0; i < NSH; i++) {
    const a = rs() * 6.283, r = Math.sqrt(rs()) * 95;
    const x = hero.x + Math.cos(a) * r, z = hero.z + Math.sin(a) * r;
    const rr = Math.sqrt((x - hero.x) ** 2 + (z - hero.z) ** 2) / hero.R;
    if (rr < 0.5 && rs() < 0.85) { i--; continue; }
    const s = 0.35 + 0.5 * rs();
    o.position.set(x, karooHeight(x, z) + s * 0.25, z); o.scale.set(s, s * 0.6, s); o.rotation.y = rs() * 6; o.updateMatrix(); shrubs.setMatrixAt(i, o.matrix);
    const ring = rr > 0.5 && rr < 1.15;
    const k = rs();
    if (ring) cc.set(k < 0.25 ? '#8E4E8C' : k < 0.33 ? '#C9C3C2' : k < 0.7 ? '#4E6634' : '#5E6E40');
    else cc.set(k < 0.12 ? '#C8782E' : k < 0.17 ? '#C9A43A' : k < 0.6 ? '#4F5838' : k < 0.85 ? '#63643F' : '#6E6248');
    shrubs.setColorAt(i, cc);
  }
  group.add(shrubs);

  // a ring of light that marks the hero mound when the number lands
  const ringM = new THREE.MeshBasicMaterial({ color: C('#FFD27A'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(hero.R * 1.12, 0.22, 8, 140), ringM);
  ringMesh.rotation.x = Math.PI / 2; ringMesh.position.set(hero.x, karooHeight(hero.x + hero.R * 1.1, hero.z) + 0.6, hero.z);
  group.add(ringMesh);

  const base = [];
  for (let i = 0; i < NSH; i++) { const m4 = new THREE.Matrix4(); shrubs.getMatrixAt(i, m4); base.push(m4); }
  let lastGrow = -1;
  /** grow: shrub size (they are only needed on the low pass; from high up they would show as a disc) */
  function set({ ringOn = 0, grow = 1 }) {
    ringM.opacity = ringOn * 0.8;
    shrubs.visible = grow > 0.001;
    if (grow !== lastGrow && grow > 0.001) {
      const m4 = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s3 = new THREE.Vector3();
      for (let i = 0; i < NSH; i++) { base[i].decompose(p, q, s3); s3.multiplyScalar(grow); m4.compose(p, q, s3); shrubs.setMatrixAt(i, m4); }
      shrubs.instanceMatrix.needsUpdate = true; lastGrow = grow;
    }
  }
  return { group, skyU, ground, shrubs, hero, set, ringMesh };
}

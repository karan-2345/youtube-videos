// scenes/3d/lib/savanna.js -- the African savanna at golden hour around the mound (and, re-lit, at night).
//
//   buildSky()        a gradient dome: sun with a glow, haze band, soft clouds, and a night mode (stars, moon).
//   groundHeight(x,z) the terrain (JS), flat round the mound, rolling further out.
//   buildSavanna(P)   { group, sky, ground, grass, trees, hills, dust, mats: [...], set(t, look) }
// All the materials that the cutaway must slice are listed in .mats (the scene sets their clipping planes).
import * as THREE from 'three';
import { NOISE, BUMP, mulberry, fbm, vnoise, smooth } from './common.js';

const C = (h) => new THREE.Color(h);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const SKY_FN = `
  uniform vec3 uTop, uMid, uLow, uSunCol, uSunDir, uHaze, uMoonDir, uNTop, uNLow;
  uniform float uCloud, uTime, uSunSize, uNight;
  float hs(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  vec3 skyCol(vec3 d){
    float h = d.y;
    vec3 c = mix(uLow, uMid, smoothstep(-0.02, 0.22, h));
    c = mix(c, uTop, smoothstep(0.18, 0.8, h));
    c = mix(c, uLow * 0.8, smoothstep(0.0, -0.3, h));
    float s = max(dot(d, normalize(uSunDir)), 0.);
    c += uSunCol * (pow(s, 5.0) * 0.45 + pow(s, 60.0) * 1.2 + smoothstep(1. - 0.00016 * uSunSize, 1. - 0.00008 * uSunSize, s) * 60.0);
    c = mix(c, uHaze, exp(-abs(h) * 16.0) * 0.55);
    vec2 uv = d.xz / (max(h, 0.0) + 0.1) * 0.8 + vec2(uTime, 0.);
    float n = fbm(uv * 1.1) * 0.7 + fbm(uv * 3.3 + 4.0) * 0.3;
    float cl = smoothstep(0.5, 0.8, n) * smoothstep(0.02, 0.1, h) * (1. - smoothstep(0.4, 0.8, h)) * uCloud;
    float lit = 0.55 + 0.45 * smoothstep(0.3, 0.97, s);
    vec3 cc = mix(uLow * 1.1, vec3(1.0, 0.86, 0.72), 0.5) * lit + uSunCol * pow(s, 6.) * 0.9;
    c = mix(c, cc, cl * 0.75);
    // night: deep blue, stars, a moon
    vec3 nc = mix(uNLow, uNTop, smoothstep(-0.05, 0.6, h));
    vec3 g = floor(d * 300.);
    float st = step(0.9965, hs(g)) * smoothstep(0.0, 0.15, h);
    nc += vec3(0.9, 0.95, 1.0) * st * (0.6 + 0.8 * hs(g + 1.3)) * 3.0;
    float m = max(dot(d, normalize(uMoonDir)), 0.);
    nc += vec3(0.85, 0.9, 1.0) * (smoothstep(0.99985, 0.9999, m) * 6.0 + pow(m, 200.) * 0.4 + pow(m, 12.) * 0.06);
    return mix(c, nc, uNight);
  }`;

export function skyUniforms() {
  return {
    uTop: { value: C('#2E5A9C') }, uMid: { value: C('#E79A63') }, uLow: { value: C('#FFC48A') }, uHaze: { value: C('#F7C08A') },
    uSunCol: { value: C('#FFB36B') }, uSunDir: { value: V(-0.5, 0.2, -0.84).normalize() }, uCloud: { value: 0.8 }, uTime: { value: 0 },
    uSunSize: { value: 1 }, uNight: { value: 0 }, uMoonDir: { value: V(0.4, 0.55, -0.73).normalize() },
    uNTop: { value: C('#030A1C') }, uNLow: { value: C('#14284A') },
  };
}

export function buildSky(U) {
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }',
    fragmentShader: `${NOISE}\n${SKY_FN}\n varying vec3 vD; void main(){ gl_FragColor = vec4(skyCol(normalize(vD)), 1.); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(4000, 48, 24), m);
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  mesh.onBeforeRender = (r, s, cam) => { mesh.position.copy(cam.position); mesh.updateMatrixWorld(); mesh.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, mesh.matrixWorld); };
  return mesh;
}

const raw = (x, z) => 2.2 * (fbm(x * 0.012 + 3, z * 0.012 - 7, 4) - 0.5) + 0.5 * (fbm(x * 0.05, z * 0.05, 3) - 0.5);
const RAW0 = raw(0, 0);
export function groundHeight(x, z) {
  const r = Math.sqrt(x * x + z * z);
  return (raw(x, z) - RAW0) * smooth(4, 30, r) + 0.02 * (fbm(x * 0.6, z * 0.6, 2) - 0.5);
}

function terrain(U) {
  const SEG = 320, RAD = 1400;
  const g = new THREE.PlaneGeometry(2, 2, SEG, SEG);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getZ(i);
    const x = Math.sign(u) * Math.abs(u) ** 2.6 * RAD, z = Math.sign(v) * Math.abs(v) ** 2.6 * RAD;
    p.setXYZ(i, x, groundHeight(x, z), z);
  }
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.97 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n vW = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n ${BUMP}
        uniform vec3 uSoil, uStraw, uStraw2, uDark; varying vec3 vW; float gh;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vW.xz; float r = length(q);
        float fw = length(fwidth(vW));
        float n1 = fbm(q * 0.08), n2 = vnoise(q * 0.9), n3 = vnoise(q * 7.);
        float grass = smoothstep(0.35, 0.6, n1 + 0.15 * n2) * smoothstep(2.6, 5.5, r);
        vec3 col = mix(uSoil, uStraw, grass);
        col = mix(col, uStraw2, smoothstep(0.5, 0.9, n2) * grass * 0.6);
        col = mix(col, uDark, smoothstep(0.62, 0.85, vnoise(q * 0.25)) * 0.35);
        col *= 0.82 + 0.3 * n3;
        // the bare apron of soil round the mound, washed down from it
        col = mix(col, uSoil * 1.08, 1. - smoothstep(2.4, 4.8, r + 0.6 * n2));
        // pebbles and crumbs (close up only)
        float g = smoothstep(0.02, 0.006, fw * 4.);
        vec2 cc = cell2(q * 60.);
        float peb = (1. - smoothstep(0.15, 0.4, cc.x)) * step(0.7, cc.y) * g;
        col = mix(col, uSoil * (0.7 + 0.5 * cc.y), peb * 0.6);
        gh = 0.02 * (n2 - 0.5) + 0.004 * (n3 - 0.5) + 0.0015 * peb;
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, gh, 1.0);');
  };
  m.customProgramCacheKey = () => 'savanna-ground';
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

/** Instanced grass: tufts of thin curved blades, straw gold with green at the base, backlit glow, periodic wind. */
function grassField(U, n = 52000, seed = 3) {
  const SEGS = 4, pos = [], uv = [], idx = [];
  for (let i = 0; i <= SEGS; i++) {
    const v = i / SEGS, w = 0.012 * (1 - v * 0.9);
    pos.push(-w, v, 0, w, v, 0); uv.push(0, v, 1, v);
    if (i < SEGS) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const tint = new Float32Array(n * 2);
  const rnd = mulberry(seed);
  const mesh = new THREE.InstancedMesh(g, null, n);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = V(1, 1, 1), p = V(0, 0, 0);
  let k = 0;
  while (k < n) {
    // tuft centres: denser away from the mound's bare apron, sparse far away
    const r = 2.7 + Math.pow(rnd(), 1.6) * 60, a = rnd() * Math.PI * 2;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    if (fbm(cx * 0.08, cz * 0.08) + 0.15 * vnoise(cx * 0.9, cz * 0.9) < 0.36 && rnd() < 0.85) continue;
    const blades = 10 + Math.floor(rnd() * 26), th = 0.35 + rnd() * 0.75 * smooth(2.6, 8, r);
    for (let b = 0; b < blades && k < n; b++, k++) {
      const rr = Math.sqrt(rnd()) * 0.16, aa = rnd() * Math.PI * 2;
      const x = cx + Math.cos(aa) * rr, z = cz + Math.sin(aa) * rr;
      p.set(x, groundHeight(x, z) - 0.01, z);
      e.set((rnd() - 0.5) * 0.5 + Math.cos(aa) * 0.35 * rr / 0.16, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.5 + Math.sin(aa) * 0.35 * rr / 0.16);
      q.setFromEuler(e);
      const h = th * (0.6 + 0.6 * rnd());
      s.set(0.8 + 0.6 * rnd(), h, 1);
      m4.compose(p, q, s); mesh.setMatrixAt(k, m4);
      tint[k * 2] = rnd(); tint[k * 2 + 1] = rnd();
    }
  }
  g.setAttribute('iTint', new THREE.InstancedBufferAttribute(tint, 2));
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 iTint; uniform float uTime, uW, uWind; varying vec2 vTint; varying float vV;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vTint = iTint; vV = uv.y;
        vec3 wp = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
        float bend = uv.y * uv.y;
        float gust = sin(uTime * uW * 37. + wp.x * 0.35 + wp.z * 0.2) * 0.6 + sin(uTime * uW * 83. + wp.x * 1.3 - wp.z * 0.9 + iTint.x * 6.) * 0.25;
        transformed.z += bend * (0.25 + 0.35 * iTint.y) ;
        transformed.x += bend * gust * 0.22 * uWind;`)
      .replace('#include <project_vertex>', '#include <project_vertex>');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec3 uStraw, uStraw2, uBase, uSunV, uTransCol; varying vec2 vTint; varying float vV;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 col = mix(uStraw, uStraw2, vTint.x);
        col = mix(uBase, col, smoothstep(0.0, 0.45, vV));
        col *= 0.75 + 0.35 * vTint.y;
        diffuseColor.rgb = col;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 Vv = normalize(vViewPosition); float back = max(0., dot(-Vv, normalize(uSunV)));
          totalEmissiveRadiance += diffuseColor.rgb * uTransCol * (pow(back, 4.) * 1.3 + 0.05) * smoothstep(0.2, 1., vV); }`);
  };
  m.customProgramCacheKey = () => 'grass';
  mesh.material = m;
  mesh.castShadow = false; mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/** Umbrella thorn acacias: a forked trunk and a flat-topped crown of clumps. */
function acacia(rnd, U) {
  const grp = new THREE.Group();
  const bark = new THREE.MeshStandardMaterial({ color: C('#3A2A20'), roughness: 0.9 });
  const leaf = new THREE.MeshStandardMaterial({ color: C('#4D5A2A'), roughness: 0.85 });
  leaf.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n varying vec3 vO;`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n float lf = vnoise3(vO * 4.) * 0.6 + vnoise3(vO * 13.) * 0.4; diffuseColor.rgb *= 0.55 + 0.75 * lf; if (lf < 0.28) discard;');
  };
  leaf.customProgramCacheKey = () => 'acacia-leaf';
  const H = 4 + rnd() * 3, W = 3.5 + rnd() * 3;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, H * 0.55, 8), bark); trunk.position.y = H * 0.27; grp.add(trunk);
  for (let b = 0; b < 4; b++) {
    const a = b / 4 * Math.PI * 2 + rnd();
    const len = H * 0.55, br = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.1, len, 6), bark);
    br.position.set(Math.cos(a) * W * 0.18, H * 0.55 + len * 0.35, Math.sin(a) * W * 0.18);
    br.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); grp.add(br);
  }
  for (let c = 0; c < 9; c++) {
    const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * W * 0.42;
    const g = new THREE.IcosahedronGeometry(1, 3);
    const cl = new THREE.Mesh(g, leaf);
    cl.position.set(Math.cos(a) * r, H * 0.92 + rnd() * 0.4, Math.sin(a) * r);
    cl.scale.set(W * (0.28 + 0.12 * rnd()), 0.38 + 0.2 * rnd(), W * (0.28 + 0.12 * rnd()));
    grp.add(cl);
  }
  grp.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return grp;
}

function hills() {
  const N = 256, pos = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const a = i / N * Math.PI * 2;
    const h = 25 + 70 * Math.pow(fbm(Math.cos(a) * 3 + 5, Math.sin(a) * 3, 4), 2.2) * 1.8;
    const r = 1500;
    pos.push(Math.cos(a) * r, -20, Math.sin(a) * r, Math.cos(a) * r, h, Math.sin(a) * r);
    if (i < N) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.MeshBasicMaterial({ color: C('#7C5E6A'), side: THREE.DoubleSide, fog: true });
  return new THREE.Mesh(g, m);
}

/** Dust motes drifting in the low sun (they flare when the camera looks towards the sun). */
function dust(n = 700) {
  const rnd = mulberry(91);
  const P = new Float32Array(n * 3), A = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    P.set([(rnd() - 0.5) * 18, rnd() * 7, (rnd() - 0.5) * 18], i * 3);
    A.set([rnd(), rnd(), rnd(), 0.4 + rnd()], i * 4);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('aR', new THREE.BufferAttribute(A, 4));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uW: { value: 1 }, uSunDir: { value: V(0, 1, 0) }, uCol: { value: C('#FFD7A0') }, uOp: { value: 1 } },
    vertexShader: `attribute vec4 aR; uniform float uTime, uW; uniform vec3 uSunDir; varying float vB;
      void main(){
        vec3 p = position + vec3(sin(uTime * uW * (3. + floor(aR.x * 4.)) + aR.y * 6.28) * 0.6, sin(uTime * uW * (2. + floor(aR.y * 3.)) + aR.z * 6.28) * 0.4, cos(uTime * uW * (3. + floor(aR.z * 4.)) + aR.x * 6.28) * 0.6);
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        vec3 toP = normalize((modelMatrix * vec4(p, 1.)).xyz - cameraPosition);
        vB = 0.15 + 3.5 * pow(max(0., dot(toP, uSunDir)), 10.);
        gl_Position = projectionMatrix * mv; gl_PointSize = clamp(14. * aR.w / -mv.z, 1., 10.); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uOp; varying float vB; void main(){ float r = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., r); gl_FragColor = vec4(uCol * vB * a * uOp, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false;
  return pts;
}

export function buildSavanna(P) {
  const group = new THREE.Group();
  const skyU = skyUniforms();
  const sky = buildSky(skyU); group.add(sky);
  const U = {
    uSoil: { value: C('#9A5530') }, uStraw: { value: C('#C9A15A') }, uStraw2: { value: C('#E2C27F') }, uDark: { value: C('#6A5232') },
    uBase: { value: C('#6E6A34') }, uTime: { value: 0 }, uW: { value: 1 }, uWind: { value: 1 }, uSunV: { value: V(0, 1, 0) }, uTransCol: { value: C('#FFB86A') },
  };
  const ground = terrain(U); group.add(ground);
  const grass = grassField(U); group.add(grass);
  const rnd = mulberry(12);
  const trees = new THREE.Group();
  for (const [x, z] of [[-38, -55], [-70, -20], [26, -80], [60, -45], [-120, -140], [95, -160], [-25, 60], [48, 52], [140, -60], [-160, -70]]) {
    const tr = acacia(rnd, U); tr.position.set(x, groundHeight(x, z), z); tr.rotation.y = rnd() * 6; trees.add(tr);
  }
  group.add(trees);
  const hl = hills(); group.add(hl);
  const dst = dust(); group.add(dst);
  const mats = [ground.material, grass.material];
  trees.traverse((o) => { if (o.isMesh && !mats.includes(o.material)) mats.push(o.material); });
  return { group, sky, skyU, ground, grass, trees, hills: hl, dust: dst, U, mats };
}

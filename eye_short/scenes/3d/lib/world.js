// scenes/3d/lib/world.js -- the world "you are looking at": a wildflower meadow at golden hour. Foreground grass and
// flowers (poppies, cornflowers, daisies, buttercups) lit from the front-right by a low sun, butterflies; beyond it a
// patchwork of fields with hedgerow trees and two lone oaks, three wind turbines turning on the far hills, forested
// hills, then a snowy range in blue haze, under a sky with warm, sun-lit clouds and birds.
// It has its own THREE.Scene and is rendered into a texture (lib/view.js), so the eye's tricks can be applied to it.
//
// Units: metres. The viewer stands at the origin, eyes 1.6 m up, looking down -z.
import * as THREE from 'three';
import { NOISE, mulberry, fbm as jfbm, vnoise as jvn } from './common.js';

// the sun: 62 degrees to the right of straight ahead, 10 degrees up (golden-hour side light)
export const SUN = new THREE.Vector3(0.8696, 0.1736, -0.4624).normalize();

export function groundY(x, z) {
  const d = Math.sqrt(x * x + z * z);
  const far = Math.min(1, Math.max(0, (d - 25) / 120));
  return far * (16 * (jfbm(x / 160 + 3, z / 160 + 7, 3) - 0.45) + 9 * Math.sin(x / 90) * Math.cos(z / 130)) + 0.35 * Math.sin(x * 0.21) * Math.cos(z * 0.17);
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ridged = (x, z, oct) => {
  let s = 0, a = 0.5, f = 1;
  for (let o = 0; o < oct; o++) { const n = 1 - Math.abs(2 * jvn(x * f + o * 7.1, z * f + o * 3.3) - 1); s += a * n * n; f *= 2.03; a *= 0.5; }
  return s;
};
// the field grid (rotated), shared by the ground shader and the hedgerow trees
const ROT = [0.94, 0.34];
const CELL = [70, 45];
const hillY = (x, z) => { const r = Math.sqrt(x * x + z * z); return -18 + smooth(750, 1100, r) * (14 + 75 * jfbm(x / 380 + 5, z / 380 + 1, 4) * (0.6 + 0.6 * smooth(1100, 2000, r))); };

export function buildWorld(P) {
  const scene = new THREE.Scene();
  const rnd = mulberry(21);
  const U = { uTime: { value: 0 }, uSun: { value: SUN.clone() }, uWind: { value: 1 } };
  const SKY_GLSL = `
    uniform vec3 uSun;
    vec3 skyCol(vec3 d){
      float y = max(d.y, 0.);
      vec3 hs = normalize(vec3(uSun.x, 0., uSun.z));
      float az = max(dot(normalize(vec3(d.x, 0.0001, d.z)), hs), 0.);
      vec3 zen = vec3(0.05, 0.15, 0.46), up = vec3(0.18, 0.40, 0.86), hor = vec3(0.68, 0.78, 0.92);
      vec3 c = mix(hor, up, smoothstep(0.0, 0.17, y));
      c = mix(c, zen, smoothstep(0.17, 0.75, y));
      c = mix(c, vec3(1.55, 0.86, 0.44), az * az * az * exp(-y * 6.) * 0.8);     // warm toward the sun
      float s = max(dot(d, uSun), 0.);
      c += vec3(1.0, 0.62, 0.3) * pow(s, 6.) * 0.35 + vec3(1.8, 1.05, 0.5) * pow(s, 60.) * 1.2;
      return c;
    }
    vec3 fogCol(vec3 d){ return skyCol(normalize(vec3(d.x, 0.012, d.z))) * vec3(0.86, 0.93, 1.04); }
    vec3 fog(vec3 c, vec3 w){
      vec3 d = w - cameraPosition; float dist = length(d);
      return mix(c, fogCol(d / dist), 1. - exp(-dist * 0.00027));
    }`;
  const sunCol = 'vec3(1.65, 1.18, 0.74)', skyAmb = 'vec3(0.24, 0.33, 0.52)';

  // ---------------------------------------------------------------- sky with lit clouds and the sun
  const sky = new THREE.Mesh(new THREE.SphereGeometry(4500, 64, 32), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE}${SKY_GLSL}
      uniform float uTime; varying vec3 vD;
      void main(){
        vec3 d = normalize(vD); vec3 c = skyCol(d);
        float s = max(dot(d, uSun), 0.);
        c += vec3(30., 22., 12.) * smoothstep(0.99955, 0.9997, s);                       // the sun's disc
        if (d.y > 0.0) {
          vec2 q = d.xz / (d.y + 0.06) * 1.3 + vec2(uTime * 0.006, 0.);
          float cl = fbm(q * 0.7) * 0.65 + fbm(q * 2.1 + 4.) * 0.25 + vnoise(q * 7.) * 0.1;
          float m = smoothstep(0.47, 0.70, cl) * smoothstep(0.0, 0.05, d.y) * smoothstep(0.6, 0.18, d.y);
          // light from the sun's side: compare the density a step toward the sun
          vec2 ts = normalize(uSun.xz) * 0.12;
          float cl2 = fbm((q + ts) * 0.7) * 0.65 + fbm((q + ts) * 2.1 + 4.) * 0.25;
          float lit = clamp(0.55 + (cl - cl2) * 5., 0., 1.);
          vec3 shade = vec3(0.42, 0.45, 0.58), bright = vec3(1.55, 1.18, 0.86);
          vec3 cc = mix(shade, bright, lit);
          cc += vec3(1.6, 0.9, 0.4) * pow(s, 10.) * (1. - m) * 3.;                      // silver lining near the sun
          cc = mix(cc, skyCol(d), smoothstep(0.12, 0.0, d.y) * 0.6);                    // haze low down
          c = mix(c, cc, m * 0.92);
        }
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  scene.add(sky);

  // ---------------------------------------------------------------- terrain rings: a snowy range and forested hills
  const MT_VS = 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }';
  const ring = (r0, r1, hfn, uni, nA = 360, nR = 56, a0 = -1.3, a1 = 1.3) => {
    const pos = [], idx = [];
    for (let j = 0; j <= nR; j++) {
      const r = r0 + (r1 - r0) * Math.pow(j / nR, 0.85);
      for (let i = 0; i <= nA; i++) {
        const a = a0 + (a1 - a0) * i / nA, x = Math.sin(a) * r, z = -Math.cos(a) * r;
        pos.push(x, hfn(x, z, r), z);
      }
    }
    for (let j = 0; j < nR; j++) for (let i = 0; i < nA; i++) {
      const a = j * (nA + 1) + i, b = a + nA + 1;
      idx.push(a, a + 1, b, a + 1, b + 1, b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...U, ...uni }, vertexShader: MT_VS,
      fragmentShader: `${NOISE}${SKY_GLSL}
        uniform float uH, uSnow, uRock; varying vec3 vW, vN;
        void main(){
          vec3 N = normalize(vN);
          float n = fbm(vW.xz * 0.004), n2 = fbm(vW.xz * 0.03 + vW.y * 0.01), n3 = vnoise(vW.xz * 0.12);
          vec3 forest = mix(vec3(0.025, 0.06, 0.025), vec3(0.08, 0.13, 0.045), n2) * (0.8 + 0.4 * n3);
          vec3 rock = mix(vec3(0.15, 0.14, 0.15), vec3(0.36, 0.33, 0.31), n2) * (0.8 + 0.4 * n3);
          float steep = 1. - smoothstep(0.55, 0.85, N.y);
          vec3 c = mix(forest, rock, clamp(uRock * (smoothstep(0.2 * uH, 0.45 * uH, vW.y + (n - 0.5) * 0.3 * uH) + steep * 0.6), 0., 1.));
          float snow = uSnow * smoothstep(0.5 * uH, 0.62 * uH, vW.y + (n2 - 0.5) * 0.28 * uH) * smoothstep(0.45, 0.7, N.y + 0.15 * n3);
          c = mix(c, vec3(0.9, 0.93, 1.0), snow);
          float diff = max(dot(N, uSun), 0.);
          vec3 lc = c * (${sunCol} * diff * 1.5 + ${skyAmb} * (0.55 + 0.45 * N.y) * 1.1);
          gl_FragColor = vec4(fog(lc, vW), 1.);
        }`,
    }));
    scene.add(m);
    return m;
  };
  // far range: 2.2 to 4 km, peaks about 330 m, snow
  ring(2200, 4000, (x, z, r) => -40 + smooth(2200, 2700, r) * (40 + 420 * Math.pow(ridged(x / 820 + 11, z / 820 + 3, 5), 1.25)), { uH: { value: 450 }, uSnow: { value: 1 }, uRock: { value: 1 } }, 760, 110);
  // forested hills: 0.75 to 2.2 km, about 70 m
  ring(750, 2250, (x, z) => hillY(x, z), { uH: { value: 90 }, uSnow: { value: 0 }, uRock: { value: 0.0 } }, 600, 80);

  // ---------------------------------------------------------------- the ground: meadow near, a patchwork of fields far
  const gg = new THREE.PlaneGeometry(1600, 1600, 320, 320); gg.rotateX(-Math.PI / 2);
  const gp = gg.attributes.position;
  for (let i = 0; i < gp.count; i++) gp.setY(i, groundY(gp.getX(i), gp.getZ(i)));
  gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE}${SKY_GLSL}
      varying vec3 vW, vN;
      void main(){
        vec3 N = normalize(vN); vec2 p = vW.xz;
        float n1 = fbm(p * 0.02), n2 = fbm(p * 0.25), n3 = vnoise(p * 3.1);
        // the meadow floor: dark, mossy, under the grass
        vec3 near = mix(vec3(0.03, 0.06, 0.012), vec3(0.10, 0.15, 0.03), n1) * (0.7 + 0.5 * n3);
        float sp = step(0.9, vnoise(p * 1.7 + 3.)) * smoothstep(0.35, 0.7, fbm(p * 0.05 + 9.));
        near = mix(near, mix(vec3(0.7, 0.05, 0.02), vec3(0.85, 0.8, 0.6), step(0.55, vnoise(p * 0.7))), sp * 0.7);
        // fields: a rotated grid of plots, each its own crop, with hedgerows between
        vec2 q = vec2(${ROT[0]} * p.x - ${ROT[1]} * p.y, ${ROT[1]} * p.x + ${ROT[0]} * p.y);
        vec2 cs = vec2(${CELL[0]}., ${CELL[1]}.);
        vec2 cell = floor(q / cs), f = fract(q / cs);
        float h = h21(cell + 3.7);
        vec3 fc = h < 0.3 ? vec3(0.10, 0.20, 0.035) : h < 0.52 ? vec3(0.44, 0.36, 0.10) : h < 0.74 ? vec3(0.19, 0.27, 0.05) : h < 0.86 ? vec3(0.26, 0.19, 0.09) : vec3(0.38, 0.40, 0.10);
        float rows = 0.86 + 0.14 * sin((h > 0.3 && h < 0.52 ? q.x : q.y) * 1.7 + h * 20.);
        fc *= rows * (0.85 + 0.3 * n2);
        vec2 e = min(f, 1. - f) * cs; float edge = min(e.x, e.y);
        fc = mix(vec3(0.02, 0.05, 0.015), fc, smoothstep(1.0, 2.6, edge + (n3 - 0.5)));
        float dO = length(p);
        vec3 c = mix(near, fc, smoothstep(40., 85., dO));
        float diff = max(dot(N, uSun), 0.);
        vec3 lc = c * (${sunCol} * diff * 1.35 + ${skyAmb} * (0.5 + 0.5 * N.y));
        gl_FragColor = vec4(fog(lc, vW), 1.);
      }`,
  }));
  scene.add(ground);

  // ---------------------------------------------------------------- trees: hedgerow trees along the field edges + two lone oaks
  const treeGeo = (() => {
    const parts = [];
    const trunk = new THREE.CylinderGeometry(0.22, 0.4, 4.6, 7, 1, true).toNonIndexed(); trunk.translate(0, 2.3, 0);
    trunk.setAttribute('aLeaf', new THREE.BufferAttribute(new Float32Array(trunk.attributes.position.count), 1));
    parts.push(trunk);
    const blobs = [[0, 7.2, 0, 3.1], [-2.2, 6.0, 0.8, 2.3], [2.1, 6.3, -0.4, 2.4], [0.6, 8.9, 0.9, 2.2], [-1.0, 8.4, -1.3, 2.1], [1.3, 5.6, 1.6, 2.0], [-0.4, 5.4, -1.8, 2.0]];
    for (const [x, y, z, r] of blobs) {
      const b = new THREE.IcosahedronGeometry(r, 2);
      const p = b.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = 0.82 + 0.3 * jvn(p.getX(i) * 0.9 + x * 3, p.getY(i) * 0.9 + p.getZ(i) * 0.7 + y);
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.9, p.getZ(i) * k);
      }
      const nr = new Float32Array(p.count * 3);
      for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i), p.getY(i) / 0.9, p.getZ(i)).normalize(); nr.set([v.x, v.y, v.z], i * 3); }
      b.setAttribute('normal', new THREE.BufferAttribute(nr, 3));
      b.translate(x, y, z);
      b.setAttribute('aLeaf', new THREE.BufferAttribute(new Float32Array(p.count).fill(1), 1));
      parts.push(b);
    }
    let n = 0; for (const g of parts) n += g.attributes.position.count;
    const pos = new Float32Array(n * 3), lf = new Float32Array(n), nm = new Float32Array(n * 3);
    let o = 0;
    for (const g of parts) {
      const c = g.attributes.position.count;
      pos.set(g.attributes.position.array.subarray(0, c * 3), o * 3);
      nm.set(g.attributes.normal.array.subarray(0, c * 3), o * 3);
      lf.set(g.attributes.aLeaf.array.subarray(0, c), o);
      o += c;
    }
    const m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    m.setAttribute('aLeaf', new THREE.BufferAttribute(lf, 1));
    m.setAttribute('normal', new THREE.BufferAttribute(nm, 3));
    return m;
  })();
  const treeMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `${NOISE} uniform float uTime, uWind; attribute float aLeaf;
      varying vec3 vW, vN, vS; varying float vLeaf, vH;
      void main(){
        vec3 p = position;
        vec4 w = modelMatrix * instanceMatrix * vec4(p, 1.);
        vec3 wc = (modelMatrix * instanceMatrix * vec4(0., 7., 0., 1.)).xyz;
        w.x += sin(uTime * 1.1 + wc.x * 0.05 + wc.z * 0.03) * 0.15 * uWind * aLeaf * smoothstep(3., 9., p.y);
        vW = w.xyz; vLeaf = aLeaf; vH = p.y;
        vN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        vS = normalize(w.xyz - wc);                           // a soft "whole canopy" normal
        gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${NOISE}${SKY_GLSL} varying vec3 vW, vN, vS; varying float vLeaf, vH;
      void main(){
        float c1 = vnoise3(vW * 1.3), c2 = vnoise3(vW * 3.4 + 5.), c3 = vnoise3(vW * 2.1 + 11.);
        vec3 N = normalize(mix(normalize(vN), normalize(vS), 0.35 * vLeaf) + (vec3(c1, c3, c2) - 0.5) * 1.1 * vLeaf);   // leaf clumps
        float lv = c1 * 0.6 + c2 * 0.4;
        vec3 leaf = mix(vec3(0.025, 0.06, 0.015), vec3(0.11, 0.17, 0.035), lv);
        vec3 bark = vec3(0.07, 0.05, 0.035);
        vec3 c = mix(bark, leaf, vLeaf);
        vec3 V = normalize(cameraPosition - vW);
        float diff = max(dot(N, uSun), 0.);
        float back = pow(max(dot(-V, uSun), 0.), 4.) * (0.4 + 0.6 * lv) * vLeaf;
        float ao = mix(0.5, 1.0, smoothstep(3.5, 9.5, vH)) * mix(1., 0.55 + 0.6 * c1, vLeaf);
        vec3 lc = c * (${sunCol} * diff * 1.5 + ${skyAmb} * (0.5 + 0.5 * N.y)) * ao + vec3(0.5, 0.55, 0.1) * back * 0.25;
        gl_FragColor = vec4(fog(lc, vW), 1.); }`,
  });
  const treePts = [];
  {
    const tr = mulberry(77);
    const inv = (qx, qz) => [ROT[0] * qx + ROT[1] * qz, -ROT[1] * qx + ROT[0] * qz];
    for (let ci = -16; ci <= 16; ci++) for (let cj = -22; cj <= 2; cj++) {
      for (let e = 0; e < 2; e++) {                                         // two edges of each cell
        const len = e === 0 ? CELL[1] : CELL[0];
        for (let s = 0; s < len; s += 5 + tr() * 7) {
          const qx = e === 0 ? ci * CELL[0] : ci * CELL[0] + s, qz = e === 0 ? cj * CELL[1] + s : cj * CELL[1];
          const [x, z] = inv(qx, qz);
          const d = Math.sqrt(x * x + z * z), az = Math.atan2(x, -z);
          if (d < 95 || d > 760 || Math.abs(az) > 0.75) continue;
          if (jfbm(x / 60 + 2, z / 60 + 9, 2) < 0.5) continue;             // gaps in the hedges
          if (Math.abs(az) < 0.12 && d < 260) continue;                      // keep the view down the middle open
          treePts.push([x + (tr() - 0.5) * 2, z + (tr() - 0.5) * 2, 0.6 + tr() * 0.7, tr() * 6.28]);
        }
      }
    }
    treePts.push([-14, -230, 1.6, 0.4], [60, -600, 1.4, 2.1]);                    // the lone oaks
  }
  const trees = new THREE.InstancedMesh(treeGeo, treeMat, treePts.length);
  {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
    treePts.forEach(([x, z, sc, ry], i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry); s.set(sc, sc * (0.9 + 0.2 * ((i * 0.618) % 1)), sc);
      m.compose(new THREE.Vector3(x, groundY(x, z) - 0.3, z), q, s); trees.setMatrixAt(i, m);
    });
  }
  trees.frustumCulled = false;
  scene.add(trees);

  // ---------------------------------------------------------------- wind turbines on the far hills (they turn)
  const whiteMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vW, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${SKY_GLSL} varying vec3 vW, vN;
      void main(){ vec3 N = normalize(vN); vec3 c = vec3(0.78, 0.79, 0.8);
        vec3 lc = c * (${sunCol} * max(dot(N, uSun), 0.) * 1.4 + ${skyAmb} * (0.7 + 0.3 * N.y) * 1.3);
        gl_FragColor = vec4(fog(lc, vW), 1.); }`,
  });
  const turbines = [];
  for (const [x, z, ph] of [[-150, -1500, 0.0], [-55, -1620, 1.3], [120, -1450, 2.4]]) {
    const t = new THREE.Group();
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 2.4, 82, 14), whiteMat); tower.position.y = 41; t.add(tower);
    const nac = new THREE.Mesh(new THREE.CapsuleGeometry(2.0, 6, 4, 10), whiteMat); nac.rotation.x = Math.PI / 2; nac.position.set(0, 83, 0); t.add(nac);
    const rotor = new THREE.Group(); rotor.position.set(0, 83, 5.2);
    const hub = new THREE.Mesh(new THREE.SphereGeometry(2.0, 12, 8), whiteMat); hub.scale.z = 1.5; rotor.add(hub);
    for (let b = 0; b < 3; b++) {
      const bgeo = new THREE.CylinderGeometry(0.35, 1.5, 40, 6); bgeo.translate(0, 21, 0); bgeo.scale(1, 1, 0.35);
      const arm = new THREE.Group(); arm.rotation.z = b * Math.PI * 2 / 3; arm.add(new THREE.Mesh(bgeo, whiteMat)); rotor.add(arm);
    }
    t.add(rotor);
    t.position.set(x, hillY(x, z) - 3, z);
    t.rotation.y = -0.35;
    t.userData = { rotor, ph };
    turbines.push(t);
    scene.add(t);
  }

  // ---------------------------------------------------------------- foreground grass (instanced blades)
  const bladeG = new THREE.BufferGeometry();
  {
    const pos = [], hh = [], idx = [];
    const segs = 4;
    for (let i = 0; i <= segs; i++) {
      const v = i / segs, w = 0.5 * (1 - v * v * 0.92);
      pos.push(-w, v, 0, w, v, 0); hh.push(v, v);
      if (i < segs) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    bladeG.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    bladeG.setAttribute('aH', new THREE.Float32BufferAttribute(hh, 1));
    bladeG.setIndex(idx);
  }
  const NB = 76000;
  const bIn = new Float32Array(NB * 4), bOr = new Float32Array(NB * 3);
  for (let i = 0; i < NB; i++) {
    const z = -Math.pow(rnd(), 1.6) * 36 + 0.6, spread = 3 + (-z) * 0.62;
    const x = (rnd() - 0.5) * 2 * spread;
    const tall = 0.55 + 0.45 * jfbm(x * 0.3 + 1, z * 0.3 + 2, 2);
    bIn.set([x, groundY(x, z), z, (0.3 + rnd() * 0.5) * tall * 1.25], i * 4);
    bOr.set([rnd() * Math.PI, 0.012 + rnd() * 0.022, rnd()], i * 3);
  }
  const bg = new THREE.InstancedBufferGeometry();
  bg.index = bladeG.index; bg.setAttribute('position', bladeG.attributes.position); bg.setAttribute('aH', bladeG.attributes.aH);
  bg.setAttribute('aPos', new THREE.InstancedBufferAttribute(bIn, 4));
  bg.setAttribute('aOr', new THREE.InstancedBufferAttribute(bOr, 3));
  bg.instanceCount = NB;
  const grass = new THREE.Mesh(bg, new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: `${NOISE}
      attribute vec4 aPos; attribute vec3 aOr; attribute float aH; uniform float uTime, uWind; varying float vH, vS; varying vec3 vW; varying vec3 vNrm;
      void main(){
        float h = aPos.w, w = aOr.y * (1. + 0.5 * smoothstep(8., 30., -aPos.z));      // far blades a bit wider (no shimmer)
        float c = cos(aOr.x), s = sin(aOr.x);
        vec3 p = vec3(position.x * w * c, position.y * h, position.x * w * s);
        float gust = sin(uTime * 1.6 + aPos.x * 0.35 + aPos.z * 0.22) * 0.5 + sin(uTime * 2.7 + aPos.x * 0.9) * 0.25;
        float bend = (0.18 + 0.22 * gust * uWind + aOr.z * 0.15) * aH * aH;
        p.x += bend * h * 0.8; p.z += bend * h * 0.3; p.y -= bend * bend * h * 0.3;
        vec4 wp = modelMatrix * vec4(p + aPos.xyz, 1.);
        vW = wp.xyz; vH = aH; vS = aOr.z; vNrm = vec3(-s, 0.35, c);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: `${NOISE}${SKY_GLSL}
      varying float vH, vS; varying vec3 vW, vNrm;
      void main(){
        float patchN = vnoise(vW.xz * 0.35);
        vec3 tipC = mix(vec3(0.10, 0.19, 0.04), vec3(0.23, 0.26, 0.07), patchN);
        vec3 base = mix(vec3(0.012, 0.03, 0.006), tipC, vH);
        base = mix(base, vec3(0.36, 0.30, 0.12) * (0.4 + 0.6 * vH), step(0.86, vS) * 0.85);   // a few dry blades
        base *= (0.7 + 0.6 * fract(vS * 7.31)) * (0.6 + 0.6 * vnoise(vW.xz * 1.3 + 7.));
        vec3 V = normalize(cameraPosition - vW);
        vec3 N = normalize(vNrm);
        float tr = pow(max(dot(-V, uSun), 0.), 5.);                                   // light through the blade
        float nl = abs(dot(N, uSun));
        vec3 c = base * (${skyAmb} * 0.8 + ${sunCol} * (0.08 + 0.92 * nl * nl) * vH * 1.3);
        c += vec3(0.42, 0.62, 0.08) * tr * vH * vH * 0.9 * (0.5 + vS);
        c *= 0.55 + 0.45 * smoothstep(0.0, 0.35, vH);                                // dark at the roots
        gl_FragColor = vec4(fog(c, vW), 1.);
      }`,
  }));
  grass.frustumCulled = false;
  scene.add(grass);

  // ---------------------------------------------------------------- flowers (stem + a procedural head)
  const NFL = 5600;
  const fIn = new Float32Array(NFL * 4), fK = new Float32Array(NFL * 3);
  for (let i = 0; i < NFL; i++) {
    const z = -Math.pow(rnd(), 1.3) * 32 + 0.2, spread = 3 + (-z) * 0.62;
    const x = (rnd() - 0.5) * 2 * spread;
    const patchV = jfbm(x * 0.15 + 5, z * 0.15, 3);
    if (patchV < 0.42 && rnd() < 0.85) { i--; continue; }
    const k = rnd(), red = jfbm(x * 0.08 + 9, z * 0.08 + 4, 2);
    const kind = k < 0.18 + 0.35 * red ? 0 : k < 0.5 ? 1 : k < 0.8 ? 2 : 3;      // poppy, cornflower, daisy, buttercup (poppies in drifts)
    fIn.set([x, groundY(x, z), z, 0.35 + rnd() * 0.4], i * 4);
    fK.set([kind, rnd(), (kind === 0 ? 0.042 : kind === 2 ? 0.032 : kind === 1 ? 0.026 : 0.022) * (0.8 + rnd() * 0.45)], i * 3);
  }
  const quad = new THREE.PlaneGeometry(1, 1);
  const mkInst = (base) => {
    const ig = new THREE.InstancedBufferGeometry(); ig.index = base.index;
    ig.setAttribute('position', base.attributes.position); ig.setAttribute('uv', base.attributes.uv);
    ig.setAttribute('aPos', new THREE.InstancedBufferAttribute(fIn, 4)); ig.setAttribute('aK', new THREE.InstancedBufferAttribute(fK, 3));
    ig.instanceCount = NFL; return ig;
  };
  const SWAY = `float sw = (sin(uTime * 1.6 + aPos.x * 0.35 + aPos.z * 0.22) * 0.5 + sin(uTime * 2.7 + aPos.x * 0.9) * 0.25) * uWind;
                vec3 top = aPos.xyz + vec3((0.10 + 0.18 * sw) * aPos.w * 0.6, aPos.w, (0.04 + 0.07 * sw) * aPos.w * 0.4);`;
  const stems = new THREE.Mesh(mkInst(quad), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aPos; attribute vec3 aK; uniform float uTime, uWind; varying float vY; varying vec3 vW;
      void main(){ ${SWAY}
        float y = position.y + 0.5; vY = y;
        vec3 p = mix(aPos.xyz, top, y); p += vec3(sin(y * 3.14) * 0.02, 0., 0.);
        vec3 V = normalize(cameraPosition - p); vec3 side = normalize(cross(vec3(0., 1., 0.), V));
        p += side * position.x * 0.006 * (1. + smoothstep(8., 30., -aPos.z));
        vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${SKY_GLSL} varying float vY; varying vec3 vW;
      void main(){ vec3 c = mix(vec3(0.02, 0.05, 0.01), vec3(0.13, 0.22, 0.045), vY);
        vec3 V = normalize(cameraPosition - vW); c += vec3(0.3, 0.42, 0.06) * pow(max(dot(-V, uSun), 0.), 5.) * vY;
        gl_FragColor = vec4(fog(c, vW), 1.); }`,
  }));
  stems.frustumCulled = false; scene.add(stems);
  const heads = new THREE.Mesh(mkInst(quad), new THREE.ShaderMaterial({
    uniforms: U, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `attribute vec4 aPos; attribute vec3 aK; uniform float uTime, uWind; varying vec2 vUv; varying vec3 vK, vW;
      void main(){ ${SWAY}
        vUv = uv; vK = aK;
        vec3 V = normalize(cameraPosition - top);
        vec3 tilt = vec3(sin(aK.y * 17.) * 0.35, 0., cos(aK.y * 23.) * 0.25);
        vec3 fwd = normalize(mix(vec3(0., 1., 0.) + tilt, V, 0.42));              // heads face up, tipped toward the viewer
        vec3 rt = normalize(cross(fwd, vec3(0., 0., 1.) + vec3(0.001)));
        vec3 up = normalize(cross(rt, fwd));
        float sc = aK.z * 2. * (1. + 0.6 * smoothstep(10., 30., -aPos.z));
        vec3 p = top + (rt * position.x + up * position.y) * sc;
        vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${NOISE}${SKY_GLSL} varying vec2 vUv; varying vec3 vK, vW;
      void main(){
        vec2 q = (vUv - .5) * 2.; float r = length(q), a = atan(q.y, q.x);
        float aa = fwidth(r) * 1.3 + 0.002;
        float kind = vK.x; vec3 c; float pet;
        if (kind < 0.5) {            // poppy: four broad crinkled petals, darker at the cup, black blotches, a green pod
          pet = 0.80 + 0.16 * cos(a * 4. + vK.y * 6.) + 0.05 * vnoise(vec2(a * 7., vK.y * 9.));
          c = mix(vec3(0.82, 0.06, 0.015), vec3(1.0, 0.24, 0.04), smoothstep(0.35, 1.0, r) * 0.7);
          c *= 0.78 + 0.22 * vnoise(vec2(a * 34., r * 9.));
          c *= mix(0.45, 1.0, smoothstep(0.12, 0.6, r));
          c *= 0.8 + 0.2 * smoothstep(0.0, 0.25, abs(cos(a * 2. + vK.y * 6.)));
          c = mix(vec3(0.015, 0.008, 0.008), c, smoothstep(0.22, 0.32, r + 0.05 * cos(a * 4. + vK.y * 6.)));
          c = mix(vec3(0.26, 0.32, 0.18), c, smoothstep(0.09, 0.12, r));
        } else if (kind < 1.5) {     // cornflower: ragged blue florets, a purple heart
          pet = 0.70 + 0.26 * abs(cos(a * 7. + vK.y * 3.)) * (0.7 + 0.3 * vnoise(vec2(a * 20., 1.)));
          c = mix(vec3(0.05, 0.16, 0.75), vec3(0.22, 0.36, 1.0), vnoise(q * 12.)) * mix(0.55, 1., smoothstep(0.1, 0.5, r));
          c = mix(vec3(0.25, 0.05, 0.35), c, smoothstep(0.12, 0.2, r));
        } else if (kind < 2.5) {     // daisy: white rays round a yellow disc
          pet = 0.52 + 0.44 * pow(abs(cos(a * 8. + vK.y * 3.)), 0.45);
          c = mix(vec3(0.9, 0.62, 0.06) * (0.7 + 0.3 * vnoise(q * 30.)), vec3(0.97, 0.95, 0.9), smoothstep(0.25, 0.3, r));
          c *= mix(1., 0.78, smoothstep(0.6, 1.0, r));
        } else {                     // buttercup: a glossy yellow cup
          pet = 0.8 + 0.14 * cos(a * 5. + vK.y * 3.);
          c = mix(vec3(0.85, 0.55, 0.02), vec3(1.0, 0.85, 0.18), smoothstep(0.15, 0.75, r));
          c += vec3(1.0, 0.95, 0.7) * smoothstep(0.12, 0.0, abs(r - 0.5 - 0.1 * sin(a))) * 0.35;
        }
        float m = smoothstep(pet + aa, pet - aa, r);
        if (m < 0.02) discard;
        vec3 V = normalize(cameraPosition - vW);
        float back = pow(max(dot(-V, uSun), 0.), 4.);
        vec3 lc = c * (${skyAmb} * 1.1 + ${sunCol} * 0.75) + c * vec3(1.2, 0.75, 0.35) * back * (kind < 0.5 ? 1.4 : 0.6);
        gl_FragColor = vec4(fog(lc, vW), m);
      }`,
  }));
  heads.frustumCulled = false; scene.add(heads);

  // ---------------------------------------------------------------- butterflies and birds (they move: events)
  const wingMat = (c1, c2) => new THREE.ShaderMaterial({
    uniforms: { ...U, uA: { value: new THREE.Color(c1) }, uB: { value: new THREE.Color(c2) } }, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `${NOISE} uniform vec3 uA, uB; varying vec2 vUv;
      void main(){ vec2 q = vec2(vUv.x, vUv.y - 0.5);
        // a forewing (up and out) and a rounder hindwing
        float fw = length((q - vec2(0.45, 0.18)) * vec2(1.0, 1.7)) - 0.46;
        float hw = length((q - vec2(0.32, -0.2)) * vec2(1.2, 1.3)) - 0.3;
        float d = min(fw, hw);
        float m = smoothstep(0.02, -0.02, d);
        if (m < 0.02) discard;
        float r = length(q * vec2(1., 1.2));
        vec3 c = mix(uA, uB, smoothstep(0.45, 0.75, r));
        c = mix(c, vec3(0.01), smoothstep(0.05, 0.0, abs(d + 0.06)) * 0.7);
        c = mix(c, vec3(1.), step(0.9, vnoise(q * 16.)) * step(0.62, r));
        gl_FragColor = vec4(c * 1.3, m); }`,
  });
  const butterflies = [];
  const cols = [['#FF8A10', '#120804'], ['#2F7BFF', '#06102A'], ['#FFD23A', '#231A04'], ['#FF8A10', '#120804'], ['#F4F0E8', '#3A3A3A']];
  for (let i = 0; i < 5; i++) {
    const b = new THREE.Group();
    const wg = new THREE.PlaneGeometry(1, 1); wg.translate(0.5, 0, 0); wg.rotateX(-Math.PI / 2);
    const mat = wingMat(...cols[i]);
    const L = new THREE.Mesh(wg, mat), R = new THREE.Mesh(wg, mat);
    R.scale.x = -1;
    const lw = new THREE.Group(), rw = new THREE.Group(); lw.add(L); rw.add(R); b.add(lw, rw);
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.7, 4, 8), new THREE.MeshBasicMaterial({ color: '#0A0705' })); body.rotation.x = Math.PI / 2; b.add(body);
    b.scale.setScalar(0.06 + rnd() * 0.025);
    b.userData = { lw, rw, ph: rnd() * 10, cx: (rnd() - 0.5) * 3.5, cz: -2.5 - rnd() * 5, cy: 0.55 + rnd() * 0.5, rx: 0.8 + rnd(), rz: 0.6 + rnd() * 0.8 };
    butterflies.push(b); scene.add(b);
  }
  const birds = [];
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const wg = new THREE.PlaneGeometry(1, 0.25); wg.translate(0.5, 0, 0);
    const m = new THREE.MeshBasicMaterial({ color: '#1A1410', side: THREE.DoubleSide });
    const l = new THREE.Mesh(wg, m), r = new THREE.Mesh(wg, m); r.scale.x = -1; g.add(l, r);
    g.scale.setScalar(1.3); g.userData = { l, r, ph: rnd() * 6, y: 60 + rnd() * 50, z: -300 - rnd() * 200, x0: -250 + i * 25 + rnd() * 20 };
    birds.push(g); scene.add(g);
  }

  // lights for the standard materials (the hand)
  const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.76, 0.5), 3.0); sun.position.copy(SUN).multiplyScalar(100); scene.add(sun);
  scene.add(new THREE.HemisphereLight(new THREE.Color('#9FB8E0'), new THREE.Color('#3A3A18'), 1.0));

  function update(t) {
    U.uTime.value = t;
    for (const tb of turbines) tb.userData.rotor.rotation.z = -t * 1.1 + tb.userData.ph;
    for (const b of butterflies) {
      const d = b.userData, tt = t * 0.55 + d.ph;
      b.position.set(d.cx + Math.sin(tt) * d.rx, d.cy + Math.sin(tt * 2.3) * 0.18, d.cz + Math.sin(tt * 0.7 + 1) * d.rz);
      b.rotation.y = Math.atan2(Math.cos(tt) * d.rx, Math.cos(tt * 0.7 + 1) * 0.7 * d.rz);
      const f = Math.sin(t * 22 + d.ph * 3) * 1.1;
      d.lw.rotation.z = f; d.rw.rotation.z = -f;
      b.rotation.x = -0.3;
    }
    for (const g of birds) {
      const d = g.userData;
      g.position.set(d.x0 + t * 9, d.y + Math.sin(t * 0.5 + d.ph) * 3, d.z);
      const f = Math.sin(t * 9 + d.ph) * 0.6; d.l.rotation.z = f; d.r.rotation.z = -f;
    }
  }
  return { scene, U, update, ground, grass, heads, butterflies, turbines, sun, trees };
}

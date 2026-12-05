// scenes/3d/lib/diorama.js -- a block of earth cut open under one banana plant, floating in a dark room: soil layers,
// pebbles and fine roots on the cut faces; the corm (the underground stem) cut through on the front face, its roots
// lying in the face as relief; a shoot (sucker) on the corm that a spade cuts off and replants; the fungus as glowing
// red threads that creep through the soil to the root tips, then up the roots and into the corm.
//   buildDiorama(P) -> { group, U, plants (plantField), sucker, spade, roots, hyphae, key, rim, hemi, FACE }
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';
import { plantGeometry, plantUniforms, plantField } from './plant.js';

export const BLOCK = { w: 3.2, h: 1.5, d: 2.2 };
const FACE = BLOCK.d / 2;                                        // the cut face is the plane z = FACE
export const CORM = { x: 0, y: -0.2, z: FACE - 0.18, r: 0.32, sx: 1.15, sy: 0.85 };

/** A tube along pts whose radius goes r0 -> r1; aU = 0..1 along it, aT = arrival time (given per point). */
function taperTube(pts, r0, r1, radial = 6, times = null, id = 0) {
  const n = pts.length, pos = [], au = [], at = [], aid = [], idx = [];
  const T = [], N = [], B = [];
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
    T.push(b.clone().sub(a).normalize());
  }
  let nrm = new THREE.Vector3(0, 0, 1);
  if (Math.abs(T[0].dot(nrm)) > 0.9) nrm = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < n; i++) {
    const bn = T[i].clone().cross(nrm).normalize(); const nn = bn.clone().cross(T[i]).normalize();
    N.push(nn); B.push(bn); nrm = nn;
  }
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), r = r0 + (r1 - r0) * Math.pow(u, 0.8);
    for (let j = 0; j <= radial; j++) {
      const ph = j / radial * Math.PI * 2;
      const p = pts[i].clone().addScaledVector(N[i], Math.cos(ph) * r).addScaledVector(B[i], Math.sin(ph) * r);
      pos.push(p.x, p.y, p.z); au.push(u); at.push(times ? times[i] : u); aid.push(id);
    }
  }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1;
    idx.push(a, b, a + 1, a + 1, b, b + 1);
  }
  return { pos, au, at, aid, idx };
}
function mergeTubes(list) {
  const pos = [], au = [], at = [], aid = [], idx = [];
  for (const t of list) {
    const base = pos.length / 3;
    pos.push(...t.pos); au.push(...t.au); at.push(...t.at); aid.push(...t.aid); idx.push(...t.idx.map((i) => i + base));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aU', new THREE.Float32BufferAttribute(au, 1));
  g.setAttribute('aT', new THREE.Float32BufferAttribute(at, 1));
  g.setAttribute('aId', new THREE.Float32BufferAttribute(aid, 1));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const SOIL_GLSL = `
  vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
  vec2 h22(vec2 p){ p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
  // pebbles: distance to the nearest jittered stone; returns (mask, shade)
  vec2 stones(vec2 q, float dens){
    vec2 i = floor(q), f = fract(q); float best = 0., sh = 0.;
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++){
      vec2 g = vec2(float(x), float(y)); vec2 o = h22(i + g); vec2 o2 = h22(i + g + 9.1);
      if (o2.x > dens) continue;
      vec2 d = (g + o - f) * vec2(1., 1.35 - 0.5 * o2.y);
      float r = 0.18 + 0.25 * o2.y, m = 1. - smoothstep(r * 0.8, r, length(d));
      if (m > best){ best = m; sh = 0.5 + 0.5 * dot(normalize(d + 1e-4), vec2(-0.6, 0.8)); }
    }
    return vec2(best, sh);
  }
  vec3 soilAt(vec2 q, float depth){
    float wob = fbm(vec2(q.x * 1.8, depth * 0.7)) * 0.16 - 0.08;
    float d = depth + wob;
    vec3 humus = lin(vec3(0.15, 0.1, 0.065)), sub = lin(vec3(0.36, 0.23, 0.13)), low = lin(vec3(0.47, 0.37, 0.25));
    vec3 c = mix(humus, sub, smoothstep(0.22, 0.4, d));
    c = mix(c, low, smoothstep(0.85, 1.05, d));
    c *= 0.72 + 0.5 * fbm(q * 26.) ;
    c *= 0.9 + 0.2 * vnoise(q * 140.);
    c = mix(c, lin(vec3(0.75, 0.66, 0.5)), step(0.82, vnoise(q * 260.)) * 0.35);              // sand grains
    vec2 st = stones(q * vec2(14., 14.), 0.12 + 0.3 * smoothstep(0.3, 1.0, d));
    vec3 sc = mix(lin(vec3(0.3, 0.27, 0.23)), lin(vec3(0.45, 0.4, 0.33)), fbm(q * 40.)) * (0.55 + 0.45 * st.y);
    c = mix(c, sc, st.x * smoothstep(0.15, 0.4, d) * 0.85);
    // fine hair roots in the topsoil
    float fr = 1. - smoothstep(0.0, 0.012, abs(fbm(vec2(q.x * 7., q.y * 2.)) - 0.5));
    c = mix(c, lin(vec3(0.55, 0.42, 0.28)), fr * smoothstep(0.5, 0.1, d) * 0.5);
    // moisture: darker and glossier near the top
    c *= mix(0.75, 1., smoothstep(0.0, 0.3, d));
    return c;
  }
`;

export function buildDiorama(P) {
  const group = new THREE.Group();
  const U = {
    uCorm: { value: 0 }, uHole: { value: 0 }, uSuckGlow: { value: 0 }, uCut: { value: 0 }, uCutX: { value: 0.33 },
    uInfR: { value: 0 }, uShield: { value: 0 }, uHyp: { value: 0 }, uFizz: { value: 0 }, uTime: { value: 0 },
  };
  // ---- the soil block: sides (cut faces) and top
  const faceM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  faceM.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position + vec3(0., -0.75, 0.); vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${SOIL_GLSL}
      uniform float uCorm, uHole, uSuckGlow, uCut, uCutX, uTime; varying vec3 vOP; varying vec3 vON;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = abs(vON.z) > 0.5 ? vOP.xy : vec2(vOP.z, vOP.y);
        vec3 c = soilAt(q, -vOP.y);
        if (vON.z > 0.5) {
          // the corm cut through: tan skin, cream flesh with fibres, the leaf-sheath base above it
          vec2 cc = (vOP.xy - vec2(${CORM.x.toFixed(3)}, ${CORM.y.toFixed(3)})) / vec2(${CORM.sx}, ${CORM.sy});
          float rr = sqrt(max(0., ${(CORM.r * CORM.r).toFixed(4)} - pow(${(FACE - CORM.z).toFixed(3)}, 2.)));
          float rc = length(cc) / rr + 0.04 * (fbm(vec2(atan(cc.y, cc.x) * 3., 1.)) - 0.5);
          if (rc < 1.) {
            float a = atan(cc.y, cc.x);
            vec3 fl = mix(lin(vec3(0.62, 0.52, 0.35)), lin(vec3(0.74, 0.65, 0.46)), fbm(cc * 30.));
            fl *= 0.92 + 0.08 * fbm(vec2(a * 6., length(cc) * 20.));
            fl *= 0.8 + 0.2 * smoothstep(1., 0.4, rc);
            // vascular strands: short dark-ish lines running up from the bottom
            float st = smoothstep(0.55, 0.9, fbm(vec2(cc.x * 40. + fbm(cc * 6.) * 3., cc.y * 3.)));
            fl = mix(fl, lin(vec3(0.6, 0.5, 0.3)), st * 0.45);
            // disease: red-brown streaks rising from the root side
            float rise = uCorm * 1.6 - (cc.y / rr + 1.) * 0.6;
            float dis = clamp(rise, 0., 1.) * smoothstep(0.42, 0.75, fbm(vec2(cc.x * 30. + fbm(cc * 5.) * 4., cc.y * 3.5)) + 0.15 * uCorm);
            fl = mix(fl, lin(vec3(0.5, 0.1, 0.05)), dis);
            fl = mix(fl, lin(vec3(0.3, 0.06, 0.03)), dis * smoothstep(0.7, 1.0, st));
            fl = mix(fl, lin(vec3(0.3, 0.2, 0.1)), smoothstep(0.86, 0.97, rc));                  // skin
            c = mix(fl, c, smoothstep(0.985, 1.0, rc));
          }
          // where the shoot was cut away: a dark wet hollow
          vec2 hv = (vOP.xy - vec2(0.43, -0.1)) / vec2(0.13, 0.1);
          float hole = (1. - smoothstep(0.75, 1.0, length(hv))) * uHole;
          c = mix(c, lin(vec3(0.07, 0.045, 0.03)) * (0.8 + 0.3 * fbm(vOP.xy * 40.)), hole);
        }
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = 0.85 - 0.25 * smoothstep(0.3, 0.0, -vOP.y);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vON.z > 0.5) {
          // the cut: a bright line where the spade went through
          float cl = exp(-pow((vOP.x - uCutX) / 0.006, 2.)) * step(-0.45, vOP.y) * uCut;
          totalEmissiveRadiance += vec3(0.6, 0.95, 1.0) * cl * 3.;
          vec2 sv = (vOP.xy - vec2(0.43, -0.1)) / vec2(0.13, 0.1);
          totalEmissiveRadiance += vec3(0.37, 0.88, 1.0) * uSuckGlow * exp(-pow(length(sv) - 1., 2.) / 0.01) * 1.5;
          // the corm's infected strands glow faintly
          vec2 cc = (vOP.xy - vec2(${CORM.x.toFixed(3)}, ${CORM.y.toFixed(3)})) / vec2(${CORM.sx}, ${CORM.sy});
          float rr = sqrt(max(0., ${(CORM.r * CORM.r).toFixed(4)} - pow(${(FACE - CORM.z).toFixed(3)}, 2.)));
          float inC = 1. - step(1., length(cc) / rr);
          float rise = uCorm * 1.6 - (cc.y / rr + 1.) * 0.6;
          float dis = clamp(rise, 0., 1.) * smoothstep(0.5, 0.85, fbm(vec2(cc.x * 30. + fbm(cc * 5.) * 4., cc.y * 3.5)));
          totalEmissiveRadiance += vec3(1.0, 0.16, 0.05) * dis * inC * 0.35;
        }`);
  };
  faceM.customProgramCacheKey = () => 'dioFace';
  const topM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  topM.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${SOIL_GLSL}\nvarying vec3 vOP;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vOP.xz;
        vec3 c = lin(vec3(0.2, 0.13, 0.08)) * (0.7 + 0.5 * fbm(q * 18.)) * (0.9 + 0.2 * vnoise(q * 150.));
        // leaf litter: dry banana-leaf strips, pale brown, in irregular patches
        float lit = smoothstep(0.55, 0.62, fbm(vec2(q.x * 6. + q.y * 2., q.y * 2.5) ));
        float strip = 0.5 + 0.5 * sin(q.x * 90. + q.y * 30. + fbm(q * 5.) * 10.);
        c = mix(c, lin(vec3(0.52, 0.4, 0.25)) * (0.75 + 0.35 * strip), lit * 0.85);
        vec2 st = stones(q * 14., 0.18);
        c = mix(c, lin(vec3(0.45, 0.4, 0.34)) * (0.6 + 0.6 * st.y), st.x);
        diffuseColor.rgb = c;`);
  };
  topM.customProgramCacheKey = () => 'dioTop';
  const box = new THREE.Mesh(new THREE.BoxGeometry(BLOCK.w, BLOCK.h, BLOCK.d, 1, 1, 1), [faceM, faceM, topM, faceM, faceM, faceM]);
  box.position.y = -BLOCK.h / 2; box.receiveShadow = true; box.castShadow = true;
  group.add(box);
  // a crumbly lip of soil along the top edge of the cut face
  // ---- the floor far below and a dark backdrop
  const floor = new THREE.Mesh(new THREE.CircleGeometry(30, 48), new THREE.MeshStandardMaterial({ color: '#141A1A', roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -BLOCK.h - 0.6; floor.receiveShadow = true; group.add(floor);
  const bgM = new THREE.ShaderMaterial({
    uniforms: { uA: { value: new THREE.Color('#2C3C3A') }, uB: { value: new THREE.Color('#060809') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uA, uB; varying vec3 vP; void main(){ vec3 d = normalize(vP); float g = exp(-pow(length(d.xy - vec2(0., 0.12)) / 0.75, 2.)) * smoothstep(0., 0.5, -d.z);
      gl_FragColor = vec4(mix(uB, uA, g), 1.); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const bg = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 16), bgM); bg.renderOrder = -10; group.add(bg);

  // ---- the plants: the mother plant and the shoot (sucker)
  const PU = plantUniforms();
  const plants = plantField(plantGeometry(1), PU, [
    { x: CORM.x, z: CORM.z, rot: 0.6, s: 0.82, seed: 0.37 },
    { x: 0.43, z: FACE - 0.08, y: -0.04, rot: 2.1, s: 0.26, seed: 0.71 },
  ]);
  group.add(plants.mesh);
  // the shoot's own little corm (a lump that comes out with it)
  const lumpG = new THREE.SphereGeometry(1, 40, 24);
  { const p = lumpG.attributes.position; const r = mulberry(4);
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i); const k = 1 + 0.08 * Math.sin(v.x * 7 + v.y * 5) + 0.05 * Math.sin(v.z * 11); void r; p.setXYZ(i, v.x * 0.12 * k, v.y * 0.1 * k, v.z * 0.11 * k); } lumpG.computeVertexNormals(); }
  const lumpM = new THREE.MeshStandardMaterial({ color: '#8A6A44', roughness: 0.85, emissive: new THREE.Color('#5FE4FF'), emissiveIntensity: 0 });
  const lump = new THREE.Mesh(lumpG, lumpM); lump.castShadow = true;
  // little roots hanging off the lump
  const lr = []; const rr = mulberry(12);
  for (let k = 0; k < 7; k++) {
    const a = rr() * Math.PI * 2, pts = [];
    let p = new THREE.Vector3(Math.cos(a) * 0.08, -0.06, Math.sin(a) * 0.08);
    const dir = new THREE.Vector3(Math.cos(a) * 0.5, -1, Math.sin(a) * 0.5).normalize();
    for (let i = 0; i < 8; i++) { pts.push(p.clone()); p = p.clone().addScaledVector(dir, 0.025); dir.x += (rr() - 0.5) * 0.4; dir.z += (rr() - 0.5) * 0.4; dir.normalize(); }
    lr.push(taperTube(pts, 0.006, 0.002, 5));
  }
  const lumpRoots = new THREE.Mesh(mergeTubes(lr), new THREE.MeshStandardMaterial({ color: '#C8B48C', roughness: 0.7 }));
  const sucker = new THREE.Group(); sucker.add(lump, lumpRoots); group.add(sucker);
  sucker.position.set(0.43, -0.1, FACE - 0.06);

  // ---- roots on the cut face (relief: tubes half sunk into the face)
  const rnd = mulberry(77);
  const roots = [], tips = [];
  const NR = 16;
  for (let k = 0; k < NR; k++) {
    const a = -Math.PI * (0.05 + 0.9 * (k + rnd() * 0.6) / NR);              // round the bottom half of the corm
    const rr0 = Math.sqrt(CORM.r * CORM.r - (FACE - CORM.z) ** 2) * 0.95;
    let p = new THREE.Vector3(CORM.x + Math.cos(a) * rr0 * CORM.sx, CORM.y + Math.sin(a) * rr0 * CORM.sy, FACE - 0.004);
    let dir = new THREE.Vector3(Math.cos(a) * 1.3, Math.sin(a) - 0.4, 0).normalize();
    const pts = [p.clone()], L = 0.45 + rnd() * 0.55, n = 26;
    for (let i = 1; i < n; i++) {
      dir.x += (rnd() - 0.5) * 0.35; dir.y += (rnd() - 0.5) * 0.35 - 0.04; dir.z = 0; dir.normalize();
      p = p.clone().addScaledVector(dir, L / n);
      p.x = Math.max(-BLOCK.w / 2 + 0.05, Math.min(BLOCK.w / 2 - 0.05, p.x)); p.y = Math.max(-BLOCK.h + 0.06, p.y);
      p.z = FACE - 0.004 + 0.002 * Math.sin(i);
      pts.push(p.clone());
    }
    roots.push(taperTube(pts, 0.016, 0.005, 8, null, k)); tips.push(pts[pts.length - 1].clone());
    // laterals
    for (let b = 0; b < 3; b++) {
      const i0 = 5 + Math.floor(rnd() * 16); let q = pts[i0].clone();
      let d2 = new THREE.Vector3(dir.y * (rnd() > 0.5 ? 1 : -1), -dir.x, 0).normalize();
      const lp = [q.clone()];
      for (let i = 0; i < 9; i++) { d2.x += (rnd() - 0.5) * 0.5; d2.y += (rnd() - 0.5) * 0.5 - 0.05; d2.normalize(); q = q.clone().addScaledVector(d2, 0.018); q.z = FACE - 0.003; lp.push(q.clone()); }
      const lt = taperTube(lp, 0.006, 0.002, 5, null, k);
      lt.au = lt.au.map((u) => (i0 / (n - 1)) + u * 0.25);                  // infection runs on from the parent root
      roots.push(lt);
    }
  }
  const rootM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 });
  rootM.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aU; attribute float aId; varying float vU; varying float vId; varying vec3 vOP2;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = aU; vId = aId; vOP2 = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nuniform float uInfR, uShield, uTime; varying float vU; varying float vId; varying vec3 vOP2;
      vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 c = mix(lin(vec3(0.86, 0.78, 0.6)), lin(vec3(0.66, 0.52, 0.34)), smoothstep(0.2, 0.9, vU));
        c *= 0.85 + 0.25 * vnoise(vec2(vU * 80., vId * 3.));
        float inf = smoothstep(0., 0.08, uInfR * (1.25 + 0.3 * fract(vId * 0.37)) - (1. - vU));
        c = mix(c, lin(vec3(0.42, 0.09, 0.05)), inf);
        diffuseColor.rgb = c;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float inf2 = smoothstep(0., 0.08, uInfR * (1.25 + 0.3 * fract(vId * 0.37)) - (1. - vU));
        float front = exp(-pow((uInfR * (1.25 + 0.3 * fract(vId * 0.37)) - (1. - vU)) / 0.05, 2.)) * step(0.01, uInfR);
        totalEmissiveRadiance += vec3(1.0, 0.18, 0.06) * (inf2 * 0.35 + front * 2.5);
        totalEmissiveRadiance += vec3(0.37, 0.88, 1.0) * uShield * (0.25 + 0.75 * smoothstep(0.5, 1., vU)) * 1.2;`);
  };
  rootM.customProgramCacheKey = () => 'dioRoot';
  const rootMesh = new THREE.Mesh(mergeTubes(roots), rootM); rootMesh.castShadow = true; rootMesh.receiveShadow = true;
  group.add(rootMesh);

  // ---- the fungus: threads that creep from the soil to the root tips (aT = when each point is reached, 0..1)
  const hy = []; const hr = mulberry(5);
  const starts = [[-1.5, -0.55], [-1.5, -1.2], [-0.9, -1.48], [0.2, -1.48], [1.0, -1.48], [1.58, -0.8], [1.58, -0.35], [-1.55, -0.25]];
  let maxL = 0; const raw = [];
  for (let k = 0; k < tips.length; k++) {
    const s = starts[k % starts.length];
    let p = new THREE.Vector3(s[0] + (hr() - 0.5) * 0.2, s[1] + (hr() - 0.5) * 0.15, FACE + 0.002);
    const tgt = tips[k].clone(); tgt.z = FACE + 0.002;
    const pts = [p.clone()]; let L = 0; let dir = tgt.clone().sub(p).normalize();
    for (let i = 0; i < 160 && p.distanceTo(tgt) > 0.02; i++) {
      const want = tgt.clone().sub(p).normalize();
      dir.lerp(want, 0.22); dir.x += (hr() - 0.5) * 0.9; dir.y += (hr() - 0.5) * 0.9; dir.z = 0; dir.normalize();
      const st = 0.018; p = p.clone().addScaledVector(dir, st); L += st; pts.push(p.clone());
    }
    pts.push(tgt.clone());
    raw.push({ pts, L }); maxL = Math.max(maxL, L);
  }
  for (const [k, r] of raw.entries()) {
    const off = (maxL - r.L) / maxL * 0.9;                                   // every thread arrives at the same moment
    const times = r.pts.map((_, i) => off + (1 - off) * i / (r.pts.length - 1));
    hy.push(taperTube(r.pts, 0.0032, 0.0022, 4, times, k));
    // side branches that fan out into the soil
    for (let b = 0; b < 2; b++) {
      const i0 = Math.floor(hr() * (r.pts.length - 8)); let q = r.pts[i0].clone();
      let d2 = new THREE.Vector3(hr() - 0.5, hr() - 0.5, 0).normalize(); const bp = [q.clone()], bt = [times[i0]];
      const nb = 6 + Math.floor(hr() * 10);
      for (let i = 0; i < nb; i++) { d2.x += (hr() - 0.5) * 0.9; d2.y += (hr() - 0.5) * 0.9; d2.normalize(); q = q.clone().addScaledVector(d2, 0.016); bp.push(q.clone()); bt.push(times[i0] + (i + 1) * 0.012); }
      hy.push(taperTube(bp, 0.002, 0.001, 4, bt, k));
    }
  }
  const hypM = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute float aT; attribute float aId; varying float vT; varying float vId; void main(){ vT = aT; vId = aId;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform float uHyp, uFizz, uTime; varying float vT; varying float vId;
      void main(){ if (vT > uHyp) discard;
        float head = exp(-pow((uHyp - vT) / 0.025, 2.));
        float pulse = 0.75 + 0.25 * sin(vT * 90. - uTime * 8. + vId);
        vec3 c = vec3(1.0, 0.2, 0.06) * (1.1 * pulse + 5. * head);
        c = mix(c, vec3(0.16, 0.14, 0.13), uFizz);
        gl_FragColor = vec4(c, 1.); }`,
  });
  const hyphae = new THREE.Mesh(mergeTubes(hy), hypM); group.add(hyphae);

  // ---- the spade
  const spade = new THREE.Group();
  const bladeS = new THREE.Shape(); bladeS.moveTo(-0.11, 0.3); bladeS.lineTo(0.11, 0.3); bladeS.lineTo(0.11, 0.06); bladeS.quadraticCurveTo(0.1, -0.02, 0, -0.04); bladeS.quadraticCurveTo(-0.1, -0.02, -0.11, 0.06); bladeS.lineTo(-0.11, 0.3);
  const bladeG = new THREE.ExtrudeGeometry(bladeS, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.003, bevelSegments: 2 });
  bladeG.translate(0, 0, -0.003);
  const steel = new THREE.MeshPhysicalMaterial({ color: '#9AA0A4', metalness: 1, roughness: 0.35 });
  const sb = new THREE.Mesh(bladeG, steel); sb.castShadow = true;
  const shaftG = new THREE.CylinderGeometry(0.018, 0.02, 1.4, 12); shaftG.translate(0, 0.3 + 0.7, 0);
  const sh2 = new THREE.Mesh(shaftG, new THREE.MeshStandardMaterial({ color: '#6B4A2A', roughness: 0.6 })); sh2.castShadow = true;
  spade.add(sb, sh2); group.add(spade); spade.visible = false;

  // ---- lights
  const key = new THREE.DirectionalLight('#FFE2C0', 3.2); key.position.set(-3, 5, 4); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0003; key.shadow.normalBias = 0.01;
  Object.assign(key.shadow.camera, { left: -4, right: 4, top: 5, bottom: -3, near: 0.5, far: 20 }); key.shadow.camera.updateProjectionMatrix();
  const rim = new THREE.DirectionalLight('#8FD0FF', 2.0); rim.position.set(3, 3, -4);
  const hemi = new THREE.HemisphereLight('#B8CCD8', '#2A2018', 0.55);
  group.add(key, key.target, rim, rim.target, hemi);
  return { group, U, PU, plants, sucker, lumpM, spade, rootMesh, hyphae, key, rim, hemi, FACE, tips };
}

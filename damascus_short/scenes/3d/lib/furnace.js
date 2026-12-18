// scenes/3d/lib/furnace.js -- a South Indian crucible furnace at night: a clay ring full of glowing charcoal, a row of
// clay crucibles, the hero crucible that gets iron and leaves, a clay lid, then sits in the coals and opens up
// (cutaway) to show the iron drinking up carbon, melting, and setting into a cake of wootz steel.
// Furnace space: the ground at y = 0; the furnace centre at (0, 0, 0); crucible row in front (+z).
import * as THREE from 'three';
import { patch, mulberry, fbm as fbmJS } from '/scenes/3d/lib/common.js';
import { clay, ground, hotIron, molten } from '/scenes/3d/lib/materials.js';
import { flameSprite } from '/scenes/3d/lib/desk.js';

// crucible profile (outer then inner), metres: about 13 cm tall, 7 cm across
const OUT = [[0, 0], [0.022, 0.001], [0.031, 0.012], [0.035, 0.05], [0.036, 0.11], [0.038, 0.128], [0.041, 0.13]];
const INN = [[0.035, 0.13], [0.031, 0.126], [0.029, 0.11], [0.028, 0.05], [0.024, 0.02], [0.012, 0.014], [0, 0.013]];
const PROF = [...OUT, ...INN].map(([x, y]) => new THREE.Vector2(x, y));
export const CRU = { rIn: (y) => (y < 0.02 ? 0.012 + (0.024 - 0.012) * (y - 0.014) / 0.006 : y < 0.05 ? 0.024 + 0.004 * (y - 0.02) / 0.03 : 0.028 + 0.001 * (y - 0.05) / 0.06), floor: 0.013, top: 0.13 };

function charcoalBed(n, R0, mat) {
  const R = mulberry(21);
  const geo = new THREE.IcosahedronGeometry(1, 0);
  const inst = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const rnd = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const a = R() * Math.PI * 2, r = Math.sqrt(R()) * R0;
    const s = 0.012 + R() * 0.02;
    e.set(R() * 6, R() * 6, R() * 6); q.setFromEuler(e);
    m.compose(new THREE.Vector3(Math.cos(a) * r, 0.11 + R() * 0.06 - r * 0.1, Math.sin(a) * r), q, new THREE.Vector3(s * (0.8 + R() * 0.6), s * (0.6 + R() * 0.4), s));
    inst.setMatrixAt(i, m); rnd[i] = R();
  }
  geo.setAttribute('aRnd', new THREE.InstancedBufferAttribute(rnd, 1));
  inst.castShadow = false; inst.receiveShadow = true;
  return inst;
}

function coalMaterial() {
  const U = { uT: { value: 0 }, uGlow: { value: 1 }, uCutZ: { value: 9 }, uHole: { value: new THREE.Vector3(0, 0, 0) } };
  const m = new THREE.MeshStandardMaterial({ color: 0x141210, roughness: 0.95, flatShading: true });
  patch(m, { uniforms: U,
    vHead: 'attribute float aRnd; varying float vR; varying vec3 vLoc;',
    vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vR = aRnd; vLoc = (instanceMatrix * vec4(position, 1.)).xyz;' },
    fHead: 'uniform float uT, uGlow, uCutZ; uniform vec3 uHole; varying float vR; varying vec3 vLoc;',
    frag: { '#include <clipping_planes_fragment>': '#include <clipping_planes_fragment>\n if (vLoc.z > uCutZ || length(vLoc.xz - uHole.xy) < uHole.z) discard;',
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      float n = vnoise3(vLoc * 70. + vec3(0., uT * 0.3, 0.)) * 0.6 + vnoise3(vLoc * 200.) * 0.4;
      float pulse = 0.75 + 0.25 * sin(uT * (1.5 + vR * 2.) + vR * 30.);
      float cr = smoothstep(0.45, 0.8, n);
      float up = smoothstep(-0.3, 0.6, normal.y);
      vec3 hot = mix(vec3(1.2, 0.18, 0.02), vec3(4.5, 1.5, 0.25), cr);
      totalEmissiveRadiance += hot * uGlow * pulse * (0.25 + 0.75 * cr) * (0.55 + 0.45 * (1. - up)) * (0.6 + 0.8 * vR);` } });
  return { mat: m, U };
}

function rock(seed, s) {
  const g = new THREE.IcosahedronGeometry(1, 2);
  const p = g.attributes.position, R = mulberry(seed);
  const o = [R() * 10, R() * 10];
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
    const k = 0.7 + 0.5 * fbmJS(v.x * 1.7 + o[0], v.y * 1.7 + v.z * 1.3 + o[1], 3);
    p.setXYZ(i, v.x * k * s, v.y * k * s * 0.75, v.z * k * s);
  }
  g.computeVertexNormals();
  return g;
}

function leafMaterial() {
  const U = { uChar: { value: 0 } };
  const m = new THREE.MeshStandardMaterial({ color: 0x2F6A1E, roughness: 0.6, side: THREE.DoubleSide, alphaTest: 0.5 });
  patch(m, { uniforms: U, vHead: 'varying vec2 vL;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vL = uv;' },
    fHead: 'uniform float uChar; varying vec2 vL;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      vec2 p = vL - 0.5; float w = 0.42 * (1. - pow(abs(p.y * 2.), 1.6));
      if (abs(p.x) > w) discard;
      float rib = smoothstep(0.02, 0.0, abs(p.x)) + 0.4 * smoothstep(0.015, 0.0, abs(fract((p.y + abs(p.x) * 0.9) * 9.) - 0.5) * 0.2);
      diffuseColor.rgb *= 0.85 + 0.5 * rib;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.025, 0.02), uChar);` } });
  return { mat: m, U };
}

export function buildFurnace({ D = 60 } = {}) {
  const group = new THREE.Group();
  const gnd = new THREE.Mesh(new THREE.CircleGeometry(4, 64), ground({ color: 0x3A2A1E, scale: 3 })); gnd.rotation.x = -Math.PI / 2; gnd.receiveShadow = true; group.add(gnd);
  // the furnace: a thick clay ring, charcoal heaped inside
  const fc = clay({ color: 0x8A4E2E, soot: 0.9 });
  const ringPts = [[0.36, 0], [0.38, 0.02], [0.37, 0.2], [0.35, 0.26], [0.31, 0.27], [0.29, 0.25], [0.29, 0.05], [0.27, 0.0]].map(([x, y]) => new THREE.Vector2(x, y));
  const ring = new THREE.Mesh(new THREE.LatheGeometry(ringPts, 64), fc.mat); ring.castShadow = true; ring.receiveShadow = true; group.add(ring);
  const coal = coalMaterial();
  const bed = charcoalBed(420, 0.28, coal.mat); group.add(bed);
  const glow = new THREE.PointLight(0xFF7A2A, 6, 4, 1.4); glow.position.set(0, 0.35, 0); glow.castShadow = true; glow.shadow.mapSize.set(1024, 1024); glow.shadow.bias = -0.002; group.add(glow);
  const flames = [];
  const R = mulberry(31);
  for (let i = 0; i < 9; i++) { const f = flameSprite(); const a = R() * 6.28, r = R() * 0.2; f.mesh.position.set(Math.cos(a) * r, 0.2, Math.sin(a) * r); f.U.uI.value = 0.55; group.add(f.mesh); flames.push([f, R(), R()]); }
  // the row of crucibles waiting in front, and the hero crucible (whole, or cut open)
  const cc = clay({ color: 0xA0643E, soot: 0.25 });
  const row = [];
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.LatheGeometry(PROF, 36), cc.mat); m.position.set(-0.36 + i * 0.13, 0, 0.62 + (i % 2) * 0.05); m.rotation.y = i; m.castShadow = true; m.receiveShadow = true; group.add(m); row.push(m); }
  const hero = new THREE.Group(); group.add(hero);
  const hc = clay({ color: 0xA0643E, soot: 0.3 });
  const backHalf = new THREE.Mesh(new THREE.LatheGeometry(PROF, 36, 0, Math.PI), hc.mat);
  const frontMat = hc.mat.clone(); frontMat.onBeforeCompile = hc.mat.onBeforeCompile; frontMat.customProgramCacheKey = () => 'cruFront'; frontMat.transparent = true;
  const frontHalf = new THREE.Mesh(new THREE.LatheGeometry(PROF, 36, Math.PI, Math.PI), frontMat);
  for (const m of [backHalf, frontHalf]) { m.castShadow = true; m.receiveShadow = true; hero.add(m); }
  // the cut faces (the wall's cross-section) at x = 0, seen from -x
  const sh = new THREE.Shape(PROF.slice(0, OUT.length).map((v) => new THREE.Vector2(v.x, v.y)).concat(PROF.slice(OUT.length).map((v) => new THREE.Vector2(v.x, v.y))));
  const cutMat = new THREE.MeshStandardMaterial({ color: 0x7A3E22, roughness: 0.95, emissive: new THREE.Color(0xFF5A10), emissiveIntensity: 0 });
  const cutA = new THREE.Mesh(new THREE.ShapeGeometry(sh), cutMat); cutA.rotation.y = -Math.PI / 2; hero.add(cutA);
  const cutB = cutA.clone(); cutB.scale.x = -1; hero.add(cutB);
  // the lid: a clay cap pressed on, with a rim of fresh clay
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.041, 0.016, 32), hc.mat); lid.castShadow = true; hero.add(lid);
  const seal = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.0065, 10, 40), new THREE.MeshStandardMaterial({ color: 0x7A5A44, roughness: 1 })); seal.rotation.x = Math.PI / 2; hero.add(seal);
  // inside: iron pieces, leaves, carbon specks, the melt, the cake
  const iron = hotIron();
  const pieces = [];
  const PR = mulberry(5);
  for (let i = 0; i < 7; i++) {
    const m = new THREE.Mesh(rock(40 + i, 0.0105 + PR() * 0.004), iron.mat); m.castShadow = true;
    const a = PR() * 6.28, r = PR() * 0.012;
    pieces.push({ m, rest: new THREE.Vector3(Math.cos(a) * r, 0.026 + i * 0.0075, Math.sin(a) * r), rot: new THREE.Euler(PR() * 3, PR() * 3, PR() * 3), delay: i * 0.06 });
    hero.add(m);
  }
  const leaf = leafMaterial();
  const leaves = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.05), leaf.mat); m.castShadow = true;
    leaves.push({ m, rest: new THREE.Vector3((PR() - 0.5) * 0.03, 0.08 + i * 0.006, (PR() - 0.5) * 0.03), rot: new THREE.Euler(-1.3 + PR() * 0.6, PR() * 6, PR() * 0.8), delay: i * 0.07 });
    hero.add(m);
  }
  const melt = molten();
  const poolGeo = new THREE.CylinderGeometry(1, 1, 1, 40, 1);
  const pool = new THREE.Mesh(poolGeo, melt.mat); hero.add(pool);
  // the cake: a low dome with a dendritic, crystalline skin; glows, then cools
  const cakeU = { uHeat: { value: 1 }, uCool: { value: 0 } };
  const cakeMat = new THREE.MeshPhysicalMaterial({ color: 0x55575A, metalness: 1, roughness: 0.35 });
  patch(cakeMat, { uniforms: cakeU, vHead: 'varying vec3 vLoc;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLoc = position;' },
    fHead: `varying vec3 vLoc; uniform float uHeat, uCool; float gD;
      float dendr(vec2 p){ float d = 0.; for (int i = 0; i < 3; i++){ float a = float(i) * 1.047; vec2 r = vec2(cos(a), sin(a));
        float s = dot(p, r); float b = dot(p, vec2(-r.y, r.x)); d = max(d, smoothstep(0.08, 0.0, abs(fract(s * 2.) - 0.5) - 0.02 * vnoise(p * 9.)) * smoothstep(0.3, 0.6, vnoise(vec2(b * 3., s)))); } return d; }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 p = vLoc.xz * 900.;
        vec2 cell = floor(p / 40.); vec2 lp = mod(p, 40.) / 40. - 0.5;
        float rot = h21(cell) * 6.28; lp = mat2(cos(rot), -sin(rot), sin(rot), cos(rot)) * lp;
        gD = dendr(lp * 3.);
        diffuseColor.rgb *= 0.55 + 0.7 * gD;`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        float k = uHeat * (0.8 + 0.2 * vnoise(vLoc.xz * 300.)) * (1. - 0.3 * gD);
        vec3 c = mix(vec3(0.6, 0.02, 0.0), vec3(1.6, 0.35, 0.03), smoothstep(0.0, 0.45, k)); c = mix(c, vec3(3.6, 1.8, 0.5), smoothstep(0.45, 0.9, k));
        totalEmissiveRadiance += c * smoothstep(0., 0.1, k);`,
    } });
  const cakePts = []; for (let i = 0; i <= 16; i++) { const u = i / 16; cakePts.push(new THREE.Vector2(u * 0.0275, 0.014 * (1 - Math.pow(u, 2.6)) + 0.0)); }
  cakePts.push(new THREE.Vector2(0.0275, 0)); cakePts.reverse();
  const cake = new THREE.Mesh(new THREE.LatheGeometry(cakePts, 48), cakeMat); cake.castShadow = true; hero.add(cake);
  // carbon: dark specks from the leaves streaming into the iron
  const CN = 260; const cpos = new Float32Array(CN * 3), cdat = new Float32Array(CN * 4); const CR2 = mulberry(77);
  for (let i = 0; i < CN; i++) { const a = CR2() * 6.28, r = CR2() * 0.024; cpos[i * 3] = Math.cos(a) * r; cpos[i * 3 + 1] = 0.075 + CR2() * 0.035; cpos[i * 3 + 2] = Math.sin(a) * r; cdat[i * 4] = CR2(); cdat[i * 4 + 1] = (CR2() - 0.5) * 0.02; cdat[i * 4 + 2] = (CR2() - 0.5) * 0.02; cdat[i * 4 + 3] = CR2(); }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.BufferAttribute(cpos, 3)); cg.setAttribute('aD', new THREE.BufferAttribute(cdat, 4));
  const carbonU = { uK: { value: 0 }, uOp: { value: 0 }, uPx: { value: 1920 } };
  const carbon = new THREE.Points(cg, new THREE.ShaderMaterial({ uniforms: carbonU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec4 aD; uniform float uK, uPx; varying float vA;
      void main(){ float k = clamp(uK * 1.6 - aD.x * 0.6, 0., 1.);
        vec3 tgt = vec3(aD.y, 0.03 + aD.w * 0.02, aD.z);
        vec3 p = mix(position, tgt, k * k * (3. - 2. * k)) + vec3(sin(k * 9. + aD.x * 20.) * 0.004, 0., cos(k * 7. + aD.w * 20.) * 0.004);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = mv.z > -0.02 ? 0. : clamp(0.0016 * projectionMatrix[1][1] * uPx * 0.5 / -mv.z, 1., 20.);
        vA = sin(3.14159 * k) * (0.4 + 0.6 * aD.w); }`,
    fragmentShader: `uniform float uOp; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float m = exp(-dot(d, d) * 14.); gl_FragColor = vec4(vec3(3.2, 1.1, 0.25) * m * vA * uOp, 1.); }` }));
  carbon.frustumCulled = false; hero.add(carbon);
  // night: a deep blue sky dome with a few stars and palm silhouettes on the horizon
  const skyU = { uT: { value: 0 } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(30, 48, 24), new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `varying vec3 vD; uniform float uT;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float palm(vec2 p, float x0, float s){ p.x -= x0; p /= s; float trunk = step(abs(p.x + 0.04 * p.y * p.y), 0.012) * step(0., p.y) * step(p.y, 1.);
        vec2 q = p - vec2(-0.04, 1.); float a = atan(q.y, q.x); float r = length(q);
        float fr = step(r, 0.45 * (0.55 + 0.45 * abs(sin(a * 4.5)))) * step(-0.6, q.y) * step(r, 0.42) * smoothstep(0.0, 0.25, abs(sin(a * 4.5)));
        return max(trunk, fr); }
      void main(){
        float y = vD.y;
        vec3 c = mix(vec3(0.018, 0.024, 0.05), vec3(0.004, 0.006, 0.018), smoothstep(0.0, 0.6, y));
        c += vec3(0.09, 0.05, 0.03) * exp(-max(y, 0.) * 10.);
        vec2 sp = vec2(atan(vD.x, vD.z), y) * 220.; vec2 id = floor(sp);
        float st = step(0.995, h(id)) * smoothstep(0.05, 0.25, y) * (0.6 + 0.4 * sin(uT * 3. + h(id + 3.) * 30.));
        c += vec3(1.2, 1.1, 1.0) * st * 0.6;
        float ax = atan(vD.x, -vD.z);
        float pm = 0.; for (int i = 0; i < 6; i++) { float fi = float(i); pm = max(pm, palm(vec2(ax, y + 0.02), -1.0 + fi * 0.42 + 0.1 * sin(fi * 7.), 0.16 + 0.05 * fract(fi * 0.37))); }
        float hill = step(y, 0.02 + 0.03 * sin(ax * 3.) + 0.015 * sin(ax * 11.));
        c = mix(c, vec3(0.006, 0.006, 0.01), max(pm, hill));
        gl_FragColor = vec4(c, 1.);
      }` }));
  sky.renderOrder = -10; sky.frustumCulled = false; group.add(sky);
  const moon = new THREE.DirectionalLight(0x8FA8E0, 0.35); moon.position.set(2, 4, -3); group.add(moon, moon.target);
  const rim = new THREE.DirectionalLight(0xFF9A50, 0.0); group.add(rim);
  return { group, coal, bed, ring, fc, glow, flames, row, hero, backHalf, frontHalf, frontMat, cutA, cutB, cutMat, lid, seal, pieces, leaves, leaf, iron, pool, melt, cake, cakeU, carbon, carbonU, hc, cc, skyU, moon };
}

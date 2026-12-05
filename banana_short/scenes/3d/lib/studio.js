// scenes/3d/lib/studio.js -- the table-top hero set: an old plank table in a dark room lit by one warm window, dust in
// the light; a hand of bananas (instanced fingers: the Gros Michel, which morphs into the Cavendish), and a slate board
// with a single Cavendish, a chef's knife that slices it, and the cut face with its tiny black specks.
//   buildStudio(P) -> { group, key, rim, fill, hand: {...}, slice: {...}, knife, motes, shaft }
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';
import { fingerGeometry, bananaMaterial, crownGeometry, crownMaterial, handLayout, capGeometry, sectionTexture, spine, SHAPE } from './banana.js';

function tableMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP2 = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vWP2;
      vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vWP2.xz - vec2(0., -1000.) * 0.;
        float pw = 0.19; float k = floor(q.y / pw); float f = fract(q.y / pw);
        float h = fract(sin(k * 78.233) * 43758.5);
        vec2 g = vec2(q.x * 2.2 + h * 10., f * 3.);
        float grain = fbm(vec2(q.x * 1.5 + h * 7., f * 14. + fbm(vec2(q.x * 0.8, f * 3.)) * 3.));
        float lines = 0.5 + 0.5 * sin(f * 90. + grain * 14. + q.x * 2.);
        vec3 c = mix(lin(vec3(0.36, 0.22, 0.12)), lin(vec3(0.55, 0.36, 0.2)), h * 0.6 + grain * 0.4);
        c *= 0.82 + 0.18 * lines;
        // knots
        vec2 kn = vec2(fract(q.x * 0.6 + h * 3.) - 0.5, f - 0.3 - 0.4 * h);
        float knot = smoothstep(0.06, 0.0, length(kn * vec2(1.6, 4.)));
        c = mix(c, lin(vec3(0.16, 0.09, 0.05)), knot * step(0.55, h));
        // the gaps between planks, wear and scratches
        float gap = smoothstep(0.012, 0.0, min(f, 1. - f) * pw);
        c *= 1. - gap * 0.85;
        float scr = smoothstep(0.985, 1., vnoise(vec2(q.x * 3. + q.y * 40., q.y * 3. - q.x * 30.) * 4.));
        c = mix(c, c * 1.5, scr * 0.5);
        c *= 0.85 + 0.25 * fbm(q * 3.);
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = 0.42 + 0.3 * fbm(vWP2.xz * 6.);`);
  };
  m.customProgramCacheKey = () => 'studioTable';
  return m;
}

function slateMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vOP;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float n = fbm(vOP.xz * 40.), l = fbm(vec2(vOP.x * 4., vOP.z * 90.));
        diffuseColor.rgb = vec3(0.012, 0.013, 0.015) * (0.75 + 0.5 * n) * (0.9 + 0.2 * l);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.048, 0.045), smoothstep(0.012, 0.0125, vOP.y) * 0.0);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = 0.72 + 0.2 * fbm(vOP.xz * 25.);`);
  };
  m.customProgramCacheKey = () => 'slate';
  return m;
}

function knifeGeometry() {
  // blade: tip at +X, edge on y = 0, spine at y = 0.046; thickness along Z
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.0);
  sh.bezierCurveTo(0.08, -0.002, 0.16, 0.004, 0.205, 0.03);
  sh.bezierCurveTo(0.17, 0.04, 0.1, 0.046, 0.0, 0.046);
  sh.lineTo(-0.012, 0.046); sh.lineTo(-0.012, 0.0); sh.lineTo(0, 0);
  const blade = new THREE.ExtrudeGeometry(sh, { depth: 0.0018, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0006, bevelSegments: 2, curveSegments: 32 });
  blade.translate(0, 0, -0.0009);
  const hs = new THREE.Shape();
  const r = 0.012;
  hs.moveTo(-0.012, 0.03); hs.lineTo(-0.11, 0.032); hs.quadraticCurveTo(-0.128, 0.032, -0.128, 0.018);
  hs.lineTo(-0.128, 0.012); hs.quadraticCurveTo(-0.128, 0.0, -0.11, 0.002); hs.lineTo(-0.012, 0.006); hs.lineTo(-0.012, 0.03);
  const handle = new THREE.ExtrudeGeometry(hs, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 4, curveSegments: 16 });
  handle.translate(0, 0.012, -0.008);
  void r;
  return { blade, handle };
}

export function buildStudio(P) {
  const group = new THREE.Group();
  // ---- the room: table, a dark wall far behind, a soft floor bounce
  const table = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.06, 2.6), tableMat());
  table.position.y = -0.03; table.receiveShadow = true; group.add(table);
  const wallM = new THREE.ShaderMaterial({
    uniforms: { uA: { value: new THREE.Color('#2A1C12') }, uB: { value: new THREE.Color('#06050A') }, uWarm: { value: 1 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uA, uB; uniform float uWarm; varying vec3 vP;
      void main(){ vec3 d = normalize(vP); float g = smoothstep(-0.2, 0.6, d.y * 0.4 + 0.5 - abs(d.x) * 0.25);
        float spot = exp(-pow(length(d.xy - vec2(-0.25, 0.25)) / 0.5, 2.));
        gl_FragColor = vec4(mix(uB, uA, spot * uWarm) * (0.6 + 0.4 * g), 1.); }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const wall = new THREE.Mesh(new THREE.SphereGeometry(12, 32, 16), wallM); wall.renderOrder = -10; group.add(wall);
  // ---- lights: a warm window key (spot, shadows), a cool rim from behind, a low fill
  const key = new THREE.SpotLight('#FFD6A0', 40, 12, 0.5, 0.65, 1.6);
  key.position.set(-1.6, 2.2, 1.0); key.target.position.set(0, 0, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0002; key.shadow.normalBias = 0.002; key.shadow.radius = 4;
  key.shadow.camera.near = 0.5; key.shadow.camera.far = 6;
  group.add(key, key.target);
  const rim = new THREE.DirectionalLight('#9CC8FF', 1.6); rim.position.set(1.2, 1.0, -1.6); group.add(rim, rim.target);
  const fill = new THREE.HemisphereLight('#C8B8A8', '#3A2A1C', 0.35); group.add(fill);
  // ---- the light shaft and dust motes in it
  const shaftM = new THREE.ShaderMaterial({
    uniforms: { uOp: { value: 0.08 }, uCol: { value: new THREE.Color('#FFD8A8') } },
    vertexShader: 'varying vec3 vP; varying float vY; void main(){ vP = position; vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float uOp; uniform vec3 uCol; varying vec3 vP; varying float vY;
      void main(){ float r = length(vP.xz) / (0.05 + 0.3 * (1. - vY)); float a = (1. - smoothstep(0.2, 1., r)) * smoothstep(0., 0.3, vY) * smoothstep(1., 0.6, vY);
        gl_FragColor = vec4(uCol * a * uOp, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.35, 2.8, 32, 1, true), shaftM);
  shaft.position.copy(key.position).lerp(new THREE.Vector3(0, 0, 0), 0.5);
  shaft.lookAt(key.position); shaft.rotateX(Math.PI / 2);
  group.add(shaft);
  const NM = 500, rnd = mulberry(31);
  const mp = new Float32Array(NM * 3), ms = new Float32Array(NM);
  for (let i = 0; i < NM; i++) { mp.set([(rnd() - 0.5) * 1.6, rnd() * 1.4, (rnd() - 0.5) * 1.2], i * 3); ms[i] = rnd(); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3)); mg.setAttribute('aS', new THREE.BufferAttribute(ms, 1));
  const motesM = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uOp: { value: 1 }, uKey: { value: key.position }, uPx: { value: 1 } },
    vertexShader: `attribute float aS; uniform float uT, uPx; uniform vec3 uKey; varying float vA;
      void main(){ vec3 p = position + vec3(sin(uT * 0.3 + aS * 40.) * 0.05, -mod(uT * 0.012 + aS, 1.) * 0.2 + 0.1, cos(uT * 0.23 + aS * 30.) * 0.05);
        vec3 ax = normalize(-uKey); vec3 rel = p - uKey; float along = dot(rel, ax); float off = length(rel - ax * along);
        vA = smoothstep(0.08 + along * 0.13, 0.0, off) * (0.4 + 0.6 * fract(aS * 7.));
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = uPx * (1.5 + 2.5 * fract(aS * 13.)) * 2.0 / -mv.z; }`,
    fragmentShader: `uniform float uOp; varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); if (d > 0.5) discard;
      gl_FragColor = vec4(vec3(1.0, 0.86, 0.66) * vA * uOp * (1. - d * 2.) * 1.5, 1.); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(mg, motesM); motes.frustumCulled = false; group.add(motes);

  // ---- the hand: 8 instanced fingers on a crown, resting on the table
  const NHF = 8;
  const hgeo = fingerGeometry(120, 48);
  const hGlow = new THREE.InstancedBufferAttribute(new Float32Array(NHF * 4), 4); hGlow.setUsage(THREE.DynamicDrawUsage);
  const hMorph = new THREE.InstancedBufferAttribute(new Float32Array(NHF), 1); hMorph.setUsage(THREE.DynamicDrawUsage);
  hgeo.setAttribute('aGlow', hGlow); hgeo.setAttribute('aMorphI', hMorph);
  const hMat = bananaMaterial({ instanced: true });
  hMat.userData.U.uRipe.value = 1.15; hMat.userData.U.uSeed.value = 8.0;
  const handGroup = new THREE.Group(); group.add(handGroup);
  const handMesh = new THREE.InstancedMesh(hgeo, hMat, NHF);
  handMesh.castShadow = true; handMesh.receiveShadow = true; handMesh.frustumCulled = false;
  const lay = handLayout(NHF, 4);
  lay.forEach((m, i) => handMesh.setMatrixAt(i, m));
  const crown = new THREE.Mesh(crownGeometry(), crownMaterial()); crown.castShadow = true;
  const inner = new THREE.Group(); inner.add(handMesh, crown);
  // the hand lies with the fingers curving up off the table, turned a little towards the camera
  inner.scale.setScalar(1.0);
  inner.position.set(-0.09, 0.019, 0.0);
  handGroup.add(inner);
  handGroup.rotation.y = 0.5;

  // ---- the board, the banana to slice and the knife
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.014, 0.3), slateMat());
  board.position.set(0.0, 0.007, 0.0); board.castShadow = true; board.receiveShadow = true; board.material.envMapIntensity = 0.12;
  const sliceG = new THREE.Group(); sliceG.add(board); group.add(sliceG);
  const SC = 0.56;                                          // where the knife cuts (fraction along the finger)
  const sMat = bananaMaterial(); sMat.userData.U.uRipe.value = 1.2; sMat.userData.U.uSeed.value = 3.0;
  const backG = fingerGeometry(90, 40, -0.012, SC), frontG = fingerGeometry(60, 40, SC, 1);
  const tex = sectionTexture();
  const specks = tex.userData.specks;
  const capU = { uSpeck: { value: 0 }, uSp: { value: specks.map(([x, y]) => new THREE.Vector2(0.5 + x * 0.47, 0.5 + y * 0.47)) } };
  const capM = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.32, clearcoat: 0.35, clearcoatRoughness: 0.3, sheen: 0.2, sheenColor: new THREE.Color('#FFF0C0') });
  capM.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, capU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vUv3;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvUv3 = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uSpeck; uniform vec2 uSp[${specks.length}]; varying vec2 vUv3;`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float ring = 0.;
        for (int i = 0; i < ${specks.length}; i++) { float d = length(vUv3 - uSp[i]); ring = max(ring, exp(-pow((d - 0.03) / 0.004, 2.)) * 0.8 + exp(-d * d / 0.0004) * 0.25); }
        totalEmissiveRadiance += vec3(0.4, 0.9, 1.0) * ring * uSpeck * 1.6;`);
  };
  capM.customProgramCacheKey = () => 'cap';
  const back = new THREE.Group(), front = new THREE.Group();
  const bm = new THREE.Mesh(backG, sMat), fm = new THREE.Mesh(frontG, sMat);
  const bc = new THREE.Mesh(capGeometry(SC, 1), capM), fc = new THREE.Mesh(capGeometry(SC, -1), capM);
  for (const o of [bm, fm]) { o.castShadow = true; o.receiveShadow = true; }
  back.add(bm, bc); front.add(fm, fc);
  // lying on its side: the finger's curve in the table plane; local Z (ring "b") points up
  const lie = new THREE.Group(); lie.rotation.x = -Math.PI / 2; lie.position.set(-0.11, 0.014 + SHAPE.cav.R * 0.98, 0.06);
  lie.add(back, front); sliceG.add(lie);
  const cutSp = spine(SC, SHAPE.cav);                         // finger-local point and tangent at the cut
  // knife
  const kg = knifeGeometry();
  const steel = new THREE.MeshPhysicalMaterial({ color: '#D8DCE0', metalness: 1, roughness: 0.2, clearcoat: 0.3 });
  const wood = new THREE.MeshStandardMaterial({ color: '#2A1A12', roughness: 0.45 });
  const knife = new THREE.Group();
  const kb = new THREE.Mesh(kg.blade, steel), kh = new THREE.Mesh(kg.handle, wood);
  kb.castShadow = true; kh.castShadow = true; knife.add(kb, kh);
  for (const x of [-0.035, -0.065, -0.095]) {
    const rv = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0032, 0.0225, 12), steel); rv.rotation.x = Math.PI / 2; rv.position.set(x, 0.031, 0); knife.add(rv);
  }
  sliceG.add(knife);
  return {
    group, table, key, rim, fill, wall, wallM, shaft, shaftM, motes, motesM,
    hand: { group: handGroup, inner, mesh: handMesh, mat: hMat, aGlow: hGlow, aMorph: hMorph, n: NHF, crown },
    slice: { group: sliceG, lie, back, front, mat: sMat, capU, cutSp, SC, board },
    knife,
  };
}

// scenes/3d/lib/field.js -- the plantation: 3 x 3 farms of banana plants on a gently rolling valley floor, dirt
// roads and drainage ditches between them, jungle hills in the haze, a tropical sky; the fungus as glowing red threads
// in the soil (an infection front per farm), floodwater, a pair of rubber boots leaving red prints, a machete.
//   buildField(P, renderer) -> { group, sky, U (ground/sky uniforms), plants (manager), water, boots, machete, prints, groundH }
import * as THREE from 'three';
import { NOISE, mulberry, fbm as fbmJS } from './common.js';
import { plantGeometry, plantUniforms, plantMaterial, plantDepthMaterial } from './plant.js';

export const FARM = { n: 3, plants: 15, sp: 2.6, gap: 9 };           // farms per side, plants per farm side, spacing, road
export const FARM_SIZE = FARM.plants * FARM.sp;                      // 39 m
export const FIELD_HALF = (FARM.n * FARM_SIZE + (FARM.n - 1) * FARM.gap) / 2;
export function farmOrigin(fx, fz) {                                 // the farm's corner (min x, min z)
  return [-FIELD_HALF + fx * (FARM_SIZE + FARM.gap), -FIELD_HALF + fz * (FARM_SIZE + FARM.gap)];
}

export function groundH(x, z) {
  const big = (fbmJS(x * 0.004 + 3.1, z * 0.004 + 7.7, 3) - 0.5) * 6;
  const r = Math.sqrt(x * x + z * z);
  const valley = Math.max(0, r - 160) * 0.12;                          // the land rises away from the farms
  return big + valley * valley * 0.02;
}

function skyMaterial(U) {
  return new THREE.ShaderMaterial({
    uniforms: U, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `
      ${NOISE}
      uniform vec3 uTop, uHor, uSunCol, uSunDir, uCloudCol; uniform float uCloud, uTime, uStorm;
      varying vec3 vD;
      void main(){
        vec3 d = normalize(vD); float y = d.y;
        vec3 c = mix(uHor, uTop, pow(clamp(y, 0., 1.), 0.55));
        float sd = max(dot(d, normalize(uSunDir)), 0.);
        c += uSunCol * (pow(sd, 900.) * 40. + pow(sd, 12.) * 0.35 + pow(sd, 3.) * 0.12);
        // clouds: a soft layer projected onto a plane
        if (y > 0.0) {
          vec2 q = d.xz / (y + 0.12) * 1.6 + vec2(uTime * 0.01, 0.);
          float n = fbm(q * 1.3) * 0.65 + fbm(q * 3.7 + 4.) * 0.35;
          float cl = smoothstep(0.52 - 0.18 * uCloud, 0.78, n) * smoothstep(0.0, 0.18, y);
          vec3 cc = mix(uCloudCol, uSunCol * 1.4, pow(sd, 6.) * 0.6) * (0.75 + 0.35 * fbm(q * 5.));
          cc = mix(cc, cc * 0.45, uStorm * smoothstep(0.5, 0.9, n));
          c = mix(c, cc, cl * (0.85 + 0.15 * uStorm));
        }
        c = mix(c, uHor * 0.7, smoothstep(0.0, -0.2, y));
        gl_FragColor = vec4(c, 1.);
      }`,
  });
}

function groundMaterial(U) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP2 = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        ${NOISE}
        uniform vec4 uInf[9]; uniform float uInfAmt, uTime, uWet, uGM; uniform vec3 uRed; uniform vec2 uField;
        varying vec3 vWP2;
        vec3 lin(vec3 c){ return pow(c, vec3(2.2)); }
        float infAt(vec2 p, out float front){
          float best = 0.; front = 0.;
          float jit = (fbm(p * 0.06) - 0.5) * 14. + (vnoise(p * 0.4) - 0.5) * 2.5;
          for (int i = 0; i < 9; i++){
            vec4 f = uInf[i]; if (f.z <= 0.) continue;
            float d = length(p - f.xy) + jit;
            float inside = 1. - smoothstep(f.z - 4., f.z, d);
            best = max(best, inside * f.w);
            front = max(front, exp(-pow((d - f.z) / 3.5, 2.)) * f.w);
          }
          return best;
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 p = vWP2.xz;
        float n1 = fbm(p * 0.35), n2 = fbm(p * 2.3 + 5.), n3 = vnoise(p * 9.);
        vec3 soil = mix(lin(vec3(0.33, 0.24, 0.16)), lin(vec3(0.46, 0.35, 0.24)), n1);
        soil *= 0.85 + 0.3 * n3;
        // furrows along x between the rows of plants
        float row = 0.5 + 0.5 * cos(p.y / 2.6 * 6.2831 + 3.1416);
        soil *= 0.88 + 0.16 * row;
        // dry leaf litter and grass tufts
        vec3 litter = mix(lin(vec3(0.55, 0.42, 0.22)), lin(vec3(0.42, 0.3, 0.16)), n2);
        float lit = smoothstep(0.45, 0.62, fbm(p * 1.1 + 2.)) * (0.4 + 0.6 * row);
        vec3 grass = mix(lin(vec3(0.24, 0.36, 0.1)), lin(vec3(0.36, 0.45, 0.16)), n2);
        float gr = smoothstep(0.5, 0.7, fbm(p * 0.6 + 9.)) * (1. - row * 0.6);
        vec3 c = mix(soil, litter, lit * 0.8);
        c = mix(c, grass, gr * 0.7);
        // the roads between the farms (pale dirt) and the ditches along them (dark, wet)
        vec2 fq = (p + uField.x) / uField.y; vec2 fl = fract(fq);
        float gapF = 1. - ${(FARM_SIZE / (FARM_SIZE + FARM.gap)).toFixed(4)};
        float road = max(step(1. - gapF, fl.x), step(1. - gapF, fl.y)) * step(0., fq.x) * step(0., fq.y) * step(fq.x, ${FARM.n}. - gapF * 0.5 + 0.001) * step(fq.y, ${FARM.n}. - gapF * 0.5 + 0.001);
        float ring = step(abs(p.x), uField.x + 1.) * step(abs(p.y), uField.x + 1.);
        vec3 roadC = mix(lin(vec3(0.58, 0.48, 0.34)), lin(vec3(0.5, 0.4, 0.28)), n2) * (0.9 + 0.2 * n3);
        c = mix(c, roadC, road * ring);
        vec2 dd = abs(fl - (1. - gapF * 0.5)) * uField.y;
        float ditch = (1. - smoothstep(0.6, 1.0, min(dd.x, dd.y))) * road * ring;
        c = mix(c, lin(vec3(0.16, 0.14, 0.1)), ditch * 0.85);
        // outside the farms: rough grass
        c = mix(c, mix(lin(vec3(0.22, 0.32, 0.1)), lin(vec3(0.3, 0.38, 0.14)), n1), (1. - ring) * 0.85);
        // wet after the flood
        c *= 1. - 0.35 * uWet;
        // the fungus: soil darkens inside the front, red threads glow in it
        float front; float inf = infAt(p, front) * uInfAmt;
        c = mix(c, c * vec3(0.55, 0.42, 0.36), inf * 0.7);
        diffuseColor.rgb = c;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.95, 0.35, uWet);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (inf + front > 0.001) {
          float front2 = front * uInfAmt; float inf2 = inf;
          vec2 q = vWP2.xz * 0.45;
          float th = abs(fbm(q + vec2(uTime * 0.02, 0.)) - 0.5) + abs(fbm(q * 2.3 + 7.) - 0.5) * 0.5;
          float threads = 1. - smoothstep(0.0, 0.035, th);
          float fine = 1. - smoothstep(0.0, 0.05, abs(vnoise(vWP2.xz * 3.) - 0.5));
          totalEmissiveRadiance += uRed * (threads * (inf2 * 0.7 + front2 * 3.5) + fine * front2 * 1.2 + front2 * 0.25);
        }`);
  };
  mat.customProgramCacheKey = () => 'fieldGround';
  return mat;
}

function hillsMesh() {
  const g = new THREE.CylinderGeometry(900, 900, 1, 160, 8, true);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = p.getY(i) + 0.5;
    const a = Math.atan2(z, x);
    const h = 40 + 90 * fbmJS(Math.cos(a) * 3 + 10, Math.sin(a) * 3 + 10, 5) + 60 * Math.max(0, Math.sin(a * 2 + 1)) ;
    const r = 900 - y * 120;
    p.setXYZ(i, Math.cos(a) * r, y * h - 5, Math.sin(a) * r);
  }
  g.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP2 = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nvarying vec3 vWP2;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float n = fbm(vWP2.xz * 0.02 + vWP2.y * 0.05) * 0.6 + vnoise(vWP2.xz * 0.15) * 0.4;
        diffuseColor.rgb = mix(vec3(0.03, 0.08, 0.02), vec3(0.08, 0.14, 0.04), n);`);
  };
  mat.customProgramCacheKey = () => 'hills';
  return new THREE.Mesh(g, mat);
}

function waterMaterial(U) {
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.0, transparent: true, envMapIntensity: 0.12 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP2;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWP2 = (modelMatrix * vec4(transformed, 1.)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\nuniform float uTime, uFlowR, uWaterA, uFront; uniform vec3 uRed; uniform vec2 uFlowDir; varying vec3 vWP2;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vWP2.xz - uFlowDir * uTime * 1.6;
        float n = fbm(q * 0.8), m = fbm(q * 3.1 + 2.);
        float edge = vWP2.x - uFront + (fbm(vWP2.xz * 1.5) - 0.5) * 0.8;
        if (edge > 0.) discard;
        float foam = exp(-edge * edge / 0.03) + smoothstep(0.62, 0.8, fbm(q * 4.)) * 0.5;
        diffuseColor.rgb = mix(vec3(0.09, 0.06, 0.03), vec3(0.2, 0.14, 0.07), n) * (0.85 + 0.3 * m);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.45, 0.38, 0.28), clamp(foam, 0., 1.) * 0.6);
        diffuseColor.a = uWaterA;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        vec2 qq = vWP2.xz - uFlowDir * uTime * 1.6;
        float e = 0.05; float h0 = fbm(qq * 2.), hx = fbm((qq + vec2(e, 0.)) * 2.), hz = fbm((qq + vec2(0., e)) * 2.);
        vec3 bump = normalize(vec3(-(hx - h0) / e * 0.05, 1., -(hz - h0) / e * 0.05));
        normal = normalize((viewMatrix * vec4(bump, 0.)).xyz);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        vec2 q3 = vWP2.xz - uFlowDir * uTime * 2.2;
        float st = 1. - smoothstep(0., 0.025, abs(fbm(q3 * vec2(0.6, 2.4) ) - 0.5));
        totalEmissiveRadiance += uRed * st * uFlowR * 1.3;`);
  };
  mat.customProgramCacheKey = () => 'flood';
  return mat;
}

function bootGeometry() {
  // a wellington boot: a rounded foot and a shaft, merged; +X is the toe, the sole at y = 0
  const foot = new THREE.SphereGeometry(1, 24, 12);
  foot.scale(0.15, 0.065, 0.058); foot.translate(0.05, 0.05, 0);
  const sole = new THREE.CylinderGeometry(1, 1, 1, 24); sole.scale(0.155, 0.03, 0.06); sole.translate(0.045, 0.015, 0);
  const shaft = new THREE.CylinderGeometry(0.068, 0.06, 0.38, 20, 4, true); shaft.translate(-0.02, 0.24, 0);
  const rim = new THREE.TorusGeometry(0.068, 0.008, 6, 20); rim.rotateX(Math.PI / 2); rim.translate(-0.02, 0.43, 0);
  const geos = [foot, sole, shaft, rim].map((g) => g.toNonIndexed());
  const n = geos.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3); let o = 0;
  for (const g of geos) { pos.set(g.attributes.position.array, o); o += g.attributes.position.array.length; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

function macheteGroup() {
  const g = new THREE.Group();
  const sh = new THREE.Shape();
  sh.moveTo(0, -0.022); sh.lineTo(0.42, -0.03); sh.quadraticCurveTo(0.52, -0.02, 0.5, 0.035); sh.lineTo(0.05, 0.022); sh.lineTo(0, 0.022); sh.lineTo(0, -0.022);
  const blade = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.002, bevelSegments: 1 }),
    new THREE.MeshStandardMaterial({ color: '#8A8C88', roughness: 0.35, metalness: 0.85 }));
  const mud = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.0042, bevelEnabled: false }), new THREE.MeshStandardMaterial({ color: '#3A2616', roughness: 0.9, transparent: true, opacity: 0.85 }));
  mud.position.z = -0.0006; mud.scale.set(0.45, 1.02, 1); mud.position.x = 0.27;
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.015, 0.15, 12), new THREE.MeshStandardMaterial({ color: '#2A1A12', roughness: 0.6 }));
  handle.rotation.z = Math.PI / 2; handle.position.set(-0.075, 0, 0.0015);
  g.add(blade, mud, handle);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return { group: g, mud };
}

export function buildField(P, renderer) {
  const group = new THREE.Group();
  const rnd = mulberry(77);
  const U = {
    uTop: { value: new THREE.Color('#3D78C2') }, uHor: { value: new THREE.Color('#CFE0EA') }, uSunCol: { value: new THREE.Color('#FFE2B8') },
    uSunDir: { value: new THREE.Vector3(0.5, 0.45, 0.3).normalize() }, uCloudCol: { value: new THREE.Color('#F4F1EA') },
    uCloud: { value: 0.6 }, uTime: { value: 0 }, uStorm: { value: 0 },
    uInf: { value: Array.from({ length: 9 }, () => new THREE.Vector4(0, 0, 0, 0)) }, uInfAmt: { value: 1 }, uWet: { value: 0 }, uGM: { value: 0 },
    uRed: { value: new THREE.Color('#FF2A10').multiplyScalar(1.0) }, uField: { value: new THREE.Vector2(FIELD_HALF, FARM_SIZE + FARM.gap) },
    uFlowR: { value: 0 }, uWaterA: { value: 0.92 }, uFlowDir: { value: new THREE.Vector2(1, 0) }, uFront: { value: 0 },
  };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24), skyMaterial(U));
  sky.renderOrder = -10; sky.frustumCulled = false; group.add(sky);
  // ground: a big plane, finer near the farms
  const gg = new THREE.PlaneGeometry(1800, 1800, 360, 360); gg.rotateX(-Math.PI / 2);
  const gp = gg.attributes.position;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    gp.setY(i, groundH(x, z) + (Math.abs(x) < FIELD_HALF && Math.abs(z) < FIELD_HALF ? 0.06 * Math.cos(z / FARM.sp * Math.PI * 2 + Math.PI) : 0));
  }
  gg.computeVertexNormals();
  const ground = new THREE.Mesh(gg, groundMaterial(U)); ground.receiveShadow = true; group.add(ground);
  const hills = hillsMesh(); group.add(hills);

  // ---------------------------------------------------------------- the plants (all farms), drawn as near + far LODs
  const rec = [];
  for (let fx = 0; fx < FARM.n; fx++) for (let fz = 0; fz < FARM.n; fz++) {
    const [x0, z0] = farmOrigin(fx, fz);
    for (let i = 0; i < FARM.plants; i++) for (let j = 0; j < FARM.plants; j++) {
      const x = x0 + (i + 0.5) * FARM.sp + (rnd() - 0.5) * 0.5, z = z0 + (j + 0.5) * FARM.sp + (rnd() - 0.5) * 0.4;
      rec.push({ x, z, y: groundH(x, z), rot: rnd() * Math.PI * 2, s: 0.85 + 0.3 * rnd(), seed: rnd(), farm: fx * FARM.n + fz, i, j, fx, fz,
        health: 0, grow: 1, glow: 0 });
    }
  }
  const PU = plantUniforms();
  const mk = (detail, n) => {
    const g = plantGeometry(detail);
    const st = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); st.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('aState', st);
    const m = new THREE.InstancedMesh(g, plantMaterial(PU), n);
    m.customDepthMaterial = plantDepthMaterial(PU);
    m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
    return { m, st, n };
  };
  const NEAR = 420;
  const near = mk(1, NEAR), far = mk(0, rec.length);
  const M = new THREE.Matrix4(), Qt = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), Pv = new THREE.Vector3();
  const plants = {
    rec, PU,
    /** Fill the two LOD meshes: the plants nearest the camera (inside its view) at full detail. */
    commit(cam, { nearR = 45, cull = true } = {}) {
      const cp = cam.position, fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);
      const o = group.position;
      const list = [];
      for (let k = 0; k < rec.length; k++) {
        const r = rec[k];
        if (r.grow <= 0.001) continue;
        const dx = r.x + o.x - cp.x, dy = r.y + o.y + 2 - cp.y, dz = r.z + o.z - cp.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (cull && d > 8 && (dx * fwd.x + dy * fwd.y + dz * fwd.z) / d < 0.35) continue;   // behind / far outside the view
        list.push([d, k]);
      }
      list.sort((a, b) => a[0] - b[0]);
      let nn = 0, nf = 0;
      for (const [d, k] of list) {
        const r = rec[k];
        const tgt = d < nearR && nn < NEAR ? near : far;
        const i = tgt === near ? nn++ : nf++;
        Qt.setFromAxisAngle(Y, r.rot); S.setScalar(r.s); Pv.set(r.x, r.y - 0.05, r.z);
        M.compose(Pv, Qt, S); tgt.m.setMatrixAt(i, M);
        tgt.st.setXYZW(i, r.health, r.grow, r.glow, r.seed);
      }
      near.m.count = nn; far.m.count = nf;
      for (const L of [near, far]) { L.m.instanceMatrix.needsUpdate = true; L.st.needsUpdate = true; }
    },
  };

  // ---------------------------------------------------------------- floodwater, boots, prints, machete
  const water = new THREE.Mesh(new THREE.PlaneGeometry(60, 60, 1, 1), waterMaterial(U));
  water.rotation.x = -Math.PI / 2; water.receiveShadow = true; water.visible = false; group.add(water);
  const bootMat = new THREE.MeshPhysicalMaterial({ color: '#3B5230', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.3 });
  const bootG = bootGeometry();
  const legMat = new THREE.MeshStandardMaterial({ color: '#6B5E45', roughness: 1.0 });
  const boots = [0, 1].map(() => {
    const g = new THREE.Group();
    const b = new THREE.Mesh(bootG, bootMat); b.castShadow = true; g.add(b);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.07, 0.7, 16), legMat); leg.position.set(-0.02, 0.75, 0); leg.castShadow = true; g.add(leg);
    const mud = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshStandardMaterial({ color: '#3B2817', roughness: 0.95 }));
    mud.scale.set(0.16, 0.035, 0.065); mud.position.set(0.045, 0.012, 0); g.add(mud);
    group.add(g);
    return g;
  });
  const printMat = new THREE.ShaderMaterial({
    uniforms: { uRed: U.uRed }, transparent: true, depthWrite: false,
    vertexShader: 'attribute float aAge; varying vec2 vU; varying float vA; void main(){ vU = uv; vA = aAge; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 uRed; varying vec2 vU; varying float vA;
      void main(){ vec2 q = (vU - 0.5) * vec2(2.0, 2.4); float r = length(q * vec2(1., 1.0 + 0.4 * step(0., q.y)));
        float sh = 1. - smoothstep(0.75, 0.95, r); float rim = exp(-pow((r - 0.8) / 0.08, 2.));
        if (vA <= 0.) discard;
        vec3 c = vec3(0.07, 0.045, 0.03) * sh + uRed * (rim * 2.2 + sh * 0.5) * smoothstep(0.0, 0.6, vA);
        gl_FragColor = vec4(c, max(sh * 0.75, rim * vA)); }`,
  });
  const NPR = 12;
  const prG = new THREE.PlaneGeometry(0.34, 0.16); prG.rotateX(-Math.PI / 2);
  const prAge = new THREE.InstancedBufferAttribute(new Float32Array(NPR), 1); prG.setAttribute('aAge', prAge);
  const prints = new THREE.InstancedMesh(prG, printMat, NPR); prints.frustumCulled = false; group.add(prints);
  const machete = macheteGroup(); group.add(machete.group);

  // ---------------------------------------------------------------- light
  const sun = new THREE.DirectionalLight('#FFE7C4', 3.2); sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06;
  group.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight('#BFD6F0', '#5A4630', 0.9); group.add(hemi);
  return { group, sky, ground, hills, U, plants, water, boots, prints, prAge, NPR, machete, sun, hemi };
}

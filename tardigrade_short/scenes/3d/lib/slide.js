// scenes/3d/lib/slide.js -- a microscope slide in darkfield light: black depths, a glass floor with dust that catches
// the light, out-of-focus specks drifting above it, a water drop that falls and spreads into a dome, ornamented eggs
// (a shell covered in little cones, like Richtersius eggs), frost for the frozen moss sample, and a glass needle.
// Units: the water bear is about 1 long; the glass is the plane y = GROUND.
import * as THREE from 'three';
import { NOISE } from './common.js';
import { GROUND } from './bear.js';

export function buildSlide() {
  const group = new THREE.Group();
  const U = { uT: { value: 0 }, uFrost: { value: 0 }, uWet: { value: 0 }, uWetC: { value: new THREE.Vector2() }, uTint: { value: new THREE.Color('#0D1A24') } };
  // the glass: nearly black, a soft pool of light under the animal, dust and scratches, frost, a wet patch
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(60, 60, 1, 1), new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'varying vec3 vW; varying vec2 vP; void main(){ vP = position.xy; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE} uniform float uT, uFrost, uWet; uniform vec2 uWetC; uniform vec3 uTint; varying vec3 vW; varying vec2 vP;
      void main(){
        vec2 p = vec2(vP.x, -vP.y);
        float r = length(p);
        vec3 c = uTint * (0.35 + 1.1 * exp(-r * r / 6.)) ;
        float dust = smoothstep(0.93, 0.985, vnoise(p * 90.)) * 0.7 + smoothstep(0.95, 0.99, vnoise(p * 210. + 3.)) * 0.5;
        float scratch = (1. - smoothstep(0.0, 0.015, abs(fract(p.x * 0.7 + p.y * 0.12 + vnoise(p * 0.5) * 0.4) - 0.5))) * smoothstep(0.7, 0.9, vnoise(p * 0.8 + 9.)) * 0.35;
        c += vec3(0.45, 0.65, 0.8) * (dust + scratch * 0.5) * exp(-r * r / 40.) * 0.35;
        // frost: a frosted, sparkling skin of ice on the glass (the crystals themselves are meshes)
        float f = fbm(p * 2.5) * 0.6 + fbm(p * 9. + 2.) * 0.4;
        float frost = smoothstep(0.3, 0.6, f + uFrost - 0.5) * uFrost;
        float spark = smoothstep(0.9, 0.99, vnoise(p * 160. + 7.));
        c = mix(c, vec3(0.32, 0.45, 0.6) * (0.5 + 0.6 * f) + vec3(0.8, 0.9, 1.0) * spark * 0.8, clamp(frost, 0., 1.) * 0.75);
        // the wet ring where a drop has spread
        float wr = length(p - uWetC);
        c += vec3(0.5, 0.75, 1.0) * uWet * (smoothstep(0.04, 0.0, abs(wr - 1.08)) * 0.22 + exp(-wr * wr * 3.) * 0.06);
        gl_FragColor = vec4(c, 1.);
      }`,
  }));
  glass.rotation.x = -Math.PI / 2; glass.position.y = GROUND - 0.002;
  glass.receiveShadow = false;
  group.add(glass);

  // specks drifting in the water above the glass (out of focus they become discs)
  const NS = 260, sp = new Float32Array(NS * 3), ss = new Float32Array(NS);
  let seed = 5; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < NS; i++) {
    const a = rnd() * 6.283, r = 1.2 + rnd() * 9;
    sp.set([Math.cos(a) * r, GROUND + 0.05 + rnd() * 3, Math.sin(a) * r], i * 3); ss[i] = rnd();
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(ss, 1));
  const specks = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aS; uniform float uT; varying float vA;
      void main(){ vec3 p = position + vec3(sin(uT * 0.3 + aS * 30.) * 0.15, sin(uT * 0.21 + aS * 17.) * 0.08, cos(uT * 0.25 + aS * 11.) * 0.15);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = (3. + 7. * aS) * (6. / -mv.z); vA = 0.25 + 0.75 * fract(aS * 7.3);
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard; gl_FragColor = vec4(vec3(0.55, 0.8, 1.0) * vA * (1. - d * d) * 0.9, 1.); }',
  }));
  specks.frustumCulled = false;
  group.add(specks);

  // the water drop: falls as a sphere, flattens into a dome on the glass (scale set per frame)
  const DU = { uAmt: { value: 1 } };
  const drop = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#BFE6FF'), roughness: 0.02, metalness: 0, transparent: true, opacity: 0.16, clearcoat: 1, clearcoatRoughness: 0.02,
    envMapIntensity: 2.2, specularIntensity: 1, ior: 1.33, depthWrite: false,
  }));
  drop.material.onBeforeCompile = (sh) => {
    sh.uniforms.uAmt = DU.uAmt;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uAmt;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { float ndv = abs(dot(normalize(vNormal), normalize(vViewPosition))); float rim = pow(max(1. - ndv, 0.), 3.);
          totalEmissiveRadiance += vec3(0.45, 0.8, 1.0) * rim * 1.6 * uAmt; diffuseColor.a = clamp(diffuseColor.a + rim * 0.6, 0., 1.) * uAmt; }`);
  };
  drop.renderOrder = 5;
  group.add(drop);

  // the eggs
  const eggs = buildEggs(6);
  group.add(eggs.group);

  // the glass needle (the poke): a long tapered rod with a rounded tip, catching the rim light
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.05, 4, 32, 1), new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#D8F0FF'), roughness: 0.05, transparent: true, opacity: 0.4, clearcoat: 1, envMapIntensity: 3.0, emissive: new THREE.Color('#5AA0E0'), emissiveIntensity: 0.6,
  }));
  needle.geometry.translate(0, 2, 0);
  const needleTip = new THREE.Mesh(new THREE.SphereGeometry(0.006, 12, 8), needle.material);
  needle.add(needleTip);
  needle.visible = false;
  group.add(needle);

  // ice crystals: hexagonal needles and plates on the glass around the sample and as rime on the tun itself
  const NC = 900;
  const cg = new THREE.CylinderGeometry(0.5, 0.5, 1, 6, 1); cg.translate(0, 0.5, 0);
  const cm = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#D6ECFF'), roughness: 0.08, clearcoat: 1, transparent: true, opacity: 0.85,
    emissive: new THREE.Color('#5FA8E0'), emissiveIntensity: 0.25, envMapIntensity: 2.0 });
  const crystals = new THREE.InstancedMesh(cg, cm, NC);
  const cryst = [];
  for (let i = 0; i < NC; i++) {
    const onTun = false;
    let pos, nrm;
    if (onTun) {                                   // over the tun's barrel (about 0.62 x 0.42 x 0.44)
      const u = rnd() * 2 - 1, a = rnd() * Math.PI;
      nrm = new THREE.Vector3(u * 0.8, Math.sin(a), Math.cos(a)).normalize();
      pos = new THREE.Vector3(nrm.x * 0.3, GROUND + 0.16 + nrm.y * 0.15, nrm.z * 0.2);
    } else {
      const a = rnd() * 6.283, r = 0.3 + Math.pow(rnd(), 0.7) * 2.6;
      pos = new THREE.Vector3(Math.cos(a) * r, GROUND, Math.sin(a) * r);
      nrm = new THREE.Vector3((rnd() - 0.5) * 1.6, 1, (rnd() - 0.5) * 1.6).normalize();
    }
    const needleK = rnd() < 0.7;
    const len = needleK ? 0.02 + rnd() * 0.08 : 0.006 + rnd() * 0.01, wid = needleK ? 0.004 + rnd() * 0.005 : 0.02 + rnd() * 0.03;
    cryst.push({ pos, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), nrm), len, wid, onTun, th: rnd() });
  }
  const cM = new THREE.Matrix4(), cS = new THREE.Vector3();
  function setFrost(f, tunScale = 1) {
    crystals.visible = f > 0.01;
    for (let i = 0; i < NC; i++) {
      const c = cryst[i];
      const k = clamp((f - c.th * 0.35) / 0.65);
      cS.set(c.wid * k, c.len * k, c.wid * k);
      const p = c.onTun ? new THREE.Vector3(c.pos.x * tunScale, GROUND + (c.pos.y - GROUND) * tunScale, c.pos.z * tunScale) : c.pos;
      cM.compose(p, c.q, cS);
      crystals.setMatrixAt(i, cM);
    }
    crystals.instanceMatrix.needsUpdate = true;
  }
  group.add(crystals);
  setFrost(0);
  return { group, U, glass, specks, drop, DU, eggs, needle, crystals, setFrost };
}

/** n ornamented eggs: a pale shell covered in short cones; each egg: set(i, {pos, s, glow}). */
const clamp = (x) => Math.min(1, Math.max(0, x));
export function buildEggs(n) {
  const group = new THREE.Group();
  const shell = new THREE.SphereGeometry(0.085, 40, 28);
  const cones = [];
  const N = 70, ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * ga;
    const dir = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const c = new THREE.ConeGeometry(0.014, 0.04, 8, 1);
    c.translate(0, 0.085 + 0.016, 0);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir));
    cones.push(c);
  }
  const merged = mergeGeos([shell, ...cones]);
  const mat = new THREE.MeshPhysicalMaterial({ color: new THREE.Color('#F2E6CF'), roughness: 0.35, clearcoat: 0.6, sheen: 0.6, sheenColor: new THREE.Color('#FFF4DC'),
    emissive: new THREE.Color('#FFD9A0'), emissiveIntensity: 0.05, transmission: 0 });
  const eggs = [];
  for (let i = 0; i < n; i++) { const m = new THREE.Mesh(merged, mat); m.castShadow = true; m.visible = false; group.add(m); eggs.push(m); }
  return {
    group, mat, eggs,
    set(i, { pos, s = 1, rot = 0 }) { const m = eggs[i]; m.visible = s > 0.01; m.position.copy(pos); m.scale.setScalar(Math.max(s, 0.001)); m.rotation.set(rot, rot * 1.3, 0); },
    hideAll() { for (const m of eggs) m.visible = false; },
  };
}

function mergeGeos(geos) {
  let nv = 0, ni = 0;
  for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nrm = new Float32Array(nv * 3), idx = new Uint32Array(ni);
  let ov = 0, oi = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array, ov * 3); nrm.set(g.attributes.normal.array, ov * 3);
    const c = g.attributes.position.count;
    if (g.index) { for (let k = 0; k < g.index.count; k++) idx[oi + k] = g.index.array[k] + ov; oi += g.index.count; }
    else { for (let k = 0; k < c; k++) idx[oi + k] = ov + k; oi += c; }
    ov += c;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
export { mergeGeos };

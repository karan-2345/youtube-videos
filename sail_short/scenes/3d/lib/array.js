// scenes/3d/lib/array.js -- the laser array on a high desert plateau at night (Starshot's "square kilometre of
// lasers", drawn smaller): a hexagonal field of emitters (a hex pad, a tilted housing, a glowing aperture), one thin beam
// rising from each, converging on a point high in the sky; the ground lit by the array; mountains around; airglow.
//   buildArray(opts) -> { group, u, set({t, power, beams}) , focus }
import * as THREE from 'three';
import { NOISE, patch, mulberry, fbm } from './common.js';
import { SPECTRUM } from './sky.js';

export function buildArray({ rings = 22, spacing = 5.2, seed = 4 } = {}) {
  const group = new THREE.Group();
  const rnd = mulberry(seed);
  // ---------------------------------------------------------------- terrain (a plateau ringed by mountains)
  const S = 7000, N = 240;
  const tg = new THREE.PlaneGeometry(S, S, N, N); tg.rotateX(-Math.PI / 2);
  const tp = tg.attributes.position;
  const hAt = (x, z) => {
    const r = Math.sqrt(x * x + z * z);
    const m = Math.max(0, (r - 1500) / 2200);
    const ridge = 1 - Math.abs(fbm(x * 0.0011 + 3, z * 0.0011, 5) * 2 - 1);
    return (fbm(x * 0.004, z * 0.004, 4) - 0.5) * 6 * Math.min(1, r / 300) + m * m * (260 + 420 * ridge) * (0.6 + 0.8 * fbm(x * 0.0007, z * 0.0007 + 9, 3));
  };
  for (let i = 0; i < tp.count; i++) tp.setY(i, hAt(tp.getX(i), tp.getZ(i)));
  tg.computeVertexNormals();
  const tu = { uPow: { value: 1 }, uCol: { value: new THREE.Color(0.4, 0.3, 1) } };
  const terrain = new THREE.Mesh(tg, patch(new THREE.MeshStandardMaterial({ color: '#3A2E26', roughness: 0.95, metalness: 0 }), {
    uniforms: tu, vHead: 'varying vec3 vWp;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.0)).xyz;' },
    fHead: 'uniform float uPow; uniform vec3 uCol; varying vec3 vWp;',
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        { float n = fbm(vWp.xz * 0.05), n2 = fbm(vWp.xz * 0.6 + 3.0), n3 = fbm(vWp.xz * 0.004);
          diffuseColor.rgb *= 0.55 + 0.6 * n + 0.25 * n2;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.42, 0.42, 0.45), smoothstep(0.55, 0.75, n3) * 0.6);
          float rock = smoothstep(40.0, 200.0, vWp.y);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.28, 0.25, 0.24) * (0.7 + 0.5 * n2), rock);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.55, 0.58, 0.64), smoothstep(380.0, 560.0, vWp.y + n * 80.0)); }`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float r = length(vWp.xz); totalEmissiveRadiance += uCol * uPow * (0.05 * exp(-r / 160.0) + 0.012 * exp(-r / 700.0)) * (0.7 + 0.6 * fbm(vWp.xz * 0.3)); }`,
    },
  }));
  terrain.receiveShadow = false;
  group.add(terrain);
  // ---------------------------------------------------------------- emitters (instanced)
  const cells = [];
  for (let q = -rings; q <= rings; q++) for (let r = -rings; r <= rings; r++) {
    const s = -q - r; if (Math.max(Math.abs(q), Math.abs(r), Math.abs(s)) > rings) continue;
    const x = spacing * (q + r / 2) * 1.0, z = spacing * r * 0.8660254;
    cells.push([x + (rnd() - 0.5) * 0.3, z + (rnd() - 0.5) * 0.3, rnd()]);
  }
  const n = cells.length;
  const padGeo = new THREE.CylinderGeometry(1.9, 2.05, 0.35, 6); padGeo.translate(0, 0.17, 0);
  const bodyGeo = new THREE.CylinderGeometry(0.62, 0.75, 1.5, 20); bodyGeo.translate(0, 1.05, 0);
  const ringGeo = new THREE.TorusGeometry(0.62, 0.07, 8, 28); ringGeo.rotateX(Math.PI / 2); ringGeo.translate(0, 1.8, 0);
  const lensGeo = new THREE.CircleGeometry(0.56, 28); lensGeo.rotateX(-Math.PI / 2); lensGeo.translate(0, 1.78, 0);
  const finGeo = new THREE.BoxGeometry(0.08, 0.9, 1.7); finGeo.translate(0, 0.7, 0);
  const metal = new THREE.MeshStandardMaterial({ color: '#B9BEC8', metalness: 0.85, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: '#2B2F38', metalness: 0.5, roughness: 0.55 });
  const lensU = { uCol: { value: new THREE.Color(0.4, 0.3, 1) }, uPow: { value: 1 }, uT: { value: 0 } };
  const lensMat = new THREE.ShaderMaterial({
    uniforms: lensU,
    vertexShader: `attribute float aSeed; varying float vS; varying vec2 vUv; void main(){ vS = aSeed; vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uPow, uT; varying float vS; varying vec2 vUv;
      void main(){ float r = length(vUv - 0.5) * 2.0; float c = exp(-r * r * 2.5) * 2.4 + 0.5; float fl = 0.9 + 0.1 * sin(uT * 7.0 + vS * 40.0);
        gl_FragColor = vec4(uCol * c * uPow * fl * 2.0 + vec3(1.0) * exp(-r * r * 9.0) * uPow * 0.9, 1.0); }`,
  });
  const mk = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, n); group.add(m); return m; };
  const pads = mk(padGeo, dark), bodies = mk(bodyGeo, metal), rimsM = mk(ringGeo, metal), lenses = mk(lensGeo, lensMat), fins = mk(finGeo, dark);
  const seeds = new Float32Array(n);
  const M = new THREE.Matrix4(), Qn = new THREE.Quaternion(), Sc = new THREE.Vector3(1, 1, 1);
  cells.forEach(([x, z, s], i) => {
    const y = hAt(x, z);
    Qn.setFromEuler(new THREE.Euler(0, s * Math.PI * 2, 0));
    M.compose(new THREE.Vector3(x, y, z), Qn, Sc);
    for (const m of [pads, bodies, rimsM, lenses, fins]) m.setMatrixAt(i, M);
    seeds[i] = s;
  });
  lenses.geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 1));
  // ---------------------------------------------------------------- beams: one thin line per emitter, converging on the focus
  const focus = new THREE.Vector3(0, 300, 0);
  const bGeo = new THREE.InstancedBufferGeometry();
  const bb = new THREE.PlaneGeometry(2, 1, 1, 24); bb.translate(0, 0.5, 0);
  bGeo.index = bb.index; bGeo.attributes.position = bb.attributes.position;
  const bStart = new Float32Array(n * 4);
  cells.forEach(([x, z, s], i) => bStart.set([x, hAt(x, z) + 1.8, z, s], i * 4));
  bGeo.setAttribute('aS', new THREE.InstancedBufferAttribute(bStart, 4));
  bGeo.instanceCount = n;
  const bu = { uFocus: { value: focus }, uW: { value: 0.22 }, uCol: { value: new THREE.Color(0.4, 0.3, 1) }, uPow: { value: 1 }, uT: { value: 0 }, uLen: { value: 1 } };
  const beams = new THREE.Mesh(bGeo, new THREE.ShaderMaterial({
    uniforms: bu,
    vertexShader: `attribute vec4 aS; uniform vec3 uFocus; uniform float uW, uLen; varying float vX, vY, vS, vD;
      void main(){
        vec3 a = (modelMatrix * vec4(aS.xyz, 1.0)).xyz, f = (modelMatrix * vec4(uFocus, 1.0)).xyz, d = normalize(f - a);
        float L = length(f - a) * uLen;
        vec3 P = a + d * L * position.y;
        vec3 toCam = normalize(cameraPosition - P);
        vec3 side = normalize(cross(d, toCam));
        float dist = length(cameraPosition - P);
        float w = uW * (1.0 + dist * 0.0012);       // never thinner than about a pixel far away
        P += side * position.x * w;
        vX = position.x; vY = position.y * L; vS = aS.w; vD = dist;
        gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.0);
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uPow, uT, uW; varying float vX, vY, vS, vD;
      void main(){
        float a = exp(-vX * vX * 3.0);
        float fade = 0.55 + 0.45 * exp(-vY / 160.0);
        float pulse = 0.85 + 0.15 * sin(vY * 0.05 - uT * 30.0 + vS * 20.0);
        gl_FragColor = vec4(uCol * a * fade * pulse * uPow * 0.7 / (1.0 + vD * 0.004), 1.0);
      }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  }));
  beams.frustumCulled = false;
  group.add(beams);
  // a ground haze dome over the array (light scattered in the air)
  const haze = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: bu,
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uPow; varying vec3 vP; void main(){ float h = clamp(vP.y, 0.0, 1.0); float r = length(vP.xz);
      gl_FragColor = vec4(uCol * uPow * 0.06 * (1.0 - h) * (1.0 - h) , 1.0); }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.BackSide,
  }));
  haze.scale.set(320, 140, 320);
  group.add(haze);
  // the array's light on the ground and on the emitters
  const glow = new THREE.PointLight(0x7060ff, 1, 900, 1.4); glow.position.set(0, 60, 0); group.add(glow);
  const moon = new THREE.DirectionalLight(0xa8b8e0, 0.22); moon.position.set(-400, 300, 500); group.add(moon, moon.target);
  const hemi = new THREE.HemisphereLight(0x22304a, 0x0a0806, 0.6); group.add(hemi);
  return {
    group, focus, hAt, radius: rings * spacing,
    set({ t = 0, power = 1, col, len = 1 }) {
      if (col) { bu.uCol.value.copy(col); lensU.uCol.value.copy(col); tu.uCol.value.copy(col); glow.color.copy(col); }
      bu.uPow.value = power; lensU.uPow.value = power; tu.uPow.value = power; bu.uT.value = t; lensU.uT.value = t; bu.uLen.value = len;
      glow.intensity = 9000 * power;
      beams.visible = power > 0.001 && len > 0.001;
    },
  };
}

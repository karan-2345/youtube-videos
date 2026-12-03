// scenes/3d/lib/arrows.js -- glossy glowing 3D force arrows. The base sits at the group's origin and the arrow points
// along +Y; set({len, op, t}) stretches the shaft (the head keeps its size) and runs light along it.
import * as THREE from 'three';
import { patch } from './common.js';

export function buildArrow(hex, { r = 0.07, head = 0.42 } = {}) {
  const color = new THREE.Color(hex);
  const group = new THREE.Group();
  const u = { uT: { value: 0 }, uLen: { value: 1 }, uCol: { value: color.clone() }, uOp: { value: 1 }, uFlow: { value: 1 } };
  const mat = patch(new THREE.MeshPhysicalMaterial({
    color: color.clone().multiplyScalar(0.55), metalness: 0.2, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.06,
    emissive: color.clone(), emissiveIntensity: 1.0, transparent: true, envMapIntensity: 1.2,
  }), {
    uniforms: u, vHead: 'varying float vY;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\nvY = (modelMatrix * vec4(transformed, 1.0)).y;' },
    fHead: 'uniform float uT, uLen, uOp, uFlow; uniform vec3 uCol; varying float vY;',
    frag: {
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float b = fract(vY * 1.6 - uT * 1.4); float band = smoothstep(0.0, 0.08, b) * (1.0 - smoothstep(0.08, 0.5, b));
          totalEmissiveRadiance = uCol * (0.9 + 1.6 * band * uFlow); }`,
      '#include <opaque_fragment>': '#include <opaque_fragment>\ngl_FragColor.a *= uOp;',
    },
  });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 24, 1), mat);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, head, 32, 1), mat);
  const capGeo = new THREE.SphereGeometry(r, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2);
  const cap = new THREE.Mesh(capGeo, mat);
  group.add(shaft, tip, cap);
  // a soft halo: a wider additive shell that glows at grazing angles
  const haloMat = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: `varying vec3 vN, vV; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uOp; varying vec3 vN, vV; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4(uCol * pow(f, 2.5) * 0.55 * uOp, 1.0); }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });
  const halo = new THREE.Mesh(new THREE.CylinderGeometry(r * 3.2, r * 3.2, 1, 24, 1, true), haloMat);
  const haloTip = new THREE.Mesh(new THREE.ConeGeometry(r * 5.5, head * 1.4, 24, 1, true), haloMat);
  group.add(halo, haloTip);
  for (const m of [shaft, tip, cap, halo, haloTip]) { m.renderOrder = 5; m.frustumCulled = false; }
  return {
    group, u,
    set({ len = 1, op = 1, t = 0, flow = 1 }) {
      const L = Math.max(len, head * 0.6);
      const sl = Math.max(0.001, L - head);
      shaft.scale.set(1, sl, 1); shaft.position.y = sl / 2;
      halo.scale.set(1, sl, 1); halo.position.y = sl / 2;
      tip.position.y = sl + head / 2; haloTip.position.y = sl + head * 0.55;
      const s = Math.min(1, len / (head * 0.6));
      tip.scale.setScalar(s); haloTip.scale.setScalar(s);
      u.uOp.value = op; u.uT.value = t; u.uLen.value = L; u.uFlow.value = flow;
      mat.opacity = op;
      group.visible = op > 0.003 && len > 0.01;
    },
  };
}

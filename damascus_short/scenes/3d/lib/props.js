// scenes/3d/lib/props.js -- studio props: a lump of Indian iron ore that an x-ray scan line turns to glass, showing
// glowing blue vanadium specks inside; a single grain of rice.
import * as THREE from 'three';
import { patch, mulberry, fbm as fbmJS } from '/scenes/3d/lib/common.js';

export function buildOre({ r = 0.085, seed = 12 } = {}) {
  const group = new THREE.Group();
  const geo = new THREE.IcosahedronGeometry(1, 5);
  const p = geo.attributes.position, R = mulberry(seed);
  const o = [R() * 10, R() * 10, R() * 10];
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
    const big = fbmJS(v.x * 1.3 + o[0], v.y * 1.3 + v.z * 0.9 + o[1], 4);
    const small = fbmJS(v.x * 5.1 + o[2], v.z * 5.1 - v.y * 3.7, 3);
    // a few flat fracture facets
    let k = 0.72 + 0.5 * big + 0.08 * small;
    for (const [nx, ny, nz, d] of [[0.7, 0.5, 0.5, 0.78], [-0.6, -0.3, 0.74, 0.8], [0.1, -0.95, 0.3, 0.7]]) { const dd = v.x * nx + v.y * ny + v.z * nz; if (dd * k > d) k = d / dd; }
    p.setXYZ(i, v.x * k * r, v.y * k * r * 0.82, v.z * k * r);
  }
  geo.computeVertexNormals();
  const U = { uScan: { value: -1 }, uX: { value: 0 }, uT: { value: 0 } };
  // the rock: dark grey-black magnetite with a metallic glitter and rusty patches; below the scan line it is cut away
  const rock = new THREE.MeshPhysicalMaterial({ color: 0x2A2726, metalness: 0.55, roughness: 0.55, clearcoat: 0.15 });
  patch(rock, { uniforms: U, vHead: 'varying vec3 vLoc;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLoc = position;' },
    fHead: 'varying vec3 vLoc; uniform float uScan, uX, uT; float gG, gRust;',
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        float sc = vLoc.y / ${r.toFixed(3)} - uScan + 0.06 * (vnoise3(vLoc * 200.) - 0.5);
        if (sc < 0.) discard;`,
      '#include <color_fragment>': `#include <color_fragment>
        float n = vnoise3(vLoc * 160.) * 0.5 + vnoise3(vLoc * 520.) * 0.5;
        gG = step(0.86, vnoise3(vLoc * 900.));                                  // glints
        gRust = smoothstep(0.64, 0.86, vnoise3(vLoc * 95. + 5.)) * smoothstep(0.3, 0.6, vnoise3(vLoc * 22. + 9.));
        diffuseColor.rgb *= 0.7 + 0.55 * n;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.09, 0.045), gRust * 0.65);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75, 0.75, 0.78), gG * 0.8);`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, 0.18, gG); roughnessFactor = mix(roughnessFactor, 0.9, gRust);',
      '#include <metalnessmap_fragment>': '#include <metalnessmap_fragment>\n metalnessFactor = mix(metalnessFactor, 1., gG); metalnessFactor *= 1. - gRust * 0.9;',
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        float edge = exp(-sc * sc * 900.);
        totalEmissiveRadiance += vec3(0.5, 1.6, 4.5) * edge * step(-0.5, uScan) * step(uScan, 1.2);`,
    } });
  const rockMesh = new THREE.Mesh(geo, rock); rockMesh.castShadow = true; rockMesh.receiveShadow = true; group.add(rockMesh);
  // the glass ghost: same shape, additive fresnel rim, shown below the scan line
  const glass = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vLoc; void main(){ vLoc = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vV = -mv.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec3 vLoc; uniform float uScan, uX;
      void main(){ float sc = vLoc.y / ${r.toFixed(3)} - uScan; if (sc > 0.) discard;
        float f = pow(max(1. - abs(dot(normalize(vN), normalize(vV))), 0.), 2.5);
        vec3 c = vec3(0.12, 0.32, 0.8) * (0.015 + 0.6 * f) * uX;
        gl_FragColor = vec4(c, 1.); }` });
  const ghost = new THREE.Mesh(geo, glass); ghost.renderOrder = 5; group.add(ghost);
  // the vanadium inside: a few hundred blue specks, a few bright ones
  const NV = 420, vp = new Float32Array(NV * 3), vr = new Float32Array(NV);
  for (let i = 0; i < NV; i++) { let x, y, z; do { x = R() * 2 - 1; y = R() * 2 - 1; z = R() * 2 - 1; } while (x * x + y * y + z * z > 1); vp[i * 3] = x * r * 0.62; vp[i * 3 + 1] = y * r * 0.5; vp[i * 3 + 2] = z * r * 0.62; vr[i] = R(); }
  const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.BufferAttribute(vp, 3)); vg.setAttribute('aR', new THREE.BufferAttribute(vr, 1));
  const VU = { uOp: { value: 0 }, uPx: { value: 1920 }, uT: { value: 0 }, uScan: U.uScan, uBoost: { value: 0 } };
  const vmat = new THREE.ShaderMaterial({ uniforms: VU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aR; uniform float uPx, uT, uScan, uBoost; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        float big = step(0.88, aR);
        float s = (0.0026 + 0.0045 * big) * (1. + 0.6 * uBoost) * projectionMatrix[1][1] * uPx * 0.5 / max(-mv.z, 1e-3);
        float below = step(position.y / ${r.toFixed(3)}, uScan);
        gl_PointSize = mv.z > -0.02 ? 0. : clamp(s, 1.5, 40.) * below;
        vA = (0.6 + 0.4 * sin(uT * 5. + aR * 40.)) * (0.7 + 1.3 * big) * clamp(4. / max(s, 4.), 0.35, 1.); }`,
    fragmentShader: `uniform float uOp; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float m = exp(-dot(d, d) * 18.); gl_FragColor = vec4(vec3(0.45, 1.0, 4.6) * m * vA * uOp, 1.); }` });
  const vpts = new THREE.Points(vg, vmat); vpts.frustumCulled = false; vpts.renderOrder = 6; group.add(vpts);
  return { group, U, VU, rockMesh, ghost, vpts, r };
}

/** One grain of long-grain white rice (about 7 mm long): pearly, slightly translucent at the ends. */
export function buildRice() {
  const geo = new THREE.SphereGeometry(1, 40, 24);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const tp = 1 - 0.22 * x * x;                         // a little pointed at the ends
    p.setXYZ(i, x * 0.0036, y * 0.00095 * tp, z * 0.00115 * tp + 0.00018 * x * x);
  }
  geo.computeVertexNormals();
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xF4EFE4, roughness: 0.35, sheen: 0.6, sheenColor: new THREE.Color(0xffffff), clearcoat: 0.3,
    emissive: new THREE.Color(0x2A2620), emissiveIntensity: 0.5 });
  patch(mat, { vHead: 'varying vec3 vLoc;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLoc = position;' }, fHead: 'varying vec3 vLoc;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float ridge = 0.5 + 0.5 * sin(atan(vLoc.y, vLoc.z) * 5. + vLoc.x * 300.);
      float n = vnoise3(vLoc * 3000.);
      diffuseColor.rgb *= 0.9 + 0.08 * ridge + 0.06 * n;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.95, 0.9, 0.78), smoothstep(0.0025, 0.0036, abs(vLoc.x)) * 0.5);` } });
  const m = new THREE.Mesh(geo, mat); m.castShadow = true;
  return { mesh: m, mat };
}

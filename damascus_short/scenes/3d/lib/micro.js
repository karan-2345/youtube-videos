// scenes/3d/lib/micro.js -- inside the etched steel, at microscope scale: a dark pearlite matrix (fine lamellae in
// colonies, "softer steel") with thousands of bright faceted carbide crystals (cementite, "hard crystals"). uBand moves
// every crystal from a scattered place to the nearest band line, in steps, one step per heat-and-hammer pulse; blue
// vanadium specks sit along the band lines (the seeds the crystals gather on).
// Micro space: the polished surface is the plane y = 0, x and z in [-2.2, 2.2]; bands run along x (stacked in z).
import * as THREE from 'three';
import { patch, mulberry } from '/scenes/3d/lib/common.js';

export const BAND_SP = 0.2;
// band field: F is a whole number on a band's centre line (same formula in JS and GLSL)
export const bandF = (x, z) => z / BAND_SP + 0.35 * Math.sin(x * 1.3 + 0.7 * Math.sin(z * 0.9)) + 0.15 * Math.sin(x * 3.1 + z * 0.5);
const BAND_GLSL = `float bandF(vec2 p){ return p.y / ${BAND_SP.toFixed(3)} + 0.35 * sin(p.x * 1.3 + 0.7 * sin(p.y * 0.9)) + 0.15 * sin(p.x * 3.1 + p.y * 0.5); }`;
export function onBand(x, j) { let z = j * BAND_SP; for (let k = 0; k < 6; k++) z = BAND_SP * (j - 0.35 * Math.sin(x * 1.3 + 0.7 * Math.sin(z * 0.9)) - 0.15 * Math.sin(x * 3.1 + z * 0.5)); return z; }

export function buildMicro({ n = 7000, half = 2.2 } = {}) {
  const group = new THREE.Group();
  const R = mulberry(41);
  // ---- the matrix: etched pearlite, dark, colonies of fine lamellae with a faint interference sheen
  const MU = { uHeat: { value: 0 }, uHeatX: { value: -9 }, uBand: { value: 1 }, uT: { value: 0 } };
  const mm = new THREE.MeshPhysicalMaterial({ color: 0x2A2C30, metalness: 0.2, roughness: 0.62 });
  patch(mm, { uniforms: MU, vHead: 'varying vec3 vLoc;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vLoc = position;' },
    fHead: `varying vec3 vLoc; uniform float uHeat, uHeatX, uBand, uT; ${BAND_GLSL} float gLam;
      vec2 cellOf(vec2 p, out float id){ vec2 i = floor(p), f = fract(p); float best = 9.; vec2 bo = vec2(0.);
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); vec2 c = o + vec2(h21(i + o), h21(i + o + 7.3)) - f; float d = dot(c, c); if (d < best) { best = d; bo = i + o; } }
        id = h21(bo * 1.7 + 3.1); return bo; }`,
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        vec2 p = vLoc.xy;          // plane geometry is xy before its rotation
        float id; cellOf(p * 9., id);
        float a = id * 6.2832; vec2 dir = vec2(cos(a), sin(a));
        float s = dot(p, dir) * 620.;
        float fw = fwidth(s);
        float lam = 0.5 + 0.5 * sin(s) * (1. - smoothstep(0.5, 1.4, fw));
        gLam = lam;
        float b = bandF(vec2(p.x, -p.y)); float near = 1. - smoothstep(0.08, 0.3, abs(b - floor(b + 0.5)));
        vec3 tint = mix(vec3(0.055, 0.05, 0.048), vec3(0.04, 0.045, 0.055), id);
        tint *= 0.7 + 0.45 * lam;
        tint += vec3(0.035, 0.02, 0.012) * smoothstep(0.75, 1., id) * lam;        // a little etch colour in some colonies
        float g = vnoise(p * 900.);
        tint += vec3(0.16, 0.155, 0.15) * near * uBand * smoothstep(0.55, 0.8, g);  // sub-visible crystals in the bands
        diffuseColor.rgb = tint;`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor = 0.5 + 0.2 * gLam;',
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        float hw = exp(-((vLoc.x - uHeatX) / 0.9) * ((vLoc.x - uHeatX) / 0.9));
        totalEmissiveRadiance += vec3(2.2, 0.55, 0.08) * uHeat * (0.35 + 0.65 * hw) * (0.7 + 0.3 * gLam);`,
    } });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(half * 5, half * 5, 1, 1), mm);
  plane.rotation.x = -Math.PI / 2; plane.receiveShadow = true; group.add(plane);
  // ---- the crystals
  const geo = new THREE.IcosahedronGeometry(1, 3);
  { const p = geo.attributes.position; const RR = mulberry(3); for (let i = 0; i < p.count; i++) { const k = 0.92 + RR() * 0.1; p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } geo.computeVertexNormals(); }
  const a0 = new Float32Array(n * 4), a1 = new Float32Array(n * 4), a2 = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const x = (R() * 2 - 1) * half, z = (R() * 2 - 1) * half;
    const j = Math.round(bandF(x, z));
    const xb = x + (R() - 0.5) * 0.05;
    const zb = onBand(xb, j) + (R() - 0.5) * 0.045 * (R() < 0.85 ? 1 : 3);
    const s = 0.005 + Math.pow(R(), 2.4) * 0.014;
    a0[i * 4] = x; a0[i * 4 + 1] = z; a0[i * 4 + 2] = s; a0[i * 4 + 3] = R();             // scattered place, size, rnd
    a1[i * 4] = xb; a1[i * 4 + 1] = zb; a1[i * 4 + 2] = R() * 6.28; a1[i * 4 + 3] = R(); // banded place, spin, step offset
    a2[i * 4] = 0.6 + R() * 1.2; a2[i * 4 + 1] = R() * 6.28; a2[i * 4 + 2] = R() * 6.28; a2[i * 4 + 3] = R();     // elongation, rot axes
  }
  const ig = new THREE.InstancedBufferGeometry(); ig.index = geo.index; ig.attributes.position = geo.attributes.position; ig.attributes.normal = geo.attributes.normal;
  ig.setAttribute('aP0', new THREE.InstancedBufferAttribute(a0, 4)); ig.setAttribute('aP1', new THREE.InstancedBufferAttribute(a1, 4)); ig.setAttribute('aP2', new THREE.InstancedBufferAttribute(a2, 4));
  ig.instanceCount = n;
  const CU = { uBand: { value: 1 }, uHeat: { value: 0 }, uHeatX: { value: -9 }, uGrow: { value: 1 }, uVblue: { value: 0 } };
  const cm = new THREE.MeshPhysicalMaterial({ color: 0xF2EEE6, metalness: 0.15, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.12 });
  patch(cm, { uniforms: CU,
    vHead: `attribute vec4 aP0, aP1, aP2; uniform float uBand, uHeat, uHeatX, uGrow; varying float vHot; varying float vR;
      mat3 rotY(float a){ float c = cos(a), s = sin(a); return mat3(c, 0., -s, 0., 1., 0., s, 0., c); }
      mat3 rotX(float a){ float c = cos(a), s = sin(a); return mat3(1., 0., 0., 0., c, s, 0., -s, c); }`,
    vert: {
      '#include <beginnormal_vertex>': `#include <beginnormal_vertex>
        mat3 RM = rotY(aP2.y + aP1.z * uBand) * rotX(aP2.z);
        objectNormal = RM * (objectNormal / vec3(aP2.x, 1., 1.));`,
      '#include <begin_vertex>': `#include <begin_vertex>
        // step-wise gathering: each crystal moves in the pulses, a little offset so they don't all move at once
        float k = clamp(uBand + (aP1.w - 0.5) * 0.12, 0., 1.);
        vec2 xz = mix(aP0.xy, aP1.xy, k);
        float s = aP0.z * mix(1., 1.25, k) * uGrow;
        vec3 lp = RM * (position * vec3(aP2.x, 0.6, 0.85) * s);
        transformed = lp + vec3(xz.x, s * 0.12, xz.y);
        vHot = uHeat * exp(-((xz.x - uHeatX) / 0.9) * ((xz.x - uHeatX) / 0.9)); vR = aP0.w;`,
    },
    fHead: 'varying float vHot; varying float vR; uniform float uVblue;',
    frag: { '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
      totalEmissiveRadiance += vec3(3.0, 0.9, 0.15) * vHot * 0.6;` } });
  const crystals = new THREE.Mesh(ig, cm); crystals.frustumCulled = false; group.add(crystals);
  // ---- vanadium specks along the band lines
  const NV = 1400, vp = new Float32Array(NV * 3), vr = new Float32Array(NV);
  for (let i = 0; i < NV; i++) { const x = (R() * 2 - 1) * half; const j = Math.round((R() * 2 - 1) * half / BAND_SP); vp[i * 3] = x; vp[i * 3 + 1] = 0.004; vp[i * 3 + 2] = onBand(x, j) + (R() - 0.5) * 0.02; vr[i] = R(); }
  const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.BufferAttribute(vp, 3)); vg.setAttribute('aR', new THREE.BufferAttribute(vr, 1));
  const VU = { uOp: { value: 0 }, uPx: { value: 1920 }, uT: { value: 0 } };
  const vmat = new THREE.ShaderMaterial({ uniforms: VU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aR; uniform float uPx, uT; varying float vA;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv;
        float s = 0.012 * projectionMatrix[1][1] * uPx * 0.5 / max(-mv.z, 1e-3);
        gl_PointSize = mv.z > -0.02 ? 0. : clamp(s, 1.5, 28.); vA = (0.6 + 0.4 * sin(uT * 4. + aR * 30.)) * clamp(2.5 / max(s, 2.5), 0.2, 1.); }`,
    fragmentShader: `uniform float uOp; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float m = exp(-dot(d, d) * 16.); gl_FragColor = vec4(vec3(0.35, 0.8, 3.2) * m * vA * uOp, 1.); }` });
  const vpts = new THREE.Points(vg, vmat); vpts.frustumCulled = false; group.add(vpts);
  // ---- lights: a ring light straight above (reflected-light microscope) and a soft side light
  const top = new THREE.DirectionalLight(0xF4F2FF, 2.2); top.position.set(0.3, 5, 0.6); top.castShadow = true; top.shadow.mapSize.set(2048, 2048);
  for (const k of ['left', 'bottom']) top.shadow.camera[k] = -2.5; for (const k of ['right', 'top']) top.shadow.camera[k] = 2.5; top.shadow.bias = -0.0005; top.shadow.normalBias = 0.002;
  const side = new THREE.DirectionalLight(0x9FC4FF, 0.9); side.position.set(-4, 1.5, 2);
  const warm = new THREE.DirectionalLight(0xFFC48A, 0.7); warm.position.set(4, 1.2, -2);
  group.add(top, top.target, side, side.target, warm, warm.target);
  return { group, plane, crystals, MU, CU, VU, vpts, top, side, warm };
}

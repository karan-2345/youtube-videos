// lib/mats.js -- procedural materials for the Pompeii Short: plaster, ash, skin and wool, fresco, bone, stone.
// One patch for MeshStandardMaterial adds world-space value noise (colour between two tones and a bump), ash dust that
// settles on upward faces, a dissolve (rot / crumble), a flat "cap" for back faces (the plaster's level surface when
// the cast is clipped at its fill height) and the cloth/skin split of the living figure.
import * as THREE from 'three';

export const NOISE = /* glsl */`
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) { float a = 0.5, s = 0.0; for (int k = 0; k < 4; k++) { s += a * vnoise(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
float fbm2(vec3 p) { return 0.65 * vnoise(p) + 0.35 * vnoise(p * 2.07 + 5.3); }
`;

/** opts: colA, colB (noise tones), scale, bump, rough, dustCol, cloth: {skinA, skinB, clothA, clothB}, cap (colour),
 *  dissolveCol, wet. Returns the material; its uniforms are in mat.userData.u. */
export function procMat(opts = {}) {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: opts.rough ?? 0.9, metalness: 0,
    side: opts.side ?? THREE.FrontSide, transparent: !!opts.transparent, envMapIntensity: opts.env ?? 0.6 });
  const c = (h) => new THREE.Color(h ?? '#888888');
  const u = {
    uColA: { value: c(opts.colA) }, uColB: { value: c(opts.colB) }, uScale: { value: opts.scale ?? 20 },
    uBump: { value: opts.bump ?? 0.3 }, uDust: { value: 0 }, uDustCol: { value: c(opts.dustCol ?? '#8a8580') },
    uDissolve: { value: -1 }, uDissolveCol: { value: c(opts.dissolveCol ?? '#3a2a20') }, uDisScale: { value: opts.disScale ?? 9 },
    uCapCol: { value: c(opts.cap ?? '#ffffff') }, uCap: { value: opts.cap ? 1 : 0 }, uCapY: { value: 0 }, uCapN: { value: new THREE.Vector3(0, 1, 0) }, uStrata: { value: opts.strata ? 1 : 0 }, uTopY: { value: 1 },
    uSkinA: { value: c(opts.cloth?.skinA) }, uSkinB: { value: c(opts.cloth?.skinB) },
    uClothA: { value: c(opts.cloth?.clothA) }, uClothB: { value: c(opts.cloth?.clothB) }, uUseCloth: { value: opts.cloth ? 1 : 0 },
    uWet: { value: 0 }, uShrink: { value: 0 }, uOpacity: { value: 1 }, uFres: { value: 0 }, uGlow: { value: 0 },
    uGlowCol: { value: c(opts.glowCol ?? '#ffffff') }, uDarkLow: { value: opts.darkLow ?? 0.35 },
  };
  m.userData.u = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n attribute float cloth; varying float vCloth; varying vec3 vWPos; varying vec3 vWNrm; uniform float uShrink;\n${NOISE}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 wp0 = (modelMatrix * vec4(transformed, 1.0)).xyz;
          transformed -= objectNormal * uShrink * (0.4 + 0.9 * vnoise(wp0 * 22.0)); }
        vCloth = cloth;
        #ifdef USE_INSTANCING
          vWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz; vWNrm = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);
        #else
          vWPos = (modelMatrix * vec4(transformed, 1.0)).xyz; vWNrm = normalize(mat3(modelMatrix) * objectNormal);
        #endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vCloth; varying vec3 vWPos; varying vec3 vWNrm;
        uniform vec3 uColA, uColB, uDustCol, uDissolveCol, uCapCol, uSkinA, uSkinB, uClothA, uClothB, uGlowCol;
        uniform vec3 uCapN; uniform float uStrata, uTopY;
        uniform float uScale, uBump, uDust, uDissolve, uDisScale, uCap, uCapY, uUseCloth, uWet, uOpacity, uFres, uGlow, uDarkLow;
        ${NOISE}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float dn = fbm2(vWPos * uDisScale);
        if (uDissolve > -0.5 && dn < uDissolve) discard;
        float dEdge = uDissolve > -0.5 ? 1.0 - smoothstep(0.0, 0.07, dn - uDissolve) : 0.0;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nz = fbm(vWPos * uScale);
        vec3 base = mix(uColA, uColB, smoothstep(0.25, 0.75, nz));
        if (uUseCloth > 0.5) {
          float n2 = fbm(vWPos * uScale * 0.5 + 3.0);
          vec3 skin = mix(uSkinA, uSkinB, n2); vec3 cl = mix(uClothA, uClothB, smoothstep(0.3, 0.7, nz));
          base = mix(skin, cl, smoothstep(0.3, 0.7, vCloth));
        }
        float up = vWNrm.y;
        base *= mix(1.0 - uDarkLow, 1.0, smoothstep(-0.9, 0.3, up));
        float dust = uDust * smoothstep(-0.2 - uDust * 0.8, 0.6, up + (nz - 0.5) * 0.9);
        base = mix(base, uDustCol * (0.8 + 0.4 * nz), clamp(dust, 0.0, 1.0));
        bool capFace = uCap > 0.5 && !gl_FrontFacing;
        if (capFace) base = uCapCol * (0.85 + 0.25 * nz);
        if (capFace && uStrata > 0.5) {
          float yy = vWPos.y + 0.03 * (fbm(vWPos * 6.0) - 0.5);
          float band = fbm(vec3(vWPos.x * 0.6, yy * 5.0 + 0.8 * fbm(vWPos * 1.5), vWPos.z * 0.6));
          vec3 s1 = mix(uColA, uColB, smoothstep(0.3, 0.7, band));
          float depth = uTopY - vWPos.y;
          s1 = mix(vec3(0.16, 0.13, 0.10), s1, smoothstep(0.02, 0.12, depth));   // dark soil near the surface
          base = s1 * (0.8 + 0.35 * nz);
        }
        base = mix(base, uDissolveCol, dEdge);
        diffuseColor.rgb = base;
        diffuseColor.a *= uOpacity;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (capFace) { normal = normalize((viewMatrix * vec4(uCapN, 0.0)).xyz); }
        else {
          float e = 0.35 / uScale;
          vec3 g = vec3(fbm(vWPos * uScale + vec3(e * uScale, 0, 0)), fbm(vWPos * uScale + vec3(0, e * uScale, 0)), fbm(vWPos * uScale + vec3(0, 0, e * uScale))) - nz;
          vec3 gv = mat3(viewMatrix) * g;
          normal = normalize(normal - uBump * 3.0 * (gv - dot(gv, normal) * normal));
        }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.18, uWet);`)
      .replace('#include <opaque_fragment>', `
        float fr = pow(1.0 - abs(dot(normalize(vViewPosition), normal)), 2.0);
        outgoingLight += uGlowCol * uGlow * (0.4 + fr);
        diffuseColor.a = mix(diffuseColor.a, min(1.0, diffuseColor.a + fr * 0.8), uFres);
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'proc' + (opts.key || '');
  return m;
}

export function setU(m, k, v) { const u = m.userData.u[k]; if (u.value && u.value.isColor) u.value.set(v); else u.value = v; }

/** A dim studio for reflections: dark walls, two soft boxes and a floor glow (PMREM'd). */
export function studioEnv(renderer, { warm = false } = {}) {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(20, 12, 20), new THREE.MeshBasicMaterial({ color: warm ? '#2a1a14' : '#121214', side: THREE.BackSide }));
  room.position.y = 4; s.add(room);
  const box = (w, h, x, y, z, col, I) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(I), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 1, 0); s.add(m);
  };
  box(4, 6, -5, 6, 4, '#ffffff', 6); box(2, 8, 6, 4, -2, warm ? '#ffcf9a' : '#dfe8ff', 4); box(10, 1, 0, 9.5, 0, '#ffffff', 3);
  box(8, 2, 0, -1.5, 6, '#7a756e', 1.2);
  const pm = new THREE.PMREMGenerator(renderer);
  return pm.fromScene(s, 0.02).texture;
}

export async function loadMesh(name) {
  const meta = await (await fetch('/assets/mesh/meshes.json')).json();
  const buf = await (await fetch(`/assets/mesh/${name}.bin`)).arrayBuffer();
  const { verts, tris } = meta[name];
  const g = new THREE.BufferGeometry();
  let o = 0;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(buf, o, verts * 3), 3)); o += verts * 12;
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(buf, o, verts * 3), 3)); o += verts * 12;
  g.setAttribute('cloth', new THREE.BufferAttribute(new Float32Array(buf, o, verts), 1)); o += verts * 4;
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, o, tris * 3), 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return { geo: g, meta };
}

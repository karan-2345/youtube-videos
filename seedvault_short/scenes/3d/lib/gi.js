// scenes/3d/lib/gi.js -- surfaces lit by path-traced light (tools/gi.py): every pixel looks up the light that reaches it in
// two 3D textures (how much, and from where), so interiors have real bounced light, soft shadow and no shadow maps.
//   loadGI(name)                      -> uniforms (giA, giB, giO, giN, giStep)
//   giMat(gi, { surf, head, vhead, vert, uniforms, ... })   a material: `surf` is GLSL that fills S (albedo, roughness, f0, n, em)
import * as THREE from 'three';
import { NOISE } from './common.js';

export async function loadGI(name) {
  const [j, b] = await Promise.all([fetch(`/assets/gi/${name}.json`).then((r) => r.json()), fetch(`/assets/gi/${name}.bin`).then((r) => r.arrayBuffer())]);
  const [x, y, z] = j.dims, n = x * y * z * 4, u = new Uint16Array(b);
  const T = (a) => { const t = new THREE.Data3DTexture(a, x, y, z); t.format = THREE.RGBAFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.ClampToEdgeWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
  return { giA: { value: T(u.subarray(0, n)) }, giB: { value: T(u.subarray(n, 2 * n)) }, giO: { value: new THREE.Vector3(...j.origin) }, giN: { value: new THREE.Vector3(x, y, z) }, giStep: { value: j.step } };
}

/** shared by every interior material */
export const IU = {
  uCut: { value: 1e3 },                                  // everything with x > uCut is cut away
  uDark: { value: -1e3 }, uDim: { value: 0.1 },           // lamps nearer the door than uDark metres in are off (-1000 = all on)
  uGain: { value: 1 }, uFrost: { value: 1 }, uTime: { value: 0 }, uHaze: { value: 0.012 }, uWetT: { value: -1 }, uIce: { value: 0 }, uRing: { value: 0 },
};
export const GI_GLSL = `
  uniform sampler3D giA, giB; uniform vec3 giO, giN; uniform float giStep, uDark, uDim, uGain;
  float onAt(float z){ return mix(uDim, 1., smoothstep(uDark - 1.5, uDark + 1.5, -z)); }
  void giL(vec3 P, vec3 N, out vec3 A, out vec3 B){ vec3 u = ((P + N * giStep * .62 - giO) / giStep + .5) / giN; A = texture(giA, u).rgb; B = texture(giB, u).rgb; }
  vec3 giE(vec3 A, vec3 B, vec3 N){ float R0 = max(A.g, 1e-4); vec3 R1 = B / 3.; float l = min(length(R1), R0 * .98) + 1e-5; vec3 d = R1 / max(length(R1), 1e-5);
    float q = .5 * (1. + dot(d, N)), p = 1. + 2. * l / R0, a = (1. - l / R0) / (1. + l / R0); return A * (a + (1. - a) * (p + 1.) * pow(max(q, 0.), p)); }
  // the tubes on the ceiling, seen in a surface: rows along z at x = R.x, height R.y; pitch and phase; half length
  float tube(vec3 P, vec3 R, vec4 row, float half_, float w0){ if (R.y < .02) return 0.; float t = (row.y - P.y) / R.y; if (t < 0.) return 0.; vec3 h = P + R * t; float w = w0 * t + .05;
    float dz = abs(mod(h.z - row.w + row.z * .5, row.z) - row.z * .5) - half_; float dx = (h.x - row.x); return exp(-dx * dx / (w * w)) * smoothstep(w, -w, dz) * (.05 / w); }`;

let id = 0;
export function giMat(gi, { surf, head = '', vhead = '', vert = '', uniforms = {}, rows = [], side = THREE.FrontSide, transparent = false, after = '', defines = {}, cut = true, depthWrite = true }) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...gi, ...IU, ...uniforms }, side, transparent, defines, depthWrite,
    vertexShader: `varying vec3 vP, vN, vO; varying vec2 vUv; ${NOISE} uniform float uTime; ${vhead}
      void main(){ vec3 pos = position, nor = normal; vUv = uv; ${vert}
        mat4 M = modelMatrix;
        #ifdef USE_INSTANCING
          M = M * instanceMatrix;
        #endif
        vO = pos; vec4 w = M * vec4(pos, 1.); vP = w.xyz; vN = mat3(M) * nor; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `varying vec3 vP, vN, vO; varying vec2 vUv; ${NOISE} ${GI_GLSL} uniform float uCut, uFrost, uTime, uHaze, uWetT, uIce, uRing;
      struct Surf { vec3 alb; float rough; float f0; vec3 n; vec3 em; float ao; float alpha; };
      vec3 bump(vec3 N, float h){ vec3 dx = dFdx(vP), dy = dFdy(vP); vec3 r1 = cross(dy, N), r2 = cross(N, dx); float det = dot(dx, r1); vec3 g = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2); vec3 q = abs(det) * N - g; return dot(q, q) > 1e-20 ? normalize(q) : N; }
      // hoar frost: k (0..1) of cover; returns how white this point is, and roughens it
      float hoar(vec3 P, float k){ float a = vnoise3(P * 2.7) * .34 + vnoise3(P * 8.3) * .28 + vnoise3(P * 27.) * .22 + vnoise3(P * 83.) * .16; return smoothstep(.98 - k, 1.24 - k, a + .06) * (.75 + .25 * vnoise3(P * 140.)); }
      ${head}
      void main(){
        ${cut ? 'if (vP.x > uCut) discard;' : ''}
        Surf S; S.alb = vec3(.5); S.rough = .8; S.f0 = .04; S.n = normalize(vN); if (!gl_FrontFacing) S.n = -S.n; S.em = vec3(0.); S.ao = 1.; S.alpha = 1.;
        vec3 V = normalize(cameraPosition - vP); float dist = length(cameraPosition - vP);
        { ${surf} }
        vec3 N = S.n, A, B; giL(vP, normalize(vN) * (gl_FrontFacing ? 1. : -1.), A, B); float on = onAt(vP.z) * uGain; A *= on; B *= on;
        vec3 E = giE(A, B, N) * S.ao;
        float ndv = max(dot(N, V), 0.), F = S.f0 + (max(1. - S.rough, S.f0) - S.f0) * pow(max(1. - ndv, 0.), 5.);
        vec3 R = reflect(-V, N); vec3 sp = max(A + B * dot(normalize(B + 1e-5), R) * .33 * min(1., 3. * A.g / (length(B) + 1e-4)), vec3(0.));
        float lampS = 0.; ${rows.map((r) => `lampS += tube(vP, R, vec4(${r.slice(0, 4).map((x) => x.toFixed(3)).join(',')}), ${r[4].toFixed(3)}, S.rough * .55);`).join(' ')}
        vec3 c = S.alb * E * (1. - F) + F * (sp + vec3(1., .95, .87) * lampS * 26. * on) * S.ao + S.em;
        ${after}
        // cold air: a little of the lamplight hangs in it
        c = mix(c, vec3(.60, .565, .53) * onAt(cameraPosition.z * .3 + vP.z * .7) * uGain, 1. - exp(-dist * uHaze));
        c *= vec3(1.035, .985, .985); gl_FragColor = vec4(min(c, vec3(40.)), S.alpha); if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(.5);
      }`,
  });
  return m;
}

/** Light the usual three.js materials (the people, a hand-held box) from the same volume. */
export function giPatch(mat, gi, extra = '') {
  const prev = mat.onBeforeCompile, k = ++id;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r); Object.assign(sh.uniforms, gi, { uDark: IU.uDark, uDim: IU.uDim, uGain: IU.uGain, uFrost: IU.uFrost });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vGP;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 gp = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        gp = instanceMatrix * gp;
      #endif
        vGP = (modelMatrix * gp).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n varying vec3 vGP; ${GI_GLSL}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 gN = inverseTransformDirection(normal, viewMatrix), gA, gB; giL(vGP, gN * .4, gA, gB); float gon = onAt(vGP.z) * uGain; vec3 gE = giE(gA * gon, gB * gon, gN);
          reflectedLight.indirectDiffuse += gE * material.diffuseColor; vec3 gR = inverseTransformDirection(reflect(-geometryViewDir, normal), viewMatrix);
          reflectedLight.indirectSpecular += max(gA * gon * (1. + .8 * dot(normalize(gB + 1e-5), gR)), 0.) * .06 * (1. - material.roughness * .6); ${extra} }`);
  };
  mat.customProgramCacheKey = () => 'gip' + k; mat.needsUpdate = true; return mat;
}

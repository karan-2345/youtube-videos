// scenes/3d/lib/soil.js -- the cut-open forest floor: the soil behind the cut (the plane z = 0) is a dark translucent
// medium you can see into, like a museum cross-section lit from inside. Everything underground (roots, stones, the
// fungal network) is shaded through the same analytic medium: the ray from the camera to a fragment enters the soil
// box (through the cut face, or through the forest floor when the floor goes "x-ray"), and picks up soil colour by
// Beer-Lambert on its way in. The colour of the soil it passes is layered (humus, topsoil, subsoil) and textured at the
// point where the ray enters, so the cut face reads as crumbly earth even though it is see-through.
//
// World: forest floor around y = 0 (floorY(x, z) >= 0), soil for y < 0 and z < 0; the camera sees the cut from +z.
import * as THREE from 'three';
import { NOISE, patch, mulberry, fbm as jfbm, vnoise as jvn } from './common.js';

export const SOIL = { X: 90, Z: 90, BOTTOM: -14 };

export const SOILU = {
  uSoilMin: { value: new THREE.Vector3(-SOIL.X, SOIL.BOTTOM, -SOIL.Z) },
  uSoilMax: { value: new THREE.Vector3(SOIL.X, 0, 0) },
  uSoilK: { value: 0.55 },          // absorption per metre (how far you can see into the earth)
  uSoilOn: { value: 1 },
  uSoilLight: { value: 0.8 },         // how bright the earth itself is (lit cut face)
  uCrumb: { value: 1 },             // crumbs sitting on the cut face
  uXray: { value: 0 },              // 1: seen from above through the floor (the medium then starts at the floor)
  uXrayC: { value: new THREE.Vector2(0, 0) },  // the floor dissolves inside this circle (xz centre, radius)
  uXrayR: { value: 999 },
  uSoilT: { value: 0 },
  uOrigin: { value: new THREE.Vector3() },   // the set's origin (the forest set sits at the world origin)
};

export const SOIL_GLSL = `
  uniform vec3 uSoilMin, uSoilMax, uOrigin;
  uniform float uSoilK, uSoilOn, uSoilLight, uCrumb, uXray, uSoilT;
  vec3 soilLayer(float y){
    // O horizon (black-brown humus and needles), A (dark brown), B (rusty brown), C (grey-brown) -- with soft edges
    vec3 o = vec3(0.022, 0.014, 0.009), a = vec3(0.05, 0.031, 0.019), b = vec3(0.085, 0.048, 0.025), c = vec3(0.06, 0.045, 0.034);
    vec3 col = mix(o, a, smoothstep(-0.05, -0.22, y));
    col = mix(col, b, smoothstep(-0.8, -1.8, y));
    col = mix(col, c, smoothstep(-3.0, -5.0, y));
    return col;
  }
  // the earth's own texture where the ray enters it (the cut face, or the floor seen from above)
  vec3 soilFace(vec3 E, out float crumb){
    vec2 q = abs(E.z) < 0.003 ? E.xy : E.xz;
    float n1 = vnoise(q * 7.0), n2 = vnoise(q * 31.0 + 3.1), n3 = vnoise(q * 120.0 + 7.7), n4 = vnoise(q * 400.0 + 1.3);
    float wav = 0.6 + 0.4 * vnoise(vec2(q.x * 1.3, q.y * 6.0));
    // crumb structure: rounded aggregates with dark pores between them
    float agg = smoothstep(0.35, 0.65, n2 * 0.55 + n3 * 0.45);
    vec3 col = soilLayer(E.y + (n1 - 0.5) * 0.14) * (0.45 + 1.1 * agg * wav + 0.35 * n4);
    // pale stones and grit, rusty mottles in the subsoil
    float st = smoothstep(0.8, 0.86, vnoise(q * 18.0 + 11.)) * smoothstep(-0.3, -0.7, E.y);
    col = mix(col, vec3(0.2, 0.17, 0.14) * (0.6 + 0.6 * n4), st * 0.85);
    col = mix(col, vec3(0.16, 0.07, 0.025), smoothstep(0.7, 0.85, vnoise(q * 4.0 + 5.)) * smoothstep(-0.9, -1.6, E.y) * 0.6);
    // fine white root hairs and old hyphae caught in the cut
    float fib = smoothstep(0.93, 0.99, vnoise(vec2(q.x * 260. + q.y * 30., q.y * 25. - q.x * 40.))) * smoothstep(-1.2, -0.1, E.y);
    col += vec3(0.22, 0.2, 0.17) * fib * 0.35;
    // crumbs: clumps of earth stuck on the cut, opaque-ish
    crumb = smoothstep(0.55, 0.78, agg * 0.7 + n4 * 0.4) * uCrumb;
    crumb = max(crumb, smoothstep(-0.07, -0.012, E.y) * 0.85 * uCrumb);
    return col * uSoilLight;
  }
  vec3 applySoil(vec3 col, vec3 Pw){
    vec3 P = Pw - uOrigin;
    if (uSoilOn < 0.5 || P.y > 0.004 || P.z > 0.004) return col;
    vec3 C = cameraPosition - uOrigin, d = P - C;
    vec3 sd = vec3(d.x >= 0. ? 1. : -1., d.y >= 0. ? 1. : -1., d.z >= 0. ? 1. : -1.);
    vec3 inv = 1.0 / (d + sd * 1e-5);
    vec3 t0 = (uSoilMin - C) * inv, t1 = (uSoilMax - C) * inv;
    vec3 tn = min(t0, t1);
    float te = clamp(max(max(tn.x, tn.y), tn.z), 0., 1.);
    vec3 E = C + d * te;
    float L = length(P - E);
    float T = exp(-uSoilK * L);
    float crumb;
    vec3 face = soilFace(E, crumb);
    vec3 deep = soilLayer(mix(E.y, P.y, 0.5)) * uSoilLight * (0.85 + 0.3 * vnoise(P.xy * 3.0));
    vec3 res = col * T + mix(deep, face, exp(-L * 2.5)) * (1. - T);
    // crumbs on the face hide what is behind them only once it is a little way in (keeps the cut "glassy")
    float hide = crumb * 0.55 * smoothstep(0.02, 0.4, L);
    return mix(res, face * 1.15, hide);
  }`;

/** Patch a material so its final colour goes through the soil (call after any other onBeforeCompile patch). */
export function withSoil(mat, extra = {}) {
  const prev = mat.onBeforeCompile;
  const key = (mat.customProgramCacheKey ? mat.customProgramCacheKey() : '') + '|soil' + (++soilId);
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, SOILU, extra);
    if (!sh.vertexShader.includes('vSoilW')) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSoilW;')
        .replace('#include <project_vertex>', `#include <project_vertex>
          { vec4 sw = vec4(transformed, 1.0);
            #ifdef USE_INSTANCING
              sw = instanceMatrix * sw;
            #endif
            vSoilW = (modelMatrix * sw).xyz; }`);
    }
    const pre = sh.fragmentShader.includes('float vnoise(') ? '' : NOISE;
    if (pre) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + NOISE + '\nvarying vec3 vSoilW;\n' + SOIL_GLSL);
    if (!pre) { const i = sh.fragmentShader.indexOf('float vnoise3('); const j = sh.fragmentShader.indexOf('\n', sh.fragmentShader.indexOf('return mix(a, b, f.z); }', i)) + 1;
      sh.fragmentShader = sh.fragmentShader.slice(0, j) + 'varying vec3 vSoilW;\n' + SOIL_GLSL + '\n' + sh.fragmentShader.slice(j); }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = applySoil(gl_FragColor.rgb, vSoilW);\n#include <tonemapping_fragment>')
      .replace('#include <fog_fragment>', '{ vec3 Ps = vSoilW - uOrigin; if (!(uSoilOn > 0.5 && Ps.y < 0.004 && Ps.z < 0.004)) { \n#include <fog_fragment>\n } }');
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
let soilId = 0;

// ---------------------------------------------------------------- the forest floor height (metres)
export function floorY(x, z) {
  const far = Math.min(1, Math.max(0, -z / 6));
  return 0.035 + 0.03 * jfbm(x * 0.9 + 5, z * 0.9 + 2, 3) + far * (0.25 * jfbm(x * 0.12 + 1, z * 0.12 + 7, 3) - 0.08);
}

/** The forest floor: needle litter, moss, damp patches; fades to "x-ray" (dissolves) with uXray. */
export function buildFloor({ w = 140, d = 80, seg = [280, 160] } = {}) {
  const geo = new THREE.PlaneGeometry(w, d, seg[0], seg[1]);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, -d / 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, floorY(p.getX(i), p.getZ(i)));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0, transparent: false });
  patch(mat, {
    uniforms: { uXray: SOILU.uXray, uXrayC: SOILU.uXrayC, uXrayR: SOILU.uXrayR, uWet: { value: 0 } },
    vHead: 'varying vec3 vFW;',
    fHead: `varying vec3 vFW; uniform float uXray, uWet, uXrayR; uniform vec2 uXrayC;
      vec3 litter(vec2 q, out float h, out float mossM){
        // needles: thin streaks in three directions; broken twigs; moss cushions
        float n1 = vnoise(vec2(q.x * 3.0 + q.y * 38.0, q.y * 3.0 - q.x * 38.0) * 1.0);
        float n2 = vnoise(vec2(q.x * 40.0 - q.y * 9.0, q.y * 40.0 + q.x * 9.0) + 5.0);
        float n3 = vnoise(vec2(q.x * 22.0 + q.y * 30.0, q.y * 22.0 - q.x * 30.0) + 9.0);
        float needles = max(max(smoothstep(0.62, 0.8, n1), smoothstep(0.64, 0.82, n2)), smoothstep(0.66, 0.84, n3));
        float big = fbm(q * 0.6), mid = fbm(q * 2.6 + 3.0);
        mossM = smoothstep(0.50, 0.62, big * 0.75 + mid * 0.35);
        vec3 brown = mix(vec3(0.20, 0.11, 0.055), vec3(0.34, 0.19, 0.09), vnoise(q * 7.0));
        vec3 dark = vec3(0.06, 0.04, 0.025);
        vec3 col = mix(dark, brown, 0.35 + 0.65 * needles);
        col = mix(col, vec3(0.42, 0.25, 0.12), smoothstep(0.75, 0.95, vnoise(q * 1.7 + 4.0)) * needles * 0.6);
        float fuzz = vnoise(q * 90.0);
        vec3 moss = mix(vec3(0.06, 0.12, 0.025), vec3(0.2, 0.3, 0.06), 0.4 * mid + 0.6 * fuzz);
        col = mix(col, moss, mossM);
        h = needles * 0.6 + mossM * (0.6 + 0.4 * fuzz) + 0.3 * mid;
        return col;
      }`,
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvFW = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    frag: {
      '#include <color_fragment>': `#include <color_fragment>
        float hF, mossF; vec3 lc = litter(vFW.xz, hF, mossF);
        diffuseColor.rgb *= lc;
        // x-ray: the floor dissolves in a soft noisy pattern from the camera's footprint outwards
        float xr = uXray * smoothstep(uXrayR, uXrayR - 4., length(vFW.xz - uXrayC) + 2.5 * (vnoise(vFW.xz * 0.4) - 0.5));
        if (xr > 0.001) { float k = vnoise(vFW.xz * 1.6) * 0.6 + vnoise(vFW.xz * 6.0) * 0.4; if (k < xr * 1.15 - 0.075) discard; }`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.95, 0.7, mossF * 0.4 + uWet * 0.5);`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { float e = 0.004; float h0, h1, h2, m0; litter(vFW.xz, h0, m0); litter(vFW.xz + vec2(e, 0.), h1, m0); litter(vFW.xz + vec2(0., e), h2, m0);
          vec3 g = vec3(h1 - h0, 0., h2 - h0) / e * 0.0035;
          vec3 nW = normalize(vec3(-g.x, 1., -g.z));
          normal = normalize(mix(normal, normalize((viewMatrix * vec4(nW, 0.)).xyz), 0.65)); }`,
    },
  });
  mat.customProgramCacheKey = () => 'floor1';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

/** The lip of the cut: the matted litter layer seen edge-on along z = 0, plus the far backdrop walls of the medium. */
export function buildCutLip({ w = 140 } = {}) {
  const n = 560, pos = [], idx = [];
  for (let i = 0; i <= n; i++) {
    const x = -w / 2 + (w * i) / n;
    const top = floorY(x, -0.001), bot = -0.012 - 0.012 * jvn(x * 7, 3);
    pos.push(x, top + 0.003, -0.0015, x, bot, -0.0015);
    if (i < n) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, side: THREE.DoubleSide });
  patch(mat, {
    vHead: 'varying vec3 vLW;', fHead: 'varying vec3 vLW;',
    vert: { '#include <project_vertex>': '#include <project_vertex>\nvLW = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    frag: { '#include <color_fragment>': `#include <color_fragment>
      float n = vnoise(vec2(vLW.x * 60., vLW.y * 220.)), m = vnoise(vec2(vLW.x * 9., vLW.y * 40.));
      diffuseColor.rgb *= mix(vec3(0.05, 0.035, 0.022), vec3(0.24, 0.14, 0.07), smoothstep(0.45, 0.8, n) * (0.5 + 0.5 * m));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.2, 0.04), smoothstep(0.012, 0.03, vLW.y) * 0.5 * m);` },
  });
  return new THREE.Mesh(geo, mat);
}

/** Back and bottom walls inside the soil: whatever you see "through" the earth ends on these (they take its colour). */
export function buildSoilWalls() {
  const g = new THREE.Group();
  const mat = withSoil(new THREE.MeshBasicMaterial({ color: 0x000000 }));
  const back = new THREE.Mesh(new THREE.PlaneGeometry(SOIL.X * 2, -SOIL.BOTTOM), mat);
  back.position.set(0, SOIL.BOTTOM / 2, -SOIL.Z + 0.5);
  const bottom = new THREE.Mesh(new THREE.PlaneGeometry(SOIL.X * 2, SOIL.Z * 2), mat);
  bottom.rotation.x = -Math.PI / 2; bottom.position.set(0, SOIL.BOTTOM + 0.3, -SOIL.Z);
  // the far side walls (seen in the wide shots)
  const sideL = new THREE.Mesh(new THREE.PlaneGeometry(SOIL.Z * 2, -SOIL.BOTTOM), mat);
  sideL.rotation.y = Math.PI / 2; sideL.position.set(-SOIL.X + 0.5, SOIL.BOTTOM / 2, -SOIL.Z);
  const sideR = sideL.clone(); sideR.rotation.y = -Math.PI / 2; sideR.position.x = SOIL.X - 0.5;
  g.add(back, bottom, sideL, sideR);
  return g;
}

/** Stones and pebbles in the soil (instanced, medium-shaded), and fine grit as points for parallax. */
export function buildStones({ n = 260, seed = 4, x = [-12, 12], z = [-8, -0.06], y = [-3.2, -0.08] } = {}) {
  const R = mulberry(seed);
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(p, i);
    const k = 1 + 0.22 * (jvn(v.x * 2.1 + 3, v.y * 2.1 + v.z * 1.7) - 0.5) + 0.08 * (jvn(v.x * 6 + 1, v.z * 6 + v.y * 4) - 0.5);
    v.multiplyScalar(k); p.setXYZ(i, v.x, v.y * 0.72, v.z);
  }
  geo.computeVertexNormals();
  const mat = withSoil(new THREE.MeshStandardMaterial({ color: 0x8a8074, roughness: 0.85 }));
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const depth = y[0] + (y[1] - y[0]) * Math.pow(R(), 0.6);
    const s = 0.015 + 0.09 * Math.pow(R(), 3) * (0.6 + 0.6 * Math.min(1, -depth / 1.5));
    const zz = Math.min(z[1] - s, z[0] + (z[1] - z[0]) * Math.pow(R(), 0.5));
    e.set(R() * 6, R() * 6, R() * 6); q.setFromEuler(e);
    m.compose(new THREE.Vector3(x[0] + (x[1] - x[0]) * R(), depth, zz), q, new THREE.Vector3(s, s * (0.7 + 0.5 * R()), s * (0.8 + 0.4 * R())));
    mesh.setMatrixAt(i, m);
    c.setHSL(0.07 + 0.04 * R(), 0.12 + 0.15 * R(), 0.28 + 0.2 * R()); mesh.setColorAt(i, c);
  }
  return mesh;
}

/** Let a material (standard or physical, plain or instanced) dissolve where the forest floor goes "x-ray". */
export function xrayable(mat) {
  if (mat.userData.xray || mat.isShaderMaterial) return mat;
  mat.userData.xray = true;
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey() : '';
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uXray = SOILU.uXray; sh.uniforms.uXrayC = SOILU.uXrayC; sh.uniforms.uXrayR = SOILU.uXrayR;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vXW;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 xw = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          xw = instanceMatrix * xw;
        #endif
        vXW = (modelMatrix * xw).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vXW; uniform float uXray, uXrayR; uniform vec2 uXrayC;
      float xh2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float xvn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(xh2(i), xh2(i + vec2(1., 0.)), f.x), mix(xh2(i + vec2(0., 1.)), xh2(i + vec2(1., 1.)), f.x), f.y); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (uXray > 0.001) { float xr = uXray * smoothstep(uXrayR, uXrayR - 4., length(vXW.xz - uXrayC)); if (xvn(vXW.xz * 1.6) * 0.6 + xvn(vXW.xz * 6.) * 0.4 < xr * 1.25 - 0.1) discard; }`);
  };
  mat.customProgramCacheKey = () => prevKey + '|xr';
  return mat;
}

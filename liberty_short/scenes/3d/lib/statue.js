// scenes/3d/lib/statue.js -- the Statue of Liberty as a cut-away model, built from the offline bake
// (tools/bake_statue.mjs -> renders/cache/statue/statue.bin; her shape is scenes/3d/lib/liberty_sdf.js).
// Metres, origin at her feet on the pedestal, y up, she faces +z, her right hand (the torch) is at -x.
//   the skin       verdigris over copper: rain-washed mint on the tops, blue-black runoff streaks under the folds,
//                  copper brown in the deepest creases, hammered dimples and pitting, sheet seams with rivet rows,
//                  the engraved date on the tablet; the inside is dark copper. The torch's cup and balcony are a
//                  finer mesh with the same material; the flame is gilded.
//   the frame      Eiffel's iron pylon and arm truss, the armature of thin bars that follows the skin, the strap
//                  points; rust and the stainless replacement are uniforms.
//   the sand       the first plan: a level and a cut face drawn from a 3D texture of the field.
// All statue materials share one uniform block U: the cut window, the sway bend, the slump, the frame's build-up.
import * as THREE from 'three';
import { NOISE } from './common.js';
import { S, TABLET } from './liberty_sdf.js';
export { S };

export const STATUE_GLSL = `
  uniform vec3 uCutN; uniform float uCutC, uWipe, uCutOn, uSlump, uStT, uEdge, uWinW, uWinTop;
  uniform vec2 uSway;
  vec3 bendStatue(vec3 p){
    float h = max(p.y, 0.) / 46.;
    p.xz += uSway * h * h;
    return p;
  }
  // the cut: a window in the side facing the camera (through her middle), from uWipe up to uWinTop
  float winW(float y){ return uWinW * (0.85 + 0.15 * smoothstep(0., 12., y)) * (1. - 0.45 * smoothstep(uWinTop - 3., uWinTop, y)); }
  bool statueCut(vec3 p, float off){
    if (uCutOn < 0.5) return false;
    vec3 tg = normalize(cross(vec3(0., 1., 0.), uCutN));
    return dot(p, uCutN) > uCutC + off && p.y > uWipe && p.y < uWinTop && abs(dot(p, tg)) < winW(p.y) - off; }
  // 0 far from the cut's edges, 1 on them
  float cutEdge(vec3 p, float w){
    if (uCutOn < 0.5) return 0.;
    vec3 tg = normalize(cross(vec3(0., 1., 0.), uCutN));
    float s = dot(p, uCutN) - uCutC;
    if (s < 0.) return 0.;
    float dx = abs(dot(p, tg)) - winW(p.y);
    float dy = max(uWipe - p.y, p.y - uWinTop);
    float d = max(dx, dy);
    return smoothstep(w, 0., d) * step(-0.001, d);
  }`;

export function statueUniforms() {
  return {
    uCutN: { value: new THREE.Vector3(0, 0, 1) }, uCutC: { value: 0 }, uWipe: { value: -10 }, uCutOn: { value: 0 }, uWinW: { value: 3.2 }, uWinTop: { value: 28.0 },
    uSlump: { value: 0 }, uStT: { value: 0 }, uSway: { value: new THREE.Vector2() }, uEdge: { value: 1 },
    uSeam: { value: 0 }, uNew: { value: 0 }, uFlash: { value: 0 }, uWet: { value: 0 },
    uGrow: { value: 99 }, uPylon: { value: 99 }, uRust: { value: 0 }, uSteel: { value: 0 }, uFrameOp: { value: 1 },
    uBlue: { value: 0 }, uHiP: { value: -1 }, uHiA: { value: -1 }, uRed: { value: 0 },
    uDots: { value: 0 }, uField: { value: null }, uFieldO: { value: new THREE.Vector3() }, uFieldS: { value: new THREE.Vector3() },
    uSand: { value: -5 }, uSandOn: { value: 0 }, uOrigin: { value: new THREE.Vector3() }, uPx: { value: 1000 },
    uInscr: { value: null }, uTabC: { value: new THREE.Vector3(...TABLET.c) }, uTabU: { value: new THREE.Vector3(...TABLET.u) },
    uTabV: { value: new THREE.Vector3(...TABLET.v) }, uTabW: { value: new THREE.Vector3(...TABLET.w) },
  };
}

let pid = 0;
/** Patch a standard material with the statue's shared uniforms: bend in the vertex shader, cut in the fragment. */
function statuePatch(mat, U, { vert = '', vHead = '', fHead = '', frag = {}, cutOff = 0, cut = true, slump = false } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${STATUE_GLSL}\nvarying vec3 vObj; varying vec3 vONrm;\n${vHead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vObj = transformed; vONrm = objectNormal;
        ${slump ? `{ float s = uSlump, h = clamp(transformed.y / 43., 0., 1.);
          float cr = sin(transformed.y * 1.3 + transformed.x * 1.9) * sin(transformed.z * 1.7 - transformed.y * 0.7);
          transformed.y *= 1. - s * (0.36 + 0.22 * h);
          transformed.xz *= 1. + s * 0.55 * (1. - h) * (1. - h);
          transformed += objectNormal * cr * 0.55 * s;
          transformed.x += -5.5 * s * h * h; }` : ''}
        ${vert}
        transformed = bendStatue(transformed);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${NOISE}\n${STATUE_GLSL}\nvarying vec3 vObj; varying vec3 vONrm;\n${fHead}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${cut ? `if (statueCut(vObj, ${cutOff.toFixed(3)})) discard;` : ''}`);
    for (const [k, v] of Object.entries(frag)) {
      if (!sh.fragmentShader.includes(k)) console.error('statuePatch: chunk not found', k);
      sh.fragmentShader = sh.fragmentShader.replace(k, v);
    }
  };
  const key = 'statue' + (++pid);
  mat.customProgramCacheKey = () => key;
  return mat;
}

// the engraved date on the tablet
function inscription() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff'; g.font = '600 150px "Times New Roman", Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('JULY IV MDCCLXXVI', c.width / 2, c.height / 2 + 6);
  const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.colorSpace = THREE.NoColorSpace;
  return t;
}

const SKIN_FRAG = {
  head: `uniform float uSeam, uNew, uFlash, uWet; uniform sampler2D uInscr; uniform vec3 uTabC, uTabU, uTabV, uTabW;
    varying float vAO; varying float vCav;
    vec2 seamInfo(vec3 p){
      // sheets about 2.3 m tall, rows jittered; columns by arc length round the body axis
      float row = p.y / 2.3; float ri = floor(row);
      float jit = fract(sin(ri * 17.13) * 437.5);
      float ang = atan(p.x, p.z - 0.2) * 4.1 / 2.5 + ri * 0.47 + jit;
      float a = abs(fract(row) - 0.5) * 2.3, b = abs(fract(ang) - 0.5) * 2.5;
      float d = min(2.3 * 0.5 - a, 2.5 * 0.5 - b);
      // rivets every 0.22 m along the seams
      float along = (2.3 * 0.5 - a < 2.5 * 0.5 - b) ? ang * 2.5 : row * 2.3;
      float riv = smoothstep(0.045, 0.0, length(vec2(fract(along / 0.22) - 0.5, d / 0.22 - 0.18) * 0.22));
      return vec2(d, riv);
    }
    float tabletText(vec3 p){
      vec3 q = p - uTabC; float a = dot(q, uTabW), b = dot(q, uTabV), c = dot(q, uTabU);
      if (c < 0.12 || abs(a) > 3.2 || abs(b) > 1.62) return 0.;
      vec2 uv = vec2(a / 6.2 + 0.5, b / 0.95 + 0.5);
      if (uv.y < 0. || uv.y > 1.) return 0.;
      return texture2D(uInscr, uv).r;
    }`,
  color: `#include <color_fragment>
    vec3 po = vObj;
    float up = normalize(vONrm).y;
    float ao = vAO, cav = vCav;
    float n1 = fbm(po.xy * 0.33 + po.z * 0.21), n2 = fbm(po.xz * 1.6 + po.y * 0.8), n3 = vnoise3(po * 9.0), n4 = vnoise3(po * 31.0);
    // rain wash: what faces up and out is washed to a pale mint; what is sheltered stays dark, blue-black, wet
    float exposed = clamp(ao * 1.25 - 0.2, 0., 1.) * (0.55 + 0.45 * smoothstep(-0.35, 0.75, up));
    exposed = clamp(exposed + (n1 - 0.5) * 0.45, 0., 1.);
    vec3 cLight = vec3(0.30, 0.56, 0.47), cMid = vec3(0.14, 0.34, 0.27), cDark = vec3(0.035, 0.085, 0.075), cBrown = vec3(0.085, 0.048, 0.025);
    vec3 col = mix(cDark, cMid, smoothstep(0.05, 0.55, exposed));
    col = mix(col, cLight, smoothstep(0.55, 0.95, exposed));
    // runoff: dark streaks that run down from every overhang
    float st1 = fbm(vec2(po.x * 2.1 + po.z * 1.7, po.y * 0.11)), st2 = vnoise(vec2((po.x - po.z) * 7.0, po.y * 0.35));
    float runoff = smoothstep(0.5, 0.78, st1) * (1. - 0.6 * max(up, 0.));
    col = mix(col, cDark * 1.3, runoff * 0.6);
    col = mix(col, vec3(0.40, 0.64, 0.56), smoothstep(0.62, 0.88, st2) * 0.22 * exposed);   // pale mineral streaks
    // copper brown in the deepest creases and a little where the patina is thin
    float crease = (1. - smoothstep(0.12, 0.42, cav)) * 0.65 + (1. - smoothstep(0.1, 0.45, ao)) * 0.35;
    col = mix(col, cBrown, clamp(crease, 0., 1.) * 0.7);
    col *= 0.84 + 0.28 * n3 + 0.1 * (n4 - 0.5);
    col *= mix(0.42, 1.0, smoothstep(0.0, 0.85, ao));
    // sheet seams (faint lines and rivet rows) on the body, not on the face
    vec2 si = seamInfo(po);
    float seam = (1. - smoothstep(0.012, 0.04, si.x)) * (1. - smoothstep(27.5, 28.5, po.y));
    col *= 1. - 0.1 * seam - 0.12 * si.y * (1. - smoothstep(27.5, 28.5, po.y));
    // the tablet's engraved date
    float tx = tabletText(po);
    col = mix(col, cDark * 0.8, tx * 0.85);
    // brand-new copper (the sheets being hammered)
    vec3 cop = mix(vec3(0.62, 0.27, 0.12), vec3(0.85, 0.46, 0.25), n2);
    col = mix(col, cop, uNew);
    vec3 inside = mix(vec3(0.085, 0.042, 0.022), vec3(0.16, 0.08, 0.04), n2) * (0.55 + 0.45 * ao);
    inside = mix(inside, vec3(0.05, 0.08, 0.06), smoothstep(0.6, 0.85, st1) * 0.5);
    diffuseColor.rgb = gl_FrontFacing ? col : inside;`,
  normal: `#include <normal_fragment_maps>
    if (gl_FrontFacing) {
      // hammered dimples (repoussé) and pitting, as a gradient of noise in object space (her frame is the world's)
      vec3 q = vObj * 6.5; float e = 0.07;
      float b0 = vnoise3(q), bx = vnoise3(q + vec3(e, 0., 0.)), by = vnoise3(q + vec3(0., e, 0.)), bz = vnoise3(q + vec3(0., 0., e));
      vec3 q2 = vObj * 38.; float c0 = vnoise3(q2), cx = vnoise3(q2 + vec3(e, 0., 0.)), cy = vnoise3(q2 + vec3(0., e, 0.)), cz = vnoise3(q2 + vec3(0., 0., e));
      vec3 g = vec3(bx - b0, by - b0, bz - b0) / e * 0.11 + vec3(cx - c0, cy - c0, cz - c0) / e * 0.05;
      vec2 si = seamInfo(vObj);
      g += vec3(0., 1., 0.) * 0.0;
      float tx = tabletText(vObj);
      normal = normalize(normal - mat3(viewMatrix) * g * (1. - 0.6 * tx));
    }`,
  rough: `#include <roughnessmap_fragment>
    roughnessFactor = gl_FrontFacing ? mix(mix(0.82, 0.52, smoothstep(0.4, 0.0, vAO)) - 0.12 * uWet, 0.3, uNew) : 0.72;`,
  metal: `#include <metalnessmap_fragment>
    metalnessFactor = gl_FrontFacing ? mix(0.04, 0.9, uNew) : 0.3;`,
  emissive: `#include <emissivemap_fragment>
    { float e = cutEdge(vObj, 0.09) * uEdge;
      totalEmissiveRadiance += vec3(1.0, 0.48, 0.18) * e * 2.6;
      vec2 si2 = seamInfo(vObj);
      totalEmissiveRadiance += vec3(1.0, 0.62, 0.3) * (1. - smoothstep(0.01, 0.06, si2.x)) * uSeam * 2.2 * (gl_FrontFacing ? 1. : 0.6);
      totalEmissiveRadiance += vec3(0.9, 0.95, 1.0) * uFlash; }`,
};

async function loadBake(url) {
  const [meta, buf] = await Promise.all([fetch(url + '.json').then((r) => r.json()), fetch(url + '.bin').then((r) => r.arrayBuffer())]);
  const T = { Float32Array, Int16Array, Uint8Array, Uint32Array };
  const get = (name) => { const p = meta.parts[name]; return new T[p.type](buf, p.offset, p.length); };
  return { meta, get };
}

// ---------------------------------------------------------------- build
export async function buildStatue(P, { rnd = Math.random } = {}) {
  const B = await loadBake('/renders/cache/statue/statue');
  const group = new THREE.Group();
  const U = statueUniforms();
  U.uInscr.value = inscription();

  const meshGeo = (name) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(B.get(`${name}.pos`), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(B.get(`${name}.nrm`), 3, true));
    g.setAttribute('aAO', new THREE.BufferAttribute(B.get(`${name}.ao`), 1, true));
    g.setAttribute('aCav', new THREE.BufferAttribute(B.get(`${name}.cav`), 1, true));
    g.setIndex(new THREE.BufferAttribute(B.get(`${name}.idx`), 1));
    g.computeBoundingSphere();
    return g;
  };
  const skinMat = statuePatch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.05, side: THREE.DoubleSide }), U, {
    slump: true,
    vHead: 'attribute float aAO; attribute float aCav; varying float vAO; varying float vCav;',
    vert: 'vAO = aAO; vCav = aCav;',
    fHead: SKIN_FRAG.head,
    frag: { '#include <color_fragment>': SKIN_FRAG.color, '#include <normal_fragment_maps>': SKIN_FRAG.normal, '#include <roughnessmap_fragment>': SKIN_FRAG.rough,
      '#include <metalnessmap_fragment>': SKIN_FRAG.metal, '#include <emissivemap_fragment>': SKIN_FRAG.emissive },
  });
  const skin = new THREE.Mesh(meshGeo('skin'), skinMat);
  skin.castShadow = true; skin.receiveShadow = true;
  const torch = new THREE.Mesh(meshGeo('torch'), skinMat);
  torch.castShadow = true; torch.receiveShadow = true;
  const rays = new THREE.Mesh(meshGeo('rays'), skinMat);
  rays.castShadow = true; rays.receiveShadow = true;
  group.add(skin, torch, rays);

  // ---- the flame: gilded copper (gold leaf), a little warm light of its own
  const flameMat = statuePatch(new THREE.MeshStandardMaterial({ color: '#E9B456', metalness: 1.0, roughness: 0.24, emissive: '#FF9A2E', emissiveIntensity: 0.35 }), U, {
    cut: false, vHead: 'attribute float aAO; attribute float aCav; varying float vAO;', vert: 'vAO = aAO;', fHead: 'varying float vAO;',
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { float n = vnoise3(vObj * 14.) * 0.5 + vnoise3(vObj * 3.) * 0.5; diffuseColor.rgb *= (0.75 + 0.4 * n) * mix(0.55, 1.0, vAO); }`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
      roughnessFactor = 0.18 + 0.2 * vnoise3(vObj * 9.);` },
  });
  const flame = new THREE.Mesh(meshGeo('flame'), flameMat); flame.castShadow = true;
  group.add(flame);

  // ---- the frame
  const barsGeo = (name) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(B.get(`${name}.pos`), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(B.get(`${name}.nrm`), 3));
    g.setAttribute('aGrow', new THREE.BufferAttribute(B.get(`${name}.grow`), 1));
    g.setAttribute('aOrder', new THREE.BufferAttribute(B.get(`${name}.order`), 1));
    g.setIndex(new THREE.BufferAttribute(B.get(`${name}.idx`), 1)); g.computeBoundingSphere();
    return g;
  };
  const ironMat = (cutOff) => statuePatch(new THREE.MeshStandardMaterial({ color: '#3D3B3E', roughness: 0.5, metalness: 0.65 }), U, {
    cut: cutOff !== null, cutOff: cutOff ?? 0,
    vHead: 'attribute float aGrow; attribute float aOrder; varying float vGrow; varying float vOrder;',
    vert: 'vGrow = aGrow; vOrder = aOrder;',
    fHead: 'varying float vGrow; varying float vOrder; uniform float uGrow, uPylon, uRust, uSteel, uFrameOp, uBlue, uHiP, uHiA, uRed;',
    frag: {
      '#include <clipping_planes_fragment>': `#include <clipping_planes_fragment>
        if (vGrow > ${cutOff === null ? 'uPylon' : 'uGrow'}) discard;`,
      '#include <color_fragment>': `#include <color_fragment>
        float rn = fbm(vObj.xy * 7.0 + vObj.z * 5.0), rn2 = vnoise3(vObj * 18.), rn3 = vnoise3(vObj * 70.);
        vec3 iron = mix(vec3(0.11, 0.10, 0.10), vec3(0.2, 0.18, 0.17), rn2) * (0.85 + 0.3 * rn3);
        iron = mix(iron, vec3(0.22, 0.09, 0.05), smoothstep(0.6, 0.9, rn) * 0.35);       // old red primer showing through
        vec3 rustC = mix(vec3(0.30, 0.10, 0.03), vec3(0.52, 0.24, 0.08), rn2);
        float rr = smoothstep(0.75 - uRust * 0.9, 0.95 - uRust * 0.9, rn);
        vec3 c = mix(iron, rustC, rr * min(1., uRust * 1.6) * ${cutOff === null ? '0.0' : '1.0'});
        float isSteel = ${cutOff === null ? '0.' : 'step(vOrder, uSteel)'};
        c = mix(c, vec3(0.72, 0.76, 0.8) * (0.9 + 0.15 * rn3), isSteel);
        c = mix(c, vec3(0.015, 0.03, 0.06), uBlue);
        diffuseColor.rgb = c;`,
      '#include <roughnessmap_fragment>': `#include <roughnessmap_fragment>
        roughnessFactor = mix(0.5 + 0.35 * uRust * ${cutOff === null ? '0.0' : '1.0'}, 0.2, ${cutOff === null ? '0.' : 'step(vOrder, uSteel)'});`,
      '#include <metalnessmap_fragment>': `#include <metalnessmap_fragment>
        metalnessFactor = mix(0.6 - 0.5 * uRust * ${cutOff === null ? '0.0' : '1.0'}, 1.0, ${cutOff === null ? '0.' : 'step(vOrder, uSteel)'});`,
      '#include <emissivemap_fragment>': `#include <emissivemap_fragment>
        { float g = ${cutOff === null ? 'uPylon' : 'uGrow'};
          totalEmissiveRadiance += vec3(1.0, 0.55, 0.22) * smoothstep(0.035, 0.0, g - vGrow) * step(vGrow, g) * (g < 1.2 ? 3.0 : 0.);
          ${cutOff === null ? '' : 'totalEmissiveRadiance += vec3(0.7, 0.85, 1.0) * 3.0 * smoothstep(0.05, 0.0, abs(vOrder - uSteel)) * step(0.001, uSteel) * step(uSteel, 0.999);'}
          totalEmissiveRadiance += vec3(0.3, 0.7, 1.0) * uBlue * (1.6 + 1.2 * smoothstep(0.04, 0.0, g - vGrow));
          float hi = ${cutOff === null ? 'uHiP' : 'uHiA'}; float dh = (vGrow - hi) / 0.035;
          totalEmissiveRadiance += vec3(1.0, 0.62, 0.28) * 2.6 * exp(-dh * dh) * step(0.0, hi);
          ${cutOff === null ? '' : 'totalEmissiveRadiance += vec3(1.0, 0.16, 0.05) * uRed * (0.6 + 0.8 * rn);'} }`,
    },
  });
  const pylon = new THREE.Mesh(barsGeo('pylon'), ironMat(null));
  pylon.castShadow = true; pylon.receiveShadow = true;
  const armature = new THREE.Mesh(barsGeo('armature'), ironMat(0.12));
  armature.castShadow = true; armature.receiveShadow = true;
  group.add(pylon, armature);

  // ---- strap points (the 1,500 saddles), glowing dots
  const dg = new THREE.BufferGeometry();
  const dpos = B.get('dots.pos');
  dg.setAttribute('position', new THREE.BufferAttribute(dpos, 3)); dg.setAttribute('aR', new THREE.BufferAttribute(B.get('dots.r'), 1));
  const dotMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `${STATUE_GLSL}\n attribute float aR; varying float vR; varying vec3 vObj; uniform float uDots, uPx;
      void main(){ vR = aR; vObj = position; vec4 mv = modelViewMatrix * vec4(bendStatue(position), 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = (uDots > 0.001 ? 1. : 0.) * uPx * 0.55 / -mv.z; }`,
    fragmentShader: `${STATUE_GLSL}\n varying float vR; varying vec3 vObj; uniform float uDots;
      void main(){ if (statueCut(vObj, 0.05)) discard; vec2 q = gl_PointCoord - .5; float r = dot(q, q) * 4.;
        float on = smoothstep(vR, vR + 0.05, uDots);
        float a = exp(-r * 4.) * on; if (a < 0.01) discard; gl_FragColor = vec4(vec3(1.0, 0.72, 0.38) * a * 3.0, a); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const dotPts = new THREE.Points(dg, dotMat); dotPts.frustumCulled = false; dotPts.renderOrder = 5;
  group.add(dotPts);

  // ---- the field as a 3D texture (for the sand)
  {
    const f = B.meta.parts.field, [mx, my, mz] = f.dims;
    const tex = new THREE.Data3DTexture(B.get('field'), mx, my, mz);
    tex.format = THREE.RedFormat; tex.type = THREE.UnsignedByteType; tex.minFilter = tex.magFilter = THREE.LinearFilter;
    tex.unpackAlignment = 1; tex.needsUpdate = true;
    U.uField.value = tex; U.uFieldO.value.set(...f.origin);
    U.uFieldS.value.set((mx - 1) * f.h, (my - 1) * f.h, (mz - 1) * f.h);
  }
  const sandMat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: 'uniform vec3 uOrigin; varying vec3 vObj; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vObj = w.xyz - uOrigin; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${NOISE}\n${STATUE_GLSL}
      uniform sampler3D uField; uniform vec3 uFieldO, uFieldS; uniform float uSand, uSandOn;
      varying vec3 vObj;
      float field(vec3 p){ vec3 uv = (p - uFieldO) / uFieldS; if (any(lessThan(uv, vec3(0.))) || any(greaterThan(uv, vec3(1.)))) return 1.; return (texture(uField, uv).r - 0.5) * 4.0; }
      void main(){
        if (uSandOn < 0.5) discard;
        vec3 p = vObj;
        if (p.y > uSand + 0.001) discard;
        if (field(p) > -0.12) discard;
        bool cutFace = abs(dot(p, uCutN) - uCutC) < 0.02;
        if (!cutFace && statueCut(p, 0.)) discard;
        float g = vnoise(p.xz * 40.) * 0.5 + vnoise(p.xy * 60. + p.z * 30.) * 0.5;
        vec3 c = mix(vec3(0.26, 0.17, 0.08), vec3(0.42, 0.30, 0.15), g);
        vec2 q = cutFace ? vec2(dot(p, normalize(cross(uCutN, vec3(0., 1., 0.)))), p.y) : p.xz;
        float wall = cutFace ? 1. - step(0.28, abs(fract(q.x / 2.6) - 0.5) * 2.6) : 1. - step(0.25, min(abs(fract(q.x / 2.6) - 0.5) * 2.6, abs(fract(q.y / 2.6) - 0.5) * 2.6));
        vec2 bq = vec2(q.x * 3.0 + floor(q.y * 5.0) * 0.5, q.y * 5.0);
        float mortar = step(0.9, fract(bq.x)) + step(0.85, fract(bq.y));
        vec3 brick = mix(vec3(0.24, 0.08, 0.04), vec3(0.38, 0.35, 0.30), clamp(mortar, 0., 1.)) * (0.8 + 0.2 * vnoise(bq * 3.));
        c = mix(c, brick, wall);
        float top = smoothstep(0.08, 0.0, uSand - p.y);
        c *= 0.62 + 0.38 * (cutFace ? 0.75 : 1.0) + 0.1 * top;
        gl_FragColor = vec4(c, 1.);
      }`,
    side: THREE.DoubleSide,
  });
  const sandTop = new THREE.Mesh(new THREE.PlaneGeometry(14, 12).rotateX(-Math.PI / 2), sandMat);
  sandTop.position.set(0, 0, 0.4);
  const sandFace = new THREE.Mesh(new THREE.PlaneGeometry(16, 28), sandMat);
  sandTop.frustumCulled = false; sandFace.frustumCulled = false;
  group.add(sandTop, sandFace);

  return {
    group, U, skin, torch, flame, pylon, armature, dots: dotPts, nDots: dpos.length / 3, sandTop, sandFace,
    placeSand(level) {
      sandTop.position.y = level;
      const n = U.uCutN.value;
      sandFace.position.copy(n).multiplyScalar(U.uCutC.value).setY(13.5);
      sandFace.rotation.set(0, Math.atan2(n.x, n.z), 0);
    },
  };
}

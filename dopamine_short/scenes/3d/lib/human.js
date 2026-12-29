// scenes/3d/lib/human.js -- the film's people at run time (built by tools/human.py, one folder each: several people can share a film): face muscles, blinking, gaze, breathing
// nostrils and a turning neck, solved on the CPU every sub-frame; skin with blood under it (per-channel light wrap, red
// shadow edges, light through ears and nostril wings), wet eyes with a real cornea, and hair, brows and lashes as strands.
// Units: cm. The face looks along +z, y is up, the person's left is +x.
import * as THREE from 'three';
import { NOISE } from './common.js';

const DATA = {};
export async function loadHuman(base = '/assets/human/') {
  if (DATA[base]) return DATA[base];
  const J = await (await fetch(base + 'head.json')).json(), B = await (await fetch(base + 'head.bin')).arrayBuffer();
  const C = { float32: Float32Array, uint32: Uint32Array, int16: Int16Array }, g = {};
  for (const [k, m] of Object.entries(J.arrays)) g[k] = new C[m.type](B, m.off, m.len);
  const L = new THREE.TextureLoader(), T = {};
  for (const k of ['albedo', 'normal', 'rough']) { const t = await L.loadAsync(`${base}skin_${k}.webp`); t.colorSpace = k === 'albedo' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; T[k] = t; }
  return (DATA[base] = { g, J, T });
}

// lights the strands read (they have their own shader): filled from the set's directional lights every update
export const HL = { n: { value: 0 }, d: { value: Array.from({ length: 5 }, () => new THREE.Vector3(0, 1, 0)) }, c: { value: Array.from({ length: 5 }, () => new THREE.Color(0)) }, amb: { value: new THREE.Color(0.2, 0.2, 0.2) } };
export function hairLights(scene, amb = null) {
  let n = 0; const a = new THREE.Vector3(), b = new THREE.Vector3();
  scene.traverseVisible((o) => { if (o.isDirectionalLight && n < 5) { o.getWorldPosition(a); o.target.getWorldPosition(b); HL.d.value[n].copy(a).sub(b).normalize(); HL.c.value[n].copy(o.color).multiplyScalar(o.intensity); n++; } });
  HL.n.value = n; if (amb) HL.amb.value.copy(amb);
}

export function skinMaterial(T, U, thin = true) {
  const m = new THREE.MeshPhysicalMaterial({ map: T.albedo, normalMap: T.normal, roughness: 1, metalness: 0, ior: 1.42, clearcoat: 0.08, clearcoatRoughness: 0.32, envMapIntensity: 1 });
  m.normalScale.set(1, 1);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uWr: { value: new THREE.Vector4(0, 0, 0, 0) }, uWr2: { value: 0 }, uOpen: { value: new THREE.Vector4(0, 0, 0, 0) } }, U, { tR: { value: T.rough } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute float aThin; uniform float uDrop; varying float vThin; varying vec3 vRest; attribute vec3 aRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vThin = aThin; vRest = aRest; transformed.y -= uDrop * smoothstep(61.5, 57.4, aRest.y);');
    let f = s.fragmentShader;
    f = f.replace('#include <common>', `#include <common>\n${NOISE}
      varying float vThin; varying vec3 vRest; uniform sampler2D tR; uniform vec3 uTint; uniform float uOil, uGlowL, uGlowR, uAge, uScalp, uFlush, uCold; uniform vec3 uPitL, uPitR; uniform vec4 uXray; vec3 gR; float gFr; vec3 gSoftN; float gSh = 1.; uniform float uSkinLight, uDress, uOpenHand; uniform vec3 uSub;
      // folds of the skin where a muscle pushes it together: x forehead, y between the brows, z beside the nose, w at the eye corners; uWr2 under the mouth
      uniform vec4 uWr; uniform float uWr2;
      float fold(float d, float w){ d /= w; return exp(-d * d) - .42 * exp(-d * d * .16); }                 // a groove with a soft roll on both sides
      float folds(vec3 p){ if (p.x > 500.) return 0.; float x = abs(p.x), y = p.y, h = 0., n = vnoise(p.xy * vec2(.9, .7) + 3.) - .5, front = smoothstep(4., 9., p.z);
        if (uWr.x > .01) { float side = smoothstep(5.4, 3.2, x + n), arch = .42 * cos(x * .62) + .45 * n; for (int i = 0; i < 4; i++) { float k = float(i); h += uWr.x * (1. - .16 * k) * side * (.75 + .5 * vnoise(vec2(p.x * .8 + k * 7., k))) * fold(y - (85.15 + 1.12 * k + arch), .13); } }
        if (uWr.y > .01) { float v = smoothstep(81.9, 82.9, y) * smoothstep(85.3, 84.0, y); h += uWr.y * v * (fold(x - (.62 + .13 * (y - 83.) + .10 * n), .13) + .45 * fold(x - (1.35 + .25 * (y - 83.)), .12)); h += .6 * uWr.y * smoothstep(1.0, .3, x) * fold(y - 81.75, .13); }
        if (uWr.z > .01) { float q = 78.0 - y, v = smoothstep(-.4, .7, q) * smoothstep(5.0, 3.2, q); h += 1.25 * uWr.z * v * fold(x - (1.75 + .62 * q - .035 * q * q + .1 * n), .20); }
        if (uWr.w > .01) { vec2 e = vec2(x - 4.55, y - 81.2); float l = length(e), a = atan(e.y, e.x), v = smoothstep(.35, .8, l) * smoothstep(2.2, 1.3, l); for (int i = 0; i < 3; i++) h += .8 * uWr.w * v * fold((a - (float(i) - 1.1) * .42 + .12 * n) * l, .085); h += .7 * uWr.w * smoothstep(.8, 1.8, x) * smoothstep(4.6, 3.6, x) * fold(y - (79.75 + .10 * (x - 3.) * (x - 3.)), .11); }
        if (uWr2 > .01) { float q = 74.3 - y, v = smoothstep(-.2, .5, q) * smoothstep(3.0, 1.6, q); h += uWr2 * v * fold(x - (2.75 + .20 * q), .16); h += .5 * uWr2 * smoothstep(1.8, .6, x) * fold(y - (71.9 + .10 * x * x), .20); }
        return h * front; }
      float gFold = 0.;
      uniform vec4 uOpen; bool openCut(vec3 p){ return uOpen.w != 0. && p.x < 500. && ((p.x > uOpen.x && p.y > uOpen.y) == (uOpen.w > 0.)); }   // the head that opens: a corner is cut out (w > 0), or only that corner is drawn (w < 0)
      vec3 sssWrap(float nl, float nlSoft){                              // red light travels furthest under the skin
        vec3 w = uSub; vec3 x = mix(vec3(nl), vec3(nlSoft), vec3(.75, .42, .28)); vec3 q = clamp((x + w) / (1. + w), 0., 1.); return q * q * (3. - 2. * q) * .15 + q * .85; }`);
    // the packed map: occlusion, roughness, bare skin
    f = f.replace('#include <map_fragment>', `if (openCut(vRest)) discard; if (uDress > 1.5 && uDress < 3.5 && vRest.x < 500. && (vRest.y < 58. || (vRest.y < 67. && length(vRest.xz - vec2(0., 1.4)) > 8.6))) discard; if (uDress > 3.5 && vRest.x < 500. && (vRest.y < 53. || (vRest.y < 67. && length((vRest.xz - vec2(0., 2.6)) * vec2(1.05, .92)) > 10.6))) discard;
      if (uDress > .5 && uDress < 1.5 && vRest.y < 61. && vRest.x < 500. && (vRest.y < 55. || length(vRest.xz - vec2(0., 1.6)) > 13.)) discard;   // nothing pokes through the shirt
      gR = texture2D(tR, vMapUv).rgb; if (uOpenHand > .5) gR.r = 1.;   // the hand's shade was baked for a fist: an open palm would wear the print of its fingers
      #include <map_fragment>
      gFold = folds(vRest); diffuseColor.rgb *= mix(vec3(1.), vec3(.60, .42, .36), clamp(gFold, 0., 1.) * .62);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.60, .33, .24), (1. - gR.b) * uScalp); diffuseColor.rgb *= uTint; bool mouthIn = vRest.x < 500. && vMapUv.x < .206 && vMapUv.y > .298 && vMapUv.y < .493; if (mouthIn) { diffuseColor.rgb = vec3(.13, .018, .016) * smoothstep(8., 14.5, vRest.z); gR = vec3(.10, .9, 1.); } diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.05, .86, .86), uFlush);
 gFr = 0.; if (uCold > 0. && !mouthIn) { float l = dot(diffuseColor.rgb, vec3(.4, .4, .2)); vec3 pale = mix(vec3(l), diffuseColor.rgb, .62) * vec3(1.02, 1.0, 1.06); diffuseColor.rgb = mix(diffuseColor.rgb, pale, min(1., uCold)); vec3 fp = vRest.x > 500. ? vec3(vMapUv * 60., 0.) : vRest; float a = vnoise3(fp * 1.3) * .5 + vnoise3(fp * 5.) * .3 + vnoise3(fp * 19.) * .2; gFr = smoothstep(.62 - .08 * uCold, .80, a) * min(1., uCold) * .42; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.90, .915, .94), gFr); }`);
    f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(gR.g * uOil * 1.10 + gFr * .3, .18, .95); if (uDress > 2.5 && uDress < 3.5 && vRest.x < 500. && vRest.y < 66.2 - .10 * max(0., vRest.z)) { diffuseColor.rgb = vec3(.020, .022, .026); roughnessFactor = .95; }');
    f = f.replace('#include <normal_fragment_maps>', `gSoftN = normal;\n#include <normal_fragment_maps>
      { float hh = -.085 * gFold; vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float dt = dot(px, r1); vec3 gr = sign(dt) * (dFdx(hh) * r1 + dFdy(hh) * r2); normal = normalize(abs(dt) * normal - gr); gSoftN = normalize(mix(gSoftN, normal, .5 * clamp(abs(gFold), 0., 1.))); }`);
    let lp = THREE.ShaderChunk.lights_physical_pars_fragment;
    const must = (str, re, to) => { if (!re.test(str)) throw new Error('skin shader: nothing matches ' + re); return str.replace(re, to); };
    lp = must(lp, /float dotNL = saturate\( dot\( geometryNormal, directLight\.direction \) \);\s+vec3 irradiance = dotNL \* directLight\.color;/, `float dotNL = saturate( dot( geometryNormal, directLight.direction ) );
      vec3 irradiance = dotNL * directLight.color * gSh;
      { vec3 shc = vec3(pow(gSh, .62), pow(gSh, .94), gSh); vec3 wr = sssWrap(dot(geometryNormal, directLight.direction), dot(gSoftN, directLight.direction));
        float back = pow(saturate(dot(-gSoftN, directLight.direction) * .75 + .25), 1.5);
        reflectedLight.directDiffuse += directLight.color * (wr * shc * BRDF_Lambert(material.diffuseColor) * uSkinLight + max(vThin, 0.) * back * mix(.35, 1., gSh) * vec3(.62, .075, .035) * .34); }`);
    lp = must(lp, /reflectedLight\.directDiffuse \+= irradiance/g, 'reflectedLight.directDiffuse += 0. * irradiance');
    lp = must(lp, /vec3 ccIrradiance = dotNLcc \* directLight\.color;/, 'vec3 ccIrradiance = dotNLcc * directLight.color * gSh;');
    f = f.replace('#include <lights_physical_pars_fragment>', lp);
    let lb = THREE.ShaderChunk.lights_fragment_begin;
    lb = must(lb, /directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\([^;]*\)) : 1\.0;/g, 'gSh = ( directLight.visible && receiveShadow ) ? $1 : 1.0;');
    lb = must(lb, /getDirectionalLightInfo\(/g, 'gSh = 1.; getDirectionalLightInfo(');
    f = f.replace('#include <lights_fragment_begin>', lb);
    f = f.replace('#include <opaque_fragment>', 'if (mouthIn) outgoingLight = diffuseColor.rgb * .8;\n#include <opaque_fragment>');   // the inside of the mouth is matt and dark
    f = f.replace('#include <aomap_fragment>', `{ float a = gR.r; vec3 ac = pow(vec3(a), vec3(.72, 1.06, 1.12));
        float pk = 1. - .97 * clamp(-vThin, 0., 1.); ac *= pk; reflectedLight.indirectDiffuse *= ac; reflectedLight.directDiffuse *= mix(vec3(1.), ac, .45) * pk; float sp = clamp(pow(a, 1.7) * 1.05, 0., 1.) * pk; reflectedLight.indirectSpecular *= sp; reflectedLight.directSpecular *= mix(1., sp, .8);
        #ifdef USE_CLEARCOAT
          clearcoatSpecularIndirect *= sp; clearcoatSpecularDirect *= mix(1., sp, .8);
        #endif
      }`);
    // blood glowing under the skin of the side that is blocked
    f = f.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 a = vRest - uPitL - vec3(.12, .45, 0.), b = vRest - uPitR - vec3(-.12, .45, 0.); a *= vec3(1.05, a.y < 0. ? 1.25 : .70, .75); b *= vec3(1.05, b.y < 0. ? 1.25 : .70, .75); float ga = exp(-dot(a, a) / 1.25) * uGlowL * smoothstep(-.55, .60, vRest.x), gb = exp(-dot(b, b) / 1.25) * uGlowR * smoothstep(.55, -.60, vRest.x);
        float ve = 1. - smoothstep(.0, .09, abs(vnoise3(vRest * 2.6) - .5)); float g = (ga + gb) * (.8 + .5 * ve); totalEmissiveRadiance += vec3(.98, .030, .02) * g * .62; diffuseColor.rgb *= mix(vec3(1.), vec3(1., .42, .40), clamp(g, 0., 1.)); }`);
    f = f.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(1.);');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'human-skin';
  return m;
}

function eyeMat(U) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.22, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.38, envMapIntensity: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uHeadInvF: U.uHeadInv });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vQ; varying vec3 vVo; varying vec3 vHs; uniform mat4 uHeadInv;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vQ = position; vVo = (inverse(modelViewMatrix) * vec4(0., 0., 0., 1.)).xyz - position; vHs = (uHeadInv * modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}
      varying vec3 vQ; varying vec3 vVo; varying vec3 vHs; uniform vec3 uIris; uniform float uPupil, uOpen, uSide; uniform vec3 uEyeC; uniform float uEyeR, uShell; uniform mat4 uHeadInvF;`)
      .replace('#include <color_fragment>', `
      { vec3 q = vQ / uEyeR; float r = length(q.xy) / max(q.z, .05);                     // the eye looks along its own +z
        // look through the cornea: bend the view ray and meet the iris a little behind it
        vec3 v = normalize(vVo); vec2 off = refract(-v, normalize(vec3(q.xy * .9, 1.)), 1. / 1.34).xy * .20 * smoothstep(.62, .40, r); vec2 p = q.xy + off; float ri = length(p) / .43; float an = atan(p.y, p.x);
        float f1 = vnoise(vec2(an * 14., ri * 2.2)), f2 = vnoise(vec2(an * 38. + 7., ri * 3.5)), f3 = vnoise(vec2(an * 5., ri * 7.)); float fib = f1 * .45 + f2 * .4 + f3 * .15;
        float f4 = vnoise(vec2(an * 70. + 3., ri * 5.)), fr2 = pow(clamp(1. - abs(2. * vnoise(vec2(an * 24. + 2. * f3, ri * 1.7 + 5.)) - 1.) * 1.7, 0., 1.), 2.); vec3 ir = uIris * (mix(.45, 1.9, fib * fib * 1.5) + .85 * fr2 + .5 * (f4 - .5)); float cz = smoothstep(.62 + .10 * f1, .46, ri); ir = mix(ir, uIris * vec3(2.3, 1.45, .75) * (.65 + .8 * f2 + .5 * fr2), cz * .75); ir *= 1. - .35 * smoothstep(.10, .0, abs(ri - .60 - .08 * f1)); ir *= 1. - .88 * smoothstep(.80, 1.0, ri);
        ir *= .55 + .75 * smoothstep(.5, -.7, p.y / .43);                               // light gathered on the far side of the bowl
        float pu = uPupil * (1. + .015 * sin(an * 5.)); ir = mix(vec3(.004), ir, smoothstep(pu - .035, pu + .035, ri));
        vec3 w = vec3(.80, .755, .72); float ve = 0.; vec2 vp = vec2(atan(q.y, q.x) * 4., acos(clamp(q.z, -1., 1.)) * 3.); 
        float n = abs(vnoise(vp * vec2(1.6, 1.1) + vnoise(vp * 3.) * .9) - .5); ve = smoothstep(.045, .0, n) * smoothstep(.55, 1.15, length(q.xy) / .8) * smoothstep(.0, .13, abs((vHs.x - uEyeC.x) * uSide / uEyeR - .62)); w = mix(w, vec3(.62, .13, .11), ve * .55);
        { float hx = (vHs.x - uEyeC.x) * uSide / uEyeR; w = mix(w, vec3(.72, .36, .32), max(smoothstep(.74, 1.12, hx), smoothstep(-.62, -.95, hx)) * .75); w = mix(w, vec3(.52, .19, .15), max(smoothstep(1.02, 1.30, hx), smoothstep(-.86, -1.02, hx)) * .9); }   // pink towards the corners
        diffuseColor.rgb = mix(ir, w, max(uShell, smoothstep(.93, 1.06, ri))); }`)
      .replace('#include <clearcoat_normal_fragment_begin>', `
        { // where the wider white behind the ball comes out, both share one normal, so no seam shows
          vec3 hq = (vHs - uEyeC) / uEyeR; float hx = hq.x * uSide, k = max(uShell, smoothstep(.40, .58, hx)); vec3 nh = normalize(vec3((hq.x - .12 * uSide) / 1.69, hq.y / .97, (hq.z + .10) / .846)); vec3 nv = normalize((viewMatrix * inverse(uHeadInvF) * vec4(nh, 0.)).xyz); normal = normalize(mix(normal, nv, k)); }
        #include <clearcoat_normal_fragment_begin>`)
      .replace('#include <aomap_fragment>', `
        { // the lids and lashes shade the ball under them
          float ly = (vHs.y - uEyeC.y) / uEyeR; float lid = mix(-.35, .62, uOpen); float a = smoothstep(lid + .10, lid - .42, ly); a *= .55 + .45 * smoothstep(-.86, -.40, ly); a = mix(.10, 1., a); a *= mix(1., .55, smoothstep(.7, 1.05, abs(vHs.x - uEyeC.x) / uEyeR));
          reflectedLight.indirectDiffuse *= a; reflectedLight.directDiffuse *= mix(1., a, .7); reflectedLight.indirectSpecular *= a;
          #ifdef USE_CLEARCOAT
            clearcoatSpecularIndirect *= mix(.25, 1., a);
          #endif
        }`);
  };
  m.customProgramCacheKey = () => 'human-eye';
  return m;
}

/** strands: pts (n * K points) -> ribbons that turn to the camera, with a soft two-highlight hair shader */
export function strandMesh(pts, rnd, K, { color = '#1c120d', width = 0.012, tip = 0.25, spec = 1, rootDark = 0.55, minPx = 0.9, tag = 'h', open = { value: new THREE.Vector4(0, 0, 0, 0) } } = {}) {
  const n = rnd.length, nv = n * K * 2, P = new Float32Array(nv * 3), Tn = new Float32Array(nv * 3), A = new Float32Array(nv * 3), I = new Uint32Array(n * (K - 1) * 6);
  const mesh = {}; let q = 0;
  for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) for (let s = 0; s < 2; s++) { const v = (i * K + k) * 2 + s; A[v * 3] = s ? 1 : -1; A[v * 3 + 1] = k / (K - 1); A[v * 3 + 2] = rnd[i]; }
  for (let i = 0; i < n; i++) for (let k = 0; k < K - 1; k++) { const a = (i * K + k) * 2; I[q++] = a; I[q++] = a + 1; I[q++] = a + 2; I[q++] = a + 1; I[q++] = a + 3; I[q++] = a + 2; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.BufferAttribute(Tn, 3)); g.setAttribute('aA', new THREE.BufferAttribute(A, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
  function fill(p) {
    for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) {
      const c = (i * K + k) * 3, a = (i * K + Math.max(0, k - 1)) * 3, b = (i * K + Math.min(K - 1, k + 1)) * 3; let x = p[b] - p[a], y = p[b + 1] - p[a + 1], z = p[b + 2] - p[a + 2]; const l = 1 / (Math.sqrt(x * x + y * y + z * z) + 1e-9); x *= l; y *= l; z *= l;
      for (let s = 0; s < 2; s++) { const v = ((i * K + k) * 2 + s) * 3; P[v] = p[c]; P[v + 1] = p[c + 1]; P[v + 2] = p[c + 2]; Tn[v] = x; Tn[v + 1] = y; Tn[v + 2] = z; }
    }
    g.attributes.position.needsUpdate = true; g.attributes.aT.needsUpdate = true;
  }
  fill(pts);
  const U = { uCol: { value: new THREE.Color(color) }, uW: { value: width }, uTip: { value: tip }, uPx: { value: minPx / 1920 }, uSpec: { value: spec }, uRoot: { value: rootDark }, uFade: { value: 1 }, uFrost: { value: 0 }, uSunN: HL.n, uSunD: HL.d, uSunC: HL.c, uAmb: HL.amb, uOpen: open };
  const VS = (depth) => `attribute vec3 aT; attribute vec3 aA; uniform float uW, uTip, uPx, uFade; varying vec3 vP; varying vec3 vT, vV; varying vec2 vK;
    void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.); vec3 t = normalize(mat3(modelViewMatrix) * aT); vec3 vd = ${depth ? 'vec3(0., 0., 1.)' : 'normalize(-mv.xyz)'}; vec3 s = cross(t, vd); s /= max(length(s), 1e-4);
      float w = uW * (1. - (1. - uTip) * aA.y * aA.y) * .5; ${depth ? 'w = max(w, .012);' : 'w = max(w, -mv.z * uPx / projectionMatrix[1][1]);'} mv.xyz += s * aA.x * w * step(aA.z, uFade); vT = t; vV = -mv.xyz; vK = vec2(aA.y, aA.z); gl_Position = projectionMatrix * mv; }`;
  const mat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: VS(false), fragmentShader: `
    uniform vec3 uCol, uAmb; uniform float uSpec, uRoot, uFrost; uniform int uSunN; uniform vec3 uSunD[5]; uniform vec3 uSunC[5]; uniform vec4 uOpen; varying vec3 vP; varying vec3 vT, vV; varying vec2 vK;
    void main(){ if (uOpen.w != 0. && ((vP.x > uOpen.x && vP.y > uOpen.y) == (uOpen.w > 0.))) discard; vec3 T = normalize(vT), V = normalize(vV); vec3 col = uCol * mix(.65, 1.5, fract(vK.y * 7.31)); col = mix(col, vec3(.62, .64, .67), uFrost * smoothstep(.35, .95, fract(vK.y * 13.7) * .6 + vK.x * .5)); float root = mix(uRoot, 1., smoothstep(0., .75, vK.x)); vec3 c = col * uAmb * 1.2 * root;
      for (int i = 0; i < 5; i++) { if (i >= uSunN) break; vec3 L = normalize(mat3(viewMatrix) * uSunD[i]); float tl = dot(T, L), tv = dot(T, V), sl = sqrt(max(0., 1. - tl * tl)), sv = sqrt(max(0., 1. - tv * tv)); float sh = (fract(vK.y * 3.7) - .5) * .16;
        float s1 = pow(max(0., sl * sv - (tl + sh - .06) * (tv + sh)), 90.), s2 = pow(max(0., sl * sv - (tl + .16 + sh) * tv), 26.); vec3 N = normalize(V - T * tv); float wrap = clamp(dot(N, L) * .6 + .4, 0., 1.);
        c += uSunC[i] * root * (col * sl * wrap * .32 + uSpec * wrap * (vec3(.0045) * s1 + col * .5 * s2)); }
      gl_FragColor = vec4(c, 1.); }` });
  const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.castShadow = true;
  m.customDepthMaterial = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: VS(true), fragmentShader: '#include <packing>\n uniform vec4 uOpen; varying vec3 vP; void main(){ if (uOpen.w != 0. && ((vP.x > uOpen.x && vP.y > uOpen.y) == (uOpen.w > 0.))) discard; gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }' });
  return { mesh: m, U, fill };
}

const V3n = (d) => new THREE.Vector3(d.x, d.y, d.z).normalize();
const qA = new THREE.Quaternion(), qB = new THREE.Quaternion(), vA = new THREE.Vector3(), vB = new THREE.Vector3(), PIV = new THREE.Vector3(0, 70.5, 2.2);
export class Human {
  /** opts: iris, hair, tint, hairOn; every part hangs on `group` (world), the head's parts on `head` */
  constructor(D, opts = {}) {
    this.D = D; const { g, J, T } = D; this.WHO = Object.keys(J.ages).filter((a) => a !== 'adult'); this.o = opts; const n = g.pos.length / 3, rv = g.pid.length;
    this.n = n; this.P = new Float32Array(g.pos); this.N = new Float32Array(n * 3); this.W = new Float32Array(n);
    for (let i = 0; i < n; i++) { const y = g.pos[i * 3 + 1], z = g.pos[i * 3 + 2]; let u = Math.min(1, Math.max(0, (y - (66 - (z - 3) * 0.10)) / 8.5)); this.W[i] = u * u * (3 - 2 * u); }
    const geo = (this.geo = new THREE.BufferGeometry()); this.gp = new Float32Array(rv * 3); this.gn = new Float32Array(rv * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(this.gp, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(this.gn, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(g.uv, 2)); geo.setIndex(new THREE.BufferAttribute(g.tri, 1));
    const rest = new Float32Array(rv * 3), thin = new Float32Array(rv); for (let i = 0; i < rv; i++) { const p = g.pid[i]; for (let k = 0; k < 3; k++) rest[i * 3 + k] = g.pos[p * 3 + k]; thin[i] = g.thin ? g.thin[p] : 0; }
    geo.setAttribute('aRest', new THREE.BufferAttribute(rest, 3)); geo.setAttribute('aThin', new THREE.BufferAttribute(thin, 1));
    this.U = { uWr: { value: new THREE.Vector4(0, 0, 0, 0) }, uWr2: { value: 0 }, uOpen: { value: new THREE.Vector4(0, 0, 0, 0) }, uDrop: { value: 0 }, uTint: { value: new THREE.Color(opts.tint || '#ffffff') }, uOil: { value: opts.oil ?? 1 }, uGlowL: { value: 0 }, uGlowR: { value: 0 }, uAge: { value: 0 }, uScalp: { value: 0 }, uFlush: { value: 0 }, uCold: { value: 0 }, uPitL: { value: new THREE.Vector3(...J.pitL) }, uPitR: { value: new THREE.Vector3(...J.pitR) }, uXray: { value: new THREE.Vector4() }, uSkinLight: { value: 1 }, uDress: { value: 0 }, uOpenHand: { value: 0 }, uSub: { value: new THREE.Vector3(...(opts.sub || [.42, .14, .07])) } };
    this.group = new THREE.Group(); this.head = new THREE.Group(); this.group.add(this.head);
    this.skin = new THREE.Mesh(geo, skinMaterial(T, this.U)); this.skin.castShadow = this.skin.receiveShadow = true; this.skin.frustumCulled = false; this.head.add(this.skin);
    // eyes
    this.eyes = []; const A = J.ages.adult; this.R = 1.215;
    for (let s = 0; s < 2; s++) {
      const e = new THREE.SphereGeometry(this.R, 72, 54); e.rotateX(Math.PI / 2); const p = e.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / this.R, y = p.getY(i) / this.R, z = p.getZ(i) / this.R; if (z > 0) { const r = Math.sqrt(x * x + y * y); const b = Math.max(0, 1 - (r / 0.50) ** 2); p.setZ(i, p.getZ(i) + this.R * 0.115 * b * b * (3 - 2 * b)); } } e.computeVertexNormals();
      const U = { uIris: { value: new THREE.Color(opts.iris || '#5a3a22') }, uPupil: { value: 0.36 }, uOpen: { value: 1 }, uSide: { value: s ? -1 : 1 }, uEyeC: { value: new THREE.Vector3(...A.eyes[s]) }, uEyeR: { value: this.R }, uShell: { value: 0 }, uHeadInv: { value: new THREE.Matrix4() } };
      const m = new THREE.Mesh(e, eyeMat(U)); m.receiveShadow = true; m.position.set(...A.eyes[s]); this.head.add(m);
      // the white runs on into the outer corner, past the ball: a wider shell just behind its front
      const w = new THREE.Mesh(new THREE.SphereGeometry(this.R, 64, 40), eyeMat({ ...U, uShell: { value: 1 } })); w.receiveShadow = true; w.scale.set(1.30, 0.985, 0.92); w.userData.off = [(s ? -1 : 1) * 0.12 * this.R, 0, -0.10 * this.R]; w.position.set(...A.eyes[s].map((v, k) => v + w.userData.off[k])); this.head.add(w); this.eyes.push({ m, w, U, rest: new THREE.Vector3(...A.eyes[s]) });
    }
    if (g.mth_pos) { const mg = new THREE.BufferGeometry(); this.mp = new Float32Array(g.mth_pos); mg.setAttribute('position', new THREE.BufferAttribute(this.mp, 3)); mg.setAttribute('aK', new THREE.BufferAttribute(g.mth_kind, 1)); mg.setAttribute('aR', new THREE.BufferAttribute(g.mth_pos, 3)); mg.setIndex(new THREE.BufferAttribute(g.mth_tri, 1)); mg.computeVertexNormals();
      const mm = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.28, clearcoat: 0.6, clearcoatRoughness: 0.12 }); this.uJaw = { value: 0 }; mm.onBeforeCompile = (s) => { s.uniforms.uJaw = this.uJaw; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute float aK; attribute vec3 aR; varying float vK; varying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vK = aK; vR = aR;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n varying float vK; varying vec3 vR; uniform float uJaw;`).replace('#include <color_fragment>', `{ vec3 te = vec3(.86, .835, .78) * (.92 + .1 * vnoise3(vR * 3.)), gu = vec3(.52, .17, .16), to = vec3(.50, .16, .15) * (.8 + .4 * vnoise3(vR * vec3(9., 9., 9.))); diffuseColor.rgb = vK < .5 ? te : (vK < 1.5 ? gu : to); float dp = smoothstep(vK < .5 ? 7.0 : 8.5, vK < .5 ? 13.2 : 14.2, vR.z); diffuseColor.rgb *= mix(.06, 1., dp * dp) * ((vK < .5 ? .72 : .30) + (vK < .5 ? .28 : .70) * smoothstep(0., .5, uJaw)); }`)
          .replace('#include <aomap_fragment>', '{ float a = ((vK < .5 ? .60 : .25) + (vK < .5 ? .3 : .5) * smoothstep(0., .6, uJaw)) * smoothstep(8.5, 14.4, vR.z); reflectedLight.indirectDiffuse *= a; reflectedLight.indirectSpecular *= a * .6; reflectedLight.directDiffuse *= .35 + .65 * a; float fr = smoothstep(11.2, 14.4, vR.z) * smoothstep(2.5, 1.7, abs(vR.x)); fr *= fr; reflectedLight.indirectDiffuse *= fr; reflectedLight.directSpecular *= fr; reflectedLight.directDiffuse *= .04 + .96 * fr; clearcoatSpecularDirect *= fr; clearcoatSpecularIndirect *= fr; }'); }; mm.customProgramCacheKey = () => 'human-mouth';
      this.mouth = new THREE.Mesh(mg, mm); this.mouth.castShadow = false; this.mouth.receiveShadow = true; this.mouth.frustumCulled = false; this.head.add(this.mouth); }
    const hc = opts.hair || '#1a110c';
    const HK = (this.HK = J.arrays.hair.shape[1]); if (opts.earClear) { const p = g.hair, e = opts.earClear; let gone = 0;           // strands swept back across the hollow of the ear: fold them into their roots
      for (let i = 0; i < g.hair_r.length; i++) { let hit = false; for (let k = 1; k < HK && !hit; k++) { const c = (i * HK + k) * 3; hit = Math.abs(p[c]) > e[0] && ((p[c + 1] - e[1]) / e[3]) ** 2 + ((p[c + 2] - e[2]) / e[4]) ** 2 < 1; } if (hit) { gone++; for (let k = 1; k < HK; k++) for (let j = 0; j < 3; j++) p[(i * HK + k) * 3 + j] = p[i * HK * 3 + j]; } } this.earGone = gone; }
    this.hair = strandMesh(g.hair, g.hair_r, HK, { color: hc, width: opts.hairW || 0.0115, tip: 0.35, spec: opts.hairSpec ?? 0.55, rootDark: 0.35, open: this.U.uOpen }); this.head.add(this.hair.mesh); this.hair.mesh.receiveShadow = false;
    this.brow = strandMesh(g.brow, g.brow_r, 4, { color: hc, width: 0.0105, tip: 0.12, spec: 0.2, rootDark: 0.8, open: this.U.uOpen }); this.head.add(this.brow.mesh);
    this.lash = strandMesh(g.lash, g.lash_r, 5, { color: '#0d0907', width: 0.0088, tip: 0.10, spec: 0.5, rootDark: 1 }); this.head.add(this.lash.mesh);
    this.bp = new Float32Array(g.brow.length); this.lp = new Float32Array(g.lash.length); this.w = {}; this.gaze = new THREE.Vector3(0, 0, 1); this.q = new THREE.Quaternion(); this.lastKey = '';
  }

  /** w: morph weights by name; yaw, pitch, roll of the head (radians); gx, gy: gaze (radians, + = to the person's left, up); press: [x, amount] pushes a nostril wing in */
  pose({ w = {}, yaw = 0, pitch = 0, roll = 0, gx = 0, gy = 0, press = null, pupil = 0.36 } = {}) {
    const { g, J } = this.D, P = this.P, n = this.n; P.set(g.pos);
    const wd = { ...w }; if (gy < 0) { const d = Math.min(1, -gy * 1.6); wd.eyeLookDownLeft = (wd.eyeLookDownLeft || 0) + d * 0.6; wd.eyeLookDownRight = (wd.eyeLookDownRight || 0) + d * 0.6; } else if (gy > 0) { const d = Math.min(1, gy * 1.6); wd.eyeLookUpLeft = (wd.eyeLookUpLeft || 0) + d * 0.6; wd.eyeLookUpRight = (wd.eyeLookUpRight || 0) + d * 0.6; }
    for (const [k, a] of Object.entries(wd)) { if (Math.abs(a) < 1e-4) continue; const I = g['m_' + k + '_i'], d = g['m_' + k + '_d']; if (!I) throw new Error('no morph ' + k); const s = J.morphScale[k] * a; for (let q = 0; q < I.length; q++) { const i = I[q] * 3; P[i] += d[q * 3] * s; P[i + 1] += d[q * 3 + 1] * s; P[i + 2] += d[q * 3 + 2] * s; } }
    if (press && press[1] > 0) this.pressWing(P, press[0], press[1]);
    // brows ride the skin
    const bt = g.brow_t, bw = g.brow_w, nb = bt.length / 3; for (let i = 0; i < nb; i++) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const v = bt[i * 3 + k] * 3, c = bw[i * 3 + k]; x += (P[v] - g.pos[v]) * c; y += (P[v + 1] - g.pos[v + 1]) * c; z += (P[v + 2] - g.pos[v + 2]) * c; } for (let k = 0; k < 4; k++) { const j = (i * 4 + k) * 3; this.bp[j] = g.brow[j] + x; this.bp[j + 1] = g.brow[j + 1] + y; this.bp[j + 2] = g.brow[j + 2] + z; } } this.brow.fill(this.bp);
    this.lp.set(g.lash); for (const [k, a] of Object.entries(wd)) { const d = g['lm_' + k]; if (d && a) for (let i = 0; i < d.length; i++) this.lp[i] += d[i] * a; } this.lash.fill(this.lp);
    // hair only moves when the head itself changes shape (the ages)
    const WHO = this.WHO, ag = WHO.map((a) => wd['age_' + a] || 0), key = ag.join(); if (key !== this.ageKey) { this.ageKey = key; const ht = g.hair_t, hw = g.hair_w, nh = ht.length / 3, sh = this.o.hairLen ?? 1; this.hp ||= new Float32Array(g.hair.length);
      for (let i = 0; i < nh; i++) { let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const v = ht[i * 3 + k] * 3, c = hw[i * 3 + k]; x += (P[v] - g.pos[v]) * c; y += (P[v + 1] - g.pos[v + 1]) * c; z += (P[v + 2] - g.pos[v + 2]) * c; } const r = i * this.HK * 3; for (let k = 0; k < this.HK; k++) { const j = r + k * 3; this.hp[j] = g.hair[r] + (g.hair[j] - g.hair[r]) * sh + x; this.hp[j + 1] = g.hair[r + 1] + (g.hair[j + 1] - g.hair[r + 1]) * sh + y; this.hp[j + 2] = g.hair[r + 2] + (g.hair[j + 2] - g.hair[r + 2]) * sh + z; } } this.hair.fill(this.hp); this.hairAt = 0;
      const J = this.D.J.ages; this.eyes.forEach((e, s) => { const c = J.adult.eyes[s], p = c.slice(); let r = 1; WHO.forEach((a, i) => { for (let k = 0; k < 3; k++) p[k] += (J[a].eyes[s][k] - c[k]) * ag[i]; r += (J[a].r / J.adult.r - 1) * ag[i]; }); e.m.position.set(...p); e.m.scale.setScalar(r); e.w.position.set(...p.map((v, k) => v + e.w.userData.off[k] * r)); e.w.scale.set(1.30 * r, 0.985 * r, 0.92 * r); e.U.uEyeC.value.set(...p); });
      this.U.uScalp.value = this.o.scalp ?? 0; this.hair.U.uFade.value = this.o.hairFade ?? 1; this.brow.U.uCol.value.set(this.o.brow || this.o.hair || '#1a110c'); }
    if (this.mouth) { const j = wd.jawOpen || 0, m = this.mp, d0 = g.mth_d_jaw, d = WHO.map((a) => g['mth_d_' + a]); this.uJaw.value = j; for (let i = 0; i < m.length; i++) m[i] = g.mth_pos[i] + d0[i] * j ;
      WHO.forEach((a, q) => { if (ag[q]) for (let i = 0; i < m.length; i++) m[i] += d[q][i] * ag[q]; }); this.mouth.geometry.attributes.position.needsUpdate = true; this.mouth.geometry.computeVertexNormals(); }
    // the head turns, the neck follows part of the way (vertices live in head space, so the rest is turned back)
    qA.setFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')); this.q.copy(qA); this.head.quaternion.copy(qA); this.head.position.copy(PIV).sub(vA.copy(PIV).applyQuaternion(qA)); qB.copy(qA).invert();
    if (Math.abs(yaw) + Math.abs(pitch) + Math.abs(roll) > 1e-5) { const m = new THREE.Quaternion(); for (let i = 0; i < n; i++) { const u = this.W[i]; if (u > 0.999) continue; m.identity().slerp(qB, 1 - u); vA.set(P[i * 3] - PIV.x, P[i * 3 + 1] - PIV.y, P[i * 3 + 2] - PIV.z).applyQuaternion(m); P[i * 3] = vA.x + PIV.x; P[i * 3 + 1] = vA.y + PIV.y; P[i * 3 + 2] = vA.z + PIV.z; } }
    this.commit(); this.group.updateMatrixWorld(true);
    const inv = this.head.matrixWorld.clone().invert(), bl = [w.eyeBlinkLeft || 0, w.eyeBlinkRight || 0];
    this.eyes.forEach((e, s) => { e.m.rotation.set(-gy, gx, 0, 'YXZ'); e.U.uPupil.value = pupil; e.U.uOpen.value = 1 - Math.min(1, bl[s] * 1.05); e.U.uHeadInv.value.copy(inv); });
  }

  pressWing(P, side, a) {
    const c = side > 0 ? this.D.J.pitL : this.D.J.pitR, tip = this.D.J.tip, pos = this.D.g.pos;
    for (let i = 0; i < this.n; i++) { const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], sx = x * side; if (sx < 0.1 || z < tip[2] - 5 || y > tip[1] + 2.6 || y < tip[1] - 1.7) continue; const dy = y - (c[1] + 0.3), dz = z - (c[2] + 0.1); const k = Math.exp(-(dy * dy / 1.0 + dz * dz / 1.5)) * Math.min(1, Math.max(0, (sx - 0.12) / 0.9)); P[i * 3] -= side * k * a * 0.95 * Math.min(1, sx / 1.4); P[i * 3 + 1] += k * a * 0.06; }
  }

  commit() {
    const { g } = this.D, P = this.P, N = this.N, T = g.ptri; N.fill(0);
    for (let t = 0; t < T.length; t += 3) { const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; }
    const id = g.pid, gp = this.gp, gn = this.gn; for (let i = 0; i < id.length; i++) { const p = id[i] * 3, q = i * 3, x = N[p], y = N[p + 1], z = N[p + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) + 1e-12); gp[q] = P[p]; gp[q + 1] = P[p + 1]; gp[q + 2] = P[p + 2]; gn[q] = x * l; gn[q + 1] = y * l; gn[q + 2] = z * l; }
    this.geo.attributes.position.needsUpdate = true; this.geo.attributes.normal.needsUpdate = true;
  }
}


// ---------------------------------------------------------------- the T-shirt and the hand (tools/body.py)
const BODY = {};
export async function loadBody(base = '/assets/human/') {
  if (BODY[base]) return BODY[base]; const out = { T: {} }, C = { float32: Float32Array, uint32: Uint32Array };
  for (const n of ['hand', 'shirt', 'arms']) { const J = await (await fetch(base + n + '.json')).json(), B = await (await fetch(base + n + '.bin')).arrayBuffer(); out[n] = { J }; for (const [k, m] of Object.entries(J.arrays)) out[n][k] = new C[m.type](B, m.off, m.len); }
  const L = new THREE.TextureLoader(); for (const k of ['albedo', 'normal', 'rough']) { const t = await L.loadAsync(`${base}hand_${k}.webp`); t.colorSpace = k === 'albedo' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 4; t.flipY = false; t.needsUpdate = true; out.T[k] = t; }
  return (BODY[base] = out);
}

/** a cotton T-shirt with a ribbed collar; hang it on human.group */
export function makeShirt(B, { color = '#efece8' } = {}) {
  const g = new THREE.Group(), S = B.shirt; const f = (a, k) => new THREE.BufferAttribute(a, k);
  const mat = (rib) => { const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.92, metalness: 0, sheen: 0.35, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff'), side: THREE.DoubleSide, envMapIntensity: 0.9 });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
 attribute float aO; varying float vO; varying vec3 vC;`).replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = aO; vC = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
${NOISE}
 varying float vO; varying vec3 vC;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { float fw = length(fwidth(vC)); vec3 e = vec3(0.); 
          ${rib ? 'float r = vO * 6.2832 * 105.; float k = smoothstep(.16, .04, fw); normal = normalize(normal + normalize(dFdx(vC) + 1e-6) * 0. + (viewMatrix * vec4(normalize(cross(vec3(0., 1., 0.), vC - vec3(0., vC.y, 1.6))), 0.)).xyz * sin(r) * .55 * k); diffuseColor.rgb *= 1. - .22 * k * smoothstep(-.2, -1., cos(r));'
          : `float k = smoothstep(.10, .03, fw); vec2 q = vec2(vC.x * 11., (vC.y + vC.z * .5) * 9.); q.x += .5 * mod(floor(q.y), 2.); vec2 c = fract(q) - .5; normal = normalize(normal + (viewMatrix * vec4(c.x * .9, c.y * .5, 0., 0.)).xyz * k * .55); diffuseColor.rgb *= 1. - .16 * k * smoothstep(.25, .55, length(c));
             float w = vnoise3(vC * vec3(.9, .35, .9)) - .5, w2 = vnoise3(vC * 2.6 + 9.) - .5; float d = .06; vec3 gr = vec3(vnoise3((vC + vec3(d, 0., 0.)) * vec3(.9, .35, .9)) - .5 - w, vnoise3((vC + vec3(0., d, 0.)) * vec3(.9, .35, .9)) - .5 - w, 0.) / d; normal = normalize(normal - (viewMatrix * vec4(gr, 0.)).xyz * .10); diffuseColor.rgb *= .97 + .06 * w2;`} }`)
        .replace('#include <aomap_fragment>', rib ? '' : '{ float a = mix(1., vO, .9); reflectedLight.indirectDiffuse *= a; reflectedLight.directDiffuse *= mix(1., a, .5); reflectedLight.indirectSpecular *= a; }'); };
    m.customProgramCacheKey = () => 'shirt' + rib; return m; };
  const a = new THREE.BufferGeometry(); a.setAttribute('position', f(S.pos, 3)); a.setAttribute('normal', f(S.nor, 3)); a.setAttribute('aO', f(S.ao, 1)); a.setIndex(f(S.tri, 1));
  const b = new THREE.BufferGeometry(); b.setAttribute('position', f(S.bpos, 3)); b.setAttribute('normal', f(S.bnor, 3)); b.setAttribute('aO', f(S.bu, 1)); b.setIndex(f(S.btri, 1));
  for (const [q, rib] of [[a, false], [b, true]]) { const m = new THREE.Mesh(q, mat(rib)); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); }
  return g;
}

/** bare arms below the sleeves, for shots a couple of metres away */
export function makeArms(B) {
  const S = B.arms, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(S.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(S.nor, 3)); const c = new Float32Array(S.pos.length); for (let i = 0; i < S.ao.length; i++) { const a = 0.45 + 0.55 * S.ao[i]; c[i * 3] = Math.pow(a, 0.6); c[i * 3 + 1] = a; c[i * 3 + 2] = a; } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setIndex(new THREE.BufferAttribute(S.tri, 1));
  const m = new THREE.Mesh(g, new THREE.MeshPhysicalMaterial({ color: '#e0a58f', vertexColors: true, roughness: 0.52, sheen: 0.4, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ff9c86') })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
}

/** a pointing hand: origin at the pad of the index finger, +z along the fingertip, +y out of the pad; bend 0..1 presses; mirror for the right hand */
export function makeHand(B, U, { mirror = false } = {}) {
  const H = B.hand, g = new THREE.BufferGeometry(), n = H.pos.length / 3; const s = mirror ? -1 : 1, fx = (a) => { if (!mirror) return new Float32Array(a); const o = new Float32Array(a); for (let i = 0; i < o.length; i += 3) o[i] *= -1; return o; };
  const P = fx(H.pos), N = fx(H.nor), PB = fx(H.posB), NB = fx(H.norB); let I = H.tri; if (mirror) { I = new Uint32Array(I); for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } }
  g.setAttribute('position', new THREE.BufferAttribute(P.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(N.slice(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(H.uv, 2)); g.setAttribute('aRest', new THREE.BufferAttribute(new Float32Array(n * 3).fill(999), 3)); g.setAttribute('aThin', new THREE.BufferAttribute(new Float32Array(n), 1)); g.setIndex(new THREE.BufferAttribute(I, 1));
  const m = new THREE.Mesh(g, skinMaterial(B.T, { ...U, uGlowL: { value: 0 }, uGlowR: { value: 0 } })); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.material.normalScale.set(mirror ? -1 : 1, -1);   // the hand's maps are stored unflipped
  m.bend = (k) => { const p = g.attributes.position.array, q = g.attributes.normal.array; for (let i = 0; i < p.length; i++) { p[i] = P[i] + (PB[i] - P[i]) * k; q[i] = N[i] + (NB[i] - N[i]) * k; } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; };
  /** put the pad at `at`, pressing along `into`, fingertip pointing along `tip` (world vectors) */
  m.aim = (at, into, tip) => { const y = into.clone().normalize(), z = tip.clone().addScaledVector(y, -tip.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, z); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); m.position.copy(at); };
  return m;
}

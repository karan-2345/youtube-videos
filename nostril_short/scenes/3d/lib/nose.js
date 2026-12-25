// scenes/3d/lib/nose.js -- the inside of the nose (outlines from tools/nasal.py): two cavities split by the septum, three
// folds (turbinates) on each side that fill with blood and swell, wet mucosa with its fine vessels, and the cut face of a
// slice through the middle of the face, with veins that fill inside the folds.
// Units: cm. The slice is the plane z = 0, facing +z; the cavities run back to z = -6.4 and forward to the nostril, z = 2.4.
import * as THREE from 'three';
import { NOISE } from './common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const NU = { uTime: { value: 0 }, uSw: { value: new THREE.Vector2() }, uWet: { value: new THREE.Vector2(1, 1) }, uDry: { value: new THREE.Vector2(0, 0) }, uFill: { value: new THREE.Vector2(0.3, 0.3) }, uPulse: { value: 0 }, uHead: { value: 0 }, uCutZ: { value: 99 }, uGlow: { value: new THREE.Vector2() }, uFar: { value: 1 } };

// wet mucosa: pink to deep red, fine vessels, a film of water that can dry into a dull, cracked skin
const WETH = `varying vec3 vP; varying float vSide; uniform vec2 uSw, uWet, uDry, uGlow; uniform float uTime, uPulse, uCutZ, uFar, uHead; float gWet, gDry, gHt;
  float vess(vec3 p, float w){ vec3 q = p + .35 * (vec3(vnoise3(p * 2.1), vnoise3(p * 2.1 + 7.), vnoise3(p * 2.1 + 13.)) - .5); float a = abs(vnoise3(q * 2.2) - .5 + uHead * .42 * sin(dot(q, vec3(2.1, 3.4, 1.5)))), b = abs(vnoise3(q * 4.6 + 5.) - .5 + uHead * .40 * sin(dot(q, vec3(4.6, -2.2, 3.4)) + 1.)); w *= 1. + .5 * uHead;   // flying inside: vessels that run and fork, no closed rings
    return max(smoothstep(w, 0., a), .7 * smoothstep(w * 1.2, 0., b)); }
  float crack(vec3 p){ vec2 q = vec2(p.z * 6.5 + p.x, p.y * 6.5 - p.x * 2.) + .5 * vec2(vnoise3(p * 9.), vnoise3(p * 9. + 4.)); vec2 i = floor(q), f = fract(q); float a = 9., b = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)), o = vec2(h21(i + g), h21(i + g + 41.7)); float d = length(g + o * .9 - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
  float hgt(vec3 p, float fw){ float k1 = smoothstep(.16, .05, fw), k2 = smoothstep(.05, .015, fw), k3 = smoothstep(.018, .006, fw); float h = .060 * (vnoise3(p * 2.6) - .5) + .013 * k1 * (vnoise3(p * 7.5 + 3.) - .5) + .0028 * k2 * (vnoise3(p * 23.) - .5) + .0010 * k3 * (vnoise3(p * 64.) - .5); return h; }`;
const bump = (scale) => `{ float fw = length(fwidth(vP)); float h0 = hgt(vP, fw); vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition); gHt = h0; float side = step(0., vSide); gDry = mix(uDry.y, uDry.x, side); gWet = mix(uWet.y, uWet.x, side);
    float e = .012 + fw * .5; vec3 g = vec3(hgt(vP + vec3(e, 0., 0.), fw), hgt(vP + vec3(0., e, 0.), fw), hgt(vP + vec3(0., 0., e), fw)) - h0; g /= e; float ck = 0.; if (gDry > .01) { float c0 = crack(vP); ck = smoothstep(.10, .0, c0) * smoothstep(.1, .8, gDry) * smoothstep(.10, .03, fw); }
    vec3 gv = (viewMatrix * vec4(g, 0.)).xyz; normal = normalize(normal - ${scale} * (gv - normal * dot(gv, normal)) * mix(1., .55, gDry)); (void(0), diffuseColor.rgb *= 1. - .62 * ck); }`.replace('(void(0), diffuseColor.rgb *= 1. - .62 * ck);', 'diffuseColor.rgb *= 1. - .62 * ck;');

export function mucosa(U = NU, { morph = false, side = 1, cx = 1.3, cy = 1.5 } = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.10, ior: 1.38, envMapIntensity: 1, side: THREE.DoubleSide });
  const vert = `${morph ? 'attribute vec3 aB, aNB; attribute float aZ;' : ''} varying vec3 vP; varying float vSide; uniform vec2 uSw; uniform float uHead, uTime, uPulse; uniform float uCx, uCy;`;
  const mv = morph ? `float sw = ${side > 0 ? 'uSw.x' : 'uSw.y'}; sw += .05 * sin(aZ * 2.3 + float(${side})) * smoothstep(.0, .3, sw) * (1. - .7 * sw) ;` : '';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, { uCy: { value: cy }, uCx: { value: cx * side } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${vert}`);
    if (morph) { s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', `${mv}\n vec3 objectNormal = normalize(mix(normal, aNB, clamp(sw, 0., 1.))); { float hu = clamp((aZ + 1.0) / 1.0, 0., 1.), hk = sqrt(1. - hu * hu); objectNormal = normalize(mix(objectNormal, objectNormal * hk + vec3(0., 0., -hu * 1.1), uHead)); }`)
      .replace('#include <begin_vertex>', `vec3 transformed = mix(position, aB, sw); { float k = sqrt(clamp(1. - pow(clamp((aZ + 1.0) / 1.0, 0., 1.), 2.), 0., 1.)); vec3 c = vec3(uCx, uCy, transformed.z); transformed = mix(transformed, mix(c, transformed, k), uHead); vP = position * .4 + aB * .6; vP = mix(vP, mix(c, vP, k), uHead); }\n vSide = ${side > 0 ? '1.' : '-1.'};`); }
    else s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vP = position; vSide = position.x;');
    let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${WETH}`);
    f = f.replace('#include <map_fragment>', `if (vP.z > uCutZ) discard;
      { float fw = length(fwidth(vP)); float n = vnoise3(vP * 1.3), n2 = vnoise3(vP * 5.); vec3 c = mix(vec3(.80, .20, .175), vec3(.93, .43, .385), smoothstep(.25, .8, n * .65 + n2 * .35)); float side = step(0., vSide), sw = mix(uSw.y, uSw.x, side), dr = mix(uDry.y, uDry.x, side);
        c = mix(c, vec3(.70, .085, .080), ${morph ? '.70' : '.30'} * smoothstep(.1, 1., sw)); float ve = vess(vP, .030) * smoothstep(.12, .03, fw); c = mix(c, vec3(.42, .015, .025), ve * .62);
        c = mix(c, vec3(.80, .50, .455) * (.72 + .5 * n2), dr * .78); diffuseColor.rgb = c; }`);
    f = f.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + bump('1.0'));
    f = f.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.46, .88, mix(uDry.y, uDry.x, step(0., vSide)));');
    f = f.replace('#include <clearcoat_normal_fragment_maps>', '#include <clearcoat_normal_fragment_maps>\n clearcoatNormal = normalize(mix(clearcoatNormal, normal, .72));');
    f = f.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat *= mix(1., .0, gDry) * gWet;');
    f = f.replace('#include <emissivemap_fragment>', `{ float side = step(0., vSide); float gl = mix(uGlow.y, uGlow.x, side); float fr = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.); totalEmissiveRadiance += vec3(.55, .02, .015) * gl * (.25 + .9 * fr); totalEmissiveRadiance += diffuseColor.rgb * vec3(.20, .055, .045) * (1. + .8 * fr); }`);
    // red light spreads inside wet flesh: soft terminator, and the far end sinks into the dark
    f = f.replace('#include <opaque_fragment>', `outgoingLight *= mix(1., smoothstep(-6.4, -1.5, vP.z), uFar);\n#include <opaque_fragment>`);
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `mucosa${morph}${side}`;
  if (morph) { m.depthMorph = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.depthMorph.onBeforeCompile = (s) => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n attribute vec3 aB; uniform vec2 uSw;`).replace('#include <begin_vertex>', `vec3 transformed = mix(position, aB, ${side > 0 ? 'uSw.x' : 'uSw.y'});`); }; m.depthMorph.customProgramCacheKey = () => 'mucodepth' + side; }
  return m;
}

const mean = (A, k) => A.reduce((q, p) => q + p[k], 0) / A.length;
const smooth = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
/** fill in the hollow of a closed outline (a fold that curls back on itself), so the head of a fold is round all over */
const relax = (A) => { let area = 0; const n = A.length, P = A.map((p) => [...p]); A.forEach((p, i) => { const q = A[(i + 1) % n]; area += p[0] * q[1] - q[0] * p[1]; }); const d = Math.sign(area);
  for (let k = 0; k < 3000; k++) for (let i = 0; i < n; i++) { const p = P[i], a = P[(i + n - 1) % n], b = P[(i + 1) % n]; if (((p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0])) * d < 0) { p[0] = (a[0] + b[0]) / 2; p[1] = (a[1] + b[1]) / 2; } } return P; };
/** sweep closed outlines along z: ring(i, z) -> [[x, y], ...] */
function sweep(zs, ring, flip) {
  const M = zs.length, R = zs.map(ring), N = R[0].length, P = new Float32Array(M * (N + 1) * 3), I = [];
  for (let i = 0; i < M; i++) for (let j = 0; j <= N; j++) { const q = (i * (N + 1) + j) * 3, p = R[i][j % N]; P[q] = p[0]; P[q + 1] = p[1]; P[q + 2] = zs[i]; }
  for (let i = 0; i < M - 1; i++) for (let j = 0; j < N; j++) { const a = i * (N + 1) + j, b = a + N + 1; flip ? I.push(a, b, a + 1, a + 1, b, b + 1) : I.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  const n = g.attributes.normal; for (let i = 0; i < M; i++) { const a = i * (N + 1), b = a + N; const x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = 1 / Math.sqrt(x * x + y * y + z * z + 1e-12); n.setXYZ(a, x * l, y * l, z * l); n.setXYZ(b, x * l, y * l, z * l); }
  return g;
}

export async function buildNose() {
  const J = await (await fetch('/assets/nose/nose.json')).json(), tex = await new THREE.TextureLoader().loadAsync('/assets/nose/section.webp'); tex.colorSpace = THREE.NoColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const G = new THREE.Group(), out = { group: G, U: NU, J, walls: [], turb: [], caps: [], plate: null };
  const mir = (A, s) => A.map(([x, y]) => [x * s, y]);
  for (const s of [1, -1]) {
    // the cavity wall, with the nostril's vestibule in front and the way to the throat at the back
    const zs = []; for (let z = 2.4; z > -6.5; z -= 0.11) zs.push(z); zs.push(-6.5); const C = J.cavity, cx = 0.92, cy = 1.0;
    const wall = sweep(zs, (z) => C.map(([x, y], j) => { let X = x, Y = y; if (z > 0) { const e = smooth(z / 1.9), a = Math.atan2(y - cy, x - cx); X = x * (1 - e) + (0.86 + 0.50 * Math.cos(a) * (1 + 0.1 * z)) * e; Y = y * (1 - e) + (0.75 - 0.35 * z * 0.6 + 0.72 * Math.sin(a)) * e; } const b = smooth((-4.6 - z) / 1.9); X = X * (1 - b * 0.35) + 0.32 * b; Y = Y * (1 - b * 0.45) + 0.62 * b; const w = 0.035 * Math.sin(z * 2.7 + j * 0.11) + 0.02 * Math.sin(z * 6.1 - j * 0.23); X += w * (X > 0.5 ? 1 : 0.35); Y += w * 0.5; return [X * s, Y]; }), s > 0);
    const mw = new THREE.Mesh(wall, mucosa(NU)); mw.receiveShadow = true; mw.castShadow = false; mw.frustumCulled = false; G.add(mw); out.walls.push(mw);
    J.turb.forEach((T, k) => {
      const len = [5.3, 4.6, 3.0][k], z0 = [0, 0, 0][k], zt = []; for (let z = 0; z > -len; z -= 0.085) zt.push(z0 + z); zt.push(z0 - len);
      const ring = (A, amp) => (z) => { const f = smooth((z + len) / 0.8 + 0.02), c = A.reduce((a, p) => [a[0] + p[0] / A.length, a[1] + p[1] / A.length], [0, 0]); return A.map(([x, y], j) => { const kk = 0.25 + 0.75 * f, u = j / A.length * 6.2832, w = amp * (Math.sin(z * 1.9 + k + 2 * u) * 0.6 + Math.sin(z * 3.7 + 3 * u + s) * 0.4); const dx = x - c[0], dy = y - c[1], l = Math.sqrt(dx * dx + dy * dy) + 1e-6; return [(1.5 + (x - 1.5) * kk + dx / l * w * -Math.min(0, z * 2)  ) * s, c[1] + dy * kk + dy / l * w * Math.min(1, -z * 2)]; }); };
      for (const head of [false, true]) {                                      // cut open for the slice, or whole with a round head for the flight inside
      const f = head ? relax : (A) => A, a = sweep(zt, ring(f(T.a), 0.014), s < 0), b = sweep(zt, ring(f(T.b), 0.030), s < 0); a.setAttribute('aB', b.attributes.position); a.setAttribute('aNB', b.attributes.normal);
      const n = a.attributes.position.count, az = new Float32Array(n); for (let i = 0; i < n; i++) az[i] = a.attributes.position.getZ(i); a.setAttribute('aZ', new THREE.BufferAttribute(az, 1));
      const mat = mucosa(NU, { morph: true, side: s, cx: mean(f(T.b), 0), cy: mean(f(T.b), 1) }), m = new THREE.Mesh(a, mat); m.customDepthMaterial = mat.depthMorph; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; G.add(m); out.turb.push(m); m.userData.head = head; }
      out.caps.push(capMesh(T, s, G));
    });
    const sg = sweep([0, -0.5, -1, -1.6, -2.2, -2.8], (z) => J.sinus.map(([x, y]) => { const k = Math.sqrt(1 - (z / 3) ** 2); return [(3.1 + (x - 3.1) * k) * s, 1.55 + (y - 1.55) * k]; }), s > 0), ms = new THREE.Mesh(sg, mucosa(NU)); ms.receiveShadow = true; ms.frustumCulled = false; G.add(ms); out.walls.push(ms);
  }
  out.plate = plateMesh(tex, G);
  out.section = (on) => { out.plate.visible = on; out.caps.forEach((c) => (c.visible = on)); out.turb.forEach((m) => (m.visible = m.userData.head !== on)); NU.uCutZ.value = on ? 0 : 99; NU.uHead.value = on ? 0 : 1; };
  out.fit = () => out.caps.forEach((c) => c.fit());
  return out;
}

const CUT_COMMON = `float gH; vec2 wor(vec2 q){ vec2 i = floor(q), f = fract(q); float a = 9., b = 9.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(float(x), float(y)); vec2 o = vec2(h21(i + g), h21(i + g + 17.3)); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return vec2(a, b); }`;
const RELIEF = `{ vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec3 r1 = cross(py, normal), r2 = cross(normal, px); float det = dot(px, r1); vec3 gr = sign(det) * (dFdx(gH) * r1 + dFdy(gH) * r2); normal = normalize(abs(det) * normal - gr); }`;

/** the cut end of one fold: epithelium, a spongy bed of veins that fills with blood, a thin scroll of bone (a distance field round the fold's spine) */
const NS = 22;
function capMesh(T, s, G) {
  const g = new THREE.PlaneGeometry(1, 1), S = Array.from({ length: NS }, () => new THREE.Vector3()), B = Array.from({ length: NS }, () => new THREE.Vector3());
  let L = 0; const len = T.sb.map((p, i) => (i ? (L += Math.hypot(p[0] - T.sb[i - 1][0], p[1] - T.sb[i - 1][1])) : 0));
  const m = new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 1, clearcoatRoughness: 0.12 }), U = { uS: { value: S }, uLen: { value: len } };
  const xs = T.b.map((p) => p[0]).concat(T.a.map((p) => p[0])), ys = T.b.map((p) => p[1]).concat(T.a.map((p) => p[1])), x0 = Math.min(...xs) - 0.12, x1 = Math.max(...xs) + 0.12, y0 = Math.min(...ys) - 0.12, y1 = Math.max(...ys) + 0.12;
  g.scale(x1 - x0, y1 - y0, 1); g.translate(((x0 + x1) / 2) * s, (y0 + y1) / 2, 0.004);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, NU, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${CUT_COMMON}\n varying vec3 vB; uniform vec3 uS[${NS}]; uniform float uLen[${NS}]; uniform vec2 uSw, uFill, uGlow; uniform float uTime; float gBl;`)
      .replace('#include <map_fragment>', `{ float sw = clamp(${s > 0 ? 'uSw.x' : 'uSw.y'}, 0., 1.1), fi = ${s > 0 ? 'uFill.x' : 'uFill.y'}; vec2 p = vec2(vB.x * ${s > 0 ? '1.' : '-1.'}, vB.y); float lm = 9., dd = 9., mn = 9.; for (int i = 0; i < ${NS - 1}; i++) { vec3 a = uS[i], b = uS[i + 1]; vec2 ab = b.xy - a.xy, ap = p - a.xy; float h = clamp(dot(ap, ab) / dot(ab, ab), 0., 1.); float le = length(ap - ab * h); mn = min(mn, le); lm = min(lm, le - .6 * mix(a.z, b.z, h)); }
        float W = 0., al = 0., sg = 0., rr = 0., so = 0.; for (int i = 0; i < ${NS - 1}; i++) { vec3 a = uS[i], b = uS[i + 1]; vec2 ab = b.xy - a.xy, ap = p - a.xy; float h0 = dot(ap, ab) / dot(ab, ab), h = clamp(h0, 0., 1.); float l = length(ap - ab * h), r = mix(a.z, b.z, h), k = exp(-(l - .6 * r - lm) * 34.); W += k; al += k * mix(uLen[i], uLen[i + 1], h); sg += k * sign(ab.x * ap.y - ab.y * ap.x) * l; rr += k * r; so += exp(-(l - r) * 60.); }
        al /= W; sg /= W; rr /= W; dd = -log(so) / 60. + .012; float core = abs(sg), sd = sign(sg);
        if (dd > .010) discard; float dep = -dd; float ac = sd * core / rr; vec2 pc = vec2(al, ac * .46);                                    // cm along the fold, and across it as if it were always full: the veins widen with the fold
        vec2 q = pc * vec2(6.6, 6.2) + 1.0 * (vec2(vnoise(pc * 5.), vnoise(pc * 5. + 9.)) - .5) + ${s > 0 ? '0.' : '40.'}; vec2 w = wor(q);
        float inn = smoothstep(.035, .075, dep) * smoothstep(.10, .24, core / rr); float size = mix(.24, .50, sw), e = w.y - w.x; float lake = smoothstep(size + .05, size - .03, w.x) * smoothstep(.03, .11, e) * inn;
        vec3 fl = mix(vec3(.90, .42, .38), vec3(.97, .62, .57), vnoise(p * 22.)); fl = mix(fl, vec3(.76, .17, .155), .50 * sw); float fib = vnoise(vec2(ac * 14., al * 30.)); fl *= .88 + .2 * fib;
        fl = mix(fl, vec3(.98, .76, .71), smoothstep(.032, .010, dep)); fl = mix(fl, vec3(.72, .13, .13), smoothstep(.048, .036, dep) * smoothstep(.024, .036, dep) * .6);
        float bo = smoothstep(.15, .10, mn / rr * (1. + .5 * (vnoise(vec2(al * 7., 3.)) - .5))) * smoothstep(.02, .05, dep); vec3 bn = mix(vec3(.96, .91, .88), vec3(.74, .42, .40), smoothstep(.34, .2, wor(p * 30.).x) * .7);
        float lvl = clamp(fi * 1.3 - .3 * h21(floor(q) + .5), 0., 1.); gBl = lake; vec3 bl = mix(vec3(.17, .010, .016), vec3(.58, .010, .020), lvl) * (.75 + .5 * vnoise(p * 30. + uTime * vec2(.6, -.4)));
        vec3 c = mix(fl, bl, lake); c = mix(c, vec3(.97, .66, .62), lake * smoothstep(size - .09, size - .02, w.x) * .55); c = mix(c, bn, bo); diffuseColor.rgb = c; gH = -.034 * lake * (1. - .8 * lvl) + .016 * lvl * lake * smoothstep(size, 0., w.x) + .004 * bo + .003 * fib + .02 * smoothstep(0., .03, dep); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${RELIEF}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.5, .16, gBl);')
      .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += vec3(.60, .012, .015) * gBl * ${s > 0 ? 'uGlow.x' : 'uGlow.y'} * .5;`);
  };
  m.customProgramCacheKey = () => 'cap' + s; const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.frustumCulled = false; G.add(o);
  o.fit = () => { let sw = s > 0 ? NU.uSw.value.x : NU.uSw.value.y; const k = Math.min(1, Math.max(0, sw / 0.3)); sw += 0.05 * Math.sin(s) * k * k * (3 - 2 * k) * (1 - 0.7 * sw); for (let i = 0; i < NS; i++) S[i].set(T.sa[i][0] + (T.sb[i][0] - T.sa[i][0]) * sw, T.sa[i][1] + (T.sb[i][1] - T.sa[i][1]) * sw, T.sa[i][2] + (T.sb[i][2] - T.sa[i][2]) * sw); }; void B; return o;
}

/** the rest of the slice: mucosa, bone, muscle and fat, with holes where the air is */
function plateMesh(tex, G) {
  const g = new THREE.PlaneGeometry(26, 34); g.translate(0, 3, 0); const m = new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.8, clearcoatRoughness: 0.2, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, NU, { tS: { value: tex } }); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vB;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vB = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n${CUT_COMMON}\n varying vec3 vB; uniform sampler2D tS; float gBn;`)
      .replace('#include <map_fragment>', `{ vec2 p = vB.xy, uv = vec2((p.x + 5.2) / 10.4, (p.y + 3.) / 12.); vec3 tx = texture2D(tS, clamp(uv, .002, .998)).rgb; float d = (tx.r * 2. - 1.) * 1.6, b = (tx.g * 2. - 1.) * .5; vec2 ov = max(abs(uv - .5) - .498, 0.) * vec2(10.4, 12.); d += length(ov); b += length(ov); if (d < 0.) discard;
        float fw = length(fwidth(p)); float n = vnoise(p * 2.2), n2 = vnoise(p * 9.);
        // muscle in bundles with pale fat between
        vec2 q = p * vec2(3.6, 1.7) + 1.3 * (vec2(vnoise(p * .9), vnoise(p * .9 + 5.)) - .5); vec2 w = wor(q); float sep = smoothstep(.16, .02, w.y - w.x); float st = vnoise(vec2(p.x * 34. + 6. * n, p.y * 5.)); vec3 mu = mix(vec3(.50, .055, .06), vec3(.70, .13, .125), st * .7 + .3 * n); vec2 lo = wor(p * 5.5); vec3 fat = mix(vec3(.93, .70, .66), vec3(.98, .84, .80), smoothstep(.5, .1, lo.x)); fat *= .86 + .14 * smoothstep(.0, .12, lo.y - lo.x);
        float fz = smoothstep(.62, .80, vnoise(p * .9 + 31.)) * .8; vec3 c = mix(mu, fat, max(sep * .55, fz * .7)); float h = .02 * (1. - max(sep, fz)) * (.6 + .4 * st);
        // bone: a hard rim, a honeycomb inside
        float bo = smoothstep(.012, -.012, b); vec2 hc = wor(p * 13.); float ho = smoothstep(.34, .20, hc.x) * smoothstep(-.03, -.09, b); vec3 bn = mix(vec3(.97, .92, .885), vec3(.62, .20, .19), ho * .8); c = mix(c, bn, bo); h = mix(h, .035 - .03 * ho, bo);
        // the wet lining along the air
        float mz = smoothstep(.165, .135, d); vec3 mc = mix(vec3(.88, .30, .28), vec3(.96, .55, .50), smoothstep(.09, .0, d)); mc *= .9 + .2 * n2; vec2 gl = wor(p * 21.); mc = mix(mc, vec3(.62, .06, .07), smoothstep(.30, .16, gl.x) * smoothstep(.03, .07, d) * .75); c = mix(c, mc, mz); h = mix(h, .01, mz);
        diffuseColor.rgb = c * mix(1., .50, smoothstep(.25, 1.5, d)); gH = h + .004 * n2; gBn = bo; }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${RELIEF}`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.45, .62, gBn);');
  };
  m.customProgramCacheKey = () => 'plate'; const o = new THREE.Mesh(g, m); o.receiveShadow = true; o.castShadow = false; G.add(o); return o;
}

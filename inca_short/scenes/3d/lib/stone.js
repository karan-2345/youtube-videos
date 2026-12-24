// scenes/3d/lib/stone.js -- walls of real stones (geometry from tools/walls.py, surface from tools/bake_stone.py).
//   const wall = await loadWall('hero', { tint, ... });  wall.mesh, wall.stones, wall.set(i, x, y, z, quat | null), wall.reset(), wall.commit()
// Every stone is a rigid body: its move and turn sit in a small float texture that the vertex shader (and the shadow pass)
// reads, so one draw call moves a hundred stones on their own.
import * as THREE from 'three';
import { patch } from './common.js';

const tl = new THREE.TextureLoader();
const tex = {};
export async function loadTex(name, srgb = false) {
  if (tex[name]) return tex[name];
  const t = await tl.loadAsync(`/assets/tex/${name}.png`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = name === 'macro' ? 1 : 4; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return (tex[name] = t);
}

const VHEAD = `
  attribute float aEdge, aId, aRnd, aSide; uniform sampler2D uX; uniform float uTexScale;
  varying float vEdge, vRnd, vSide; varying vec3 vWall;
  vec4 qx, tx; vec3 qrot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }`;
const VMOVE = { '#include <beginnormal_vertex>': '#include <beginnormal_vertex>\n tx = texelFetch(uX, ivec2(int(aId + .5), 0), 0); qx = texelFetch(uX, ivec2(int(aId + .5), 1), 0); objectNormal = qrot(qx, objectNormal);',
  '#include <begin_vertex>': '#include <begin_vertex>\n vEdge = aEdge; vRnd = aRnd; vSide = aSide; vWall = position; transformed = qrot(qx, transformed) + tx.xyz;' };

/** the look of the stone; opts: tint (linear multiplier), rough, lichen, stain, scale (texture repeats per metre), fresh (0 old .. 1 newly cut) */
const MORPH = `attribute vec3 pB, nB; attribute float aWhen; uniform float uMix; varying float vCut;`;
export async function stoneMaterial(opts = {}) {
  const morph = !!opts.morph, ext = opts.ext, vm = morph ? 'float mk = smoothstep(aWhen, aWhen + .30, uMix * 1.30); vCut = mk;' : '', vh = VHEAD + (morph ? MORPH : '') + (ext ? ext.head : '');
  const [c, n, m] = await Promise.all([loadTex('stone_c', true), loadTex('stone_n'), loadTex('macro')]);
  const U = { uX: { value: null }, uTexScale: { value: opts.scale ?? 1 }, uMacro: { value: m }, uTint: { value: new THREE.Color(opts.tint ?? '#FFFFFF') }, uLichen: { value: opts.lichen ?? 1 }, uStain: { value: opts.stain ?? 1 },
    uFresh: { value: opts.fresh ?? 0 }, uDetail: { value: 0 }, uJoint: { value: opts.joint ?? 1 }, uEdgeW: { value: opts.edgeW ?? 0.05 }, uMacroS: { value: opts.macroS ?? 0.125 }, uVar: { value: opts.vary ?? 1 }, uWarm: { value: new THREE.Vector3(1, 1, 1) }, uDustK: { value: 0 }, uGroove: { value: opts.groove ?? 0 }, uMix: { value: 0 }, ...(opts.ext?.uniforms || {}) };
  const mat = new THREE.MeshStandardMaterial({ map: c, normalMap: n, roughness: opts.rough ?? 0.86, metalness: 0 });
  mat.normalScale.set(opts.bump ?? 1.5, opts.bump ?? 1.5);
  patch(mat, { uniforms: U, vHead: vh,
    vert: { ...VMOVE, ...(morph ? { '#include <beginnormal_vertex>': `#include <beginnormal_vertex>\n ${vm} objectNormal = normalize(mix(normal, nB, mk));`, '#include <begin_vertex>': '#include <begin_vertex>\n vEdge = aEdge; vRnd = aRnd; vSide = aSide; vWall = position; transformed = mix(position, pB, mk);' } : {}), ...(ext ? { '#include <beginnormal_vertex>': ext.normal ? `#include <beginnormal_vertex>\n ${ext.normal}` : VMOVE['#include <beginnormal_vertex>'], '#include <begin_vertex>': `#include <begin_vertex>\n vEdge = aEdge; vRnd = aRnd; vSide = aSide; vWall = position; ${ext.pos}` } : {}), '#include <uv_vertex>': `#include <uv_vertex>
      { float a = floor(aRnd * 4.) * 1.5708 + aRnd * 0.9; vec2 q = mat2(cos(a), sin(a), -sin(a), cos(a)) * uv * uTexScale + vec2(aRnd * 17.3, aRnd * 31.7) + aSide * .37; vMapUv = q; vNormalMapUv = q; }` },
    fHead: `uniform sampler2D uMacro; uniform vec3 uTint, uWarm; uniform float uLichen, uStain, uFresh, uDetail, uJoint, uEdgeW, uMacroS, uVar, uDustK, uGroove; varying float vEdge, vRnd, vSide; varying vec3 vWall; ${morph ? 'varying float vCut;' : ''} ${ext ? ext.fHead : ''} float aoK = 1., hgt = .5, licK = 0.;`,
    frag: {
      '#include <map_fragment>': `
        vec4 tc = texture2D(map, vMapUv); vec4 nh = texture2D(normalMap, vNormalMapUv); hgt = nh.b;
        vec3 alb = tc.rgb; if (uDetail > .001) { vec3 d = texture2D(map, vMapUv * 5.3 + .37).rgb; alb *= mix(vec3(1.), clamp(d / .24, .55, 1.7), uDetail * .55); }
        vec3 mc = texture2D(uMacro, vWall.xy * uMacroS + vec2(0., vWall.z * uMacroS)).rgb; vec3 m2 = texture2D(uMacro, vWall.yx * uMacroS * 3.1 + .31).rgb;
        float old = 1. - uFresh${morph ? ' * vCut' : ''}; float side = vSide; alb *= 1. + .22 * (1. - old);
        float r1 = fract(vRnd * 7.77), r2 = fract(vRnd * 23.1), r3 = fract(vRnd * 51.7);
        alb *= mix(1., .74 + .50 * r1, uVar); alb *= mix(vec3(1.), mix(vec3(1.08, 1.0, .90), vec3(.95, 1.0, 1.02), r2), .75 * uVar);     // every block is its own piece of rock
        alb *= .74 + .52 * mc.r; alb = mix(alb, alb * vec3(1.12, .97, .82), .5 * old * smoothstep(.55, .9, m2.r) * (1. - side));         // broad tone, iron stain
        alb *= .80 + .36 * hgt;                                                                                                  // dust-dark pits, rubbed ridges
        alb *= 1. - .42 * uStain * old * mc.b * (1. - side) * smoothstep(0., .06, vEdge);                                        // rain streaks
        licK = uLichen * old * (1. - side) * smoothstep(.25, .6, mc.g) * smoothstep(.01, .05, vEdge); alb = mix(alb, mix(vec3(.42, .40, .34), vec3(.30, .27, .21), step(.6, r3)) * (.8 + .4 * hgt), licK * .62);
        float e = smoothstep(0., uEdgeW, vEdge); float j = mix(e, 1., side); alb *= mix(1., mix(.52, 1., j), uJoint * old); alb *= 1. - uGroove * (1. - side) * (1. - smoothstep(.10, .42, vEdge / uEdgeW));          // earth in the joints; no sun at the bottom of a deep one
        alb = mix(alb, vec3(.44, .37, .29) * (.85 + .3 * hgt), uDustK * (.55 + .45 * hgt));
        alb = mix(vec3(dot(alb, vec3(.3, .55, .15))) * vec3(1.04, 1., .95), alb, .52); ${ext ? ext.color : ''} diffuseColor.rgb *= alb * uTint; aoK = mix(1., mix(.30, 1., smoothstep(-.1, 1., vEdge / uEdgeW)), (1. - side) * uJoint) * (.80 + .20 * hgt);`,
      '#include <normal_fragment_maps>': `
        { mat3 tb = getTangentFrame(-vViewPosition, normal, vNormalMapUv); vec3 mapN = vec3(nh.xy * 2. - 1., 0.); mapN.z = sqrt(max(0., 1. - dot(mapN.xy, mapN.xy))); mapN.xy *= normalScale * ${ext?.bump || '1.'};
          if (uDetail > .001) { vec2 d = texture2D(normalMap, vNormalMapUv * 5.3 + .37).xy * 2. - 1.; mapN.xy += d * uDetail * 1.1; }
          normal = normalize(tb * mapN); }`,
      '#include <roughnessmap_fragment>': 'float roughnessFactor = clamp(roughness + .10 * (hgt - .5) + .1 * licK, .3, 1.);',
      '#include <lights_physical_fragment>': '#include <lights_physical_fragment>\n material.specularF90 = .25; material.specularColorBlended *= .7;',
      '#include <aomap_fragment>': 'reflectedLight.indirectDiffuse *= aoK; reflectedLight.indirectSpecular *= aoK;',
    } });
  const dep = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  if (ext) dep.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${ext.normal ? '' : VHEAD}${ext.head.replace(/varying[^;]*;/g, '')}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n ${ext.normal ? '' : 'tx = texelFetch(uX, ivec2(int(aId + .5), 0), 0); qx = texelFetch(uX, ivec2(int(aId + .5), 1), 0);'} ${ext.pos.replace(/v[A-Z]\w* = [^;]*;/g, '')}`); };
  else if (morph) dep.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${MORPH}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n ${vm} transformed = mix(position, pB, mk);`); };
  else
  dep.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VHEAD}`).replace('#include <begin_vertex>', '#include <begin_vertex>\n tx = texelFetch(uX, ivec2(int(aId + .5), 0), 0); qx = texelFetch(uX, ivec2(int(aId + .5), 1), 0); transformed = qrot(qx, transformed) + tx.xyz;'); };
  dep.customProgramCacheKey = () => (ext ? 'stoneDepthX' + ext.key : morph ? 'stoneDepthM' : 'stoneDepth');
  mat.userData = { U, dep };
  return mat;
}

const cache = {};
async function fetchWall(name) {
  if (cache[name]) return cache[name];
  const [info, buf] = await Promise.all([(await fetch(`/renders/cache/walls/${name}.json`)).json(), (await fetch(`/renders/cache/walls/${name}.bin`)).arrayBuffer()]);
  const g = new THREE.BufferGeometry(), ib = new THREE.InterleavedBuffer(new Float32Array(buf, 0, info.verts * 12), 12), A = (n, o) => new THREE.InterleavedBufferAttribute(ib, n, o);
  g.setAttribute('position', A(3, 0)); g.setAttribute('normal', A(3, 3)); g.setAttribute('uv', A(2, 6)); g.setAttribute('aEdge', A(1, 8)); g.setAttribute('aId', A(1, 9)); g.setAttribute('aRnd', A(1, 10)); g.setAttribute('aSide', A(1, 11));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(buf, info.verts * 48, info.tris * 3), 1));
  return (cache[name] = { info, g });
}

export async function loadWall(name, opts = {}) {
  const { info, g } = await fetchWall(name), N = info.stones.length;
  const data = new Float32Array(N * 8), xt = new THREE.DataTexture(data, N, 2, THREE.RGBAFormat, THREE.FloatType); xt.needsUpdate = true;
  const mat = opts.mat || await stoneMaterial(opts), own = mat.userData.U; own.uX.value = xt;
  // every stone is its own small mesh over the shared vertices, so the ones outside the picture (or the shadow map) cost nothing
  let first = 0; const geo = info.stones.map((q) => { const p = new THREE.BufferGeometry(); for (const k in g.attributes) p.setAttribute(k, g.attributes[k]); p.setIndex(new THREE.BufferAttribute(g.index.array.subarray(first * 3, (first + q.n) * 3), 1)); first += q.n; p.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1); return p; });
  const build = () => { const G = new THREE.Group(); geo.forEach((p) => { const m = new THREE.Mesh(p, mat); m.customDepthMaterial = mat.userData.dep; m.castShadow = m.receiveShadow = true; G.add(m); }); return G; }, mesh = build();
  const v = new THREE.Vector3(), q0 = new THREE.Quaternion();
  const rad = info.stones.map((q) => Math.sqrt(((q.box[2] - q.box[0]) / 2) ** 2 + ((q.box[3] - q.box[1]) / 2) ** 2 + (info.depth / 2) ** 2) + 0.15);
  const wall = { mesh, mat, /** the same wall a second time, at another place (moves with the first) */ clone: build, U: own, N, stones: info.stones, corners: info.corners, depth: opts.pivot ?? -0.4,
    /** move stone i by (x, y, z), turned by quaternion q about its own middle */
    set(i, x, y, z, q = q0) { const c = info.stones[i].c, bx = info.stones[i].box; geo[i].boundingSphere.center.set((bx[0] + bx[2]) / 2 + x, (bx[1] + bx[3]) / 2 + y, z - info.depth / 2); geo[i].boundingSphere.radius = rad[i] + (q === q0 ? 0 : 0.35 * info.depth + 0.2); v.set(c[0], c[1], wall.depth).applyQuaternion(q); data[i * 4] = c[0] + x - v.x; data[i * 4 + 1] = c[1] + y - v.y; data[i * 4 + 2] = wall.depth + z - v.z; data[i * 4 + 3] = 0; const o = (N + i) * 4; data[o] = q.x; data[o + 1] = q.y; data[o + 2] = q.z; data[o + 3] = q.w; },
    reset() { for (let i = 0; i < N; i++) wall.set(i, 0, 0, 0); xt.needsUpdate = true; }, commit() { xt.needsUpdate = true; } };
  wall.reset(); return wall;
}

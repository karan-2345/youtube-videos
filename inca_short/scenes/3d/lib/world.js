// scenes/3d/lib/world.js -- the open air round every set: a hazy Andean sky with drifting cloud, ranges of hills, trodden earth, the
// sun with its shadow map, and one mood (sun, sky, haze) that each shot sets for itself.
import * as THREE from 'three';
import { NOISE, patch, vnoise, mulberry } from './common.js';
import { loadTex } from './stone.js';

export const WU = { uSun: { value: new THREE.Vector3(-0.6, 0.5, 0.6).normalize() }, uSunC: { value: new THREE.Color('#FFE0BC') }, uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uLow: { value: new THREE.Color() }, uT: { value: 0 }, uCloud: { value: 1 }, uTexM: { value: null }, uHaze: { value: 1 } };
const col = (c) => new THREE.Color(c);

export const MOOD = {
  // sun direction, its colour and strength; sky top, middle, horizon; light from the sky and from the ground; haze
  late:   { sun: [-0.78, 0.58, 0.52], c: '#FFE6CA', i: 5.0, top: '#5C6E7C', mid: '#98A2A8', low: '#DDD2C2', amb: '#D8CFC2', gnd: '#6B5139', a: 1.35, haze: 1, cloud: 1 },
  gold:   { sun: [-0.86, 0.36, 0.44], c: '#FFCF9A', i: 5.0, top: '#5F6E79', mid: '#A0A3A3', low: '#E2D0B8', amb: '#CDBFAE', gnd: '#6E4F34', a: 1.15, haze: 1.2, cloud: 1 },
  noon:   { sun: [-0.45, 0.80, 0.42], c: '#FFEBD2', i: 4.6, top: '#64798A', mid: '#A3AFB5', low: '#DDD6CA', amb: '#DAD8D3', gnd: '#7A644C', a: 1.45, haze: 0.8, cloud: 1 },
  murk:   { sun: [-0.62, 0.55, 0.60], c: '#F0CFA6', i: 3.2, top: '#7C7770', mid: '#A79A8A', low: '#C8B59C', amb: '#B9AC9C', gnd: '#5E4733', a: 1.3, haze: 2.0, cloud: 1.6 },
  macro:  { sun: [-0.72, 0.52, 0.52], c: '#FFD9AE', i: 4.8, top: '#6E645A', mid: '#8E7D6B', low: '#A78E74', amb: '#B9A996', gnd: '#5F452F', a: 1.0, haze: 1, cloud: 0.4 },
};

/** ichu, the stiff gold bunch grass of the high Andes: tufts of thin blades that lean with the wind; place(i) -> [x, y, z, size] or null */
export function buildGrass(n, place, seed = 8) {
  const r = mulberry(seed), P = [], T = [], ix = [], blades = 16; for (let b = 0; b < blades; b++) { const a = r() * 6.283, sp = 0.35 + 0.75 * r(), h = 0.6 + 0.5 * r(), o = 0.10 * r(), ca = Math.cos(a), sa = Math.sin(a), w = 0.013, k = P.length / 3; for (let j = 0; j <= 3; j++) { const u = j / 3, rr = o + sp * 0.55 * u * u, y = h * (u - 0.22 * u * u * sp), ww = w * (1 - u * 0.92); P.push(ca * rr - sa * ww, y, sa * rr + ca * ww, ca * rr + sa * ww, y, sa * rr - ca * ww); T.push(u, b / blades, u, b / blades); if (j) { const q = k + j * 2; ix.push(q - 2, q - 1, q, q - 1, q + 1, q); } } }
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(ix); const A = [], B = []; for (let i = 0; i < n; i++) { const p = place(i, r); if (!p) continue; A.push(p[0], p[1], p[2], p[3]); B.push(r() * 6.283, r()); } g.instanceCount = A.length / 4; g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(B), 2));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: WU, side: THREE.DoubleSide, vertexShader: `attribute vec4 iA; attribute vec2 iB; uniform float uT; varying vec2 vU; varying float vR, vD; void main(){ vU = uv; vR = iB.y; float c = cos(iB.x), s = sin(iB.x); vec3 p = position; p.xz = mat2(c, s, -s, c) * p.xz; p *= iA.w; float w = sin(uT * 1.7 + iA.x * .6 + iA.z * .35) * .5 + sin(uT * 3.1 + iA.x * 1.9 + iB.y * 6.) * .22 + .5; p.x += w * .16 * iA.w * uv.x * uv.x; p += iA.xyz; vec4 q = modelViewMatrix * vec4(p, 1.); vD = -q.z; gl_Position = projectionMatrix * q; }`,
    fragmentShader: `uniform vec3 uSun, uSunC, uMid, uLow; uniform float uHaze; varying vec2 vU; varying float vR, vD; void main(){ vec3 c = mix(vec3(.13, .10, .045), mix(vec3(.47, .37, .24), vec3(.37, .31, .21), fract(vU.y * 7.3 + vR * 3.)), smoothstep(.0, .85, vU.x)) * (.72 + .5 * vR); vec3 o = c * (uSunC * (.35 + .9 * vU.x) + uMid * .4); float f = 1. - exp(-vD * .00042 * uHaze); gl_FragColor = vec4(mix(o, uLow, f), 1.); }` }));
  m.frustumCulled = false; return m;
}

export async function buildWorld(scene) {
  WU.uTexM.value = await loadTex('macro');
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ uniforms: WU, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uSun, uSunC, uTop, uMid, uLow; uniform float uT, uCloud; uniform sampler2D uTexM; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.); vec3 c = mix(uLow, uMid, smoothstep(0., .22, h)); c = mix(c, uTop, smoothstep(.16, .8, h));
        float s = max(dot(d, uSun), 0.); c += uSunC * (.20 * pow(s, 8.) + .7 * pow(s, 90.));
        vec2 q = d.xz / (h + .16) * .035 + vec2(uT * .0011, 0.); float n = texture2D(uTexM, q).r * .62 + texture2D(uTexM, q * 3.1 + .2).r * .28 + texture2D(uTexM, q * 9.3).r * .10;
        float n2 = texture2D(uTexM, q + uSun.xz * .008).r; float k = smoothstep(.44, .66, n) * smoothstep(.02, .16, d.y) * uCloud; vec3 lit = mix(uMid * .92, vec3(1.02, .98, .92), clamp(.55 + 1.6 * (n - n2), 0., 1.)); c = mix(c, lit, min(k, 1.) * .85);
        gl_FragColor = vec4(c, 1.); }` }));
  sky.frustumCulled = false; sky.renderOrder = 50;           // last of the solid things, so its cloud shader only runs where sky shows
  scene.add(sky);

  // the hills: one ring of ground that climbs away from the set, ridge behind ridge, hazier with distance
  const na = 420, nr = 90, P = [], ix = []; const ridge = (x, y) => { let s = 0, a = 0.5, f = 1; for (let o = 0; o < 6; o++) { const v = 1 - Math.abs(2 * vnoise(x * f + 40 + o * 7, y * f + 90) - 1); s += a * v * v; a *= 0.48; f *= 2.1; } return s; };
  for (let j = 0; j <= nr; j++) for (let i = 0; i <= na; i++) { const r = 70 * Math.pow(60, j / nr), a = i / na * 2 * Math.PI, x = r * Math.cos(a), z = r * Math.sin(a); const w = (q) => Math.max(0, Math.min(1, q)); P.push(x, -1.5 + 90 * w((r - 120) / 500) * ridge(x * 0.0031, z * 0.0031) * 0.75 + 420 * w((r - 900) / 2200) ** 1.1 * ridge(x * 0.0009 + 5, z * 0.0009), z); }
  for (let j = 0; j < nr; j++) for (let i = 0; i < na; i++) { const a = j * (na + 1) + i, b = a + 1, c = a + na + 1; ix.push(a, b, c, b, c + 1, c); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); hg.setIndex(ix); hg.computeVertexNormals();
  const hills = new THREE.Mesh(hg, new THREE.ShaderMaterial({ uniforms: WU, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vP, vN; void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
    fragmentShader: `uniform vec3 uSun, uSunC, uMid, uLow; uniform float uHaze; uniform sampler2D uTexM; varying vec3 vP, vN;
      void main(){ vec3 n = normalize(vN); if (n.y < 0.) n = -n; float d = length(vP - cameraPosition); vec3 t = texture2D(uTexM, vP.xz * .0021).rgb, t2 = texture2D(uTexM, vP.xz * .013).rgb, t3 = texture2D(uTexM, vP.zx * .06).rgb;
        float sl = 1. - n.y; vec3 grass = mix(vec3(.23, .175, .095), vec3(.17, .155, .085), t.r), rock = vec3(.20, .15, .115); vec3 c = mix(grass, rock, smoothstep(.16, .5, sl + .3 * (t2.r - .5)));
        c = mix(c, vec3(.10, .095, .06), smoothstep(.62, .8, t2.r) * smoothstep(.45, .1, sl) * .7);                       // clumps of trees
        float terr = fract(vP.y * .16); c *= 1. - .28 * smoothstep(.75, .95, terr) * smoothstep(.12, .3, sl) * step(vP.y, 90.); c *= .72 + .56 * t3.r;
        float l = max(dot(n, uSun), 0.); vec3 o = c * (uSunC * l * .75 + uMid * .5); float f = 1. - exp(-d * .00042 * uHaze - .02); gl_FragColor = vec4(mix(o, mix(uLow, uMid, .35) * .92, clamp(f, 0., .97)), 1.); }` }));
  hills.frustumCulled = false; scene.add(hills);

  const [ec, en] = await Promise.all([loadTex('earth_c', true), loadTex('earth_n')]);
  const earthMat = (opts = {}) => { const U = { uMacro: { value: WU.uTexM.value }, uGrass: { value: opts.grass ?? 0 }, uTintE: { value: col(opts.tint ?? '#ffffff') }, uShake: { value: 0 } };
    const m = new THREE.MeshStandardMaterial({ map: ec, normalMap: en, roughness: 0.95 }); m.normalScale.set(1.1, 1.1); m.userData.U = U;
    return patch(m, { uniforms: U, vHead: 'varying vec3 vWp;', vert: { '#include <uv_vertex>': '#include <uv_vertex>\n vWp = (modelMatrix * vec4(position, 1.)).xyz; vMapUv = vWp.xz * .5; vNormalMapUv = vMapUv;' },
      fHead: 'uniform sampler2D uMacro; uniform float uGrass; uniform vec3 uTintE; varying vec3 vWp;',
      frag: { '#include <map_fragment>': `vec3 a = texture2D(map, vMapUv).rgb, b = texture2D(map, vMapUv.yx * .37 + .21).rgb; vec3 mm = texture2D(uMacro, vWp.xz * .045).rgb; float far = smoothstep(6., 40., -vViewPosition.z * -1.); vec3 e = mix(a, b, .35 + .3 * far) * (.66 + .68 * mm.r);
          vec3 g = mix(vec3(.36, .275, .15), vec3(.25, .215, .115), texture2D(uMacro, vWp.xz * .21).r) * (.55 + .9 * texture2D(uMacro, vWp.zx * 1.1).r); e = mix(e, g, uGrass * smoothstep(.10, .42, mm.r + .25)); e = mix(vec3(dot(e, vec3(.3, .55, .15))) * vec3(1.08, 1., .88), e, .6); diffuseColor.rgb *= e * uTintE;`,
        '#include <normal_fragment_maps>': `{ mat3 tb = getTangentFrame(-vViewPosition, normal, vNormalMapUv); vec3 mn = vec3(texture2D(normalMap, vNormalMapUv).xy * 2. - 1., 0.); mn.xy = (mn.xy + .7 * (texture2D(normalMap, vNormalMapUv * .31 + .4).xy * 2. - 1.)) * normalScale; mn.z = sqrt(max(.05, 1. - dot(mn.xy, mn.xy))); normal = normalize(tb * normalize(mn)); }`,
        '#include <lights_physical_fragment>': '#include <lights_physical_fragment>\n material.specularF90 = .15; material.specularColorBlended *= .5;' } }); };
  const ground = (w, d, opts) => { const g = new THREE.PlaneGeometry(w, d, 60, 60); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), r = Math.sqrt(x * x + z * z); p.setY(i, (opts?.rough ?? 0.05) * (vnoise(x * 0.5 + 9, z * 0.5) - 0.5) * 2 - Math.max(0, r - w * 0.42) * 0.06); } g.computeVertexNormals(); const m = new THREE.Mesh(g, earthMat(opts)); m.receiveShadow = true; return m; };

  const sun = new THREE.DirectionalLight('#fff', 4), hemi = new THREE.HemisphereLight('#fff', '#543', 1), fill = new THREE.DirectionalLight('#C9A987', 0.35);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 2; scene.add(sun, sun.target, hemi, fill, fill.target);
  const M = { sun: new THREE.Vector3() };
  /** the shot's light: mood name, the middle and half-width of what must cast shadows, and overrides */
  function light(mood, cx, cy, cz, half, o = {}) {
    const m = { ...MOOD[mood], ...o }, d = M.sun.set(...m.sun).normalize(); WU.uSun.value.copy(d); WU.uSunC.value.copy(col(m.c)); WU.uTop.value.copy(col(m.top)); WU.uMid.value.copy(col(m.mid)); WU.uLow.value.copy(col(m.low)); WU.uHaze.value = m.haze; WU.uCloud.value = m.cloud;
    sun.color.set(m.c); sun.intensity = m.i; sun.target.position.set(cx, cy, cz); const L = half * 4 + 6; sun.position.set(cx, cy, cz).addScaledVector(d, L); const c = sun.shadow.camera; c.left = c.bottom = -half; c.right = c.top = half; c.near = 0.2; c.far = L * 2; c.updateProjectionMatrix();
    sun.shadow.bias = -0.00025; sun.shadow.normalBias = half * 0.0016; hemi.color.set(m.amb); hemi.groundColor.set(m.gnd); hemi.intensity = m.a; fill.position.set(cx - d.x * 5, cy + 1.5, cz + 6); fill.target.position.set(cx, cy, cz); fill.intensity = m.fill ?? 0.35; }
  return { sky, hills, ground, earthMat, sun, hemi, fill, light };
}

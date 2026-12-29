// scenes/3d/lib/studio.js -- the workshop the vortex tube stands in, and what its brass, glass and enamel mirror.
//   buildEnvs    light rooms for the reflections: 'shop' (evening workshop), 'brass' (dark, with warm strips, for polished metal alone)
//   buildShop    the room far behind, painted and out of focus, on a half cylinder round the bench: forest-green panels, a blue-grey evening
//                window, copper lamps, glassware. It can shimmer: hot air bends the light on its way to the camera
//   buildBench   a terrazzo bench top: warm ivory with chips of vermilion, forest green, sky blue and ochre-free stone
import * as THREE from 'three';
import { mulberry, mesh, NOISE } from './common.js';

/** softer shadows the further the thing that casts them is from the ground (from inksticker_short). Call it before any material compiles. */
export function softShadows() {
  const c = THREE.ShaderChunk.shadowmap_pars_fragment, a = c.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'), b = c.indexOf(') * 0.2;', a); if (a < 0 || b < 0) throw new Error('shadow chunk changed');
  THREE.ShaderChunk.shadowmap_pars_fragment = c.slice(0, a) + `
				vec2 texelSize = vec2( 1.0 ) / shadowMapSize; float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2, wide = shadowRadius * texelSize.x, hit = 0., high = 0.;
				for ( int i = 0; i < 7; i ++ ) { vec2 o = shadowCoord.xy + vogelDiskSample( i, 7, phi ) * wide; float h = 1. - texture( shadowMap, vec3( o, shadowCoord.z ) ); hit += h; if ( h > 0. ) high += .10 * h + .30 * ( 1. - texture( shadowMap, vec3( o, shadowCoord.z - .012 ) ) ) + .60 * ( 1. - texture( shadowMap, vec3( o, shadowCoord.z - .045 ) ) ); }
				if ( hit > .001 ) { float r = max( 1.6 * texelSize.x, wide * clamp( high / hit, .05, 1. ) ); shadow = 0.; for ( int i = 0; i < 12; i ++ ) shadow += texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( i, 12, phi + 1.3 ) * r, shadowCoord.z ) ); shadow /= 12.; }
` + c.slice(b + ') * 0.2;'.length);
}

const basic = (c, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) });
export function buildEnvs(renderer) {
  const box = (s) => (w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); s.add(q); return q; };
  const room = (lo, mid, hi) => new THREE.Mesh(new THREE.BoxGeometry(30, 22, 30), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec3 vP; void main(){ float h = vP.y / 11.; vec3 c = mix(vec3(${lo}), vec3(${mid}), smoothstep(-1., -.1, h)); gl_FragColor = vec4(mix(c, vec3(${hi}), smoothstep(-.1, .95, h)), 1.); }` }));
  // ---- the shop: ivory bench light from below, green walls, a tall soft window on the left, a copper lamp on the right, sky blue behind the camera
  const a = new THREE.Scene(), A = box(a); a.add(room('.34, .30, .24', '.050, .085, .072', '.10, .115, .10'));
  A(.1, 14, 5, -14.6, 1.5, 4, basic('#ffeacb', 9)); for (let k = 0; k < 4; k++) A(.2, .22, 5.2, -14.45, -3 + k * 3.2, 4, basic('#241d16')); A(.2, 14, .2, -14.45, 1.5, 4, basic('#241d16')); A(.1, 9, 2.4, 14.6, 1, -5, basic('#ff9a5a', 6)); A(.1, 6, 6, 14.6, 2, 6, basic('#8fb8d4', 1.2)); A(8, .1, 3, 0, 10.6, 5, basic('#fff0da', 4)); A(9, 6, .1, 0, 3, 14.6, basic('#a9c6d8', .8)); A(7, 1.2, .1, -3, 6, -14.6, basic('#ffd2a0', 4));
  // ---- brass: near-black with long warm strips, so that every turned part shows clean bands of light
  const w = new THREE.Scene(), S = box(w); w.add(room('.060, .050, .040', '.022, .034, .032', '.050, .048, .042')); S(.1, 16, 2.2, -14.6, 0, 3, basic('#fff0d8', 14)); S(.1, 16, .7, -14.6, 0, 8, basic('#fff0d8', 8)); S(.1, 16, 1.5, 14.6, 0, -2, basic('#ffb880', 10)); S(1.4, 16, .1, 7, 0, 14.6, basic('#ffe8cc', 6)); S(3.0, 16, .1, -4, 0, 14.6, basic('#a7c8dc', 2.2)); S(26, .1, 1.6, 0, 10.8, 2, basic('#ffeed6', 9)); S(26, .1, .8, 0, 10.8, -6, basic('#ffeed6', 6)); S(26, 1.4, .1, 0, 3, -14.6, basic('#ffcf9c', 5));
  const g = new THREE.PMREMGenerator(renderer), q = (s, k) => g.fromScene(s, k, .1, 100).texture, r = { shop: q(a, .02), brass: q(w, .010) }; g.dispose(); return r;
}

/** noise as a small tiling texture */
export function grainTex(seed = 4, n = 256, oct = [6, 14, 40, 96]) {
  const R = mulberry(seed), a = new Uint8Array(n * n * 4), L = oct.map((m) => { const g = Float32Array.from({ length: m * m }, R); return (x, y) => { const fx = x * m, fy = y * m, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p, r) => g[(r % m) * m + p % m]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, x = i / n, y = j / n; for (let c = 0; c < 4; c++) a[k + c] = 255 * L[c](x, y); }
  const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

let castId = 0;
/** a standard material with a noise bump and a noise in its roughness, sampled by the object's own position; `ext` may change diffuseColor, roughnessFactor, metalnessFactor */
export function cast(o, { tex, k = 1.6, bump = .25, rough = .2, dirt = 0, ext = '', head = '', nrm = '', uniforms = {}, physical = false } = {}) {
  const m = physical ? new THREE.MeshPhysicalMaterial(o) : new THREE.MeshStandardMaterial(o); m.onBeforeCompile = (sh) => {
    sh.uniforms.tG = { value: tex }; Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOP; varying vec3 vON; uniform sampler2D tG; vec4 gT;
      vec4 tri(vec3 p){ vec3 w = pow(abs(normalize(vON)), vec3(4.)); w /= w.x + w.y + w.z; return texture2D(tG, p.yz) * w.x + texture2D(tG, p.xz) * w.y + texture2D(tG, p.xy) * w.z; }\n${NOISE}\n${head}`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n gT = tri(vOP * ${k.toFixed(4)}); roughnessFactor = clamp(roughnessFactor + (gT.g * .6 + gT.b * .4 - .5) * ${rough.toFixed(3)} * 2., .04, 1.); diffuseColor.rgb *= 1. + (gT.r - .5) * ${(dirt * 2).toFixed(3)}; ${ext}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { float h = gT.b * .6 + gT.a * .4; ${nrm} vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g * ${(bump * .06).toFixed(4)}); }`)
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  if (!(dot(gl_FragColor.rgb, vec3(1.)) < 3e3)) gl_FragColor.rgb = vec3(1.1, 1.05, .95);');
  }; const key = 'cast' + (++castId); m.customProgramCacheKey = () => key; return m;
}

// ================================================================== the workshop far behind
const glowAt = (x, cx, cy, r, c0, k = 1) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c0); g.addColorStop(1, c0.slice(0, 7) + '00'); x.globalAlpha = k; x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); x.globalAlpha = 1; };
export function buildShop() {
  const W = 3072, H = 1536, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), R = mulberry(17);
  const wash = x.createLinearGradient(0, 0, 0, H); wash.addColorStop(0, '#0f2b26'); wash.addColorStop(.45, '#1b463d'); wash.addColorStop(.75, '#17392f'); wash.addColorStop(1, '#0c1f1b'); x.fillStyle = wash; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 34; i++) { const X = i * 92; x.fillStyle = 'rgba(8,24,21,.55)'; x.fillRect(X, 0, 7, H); x.fillStyle = 'rgba(120,170,150,.10)'; x.fillRect(X + 9, 0, 5, H); }
  const win = (X, Y, w, h) => { glowAt(x, X + w / 2, Y + h / 2, w * 1.5, '#7da6c4', .55); const g = x.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, '#6f9cc0'); g.addColorStop(.6, '#bcd3de'); g.addColorStop(1, '#f2cfa4'); x.fillStyle = g; x.beginPath(); x.moveTo(X, Y + h); x.lineTo(X, Y + w / 2); x.arc(X + w / 2, Y + w / 2, w / 2, Math.PI, 0); x.lineTo(X + w, Y + h); x.fill(); x.fillStyle = '#123129'; for (let k = 1; k < 3; k++) x.fillRect(X + w * k / 3 - 6, Y, 12, h); for (let k = 1; k < 5; k++) x.fillRect(X, Y + h * k / 5 - 5, w, 10); x.lineWidth = 26; x.strokeStyle = '#c9b48d'; x.beginPath(); x.moveTo(X, Y + h); x.lineTo(X, Y + w / 2); x.arc(X + w / 2, Y + w / 2, w / 2, Math.PI, 0); x.lineTo(X + w, Y + h); x.stroke(); };
  win(1905, 190, 330, 660); win(420, 170, 330, 680);
  const P = ['#d65332', '#efe0c6', '#7399b5', '#c78150', '#e7a67a', '#f5ebdd', '#2f7d5c', '#8a3a26'];
  for (const [X0, X1, ys] of [[820, 1330, [330, 600, 860]], [2330, 3000, [380, 660, 900]], [20, 380, [420, 700, 930]]]) for (const y of ys) { x.fillStyle = '#7d4a2b'; x.fillRect(X0, y, X1 - X0, 24); x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(X0, y + 24, X1 - X0, 16); for (let X = X0 + 16; X < X1 - 60;) { const w = 34 + 46 * R(), h = 70 + 120 * R(), k = R(); x.fillStyle = P[Math.floor(R() * P.length)]; x.globalAlpha = k > .6 ? .75 : 1; x.beginPath(); if (k > .6) { x.roundRect(X, y - h * .7, w, h * .7, 14); x.roundRect(X + w * .32, y - h, w * .36, h * .4, 6); } else x.roundRect(X, y - h, w, h, 8); x.fill(); x.globalAlpha = 1; x.fillStyle = 'rgba(255,240,215,.35)'; x.fillRect(X + 6, y - h * .65, 6, h * .5); X += w + 10 + 26 * R(); } }
  x.strokeStyle = '#b87444'; x.lineWidth = 22; x.beginPath(); x.moveTo(1380, 0); x.lineTo(1380, 210); x.quadraticCurveTo(1380, 260, 1430, 260); x.lineTo(1840, 260); x.stroke(); x.strokeStyle = 'rgba(255,226,190,.5)'; x.lineWidth = 5; x.beginPath(); x.moveTo(1376, 0); x.lineTo(1376, 206); x.quadraticCurveTo(1376, 254, 1430, 254); x.lineTo(1840, 254); x.stroke();
  for (const [X, Y] of [[1010, 170], [1500, 330], [1785, 150], [2560, 200], [250, 190]]) { x.fillStyle = '#141a17'; x.fillRect(X - 3, 0, 6, Y - 60); glowAt(x, X, Y + 40, 330, '#ffb870', .62); x.fillStyle = '#c06a38'; x.beginPath(); x.moveTo(X - 88, Y); x.quadraticCurveTo(X - 66, Y - 84, X, Y - 92); x.quadraticCurveTo(X + 66, Y - 84, X + 88, Y); x.fill(); x.fillStyle = '#fff4de'; x.beginPath(); x.ellipse(X, Y + 8, 66, 20, 0, 0, 7); x.fill(); }
  // the bench along the wall
  x.fillStyle = '#5e3521'; x.fillRect(0, 1130, W, 60); x.fillStyle = '#163a31'; x.fillRect(0, 1190, W, H - 1190); for (let i = 0; i < 16; i++) { const X = i * 200 + 30; x.fillStyle = '#1f4d41'; x.fillRect(X, 1215, 150, 250); x.fillStyle = '#c78150'; x.beginPath(); x.arc(X + 75, 1250, 11, 0, 7); x.fill(); }
  for (let i = 0; i < 26; i++) { const X = R() * W, h = 40 + 110 * R(), w = 40 + 90 * R(); x.fillStyle = P[Math.floor(R() * P.length)]; x.beginPath(); x.roundRect(X, 1130 - h, w, h, 12); x.fill(); }
  const d = document.createElement('canvas'); d.width = W; d.height = H; const y = d.getContext('2d'); y.filter = 'blur(15px)'; y.drawImage(c, 0, 0); const t = new THREE.CanvasTexture(d); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  const U = { tB: { value: t }, uDim: { value: 1 }, uHaze: { value: new THREE.Vector4(0, 0, 1, 0) }, uT: { value: 0 }, uRes: { value: new THREE.Vector2(1080, 1920) }, uCalm: { value: new THREE.Vector3(.5, .22, 0) } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: U, depthWrite: false, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    // uHaze = the hot outlet on the screen (x, y in 0..1), its width, its strength: rising air bends the light in slow, streaky waves
    fragmentShader: `varying vec2 vU; uniform sampler2D tB; uniform float uDim, uT; uniform vec4 uHaze; uniform vec2 uRes; uniform vec3 uCalm; ${NOISE}
      void main(){ vec2 s = gl_FragCoord.xy / uRes, q = vec2((s.x - uHaze.x) * .5625, s.y - uHaze.y); float up = max(q.y, 0.), wd = uHaze.z * (1. + up * 2.2), g = exp(-pow(q.x / wd, 2.)) * smoothstep(-.01, .05, q.y) * exp(-up * 2.4) * uHaze.w;
        vec2 p = vec2(q.x / uHaze.z * 2.6, q.y / uHaze.z * .9 - uT * 1.5); float a = vnoise(p) - .5 + .5 * (vnoise(p * 2.3 + 7.) - .5), b = vnoise(p + 31.) - .5; vec2 uv = vec2(1. - vU.x, vU.y) + vec2(a, b * .7) * g * vec2(.020, .040);
        vec3 c = texture2D(tB, uv).rgb; float l = max(c.r, max(c.g, c.b)); c *= 1. + 1.6 * smoothstep(.80, 1., l); c *= 1. + g * a * .9; c *= mix(1., mix(.42, 1., smoothstep(uCalm.y * .6, uCalm.y * 2.6, abs(s.x - uCalm.x))), uCalm.z);     // a calmer, darker wall right behind the tube
        gl_FragColor = vec4(c * uDim, 1.); }` });
  const q = new THREE.Mesh(new THREE.CylinderGeometry(46, 46, 64, 96, 1, true), m); q.position.y = 4; q.rotation.y = Math.PI * .95; q.renderOrder = -20; q.frustumCulled = false; return { mesh: q, U };
}

// ================================================================== the bench
// terrazzo: chips of stone (cells of three sizes, each with its own colour) in warm ivory cement, ground flat and polished
const TERR = `vec4 chip(vec2 p, float sz, float keep, float sd){ vec2 g = p / sz, i = floor(g); float d1 = 9., d2 = 9.; vec2 id = i; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 c = i + vec2(float(a), float(b)); vec2 o = vec2(h21(c + sd), h21(c + sd + 19.7)); float d = length(c + .15 + .7 * o - g); if (d < d1) { d2 = d1; d1 = d; id = c; } else if (d < d2) d2 = d; }
      float fw = length(fwidth(g)), e = d2 - d1, k = h21(id + sd + 5.1); float in_ = smoothstep(.10, .10 + max(.05, fw), e - .06 * vnoise(g * 5.)) * step(k, keep) * smoothstep(1.4, .5, fw); float q = h21(id + sd + 2.3);
      vec3 c = q < .22 ? vec3(.55, .115, .045) : q < .42 ? vec3(.045, .16, .115) : q < .58 ? vec3(.18, .33, .47) : q < .74 ? vec3(.70, .62, .50) : q < .88 ? vec3(.30, .125, .055) : vec3(.12, .115, .11); return vec4(c * (.8 + .4 * vnoise(g * 9.)), in_); }`;
export function buildBench(G, y = -7) {
  const U = { uBD: { value: 1 } };
  const m = cast({ color: '#e9dcc4', roughness: .30, metalness: 0 }, { tex: G, k: .05, bump: .03, rough: .10, dirt: .06, head: 'uniform float uBD;' + TERR, ext: `{ vec2 p = abs(vON.y) > .5 ? vOP.xz : vOP.xy; vec4 a = chip(p, 1.05, .62, 1.), b = chip(p + 7.3, .46, .5, 40.), c = chip(p + 3.1, .19, .45, 80.); vec3 k = mix(diffuseColor.rgb, c.rgb, c.a); k = mix(k, b.rgb, b.a); diffuseColor.rgb = mix(k, a.rgb, a.a) * uBD; }`, uniforms: U });
  const q = mesh(new THREE.BoxGeometry(70, 2.2, 34, 24, 1, 12), m, false, true); q.position.set(0, y - 1.1, 0); q.userData.dim = U.uBD; return q;
}

/** what the light throws on everything: a tall window with bars */
export function gobo(n = 512) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), R = mulberry(2); x.fillStyle = '#9b9184'; x.fillRect(0, 0, n, n); x.filter = 'blur(7px)'; x.fillStyle = '#fff'; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) x.fillRect(6 + i * 172, 4 + j * 128, 156, 114); x.fillStyle = 'rgba(80,74,66,.5)'; for (let i = 0; i < 16; i++) { x.save(); x.translate(n * R(), n * R()); x.rotate(6.28 * R()); x.beginPath(); x.ellipse(0, 0, 34, 9, 0, 0, 7); x.fill(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

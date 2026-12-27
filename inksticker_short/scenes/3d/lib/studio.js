// scenes/3d/lib/studio.js -- the places of the film and what everything in them reflects.
//   the desk: forest-green linoleum in low sun, a sunlit room far behind it (always out of focus)
//   the bench: the same desk with the lamps down, in front of a petrol-dark studio with copper light
//   the cafe: an oak counter, shelves, plants and copper lamps far behind
// buildEnvs -> { day, bench, cafe, metal }: the light rooms that metal, glass and lacquer mirror.
import * as THREE from 'three';
import { mulberry, mesh, NOISE } from './common.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const PAL = { forest: '#193D38', ivory: '#EDE7DA', copper: '#C78150', graphite: '#202727', vermilion: '#D65332', sky: '#7399B5', cream: '#F5EBDD' };

/** softer shadows the further the thing that casts them is from the ground: first a coarse look for what is in the way and how high it
 *  hangs, then 12 taps as wide as that. Replaces three.js's five taps of one width. Call it before any material compiles. */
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
  // ---- day: ivory walls, a tall window on the left, terracotta and sky-blue panels whose colour runs along the metal
  const a = new THREE.Scene(), A = box(a); a.add(room('.055, .085, .070', '.30, .285, .25', '.56, .53, .47')); const day = basic('#fff1da', 12), bar = basic('#3a3026');
  for (let i = 0; i < 2; i++) { A(.1, 13, 6, -14.6, 2.5, -4 + i * 8, day); for (let k = 0; k < 4; k++) A(.2, .24, 6.2, -14.45, -2 + k * 3.0, -4 + i * 8, bar); A(.2, 13, .22, -14.45, 2.5, -4 + i * 8, bar); }
  A(10, .1, 5, 2, 10.6, 2, basic('#fff3e0', 3.0)); A(.1, 9, 9, 14.6, 0, 3, basic('#e07a48', 1.15)); A(9, 9, .1, -3, 2, 14.6, basic('#9fc0d8', .95)); A(12, 7, .1, 3, 0, -14.6, basic('#7fae95', .55)); A(3, .1, 3, 8, 10.6, -7, basic('#ffd2a0', 5));
  // ---- bench: a dark petrol studio, one long warm softbox above, a copper light on the right, a cool one on the left
  const n = new THREE.Scene(), B = box(n); n.add(room('.050, .088, .072', '.024, .044, .043', '.036, .058, .060')); B(1.3, .1, 17, -5.5, 10.5, 0, basic('#fff2e2', 15)); B(.1, 11, 1.3, 14.5, 2, -6, basic('#ff9a55', 13)); B(.1, 7, .9, -14.5, 1, 6, basic('#9cc6dc', 7)); B(10, 1.0, .1, 1, 5.5, -14.5, basic('#ffe0bd', 5)); B(7, 6, .1, 6, 6, 14.5, basic('#d8703c', .7)); B(5, .1, 5, 6, 10.6, 5, basic('#ffe8d0', 1.6));
  // ---- cafe: evening-warm, lamps, a window far to the right, oak below
  const f = new THREE.Scene(), C = box(f); f.add(room('.11, .070, .042', '.24, .19, .14', '.42, .35, .27')); for (let k = 0; k < 4; k++) C(1.6, .5, 1.6, -9 + k * 5.6, 7.5, -8 + (k % 2) * 9, basic('#ffc98a', 16)); C(.1, 11, 9, -14.6, 1.5, 3, basic('#fff0d8', 7.5)); for (let k = 0; k < 3; k++) C(.2, 11.4, .3, -14.4, 1.5, k * 3 , basic('#4a2f1c')); C(.1, 8, 8, 14.6, 1, 2, basic('#8fb6cc', 1.6)); C(9, 7, .1, 0, 2, 14.6, basic('#f3e3c8', 1.1));
  // ---- metal: for the copper alone. Near-black, with warm strips across the ceiling: a flat trace shows them as bands of light that slide along it
  const w = new THREE.Scene(), S = box(w); w.add(room('.020, .034, .032', '.030, .040, .040', '.055, .050, .046')); for (const [z, d, k] of [[-13, 1.2, 7], [-8.6, 1.7, 13], [-4.4, .7, 5], [-.6, 1.5, 11], [4.0, .8, 6], [8.4, 1.8, 13], [12.8, 1.0, 6]]) S(30, .1, d, 0, 10.8, z, basic('#ffe6cc', k)); S(.1, 12, 2.2, 14.6, 1, -4, basic('#ffb27a', 9)); S(.1, 12, 1.6, -14.6, 1, 5, basic('#a9cbdc', 5)); S(26, 2.2, .1, 0, 4.5, -14.6, basic('#ffd2a4', 8));
  const g = new THREE.PMREMGenerator(renderer), q = (s, k) => g.fromScene(s, k, .1, 100).texture, r = { day: q(a, .02), bench: q(n, .012), cafe: q(f, .02), metal: q(w, .008) }; g.dispose(); return r;
}

/** noise as a small tiling texture */
export function grainTex(seed = 4, n = 256, oct = [6, 14, 40, 96]) {
  const R = mulberry(seed), a = new Uint8Array(n * n * 4), L = oct.map((m) => { const g = Float32Array.from({ length: m * m }, R); return (x, y) => { const fx = x * m, fy = y * m, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p, r) => g[(r % m) * m + p % m]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; });
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = (j * n + i) * 4, x = i / n, y = j / n; for (let c = 0; c < 4; c++) a[k + c] = 255 * L[c](x, y); }
  const t = new THREE.DataTexture(a, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

/** a standard material with a noise bump and a noise in its roughness, sampled by the object's own position */
export function cast(o, { tex, k = 1.6, bump = .25, rough = .2, dirt = 0, ext = '', head = '', uniforms = {}, physical = false } = {}) {
  const m = physical ? new THREE.MeshPhysicalMaterial(o) : new THREE.MeshStandardMaterial(o); m.onBeforeCompile = (sh) => {
    sh.uniforms.tG = { value: tex }; Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP; varying vec3 vON;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOP = position; vON = normal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vOP; varying vec3 vON; uniform sampler2D tG; vec4 gT;
      vec4 tri(vec3 p){ vec3 w = pow(abs(normalize(vON)), vec3(4.)); w /= w.x + w.y + w.z; return texture2D(tG, p.yz) * w.x + texture2D(tG, p.xz) * w.y + texture2D(tG, p.xy) * w.z; }\n${head}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n gT = tri(vOP * ${k.toFixed(4)}); roughnessFactor = clamp(roughnessFactor + (gT.g * .6 + gT.b * .4 - .5) * ${rough.toFixed(3)} * 2., .04, 1.); diffuseColor.rgb *= 1. + (gT.r - .5) * ${(dirt * 2).toFixed(3)}; ${ext}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { float h = gT.b * .6 + gT.a * .4; vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition); float hx = dFdx(h), hy = dFdy(h); vec3 r1 = cross(dy, normal), r2 = cross(normal, dx); float det = dot(dx, r1); vec3 g = sign(det) * (hx * r1 + hy * r2); normal = normalize(abs(det) * normal - g * ${(bump * .06).toFixed(4)}); }`);
  }; const key = 'cast' + [k, bump, rough, dirt, ext.length, head.length, physical].join('_'); m.customProgramCacheKey = () => key; return m;
}

/** a tea or coffee tin: a square body with soft edges and a lid; its front face is at z = d/2 */
export function tinGeo(w = 8.6, h = 12.6, d = 6.4) {
  const body = new RoundedBoxGeometry(w, h, d, 6, .55).translate(0, h / 2, 0), bead = new RoundedBoxGeometry(w + .30, .22, d + .30, 3, .1).translate(0, h - .55, 0), foot = new RoundedBoxGeometry(w + .10, .3, d + .10, 3, .12).translate(0, .16, 0), lid = new RoundedBoxGeometry(w + .16, 1.9, d + .16, 6, .5).translate(0, h + .35, 0);
  const M = (L) => mergeGeometries(L.map((g) => (g.index ? g.toNonIndexed() : g))); return { body: M([body]), metal: M([lid, bead, foot]) };
}

// ================================================================== what lies far behind: painted, already out of focus, bright where light comes in
const paint = (w, h, blur, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h); const d = document.createElement('canvas'); d.width = w; d.height = h; const y = d.getContext('2d'); y.filter = `blur(${blur}px)`; y.drawImage(c, -20, -20, w + 40, h + 40); const t = new THREE.CanvasTexture(d); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; };
const wash = (x, w, h, stops) => { const g = x.createLinearGradient(0, 0, 0, h); stops.forEach(([a, c]) => g.addColorStop(a, c)); x.fillStyle = g; x.fillRect(0, 0, w, h); };
const glowAt = (x, cx, cy, r, c0, k = 1) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c0); g.addColorStop(1, c0.slice(0, 7) + '00'); x.globalAlpha = k; x.fillStyle = g; x.fillRect(cx - r, cy - r, 2 * r, 2 * r); x.globalAlpha = 1; };
const plant = (x, cx, cy, s, R, greens) => { for (let i = 0; i < 34; i++) { const a = -Math.PI / 2 + (R() - .5) * 2.7, L = s * (.35 + .75 * R()), w = s * (.07 + .07 * R()); x.save(); x.translate(cx + (R() - .5) * s * .3, cy); x.rotate(a); x.fillStyle = greens[Math.floor(R() * greens.length)]; x.beginPath(); x.moveTo(L * .15, 0); x.quadraticCurveTo(L * .6, -w * 1.6, L, 0); x.quadraticCurveTo(L * .6, w * 1.6, L * .15, 0); x.fill(); x.restore(); } };

function backdrop(tex, w, h, boost) {
  const U = { uDay: { value: 1 }, tB: { value: tex }, uTint: { value: new THREE.Color(1, 1, 1) } };
  const q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 vU; uniform float uDay; uniform vec3 uTint; uniform sampler2D tB; void main(){ vec3 c = texture2D(tB, vU).rgb; float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * (1. + ${boost.toFixed(1)} * smoothstep(.80, 1., l)) * uDay * uTint, 1.); }` }));
  return { mesh: q, U };
}

/** the sunlit room behind the desk: ivory plaster, an arched window, a plant, a shelf of ceramics, a copper lamp */
export function buildRoom() {
  const t = paint(1600, 1000, 13, (x, w, h) => { const R = mulberry(11); wash(x, w, h, [[0, '#d9c6a4'], [.45, '#e2d2b6'], [.78, '#b99f7e'], [1, '#6f5a45']]);
    glowAt(x, 680, 420, 620, '#ffe9c4', .9); x.fillStyle = '#fffaf0'; x.beginPath(); x.moveTo(500, 880); x.lineTo(500, 330); x.arc(680, 330, 180, Math.PI, 0); x.lineTo(860, 880); x.fill(); x.fillStyle = '#8f7a5e'; x.fillRect(672, 150, 14, 730); x.fillRect(500, 420, 360, 12); x.fillRect(500, 650, 360, 12); x.lineWidth = 18; x.strokeStyle = '#a88b66'; x.beginPath(); x.moveTo(500, 880); x.lineTo(500, 330); x.arc(680, 330, 180, Math.PI, 0); x.lineTo(860, 880); x.stroke();
    x.fillStyle = '#1f4a42'; x.fillRect(1180, 0, 420, 1000); x.fillStyle = '#2c6054'; x.fillRect(1200, 0, 400, 1000); for (const y of [300, 560, 820]) { x.fillStyle = '#b77a4a'; x.fillRect(1130, y, 470, 20); const P = ['#d65332', '#f0e2c8', '#7399b5', '#c78150', '#e9b48c', '#193d38']; for (let i = 0, X = 1160; i < 6; i++) { const ww = 34 + 40 * R(), hh = 70 + 110 * R(); x.fillStyle = P[Math.floor(R() * P.length)]; x.beginPath(); x.roundRect(X, y - hh, ww, hh, 12); x.fill(); X += ww + 14 + 20 * R(); } }
    x.fillStyle = '#b9552f'; x.beginPath(); x.moveTo(250, 900); x.lineTo(370, 900); x.lineTo(388, 760); x.lineTo(232, 760); x.fill(); plant(x, 310, 770, 300, R, ['#2c6b45', '#3f8a55', '#1f5540', '#6fae63']); glowAt(x, 1010, 260, 200, '#ffd59a', .9); x.fillStyle = '#c4753f'; x.beginPath(); x.moveTo(950, 230); x.lineTo(1070, 230); x.lineTo(1040, 130); x.lineTo(980, 130); x.fill(); x.fillStyle = '#fff4dc'; x.fillRect(965, 230, 90, 16); });
  const b = backdrop(t, 124, 78, 1.5); b.mesh.position.set(4, 28, -62); return b;
}

/** a cafe at the end of the counter: tiles, shelves, plants, an espresso machine and a row of copper lamps */
export function buildCafe() {
  const t = paint(1600, 1100, 11, (x, w, h) => { const R = mulberry(23); wash(x, w, h, [[0, '#2f4a43'], [.40, '#3f6258'], [.41, '#dccfb8'], [.72, '#c7b698'], [.73, '#6b4327'], [1, '#41271a']]);
    for (let i = 0; i < 40; i++) for (let j = 0; j < 9; j++) { x.fillStyle = `rgba(255,250,236,${.10 + .28 * R()})`; x.fillRect(i * 41 + (j % 2) * 20, 452 + j * 38, 37, 34); }
    for (const y of [210, 430]) { x.fillStyle = '#9a6238'; x.fillRect(0, y, w, 20); const P = ['#d65332', '#efe0c6', '#7399b5', '#c78150', '#e7a67a', '#f5ebdd', '#24584b']; for (let X = 20; X < w;) { const ww = 38 + 50 * R(), hh = 80 + 90 * R(); x.fillStyle = P[Math.floor(R() * P.length)]; x.beginPath(); x.roundRect(X, y - hh, ww, hh, 10); x.fill(); X += ww + 18 + 46 * R(); } }
    plant(x, 180, 220, 230, R, ['#4c9a5e', '#2f7d4d', '#7ab96b']); plant(x, 1430, 800, 360, R, ['#3b8a54', '#2a6d45', '#72b266']);
    x.fillStyle = '#cfd3d2'; x.beginPath(); x.roundRect(560, 560, 470, 260, 30); x.fill(); x.fillStyle = '#8d9391'; x.fillRect(580, 720, 430, 100); x.fillStyle = '#c4753f'; x.fillRect(560, 610, 470, 26); x.fillStyle = '#fdf6e6'; for (let i = 0; i < 6; i++) { x.beginPath(); x.roundRect(585 + i * 72, 512, 50, 46, 8); x.fill(); }
    for (let i = 0; i < 5; i++) { const X = 130 + i * 335, Y = 250 + (i % 2) * 40; x.fillStyle = '#20170f'; x.fillRect(X - 2, 0, 5, Y - 90); glowAt(x, X, Y + 24, 250, '#ffc27a', .75); x.fillStyle = '#b8652f'; x.beginPath(); x.moveTo(X - 78, Y); x.quadraticCurveTo(X - 60, Y - 90, X, Y - 96); x.quadraticCurveTo(X + 60, Y - 90, X + 78, Y); x.fill(); x.fillStyle = '#fffaf0'; x.beginPath(); x.ellipse(X, Y + 8, 60, 22, 0, 0, 7); x.fill(); } });
  const b = backdrop(t, 104, 72, 2.4); b.mesh.position.set(2, 23, -58); return b;
}

/** the studio round the bench: a petrol dusk with a copper glow low down, seen in every direction */
export function buildDome() {
  const U = { uA: { value: 1 }, uGlow: { value: new THREE.Vector3(0, -.02, 1) }, uWarm: { value: 1 } };
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 vD; uniform float uA, uWarm; uniform vec3 uGlow; ${NOISE}
      float disc(vec3 d, vec3 c, float r, float s){ return smoothstep(r + s, r - s, length(d - normalize(c))); }
      void main(){ vec3 d = normalize(vD); float h = d.y; vec3 c = mix(vec3(.030, .062, .062), vec3(.010, .024, .027), smoothstep(-.02, .55, h)); c = mix(c, vec3(.012, .022, .021), smoothstep(.0, -.35, h));
        float g = max(dot(d, normalize(uGlow)), 0.); float hz = exp(-pow((h - .015) / .085, 2.)), up = exp(-max(h, 0.) * 5.5); c += vec3(.70, .270, .100) * (.62 * pow(g, 22.) * hz + .10 * pow(g, 5.) * up) * uWarm; c += vec3(.045, .115, .145) * pow(max(dot(d, normalize(vec3(-uGlow.z, .35, uGlow.x))), 0.), 3.) * .9;
        // a few lamps of the workshop, far out of focus
        vec3 r = normalize(vec3(uGlow.z, 0., -uGlow.x)), f = normalize(uGlow); for (int i = 0; i < 9; i++) { float k = float(i), a = h21(vec2(k, 3.)) * 1.5 - .75, e = .06 + .34 * h21(vec2(k, 7.)), rr = .018 + .026 * h21(vec2(k, 9.)); vec3 p = f * cos(a) + r * sin(a) + vec3(0., e, 0.); float x = disc(d, p, rr, rr * .28); c += mix(vec3(.95, .50, .22), vec3(.50, .72, .74), step(.68, h21(vec2(k, 5.)))) * x * (.10 + .16 * h21(vec2(k, 1.))) * uWarm; }
        c += (h21(gl_FragCoord.xy) - .5) * .003; gl_FragColor = vec4(c * uA, 1.); }` });
  const q = new THREE.Mesh(new THREE.SphereGeometry(118, 48, 32), m); q.renderOrder = -20; q.frustumCulled = false; return { mesh: q, U };
}

// ================================================================== what everything stands on
// linoleum: close to one colour, with a soft marbling along one way and a very fine tooth; each octave fades out before it gets smaller than a pixel
const LINO = `vec2 sq = abs(vON.y) > .5 ? vOP.xz : vOP.xy; float fw = max(length(dFdx(sq)), length(dFdy(sq))); float m1 = vnoise(sq * vec2(.16, .55) + 3.) - .5, m2 = vnoise(sq * vec2(.55, 1.9) + 9.) - .5, m3 = (vnoise(sq * vec2(3.1, 8.) + 5.) - .5) * smoothstep(.16, .05, fw), m4 = (vnoise(sq * 26.) - .5) * smoothstep(.045, .015, fw), m5 = (vnoise(sq * 90.) - .5) * smoothstep(.013, .004, fw);
  diffuseColor.rgb *= 1. + .26 * m1 + .16 * m2 + .16 * m3 + .13 * m4 + .16 * m5; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.35, 1.12, .92), smoothstep(.1, .5, m2 + m3)); roughnessFactor = clamp(roughnessFactor + .16 * m2 + .22 * m4 + .2 * m5, .2, 1.);`;
export function buildCounter(G) {
  const m = cast({ color: '#1d4d43', roughness: .50, metalness: 0 }, { tex: G, k: .030, bump: .35, rough: .14, dirt: .10, head: NOISE, ext: LINO });
  const q = mesh(new THREE.BoxGeometry(150, 4, 90, 30, 1, 18), m, false, true); q.position.set(0, -2.0, -14); return q;
}
// oiled oak: long rings, fine pores along the grain, one board beside the next
const OAK = `vec2 sq = abs(vON.y) > .5 ? vOP.xz : vOP.xy; float bd = floor(sq.y / 5.2), j = h21(vec2(bd, 4.)); vec2 g = vec2(sq.x * .055 + j * 9., sq.y + 2.6 * j) ; float w = vnoise(vec2(g.x * 1.7, g.y * .30)) * 2.4 + vnoise(vec2(g.x * 6., g.y * 1.1)) * .5; float ring = .5 + .5 * sin((g.y * .9 + w * 2.6) * 5.2); float fib = vnoise(vec2(sq.x * .9, sq.y * 26.)) , pore = smoothstep(.70, .86, vnoise(vec2(sq.x * 1.6, sq.y * 34. + 7.)));
  float fw = max(length(dFdx(sq)), length(dFdy(sq))), near = smoothstep(.09, .02, fw); vec3 lo = vec3(.200, .092, .040), hi = vec3(.470, .262, .125); vec3 c = mix(lo, hi, .30 + .42 * ring + .28 * (mix(.5, fib, near))); c *= .86 + .28 * j; c *= 1. - .38 * pore * near; float seam = smoothstep(.05 + fw, .015, abs(fract(sq.y / 5.2) - .0) * 5.2) ; c *= 1. - .55 * seam; diffuseColor.rgb = c; roughnessFactor = clamp(.40 + .20 * (1. - ring) + .2 * pore * near, .2, 1.);`;
export function buildOak(G) {
  const q = mesh(new THREE.BoxGeometry(150, 4, 70, 30, 1, 14), cast({ color: '#ffffff', roughness: .42, metalness: 0 }, { tex: G, k: .04, bump: .10, rough: .10, dirt: .06, head: NOISE, ext: OAK }), false, true); q.position.set(0, -2.0, -8); return q;
}

/** what the sun throws: a tall window with bars ('window'), or a window with a tree in front of it ('leaves') */
export function gobo(kind, n = 1024) {
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), R = mulberry(kind === 'leaves' ? 5 : 2), lo = kind === 'leaves' ? '#2a2724' : '#8c8478'; x.fillStyle = lo; x.fillRect(0, 0, n, n); x.filter = `blur(${kind === 'leaves' ? 7 : 12}px)`; x.fillStyle = '#fff';
  const P = kind === 'leaves' ? [4, 4, 262, 262, 236, 238] : [3, 3, 372, 372, 330, 334]; for (let i = 0; i < P[0]; i++) for (let j = 0; j < P[1]; j++) x.fillRect(-20 + i * P[2], -16 + j * P[3], P[4], P[5]);
  const leaf = (px, py, a, L, w) => { x.save(); x.translate(px, py); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(L * .42, -w, L, 0); x.quadraticCurveTo(L * .42, w, 0, 0); x.fill(); x.restore(); };
  const branch = (px, py, a, len, blur, col, s) => { x.filter = `blur(${blur}px)`; x.fillStyle = col; x.strokeStyle = col; x.lineWidth = 5 * s; x.beginPath(); x.moveTo(px, py); const ex = px + len * Math.cos(a), ey = py + len * Math.sin(a); x.quadraticCurveTo(px + len * .5 * Math.cos(a + .25), py + len * .5 * Math.sin(a + .25), ex, ey); x.stroke(); for (let i = 1; i < 11; i++) { const u = i / 11, b = (1 - u) * 2 * u * .125 * len; const qx = px + len * u * Math.cos(a) - b * Math.sin(a), qy = py + len * u * Math.sin(a) + b * Math.cos(a); for (const sg of [-1, 1]) leaf(qx, qy, a + sg * (.62 + .3 * R()), (66 + 40 * R()) * s, (16 + 8 * R()) * s); } leaf(ex, ey, a, 80 * s, 17 * s); };
  if (kind === 'leaves') { for (let i = 0; i < 9; i++) branch(n * R(), n * R(), 6.28 * R(), 300 + 160 * R(), 13, '#4a443c', 1.5); for (let i = 0; i < 7; i++) branch(n * R(), n * R(), 6.28 * R(), 280 + 160 * R(), 5, '#38332d', 1.15); }
  else { for (let i = 0; i < 5; i++) branch(n * (.04 + .22 * R()) + (i % 2) * n * .76, n * R(), 6.28 * R(), 260 + 120 * R(), 7, '#6d655a', 1.1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

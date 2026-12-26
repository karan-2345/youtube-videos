// scenes/3d/lib/sticker.js -- the battery-free e-paper sticker, layer by layer (1 unit = 1 cm; +z is its face, +y its top edge).
//   bottom to top: a crimson adhesive sheet, a clear film with the copper coil and the chip, the pixel electrodes, the ink
//   layer that shows the picture, a clear skin with a white printed border.
// buildSticker({ G, pics }) -> { group, U, show({ a, b, t, ... }), xray(u), explode(g), bend(k, dir) }
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { NOISE, sheet, trace, spiral, mesh, mix, cl, hsh, mulberry, V3 } from './common.js';

export const W = 6.0, H = 8.2, R0 = .55, AW = 5.0, AH = 6.5, AY = .45;                  // outline; the picture and its centre
export const COIL = { hx: W / 2 - .062, hy: H / 2 - .062, r: .50, turns: 6, pitch: .078, w: .052, z0: .010, z1: .0165 };
export const CHIP = { x: 0, y: -3.36, w: .40, h: .27, d: .034, z: .020 };
const Z = { glue: [-.012, 0], inlay: [0, .010], plane: [.022, .032], ink: [.034, .043], skin: [.046, .056] };
export const LAYERS = ['glue', 'inlay', 'plane', 'ink', 'skin'];

// how a picture is looked up: sharp square pixels when they are large on screen, mip-mapped when they are small; and the capsules
// (three to a pixel) once the camera is close enough to see them
export const EPAPER = `
  uniform sampler2D tA, tB; uniform float uT, uSpd, uDur, uJit, uCaps, uSoft; uniform vec2 uC; varying vec2 vU2; varying vec3 vTx, vTy;
  const vec2 PX = vec2(320., 416.);
  float h12(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
  vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
  float pixAt(sampler2D s, vec2 uv, vec2 gx, vec2 gy){ vec2 p = uv * PX, fw = max(abs(gx * PX) + abs(gy * PX), 1e-5), e = floor(p + .5); vec2 q = e + clamp((p - e) / min(fw, vec2(1.)), -.5, .5); return textureGrad(s, q / PX, gx, gy).r; }
  // 0 = the old picture, then black, then white, then the new one: how an e-paper pixel is really written
  float ink0(vec2 uv, vec2 gx, vec2 gy){ float a = pixAt(tA, uv, gx, gy), b = pixAt(tB, uv, gx, gy); vec2 id = floor(uv * PX); float d = length((id / PX - uC) * vec2(5., 6.5)), p = (uT - d / uSpd - h12(id) * uJit) / uDur;
    if (p <= 0.) return a; if (p >= 1.) return b; float v = mix(a, .04, smoothstep(0., .26, p)); v = mix(v, .97, smoothstep(.34, .58, p)); return mix(v, b, smoothstep(.66, .97, p)); }
  float ink(vec2 uv, vec2 gx, vec2 gy){ return mix(ink0(uv, gx, gy), .40, uSoft); }                                        // uSoft: less contrast while the camera flies in, so the pattern does not flash
`;

export function buildSticker({ G, pics }) {
  const g = new THREE.Group(), parts = {}, base = [];
  const add = (k, q) => { (parts[k] || (parts[k] = new THREE.Group())).add(q); if (!parts[k].parent) g.add(parts[k]); base.push([q, q.geometry.attributes.position.array.slice(), q.geometry.attributes.normal.array.slice()]); return q; };
  const U = { tA: { value: pics.blank }, tB: { value: pics.blank }, uT: { value: -9 }, uSoft: { value: 0 }, uSpd: { value: 4.2 }, uDur: { value: .62 }, uJit: { value: .30 }, uC: { value: new THREE.Vector2(.5, .1) }, uCaps: { value: 1 }, uX: { value: -9 }, uGhost: { value: 0 }, uWake: { value: 0 }, uAmp: { value: 0 }, uBuzz: { value: 0 }, uLit: { value: 0 }, tG: { value: G }, uScan: { value: 0 } };

  // ---------------------------------------------------------------- the adhesive
  add('glue', mesh(sheet(W, H, R0, ...Z.glue), new THREE.MeshStandardMaterial({ color: '#98101c', roughness: .55 })));

  // ---------------------------------------------------------------- the inlay: clear film, copper coil, chip, silver lines up to the picture
  const film = new THREE.MeshStandardMaterial({ color: '#131517', roughness: .52, metalness: 0 }); film.envMapIntensity = .45;
  add('inlay', mesh(sheet(W, H, R0, ...Z.inlay), film));
  const cu = new THREE.MeshStandardMaterial({ color: '#c96d42', metalness: 1, roughness: .27, transparent: true });
  cu.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vS; uniform float uGhost, uAmp, uLit; vec2 cuN;
      float ch(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float cn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(ch(i), ch(i + vec2(1., 0.)), f.x), mix(ch(i + vec2(0., 1.)), ch(i + vec2(1., 1.)), f.x), f.y); }`)
      // rolled copper: fine lines along the trace, and a slow change of tone
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ vec2 q = vec2(vS.x * 5., vS.y * 60.), w = fwidth(q); float a = cn(q) - .5, b = cn(q * vec2(4., 2.6) + 7.) - .5; cuN = vec2((a * smoothstep(.8, .2, w.y) + .7 * b * smoothstep(.8, .2, w.y * 2.6)) , cn(vec2(vS.x * 1.7, vS.y * 1.5 + 3.)) - .5); diffuseColor.rgb *= 1. + .38 * cuN.x + .34 * cuN.y; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.74, .60, .52), smoothstep(.05, .40, cuN.y)); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(roughnessFactor + .20 * cuN.x + .16 * cuN.y, .12, .7);').replace('#include <opaque_fragment>', `float fr = pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.);
      outgoingLight += vec3(1., .10, .10) * uAmp * (.35 + .65 * fr) + vec3(1., .62, .42) * uLit * .25 + vec3(.40, .150, .072) * (1. + .7 * cuN.x + .5 * cuN.y) * (.30 + .70 * pow(abs(dot(normal, normalize(vViewPosition + vec3(0., 6., 0.)))), 3.)) * .55;
      float ga = mix(1., .26 + .55 * fr + .30 * smoothstep(.12, .0, min(vS.y - .2, .8 - vS.y)), uGhost); diffuseColor.a *= clamp(ga + uGhost * dot(outgoingLight, vec3(.1)), 0., 1.);\n#include <opaque_fragment>`); };
  const C = COIL, path = spiral(C.hx, C.hy, C.r, C.turns, C.pitch); const coil = add('inlay', mesh(trace(path, C.w, C.z0, C.z1), cu)); coil.renderOrder = 2;
  // the coil's two ends: the outer one crosses under the turns on a bridge, the inner one runs straight in
  const inner = C.hy - C.turns * C.pitch, ends = [trace([[.22, -C.hy + .0], [.12, -C.hy + .04], [.12, CHIP.y - CHIP.h / 2 + .05]], .05, C.z0 + .008, C.z1 + .009), trace([[-.22, -inner - C.pitch * .0 + .0], [-.12, -inner + .06], [-.12, CHIP.y - CHIP.h / 2 + .05]], .05, C.z0, C.z1)];
  const cu2 = new THREE.MeshStandardMaterial({ color: '#d07a4e', metalness: 1, roughness: .30, emissive: '#662a15', emissiveIntensity: .5 }); add('inlay', mesh(mergeGeometries(ends), cu2));
  const ag = new THREE.MeshStandardMaterial({ color: '#c9ccce', metalness: 1, roughness: .32 }), bus = []; for (let i = 0; i < 46; i++) { const u = i / 45 * 2 - 1, x0 = u * .175, x1 = u * 1.9, y0 = CHIP.y + CHIP.h / 2 - .02; bus.push(trace([[x0, y0], [x0, y0 + .05], [x1, y0 + .05 + .20 + .05 * Math.abs(u)], [x1, AY - AH / 2 + .02]], .0045, .010, .0135)); } add('inlay', mesh(mergeGeometries(bus), ag, false));
  // two little capacitors that hold a moment's charge
  const capG = (x, y) => [new RoundedBoxGeometry(.16, .085, .036, 2, .010).translate(x, y, .030)], capE = (x, y) => [new RoundedBoxGeometry(.045, .092, .042, 2, .010).translate(x - .066, y, .031), new RoundedBoxGeometry(.045, .092, .042, 2, .010).translate(x + .066, y, .031)];
  add('inlay', mesh(mergeGeometries([...capG(.62, -3.38), ...capG(-.62, -3.38), ...capG(.92, -3.38)]), new THREE.MeshStandardMaterial({ color: '#8d8a86', roughness: .5 }))); add('inlay', mesh(mergeGeometries([...capE(.62, -3.38), ...capE(-.62, -3.38), ...capE(.92, -3.38)]), ag));

  // the chip: bare silicon, its circuits facing up
  const die = dieTexture(), chipM = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: .55, roughness: .24, map: die.map, roughnessMap: die.rough });
  chipM.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U, { tK: { value: die.rough } }); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWake, uBuzz; uniform sampler2D tK;\nfloat hq(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }').replace('#include <opaque_fragment>', `{ vec4 k = texture2D(tK, vMapUv); vec2 q = (vMapUv - vec2(.5, -.02)) * vec2(1.5, 1.); float d = length(q), f = uWake * 1.5; float on = smoothstep(f, f - .22, d) * step(.001, uWake), edge = exp(-abs(d - f) * 26.) * step(.001, uWake) * step(uWake, .98);
      float c = k.r; vec2 cell = floor(vMapUv * vec2(38., 26.)); float tw = .55 + .45 * sin(uBuzz * (5. + 9. * hq(cell)) + 40. * hq(cell + 7.)); outgoingLight += c * (vec3(1.0, .16, .12) * 1.5 * on * tw + vec3(1., .75, .66) * 2.6 * edge); }\n#include <opaque_fragment>`); };
  const chipG = new RoundedBoxGeometry(CHIP.w, CHIP.h, CHIP.d, 2, .006); { const p = chipG.attributes.position, n = chipG.attributes.normal, u = chipG.attributes.uv; for (let i = 0; i < p.count; i++) if (n.getZ(i) > .7) u.setXY(i, p.getX(i) / CHIP.w + .5, p.getY(i) / CHIP.h + .5); else u.setXY(i, .004, .004); } chipG.translate(CHIP.x, CHIP.y, CHIP.z + CHIP.d / 2); const chip = add('inlay', mesh(chipG, chipM));

  // ---------------------------------------------------------------- the pixel electrodes: small metal squares (64 x 83 drawn; there is really one a pixel)
  const pl = new THREE.MeshStandardMaterial({ color: '#ffffff', metalness: 0, roughness: .5 }); pl.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS; float pM;').replace('#include <color_fragment>', `{ vec2 p = vS * vec2(64., 83.), f = abs(fract(p) - .5), w = fwidth(p); vec2 s = smoothstep(vec2(.43) + w * .6, vec2(.43) - w * .6, f); vec2 q = fract(p); float notch = step(.70, q.x) * step(q.y, .26); pM = s.x * s.y; pM *= 1. - notch * smoothstep(.5, .1, w.x); pM = mix(pM, .70, smoothstep(.35, .9, w.x)); diffuseColor.rgb = mix(vec3(.030, .034, .040), vec3(.72, .74, .76), pM); }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(.6, .30, pM);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = pM;'); };
  add('plane', mesh(sheet(AW + .03, AH + .03, .04, ...Z.plane, { cy: AY }), pl));

  // ---------------------------------------------------------------- the ink
  const vh = 'varying vec2 vU2; varying vec3 vTx, vTy;', vb = '#include <beginnormal_vertex>\n vU2 = uv; vTx = normalize(normalMatrix * vec3(1., 0., 0.)); vTy = normalize(normalMatrix * vec3(0., 1., 0.));';
  const inkM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .88 }); inkM.envMapIntensity = 1; inkM.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + vh).replace('#include <beginnormal_vertex>', vb);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${EPAPER}\nvec2 capS = vec2(0.); float capK = 0.;`).replace('#include <color_fragment>', `{ vec2 uv = clamp(vU2, 0., .99999), gx = dFdx(vU2), gy = dFdy(vU2); vec2 p = uv * vec2(1000., 1300.); float fw = max(length(vec2(gx.x, gy.x)) * 1000., length(vec2(gx.y, gy.y)) * 1300.), det = smoothstep(.55, .16, fw) * uCaps;
        float v = ink(uv, gx, gy), grit = h12(floor(uv * PX * 1.) + 3.); vec3 wht = vec3(.665, .668, .645), blk = vec3(.013, .0135, .015); vec3 c = mix(blk, wht, v) * mix(1., .955 + .09 * grit, .5);
        if (det > .001) { vec2 f = floor(p); float d1 = 9., d2 = 9.; vec2 id = vec2(0.), o = vec2(0.); for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 q = f + vec2(float(i), float(j)); vec2 r = q + .5 + (h22(q) - .5) * .62 - p; float d = dot(r, r); if (d < d1) { d2 = d1; d1 = d; id = q; o = r; } else if (d < d2) d2 = d; }
          float e = sqrt(d2) - sqrt(d1), rim = smoothstep(.02 + fw * .5, .20 + fw * .5, e), hh = h12(id), gr = h12(floor(p * 17.)) * .5 + h12(floor(p * 9. + 3.)) * .5; float dome = 1. - smoothstep(0., .62, sqrt(d1));
          vec3 k = mix(blk * (.7 + 1.2 * gr), wht * (.86 + .16 * hh) * (.90 + .16 * gr), v) * (.72 + .34 * dome); k = mix(vec3(.30, .31, .32) * .7, k, rim); c = mix(c, k, det); capS = o * det * .62 * smoothstep(0., .3, e); capK = det * rim; }
        diffuseColor.rgb = c; }`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal - vTx * capS.x - vTy * capS.y);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .30, capK);').replace('#include <opaque_fragment>', 'outgoingLight -= (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * .6 * (1. - capK);\n#include <opaque_fragment>'); };
  add('ink', mesh(sheet(AW, AH, .03, ...Z.ink, { cy: AY }), inkM));

  // ---------------------------------------------------------------- the skin: clear over the picture, printed white round it; the coil shows as a faint relief
  const skinM = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .46, transparent: true, side: THREE.FrontSide }); skinM.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vQ; varying vec3 vTx, vTy; varying float vUp;').replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vQ = (uv - .5) * vec2(' + W.toFixed(2) + ', ' + H.toFixed(2) + '); vUp = normal.z; vTx = normalize(normalMatrix * vec3(1., 0., 0.)); vTy = normalize(normalMatrix * vec3(0., 1., 0.));');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vQ; varying vec3 vTx, vTy; varying float vUp; uniform float uX, uScan; uniform sampler2D tG; float brd, scanL;
      float rr(vec2 p, vec2 h, float r){ vec2 q = abs(p) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
      float relief(vec2 p){ float i = -rr(p, vec2(${COIL.hx.toFixed(3)}, ${COIL.hy.toFixed(3)}), ${COIL.r.toFixed(2)}); float k = i / ${COIL.pitch.toFixed(4)}; float a = step(-.4, k) * step(k, ${(COIL.turns - .45).toFixed(2)}); vec2 c = abs(p - vec2(${CHIP.x.toFixed(2)}, ${CHIP.y.toFixed(2)})) - vec2(${(CHIP.w / 2).toFixed(3)}, ${(CHIP.h / 2).toFixed(3)}); return a * smoothstep(.42, .20, abs(k - floor(k + .5))) + 2.2 * smoothstep(.05, -.03, max(c.x, c.y)); }`)
      .replace('#include <color_fragment>', `{ float d = rr(vQ - vec2(0., ${AY.toFixed(2)}), vec2(${(AW / 2).toFixed(2)}, ${(AH / 2).toFixed(2)}), .03), w = fwidth(d); brd = smoothstep(-w, w, d); float x = smoothstep(uX + .10, uX - .10, vQ.y * -1.); scanL = exp(-abs(-vQ.y - uX) * 9.) * uScan; diffuseColor.rgb = vec3(.84, .842, .835) * (.985 + .03 * texture2D(tG, vQ * .9).a); diffuseColor.a = max(brd * (1. - x), .008); if (vUp < .5) { diffuseColor.a = .55 * (1. - .7 * x); } }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n { float e = .010; float s = brd * smoothstep(.030, .010, fwidth(vQ.x)); if (s > .001) { vec2 gr = vec2(relief(vQ + vec2(e, 0.)) - relief(vQ - vec2(e, 0.)), relief(vQ + vec2(0., e)) - relief(vQ - vec2(0., e))); normal = normalize(normal - (vTx * gr.x + vTy * gr.y) * .30 * s); } vec2 m = texture2D(tG, vQ * 2.7).ba - .5; normal = normalize(normal + (vTx * m.x + vTy * m.y) * .035); }`)
      .replace('#include <opaque_fragment>', `{ vec3 sp = (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * mix(.42, 1., brd); outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + sp; float a0 = diffuseColor.a, a1 = clamp(a0 + dot(sp, vec3(.34)), 0., 1.); outgoingLight = (outgoingLight - sp) * a0 / max(a1, 1e-3) + sp / max(a1, 1e-3); outgoingLight += vec3(1., .20, .17) * scanL * 2.2; diffuseColor.a = clamp(a1 + scanL * .8, 0., 1.); }\n#include <opaque_fragment>`); };
  const skin = add('skin', mesh(sheet(W, H, R0, ...Z.skin, { nx: 30, ny: 44 }), skinM)); skin.renderOrder = 5;

  // ---------------------------------------------------------------- electrons in the copper of the left-hand straight (little pale balls)
  const EN = 5200, eP = new Float32Array(EN * 3), eS = []; for (let i = 0; i < EN; i++) { const k = i % C.turns, h = (j) => hsh(i, j); eS.push([-C.hx + k * C.pitch + (h(1) - .5) * C.w * .78, h(2), C.z0 + .0012 + (C.z1 - C.z0 - .0022) * h(3), .8 + .4 * h(4), h(5) * 6.28]); }
  const eG = new THREE.BufferGeometry(); eG.setAttribute('position', new THREE.BufferAttribute(eP, 3)); const eU = { uR: { value: .0021 }, uA: { value: 0 }, uH: { value: 960 } };
  const eM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: eU, vertexShader: 'uniform float uR, uH; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = mv.z > -.002 ? 0. : clamp(uR * 2. * projectionMatrix[1][1] * uH / -mv.z, 0., 90.); }',
    fragmentShader: 'uniform float uA; void main(){ vec2 p = gl_PointCoord * 2. - 1.; float r = dot(p, p); if (r > 1.) discard; vec3 n = vec3(p.x, -p.y, sqrt(1. - r)); float l = .30 + .85 * max(dot(n, normalize(vec3(-.4, .7, .6))), 0.); float m = step(abs(p.y), .13) * step(abs(p.x), .52); vec3 c = mix(vec3(1., .95, .92) * l, vec3(.62, .02, .04), m); c += pow(max(dot(n, normalize(vec3(-.3, .5, .8))), 0.), 40.) * .8; gl_FragColor = vec4(c, uA * smoothstep(1., .8, r)); }' });
  const el = new THREE.Points(eG, eM); el.frustumCulled = false; el.renderOrder = 3; el.visible = false; parts.inlay.add(el);

  const v = V3(), dv = [0, 1]; let bent = 0;
  return { group: g, parts, U, chip,
    /** the picture: a -> b, t seconds after the writing starts at `from` (u, v on the picture) */
    show({ a = 'blank', b = a, t = -9, from = [.5, .1], spd = 4.2, dur = .62, jit = .30 }) { U.tA.value = pics[a]; U.tB.value = pics[b]; U.uT.value = t; U.uC.value.set(...from); U.uSpd.value = spd; U.uDur.value = dur; U.uJit.value = jit; },
    /** the printed border and the picture turn clear, from the top edge down: u 0..1; line = the light at the front */
    xray(u, line = 1) { U.uX.value = u <= 0 ? -9 : mix(-H / 2 - .3, H / 2 + .4, u); U.uScan.value = u > 0 && u < 1 ? line : 0; },
    explode(gap, k = [0, 1, 2, 3, 4]) { LAYERS.forEach((n, i) => { parts[n].position.z = gap * k[i]; }); },
    electrons(shift, a, y0 = -1.6, y1 = 1.6) { el.visible = a > .003; cu.depthWrite = !el.visible; eU.uA.value = a; if (!el.visible) return; const L = y1 - y0; for (let i = 0; i < EN; i++) { const e = eS[i]; let y = e[1] * L + shift * e[3]; y = ((y % L) + L) % L; eP[i * 3] = e[0]; eP[i * 3 + 1] = y0 + y; eP[i * 3 + 2] = e[2]; } eG.attributes.position.needsUpdate = true; },
    /** the whole sheet curls about the line through its middle, across (dx, dy) */
    bend(k, d = dv) { if (Math.abs(k) < 1e-5) k = 0; if (k === 0 && bent === 0) return; bent = k; for (const [q, P, N] of base) { const p = q.geometry.attributes.position, n = q.geometry.attributes.normal; if (k === 0) { p.array.set(P); n.array.set(N); } else for (let i = 0; i < P.length; i += 3) { const s = P[i] * d[0] + P[i + 1] * d[1], a = k * s, r = 1 / k - P[i + 2], sa = Math.sin(a), ca = Math.cos(a), al = r * sa - s; p.array[i] = P[i] + d[0] * al; p.array[i + 1] = P[i + 1] + d[1] * al; p.array[i + 2] = 1 / k - r * ca; const ns = N[i] * d[0] + N[i + 1] * d[1], nz = N[i + 2]; const s2 = ns * ca - nz * sa, z2 = ns * sa + nz * ca; n.array[i] = N[i] + d[0] * (s2 - ns); n.array[i + 1] = N[i + 1] + d[1] * (s2 - ns); n.array[i + 2] = z2; } p.needsUpdate = n.needsUpdate = true; } } };
}

/** the face of the chip: blocks of memory, logic and power, bus lines and a ring of pads */
function dieTexture() {
  const w = 1536, h = 1024, mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, c = mk(), k = mk(), x = c.getContext('2d'), y = k.getContext('2d'), R = mulberry(8);
  x.fillStyle = '#23262d'; x.fillRect(0, 0, w, h); y.fillStyle = '#005a00'; y.fillRect(0, 0, w, h);
  const cell = (a, b, W_, H_, col, kind) => { x.fillStyle = col; x.fillRect(a, b, W_, H_); x.strokeStyle = '#8c8276'; x.lineWidth = 3; x.strokeRect(a, b, W_, H_); x.save(); x.beginPath(); x.rect(a + 5, b + 5, W_ - 10, H_ - 10); x.clip(); y.save(); y.beginPath(); y.rect(a + 5, b + 5, W_ - 10, H_ - 10); y.clip();
    if (kind === 'mem') { for (let j = b + 8; j < b + H_ - 6; j += 10) for (let i = a + 8; i < a + W_ - 6; i += 14) { x.fillStyle = R() < .5 ? '#5d6470' : '#474d58'; x.fillRect(i, j, 10, 6); if (R() < .55) { y.fillStyle = `rgb(${120 + 130 * R()},70,0)`; y.fillRect(i, j, 10, 6); } } }
    else if (kind === 'logic') { for (let i = 0; i < W_ * H_ / 260; i++) { const p = a + W_ * R(), q = b + H_ * R(), L = 14 + 60 * R(), v = R() < .5; x.fillStyle = ['#6b7280', '#555b66', '#8a8178', '#39404a'][Math.floor(4 * R())]; x.fillRect(p, q, v ? 4 : L, v ? L : 4); if (R() < .35) { y.fillStyle = `rgb(${90 + 165 * R()},60,0)`; y.fillRect(p, q, v ? 4 : L, v ? L : 4); } } }
    else { for (let j = b + 10; j < b + H_; j += 22) { x.fillStyle = '#a3988a'; x.fillRect(a + 8, j, W_ - 16, 12); y.fillStyle = 'rgb(70,50,0)'; y.fillRect(a + 8, j + 3, W_ - 16, 5); } } x.restore(); y.restore(); };
  cell(110, 110, 560, 380, '#2f343d', 'mem'); cell(700, 110, 330, 380, '#2a2e36', 'logic'); cell(1060, 110, 366, 240, '#2f343d', 'mem'); cell(1060, 380, 366, 230, '#332f2c', 'power'); cell(110, 520, 330, 394, '#332f2c', 'power'); cell(470, 520, 560, 394, '#2a2e36', 'logic'); cell(1060, 640, 366, 274, '#2a2e36', 'logic');
  for (let i = 0; i < 26; i++) { const px = 60 + i * 56.5; for (const py of [22, h - 62]) { x.fillStyle = '#c9a98f'; x.fillRect(px, py, 34, 40); y.fillStyle = 'rgb(60,40,0)'; y.fillRect(px, py, 34, 40); } } for (let i = 0; i < 14; i++) for (const px of [22, w - 62]) { x.fillStyle = '#c9a98f'; x.fillRect(px, 100 + i * 60, 40, 34); }
  for (let i = 0; i < 40; i++) { const px = 80 + i * 35; x.fillStyle = '#8f8680'; x.fillRect(px, 66, 3, 44); x.fillRect(px, h - 110, 3, 44); y.fillStyle = 'rgb(220,40,0)'; y.fillRect(px, 66, 3, 44); y.fillRect(px, h - 110, 3, 44); }
  const map = new THREE.CanvasTexture(c), rough = new THREE.CanvasTexture(k); map.colorSpace = THREE.SRGBColorSpace; for (const t of [map, rough]) { t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; } return { map, rough };
}

/** the pictures as one-channel textures */
export async function loadPics() {
  const L = new THREE.TextureLoader(), r = {}; for (const n of ['kite', 'coffee', 'sale', 'tea']) { const t = await L.loadAsync(`/assets/img/${n}.png`); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; r[n] = t; }
  const w = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); w.needsUpdate = true; r.blank = w; const hi = await L.loadAsync('/assets/img/kite_hi.png'); hi.colorSpace = THREE.SRGBColorSpace; r.hi = hi; return r;
}

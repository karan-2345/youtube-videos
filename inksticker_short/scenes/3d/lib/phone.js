// scenes/3d/lib/phone.js -- a modern phone (1 unit = 1 cm; +z its screen, +y its top edge): titanium band, glass front with a live
// screen, cameras; the back can turn clear to show the NFC coil that lies under it, near the top.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { sheet, trace, spiral, mesh, V3 } from './common.js';

export const PH = { w: 7.2, h: 15.2, d: .82, tap: [0, 4.75, -.41], coil: { hx: 1.95, hy: 1.55, r: .45, turns: 5, pitch: .11 } };
const rr = (hx, hy, r) => { const s = new THREE.Shape(); s.moveTo(-hx + r, -hy); s.lineTo(hx - r, -hy); s.absarc(hx - r, -hy + r, r, -Math.PI / 2, 0); s.lineTo(hx, hy - r); s.absarc(hx - r, hy - r, r, 0, Math.PI / 2); s.lineTo(-hx + r, hy); s.absarc(-hx + r, hy - r, r, Math.PI / 2, Math.PI); s.lineTo(-hx, -hy + r); s.absarc(-hx + r, -hy + r, r, Math.PI, Math.PI * 1.5); return s; };

/** what the screen shows: a picture ready to be sent. kind: 'kite' | 'price' | 'product' | 'blank' */
function screenTex(pics, kind) {
  const w = 800, h = 1744, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = '#0d0b0c'; x.fillRect(0, 0, w, h); const F = (p) => `700 ${p}px Gelasio, Georgia, serif`; x.fontVariantNumeric = 'lining-nums';
  x.fillStyle = '#fff'; x.font = F(34); x.fillText('9:41', 74, 78); x.fillStyle = '#e9e4e4'; for (let i = 0; i < 4; i++) x.fillRect(640 + i * 13, 74 - 7 * (i + 1), 8, 7 * (i + 1)); x.strokeStyle = '#e9e4e4'; x.lineWidth = 3; x.strokeRect(702, 50, 44, 23); x.fillRect(707, 55, 30, 13); x.fillRect(748, 57, 4, 9);
  const img = pics[{ kite: 'hi', price: 'sale', product: 'tea', blank: 'blank' }[kind]].image, iw = 640, ih = 832, ix = 80, iy = 150; x.save(); x.beginPath(); x.roundRect(ix, iy, iw, ih, 34); x.clip(); x.fillStyle = '#fbfaf7'; x.fillRect(ix, iy, iw, ih); if (kind !== 'blank') { x.imageSmoothingEnabled = true; x.drawImage(img, ix, iy, iw, ih); } x.restore();
  x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = F(62); x.fillText(kind === 'blank' ? 'Clear the sticker' : 'Send to sticker', w / 2, 1096); x.fillStyle = '#b01020'; x.beginPath(); x.roundRect(80, 1420, 640, 124, 62); x.fill(); x.fillStyle = '#fff'; x.font = F(52); x.fillText('Hold near', w / 2, 1500);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

export function buildPhone({ pics }) {
  const g = new THREE.Group(), { w, h, d } = PH, R = 1.05, b = .20;
  const ti = new THREE.MeshStandardMaterial({ color: '#a9a49e', metalness: 1, roughness: .30 }), blk = new THREE.MeshStandardMaterial({ color: '#0a0b0d', roughness: .35 });
  const ring = rr(w / 2 - b, h / 2 - b, R - b); ring.holes.push(new THREE.Path(rr(w / 2 - .36, h / 2 - .36, R - .36).getPoints(16).reverse())); const band = mesh(new THREE.ExtrudeGeometry(ring, { depth: d - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 7, curveSegments: 18 }).translate(0, 0, -d / 2 + b), ti); g.add(band);
  const btn = (x, y, l) => new RoundedBoxGeometry(.10, l, .26, 3, .05).translate(x, y, 0); g.add(mesh(mergeGeometries([btn(w / 2 + .02, 3.0, 1.7), btn(-w / 2 - .02, 3.4, .95), btn(-w / 2 - .02, 2.1, .95), btn(-w / 2 - .02, 4.8, .5)]), ti));
  // the front: black glass, and the screen glowing under it
  const U = { uOn: { value: 1 }, uProg: { value: 0 }, tS: { value: null }, uClear: { value: 0 } }, T = {}; for (const k of ['kite', 'price', 'product', 'blank']) T[k] = screenTex(pics, k); U.tS.value = T.kite;
  const glass = new THREE.MeshStandardMaterial({ color: '#020203', roughness: .07, metalness: 0 }); glass.envMapIntensity = .75; glass.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vS; uniform sampler2D tS; uniform float uOn, uProg;').replace('#include <emissivemap_fragment>', `{ vec2 p = (vS - .5) * vec2(${(w - .5).toFixed(2)}, ${(h - .5).toFixed(2)}); vec2 hs = vec2(3.2, 6.98), q = abs(p) - hs + .72; float e = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .72, aa = fwidth(e); float in_ = smoothstep(aa, -aa, e); vec2 uv = p / hs * .5 + .5; vec3 c = texture2D(tS, uv).rgb;
        vec2 bp = (uv - vec2(.5, 1. - 1236. / 1744.)) * vec2(800., 1744.); float L = 300., k = length(vec2(max(abs(bp.x) - L, 0.), bp.y)); float bar = smoothstep(11., 8., k); c = mix(c, vec3(.16, .13, .13), bar); c = mix(c, vec3(1.), bar * step(bp.x, -L + 2. * L * uProg - 1e-3) * step(.002, uProg));
        float hole = smoothstep(.17, .15, length(p - vec2(0., 6.52))); c = mix(c, vec3(.004), hole); totalEmissiveRadiance += c * in_ * uOn; }`); };
  g.add(mesh(sheet(w - .50, h - .50, R - .22, d / 2 - .02, d / 2 + .012, { ny: 20 }), glass));
  // the back: graphite glass that can turn clear; under it the board, the battery and the coil
  const backM = new THREE.MeshStandardMaterial({ color: '#3b3e42', roughness: .32, metalness: .25, transparent: true }); backM.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uClear;').replace('#include <opaque_fragment>', `{ vec3 sp = reflectedLight.directSpecular + reflectedLight.indirectSpecular; float a = mix(1., .06, uClear), a1 = clamp(a + dot(sp, vec3(.34)), 0., 1.); outgoingLight = (outgoingLight - sp) * a / a1 + sp / a1; diffuseColor.a = a1; }\n#include <opaque_fragment>`); };
  const back = mesh(sheet(w - .50, h - .50, R - .22, d / 2 - .02, d / 2 + .004, { ny: 20 }).rotateY(Math.PI), backM); back.renderOrder = 6; g.add(back);
  const inn = new THREE.Group(); inn.add(mesh(sheet(w - .8, h - .8, R - .4, -.04, .0, { ny: 8 }).rotateY(Math.PI), new THREE.MeshStandardMaterial({ color: '#17191c', roughness: .55, metalness: .4 }))); const z = -d / 2 + .10; inn.add(mesh(new RoundedBoxGeometry(3.6, 8.2, .2, 3, .08).translate(.7, -2.6, z + .12), new THREE.MeshStandardMaterial({ color: '#24272b', roughness: .45 })));
  const C = PH.coil, cu = new THREE.MeshStandardMaterial({ color: '#d07a4e', metalness: 1, roughness: .26, emissive: '#ff2418', emissiveIntensity: 0 }); inn.add(mesh(trace(spiral(C.hx, C.hy, C.r, C.turns, C.pitch), .07, 0, .03).rotateY(Math.PI).translate(0, PH.tap[1], z), cu)); inn.add(mesh(sheet(C.hx * 2 + .3, C.hy * 2 + .3, .5, 0, .02, { ny: 4 }).rotateY(Math.PI).translate(0, PH.tap[1], z + .03), new THREE.MeshStandardMaterial({ color: '#0d0e10', roughness: .7 }))); inn.traverse((q) => { q.castShadow = false; }); g.add(inn);
  // three cameras on a raised island, on the side the coil leaves free
  const isl = new THREE.Group(); isl.add(mesh(new RoundedBoxGeometry(6.2, 1.15, .22, 4, .10).translate(0, 6.62, -d / 2 - .06), ti)); for (const [x, r] of [[-2.3, .46], [-1.05, .46], [.2, .46], [2.4, .17]]) isl.add(mesh(new THREE.CylinderGeometry(r, r, .12, 40).rotateX(Math.PI / 2).translate(x, 6.62, -d / 2 - .20), ti), mesh(new THREE.CylinderGeometry(r - .07, r - .07, .13, 40).rotateX(Math.PI / 2).translate(x, 6.62, -d / 2 - .205), new THREE.MeshStandardMaterial({ color: '#06080c', roughness: .05, metalness: .3 }))); g.add(isl);
  const tap = V3(...PH.tap), tmp = V3();
  return { group: g, U, coil: cu, inner: inn,
    /** put the coil's middle (on the back glass) at p, with the phone turned by the Euler angles e */
    touch(p, e) { g.rotation.set(e[0], e[1], e[2]); g.updateMatrix(); tmp.copy(tap).applyEuler(g.rotation); g.position.set(p[0] - tmp.x, p[1] - tmp.y, p[2] - tmp.z); },
    set({ kind = 'kite', on = 1, prog = 0, clear = 0, amp = 0 }) { U.tS.value = T[kind]; U.uOn.value = on; U.uProg.value = prog; U.uClear.value = clear; inn.visible = clear > .01; cu.emissiveIntensity = amp; } };
}

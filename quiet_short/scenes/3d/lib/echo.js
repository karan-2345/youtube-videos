// scenes/3d/lib/echo.js -- a normal room: plaster walls with mouldings, herringbone walnut floor, a window with curtains,
// a door, pictures and shelves. Every footstep sends out a ring; the walls answer with the rings
// of its mirror images (the image-source method), so each reflection leaves the wall exactly where and when it should.
import * as THREE from 'three';
import { patch, mulberry } from './common.js';
import { woodMaterial } from './chamber.js';

export const R = { x: 1.8, z0: -3.4, z1: 2.4, h: 2.9 };
export const NSTEP = 4;
export const EU = { uStep: { value: Array.from({ length: NSTEP }, () => new THREE.Vector4(0, 0, 0, 0)) },      // x, z, radius, strength
  uRoom: { value: new THREE.Vector4(R.x, R.z0, R.z1, R.h) } };
const RING = `
  uniform vec4 uStep[${NSTEP}]; uniform vec4 uRoom;
  float ringAt(vec3 p, vec3 c, float r, float w){ float d = length(p - c), k = (d - r) / w; return exp(-k * k) + 0.4 * exp(-(k + 2.8) * (k + 2.8)); }
  vec2 rings(vec3 p){                       // x: straight from the foot, y: come back from the walls
    vec2 s = vec2(0.);
    for (int i = 0; i < ${NSTEP}; i++) { vec4 q = uStep[i]; if (q.w < 0.003) continue; vec3 c = vec3(q.x, 0., q.y); float r = q.z, w = 0.045 + 0.012 * r;
      float a = q.w * exp(-r * 0.12);
      s.x += a * ringAt(p, c, r, w);
      s.y += a * (ringAt(p, vec3(2. * uRoom.x - c.x, 0., c.z), r, w) + ringAt(p, vec3(-2. * uRoom.x - c.x, 0., c.z), r, w)
        + ringAt(p, vec3(c.x, 0., 2. * uRoom.y - c.z), r, w) + 0.7 * ringAt(p, vec3(c.x, 2. * uRoom.w, c.z), r, w) + ringAt(p, vec3(c.x, 0., 2. * uRoom.z - c.z), r, w)
        + 0.6 * ringAt(p, vec3(4. * uRoom.x + c.x, 0., c.z), r, w) + 0.6 * ringAt(p, vec3(-4. * uRoom.x + c.x, 0., c.z), r, w)); }
    return s; }`;
const WPOS = { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;', '#include <begin_vertex>': '#include <begin_vertex>\n vOP = position;' };
const OUT = (light) => ({ '#include <opaque_fragment>': (light
  ? '{ vec2 g = rings(vWP); float k = clamp(g.x * 0.75 + g.y * 0.75, 0., 1.); outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.42, 0.25, 0.16), k * 0.85); }'
  : '{ vec2 g = rings(vWP); outgoingLight += vec3(1., 0.9, 0.78) * (g.x * 0.85 + g.y * 0.7); }') + '\n#include <opaque_fragment>' });

export function buildEchoRoom() {
  const g = new THREE.Group(), rnd = mulberry(21);
  const plaster = patch(new THREE.MeshStandardMaterial({ color: '#E9DFD0', roughness: 0.93, side: THREE.DoubleSide }), { uniforms: EU, vHead: 'varying vec3 vWP, vOP;', vert: WPOS, fHead: `varying vec3 vWP, vOP; ${RING}`,
    frag: { '#include <color_fragment>': `#include <color_fragment>\n diffuseColor.rgb *= 0.93 + 0.08 * fbm(vWP.xy * 2.1 + vWP.zy * 1.7) + 0.03 * vnoise3(vWP * 90.);
      { float cx = min(uRoom.x - abs(vWP.x), vWP.z - uRoom.y), cy = min(vWP.y, uRoom.w - vWP.y); diffuseColor.rgb *= 0.72 + 0.28 * smoothstep(0., 0.5, max(cx, 0.) + 0.12) * smoothstep(-0.05, 0.4, cy); }`, ...OUT(true) } });
  const floorM = patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35 }), { uniforms: EU, vHead: 'varying vec3 vWP, vOP;', vert: WPOS, fHead: `varying vec3 vWP, vOP; float gG = 0.; ${RING}`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { // herringbone: planks 0.09 x 0.45 m
        vec2 p = mat2(0.7071, -0.7071, 0.7071, 0.7071) * vWP.xz / 0.09; float n = 5.;
        vec2 c = floor(p); float m = mod(c.x - c.y, 2. * n); vec2 id, q; 
        if (m < n) { id = vec2(c.x - m, c.y); q = vec2((p.x - id.x) / n, fract(p.y)); } else { id = vec2(c.x, c.y - (2. * n - 1. - m)) + 100.; q = vec2((p.y - id.y + 100.) / n, fract(p.x)); }
        float tone = h21(id * 0.37 + 3.1), gr = vnoise(vec2(q.x * 5. + tone * 40., q.y * 26. + tone * 90.)), pore = vnoise(vec2(q.x * 60. + tone * 70., q.y * 190.));
        vec3 w = mix(vec3(0.20, 0.115, 0.068), vec3(0.36, 0.22, 0.135), 0.35 * tone + 0.65 * gr) * (0.78 + 0.35 * pore);
        float e = min(min(q.y, 1. - q.y) * 0.09, min(q.x, 1. - q.x) * 0.45); w *= 0.35 + 0.65 * smoothstep(0.0004, 0.0022, e); gG = pore; diffuseColor.rgb = w;
        float cx = min(uRoom.x - abs(vWP.x), vWP.z - uRoom.y); diffuseColor.rgb *= 0.5 + 0.5 * smoothstep(0., 0.45, cx); }`,
      '#include <roughnessmap_fragment>': '#include <roughnessmap_fragment>\n roughnessFactor += 0.2 * (gG - 0.5);', ...OUT(false) } });
  const mesh = (geo, mat, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
  const W = 2 * R.x, L = R.z1 - R.z0, zc = (R.z0 + R.z1) / 2;
  mesh(new THREE.PlaneGeometry(W, L).rotateX(-Math.PI / 2), floorM, 0, 0, zc);
  mesh(new THREE.PlaneGeometry(W, R.h), plaster, 0, R.h / 2, R.z0);
  // the left wall has a window: four pieces round it
  const win = { z0: -1.75, z1: -0.35, y0: 0.85, y1: 2.35 };
  const lw = (z0, z1, y0, y1) => mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0).rotateY(Math.PI / 2), plaster, -R.x, (y0 + y1) / 2, (z0 + z1) / 2);
  lw(R.z0, win.z0, 0, R.h); lw(win.z1, R.z1, 0, R.h); lw(win.z0, win.z1, 0, win.y0); lw(win.z0, win.z1, win.y1, R.h);
  mesh(new THREE.PlaneGeometry(L, R.h).rotateY(-Math.PI / 2), plaster, R.x, R.h / 2, zc);
  const white = patch(new THREE.MeshStandardMaterial({ color: '#F1E8DA', roughness: 0.5 }), { uniforms: EU, vHead: 'varying vec3 vWP, vOP;', vert: WPOS, fHead: `varying vec3 vWP, vOP; ${RING}`, frag: OUT(true) });
  const walnut = woodMaterial('#4E3727', '#2A1B12'), oak = woodMaterial('#7A5A40', '#4A3323', 0.7);
  // skirting, picture rail, crown moulding
  const mould = (w, h, d) => { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(d, 0); s.lineTo(d, h * 0.62); s.quadraticCurveTo(d * 0.5, h * 0.68, d * 0.42, h * 0.86); s.lineTo(0, h); const e = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, curveSegments: 6 }); e.translate(0, 0, -w / 2); return e; };
  mesh(mould(W, 0.14, 0.022), white, 0, 0, R.z0, -Math.PI / 2); mesh(mould(L, 0.14, 0.022), white, -R.x, 0, zc); mesh(mould(L, 0.14, 0.022), white, R.x, 0, zc, Math.PI);
  const crown = (w) => { const e = mould(w, 0.12, 0.09); e.scale(1, -1, 1); const ix = e.index; if (ix) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i); ix.setX(i, ix.getX(i + 1)); ix.setX(i + 1, a); } return e; };
  void crown;
  // window: frame, glazing bars, bright day outside, a sill, curtains
  const wz = (win.z0 + win.z1) / 2, wy = (win.y0 + win.y1) / 2, ww = win.z1 - win.z0, wh = win.y1 - win.y0;
  const day = new THREE.Mesh(new THREE.PlaneGeometry(ww + 1.4, wh + 1.2).rotateY(Math.PI / 2), new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec2 vUv; void main(){ gl_FragColor = vec4(mix(vec3(0.95, 0.80, 0.64), vec3(1.5, 1.42, 1.3), smoothstep(0.1, 0.7, vUv.y)) * 1.5, 1.); }' })); day.position.set(-R.x - 0.4, wy, wz); g.add(day);
  const bar = (a, b, c, x, y, z) => mesh(new THREE.BoxGeometry(a, b, c), white, x, y, z);
  for (const y of [win.y0, win.y1]) bar(0.09, 0.07, ww + 0.14, -R.x - 0.02, y, wz);
  for (const z of [win.z0, win.z1]) bar(0.09, wh + 0.07, 0.07, -R.x - 0.02, wy, z);
  bar(0.035, wh, 0.035, -R.x - 0.03, wy, wz); for (const k of [1 / 3, 2 / 3]) bar(0.03, 0.028, ww, -R.x - 0.03, win.y0 + wh * k, wz);
  bar(0.2, 0.035, ww + 0.26, -R.x + 0.06, win.y0 - 0.05, wz);
  const curtain = new THREE.MeshStandardMaterial({ color: '#CDB69C', roughness: 0.95, side: THREE.DoubleSide });
  for (const s of [-1, 1]) { const c = new THREE.PlaneGeometry(0.5, 2.36, 60, 24), p = c.attributes.position; for (let i = 0; i < p.count; i++) { const u = p.getX(i) / 0.5 + 0.5, v = p.getY(i) / 2.36 + 0.5; p.setZ(i, 0.035 * Math.sin(u * 40 + 1.5 * Math.sin(v * 3)) * (0.6 + 0.5 * (1 - v)) + 0.01 * Math.sin(u * 90 + v * 6)); } c.computeVertexNormals(); c.rotateY(Math.PI / 2); mesh(c, curtain, -R.x + 0.1, 1.36, wz + s * (ww / 2 + 0.17)); }
  { const rod = new THREE.CylinderGeometry(0.013, 0.013, ww + 1.1, 12).rotateX(Math.PI / 2); mesh(rod, walnut, -R.x + 0.1, 2.56, wz); for (const s of [-1, 1]) mesh(new THREE.SphereGeometry(0.03, 16, 12), walnut, -R.x + 0.1, 2.56, wz + s * (ww / 2 + 0.56)); }
  // a panelled door in the back wall
  { const dx = 0.78, dw = 0.86, dh = 2.08; mesh(new THREE.BoxGeometry(dw, dh, 0.045), oak, dx, dh / 2, R.z0 + 0.03);
    for (const [y, h] of [[0.52, 0.7], [1.5, 0.86]]) for (const s of [-1, 1]) { mesh(new THREE.BoxGeometry(0.3, h, 0.012), oak, dx + s * 0.2, y, R.z0 + 0.056); mesh(new THREE.BoxGeometry(0.24, h - 0.06, 0.012), walnut, dx + s * 0.2, y, R.z0 + 0.06); }
    for (const s of [-1, 1]) mesh(new THREE.BoxGeometry(0.09, dh + 0.09, 0.035), white, dx + s * (dw / 2 + 0.045), (dh + 0.09) / 2, R.z0 + 0.02); mesh(new THREE.BoxGeometry(dw + 0.27, 0.12, 0.045), white, dx, dh + 0.12, R.z0 + 0.024);
    const kn = mesh(new THREE.SphereGeometry(0.028, 20, 14), new THREE.MeshStandardMaterial({ color: '#8A6A4C', metalness: 0.9, roughness: 0.3 }), dx - 0.35, 1.0, R.z0 + 0.1); void kn; }
  // framed prints: brown ink shapes on ivory paper
  const print = (seed) => new THREE.ShaderMaterial({ uniforms: { uS: { value: seed }, uL: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vUv; uniform float uS; void main(){ vec2 q = vUv - .5; vec3 c = vec3(0.62, 0.55, 0.45); float m = step(max(abs(q.x), abs(q.y)), 0.36);
      float hill = smoothstep(0.004, -0.004, q.y - (0.06 * sin(q.x * 9. + uS * 3.) - 0.08 + 0.03 * sin(q.x * 21. + uS))); float h2 = smoothstep(0.004, -0.004, q.y - (0.05 * sin(q.x * 7. + uS * 7.) - 0.2)); float sun = smoothstep(0.072, 0.066, length(q - vec2(0.1 * sin(uS * 5.), 0.14)));
      vec3 a = mix(vec3(0.55, 0.45, 0.34), vec3(0.24, 0.12, 0.07), sun); a = mix(a, vec3(0.27, 0.17, 0.10), hill); a = mix(a, vec3(0.12, 0.065, 0.04), h2); gl_FragColor = vec4(mix(c, a, m) * 0.75, 1.); }` });
  const frame = (w, h, x, y, z, ry, seed) => { const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.y = ry; g.add(f); const add = (geo, m, px, py, pz) => { const q = new THREE.Mesh(geo, m); q.position.set(px, py, pz); q.castShadow = true; f.add(q); };
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(w + 0.05, 0.028, 0.03), walnut, 0, s * h / 2, 0.015); add(new THREE.BoxGeometry(0.028, h + 0.05, 0.03), walnut, s * w / 2, 0, 0.015); } add(new THREE.PlaneGeometry(w, h), print(seed), 0, 0, 0.008); };
  frame(0.62, 0.8, -0.75, 1.72, R.z0 + 0.005, 0, 1.3); frame(0.42, 0.42, -0.1, 1.95, R.z0 + 0.005, 0, 2.2); frame(0.42, 0.42, -0.1, 1.44, R.z0 + 0.005, 0, 3.7);
  // shelves on the right wall with books, bowls
  { const sx = R.x - 0.16, z0 = -2.55, len = 1.5; for (const y of [0.12, 0.52, 0.92, 1.32, 1.72]) mesh(new THREE.BoxGeometry(0.3, 0.028, len), walnut, sx, y, z0 + len / 2); for (const z of [z0, z0 + len]) mesh(new THREE.BoxGeometry(0.3, 1.72, 0.03), walnut, sx, 0.88, z);
    const cols = ['#E8DCC8', '#6B4630', '#8A6246', '#3A2519', '#C9AE90', '#A5805F', '#4F3324', '#D9C6AC'], mats = cols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }));
    for (const y of [0.52, 0.92, 1.32]) { let z = z0 + 0.05; while (z < z0 + len - 0.1) { if (rnd() < 0.12) { z += 0.14; continue; } const w = 0.018 + 0.028 * rnd(), h = 0.2 + 0.12 * rnd(), b = mesh(new THREE.BoxGeometry(0.17 + 0.04 * rnd(), h, w), mats[Math.floor(rnd() * 8)], sx - 0.03, y + 0.014 + h / 2, z + w / 2); if (rnd() < 0.08) { b.rotation.x = 0.16; z += 0.02; } z += w + 0.002; } }
    const bowl = new THREE.LatheGeometry([[0.0, 0], [0.05, 0.0], [0.09, 0.04], [0.115, 0.1], [0.11, 0.1], [0.085, 0.045], [0.0, 0.012]].map((p) => new THREE.Vector2(...p)), 32); mesh(bowl, new THREE.MeshStandardMaterial({ color: '#EDE3D4', roughness: 0.35 }), sx, 1.735, z0 + 0.4);
    const vase = new THREE.LatheGeometry([[0.0, 0], [0.05, 0.0], [0.085, 0.09], [0.07, 0.19], [0.03, 0.25], [0.034, 0.29], [0.028, 0.29], [0.022, 0.25]].map((p) => new THREE.Vector2(...p)), 32); mesh(vase, new THREE.MeshStandardMaterial({ color: '#7A5238', roughness: 0.4 }), sx, 1.735, z0 + 1.0); }
  g.visible = false;
  return { group: g, EU };
}

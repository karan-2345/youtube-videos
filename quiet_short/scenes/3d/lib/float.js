// scenes/3d/lib/float.js -- the room cut open in its building: a thick concrete box, inside it a steel box that hangs on
// coil springs, inside that the wedges, the net and a chair; behind it a city street at night with a bus, cars and lit
// windows. The city shakes the concrete; the springs take up the movement; the inner box stays still.
import * as THREE from 'three';
import { patch, mulberry } from './common.js';
import { SH, SHELL_GLSL, wedgeMaterial } from './chamber.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const F = { x: 3.15, y0: -1.35, y1: 3.65, z0: -3.7, cut: 0.0, wall: 0.42, gap: 0.62 };   // the steel box, the cut plane, concrete, air gap

function concreteMat() {
  return patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 }), { uniforms: SH, vHead: 'varying vec3 vWP, vWN;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: `varying vec3 vWP, vWN; ${SHELL_GLSL}`, frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 p = vWP; float cut = step(0.9, vWN.z) * step(-0.05, p.z);
        // the cut face shows pebbles in cement; the rest is board-marked
        vec2 q = p.xy * 11.; vec2 c = floor(q); float best = 9., id = 0.; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 o = c + vec2(float(a), float(b)); vec2 h = vec2(h21(o), h21(o + 7.3)); float d = length((q - o - 0.2 - 0.6 * h) * vec2(1., 0.8 + 0.5 * h.x)) / (0.26 + 0.3 * h.y); if (d < best) { best = d; id = h.x; } }
        vec3 cem = vec3(0.50, 0.44, 0.375) * (0.8 + 0.35 * vnoise3(p * 26.)) * (0.85 + 0.3 * vnoise3(p * 3.)); vec3 peb = mix(vec3(0.30, 0.21, 0.145), vec3(0.72, 0.64, 0.54), id) * (0.85 + 0.2 * vnoise3(p * 60.));
        vec3 sec = mix(peb, cem, smoothstep(0.86, 1., best)); vec3 brd = cem * 0.8 * (0.9 + 0.12 * step(0.06, fract(p.y * 3.3))) ;
        diffuseColor.rgb = mix(brd, sec, cut); }`, '#include <opaque_fragment>': 'outgoingLight += diffuseColor.rgb * uShellCol * shellAt(vWP, vWN) * 2.6;\n#include <opaque_fragment>' } });
}

/** a building block with lit windows (all in the shader) */
function cityMat() {
  return patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), { uniforms: SH, vHead: 'attribute vec3 aB; varying vec3 vWP, vWN, vB; varying vec3 vOP;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vB = aB; vOP = position;', '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);' },
    fHead: `varying vec3 vWP, vWN, vB, vOP; vec3 gEm = vec3(0.); ${SHELL_GLSL}`, frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 vb = floor(vB * 997. + .5) / 997.; float wall = 1. - step(0.5, abs(vWN.y)); vec2 u = vec2(abs(vWN.x) > 0.5 ? vWP.z : vWP.x, vWP.y); 
        vec2 br = u / vec2(0.42, 0.13); br.x += 0.5 * step(1., mod(br.y, 2.)); vec2 bf = fract(br); float mortar = step(0.05, bf.x) * step(0.13, bf.y); float bt = h21(floor(br) + vb.x);
        vec3 brick = mix(vec3(0.17, 0.085, 0.055), vec3(0.30, 0.165, 0.11), bt) * mix(0.65, 1., mortar); brick = mix(brick, vec3(0.42, 0.355, 0.29) * (0.85 + 0.2 * bt), step(0.6, vb.y));
        vec2 sz = vec2(1.45 + 0.5 * vb.z, 2.5); vec2 w = u / sz + vec2(vb.x * 3.7, 0.12); vec2 id = floor(w), f = fract(w) - .5; float win = step(abs(f.x), 0.24) * step(abs(f.y), 0.30) * wall * step(1.4, vWP.y - 0.);
        float fr = step(abs(f.x), 0.275) * step(abs(f.y), 0.335) * wall; float mun = max(step(abs(f.x), 0.012), step(abs(f.y - 0.02), 0.009)); float lit = step(0.52, h21(id + vb.x * 91.));
        float curt = 0.55 + 0.45 * vnoise(vec2(f.x * 26. + id.x * 9., id.y)); vec3 glow = mix(vec3(1.0, 0.80, 0.60), vec3(1.0, 0.92, 0.82), h21(id + 4.)) * (0.35 + 0.9 * h21(id + 2.)) * curt * (0.6 + 0.5 * smoothstep(-0.3, 0.3, f.y));
        vec3 c = mix(brick, vec3(0.46, 0.40, 0.335), fr); c = mix(c, vec3(0.03, 0.024, 0.02), win); gEm = glow * lit * win * (1. - mun) * 1.1; c = mix(c, vec3(0.10, 0.075, 0.055), win * mun);
        diffuseColor.rgb = c; }`, '#include <opaque_fragment>': 'outgoingLight += gEm; outgoingLight += diffuseColor.rgb * uShellCol * shellAt(vWP, vWN) * 1.6;\n#include <opaque_fragment>' } });
}

function rounded(w, h, d, r) { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 0.12, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.06, bevelOffset: -0.06, bevelSegments: 3, curveSegments: 6 }); g.translate(0, 0, -d / 2 + 0.06); return g; }

function vehicle(kind) {
  const g = new THREE.Group(), body = new THREE.MeshPhysicalMaterial({ color: kind === 'bus' ? '#E6DAC8' : kind === 'car1' ? '#5A3A28' : '#C9B59C', roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const dark = new THREE.MeshStandardMaterial({ color: '#17100C', roughness: 0.35 }), brown = new THREE.MeshStandardMaterial({ color: '#6B4630', roughness: 0.4 }), lit = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.25, 1.0) }), head = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 4.4, 3.6) }), tail = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.12, 0.06) });
  const add = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; g.add(q); return q; };
  const wheel = (x, r, wz) => { for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(r, r, 0.24, 28).rotateX(Math.PI / 2), dark, x, r, s * wz); add(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.26, 20).rotateX(Math.PI / 2), body, x, r, s * wz); } };
  if (kind === 'bus') { add(rounded(10.6, 2.7, 2.5, 0.28), body, 0, 1.75, 0); add(rounded(10.64, 0.42, 2.54, 0.1), brown, 0, 0.95, 0); for (let i = 0; i < 8; i++) add(new THREE.BoxGeometry(1.08, 0.95, 2.56), lit, -4.35 + i * 1.22, 2.12, 0); for (let i = 0; i < 9; i++) add(new THREE.BoxGeometry(0.1, 1.0, 2.6), dark, -4.95 + i * 1.22, 2.12, 0);
    for (let i = 0; i < 14; i++) add(new THREE.SphereGeometry(0.14, 12, 10), dark, -4.2 + i * 0.66 + 0.1 * Math.sin(i * 5), 1.86, 1.0 * (i % 2 ? 1 : 0.4)); wheel(-3.4, 0.5, 1.12); wheel(3.3, 0.5, 1.12); for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.15, 14, 10), head, 5.3, 0.85, s * 0.9); add(new THREE.BoxGeometry(0.05, 0.22, 0.16), tail, -5.32, 1.0, s * 1.0); } }
  else { const s = new THREE.Shape(); [[-2.15, 0.35], [-2.2, 0.85], [-1.9, 0.98], [-1.35, 1.02], [-0.8, 1.46], [0.55, 1.46], [1.2, 1.0], [2.0, 0.88], [2.18, 0.7], [2.15, 0.35]].forEach((p, i) => (i ? s.lineTo(...p) : s.moveTo(...p))); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.06, bevelSegments: 3 }); e.translate(0, 0, -0.75); add(e, body, 0, 0, 0);
    const w = new THREE.Shape(); [[-1.2, 1.03], [-0.76, 1.38], [0.5, 1.38], [1.02, 1.03]].forEach((p, i) => (i ? w.lineTo(...p) : w.moveTo(...p))); w.closePath(); const we = new THREE.ExtrudeGeometry(w, { depth: 1.74, bevelEnabled: false }); we.translate(0, 0, -0.87); add(we, dark, 0, 0, 0); wheel(-1.35, 0.33, 0.78); wheel(1.35, 0.33, 0.78); for (const q of [-1, 1]) { add(new THREE.SphereGeometry(0.1, 12, 10), head, 2.18, 0.7, q * 0.6); add(new THREE.BoxGeometry(0.05, 0.12, 0.22), tail, -2.25, 0.8, q * 0.6); } }
  return g;
}

export function buildFloat({ chairGeo } = {}) {
  void chairGeo;
  const g = new THREE.Group(), r = mulberry(31), shake = new THREE.Group(), hung = new THREE.Group(); g.add(shake, hung);
  const conc = concreteMat(), steel = new THREE.MeshStandardMaterial({ color: '#A89684', roughness: 0.42, metalness: 0.75 }), dark = new THREE.MeshStandardMaterial({ color: '#33241A', roughness: 0.5, metalness: 0.4 });
  const box = (p, w, h, d, x, y, z, m) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; p.add(q); return q; };
  // the concrete: floor slab, roof, two walls, a back (its cut faces at z = 0)
  const X = F.x + F.gap, Y0 = F.y0 - 1.05, Y1 = F.y1 + F.gap, W = F.wall, D = -F.z0 + 1.1, zc = -D / 2;
  box(shake, 2 * (X + W), W * 1.25, D, 0, Y0 - W * 0.625, zc, conc); box(shake, 2 * (X + W), W, D, 0, Y1 + W / 2, zc, conc);
  for (const s of [-1, 1]) box(shake, W, Y1 - Y0, D, s * (X + W / 2), (Y0 + Y1) / 2, zc, conc);
  box(shake, 2 * X, Y1 - Y0, W, 0, (Y0 + Y1) / 2, -D + W / 2, conc);
  // the steel box, double-skinned
  const T = 0.1; for (const o of [0, 0.17]) { const x = F.x + o, a = F.y0 - o, b = F.y1 + o, d = -F.z0 + o;
    box(hung, 2 * x + T, T * 0.6, d, 0, a, -d / 2, steel); box(hung, 2 * x + T, T * 0.6, d, 0, b, -d / 2, steel); for (const s of [-1, 1]) box(hung, T * 0.6, b - a, d, s * x, (a + b) / 2, -d / 2, steel); }
  box(hung, 2 * F.x, F.y1 - F.y0, 0.08, 0, (F.y0 + F.y1) / 2, F.z0 - 0.1, steel);
  for (const s of [-1, 1]) { box(hung, 2 * F.x + 0.9, 0.26, 0.2, 0, F.y0 - 0.34, s < 0 ? -0.35 : -2.9, dark); }
  // wedges inside, end faces at the cut
  const wm = wedgeMaterial(), one = (() => { const s = new THREE.Shape(); s.moveTo(-0.0955, 0); s.lineTo(0.0955, 0); s.lineTo(0.0955, 0.16); s.lineTo(0.008, 0.89); s.lineTo(-0.008, 0.89); s.lineTo(-0.0955, 0.16); s.closePath(); const e = new THREE.ExtrudeGeometry(s, { depth: 0.585, bevelEnabled: false }); e.deleteAttribute('uv'); e.translate(0, 0, -0.29); return e; })();
  const mod = mergeGeometries([-0.2, 0, 0.2].map((x) => one.clone().translate(x, 0, 0)));
  const mats = [], B = (ux, uy, uz, p, tw) => { const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(...ux), new THREE.Vector3(...uy), new THREE.Vector3(...uz)).setPosition(...p); if (tw) M.multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)); mats.push(M); };
  const nx = 10, nz = 6, ny = 8, x0 = -3.0, y0 = F.y0 + 0.1;
  for (let k = 0; k < nz; k++) { const z = -0.3 - k * 0.6; for (let i = 0; i < nx; i++) { const x = x0 + 0.3 + i * 0.6; if (x > -2.2 && x < 2.2) { B([1, 0, 0], [0, 1, 0], [0, 0, 1], [x, y0, z], (i + k) % 2); B([1, 0, 0], [0, -1, 0], [0, 0, -1], [x, F.y1 - 0.1, z], (i + k + 1) % 2); } }
    for (let j = 0; j < ny; j++) { const y = y0 + 0.3 + j * 0.6; B([0, 0, -1], [1, 0, 0], [0, -1, 0], [-F.x + 0.1, y, z], (j + k) % 2); B([0, 0, 1], [-1, 0, 0], [0, -1, 0], [F.x - 0.1, y, z], (j + k) % 2); } }
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) B([1, 0, 0], [0, 0, 1], [0, -1, 0], [x0 + 0.3 + i * 0.6, y0 + 0.3 + j * 0.6, F.z0], (i + j) % 2);
  const wi = new THREE.InstancedMesh(mod, wm, mats.length), av = new Float32Array(mats.length * 2); mats.forEach((M, i) => { wi.setMatrixAt(i, M); av[i * 2] = r(); }); mod.setAttribute('aVar', new THREE.InstancedBufferAttribute(av, 2)); wi.castShadow = wi.receiveShadow = true; wi.frustumCulled = false; hung.add(wi);
  // springs under the box: real helices, with plates
  const springs = [], sg = (() => { const pts = [], n = 6.5; for (let i = 0; i <= 200; i++) { const a = i / 200 * n * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * 0.17, i / 200, Math.sin(a) * 0.17)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 420, 0.032, 10); })();
  const spM = new THREE.MeshPhysicalMaterial({ color: '#E7D9C6', roughness: 0.3, metalness: 0.55, clearcoat: 0.5 });
  const H0 = F.y0 - 0.47 - Y0;
  for (const x of [-2.9, -1.45, 0, 1.45, 2.9]) for (const z of [-0.35, -2.9]) { const s = new THREE.Mesh(sg, spM); s.position.set(x, Y0 + 0.03, z); s.castShadow = true; g.add(s); springs.push(s); box(shake, 0.52, 0.05, 0.5, x, Y0 + 0.025, z, dark); box(hung, 0.52, 0.05, 0.5, x, F.y0 - 0.47, z, dark); }
  // ground, road, pavements
  const GY = Y0 + 1.6, ground = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75 }), { uniforms: SH, vHead: 'varying vec3 vWP, vWN;', vert: { '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);' }, fHead: `varying vec3 vWP, vWN; ${SHELL_GLSL}`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
      { vec3 p = vWP; float road = step(abs(p.z + 11.2), 4.); float n = vnoise(p.xz * 9.), g2 = vnoise(p.xz * 70.); vec3 asp = vec3(0.085, 0.070, 0.058) * (0.7 + 0.35 * n + 0.35 * g2); vec3 pav = vec3(0.33, 0.28, 0.225) * (0.75 + 0.25 * n) * (0.93 + 0.1 * g2); vec2 t = fract(p.xz / 1.1); pav *= 0.7 + 0.3 * step(0.03, t.x) * step(0.03, t.y);
        float ln = step(abs(p.z + 11.2), 0.08) * step(0.4, fract(p.x / 3.2)); asp = mix(asp, vec3(0.75, 0.68, 0.58), ln); vec3 c = mix(pav, asp, road);
        if (vWN.y < 0.5) { float st = vnoise3(p * 2.2) * 0.5 + 0.3 * vnoise3(p * 9.) + 0.2 * vnoise3(p * 40.); float dep = 1.3 - p.y; float lay = dep + 0.22 * vnoise(vec2(p.x * 0.7, 2.)) + 0.06 * vnoise(vec2(p.x * 4., 5.));
          c = mix(vec3(0.085, 0.052, 0.032), vec3(0.20, 0.125, 0.078), smoothstep(0.35, 1.0, lay)); c = mix(c, vec3(0.27, 0.185, 0.125), smoothstep(3.3, 3.7, lay)); c *= 0.66 + 0.68 * st;
          // stones, few near the top and more below
          vec2 q = p.xy * 2.6; vec2 k = floor(q); float best = 9., id = 0.; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 o = k + vec2(float(a), float(b)); vec2 h = vec2(h21(o), h21(o + 7.3)); if (h.x > 0.18 + 0.3 * smoothstep(0.5, 4., lay)) continue; float dd = length((q - o - 0.2 - 0.6 * h.yx) * vec2(1., 1.3 + 0.5 * h.y)) / (0.14 + 0.24 * fract(h.y * 7.)); if (dd < best) { best = dd; id = h.y; } }
          c = mix(mix(vec3(0.24, 0.18, 0.135), vec3(0.46, 0.38, 0.30), id) * (0.75 + 0.4 * vnoise3(p * 12.)), c, smoothstep(0.9, 1.02, best + 0.1 * vnoise3(p * 9.))); c *= 0.75 + 0.25 * smoothstep(1., 1.4, best + step(best, 0.95)); }
        diffuseColor.rgb = c; }`, '#include <opaque_fragment>': 'outgoingLight += (diffuseColor.rgb + 0.05) * uShellCol * shellAt(vWP, vWN) * 2.4;\n#include <opaque_fragment>' } });
  for (const s of [-1, 1]) { const w = 20; box(g, w, 16, 7, s * (X + W + w / 2), GY - 8, -3.5, ground); }
  box(g, 60, 16, 40, 0, GY - 8, -5.0 - 20.0 + 0.2, ground);
  box(g, 60, 16, 6, 0, Y0 - W * 1.25 - 8, -3, ground);
  // the city behind
  const cm = cityMat(); let x = -24; const blocks = [];
  for (let row = 0; row < 2; row++) { x = -26 + row * 2; while (x < 26) { const w = 4 + 4.5 * r(), h = (row ? 20 : 9) + 13 * r() * (row ? 1.6 : 1), d = 7, b = new THREE.BoxGeometry(w - 0.12, h, d); const k = b.attributes.position.count, a = new Float32Array(k * 3), s1 = r() * 10, s2 = r(), s3 = r(); for (let i = 0; i < k; i++) a.set([s1, s2, s3], i * 3); b.setAttribute('aB', new THREE.BufferAttribute(a, 3)); b.translate(x + w / 2, GY + h / 2, (row ? -30 : -20.5) - d / 2 + r() * 0.8); blocks.push(b);
      if (!row) { const c = new THREE.BoxGeometry(w + 0.1, 0.4, d + 0.5), n = c.attributes.position.count; c.setAttribute('aB', new THREE.BufferAttribute(new Float32Array(n * 3).fill(0.9), 3)); c.translate(x + w / 2, GY + h, -20.5 - d / 2 + 0.2); blocks.push(c); } x += w; } }
  const city = new THREE.Mesh(mergeGeometries(blocks), cm); city.receiveShadow = true; g.add(city);
  // street lamps
  const lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 3.8, 3.0) }); for (let i = -4; i <= 4; i++) { const lx = i * 5.6 + 1.2; box(g, 0.1, 4.6, 0.1, lx, GY + 2.3, -6.7, dark); box(g, 0.08, 0.08, 1.1, lx, GY + 4.6, -7.2, dark); const b = new THREE.Mesh(new THREE.SphereGeometry(0.17, 18, 14), lampM); b.position.set(lx, GY + 4.45, -7.7); g.add(b); }
  const skyM = new THREE.Mesh(new THREE.PlaneGeometry(160, 90), new THREE.ShaderMaterial({ depthWrite: false, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 vUv; void main(){ vec3 c = mix(vec3(0.20, 0.115, 0.07), vec3(0.018, 0.012, 0.010), smoothstep(0.42, 0.78, vUv.y)); gl_FragColor = vec4(c, 1.); }' })); skyM.position.set(0, 8, -55); g.add(skyM);
  const bus = vehicle('bus'), cars = [vehicle('car1'), vehicle('car2'), vehicle('car1')]; g.add(bus, ...cars);
  g.visible = false;
  // the city's noise drawn in the cut plane: fronts roll in from both sides and above, and die inside the concrete
  const NU = { uT: { value: 0 }, uA: { value: 0 }, uBox: { value: new THREE.Vector4(X + W, Y0 - W * 1.25, Y1 + W, W) }, uGY: { value: GY } };
  const noise = new THREE.Mesh(new THREE.PlaneGeometry(40, 26), new THREE.ShaderMaterial({ uniforms: NU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vP; void main(){ vP = (modelMatrix * vec4(position, 1.)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform float uT, uA, uGY; uniform vec4 uBox; float hn(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float front(vec2 s, float ph, float wl, float sp){ float r = length(vP - s), x = (r - uT * sp) / wl + ph, k = floor(x), f = fract(x) - .5; float a = 0.35 + 0.65 * hn(vec2(k, ph * 9.)); return exp(-f * f * 120.) * a * exp(-r * 0.16) * smoothstep(0.1, 0.6, r); }
      void main(){ float ins = min(uBox.x - abs(vP.x), min(vP.y - uBox.y, uBox.z - vP.y));       // depth inside the outer face of the concrete
        float stop = ins > 0. ? exp(-ins * ins * 90.) * step(ins, uBox.w) : 1.; float air = smoothstep(uGY - 0.02, uGY + 0.05, vP.y); float soil = 0.10;
        float side = smoothstep(-1.6, 1.6, vP.x); float w = front(vec2(-6.6, uGY + 1.0), 0., 0.95, 3.2) * (1. - side) + front(vec2(6.6, uGY + 1.0), 0.37, 0.95, 3.2) * side;
        float hit = ins > 0. ? 1. : exp(ins * 6.) * 0.35; vec3 c = mix(vec3(1., 0.90, 0.78), vec3(1.0, 0.55, 0.30), clamp(ins * 6., 0., 1.));
        gl_FragColor = vec4(c * w * (1. + hit) * stop * mix(soil, 1., air) * uA, 1.); }` }));
  noise.position.set(0, 6, 0.09); noise.renderOrder = 20; g.add(noise);
  const dim = wm.userData.U;
  return { group: g, noise: NU, shake, hung, bus, cars, GY, wedgeU: dim, H0,
    /** u = how far the building moved this instant (m); the box stays */
    set(sx, sy) { shake.position.set(sx, sy, 0); for (const s of springs) { s.scale.set(1, H0 - sy - 0.03, 1); s.position.y = Y0 + 0.03 + sy; s.rotation.z = -sx * 1.2; } } };
}

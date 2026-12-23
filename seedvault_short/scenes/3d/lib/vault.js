// scenes/3d/lib/vault.js -- the inside of the vault, in the plan of tools/layout.py (assets/layout.json):
//   the concrete entrance passage, the corrugated-steel and sprayed-concrete tunnel, the frost-covered door, the storage
//   hall with its racks and 3,113 boxes (seven kinds of box, labels from 24 countries), coolers, ice on everything.
// All of it is lit by the baked light (gi.js). uCut slices it open along x for the cutaway.
import * as THREE from 'three';
import { mulberry, fbm as jfbm, vnoise as jvn } from './common.js';
import { giMat, IU } from './gi.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
/** merge plain geometries (position, normal, uv and an optional per-part float `k`) */
export function merge(list) {
  let n = 0; const L = list.map(([g, k = 0]) => [g.index ? g.toNonIndexed() : g, k]); for (const [g] of L) n += g.attributes.position.count;
  const p = new Float32Array(n * 3), q = new Float32Array(n * 3), u = new Float32Array(n * 2), a = new Float32Array(n); let o = 0;
  for (const [g, k] of L) { const c = g.attributes.position.count; p.set(g.attributes.position.array, o * 3); q.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) u.set(g.attributes.uv.array, o * 2); a.fill(k, o, o + c); o += c; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.BufferAttribute(q, 3)); out.setAttribute('uv', new THREE.BufferAttribute(u, 2)); out.setAttribute('k', new THREE.BufferAttribute(a, 1)); return out;
}
export const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(1, 1, 1))); return g; };
/** a box with chamfered edges */
export function chamfer(w, h, d, c, taper = 0) {
  const s = new THREE.Shape(), a = w / 2 - c, b = h / 2 - c; s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.lineTo(-a, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * c, bevelEnabled: true, bevelThickness: c, bevelSize: c, bevelSegments: 1, steps: 1 }); g.translate(0, 0, -(d - 2 * c) / 2);
  if (taper) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 - taper * (0.5 - p.getY(i) / h); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } g.computeVertexNormals(); }
  return g;
}
/** a surface swept along z: prof(u, z) -> [x, y]; faces look inwards */
function sweep(zs, nu, prof) {
  const nz = zs.length, p = new Float32Array(nz * (nu + 1) * 3), uv = new Float32Array(nz * (nu + 1) * 2), idx = [];
  for (let i = 0; i < nz; i++) for (let j = 0; j <= nu; j++) { const [x, y, z] = prof(j / nu, zs[i]), k = i * (nu + 1) + j; p.set([x, y, z ?? zs[i]], k * 3); uv.set([j / nu, zs[i]], k * 2); }
  for (let i = 0; i + 1 < nz; i++) for (let j = 0; j < nu; j++) { const a = i * (nu + 1) + j, b = a + 1, c = a + nu + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const range = (a, b, step) => { const n = Math.max(1, Math.ceil(Math.abs(b - a) / step)); return Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n); };

export async function labelAtlas(list) {
  await document.fonts.load('700 60px Gelasio');
  const cv = document.createElement('canvas'), cw = 512, ch = 300; cv.width = cw * 4; cv.height = ch * 6; const g = cv.getContext('2d'), r = mulberry(5);
  const crops = ['WHEAT', 'RICE', 'BARLEY', 'MAIZE', 'BEANS', 'SORGHUM', 'CHICKPEA', 'POTATO', 'LENTIL', 'MILLET', 'PEA', 'OATS'];
  list.forEach((c, i) => { const x = (i % 4) * cw, y = Math.floor(i / 4) * ch; g.save(); g.translate(x, y); g.fillStyle = '#EFE8DB'; g.fillRect(0, 0, cw, ch); g.fillStyle = '#4A2C18'; g.fillRect(0, 0, cw, 26);
    g.fillStyle = '#22150D'; g.textAlign = 'left'; g.font = '700 72px Gelasio'; const w = g.measureText(c).width; if (w > 440) g.font = `700 ${Math.floor(72 * 440 / w)}px Gelasio`; g.fillText(c, 34, 112); g.font = '700 40px Gelasio'; g.fillStyle = '#5A4230'; g.fillText({ SYRIA: 'CHICKPEA', LEBANON: 'LENTIL', MOROCCO: 'BARLEY' }[c] || crops[i % crops.length], 34, 164);
    g.fillStyle = '#17100B'; let bx = 34; while (bx < 330) { const bw = 2 + Math.floor(r() * 7); g.fillRect(bx, 190, bw, 76); bx += bw + 2 + Math.floor(r() * 6); } g.font = '700 34px Gelasio'; g.fillText(String(100 + Math.floor(r() * 890)), 390, 258);
    g.strokeStyle = 'rgba(60,40,25,.35)'; g.lineWidth = 4; g.strokeRect(2, 2, cw - 4, ch - 4); g.restore(); });
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}

// ---- box looks: shared by the instanced boxes and the one that gets carried
export const BOX_HEAD = `
  uniform sampler2D uLab;
  vec3 boxAlb(float st, vec3 o, float k, float rnd, out float ro, out float f0){
    ro = .5; f0 = .04; vec3 c;
    if (st < .5) c = vec3(.030, .028, .027); else if (st < 1.5) c = vec3(.24, .235, .225); else if (st < 2.5) c = vec3(.60, .57, .52);
    else if (st < 3.5) { c = vec3(.40, .255, .145) * (.86 + .22 * vnoise3(o * vec3(9., 60., 60.))); ro = .92; }
    else if (st < 4.5) { float pl = fract(o.y * 11.) ; float gr = vnoise3(vec3(o.x * 6., o.y * 90., o.z * 6.)) ; c = mix(vec3(.30, .165, .080), vec3(.47, .29, .155), gr) * (pl < .06 ? .35 : 1.); ro = .8; }
    else if (st < 5.5) c = vec3(.175, .052, .030); else c = vec3(.10, .115, .066);
    if (k > .5 && k < 1.5) c *= st > 2.6 && st < 4.4 ? .94 : 1.18;
    return c * (.88 + .24 * rnd); }`;
export const BOX_SURF = (st, k, rnd, land) => `
        float ro, f0; vec3 o = vO; S.alb = boxAlb(${st}, o + ${rnd} * 3.7, ${k}, ${rnd}, ro, f0); S.rough = ro; S.f0 = f0;
        if (${k} > 1.5) { float c = floor(${land} + .5); vec2 u = vec2(vUv.x, vUv.y); vec4 tx = texture2D(uLab, (vec2(mod(c, 4.), 5. - floor(c / 4.)) + u) / vec2(4., 6.)); S.alb = tx.rgb * .86; S.rough = .7; }
        else { float rib = ${st} < 2.5 || ${st} > 4.5 ? smoothstep(.30, .5, abs(fract(o.z * 9.) - .5)) * step(abs(o.y), .09) : 0.; S.n = bump(S.n, rib * .004 + vnoise3(o * 60.) * .0006); S.alb *= 1. - rib * .25; }`;
export function boxGeometry() {
  // the label (k = 2) is on the +x side
  const body = chamfer(0.57, 0.225, 0.37, 0.012, 0.05); body.translate(0, -0.022, 0); const lid = chamfer(0.60, 0.05, 0.40, 0.012); lid.translate(0, 0.114, 0);
  const lab = new THREE.PlaneGeometry(0.235, 0.138); lab.rotateY(Math.PI / 2); lab.translate(0.2835, -0.018, 0.0);
  return merge([[body, 0], [lid, 1], [lab, 2]]);
}

export async function buildVault(L, giT, giH) {
  const inner = new THREE.Group(), tunnel = new THREE.Group(), hall = new THREE.Group(); inner.add(tunnel, hall);
  const T = L.tun, H = L.hall, Pt = L.portal, rowsT = [[0, 4.22, 5, -11, 0.68]], rowsH = [[0, 5.62, 3.05, L.hallLamps[0], 0.75], [3.05, 4.72, 3.05, L.hallLamps[0], 0.75], [-3.05, 4.72, 3.05, L.hallLamps[0], 0.75]];
  const lab = await labelAtlas(L.countries);
  const add = (g, geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; g.add(m); return m; };
  const FR = 'float deep = smoothstep(-14., -56., vP.z);';

  // ---------------------------------------------------------------- the entrance passage and the tunnel
  let endWall; const conc = `float h = vnoise3(vP * vec3(1.3, 1.3, 1.3)) * .5 + vnoise3(vP * 6.) * .25; float brd = smoothstep(.02, .0, abs(fract(vP.y * 3.4) - .5) - .485); S.alb = vec3(.47, .44, .405) * (.72 + .5 * h); S.alb *= 1. - .3 * smoothstep(.55, .8, vnoise(vec2(vP.z * 1.7, vP.y * .35)));
        S.n = bump(S.n, vnoise3(vP * 40.) * .0016 - brd * .004 + h * .006); S.alb *= 1. - brd * .3; S.rough = .85;`;
  const passGeo = sweep(range(Pt.z1, Pt.z0, 0.7), 3, (u, z) => [[-Pt.hw, 0], [-Pt.hw, Pt.h], [Pt.hw, Pt.h], [Pt.hw, 0]][Math.round(u * 3)]);
  add(tunnel, passGeo.toNonIndexed(), giMat(giT, { surf: conc, side: THREE.DoubleSide, rows: rowsT })).geometry.computeVertexNormals();
  const a0 = Math.asin(-T.cy / T.r), ringP = (u, z, dr) => { const a = Math.PI - a0 + (a0 * 2 - Math.PI) * u; const r = T.r + dr; return [Math.cos(a) * r, Math.max(0, T.cy + Math.sin(a) * r)]; };
  const steel = add(tunnel, sweep(range(-8, -34, 0.0417), 56, (u, z) => ringP(u, z, 0.032 * Math.sin(z * Math.PI * 2 / 0.25))), giMat(giT, { rows: rowsT, side: THREE.DoubleSide, surf: `${FR}
        float ang = atan(vP.y - 1.95, vP.x), arc = ang * 2.55; float cor = .5 + .5 * sin(vP.z * 25.1327); float sp = vnoise3(vP * 38.) * .55 + vnoise3(vP * 13.) * .45;
        S.alb = vec3(.44, .43, .41) * (.72 + .5 * sp); S.f0 = .30; S.rough = .40 + .2 * sp;
        float seam = smoothstep(.035, .02, abs(mod(vP.z + 1.25, 2.5) - 1.25)); float bolt = smoothstep(.034, .022, length(vec2(mod(arc + .2, .4) - .2, mod(vP.z + 1.16, 2.5) - 1.25)));
        float rust = smoothstep(.50, .82, vnoise(vec2(arc * 5., vP.z * .8)) * .65 + .4 * vnoise3(vP * 3.)) * (.35 + .65 * smoothstep(.4, .0, abs(mod(vP.z + 1.25, 2.5) - 1.25)));
        S.alb = mix(S.alb, vec3(.20, .092, .042) * (.7 + .6 * sp), rust * .75); S.f0 = mix(S.f0, .04, rust); S.rough = mix(S.rough, .9, rust); S.alb *= 1. - .35 * seam; S.alb = mix(S.alb, vec3(.5), bolt * .6); S.n = bump(S.n, bolt * .012 + seam * .004);
        S.ao *= .62 + .38 * cor; float fr = hoar(vP, .12 + .5 * deep) * uFrost; S.alb = mix(S.alb, vec3(.82, .82, .83), fr * .9); S.f0 = mix(S.f0, .04, fr); S.rough = mix(S.rough, .9, fr);` }));
  const rockR = (u, z) => { const w = Math.min(1, (z + 58) / 2, 1) * Math.min(1, (-34 - z) / 0.6 + 0.15), a = u * 9; return 0.10 + 0.17 * w * (jfbm(a + 4, z * 0.9 + 60, 4) - 0.5) * 2 + 0.03 * w * (jvn(a * 6, z * 5) - 0.5); };
  add(tunnel, sweep(range(-34, -58, 0.13), 84, (u, z) => ringP(u, z, rockR(u, z))), giMat(giT, { rows: rowsT, side: THREE.DoubleSide, surf: `${FR}
        float n1 = vnoise3(vP * 5.) * .5 + vnoise3(vP * 17.) * .3 + vnoise3(vP * 49.) * .2; S.alb = mix(vec3(.40, .365, .325), vec3(.60, .565, .52), n1); S.n = bump(S.n, n1 * .035); S.rough = .9;
        S.alb = mix(S.alb, vec3(.27, .18, .115), .5 * smoothstep(.6, .85, vnoise3(vP * vec3(1.1, .5, 1.1))));
        float fr = hoar(vP, .22 + .62 * deep) * uFrost; S.alb = mix(S.alb, vec3(.86, .86, .87), fr); S.n = bump(S.n, fr * vnoise3(vP * 90.) * .006);
        S.em += vec3(1., .96, .9) * pow(h31(floor(vP * 130.) + floor(V * 6.)), 420.) * fr * 2.2 * smoothstep(14., 2., dist) * giE_l;`.replace('* giE_l', '') }));
  // the rebuilt, watertight lining: smooth concrete rings that slide in (uRing = how far along -z they reach)
  const lining = add(tunnel, sweep(range(-8, -34, 0.5), 64, (u) => ringP(u, 0, -0.17)), giMat(giT, { rows: rowsT, side: THREE.DoubleSide, surf: `if (-vP.z > uRing) discard;
        float jz = abs(mod(vP.z + 1., 2.) - 1.), arc = atan(vP.y - 1.95, vP.x) * 2.4, js = abs(mod(arc + .9, 1.8) - .9); float jn = max(smoothstep(.022, .008, jz), smoothstep(.018, .006, js));
        S.alb = vec3(.66, .635, .60) * (.86 + .22 * vnoise3(vP * 3.) + .06 * vnoise3(vP * 40.)); S.alb *= 1. - .72 * jn; S.n = bump(S.n, -jn * .012); S.rough = .55; float nw = smoothstep(.5, .0, uRing + vP.z); S.alb = mix(S.alb, vec3(.80, .78, .74), nw * .6);
        float bh = smoothstep(.07, .05, length(vec2(abs(mod(vP.z + 1., 2.) - 1.) - .55, js - .55))); S.alb *= 1. - .6 * bh; S.n = bump(S.n, -bh * .02);` }));
  lining.visible = false;
  // floor: slabs, tyre marks, ice film
  const floorS = (hall_) => `float sl = min(abs(mod(vP.z, 3.) - 1.5) - 1.488, 0.); float j = smoothstep(.014, .004, 1.5 - abs(mod(vP.z, 3.) - 1.5));
        float n = vnoise(vP.xz * 2.1) * .6 + vnoise(vP.xz * 11.) * .4; S.alb = ${hall_ ? 'vec3(.325, .310, .290)' : 'vec3(.285, .285, .280)'} * (.66 + .56 * n + .12 * vnoise(vP.xz * 47.)); float tr = smoothstep(.20, .05, abs(abs(vP.x) - .62)) * (.4 + .6 * vnoise(vec2(vP.x * 9., vP.z * .6))); S.alb *= 1. - .34 * tr;
        S.rough = .55 - .22 * n; { float ck = abs(vnoise(vP.xz * 1.35 + 4.) + .22 * vnoise(vP.xz * 7.) - .61); S.alb *= 1. - .34 * smoothstep(.006, .0, ck) * smoothstep(.55, .7, vnoise(vP.xz * .7 + 9.)); S.alb *= 1. - .16 * smoothstep(.62, .8, vnoise(vP.xz * 23.)); } S.alb *= 1. - j * .6; S.n = bump(S.n, vnoise(vP.xz * 60.) * .0012 - j * .004);
        float ed = ${hall_ ? 'smoothstep(1.2, 2.3, abs(vP.x)) * .4 + .24' : 'smoothstep(.7, 1.7, abs(vP.x)) * (.25 + .55 * smoothstep(-10., -50., vP.z))'}; float fr = hoar(vec3(vP.xz, 1.) * 1.1, ed) * uFrost; S.alb = mix(S.alb, vec3(.83, .83, .84), fr * .92); S.rough = mix(S.rough, .92, fr);`;
  add(tunnel, new THREE.PlaneGeometry(3.6, 64).rotateX(-Math.PI / 2).translate(0, 0.004, -26.4), giMat(giT, { rows: rowsT, surf: floorS(false) }));

  // pipes, cable tray, lamps
  const metal = `S.alb = mix(vec3(.46, .45, .43), vec3(.62, .60, .57), vK.x); S.f0 = .35; S.rough = .42; if (vK.x > 1.5) { S.alb = vec3(.035); S.f0 = .04; S.rough = .6; } if (vK.x > 2.5) { S.alb = vec3(.33, .13, .06); S.f0 = .04; S.rough = .45; }
        float fr = hoar(vP, .18 + .45 * smoothstep(-10., -50., vP.z) + .25 * max(S.n.y, 0.)) * uFrost; S.alb = mix(S.alb, vec3(.86), fr); S.rough = mix(S.rough, .9, fr); S.f0 = mix(S.f0, .04, fr);`;
  const kv = { vhead: 'attribute float k; varying vec2 vK;', vert: 'vK = vec2(k, 0.);', head: 'varying vec2 vK;' };
  { const G = []; const tubeZ = (x, y, r, k, z0 = -7.5, z1 = -57.9) => { const g = new THREE.CylinderGeometry(r, r, z0 - z1, 14, 1, true); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); G.push([g, k]); };
    tubeZ(-1.72, 3.42, 0.115, 1); tubeZ(-2.0, 3.12, 0.075, 1); tubeZ(1.96, 2.9, 0.05, 3);
    for (let z = -9; z > -57.5; z -= 2.5) { for (const [x, y, r] of [[-1.72, 3.42, 0.135], [-2.0, 3.12, 0.092], [1.96, 2.9, 0.066]]) { const g = new THREE.CylinderGeometry(r, r, 0.06, 14); g.rotateX(Math.PI / 2); g.translate(x, y, z); G.push([g, 0]); } G.push([at(new THREE.BoxGeometry(0.035, 0.6, 0.05), -2.06, 3.5, z, 0, 0, -0.62), 0]); G.push([at(new THREE.BoxGeometry(0.42, 0.03, 0.05), 1.66, 3.52, z, 0, 0, -0.5), 0]); }
    // the tray with its cables
    G.push([at(new THREE.BoxGeometry(0.42, 0.02, 50.4), 1.6, 3.56, -32.7, 0, 0, -0.5), 0]); for (const s of [-1, 1]) G.push([at(new THREE.BoxGeometry(0.018, 0.09, 50.4), 1.6 + s * 0.18, 3.60 - s * 0.1, -32.7, 0, 0, -0.5), 0]);
    for (let i = 0; i < 6; i++) { const g = new THREE.CylinderGeometry(0.016 + 0.006 * (i % 3), 0.016 + 0.006 * (i % 3), 50.4, 6, 1, true); g.rotateX(Math.PI / 2); g.translate(1.46 + i * 0.05, 3.665 - i * 0.027, -32.7); G.push([g, 2]); }
    add(tunnel, merge(G), giMat(giT, { ...kv, rows: rowsT, surf: metal, side: THREE.DoubleSide })); }
  const lampMat = (gi) => giMat(gi, { ...kv, surf: `if (vK.x < .5) { S.alb = vec3(.6); } else { S.alb = vec3(0.); float o = step(.5, onAt(vP.z)); S.em = vec3(1., .955, .88) * mix(.03, 9.5, smoothstep(uDark - .4, uDark + .4, -vP.z)); }` });
  const lamps = (rows) => { const G = []; for (const [x, y, z, h] of rows) { G.push([at(new THREE.BoxGeometry(0.17, 0.07, h * 2 + 0.12), x, y + 0.085, z), 0]); for (const s of [-1, 1]) { const g = new THREE.CylinderGeometry(0.021, 0.021, h * 2, 10); g.rotateX(Math.PI / 2); g.translate(x + s * 0.045, y + 0.02, z); G.push([g, 1]); } } return merge(G); };
  add(tunnel, lamps([...L.tunLamps.map((z) => [0, 4.22, z, 0.68]), [0, 2.9, -1.5, 0.68]]), lampMat(giT));

  // ---------------------------------------------------------------- the frosted door at the end
  const dz = L.door.z, wallS = (gi, z, flip) => { const s = new THREE.Shape(); if (flip) { s.moveTo(-H.hw, 0); s.lineTo(H.hw, 0); for (let i = 0; i <= 40; i++) { const x = H.hw - 2 * H.hw * i / 40; s.lineTo(x, H.wall + H.crown * Math.sqrt(Math.max(0, 1 - (x / H.hw) ** 2))); } } else { s.absarc(0, T.cy, T.r + 0.3, a0, Math.PI - a0, false); }
    const h = new THREE.Path(); h.moveTo(-L.door.hw, 0.001); h.lineTo(-L.door.hw, L.door.h); h.lineTo(L.door.hw, L.door.h); h.lineTo(L.door.hw, 0.001); h.lineTo(-L.door.hw, 0.001); s.holes.push(h); const g = new THREE.ShapeGeometry(s, 24); g.translate(0, 0, z); return g; };
  const iceWall = `float n1 = vnoise3(vP * 4.) * .6 + vnoise3(vP * 21.) * .4; S.alb = mix(vec3(.46, .43, .39), vec3(.64, .61, .57), n1); S.n = bump(S.n, n1 * .02); float dd = length(max(abs(vP.xy - vec2(0., 1.25)) - vec2(1.25, 1.25), 0.)); float fr = hoar(vP, .45 + .55 * exp(-dd * 2.2)) * uFrost; S.alb = mix(S.alb, vec3(.90, .90, .91), fr); S.n = bump(S.n, fr * (vnoise3(vP * 45.) * .012 + vnoise3(vP * 13.) * .02));`;
  // the end wall round the entrance passage, seen from inside
  { const s = new THREE.Shape(); s.absarc(0, T.cy, T.r + 0.12, 0, Math.PI * 2, false); const h = new THREE.Path(); h.moveTo(-Pt.hw, -0.2); h.lineTo(-Pt.hw, Pt.h); h.lineTo(Pt.hw, Pt.h); h.lineTo(Pt.hw, -0.2); h.lineTo(-Pt.hw, -0.2); s.holes.push(h); const g = new THREE.ShapeGeometry(s, 48); g.rotateY(Math.PI); g.translate(0, 0, T.z1 + 0.02); endWall = add(tunnel, g, giMat(giT, { rows: rowsT, surf: conc, side: THREE.DoubleSide })); }
  add(tunnel, wallS(giT, dz, false), giMat(giT, { rows: rowsT, surf: iceWall }));
  const jamb = sweep([dz, H.z1], 3, (u) => [[-L.door.hw, 0], [-L.door.hw, L.door.h], [L.door.hw, L.door.h], [L.door.hw, 0]][Math.round(u * 3)]).toNonIndexed(); jamb.computeVertexNormals();
  add(tunnel, jamb, giMat(giH, { surf: iceWall, side: THREE.DoubleSide }));
  const leafMat = giMat(giT, { ...kv, rows: rowsT, side: THREE.DoubleSide, uniforms: { uSign: { value: null } }, head: 'varying vec2 vK; uniform sampler2D uSign;', surf: `if (vK.x > 2.5) { S.alb = texture2D(uSign, vUv).rgb * .8; S.rough = .5; } else { S.alb = vK.x > .5 ? vec3(.10, .095, .09) : vec3(.42, .40, .375); S.f0 = vK.x > .5 ? .3 : .16; S.rough = .4;
        S.alb = mix(S.alb, vec3(.24, .115, .055), .6 * smoothstep(.62, .8, vnoise3(vP * vec3(6., 2., 6.)))); }
        float ed = max(smoothstep(.62, 1.2, abs(vO.x) ), smoothstep(.75, 1.25, abs(vO.y))); float k = .50 + .42 * ed; if (vK.x > 2.5) k = .22; float fr = hoar(vO * 1.3 + 3., k) * uFrost; float fern = vnoise3(vec3(vO.xy * 9. + 3. * vnoise(vO.xy * 5.), 1.) * vec3(1., 3., 1.)); S.alb = mix(S.alb, vec3(.90, .90, .91), fr); S.rough = mix(S.rough, .85, fr); S.f0 = mix(S.f0, .04, fr); S.n = bump(S.n, fr * (fern * .02 + vnoise3(vO * 80.) * .006));
        S.em += vec3(1., .96, .9) * pow(h31(floor(vO * 160.) + floor(V * 7.)), 500.) * fr * 1.6 * smoothstep(9., 1., dist);` });
  { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300; const g = cv.getContext('2d'); g.fillStyle = '#F1EADD'; g.fillRect(0, 0, 512, 300); g.strokeStyle = '#4A2C18'; g.lineWidth = 16; g.strokeRect(14, 14, 484, 272); g.fillStyle = '#3A2314'; g.textAlign = 'center'; g.font = '700 132px Gelasio'; g.fillText('\u221218 \u00B0C', 256, 196); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; leafMat.uniforms.uSign.value = t; }
  const leaves = [-1, 1].map((s) => { const G = [], w = L.door.hw, h = L.door.h; const c = s * -w / 2; G.push([at(chamfer(w - 0.02, h - 0.02, 0.10, 0.012), 0, 0, 0), 0]); for (const y of [-0.95, -0.32, 0.32, 0.95]) G.push([at(chamfer(w - 0.18, 0.07, 0.05, 0.008), 0, y, 0.07), 0]); for (const x of [-0.5, 0.5]) G.push([at(chamfer(0.06, h - 0.2, 0.045, 0.008), x, 0, 0.066), 0]);
    G.push([at(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), -s * 0.47, -0.02, 0.17), 1]); for (const y of [-0.2, 0.17]) G.push([at(new THREE.CylinderGeometry(0.014, 0.014, 0.12, 8), -s * 0.47, y, 0.11, Math.PI / 2), 1]);
    for (const y of [-0.85, 0, 0.85]) G.push([at(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 12), s * (w / 2 - 0.02), y, 0.05), 1]);
    if (s > 0) G.push([at(new THREE.PlaneGeometry(0.62, 0.363), 0, 0.64, 0.101), 3]);
    const geo = merge(G); const p = new THREE.Group(); p.position.set(s * w, h / 2, dz - 0.10); const m = new THREE.Mesh(geo, leafMat); m.position.x = c; m.frustumCulled = false; p.add(m); tunnel.add(p); return p; });
  const setDoor = (k) => { leaves[0].rotation.y = 1.75 * k; leaves[1].rotation.y = -1.75 * k; };

  // ---------------------------------------------------------------- the storage hall
  const arch = (u, z, d = 0) => { const s = u * 2 - 1, w = H.wall, total = 2 * w + 11.6, q = u * total; if (q < w) return [-H.hw - d, q]; if (q > total - w) return [H.hw + d, total - q]; const a = Math.PI * (1 - (q - w) / 11.6); return [Math.cos(a) * (H.hw + d), w + Math.sin(a) * (H.crown + d)]; };
  add(hall, sweep(range(H.z1, H.z0, 0.2), 110, (u, z) => arch(u, z, 0.05 + 0.10 * (jfbm(u * 34 + 9, z * 0.8 + 90, 4) - 0.5))), giMat(giH, { rows: rowsH, side: THREE.DoubleSide, surf: `float n1 = vnoise3(vP * 3.) * .5 + vnoise3(vP * 11.) * .3 + vnoise3(vP * 41.) * .2; S.alb = mix(vec3(.60, .575, .54), vec3(.76, .74, .71), n1); S.n = bump(S.n, n1 * .035); S.rough = .9; float fr = hoar(vP, .42 + .25 * smoothstep(2., 5., vP.y)) * uFrost; S.alb = mix(S.alb, vec3(.90, .90, .905), fr); S.n = bump(S.n, fr * vnoise3(vP * 70.) * .008);` }));
  add(hall, wallS(giH, H.z1, true), giMat(giH, { surf: iceWall, side: THREE.DoubleSide }));
  { const s = wallS(giH, H.z0, true); const s2 = new THREE.PlaneGeometry(2.6, 2.6).translate(0, 1.25, H.z0 + 0.001); add(hall, s, giMat(giH, { surf: iceWall, side: THREE.DoubleSide })); add(hall, s2, giMat(giH, { surf: iceWall })); }
  add(hall, new THREE.PlaneGeometry(H.hw * 2, H.z1 - H.z0).rotateX(-Math.PI / 2).translate(0, 0.004, (H.z0 + H.z1) / 2), giMat(giH, { rows: rowsH, surf: floorS(true) }));
  add(hall, lamps([...L.hallLamps.map((z) => [0, 5.62, z, 0.75]), ...L.hallLamps.flatMap((z) => [[3.05, 4.72, z, 0.75], [-3.05, 4.72, z, 0.75]])]), lampMat(giH));
  // racks: uprights with punched holes, beams, wire shelves
  { const G = []; for (const [xa, xb] of L.racks) { const wallR = Math.max(Math.abs(xa), Math.abs(xb)) > 4; const lv = L.levels.filter((y) => H.wall + H.crown * Math.sqrt(1 - (Math.max(Math.abs(xa), Math.abs(xb)) / H.hw) ** 2) >= y + 0.62), top = lv[lv.length - 1] + 0.72;
      for (let b = 0; b <= L.bays; b++) for (const x of [xa + 0.03, xb - 0.03]) G.push([at(new THREE.BoxGeometry(0.055, top, 0.075), x, top / 2, L.rz - b * L.bay), 0]);
      for (let b = 0; b <= L.bays; b++) for (let y = 0.4; y < top - 0.3; y += 0.9) G.push([at(new THREE.BoxGeometry(xb - xa - 0.06, 0.03, 0.02), (xa + xb) / 2, y, L.rz - b * L.bay, 0, 0, (Math.round(y / 0.9) % 2 ? 1 : -1) * 0.35), 0]);
      for (const y of lv) { for (const x of [xa + 0.03, xb - 0.03]) G.push([at(new THREE.BoxGeometry(0.045, 0.085, L.bays * L.bay), x, y - 0.045, L.rz - L.bays * L.bay / 2), 1]); G.push([at(new THREE.BoxGeometry(xb - xa - 0.08, 0.018, L.bays * L.bay), (xa + xb) / 2, y, L.rz - L.bays * L.bay / 2), 0]); } }
    add(hall, merge(G), giMat(giH, { ...kv, rows: rowsH, surf: `S.alb = vK.x > .5 ? vec3(.40, .225, .125) : vec3(.40, .39, .375); S.f0 = vK.x > .5 ? .05 : .28; S.rough = .45; if (vK.x < .5 && abs(vN.z) > .5) S.alb *= 1. - .8 * step(abs(fract(vP.y * 13.3) - .5), .22) * step(abs(mod(vP.x + 20., .06) - .03), .012);
        float fr = hoar(vP, .26 + .35 * max(S.n.y, 0.)) * uFrost; S.alb = mix(S.alb, vec3(.87), fr); S.f0 = mix(S.f0, .04, fr); S.rough = mix(S.rough, .9, fr);` })); }
  // the boxes
  const bg = boxGeometry(), nB = L.boxes.length, ia = new Float32Array(nB * 3); const mB = new THREE.InstancedMesh(bg, giMat(giH, { rows: rowsH, uniforms: { uLab: { value: lab } }, vhead: 'attribute float k; attribute vec3 ia; varying vec4 vB;', vert: 'vB = vec4(ia, k);', head: 'varying vec4 vB;' + BOX_HEAD,
    surf: `${BOX_SURF('vB.x', 'vB.w', 'vB.z', 'vB.y')} float fr = hoar(vP, .10 + .48 * max(vN.y, 0.) + .10 * smoothstep(.10, .14, abs(vO.y)) - (vB.w > 1.5 ? .08 : 0.)) * uFrost; S.alb = mix(S.alb, vec3(.88, .88, .885), fr); S.rough = mix(S.rough, .9, fr);` }), nB);
  const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), rr = mulberry(31), rnd = L.boxes.map(() => rr());
  L.boxes.forEach((b, i) => { q.setFromAxisAngle(V3(0, 1, 0), (b[3] > 0 ? 0 : Math.PI) + b[6]); m4.compose(V3(b[0], b[1], b[2]), q, V3(1, 1, 1)); mB.setMatrixAt(i, m4); ia.set([b[4], b[5], rnd[i]], i * 3); });
  bg.setAttribute('ia', new THREE.InstancedBufferAttribute(ia, 3)); mB.frustumCulled = false; hall.add(mB);
  const setBox = (i, m) => { mB.setMatrixAt(i, m); mB.instanceMatrix.needsUpdate = true; };
  const boxHome = (i) => { const b = L.boxes[i]; return new THREE.Matrix4().compose(V3(b[0], b[1], b[2]), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), (b[3] > 0 ? 0 : Math.PI) + b[6]), V3(1, 1, 1)); };
  // coolers at the far end: two housings with turning fans
  const fans = []; { const G = []; for (const s of [-1, 1]) { G.push([at(chamfer(1.5, 0.95, 0.75, 0.03), s * 0.85, 4.35, H.z0 + 0.55), 0]); for (let i = 0; i < 9; i++) G.push([at(new THREE.BoxGeometry(1.4, 0.012, 0.02), s * 0.85, 3.98 + i * 0.03, H.z0 + 0.935), 2]); G.push([at(new THREE.TorusGeometry(0.33, 0.03, 8, 40), s * 0.85, 4.42, H.z0 + 0.94), 0]); for (const r of [0.1, 0.18, 0.26]) G.push([at(new THREE.TorusGeometry(r, 0.005, 5, 32), s * 0.85, 4.42, H.z0 + 0.965), 2]); G.push([at(new THREE.CircleGeometry(0.32, 32), s * 0.85, 4.42, H.z0 + 0.927), 2]);
      const f = new THREE.Group(); f.position.set(s * 0.85, 4.42, H.z0 + 0.945); const B = []; for (let k = 0; k < 5; k++) { const g = new THREE.PlaneGeometry(0.15, 0.25, 1, 1); g.rotateY(0.55); g.translate(0, 0.17, 0); g.rotateZ(k * Math.PI * 2 / 5); B.push([g, 0]); } B.push([at(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 16), 0, 0, 0, Math.PI / 2), 0]); const m = new THREE.Mesh(merge(B), giMat(giH, { ...kv, rows: rowsH, side: THREE.DoubleSide, surf: metal })); f.add(m); hall.add(f); fans.push(f); }
    add(hall, merge(G), giMat(giH, { ...kv, rows: rowsH, side: THREE.DoubleSide, surf: metal })); }
  // hoar-frost needles: hanging from the hall's crown near the door, round the door frame, under the coolers
  { const N = 2600, g = new THREE.ConeGeometry(0.5, 1, 5, 1); g.translate(0, -0.5, 0); const mi = new THREE.InstancedMesh(g, giMat(giH, { surf: `S.alb = vec3(.92, .925, .935); S.rough = .3; S.f0 = .06; S.em += vec3(.9) * pow(max(dot(reflect(-V, S.n), vec3(0., 1., 0.)), 0.), 12.) * .5 * onAt(vP.z);` }), N), r = mulberry(12);
    for (let i = 0; i < N; i++) { let p, d = V3(0, -1, 0), len; const u = r(); if (u < 0.62) { const x = (r() - 0.5) * 9, z = H.z1 - 0.1 - Math.abs(r() * r()) * 26; p = V3(x, H.wall + H.crown * Math.sqrt(1 - (x / H.hw) ** 2) + 0.05, z); len = 0.03 + 0.16 * r() ** 3; } else if (u < 0.86) { const s = r() < 0.5 ? -1 : 1; if (r() < 0.45) p = V3((r() - 0.5) * 2.6, L.door.h + 0.02, H.z1 - 0.01 - r() * 0.05); else { p = V3(s * (L.door.hw + 0.01), r() * L.door.h, H.z1 - 0.02); d = V3(-s * 0.6, -0.5, -0.5 + r() * 0.3); } len = 0.03 + 0.12 * r() ** 2; } else { p = V3((r() < 0.5 ? -1 : 1) * 0.85 + (r() - 0.5) * 1.4, 3.88, H.z0 + 0.3 + r() * 0.6); len = 0.05 + 0.3 * r() ** 3; }
      d.x += (r() - 0.5) * 0.5; d.z += (r() - 0.5) * 0.5; const w = 0.008 + 0.012 * r(); m4.compose(p, new THREE.Quaternion().setFromUnitVectors(V3(0, -1, 0), d.normalize()), V3(w, len, w)); mi.setMatrixAt(i, m4); }
    mi.frustumCulled = false; hall.add(mi); }
  function update(t) { fans.forEach((f, i) => { f.rotation.z = t * 21 * (i ? 1 : -1); }); }
  return { endWall, rowsT, rowsH, inner, tunnel, hall, lining, setDoor, boxes: mB, setBox, boxHome, update, lab, arch };
}

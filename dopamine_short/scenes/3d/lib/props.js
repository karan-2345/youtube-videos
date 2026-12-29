// scenes/3d/lib/props.js -- small real things in centimetres: a wall clock, the toggle switch, a mug, coffee that hangs in the air, a candle, a table, a window that throws its shadow.
import * as THREE from 'three';
import { NOISE, V3, mesh, cl, mulberry } from './common.js';
import { turnedZ, ringZ, rbox, merge } from './geo.js';

const phys = (o) => new THREE.MeshPhysicalMaterial(o);
/** quiet surfaces with a little life in them: kind '' | 'plaster' | 'wood' | 'steel' | 'cloth' */
export function surf(color, { kind = '', rough = .7, metal = 0, k = 1, bump = 1, ...o } = {}) {
  const m = phys({ color, roughness: rough, metalness: metal, envMapIntensity: .9, ...o });
  m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vQ, vQn;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vQ = position; vQn = normal;\n #ifdef USE_INSTANCING\n vQ += instanceMatrix[3].xyz * 3.7;\n #endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}\n varying vec3 vQ, vQn; float hQ = 0.;
      vec3 bumpQ(vec3 p, vec3 n, float h){ vec3 sx = dFdx(p), sy = dFdy(p), r1 = cross(sy, n), r2 = cross(n, sx); float d = dot(sx, r1); vec3 g = sign(d) * (dFdx(h) * r1 + dFdy(h) * r2); return normalize(abs(d) * n - g + 1e-9 * n); }`)
      .replace('#include <color_fragment>', { plaster: `{ vec3 q = vQ * ${(.06 * k).toFixed(3)}; float a = vnoise3(q) * .6 + vnoise3(q * 3.1) * .4, b = vnoise3(vQ * ${(1.3 * k).toFixed(3)}), f = smoothstep(.9, .2, length(fwidth(vQ)) * ${(1.3 * k).toFixed(3)}); diffuseColor.rgb *= .92 + .13 * a + .03 * (b - .5) * f; hQ = .05 * b * f + .015 * vnoise3(vQ * ${(5. * k).toFixed(2)}) * f * f; }`,
        wood: `{ vec3 q = vQ * ${k.toFixed(3)}; float w = vnoise3(q * vec3(.05, .35, .35)) * 3. + vnoise3(q * vec3(.02, .10, .10)) * 5.; float gr = sin((q.z * .9 + w * 2.2) * 2.4) * .5 + .5, fi = vnoise3(q * vec3(.5, 14., 14.)), f = smoothstep(.12, .02, length(fwidth(q))); diffuseColor.rgb *= .80 + .24 * gr * (.6 + .4 * fi) + .10 * (fi - .5) * f; hQ = -.010 * fi * f; }`,
        steel: `{ float a = vnoise3(vQ * vec3(2., 40., 40.) * ${k.toFixed(2)}), f = smoothstep(.05, .01, length(fwidth(vQ))); diffuseColor.rgb *= .96 + .06 * a * f; }`, cloth: `{ vec2 q = vec2(vQ.x + vQ.z * .6, vQ.y + vQ.z) * ${(9 * k).toFixed(2)}; float f = smoothstep(.052, .018, length(fwidth(vQ))); vec2 c = fract(q) - .5; float th = mod(floor(q.x) + floor(q.y), 2.); hQ = f * .012 * (th > .5 ? cos(c.x * 3.14) : cos(c.y * 3.14)); diffuseColor.rgb *= 1. - .16 * f * smoothstep(.3, .5, max(abs(c.x), abs(c.y))); }`, '': '' }[kind])
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${kind && kind !== 'steel' ? `normal = bumpQ(-vViewPosition, normal, hQ * ${bump.toFixed(2)});` : ''}`); };
  m.customProgramCacheKey = () => ['surf', kind, k, bump].join(); return m;
}
export const steel = (o = {}) => surf('#b4b9bd', { kind: 'steel', metal: 1, rough: .36, ...o }), lathe = (P, n = 96) => new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(...p)), n);

/** a wall clock, r cm across the face, facing +z; set(hours, seconds) */
export function makeClock(r = 15, { face = '#d9d6cf' } = {}) {
  const g = new THREE.Group(), cv = document.createElement('canvas'), S = 1024, x = cv.getContext('2d'); cv.width = cv.height = S; x.fillStyle = face; x.fillRect(0, 0, S, S); x.translate(S / 2, S / 2); x.fillStyle = '#1a1c1e';
  for (let i = 0; i < 60; i++) { x.save(); x.rotate(i * Math.PI / 30); const b = i % 5 === 0; x.fillRect(b ? -7 : -2.5, -S * .47, b ? 14 : 5, b ? 50 : 26); x.restore(); }
  x.font = '700 118px Gelasio'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i * Math.PI / 6; x.fillText(String(i), Math.sin(a) * S * .345, -Math.cos(a) * S * .345 + 8); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const f = mesh(new THREE.CircleGeometry(r, 96), phys({ map: t, roughness: .8 }), false); f.position.z = .6; g.add(f);
  g.add(mesh(turnedZ([[r * .97, 0], [r * 1.07, 0], [r * 1.10, .5], [r * 1.10, 2.4], [r * 1.07, 2.9], [r * 1.01, 2.9], [r * .985, 2.5], [r * .985, .6]], 160), steel({ rough: .42 })));
  const blk = phys({ color: '#141618', roughness: .5 }), hand = (L, w, back, z) => { const s = new THREE.Shape(); s.moveTo(-w * .5, -back); s.lineTo(w * .5, -back); s.lineTo(w * .32, L); s.lineTo(-w * .32, L); const m = mesh(new THREE.ExtrudeGeometry(s, { depth: .14, bevelEnabled: false }), blk); m.position.z = z; g.add(m); return m; };
  const H = hand(r * .52, r * .075, r * .10, 1.0), M = hand(r * .80, r * .055, r * .12, 1.3), Sx = hand(r * .86, r * .020, r * .2, 1.6), c = mesh(new THREE.CylinderGeometry(r * .055, r * .055, 1.2, 32).rotateX(Math.PI / 2), blk); c.position.z = 1.4; g.add(c);
  g.set = (h, s = 0, smear = 0) => { H.rotation.z = -h * Math.PI / 6; M.rotation.z = -h * Math.PI * 2; Sx.rotation.z = -s * Math.PI / 30; Sx.visible = !smear; }; g.set(10.15, 0); return g;
}

/** the switch: a plate that stands on the plane x = 0 and a lever along +x; set(k): 1 up (blue lights), 0 down (crimson lights); units cm, about 4 tall */
export function makeSwitch(blue, red) {
  const g = new THREE.Group(), st = steel({ rough: .34 }), dark = phys({ color: '#22262a', roughness: .62, metalness: .3 }), rot = (q) => q.rotateY(Math.PI / 2);
  const s = new THREE.Shape(), w = 1.35, h = 2.35, r = .45; s.moveTo(-w + r, -h); s.lineTo(w - r, -h); s.quadraticCurveTo(w, -h, w, -h + r); s.lineTo(w, h - r); s.quadraticCurveTo(w, h, w - r, h); s.lineTo(-w + r, h); s.quadraticCurveTo(-w, h, -w, h - r); s.lineTo(-w, -h + r); s.quadraticCurveTo(-w, -h, -w + r, -h);
  g.add(mesh(rot(new THREE.ExtrudeGeometry(s, { depth: .16, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 3, curveSegments: 12 })), dark));
  for (const y of [-1.95, 1.95]) { const q = mesh(rot(turnedZ([[0, .30], [.16, .30], [.22, .24], [.22, .16]], 32)), st); q.position.y = y; const sl = mesh(new THREE.BoxGeometry(.03, .05, .32), phys({ color: '#0b0c0d', roughness: .9 }), false); sl.position.set(.31, y, 0); sl.rotation.x = .6; g.add(q, sl); }
  const hex = new THREE.Shape(); for (let i = 0; i < 6; i++) hex[i ? 'lineTo' : 'moveTo'](Math.cos(i * Math.PI / 3) * .78, Math.sin(i * Math.PI / 3) * .78); g.add(mesh(rot(new THREE.ExtrudeGeometry(hex, { depth: .26, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 }).translate(0, 0, .20)), st));
  const P = [[.30, .5]]; for (let i = 0; i <= 9; i++) P.push([.50, .52 + i * .06], [.455, .55 + i * .06]); P.push([.42, 1.14], [.26, 1.10]); g.add(mesh(rot(turnedZ(P, 48)), st));
  const L = new THREE.Group(); L.position.x = .85; g.add(L); L.add(mesh(new THREE.SphereGeometry(.30, 32, 24), st)); const lv = mesh(rot(turnedZ([[0, 2.78], [.16, 2.75], [.29, 2.62], [.34, 2.42], [.33, 2.1], [.24, 1.2], [.17, .2]], 48)), st); L.add(lv);
  // a small lamp over and under the lever: which way it stands
  const lamp = (c, y) => { const m = phys({ color: new THREE.Color(c).multiplyScalar(.25), roughness: .35, emissive: c, emissiveIntensity: 0 }), q = mesh(rot(new THREE.SphereGeometry(.24, 32, 16, 0, 6.2832, 0, 1.5).rotateX(Math.PI / 2)), m, false); q.position.set(.18, y, 0); q.scale.x = .7; const c2 = mesh(rot(ringZ(.24, .34, .16, .34, .02, 40)), st); c2.position.y = y; g.add(q, c2); return m; };
  const up = lamp(blue, 1.22), dn = lamp(red, -1.22); g.lamps = [up, dn];
  g.set = (k, glow = 1) => { L.rotation.z = (k * 2 - 1) * .42; up.emissiveIntensity = glow * 3.2 * cl(k * 3 - 2); dn.emissiveIntensity = glow * 2.6 * cl(1 - k * 3); }; g.set(0); return g;
}

/** a plain stoneware mug, its mouth at y = 9.2, handle to +x */
export function makeMug(color = '#c9c4ba') {
  const g = new THREE.Group(), m = surf(color, { rough: .55 }), out = [[0, 0], [3.1, 0], [3.5, .2], [3.9, 1.0], [4.1, 2.5], [4.15, 6], [4.1, 9.0], [4.0, 9.25], [3.82, 9.2], [3.74, 8.9], [3.76, 6], [3.7, 2.2], [3.3, .9], [0, .7]];
  g.add(mesh(lathe(out, 96), m)); const c = new THREE.CatmullRomCurve3([V3(3.95, 7.6, 0), V3(5.6, 7.9, 0), V3(6.7, 6.4, 0), V3(6.5, 4.0, 0), V3(5.2, 2.6, 0), V3(3.9, 2.7, 0)]); g.add(mesh(new THREE.TubeGeometry(c, 48, .52, 14), m)); return g;
}
export const coffeeMat = () => { const m = phys({ color: '#2a120a', roughness: .10, clearcoat: 1, clearcoatRoughness: .04, envMapIntensity: 1.25, sheen: .4, sheenColor: new THREE.Color('#8a4a20'), sheenRoughness: .4 }); m.userData.wet = true; return m; };
export async function makeSplash() {
  const J = await (await fetch('/assets/props/splash.json')).json(), B = await (await fetch('/assets/props/splash.bin')).arrayBuffer(), a = (k, T) => new T(B, J.arrays[k].off, J.arrays[k].len), g = new THREE.Group(), q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(a('pos', Float32Array), 3)); q.setAttribute('normal', new THREE.BufferAttribute(a('nor', Float32Array), 3)); q.setIndex(new THREE.BufferAttribute(a('tri', Uint32Array), 1));
  const m = coffeeMat(); m.side = THREE.DoubleSide; g.add(mesh(q, m)); const D = a('drops', Float32Array), n = D.length / 7, I = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 14), m, n), M = new THREE.Matrix4(), e = new THREE.Quaternion(), s = V3(), p = V3(); I.castShadow = I.receiveShadow = true; g.add(I);
  g.set = (u) => { for (let i = 0; i < n; i++) { const o = i * 7, r = D[o + 3]; p.set(D[o] + D[o + 4] * u, D[o + 1] + D[o + 5] * u, D[o + 2] + D[o + 6] * u); const w = .16 * Math.sin(u * 2 + i); s.set(r * (1 + w), r * (1 - w * .6), r * (1 - w * .4)); e.setFromAxisAngle(V3(Math.sin(i), Math.cos(i * 2.3), Math.sin(i * 1.7)).normalize(), i + u); M.compose(p, e, s); I.setMatrixAt(i, M); } I.instanceMatrix.needsUpdate = true; }; g.set(0); return g;
}

/** a window that is never seen itself: a dark sheet with panes cut out, far out along the light, so that sunlight falls through it onto the room */
export function windowGobo({ w = 46, h = 66, nx = 2, ny = 3, bar = 3.2, size = 420 } = {}) {
  const s = new THREE.Shape(); s.moveTo(-size, -size); s.lineTo(size, -size); s.lineTo(size, size); s.lineTo(-size, size); const pw = (w - bar * (nx - 1)) / nx, ph = (h - bar * (ny - 1)) / ny;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const x = -w / 2 + i * (pw + bar), y = -h / 2 + j * (ph + bar), p = new THREE.Path(); p.moveTo(x, y); p.lineTo(x, y + ph); p.lineTo(x + pw, y + ph); p.lineTo(x + pw, y); s.holes.push(p); }
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide })); m.castShadow = true; m.frustumCulled = false; return m;
}
/** a flame that stands on the origin, h cm tall */
export function makeFlame(h = 3) {
  const U = { uT: { value: 0 }, uK: { value: 1 } }, m = new THREE.Mesh(new THREE.PlaneGeometry(h * .9, h * 1.5).translate(0, h * .62, 0), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying vec2 vU; void main(){ vU = uv; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); vec3 up = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), r = normalize(cross(up, vec3(0., 0., 1.))); float s = length(modelMatrix[0].xyz); gl_Position = projectionMatrix * vec4(c.xyz + (r * position.x + up * position.y) * s, 1.); }',
    fragmentShader: `${NOISE} varying vec2 vU; uniform float uT, uK; void main(){ vec2 p = vec2((vU.x - .5) * 1.8, vU.y * 1.5 - .12); float y = p.y; p.x += .10 * y * y * (vnoise(vec2(uT * 2.1, y * 1.3)) - .5) * 2.; float w = .20 * pow(max(0., sin(3.1416 * pow(clamp(y / 1.12, 0., 1.), .62))), .9); float d = abs(p.x) - w; float a = smoothstep(.05, -.07, d) * step(0., y) * step(y, 1.12); float core = smoothstep(.02, -.12, d) * smoothstep(.05, .45, y); vec3 c = mix(vec3(1.9, .62, .12), vec3(3.4, 2.3, 1.05), core); c = mix(vec3(.10, .16, .55), c, smoothstep(.02, .24, y)); gl_FragColor = vec4(c * uK, a * .95); }` })); m.renderOrder = 5; m.userData.U = U; return m;
}

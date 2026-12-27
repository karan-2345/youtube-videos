// scenes/3d/lib/marks.js -- the drawing laid over the demonstration, always flat copper or ivory and unlit, so nobody takes it for part of the stone:
// the sweep of the marked end, the contact point and the friction force on it (straight from the simulation), the two axes, the grains of weight.
// Also the two real things besides the stone: the glass plate and the copper bead.
import * as THREE from 'three';
import { V3, cl, mix, sm } from './common.js';

const FLAT = (col, o = {}) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(col) }, uO: { value: 1 } }, vertexShader: 'attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'uniform vec3 uC; uniform float uO; varying float vA; void main(){ gl_FragColor = vec4(uC * 1.12, uO * vA); }', ...o });
function dyn(n, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('aA', new THREE.BufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx); return g; }

/** the sweep of the marked end round the stone: as long as the last `span` seconds of turning, fading out behind, an arrow head in front */
export function buildArc(col) {
  const n = 72, I = []; for (let i = 0; i < n; i++) I.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2); const o = 2 * n + 2; I.push(o, o + 1, o + 2); const g = dyn(o + 3, I), mat = FLAT(col), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 3; m.visible = false; const P = g.attributes.position, A = g.attributes.aA;
  return { mesh: m, /** a0 -> a1: simulation angles (a1 = the front); c: centre (three) */ set(c, a0, a1, r, op = 1, w = .17) {
    const len = a1 - a0, s = Math.sign(len) || 1, L = Math.abs(len), k = cl((L - .06) / .22); m.visible = op * k > .004; if (!m.visible) return; mat.uniforms.uO.value = op * k; const hd = .13 * (.55 + .45 * cl(L / .9)), at = (i, a, q, y, al) => { P.setXYZ(i, c.x + q * Math.cos(a), y, c.z - q * Math.sin(a)); A.setX(i, al); };
    for (let i = 0; i <= n; i++) { const u = i / n, a = a0 + len * u, h = w * (.25 + .75 * u), al = u * u * (3 - 2 * u); at(2 * i, a, r - h, .035, al); at(2 * i + 1, a, r + h, .035, al); }
    at(o, a1 - s * .004, r - w * 3.1, .036, 1); at(o + 1, a1 - s * .004, r + w * 3.1, .036, 1); at(o + 2, a1 + s * hd, r, .036, 1); P.needsUpdate = A.needsUpdate = true; } };
}

/** a flat arrow on the slab, from a point along a vector: the friction force */
export function buildArrow(col) {
  const g = dyn(7, [0, 1, 2, 1, 3, 2, 4, 5, 6]), mat = FLAT(col, { depthTest: false }), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 9; m.visible = false; const P = g.attributes.position, A = g.attributes.aA; for (let i = 0; i < 7; i++) A.setX(i, 1);
  return { mesh: m, set(c, v, op = 1, w = .11) { const L = v.length(); m.visible = op * cl((L - .10) / .25) > .004; if (!m.visible) return; mat.uniforms.uO.value = op * cl((L - .10) / .25); const d = v.clone().divideScalar(L), q = V3(-d.z, 0, d.x), h = Math.min(.62, L * .5), pt = (i, a, b) => { const p = c.clone().addScaledVector(d, a).addScaledVector(q, b); P.setXYZ(i, p.x, .03, p.z); }; pt(0, .0, -w); pt(1, .0, w); pt(2, L - h, -w); pt(3, L - h, w); pt(4, L - h, -w * 3); pt(5, L - h, w * 3); pt(6, L, 0); P.needsUpdate = true; } };
}

/** the contact point: a small copper dot in a thin ring, drawn through everything */
export function buildDot(col) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, uniforms: { uC: { value: new THREE.Color(col) }, uO: { value: 1 }, uP: { value: 0 } }, vertexShader: 'varying vec2 vU; void main(){ vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'uniform vec3 uC; uniform float uO, uP; varying vec2 vU; void main(){ float r = length(vU), a = fwidth(r) + .01; float d = smoothstep(.20 + a, .20 - a, r), k = smoothstep(.055 + a, .055 - a, abs(r - .52)); gl_FragColor = vec4(uC * 1.2, uO * max(d, k * .85)); }' })); m.renderOrder = 10; m.visible = false; m.frustumCulled = false;
  return { mesh: m, set(c, op, r = .55) { m.visible = op > .004; m.material.uniforms.uO.value = op; m.position.set(c.x, .02, c.z); m.scale.setScalar(r); } };
}

/** a straight axis through the stone (body frame), as a ribbon that faces the camera; grows from the middle */
export function buildAxis(col) {
  const g = dyn(4, [0, 1, 2, 1, 3, 2]), mat = FLAT(col, { depthTest: false }), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 11; m.visible = false; const P = g.attributes.position; for (let i = 0; i < 4; i++) g.attributes.aA.setX(i, 1);
  return { mesh: m, set(a, b, cam, w, op) { m.visible = op > .004; if (!m.visible) return; mat.uniforms.uO.value = op; const d = b.clone().sub(a).normalize(), e = cam.clone().sub(a.clone().add(b).multiplyScalar(.5)).normalize(), q = d.cross(e).normalize().multiplyScalar(w); [[a, -1], [a, 1], [b, -1], [b, 1]].forEach(([p, s], i) => P.setXYZ(i, p.x + s * q.x, p.y + s * q.y, p.z + s * q.z)); P.needsUpdate = true; } };
}
/** the thin wedge between the two axes */
export function buildWedge(col) {
  const n = 12, I = []; for (let i = 0; i < n; i++) I.push(0, i + 1, i + 2); const g = dyn(n + 2, I), mat = FLAT(col, { depthTest: false }), m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = 8; m.visible = false; for (let i = 0; i < n + 2; i++) g.attributes.aA.setX(i, i ? 1 : .15);
  return { mesh: m, set(pt, a0, a1, r, z, op) { m.visible = op > .004; if (!m.visible) return; mat.uniforms.uO.value = op; const P = g.attributes.position, c = pt(0, 0, z); P.setXYZ(0, c.x, c.y, c.z); for (let i = 0; i <= n; i++) { const a = mix(a0, a1, i / n), p = pt(r * Math.cos(a), r * Math.sin(a), z); P.setXYZ(i + 1, p.x, p.y, p.z); } P.needsUpdate = true; } };
}
/** grains spread evenly through the solid: where its weight is */
export function buildGrains(P, col) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, uniforms: { uO: { value: 0 }, uC: { value: new THREE.Color(col) }, uS: { value: 1 } }, vertexShader: 'uniform float uS; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = clamp(uS * 260. / -mv.z, 0., 16.); if (mv.z > -.3) gl_PointSize = 0.; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uO; uniform vec3 uC; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uC, uO * smoothstep(1., .55, r)); }' }), m = new THREE.Points(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = 7; m.visible = false; return { mesh: m, set(M, o) { m.visible = o > .004; mat.uniforms.uO.value = o; m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; } };
}

/** the glass plate the stone stands on when the camera goes underneath */
export function buildGlass(world, R = 13, H = .7) {
  const mat = (edge) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...world.U, uO: { value: 1 } }, vertexShader: 'varying vec3 vP, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${world.G} uniform float uO; varying vec3 vP, vN; void main(){ vec3 V = normalize(cameraPosition - vP), N = normalize(vN); if (dot(N, V) < 0.) N = -N; float nv = dot(N, V), F = .04 + .96 * pow(1. - nv, 5.); vec3 r = ROOM(reflect(-V, N), .01); ${edge ? 'float h = -vP.y / ' + H.toFixed(2) + '; vec3 c = mix(vec3(.34, .40, .37), vec3(.10, .135, .125), smoothstep(0., .5, abs(h - .5) * 1.6)); c += r * (F + .05); gl_FragColor = vec4(c, .80 * uO);' : 'float a = clamp(F + .035, 0., 1.); vec3 c = mix(vec3(.30, .36, .33), r, clamp(F / a, 0., 1.)); gl_FragColor = vec4(c, a * uO);'} }` });
  const G = new THREE.Group(), top = new THREE.Mesh(new THREE.CircleGeometry(R - .06, 128).rotateX(-Math.PI / 2), mat(false)), bot = new THREE.Mesh(new THREE.CircleGeometry(R - .06, 128).rotateX(Math.PI / 2), mat(false)), pr = []; bot.position.y = -H; for (let i = 0; i <= 6; i++) pr.push(new THREE.Vector2(R - .06 + .06 * Math.sin(i / 6 * Math.PI), -H + H * i / 6)); const side = new THREE.Mesh(new THREE.LatheGeometry(pr, 160), mat(true));
  top.renderOrder = 4; bot.renderOrder = 6; side.renderOrder = 6.5; G.add(top, bot, side); G.visible = false; return G;
}

/** the copper bead that taps one end */
export function buildBead(world, r) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(r, 64, 48), new THREE.ShaderMaterial({ uniforms: world.U, vertexShader: 'varying vec3 vP, vN; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `${world.G} varying vec3 vP, vN; void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vP), R = reflect(-V, N); vec3 c = vec3(.80, .435, .265); vec3 rf = R.y > -.05 ? ROOM(R, .10) : mix(ROOM(R, .10), vec3(.62, .54, .45), smoothstep(-.05, -.3, R.y)); vec3 col = c * (rf * .85 + KEY * max(dot(N, uL), 0.) * .22 + AMB(N) * .35); gl_FragColor = vec4(col, 1.); }` })); m.visible = false; m.renderOrder = 5; return m;
}

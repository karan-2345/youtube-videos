// scenes/3d/lib/water.js -- the clear water round the ring (from jellyfish_short's sea, made blue and still).
//   WU             shared uniforms: time, the light from above, the water's colours
//   buildWater()   { group, update(cam, t) }: backdrop with slow, soft shafts of light, and far specks with bokeh
//   buildMotes()   specks that the solved flow carries (tools/ringmap.py tracers), each with a trail of its own past positions
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';

const col = (h) => ({ value: new THREE.Color(h) }), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const WU = {
  uT: { value: 0 }, uSun: { value: V3(-.42, .86, -.30).normalize() }, uUp: col('#5F93B8'), uMid: col('#0E3350'), uLow: col('#071E30'), uGlowC: col('#E6EEF2'),
  uRays: { value: 1 }, uGlowK: { value: 1 }, uTilt: { value: 0 }, uDim: { value: 1 }, uShaft: col('#94CCFF'),
};
export const LIGHT = `
  uniform vec3 uSun, uUp, uMid, uLow, uGlowC; uniform float uGlowK, uTilt, uDim;
  vec3 envC(vec3 d){
    float y = d.y + uTilt; vec3 c = mix(uMid, uUp, pow(smoothstep(-.10, 1.10, y), 1.8)); c = mix(c, uLow, smoothstep(.16, -.70, y));
    float s = max(dot(d, uSun), 0.); return (c + uGlowC * uGlowK * (.05 * pow(s, 3.) + .16 * pow(s, 12.) + .30 * pow(s, 70.))) * uDim;
  }`;

export function buildWater({ snow = 900, box = 16, seed = 5 } = {}) {
  const group = new THREE.Group();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: WU,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position * 900., 1.); gl_Position = p.xyww; gl_Position.z = p.w * 0.99999; }',
    fragmentShader: `uniform float uT, uRays; uniform vec3 uShaft; varying vec3 vD; ${NOISE} ${LIGHT}
      void main(){ vec3 d = normalize(vD); vec3 c = envC(d);
        // shafts: noise in the angle round the sun, slowly changing, strongest near the surface
        vec3 a = normalize(cross(uSun, vec3(.31, .12, .94))), b = cross(uSun, a); float s = max(dot(d, uSun), 0.); vec2 q = vec2(dot(d, a), dot(d, b)); float an = atan(q.y, q.x), r = length(q);
        float w = vnoise(vec2(an * 5. + 11., uT * .10)) * vnoise(vec2(an * 13. - 4., 7. - uT * .14)) + .35 * vnoise(vec2(an * 29., uT * .2 + 3.)) * vnoise(vec2(an * 9., 3. + uT * .08));
        c += uGlowC * uShaft * uDim * uRays * w * smoothstep(-.75, .9, d.y + uTilt) * (.13 + .40 * pow(s, 1.6) + .30 * pow(s, 6.)) * smoothstep(.02, .35, r);
        c *= .90 + .20 * fbm(d.xy * 2.1 + vec2(uT * .012, 4.) + d.z);
        gl_FragColor = vec4(c, 1.); }`,
  }));
  dome.frustumCulled = false; dome.renderOrder = -100; group.add(dome);
  const r = mulberry(seed), P = new Float32Array(snow * 3), S = new Float32Array(snow * 3);
  for (let i = 0; i < snow; i++) { P.set([r(), r(), r()], i * 3); S.set([.006 + .012 * r() ** 4, r(), r()], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 3)); g.boundingSphere = new THREE.Sphere(V3(), 1e6);
  const U = { ...WU, uBox: { value: box }, uC: { value: V3() }, uDrift: { value: V3(.012, -.018, .006) }, uH: { value: 1920 }, uFocus: { value: 5 }, uBok: { value: 1 }, uSnowA: { value: 1 }, uClear: { value: 1.75 } };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    // far specks only: near the ring's axis the motes that the flow carries take over
    vertexShader: `attribute vec3 aS; uniform float uT, uBox, uH, uFocus, uBok, uClear; uniform vec3 uC, uDrift; varying float vA; varying vec2 vR;
      void main(){ vec3 p = position * uBox + uDrift * uT; p = mod(p - uC + .5 * uBox, uBox) - .5 * uBox; vec3 e = smoothstep(.5, .40, abs(p) / uBox); p += uC;
        vec4 mv = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv; float z = max(-mv.z, 1e-3), k = uH * projectionMatrix[1][1] * .5 / z;
        float s = aS.x * k, coc = uBok * abs(z - uFocus) / z * uH * .0045; float ps = clamp(sqrt(s * s + coc * coc), 0., 60.);
        vA = e.x * e.y * e.z * min(1., s * s / max(ps * ps, 1e-3)) * smoothstep(.8, 2.2, z) * smoothstep(uClear, uClear + .2, length(p.xz)); vA = max(vA, 0.) * (.5 + .8 * aS.z); vR = aS.yz; gl_PointSize = mv.z > -.3 ? 0. : ps + 1.; }`,
    fragmentShader: `uniform float uSnowA; ${LIGHT} varying float vA; varying vec2 vR;
      void main(){ vec2 q = gl_PointCoord * 2. - 1.; float r = length(q), a = smoothstep(1., .5, r); gl_FragColor = vec4(vec3(.80, .92, 1.) * a * vA * uSnowA * uDim * .55, 0.); }` }));
  pts.frustumCulled = false; pts.renderOrder = 5; group.add(pts);
  return { group, dome, pts, U, update(cam) { U.uC.value.copy(cam.position); } };
}

const DT = 1 / 40;
/** motes carried by the solved flow: soft streaks whose length is how far each one really moved in the last `trail` units of time */
export async function buildMotes(max = 9000, steps = 15) {
  const j = await (await fetch('/renders/cache/ring/tracers.json')).json(), P = new Float32Array(await (await fetch('/renders/cache/ring/tracers.bin')).arrayBuffer()), n = Math.min(j.n, max), nk = j.k, NN = j.n;
  const cs = new Float32Array(n), sn = new Float32Array(n); for (let i = 0; i < n; i++) { cs[i] = Math.cos(j.phi[i]); sn[i] = Math.sin(j.phi[i]); }
  const S = steps + 2, mk = (order) => { const g = new THREE.BufferGeometry(), pos = new THREE.BufferAttribute(new Float32Array(n * S * 2 * 4), 4), aux = new THREE.BufferAttribute(new Float32Array(n * S * 2 * 4), 4); pos.setUsage(THREE.DynamicDrawUsage); aux.setUsage(THREE.DynamicDrawUsage);
    const idx = new Uint32Array(n * (S - 1) * 6); for (let i = 0, q = 0; i < n; i++) for (let s = 0; s < S - 1; s++) { const a = (i * S + s) * 2; idx.set([a, a + 1, a + 2, a + 1, a + 3, a + 2], q); q += 6; }
    g.setAttribute('position', pos); g.setAttribute('aux', aux); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.boundingSphere = new THREE.Sphere(V3(), 1e6);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uCol: { value: new THREE.Color(.80, .92, 1.) } },
      vertexShader: 'attribute vec4 aux; varying vec4 vX; void main(){ vX = aux; gl_Position = position; }',
      fragmentShader: 'uniform vec3 uCol; varying vec4 vX; void main(){ float d = length(vec2(vX.x, max(abs(vX.y) - 0., 0.) * step(0., vX.y) + max(-vX.y, 0.))); float a = exp(-d * d * 3.2) * smoothstep(1.15, .8, d); gl_FragColor = vec4(uCol * a * vX.z, 0.); }' }));
    m.frustumCulled = false; m.renderOrder = order; return { mesh: m, pos, aux, g, c: 0 }; };
  // position must be a vec4 for three to hand it over untouched
  const back = mk(12), front = mk(30), group = new THREE.Group(); group.add(back.mesh, front.mesh);
  for (const b of [back, front]) b.mesh.material.vertexShader = 'attribute vec4 clip; attribute vec4 aux; varying vec4 vX; void main(){ vX = aux; gl_Position = clip; }', b.g.deleteAttribute('position'), b.g.setAttribute('clip', b.pos), b.g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  const M = new THREE.Matrix4(), sx = new Float32Array(steps), sy = new Float32Array(steps), px = new Float32Array(2);
  const at = (i, s) => { const f = Math.min(nk - 1.001, Math.max(0, s / DT)), k = Math.floor(f), u = f - k, a = (k * NN + i) * 2, b = a + NN * 2; px[0] = P[a] + (P[b] - P[a]) * u; px[1] = P[a + 1] + (P[b + 1] - P[a + 1]) * u; };
  /** o: { s: moment, trail, follow: y(moment) that the camera rides on (0 = the tank stands still), size, gain, focus, bok, sheet: { th, k } (motes gathered into the sheet of light), y0, y1, lead: gain by speed } */
  function draw(cam, obj, o) {
    M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(obj.matrixWorld); const e = M.elements, kpx = 960 * cam.projectionMatrix.elements[5], ctr = V3(0, o.yc ?? 0, 0).applyMatrix4(obj.matrixWorld).applyMatrix4(cam.matrixWorldInverse), zc = -ctr.z;
    back.c = front.c = 0; const { s, trail = .1, follow = null, size = .0062, gain = .8, part = 1, focus = zc, bok = 1, sheet = null, y0 = -99, y1 = 99, rMax = 9 } = o, fy = follow ? follow(s) : 0, cth = sheet ? Math.cos(sheet.th) : 0, sth = sheet ? Math.sin(sheet.th) : 0;
    for (let i = 0; i < n * part; i++) {
      at(i, s); const r0 = px[0], y00 = px[1]; if (y00 < y0 || y00 > y1 || r0 > rMax) continue; let c = cs[i], q = sn[i], g = gain * (.12 + 1.2 * j.s[i] ** 4);
      if (sheet) { // into the plane of the sheet, a little in front of or behind it
        const side = c * cth + q * sth >= 0 ? 1 : -1, off = (((i * 7919) % 1000) / 1000 - .5) * sheet.thick; const k = sheet.k; if (((i * 104729) % 1000) / 1000 > (sheet.share ?? 1) && k > .5) continue; const rr = Math.max(r0, 1e-3), cx = side * cth - off * sth / rr, qx = side * sth + off * cth / rr; c += (cx - c) * k; q += (qx - q) * k; }
      const x = c * r0, z = q * r0; const w0 = e[3] * x + e[7] * y00 + e[11] * z + e[15]; if (w0 < .25) continue;
      let vis = 0; const cl = 1 / w0, X0 = (e[0] * x + e[4] * y00 + e[8] * z + e[12]) * cl, Y0 = (e[1] * x + e[5] * y00 + e[9] * z + e[13]) * cl; if (Math.abs(X0) > 1.25 || Math.abs(Y0) > 1.25) continue;
      const zn = (e[2] * x + e[6] * y00 + e[10] * z + e[14]) * cl; sx[0] = X0 * 540; sy[0] = Y0 * 960; let len = 0;
      for (let k = 1; k < steps; k++) { const ss = s - trail * k / (steps - 1); at(i, Math.max(0, ss)); const yy = px[1] + (follow ? fy - follow(Math.max(0, ss)) : 0), xx = c * px[0], zz = q * px[0], w = Math.max(.2, e[3] * xx + e[7] * yy + e[11] * zz + e[15]); sx[k] = (e[0] * xx + e[4] * yy + e[8] * zz + e[12]) / w * 540; sy[k] = (e[1] * xx + e[5] * yy + e[9] * zz + e[13]) / w * 960; const dx = sx[k] - sx[k - 1], dy = sy[k] - sy[k - 1]; len += Math.sqrt(dx * dx + dy * dy); }
      const sz = size * (.55 + .95 * j.s[i] ** 3) * kpx / w0, coc = bok * Math.abs(w0 - focus) / w0 * 1920 * .0045, hw = Math.max(1.1, Math.sqrt(sz * sz + coc * coc)), br = g * Math.min(1, sz * sz / (hw * hw) + .0) * (len > 2 ? Math.min(1, .35 + 1.4 * hw / (len + hw)) : 1) * Math.min(1, Math.max(0, (w0 / focus - .35) / .3)); if (br < .004) continue;
      if (len < 3 * hw) { const tx = sx[0] - sx[steps - 1], ty = sy[0] - sy[steps - 1]; for (let k = 1; k < steps; k++) { sx[k] = sx[0] - tx * k / (steps - 1); sy[k] = sy[0] - ty * k / (steps - 1); } }
      const b = w0 > zc ? back : front, pa = b.pos.array, xa = b.aux.array; let o8 = b.c * S * 8; b.c++;
      for (let k = 0; k < S; k++) { const m = k === 0 ? 0 : k === S - 1 ? steps - 1 : k - 1; let tx, ty; const a = Math.max(0, m - 1), d = Math.min(steps - 1, m + 1); tx = sx[a] - sx[d]; ty = sy[a] - sy[d]; let l = Math.sqrt(tx * tx + ty * ty); if (l < .05) { tx = 0; ty = 1; l = 1; } tx /= l; ty /= l;
        const cap = k === 0 ? 1.2 : k === S - 1 ? -1.2 : 0, bx = sx[m] + tx * hw * cap, by = sy[m] + ty * hw * cap, f = br * (1 - .92 * m / (steps - 1) * Math.min(1, len / (hw * 3)));
        for (let v = -1; v <= 1; v += 2) { pa[o8] = (bx - ty * hw * 1.2 * v) / 540; pa[o8 + 1] = (by + tx * hw * 1.2 * v) / 960; pa[o8 + 2] = zn; pa[o8 + 3] = 1; xa[o8] = 1.2 * v; xa[o8 + 1] = Math.abs(cap); xa[o8 + 2] = f; xa[o8 + 3] = 0; o8 += 4; } } }
    for (const b of [back, front]) { b.g.setDrawRange(0, b.c * (S - 1) * 6); b.pos.clearUpdateRanges(); b.aux.clearUpdateRanges(); b.pos.addUpdateRange(0, b.c * S * 8); b.aux.addUpdateRange(0, b.c * S * 8); b.pos.needsUpdate = b.aux.needsUpdate = true; b.mesh.visible = b.c > 0; }
  }
  return { group, draw };
}

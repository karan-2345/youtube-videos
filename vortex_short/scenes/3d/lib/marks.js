// scenes/3d/lib/marks.js -- lines, arrows and marked drops drawn over the water: ribbons of a steady width on screen.
//   const M = buildMarks(); scene.add(M.mesh);
//   M.begin(camera, object3d)              points are given in this object's frame
//   M.line(pts, { w, a, col, fade, dash, off })   pts: [[x, y, z], ...] from head to tail; w: half width in px; fade: 1 = dies away to the tail
//   M.arrow(pts, { w, a, col, head })      a line with a head at pts[0]
//   M.drop(p, r, a, col)                   a small lit bead, r in the object's units
//   M.commit()
import * as THREE from 'three';

export function buildMarks(max = 24000) {
  const clip = new THREE.BufferAttribute(new Float32Array(max * 4), 4), aux = new THREE.BufferAttribute(new Float32Array(max * 4), 4), col = new THREE.BufferAttribute(new Float32Array(max * 3), 3), idx = new THREE.BufferAttribute(new Uint32Array(max * 3), 1), g = new THREE.BufferGeometry();
  for (const b of [clip, aux, col, idx]) b.setUsage(THREE.DynamicDrawUsage); g.setAttribute('clip', clip); g.setAttribute('aux', aux); g.setAttribute('acol', col); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
  // aux: x = across (-1..1 at the edges), y = along the cap, z = alpha, w = kind (0 ribbon: half width in px in y's place; 1 bead)
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: 'attribute vec4 clip, aux; attribute vec3 acol; varying vec4 vX; varying vec3 vC; void main(){ vX = aux; vC = acol; gl_Position = clip; }',
    fragmentShader: `varying vec4 vX; varying vec3 vC; void main(){ float a; vec3 c = vC;
      if (vX.w > .5) { float r = length(vX.xy); vec3 n = vec3(vX.x, vX.y, sqrt(max(1. - r * r, 0.))); if (vX.w > 1.5) { a = exp(-r * r * 4.5) * smoothstep(1., .7, r) * vX.z; gl_FragColor = vec4(c * a, 0.); return; } float l = .72 + .36 * max(dot(n, normalize(vec3(-.45, .75, .5))), 0.); c *= l; c += .5 * pow(max(dot(n, normalize(vec3(-.4, .65, .65))), 0.), 24.); a = smoothstep(1., .86, r); }
      else a = clamp((1. - abs(vX.x)) * vX.y, 0., 1.);
      a *= vX.z; gl_FragColor = vec4(c * a, a); }` }));
  mesh.frustumCulled = false; mesh.renderOrder = 36; let nv = 0, ni = 0; const M = new THREE.Matrix4(), W = 540, H = 960; let e, kp;
  const put = (x, y, ax, ay, a, k, c) => { clip.array.set([x / W, y / H, 0, 1], nv * 4); aux.array.set([ax, ay, a, k], nv * 4); col.array.set(c, nv * 3); return nv++; }, tri = (a, b, c) => { idx.array.set([a, b, c], ni); ni += 3; };
  const pr = (p) => { const w = e[3] * p[0] + e[7] * p[1] + e[11] * p[2] + e[15]; return [(e[0] * p[0] + e[4] * p[1] + e[8] * p[2] + e[12]) / w * W, (e[1] * p[0] + e[5] * p[1] + e[9] * p[2] + e[13]) / w * H, w]; };
  const api = { mesh, pr, begin(cam, obj) { M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(obj.matrixWorld); e = M.elements; kp = W * 0 + H * cam.projectionMatrix.elements[5]; if (!this.keep) { nv = ni = 0; } },
    line(pts, { w = 4, a = 1, col: c = [.95, .97, 1], fade = 0, taper = 0, dash = 0, off = 0, edge = 0 } = {}) { if (a < .004 || pts.length < 2) return; if (edge) api.line(pts, { w: w + edge, a: a * .55, col: [.012, .035, .075], fade, taper, dash, off }); const q = pts.map(pr), n = q.length; let L = 0, ia = -1, ib = -1;
      for (let i = 0; i < n; i++) { const p0 = q[Math.max(0, i - 1)], p1 = q[Math.min(n - 1, i + 1)]; let tx = p1[0] - p0[0], ty = p1[1] - p0[1]; const l = Math.sqrt(tx * tx + ty * ty) || 1; tx /= l; ty /= l; if (i) L += Math.sqrt((q[i][0] - q[i - 1][0]) ** 2 + (q[i][1] - q[i - 1][1]) ** 2);
        const u = i / (n - 1), hw = Math.max(.6, w * (1 - taper * u)) + 1, al = a * (1 - fade * u) * (1 - fade * u) * (dash ? (((L + off) % (2 * dash) + 2 * dash) % (2 * dash) < dash ? 1 : 0) : 1), A = put(q[i][0] - ty * hw, q[i][1] + tx * hw, -1, hw, al, 0, c), B = put(q[i][0] + ty * hw, q[i][1] - tx * hw, 1, hw, al, 0, c); if (i) { tri(ia, ib, A); tri(ib, B, A); } ia = A; ib = B; } },
    arrow(pts, o = {}) { const { w = 6, head = 4.2, a = 1, col: c = [.95, .97, 1], edge = 0 } = o; if (a < .004 || pts.length < 3) return; if (edge) { api.arrow(pts, { ...o, edge: 0, w: w + edge, head: (w * head + edge * 1.2) / (w + edge), a: a * .55, col: [.012, .035, .075], over: edge * 1.6 }); } const q = pts.map(pr), hl = w * head; let L = 0, i = 0; while (i + 2 < q.length && L < hl) { L += Math.sqrt((q[i][0] - q[i + 1][0]) ** 2 + (q[i][1] - q[i + 1][1]) ** 2); i++; } if (L < 2) return; api.line(pts.slice(i), o);
      const b = q[i], t = q[0].slice(); let dx = t[0] - b[0], dy = t[1] - b[1]; const l = Math.sqrt(dx * dx + dy * dy) || 1; dx /= l; dy /= l; t[0] += dx * (o.over || 0); t[1] += dy * (o.over || 0); const hw = w * head * .62, s = Math.min(1, L / hl), x0 = b[0] - dx * 1.5, y0 = b[1] - dy * 1.5;
      // the head as two halves, so that its slanted edges are soft
      const T = put(t[0], t[1], 1, 6, a, 0, c), T2 = put(t[0], t[1], 1, 6, a, 0, c), C = put(x0, y0, 0, 6, a, 0, c), Lf = put(x0 - dy * hw * s, y0 + dx * hw * s, 1, 6, a, 0, c), Rt = put(x0 + dy * hw * s, y0 - dx * hw * s, 1, 6, a, 0, c); tri(C, Lf, T); tri(C, T2, Rt); },
    glow(p, r, a = 1, c = [.9, .95, 1]) { api.drop(p, r, a, c, 5, 2); },
    drop(p, r, a = 1, c = [.95, .97, 1], min = 5, kind = 1) { if (a < .004) return; const [x, y, w] = pr(p), R = Math.max(min, r * kp / w), i = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => put(x + u * R, y + v * R, u, v, a, kind, c)); tri(i[0], i[1], i[2]); tri(i[0], i[2], i[3]); },
    commit() { g.setDrawRange(0, ni); for (const b of [clip, aux, col, idx]) b.needsUpdate = true; mesh.visible = ni > 0; } };
  return api;
}

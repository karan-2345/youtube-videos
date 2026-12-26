// scenes/3d/lib/pipe.js -- long pipe runs that can be laid open: a tube along a path, its front half cut away between two
// points (uA .. uB, metres along the path), the cut faces, and the water inside (same look as in the machine).
//   buildPipe({ pts, rIn, rOut, side, mat, joints }) -> { group, len, U, at(s), frame(s) }     side: the way the open half faces
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { patch } from './common.js';
import { WATER, waterU, noiseTex } from './flow.js';

export function buildPipe({ pts, rIn = .078, rOut = .092, side = [0, .25, 1], M, step = .12, joints = 3, seg = 14, tension = .5 }) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), false, 'centripetal', tension); curve.arcLengthDivisions = 2000; const len = curve.getLength(), n = Math.ceil(len / step), sideAt = (s) => new THREE.Vector3(...(typeof side === 'function' ? side(s, len) : side)).normalize();
  const F = []; for (let i = 0; i <= n; i++) { const u = i / n, c = curve.getPointAt(u), t = curve.getTangentAt(u), S = sideAt(u * len), N = S.clone().addScaledVector(t, -S.dot(t)).normalize(), B = new THREE.Vector3().crossVectors(t, N); F.push([c, t, N, B, u * len]); }
  const U = { ...waterU(), tN: { value: noiseTex() }, uA: { value: 0 }, uB: { value: 0 }, uFat: { value: 1 }, uFill: { value: 1e4 }, uFillA: { value: -1 }, uD: { value: 0 }, uSp: { value: 0 }, uPr: { value: 0 }, uFront: { value: -1e4 }, uRel: { value: 1e5 }, uWave: { value: 0 }, uGlow: { value: 0 } };
  // skin(arc from, to, radius, inward)
  const strip = (cols, fn) => { const P = [], N = [], C = [], Q = [], I = []; for (let i = 0; i <= n; i++) for (let k = 0; k <= cols; k++) { const [p, nn, q] = fn(F[i], k / cols); const c = F[i][0]; P.push(p.x, p.y, p.z); N.push(nn.x, nn.y, nn.z); C.push(c.x, c.y, c.z); Q.push(F[i][4], q); } for (let i = 0; i < n; i++) for (let k = 0; k < cols; k++) { const a = i * (cols + 1) + k, b = a + 1, c = a + cols + 1, d = c + 1; I.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(Q, 2)); g.setIndex(I); return g; };
  const tube = (a0, a1, r, sg) => strip(seg, ([c, , N, B], u) => { const a = a0 + (a1 - a0) * u, d = N.clone().multiplyScalar(Math.cos(a)).addScaledVector(B, Math.sin(a)); return [c.clone().addScaledVector(d, r), d.multiplyScalar(sg), u]; });
  const head = 'attribute vec3 aC; attribute vec2 aQ; varying vec2 vQ; varying vec3 vOP; uniform float uFat;', vert = { '#include <begin_vertex>': 'vec3 transformed = aC + (position - aC) * uFat; vQ = aQ; vOP = position;' };
  const pipeMat = (o, front, inside) => { const m = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }), { uniforms: U, vHead: head, vert, fHead: `varying vec2 vQ; varying vec3 vOP; uniform float uA, uB, uGlow; uniform vec3 uLite;`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
      ${front ? 'if (vQ.x > uA && vQ.x < uB) discard;' : ''} ${inside === 2 ? 'if (vQ.x < uA || vQ.x > uB) discard;' : ''}
      { float n1 = vnoise3(vOP * 11.), n2 = vnoise3(vOP * 60.); diffuseColor.rgb *= .74 + .30 * n1 + .16 * n2; ${inside ? '' : 'diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.62, .44, .34), smoothstep(.62, .82, n1 * .6 + n2 * .4) * .7);'} }` } }); return m; };
  const zinc = { color: '#a7adb1', roughness: .40, metalness: .85 }, group = new THREE.Group();
  const back = new THREE.Mesh(tube(Math.PI / 2, 3 * Math.PI / 2, rOut, 1), pipeMat(zinc, false)), front = new THREE.Mesh(tube(-Math.PI / 2, Math.PI / 2, rOut, 1), pipeMat(zinc, true)), inner = new THREE.Mesh(tube(Math.PI / 2, 3 * Math.PI / 2, rIn, -1), pipeMat({ color: '#6d7377', roughness: .55, metalness: .4 }, false, 1));
  const lip = (s) => strip(1, ([c, , N, B], u) => [c.clone().addScaledVector(B, s * (rIn + (rOut - rIn) * u)), N.clone(), u]);
  const faces = new THREE.Mesh(mergeGeometries([lip(1), lip(-1)]), pipeMat({ color: '#d4d7d9', roughness: .4, metalness: .3, emissive: '#202224' }, false, 2)); for (const m of [back, front, inner, faces]) { m.castShadow = m !== inner && m !== faces; m.receiveShadow = true; m.frustumCulled = false; }
  // the water: a flat strip across the opened pipe
  const wg = strip(6, ([c, , N, B], u) => [c.clone().addScaledVector(B, (u * 2 - 1) * rIn).addScaledVector(N, -.002), N.clone(), u * 2 - 1]);
  const wm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U, vertexShader: 'attribute vec3 aC; attribute vec2 aQ; varying vec2 vQ; varying vec3 vN, vV; uniform float uFat; void main(){ vQ = aQ; vec4 mv = modelViewMatrix * vec4(aC + (position - aC) * uFat, 1.); vN = normalMatrix * normal; vV = -mv.xyz; gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec2 vQ; varying vec3 vN, vV; uniform sampler2D tN; uniform float uFill, uFillA, uD, uSp, uPr, uFront, uWave, uGlow, uA, uB, uRel; ${WATER}
      void main(){ if (vQ.x < uA || vQ.x > uB) discard; float y = vQ.y * ${rIn.toFixed(4)}; float end = uFill - vQ.x + y * .35; if (end < 0. || vQ.x < uFillA) discard; float d = ${rIn.toFixed(4)} - abs(y);
        float vel = 1. - .35 * vQ.y * vQ.y; vec2 p = vec2(vQ.x - uD, y); vec3 a = texture2D(tN, p * vec2(1.1, 3.1)).rgb, b = texture2D(tN, (p + vec2(uD * .22, .31)) * vec2(1.7, 4.3)).rgb; vec3 n = mix(a, b, .5); n = clamp((n - .5) * 1.35 + .5, 0., 1.);
        float beh = vQ.x - uFront; float wave = uWave * (exp(-abs(beh) * 26.) + .25 * exp(-max(beh, 0.) * 1.2) * step(0., beh) * smoothstep(.45, 1., sin(beh * 26.)));
        vec4 c = waterLook(d, n, uSp * vel, step(.02, uPr) * smoothstep(0., .04, beh) * smoothstep(.035, -.035, vQ.x - uRel + (n.r - .5) * .22), wave, 1.); c.rgb += vec3(.55, .75, .95) * smoothstep(.05, .0, end) * .8; c.rgb += uLite * uGlow;
        vec3 N = normalize(normalize(vN) + vec3((n.r - .5) * .5, (n.g - .5) * .5, 0.)), V = normalize(vV); c.rgb += vec3(1.) * pow(max(dot(reflect(-V, N), normalize(vec3(.35, .75, .55))), 0.), 40.) * .3; gl_FragColor = vec4(c.rgb, c.a); }` });
  const water = new THREE.Mesh(wg, wm); water.renderOrder = 3; water.frustumCulled = false; group.add(back, front, inner, faces, water);
  // flanged joints
  if (joints && M) { const prof = [[rOut, -.030], [rOut + .062, -.030], [rOut + .062, -.002], [rOut + .056, 0], [rOut + .062, .002], [rOut + .062, .030], [rOut, .030]].map(([r, y]) => new THREE.Vector2(r, y)); const jg = new THREE.LatheGeometry(prof, 40), bg = new THREE.CylinderGeometry(.013, .013, .092, 6), k = Math.floor((len - .6) / joints), jm = new THREE.InstancedMesh(jg, M.zinc, k), bm = new THREE.InstancedMesh(bg, M.steel, k * 8), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < k; i++) { const f = frame((i + 1) * joints); q.setFromUnitVectors(Y, f.t); jm.setMatrixAt(i, new THREE.Matrix4().compose(f.p, q, new THREE.Vector3(1, 1, 1))); for (let j = 0; j < 8; j++) { const a = (j + .5) / 8 * 2 * Math.PI, o = f.n.clone().multiplyScalar(Math.cos(a)).addScaledVector(f.b, Math.sin(a)).multiplyScalar(rOut + .034); bm.setMatrixAt(i * 8 + j, new THREE.Matrix4().compose(f.p.clone().add(o), q, new THREE.Vector3(1, 1, 1))); } } for (const m of [jm, bm]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; group.add(m); } group.userData.joints = [jm, bm]; }
  function frame(s) { const u = Math.min(1, Math.max(0, s / len)), p = curve.getPointAt(u), t = curve.getTangentAt(u), S = sideAt(s), nn = S.clone().addScaledVector(t, -S.dot(t)).normalize(); return { p, t, n: nn, b: new THREE.Vector3().crossVectors(t, nn) }; }
  return { group, len, U, frame, curve, front, water, rIn, rOut };
}

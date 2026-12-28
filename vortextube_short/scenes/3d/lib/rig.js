// scenes/3d/lib/rig.js -- the vortex tube as a machine of glass and brass. Units: bore radius = 1; the axis is y; the cold end is at y = 0, the hot end at y = 10.
// From below: cold nozzle, bottom plate, the ring with six slots inside a glass chamber (compressed air comes in from +x), top plate, the glass tube,
// the hot end with its cone on three thin arms, and a cream enamel stand beside it. `explode(u)` pulls the parts apart along the axis.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { cast } from './studio.js';
import { hsh, mulberry } from './common.js';

const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
export const merge = (Ls) => mergeGeometries(Ls.map((g) => (g.index ? g.toNonIndexed() : g)).map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; }));
export const mesh = (g, m, cast_ = true) => { const q = new THREE.Mesh(g, m); q.castShadow = cast_; q.receiveShadow = true; return q; };
/** a turned part: every step of the profile keeps its own hard edge, and every edge gets a small bevel that catches the light */
export function turned(pts, seg = 96, bev = .018) {
  const P = []; const n = pts.length; for (let i = 0; i < n; i++) { const [x, y] = pts[i]; if (i === 0 || i === n - 1 || bev <= 0) { P.push([x, y]); continue; } const cut = (q) => { const dx = q[0] - x, dy = q[1] - y, l = Math.sqrt(dx * dx + dy * dy) || 1, b = Math.min(bev, l * .4); return [x + dx / l * b, y + dy / l * b]; }; P.push(cut(pts[i - 1]), cut(pts[i + 1])); }
  const G = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) < 1e-5) continue; G.push(new THREE.LatheGeometry([V2(...a), V2(...b)], seg)); } return merge(G);
}
export const hex = (r, h, b = .03) => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; i ? s.lineTo(r * Math.cos(a), r * Math.sin(a)) : s.moveTo(r, 0); } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2 }).translate(0, 0, b).rotateX(-Math.PI / 2); };
/** a hexagon with a round hole */
export const hexRing = (r, ri, h, b = .03) => { const s = new THREE.Shape(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; i ? s.lineTo(r * Math.cos(a), r * Math.sin(a)) : s.moveTo(r, 0); } s.closePath(); const q = new THREE.Path(); q.moveTo(ri, 0); q.absarc(0, 0, ri, 0, Math.PI * 2, true); s.holes.push(q); return new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 64 }).translate(0, 0, b).rotateX(-Math.PI / 2); };

// ================================================================== glass: a clear skin with bright rims; the light it mirrors is worked out in the shader
export const GL = { uCutY: { value: 99 }, uGl: { value: 1 }, uRim: { value: 1 } };
export function glassMat(side, { edge = 1, U = GL } = {}) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...U, uE: { value: edge }, uFr: { value: 0 }, uFy: { value: -9 }, tG: { value: null } },
    vertexShader: 'varying vec3 vN, vW, vP; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vP = position; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform float uCutY, uGl, uE, uFr, uFy, uRim; uniform sampler2D tG; varying vec3 vN, vW, vP;
      float bar(float x, float a, float b, float s){ return smoothstep(a - s, a + s, x) * smoothstep(b + s, b - s, x); }
      vec3 env(vec3 r){ float az = atan(r.x, r.z), y = r.y; vec3 c = mix(vec3(.16, .15, .12), vec3(.05, .09, .08), smoothstep(-.5, .1, y)); float w = bar(az, -1.75, -1.10, .02) * bar(y, -.55, .62, .02); w *= 1. - .75 * bar(fract(y * 3.4), .0, .07, .01); w *= 1. - .75 * bar(az, -1.44, -1.41, .008); c += vec3(1., .90, .74) * 2.6 * w; c += vec3(1., .56, .28) * 1.8 * bar(az, 1.35, 1.52, .03) * bar(y, -.6, .6, .1); c += vec3(.55, .74, .90) * .55 * bar(az, .55, .95, .12) * bar(y, -.4, .7, .15); return c; }
      void main(){ if (vP.y > uCutY) discard; vec3 v = normalize(vW - cameraPosition), n = normalize(vN); if (dot(n, v) > 0.) n = -n; float nv = max(-dot(n, v), 0.), F = .035 + .965 * pow(max(1. - nv, 0.), 5.), ed = pow(max(1. - nv, 0.), 2.6);
        vec3 c = env(reflect(v, n)) * F * 1.7 + vec3(.80, .92, .90) * ed * .34 * uRim; float a = clamp(.025 + .34 * ed, 0., 1.) * uE;
        if (uFr > .002) { float az = atan(vP.z, vP.x); vec2 q = vec2(az * 1.3, vP.y); vec4 g1 = texture2D(tG, q * .42), g2 = texture2D(tG, q * 1.3 + g1.rg * .06); float h = uFy + 1.1 * (g1.g - .5) + .5 * (g2.r - .5), f = smoothstep(h + .35, h - .9, vP.y); float fern = smoothstep(.42, .62, g2.b * .5 + g2.a * .5 + .25 * f); f *= mix(.25, 1., fern) * uFr; c = mix(c, vec3(.74, .85, .95) * (.52 + .55 * g2.a), f * .85); a = mix(a, .88, f * .8); }
        gl_FragColor = vec4(c * uE * uGl, a * uGl); }` });
}
/** a glass body, drawn in two passes: its far side, then (after the air inside) its near side */
export function glass(geo, o = {}) { const g = new THREE.Group(), b = new THREE.Mesh(geo, glassMat(THREE.BackSide, o)), f = new THREE.Mesh(geo, glassMat(THREE.FrontSide, o)); b.renderOrder = o.back ?? 6; f.renderOrder = o.front ?? 40; g.add(b, f); if (o.depth) { const d = new THREE.Mesh(o.depth, new THREE.ShaderMaterial({ transparent: true, colorWrite: false, depthWrite: true, uniforms: { uCutY: GL.uCutY }, vertexShader: 'varying float vY; void main(){ vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying float vY; uniform float uCutY; void main(){ if (vY > uCutY) discard; gl_FragColor = vec4(1.); }' })); d.renderOrder = 99; g.add(d); } g.userData.mats = [b.material, f.material]; return g; }
const tubeGeo = (ri, ro, y0, y1, seg = 128) => { const b = (ro - ri) / 2, m = (ri + ro) / 2; const pr = [V2(ri, y1 - b), V2(ri, y0 + b)]; for (let i = 1; i < 8; i++) { const a = Math.PI + Math.PI * i / 8; pr.push(V2(m + b * Math.cos(a), y0 + b + b * Math.sin(a))); } pr.push(V2(ro, y0 + b), V2(ro, y1 - b)); for (let i = 1; i < 8; i++) { const a = Math.PI * i / 8; pr.push(V2(m + b * Math.cos(a), y1 - b + b * Math.sin(a))); } pr.push(V2(ri, y1 - b)); const g = new THREE.LatheGeometry(pr, seg); g.computeVertexNormals(); return g; };

// ================================================================== materials
export function buildMats(G, envs) {
  const F = { uFr: { value: 0 }, uFy: { value: -9 } };                              // frost: how much, and up to which height it has grown
  const FROST = `{ vec4 q = tri(vOP * .55), q2 = tri(vOP * 1.6 + q.rgb * .12); float h = uFy + 1.1 * (q.r - .5) + .5 * (q2.r - .5); float f = smoothstep(h + .20, h - .80, vOP.y + .55 * max(length(vOP.xz) - .85, 0.)) * uFr; float cr = q2.g * .6 + q2.b * .4, m = smoothstep(.02, .85, f * (.72 + .56 * cr)); gF = m; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.62, .76, .90) * (.80 + .34 * cr), m); metalnessFactor = mix(metalnessFactor, 0., m); roughnessFactor = mix(roughnessFactor, .80, m); }`;
  const m = {
    brass: cast({ color: '#d39a56', metalness: 1, roughness: .23, envMap: envs.brass, envMapIntensity: 1.05 }, { tex: G, k: .55, bump: .012, rough: .07, dirt: .05 }),
    cold: cast({ color: '#c6ced0', metalness: 1, roughness: .30, envMap: envs.brass, envMapIntensity: 1.05 }, { tex: G, k: .55, bump: .30, rough: .07, dirt: .05, head: 'uniform float uFr, uFy; float gF = 0.;', ext: FROST, nrm: 'h = mix(.5, tri(vOP * 1.6).b * 1.3 + tri(vOP * 1.1).a * .7, gF);', uniforms: F }),
    copper: cast({ color: '#cf7446', metalness: 1, roughness: .27, envMap: envs.brass, envMapIntensity: 1.1 }, { tex: G, k: .7, bump: .004, rough: .03, dirt: .03 }),
    steel: cast({ color: '#c3c7c6', metalness: 1, roughness: .24, envMap: envs.brass, envMapIntensity: .95 }, { tex: G, k: .6, bump: .012, rough: .08 }),
    enamel: cast({ color: '#e7d8bb', metalness: 0, roughness: .24, clearcoat: .5, clearcoatRoughness: .15 }, { tex: G, k: .22, bump: .10, rough: .10, dirt: .06, physical: true }),
    green: cast({ color: '#1e5144', metalness: 0, roughness: .30, clearcoat: .5, clearcoatRoughness: .2 }, { tex: G, k: .22, bump: .12, rough: .10, dirt: .08, physical: true }),
    red: cast({ color: '#b8401f', metalness: 0, roughness: .32 }, { tex: G, k: .5, bump: .06, rough: .10 }), rubber: new THREE.MeshStandardMaterial({ color: '#23211e', roughness: .7 }) };
  return { ...m, F };
}

// ================================================================== the ring with the six slots
export const SW = .13, RO = 1.30;                                                     // width of a slot; outer radius of the ring
export function slotRing(y0, y1) {
  const ac = (x) => Math.acos(Math.min(1, x)), G = [], n = 16; for (let k = 0; k < 6; k++) { const p = k * Math.PI / 3, lead = (r) => p - ac(1 / r), trail = (r) => p + Math.PI / 3 - ac((1 - SW) / r), s = new THREE.Shape(), pt = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
    s.moveTo(...pt(1, lead(1))); for (let i = 1; i <= n; i++) { const r = 1 + (RO - 1) * i / n; s.lineTo(...pt(r, lead(r))); } for (let i = 1; i <= n; i++) s.lineTo(...pt(RO, lead(RO) + (trail(RO) - lead(RO)) * i / n)); for (let i = 1; i <= n; i++) { const r = RO + (1 - RO) * i / n; s.lineTo(...pt(r, trail(r))); } for (let i = 1; i < n; i++) s.lineTo(...pt(1, trail(1) + (lead(1) - trail(1)) * i / n)); s.closePath();
    G.push(new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0, 0)); } return merge(G);
}

export function buildRig(G, envs) {
  const m = buildMats(G, envs), root = new THREE.Group(), P = {}; const part = (k, up, ...L) => { const g = new THREE.Group(); L.forEach((q) => g.add(q)); g.userData.up = up; P[k] = g; root.add(g); return g; };
  // ---- the cold end: plate, hexagon, nozzle that opens out
  part('cold', -3.4, mesh(turned([[.46, .1], [.46, -.55], [.50, -.75], [.60, -1.42], [.64, -1.50], [.76, -1.50], [.80, -1.44], [.80, -1.30], [.74, -1.24], [.72, -.80], [.84, -.74], [.84, -.62]], 128), m.cold), mesh(hexRing(1.16, .70, .46).translate(0, -.60, 0), m.cold));
  part('plate', -1.6, mesh(turned([[.46, .10], [.46, -.12], [2.12, -.12], [2.20, -.06], [2.20, .04], [2.12, .10], [.46, .10]], 128), m.cold));
  const bolt = (y, dn = 1) => { const L = []; for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; L.push(hex(.115, .13, .015).scale(1, dn, 1).translate(1.98 * Math.cos(a), y, -1.98 * Math.sin(a))); } return merge(L); }; P.plate.add(mesh(bolt(-.13, -1), m.cold), mesh(turned([[1.93, .10], [1.92, .125], [.475, .125], [.465, .10]], 128, .004), m.green));
  // ---- the ring: a floor and a roof with the slots between them (the roof lifts off for the cut)
  const low = mesh(turned([[1, .30], [1, .10], [RO, .10], [RO, .30], [1, .30]], 96, .006), m.copper), mid = mesh(slotRing(.30, .55), m.copper), mid2 = mesh(slotRing(.55, .80), m.copper), roof = mesh(turned([[1, 1.0], [1, .80], [RO, .80], [RO, 1.0], [1, 1.0]], 96, .006), m.copper); part('ring', 0, low, mid, mid2, roof);
  // ---- the chamber: glass wall, and the pipe the air comes in by
  const wall = glass(tubeGeo(1.94, 2.06, .10, 1.0), { back: 5, front: 41, depth: new THREE.CylinderGeometry(2.05, 2.05, .9, 64, 1, true).translate(0, .55, 0) }); part('wall', .9, wall); const post = []; for (let i = 0; i < 8; i++) { const a = (i + .5) * Math.PI / 4; post.push(new THREE.CylinderGeometry(.055, .055, .9, 16).translate(1.98 * Math.cos(a), .55, -1.98 * Math.sin(a))); }
  const pipe = glass(tubeGeo(.29, .37, 2.1, 9.4, 64).rotateZ(-Math.PI / 2).translate(0, .55, -1.66), { back: 5, front: 41, depth: new THREE.CylinderGeometry(.36, .36, 7.3, 32, 1, true).rotateZ(-Math.PI / 2).translate(5.75, .55, -1.66) }), boss = mesh(merge([turned([[.42, 1.12], [.42, 2.0], [.50, 2.05], [.50, 2.48], [.46, 2.55], [.29, 2.55], [.29, 1.12]], 64).rotateZ(-Math.PI / 2).translate(0, .55, -1.66), hexRing(.62, .40, .30, .02).rotateZ(-Math.PI / 2).translate(2.15, .55, -1.66)]), m.brass); P.wall.add(pipe, boss); P.pipe = pipe; P.boss = boss;
  // ---- the top plate and the glass tube
  part('lid', 2.0, mesh(turned([[1.24, 1.0], [2.12, 1.0], [2.20, 1.06], [2.20, 1.16], [2.12, 1.22], [1.62, 1.22], [1.56, 1.30], [1.56, 1.62], [1.50, 1.68], [1.24, 1.68], [1.24, 1.0]], 128), m.green), mesh(bolt(1.22), m.brass));
  const tg = tubeGeo(1.0, 1.20, 1.0, 10.5, 144), tube = glass(tg, { back: 5, front: 42, depth: new THREE.CylinderGeometry(1.19, 1.19, 9.5, 64, 32, true).translate(0, 5.75, 0) }); part('tube', 3.4, tube);
  // the cut face of the glass, for the shots from above
  const cap = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.20, 144).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: true, vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 vP; void main(){ float r = (length(vP.xz) - 1.) / .2, e = min(r, 1. - r), a = atan(vP.x, vP.z); vec3 c = mix(vec3(.42, .50, .44), vec3(.06, .15, .125), smoothstep(.0, .35, e)); c += vec3(1., .95, .85) * .55 * smoothstep(.10, .02, abs(r - .06)) ; c += vec3(1., .92, .78) * .5 * pow(max(cos(a + 1.1), 0.), 6.) + vec3(.6, .78, .9) * .22 * pow(max(cos(a - 1.9), 0.), 8.); gl_FragColor = vec4(c, .94); }' })); cap.renderOrder = 43; cap.visible = false; root.add(cap);
  // ---- the hot end: a brass ferrule, three thin arms, and the cone on its screw
  const arms = []; for (let i = 0; i < 3; i++) { const a = i * 2.0944 + .52; arms.push(new RoundedBoxGeometry(1.24, .09, .12, 2, .02).translate(.72, 11.20, 0).rotateY(a), new RoundedBoxGeometry(.12, .85, .14, 2, .02).translate(1.30, 10.82, 0).rotateY(a)); }
  part('hot', 5.0, mesh(turned([[1.21, 10.05], [1.40, 10.05], [1.44, 10.12], [1.44, 10.42], [1.40, 10.5], [1.21, 10.5], [1.21, 10.05]], 128), m.brass), mesh(merge(arms), m.brass), mesh(turned([[0, 11.05], [.24, 11.05], [.26, 11.1], [.26, 11.32], [.2, 11.38], [0, 11.38]], 48), m.brass));
  const coneG = turned([[0, 9.12], [.05, 9.13], [.80, 10.02], [.80, 10.12], [.74, 10.18], [.17, 10.22], [.17, 11.9], [0, 11.9]], 128, .012), knob = []; for (let i = 0; i < 20; i++) knob.push(new THREE.CylinderGeometry(.05, .05, .34, 10).translate(.50 * Math.cos(i * .31416), 12.05, .50 * Math.sin(i * .31416))); part('cone', 7.0, mesh(coneG, m.steel), mesh(merge([turned([[0, 11.82], [.46, 11.82], [.52, 11.88], [.52, 12.22], [.46, 12.28], [0, 12.28]], 64), ...knob]), m.green));
  // ---- the stand: a cast column to the left of the tube, two arms with split clamps, a heavy foot
  const st = new THREE.Group(), X = -3.35, Z = -1.7, B = -7, L = [new RoundedBoxGeometry(.92, 17.2, .62, 4, .16).translate(X, B + 8.6, Z), new RoundedBoxGeometry(.40, 16.0, .84, 3, .1).translate(X, B + 8.2, Z), new RoundedBoxGeometry(2.0, .7, 1.7, 4, .2).translate(X, B + .85, Z)], C = [], S = []; for (const y of [2.55, 8.55]) { L.push(new RoundedBoxGeometry(2.55, .42, .40, 3, .08).translate(-2.45, 0, 0).rotateY(-Math.atan2(Z, X) + Math.PI).translate(0, y, 0)); C.push(turned([[1.21, y - .24], [1.36, y - .24], [1.42, y - .18], [1.42, y + .18], [1.36, y + .24], [1.21, y + .24], [1.21, y - .24]], 128)); S.push(hex(.17, .2, .02).rotateX(Math.PI / 2).translate(X, y, Z + .32)); }
  st.add(mesh(merge(L), m.enamel)); const foot = mesh(new RoundedBoxGeometry(14, .55, 11, 5, .22).translate(-.6, B + .27, -.6), m.green); st.add(foot); P.foot = foot; P.clamps = mesh(merge(C), m.enamel); st.add(P.clamps, mesh(merge(S), m.brass)); P.stand = st; root.add(st);
  // ---- ice needles that grow round the mouth of the cold nozzle and on the plate
  const needle = new THREE.ConeGeometry(.5, 1, 5, 1).translate(0, .5, 0), nN = 1100, ice = new THREE.InstancedMesh(needle, new THREE.MeshPhysicalMaterial({ color: '#dcecf8', roughness: .16, metalness: 0, emissive: '#5f8fb8', emissiveIntensity: .22, envMap: envs.shop, envMapIntensity: 1.3, flatShading: true }), nN); ice.castShadow = false; ice.receiveShadow = true; ice.frustumCulled = false; root.add(ice);
  const R = mulberry(5), Ns = []; for (let i = 0; i < nN; i++) { const a = R() * 6.283, q = R(); let r, y, n; if (q < .55) { r = .78 + .02 * R(); y = -1.48 + .26 * R(); n = V3(Math.cos(a), -.35 - .6 * R(), Math.sin(a)); } else if (q < .72) { r = .66 + .1 * R(); y = -1.50; n = V3(Math.cos(a) * .4, -1, Math.sin(a) * .4); } else if (q < .86) { r = .735; y = -1.2 + .4 * R(); n = V3(Math.cos(a), .1, Math.sin(a)); } else { r = .9 + 1.2 * R(); y = -.12; n = V3((R() - .5) * .8, -1, (R() - .5) * .8); } n.x += (R() - .5) * .8; n.y += (R() - .5) * .5; n.z += (R() - .5) * .8; n.normalize(); Ns.push({ p: V3(r * Math.cos(a), y, r * Math.sin(a)), q: new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), n), l: .05 + .17 * R() ** 2.2, w: .010 + .016 * R(), s: R() }); }
  const M = new THREE.Matrix4(), sc = V3();
  const api = { group: root, P, m, tube, wall, pipe, cap, ice, low, mid, mid2, roof, spots: Ns,
    /** f: 0..1 how far the frost has come */
    frost(f) { m.F.uFr.value = Math.min(1, f * 1.4); m.F.uFy.value = -1.6 + 1.55 * f; for (const mm of [...tube.userData.mats, ...wall.userData.mats]) { mm.uniforms.uFr.value = 0; mm.uniforms.tG.value = G; } for (const mm of wall.userData.mats) { mm.uniforms.uFr.value = f * .8; mm.uniforms.uFy.value = -.4 + 1.0 * f; } Ns.forEach((q, i) => { const g = Math.min(1, Math.max(0, f * 1.6 - q.s * .6)); sc.set(q.w * Math.min(1, g * 3), Math.max(1e-4, q.l * g), q.w * Math.min(1, g * 3)); M.compose(q.p, q.q, sc); ice.setMatrixAt(i, M); }); ice.instanceMatrix.needsUpdate = true; ice.visible = f > .01; },
    explode(u) { for (const g of Object.values(P)) if (g.userData.up !== undefined) g.position.y = g.userData.up * u; ice.position.y = P.cold.userData.up * u; },
    /** cut everything above height y away (99 = whole) */
    cut(y) { GL.uCutY.value = y; const on = y < 50; cap.visible = on && y > 1.7; cap.position.y = y; P.hot.visible = P.cone.visible = P.lid.visible = !on || y > 1.7; if (on) P.hot.visible = P.cone.visible = false; roof.visible = mid2.visible = !on || y > .9; P.clamps.visible = !on; } };
  return api;
}

/** a dial thermometer that faces +z: -40 .. 160 degrees C; coloured from sky blue to vermilion */
export function buildDial(m, { lo = -40, hi = 160, R = 1, zones = true, big = 20, mark = null } = {}) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d'); x.fillStyle = '#f6ecd8'; x.fillRect(0, 0, S, S); x.translate(S / 2, S / 2); const ang = (v) => (-225 + 270 * (v - lo) / (hi - lo)) * Math.PI / 180;
  if (zones) { const n = 90; for (let i = 0; i < n; i++) { const v = lo + (hi - lo) * i / n, k = v < 21 ? Math.min(1, (21 - v) / 45) : Math.min(1, (v - 21) / 100), a = v < 21 ? [47, 118, 184] : [214, 83, 50], b = [240, 222, 190]; x.strokeStyle = `rgb(${a.map((q, j) => Math.round(b[j] + (q - b[j]) * k)).join(',')})`; x.lineWidth = 46; x.beginPath(); x.arc(0, 0, 440, ang(v) - .004, ang(v + (hi - lo) / n) + .004); x.stroke(); } }
  x.strokeStyle = '#2a2019'; const st = big / 4; for (let v = lo; v <= hi + .01; v += st) { const a = ang(v), B = Math.abs(v / big - Math.round(v / big)) < 1e-6; x.lineWidth = B ? 13 : 6; x.beginPath(); x.moveTo(Math.cos(a) * 408, Math.sin(a) * 408); x.lineTo(Math.cos(a) * (B ? 344 : 374), Math.sin(a) * (B ? 344 : 374)); x.stroke(); if (B && Math.round(v / big) % 2 === 0) { x.fillStyle = '#2a2019'; x.font = '800 88px "Barlow Semi Condensed"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(Math.round(v)).replace('-', '−'), Math.cos(a) * 262, Math.sin(a) * 262 + 4); } } x.font = '800 92px "Barlow Semi Condensed"'; x.fillStyle = '#2a2019'; x.textAlign = 'center'; x.fillText('°C', 0, 268);
  if (mark !== null) { const a = ang(mark); x.save(); x.rotate(a); x.fillStyle = '#1e6a4c'; x.beginPath(); x.moveTo(398, 0); x.lineTo(462, -30); x.lineTo(462, 30); x.closePath(); x.fill(); x.strokeStyle = '#1e6a4c'; x.lineWidth = 12; x.beginPath(); x.moveTo(330, 0); x.lineTo(410, 0); x.stroke(); x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const g = new THREE.Group();
  g.add(mesh(turned([[0, -.30], [R + .02, -.30], [R + .12, -.20], [R + .12, .14], [R + .06, .22], [R - .02, .22], [R - .04, .06]], 96, .02).rotateX(Math.PI / 2), m.brass)); const face = new THREE.Mesh(new THREE.CircleGeometry(R - .02, 96), new THREE.MeshStandardMaterial({ map: t, roughness: .55, envMapIntensity: .6 })); face.position.z = .06; face.receiveShadow = true; g.add(face);
  const s = new THREE.Shape(); s.moveTo(-.24, -.045); s.lineTo(.62, -.014); s.lineTo(.74, 0); s.lineTo(.62, .014); s.lineTo(-.24, .045); s.closePath(); const nd = new THREE.Group(); nd.add(mesh(new THREE.ExtrudeGeometry(s, { depth: .025, bevelEnabled: true, bevelSize: .006, bevelThickness: .006, bevelSegments: 1 }), m.red), mesh(new THREE.CylinderGeometry(.085, .085, .07, 32).rotateX(Math.PI / 2).translate(0, 0, .02), m.brass)); nd.position.z = .12; nd.scale.setScalar(R); g.add(nd);
  return { group: g, set(v) { nd.rotation.z = -ang(v); } };
}

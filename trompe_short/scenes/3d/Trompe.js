// scenes/3d/Trompe.js -- the trompe, invented one problem at a time. One place: a mountain river with a five-metre fall, and under it a pipe, a chamber, a second
// shaft and an air main that are added as the story needs them. Every shot is a camera, a cut plane, a stage of the machine and how far its water has travelled;
// everything is a pure function of t.
import * as THREE from 'three';
import { V3, cl, mix, lin, sm, fadeWin, hsh, mesh } from './lib/common.js';
import { buildType } from './lib/type.js';
import { grainTex } from './lib/studio.js';
import { buildMats, calm } from './lib/materials.js';
import { buildWorld, S0, S1 } from './lib/world.js';
import { buildSection } from './lib/section.js';
import { CUTZ, SUN, GOLD, GOLDW, SNOW, rockGeo } from './lib/nature.js';
import { buildBubbles, stream, LT, LP, YO, RT, TUBES, tubeAngle, redness } from './lib/bubbles.js';
import { buildRig, buildHead } from './lib/rig.js';
import { buildComp } from './lib/comp.js';
import { buildDrill, buildMines, DR } from './lib/works.js';
import { buildDrops } from './lib/drops.js';
import { height, lipx, NL, XD, RD, XR, XA, YL, YP, LC, CH, squeeze } from './lib/plan.js';

const TAU = 2 * Math.PI, Q = new URLSearchParams(location.search), SS = +(Q.get('ss') || 1.25);
export async function setup({ renderer, data, overlay: ov }) {
  const A = data.anchors, D = data.duration, CUTS = data.shots.cuts; for (const k of Object.keys(A)) if (!Number.isFinite(A[k])) throw new Error('bad anchor ' + k);
  if (Q.has('cover')) document.getElementById('overlay')?.style.setProperty('display', 'none');
  const st = (n) => { const c = CUTS.find((x) => x[0] === n); if (!c) throw new Error('no shot ' + n); return c[1]; }, en = (n) => { const i = CUTS.findIndex((x) => x[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D; };
  const shotAt = (t) => { let s = CUTS[0][0]; for (const [n, a] of CUTS) if (t >= a - 1e-6) s = n; return s; };
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(45, 1080 / 1920, .08, 6000); scene.fog = new THREE.FogExp2('#8fb0d2', .0010);
  THREE.ShaderChunk.opaque_fragment = THREE.ShaderChunk.opaque_fragment.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', 'vec3 oLc = outgoingLight; if (any(isnan(oLc))) oLc = vec3(0.); gl_FragColor = vec4(clamp(oLc, vec3(0.), vec3(2.5)), diffuseColor.a);');      // no NaN or Inf pixels, and no sun glint so bright that the lens blur turns it into a cluster of dots
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; GOLD.value = .22;
  const W = await buildWorld({ renderer }), wU = W.U; scene.add(W.group); const sec = buildSection(W.T), sU = sec.U; scene.add(sec.mesh);
  scene.environment = (() => { const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(); s.add(W.set.sky.clone()); return pm.fromScene(s, 0, .1, 100).texture; })();
  { // water mirrors only sky: below the horizon its own map goes on in blue, or ripples pick up the green of the ground as patches
    const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), k = W.set.sky.clone(); k.material = W.set.sky.material.clone(); const f0 = k.material.fragmentShader; k.material.fragmentShader = f0.replace('c = mix(vec3(.42, .54, .66), vec3(.13, .16, .10), smoothstep(0., -.12, d.y));', 'c = vec3(0.); c = d.y < 0. ? mix(vec3(.40, .50, .61), vec3(.13, .20, .30), smoothstep(0., -.45, d.y)) : mix(vec3(.40, .50, .61), vec3(.20, .31, .48), smoothstep(0., .75, d.y)); c += vec3(1., .93, .82) * .55 * pow(max(dot(d, uSun), 0.), 5.);'); if (k.material.fragmentShader === f0) throw new Error('sky: nothing to replace'); k.material.uniforms.tN.value = W.T.tN.value; s.add(k); const e = pm.fromScene(s, .02, .1, 100).texture; for (const o of [W.set.river, W.set.funnel]) { o.material.envMap = e; o.material.envMapIntensity = .8; } }
  const sun = new THREE.DirectionalLight('#fff0da', 4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); scene.add(sun, sun.target);
  const M = buildMats(grainTex()), CRIM = data.palette.accent, signal = M.signal(CRIM), paint = M.paint('#3f4a50', { roughness: .6, metalness: .2 });
  const rig = buildRig(M), head = buildHead(M, { signal, paint }), bub = buildBubbles(6000), hero = buildBubbles(4), drops = buildDrops(9000); hero.mesh.renderOrder = 5; drops.mesh.renderOrder = 9; calm(rig.group); calm(head.group); scene.add(rig.group, head.group, bub.mesh, hero.mesh, drops.mesh); for (const m of rig.clipped) m.clippingPlanes = [W.set.plane];
  // the machines on the bank are built the first time a shot needs them
  const CX = -8.5, CZ = .35, CY = height(CX, CZ) + .05; let comp = null, drill = null, mines = null;
  const getComp = () => { if (!comp) { comp = buildComp(M, { signal, paint }); comp.group.position.set(CX, CY, CZ); calm(comp.group); scene.add(comp.group); } return comp; };
  const getDrill = () => { if (!drill) { drill = buildDrill(M, W.T, { signal, paint }); calm(drill.group); scene.add(drill.group); } return drill; };
  const getMines = () => { if (!mines) { mines = buildMines(M, { paint, head }); calm(mines.group); scene.add(mines.group); } return mines; };

  // ---- marks: dashes, arrows, the ghost of the bubble as it was at the surface
  const white = new THREE.MeshStandardMaterial({ color: '#eef1f2', roughness: .6, emissive: '#eef1f2', emissiveIntensity: .45 }), crim = new THREE.MeshStandardMaterial({ color: '#a80f1c', roughness: .55, emissive: '#c01326', emissiveIntensity: .45 }), blue = new THREE.MeshStandardMaterial({ color: '#1d4f98', roughness: .55, emissive: '#1d4f98', emissiveIntensity: .5 }); for (const m of [white, crim, blue]) { m.transparent = true; m.depthTest = false; m.fog = false; }
  const marks = new THREE.Group(); scene.add(marks); const dash = (mt, n) => { const o = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mt.clone(), n); o.frustumCulled = false; o.visible = false; o.renderOrder = 20; marks.add(o); return { o, set(a, b, u, th = .02, fill = .58) { o.visible = u > .003; if (!o.visible) return; const d = V3(...b).sub(V3(...a)), l = d.length() / n, q = new THREE.Quaternion().setFromUnitVectors(V3(1, 0, 0), d.clone().normalize()); for (let i = 0; i < n; i++) { const k = cl(u * n - i); o.setMatrixAt(i, new THREE.Matrix4().compose(V3(...a).addScaledVector(d, (i + .5 * fill * k) / n), q, V3(Math.max(1e-4, l * fill * k), th, th))); } o.instanceMatrix.needsUpdate = true; } }; };
  const D1 = dash(white, 30), D2 = dash(white, 30);
  const ring = (() => { const n = 30, o = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), white.clone(), n); o.frustumCulled = false; o.visible = false; o.renderOrder = 20; marks.add(o); return { o, set(x, y, z, r, u) { o.visible = u > .01; o.material.opacity = u; if (!o.visible) return; for (let i = 0; i < n; i++) { const a = i / n * TAU; o.setMatrixAt(i, new THREE.Matrix4().compose(V3(x + Math.cos(a) * r, y + Math.sin(a) * r, z), new THREE.Quaternion().setFromAxisAngle(V3(0, 0, 1), a + Math.PI / 2), V3(r * TAU / n * .55, .011, .004))); } o.instanceMatrix.needsUpdate = true; } }; })();
  /** an arrow that lies in the picture: from (x, y) along angle a, length l, width w */
  const arrow = (mt) => { const o = new THREE.Mesh(new THREE.BufferGeometry(), mt.clone()); o.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(21), 3)); o.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Array.from({ length: 21 }, (_, i) => (i % 3 === 2 ? 1 : 0))), 3)); o.geometry.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6]); o.frustumCulled = false; o.renderOrder = 21; o.visible = false; o.material.side = THREE.DoubleSide; marks.add(o); return { o, set(x, y, z, a, l, w, op = 1) { o.visible = op > .01 && l > .01; if (!o.visible) return; o.material.opacity = op; const P = o.geometry.attributes.position, c = Math.cos(a), s = Math.sin(a), h = Math.min(l * .6, w * 1.5), b = l - h, put = (i, u, v) => P.setXYZ(i, x + c * u - s * v, y + s * u + c * v, z); put(0, 0, w * .24); put(1, 0, -w * .24); put(2, b, -w * .24); put(3, b, w * .24); put(4, b, w * .62); put(5, b, -w * .62); put(6, l, 0); P.needsUpdate = true; } }; };
  const AR = Array.from({ length: 12 }, () => arrow(crim)), AW = arrow(white), AB = arrow(blue), AG = arrow(blue);
  // rubble from the chamber while it is being cut
  const rubble = new THREE.InstancedMesh(rockGeo(77, 1), new THREE.MeshStandardMaterial({ color: '#5d5f62', roughness: .9 }), 90); rubble.frustumCulled = false; rubble.visible = false; scene.add(rubble);

  // ================================================================== cameras
  const spline = (t, K) => { if (t <= K[0][0]) t = K[0][0]; const n = K.length; if (t >= K[n - 1][0]) t = K[n - 1][0]; let i = 0; while (i < n - 2 && t > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], u = (t - a[0]) / h, o = []; for (let c = 1; c < 8; c++) { const d = (b[c] - a[c]) / h, m0 = i ? ((a[c] - K[i - 1][c]) / (a[0] - K[i - 1][0]) * h + d * (a[0] - K[i - 1][0])) / (h + a[0] - K[i - 1][0]) : d, m1 = i + 2 < n ? (d * (K[i + 2][0] - b[0]) + (K[i + 2][c] - b[c]) / (K[i + 2][0] - b[0]) * h) / (h + K[i + 2][0] - b[0]) : d; const u2 = u * u, u3 = u2 * u; o.push((2 * u3 - 3 * u2 + 1) * a[c] + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * b[c] + (u3 - u2) * h * m1); } return { pos: V3(o[0], o[1], o[2]), tgt: V3(o[3], o[4], o[5]), fov: o[6] }; };
  // look at (x, y, z), v = metres from the top of the frame to the bottom there, seen from az (turned right) and el (raised)
  const MV = (T, x, y, z, v, az, el, fov = 32) => { const d = v / 2 / Math.tan(fov * Math.PI / 360); return [T, x + Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, z + Math.cos(az) * Math.cos(el) * d, x, y, z, fov]; };
  const key = (K, t) => { if (t <= K[0][0]) return K[0][1]; for (let i = 1; i < K.length; i++) if (t <= K[i][0]) return mix(K[i - 1][1], K[i][1], sm(t, K[i - 1][0], K[i][0])); return K[K.length - 1][1]; };
  // ---- the opening take on its own clock u (the last shot is the same take on u = t - D): over the bell mouth, through the ground, and down with the bubbles
  const dive = (u) => { const a = .98, b = 2.95, k = cl((u - a) / (b - a)), e = k < .5 ? .5 * (2 * k) ** 1.9 : 1 - .5 * (2 - 2 * k) ** 2.1; return -42.2 * e; };                        // how deep the camera has gone below its station at the surface
  const openCam = (u) => { const q = spline(u, [[-1.10, 3.4, 7.4, 8.4, -.7, -.5, -1.2, 50], [-.35, 1.75, 5.1, 6.5, -1.2, -.5, -.5, 50], [.0, .95, 3.7, 5.35, -1.38, -.62, -.30, 50], [.55, .0, 2.7, 5.4, -1.48, -.95, -.15, 50], [1.05, -.9, .9, 5.9, -1.5, -1.9, 0, 50], [1.45, -1.25, -.45, 6.6, -1.5, -1.5, 0, 48], [2.4, -1.35, .25, 6.9, -1.52, -.55, 0, 46], [3.3, -1.5, 1.1, 11.2, -1.7, -.75, 0, 44]]), d = dive(u); q.pos.y += d; q.tgt.y += d; return q; };
  const openCut = (u) => mix(5.1, 0, sm(u, .30, 1.10)), openS = (u) => 12 + 2.4 * u - dive(u) * .93;
  const pipeY = (T, y, v, az = .0, el = .04, fov = 32, x = XD) => MV(T, x, y, 0, v, az, el, fov);
  const heroY = (t) => mix(-4.2, -41.2, (() => { const k = cl((t - st('one')) / (en('one') - st('one') - .25)); return k < .2 ? k * k / .4 * .9 : mix(.09, 1, 1 - (1 - (k - .2) / .8) ** 1.55); })()), HR = .31;
  const climbY = (t) => { const k = cl((t - A.second1) / (en('climb') - .1 - A.second1)); return mix(-46.6, YL - .1, k < .5 ? .5 * (2 * k) ** 1.7 : 1 - .5 * (2 - 2 * k) ** 1.9); };
  const deepY = (t) => { const k = cl((t - A.river2) / (A.shaft2 + .25 - A.river2)); return k * k * (3 - 2 * k); };
  function cameraFor(s, t) { const a = st(s), b = en(s), a_ = a - .05, b_ = b + .05, k = (...K) => spline(t, K);
    switch (s) {
      case 'dive': return openCam(t); case 'last': return openCam(t - D);
      case 'nomotor': return k([a_, -8.7, head.Y + .62, 3.9, -6.35, head.Y + .06, 0, 38], [b_, -8.1, head.Y + .56, 3.8, -6.15, head.Y + .08, 0, 38]);
      case 'noparts': return k(MV(a_, .3, -21.2, 0, 62, .06, .02, 42), MV(b_, .3, -21.4, 0, 57, .0, .02, 42));
      case 'piston': return k(MV(a_, CX - .46, CY + .92, CZ, 3.35, -.44, .17, 34), MV(A.motor2 + .2, CX - .30, CY + 1.0, CZ, 3.05, -.34, .15, 34), MV(A.hammer + .35, CX + .02, CY + 1.10, CZ, 2.60, -.22, .12, 34), MV(b_, CX + .08, CY + 1.10, CZ, 2.75, .02, .10, 34));
      case 'river': return k([a_, 9.6, 1.9, 9.6, 2.7, -1.2, -4.6, 50], [A.river1, 7.6, 2.2, 9.9, 2.1, -1.4, -4.0, 50], [b_, 5.2, 2.7, 9.8, 1.0, -1.3, -2.8, 50]);
      case 'pipe': return k([a_, 1.2, 3.3, 8.9, -1.2, -.8, -.6, 48], [A.down1 - .1, -1.2, 1.0, 8.8, -1.5, -1.9, 0, 46], [b_, -1.4, -1.2, 9.4, -1.5, -4.4, 0, 46]);
      case 'tubes': return k([a_, .2, 2.9, 4.2, -1.5, .10, -.05, 42], [A.rushing + .55, -.25, 2.1, 4.5, -1.5, .0, -.1, 42], [A.air1, -1.05, .55, 5.2, -1.5, -.65, -.1, 40], [A.ring1, -1.15, .25, 5.1, -1.5, -.75, -.1, 39], [b_, -1.3, -.95, 5.0, -1.5, -1.75, -.1, 38]);
      case 'breaks': return k(pipeY(a_, -2.75, 2.6, .10, .03), pipeY(b_, -3.55, 3.1, .02, .03));
      case 'rise': case 'faster': { const s0 = st('rise') - .05; return spline(t, [pipeY(s0, -7.2, 5.6, .16, .05), pipeY(A.sowe1, -6.6, 5.4, .08, .05), pipeY(A.rise1, -7.4, 5.9, -.04, .04), pipeY(A.drags, -8.2, 6.2, -.08, .04), pipeY(en('faster') + .05, -11.0, 6.4, -.10, .04)]); }
      case 'deeper': { const q = lin(t, a, b); return k(pipeY(a_, -12.0, 7.4, -.16, .05), pipeY(b_, -21, 7.0, -.06, .05)); }
      case 'one': { const y = heroY(t); return { pos: V3(XD + mix(.55, -.2, lin(t, a, b)), y - .04, mix(4.9, 4.5, lin(t, a, b))), tgt: V3(XD, y - .14, 0), fov: 34 }; }
      case 'stuck': return k(pipeY(a_, -42.1, 6.0, .14, .04), pipeY(b_, -43.0, 7.6, .06, .03));
      case 'carve': return k(pipeY(a_, -43.0, 7.6, .06, .03), pipeY(A.carve1, -43.2, 11.5, .02, .03, 32, -1.6), pipeY(b_, -43.4, 15.0, -.03, .03, 32, -1.7));
      case 'slows': return k(MV(a_, -.9, -45.3, 0, 7.2, -.16, .03, 34), MV(b_, -.6, -45.0, 0, 7.6, -.06, .03, 34));
      case 'gather': return k(MV(a_, -2.0, -43.4, 0, 9.0, .12, .02, 34), MV(b_, -1.9, -42.9, 0, 11.0, .04, .02, 34));
      case 'wayout': return k(MV(a_, -.5, -43.6, 0, 11.5, -.06, .03, 34), MV(b_, .2, -43.8, 0, 12.4, -.02, .03, 34));
      case 'climb': { const y = Math.max(-43.5, climbY(t) + 1.4), e = cl((t - a) / (b - a)), v = mix(12.6, 14.5, sm(t, a, A.lets1)), x = mix(.5, 2.1, sm(t, a, A.lets1)); return spline(t, [MV(t, x, Math.min(y, -3.6), 0, v, mix(-.02, .05, e), mix(.03, .08, e), 36), [t + 1, 0, 0, 0, 0, 0, 0, 36]]); }
      case 'weight': return k(MV(a_, 1.2, -25.0, 0, 52, .05, .01, 40), MV(b_, .9, -26.0, 0, 47.5, .0, .01, 40));
      case 'valve': return k([a_, -7.3, head.Y + 1.05, 3.1, -5.80, head.Y + .30, 0, 41], [b_, -8.3, head.Y + .66, 3.7, -6.28, head.Y + .16, 0, 42]);
      case 'drill': { const y = height(DR.x, DR.z) + .98; return k([a_, DR.x + 2.05, y + .66, DR.z + 2.60, DR.x - .21, y - .05, DR.z, 35], [b_, DR.x + 1.45, y + .46, DR.z + 2.62, DR.x - .21, y - .03, DR.z, 35]); }
      case 'mines': return k([a_, -3.6, 2.3, 6.2, -9.6, 2.35, -4.6, 48], [b_, -5.6, 3.3, 7.2, -10.8, 2.75, -5.4, 48]);
      case "notfree": case "pays": { const p0 = st('notfree') - .05, p1 = st('pays'); return spline(t, [MV(p0, -.3, -1.7, 0, 10.5, .22, .14, 34), MV(A.because1 - .1, .5, -2.0, 0, 12.5, .14, .10, 34), MV(p1, 2.4, -2.5, 0, 15.5, .02, .05, 34), MV(en('pays') + .05, 4.1, -2.55, 0, 11.0, -.05, .04, 34)]); }
      case 'pays': return k(MV(a_, 1.9, -2.5, 0, 15.5, .02, .05, 34), MV(b_, 4.0, -2.55, 0, 11.0, -.06, .04, 34));
      case 'deep': { const q = deepY(t); return k(MV(a_, 2.0, -1.9, 0, 12, .12, .06, 36), MV(A.river2, 1.9, -2.6, 0, 12.5, .08, .05, 36), MV(mix(A.river2, A.shaft2 + .25, .5), .9, -22, 0, 15, .02, .03, 36), MV(A.shaft2 + .25, -.3, -42.6, 0, 16.5, -.03, .02, 36), MV(b_, -.3, -42.7, 0, 16.0, -.04, .02, 36)); }
      case 'few': return k([a_, 6.5, 5.4, 14.0, -1.5, -.8, -3.5, 46], [b_, 11.5, 13.0, 21.5, -2.4, -.6, -5.5, 46]);
      case 'switch': return k(MV(a_, CX - .30, CY + .78, CZ, 2.7, -.46, .13, 34), MV(b_, CX - .05, CY + .88, CZ, 2.95, -.26, .12, 34));
    } throw new Error('no camera for ' + s); }
  const scr = (x, y, z) => { const p = V3(x, y, z).project(camera); return [540 + 540 * p.x, 960 - 960 * p.y]; };
  const type = buildType({ ov, data, A, st, en, D, scr });

  // ================================================================== what the machine and its water are doing
  const FULL = { c: 0, pipe: YP, ch: 1, pas: 1, ris: YL + .6, main: 1, lev: LC, rw: YL, air: 1, fun: 1, bell: 1, tubes: 1, S: 0, X: null, Xr: 0, bub: true, chamber: true, head: true, foam: 1 }, V0 = 2.4;
  const riseS = (() => { // the bubbles drift up while the water hardly moves, then the water speeds up and takes them along
    const t0 = st('rise'), v = (t) => (t < A.fall1 ? mix(.9, -.62, sm(t, t0 - .1, t0 + .45)) : mix(-.62, 2.6, sm(t, A.fall1 + .05, A.drags + .1))), w = (t) => (t < A.fall1 ? mix(.9, .10, sm(t, t0 - .1, t0 + .5)) : mix(.10, 3.6, sm(t, A.fall1 - .1, A.rise1 + .3))), N = 700, dt = (en('faster') + .2 - t0 + .1) / N, a = [0], b = [0]; for (let i = 0; i < N; i++) { a.push(a[i] + v(t0 - .1 + (i + .5) * dt) * dt); b.push(b[i] + w(t0 - .1 + (i + .5) * dt) * dt); } const at = (L, t) => { const u = cl((t - t0 + .1) / dt / N) * N, i = Math.min(N - 1, Math.floor(u)); return mix(L[i], L[i + 1], u - i); }; return { S: (t) => at(a, t), X: (t) => at(b, t) }; })();
  const levG = (t) => key([[A.float1 - .1, -40.1], [en('gather') + .1, LC + .2]], t);
  function machine(s, t) { const a = st(s), b = en(s), q = { ...FULL, S: 40 + V0 * t, Xr: .9 * t }, early = { pas: 0, ris: -99, main: 0, head: false, rw: -99 };
    switch (s) {
      case 'dive': case 'last': { const u = s === 'dive' ? t : t - D; return { ...q, c: openCut(u), S: openS(u), Xr: .9 * u + 20 }; }
      case 'nomotor': case 'valve': case 'drill': case 'mines': case 'few': return { ...q, c: null };
      case 'piston': case 'switch': return { ...q, c: null, fun: 0, tubes: 0, head: false, bub: false };
      case 'river': return { ...q, c: null, fun: 0, tubes: 0, head: false, bub: false };
      case 'pipe': { const g = cl((t - A.drop1 + .12) / (b - A.drop1 + .12)); return { ...q, ...early, c: mix(3.2, 0, sm(t, a - .05, A.drop1 - .05)), pipe: mix(.7, -15, g * g * (1.6 - .6 * g)), ch: 0, lev: -99, air: 0, bub: false, tubes: 0, bell: sm(t, A.drop1 - .12, A.drop1 + .22), fun: sm(t, A.drop1 - .05, A.down1 + .15), X: 2.2 * t + 7 * Math.max(0, t - A.drop1) }; }
      case 'tubes': return { ...q, ...early, c: mix(2.6, 0, sm(t, A.rushing + .25, A.sucks + .25)), ch: 0, tubes: sm(t, a + .02, a + .55), X: 2.9 * t, S: V0 * t, chamber: false, sBub: sm(t, A.sucks - .2, A.sucks + .3) };
      case 'breaks': return { ...q, ...early, ch: 0, X: 2.9 * t, S: V0 * .62 * t, chamber: false };
      case 'rise': case 'faster': return { ...q, ...early, ch: 0, S: 20 + riseS.S(t), X: 50 + riseS.X(t), chamber: false, foam: .5 };
      case 'deeper': { const y = spline(t, [[a - .05, 0, -12, 0, 0, 0, 0, 0], [b + .05, 0, -21, 0, 0, 0, 0, 0]]).pos.y; return { ...q, ...early, ch: 0, S: 31 - y * .92, X: 50 - y * .95, chamber: false }; }
      case 'one': return { ...q, ...early, ch: 0, S: 11 - heroY(t), X: 50 - heroY(t) * 1.03, chamber: false };
      case 'stuck': return { ...q, ...early, ch: 0, S: 20 + 1.25 * (t - a), X: 50 + 1.4 * (t - a), chamber: false };
      case 'carve': { const g = sm(t, A.sodeep + .45, A.chamber1 + .25); return { ...q, ...early, ch: g, S: 20 + 1.25 * (t - st('stuck')) + .8 * sm(t, a, b) * (t - a), X: 50 + 1.4 * (t - st('stuck')) + .8 * (t - a), lev: -39.2, air: 0 }; }
      case 'slows': return { ...q, ...early, S: 30 + 2.1 * t, lev: -39.9, air: .2 };
      case 'gather': return { ...q, ...early, S: 30 + 2.1 * t, lev: levG(t), air: sm(t, A.float1 - .2, A.gather1 + .4) };
      case 'wayout': return { ...q, ...early, S: 30 + 2.1 * t, lev: mix(LC + .2, LC + 1.15, sm(t, a, A.wayout1 + .5)) };
      case 'climb': { const y = climbY(t); return { ...q, pas: sm(t, A.soasec - .05, A.second1 + .1), ris: y + .02, rw: Math.min(YL, y - .5), main: 0, head: false, S: 30 + 2.1 * t, lev: mix(LC + 1.15, LC, sm(t, A.second1, A.climb1)), Xr: 1.0 * (y + 47) }; }
      case 'weight': return { ...q, main: sm(t, A.squeezed2 - .15, b - .25), head: t > A.squeezed2 + .3, glow: sm(t, A.weight1 - .15, A.weight1 + .25) * (1 - .6 * sm(t, A.squeezed2, b)) };
      default: return q; } }

  // ================================================================== water and air in the open
  /** the foot of the falls, and the mist that hangs over it */
  function fallsSpray(t, k = 1, c = 1e9) { const n = Math.round(330 * k); for (let i = 0; i < n; i++) { const T = .62 + .5 * hsh(i, 1), q0 = t / T + hsh(i, 2), kk = Math.floor(q0), q = (q0 - kk) * T, id = i + 1000 * (((kk % 7) + 7) % 7), z0 = mix(S0 - .2, S1 + .3, hsh(id, 3)), d = 1.75 * 1.0 + .35 + .35 * (hsh(id, 4) - .5), x = lipx(z0) + NL[0] * d, z = z0 + NL[1] * d, vy = 1.0 + 2.3 * hsh(id, 5) ** 2, vx = (hsh(id, 6) - .25) * 1.7, vz = (hsh(id, 7) - .35) * 1.6, y = YL + vy * q - 4.9 * q * q; if (y < YL || z + vz * q > c) continue; drops.add(x + vx * q, y, z + vz * q, .010 + .020 * hsh(id, 8) ** 2, vx * .012, (vy - 9.8 * q) * .012, vz * .012, .85, 0); }
    const m = Math.round(90 * k); for (let i = 0; i < m; i++) { const T = 3.2, q0 = t / T + hsh(i, 11), kk = Math.floor(q0), q = q0 - kk, id = i + 777 * (((kk % 5) + 5) % 5), z0 = mix(S0 - .1, S1 + .2, hsh(id, 12)), x = lipx(z0) + NL[0] * 2.1 + 1.6 * q + .5 * (hsh(id, 13) - .5), z = z0 + NL[1] * 2.1 + 1.2 * q; if (z > c - .3) continue; drops.add(x, YL + .1 + 1.5 * q * (.4 + hsh(id, 14)), z, .55 + 1.0 * q, 0, 0, 0, .13 * Math.sin(Math.PI * Math.min(1, q * 1.3)) ** 1, 2); } }
  /** compressed air let out of a nozzle: a hard white cone that tears into puffs */
  function jet(t, on, o, d, { len = 2.6, k = 1, n = 1100, v = 9 } = {}) { const s = V3(-d[2], 0, d[0]).normalize(), u = V3(0, 1, 0); for (let i = 0; i < n; i++) { const T = .50 + .35 * hsh(i, 1), q0 = t / T + hsh(i, 2), kk = Math.floor(q0), q = (q0 - kk), id = i + 991 * (((kk % 7) + 7) % 7), te = t - q * T, p = on(te); if (p < .03) continue; const X = len * (1 - Math.exp(-q * 2.6)) * (.7 + .5 * hsh(id, 3)) * (.4 + .6 * p), sp = .035 + .17 * X, a = hsh(id, 4) * TAU, r = Math.sqrt(hsh(id, 5)) * sp, ro = .016 + .085 * X * (.35 + hsh(id, 6)), up = .10 * X * X * .6; drops.add(o[0] + d[0] * X + s.x * Math.cos(a) * r, o[1] + d[1] * X + Math.sin(a) * r + up, o[2] + d[2] * X + s.z * Math.cos(a) * r, ro, d[0] * .10 * (1 - q), 0, d[2] * .10 * (1 - q), k * p * ((.20 + .62 * hsh(id, 11) ** 2) * (1 - q) ** 1.3) * Math.min(1, q * 12), 1.62 + .70 * hsh(id, 12) + .10 * Math.sin(a));
    if (i % 2) { const Y = len * .62 * q * (.6 + .6 * hsh(id, 7)), w = (.020 + .11 * Y) * Math.sqrt(hsh(id, 8)), b = hsh(id, 9) * TAU, L = .16 + .30 * Y; drops.add(o[0] + d[0] * Y + s.x * Math.cos(b) * w, o[1] + d[1] * Y + Math.sin(b) * w, o[2] + d[2] * Y + s.z * Math.cos(b) * w, .004 + .007 * Y, d[0] * L + s.x * Math.cos(b) * w * .5, d[1] * L + Math.sin(b) * w * .5, d[2] * L + s.z * Math.cos(b) * w * .5, k * p * 2.4 * (1 - q) * Math.min(1, q * 9), 3); } } }
  // the jet leaves no depth of its own, so the lens would blur it like the meadow behind: a cone inside it writes its distance, drawn last
  const jetCone = new THREE.Mesh(new THREE.CylinderGeometry(.25, .016, 1.75, 24, 1, true).translate(0, .875, 0), new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true, side: THREE.DoubleSide })); jetCone.renderOrder = 60; jetCone.visible = false; jetCone.frustumCulled = false; scene.add(jetCone);
  function coneAt(o, d, k) { jetCone.visible = k > .02; if (!jetCone.visible) return; jetCone.position.set(...o); jetCone.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(...d).normalize()); jetCone.scale.set(1, k, 1); }
  /** air pulled into the tubes */
  function wisps(t, k) { if (k < .01) return; for (let i = 0; i < 260; i++) { const T = .55 + .3 * hsh(i, 1), q0 = t / T + hsh(i, 2), kk = Math.floor(q0), q = q0 - kk, id = i + 613 * (((kk % 7) + 7) % 7), tu = i % TUBES, a = tubeAngle(tu), x = XD + Math.cos(a) * RT, z = Math.sin(a) * RT, e = 1 - q * q, an = hsh(id, 4) * TAU, r = (.02 + .30 * hsh(id, 5)) * e ** 1.5, h = .52 * e * (.35 + .65 * hsh(id, 6)); drops.add(x + Math.cos(an + 2 * e) * r, .47 + h, z + Math.sin(an + 2 * e) * r, .012 + .018 * e, Math.cos(an) * -.03 * q, -.10 * q, Math.sin(an) * -.03 * q, .55 * k * Math.sin(Math.PI * Math.min(1, q * 1.1)), 2); } }

  const SHADOW = { nomotor: [3, [-6, 1, 0]], piston: [3.2, [CX, 1.2, CZ]], switch: [3.2, [CX, 1.2, CZ]], river: [11, [4, -1, -6]], valve: [2.4, [-5.4, 1, 0]], drill: [3, [DR.x - .6, 1, DR.z]], mines: [12, [-10, 2, -4]], few: [46, [4, 0, -24]], tubes: [5, [-1.5, 0, 0]] };
  let cur = null;   // the frame's own shot: focus belongs to it, never to a blur sample's on the other side of a cut
  const CAMQ = Q.has('cam') ? Q.get('cam').split(',').map(Number) : null, sunD = V3(), SUNC = new THREE.Color('#fff0da'), LOW = new THREE.Color('#ffb676');
  function update(t, { frameT = t, typeOnly = false } = {}) {
    const s = cur = shotAt(frameT), a = st(s), b = en(s), cam = CAMQ ? { pos: V3(CAMQ[0], CAMQ[1], CAMQ[2]), tgt: V3(CAMQ[3], CAMQ[4], CAMQ[5]), fov: CAMQ[6] } : cameraFor(s, t); camera.near = .12; camera.fov = cam.fov; camera.position.copy(cam.pos); camera.up.set(0, 1, 0); camera.lookAt(cam.tgt); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    if (typeOnly) { type.draw(t, s); return; }
    if (Q.get('type') !== 'none') type.draw(frameT, s);
    const m = machine(s, t), c = m.c, u = s === 'last' ? t - D : t; drops.begin(); bub.begin(); hero.begin();
    // ---- is the surface in the picture at all?
    const dist = cam.pos.z - (c ?? 0), pitch = Math.atan2(cam.tgt.y - cam.pos.y, Math.hypot(cam.tgt.x - cam.pos.x, cam.tgt.z - cam.pos.z)), topY = cam.pos.y + Math.tan(pitch + cam.fov * Math.PI / 360) * (cam.pos.z + 1), deep = c !== null && topY < -7.2;
    // ---- light
    sunD.copy(SUN); let warm = 0; if (s === 'piston') { const k = sm(t, A.allday - .25, A.tosq + .55), az = mix(0, -1.9, k); sunD.set(SUN.x * Math.cos(az) - SUN.z * Math.sin(az), SUN.y * mix(1, .62, k), SUN.x * Math.sin(az) + SUN.z * Math.cos(az)).normalize(); warm = .55 * k; } if (s === 'few') { sunD.set(.86, .36, .36).normalize(); warm = .42; }
    sun.color.copy(SUNC).lerp(LOW, warm); scene.environmentIntensity = .9; const [sh, sc] = SHADOW[s] || [12, [0, -1, -1]], K = sun.shadow.camera; if (K.right !== sh) { K.left = K.bottom = -sh; K.right = K.top = sh; K.near = 1; K.far = 140; K.updateProjectionMatrix(); } sun.shadow.normalBias = sh * .0012; sun.shadow.bias = -.0004; sun.target.position.set(...sc); sun.position.set(...sc).addScaledVector(sunD, 70);
    W.group.visible = !deep; if (!deep) W.set.cull(camera, { target: sc, dir: sunD, half: sh }, c === null ? 1e9 : c + .05); const sk = W.set.sky.material.uniforms; sk.uDrift.value = u * .004; sk.uSun.value = sunD; sk.uWarm.value = warm * .8; W.set.range.material.uniforms.uSun.value = sunD; wU.uT.value = u + 40; wU.uWind.value = u / 6; wU.uFun.value = m.fun; wU.uHole.value.set(m.bell > .6 && m.fun > .05 ? 1 : 0, m.ris > YL - .5 && c !== null ? 1 : 0); W.set.range.scale.y = .62; W.set.cut(c); W.set.funnel.visible = m.fun > .01;
    // the seasons go by over the mines
    SNOW.value = 0; GOLD.value = .22; GOLDW.value = s === 'mines' ? .18 : .001; if (s === 'mines') { const y = lin(t, A.canada - .1, A.seventy + .55) * 4.0, f = y - Math.floor(y); SNOW.value = sm(f, .50, .66) * (1 - sm(f, .88, 1)); GOLD.value = mix(.10, .62, sm(f, .25, .45) * (1 - sm(f, .55, .75))); }
    // ---- the cut face
    sec.set(c); CUTZ.value = c === null ? 99 : c; Object.assign(sU.uPipe, { value: m.pipe }); sU.uBell.value = m.bell; sU.uCh.value = m.ch; sU.uPas.value = m.pas; sU.uRis.value = m.ris; sU.uMain.value = m.main; sU.uLev.value = m.lev; sU.uRw.value = m.rw; sU.uAir.value = m.air; sU.uT.value = u; sU.uX.value = m.X ?? m.S * 1.1; sU.uXr.value = m.Xr; sU.uFoam.value = m.foam; sU.uGlowW.value = m.glow || 0; sU.uFun.value = m.fun;
    sU.uRush.value = s === 'dive' || s === 'climb' ? .65 * sm(Math.abs(cameraFor(s, t + .05).pos.y - cameraFor(s, t - .05).pos.y) * 10, 5, 14) : 0;
    // ---- the ironwork
    rig.set({ pipe: c === null ? 9 : m.pipe, glass: c === null ? 0 : sm(Math.abs(c), .5, .02), band: c === null || c > .25 ? 0 : 1 }); rig.tubes.visible = m.tubes > .01 && !deep && (m.fun > .01); rig.tubes.position.y = 5.6 * (1 - m.tubes) ** 2; rig.tubes.userData.ring.visible = true; rig.airU.uSp.value = 1.6 * u; rig.airU.uOn.value = s === 'tubes' ? m.sBub : 1; rig.deep.visible = c !== null && m.ch > .9 && cam.tgt.y < -6; rig.deep.userData.grow(sm(m.ch, .9, .995));
    head.group.visible = m.head && !deep; head.group.userData.cut = c; const ope = s === 'valve' ? sm(t, A.open1 - .10, A.open1 + .45) : s === 'nomotor' ? 1 : s === 'mines' ? 1 : 0; head.wheel.rotation.y = ope * 5.2; head.bar(4.1 - .5 * ope + .05 * Math.sin(t * 31) * ope); head.noz.visible = s !== 'mines';
    // ---- the bubbles
    bub.U.uT.value = hero.U.uT.value = u; if (c !== null && m.bub && c < 1.5) { const vis = cam.fov * Math.PI / 360, hh = Math.tan(vis) * dist + 1.5, yc = cam.pos.y + Math.tan(pitch) * dist; stream(bub, { S: m.S, chamber: m.chamber, ch: m.ch, lev: m.lev, pipe: m.pipe, y0: yc - hh, y1: yc + hh, fade: (m.sBub ?? 1) * sm(c, 1.2, .1) * (s === 'one' ? .62 : 1), size: s === 'noparts' || s === 'weight' ? 1.9 : 1, zMax: c > .1 ? c : RD, n: s === 'one' ? 1700 : 3500 }); }
    if (s === 'one') { const y = heroY(t), r = HR * squeeze(y) / squeeze(-4.2), wob = .012; hero.add(XD + wob * Math.sin(t * 5), y, .28, r, redness(y) ** .8, 1, .37, 0); const gh = sm(t, A.presses - .2, A.presses + .25); ring.set(XD, y, .30, HR, gh * .95); const pr = sm(t, A.themore - .05, A.themore + .35); for (let i = 0; i < 10; i++) { const an = (i + .5) / 10 * TAU, pu = .5 + .5 * Math.sin((t - a) * 9), l = mix(.10, .20, lin(t, A.presses - .1, A.smaller2)) * (1 + .12 * pu), r1 = HR + .075 + .03 * pu - (HR - r) * .0; AR[i].set(XD + Math.cos(an) * (r1 + l), y + Math.sin(an) * (r1 + l), .30, an + Math.PI, l, .085, pr); } } else { ring.o.visible = false; for (const q of AR) q.o.visible = false; }
    // ---- rubble while the chamber is cut
    rubble.visible = s === 'carve' || s === 'slows'; if (rubble.visible) { const q = new THREE.Quaternion(), g0 = A.sodeep + .45, g1 = A.chamber1 + .25; for (let i = 0; i < 90; i++) { const an = hsh(i, 1) * TAU, kk = .25 + .75 * Math.sqrt(hsh(i, 2)), x = -1.7 + Math.cos(an) * 3.6 * kk, y0 = -43.6 + Math.sin(an) * 3.6 * kk, tb = mix(g0, g1, .15 + .8 * kk), d = t - tb, y = y0 - .9 * Math.max(0, d) ** 1.25, fl = -47.15, sc2 = (.05 + .17 * hsh(i, 3) ** 2) * sm(d, 0, .08) * (1 - sm(t, en('slows') - .9, en('slows') - .2)); q.setFromEuler(new THREE.Euler(d * 2 * hsh(i, 5), d * 3 * hsh(i, 6), i)); rubble.setMatrixAt(i, new THREE.Matrix4().compose(V3(x, Math.max(fl, y), -.25 - 1.6 * hsh(i, 4)), q, V3(1, 1, 1).multiplyScalar(Math.max(1e-4, sc2)))); } rubble.instanceMatrix.needsUpdate = true; }
    // ---- the machines on the bank
    const cs = s === 'piston' || s === 'switch'; if (cs) { const C = getComp(); let th; if (s === 'piston') th = TAU * (1.9 * (t - a) + .1 + 1.4 * Math.max(0, t - A.allday) ** 1.5); else { const k = Math.max(0, t - A.switches); th = TAU * (.36 + .62 * k ** 2 / (k + .35) * 1.5); } C.set(th); } if (comp) comp.group.visible = cs;
    if (s === 'drill') { const q = getDrill(), ph = 7.5 * (t - a) * sm(t, a - .2, a + .25) + .2; q.set(ph, .06 * lin(t, a, b)); const T0 = q.tip; for (let i = 0; i < 150; i++) { const T = .55, q0 = t / T + hsh(i, 1), kk = Math.floor(q0), q1 = (q0 - kk) * T, id = i + 991 * (((kk % 7) + 7) % 7); if (t - q1 < a - .4) continue; const an = hsh(id, 2) * TAU, v = .5 + 1.6 * hsh(id, 3); if (i < 70) drops.add(T0.x + .03 + .55 * v * q1 * .9, T0.y + Math.sin(an) * .35 * v * q1 - 1.1 * q1 * q1, T0.z + Math.cos(an) * .35 * v * q1 + .04, .03 + .22 * q1, 0, 0, 0, .30 * (1 - q1 / T), 2); else drops.add(T0.x + .02 + .9 * v * q1, T0.y + Math.sin(an) * .8 * v * q1 - 4.9 * q1 * q1, T0.z + .05 + Math.abs(Math.cos(an)) * .8 * v * q1, .0035 + .006 * hsh(id, 5), .01, 0, 0, .9, 3); } } if (drill) drill.group.visible = s === 'drill';
    if (s === 'mines') getMines().set(t * 5); if (mines) mines.group.visible = s === 'mines';
    if (s === 'nomotor') coneAt(head.mouth, [-1, .05, .12], 1); else if (s === 'valve') coneAt(head.mouth, [-1, .05, .12], sm(t, A.open1 + .05, A.open1 + .55)); else jetCone.visible = false; if (s === 'nomotor') jet(t, () => 1, head.mouth, [-1, .03, .12], { k: 1 }); if (s === 'valve') jet(t, (te) => sm(te, A.open1 - .02, A.open1 + .30), head.mouth, [-1, .03, .12], { k: 1, len: 3.2 });
    if (s === 'tubes') wisps(t, m.sBub); if (!deep && c === null || (c !== null && cam.pos.x > 2 && !deep) || ['noparts', 'notfree', 'deep', 'climb', 'weight'].includes(s)) fallsSpray(u + 30, s === 'noparts' || s === 'weight' ? .5 : 1, c ?? 1e9);
    // ---- arrows and levels
    for (const q of [AW, AB, AG]) q.o.visible = false; D1.o.visible = D2.o.visible = false;
    if (s === 'rise' || s === 'faster') { const k0 = sm(t, A.always - .1, A.floatup + .1) * (1 - sm(t, A.drags, A.drags + .3)), y = cam.tgt.y; AW.set(XD + 1.22, y - .45, .1, Math.PI / 2, .30 + .65 * k0, .30, k0); const k1 = sm(t, A.fall1 - .1, A.faster1 + .2); AB.set(XD - 1.22, y + 1.25, .1, -Math.PI / 2, .25 + 2.25 * k1, .44, k1); }
    if (s === 'weight') { const k = sm(t, A.weight1 - .2, A.weight1 + .25); AG.set(XR + 3.0, -9, .2, -Math.PI / 2, 3 + 21 * sm(t, A.weight1 - .2, A.keeps1 + .3), 3.0, k); }
    if (s === 'notfree' || s === 'pays') { D1.set([-3.9, 0.02, .1], [7.6, .02, .1], sm(t, A.because1 - .1, A.because1 + .7), .055); D2.set([2.0, YL + .02, .1], [7.6, YL + .02, .1], sm(t, A.lower1 - .2, A.lower1 + .3), .055); const k = sm(t, A.lower1 - .1, A.lower1 + .45); AR[0].set(5.7, -.12, .15, -Math.PI / 2, 4.75 * k, .62 * (1 + .22 * Math.sin(Math.PI * lin(t, A.drop2 - .05, A.pays1 + .2))), k); }
    bub.commit(); hero.commit(); drops.commit(); scene.updateMatrixWorld(true);
  }
  // ================================================================== lens
  const DOF = { nomotor: [2.6, 9], piston: [1.6, 11], switch: [1.6, 11], river: [7, 7], valve: [1.9, 10], drill: [2.2, 10], tubes: [2.6, 9], mines: [7, 6], };
  function look(t) { const s = cur || shotAt(t), d = DOF[s]; let f = 1; if (d) { const q = cameraFor(s, t); f = q.pos.distanceTo(q.tgt); } return { dof: !d || Q.get('dof') === '0' ? undefined : { focus: f, range: d[0], max: d[1] * SS }, bloom: .07, bloomThreshold: 1.1, vignette: .18, exposure: 1.08 }; }
  // how far the picture moves while the shutter is open (pixels): the faster, the more blur samples, or every edge shows twice
  const cA = new THREE.PerspectiveCamera(45, 1080 / 1920, .1, 100), cB = cA.clone(), PQ = V3(), aim = (c, q) => { c.fov = q.fov; c.position.copy(q.pos); c.lookAt(q.tgt); c.updateProjectionMatrix(); c.updateMatrixWorld(true); };
  const pxMove = (t) => { const s = shotAt(t), h = 1 / 240, q = cameraFor(s, t), f = q.pos.distanceTo(q.tgt); aim(cA, cameraFor(s, Math.max(st(s), t - h))); aim(cB, cameraFor(s, Math.min(en(s) - 1e-4, t + h))); let m = 0;
    for (const x of [-.7, 0, .7]) for (const y of [-.7, 0, .7]) for (const d of [.8, 1, 2]) { PQ.set(x, y, .5).unproject(cA); const p = PQ.sub(cA.position).normalize().multiplyScalar(f * d).add(cA.position).clone(); PQ.copy(p).project(cA); const X = PQ.x, Y = PQ.y; PQ.copy(p).project(cB); m = Math.max(m, Math.sqrt(((PQ.x - X) * 540) ** 2 + ((PQ.y - Y) * 960) ** 2)); } return m; };
  const LEAST = { piston: 4, switch: 4, drill: 4, dive: 4, deep: 4, last: 4 }, blurSamples = (t) => (Q.get('samples') ? +Q.get('samples') : Math.min(8, Math.max(shotAt(t) === 'tubes' && t < st('tubes') + .5 ? 7 : LEAST[shotAt(t)] || 2, Math.ceil(pxMove(t) / 2.6))));
  window.dbg = { W, sec, rig, bub, cam: (t) => cameraFor(shotAt(t), t), pxMove, blurSamples, machine, heroY, climbY, scene, head };
  return { scene, camera, update, look, blurSamples, post: { ss: SS, msaa: 0, grain: .016, vignette: .20, bloom: .08, samples: +(Q.get('samples') || 2), jitter: true, shadowOnce: true, dofTaps: 48, exposure: 1 } };
}

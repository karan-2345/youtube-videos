// scenes/3d/lib/deep.js -- the ground cut open, a mile and a half deep. One unit is 100 metres, depth and length are to scale; wells, cracks and everything on the surface are
// drawn bigger. The cut face (rock that shows its heat), wells that bend in the vertex shader, and cracks as sheets of water.
import * as THREE from 'three';
import { NOISE, cl, mix, V3, hsh } from './common.js';
import { ROCK, WATERC, halfTex } from './rock.js';
import { buildSky, buildRange, buildRig } from './desert.js';
import { buildBit } from './bore.js';
import { mesh as solid } from './common.js';

const u = (v) => ({ value: v }), PI = Math.PI;
export const X0 = -5, KICK = -20.9, BEND = 2.6, YL = KICK - BEND, GAP = 1.6, MAXS = 30;                 // the well comes down x = X0, leaves the vertical at KICK, and lies at YL; the second one GAP above it

/** a well's path: s metres (x 100) along it -> [x, y, heading]. heading 0 is straight down, 90 degrees is level */
export function path(w, s) { const a = -w.kick, L = w.bend * w.turn; if (s < a) return [w.x, -s, 0]; const q = Math.min((s - a) / w.bend, w.turn); let x = w.x + w.bend * (1 - Math.cos(q)), y = w.kick - w.bend * Math.sin(q); const r = s - a - L; if (r > 0) { x += Math.sin(q) * r; y -= Math.cos(q) * r; } return [x, y, q]; }
const PATH = `uniform vec4 uP; uniform vec3 uQ; vec3 pathAt(float s){ float a = -uP.y, L = uP.z * uP.w; if (s < a) return vec3(uP.x, -s, 0.); float q = min((s - a) / uP.z, uP.w); vec2 p = vec2(uP.x + uP.z * (1. - cos(q)), uP.y - uP.z * sin(q)); float r = s - a - L; if (r > 0.) p += vec2(sin(q), -cos(q)) * r; return vec3(p, q); }`;

export async function buildDeep(ctx) {
  const { T } = ctx;
  const group = new THREE.Group(), tS = await halfTex('/assets/seep/sheet.bin', 288, 384), SUNL = V3(-.45, .55, .72).normalize();
  // ---------------------------------------------------------------- the cut face
  const blobs = Array.from({ length: MAXS }, () => new THREE.Vector4(0, 0, 0, 0)), U = { ...T, uHeat: u(1), uBlob: u(blobs), uN: u(0), uCool: u(0), uT: u(0), uZ: u(0), uEven: u(0), uDim: u(1), uShW: u(new THREE.Vector4(-99, -99, 0, 0)), uBw: u(0) };
  const face = new THREE.Mesh(new THREE.PlaneGeometry(90, 60).translate(0, -27.6, 0), new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vW; uniform float uHeat, uCool, uT, uEven, uDim, uZ, uBw; uniform int uN; uniform vec4 uBlob[${MAXS}]; ${NOISE} ${ROCK}
      float top(float x){ return .05 * (vnoise(vec2(x * 1.3, 2.)) - .5) + .02 * (vnoise(vec2(x * 7., 5.)) - .5); }
      void main(){ vec2 p = vW.xy; float dep = top(p.x) - p.y; if (dep < 0.) discard; float px = length(vec2(dFdx(p.x), dFdy(p.y)));
        float n = texture2D(tN, vec2(p.x * .021, p.y * .010)).r - .5, n2 = texture2D(tN, vec2(p.x * .09, p.y * .05) + .3).g - .5, y = p.y + p.x * .10 + 3.2 * n + .5 * n2; vec3 dn; float lod = smoothstep(.06, .012, px);
        vec3 r1 = rock(p * .55, 1., dn); vec3 d2; if (lod > .01) { vec3 r2 = rock(p * 2.3 + 3.1, 1., d2); r1 = mix(r1, sqrt(r1 * r2) * 1.12, lod * .8); dn = mix(dn, dn * .7 + d2 * .8, lod); } float l = clamp(lumR(r1) * 3.1, .2, 1.9);
        // gravel, layered basin fill, folded slate, then the hard crystalline rock
        vec3 c = vec3(.345, .322, .285); float k; 
        #define BED(a, col) k = smoothstep(a + .07, a - .07, y); c = mix(c, col, k);
        BED(-.9, vec3(.255, .245, .228)) BED(-1.9, vec3(.320, .308, .285)) BED(-3.1, vec3(.205, .212, .214)) BED(-4.4, vec3(.300, .288, .265)) BED(-5.2, vec3(.176, .186, .192)) BED(-6.6, vec3(.262, .258, .246))
        float fold = y + 1.1 * sin(p.x * .33 + 1.) + .5 * sin(p.x * .71), sl = smoothstep(-7.9, -8.3, y); vec3 slate = mix(vec3(.120, .130, .142), vec3(.205, .212, .218), texture2D(tN, vec2(fold * .02 + .1, fold * .62)).b); c = mix(c, slate, sl);
        float gr = smoothstep(-12.6, -13.1, y + .5 * n2); vec3 gran = vec3(.262, .262, .262) * (.85 + .4 * texture2D(tN, p * .17).r); c = mix(c, gran, gr);
        float lam = texture2D(tN, vec2(y * .034 + .11, y * .55)).b * .6 + texture2D(tN, vec2(p.x * .02, y * 1.7)).r * .4; c *= mix(.70 + .55 * lam, 1., gr);
        c *= mix(1., .245 / dot(c, vec3(.213, .715, .072)), uEven);                       // on a fast run down the layers keep their shapes but not their light and dark
        float jn = abs(texture2D(tN, vec2(p.x * .07 + y * .02, p.y * .024) + .2).g - .5); c *= 1. - .30 * smoothstep(.012, .002, jn) * smoothstep(.45, .6, texture2D(tN, p * .02 + .7).g);
        c *= l; if (gr > .0) { float sp = texture2D(tN, p * .9).a * .6 + texture2D(tN, p * 2.3 + .4).a * .4; c *= mix(1., mix(.72, 1.28, smoothstep(.38, .62, sp)), gr * .55 * smoothstep(.09, .03, px)); }
        // the heat of the rock, and where the water has already taken it
        float TT = clamp(dep / 24.5 + .05 * n, 0., 1.05); float cool = 0.; for (int i = 0; i < uN; i++) { vec4 b = uBlob[i]; vec2 qd = abs(p - b.xy) - vec2(uBw, b.w - .35); if (qd.x > 3. || qd.y > 3.) continue; float ds = length(max(qd, 0.)), w = b.z * (.80 + .42 * texture2D(tN, p * .16 + b.x * .37).r); cool = max(cool, smoothstep(1.35 * w, .25 * w, ds)); }
        TT = mix(TT, .02, cool * uCool); c = mix(c, heat(c, TT), uHeat);
        vec3 N = normalize(vec3(0., 0., 1.) + dn * 1.1), L = vec3(${SUNL.toArray().map((x) => x.toFixed(4)).join(',')}); float d = max(dot(N, L), 0.); vec3 lit = c * (vec3(1.50, 1.44, 1.36) * d + vec3(.30, .33, .37));
        lit *= mix(1., .86, smoothstep(0., 30., dep)); lit += vec3(.040, .0060, .0014) * uHeat * smoothstep(.72, 1., TT) * (.6 + .6 * texture2D(tN, p * .11 + uT * .006).r);      /* the deep rock holds its own faint glow */
        gl_FragColor = vec4(lit * uDim, 1.); if (!(dot(gl_FragColor.rgb, vec3(1.)) < 99.)) gl_FragColor.rgb = vec3(.2); }` })); group.add(face);
  // the shadows of pipes and sheets on the face behind them
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(60, 30).translate(0, -20, 0), new THREE.ShadowMaterial({ opacity: .55 })); shade.receiveShadow = true; shade.material.depthWrite = false; group.add(shade);

  // ---------------------------------------------------------------- wells: glass pipes full of moving water
  const NS = 420, NA = 20, mkTube = () => { const P = [], I = []; for (let i = 0; i <= NS; i++) for (let j = 0; j <= NA; j++) P.push(i / NS, j / NA * 2 * PI, 0); for (let i = 0; i < NS; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; I.push(a, a + 1, b, b, a + 1, b + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); return g; }, tube = mkTube();
  /** o.r radius; set({ x, kick, bend, turn, z }, { s0, s1: the piece that exists, cold/hot fronts, flow, ghost }) */
  function well(r = .11) {
    const W = { uP: u(new THREE.Vector4()), uQ: u(V3(0, 1, r)), uZ: u(0), uTone: u(0), uTone1: u(0), uFill: u(new THREE.Vector2(-1, -1)), uRun: u(0), uOp: u(1), uHotS: u(999), uDim: U.uDim, tN: T.tN };
    const vs = `${PATH} uniform float uZ; varying float vS; varying vec3 vN, vV; varying vec2 vA; void main(){ float s = mix(uQ.x, uQ.y, position.x); vec3 p = pathAt(s); vec3 n = vec3(cos(p.z), sin(p.z), 0.); vec3 o = n * cos(position.y) + vec3(0., 0., 1.) * sin(position.y); vec4 w = modelMatrix * vec4(vec3(p.xy, uZ) + o * uQ.z, 1.); vS = s; vN = o; vV = cameraPosition - w.xyz; vA = vec2(position.y, p.z); gl_Position = projectionMatrix * viewMatrix * w; }`;
    const mat = new THREE.ShaderMaterial({ uniforms: W, transparent: true, side: THREE.DoubleSide, vertexShader: vs, fragmentShader: `uniform float uTone, uTone1, uRun, uOp, uHotS, uDim; uniform vec2 uFill; uniform vec3 uQ; uniform sampler2D tN; varying float vS; varying vec3 vN, vV; varying vec2 vA; ${WATERC}
      void main(){ vec3 N = normalize(vN), V = normalize(vV); if (dot(N, V) < 0.) N = -N; float nv = dot(N, V), e = 1. - nv; vec3 L = vec3(${SUNL.toArray().map((x) => x.toFixed(4)).join(',')}); float d = max(dot(N, L), 0.), sp = pow(max(dot(reflect(-L, N), V), 0.), 26.);
        bool wet = vS > uFill.x && vS < uFill.y; float h = mix(uTone, uTone1, smoothstep(uHotS - .8, uHotS + .8, vS)); vec3 w = waterC(h); float a = vA.x * .1592; float q = texture2D(tN, vec2(a * 2., (vS - uRun) * .30)).b * .6 + texture2D(tN, vec2(a * 3. + .4, (vS - uRun) * .71)).g * .4; float dash = smoothstep(.50, .80, q);
        vec3 c = wet ? w * (.55 + .85 * d) + mix(vec3(.10, .24, .42), vec3(.55, .16, .12), h) * dash * (.35 + .5 * nv) : vec3(.105, .112, .120) * (.35 + 1.1 * d);                       /* full of water, or an empty dark bore */
        c = mix(c, vec3(.62, .66, .70) * (.25 + .85 * d), smoothstep(.52, .78, e) * .85); c += sp * .32; gl_FragColor = vec4(c * uDim, uOp); }` });
    const mesh = new THREE.Mesh(tube, mat); mesh.frustumCulled = false; mesh.castShadow = true; mesh.customDepthMaterial = new THREE.ShaderMaterial({ uniforms: W, vertexShader: vs, side: THREE.DoubleSide, fragmentShader: '#include <packing>\nvoid main(){ gl_FragColor = packDepthToRGBA(gl_FragCoord.z); }' }); group.add(mesh);
    return { mesh, W, w: null, r, set(w, o = {}) { this.w = w; const r = this.r; W.uP.value.set(w.x, w.kick, w.bend, w.turn); W.uQ.value.set(o.s0 ?? 0, Math.max(o.s1, .001), o.r ?? r); W.uZ.value = w.z ?? 0; W.uTone.value = o.tone ?? 0; W.uTone1.value = o.tone1 ?? o.tone ?? 0; W.uHotS.value = o.hotS ?? 999; W.uFill.value.set(o.f0 ?? -1, o.f1 ?? -1); W.uRun.value = o.run ?? 0; W.uOp.value = o.op ?? 1; mat.depthWrite = (o.op ?? 1) > .6; mesh.visible = (o.op ?? 1) > .004 && o.s1 > (o.s0 ?? 0) + .002; mesh.castShadow = (o.op ?? 1) > .6; mesh.renderOrder = 2; } };
  }
  // ---------------------------------------------------------------- cracks: rough thin sheets of water
  const sg = new THREE.PlaneGeometry(1.5, 2, 30, 40), aI = new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 4), 4), aJ = new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 4), 4); aI.setUsage(THREE.DynamicDrawUsage); aJ.setUsage(THREE.DynamicDrawUsage); const ig = new THREE.InstancedBufferGeometry(); ig.index = sg.index; ig.setAttribute('position', sg.attributes.position); ig.setAttribute('aI', aI); ig.setAttribute('aJ', aJ); ig.instanceCount = 0;
  const SU = { tS: u(tS), tN: T.tN, uT: u(0), uK: u(GAP / 1.1), uY: u(YL + GAP / 2), uPlane: u(0), uZ: U.uZ, uFlow: u(0), uDim: U.uDim, uWarm: u(1), uSeen: u(1) };
  const SV = `attribute vec4 aI, aJ; uniform float uK, uY, uPlane; varying vec2 vP; varying vec4 vI, vJ; varying vec3 vN, vV, vW; void main(){ vec2 q = position.xy; vP = q; vI = aI; vJ = aJ; float b = .07 * sin(q.y * 3.1 + aI.z * 40.) * cos(q.x * 2.7 + aI.z * 17.) + .03 * sin(q.y * 9. + aI.z * 9.); vec3 o = uPlane > .5 ? vec3(aI.x + q.x * uK, aJ.x + q.y * uK, aJ.y + b) : vec3(aI.x + b, aJ.x + q.y * uK, aJ.y + q.x * uK * (aI.z > .5 ? 1. : -1.)); vec3 n = uPlane > .5 ? vec3(0., 0., 1.) : vec3(1., 0., 0.);
      n = normalize(n + (uPlane > .5 ? vec3(.1 * cos(q.y * 3. + aI.z * 40.), .1 * sin(q.x * 4.), 0.) : vec3(0., .1 * cos(q.y * 3. + aI.z * 40.), .1 * sin(q.x * 4.)))); vec4 w = modelMatrix * vec4(o, 1.); vW = w.xyz; vN = n; vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
  const SF = (body) => `uniform sampler2D tS, tN; uniform float uT, uFlow, uDim, uWarm, uZ, uSeen; varying vec2 vP; varying vec4 vI, vJ; varying vec3 vN, vV, vW; ${WATERC} void main(){ vec4 s = texture2D(tS, vec2(vP.x / 1.5 + .5, vP.y / 2. + .5)); float n = texture2D(tN, vP * .35 + vI.z * 3.).g - .5, n2 = texture2D(tN, vP * 1.1 + vI.z * 5.).b - .5, grow = vI.y * 1.72 - length((vP - vec2(0., -.55)) * vec2(1.25, 1.)) + .22 * n + .08 * n2, ed = min(s.b, grow); if (ed < 0.) discard; ${body} }`;
  const smat = new THREE.ShaderMaterial({ uniforms: SU, transparent: true, side: THREE.DoubleSide, vertexShader: SV, fragmentShader: SF(`vec3 N = normalize(vN), V = normalize(vV); if (dot(N, V) < 0.) N = -N; float nv = dot(N, V); float h = s.a * vJ.z * uWarm, tau = s.r, psi = s.g;
      float fade = smoothstep(.10, .02, fwidth(psi)) * smoothstep(.9, .2, fwidth(tau)); float q1 = texture2D(tN, vec2(tau * .42 - uFlow * .13, psi * 3.1 + vI.z)).b * .6 + texture2D(tN, vec2(tau * 1.0 - uFlow * .31, psi * 6.3 + vI.z * 3.)).g * .4, str = smoothstep(.46, .74, q1) * fade * vJ.w;
      float rim = smoothstep(.055, .008, ed), body = .62 + .7 * (texture2D(tN, vP * .8 + vI.z).r - .2); vec3 c = waterC(h) * body * (1.0 + .5 * nv); c += mix(vec3(.10, .26, .46), vec3(.62, .17, .12), h) * str * .8; c = mix(c, mix(vec3(.34, .52, .72), vec3(.86, .42, .36), h), rim * .75); float sp = pow(max(dot(reflect(-vec3(-.45, .55, .72) / 1.0115, N), V), 0.), 18.); c += sp * .16;
      float a = mix(.66, .93, 1. - nv) + rim * .3; gl_FragColor = vec4(c * uDim, clamp(a, 0., 1.) * vI.w * uSeen);`).replace('void main()', 'float h22s(float x){ return fract(sin(x * 91.7) * 4375.85); }\n void main()') });
  const sheets = new THREE.Mesh(ig, smat); sheets.frustumCulled = false; sheets.renderOrder = 3; sheets.castShadow = true; sheets.customDepthMaterial = new THREE.ShaderMaterial({ uniforms: SU, side: THREE.DoubleSide, vertexShader: SV, fragmentShader: '#include <packing>\n' + SF('if (vI.w * uSeen < .5) discard; gl_FragColor = packDepthToRGBA(gl_FragCoord.z);') }); group.add(sheets);
  /** L: [{ x, y, z, g: how far it has opened 0..1, heat, flow, op }]; they are drawn from the far one to the near one */
  function crack(L, cam, { plane = false, flow = 0, warm = 1, op = 1, k = GAP / 1.1 } = {}) { const q = L.filter((s) => s.g > .004).map((s) => ({ ...s, d: (cam.position.x - s.x) ** 2 + (cam.position.y - s.y) ** 2 + (cam.position.z - (s.z ?? 0)) ** 2 })).sort((a, b) => b.d - a.d); q.forEach((s, i) => { aI.setXYZW(i, s.x, s.g, hsh(s.i ?? i, 3), s.op ?? 1); aJ.setXYZW(i, s.y, s.z ?? 0, s.heat ?? 1, s.flow ?? 1); }); ig.instanceCount = q.length; aI.needsUpdate = aJ.needsUpdate = true; sheets.visible = q.length > 0; SU.uPlane.value = plane ? 1 : 0; SU.uFlow.value = flow; SU.uWarm.value = warm; SU.uSeen.value = op; SU.uK.value = k; }
  /** where the water has cooled the rock: [[x, y, width, half height], ...] */
  const chill = (L, k = 1) => { L.slice(0, MAXS).forEach((b, i) => blobs[i].set(b[0], b[1], Math.max(b[2], 1e-3), Math.max(b[3], 1e-3))); U.uN.value = Math.min(L.length, MAXS); U.uCool.value = k; };
  // ---------------------------------------------------------------- the surface: sky, the far range (sheared so that a camera below the ground still sees its slopes), a rig drawn bigger
  const sky = buildSky(T), range = await buildRange(T), top = new THREE.Group(); range.scale.setScalar(.036); range.position.set(3, .02, 4.6); range.U.uHz.value = .85; top.add(sky, range); const rig = buildRig(ctx, { lite: true }); rig.group.scale.setScalar(.040); rig.group.position.set(X0, .02, .0); rig.set(22, 0); top.add(rig.group); group.add(top);
  // the bit at the tip of a well that is still growing, and the two wells seen end on
  const bits = [0, 1].map(() => { const b = buildBit(ctx.m), g = new THREE.Group(); g.add(b.bit); group.add(g); return { b, g }; }); const ends = new THREE.Group(); group.add(ends); for (const [y, c] of [[YL, [.012, .070, .215]], [YL + GAP, [.330, .0135, .022]]]) { ends.add(solid(new THREE.CylinderGeometry(.150, .150, .5, 48, 1, true).rotateX(PI / 2).translate(0, y, .05), ctx.m.turnedDark), solid(new THREE.RingGeometry(.112, .150, 48).translate(0, y, .301), ctx.m.turned)); const d = new THREE.Mesh(new THREE.CircleGeometry(.113, 48).translate(0, y, .26), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c).multiplyScalar(1.15) })); ends.add(d); }
  /** puts the bit at the end of well w, s along it */
  const tipOf = ({ b, g }) => (w, s, r, a) => { g.visible = s > 0; if (s <= 0) return; const [x, y, q] = path(w, s); g.position.set(x, y, w.z ?? 0); g.rotation.z = q; g.scale.setScalar(r * 1.16); b.spin.rotation.y = a; }, tip = tipOf(bits[0]), tip2 = tipOf(bits[1]);
  return { group, tip, tip2, ends, top, rig, range, U, SU, face, shade, well, crack, chill, sheets, /** z of the cut face: 0 through the wells, behind them for the close shots */ cut(z) { face.position.z = z; shade.position.z = z + .004; U.uZ.value = z; } };
}

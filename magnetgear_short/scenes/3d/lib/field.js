// scenes/3d/lib/field.js -- the computed magnetic field, live: tools/magnet.py's solutions are summed for the rotors' angles of this
// instant into a small texture, and glowing planes draw its field lines (contours of A), coloured from the north pole (red) to the
// south pole (blue) by the scalar potential W, with pulses that run along them.
import * as THREE from 'three';

const J = [1, 3, 5, 7], DIR = '/renders/cache/field/';
let meta = null; const load = async (f) => new Float32Array(await (await fetch(DIR + f)).arrayBuffer());
export async function fieldMeta() { return meta || (meta = await (await fetch(DIR + 'field.json')).json()); }
export const coefs = (p, a) => { const c = new Float32Array(8); J.forEach((j, i) => { c[2 * i] = Math.cos(j * p * a); c[2 * i + 1] = Math.sin(j * p * a); }); return c; };

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** a gear's field. names: one solution, or two to melt one into the other (.solve(t1, t2, m)) */
export async function buildField(renderer, names) {
  const M = await fieldMeta(), set = [].concat(names), g = M[set.at(-1)], pair = set[0] === 'pair', w = pair ? g.nx : g.nth, h = pair ? g.ny : g.nr; renderer.extensions.get('OES_texture_float_linear');
  const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: pair ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping });
  const tex = async (f) => { const t = new THREE.DataTexture(await load(f), w, h, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; };
  const mats = []; for (const n of set) { const L = pair ? ['A1a', 'A1b', 'W1a', 'W1b'] : ['A1a', 'A1b', 'W1a', 'W1b', 'A2a', 'A2b', 'W2a', 'W2b'], T = await Promise.all(L.map((k) => tex(`${n}_${k}.bin`))), u = { c1a: { value: new THREE.Vector4() }, c1b: { value: new THREE.Vector4() }, c2a: { value: new THREE.Vector4() }, c2b: { value: new THREE.Vector4() }, m: { value: 1 } }; L.forEach((k, i) => { u[k] = { value: T[i] }; });
    mats.push(new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, vertexShader: VS, fragmentShader: `varying vec2 vUv; uniform sampler2D ${L.join(', ')}; uniform vec4 c1a, c1b, c2a, c2b; uniform float m;
      void main(){ vec2 u = vUv; float A = dot(texture2D(A1a, u), c1a) + dot(texture2D(A1b, u), c1b), W = dot(texture2D(W1a, u), c1a) + dot(texture2D(W1b, u), c1b);
        ${pair ? 'vec2 v = vec2(u.x, 1. - u.y); A -= dot(texture2D(A1a, v), c2a) + dot(texture2D(A1b, v), c2b); W += dot(texture2D(W1a, v), c2a) + dot(texture2D(W1b, v), c2b);' : 'A += dot(texture2D(A2a, u), c2a) + dot(texture2D(A2b, u), c2b); W += dot(texture2D(W2a, u), c2a) + dot(texture2D(W2b, u), c2b);'}
        gl_FragColor = vec4(vec3(A, W, 0.) * m, 1.); }` })); }
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quads = mats.map((m) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m)); return s; }), p1 = g.p1 ?? g.p, p2 = g.p2 ?? g.p;
  const F = { meta: g, rt, pair, c1: coefs(p1, 0), c2: coefs(p2, 0),
    solve(t1, t2, m = 0) { F.c1 = coefs(p1, t1); F.c2 = coefs(p2, t2); const old = renderer.getRenderTarget(), ac = renderer.autoClear, cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.autoClear = false;
      mats.forEach((q, i) => { const k = mats.length === 1 ? 1 : i ? m : 1 - m; if (k < 1e-4) return; const U = q.uniforms; U.m.value = k; U.c1a.value.fromArray(F.c1, 0); U.c1b.value.fromArray(F.c1, 4); U.c2a.value.fromArray(F.c2, 0); U.c2b.value.fromArray(F.c2, 4); renderer.render(quads[i], cam); });
      renderer.setRenderTarget(old); renderer.autoClear = ac; renderer.setClearColor(cc, ca); },
    /** the flux through steel piece k (outwards positive), and the push on small magnet i (counter-clockwise positive), from the last solve() */
    flux(k) { const T = g.flux, q = k % (g.n / g.sym); let s = 0; for (let c = 0; c < 8; c++) s += T['1'][q][c] * F.c1[c] + T['2'][q][c] * F.c2[c]; return s; },
    push(i, t2) { const T = g.push, n = T[0].length, at = (a) => { let f = ((a / g.sect) % 1 + 1) % 1 * n - .5; if (f < 0) f += n; const j = Math.floor(f), e = f - j, k = (j + 1) % n; let s = 0; for (let c = 0; c < 8; c++) s += (T[c][j] * (1 - e) + T[c][k] * e) * F.c1[c]; return s; }, P = Math.PI / g.p2, a = t2 + i * P; return (i % 2 ? -1 : 1) * (at(a + .47 * P) - at(a - .47 * P)); } };
  return F;
}

/** how many times to keep only every third line, so that none moves more than about 0.4 of the lines' spacing in a frame: beyond that they strobe.
 *  w1, w2: how far the rotors turn in a frame. The constants were fitted to the computed fields (tools/strobe.py) */
export const lodOf = (F, w1, w2, level) => { const k = F.pair ? .756 : F.meta.p1 === 8 ? .685 : .451, mo = Math.max(k * Math.abs(w1), (F.pair ? .756 : .685) * Math.abs(w2)) / level; return Math.min(6, Math.max(0, Math.log(mo / .40 + 1e-9) / Math.log(3))); };

/** a glowing plane of field lines. band: radii between which it shows (from the nearest wheel's axis for the pair) */
export function fieldPlane(F, { z = 0, order = 8, size = null, level = .016 } = {}) {
  const g = F.meta, U = { tF: { value: F.rt.texture }, uLev: { value: level }, uW: { value: .0042 }, uGain: { value: 1 }, uK: { value: new THREE.Vector4(.35, .75, 1, .35) }, uR: { value: new THREE.Vector4() }, uT: { value: 0 }, uPulse: { value: .8 }, uW0: { value: .06 }, uCut: { value: new THREE.Vector4(0, 0, 9, .1) }, uFade: { value: 1 }, uLod: { value: 0 } };
  const W = F.pair ? `vec2 uv = vec2(p.x / ${(2 * g.X).toFixed(4)} + .5, p.y / ${(2 * g.Y).toFixed(4)} + .5); float r = min(length(p - vec2(0., ${g.c.toFixed(4)})), length(p + vec2(0., ${g.c.toFixed(4)})));` : `float r = length(p); vec2 uv = vec2(atan(p.y, p.x) / ${g.sect.toFixed(8)}, ((r - ${g.r0.toFixed(3)}) / ${(g.r1 - g.r0).toFixed(4)} * ${(g.nr - 1).toFixed(1)} + .5) / ${g.nr.toFixed(1)});`;
  const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vP; uniform sampler2D tF; uniform float uLev, uW, uGain, uT, uPulse, uW0, uFade, uLod; uniform vec4 uK, uR, uCut; const vec2 S = vec2(${F.rt.width}., ${F.rt.height}.);
      vec4 bic(vec2 uv){ vec2 x = uv * S - .5, f = fract(x); x -= f; vec2 w0 = (1. - f) * (1. - f) * (1. - f) / 6., w1 = (4. - 6. * f * f + 3. * f * f * f) / 6., w3 = f * f * f / 6., w2 = 1. - w0 - w1 - w3, g0 = w0 + w1, g1 = w2 + w3, h0 = (x + w1 / g0 - .5) / S, h1 = (x + w3 / g1 + 1.5) / S;
        return (texture2D(tF, vec2(h0.x, h0.y)) * g0.x + texture2D(tF, vec2(h1.x, h0.y)) * g1.x) * g0.y + (texture2D(tF, vec2(h0.x, h1.y)) * g0.x + texture2D(tF, vec2(h1.x, h1.y)) * g1.x) * g1.y; }
      // the lines at one level spacing: x core, y halo, z how much they are thinned where they crowd
      vec3 lines(float a, float g, float w){ float d = abs(fract(a) - .5) / max(g, 1e-4), c = smoothstep(.55, .22, g * w * 2.2); return vec3(exp(-d * d / (w * w)) * c, exp(-d / (w * 2.4)) * c, c); }
      void main(){ vec2 p = vP; ${W} if (r < uR.x - .02 || r > uR.w + .4) discard; float px = length(vec2(dFdx(p.x), dFdy(p.x))) + 1e-6;
        // where: iron core, magnets of the inner wheel, the space between, magnets and iron of the outer one
        float k = ${F.pair ? 'mix(uK.x * smoothstep(uR.x, uR.x + .10, r), uK.y, smoothstep(uR.y - .01, uR.y + .01, r)); k = mix(k, uK.z, smoothstep(uR.z - .008, uR.z + .008, r)); k *= smoothstep(uR.w + .30, uR.w * .8 + .2, r)' : 'uK.x * smoothstep(uR.x, uR.x + .12, r); k = mix(k, uK.y, smoothstep(uR.y - .006, uR.y + .006, r)); k = mix(k, uK.z, smoothstep(uR.z - .006, uR.z + .006, r)); k = mix(k, uK.w, smoothstep(uR.w - .006, uR.w + .006, r)); k *= smoothstep(1.34, 1.24, r)'};
        k *= smoothstep(uCut.z, uCut.z * (1. - uCut.w), length(p - uCut.xy)); if (k * uFade < .003) discard;
        vec4 f = bic(uv); float a = f.r / uLev, g = length(vec2(dFdx(a), dFdy(a))) / px, w = max(uW, px * .85) * (1. + .22 * uLod);
        // fast wheels: only every third line stays (uLod 1), then every ninth (2), and past that only a glow is left.
        // Thirds, because a third of the half-numbered lines are half-numbered again: the line at 0, which runs off to infinity, never shows
        float o0 = floor(uLod), e0 = pow(3., -o0); vec3 li = mix(lines(a * e0, g * e0, w), lines(a * e0 / 3., g * e0 / 3., w), smoothstep(.1, .8, uLod - o0)) * (1. - smoothstep(1.9, 2.8, uLod));
        float lost = (1. - pow(3., -uLod)) * min(g * w * 1.77, .55), core = li.x + lost * .26, halo = li.y + lost * .4; float n = clamp(f.g / uW0, -1., 1.), e = n * n;
        vec3 c = mix(vec3(1.0, .95, .90), n > 0. ? vec3(1.0, .13, .10) : vec3(.14, .42, 1.0), smoothstep(.0, .55, abs(n)));
        float pu = pow(.5 + .5 * cos(6.2832 * (f.g / uW0 * 1.25 + uT)), 6.) * uPulse;
        float I = (core * (.62 + 1.5 * pu) + halo * .15) * k * uGain * uFade; gl_FragColor = vec4(c * I + vec3(1.) * li.x * pu * .35 * k * uGain * uFade, clamp((halo * .42 + core * .30) * k * uFade, 0., .85)); }` });
  const [sx, sy] = size || (F.pair ? [2 * g.X, 2 * g.Y] : [2.72, 2.72]), q = new THREE.Mesh(new THREE.PlaneGeometry(sx, sy), m); q.position.z = z; q.renderOrder = order; q.frustumCulled = false; q.userData.U = U;
  if (F.pair) U.uR.value.set(.30, g.m0, g.m1, 1.35); else U.uR.value.set(.50, .62, .80, g.o0);
  return q;
}

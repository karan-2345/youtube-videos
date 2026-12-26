// scenes/3d/lib/flow.js -- the water inside the opened machine.
//   WATER            GLSL shared by the section and by pipe.js: one look for all the water that is seen in a cut
//   noiseTex()       a tiling noise texture (r: broad, g: fine, b: streaky, a: bubbles)
//   buildSection()   the water on the cut plane z = 0: the baked flow maps carry a pattern along (two layers that fade in and
//                    out as they stretch), levels in the riser and in the dome, a pressure front that runs up the pipe
//   buildBubbles()   small bubbles carried by the same flow maps in 3D, stepped from the start of each shot (deterministic)
import * as THREE from 'three';
import { mulberry } from './common.js';

let _nt = null;
export function noiseTex() {
  if (_nt) return _nt; const N = 256, a = new Uint8Array(N * N * 4), R = mulberry(9);
  const lat = (n) => { const g = Array.from({ length: n * n }, () => R()); return (x, y) => { const fx = x * n, fy = y * n, i = Math.floor(fx), j = Math.floor(fy); let u = fx - i, v = fy - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const q = (p, r) => g[((r % n + n) % n) * n + (p % n + n) % n]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; }; };
  const o1 = [4, 9, 18, 37].map(lat), o2 = [22, 45, 90].map(lat), rid = [8, 17, 35].map(lat), dots = lat(64);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N, k = (j * N + i) * 4; a[k] = 255 * (o1[0](x, y) * .5 + o1[1](x, y) * .27 + o1[2](x, y) * .15 + o1[3](x, y) * .08); a[k + 1] = 255 * (o2[0](x, y) * .5 + o2[1](x, y) * .3 + o2[2](x, y) * .2);
    let r = 0, w = .5; for (const f of rid) { r += w * (1 - Math.abs(f(x, y) * 2 - 1)); w *= .5; } a[k + 2] = 255 * Math.min(1, r * r * 1.35); a[k + 3] = 255 * dots(x, y); }
  _nt = new THREE.DataTexture(a, N, N); _nt.wrapS = _nt.wrapT = THREE.RepeatWrapping; _nt.minFilter = THREE.LinearMipmapLinearFilter; _nt.magFilter = THREE.LinearFilter; _nt.generateMipmaps = true; _nt.anisotropy = 4; _nt.needsUpdate = true; return _nt;
}

// d = distance to the wall (m), n = the carried pattern (r broad, g fine, b ridges), sp = local speed (m/s), pr = pressure 0..1, fr = distance behind the front
export const WATER = `
  uniform vec3 uDeep, uLite, uFoam; uniform float uLit;
  vec4 waterLook(float d, vec3 n, float sp, float pr, float wave, float facing){
    float dep = 1. - exp(-d * 26.); vec3 c = mix(uLite, uDeep, dep);
    c *= .78 + .55 * n.r; c += uLite * .55 * smoothstep(.52, .95, n.b) * (.35 + .65 * smoothstep(.1, 1.6, sp));
    float foam = smoothstep(2.4, 6.5, sp) * smoothstep(.34, .75, n.g * .6 + n.b * .5); c = mix(c, uFoam, foam * .75);
    c += uLite * .8 * smoothstep(.006, .0, d) ;                                                       // light creeping in along the wall
    // pressure: the water glows crimson, whitest at the front
    vec3 hot = mix(vec3(.30, .003, .008), vec3(.95, .060, .035), smoothstep(.30, .85, n.r * .7 + n.b * .3)); c = mix(c, hot, .98 * smoothstep(.25, .75, pr)); c += vec3(1.7, 1.1, 1.0) * wave;
    float a = mix(.72, .965, dep); a = mix(a, .96, max(foam, pr * .7)); return vec4(c * uLit, a); }`;
export const waterU = () => ({ uDeep: { value: new THREE.Color(0.004, 0.046, 0.165) }, uLite: { value: new THREE.Color(0.034, 0.190, 0.440) }, uFoam: { value: new THREE.Color(0.80, 0.90, 0.97) }, uLit: { value: 1 } });

export function buildSection(data) {
  const { h, b } = data.flow, maps = {}, raw = {};
  for (const [name, m] of Object.entries(h.maps)) {
    if (name.startsWith('dist_')) { const d = new Uint8Array(b, ...m.v), w = new Uint8Array(b, ...m.wet), o = new Uint8Array(m.w * m.hh * 2); for (let i = 0; i < d.length; i++) { o[2 * i] = d[i]; o[2 * i + 1] = w[i]; } const t = new THREE.DataTexture(o, m.w, m.hh, THREE.RGFormat); t.unpackAlignment = 1; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; maps[name] = t; continue; }
    const u = new Uint16Array(b, ...m.v), f = new Float32Array(u.length), hf = new Uint16Array(u.length); for (let i = 0; i < u.length; i++) { f[i] = (u[i] / 65535 - .5) * 8; if (Math.abs(f[i]) < 2e-4) f[i] = 0; hf[i] = THREE.DataUtils.toHalfFloat(f[i]); }
    const t = new THREE.DataTexture(hf, m.w, m.hh, THREE.RGFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; maps[name] = t; raw[name] = { v: f, wet: new Uint8Array(b, ...m.wet), w: m.w, h: m.hh };
  }
  const zero = new THREE.DataTexture(new Uint16Array(8), 2, 2, THREE.RGFormat, THREE.HalfFloatType); zero.needsUpdate = true;
  const W = h.maps.tap.w * h.h, H = h.maps.tap.hh * h.h, plan = data.plan;
  const U = { ...waterU(), tA: { value: zero }, tB: { value: zero }, tC: { value: zero }, tD: { value: maps.dist_ram }, tN: { value: noiseTex() }, uO0: { value: new THREE.Vector3() }, uO1: { value: new THREE.Vector3() }, uW: { value: new THREE.Vector2(1, 0) }, uK: { value: new THREE.Vector2() }, uV: { value: new THREE.Vector3() },
    uLevR: { value: 9 }, uLevD: { value: 9 }, uTop: { value: 9 }, uTail: { value: 1 }, uGate: { value: 9 }, uPr: { value: 0 }, uFront: { value: -9 }, uRel: { value: 9 }, uWave: { value: 0 }, uT: { value: 0 }, uSlosh: { value: 0 }, uAlpha: { value: 1 } };
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: U,
    vertexShader: 'varying vec2 vP; varying vec2 vU; varying vec3 vV; varying vec3 vN; void main(){ vP = position.xy; vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vV = -mv.xyz; vN = normalMatrix * vec3(0., 0., 1.); gl_Position = projectionMatrix * mv; }',
    fragmentShader: `varying vec2 vP; varying vec2 vU; varying vec3 vV; varying vec3 vN; uniform sampler2D tA, tB, tC, tD, tN; uniform vec3 uO0, uO1, uV; uniform vec2 uW, uK; uniform float uLevR, uLevD, uTop, uTail, uGate, uPr, uFront, uWave, uT, uSlosh, uAlpha, uRel; ${WATER}
      void main(){
        vec2 dm = texture2D(tD, vU).rg; float d = dm.r * .2; if (dm.g < .5 || vP.y > uTop) discard;
        bool gateSide = vP.x > .2; if (gateSide && uGate < 5.) { d = max(.080 - abs(vP.y), 0.); if (abs(vP.y) > .083 || (vP.x > uGate && uTail < .5)) discard; }
        vec2 va = texture2D(tA, vU).rg, vb = texture2D(tB, vU).rg, vc = texture2D(tC, vU).rg; float nx = abs(vP.x - ${plan.neckX.toFixed(3)});
        // the free surfaces: in the open riser, or under the dome's trapped air
        float lev = vP.y > .2 && nx < .2 ? min(uLevR, uLevD) : 9.; 
        float wob = uSlosh * (.010 * sin(vP.x * 38. + uT * 17.) + .006 * sin(vP.x * 71. - uT * 23.)); float top = lev + wob - vP.y; if (top < 0.) discard;
        vec2 o0 = va * uO0.x + vb * uO0.y + vc * uO0.z, o1 = va * uO1.x + vb * uO1.y + vc * uO1.z;
        vec3 n = texture2D(tN, (vP - o0) * 3.1 + uK.x * vec2(.37, .71)).rgb * uW.x + texture2D(tN, (vP - o1) * 3.1 + uK.y * vec2(.37, .71)).rgb * uW.y;
        vec2 v = va * uV.x + vb * uV.y + vc * uV.z; float sp = length(v);
        float path = nx < .2 && vP.y > .10 ? min(vP.x, ${plan.neckX.toFixed(3)} - (vP.y - .10)) : vP.x; float beh = path - uFront; float pr = step(.02, uPr) * smoothstep(0., .03, beh) * smoothstep(.035, -.035, path - uRel + (n.r - .5) * .22); float wave = uWave * (exp(-abs(beh) * 70.) + .07 * exp(-max(beh, 0.) * 9.) * step(0., beh) * smoothstep(.45, 1., sin(beh * 190.)));
        vec4 c = waterLook(min(d, top * 1.2 + .004), n, sp, pr, wave, 1.); c.rgb += vec3(.55, .75, .95) * smoothstep(.007, .0015, top) * step(top, .2);
        // a sheet of glassy light over the flat cut, so it reads as water and not as paint
        vec3 N = normalize(normalize(vN) + vec3((n.r - .5) * .5, (n.g - .5) * .5, 0.)); vec3 V = normalize(vV); float f = pow(max(1. - abs(dot(N, V)), 0.), 3.); c.rgb += vec3(.55, .68, .80) * f * .45; c.rgb += vec3(1.) * pow(max(dot(reflect(-V, N), normalize(vec3(.35, .75, .55))), 0.), 40.) * .35;
        gl_FragColor = vec4(c.rgb, c.a * uAlpha); }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(W, H).translate(h.x0 + W / 2, h.y0 + H / 2, -.0012), mat); mesh.renderOrder = 3; mesh.frustumCulled = false;
  const STAGE = { lid: ['tap', null, null, 'dist_branch'], riser: ['tap', 'branch', null, 'dist_branch'], check: ['tap', 'check', null, 'dist_check'], domegate: ['tap', 'fill', 'out', 'dist_ram'], ram: ['waste', 'fill', 'out', 'dist_ram'] };
  return { mesh, U, raw, h, STAGE,
    stage(s) { const [a, bb, c, d] = STAGE[s]; U.tA.value = maps[a] || zero; U.tB.value = maps[bb] || zero; U.tC.value = maps[c] || zero; U.tD.value = maps[d]; U.uGate.value = s === 'ram' ? 9 : plan.gateX + .0125; U.uTop.value = s === 'lid' ? .2115 : 9; },
    /** L: metres of travel after which a layer starts again; s = { dA, dB, dC, uA, uB, uC } from the sim, off(k) = travel since layer k's last start */
    move(m) { U.uO0.value.set(...m.o0); U.uO1.value.set(...m.o1); U.uW.value.set(...m.w); U.uK.value.set(...m.k); U.uV.value.set(...m.v); },
  };
}

/** bubbles carried by the flow maps. sim.at(t) gives the velocities; the state is stepped from the shot's start. */
export function buildBubbles(section, sprites, { n = 420, seed = 3 } = {}) {
  const { raw, h, STAGE } = section, R = mulberry(seed), S = []; for (let i = 0; i < n; i++) S.push([R(), R(), R(), R(), R()]);
  const x = new Float32Array(n), y = new Float32Array(n), px = new Float32Array(n), py = new Float32Array(n), age = new Float32Array(n); let key = null, tt = 0; const DT = 1 / 120;
  const samp = (m, X, Y, o) => { const fx = (X - h.x0) / h.h, fy = (Y - h.y0) / h.h, i = Math.floor(fx), j = Math.floor(fy); if (i < 0 || j < 0 || i >= m.w - 1 || j >= m.h - 1) return false; const u = fx - i, v = fy - j, a = (j * m.w + i) * 2, b = a + 2, c = a + m.w * 2, d = c + 2, V = m.v; o[0] = (V[a] * (1 - u) + V[b] * u) * (1 - v) + (V[c] * (1 - u) + V[d] * u) * v; o[1] = (V[a + 1] * (1 - u) + V[b + 1] * u) * (1 - v) + (V[c + 1] * (1 - u) + V[d + 1] * u) * v; return true; };
  const wet = (m, X, Y) => { const i = Math.round((X - h.x0) / h.h), j = Math.round((Y - h.y0) / h.h); return i >= 0 && j >= 0 && i < m.w && j < m.h && m.wet[j * m.w + i] > 0; };
  const o = [0, 0], q = mulberry(77);
  function seed0(i, st, inlet) { const A = raw[STAGE[st][0]], B = raw[STAGE[st][1]]; for (let k = 0; k < 40; k++) { const X = inlet ? h.x0 + .012 + .05 * q() : h.x0 + q() * (A.w - 1) * h.h, Y = inlet ? (q() * 2 - 1) * .072 : h.y0 + q() * (A.h - 1) * h.h; if (wet(A, X, Y) || (!inlet && B && wet(B, X, Y))) { x[i] = px[i] = X; y[i] = py[i] = Y; age[i] = 0; return; } } }
  return { reset() { key = null; },
    /** st: stage; t0: the shot's start; t; sim: (t) -> { uA, uB, uC, levR, levD, tail }; dens 0..1 */
    update(t, t0, st, sim, dens = 1, { size = 1, bright = 1, cut = true, streak = 1 } = {}) {
      const id = st + t0; if (key !== id || t < tt - 1e-6) { key = id; tt = t0; for (let i = 0; i < n; i++) seed0(i, st, false); }
      const [a, bn, c] = STAGE[st], A = raw[a], B = bn && raw[bn], C = c && raw[c]; let s = sim(t);
      while (tt < t - 1e-6) { const d = Math.min(DT, t - tt); s = sim(tt); tt += d;
        for (let i = 0; i < n; i++) { let vx = 0, vy = 0; px[i] = x[i]; py[i] = y[i];
          if (samp(A, x[i], y[i], o)) { vx += o[0] * s.uA; vy += o[1] * s.uA; } if (B && samp(B, x[i], y[i], o)) { vx += o[0] * s.uB; vy += o[1] * s.uB; } if (C && samp(C, x[i], y[i], o)) { vx += o[0] * s.uC; vy += o[1] * s.uC; }
          const nx = x[i] + vx * d, ny = y[i] + (vy + .012) * d, ok = (X, Y) => wet(A, X, Y) || (B && wet(B, X, Y)); age[i] += d;
          if (ok(nx, ny)) { x[i] = nx; y[i] = ny; } else if (ok(nx, y[i])) x[i] = nx; else if (ok(x[i], ny)) y[i] = ny; else if (nx > h.x0 + .02 && (vx || vy)) { if (nx > .60 || ny > .295 && nx > .2 || ny > 1.2 || nx < -.38 && ny > .28) seed0(i, st, true); }
          if (x[i] < h.x0 + .008 && s.uA + s.uB < 0) { x[i] = h.x0 + .008; } if (x[i] > .64 || (x[i] > .2 && y[i] > .306) || (x[i] < -.385 && y[i] > .28) || y[i] > 1.22 || (y[i] > s.levD - .01 && x[i] < .2 && y[i] > .3)) seed0(i, st, q() < .6);
        } }
      const kk = s.levR ?? 9, k = 1 / 60;
      for (let i = 0; i < n * dens; i++) { const Y = y[i], X = x[i]; if (Y > .21 && X < .2 && Y > Math.min(kk, s.levD) - .006) continue; if (X > .3535 && st !== 'ram' && s.tail < .5) continue; if (st === 'lid' && Y > .205) continue;
        const r = (.0011 + .0028 * S[i][0] * S[i][0]) * size, z = -.006 - .05 * S[i][1]; sprites.add(X, Y, z, r, (X - px[i]) / DT * k * streak, (Y - py[i]) / DT * k * streak, 0, bright * (.55 + .45 * S[i][2]) * Math.min(1, age[i] * 12 + (t0 > tt - .1 ? 1 : 0)), 1); }
    } };
}

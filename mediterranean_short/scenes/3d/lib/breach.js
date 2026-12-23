// scenes/3d/lib/breach.js -- the Strait of Gibraltar as a flood gate: real relief, water from a real shallow-water run
// (tools/flood.py). 1 unit = 1 km, x east, z south, heights VE times. Its own light, so it needs nothing from the scene.
import * as THREE from 'three';
import { NOISE, mulberry } from './common.js';
import { buildPuffs } from './fx.js';

export const BVE = 6.5;
const NX = 540, NY = 334, KMX = 161.7, KMY = 100.1;
export const BU = { uT: { value: 0 }, uF: { value: 0 }, uSun: { value: new THREE.Vector3(-0.55, 0.36, 0.62).normalize() }, uCam: { value: new THREE.Vector3() }, uCut: { value: 84 }, uFlowT: { value: 0 } };
const SKY = `
  vec3 sky(vec3 d){ float h = max(d.y, 0.); float s = max(dot(d, uSun), 0.); vec3 c = mix(vec3(0.62, 0.50, 0.37), vec3(0.26, 0.38, 0.50), smoothstep(0.0, 0.17, h)); c = mix(c, vec3(0.09, 0.20, 0.35), smoothstep(0.12, 0.65, h));
    c += vec3(1.0, 0.72, 0.42) * (pow(s, 5.) * 0.28 + pow(s, 60.) * 0.5);
    vec2 q = d.xz / (h + 0.10); float n = fbm(q * 0.8 + vec2(uT * 0.02, 3.)) * 0.7 + fbm(q * 2.6) * 0.3; float cl = smoothstep(0.50, 0.78, n) * smoothstep(0.02, 0.10, h); c = mix(c, vec3(1.02, 0.93, 0.82) * (0.72 + 0.5 * (n - 0.4)), cl * 0.75); return c; }
  vec3 haze(vec3 c, vec3 P){ vec3 v = P - uCam; float d = length(v); float k = (1. - exp(-pow(d / 270., 1.35))) * mix(1., 0.8, smoothstep(0., 12., P.y)); k = mix(k, 1., smoothstep(180., 420., d)); vec3 dir = v / d; dir.y = 0.03; return mix(c, sky(normalize(dir)) * 0.92, k); }`;
const img = (url) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });

export async function buildBreach() {
  const meta = await (await fetch('/assets/flood/meta.json')).json(), NF = meta.frames;
  const cv = document.createElement('canvas'); cv.width = NX; cv.height = NY; const g2 = cv.getContext('2d', { willReadFrequently: true });
  const px = (i) => { g2.drawImage(i, 0, 0); return g2.getImageData(0, 0, NX, NY).data; };
  const ims = await Promise.all(['terrain.png', ...Array.from({ length: NF }, (_, k) => `f${String(k).padStart(3, '0')}.png`)].map((f) => img('/assets/flood/' + f)));
  const tp = px(ims[0]), base = new Float32Array(NX * NY), notch = new Float32Array(NX * NY);
  for (let i = 0; i < NX * NY; i++) { base[i] = (tp[i * 4] * 256 + tp[i * 4 + 1]) / 12 - 3000; notch[i] = tp[i * 4 + 2] / 255; }
  const wat = new Uint8Array(NX * NY * 4 * NF);
  for (let k = 0; k < NF; k++) { const d = px(ims[k + 1]); wat.set(d, k * NX * NY * 4); }
  const tW = new THREE.DataArrayTexture(wat, NX, NY, NF); tW.minFilter = tW.magFilter = THREE.LinearFilter; tW.needsUpdate = true;
  // sun shadow of the exaggerated relief, marched once
  const S = BU.uSun.value, dx = KMX / NX, hz = Math.hypot(S.x, S.z), sx = S.x / hz, sz = S.z / hz, up = S.y / hz, sh = new Float32Array(NX * NY).fill(1), E = BVE / 1000;
  for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { const h0 = base[y * NX + x] * E; let s = 1; for (let k = 1; k < 48; k++) { const r = k * 1.3, X = Math.round(x + sx * r), Y = Math.round(y + sz * r); if (X < 0 || Y < 0 || X >= NX || Y >= NY) break; s = Math.min(s, 1 - (base[Y * NX + X] * E - h0 - r * dx * up) / (0.05 * r * dx + 0.25)); } sh[y * NX + x] = Math.max(0, Math.min(1, s)); }
  const hf = THREE.DataUtils.toHalfFloat, ta = new Uint16Array(NX * NY * 4);
  for (let i = 0; i < NX * NY; i++) { ta[i * 4] = hf(base[i]); ta[i * 4 + 1] = hf(notch[i]); ta[i * 4 + 2] = hf(sh[i]); ta[i * 4 + 3] = 15360; }
  const tT = new THREE.DataTexture(ta, NX, NY, THREE.RGBAFormat, THREE.HalfFloatType); tT.minFilter = tT.magFilter = THREE.LinearFilter; tT.needsUpdate = true;
  const U = { ...BU, tT: { value: tT }, tW: { value: tW } }, group = new THREE.Group(); group.name = 'breach';
  const COMMON = `precision highp sampler2DArray; uniform sampler2D tT; uniform sampler2DArray tW; uniform float uT, uF, uCut, uFlowT; uniform vec3 uSun, uCam;
    const vec2 KM = vec2(${KMX.toFixed(2)}, ${KMY.toFixed(2)}); const float VE = ${E.toFixed(5)}; const vec2 PX = vec2(1. / ${NX}., 1. / ${NY}.);
    float hgt(vec2 uv){ vec4 a = texture(tT, uv); return a.r - a.g * uCut; }
    vec3 wtr(vec2 uv){ float f = floor(uF); vec3 a = mix(texture(tW, vec3(uv, f)).rgb, texture(tW, vec3(uv, min(f + 1., ${NF - 1}.))).rgb, uF - f); return vec3(a.r * a.r * 1600., (a.g * 255. - 128.) / 1.7, (a.b * 255. - 128.) / 1.7); }`;
  const plane = (nx, ny) => { const g = new THREE.PlaneGeometry(1, 1, nx, ny), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + 0.5, 0.5 - p.getY(i), 0); return g; };
  const gg = plane(NX * 1.4 | 0, NY * 1.4 | 0);
  const land = new THREE.Mesh(gg, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide,
    vertexShader: `${COMMON} varying vec2 vU; varying vec3 vP; void main(){ vU = position.xy; float h = hgt(vU); vP = vec3(vU.x * KM.x, h * VE, vU.y * KM.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `${COMMON} varying vec2 vU; varying vec3 vP; ${NOISE} ${SKY}
      float rough_(vec2 p, float d){ float a = 0.42, s = 0.; float f = 0.9; for (int i = 0; i < 7; i++){ float w = smoothstep(0.0, 1., 420. / (f * max(d, 0.6))); float n = abs(vnoise(p * f + float(i) * 7.3) * 2. - 1.); s += (1. - n) * a * w; f *= 2.07; a *= 0.56; p = p.yx * vec2(1., -1.) + 1.7; } return s; }
      void main(){ vec2 k = vP.xz; float dist = length(uCam - vP), h = hgt(vU); vec4 T = texture(tT, vU);
        vec2 g0 = vec2(hgt(vU + vec2(PX.x, 0.)) - hgt(vU - vec2(PX.x, 0.)), hgt(vU + vec2(0., PX.y)) - hgt(vU - vec2(0., PX.y))) * VE / (2. * ${dx.toFixed(4)});
        float e = 0.012 + dist * 0.0009, r0; vec2 kk = k + vP.y * vec2(0.42, 0.31); r0 = rough_(kk, dist); vec2 g1 = vec2(rough_(kk + vec2(e, 0.), dist) - r0, rough_(kk + vec2(0., e), dist) - r0) / e;
        float landK = smoothstep(-20., 40., h); float amp = mix(0.30, 0.20, landK);
        vec3 n = normalize(vec3(-g0.x - g1.x * amp, 1., -g0.y - g1.y * amp)); float st = 1. / sqrt(1. + dot(g0, g0));
        float n1 = fbm(k * 0.6), n2 = fbm(k * 5. + vP.y * 1.3);
        vec3 rock = mix(vec3(0.23, 0.175, 0.115), vec3(0.46, 0.36, 0.24), smoothstep(0.25, 0.75, r0)); rock = mix(rock, vec3(0.52, 0.46, 0.37), smoothstep(0.55, 0.85, n1) * 0.6);
        float strat = smoothstep(0.2, 0.9, sin(h * 0.035 + n1 * 9. + n2 * 1.5) * 0.5 + 0.5); rock *= 0.94 + 0.10 * strat; { float gul = rough_(vec2(k.x * 3.4 + k.y * 2.3, vP.y * 0.42 + n1 * 2.), dist), grit = rough_(vec2((k.x - k.y) * 8., vP.y * 7.), dist); float cl = smoothstep(0.75, 0.35, st); rock = mix(rock, rock * (0.25 + 1.0 * gul) * (0.45 + 0.8 * grit), cl); }
        vec3 soil = mix(vec3(0.36, 0.29, 0.17), vec3(0.20, 0.20, 0.10), smoothstep(0.35, 0.65, n1 * 0.6 + n2 * 0.4)); soil = mix(soil, vec3(0.075, 0.095, 0.04), smoothstep(0.5, 0.68, n2) * 0.7);
        vec3 alb = mix(rock, soil, landK * smoothstep(0.5, 0.85, st)); float salt = smoothstep(-650., -1250., h + (n1 - 0.45) * 700.) * smoothstep(0.45, 0.9, st); alb = mix(alb, vec3(0.80, 0.755, 0.68) * (0.78 + 0.3 * n2), salt * 0.9);
        vec3 w = wtr(vU); float wet = smoothstep(0.02, 1.2, w.x) ; vec2 o = PX * 2.5; wet = max(wet, 0.7 * smoothstep(0., 3., max(max(wtr(vU + vec2(o.x, 0.)).x, wtr(vU - vec2(o.x, 0.)).x), max(wtr(vU + vec2(0., o.y)).x, wtr(vU - vec2(0., o.y)).x)))); alb *= 1. - 0.55 * wet * step(0.35, vU.x);
        float cav = smoothstep(0.1, 0.7, r0); float d = max(dot(n, uSun), 0.) * T.b; vec3 c = alb * (vec3(1.0, 0.80, 0.56) * d * 3.9 + vec3(0.46, 0.56, 0.68) * (0.55 + 0.45 * n.y) * 0.62 * (0.5 + 0.5 * cav) + vec3(0.45, 0.34, 0.22) * 0.12);
        gl_FragColor = vec4(min(haze(c, vP), vec3(8.)), 1.); }` }));
  land.frustumCulled = false; group.add(land);
  const water = new THREE.Mesh(gg, new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, transparent: true, depthWrite: true,
    vertexShader: `${COMMON} varying vec2 vU; varying vec3 vP; ${NOISE}
      void main(){ vU = position.xy; float h = hgt(vU); vec3 w = wtr(vU); float sp = length(w.yz); float lift = (vnoise(vU * KM * 1.6 - w.yz * uFlowT * 0.02) - 0.4) * smoothstep(10., 45., sp) * smoothstep(4., 40., w.x) * 26.;
        vP = vec3(vU.x * KM.x, (h + (w.x < 0.4 ? -14. : w.x + lift)) * VE, vU.y * KM.y); gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }`,
    fragmentShader: `${COMMON} varying vec2 vU; varying vec3 vP; ${NOISE} ${SKY}
      // foam streaks: noise stretched along one of 12 fixed directions (blended), so it never swirls like marble
      float lay(vec2 p, float ang, float d){ vec2 D = vec2(cos(ang), sin(ang)); vec2 q = vec2(dot(p, D) - vP.y * 0.85, dot(p, vec2(-D.y, D.x))); float s = 0., a = 0.5, f = 1.3; for (int i = 0; i < 6; i++){ float w = smoothstep(0., 1., 380. / (f * max(d, 0.5))); float n = vnoise(q * vec2(f * 0.42, f * 1.35) + float(i) * 5.1); s += a * mix(0.5, i > 1 ? 1. - abs(n * 2. - 1.) : n, w); f *= 2.13; a *= 0.62; } return s / 1.2; }
      float tex_(vec2 p, vec2 dir, float d){ float A = atan(dir.y, dir.x) / 0.5236; float i0 = floor(A), u = smoothstep(0.2, 0.8, A - i0); if (u < 0.01) return lay(p, i0 * 0.5236, d); if (u > 0.99) return lay(p, (i0 + 1.) * 0.5236, d); return mix(lay(p, i0 * 0.5236, d), lay(p, (i0 + 1.) * 0.5236, d), u); }
      void main(){ vec3 w = wtr(vU); { vec2 o = PX * 0.75; vec3 m = 0.25 * (wtr(vU + o) + wtr(vU - o) + wtr(vU + vec2(o.x, -o.y)) + wtr(vU + vec2(-o.x, o.y))); w = mix(w, m, 0.75); } vec2 k = vP.xz; float dist = length(uCam - vP); float edge = (vnoise(vec2((k.x + k.y) * 9., vP.y * 2.4 - uT * 2.5)) * 0.6 + vnoise(vec2((k.x - k.y) * 26., vP.y * 8. - uT * 6.)) * 0.4 - 0.5) * 2.6; float al = smoothstep(0.35, 3.2, w.x + edge); if (vU.x < 0.36) al = step(0.5, w.x); if (al < 0.02) discard;
        float sp = length(w.yz); vec2 dir = sp > 0.3 ? w.yz / sp : vec2(1., 0.); float fast = smoothstep(6., 34., sp);
        // two copies of the foam texture carried by the current and cross-faded, so it streams without stretching
        float sc = 0.030, ph = uFlowT * 0.62, a = fract(ph), b = fract(ph + 0.5); vec2 v = dir * min(sp, 48.) * sc; vec2 pa = k - v * (a - 0.5) * 2.2 + floor(ph) * 3.7, pb = k - v * (b - 0.5) * 2.2 + floor(ph + 0.5) * 3.7 + 11.; float wa = 1. - abs(a * 2. - 1.);
        float ta = tex_(pa, dir, dist), tb = tex_(pb, dir, dist), f = mix(tb, ta, wa); f = 0.5 + (f - 0.5) / sqrt(wa * wa + (1. - wa) * (1. - wa));
        float e = 0.02 + dist * 0.0011; float fx = mix(tex_(pb + vec2(e, 0.), dir, dist), tex_(pa + vec2(e, 0.), dir, dist), wa) - mix(tb, ta, wa), fz = mix(tex_(pb + vec2(0., e), dir, dist), tex_(pa + vec2(0., e), dir, dist), wa) - mix(tb, ta, wa);
        vec2 g0 = vec2(hgt(vU + vec2(PX.x, 0.)) + wtr(vU + vec2(PX.x, 0.)).x - hgt(vU - vec2(PX.x, 0.)) - wtr(vU - vec2(PX.x, 0.)).x, hgt(vU + vec2(0., PX.y)) + wtr(vU + vec2(0., PX.y)).x - hgt(vU - vec2(0., PX.y)) - wtr(vU - vec2(0., PX.y)).x) * VE / (2. * ${dx.toFixed(4)});
        g0 = clamp(g0, vec2(-1.2), vec2(1.2)); vec2 g1 = vec2(fx, fz) / e * mix(0.05, 0.20, fast);
        vec2 rp = vec2(vnoise(k * 5. + uT * 0.5) - vnoise(k * 5. + vec2(0.4, 0.) + uT * 0.5), vnoise(k * 5. - uT * 0.4 + 9.) - vnoise(k * 5. + vec2(0., 0.4) - uT * 0.4 + 9.)) * 0.35 * smoothstep(40., 5., dist) * (1. - fast);
        vec3 n = normalize(vec3(-g0.x - g1.x - rp.x, 1., -g0.y - g1.y - rp.y)), V = normalize(uCam - vP), Rf = reflect(-V, n); Rf.y = abs(Rf.y);
        float F = 0.02 + 0.98 * pow(max(1. - max(dot(n, V), 0.), 0.), 5.); F = min(F, 0.75);
        vec3 body = mix(vec3(0.05, 0.12, 0.115), vec3(0.012, 0.052, 0.078), smoothstep(10., 160., w.x)); body = mix(body, vec3(0.15, 0.125, 0.08), 0.55 * smoothstep(60., 4., w.x) * step(0.36, vU.x));
        float back = pow(max(dot(-V, uSun), 0.), 2.); body += vec3(0.05, 0.12, 0.09) * fast * (0.4 + back) * smoothstep(0.4, 0.7, f);
        vec3 c = mix(body * (0.6 + 1.2 * max(dot(n, uSun), 0.)), sky(Rf), F * mix(0.9, 0.45, fast)); float s = max(dot(Rf, uSun), 0.); c += vec3(1.0, 0.78, 0.5) * (pow(s, 220.) * 5. + pow(s, 30.) * 0.25) * (1. - 0.6 * fast);
        float fr = sp / sqrt(9.81 * max(w.x, 1.)); float cover = smoothstep(7., 40., sp) * 0.62 + smoothstep(0.7, 1.7, fr) * 0.22 * fast + smoothstep(26., 2., w.x) * 0.35 * step(0.36, vU.x);
        float foam = smoothstep(0.86 - cover * 0.62, 1.04 - cover * 0.50, f + 0.10); float lit = max(dot(n, uSun), 0.);
        vec3 fc = vec3(0.92, 0.90, 0.86) * (vec3(1.0, 0.84, 0.64) * lit * 1.55 + vec3(0.46, 0.55, 0.64) * 0.62) ; fc = mix(fc, fc * vec3(0.80, 0.66, 0.48), smoothstep(45., 3., w.x) * 0.55);
        fc *= 0.50 + 0.72 * smoothstep(0.28, 0.72, f); c = mix(c, fc, foam * 0.94);
        gl_FragColor = vec4(min(haze(c, vP), vec3(10.)), al); }` }));
  water.frustumCulled = false; group.add(water);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), new THREE.ShaderMaterial({ uniforms: BU, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }',
    fragmentShader: `uniform float uT; uniform vec3 uSun, uCam; varying vec3 vD; ${NOISE} ${SKY} void main(){ gl_FragColor = vec4(sky(normalize(vD)), 1.); }` }));
  dome.frustumCulled = false; dome.renderOrder = -10; group.add(dome);
  // the open Atlantic beyond the simulated box
  const oce = new THREE.Mesh(new THREE.PlaneGeometry(900, 1600).rotateX(-Math.PI / 2).translate(-449.5, -0.06, 50), new THREE.ShaderMaterial({ uniforms: BU,
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.); }',
    fragmentShader: `uniform float uT; uniform vec3 uSun, uCam; varying vec3 vP; ${NOISE} ${SKY} void main(){ vec3 V = normalize(uCam - vP); vec3 R = reflect(-V, vec3(0., 1., 0.)); R.y = abs(R.y); float F = 0.02 + 0.98 * pow(1. - max(V.y, 0.), 5.); gl_FragColor = vec4(haze(mix(vec3(0.02, 0.06, 0.085), sky(R), min(F, 0.75)), vP), 1.); }` }));
  oce.frustumCulled = false; group.add(oce);
  // ------------------------------------------------------------ spray over the fastest water
  const mist = buildPuffs(520, { name: 'mist' }); group.add(mist.mesh);
  const cutAt = (f) => { const i = Math.min(NF - 1, Math.floor(f)), j = Math.min(NF - 1, i + 1); return meta.cut[i] + (meta.cut[j] - meta.cut[i]) * (f - i); };
  const surf = (x, y, f) => { const i = Math.max(0, Math.min(NX - 1, Math.round(x / KMX * NX))), j = Math.max(0, Math.min(NY - 1, Math.round(y / KMY * NY))), k = j * NX + i, w = Math.round(f) * NX * NY * 4 + k * 4, r = wat[w] / 255; return { d: r * r * 1600, u: (wat[w + 1] - 128) / 1.7, v: (wat[w + 2] - 128) / 1.7, h: base[k] - notch[k] * cutAt(f) }; };
  const rnd = mulberry(12), em = Array.from({ length: 520 }, () => [66 + rnd() ** 0.8 * 62, 0, rnd(), 1.1 + rnd() * 1.3, rnd(), rnd()]);
  // each emitter sits where the full flood is fastest in its column of the strait
  for (const e of em) { let best = 0, by = 58; for (let k = 0; k < 14; k++) { const y = 40 + rnd() * 42, s = surf(e[0], y, NF - 6), q = Math.hypot(s.u, s.v) * Math.min(s.d, 30); if (q > best) { best = q; by = y; } } e[1] = by; }
  function update(t, f, amt = 1) { BU.uT.value = t; BU.uF.value = Math.max(0, Math.min(NF - 1.001, f)); BU.uCut.value = cutAt(BU.uF.value); BU.uFlowT.value = t;
    mist.begin(); for (const [x, y, p0, life, a, b] of em) { const u = ((t / life + p0) % 1 + 1) % 1, s = surf(x, y, BU.uF.value), sp = Math.hypot(s.u, s.v), k = Math.min(1, Math.max(0, (sp - 14) / 26)) * Math.min(1, s.d / 25); if (k <= 0.02) continue; const X = x + s.u / Math.max(sp, 1) * u * 2.6, Z = y + s.v / Math.max(sp, 1) * u * 2.6;
      mist.add(X, (s.h + s.d) * E + 0.15 + u * (0.5 + a * 0.9), Z, 0.7 + 1.5 * u + b * 0.8, 1.0, 0.92, 0.82, 0.17 * amt * k * Math.sin(Math.PI * u) ** 0.8, a * 6 + u * 0.5, b); }
    mist.commit(); }
  const top = (x, y, f = 0) => { const s = surf(x, y, f); return (s.h + s.d) * E; };
  return { group, update, top, NF };
}

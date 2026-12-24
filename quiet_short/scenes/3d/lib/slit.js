// scenes/3d/lib/slit.js -- inside the gap between two wedges, cut open. The sound is a real 2D acoustic simulation
// (finite differences, run while the film plays): a short packet of waves enters the gap, bounces from face to face and
// loses energy to the porous fiberglass (flow resistance in the momentum equation); what the fibres take out of it is
// added up as the heat map. Set units: 1 unit = 0.1 m of wedge (so the gap is about 2 units wide and 9 deep).
import * as THREE from 'three';
import { patch, mulberry } from './common.js';

// ---------------------------------------------------------------- the simulation
export class SlitSim {
  constructor({ nx = 264, ny = 456, dx = 0.0025 } = {}) {
    Object.assign(this, { nx, ny, dx, W: nx * dx, H: ny * dx });
    this.sig = new Float32Array(nx * ny);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) this.sig[i + j * nx] = this.solid((i + 0.5) * dx - this.W / 2, (j + 0.5) * dx) ? 1 : 0;
    this.data = new Uint8Array(nx * ny * 4);
    this.tex = new THREE.DataTexture(this.data, nx, ny, THREE.RGBAFormat); this.tex.minFilter = this.tex.magFilter = THREE.LinearFilter;
    this.reset();
  }
  /** wedge cross-section: x from the middle of the gap, y up from the base plane; tips at y = 0.9 */
  solid(x, y) { const u = Math.abs(((x / 0.2 + 1000) % 1) - 0.5) * 0.2; const h = Math.max(0, (y - 0.16) / 0.74); if (h >= 1) return false; return u < 0.0955 * (1 - h) + 0.007 * h ? true : y < 0.16; }
  reset() { const n = this.nx * this.ny; this.p = new Float32Array(n); this.u = new Float32Array(n); this.v = new Float32Array(n); this.heat = new Float32Array(n); this.n = 0; this.source(); this.written = -1; this.snaps = [{ n: 0, p: this.p.slice(), heat: this.heat.slice() }]; }
  source() {                 // a packet above the gap, aimed a little to the side (20 kHz, a few crests)
    const { nx, ny, dx, W } = this, lam = 0.017, th = 0.33, kx = Math.sin(th), ky = -Math.cos(th), x0 = -0.045, y0 = 1.03;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const X = (i + 0.5) * dx - W / 2 - x0, Y = (j + 0.5) * dx - y0, s = X * kx + Y * ky, q = X * ky - Y * kx;
      const e = Math.exp(-((s / 0.026) ** 2) - ((q / 0.03) ** 2)), k = i + j * nx, ph = Math.cos(2 * Math.PI * s / lam);
      this.p[k] = e * ph; this.u[k] = e * ph * kx; this.v[k] = e * ph * ky;
    }
  }
  step() {
    const { nx, ny, p, u, v, sig, heat } = this, C = 0.66, D = 0.36;         // Courant number; drag of the fibres per step
    for (let j = 0; j < ny - 1; j++) { let k = j * nx; for (let i = 0; i < nx - 1; i++, k++) {
      const su = 0.5 * (sig[k] + sig[k + 1]) * D, sv = 0.5 * (sig[k] + sig[k + nx]) * D;
      const a = (u[k] - C * (p[k + 1] - p[k])) / (1 + su), b = (v[k] - C * (p[k + nx] - p[k])) / (1 + sv);
      if (su + sv > 0) heat[k] += su * a * a + sv * b * b;
      u[k] = a; v[k] = b; } }
    for (let j = 1; j < ny - 1; j++) { let k = j * nx + 1; for (let i = 1; i < nx - 1; i++, k++) p[k] -= C * (u[k] - u[k - 1] + v[k] - v[k - nx]); }
    // a sponge at the rim so nothing comes back from the edge of the grid
    for (let j = 0; j < ny; j++) for (let e = 0; e < 14; e++) { const g = 1 - 0.02 * (14 - e) / 14; p[e + j * nx] *= g; p[nx - 1 - e + j * nx] *= g; }
    for (let e = 0; e < 24; e++) { const g = 1 - 0.03 * (24 - e) / 24, r = (ny - 1 - e) * nx; for (let i = 0; i < nx; i++) p[i + r] *= g; }
    this.n++;
  }
  /** the field at step x, which may fall between two steps: whole steps gave 1 or 2 per frame, and the wave shuddered.
      Deterministic: the same picture whatever was asked before. The last few steps are kept for the motion-blur samples. */
  to(x) {
    x = Math.max(0, x); const a = Math.floor(x), f = x - a; if (a < this.snaps[0].n) this.reset();
    while (this.n < a + 1) { this.step(); this.snaps.push({ n: this.n, p: this.p.slice(), heat: this.heat.slice() }); if (this.snaps.length > 5) this.snaps.shift(); }
    if (this.written === x) return; this.written = x;
    // the crests turn by TH in phase per step: these weights keep their height between two steps (a plain mix would dip)
    const TH = 0.61, wa = Math.sin((1 - f) * TH) / Math.sin(TH), wb = Math.sin(f * TH) / Math.sin(TH);
    const A = this.snaps.find((q) => q.n === a), B = this.snaps.find((q) => q.n === a + 1), { data } = this, pa = A.p, pb = B.p, ha = A.heat, hb = B.heat;
    for (let k = 0; k < pa.length; k++) { const q = pa[k] * wa + pb[k] * wb, m = Math.sqrt(Math.min(1, Math.abs(q))), h = ha[k] + (hb[k] - ha[k]) * f; data[k * 4] = 127.5 + 127.5 * (q < 0 ? -m : m); data[k * 4 + 1] = 255 * Math.sqrt(Math.min(1, h * 0.42)); data[k * 4 + 2] = 0; data[k * 4 + 3] = 255; }
    this.tex.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- the set
export function buildSlit() {
  const g = new THREE.Group(), sim = new SlitSim();
  const U = { uSim: { value: sim.tex }, uSize: { value: new THREE.Vector2(sim.W * 10, sim.H * 10) }, uAmp: { value: 1 }, uHeat: { value: 1 }, uT: { value: 0 } };
  const LOOK = `uniform sampler2D uSim; uniform vec2 uSize; uniform float uAmp, uHeat;
    vec2 simUV(vec3 p){ return vec2(p.x / uSize.x + 0.5, p.y / uSize.y); }`;
  // the wedges: extruded sections, soft scrim outside, loose brown glass wool where they are cut
  const mat = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), {
    uniforms: U, vHead: 'varying vec3 vWP, vON;', vert: { '#include <begin_vertex>': '#include <begin_vertex>\n vON = normal;', '#include <worldpos_vertex>': '#include <worldpos_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz;' },
    fHead: `varying vec3 vWP, vON; float gCut = 0.; ${LOOK}`,
    frag: { '#include <color_fragment>': `#include <color_fragment>
        gCut = step(0.7, vON.z);
        { vec3 p = vWP;
          // wool: threads lying in a few fixed directions, each layer coming and going, so they cross like matted glass
          float wool = 0.; vec2 b = p.xy + 0.10 * vec2(vnoise(p.xy * 2.3), vnoise(p.yx * 2.3 + 5.));
          for (int i = 0; i < 7; i++) { float fi = float(i), an = fi * 0.95 + 0.35, cs = cos(an), sn = sin(an); vec2 q = vec2(b.x * cs + b.y * sn, -b.x * sn + b.y * cs);
            float th = vnoise(vec2(q.x * 2.4 + fi * 17., q.y * (34. + 9. * fi))); th = smoothstep(0.62, 0.92, th); float lay = smoothstep(0.35, 0.7, vnoise(p.xy * 1.6 + fi * 9.1)); wool = max(wool, th * lay * (0.55 + 0.45 * vnoise(vec2(q.x * 5., fi)))); }
          wool = wool * 0.9 + 0.22 * vnoise3(p * vec3(14., 14., 6.));
          vec3 cut = mix(vec3(0.115, 0.066, 0.040), vec3(0.50, 0.335, 0.225), smoothstep(0.08, 0.95, wool));
          float fib = vnoise3(p * vec3(9., 40., 9.)), wv = vnoise3(p * 70.);
          vec3 skin = vec3(0.26, 0.165, 0.11) * (0.7 + 0.4 * fib) * (0.8 + 0.4 * wv);
          diffuseColor.rgb = mix(skin, cut, gCut); }`,
      '#include <normal_fragment_maps>': `#include <normal_fragment_maps>
        { vec3 q = vWP * mix(vec3(9., 34., 9.), vec3(18., 18., 16.), gCut); float b0 = vnoise3(q); normal = normalize(normal - mat3(viewMatrix) * vec3(vnoise3(q + vec3(.35, 0., 0.)) - b0, vnoise3(q + vec3(0., .35, 0.)) - b0, vnoise3(q + vec3(0., 0., .35)) - b0) * 1.1); }`,
      '#include <opaque_fragment>': `{ vec4 s = texture2D(uSim, simUV(vWP)); float near = gCut > 0.5 ? 1. : exp(-abs(vWP.z) * 0.8);
          float h = s.g * uHeat; vec3 em = mix(vec3(0.42, 0.13, 0.045), vec3(1.0, 0.52, 0.27), smoothstep(0.1, 0.8, h));
          outgoingLight += em * h * (0.35 + 1.0 * h) * near * (0.55 + 0.9 * vnoise3(vWP * vec3(22., 60., 22.))) * 1.5;
          float pr = (s.r * 2. - 1.) * uAmp; outgoingLight += vec3(1., 0.86, 0.72) * pr * pr * near * 0.35; }
        #include <opaque_fragment>` },
  });
  const DZ = 5.5;
  const sec = new THREE.Shape(); const hb = 0.955, tp = 0.07;
  sec.moveTo(-hb, 0); sec.lineTo(hb, 0); sec.lineTo(hb, 1.6); sec.lineTo(tp, 8.95); sec.quadraticCurveTo(0, 9.08, -tp, 8.95); sec.lineTo(-hb, 1.6); sec.closePath();
  const wg = new THREE.ExtrudeGeometry(sec, { depth: DZ, bevelEnabled: false, curveSegments: 6 }); wg.translate(0, 0, -DZ);
  for (let i = -2; i <= 3; i++) { const m = new THREE.Mesh(wg, mat); m.position.set(i * 2 - 1, 0, 0); m.castShadow = m.receiveShadow = true; g.add(m); }
  const base = new THREE.Mesh(new THREE.BoxGeometry(14, 1.6, DZ), mat); base.position.set(0, 0.8, -DZ / 2 - 0.01); base.receiveShadow = true; g.add(base);
  const wall = new THREE.Mesh(new THREE.BoxGeometry(14, 1.2, DZ), new THREE.MeshStandardMaterial({ color: '#8C7A68', roughness: 0.55, metalness: 0.5 })); wall.position.set(0, -0.62, -DZ / 2); g.add(wall);
  // the wave itself: a sheet of light in the cut plane, and fainter copies behind it, so it has body
  for (let k = 0; k < 7; k++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(sim.W * 10, sim.H * 10), new THREE.ShaderMaterial({ uniforms: { ...U, uK: { value: k === 0 ? 1 : 0.34 * Math.exp(-k * 0.35) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D uSim; uniform float uAmp, uK; void main(){ float s = (texture2D(uSim, vUv).r * 2. - 1.); float a = s * abs(s) * uAmp;
        vec3 c = max(a, 0.) * vec3(1.0, 0.90, 0.78) * 2.6 + max(-a, 0.) * vec3(0.62, 0.34, 0.20) * 1.1; gl_FragColor = vec4(c * uK, 1.); }` }));
    m.position.set(0, sim.H * 5, 0.02 - k * 0.16); m.renderOrder = 10 + (7 - k); g.add(m);
  }
  g.visible = false;
  return { group: g, sim, U };
}

// ---------------------------------------------------------------- the fibres: a tangle of glass threads, shaken, warmed
export function buildFibres() {
  const g = new THREE.Group(), r = mulberry(77), N = 300, SEG = 26, RAD = 7;
  const pos = [], nor = [], aS = [], idx = [];
  const p = new THREE.Vector3(), q = new THREE.Vector3(), up = new THREE.Vector3(), T = new THREE.Vector3(), B1 = new THREE.Vector3(), B2 = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    const c = new THREE.Vector3((r() - 0.5) * 9, (r() - 0.5) * 15, -r() * 9 + 1.2), an = (r() - 0.5) * 2.6 + (r() < 0.5 ? 0 : 1.2), tilt = (r() - 0.5) * 0.9, len = 9 + 9 * r(), rad = 0.035 + 0.085 * r() * r(), b1 = (r() - 0.5) * 2.2, b2 = (r() - 0.5) * 2.2, sd = r();
    const pts = []; for (let j = 0; j <= SEG; j++) { const u = j / SEG - 0.5; pts.push(new THREE.Vector3(Math.cos(an) * u * len - Math.sin(an) * b1 * (4 * u * u - 0.5), Math.sin(an) * u * len + Math.cos(an) * b1 * (4 * u * u - 0.5), tilt * u * len + b2 * (4 * u * u - 0.5)).add(c)); }
    const st = pos.length / 3;
    for (let j = 0; j <= SEG; j++) { p.copy(pts[j]); q.copy(pts[Math.min(SEG, j + 1)]); T.copy(q).sub(pts[Math.max(0, j - 1)]).normalize(); up.set(0, 0, 1); B1.crossVectors(T, up).normalize(); B2.crossVectors(T, B1);
      for (let k = 0; k < RAD; k++) { const a = k / RAD * Math.PI * 2, nx = B1.x * Math.cos(a) + B2.x * Math.sin(a), ny = B1.y * Math.cos(a) + B2.y * Math.sin(a), nz = B1.z * Math.cos(a) + B2.z * Math.sin(a); pos.push(p.x + nx * rad, p.y + ny * rad, p.z + nz * rad); nor.push(nx, ny, nz); aS.push(sd); } }
    for (let j = 0; j < SEG; j++) for (let k = 0; k < RAD; k++) { const a = st + j * RAD + k, b = st + j * RAD + (k + 1) % RAD; idx.push(a, a + RAD, b, b, a + RAD, b + RAD); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 1)); geo.setIndex(idx);
  const U = { uT: { value: 0 }, uShake: { value: 0 }, uWarm: { value: 0 }, uFront: { value: 0 }, uBg: { value: new THREE.Color('#120B07') } };
  const SHAKE = `uniform float uT, uShake, uFront; float wv(vec3 p){ return sin(p.y * 2.1 + uFront * 9.) * exp(-pow((p.y - 7. + uFront * 15.) / 4.2, 2.)); }`;
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: U,
    vertexShader: `attribute float aS; varying vec3 vN, vV, vP; varying float vS, vQ, vZ; ${SHAKE} void main(){ vec3 p = position; float w = wv(p); vQ = w * uShake; p.y += w * uShake * (0.32 + 0.2 * aS); p.x += w * uShake * 0.1 * sin(aS * 40.); vP = p; vS = aS;
      vec4 q = modelMatrix * vec4(p, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - q.xyz; vec4 mv = viewMatrix * q; vZ = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN, vV, vP; varying float vS, vQ, vZ; uniform float uWarm, uShake; uniform vec3 uBg;
      float hb(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float nb(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(hb(i), hb(i + vec3(1,0,0)), f.x), mix(hb(i + vec3(0,1,0)), hb(i + vec3(1,1,0)), f.x), f.y), mix(mix(hb(i + vec3(0,0,1)), hb(i + vec3(1,0,1)), f.x), mix(hb(i + vec3(0,1,1)), hb(i + vec3(1,1,1)), f.x), f.y), f.z); }
      void main(){ vec3 N = normalize(vN), V = normalize(vV), L = normalize(vec3(-0.5, 0.8, 0.55)), L2 = normalize(vec3(0.8, -0.2, 0.3)); float ndv = max(dot(N, V), 0.), f = pow(1. - ndv, 3.);
        vec3 base = mix(vec3(0.20, 0.115, 0.068), vec3(0.50, 0.36, 0.25), vS) * (0.8 + 0.3 * nb(vP * 6.));
        float d = max(dot(N, L), 0.), s = pow(max(dot(N, normalize(L + V)), 0.), 90.) * 0.9 + pow(max(dot(N, normalize(L2 + V)), 0.), 30.) * 0.18;
        vec3 c = base * (0.14 + 0.85 * d) + vec3(1., 0.93, 0.84) * (s + f * 0.16);
        float w = uWarm * smoothstep(0.25, 0.75, nb(vP * 0.55 + 3.) + 0.35 * vS); c += mix(vec3(0.55, 0.15, 0.05), vec3(1.3, 0.62, 0.32), w) * w * (0.35 + 0.9 * f + 0.25 * ndv);
        c += vec3(1., 0.88, 0.74) * vQ * vQ * 0.5;
        c = mix(c, uBg, 1. - exp(-max(vZ - 6.6, 0.) * 0.30)); gl_FragColor = vec4(c, 1.); }` }));
  m.frustumCulled = false; g.add(m);
  // air between the fibres
  const NA = 900, ap = new Float32Array(NA * 3), as = new Float32Array(NA); for (let i = 0; i < NA; i++) { ap.set([(r() - 0.5) * 9, (r() - 0.5) * 15, 1.5 - r() * 8], i * 3); as[i] = r(); }
  const ag = new THREE.BufferGeometry(); ag.setAttribute('position', new THREE.BufferAttribute(ap, 3)); ag.setAttribute('aS', new THREE.BufferAttribute(as, 1));
  const air = new THREE.Points(ag, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aS; varying float vA; ${SHAKE} void main(){ vec3 p = position; float w = wv(p); p.y += w * uShake * 0.85; p += 0.05 * vec3(sin(uT * 3. + aS * 60.), cos(uT * 2.6 + aS * 90.), 0.); vA = (0.10 + 0.9 * w * w * uShake) * (0.4 + 0.6 * aS); vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = mv.z > -0.6 ? 0. : clamp((0.05 + 0.05 * aS) * 1900. / -mv.z, 0., 34.); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: 'varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard; gl_FragColor = vec4(vec3(1., 0.9, 0.78) * (1. - d) * (1. - d), vA); }' }));
  air.frustumCulled = false; g.add(air);
  g.visible = false;
  return { group: g, U };
}

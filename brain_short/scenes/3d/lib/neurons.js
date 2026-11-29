// scenes/3d/lib/neurons.js -- a forest of neurons: each one a pyramidal cell body, branching tapered dendrites and one
// long myelinated axon (beaded sheath with gaps) that ends in a spray of terminals on another cell. Electric pulses
// run outward along the axons as a pure function of time (procedural firing: each cell fires on its own clock, each
// cycle with probability uProb), so the whole forest is deterministic for the frame capture.
//
// Also: a far field of glowing cells (points), the hero cell's "thousands of connections" (lines that grow out) and a
// web of links among the far cells (the "100 trillion").
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { NOISE } from './common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function attrs(geo, s0, sLen, id, kind) {
  // per-vertex: aS = distance from the cell body along the branch, aN = cell id, aKind = 0 body/dendrite, 1 axon
  const n = geo.attributes.position.count;
  const S = new Float32Array(n), N = new Float32Array(n).fill(id), K = new Float32Array(n).fill(kind);
  const uv = geo.attributes.uv;
  for (let i = 0; i < n; i++) S[i] = s0 + (uv ? uv.getX(i) : 0) * sLen;
  geo.setAttribute('aS', new THREE.BufferAttribute(S, 1));
  geo.setAttribute('aN', new THREE.BufferAttribute(N, 1));
  geo.setAttribute('aKind', new THREE.BufferAttribute(K, 1));
  return geo;
}

/** A tapered tube along a curve; radius(u) in curve units. */
function tube(curve, segs, radial, radius) {
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false);
  const p = g.attributes.position, uv = g.attributes.uv;
  const c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const u = uv.getX(i);
    curve.getPointAt(Math.min(1, u), c);
    v.fromBufferAttribute(p, i).sub(c).multiplyScalar(radius(u)).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('normal');
  g.computeVertexNormals();
  return g;
}

function wander(rnd, start, dir, len, steps, wob) {
  const pts = [start.clone()];
  const d = dir.clone().normalize();
  const p = start.clone();
  for (let i = 0; i < steps; i++) {
    d.add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(wob)).normalize();
    p.addScaledVector(d, len / steps);
    pts.push(p.clone());
  }
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}

function dendrite(rnd, out, id, start, dir, len, rad, depth, s0) {
  const c = wander(rnd, start, dir, len, 5, 0.55);
  const L = c.getLength();
  out.push(attrs(tube(c, Math.max(6, Math.round(L * 16)), 5, (u) => rad * (1 - 0.55 * u)), s0, L, id, 0));
  if (depth > 0) {
    const end = c.getPointAt(1), tan = c.getTangentAt(1);
    const nb = 2;
    for (let k = 0; k < nb; k++) {
      const nd = tan.clone().add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.3)).normalize();
      dendrite(rnd, out, id, end, nd, len * (0.55 + 0.25 * rnd()), rad * 0.5, depth - 1, s0 + L);
    }
  }
}

function soma(rnd, center, apical, r, id) {
  const g = new THREE.IcosahedronGeometry(1, 4);
  const p = g.attributes.position, v = new THREE.Vector3();
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), apical.clone().normalize());
  const ph = rnd() * 10;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    // pyramidal: a teardrop pulled up into the apical dendrite, flattened base
    const up = Math.max(0, v.y);
    const k = 1 - 0.55 * up * up;
    v.x *= k; v.z *= k; v.y = v.y > 0 ? v.y * (1 + 0.9 * up) : v.y * 0.75;
    v.multiplyScalar(r * (1 + 0.06 * Math.sin(v.x * 9 + ph) * Math.sin(v.z * 7 + ph)));
    v.applyQuaternion(q).add(center);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  return attrs(g, 0, 0, id, 0);
}

function axon(rnd, out, id, curve, rad, s0 = 0) {
  const L = curve.getLength();
  // myelin: sheath segments (fat beads) with narrow gaps (the nodes) every ~0.42
  const seg = 0.42, gap = 0.05;
  const r = (u) => {
    const s = u * L;
    if (s < 0.25) return rad * (1.6 - 2.4 * s);   // the axon hillock, tapering out of the cell body
    const m = (s - 0.25) % seg;
    const sheath = m < gap ? 0 : Math.min(1, (m - gap) / 0.06) * Math.min(1, (seg - m) / 0.06);
    return rad * (0.55 + 0.65 * sheath);
  };
  out.push(attrs(tube(curve, Math.round(L * 60), 8, r), s0, L, id, 1));
  return L;
}

const VS = /* glsl */`
  attribute float aS, aN, aKind;
  varying vec3 vN, vV, vW; varying float vS, vId, vKind;
  void main(){
    vS = aS; vId = aN; vKind = aKind;
    vec4 wp = modelMatrix * vec4(position, 1.);
    vW = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }`;
const FS = /* glsl */`
  uniform vec3 uBody, uRim, uRim2, uPulse, uFog, uWarm; uniform float uTime, uProb, uSpeed, uDim, uRimAmt, uFogD, uHeroId, uHeroS,
    uHeroAmt, uActive, uWarmAmt, uAlpha;
  varying vec3 vN, vV, vW; varying float vS, vId, vKind;
  float hash(float x){ return fract(sin(x * 127.1 + 31.7) * 43758.5453); }
  float sq(float x){ return x * x; }
  // pulse light at distance s along the cell, from its own clock (two cycles in flight)
  float pulseAt(float id, float s, out float flash){
    float P = 1.4 + 1.6 * hash(id * 3.7);
    float u = uTime / P + hash(id * 7.1) * 7.;
    float k = floor(u), loc = fract(u) * P;
    float on0 = step(hash(k * 1.37 + id * 13.7), uProb), on1 = step(hash((k - 1.) * 1.37 + id * 13.7), uProb);
    float p0 = loc * uSpeed, p1 = (loc + P) * uSpeed;
    float b0 = exp(-sq((s - p0) / 0.18)) + 0.1 * exp(-(p0 - s) * 2.5) * step(s, p0);
    float b1 = exp(-sq((s - p1) / 0.18)) + 0.1 * exp(-(p1 - s) * 2.5) * step(s, p1);
    flash = on0 * exp(-loc * 4.5);
    return on0 * b0 + on1 * b1 * step(p1, 14.);
  }
  void main(){
    vec3 N = normalize(vN), V = normalize(vV);
    float ndv = clamp(dot(N, V), 0., 1.);
    float f = pow(1. - ndv, 2.2);
    float dif = 0.25 + 0.75 * max(dot(N, normalize(vec3(-0.3, 0.8, 0.5))), 0.);
    float flash;
    float pl = pulseAt(vId, vS, flash) * uActive;
    if (abs(vId - uHeroId) < 0.5) { pl = exp(-sq((vS - uHeroS) / 0.18)) * 0.9 + 0.12 * exp(-(uHeroS - vS) * 1.5) * step(vS, uHeroS);
      pl *= uHeroAmt; flash = exp(-sq(uHeroS / 0.8)) * uHeroAmt; }
    float axonOnly = vKind;
    vec3 c = uBody * dif * uDim;
    vec3 rim = mix(uRim2, uRim, clamp(f * 1.4, 0., 1.));
    c += rim * f * uRimAmt * uDim * (1. + 2.2 * flash);
    c += uPulse * pl * axonOnly * 1.8;
    c += uPulse * flash * (1. - axonOnly) * (0.5 + 1.8 * f) * 1.6 * uActive;
    c += uWarm * uWarmAmt * pl * axonOnly * 2.;
    float d = length(vV);
    c = mix(uFog, c, exp(-d * uFogD));
    gl_FragColor = vec4(c * uAlpha, 1.);
  }`;

export function buildNeurons(P, rnd, { count = 26, spread = [5, 7, 5] } = {}) {
  const g = new THREE.Group();
  const geos = [];
  const cells = [];
  // the hero cell sits at the origin; the others are spread through the box, kept apart
  cells.push({ c: V(0, 0, 0), up: V(0.1, 1, 0.15).normalize() });
  let tries = 0;
  while (cells.length < count && tries++ < 4000) {
    const c = V((rnd() * 2 - 1) * spread[0], (rnd() * 2 - 1) * spread[1], (rnd() * 2 - 1) * spread[2]);
    if (cells.some((o) => o.c.distanceTo(c) < 2.2)) continue;
    if (Math.abs(c.x) < 1.2 && c.z < -1 && c.z > -8 && Math.abs(c.y + 0.8) < 1.6) continue;   // keep the chase path clear
    cells.push({ c, up: V(rnd() - 0.5, 2, rnd() - 0.5).normalize() });
  }
  const axons = [];
  cells.forEach((cell, id) => {
    const r = 0.16 + 0.05 * rnd();
    geos.push(soma(rnd, cell.c, cell.up, r, id));
    // apical dendrite (up, long) + 5 basal dendrites
    dendrite(rnd, geos, id, cell.c.clone().addScaledVector(cell.up, r * 1.6), cell.up, 1.5 + rnd() * 0.6, 0.05, 3, 0);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rnd();
      const d = V(Math.cos(a), -0.35 - rnd() * 0.4, Math.sin(a)).normalize();
      dendrite(rnd, geos, id, cell.c.clone().addScaledVector(d, r * 0.8), d, 0.8 + rnd() * 0.5, 0.035, 2, 0);
    }
    // the axon: out of the base, wandering to another cell (the hero's runs the long chase path)
    let curve;
    const down = cell.up.clone().negate();
    if (id === 0) {
      curve = new THREE.CatmullRomCurve3([V(0, -0.15, 0), V(0, -0.6, -0.4), V(0.3, -0.9, -1.8), V(-0.2, -0.7, -3.5),
        V(0.25, -1.0, -5.2), V(-0.1, -0.8, -6.8), V(0.2, -0.6, -8.2)], false, 'centripetal');
    } else {
      const tgt = cells[(id * 7 + 3) % cells.length].c;
      const end = tgt.clone().add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.2));
      const start = cell.c.clone().addScaledVector(down, 0.15);
      const pts = [start, start.clone().addScaledVector(down, 0.6)];
      for (let k = 1; k < 5; k++) {
        const p = start.clone().lerp(end, k / 5).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.6));
        pts.push(p);
      }
      pts.push(end);
      curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    }
    const L = axon(rnd, geos, id, curve, id === 0 ? 0.034 : 0.026);
    // terminals: a spray of short branches with boutons
    const endP = curve.getPointAt(1), tan = curve.getTangentAt(1);
    for (let k = 0; k < 5; k++) {
      const d = tan.clone().add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(1.8)).normalize();
      const tc = wander(rnd, endP, d, 0.35 + rnd() * 0.3, 3, 0.6);
      const tl = tc.getLength();
      geos.push(attrs(tube(tc, 8, 5, () => 0.012), L, tl, id, 1));
      const b = new THREE.SphereGeometry(0.035, 10, 8);
      b.deleteAttribute('uv');
      const e = tc.getPointAt(1);
      b.translate(e.x, e.y, e.z);
      geos.push(attrs(b, L + tl, 0, id, 1));
    }
    axons.push({ curve, L });
  });
  for (const ge of geos) { if (ge.attributes.uv) ge.deleteAttribute('uv'); }
  const merged = mergeGeometries(geos.map((x) => (x.index ? x.toNonIndexed() : x)), false);
  const U = {
    uBody: { value: new THREE.Color('#0A1226') }, uRim: { value: new THREE.Color(P.neuron) }, uRim2: { value: new THREE.Color(P.neuron_deep) },
    uPulse: { value: new THREE.Color(P.spark) }, uFog: { value: new THREE.Color(P.bg) }, uWarm: { value: new THREE.Color(P.tungsten) },
    uTime: { value: 0 }, uProb: { value: 0.7 }, uSpeed: { value: 6 }, uDim: { value: 1 }, uRimAmt: { value: 1.15 }, uFogD: { value: 0.07 },
    uHeroId: { value: 0 }, uHeroS: { value: -10 }, uHeroAmt: { value: 1 }, uActive: { value: 1 }, uWarmAmt: { value: 0 }, uAlpha: { value: 1 },
  };
  const mesh = new THREE.Mesh(merged, new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS }));
  mesh.frustumCulled = false;
  g.add(mesh);

  // ---------------------------------------------------------------- far field: glowing cells as soft points
  const NF = 2600, fp = new Float32Array(NF * 3), fs = new Float32Array(NF), fid = new Float32Array(NF);
  for (let i = 0; i < NF; i++) {
    const d = V(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
    const R = 9 + Math.pow(rnd(), 0.7) * 55;
    fp.set([d.x * R, d.y * R * 1.2, d.z * R - 6], i * 3);
    fs[i] = 0.5 + rnd(); fid[i] = 100 + i;
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  fg.setAttribute('aSize', new THREE.BufferAttribute(fs, 1));
  fg.setAttribute('aN', new THREE.BufferAttribute(fid, 1));
  const FU = { uTime: U.uTime, uProb: U.uProb, uAlpha: { value: 1 }, uCol: { value: new THREE.Color(P.neuron) },
    uCol2: { value: new THREE.Color(P.neuron_deep) }, uSpark: { value: new THREE.Color(P.spark) }, uScale: { value: 1 }, uActive: U.uActive };
  const far = new THREE.Points(fg, new THREE.ShaderMaterial({
    uniforms: FU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `
      attribute float aSize, aN; uniform float uTime, uProb, uScale, uActive; varying float vF, vH, vD;
      float hash(float x){ return fract(sin(x * 127.1 + 31.7) * 43758.5453); }
      void main(){
        float P = 1.4 + 1.6 * hash(aN * 3.7); float u = uTime / P + hash(aN * 7.1) * 7.;
        float k = floor(u), loc = fract(u) * P;
        vF = step(hash(k * 1.37 + aN * 13.7), uProb) * exp(-loc * 5.) * uActive;
        vH = hash(aN);
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        vD = -mv.z;
        gl_PointSize = aSize * uScale * (1. + 1.2 * vF) * 330. / max(-mv.z, 1.);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uCol, uCol2, uSpark; uniform float uAlpha; varying float vF, vH, vD;
      void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.; if (d > 1.) discard;
        float core = exp(-d * 9.), halo = (1. - d) * (1. - d);
        vec3 c = mix(uCol2, uCol, vH) * (0.12 * halo + 0.9 * core) + uSpark * vF * core * 2.5;
        gl_FragColor = vec4(c * uAlpha * exp(-vD * 0.012), 1.); }`,
  }));
  far.frustumCulled = false; far.renderOrder = 5;
  g.add(far);

  // ---------------------------------------------------------------- the hero's connections: curves out to far cells
  const NC = 900, SEG = 10;
  const cp = new Float32Array(NC * SEG * 2 * 3), cu = new Float32Array(NC * SEG * 2), cidA = new Float32Array(NC * SEG * 2);
  const a = V(), b = V(), m = V(), q0 = V(), q1 = V();
  for (let i = 0; i < NC; i++) {
    const j = Math.floor(rnd() * NF);
    b.set(fp[j * 3], fp[j * 3 + 1], fp[j * 3 + 2]);
    if (i < 40) b.copy(cells[1 + (i % (cells.length - 1))].c);
    a.set(0, 0, 0).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.3));
    m.copy(a).lerp(b, 0.5).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(a.distanceTo(b) * 0.35));
    const order = rnd();
    for (let s = 0; s < SEG; s++) {
      for (const [k, out] of [[s / SEG, q0], [(s + 1) / SEG, q1]]) {
        const u = k, iu = 1 - u;
        out.set(iu * iu * a.x + 2 * iu * u * m.x + u * u * b.x, iu * iu * a.y + 2 * iu * u * m.y + u * u * b.y, iu * iu * a.z + 2 * iu * u * m.z + u * u * b.z);
      }
      const o = (i * SEG + s) * 2;
      cp.set([q0.x, q0.y, q0.z, q1.x, q1.y, q1.z], o * 3);
      cu[o] = s / SEG; cu[o + 1] = (s + 1) / SEG; cidA[o] = cidA[o + 1] = order;
    }
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(cp, 3));
  cg.setAttribute('aU', new THREE.BufferAttribute(cu, 1));
  cg.setAttribute('aO', new THREE.BufferAttribute(cidA, 1));
  const CU = { uReveal: { value: 0 }, uAlpha: { value: 0 }, uTime: U.uTime, uCol: { value: new THREE.Color(P.neuron) }, uSpark: { value: new THREE.Color(P.spark) } };
  const conns = new THREE.LineSegments(cg, new THREE.ShaderMaterial({
    uniforms: CU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aU, aO; varying float vU, vO; varying float vD;
      void main(){ vU = aU; vO = aO; vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uReveal, uAlpha, uTime; uniform vec3 uCol, uSpark; varying float vU, vO, vD;
      float sq(float x){ return x * x; }
      void main(){
        float grow = clamp(uReveal * 1.6 - vO * 0.6, 0., 1.);
        if (vU > grow) discard;
        float tip = exp(-sq((vU - grow) / 0.05)) * step(grow, 0.999);
        float run = exp(-sq((fract(vU * 1.5 - uTime * 0.7 + vO * 5.) - 0.5) / 0.04));
        vec3 c = uCol * 0.55 + uSpark * (tip * 2.5 + run * 0.9);
        gl_FragColor = vec4(c * uAlpha * (0.4 + 0.6 * exp(-vD * 0.02)), 1.); }`,
  }));
  conns.frustumCulled = false; conns.renderOrder = 6;
  g.add(conns);

  // ---------------------------------------------------------------- the web among far cells
  const NW = 7000, wp = new Float32Array(NW * 6), wo = new Float32Array(NW * 2);
  let nw = 0;
  for (let i = 0; i < NF && nw < NW; i++) {
    for (let t = 0; t < 4 && nw < NW; t++) {
      const j = Math.floor(rnd() * NF);
      const dx = fp[i * 3] - fp[j * 3], dy = fp[i * 3 + 1] - fp[j * 3 + 1], dz = fp[i * 3 + 2] - fp[j * 3 + 2];
      if (dx * dx + dy * dy + dz * dz > 14 * 14 || i === j) continue;
      wp.set([fp[i * 3], fp[i * 3 + 1], fp[i * 3 + 2], fp[j * 3], fp[j * 3 + 1], fp[j * 3 + 2]], nw * 6);
      wo[nw * 2] = wo[nw * 2 + 1] = rnd();
      nw++;
    }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.BufferAttribute(wp.slice(0, nw * 6), 3));
  wg.setAttribute('aO', new THREE.BufferAttribute(wo.slice(0, nw * 2), 1));
  const WU = { uAlpha: { value: 0 }, uReveal: { value: 0 }, uCol: { value: new THREE.Color(P.neuron_deep) } };
  const web = new THREE.LineSegments(wg, new THREE.ShaderMaterial({
    uniforms: WU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aO; varying float vO, vD; void main(){ vO = aO; vec4 mv = modelViewMatrix * vec4(position, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uAlpha, uReveal; uniform vec3 uCol; varying float vO, vD;
      void main(){ if (vO > uReveal) discard; gl_FragColor = vec4(uCol * 0.5 * uAlpha * exp(-vD * 0.015), 1.); }`,
  }));
  web.frustumCulled = false; web.renderOrder = 4;
  g.add(web);

  return { group: g, U, FU, CU, WU, mesh, far, conns, web, cells, axons, hero: axons[0] };
}

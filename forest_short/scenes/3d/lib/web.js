// scenes/3d/lib/web.js -- the fungal network ("the internet"): cords of hyphae between the root tips of many trees,
// fine fuzz of exploring hyphae, and mantles round the root tips. Drawn as glowing camera-facing ribbons (additive),
// seen through the soil medium. Every vertex knows its distance through the network from four sources (the boot's
// footprint, a "food" tree, a "warning" tree, a colony seed), so a pulse can run outward from any of them exactly as
// fast as the story needs; packets of "traffic" run along every cord all the time.
import * as THREE from 'three';
import { mulberry, vnoise as jvn } from './common.js';
import { SOILU } from './soil.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

// ---------------------------------------------------------------- graph -> cords
/**
 * nodes: [{p: Vector3, tip: bool}], colonies: [{c: Vector3, r, col: Color}], sources: [Vector3 x4]
 * returns { cords, nodes, edges, dist } where cords are polylines with per-point attributes.
 */
export function growNetwork({ tips, colonies, sources, seed = 3, bounds = { y: [-2.4, -0.03], zMax: -0.04 }, junctions = 1.0,
  fuzzPerM = 14, mantle = 14, extraEdge = 0.35 }) {
  const R = mulberry(seed);
  const nodes = tips.map((t) => ({ p: t.p.clone(), tip: true, ord: t.ord ?? 3 }));
  const clampP = (p) => { p.y = Math.min(bounds.y[1], Math.max(bounds.y[0], p.y)); if (p.z > bounds.zMax) p.z = bounds.zMax - (p.z - bounds.zMax) * 0.5; return p; };
  // junction nodes: where cords meet in open soil (makes it a web, not a set of straight links)
  for (const col of colonies) {
    const nj = Math.round(col.r * col.r * 0.9 * junctions);
    for (let i = 0; i < nj; i++) {
      const a = R() * Math.PI * 2, rr = col.r * Math.sqrt(R());
      nodes.push({ p: clampP(V3(col.c.x + Math.cos(a) * rr, -0.08 - 0.7 * Math.pow(R(), 1.5), col.c.z + Math.sin(a) * rr)), tip: false });
    }
  }
  const edges = [];
  const key = new Set();
  const addEdge = (i, j, ci) => { const k = i < j ? i + ',' + j : j + ',' + i; if (i === j || key.has(k)) return; key.add(k); edges.push({ a: i, b: j, ci }); };
  colonies.forEach((col, ci) => {
    const mem = [];
    nodes.forEach((n, i) => { const dx = n.p.x - col.c.x, dz = n.p.z - col.c.z; if (dx * dx + dz * dz < col.r * col.r) mem.push(i); });
    if (mem.length < 2) return;
    // Prim's MST over the members (3D distance), then extra short edges for loops
    const inT = new Set([mem[0]]), best = new Map();
    for (const i of mem) best.set(i, [Infinity, -1]);
    const upd = (j) => { for (const i of mem) if (!inT.has(i)) { const d = nodes[i].p.distanceTo(nodes[j].p); if (d < best.get(i)[0]) best.set(i, [d, j]); } };
    upd(mem[0]);
    while (inT.size < mem.length) {
      let bi = -1, bd = Infinity; for (const i of mem) if (!inT.has(i) && best.get(i)[0] < bd) { bd = best.get(i)[0]; bi = i; }
      if (bi < 0) break; inT.add(bi); addEdge(bi, best.get(bi)[1], ci); upd(bi);
    }
    for (const i of mem) {
      if (R() > extraEdge) continue;
      let bj = -1, bd = Infinity;
      for (const j of mem) { if (j === i) continue; const d = nodes[i].p.distanceTo(nodes[j].p); if (d < bd && d > 0.25 && R() < 0.7) { bd = d; bj = j; } }
      if (bj >= 0 && bd < col.r * 0.8) addEdge(i, bj, ci);
    }
  });
  // adjacency and Dijkstra from each source (nearest node to each source point)
  const adj = nodes.map(() => []);
  for (const e of edges) { e.len = nodes[e.a].p.distanceTo(nodes[e.b].p) * 1.18; adj[e.a].push([e.b, e.len]); adj[e.b].push([e.a, e.len]); }
  const dijkstra = (src) => {
    const d = new Float64Array(nodes.length).fill(Infinity);
    if (src < 0) return d;
    d[src] = 0; const done = new Uint8Array(nodes.length);
    for (;;) {
      let u = -1, bu = Infinity; for (let i = 0; i < nodes.length; i++) if (!done[i] && d[i] < bu) { bu = d[i]; u = i; }
      if (u < 0) break; done[u] = 1;
      for (const [v, w] of adj[u]) if (d[u] + w < d[v]) d[v] = d[u] + w;
    }
    return d;
  };
  const nearest = (p) => { let bi = -1, bd = Infinity; nodes.forEach((n, i) => { if (!adj[i].length) return; const d = n.p.distanceTo(p); if (d < bd) { bd = d; bi = i; } }); return [bi, bd]; };
  const srcs = sources.map((s) => (s ? nearest(s) : [-1, 0]));
  const dist = srcs.map(([i, off]) => { const d = dijkstra(i); return d.map((x) => x + off); });
  // colony-seed growth distance: from the node nearest each colony's centre, within that colony's edges
  const growD = colonies.map((col, ci) => {
    const inC = new Uint8Array(nodes.length); for (const e of edges) if (e.ci === ci) { inC[e.a] = 1; inC[e.b] = 1; }
    let i = -1, bd = Infinity; const sp = col.seed || col.c;
    nodes.forEach((n, k) => { if (!inC[k]) return; const dx = n.p.x - sp.x, dz = n.p.z - sp.z, d = dx * dx + dz * dz + (n.p.y + 0.3) ** 2; if (d < bd) { bd = d; i = k; } });
    const d = new Float64Array(nodes.length).fill(Infinity); if (i < 0) return d;
    d[i] = 0; const done = new Uint8Array(nodes.length);
    for (;;) {
      let u = -1, bu = Infinity; for (let k = 0; k < nodes.length; k++) if (!done[k] && d[k] < bu) { bu = d[k]; u = k; }
      if (u < 0) break; done[u] = 1;
      for (const [v, w] of adj[u]) if (d[u] + w < d[v]) d[v] = d[u] + w;     // through any cord: overlapping colonies share edges
    }
    return d;
  });

  // cords: routed, wiggly polylines
  const cords = [];
  for (const e of edges) {
    const A = nodes[e.a].p, B = nodes[e.b].p, L = A.distanceTo(B);
    const n = Math.max(6, Math.round(L / 0.045));
    const side = V3(-(B.z - A.z), 0, B.x - A.x).normalize();
    const s1 = R() * 100, s2 = R() * 100, amp = 0.05 + 0.1 * Math.sqrt(L), sag = -0.06 * L * R();
    const pts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, env = Math.sin(Math.PI * u);
      const p = A.clone().lerp(B, u);
      p.addScaledVector(side, env * amp * (jvn(u * L * 1.3 + s1, 0.5) - 0.5) * 2);
      p.y += env * (sag + 0.06 * (jvn(u * L * 1.7 + s2, 2.5) - 0.5));
      p.addScaledVector(V3(jvn(u * L * 6 + s1, 9) - 0.5, jvn(u * L * 6 + s2, 4) - 0.5, jvn(u * L * 6 + s1, 1) - 0.5), 0.025 * env);
      pts.push(clampP(p));
    }
    const ci = e.ci, col = colonies[ci].col;
    const Lr = pts.reduce((a, p, i) => a + (i ? p.distanceTo(pts[i - 1]) : 0), 0);
    let acc = 0;
    const pd = pts.map((p, i) => {
      if (i) acc += p.distanceTo(pts[i - 1]);
      const s = acc / Lr * e.len;
      return {
        d: dist.map((dd) => Math.min(dd[e.a] + s, dd[e.b] + (e.len - s))),
        g: Math.min(growD[ci][e.a] + s, growD[ci][e.b] + (e.len - s)),
      };
    });
    cords.push({ pts, w: 0.0045 + 0.004 * R() + (L > 2 ? 0.003 : 0), kind: 0, ci, col, ph: R(), pd });
  }
  // fuzz: short exploring hyphae branching off the cords
  const fuzzOf = (pts, pd, count, ci, col, lenMax, kind, w) => {
    for (let k = 0; k < count; k++) {
      const i = Math.floor(R() * pts.length), p0 = pts[i];
      const len = 0.02 + lenMax * Math.pow(R(), 1.7);
      const dir = V3(R() - 0.5, (R() - 0.5) * 0.8, R() - 0.5).normalize();
      const n = 5, pts2 = [p0.clone()], pd2 = [pd[i]];
      const q = p0.clone();
      for (let j = 1; j <= n; j++) {
        dir.add(V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.6)).normalize();
        q.addScaledVector(dir, len / n); clampP(q);
        pts2.push(q.clone());
        const s = len * j / n;
        pd2.push({ d: pd[i].d.map((x) => x + s), g: pd[i].g + s });
      }
      cords.push({ pts: pts2, w, kind, ci, col, ph: R(), pd: pd2 });
    }
  };
  const nCords = cords.length;
  for (let c = 0; c < nCords; c++) {
    const cd = cords[c]; const L = cd.pts.length * 0.045;
    fuzzOf(cd.pts, cd.pd, Math.round(L * fuzzPerM), cd.ci, cd.col, 0.16, 1, 0.0022);
  }
  // mantles: a burst of hyphae round every connected root tip
  nodes.forEach((n, i) => {
    if (!n.tip || !adj[i].length) return;
    const e = edges.find((ed) => ed.a === i || ed.b === i);
    const pd = [{ d: dist.map((dd) => dd[i]), g: growD[e.ci][i] }];
    fuzzOf([n.p], pd, mantle, e.ci, colonies[e.ci].col, 0.07, 2, 0.003);
  });
  return { cords, nodes, edges, dist, srcs };
}

// ---------------------------------------------------------------- cords -> one ribbon geometry
export function ribbonGeometry(cords) {
  let nv = 0, ni = 0;
  for (const c of cords) { nv += c.pts.length * 2; ni += (c.pts.length - 1) * 6; }
  const pos = new Float32Array(nv * 3), dir = new Float32Array(nv * 3), side = new Float32Array(nv), info = new Float32Array(nv * 4);
  const dd = new Float32Array(nv * 4), col = new Float32Array(nv * 3), gc = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let v = 0, k = 0;
  for (const c of cords) {
    const n = c.pts.length; let s = 0;
    for (let i = 0; i < n; i++) {
      const p = c.pts[i], a = c.pts[Math.max(0, i - 1)], b = c.pts[Math.min(n - 1, i + 1)];
      if (i) s += p.distanceTo(c.pts[i - 1]);
      const t = V3(b.x - a.x, b.y - a.y, b.z - a.z).normalize();
      const taper = c.kind ? 1 - 0.75 * (i / (n - 1)) : 1;
      for (const sd of [-1, 1]) {
        pos.set([p.x, p.y, p.z], v * 3); dir.set([t.x, t.y, t.z], v * 3); side[v] = sd;
        info.set([s, c.w * taper, c.ph, c.kind], v * 4);
        const d = c.pd[i].d; dd.set([Math.min(d[0], 999), Math.min(d[1], 999), Math.min(d[2], 999), Math.min(d[3] ?? 999, 999)], v * 4);
        col.set([c.col.r, c.col.g, c.col.b], v * 3); gc.set([Math.min(c.pd[i].g, 999), c.ci], v * 2);
        v++;
      }
      if (i < n - 1) { const a0 = v - 2; idx.set([a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2], k); k += 6; }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
  g.setAttribute('aSide', new THREE.BufferAttribute(side, 1));
  g.setAttribute('aInfo', new THREE.BufferAttribute(info, 4));
  g.setAttribute('aD', new THREE.BufferAttribute(dd, 4));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aGC', new THREE.BufferAttribute(gc, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4);
  return g;
}

export const SOIL_TRANS_GLSL = `
  float soilTrans(vec3 Pw){
    vec3 P = Pw - uOrigin;
    if (uSoilOn < 0.5 || P.y > 0.004 || P.z > 0.004) return 1.;
    vec3 C = cameraPosition - uOrigin, d = P - C;
    vec3 sd = vec3(d.x >= 0. ? 1. : -1., d.y >= 0. ? 1. : -1., d.z >= 0. ? 1. : -1.);
    vec3 inv = 1.0 / (d + sd * 1e-5);
    vec3 t0 = (uSoilMin - C) * inv, t1 = (uSoilMax - C) * inv;
    vec3 tn = min(t0, t1);
    float te = clamp(max(max(tn.x, tn.y), tn.z), 0., 1.);
    return exp(-uSoilK * 0.7 * length(P - (C + d * te)));     // light from the glowing threads carries a little further
  }`;

/** The glowing ribbon material. U holds every knob the story turns. */
export function webMaterial({ pixFactor }) {
  const U = {
    uTime: { value: 0 }, uPix: { value: pixFactor },
    uBase: { value: 1 }, uFuzz: { value: 1 }, uMantle: { value: 1 }, uTraffic: { value: 1 }, uTrafficCol: { value: new THREE.Color('#BFF8FF') },
    uWaveR: { value: [0, 0, 0, 0] }, uWaveW: { value: [0.3, 0.3, 0.3, 0.3] }, uWaveAmp: { value: [0, 0, 0, 0] },
    uWaveTrail: { value: [0, 0, 0, 0] }, uWaveCol: { value: [new THREE.Color(), new THREE.Color(), new THREE.Color(), new THREE.Color()] },
    uGrow: { value: [999, 999, 999, 999, 999, 999, 999, 999] }, uGrowGlow: { value: 1 },
    uRevealR: { value: 999 }, uOpacity: { value: 1 }, uWidth: { value: 1 }, uWhite: { value: 0 }, uDoubt: { value: 0 },
    uSoilMin: SOILU.uSoilMin, uSoilMax: SOILU.uSoilMax, uSoilK: SOILU.uSoilK, uSoilOn: SOILU.uSoilOn, uOrigin: SOILU.uOrigin,
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `
      attribute vec3 aDir; attribute float aSide; attribute vec4 aInfo; attribute vec4 aD; attribute vec3 aCol; attribute vec2 aGC;
      uniform float uTime, uPix, uBase, uFuzz, uMantle, uTraffic, uRevealR, uOpacity, uWidth, uWhite, uGrowGlow, uDoubt;
      uniform vec3 uTrafficCol;
      uniform float uWaveR[4], uWaveW[4], uWaveAmp[4], uWaveTrail[4];
      uniform vec3 uWaveCol[4];
      uniform float uGrow[8];
      uniform vec3 uSoilMin, uSoilMax, uOrigin; uniform float uSoilK, uSoilOn;
      varying vec3 vC; varying float vSide;
      ${SOIL_TRANS_GLSL}
      float hsh(float x){ return fract(sin(x * 91.7) * 43758.5); }
      void main(){
        vec3 P = (modelMatrix * vec4(position, 1.)).xyz;
        vec3 T = normalize(mat3(modelMatrix) * aDir);
        vec3 V = cameraPosition - P; float dist = length(V); V /= dist;
        vec3 S = cross(T, V); float sl = length(S); S = sl > 1e-4 ? S / sl : vec3(0., 1., 0.);
        float w = aInfo.y * uWidth, wmin = uPix * dist * 1.2;
        float Wd = max(w, wmin);
        P += S * aSide * Wd * 1.6;
        vSide = aSide;
        float energy = w / Wd;
        int ci = int(aGC.y + 0.5);
        float g = uGrow[ci];
        float vis = smoothstep(g + 0.02, g - 0.18, aGC.x) * smoothstep(uRevealR + 0.05, uRevealR - 0.7, aD.x);
        float front = uGrowGlow * exp(-pow((aGC.x - g) / 0.22, 2.)) * step(aGC.x, g + 0.1);
        float kind = aInfo.w;
        float base = uBase * (kind < 0.5 ? 1.0 : kind < 1.5 ? 0.55 * uFuzz : 1.35 * uMantle);
        // traffic: little packets of light running along every cord, both ways
        float dirS = aInfo.z > 0.5 ? 1. : -1.;
        float f = fract((aInfo.x * dirS - uTime * 0.55) / 0.75 + aInfo.z * 7.13);
        float pk = exp(-pow((f - 0.5) * 0.75 / 0.03, 2.)) * (kind < 0.5 ? 1. : 0.35);
        vec3 c = aCol * base * (0.75 + 0.25 * hsh(aInfo.z * 13.)) + uTrafficCol * pk * uTraffic * 2.2;
        for (int k = 0; k < 4; k++) {
          float dd = aD[k] - uWaveR[k];
          float I = uWaveAmp[k] * (exp(-dd * dd / (uWaveW[k] * uWaveW[k])) * 2.4 + uWaveTrail[k] * smoothstep(0.4, -0.4, dd));
          c += uWaveCol[k] * I;
        }
        c += vec3(0.9, 1.0, 1.0) * front * 3.0;
        // doubt: the links flicker and break into dashes
        if (uDoubt > 0.) { float dsh = step(0.45, fract(aInfo.x * 3.0 + aInfo.z * 5.)); float fl = 0.55 + 0.45 * sin(uTime * (3. + 5. * aInfo.z) + aInfo.z * 40.);
          c *= mix(1., dsh * fl, uDoubt); }
        c = mix(c, vec3(dot(c, vec3(0.33))) * vec3(1.0, 0.98, 0.94), uWhite);
        vC = c * vis * energy * uOpacity * soilTrans(P);
        gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.);
      }`,
    fragmentShader: `
      varying vec3 vC; varying float vSide;
      void main(){
        float x = vSide * 1.6;
        float prof = exp(-x * x * 3.2) + 0.18 * exp(-x * x * 0.7);
        gl_FragColor = vec4(vC * prof, 1.);
      }`,
    transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending,
  });
  return { mat, U };
}

/** Wave helper: a pulse front leaving source k at t0 with speed v (m/s), amplitude a, width w, trail (0..1). */
export function setWave(U, k, t, t0, { v = 3, a = 1, w = 0.35, trail = 0, col = '#ffffff', life = 99, fadeIn = 0.15 } = {}) {
  const age = t - t0;
  if (age < 0 || age > life) { U.uWaveAmp.value[k] = 0; return; }
  U.uWaveR.value[k] = age * v; U.uWaveW.value[k] = w;
  U.uWaveAmp.value[k] = a * Math.min(1, age / fadeIn) * Math.min(1, (life - age) / 0.6);
  U.uWaveTrail.value[k] = trail; U.uWaveCol.value[k].set(col);
}

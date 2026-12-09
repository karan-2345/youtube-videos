// scenes/3d/lib/site.js -- the building site at termite scale (a few centimetres of ground at the foot of the mound).
//
//   buildSite(P)  { group, ground, arches, balls, crowd, set(g, opts) }
//     ground   crumbly laterite soil with loose grains, giant blurred grass stalks behind.
//     arches   six arches of mud pellets; each grows from its two bases: a pile (s < 0.08), a pillar (s < 0.34),
//              then the two pillars lean in and meet (s = 0.5). Pellets are wet (dark, shining) when just laid.
//     crowd    workers walking loops through the site, each with a pellet in its mandibles.
// Units are metres; termites are 5.6 mm long. Positions are local to the group.
import * as THREE from 'three';
import { NOISE, BUMP, mulberry, fbm, smooth } from './common.js';
import { Termites, MudBalls, JAW } from './termite.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (h) => new THREE.Color(h);

export function siteHeight(x, z) {
  return 0.0012 * (fbm(x * 90 + 3, z * 90 - 1, 3) - 0.5) + 0.004 * (fbm(x * 12, z * 12, 2) - 0.5);
}

export function buildSite(P) {
  const group = new THREE.Group();
  // ---- ground: 0.5 m square, dense in the middle
  const SEG = 300, R = 1.2;
  const g = new THREE.PlaneGeometry(2, 2, SEG, SEG); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getZ(i);
    const x = Math.sign(u) * Math.abs(u) ** 2.2 * R, z = Math.sign(v) * Math.abs(v) ** 2.2 * R;
    p.setXYZ(i, x, siteHeight(x, z), z);
  }
  g.computeVertexNormals();
  const gm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 });
  gm.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n varying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vO = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n ${NOISE}\n ${BUMP}\n varying vec3 vO; float gh;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 q = vO.xz * 1000.;                       // millimetres
        float fw = length(fwidth(vO)) * 1000.;
        vec2 c1 = cell2(q * 0.9);                      // grains about a millimetre
        vec2 c2 = cell2(q * 2.7 + 3.1);
        float gr = (1. - smoothstep(0.1, 0.7, c1.x)) * smoothstep(3., 0.8, fw);
        float fine = (1. - smoothstep(0.1, 0.6, c2.x)) * smoothstep(1.2, 0.3, fw);
        float n = vnoise(q * 0.05), n2 = vnoise(q * 0.012);
        vec3 col = mix(vec3(0.56, 0.29, 0.15), vec3(0.72, 0.45, 0.26), n);
        col = mix(col, vec3(0.42, 0.22, 0.12), smoothstep(0.5, 0.9, n2) * 0.5);
        col *= 0.8 + 0.35 * c1.y * gr + 0.15 * fine;
        col *= 1. - 0.35 * smoothstep(0.55, 0.9, c1.x) * gr;
        gh = 0.00025 * gr + 0.00008 * fine + 0.0004 * n;
        diffuseColor.rgb = col;`)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = bumpN(-vViewPosition, normal, gh, 1.0);');
  };
  gm.customProgramCacheKey = () => 'site-ground';
  const ground = new THREE.Mesh(g, gm); ground.receiveShadow = true; group.add(ground);

  // ---- giant grass stalks behind (they are ordinary grass; we are 5 mm tall)
  const stalkM = new THREE.MeshStandardMaterial({ color: C('#D3AE68'), roughness: 0.6 });
  const rs = mulberry(8);
  for (let i = 0; i < 26; i++) {
    const a = -2.6 + rs() * 2.4, r = 0.16 + rs() * 0.5;
    const h = 0.25 + rs() * 0.5;
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0025, h, 6), stalkM);
    st.position.set(Math.cos(a) * r, h / 2, Math.sin(a) * r); st.rotation.set((rs() - 0.5) * 0.4, 0, (rs() - 0.5) * 0.4);
    st.castShadow = true; group.add(st);
  }

  // ---- arches: two bases each, pellets laid along the arc
  const ra = mulberry(19);
  const ARCH = [];
  const BALL = 0.00055;
  const place = [[0.0, 0.0, 0.0], [0.034, 0.012, 1.1], [-0.03, 0.02, -0.6], [0.012, -0.034, 0.4], [-0.022, -0.03, 2.2], [0.044, -0.02, -1.3]];
  for (const [cx, cz, rot] of place) {
    const span = 0.017 + ra() * 0.006, h = 0.02 + ra() * 0.006;
    const dx = Math.cos(rot) * span / 2, dz = Math.sin(rot) * span / 2;
    const a = V(cx - dx, 0, cz - dz), b = V(cx + dx, 0, cz + dz);
    const pts = [];
    const L = Math.PI * 0.5 * (h + span / 2);
    const layers = Math.round(L / (BALL * 1.35)) * 2;
    for (let k = 0; k <= layers; k++) {
      const s = k / layers;
      const along = (1 - Math.cos(Math.PI * s)) / 2;
      const y = h * Math.pow(Math.sin(Math.PI * s), 0.62);
      const c = a.clone().lerp(b, along); c.y = y + siteHeight(c.x, c.z) - 0.0002;
      const per = 4 + (ra() < 0.5 ? 1 : 0);
      for (let j = 0; j < per; j++) {
        const ang = j / per * Math.PI * 2 + k * 0.9 + ra();
        const off = V(Math.cos(ang) * BALL * 1.45, Math.sin(ang) * BALL * 0.9, Math.sin(ang) * BALL * 1.45);
        // a thicker foot
        const foot = 1 + 0.9 * Math.max(0, 0.12 - Math.min(s, 1 - s)) / 0.12;
        pts.push({ p: c.clone().add(off.multiplyScalar(foot)), s: Math.min(s, 1 - s), r: BALL * (0.8 + 0.4 * ra()), k: ra() });
      }
    }
    // a heap of pellets at each foot: the piles come first, and stay as the pillars' footing
    for (const base of [a, b]) for (let k = 0; k < 44; k++) {
      const u = ra(), rr = Math.sqrt(ra()) * 0.0036 * (1 - 0.6 * u), ang = ra() * 6.283;
      const x = base.x + Math.cos(ang) * rr, z = base.z + Math.sin(ang) * rr;
      const y = siteHeight(x, z) + u * 0.0026 * (1 - rr / 0.0038) + BALL * 0.4;
      pts.push({ p: V(x, y, z), s: 0.003 + 0.05 * u + 0.01 * rr / 0.0036, r: BALL * (0.8 + 0.45 * ra()), k: ra() });
    }
    ARCH.push({ a, b, h, pts, span });
  }
  const nBalls = ARCH.reduce((n, A) => n + A.pts.length, 0) + 400;
  const balls = new MudBalls(nBalls + 64);
  group.add(balls.mesh);
  // loose pellets about the site
  const loose = Array.from({ length: 220 }, () => { const r = 0.012 + Math.sqrt(ra()) * 0.1, a = ra() * 6.28; return { x: Math.cos(a) * r, z: Math.sin(a) * r, r: BALL * (0.6 + 0.5 * ra()), k: ra() }; });

  // ---- the crowd: each worker loops in to an arch foot (carrying a pellet) and out again (empty-jawed)
  const crowdHi = new Termites(12, { hi: true }), crowdLo = new Termites(44, { hi: false });
  group.add(crowdHi.mesh, crowdLo.mesh);
  const rc = mulberry(23);
  const walkers = [];
  ARCH.forEach((A, ai) => {
    for (const base of [A.a, A.b]) {
      const nw = ai === 0 ? 4 : 3;
      for (let k = 0; k < nw; k++) {
        const out = (A === ARCH[0] ? 0.9 : 0) + rc() * 6.28;
        walkers.push({ base, ai, dir: V(Math.cos(out), 0, Math.sin(out)), r1: 0.012 + rc() * 0.03, r2: 0.0025 + rc() * 0.002,
          ph: rc(), sp: 0.75 + rc() * 0.5, seed: rc(), s: 0.92 + rc() * 0.16, hi: ai === 0 });
      }
    }
  });
  /** g: build progress per arch (0 = bare ground, 0.08 piles, 0.34 pillars, 0.5 closed); wetAge: how much of the
   *  last growth is still wet; walk: distance walked (m, for the crowd); hero: {p, yaw, phase, carry} or null. */
  function set({ g = 0, wetSpan = 0.06, walk = 0, hero = null, tm = 0, W = 1, sunV = null }) {
    balls.begin(); crowdHi.begin(); crowdLo.begin();
    ARCH.forEach((A, ai) => {
      const ga = Math.max(0, Math.min(0.5, g * (0.9 + 0.2 * ((ai * 0.37) % 1)) - (ai === 0 ? 0 : 0.004)));
      for (const b of A.pts) {
        if (b.s > ga) continue;
        const wet = smooth(ga - wetSpan, ga, b.s);
        const pop = Math.min(1, (ga - b.s) / 0.004 + 0.35);
        balls.add(b.p, b.r * pop, wet, b.k);
      }
    });
    for (const l of loose) balls.add(V(l.x, siteHeight(l.x, l.z) + l.r * 0.5, l.z), l.r, 0.1, l.k);
    const ob = new THREE.Object3D();
    for (let i = 0; i < walkers.length; i++) {
      const w = walkers[i];
      const per = Math.PI * (w.r1 + w.r2) * 1.1;
      const th = (w.ph + walk * w.sp / per) * Math.PI * 2;
      // ellipse whose near end (th = pi) touches the arch foot
      const perp = V(-w.dir.z, 0, w.dir.x);
      const c = w.base.clone().addScaledVector(w.dir, w.r1 + 0.0028);
      const x = c.x + Math.cos(th) * w.r1 * w.dir.x + Math.sin(th) * w.r2 * perp.x;
      const z = c.z + Math.cos(th) * w.r1 * w.dir.z + Math.sin(th) * w.r2 * perp.z;
      const tx = -Math.sin(th) * w.r1 * w.dir.x + Math.cos(th) * w.r2 * perp.x, tz = -Math.sin(th) * w.r1 * w.dir.z + Math.cos(th) * w.r2 * perp.z;
      const yaw = Math.atan2(-tz, tx);
      const pos = V(x, siteHeight(x, z), z);
      const carry = Math.sin(th) > -0.15;          // inbound half
      const cr = w.hi ? crowdHi : crowdLo;
      cr.add({ p: pos, yaw, s: w.s, phase: walk * w.sp / 0.0016, walk: 1, seed: w.seed, jaw: 0.4 });
      if (carry) { ob.position.copy(pos); ob.rotation.set(0, yaw, 0); ob.scale.setScalar(w.s); ob.updateMatrixWorld(true); balls.add(ob.localToWorld(JAW.clone()), BALL * 0.75, 0.95, i * 0.13); }
    }
    if (hero) {
      crowdHi.add({ p: hero.p, yaw: hero.yaw, q: hero.q || null, s: 1.05, phase: hero.phase, walk: hero.walk ?? 1, seed: 0.5, jaw: 0.8 });
      if (hero.ball) balls.add(hero.ball, BALL * 0.9, 1, 0.77);
    }
    balls.commit(); crowdHi.commit(tm, W, sunV); crowdLo.commit(tm, W, sunV);
  }
  return { group, ground, ARCH, balls, crowdHi, crowdLo, set, BALL, stalkM, groundMat: gm };
}

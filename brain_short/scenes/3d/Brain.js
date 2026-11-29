// scenes/3d/Brain.js -- "Your brain runs on lightbulb power": one continuous film in seven shots.
//
//   bulbA   an old bulb swings in the dark; its filament is a glowing brain (20 W); a supercomputer hall glimmers
//           far behind it ("millions of watts"); the camera dives into the brain
//   forest1 inside: a forest of neurons (86 billion), the hero cell's thousands of links, the web (100 trillion);
//           a fly-in and a chase along the hero's axon with its pulse (400 km/h); then into the axon's skin
//   mem     the membrane: pumps carry sodium (salt) out, three at a time, each stroke a flash of energy
//   body    a glass figure with the brain glowing in its head: 2% of the weight, 20% of the energy, even asleep
//   hall    down the aisle of a supercomputer hall (20 million watts)
//   field   one bulb, then a million (a million times more; a rough estimate)
//   forest2 the forest again, almost dark: only a few cells fire at once
//   bulbB   back out of the brain to the swinging bulb, which is the first frame again (the loop)
//
// Everything is a pure function of t; every periodic motion has a whole number of cycles over the film.
import * as THREE from 'three';
import { ease, ramp, track, rng, clamp01, lerp, toScreen } from '/scenes/web/runtime.js';
import { buildStudio } from './lib/studio.js';
import { buildBody, pose } from './lib/body.js';
import { buildAnatomy } from './lib/anatomy.js';
import { buildBrain } from './lib/brain.js';
import { buildBulb } from './lib/bulb.js';
import { buildNeurons } from './lib/neurons.js';
import { buildMembrane, PUMPS } from './lib/membrane.js';
import { buildHall, buildField } from './lib/hall.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

export async function setup({ renderer, data, overlay: ov, W, H: HH }) {
  const A = data.anchors, P = data.palette, D = data.duration;
  const Q = new URLSearchParams(location.search);
  const SS = Number(Q.get('ss') || 1.5);
  const rnd = rng(20261129);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / HH, 0.02, 400);
  scene.add(camera);

  // ================================================================== shots
  const CUTS = [
    ['bulbA', -1],
    ['forest1', A.head - 0.38],
    ['mem', A.because2 - 0.25],
    ['body', A.hungry - 0.15],
    ['hall', A.meanwhile - 0.12],
    ['field', A.million - 0.16],
    ['forest2', A.secret - 0.16],
    ['bulbB', A.end - 0.16],
  ];
  const shotAt = (t) => { let s = CUTS[0]; for (const c of CUTS) if (t >= c[1]) s = c; return s; };
  const startOf = (n) => CUTS.find((c) => c[0] === n)[1];
  const endOf = (n) => { const i = CUTS.findIndex((c) => c[0] === n); return i + 1 < CUTS.length ? CUTS[i + 1][1] : D + 1; };

  // ================================================================== shared pieces
  const studio = buildStudio({ ...P, fat_deep: P.tungsten }, renderer, rnd);
  scene.add(studio.group);
  const env = studio.env;
  const key = new THREE.DirectionalLight('#DCE8FF', 1.2);
  key.position.set(-3, 5, 4);
  scene.add(key, key.target);
  const hemi = new THREE.HemisphereLight('#8FB4E0', '#140E0A', 0.25);
  scene.add(hemi);

  const brainKit = buildBrain(P);
  const SETS = { bulb: new THREE.Group(), forest: new THREE.Group(), mem: new THREE.Group(), body: new THREE.Group(),
    hall: new THREE.Group(), field: new THREE.Group() };
  for (const g of Object.values(SETS)) scene.add(g);

  // ---------------------------------------------------------------- bulb set: the swinging bulb, the hall far behind
  const PIVOT_Y = 8.5;
  const pivot = new THREE.Group(); pivot.position.set(0, PIVOT_Y, 0);
  SETS.bulb.add(pivot);
  const bulb = buildBulb(P, env, { cord: PIVOT_Y - 3 + 0.5 });
  bulb.group.position.set(0, -PIVOT_Y, 0);
  pivot.add(bulb.group);
  const brainA = brainKit.make();
  brainA.mesh.scale.setScalar(0.74);
  brainA.mesh.position.set(0, -0.08, 0);
  bulb.group.add(brainA.mesh);
  const farHall = buildHall(P, env, rng(7), { rows: 8, perRow: 30, alphaMode: true });
  farHall.group.position.set(0, -5.2, -26);
  SETS.bulb.add(farHall.group);
  for (const s of farHall.strips) s.visible = false;

  // ---------------------------------------------------------------- forest
  const NR = buildNeurons(P, rng(86), { count: 34, spread: [5.5, 6.5, 7] });
  SETS.forest.add(NR.group);
  const hero = NR.hero;

  // ---------------------------------------------------------------- membrane
  const MEM_T0 = startOf('mem') - 2.2;
  const mem = buildMembrane(P, env, rng(11), { t0: MEM_T0, t1: endOf('mem') + 0.5 });
  SETS.mem.add(mem.group);

  // ---------------------------------------------------------------- body
  const B = buildBody({ ...P, lung: '#FF7B6E', fat: P.tungsten }, rng(3), { h: 0.0046 });
  B.lungs.visible = false; B.airMesh.visible = false;
  SETS.body.add(B.root);
  B.mats.u.uDetail.value = 1; B.mats.u.uSpec.value = 0.55;
  const anat = buildAnatomy(P, B, rng(17));
  const brainB = brainKit.make();
  brainB.mesh.scale.setScalar(0.122);
  brainB.mesh.position.set(0, 1.664 - 1.56, -0.016);
  B.bones.head.add(brainB.mesh);
  if (Q.has('faceonly')) { for (const m of [...anat.bones, ...anat.nerves, brainB.mesh]) m.visible = false; }
  // energy: specks that rise from the whole body into the head
  const NS = 520, sp = new Float32Array(NS * 3), sseed = new Float32Array(NS);
  {
    const r2 = rng(5);
    for (let i = 0; i < NS; i++) {
      const y = 0.15 + r2() * 1.3, s = r2() < 0.5 ? 1 : -1;
      const limb = y < 0.9 ? 0.1 * s : (r2() < 0.35 ? (0.2 + 0.06 * r2()) * s : (r2() - 0.5) * 0.2);
      sp.set([limb + (r2() - 0.5) * 0.06, y, (r2() - 0.5) * 0.1], i * 3);
      sseed[i] = r2();
    }
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('aSeed', new THREE.BufferAttribute(sseed, 1));
  const SU = { uTime: { value: 0 }, uAmt: { value: 0 }, uHead: { value: V3(0, 1.64, 0) }, uCol: { value: new THREE.Color(P.tungsten) } };
  const specks = new THREE.Points(sg, new THREE.ShaderMaterial({
    uniforms: SU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float aSeed; uniform float uTime; uniform vec3 uHead; varying float vA;
      void main(){ float u = fract(uTime * 0.42 + aSeed);
        vec3 p = mix(position, uHead, u * u);
        p.x += sin(u * 6.28 + aSeed * 30.) * 0.02 * (1. - u);
        vA = sin(3.14159 * u);
        vec4 mv = modelViewMatrix * vec4(p, 1.); gl_PointSize = (3. + 5. * aSeed) * 3. / max(-mv.z, .3) * ${(SS).toFixed(2)};
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAmt; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; float d = dot(q, q) * 4.;
      if (d > 1.) discard; gl_FragColor = vec4(uCol * (1. - d) * (1. - d) * vA * uAmt * 2.2, 1.); }`,
  }));
  specks.frustumCulled = false; specks.renderOrder = 25;
  SETS.body.add(specks);

  // ---------------------------------------------------------------- hall
  const hall = buildHall(P, env, rng(42), { rows: 8, perRow: 36 });
  SETS.hall.add(hall.group);
  const aisleX = (hall.rowX[3].cx + hall.rowX[4].cx) / 2;

  // ---------------------------------------------------------------- field: one bulb with a brain, then a million
  const field = buildField(P, { n: 1000, cell: 3, near: 12 });
  SETS.field.add(field.group);
  const bulbF = buildBulb(P, env, { cord: 6 });
  bulbF.group.scale.setScalar(0.5);
  bulbF.light.intensity = 3;
  SETS.field.add(bulbF.group);
  const brainF = brainKit.make();
  brainF.mesh.scale.setScalar(0.5); brainF.mesh.position.set(0, -0.06, 0);
  bulbF.group.add(brainF.mesh);

  // ================================================================== overlay
  const E = (html, cls, color) => { const e = ov.el(html, 't ' + cls); if (color) e.style.color = color; return e; };
  const el = {
    w20: E('20 WATTS', 'title', P.accent), w20Lab: E('YOUR BRAIN, RIGHT NOW', 'label'),
    dim: E('≈ ONE DIM LIGHTBULB', 'sub'),
    mw: E('MILLIONS OF WATTS', 'mid2', P.cool), mwLab: E('SUPERCOMPUTERS', 'label'),
    n86: E('86 BILLION', 'title', P.cool), n86Lab: E('NEURONS', 'label'),
    ten: E('≈ 10 FOR EVERY PERSON ALIVE', 'sub'),
    thou: E('THOUSANDS', 'title', P.cool), thouLab: E('OF LINKS FROM EACH ONE', 'label'),
    t100: E('100 TRILLION', 'title', P.cool), t100Lab: E('CONNECTIONS', 'label'),
    upto: E('UP TO', 'label'), k400: E('400 KM/H', 'title', P.cool), mph: E('≈ 250 MPH', 'label'),
    costs: E('EVERY PULSE<br>COSTS ENERGY', 'mid2', P.accent),
    na: E('SODIUM <span class="dim">(SALT)</span>', 'small', P.sodium), pump: E('PUMP', 'small', P.pump),
    out: E('PUMPED BACK OUT', 'mid2', P.sodium),
    bars: ov.el(`<div class="bars">
        <div class="row"><div class="lab">WEIGHT</div><div class="bar"><i class="w"></i></div><div class="num" id="bw">2%</div></div>
        <div class="row"><div class="lab">ENERGY</div><div class="bar"><i class="e"></i></div><div class="num" id="be">20%</div></div>
      </div>`, 't'),
    sleep: E('EVEN WHILE YOU SLEEP', 'sub'),
    over: E('OVER', 'label'), m20: E('20 MILLION', 'title', P.accent), m20Lab: E('WATTS', 'label'),
    x1m: E('× 1,000,000', 'title', P.accent), rough: E('ROUGH ESTIMATE', 'label'),
    one: E('ONE BRAIN · 20 W', 'small', P.cool),
    lt1: E('&lt; 1%', 'huge', P.cool), lt1Lab: E('OF NEURONS FIRE AT ONCE', 'label'), lt1Est: E('(ESTIMATE)', 'label dim'),
  };
  const barW = el.bars.querySelector('i.w'), barE = el.bars.querySelector('i.e');
  const rowW = el.bars.querySelectorAll('.row')[0], rowE = el.bars.querySelectorAll('.row')[1];
  const css = document.createElement('style');
  css.textContent = `
    .bars { width: 860px; font-family: Inter, sans-serif; }
    .bars .row { display: flex; align-items: center; gap: 26px; margin: 22px 0; }
    .bars .lab { width: 230px; text-align: right; font-size: 44px; letter-spacing: 0.04em; color: var(--ink-dim); font-weight: 800; }
    .bars .bar { flex: 1; height: 46px; border-radius: 23px; background: rgba(255,255,255,0.08); position: relative; overflow: hidden;
      box-shadow: inset 0 0 0 2px rgba(255,255,255,0.12); }
    .bars i { position: absolute; left: 0; top: 0; bottom: 0; border-radius: 23px; width: 0; }
    .bars i.w { background: linear-gradient(90deg, #8FA6BF, #DCE6F2); }
    .bars i.e { background: linear-gradient(90deg, #FF8A2A, #FFD27A); box-shadow: 0 0 26px rgba(255, 170, 70, 0.8); }
    .bars .num { width: 170px; font-size: 76px; font-weight: 800; color: var(--ink); text-align: left; }
    .bars .row:nth-child(2) .num { color: var(--accent); }`;
  document.head.appendChild(css);
  const leaders = { na: ov.line(P.sodium, 4), pump: ov.line(P.pump, 4), one: ov.line(P.cool, 4) };
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  ring.setAttribute('fill', 'none'); ring.setAttribute('stroke', P.cool); ring.setAttribute('stroke-width', '6');
  ov.svg.appendChild(ring);

  const setLine = (ln, pts, op = 1) => { ln.setAttribute('points', pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')); ln.style.opacity = op; };
  const hideLine = (ln) => setLine(ln, [{ x: 0, y: 0 }], 0);
  const fadeIn = (t, a, b = a + 0.3) => ramp(t, a, b, ease.out);
  const fadeWin = (t, a, b, f = 0.28) => Math.max(0, Math.min(fadeIn(t, a, a + f), 1 - ramp(t, b - f, b, ease.inOut)));
  const popScale = (t, a) => 1 + 0.2 * Math.exp(-Math.max(0, t - a) * 10) * (t > a ? 1 : 0);
  const place = (e, x, y, o, pop = null) => { ov.place(e, x, y, { anchor: 'c', opacity: o }); if (pop && o > 0) e.style.transform += ` scale(${pop.toFixed(3)})`; };
  const bell = (t, c, w) => Math.exp(-((t - c) / w) * ((t - c) / w));

  // ================================================================== cameras
  const swing = (t) => [0.05 * Math.sin(TAU * 12 * t / D), 0.022 * Math.sin(TAU * 12 * t / D + 1.2)];
  const bulbCenter = (t, out = V3()) => {
    const [a, b] = swing(t);
    // the pivot rotates the hanging bulb: centre = pivot + R(a, b) * (0, -PIVOT_Y, 0)
    const e = new THREE.Euler(b, 0, a);
    return out.set(0, -PIVOT_Y, 0).applyEuler(e).add(V3(0, PIVOT_Y, 0));
  };
  function bulbCam(t, R) {
    const c = bulbCenter(t);
    const tgt = V3(0, 0.95, 0).lerp(c.clone().add(V3(0, 0.95, 0)), 0.65);
    const az = 0.42 + 0.1 * Math.sin(TAU * t / D), el = 0.02 + 0.035 * Math.sin(TAU * 2 * t / D + 0.6);
    const pos = V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(R).add(tgt);
    if (R < 8.5) { const k = ease.inOut(clamp01((8.5 - R) / 8.2)); tgt.lerp(c.clone().add(V3(0, -0.08, 0)), k); pos.copy(V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(R).add(tgt)); }
    return { pos, tgt };
  }
  const R0 = 11.5;
  function camFor(name, t) {
    if (name === 'bulbA') {
      const dive0 = startOf('forest1') - 1.35, cut = startOf('forest1');
      let R = track(t, [[0, R0], [A.dim + 0.2, 9.0], [A.supers - 0.4, 8.6], [A.supers + 0.9, 12.5], [dive0, 12]]);
      if (t > dive0) R = lerp(12, 0.18, ease.in(clamp01((t - dive0) / (cut - dive0))) ** 0.8);
      return bulbCam(t, R);
    }
    if (name === 'bulbB') {
      const c0 = startOf('bulbB');
      const u = ramp(t, c0, D, (x) => 1 - Math.pow(1 - x, 2.6));
      return bulbCam(t, Math.exp(lerp(Math.log(0.2), Math.log(R0), u)));
    }
    if (name === 'forest1') {
      const t0 = startOf('forest1'), chase0 = A.race - 0.75, fly0 = A.conns + 0.45;
      const heroT = heroFire, L = hero.L;
      const orbit = (tt) => {
        const R = tt < A.wired - 0.1 ? lerp(2.4, 8.5, ramp(tt, t0, A.wired - 0.1, ease.out))
          : Math.exp(lerp(Math.log(8.5), Math.log(46), ramp(tt, A.wired - 0.1, fly0, ease.inOut)));
        const az = 0.35 + 0.075 * (tt - t0), el = lerp(0.12, 0.42, ramp(tt, A.wired, fly0));
        const tgt = V3(0, lerp(0.35, 0, ramp(tt, t0, A.wired)), lerp(0, -5, ramp(tt, A.wired, fly0)));
        return { pos: V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(R).add(tgt), tgt };
      };
      const chase = (tt) => {
        const s = clamp01((Math.max(0, (tt - heroT) * HERO_SPEED) - 1.5) / L);
        const ahead = clamp01((Math.max(0, (tt - heroT) * HERO_SPEED) + 1.6) / L);
        const p = hero.curve.getPointAt(Math.max(s, 0.0)), q = hero.curve.getPointAt(Math.max(ahead, 0.07));
        const tan = hero.curve.getTangentAt(s);
        const side = V3(0, 1, 0).cross(tan).normalize();
        const roll = Math.sin(tt * 0.9) * 0.25;
        return { pos: p.clone().addScaledVector(side, 1.0 * Math.cos(roll)).add(V3(0, 0.75 + 0.25 * Math.sin(roll), 0)), tgt: q, fov: 40 };
      };
      if (t < fly0) return orbit(t);
      if (t < chase0) {
        const a = orbit(fly0), b = chase(chase0), u = ramp(t, fly0, chase0, ease.inOut);
        const k = Math.exp(lerp(Math.log(a.pos.distanceTo(b.tgt)), Math.log(b.pos.distanceTo(b.tgt)), u)) / a.pos.distanceTo(b.tgt);
        const dirA = a.pos.clone().sub(b.tgt), dirB = b.pos.clone().sub(b.tgt).normalize().multiplyScalar(dirA.length());
        const dir = dirA.clone().lerp(dirB, ease.inOut(u)).multiplyScalar(k);
        return { pos: b.tgt.clone().add(dir), tgt: a.tgt.clone().lerp(b.tgt, ease.inOut(u)), fov: lerp(30, 40, ease.inOut(u)) };
      }
      const endT = heroT + (L + 1.5) / HERO_SPEED;
      if (t < endT) return chase(t);
      // after the pulse: drift off the axon's side, then dive into its skin
      const a = chase(endT);
      const sPt = hero.curve.getPointAt(0.62), tan = hero.curve.getTangentAt(0.62);
      const side = V3(0, 1, 0).cross(tan).normalize();
      const wall = sPt.clone().addScaledVector(side, 0.03);
      const look = { pos: sPt.clone().addScaledVector(side, 5.5).add(V3(0, 2.2, 0)), tgt: V3(0, -0.3, -2.5), fov: 40 };
      const dive0 = startOf('mem') - 0.75;
      if (t < dive0) {
        const u = ramp(t, endT, dive0, ease.inOut);
        return { pos: a.pos.clone().lerp(look.pos, u), tgt: a.tgt.clone().lerp(look.tgt, u), fov: 40 };
      }
      const u = ramp(t, dive0, startOf('mem'), ease.in);
      return { pos: look.pos.clone().lerp(wall, u), tgt: look.tgt.clone().lerp(sPt.clone().addScaledVector(side, -1), ease.out(u)), fov: 40 };
    }
    if (name === 'mem') {
      const u = ramp(t, startOf('mem'), endOf('mem'), ease.out);
      const tgt = V3(-0.1, lerp(0.2, 0.0, u), 0.3);
      const az = lerp(-0.3, 0.15, u), R = lerp(7.6, 9.6, u), el = lerp(0.1, 0.2, u);
      return { pos: V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(R).add(tgt), tgt };
    }
    if (name === 'body') {
      const t0 = startOf('body');
      const u = ramp(t, t0 + 1.0, A.p2 + 0.55, ease.inOut), w = ramp(t, A.p2, endOf('body'), ease.inOut);
      const face = ramp(t, t0, t0 + 1.1, ease.out);
      const tgt = V3(0, 1.6, 0.03).lerp(V3(0, 1.08, 0), u);
      const R = Math.exp(lerp(Math.log(0.8 - 0.1 * face), Math.log(3.9), u)) - 0.2 * w;
      const az = lerp(0.62 - 0.2 * face, 0.3, u) - 0.55 * w, el = lerp(0.05, 0.07, u);
      return { pos: V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(R).add(tgt), tgt };
    }
    if (name === 'hall') {
      const t0 = startOf('hall'), t1 = endOf('hall');
      const u = ramp(t, t0, A.halls, ease.out), w = ramp(t, A.halls - 0.3, t1, ease.inOut);
      const z = lerp(hall.span / 2 - 17, 2, u) - 3 * w;
      const pos = V3(aisleX + lerp(0, -1.4, w), lerp(1.5, 3.25, w), z);
      const tgt = V3(aisleX + lerp(0, 3.5, w), lerp(1.35, 0.4, w), z - 10);
      return { pos, tgt };
    }
    if (name === 'field') {
      const t0 = startOf('field');
      const u = ramp(t, t0 + 0.15, A.onebrain + 0.1, ease.inOut);
      const h = Math.exp(lerp(Math.log(1.6), Math.log(6800), u));
      const pos = V3(0.4 * (1 - u), h, lerp(5.2, 0, u) + h * 0.22);
      const tgt = V3(0, lerp(0.05, 0, u), 0);
      return { pos, tgt };
    }
    if (name === 'forest2') {
      const t0 = startOf('forest2'), t1 = endOf('forest2');
      const u = ramp(t, t0, t1, ease.linear);
      const R = lerp(9, 5.2, ease.inOut(u)), az = 2.5 + 0.9 * u, el = 0.22 - 0.1 * u;
      const tgt = V3(0, 0.2, -0.6 * (1 - u));
      return { pos: V3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(R).add(tgt), tgt };
    }
    return { pos: V3(0, 0, 8), tgt: V3() };
  }
  const HERO_SPEED = 2.5;
  const heroFire = A.race - 0.55;

  // ================================================================== update
  let current = '';
  function showSet(name) {
    const set = { bulbA: 'bulb', bulbB: 'bulb', forest1: 'forest', forest2: 'forest', mem: 'mem', body: 'body', hall: 'hall', field: 'field' }[name];
    for (const [k, g] of Object.entries(SETS)) g.visible = k === set;
    current = name;
  }
  const sky = studio.U;
  function skyLook(name, t) {
    const c = (h) => new THREE.Color(h);
    const L = {
      bulb: ['#0B1220', '#020306', '#2E1A0A', 0.55, 0], forest: ['#060A1C', '#010208', '#140F3A', 0.6, 0],
      mem: ['#08263A', '#020A12', '#0E4A5A', 1.0, 0], body: ['#0F1B2B', '#030508', '#1E3550', 1.0, 0],
      hall: ['#060B14', '#010204', '#0E2238', 0.6, 0], field: ['#05070F', '#010103', '#2A1806', 0.6, 0],
    }[name];
    sky.uTop.value.set(L[0]); sky.uLow.value.set(L[1]); sky.uGlow.value.set(L[2]); sky.uGlowAmt.value = L[3];
    sky.uWarmAmt.value = 0;
  }

  function update(t, opts = {}) {
    const ft = opts.frameT ?? t;
    const [name] = shotAt(ft);
    if (name !== current) showSet(name);
    const setName = { bulbA: 'bulb', bulbB: 'bulb', forest1: 'forest', forest2: 'forest' }[name] || name;
    skyLook(setName, t);
    studio.floor.visible = name === 'body'; studio.shadow.visible = name === 'body';
    studio.MU.uTime.value = TAU * t / D;
    studio.MU.uAlpha.value = name === 'body' ? 0.5 : (setName === 'bulb' ? 0.35 : 0);
    hemi.intensity = 0.25; key.intensity = 1.2;
    camera.far = name === 'field' ? 20000 : 400; camera.near = name === 'field' ? 0.05 : 0.02;

    // ---- bulb set
    if (setName === 'bulb') {
      const [a, b] = swing(t);
      pivot.rotation.set(b, 0, a);
      brainA.mesh.rotation.y = 2.05 + 0.28 * Math.sin(TAU * t / D);
      brainA.U.uTime.value = 6 * Math.sin(TAU * t / D) + 3 * Math.sin(TAU * 2 * t / D);   // sparks wander, periodic
      const flick = 1 + 0.025 * Math.sin(TAU * 37 * t / D) + 0.018 * Math.sin(TAU * 89 * t / D);
      const dimDip = name === 'bulbA' ? 1 - 0.12 * bell(t, A.dim + 0.15, 0.25) : 1;
      brainA.U.uWarm.value = 0.95 * flick * dimDip; brainA.U.uSpark.value = 0.8;
      bulb.U.uGlow.value = 1 * flick * dimDip; bulb.light.intensity = 26 * flick * dimDip;
      bulb.halo.material.uniforms.uAmt.value = 0.22 * flick * dimDip;
      bulbCenter(t, bulb.U.uCenter.value);
      bulb.UB.uCenter.value.copy(bulb.U.uCenter.value);
      const hallOn = name === 'bulbA' ? ramp(t, A.supers - 0.25, A.supers + 0.7) * (1 - ramp(t, A.match1, A.match1 + 0.5)) : 0;
      farHall.group.visible = hallOn > 0.002;
      for (const m of farHall.mats) { if (m.uniforms) m.uniforms.uAlpha.value = hallOn; else m.opacity = hallOn; }
      farHall.FU.uTime.value = t;
      key.intensity = 0.5; hemi.intensity = 0.12;
    }
    // ---- forest
    if (setName === 'forest') {
      const U = NR.U;
      U.uTime.value = t;
      const sparse = name === 'forest2' ? ramp(t, A.thrifty - 0.2, A.tiny + 0.2) : 0;
      U.uProb.value = lerp(0.75, 0.05, sparse);
      U.uDim.value = lerp(1, 0.55, sparse) * (name === 'forest2' ? 1 + 0.12 * Math.sin(t * 1.6) * ramp(t, A.rest - 0.3, A.rest + 0.5) : 1);
      U.uSpeed.value = 6;
      U.uHeroS.value = name === 'forest1' ? (t - heroFire) * HERO_SPEED : -10;
      U.uHeroAmt.value = 1;
      U.uWarmAmt.value = name === 'forest1' ? ramp(t, A.costs - 0.2, A.costs + 0.4) : 0;
      U.uActive.value = name === 'forest1' ? ramp(t, startOf('forest1'), startOf('forest1') + 0.8) : 1;
      NR.FU.uScale.value = SS;
      NR.CU.uReveal.value = name === 'forest1' ? ramp(t, A.wired - 0.1, A.conns - 0.5, ease.inOut) : 0;
      NR.CU.uAlpha.value = name === 'forest1' ? ramp(t, A.wired - 0.2, A.wired + 0.2) * (1 - ramp(t, A.conns + 0.6, A.race - 0.6)) : 0;
      NR.WU.uReveal.value = name === 'forest1' ? ramp(t, A.t100 - 0.4, A.conns + 0.3, ease.inOut) : 0;
      NR.WU.uAlpha.value = name === 'forest1' ? 1 - ramp(t, A.conns + 0.8, A.race - 0.5) : 0;
      NR.FU.uAlpha.value = name === 'forest2' ? lerp(1, 0.7, sparse) : 1;
      NR.U.uFogD.value = name === 'forest1' && t > A.wired && t < A.race - 0.5 ? lerp(0.07, 0.02, ramp(t, A.wired, A.t100) * (1 - ramp(t, A.conns + 0.6, A.race - 0.6))) : 0.07;
    }
    // ---- membrane
    if (setName === 'mem') {
      mem.update(t);
      key.intensity = 1.6; hemi.intensity = 0.5;
    }
    // ---- body
    if (setName === 'body') {
      pose(B, TAU * 3 * t / D * 2, { breath: 0.5 + 0.5 * Math.sin(TAU * 18 * t / D), idle: 0.6 });
      const night = ramp(t, A.sleep - 0.1, A.sleep + 0.7);
      // a scan line sweeps up the figure as the shot opens, then the nerves light up and carry energy to the brain
      const sc = ramp(t, startOf('body') + 0.15, A.p2 + 0.5, ease.inOut);
      B.mats.u.uScanY.value = anat.boneU.uScanY.value = lerp(-0.05, 1.85, sc);
      B.mats.u.uScanAmt.value = anat.boneU.uScanAmt.value = sc > 0 && sc < 1 ? 1 : 0;
      anat.nerveU.uTime.value = t;
      anat.nerveU.uWarmAmt.value = ramp(t, A.fifth - 0.3, A.fifth + 0.4);
      anat.nerveU.uFlow.value = lerp(0.6, 1.2, ramp(t, A.fifth - 0.3, A.fifth + 0.4)) * lerp(1, 0.6, night);
      anat.nerveU.uAlpha.value = lerp(1, 0.75, night);
      const closeUp = 1 - ramp(t, startOf('body') + 0.9, A.p2, ease.inOut);
      anat.boneU.uAlpha.value = lerp(0.55, 0.35, night) * lerp(1, 0.45, closeUp);
      B.mats.u.uAlpha.value = lerp(1, 0.55, night); B.mats.ub.uAlpha.value = lerp(0.22, 0.12, night);
      brainB.U.uTime.value = t; brainB.U.uWarm.value = 0.72 * (1 - 0.5 * (1 - ramp(t, startOf('body') + 0.9, A.p2, ease.inOut))) * (1 + 0.15 * ramp(t, A.fifth - 0.2, A.fifth + 0.3)); brainB.U.uSpark.value = 0.9;
      SU.uTime.value = t; SU.uAmt.value = fadeIn(t, A.fifth - 0.25, A.fifth + 0.5) * lerp(1, 0.7, night);
      sky.uTop.value.lerp(new THREE.Color('#03060F'), night); sky.uGlow.value.lerp(new THREE.Color('#0C1530'), night);
      studio.FU.uPool.value = lerp(1, 0.45, night);
    }
    // ---- hall
    if (setName === 'hall') {
      hall.FU.uTime.value = t;
      key.intensity = 0.3; hemi.intensity = 0.0;
    }
    // ---- field
    if (setName === 'field') {
      const flick = 1 + 0.02 * Math.sin(t * 13);
      brainF.U.uTime.value = t; brainF.U.uWarm.value = 1.35 * flick; brainF.U.uSpark.value = 0.8;
      bulbF.U.uGlow.value = flick; bulbF.halo.material.uniforms.uAmt.value = 0.3;
      bulbF.U.uCenter.value.set(0, 0, 0); bulbF.UB.uCenter.value.set(0, 0, 0);
      field.U.uTime.value = t;
      { const h = camFor('field', t).pos.y; const k = ramp(h, 60, 160, ease.linear); field.U.uInner.value = 1 - k; field.U.uAlpha.value = 1; field.nearMesh.visible = k < 1; field.NU.uFade.value = 1 - k; }
      key.intensity = 0.35;
    }

    // ---- camera
    const cam = camFor(name, t);
    if (Q.has('cam')) { const v = Q.get('cam').split(',').map(Number); cam.pos = V3(v[0], v[1], v[2]); cam.tgt = V3(v[3], v[4], v[5]); cam.fov = 30; }
    camera.position.copy(cam.pos);
    camera.up.set(0, 1, 0);
    camera.fov = cam.fov ?? 30;
    camera.lookAt(cam.tgt);
    camera.updateProjectionMatrix();
    studio.sky.position.copy(camera.position);
    if (setName === 'bulb') {
      sky.uGlowDir.value.copy(bulbCenter(t)).sub(camera.position).normalize();
    } else sky.uGlowDir.value.set(0, 0.1, -1).applyQuaternion(camera.quaternion);
    if (!opts.sub) overlays(t, name);
  }

  // ================================================================== overlays
  function overlays(t, name) {
    // hook
    place(el.w20, 540, 420, fadeWin(t, A.w20 - 0.12, A.supers - 0.1, 0.2), popScale(t, A.w20 - 0.12));
    place(el.w20Lab, 540, 530, fadeWin(t, A.w20 + 0.05, A.dim - 0.15, 0.2));
    place(el.dim, 540, 530, fadeWin(t, A.dim - 0.1, A.supers - 0.1, 0.2));
    place(el.mw, 540, 420, fadeWin(t, A.millions - 0.15, startOf('forest1') - 0.5, 0.2), popScale(t, A.millions - 0.15));
    place(el.mwLab, 540, 510, fadeWin(t, A.supers, startOf('forest1') - 0.5, 0.2));
    // inside
    const nOn = fadeWin(t, A.n86 - 0.12, A.wired - 0.25, 0.2);
    if (nOn > 0) el.n86.textContent = `${Math.round(86 * ramp(t, A.n86 - 0.12, A.n86 + 0.75, ease.out))} BILLION`;
    place(el.n86, 540, 400, nOn, popScale(t, A.n86 + 0.75));
    place(el.n86Lab, 540, 495, nOn);
    place(el.ten, 540, 580, fadeWin(t, A.ten - 0.1, A.wired - 0.25, 0.2));
    place(el.thou, 540, 400, fadeWin(t, A.thousands - 0.12, A.t100 - 0.15, 0.2), popScale(t, A.thousands - 0.12));
    place(el.thouLab, 540, 495, fadeWin(t, A.thousands, A.t100 - 0.15, 0.2));
    place(el.t100, 540, 400, fadeWin(t, A.t100 - 0.12, A.hear - 0.1, 0.2), popScale(t, A.t100 - 0.12));
    place(el.t100Lab, 540, 495, fadeWin(t, A.t100 + 0.1, A.hear - 0.1, 0.2));
    // spark
    const kOn = fadeWin(t, A.k400 - 0.12, A.costs - 0.15, 0.2);
    place(el.upto, 540, 310, kOn); place(el.k400, 540, 400, kOn, popScale(t, A.k400 - 0.12)); place(el.mph, 540, 495, kOn);
    place(el.costs, 540, 420, fadeWin(t, A.costs - 0.1, A.salt - 0.2, 0.2), popScale(t, A.costs - 0.1));
    // membrane labels
    const naOn = name === 'mem' ? fadeWin(t, A.salt - 0.25, endOf('mem') - 0.05, 0.2) : 0;
    if (naOn > 0) {
      const p = toScreen(mem.trackedNa(t, V3()), camera);
      const lx = 300, ly = 1120;
      setLine(leaders.na, [{ x: p.x - 8, y: p.y + 10 }, { x: lx + 40, y: ly - 36 }], naOn);
      place(el.na, lx, ly, naOn);
    } else { hideLine(leaders.na); el.na.style.opacity = 0; }
    const pOn = name === 'mem' ? fadeWin(t, A.pump - 0.2, endOf('mem') - 0.05, 0.2) : 0;
    if (pOn > 0) {
      const p = toScreen(PUMPS[0].clone().add(V3(0.35, 0.55, 0.3)), camera);
      const lx = 820, ly = 860;
      setLine(leaders.pump, [{ x: p.x + 6, y: p.y - 6 }, { x: lx - 40, y: ly + 34 }], pOn);
      place(el.pump, lx, ly, pOn);
    } else { hideLine(leaders.pump); el.pump.style.opacity = 0; }
    place(el.out, 540, 420, name === 'mem' ? fadeWin(t, A.backout - 0.15, endOf('mem'), 0.2) : 0, popScale(t, A.backout - 0.15));
    // body
    const bOn = name === 'body' ? fadeWin(t, A.p2 - 0.2, endOf('body') - 0.05, 0.25) : 0;
    if (bOn > 0) {
      barW.style.width = `${(2 * ramp(t, A.p2 - 0.1, A.p2 + 0.4, ease.out) * 1.0).toFixed(2)}%`;
      barE.style.width = `${(20 * ramp(t, A.fifth - 0.15, A.fifth + 0.5, ease.out)).toFixed(2)}%`;
      rowE.style.opacity = fadeIn(t, A.fifth - 0.2, A.fifth + 0.1);
      rowW.style.opacity = 1;
    }
    place(el.bars, 540, 345, bOn);
    place(el.sleep, 540, 500, name === 'body' ? fadeWin(t, A.sleep - 0.1, endOf('body') - 0.05, 0.2) : 0);
    // hall
    const mOn = name === 'hall' ? fadeWin(t, A.m20 - 0.15, endOf('hall') - 0.02, 0.2) : 0;
    place(el.over, 540, 310, mOn); place(el.m20, 540, 400, mOn, popScale(t, A.m20 - 0.15)); place(el.m20Lab, 540, 495, mOn);
    // field
    const xOn = name === 'field' ? fadeWin(t, A.million - 0.1, endOf('field') - 0.05, 0.2) : 0;
    place(el.x1m, 540, 400, xOn, popScale(t, A.million - 0.1));
    place(el.rough, 540, 495, name === 'field' ? fadeWin(t, A.rough - 0.15, endOf('field') - 0.05, 0.2) : 0);
    const oOn = name === 'field' ? fadeWin(t, A.onebrain - 0.25, endOf('field') - 0.05, 0.2) : 0;
    if (oOn > 0) {
      const c = toScreen(V3(0, 0, 0), camera);
      const r = 46 + 30 * Math.exp(-Math.max(0, t - A.onebrain + 0.25) * 6);
      ring.setAttribute('cx', c.x.toFixed(1)); ring.setAttribute('cy', c.y.toFixed(1)); ring.setAttribute('r', r.toFixed(1));
      ring.style.opacity = oOn;
      setLine(leaders.one, [{ x: c.x + r * 0.7, y: c.y + r * 0.7 }, { x: c.x + 150, y: c.y + 190 }], oOn);
      place(el.one, Math.min(c.x + 150, 800), c.y + 240, oOn);
    } else { ring.style.opacity = 0; hideLine(leaders.one); el.one.style.opacity = 0; }
    // secret
    const lOn = name === 'forest2' ? fadeWin(t, A.tiny - 0.1, endOf('forest2') - 0.3, 0.25) : 0;
    place(el.lt1, 540, 410, lOn, popScale(t, A.tiny - 0.1)); place(el.lt1Lab, 540, 560, lOn); place(el.lt1Est, 540, 625, lOn);
  }

  // ================================================================== look: flashes at the cuts
  function look(t) {
    const L = { exposure: 1.0 };
    const flashes = [[startOf('forest1'), 0.32, '#FFE0B0', 0.9], [startOf('mem'), 0.22, '#CFF4FF', 0.8], [startOf('body'), 0.12, '#000000', 1],
      [startOf('hall'), 0.12, '#000000', 1], [startOf('field'), 0.1, '#000000', 1], [startOf('forest2'), 0.14, '#000000', 1],
      [startOf('bulbB'), 0.3, '#FFE0B0', 0.85]];
    let best = 0, col = '#000000';
    for (const [c, w, h, pk] of flashes) {
      const f = pk * bell(t, c, w);
      if (f > best) { best = f; col = h; }
    }
    L.fade = best; L.fadeColor = col;
    return L;
  }

  window.shaderErrors = () => { const out = []; scene.traverse((o) => { if (!o.material) return; for (const m of [].concat(o.material)) { const p = renderer.properties.get(m).currentProgram; if (p && p.diagnostics && !p.diagnostics.runnable) out.push((o.name || o.type) + ': ' + (p.diagnostics.vertexShader.log + ' ' + p.diagnostics.fragmentShader.log).trim().slice(0, 400)); } }); return out; };
  window.__anat = anat; window.__B = B;
  window.dbg = {
    cam: (t) => { const s = shotAt(t)[0]; const c = camFor(s, t); return { shot: s, pos: c.pos.toArray().map((v) => +v.toFixed(2)), tgt: c.tgt.toArray().map((v) => +v.toFixed(2)) }; },
    cuts: () => CUTS, heroL: () => hero.L,
  };
  const fast = [[startOf('forest1') - 1.4, startOf('forest1') + 0.3], [A.conns + 0.4, heroFire + (hero.L + 1.5) / HERO_SPEED + 0.3],
    [startOf('mem') - 0.8, startOf('mem') + 0.1], [startOf('field'), A.onebrain + 0.2], [startOf('bulbB') - 0.1, startOf('bulbB') + 2.2]];
  return {
    scene, camera, update, look,
    post: Q.has('nopost') ? null : { ss: SS, msaa: Number(Q.get('msaa') ?? 0), samples: 1, shutter: 0.5, grain: 0.02, vignette: 0.32,
      exposure: 1.0, bloom: 0.16, bloomThreshold: 1.0, bg: P.bg },
    blurSamples(t) {
      for (const [a, b] of fast) if (t > a && t < b) return Math.max(1, Number(Q.get('blur') ?? 3));
      return 1;
    },
  };
}

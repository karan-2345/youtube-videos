// scenes/3d/lib/gpu2.js -- v2 of the GPU Short's look: a product-shot studio (softbox reflections, a spotlight with
// soft shadows, a glossy mirror floor), an exploded view of the card, the worker robots that stand for the cores, and
// kinetic hook text. gpu.js keeps the v1 actors (card, die, CPU, screen, threads, grids, tensor core, racks).
//
// Everything is a pure function of time: nothing here reads a clock or Math.random (rng(seed) is deterministic).
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng, ease, clamp01, lerp } from '/scenes/web/runtime.js';
import { canvasTex, radialTex, vec } from './cut.js';
import * as G from './gpu.js';

const col = (h) => new THREE.Color(h);
export const back = (k = 1.6) => (t) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };   // overshoot
export const expo = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));

// ---------------------------------------------------------------- the studio
/** An environment for reflections: a dark room with big softboxes, like a product photo studio. */
function studioEnv(renderer) {
  const env = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: col('#07080a'), side: THREE.BackSide }));
  env.add(room);
  const box = (w, h, pos, look, c, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.copy(pos);
    m.lookAt(look);
    env.add(m);
  };
  const o = vec(0, 0, 0);
  box(8, 5, vec(-6, 7, 6), o, '#fff4e8', 3.2);          // the key softbox, top left front
  box(1.6, 12, vec(9, 2, -3), o, '#cfe0ff', 2.6);       // a tall strip on the right (rim)
  box(1.6, 12, vec(-9, 2, -4), o, '#cfe0ff', 1.6);      // and a weaker one on the left
  box(10, 3, vec(0, 12, 0), o, '#ffffff', 1.4);         // overhead
  box(14, 1, vec(0, -3, -10), o, '#4fe3c6', 0.6);       // a faint mint kicker low behind
  const pmrem = new THREE.PMREMGenerator(renderer);
  return pmrem.fromScene(env, 0.02).texture;
}

export function studio(renderer, pal, { floorY = null, reflect = true, spot = true } = {}) {
  const scene = new THREE.Scene();
  scene.environment = studioEnv(renderer);
  scene.environmentIntensity = 1.5;
  scene.background = null;
  scene.add(new THREE.HemisphereLight(0xdfe6f5, 0x0c0a09, 0.35));
  const key = new THREE.SpotLight(0xfff2e6, 520, 30, 0.5, 0.7, 2);
  key.position.set(-3.2, 6.5, 5.5);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 6;
  key.shadow.camera.near = 2; key.shadow.camera.far = 20;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xa9c8ff, 3.2);
  rim.position.set(5, 3, -5);
  const kick = new THREE.DirectionalLight(0x4fe3c6, 0.5);
  kick.position.set(-4, -1, -4);
  scene.add(rim, kick);
  key.visible = spot;
  // the backdrop: a soft pool of light behind the subject
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ map: radialTex('#1d1c1f', pal.bg), depthWrite: false, fog: false }));
  glow.renderOrder = -10;
  scene.add(glow);
  let floor = null;
  if (floorY !== null) {
    floor = new THREE.Group();
    if (reflect) {
      const mirror = new Reflector(new THREE.CircleGeometry(30, 64), { textureWidth: 540, textureHeight: 960, color: 0x6a6c72, clipBias: 0.003 });
      mirror.rotation.x = -Math.PI / 2;
      mirror.position.y = floorY - 0.004;
      floor.add(mirror);
    }
    // a dark glossy floor over the mirror, lighter where the spot falls, fading out to the backdrop
    const ft = radialTex('rgba(46,46,52,1)', 'rgba(15,12,11,1)', 512);
    const fm = new THREE.MeshPhysicalMaterial({ map: ft, color: 0xffffff, roughness: 0.32, metalness: 0.0, clearcoat: 0.6,
      clearcoatRoughness: 0.2, transparent: reflect, opacity: reflect ? 0.82 : 1 });
    const fl = new THREE.Mesh(new THREE.CircleGeometry(12, 96), fm);
    fl.rotation.x = -Math.PI / 2;
    fl.position.y = floorY;
    fl.receiveShadow = true;
    floor.add(fl);
    scene.add(floor);
  }
  return {
    scene, key, rim, kick, floor,
    frame(camera, target, size = 30) {
      const dir = target.clone().sub(camera.position).normalize();
      glow.position.copy(target).addScaledVector(dir, 12);
      glow.scale.setScalar(size);
      glow.quaternion.copy(camera.quaternion);
    },
    aim(target) { key.target.position.copy(target); key.target.updateMatrixWorld(); },
  };
}

export function shadows(obj, cast = true, receive = true) {
  obj.traverse((o) => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } });
}

// ---------------------------------------------------------------- the worker robots (one per core)
/** A small friendly robot: rounded body, a head with a glowing visor, two arms, two legs. Height about 1.
 *  lod 'low' is a lighter build for crowds of thousands (no legs, no antenna, fewer segments). */
function botParts(lod) {
  const hi = lod !== 'low';
  const body = new RoundedBoxGeometry(0.42, 0.42, 0.3, hi ? 4 : 1, 0.12);
  body.translate(0, 0.42, 0);
  const head = new THREE.SphereGeometry(0.2, hi ? 24 : 10, hi ? 16 : 7);
  head.scale(1.15, 0.95, 1.0);
  head.translate(0, 0.21, 0);                                  // pivot at the neck (y = 0.62)
  const visor = new THREE.SphereGeometry(0.206, hi ? 24 : 8, hi ? 12 : 3, Math.PI / 2 - 0.95, 1.9, 1.08, 0.66);   // a band across the face (+z)
  visor.scale(1.16, 0.96, 1.02);
  visor.translate(0, 0.21, 0.004);
  const arm = new THREE.CapsuleGeometry(0.055, 0.22, hi ? 4 : 1, hi ? 10 : 5);
  arm.translate(0, -0.13, 0);                                 // pivot at the shoulder
  const leg = new THREE.CapsuleGeometry(0.065, 0.12, 4, 10);
  leg.translate(0, -0.08, 0);
  const ant = new THREE.SphereGeometry(0.035, 10, 8);
  ant.translate(0, 0.44, 0);
  return { body, head, visor, arm, leg, ant, hi };
}

const TILE_VS = `attribute vec3 aCol; attribute float aDig; attribute float aMix; varying vec3 vCol; varying float vDig; varying float vMix; varying vec2 vUv; varying vec3 vN;
  void main(){ vCol = aCol; vDig = aDig; vMix = aMix; vUv = uv; vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
const TILE_FS = `uniform sampler2D uAtlas; uniform float uDigits; uniform vec3 uNum; uniform float uBoost;
  varying vec3 vCol; varying float vDig; varying float vMix; varying vec2 vUv; varying vec3 vN;
  void main(){
    vec2 d = abs(vUv - 0.5); float edge = smoothstep(0.5, 0.42, max(d.x, d.y));
    float lit = 0.75 + 0.25 * max(dot(normalize(vN), normalize(vec3(-0.3, 0.6, 0.7))), 0.0);
    vec3 c = vCol * (0.55 + 0.45 * edge) * lit * uBoost;
    float g = texture2D(uAtlas, vec2((vDig + vUv.x) / 10.0, vUv.y)).a;
    vec3 n = mix(uNum * 0.35, vec3(2.2), g) * (0.6 + 0.4 * edge);
    gl_FragColor = vec4(mix(c, n, max(uDigits, vMix)), 1.0);
  }`;

function digitAtlas() {
  return canvasTex(640, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.font = '700 50px "JetBrains Mono", "DejaVu Sans Mono", monospace';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (let k = 0; k < 10; k++) g.fillText(String(k), k * 64 + 32, 35);
  });
}

/** n robots, instanced part by part. set(fn) places each: fn(i, st) fills st = {x, y, z, ry, s, arm, armL, armR,
 *  step, hop, nod, glow, tile, tilt}. tiles: each robot can hold a tile overhead (colours via setTile, or digits). */
export function makeBots(pal, n, { visor = pal.core, shell = '#e9ecef', lod = 'high', tiles = false, shadow = true } = {}) {
  const P = botParts(lod);
  const group = new THREE.Group();
  const shellMat = new THREE.MeshPhysicalMaterial({ color: col(shell), roughness: 0.32, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.12 });
  const darkMat = new THREE.MeshPhysicalMaterial({ color: col('#23262b'), roughness: 0.4, metalness: 0.3, clearcoat: 0.5 });
  const visorMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const mk = (geo, mat, count) => {
    const m = new THREE.InstancedMesh(geo, mat, count);
    m.castShadow = shadow; m.receiveShadow = shadow; m.frustumCulled = false; group.add(m); return m;
  };
  const body = mk(P.body, shellMat, n), head = mk(P.head, shellMat, n), vis = mk(P.visor, visorMat, n);
  const arms = mk(P.arm, darkMat, n * 2);
  const legs = P.hi ? mk(P.leg, darkMat, n * 2) : null;
  const ant = P.hi ? mk(P.ant, visorMat, n) : null;
  const vc = col(visor), off = col('#101418'), tmpC = new THREE.Color();
  // tiles held overhead
  let tileMesh = null, tCol = null, tDig = null, tMix = null, tileMat = null;
  if (tiles) {
    const tg = new THREE.BoxGeometry(0.66, 0.66, 0.04);
    tCol = new Float32Array(n * 3); tDig = new Float32Array(n); tMix = new Float32Array(n);
    tg.setAttribute('aCol', new THREE.InstancedBufferAttribute(tCol, 3));
    tg.setAttribute('aDig', new THREE.InstancedBufferAttribute(tDig, 1));
    tg.setAttribute('aMix', new THREE.InstancedBufferAttribute(tMix, 1));
    tileMat = new THREE.ShaderMaterial({ uniforms: { uAtlas: { value: digitAtlas() }, uDigits: { value: 0 }, uNum: { value: col(pal.matrix) }, uBoost: { value: 1.35 } },
      vertexShader: TILE_VS, fragmentShader: TILE_FS });
    tileMesh = new THREE.InstancedMesh(tg, tileMat, n);
    tileMesh.frustumCulled = false;
    tileMesh.castShadow = shadow;
    group.add(tileMesh);
  }
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), part = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const S = new THREE.Vector3(), P0 = new THREE.Vector3();
  const st = {};
  const reset = () => Object.assign(st, { x: 0, y: 0, z: 0, ry: 0, s: 1, arm: 0, armL: null, armR: null, step: 0, hop: 0, nod: 0, glow: 1, tile: 0, tilt: 0.5 });
  return {
    group, n, tileMat,
    setTile(i, c, digit = 0, mixD = 0) { if (!tiles) return; tCol[3 * i] = c.r; tCol[3 * i + 1] = c.g; tCol[3 * i + 2] = c.b; tDig[i] = digit; tMix[i] = mixD; },
    tilesDirty() { if (tiles) { const at = tileMesh.geometry.attributes; at.aCol.needsUpdate = true; at.aDig.needsUpdate = true; at.aMix.needsUpdate = true; } },
    set(fn) {
      for (let i = 0; i < n; i++) {
        reset();
        fn(i, st);
        const sc = Math.max(1e-4, st.s);
        q.setFromEuler(e.set(0, st.ry, 0));
        base.compose(P0.set(st.x, st.y + st.hop * sc, st.z), q, S.set(sc, sc, sc));
        body.setMatrixAt(i, base);
        part.makeRotationX(st.nod);
        part.setPosition(0, 0.62, 0);
        m4.multiplyMatrices(base, part);
        head.setMatrixAt(i, m4); vis.setMatrixAt(i, m4); if (ant) ant.setMatrixAt(i, m4);
        vis.setColorAt(i, tmpC.copy(off).lerp(vc, clamp01(st.glow)).multiplyScalar(1 + 1.4 * clamp01(st.glow)));
        if (ant) ant.setColorAt(i, tmpC);
        for (const sd of [-1, 1]) {
          const a = (sd > 0 ? st.armR : st.armL) ?? st.arm;
          part.makeRotationX(-a - (sd > 0 ? st.step : -st.step) * 0.6);
          part.setPosition(sd * 0.27, 0.58, 0);
          m4.multiplyMatrices(base, part);
          arms.setMatrixAt(2 * i + (sd > 0 ? 1 : 0), m4);
          if (legs) {
            part.makeRotationX((sd > 0 ? -st.step : st.step) * 0.5);
            part.setPosition(sd * 0.11, 0.2, 0);
            m4.multiplyMatrices(base, part);
            legs.setMatrixAt(2 * i + (sd > 0 ? 1 : 0), m4);
          }
        }
        if (tiles) {
          const up = clamp01(st.tile);
          part.makeRotationX(-st.tilt);
          part.setPosition(0, 0.98 + 0.42 * up, 0.08);
          m4.multiplyMatrices(base, part);
          const ts = Math.max(1e-4, ease.out(up));
          m4.multiply(new THREE.Matrix4().makeScale(ts, ts, ts));
          tileMesh.setMatrixAt(i, m4);
        }
      }
      for (const m of [body, head, vis, ant, arms, legs, tileMesh]) if (m) m.instanceMatrix.needsUpdate = true;
      vis.instanceColor.needsUpdate = true;
      if (ant) ant.instanceColor.needsUpdate = true;
    },
  };
}

/** Little glowing "+1" pops above a crowd (the simple math): place(i, pos, size, opacity). */
export function makePops(pal, n) {
  const tex = canvasTex(128, 128, (g, w) => {
    g.clearRect(0, 0, w, w);
    g.fillStyle = '#ffffff';
    g.font = '800 70px Inter, sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('+1', w / 2, w / 2 + 4);
  });
  const geo = new THREE.PlaneGeometry(1, 1);
  const aOp = new Float32Array(n);
  geo.setAttribute('aOp', new THREE.InstancedBufferAttribute(aOp, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex }, uCol: { value: col(pal.core) } },
    vertexShader: 'attribute float aOp; varying float vOp; varying vec2 vUv; void main(){ vOp = aOp; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D uMap; uniform vec3 uCol; varying float vOp; varying vec2 vUv; void main(){ float a = texture2D(uMap, vUv).a * vOp; gl_FragColor = vec4(uCol * 2.6, a); }',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.InstancedMesh(geo, mat, n);
  mesh.frustumCulled = false;
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
  return {
    mesh,
    place(i, p, size, op, quat) { m4.compose(p, quat || q, new THREE.Vector3(size, size, size)); mesh.setMatrixAt(i, m4); aOp[i] = op; },
    done() { mesh.instanceMatrix.needsUpdate = true; geo.attributes.aOp.needsUpdate = true; },
  };
}

/** A CPU "job": a coloured shape (cube, sphere, cone, torus, octahedron), one per call. */
export function makeJobs(pal, n) {
  const geos = [new RoundedBoxGeometry(1, 1, 1, 2, 0.15), new THREE.SphereGeometry(0.6, 20, 14), new THREE.ConeGeometry(0.6, 1.1, 20),
    new THREE.TorusGeometry(0.45, 0.18, 12, 28), new THREE.OctahedronGeometry(0.65)];
  const cols = ['#4fe3c6', '#ffd166', '#ff7a9a', '#8fd3ff', '#b48cff'];
  const group = new THREE.Group();
  const meshes = [];
  for (let i = 0; i < n; i++) {
    const k = i % geos.length;
    const m = new THREE.Mesh(geos[k], new THREE.MeshPhysicalMaterial({ color: col(cols[k]), emissive: col(cols[k]), emissiveIntensity: 0.35,
      roughness: 0.25, clearcoat: 1, metalness: 0.1 }));
    m.castShadow = true;
    group.add(m);
    meshes.push(m);
  }
  return { group, meshes };
}

// ---------------------------------------------------------------- kinetic text (word by word pops)
/** A line of words that pop in one by one: show(t) with per-word start times. */
export class Kinetic {
  constructor(overlay, words, cls = 'kin') {
    this.o = overlay;
    this.el = overlay.el(words.map(([w, c]) => `<span class="${c || ''}">${w}</span>`).join(' '), cls);
    this.spans = [...this.el.querySelectorAll('span')];
  }
  show(x, y, t, starts, out = 1e9, { dur = 0.22 } = {}) {
    const fade = 1 - clamp01((t - out) / 0.25);
    this.o.place(this.el, x, y, { anchor: 'c', opacity: fade });
    for (const [i, sp] of this.spans.entries()) {
      const u = clamp01((t - starts[i]) / dur);
      const s = 0.4 + 0.6 * back(2.2)(u);
      sp.style.display = 'inline-block';
      sp.style.opacity = Math.min(1, u * 3);
      sp.style.transform = `translateY(${(1 - ease.out(u)) * 26}px) scale(${u > 0 ? s : 0.4})`;
    }
  }
}

// ---------------------------------------------------------------- the hero set, shared by S00 and S05 (the loop)
export const HERO = { floorY: -1.6, rows: 10, per: 32, BS: 0.0115, gap: 0.0118, rowGap: 0.026 };
export const CAM_A = { p: vec(2.6, 0.9, 10.5), t: vec(0.1, -0.35, 0.0) };

/** The card standing on the mirror floor, its die, and the worker robots on the die (asleep until woken). */
export function heroSet(renderer, pal, { robots = true } = {}) {
  const st = studio(renderer, pal, { floorY: HERO.floorY, reflect: true });
  const card = G.makeCard(pal);
  const pivot = G.heroCard(card);
  const die = G.makeDie(pal);
  card.pkg.add(die.group);
  die.group.position.z = 0.03;
  shadows(card.group);
  st.scene.add(pivot);
  const out = { st, card, pivot, die, pic: die.picture() };
  if (robots) {
    const bots = makeBots(pal, HERO.rows * HERO.per);
    const botRoot = new THREE.Group();
    botRoot.rotation.x = Math.PI / 2;
    botRoot.position.z = 0.0072;
    die.group.add(botRoot);
    botRoot.add(bots.group);
    out.bots = bots;
    out.botRoot = botRoot;
    // a tight shadow light for the macro shots
    const macro = new THREE.DirectionalLight(0xfff0e0, 2.2);
    macro.castShadow = true;
    macro.shadow.mapSize.set(2048, 2048);
    macro.shadow.camera.left = macro.shadow.camera.bottom = -0.35;
    macro.shadow.camera.right = macro.shadow.camera.top = 0.35;
    macro.shadow.camera.near = 0.01; macro.shadow.camera.far = 4;
    macro.shadow.bias = -0.0002; macro.shadow.radius = 3;
    st.scene.add(macro, macro.target);
    out.macro = macro;
  }
  pivot.updateMatrixWorld(true);
  out.W = (x, y, z) => die.group.localToWorld(vec(x, y, z));
  out.dieC = out.W(0, 0, 0);
  out.dieN = out.W(0, 0, 1).sub(out.dieC).normalize();
  out.dieUp = out.W(0, 1, 0).sub(out.dieC).normalize();
  if (out.macro) { out.macro.position.copy(out.W(-0.6, 0.5, 1.2)); out.macro.target.position.copy(out.dieC); out.macro.target.updateMatrixWorld(); }
  /** robot i's place in the rows: x along the die, z = row (die "down" is toward the front row) */
  out.place = (i, s) => {
    const row = Math.floor(i / HERO.per), k = i % HERO.per;
    s.x = (k - (HERO.per - 1) / 2) * HERO.gap; s.z = (row - 3) * HERO.rowGap; s.s = HERO.BS;
    return [row, k];
  };
  return out;
}

/** A generic play button (a triangle in a ring), as an overlay element. */
export function playIcon(overlay) {
  return overlay.el('<svg viewBox="0 0 100 100" width="230" height="230"><circle cx="50" cy="50" r="44" fill="rgba(15,12,11,0.55)" stroke="#f2ebdd" stroke-width="5"/><path d="M41 31 L71 50 L41 69 Z" fill="#e0502f"/></svg>', '');
}

// ---------------------------------------------------------------- the stadium: a crowd holding up the game picture
export const STAD = { n: 64, m: 36, BS: 0.022, sp: 0.017 };
/** 64 x 36 light robots on a dark floor, each with a tile; frames[k] = pixel colours of the game at road phase k/8. */
export function makeStadium(pal, { floorY = 0 } = {}) {
  const { n, m, BS, sp } = STAD;
  const group = new THREE.Group();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.MeshStandardMaterial({ map: radialTex('#16161b', '#0a0909', 512), roughness: 0.6, metalness: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = floorY;
  floor.receiveShadow = true;
  group.add(floor);
  const bots = makeBots(pal, n * m, { lod: 'low', tiles: true, shadow: false });
  bots.group.position.y = floorY;
  group.add(bots.group);
  const frames = Array.from({ length: 8 }, (_, k) => G.gamePixels(n, m, k));
  const R = rng(81);
  const jit = Array.from({ length: n * m }, () => [R() - 0.5, R() - 0.5, R()]);
  return {
    group, bots, frames, n, m, jit,
    /** grid place of robot i: column c (x), row r (z; row 0 is the top of the picture, the far side) */
    place(i, s) {
      const c = i % n, r = Math.floor(i / n);
      s.x = (c - (n - 1) / 2) * sp + jit[i][0] * 0.002; s.z = (r - (m - 1) / 2) * sp + jit[i][1] * 0.002; s.s = BS;
      return [c, r];
    },
    width: n * sp, depth: m * sp,
  };
}

// ---------------------------------------------------------------- a data-centre hall: rows of racks, lights on both faces
export function makeHall(pal, { rows = 7, perRow = 16, pitchX = 1.7, pitchZ = 0.66 } = {}) {
  const group = new THREE.Group();
  const N = rows * perRow;
  const racks = new THREE.InstancedMesh(new RoundedBoxGeometry(1.0, 2.0, 0.62, 2, 0.02),
    new THREE.MeshPhysicalMaterial({ color: col(pal.server), metalness: 0.6, roughness: 0.32, clearcoat: 0.5 }), N);
  racks.castShadow = racks.receiveShadow = true;
  const ledGeo = new THREE.PlaneGeometry(0.5, 0.035);
  const nLed = N * 2 * 14;
  const aGlow = new Float32Array(nLed);
  ledGeo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(aGlow, 1));
  const ledMat = new THREE.ShaderMaterial({
    uniforms: { uCol: { value: col(pal.core) } },
    vertexShader: 'attribute float aGlow; varying float vG; varying vec2 vUv; void main(){ vG = aGlow; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uCol; varying float vG; varying vec2 vUv; void main(){ float s = step(0.5, fract(vUv.x * 12.0)); gl_FragColor = vec4(uCol * (0.4 + 2.6 * vG) * (0.6 + 0.4 * s), 1.0); }',
    side: THREE.DoubleSide,
  });
  const leds = new THREE.InstancedMesh(ledGeo, ledMat, nLed);
  const m4 = new THREE.Matrix4();
  let k = 0;
  for (let r = 0; r < rows; r++) {
    for (let i = 0; i < perRow; i++) {
      const x = (r - (rows - 1) / 2) * pitchX, z = -i * pitchZ;
      m4.makeTranslation(x, 1.0, z);
      racks.setMatrixAt(r * perRow + i, m4);
      for (const sd of [-1, 1]) {
        for (let j = 0; j < 14; j++) {
          m4.makeRotationY(sd * Math.PI / 2);
          m4.setPosition(x + sd * 0.506, 0.15 + j * 0.13, z);
          leds.setMatrixAt(k++, m4);
        }
      }
    }
  }
  racks.frustumCulled = leds.frustumCulled = false;
  group.add(racks, leds);
  const R = rng(13);
  const ph = Array.from({ length: nLed }, () => [R(), 0.5 + R() * 2]);
  return {
    group, rows, perRow, pitchX, pitchZ,
    set(t, on) { for (let i = 0; i < nLed; i++) aGlow[i] = on * (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(6.28 * (t * ph[i][1] + ph[i][0])))); ledGeo.attributes.aGlow.needsUpdate = true; },
  };
}

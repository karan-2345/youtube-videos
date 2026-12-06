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
/** A small friendly robot: rounded body, a head with a glowing visor, two arms, two legs. Height about 1. */
function botParts() {
  const body = new RoundedBoxGeometry(0.42, 0.42, 0.3, 4, 0.12);
  body.translate(0, 0.42, 0);
  const head = new THREE.SphereGeometry(0.2, 24, 16);
  head.scale(1.15, 0.95, 1.0);
  head.translate(0, 0.83, 0);
  const visor = new THREE.SphereGeometry(0.206, 24, 12, Math.PI / 2 - 0.95, 1.9, 1.08, 0.66);   // a band across the face (+z)
  visor.scale(1.16, 0.96, 1.02);
  visor.translate(0, 0.83, 0.004);
  const arm = new THREE.CapsuleGeometry(0.055, 0.22, 4, 10);
  arm.translate(0, -0.13, 0);                                 // pivot at the shoulder
  const leg = new THREE.CapsuleGeometry(0.065, 0.12, 4, 10);
  leg.translate(0, -0.08, 0);
  const ant = new THREE.SphereGeometry(0.035, 10, 8);
  ant.translate(0, 1.06, 0);
  return { body, head, visor, arm, leg, ant };
}

/** n robots, instanced part by part. set(fn) places each: fn(i, out) fills out = {x, y, z, ry, s, arm, step, glow}. */
export function makeBots(pal, n, { visor = pal.core, shell = '#e9ecef' } = {}) {
  const P = botParts();
  const group = new THREE.Group();
  const shellMat = new THREE.MeshPhysicalMaterial({ color: col(shell), roughness: 0.32, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.12 });
  const darkMat = new THREE.MeshPhysicalMaterial({ color: col('#23262b'), roughness: 0.4, metalness: 0.3, clearcoat: 0.5 });
  const visorMat = new THREE.MeshStandardMaterial({ color: col('#0b0d10'), emissive: col(visor), emissiveIntensity: 2.2, roughness: 0.2 });
  const mk = (geo, mat, count) => { const m = new THREE.InstancedMesh(geo, mat, count); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; group.add(m); return m; };
  const body = mk(P.body, shellMat, n), head = mk(P.head, shellMat, n), vis = mk(P.visor, visorMat, n), ant = mk(P.ant, visorMat, n);
  const arms = mk(P.arm, darkMat, n * 2), legs = mk(P.leg, darkMat, n * 2);
  const vGlow = new Float32Array(n).fill(1);
  const m4 = new THREE.Matrix4(), base = new THREE.Matrix4(), part = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const S = new THREE.Vector3(), P0 = new THREE.Vector3();
  const st = { x: 0, y: 0, z: 0, ry: 0, s: 1, arm: 0, step: 0, glow: 1, hop: 0 };
  return {
    group, n, visorMat,
    set(fn) {
      for (let i = 0; i < n; i++) {
        st.x = st.y = st.z = st.ry = st.arm = st.step = st.hop = 0; st.s = 1; st.glow = 1;
        fn(i, st);
        const sc = Math.max(1e-4, st.s);
        q.setFromEuler(e.set(0, st.ry, 0));
        base.compose(P0.set(st.x, st.y + st.hop * sc, st.z), q, S.set(sc, sc, sc));
        body.setMatrixAt(i, base); head.setMatrixAt(i, base); vis.setMatrixAt(i, base); ant.setMatrixAt(i, base);
        for (const sd of [-1, 1]) {
          // arms swing from the shoulders; legs step
          part.makeRotationX(-st.arm * (sd > 0 ? 1 : 1) - (sd > 0 ? st.step : -st.step) * 0.6);
          part.setPosition(sd * 0.27, 0.58, 0);
          m4.multiplyMatrices(base, part);
          arms.setMatrixAt(2 * i + (sd > 0 ? 1 : 0), m4);
          part.makeRotationX((sd > 0 ? -st.step : st.step) * 0.5);
          part.setPosition(sd * 0.11, 0.2, 0);
          m4.multiplyMatrices(base, part);
          legs.setMatrixAt(2 * i + (sd > 0 ? 1 : 0), m4);
        }
        vGlow[i] = st.glow;
      }
      for (const m of [body, head, vis, ant, arms, legs]) m.instanceMatrix.needsUpdate = true;
    },
  };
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

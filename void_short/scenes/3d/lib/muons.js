// scenes/3d/lib/muons.js -- glowing particle tracks ("streaks"): one instanced draw call for thousands of them, every
// one a pure function of time (each has a start, an end, a start time, a speed, a tail; periodic over the video so
// the rain loops), drawn as screen-space ribbons a few pixels wide in HDR (so the glow pass picks them up), and a
// small spark where a muon stops in the stone.
//
//   rain(opts) -> list of streaks: muons from a spawn box, falling at a cos^2 zenith angle, marched through the
//                 stone (stoneAt) until their range runs out (or they reach the ground)
//   buildStreaks(list, opts) -> { mesh, through, sparks, U }
import * as THREE from 'three';
import { mulberry } from './common.js';
import { stoneAt } from './khufu.js';

/** Muons falling from a spawn box. range: exponential with mean `lambda` metres of stone, plus `pass` of them that
 *  go through anything. Returns [{a, b, t0, v, tail, stopped, room}] (room: the room index of the last void crossed). */
export function rain({ n = 2000, seed = 1, period = 60, box = [[-300, 260, -300], [300, 260, 300]], lambda = 40, pass = 0.12,
  v = 140, tail = 22, tilt = 1, spread = 1, color = [0.75, 0.95, 1.0], width = 2.2, step = 0.5, floor = 0, maxLen = 900,
  stone = stoneAt, times = null, split = null } = {}) {
  const r = mulberry(seed), out = [];
  for (let i = 0; i < n; i++) {
    const a = new THREE.Vector3(box[0][0] + r() * (box[1][0] - box[0][0]), box[0][1] + r() * (box[1][1] - box[0][1]), box[0][2] + r() * (box[1][2] - box[0][2]));
    const ct = Math.pow(r(), 1 / (4 * spread)), st = Math.sqrt(1 - ct * ct) * tilt, ph = r() * Math.PI * 2;
    const d = new THREE.Vector3(st * Math.cos(ph), -ct, st * Math.sin(ph)).normalize();
    const R = r() < pass ? 1e9 : -lambda * Math.log(1 - r() * 0.999);
    let acc = 0, s = 0, stopped = false;
    const p = a.clone();
    for (; s < maxLen; s += step) {
      p.copy(a).addScaledVector(d, s);
      if (p.y < floor) { stopped = true; break; }
      if (stone(p.x, p.y, p.z)) { acc += step; if (acc >= R) { stopped = true; break; } }
    }
    const t0 = times ? times[i] : r() * period;
    if (split) {
      // walk again and cut the path where it enters/leaves empty space inside the pyramid (split.inRoom(p))
      const vv = v * (0.85 + 0.3 * r()), br = 0.6 + 0.8 * r(), w = width * (0.75 + 0.5 * r());
      let s0 = 0, prev = null;
      const flush = (s1, inRoom, last) => {
        if (s1 - s0 < 1e-3) return;
        out.push({ a: a.clone().addScaledVector(d, s0), b: a.clone().addScaledVector(d, s1), t0: t0 + s0 / vv, v: vv, tail: Math.min(tail, s1 - s0 + tail),
          stopped: last && stopped, color: inRoom ? split.color : color, width: w * (inRoom ? 1.3 : 1), bright: br * (inRoom ? split.gain : 1) });
      };
      for (let q = 0; q <= s; q += step) {
        const pp = a.clone().addScaledVector(d, q), ir = split.inRoom(pp.x, pp.y, pp.z);
        if (prev !== null && ir !== prev) { flush(q, prev, false); s0 = q; }
        prev = ir;
      }
      flush(s, prev, true);
      continue;
    }
    out.push({ a, b: a.clone().addScaledVector(d, s), t0, v: v * (0.85 + 0.3 * r()), tail: tail * (0.8 + 0.4 * r()), stopped,
      color, width: width * (0.75 + 0.5 * r()), hold: 0, bright: 0.6 + 0.8 * r() });
  }
  return out;
}

const VS = `
  attribute vec3 aA, aB; attribute vec4 aT; attribute vec4 aC; attribute float aBr;
  uniform float uT, uPeriod, uScale, uOp, uThrough; uniform vec2 uRes;
  varying float vAlong; varying float vSide; varying vec3 vCol; varying float vA;
  void main(){
    float t0 = aT.x, v = aT.y, tail = aT.z, hold = aT.w;
    float tau = uPeriod > 0. ? mod(uT - t0, uPeriod) : uT - t0;
    vec3 ab = aB - aA; float L = length(ab); vec3 dir = ab / max(L, 1e-5);
    float run = tau * v;
    float sh = clamp(run, 0., L);
    float st = tail > 0. ? clamp(run - tail, 0., L) : 0.;
    float alive = step(0., tau) * step(st, L - 1e-3);
    if (tail <= 0.) alive = step(0., tau) * (1. - step(L / v + hold, tau));
    // the fade at the very end of a held line
    float fadeHold = tail <= 0. ? 1. - smoothstep(L / v + hold - 0.4, L / v + hold, tau) : 1.;
    vec3 P0 = aA + dir * st, P1 = aA + dir * sh;
    vec4 v0 = modelViewMatrix * vec4(P0, 1.), v1 = modelViewMatrix * vec4(P1, 1.);
    float nearZ = -0.15;
    if (v0.z > nearZ && v1.z > nearZ) alive = 0.;
    if (v0.z > nearZ) v0 = mix(v0, v1, (v0.z - nearZ) / (v0.z - v1.z));
    if (v1.z > nearZ) v1 = mix(v1, v0, (v1.z - nearZ) / (v1.z - v0.z));
    vec4 c0 = projectionMatrix * v0, c1 = projectionMatrix * v1;
    vec2 s0 = c0.xy / c0.w * uRes * .5, s1 = c1.xy / c1.w * uRes * .5;
    vec2 sd = s1 - s0; float sl = length(sd);
    vec2 nrm = sl > 1e-3 ? vec2(-sd.y, sd.x) / sl : vec2(1., 0.);
    float w = aC.w * uScale;
    vec4 c = mix(c0, c1, position.x);
    // extend the ribbon by half a width at both ends (round-ish caps) and keep it at least a dot long
    vec2 ext = (sl > 1e-3 ? sd / sl : vec2(0., 1.)) * w * (position.x - .5) * 1.0;
    c.xy += (nrm * position.y * w + ext) / (uRes * .5) * c.w;
    gl_Position = alive > 0.5 ? c : vec4(2., 2., 2., 1.);
    vAlong = position.x; vSide = position.y;
    // brighter at the head; a held line glows evenly
    vCol = aC.rgb * aBr;
    vA = uOp * fadeHold * (tail > 0. ? 1. : 0.7);
  }`;
const FS = `
  uniform float uThrough, uGain; varying float vAlong; varying float vSide; varying vec3 vCol; varying float vA;
  void main(){
    float across = exp(-vSide * vSide * 3.2);
    float along = mix(0.08, 1., pow(vAlong, 1.6));
    float core = exp(-vSide * vSide * 18.) * pow(vAlong, 3.) * 1.5;
    vec3 c = vCol * (across * along + core) * uGain * vA * uThrough;
    gl_FragColor = vec4(c, 1.);
  }`;

export function buildStreaks(list, { period = 0, gain = 3.0, scale = 1, depthTest = true, through = 0, ss = 1 } = {}) {
  const n = Math.max(1, list.length);
  const base = new THREE.PlaneGeometry(1, 2, 1, 1); base.translate(0.5, 0, 0);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index; g.setAttribute('position', base.attributes.position);
  const A = new Float32Array(n * 3), B = new Float32Array(n * 3), T = new Float32Array(n * 4), C = new Float32Array(n * 4), Br = new Float32Array(n);
  list.forEach((s, i) => {
    A.set([s.a.x, s.a.y, s.a.z], i * 3); B.set([s.b.x, s.b.y, s.b.z], i * 3);
    T.set([s.t0, s.v, s.tail, s.hold || 0], i * 4); C.set([...s.color, s.width], i * 4); Br[i] = s.bright ?? 1;
  });
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 3)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 3));
  g.setAttribute('aT', new THREE.InstancedBufferAttribute(T, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4));
  g.setAttribute('aBr', new THREE.InstancedBufferAttribute(Br, 1));
  g.instanceCount = list.length;
  const U = { uT: { value: 0 }, uPeriod: { value: period }, uScale: { value: scale }, uOp: { value: 1 }, uRes: { value: new THREE.Vector2(1080, 1920) },
    uThrough: { value: 1 }, uGain: { value: gain } };
  const mat = new THREE.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, depthTest,
    blending: THREE.AdditiveBlending });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 5;
  let thr = null;
  if (through > 0) {
    const U2 = { ...U, uThrough: { value: through } };
    const m2 = new THREE.ShaderMaterial({ uniforms: U2, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending });
    thr = new THREE.Mesh(g, m2); thr.frustumCulled = false; thr.renderOrder = 4;
    thr.userData.U = U2;
  }
  // sparks where a muon stops
  const stops = list.filter((s) => s.stopped && s.tail > 0);
  const sp = new Float32Array(Math.max(1, stops.length) * 3), st = new Float32Array(Math.max(1, stops.length) * 2);
  stops.forEach((s, i) => { sp.set([s.b.x, s.b.y, s.b.z], i * 3); st[i * 2] = s.t0 + s.a.distanceTo(s.b) / s.v; st[i * 2 + 1] = s.bright ?? 1; });
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aS', new THREE.BufferAttribute(st, 2));
  sg.setDrawRange(0, stops.length);
  const SU = { uT: U.uT, uPeriod: U.uPeriod, uOp: U.uOp, uScale: { value: scale * ss }, uGain: U.uGain, uCol: { value: new THREE.Color(1.0, 0.85, 0.6) } };
  const smat = new THREE.ShaderMaterial({
    uniforms: SU,
    vertexShader: `attribute vec2 aS; uniform float uT, uPeriod, uScale, uOp; varying float vA;
      void main(){
        float tau = uPeriod > 0. ? mod(uT - aS.x, uPeriod) : uT - aS.x;
        float life = step(0., tau) * (1. - smoothstep(0.0, 0.35, tau));
        vec4 mv = modelViewMatrix * vec4(position, 1.);
        gl_PointSize = life > 0.001 ? uScale * (6. + 10. * smoothstep(0., 0.12, tau)) : 0.;
        vA = life * aS.y * uOp;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uGain; varying float vA;
      void main(){ vec2 q = gl_PointCoord - .5; float r = dot(q, q) * 4.; if (r > 1.) discard;
        gl_FragColor = vec4(uCol * vA * uGain * 0.7 * (exp(-r * 5.) + 0.2 * (1. - r)), 1.); }`,
    transparent: true, depthWrite: false, depthTest, blending: THREE.AdditiveBlending,
  });
  const sparks = new THREE.Points(sg, smat); sparks.frustumCulled = false; sparks.renderOrder = 6;
  const group = new THREE.Group(); group.add(mesh); if (thr) group.add(thr); group.add(sparks);
  return {
    group, mesh, through: thr, sparks, U,
    set(t, { op = 1, scale: sc, gain: gn } = {}) {
      U.uT.value = t; U.uOp.value = op;
      if (sc !== undefined) { U.uScale.value = sc; SU.uScale.value = sc * ss; }
      if (gn !== undefined) U.uGain.value = gn;
      if (thr) { const u2 = thr.userData.U; u2.uT.value = t; u2.uOp.value = op; if (sc !== undefined) u2.uScale.value = sc; if (gn !== undefined) u2.uGain.value = gn; }
      group.visible = op > 0.001;
    },
  };
}

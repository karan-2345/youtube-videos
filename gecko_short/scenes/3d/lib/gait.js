// scenes/3d/lib/gait.js -- how the gecko moves, as pose states for gecko.pose() (surface frame: the surface is y = 0,
// +y points away from it). A trot (diagonal pairs), feet planted by inverse kinematics; a foot peels its toes up from
// the tips before it lifts and rolls them down after it lands; the body and tail swing in a travelling wave.
// The drop into hanging by one toe of the left hind foot, the swing, the free legs and tail dangling.
import * as THREE from 'three';
import { LEGS } from './gecko.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2;
const yawQ = (psi) => new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), psi);
export const heading = (psi) => V(Math.cos(psi), 0, -Math.sin(psi));
export const LF = 0, RF = 1, LH = 2, RH = 3;
export const OFFSETS = [0, 0.5, 0.5, 0];                      // trot: LF with RH, RF with LH

export function makeGait(g, { stride = 0.36, duty = 0.64, lift = 0.05, height = null } = {}) {
  const rootRest = g.BONES[g.ROOT].rest.clone();
  const H0 = height ?? rootRest.y;
  const OFF = LEGS.map((L) => L.P.clone().sub(rootRest).setY(L.P.y));   // palm offsets in the body frame (y absolute)
  const poleOf = (L, q, rp) => L.S.clone().sub(rootRest).add(V(L.front ? -0.15 : 0.2, 0.5, L.side * 0.7)).applyQuaternion(q).add(rp);

  /** Where foot i is planted for stance number n, on a path {p(d), psi(d)}. */
  function plant(i, n, path) {
    const dm = (n + duty / 2 - OFFSETS[i]) * stride, at = path(dm);
    const off = OFF[i].clone(); const y = off.y; off.y = 0;
    const P = off.applyQuaternion(yawQ(at.psi)).add(at.p); P.y = y;
    return { P, psi: at.psi };
  }
  /**
   * A walking pose at path distance d (and the time t, for small breathing motions).
   * opts: { amp (body wave 0..1), freeze: [bool x4] feet that stay where they are, curlBoost }
   */
  function walk(d, path, t, opts = {}) {
    const at = path(d), q = yawQ(at.psi), c = d / stride, amp = opts.amp ?? 1;
    const legs = [], feet = [];
    for (let i = 0; i < 4; i++) {
      const f = c + OFFSETS[i], n = Math.floor(f), fr = f - n;
      let P, Q, curl, lifted = 0;
      if (fr < duty) {
        const pl = plant(i, n, path); P = pl.P; Q = yawQ(pl.psi);
        curl = sstep(duty - 0.12, duty, fr) * (opts.peelMax ?? 0.55);   // peel starts before the foot lifts
      } else {
        const u = (fr - duty) / (1 - duty), a = plant(i, n, path), b = plant(i, n + 1, path);
        const e = sstep(0.12, 0.92, u);
        P = a.P.clone().lerp(b.P, e); lifted = Math.sin(Math.PI * sstep(0.05, 0.95, u));
        P.y += lift * lifted;
        Q = yawQ(a.psi + (b.psi - a.psi) * e);
        const pm = opts.peelMax ?? 0.55;
        curl = pm + (1 - pm) * sstep(0.0, 0.25, u) - 1.0 * sstep(0.7, 0.98, u);   // curled in the air, unrolls to land
        curl = Math.max(0, curl);
      }
      feet.push({ P, Q, curl, lifted, fr });
    }
    const root = { pos: at.p.clone().add(V(0, H0 + 0.006 * Math.sin(TAU * c * 2) * amp, 0)), quat: q.clone() };
    root.quat.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0.03 * Math.sin(TAU * c) * amp, 0.10 * Math.sin(TAU * c) * amp, 0)));
    const spine = [], tail = [];
    for (let k = 0; k < 6; k++) spine.push(amp * (k < 4 ? -0.07 * Math.sin(TAU * c + 0.3 * k) : 0.09 * Math.sin(TAU * c + 0.4)) + (opts.look?.[k] ?? 0));
    for (let k = 0; k < 9; k++) tail.push([amp * (0.05 + 0.03 * k) * Math.sin(TAU * c - 0.55 * k - 1.2) + 0.02 * Math.sin(t * 0.9 + k * 0.4), 0.015 * k * 0]);
    const pitch = [0, 0, 0, 0, opts.neckPitch ?? 0, opts.headPitch ?? 0];
    for (let i = 0; i < 4; i++) {
      const L = LEGS[i];
      legs.push({ P: feet[i].P, Q: feet[i].Q, pole: poleOf(L, root.quat, root.pos), curl: Array(5).fill(feet[i].curl) });
    }
    return { root, spine, pitch, tail, legs, feet, psi: at.psi, c };
  }
  return { walk, plant, OFF, H0, stride, duty, poleOf, rootRest };
}

/** A straight path from p0 along heading psi (d in model units). */
export function straightPath(p0, psi) {
  const h = heading(psi);
  return (d) => ({ p: p0.clone().addScaledVector(h, d), psi });
}

/**
 * Hanging by one toe of one foot (default: toe III of the left front foot), like a climber hanging by one finger.
 * From a standing pose `stand` (a walk() state at rest) the other feet let go (rel[k] 0..1, in leg order without the
 * hanging leg: the toes peel, then the foot leaves) and the body falls about the wrist and swings as a damped
 * pendulum (x = seconds since the fall began, < 0 before it): head up, body and tail dangling.
 */
const FREE_CURL = Number(new URLSearchParams(location.search).get('fc') ?? 0.35);
export function makeHang(g, gait, { leg = LF, toe = 2, lean = 0.22, turn = -0.55, beta = 1.0, period = 0.84 } = {}) {
  const L4 = LEGS[leg], T = L4.toes[toe], rootRest = gait.rootRest;
  const girdle = L4.S.clone().sub(rootRest);
  const reach = L4.a + L4.b;
  const others = [0, 1, 2, 3].filter((i) => i !== leg);
  const Z = V(0, 0, 1);
  // amplitude envelope: strong damping in the first second (the gecko stiffens), then a slow fade
  const env = (x) => Math.exp(-0.11 * x - 2.0 * 0.55 * (1 - Math.exp(-x / 0.55)));
  function hang({ stand, x, rel = [1, 1, 1], t = 0, look = 0, neck = 0, tilt = 0, headRoll = 0 }) {
    const u = sstep(-0.18, 0.05, x);                         // the palm rocks onto the one toe just before the fall
    const P0 = stand.legs[leg].P, Qflat = stand.legs[leg].Q;
    const B4 = T.B.clone().sub(L4.P).applyQuaternion(Qflat).add(P0);
    const b = beta * u;
    const aw = T.axis.clone().applyQuaternion(Qflat);
    const Rt = new THREE.Quaternion().setFromAxisAngle(aw, -b);
    const Qf = Rt.clone().multiply(Qflat);
    const Pf = P0.clone().sub(B4).applyQuaternion(Rt).add(B4);
    const Wt = L4.wristFromPalm.clone().applyQuaternion(Qf).add(Pf);
    // the hanging rest: head up (toward the surface, -y), leaning `lean` forward, turned `turn` about the vertical
    const q0 = stand.root.quat.clone();
    const q1 = yawQ(stand.psi + turn).multiply(new THREE.Quaternion().setFromAxisAngle(Z, -Math.PI / 2 + lean));
    const H1 = Wt.clone().add(V(0, reach * 0.93, 0));
    const r1 = H1.clone().sub(girdle.clone().applyQuaternion(q1)).sub(Wt);    // root relative to the wrist, hanging
    // the fall: the rotation from hanging to standing is one axis-angle; the pendulum swings about that axis
    const dq = q0.clone().multiply(q1.clone().invert());
    if (dq.w < 0) { dq.x = -dq.x; dq.y = -dq.y; dq.z = -dq.z; dq.w = -dq.w; }
    const th0 = 2 * Math.acos(Math.min(1, dq.w)), sn = Math.sqrt(Math.max(1e-12, 1 - dq.w * dq.w));
    const ax = V(dq.x / sn, dq.y / sn, dq.z / sn);
    const xx = Math.max(0, x), w = 2 * Math.PI / period;
    const th = x <= 0 ? th0 : th0 * env(xx) * Math.cos(w * xx);
    const R = new THREE.Quaternion().setFromAxisAngle(ax, th);
    const twist = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), (0.18 * Math.sin(0.83 * t) + 0.1 * Math.sin(1.37 * t + 1)) * sstep(0, 2, xx) + tilt);
    const quat = twist.clone().multiply(R).multiply(q1);
    const pos = Wt.clone().add(r1.clone().applyQuaternion(twist.clone().multiply(R)));
    // before and at the start of the fall the shoulder is where the standing pose has it; blend out over 0.35 s
    const root0 = stand.root.pos.clone();
    const startPos = Wt.clone().add(r1.clone().applyQuaternion(dq));
    pos.add(root0.sub(startPos).multiplyScalar(1 - sstep(0, 0.35, x)));
    const root = { pos, quat };
    const e = sstep(0, 0.4, x);                                 // how much the body has taken up the hanging pose
    const legs = [];
    for (let i = 0; i < 4; i++) {
      const L = LEGS[i];
      if (i === leg) {
        const curl = [0, 0, 0, 0, 0].map((c, k) => (k === toe ? 0 : FREE_CURL) * sstep(-0.25, 0.1, x));
        const flex = [0, 0, 0, 0, 0]; flex[toe] = b;
        legs.push({ P: Pf, Q: Qf, pole: gait.poleOf(L, root.quat, root.pos), curl, flex });
        continue;
      }
      const r = rel[others.indexOf(i)];
      const st = stand.legs[i];
      // dangling: from the shoulder or hip, between the rest direction and straight down, paddling slowly
      const Sw = L.S.clone().sub(rootRest).applyQuaternion(root.quat).add(root.pos);
      const rd = L.P.clone().sub(L.S).applyQuaternion(root.quat).normalize();
      const dir = rd.lerp(V(0, 1, 0), L.front ? 0.45 : 0.55).normalize();
      const pad = V(Math.sin(t * 2.1 + i), Math.sin(t * 1.6 + i * 2), Math.sin(t * 1.8 + i)).multiplyScalar(0.022);
      const Pd = Sw.clone().addScaledVector(dir, 0.8 * (L.a + L.b + 0.05)).add(pad);
      const Qd = root.quat.clone().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, L.front ? 0.5 : -0.4)));
      const k = sstep(0.25, 1, r);
      const P = st.P.clone().lerp(Pd, k); P.y += 0.03 * Math.sin(Math.PI * k);
      legs.push({ P, Q: st.Q.clone().slerp(Qd, k), pole: gait.poleOf(L, root.quat, root.pos), curl: Array(5).fill(0.8 * sstep(0, 0.3, r)) });
    }
    const spine = [0, 0, 0, 0, look * 0.6, look * 0.5].map((v, k) => v + (stand.spine?.[k] ?? 0) * (1 - e));
    const pitch = [0, 0, 0.03, 0.05, (0.22 + neck) * e, (0.12 + neck * 0.5) * e];
    // the tail hangs, curling gently at the tip, and lags the swing
    const lag = x > 0 ? -th0 * env(xx) * Math.sin(w * xx) * 0.25 : 0;
    const tail = Array.from({ length: 9 }, (_, k) => [
      (0.05 * Math.sin(t * 1.05 - k * 0.5) + lag * 0.4) * e + (stand.tail?.[k]?.[0] ?? 0) * (1 - e),
      (k > 5 ? -0.12 * (k - 5) : 0.02) * e + lag * e,
    ]);
    const roll = [0, 0, 0, 0, headRoll * 0.5 * e, headRoll * 0.5 * e];
    return { root, spine, pitch, roll, tail, legs, wrist: Wt, pad: B4.clone().addScaledVector(T.dir.clone().applyQuaternion(Qflat), T.len * 0.45), theta: th };
  }
  hang.leg = leg; hang.toe = toe;
  return hang;
}

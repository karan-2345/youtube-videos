// scenes/3d/lib/acting.js -- who is in the film (invented faces) and how they sit, hang, hold on and kick. Everything is in the jet's
// coordinates (jet.js): x to port, y up, z forward, cm. Each function gives a pose for Crew.pose at time t.
import * as THREE from 'three';
import { roofY } from './jet.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const CAST = {
  pilot: { role: 'pilot', face: { iris: '#4a5c66', hair: '#241c18', brow: '#40322a', oil: 1.0 } },
  steward: { role: 'steward', roll: true, tie: '#9c0f1a', boards: 0, face: { iris: '#4b3a24', hair: '#43352a', oil: 1.05, hairLen: 1.12, tint: '#fff4ee' } },
  copilot: { role: 'copilot', boards: 3, face: { iris: '#5a3a22', hair: '#120e0c' } },
  mechanic: { role: 'mechanic', roll: true, tie: null, boards: 0, shirt: '#3d444c', trousers: '#3d444c', face: { iris: '#51606a', hair: '#6d6a68', brow: '#4a4542', oil: 0.9, hairLen: 0.5, hairFade: 0.75, scalp: 0.45 } },
};
export const ID = { pilot: { age_capt: 1.5 }, steward: { age_crew: 1.6 }, copilot: { age_crew: -0.7, age_capt: 0.5 }, mechanic: { age_mech: 1.35 } };
const both = (o) => { const r = {}; for (const [k, v] of Object.entries(o)) { if (k.endsWith('*')) { r[k.slice(0, -1) + 'Left'] = v; r[k.slice(0, -1) + 'Right'] = v; } else r[k] = v; } return r; };
export const face = (who, w = {}, o = {}) => ({ ...o, w: { ...ID[who], ...both(w) } });
export const basis = (up, front) => { const y = up.clone().normalize(), z = front.clone().addScaledVector(y, -front.dot(y)).normalize(), x = V().crossVectors(y, z); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); };
/** a smooth, never repeating wobble in -1..1 */
export const wob = (t, f, s = 0) => 0.55 * Math.sin(t * f * 6.283 + s) + 0.30 * Math.sin(t * f * 11.9 + s * 2.3 + 1.1) + 0.15 * Math.sin(t * f * 19.7 + s * 3.1 + 0.4);

/** in the captain's seat, hands on the wheel */
export function seated(t, { look = {}, w = {}, x = 50, lean = 0, who = 'pilot', gust = null, wind = 0, wheel = 0 } = {}) {
  const b = 0.4 * Math.sin(t * 1.5); return { t, wind, root: { p: V(x, 1, -4), q: basis(V(0, 1, -0.10), V(0, 0.10, 1)) }, spine: [0.10 + lean, 0, 0],
    armL: { to: V(x + 20.5, 19 + wheel * 5, 37 + b * 0.2), pole: V(0.6, -1, -0.5), fingers: V(-0.35, 0.40, 0.85), palm: V(-0.85, -0.35, -0.2), shape: 'grip', k: 1.0 }, armR: { to: V(x - 20.5, 19 - wheel * 5, 37 + b * 0.2), pole: V(-0.6, -1, -0.5), fingers: V(0.35, 0.40, 0.85), palm: V(0.85, -0.35, -0.2), shape: 'grip', k: 1.0 },
    legL: { to: V(x + 15, -46, 62), pole: V(0.25, 1, 0.3), foot: V(0.1, 0.25, 1) }, legR: { to: V(x - 13, -46, 60), pole: V(-0.2, 1, 0.3), foot: V(-0.1, 0.25, 1) }, face: face(who, { 'eyeWide*': 0.18, ...w }, { ...look, gust }) };
}
export const copilotFly = (t, o = {}) => seated(t, { x: -50, who: 'copilot', wheel: 0.12 * Math.sin(t * 2.1), ...o });

const onRoof = (x, z, h) => V(x, roofY(x, z) + h, z);
const PN = V(0.319, 0.682, 0.658).normalize();            // out of the left windscreen's opening
/** bent back out of the window, lying on the roof, the wind running from his feet to his head.
 *  k: how violent; slip: cm further out; legs: { kick: 0..1 }; limp: 0..1 (unconscious) */
export function outside(t, { k = 1, slip = 0, kick = 0, limp = 0, w = {}, look = {}, cold = 0 } = {}) {
  const j = (f, s, a) => wob(t, f, s) * a * k, u = V(-0.10, 0.85, -0.75), p = V(29 + j(1.7, 1, 0.8), 113.6, 62.5).addScaledVector(u.clone().normalize(), slip).addScaledVector(PN, 0.5 + j(2.3, 2, 0.6)), q = basis(u, PN.clone().add(V(j(1.3, 3, 0.05) - 0.10, 0, 0)));
  const fl = 1 - limp * 0.55, foot = (s) => { const c = kick * Math.max(0, Math.sin(t * 17 + s * 1.6)); return V(s > 0 ? 47 : 27, 19 + slip * 0.6 + 24 * c, 54 + j(2, s, 1) + 19 * c * (s > 0 ? 1 : 0.7)); };
  return { t, wind: 1.15 * k, puff: 1.0, root: { p, q }, spine: [-0.585 + j(1.9, 4, 0.025), j(1.1, 5, 0.06), j(1.4, 6, 0.06) + 0.05],
    armL: { to: onRoof(74 + j(2.2, 7, 9) * fl, -46 + j(1.9, 9, 9) * fl, 9 + (6 + j(2.6, 8, 9)) * fl), pole: V(0.6, -1, 0), fingers: V(0.25 + j(2.4, 10, 0.3), 0.3 + j(2.9, 11, 0.4), -1), palm: V(0.2, 1, 0.3), shape: 'open', k: 0.35 + 0.3 * wob(t, 2.3, 12), clav: [0, 0, 0.30] },
    armR: { to: onRoof(-20 + j(2.4, 13, 7) * fl, -40 + j(1.8, 15, 7) * fl, 7 + (4 + j(2.1, 14, 6)) * fl), pole: V(-0.6, -1, 0), fingers: V(0.05 + j(2.2, 16, 0.3), 0.15 + j(2.7, 17, 0.35), -1), palm: V(-0.2, 0.9, 0.3), shape: 'rest', k: 0.6 + 0.3 * wob(t, 2.6, 18), clav: [0, 0, 0.30] },
    legL: { to: foot(1), pole: V(0.25, 0.25, 1), foot: V(0.15, -0.55, 0.9) }, legR: { to: foot(-1), pole: V(-0.15, 0.25, 1), foot: V(-0.1, -0.6, 0.8) }, tie: { wind: 1, dir: V(0.85, 0.30, -0.80), up: V(-0.1, 1, 0.2), wave: 1.0 },
    face: face('pilot', w, { pitch: 0.42 - 0.34 * limp + j(2.4, 19, 0.05), yaw: 0.10 + j(1.7, 20, 0.07), roll: j(1.5, 21, 0.06), ...look, gust: { d: V(0, 0.92, -0.35), a: k, t } }) };
}

/** standing in front of the captain's seat (it has slid back), holding on to the legs that hang in from the window */
export function holder(t, { k = 1, w = {}, look = {}, pull = 0, dx = 0, shape = 'grip', g = 0.62 } = {}) {
  const j = (f, s, a) => wob(t, f, s) * a * k; return { t, wind: 0.55 * k, puff: 0.3, root: { p: V(36 + dx, 33 + j(1.2, 1, 0.8), 2 - pull * 5), q: basis(V(-0.20, 0.91, 0.34), V(-0.02, -0.34, 0.93)) }, spine: [0.26 + j(1.6, 2, 0.03), -0.05, 0.16],
    armL: { to: V(57.5, 66 + j(1.9, 3, 1.0), 68.5), pole: V(1, -0.6, -0.1), fingers: V(-0.80, 0.15, 0.60), palm: V(-0.60, -0.1, -0.8), shape, k: g, clav: [0, -0.2, 0.1] }, armR: { to: V(10.2, 57 + j(1.9, 3, 1.0), 50.5), pole: V(-1, -0.7, -0.2), fingers: V(0.24, 0.16, 0.95), palm: V(0.96, 0.0, -0.25), shape, k: g * 0.95, clav: [0, 0.2, 0.1] },
    legL: { to: V(58, -46, -4), pole: V(0.15, 0.1, 1), foot: V(0.2, 0, 1) }, legR: { to: V(33, -46, 12), pole: V(-0.15, 0.1, 1), foot: V(-0.1, 0, 1) }, tie: { wind: 0.0 },
    face: face('steward', { 'eyeSquint*': 0.35, 'browDown*': 0.35, browInnerUp: 0.4, jawOpen: 0.18, 'mouthFrown*': 0.4, ...w }, { pitch: -0.30 + j(1.4, 5, 0.03), yaw: 0.10, ...look, gust: { d: V(0.1, 0.25, 1), a: 0.7 * k, t, skin: 0.25 } }) };
}

/** a pose between two poses */
export function mix(a, b, k) {
  if (a == null || b == null) return (k < 0.5 ? a : b) ?? a ?? b; if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * k; if (a.isVector3) return a.clone().lerp(b, k); if (a.isQuaternion) return a.clone().slerp(b, k); if (Array.isArray(a)) return a.map((v, i) => mix(v, b[i], k)); if (typeof a !== 'object') return k < 0.5 ? a : b;
  const o = {}; for (const q of new Set([...Object.keys(a), ...Object.keys(b)])) o[q] = a[q] !== undefined && b[q] !== undefined ? mix(a[q], b[q], k) : (typeof (a[q] ?? b[q]) === 'number' ? (a[q] !== undefined ? a[q] * (1 - k) : b[q] * k) : a[q] ?? b[q]); return o;
}
/** out of the seat, head first through the window, then bent back over the roof: k 0 (seated) .. 1 (outside) */
export function pulled(t, k, o = {}) {
  const S = seated(t, { w: { 'eyeWide*': 0.9, jawOpen: 0.5, browInnerUp: 0.8 }, gust: { d: V(0, 0.5, 1), a: 0.9, t } }), O = outside(t, { w: { 'eyeWide*': 0.9, jawOpen: 0.55, browInnerUp: 0.8 }, ...o }); S.wind = 1.0; S.tie = { wind: 1, dir: V(-0.2, 0.55, 0.8), up: V(0, 1, 0), wave: 0.7 };
  const M = { ...S, wind: 1.3, root: { p: V(41, 46, 27), q: basis(V(-0.16, 0.66, 0.74), V(-0.05, -0.74, 0.66)) }, spine: [0.02, 0, 0], armL: { ...O.armL, to: V(60, 78, 92), fingers: V(0.1, 0.5, 0.8), palm: V(0, -0.8, 0.5) }, armR: { ...O.armR, to: V(6, 72, 88), fingers: V(-0.1, 0.5, 0.8), palm: V(0, -0.8, 0.5) }, legL: { ...S.legL, to: V(60, -22, 30), foot: V(0.1, -0.5, 0.8) }, legR: { ...S.legR, to: V(36, -26, 34), foot: V(-0.1, -0.5, 0.8) } };
  const E = { ...M, root: { p: V(33, 88, 58), q: basis(V(-0.10, 0.97, 0.22), V(0.1, -0.05, 1)) }, spine: [-0.1, 0, 0], armL: { ...O.armL, to: V(70, 165, 40) }, armR: { ...O.armR, to: V(-10, 165, 40) }, legL: { ...O.legL, to: V(52, 4, 44) }, legR: { ...O.legR, to: V(32, 2, 46) }, tie: O.tie };
  const seg = (a, b, x) => mix(a, b, x * x * (3 - 2 * x)); return k < 0.38 ? seg(S, M, k / 0.38) : k < 0.68 ? mix(M, E, (k - 0.38) / 0.30) : seg(E, O, (k - 0.68) / 0.32);
}
/** the steward runs in from the cabin along a line; d: cm still to go */
export function running(t, x, z, { v = 1, w = {}, look = {} } = {}) {
  const ph = z / 62 * Math.PI, y = 36 + 4 * Math.abs(Math.sin(ph)) * v, leg = (s) => { const a = ph + (s > 0 ? 0 : Math.PI), sw = Math.cos(a), up = Math.max(0, Math.sin(a)); return { to: V(x + 10 * s, -46 + 34 * up * v, z + 8 + 46 * sw * v), pole: V(0.05 * s, 0.1, 1), foot: V(0.05 * s, -0.3 + 0.5 * sw, 1) }; }, arm = (s) => { const sw = -Math.cos(ph + (s > 0 ? 0 : Math.PI)); return { to: V(x + 24 * s, y + 24 + 14 * Math.max(0, sw), z + 12 + 26 * sw * v), pole: V(0.5 * s, -0.4, -1), fingers: V(-0.2 * s, 0.35, 0.9), palm: V(-s, 0, 0.1), shape: 'rest', k: 1.6 }; };
  return { t, wind: 0.8, puff: 0.4, root: { p: V(x, y, z), q: basis(V(0.03 * Math.sin(ph), 1, 0.30 * v), V(0.10 * Math.cos(ph), 0, 1)) }, spine: [0.10, 0.18 * Math.cos(ph) * v, 0], armL: arm(1), armR: arm(-1), legL: leg(1), legR: leg(-1), tie: { wind: 1, dir: V(0.25, 0.25, 1), up: V(0, 1, 0), wave: 0.6 }, face: face('steward', { 'eyeWide*': 0.7, browInnerUp: 0.7, jawOpen: 0.42, ...w }, { ...look, gust: { d: V(0, 0.2, 1), a: 0.5, t, skin: 0.2 } }) };
}
/** at the windscreen from outside, on the stand, stretching (the screwdriver in the right hand) */
export function fitting(t) {
  const c = V(37, 74, 99); return { t, wind: 0, puff: 0.15, root: { p: V(98, 47, 146), q: basis(V(-0.26, 0.94, -0.20), V(-0.74, -0.22, -0.66)) }, spine: [0.30, 0.05, 0], armR: { to: V(62, 80, 122).add(V(0, 0.3 * Math.sin(t * 9), 0)), pole: V(0.3, -1, 0.5), fingers: V(-0.72, 0.05, -0.62), palm: V(-0.30, -0.80, 0.4), shape: 'grip', k: 1.05 }, armL: { to: V(78, 66, 92), pole: V(0.6, -1, 0.2), fingers: V(-0.75, 0.30, -0.35), palm: V(-0.45, -0.40, -0.8), shape: 'open', k: 0.7 },
    legL: { to: V(116, -37, 140), pole: V(-0.7, 0.1, -0.5), foot: V(-0.8, 0, -0.55) }, legR: { to: V(134, -37, 172), pole: V(-0.7, 0.1, -0.5), foot: V(-0.8, 0, -0.55) }, face: face('mechanic', { 'eyeSquint*': 0.55, 'browDown*': 0.35, mouthPucker: 0.1 }, { pitch: 0.22, yaw: 0.05, gy: -0.15 }) }; void c;
}
/** standing (feet on y0) with a bolt in each hand, held up side by side to the light */
export function comparing(t, p, y0, { up = 1, w = {}, look = {} } = {}) {
  const b = 0.25 * Math.sin(t * 1.7), y = y0 + 94.5, hx = 6.6, hy = y + 45 * up + b, hz = p.z + 30; return { t, wind: 0, puff: 0.15, root: { p: V(p.x, y, p.z), q: basis(V(0, 1, 0.02), V(0, 0, 1)) }, spine: [0.10, 0, 0], armL: { to: V(p.x + 8.5, hy - 9, hz - 3), pole: V(0.8, -1, -0.4), fingers: V(-0.96, 0.06, 0.24), palm: V(0.05, 0.90, 0.42), shape: 'cup', k: 1.0 }, armR: { to: V(p.x - 19, hy - 38, hz - 12), pole: V(-1, -0.4, -0.6), fingers: V(0.35, -0.30, 0.88), palm: V(0.9, -0.2, -0.3), shape: 'rest', k: 1.0 },
    legL: { to: V(p.x + 11, y0 + 9, p.z), pole: V(0.1, 0.1, 1), foot: V(0.15, 0, 1) }, legR: { to: V(p.x - 11, y0 + 9, p.z + 2), pole: V(-0.1, 0.1, 1), foot: V(-0.15, 0, 1) }, face: face('mechanic', { 'eyeSquint*': 0.75, 'browDown*': 0.45, mouthPressLeft: 0.4, mouthPressRight: 0.4, ...w }, { pitch: 0.24, ...look }) };
}

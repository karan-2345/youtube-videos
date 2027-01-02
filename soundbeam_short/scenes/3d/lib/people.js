// scenes/3d/lib/people.js -- the guests of a small party (invented faces): Ana hears the music, nobody else does. Units: cm, floor at y = 0.
//   const P = await buildPeople(); const a = P.make('ana'); a.stand(t, { ... })
import * as THREE from 'three';
import { loadHuman, loadHand } from './human.js';
import { loadCrew, Crew } from './crew.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z);
const FLOOR = 82.64;

export const CAST = {
  ana: { base: '/assets/woman/', id: {}, wear: 'jumper', shirt: '#d9d2c5', trousers: '#3b4048', shoes: '#5d564c', socks: '#8d877c', scale: 0.945, face: { iris: '#4d3a26', hair: '#3b2518', brow: '#4a3426', oil: 1.05, fold: 0.45, hairSpec: 0.62 } },
  ben: { base: '/assets/man/', head: '/assets/human/', id: { age_crew: 1.5 }, wear: 'shirt', roll: true, shirt: '#7c8a97', trousers: '#4a4640', shoes: '#4a3a2d', scale: 1.02, face: { iris: '#5a4a34', hair: '#43352a', brow: '#4a392d', oil: 1.0, tint: '#fff4ee', hairLen: 1.1, tee: '#4b535b', neck: 61.5, fold: 0.8 } },
  carl: { base: '/assets/man/', head: '/assets/human/', id: { age_capt: 1.0, age_mech: 0.45 }, wear: 'jumper', shirt: '#54565a', trousers: '#5a5750', shoes: '#26241f', scale: 1.0, face: { iris: '#4a5c66', hair: '#57504a', brow: '#4a423c', oil: 0.95, hairLen: 0.9, fold: 0.9 } },
};
Object.assign(CAST, { // the other guests: quiet clothes, so that Ana's cream jumper is the brightest thing in the room
  mia: { base: '/assets/woman/', id: { age_mia: 1 }, wear: 'shirt', shirt: '#7b766d', trousers: '#33363b', shoes: '#4a4037', socks: '#33363b', scale: 0.955, face: { iris: '#2e2018', hair: '#17110e', brow: '#1d1512', tint: '#a37a60', oil: 0.95, fold: 0.4, hairSet: 'hairB', hairKeep: 0.55, hairSpec: 0.36, tee: '#8d877b', neck: 61.5 } },
  zoe: { base: '/assets/woman/', id: { age_zoe: 1 }, wear: 'jumper', shirt: '#7d7568', trousers: '#41454b', shoes: '#3b352e', socks: '#5b564e', scale: 0.93, face: { iris: '#3c4a3e', hair: '#5f452f', brow: '#54402e', oil: 1.0, fold: 0.45, hairKeep: 0.5, hairSpec: 0.34 } },
  dan: { base: '/assets/man/', head: '/assets/human/', id: { age_mech: 1.05 }, wear: 'shirt', roll: true, shirt: '#a29a8b', trousers: '#3a3d42', shoes: '#2d2621', scale: 1.035, face: { iris: '#3a2a1c', hair: '#1d1714', brow: '#221a16', tint: '#c49a7c', oil: 0.95, tee: '#6e6a62', neck: 61.5, fold: 0.8, hairLen: 0.9 } },
  eli: { base: '/assets/man/', head: '/assets/human/', id: { age_capt: -0.35, age_crew: -0.35 }, wear: 'jumper', shirt: '#6b675f', trousers: '#4b4841', shoes: '#4a3a2d', scale: 0.985, face: { iris: '#4d5a50', hair: '#6b5138', brow: '#5c4633', oil: 1.0, tint: '#fff1e8', fold: 0.6, hairLen: 1.15 } },
  gus: { base: '/assets/man/', head: '/assets/human/', id: { age_crew: 0.7, age_mech: 0.4 }, wear: 'shirt', shirt: '#606164', trousers: '#5a564e', shoes: '#26241f', scale: 1.01, face: { iris: '#4a3a2a', hair: '#2b211b', brow: '#2b211b', tint: '#e2bda2', oil: 0.95, tee: '#3a3e42', neck: 61.5, fold: 0.7 } },
  ivy: { base: '/assets/woman/', id: { age_zoe: 0.35, age_mia: 0.35 }, wear: 'shirt', shirt: '#b4ab9c', trousers: '#2f3338', shoes: '#4a4037', socks: '#2f3338', scale: 0.94, face: { iris: '#5a4a34', hair: '#4a2f20', brow: '#46301f', tint: '#ecc9b0', oil: 1.0, fold: 0.4, hairSet: 'hairB', hairKeep: 0.55, hairSpec: 0.36, tee: '#6f6a61', neck: 61.5 } },
});
CAST.ben.shirt = '#8b877f';
export const both = (k, a) => ({ [k + 'Left']: a, [k + 'Right']: a });
export const add = (...L) => { const o = {}; for (const l of L) for (const k in l) o[k] = (o[k] || 0) + l[k]; return o; };
/** moods as mixes of face muscles */
export const MOOD = {
  calm: add(both('mouthSmile', 0.10), { browInnerUp: 0.08 }),
  bliss: add(both('mouthSmile', 0.85), both('cheekSquint', 0.55), both('browOuterUp', 0.25), { browInnerUp: 0.45 }, both('mouthStretch', 0.10)),
  joy: add(both('mouthSmile', 0.88), both('mouthStretch', 0.26), both('mouthUpperUp', 0.58), both('cheekSquint', 0.75), both('eyeSquint', 0.32), both('browOuterUp', 0.24), { mouthRollUpper: 0.18, browInnerUp: 0.20, jawOpen: 0.06 }),
  puzzled: add(both('browDown', 0.45), { browInnerUp: 0.55, browOuterUpLeft: 0.75, browDownRight: 0.35 }, both('mouthFrown', 0.35), both('mouthPress', 0.30), both('eyeSquint', 0.25)),
  strain: add(both('browDown', 0.75), both('eyeSquint', 0.65), { browInnerUp: 0.30, jawOpen: 0.05 }, both('mouthStretch', 0.20), both('noseSneer', 0.15)),
  surprise: add({ browInnerUp: 0.85, jawOpen: 0.17 }, both('browOuterUp', 0.80), both('eyeWide', 0.75)),
  blank: add({ browInnerUp: 0.30 }, both('browOuterUp', 0.35), both('eyeWide', 0.30), both('mouthPress', 0.35)),
  shrug: add({ browInnerUp: 0.55, mouthShrugUpper: 0.55 }, both('browOuterUp', 0.65), both('mouthFrown', 0.75), both('mouthPress', 0.30)),
  think: add({ browInnerUp: 0.35 }, both('browDown', 0.20), both('mouthSmile', 0.25), both('mouthPress', 0.35)),
};
export const mood = (o) => { const w = {}; for (const m in o) if (o[m] > 1e-4) for (const k in MOOD[m]) w[k] = (w[k] || 0) + MOOD[m][k] * o[m] * (k.endsWith('Left') ? 1.06 : k.endsWith('Right') ? 0.94 : 1); return w; };
const soft = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
/** eyelids: 1 closed; T = the times of the blinks */
export const blink = (t, T) => { let b = 0; for (const q of T) { const u = t - q; b = Math.max(b, u < 0 ? 0 : u < 0.07 ? soft(u / 0.07) : u < 0.21 ? 1 - soft((u - 0.07) / 0.14) : 0); } return b; };
export const wob = (t, f, s = 0) => 0.6 * Math.sin(t * f * 6.283 + s) + 0.4 * Math.sin(t * f * 10.1 + s * 2.3 + 1.1);

/** arms, in the person's own space (rest coordinates, floor at -82.64); s = +1 left, -1 right */
export const ARM = {
  hang: (s, o = {}) => ({ to: V(s * (27.5 + (o.out || 0)), 6.5, 6 + (o.fwd || 0)), pole: V(s * 0.55, 0.05, -1), fingers: V(s * -0.06, -1, 0.16), palm: V(s * -0.92, 0.0, -0.30), shape: 'rest', k: 1.15, clav: [0, 0, -0.10] }),
  ear: (s, o = {}) => ({ to: V(s * 14.6, 76.0, 9.5), pole: V(s * 1, -0.75, 0.1), fingers: V(s * -0.10, 0.96, -0.26), palm: V(s * -0.50, 0.05, 0.86), shape: 'cup', k: 0.9, clav: [0, 0, 0.18] }),
  palmUp: (s, o = {}) => ({ to: V(s * 33, 31 + (o.up || 0), 27), pole: V(s * 0.55, -1, -0.35), fingers: V(s * 0.62, 0.16, 0.74), palm: V(s * 0.05, 0.98, -0.12), shape: 'open', k: 0.55, clav: [0, 0, 0.10 + 0.22 * (o.shrug || 0)] }),
  groove: (s, o = {}) => ({ to: V(s * (22 + (o.out || 0)), 33 + (o.up || 0), 25), pole: V(s * 0.8, -1, -0.35), fingers: V(s * -0.42, 0.62, 0.66), palm: V(s * -0.72, 0.10, -0.60), shape: 'fist', k: 0.62, clav: [0, 0, 0.04] }),
};
const SOFT = { f: [[26, 40, 20], [36, 48, 24], [44, 54, 28], [50, 56, 30]], t: [[10, -10], [12, -2], [18, 2]] }, HOLD = { f: [[26, 38, 20], [30, 42, 22], [34, 44, 24], [38, 46, 26]], t: [[20, -26], [10, -4], [14, 2]] };
/** a glass held at the chest, and an arm that dances: h = 0 low at the hip ... 1 up beside the head */
ARM.hold = (s, o = {}) => ({ to: V(s * (17 + (o.out || 0)), 31 + (o.up || 0), 25 + (o.fwd || 0)), pole: V(s * 0.75, -1, -0.35), fingers: V(s * -0.50, 0.10, 0.86), palm: V(s * -0.86, 0.0, -0.50), shape: HOLD, k: 1, clav: [0, 0, 0.02] });
ARM.dance = (s, h, o = {}) => ({ to: V(s * (25 + 5 * h + (o.out || 0)), 20 + 48 * h, 21 - 5 * h + (o.fwd || 0)), pole: V(s * 1, -0.85 + 0.2 * h, -0.45), fingers: V(s * (-0.50 - 0.10 * h), 0.10 + 0.72 * h, 0.80 - 0.42 * h).normalize(), palm: V(s * -0.55, -0.45 + 0.55 * h, -0.30 + 0.75 * h).normalize(), shape: SOFT, k: 0.9, clav: [0, 0, 0.03 + 0.22 * h] });
export const armMix = (a, b, k) => { if (k <= 0) return a; if (k >= 1) return b; const L = (p, q) => p.clone().lerp(q, k); return { to: L(a.to, b.to).add(V(0, 0, 5 * Math.sin(k * Math.PI))), pole: L(a.pole, b.pole), fingers: L(a.fingers, b.fingers).normalize(), palm: L(a.palm, b.palm).normalize(), shape: k < 0.5 ? a.shape : b.shape, k: (k < 0.5 ? a.k * (1 - k * 1.2) : b.k * (0.4 + 0.6 * (k - 0.5) * 2)), clav: a.clav.map((v, i) => v + (b.clav[i] - v) * k) }; };

export async function buildPeople() {
  const hand = await loadHand(), made = {};
  async function make(who) {
    if (made[who]) return made[who]; const c = CAST[who], p = new Crew(await loadCrew(c.base), await loadHuman(c.head || c.base), hand.T, { ...c }); p.who = who; p.id = c.id; made[who] = p;
    /** o: x, z, turn (the way the body faces, 0 = to the camera), hip [x, y, z] shift, lean/bend/twist of the back, feet { L: [x, z, lift, toe], R }, armL, armR, face { w, yaw, pitch, roll, gx, gy }, sway of the hair */
    p.stand = (t, o = {}) => {
      const k = p.scale, hip = o.hip || [0, 0, 0], breath = Math.sin(t * 1.55 + who.charCodeAt(0) * 1.7); p.group.position.set(o.x || 0, FLOOR * k + (o.y || 0), o.z || 0); p.group.rotation.set(0, o.turn || 0, 0);
      const foot = (s) => { const f = (o.feet && o.feet[s > 0 ? 'L' : 'R']) || [s * 10.5, s > 0 ? 1.5 : -1, 0, s * 0.20]; const tt = f[4] || 0; return { to: V(f[0], -74.2 + f[2] + 5 * tt, f[1]), pole: V(s * 0.12, 0.05, 1), foot: V(Math.sin(f[3]), -0.9 * tt, Math.cos(f[3])) }; };
      const fc = o.face || {}, w = add(p.id, fc.w || {});
      p.pose({ t, wind: 0, root: { p: V(hip[0], 11.3 - 1.6 + hip[1], 0.5 + hip[2]), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.02 + (o.tilt || 0), o.hipTurn || 0, o.hipRoll || 0)) }, spine: [(o.bend || 0) - 0.02 + 0.006 * breath, o.twist || 0, o.lean || 0],
        armL: o.armL || ARM.hang(1), armR: o.armR || ARM.hang(-1), legL: foot(1), legR: foot(-1), face: { ...fc, w, sway: fc.sway || null } });
    };
    /** where a glass stands in the hand: between the bent fingers and the thumb (after stand) */
    p.grip = (s) => { const a = p.groupP(`finger3-2.${s}`), b = p.groupP(`finger1-3.${s}`), c = p.groupP(`finger2-2.${s}`), d = p.groupP(`finger4-2.${s}`), pc = p.groupP(`finger3-1.${s}`); const o = a.add(c).add(d).divideScalar(3); o.multiplyScalar(0.42).addScaledVector(b, 0.40).addScaledVector(pc, 0.18); return o; };
    return p;
  }
  return { make, hand, made };
}

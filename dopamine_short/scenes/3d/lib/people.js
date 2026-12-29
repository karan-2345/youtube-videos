// scenes/3d/lib/people.js -- the two people of the film (tools/human.py, tools/crew.py) and how they act: moods as mixes of face muscles with
// folds in the skin, blinks, and the soft light a face needs.
import * as THREE from 'three';
import { loadHuman, loadBody, hairLights } from './human.js';
import { loadCrew, Crew } from './crew.js';

const LOOK = {
  woman: { face: { hair: '#17100d', brow: '#1c130f', iris: '#4a2c17', sub: [.30, .16, .10], hairW: .0135, hairSpec: .75 }, body: { roll: true, knit: true, shirt: '#cfc8ba', trousers: '#4a4d50', tie: null, boards: 0 } },
  man: { face: { hair: '#1c130e', brow: '#241a14', iris: '#4a3826', hairW: .0125, hairSpec: .6 }, body: { roll: true, shirt: '#5f6660', trousers: '#33363a', tie: null, boards: 0 } },
};
export async function person(X, name, face = {}, body = {}) {
  const base = `/assets/${name}/`, L = LOOK[name], [H, B, C] = await Promise.all([loadHuman(base), loadBody(base), loadCrew(base)]);
  const p = new Crew(C, H, B.T, { ...L.body, ...body, face: { ...(name === 'woman' ? { earClear: [6.6, 79.4, 6.1, 2.6, 1.9] } : {}), ...L.face, ...face } }); p.human.U.uDress.value = name === 'man' ? 3 : 4; if (name === 'man') { p.human.lash.U.uW.value = .0065; p.human.lash.U.uFade.value = .72; } return p;
}

export const both = (k, a) => ({ [k + 'Left']: a, [k + 'Right']: a }), add = (...L) => { const o = {}; for (const l of L) for (const k in l) o[k] = Math.max(0, (o[k] || 0) + l[k]); return o; };
/** every mood: muscles, and the folds they push into the skin [forehead, brows, beside the nose, eye corners, under the mouth] */
export const MOOD = {
  calm: [add(both('eyeWide', .22), both('mouthSmile', .10)), [0, 0, 0, 0, 0]],
  wonder: [add({ browInnerUp: .75, jawOpen: .13 }, both('browOuterUp', .55), both('eyeWide', .95)), [.55, 0, 0, 0, 0]],
  awe: [add({ browInnerUp: .9, jawOpen: .30 }, both('browOuterUp', .85), both('eyeWide', 1.05), both('mouthSmile', .35)), [.8, 0, .1, 0, 0]],
  smile: [add(both('mouthSmile', .80), both('cheekSquint', .55), both('eyeWide', .30), both('eyeSquint', .10), { browInnerUp: .12 }), [0, 0, .45, .35, 0]],
  joy: [add(both('mouthSmile', 1.05), both('cheekSquint', .85), both('eyeSquint', .28), both('mouthUpperUp', .42), both('browOuterUp', .22), { jawOpen: .24, browInnerUp: .22 }), [.1, 0, .8, .85, 0]],
  laugh: [add(both('mouthSmile', 1.10), both('cheekSquint', 1.05), both('eyeSquint', .62), both('mouthUpperUp', .55), both('mouthLowerDown', .25), { jawOpen: .46, browInnerUp: .30 }), [.15, 0, 1, 1, 0]],
  bored: [add(both('eyeBlink', .30), both('browDown', .16), both('mouthFrown', .42), both('mouthPress', .30), { browInnerUp: .15 }), [0, .2, .1, 0, .5]],
  doubt: [add(both('browDown', .55), both('eyeSquint', .34), both('mouthPress', .35), both('eyeWide', .2), { mouthPucker: .16 }), [0, .85, 0, .1, .3]],
  strain: [add(both('browDown', .35), both('mouthFrown', .35), both('mouthPress', .25), both('eyeWide', .30), { browInnerUp: .85 }), [.8, .5, .2, 0, .4]],
};
/** set the moods by weight ({ calm: .4, joy: .6 }) with extra muscles, gaze and turn; a real face is a little stronger on one side */
export function act(H, o, { w = {}, blink = 0, k = 1, ...rest } = {}) {
  const m = {}, f = [0, 0, 0, 0, 0]; for (const n in o) { const a = o[n]; if (!(a > 1e-4)) continue; const [M, F] = MOOD[n]; for (const q in M) m[q] = (m[q] || 0) + M[q] * a * (q.endsWith('Left') ? 1.06 : q.endsWith('Right') ? .94 : 1); F.forEach((x, i) => (f[i] += x * a * k)); }
  for (const q in w) m[q] = Math.max(0, (m[q] || 0) + w[q]);
  if (blink > 0) for (const s of ['Left', 'Right']) { m['eyeBlink' + s] = Math.max(m['eyeBlink' + s] || 0, blink); m['eyeWide' + s] = (m['eyeWide' + s] || 0) * (1 - blink); m['eyeSquint' + s] = (m['eyeSquint' + s] || 0) * (1 - .7 * blink); }
  H.U.uWr.value.set(...f.slice(0, 4)); H.U.uWr2.value = f[4]; return { w: m, ...rest };
}
export const blinks = (t, T) => { let b = 0; for (const q of T) { const u = t - q, s = (x) => x * x * (3 - 2 * x); b = Math.max(b, u < 0 ? 0 : u < .07 ? s(u / .07) : u < .22 ? 1 - s((u - .07) / .15) : 0); } return b; };
/** a slow, never quite still head */
export const sway = (t, a = 1, s = 0) => ({ yaw: a * (.012 * Math.sin(t * .9 + s) + .006 * Math.sin(t * 2.1 + s * 2)), pitch: a * (.008 * Math.sin(t * .7 + 1 + s) + .004 * Math.sin(t * 1.7 + s)), roll: a * .008 * Math.sin(t * .6 + 2 + s) });
/** a directional light with a soft shadow box round `at` */
export function sunlight(color, k, from, at, size = 40, map = 2048, far = 260) { const l = new THREE.DirectionalLight(color, k); l.position.set(...from); l.target.position.set(...at); if (map) { l.castShadow = true; l.shadow.mapSize.set(map, map); const c = l.shadow.camera; c.left = c.bottom = -size; c.right = c.top = size; c.near = 1; c.far = far; l.shadow.bias = -.0006; l.shadow.normalBias = .05; l.shadow.radius = 4; } return l; }
export { hairLights };

import * as THREE from 'three';
import { buildWater, WU } from './lib/water.js';
import { Medusa, REST, pulse, surge } from './lib/medusa.js';
export async function setup(ctx) {
  const Q = new URLSearchParams(location.search), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1080 / 1920, 0.1, 400), w = buildWater(); sc.add(w.group);
  const m = new Medusa({ nt: 84, seed: 3, eggs: Q.has('eggs') }); sc.add(m.group); const mode = Q.get('mode') || 'swim';
  const E = new THREE.Euler(), g = (k, d) => Number(Q.get(k) ?? d);
  const pose = (t) => { const p = t / 1.15, r = mode === 'rev' ? Math.min(1, Math.max(0, t / 4)) : 0, S = { ...REST, c: pulse(p), c2: pulse(p - 0.07) };
    if (mode === 'rev') { const s = (a, b) => { const u = Math.min(1, Math.max(0, (r - a) / (b - a))); return u * u * (3 - 2 * u); }; S.c *= 1 - s(0.05, 0.3); S.c2 *= 1 - s(0.05, 0.3); S.len = 1 - 0.97 * s(0.05, 0.55); S.fold = s(0.15, 0.6); S.clover = s(0.25, 0.55) * (1 - 0.8 * s(0.7, 1)); S.ball = s(0.55, 0.95); S.milk = s(0.3, 0.9); S.man = 1 - 0.68 * s(0.4, 0.95); S.dens = 1 + s(0.1, 0.6); }
    for (const k of ['wrinkle', 'starve', 'wound']) if (Q.has(k)) S[k] = g(k, 0); return { pos: new THREE.Vector3(0, mode === 'rev' ? 0 : 2.2 * surge(p) - 2, 0), quat: new THREE.Quaternion().setFromEuler(E.set(g('tx', 0.25), 0, g('tz', -0.35))), scale: 1, S }; };
  m.clip(pose, -0.1, 5);
  return { scene: sc, camera: cam, update(t) { m.update(t); const y = m.last.pos.y + g('ly', 0.4); cam.fov = g('fov', 30); cam.position.set(g('x', 3), y + g('y', 1.0), g('z', 22)); cam.lookAt(0, y, 0); cam.updateProjectionMatrix(); WU.uT.value = t; WU.uH.value = 1920 * g('ss', 1.5); w.update(cam); },
    post: { ss: g('ss', 1.5), msaa: 0, samples: 1, grain: 0.02, vignette: 0.3, bloom: 0.16, bloomThreshold: 0.9, bg: '#0B0806' }, look: () => ({}) };
}

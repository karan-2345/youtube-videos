// scenes/3d/lib/blade.js -- the shamshir blade's shape as plain numbers (no three.js), shared by the mesh (sword.js)
// and the cloth simulation (clothsim.js, which also runs in node for tuning).
export const BLADE = { L: 0.80, W0: 0.034, W1: 0.028, T0: 0.0068, T1: 0.0032, CURVE: 21 * Math.PI / 180 };

const th = (u) => BLADE.CURVE * Math.pow(u, 1.45);
function thick(s) { const { T0, T1 } = BLADE; return s < 0.85 ? T0 + (T1 - T0) * s / 0.85 : T1 * Math.max(0.12, 1 - (s - 0.85) / 0.15 * 0.88); }

/** centre (cx, cy), tangent, normal toward the edge, edge/spine offsets along the normal, spine thickness T. */
export function frame(s) {
  const { L, W0, W1 } = BLADE;
  const n = 64; let x = 0, y = 0;
  for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * s; x += Math.cos(th(u)) * L * s / n; y -= Math.sin(th(u)) * L * s / n; }
  const a = th(s);
  const W = W0 + (W1 - W0) * Math.min(s / 0.85, 1);
  const tip = s > 0.83 ? Math.pow((s - 0.83) / 0.17, 1.7) : 0;     // the spine sweeps up to meet the edge
  return { cx: x, cy: y, tx: Math.cos(a), ty: -Math.sin(a), nx: Math.sin(a), ny: Math.cos(a), edge: W / 2, spine: -W / 2 + W * tip, T: thick(s) };
}

/** half thickness across the blade: v = 0 at the spine, 1 at the edge (flat grind, then a steeper polished bevel). */
export function halfT(T, v) {
  const ze = Math.min(0.00042, T * 0.25);
  if (v < 0.95) return ze + (T * 0.5 - ze) * Math.pow(Math.max(1 - v / 0.95, 0), 0.85);
  return ze * (1 - (v - 0.95) / 0.05) + 0.00005;
}
export const vAt = (j, nv) => (j <= nv - 4 ? 0.95 * j / (nv - 4) : 0.95 + 0.05 * (j - (nv - 4)) / 3);

/** A lookup table of frames (for fast queries). */
export function table(n = 256) { const out = []; for (let i = 0; i < n; i++) out.push(frame(i / (n - 1))); return out; }

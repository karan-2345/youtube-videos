// node scenes/3d/lib/clothtest.mjs -- tune the scarf: when it meets the edge, where it goes
import { simulateScarf } from './clothsim.js';
import { frame } from './blade.js';
const a = 0.12, px = -0.4, py = 0, pz = 0;
const c = Math.cos(a), s = Math.sin(a);
const mat = [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, px, py, pz, 1];
const inv = [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0, -(c * px + s * py), -(-s * px + c * py), -pz, 1];
const H = Number(process.argv[2] || 1.0);
const t0 = Date.now();
const r = simulateScarf({ mat, inv, center: [0.0, H, 0.0], tEnd: 7.0 });
console.log('sim ms', Date.now() - t0, 'contact', r.contact.toFixed(3));
console.log('cut cols', Array.from(r.cut).map((x) => (isFinite(x) ? x.toFixed(2) : '-')).join(' '));
for (const tt of [0, 1, 2, 3, r.contact, r.contact + 0.5, r.contact + 1, r.contact + 2, 6.9]) {
  const fI = Math.min(Math.round(tt * 60), r.nF - 1);
  let mn = [9, 9, 9], mx = [-9, -9, -9];
  for (let k = 0; k < r.nP; k++) for (let q = 0; q < 3; q++) { const v = r.frames[(fI * r.nP + k) * 3 + q]; mn[q] = Math.min(mn[q], v); mx[q] = Math.max(mx[q], v); }
  console.log(`t ${tt.toFixed(2)}  x ${mn[0].toFixed(2)}..${mx[0].toFixed(2)}  y ${mn[1].toFixed(2)}..${mx[1].toFixed(2)}  z ${mn[2].toFixed(2)}..${mx[2].toFixed(2)}`);
}
const e = frame(0.5); console.log('edge mid local', (e.cx + e.nx * e.edge).toFixed(3), (e.cy + e.ny * e.edge).toFixed(3));

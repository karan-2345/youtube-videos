// node tools/plugcheck.mjs -- the pump's own numbers from scenes/3d/lib/plugs.js: how long the plugs are, what every loop holds back, how small the air gets
import { simulate, path, R0, LW, P0, LEVEL } from '../scenes/3d/lib/plugs.js';
const W = 1.0, TAU = 2 * Math.PI;
for (const [n, H] of [[1, .4], [1, 1.6], [3, 2.6], [3, 4.4], [5, 3], [5, 5.3], [5, 7], [5, 8]]) {
  const t = performance.now(), s = simulate({ n, th: (t) => W * t, H: () => H, t0: 0, t1: TAU / W, pre: 60 }), ms = performance.now() - t;
  let ok = true, lo = 1e9, hi = 0; for (const f of s.frames) { hi = Math.max(hi, f.P.length); lo = Math.min(lo, f.P.length); } const f = s.frames[Math.round(s.frames.length * .55)], p = path(n);
  // does it repeat after one turn?
  const a = s.frames[0].P.map((q) => q.a), b = s.frames[s.frames.length - 1].P.map((q) => q.a);
  console.log(`loops ${n}  back-pressure ${H} m  (${ms.toFixed(0)} ms)  plugs ${lo}-${hi}  spilt per turn ${(s.frames.at(-1).spilt - s.frames[0].spilt).toFixed(2)}  repeat ${a.slice(0, 3).map((x, i) => (x - b[i]).toFixed(3))}`);
  console.log('   ' + f.P.map((q, i) => { const r = p.R(p.a((q.a + q.b) / 2)), mid = p.a((q.a + q.b) / 2); return `[loop ${(mid / TAU).toFixed(2)} L ${(q.b - q.a).toFixed(2)} holds ${(q.ya * -1 + q.yb).toFixed(2)} ya ${q.ya.toFixed(2)} yb ${q.yb.toFixed(2)} arc ${((p.a(q.b)-p.a(q.a))*57.3).toFixed(0)} air in front ${i ? (f.P[i - 1].a - q.b).toFixed(2) : '-'}]`; }).join('\n   '));
}

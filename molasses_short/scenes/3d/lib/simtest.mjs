import { simulate, sample, probe } from './sim.js';
import { writeFileSync } from 'fs';
const t0 = Date.now();
const S = simulate({ log: (m) => console.log(m, ((Date.now() - t0) / 1000).toFixed(1)) });
console.log('hits', Object.entries(S.hits).map(([k,v])=>k+':'+v.hit.toFixed(2)+'/'+v.gone.toFixed(2)).join(' '), 'ms', Date.now() - t0);
const F = new Float32Array(S.N * 4);
for (const s of [0.5, 1, 2, 3, 4, 6, 8, 12, 17]) {
  sample(S, s, F);
  const img = Buffer.alloc(S.N);
  let mx = 0;
  for (let c = 0; c < S.N; c++) { img[c] = Math.min(255, F[c * 4] * 25); mx = Math.max(mx, F[c * 4]); }
  // flip so +z is up
  const rows = []; for (let j = S.nz - 1; j >= 0; j--) rows.push(img.subarray(j * S.nx, (j + 1) * S.nx));
  writeFileSync(`/tmp/claude-0/s/341860580345/scratchpad/sim_${s}.pgm`, Buffer.concat([Buffer.from(`P5 ${S.nx} ${S.nz} 255\n`), ...rows]));
  // profile along the street (z=0) and across toward the street from the tank (x=0)
  const p = []; for (let x = 0; x <= 80; x += 10) p.push(probe(S, F, x, 0).d.toFixed(1));
  const q = []; for (let z = 16; z >= -8; z -= 4) { const r = probe(S, F, 0, z); q.push(r.d.toFixed(1) + '/' + Math.hypot(r.u, r.v).toFixed(0)); }
  console.log(`s=${s} max=${mx.toFixed(1)} street z=0 x0..80: ${p.join(' ')} | x=0 z16..-8 d/speed: ${q.join(' ')}`);
}
console.log('drops', S.drops.length, 'debris', S.debris.length, 'fire track end', Array.from(S.hits.fire.track.slice(-4)).map(v=>v.toFixed(2)));

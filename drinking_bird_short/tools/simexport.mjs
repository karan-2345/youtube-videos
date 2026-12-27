// tools/simexport.mjs -- the bird's motion for the sound: renders/cache/sim.json = { hits, th: [[t, theta], ...] } (node tools/simexport.mjs)
import { readFileSync, writeFileSync } from 'fs'; import { film } from '../scenes/3d/lib/sim.js';
const d = JSON.parse(readFileSync(new URL('../renders/cache/scene.json', import.meta.url))), F = film(d.anchors, d.duration);
const row = (f, a, b, k = .25) => { const o = []; for (let t = a; t < b; t += k) { const p = f(t); o.push(`${t.toFixed(2)}:${(p.th * 57.3).toFixed(0)}/${p.up.toFixed(1)}`); } return o.join(' '); };
if (process.argv[2] === 'show') { console.log('cycle', row(F.cy, 0, 4, .1)); console.log('story hits', F.story.hits, '\n', row(F.story, 9, 50)); console.log('still', row(F.still, 54, 61)); }
writeFileSync(new URL('../renders/cache/sim.json', import.meta.url), JSON.stringify({ hit: F.HIT, P: F.P, story: F.story.hits, cy: Array.from({ length: 401 }, (_, i) => +F.cy(i / 100).th.toFixed(4)), st: Array.from({ length: 4200 }, (_, i) => +F.story(8 + i / 100).th.toFixed(4)) }));

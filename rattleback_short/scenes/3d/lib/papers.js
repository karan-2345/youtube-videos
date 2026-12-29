// scenes/3d/lib/papers.js -- the flat things: museum tags on the baize, the page of 1896 that draws itself, and the pale marks a flat stone scrapes into the
// slab. Each is a canvas laid on the table by the floor's own shader (stone.js, decal()), so it takes the window's light and the stones' shadows like the table does.
import * as THREE from 'three';
import { cl, mix, sm } from './common.js';

const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.premultiplyAlpha = false; return { c, g: c.getContext('2d'), t }; };
const rnd = (s) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };

/** little cream tags beside the axes: [{x, z, a, n}] in cm, W x H cm of table */
export function tags(list, W = 48, H = 48) {
  const P = 2048, { c, g, t } = canvas(P, P), k = P / W, r = rnd(5);
  for (const { x, z, a, n } of list) { g.save(); g.translate((x + W / 2) * k, (z + H / 2) * k); g.rotate(a); const w = 3.7 * k, h = 1.75 * k; g.fillStyle = 'rgba(8,24,16,.30)'; g.filter = 'blur(5px)'; g.fillRect(-w / 2 + 4, -h / 2 + 6, w, h); g.filter = 'none'; g.fillStyle = '#e9dfc6'; g.beginPath(); g.moveTo(-w / 2 + .35 * k, -h / 2); g.lineTo(w / 2, -h / 2); g.lineTo(w / 2, h / 2); g.lineTo(-w / 2 + .35 * k, h / 2); g.lineTo(-w / 2, h / 2 - .35 * k); g.lineTo(-w / 2, -h / 2 + .35 * k); g.fill();
    g.strokeStyle = '#a4562f'; g.lineWidth = 2.5; g.strokeRect(-w / 2 + .45 * k, -h / 2 + 7, w - .45 * k - 8, h - 14); g.fillStyle = '#3a2a20'; g.beginPath(); g.arc(-w / 2 + .24 * k, 0, .085 * k, 0, 7); g.fill(); g.font = `700 ${.80 * k}px Gelasio`; g.textBaseline = 'middle'; g.fillText('No. ' + n, -w / 2 + .62 * k, .04 * k); g.strokeStyle = '#d8cba9'; g.lineWidth = 3; g.beginPath(); g.moveTo(-w / 2 + .24 * k, 0); g.bezierCurveTo(-w / 2 - .5 * k, -.3 * k, -w / 2 - .7 * k, .5 * k, -w / 2 - 1.4 * k, .1 * k * (r() - .5) * 8); g.stroke(); g.restore(); }
  t.needsUpdate = true; return { tex: t, R: new THREE.Vector4(0, 0, W, H) };
}

/** the page: a printed heading, a few lines, and the figure of a stone seen from below whose lines draw themselves. u: 0..1 of the drawing, v: the second line */
export function page(W = 40, H = 40) {
  const P = 2560, { c, g, t } = canvas(P, P), k = P / W; let key = '';
  const paper = document.createElement('canvas'); paper.width = paper.height = P; { const q = paper.getContext('2d'), r = rnd(11); q.translate(P / 2, P / 2); q.rotate(-.07); const w = 20.5 * k, h = 29 * k; q.fillStyle = 'rgba(4,16,20,.42)'; q.filter = 'blur(16px)'; q.fillRect(-w / 2 + 6, -h / 2 + 14, w, h); q.filter = 'none'; const gr = q.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); gr.addColorStop(0, '#e6dabd'); gr.addColorStop(.6, '#dfd0ad'); gr.addColorStop(1, '#cdb98f'); q.fillStyle = gr; q.fillRect(-w / 2, -h / 2, w, h);
    for (let i = 0; i < 2600; i++) { q.fillStyle = `rgba(${120 + 60 * r()},${90 + 40 * r()},${50 + 30 * r()},${.02 + .05 * r()})`; const s = 1 + 5 * r() * r(); q.fillRect(-w / 2 + w * r(), -h / 2 + h * r(), s * 2, s); } q.fillStyle = '#2b211b'; q.textAlign = 'center'; q.font = `700 ${1.28 * k}px Gelasio`; q.fillText('On a Dynamical Top.', 0, -h / 2 + 4.6 * k); q.font = `700 ${.66 * k}px Gelasio`; q.fillText('By G. T. WALKER, 1896', 0, -h / 2 + 6.0 * k); q.strokeStyle = '#2b211b'; q.lineWidth = 3; q.beginPath(); q.moveTo(-1.6 * k, -h / 2 + 6.7 * k); q.lineTo(1.6 * k, -h / 2 + 6.7 * k); q.stroke();
    // the print: what the figure shows, in our own words (an illustration, not a facsimile of the paper)
    const words = 'WHEN a stone of this kind is spun upon a level table in one sense, it turns steadily and comes to rest as any other body does. When it is spun in the opposite sense it begins to rock, the turning dies away, and the stone then turns back of its own accord. The cause is to be found underneath: the lines of curvature of the base are inclined to the axes of inertia of the body, so that every oscillation is accompanied by a couple about the vertical, and that couple has always the same sign. '.repeat(4).split(' '); let wi = 0; q.textAlign = 'left'; q.font = `700 ${.50 * k}px Gelasio`; q.fillStyle = 'rgba(43,33,27,.86)';
    const lines = (y0, n) => { const x0 = -w / 2 + 2 * k, x1 = w / 2 - 2 * k; for (let i = 0; i < n; i++) { const y = y0 + i * .74 * k, ind = i ? 0 : .8 * k, row = []; let len = 0; while (len + q.measureText(words[wi] + ' ').width < x1 - x0 - ind) { row.push(words[wi]); len += q.measureText(words[wi++] + ' ').width; } const sum = row.reduce((a, b) => a + q.measureText(b).width, 0), gap = (x1 - x0 - ind - sum) / Math.max(1, row.length - 1); let x = x0 + ind; for (const c of row) { q.fillText(c, x, y); x += q.measureText(c).width + gap; } } }; lines(-h / 2 + 8.1 * k, 4); lines(h / 2 - 8.4 * k, 9); }
  function draw(u, v) {
    const kk = u.toFixed(3) + v.toFixed(3); if (kk === key) return; key = kk; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, P, P); g.drawImage(paper, 0, 0); g.translate(P / 2, P / 2); g.rotate(-.07); g.translate(0, .4 * k); g.lineCap = 'round';
    const curve = (f, a, b, m, col, lw) => { const e = cl((m - a) / (b - a)); if (e <= 0) return; g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); const n = 160; for (let i = 0; i <= n * e; i++) { const [x, y] = f(i / n); i ? g.lineTo(x * k, y * k) : g.moveTo(x * k, y * k); } g.stroke(); }, ink = '#27333f', el = (A, B, r, j = 0) => (s) => { const a = s * 2 * Math.PI * 1.02 + .6, x = A * Math.cos(a), y = B * Math.sin(a) + .03 * Math.sin(5 * a + j); return [x * Math.cos(r) - y * Math.sin(r), x * Math.sin(r) + y * Math.cos(r)]; };
    curve((s) => { const [x, y] = el(7.4, 2.7, 0)(s); return [x, y * (1 + .034 * x)]; }, 0, .42, u, ink, 7);                          // the outline
    [[5.4, 1.5], [3.9, 1.05], [2.3, .62]].forEach(([a, b], i) => curve(el(a, b, .16, i), .30 + .14 * i, .62 + .14 * i, u, 'rgba(39,51,63,.75)', 4.5));     // the bowl's height lines, turned
    const line = (r, L) => (s) => [(-L + 2 * L * s) * Math.cos(r), (-L + 2 * L * s) * Math.sin(r)]; curve(line(0, 8.6), 0, .5, v, ink, 6); curve(line(.16, 8.6), .35, 1, v, '#b4451f', 8); t.needsUpdate = true; }
  return { tex: t, R: new THREE.Vector4(0, 0, W, H), draw };
}

/** what a flat base leaves on the slab: from the recorded slide, every few hundredths a pale imprint of the grains that scratch. at(s): poses up to s */
export function scratches(at, s1, S, W = 30, H = 30) {
  const P = 2048, { c, g, t } = canvas(P, P), k = P / W; let key = -1; const r = rnd(23), pts = Array.from({ length: 170 }, () => { for (;;) { const x = (2 * r() - 1) * S.L * .93, y = (2 * r() - 1) * S.W * .86; if (Math.pow(Math.abs(x) / S.L, 2.2) + Math.pow(Math.abs(y) / S.W, 1.9) < .86) return [x, y, r(), r()]; } });
  return { tex: t, R: new THREE.Vector4(0, 0, W, H), draw(s) { const n = Math.max(0, Math.min(1, s / s1)); if (Math.abs(n - key) < 1e-5) return; key = n; g.clearRect(0, 0, P, P); const N = Math.max(1, Math.ceil(70 * n)), Q = Array.from({ length: N + 1 }, (_, i) => at(Math.min(s, s1) * i / N)); g.lineCap = 'round';
    for (const [x, y, a, b] of pts) { g.strokeStyle = `rgba(${232 - 20 * b},${222 - 22 * b},${206 - 24 * b},${(.10 + .34 * a * a).toFixed(3)})`; g.lineWidth = 1.2 + 4.2 * b * b; g.beginPath(); Q.forEach((p, i) => { const v = p.pt(x, y, 0), X = (v.x + W / 2) * k, Y = (v.z + H / 2) * k; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.stroke(); } t.needsUpdate = true; } };
}

// scenes/3d/lib/type.js -- everything written on the picture, as a pure function of time. Captions: a bold Georgia-like serif (Gelasio) in warm white; a soft red glow
// travels through each word as it is spoken. Titles and labels: the same serif with a soft shadow. No boxes anywhere.
import * as THREE from 'three';
import { cl, mix, sm, fadeWin } from './common.js';
const out3 = (u) => 1 - (1 - cl(u)) ** 3, LAYER = new URLSearchParams(location.search).get('layer');       // 'caps' | 'titles': one of the two alone (tools/typelayer.py)
export function buildType({ ov, data, A, st, en, D }) {
  const P = data.palette, root = ov.root;
  const E = (cls, html = '') => { const d = document.createElement('div'); d.className = 'ty ' + cls; d.innerHTML = html; d.style.display = 'none'; root.appendChild(d); return d; };
  const put = (d, x, y, o = 1, k = 1) => { if (o < .004) { d.style.display = 'none'; return false; } d.style.display = 'block'; d.style.opacity = o.toFixed(3); d.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)${k === 1 ? '' : ` scale(${k.toFixed(4)})`}`; return true; };
  const size = (d) => { if (d._w) return d; d.style.display = 'block'; d._w = d.offsetWidth; d._h = d.offsetHeight; return d; };

  // ================================================================== captions: a warm white serif; a red glow runs through each word as it is spoken and on into the next
  const caps = data.caps.map((g) => { const d = E('cap ' + g.tone), W = []; d.innerHTML = g.lines.map((l) => `<div class="cl">${l.map((w) => `<span class="w${w.k ? ' k' : ''}"><span class="g" aria-hidden="true">${w.w}</span><span class="i">${w.w}</span></span>`).join('')}</div>`).join(''); const S = [...d.querySelectorAll('.w')]; g.lines.flat().forEach((w, j) => W.push({ ...w, el: S[j], g: S[j].firstChild })); return { ...g, d, W }; });
  caps.forEach((g, i) => { const n = caps[i + 1]; g.in = i ? g.a - .055 : g.a - .10; g.out = n ? Math.min(n.a - .055, g.b + .42) : D; g.W.forEach((w, j) => { w.n = j + 1 < g.W.length ? g.W[j + 1].a : Math.max(w.b, w.a + .22) + .04; }); });
  function word(w, t) { const L = Math.max(.12, Math.min(.42, (w.n - w.a) * .85)), u = (t - w.a + .05) / L, off = sm(t, w.n - .01, w.n + .20), on = u > 0 ? 1 - off : 0, act = sm(t, w.a - .05, w.a + .07) * (1 - sm(t, w.n - .02, w.n + .16));
    const e = w.g.style; if (on < .004) e.opacity = 0; else { const x = -30 + 135 * cl(u) * (2 - cl(u)) * .98; e.opacity = on.toFixed(3); e.webkitMaskImage = e.maskImage = u >= 1 ? 'none' : `linear-gradient(97deg, #000 ${x.toFixed(1)}%, rgba(0,0,0,0) ${(x + 30).toFixed(1)}%)`; }
    w.el.style.transform = `scale(${(1 + .035 * act).toFixed(4)})`; w.el.lastChild.style.opacity = mix(.80, 1, sm(t, w.a - .06, w.a + .06)).toFixed(3); }
  function captions(t) { for (const g of caps) { const on = t >= g.in && t < g.out; if (!on) { if (g.d.style.display !== 'none') g.d.style.display = 'none'; continue; } const u = t - g.in, o = Math.min(cl(u / .10 + .15), 1 - sm(t, g.out - .07, g.out)), r = 1 - out3(u / .24); size(g.d); put(g.d, 0, g.y - g.d._h / 2 + 18 * r, o); g.W.forEach((w) => word(w, t)); } }

  // ================================================================== titles: serif lines that rise out of their own baseline; no box, only a soft shadow
  const title = (lines, cls = '') => { const d = E('ttl ' + cls, lines.map(([s, px, c = '']) => `<span class="ln" style="font-size:${px}px;${c ? `color:${c};` : ''}"><span class="in">${s}</span></span>`).join('')); d.I = [...d.querySelectorAll('.in')]; return d; };
  const reveal = (d, t, a, b, y, { gaps = [0, .09, .18], x = 540 } = {}) => { if (t < a - .01 || t > b) { d.style.display = 'none'; return; } size(d); d.I.forEach((q, i) => { q.style.transform = `translateY(${(114 * (1 - out3((t - a - gaps[i]) / .46))).toFixed(2)}%)`; }); put(d, x - d._w / 2, y, 1 - sm(t, b - .18, b)); };
  const Q = (n, l1, l2) => title([[`Problem ${n}`, 46, P.amber], [l1, 92], [l2, 92]]);
  const T = { motor: title([['No motor.', 112]]), battery: title([['No battery.', 112]]), q1: Q(1, 'How does the', 'liquid climb?'), q2: Q(2, 'Why does', 'it tip over?'), q3: Q(3, 'How does', 'it reset?'), engine: title([['A tiny', 92], ['heat engine', 122]]), perp: title([['Not', 92], ['perpetual motion', 106]]) };
  const S = (html, cls = 'lbl') => E(cls, html), LB = { cooler: S('cooler', 'lbl cold'), warmer: S('warmer', 'lbl warm'), high: S('higher<br>pressure', 'lbl warm'), com: S('center of mass'), humid: S('humid air') }, FT = { schem: S('dots show the vapor (not to scale)', 'foot'), slow: S('slowed down', 'foot'), fast: S('sped up', 'foot'), zoom: S('wool fibers, magnified', 'foot') };
  const line = (() => { const l = [0, 1].map(() => { const q = ov.line(P.ink, 3); q.setAttribute('opacity', 0); q.style.filter = 'drop-shadow(0 1px 3px rgba(5,14,16,.7))'; return q; }); return (i, a, b, o) => { l[i].setAttribute('points', `${a[0].toFixed(1)},${a[1].toFixed(1)} ${b[0].toFixed(1)},${b[1].toFixed(1)}`); l[i].setAttribute('opacity', o.toFixed(3)); }; })();
  const label = (d, t, a, b, x, y, { anchor = .5, rise = 14 } = {}) => { const o = fadeWin(t, a, b, .20); if (o < .004) { d.style.display = 'none'; return 0; } size(d); const X = Math.min(1080 - 48 - d._w * (1 - anchor), Math.max(48 + d._w * anchor, x)); put(d, X - d._w * anchor, y + rise * (1 - out3((t - a) / .4)), o); return o; };
  const v = new THREE.Vector3(), scr = (p, cam) => { v.copy(p).project(cam); return [(v.x + 1) * 540, (1 - v.y) * 960]; };

  function draw(t, s, { camera, lab }) {
    if (LAYER !== 'titles') captions(t); if (LAYER === 'caps') return; line(0, [0, 0], [0, 0], 0); line(1, [0, 0], [0, 0], 0); const e = (n) => en(n) - .02, B = scr(lab.bulb, camera), H = scr(lab.head, camera), C = scr(lab.com, camera), off = (d) => { d.style.display = 'none'; };
    reveal(T.motor, t, A.nomotor - .05, A.glass - .1, 236); reveal(T.battery, t, A.nobattery - .05, A.glass - .1, 352);
    reveal(T.q1, t, A.wet + .10, A.wrapped - .15, 236); reveal(T.q2, t, A.tip - .28, A.climbs + .06, 300, { x: 350 }); reveal(T.q3, t, A.reset + .05, A.lifts + .25, 236);
    reveal(T.engine, t, A.tiny - .05, A.warmth + .3, 236); reveal(T.perp, t, A.isnt - .05, e('notperp'), 236);
    if (s === 'cool') { label(LB.cooler, t, A.cooler - .05, e(s), H[0] + 190, H[1] - 190, { anchor: 0 }); label(LB.warmer, t, A.body - .15, e(s), B[0] - 128, B[1] + 6, { anchor: 1 }); } else { off(LB.cooler); if (s !== 'push') off(LB.warmer); }
    if (s === 'push') label(LB.high, t, A.warmer + .25, e(s), 640, 250, { anchor: 0 }); else off(LB.high);
    if (s === 'mass') { const W = scr(lab.piv, camera), o = label(LB.com, t, A.center + .15, e(s) - .1, W[0] + 150, W[1] - 196, { anchor: 0, rise: 0 }); if (o) { const a = [W[0] + 142, W[1] - 140], d = [a[0] - C[0], a[1] - C[1]], l = Math.sqrt(d[0] * d[0] + d[1] * d[1]); line(0, [C[0] + d[0] / l * 40, C[1] + d[1] / l * 40], a, o * .9); } } else off(LB.com);
    if (s === 'humid') label(LB.humid, t, A.humid - .15, e(s), 540, 236); else off(LB.humid);
    label(FT.schem, t, A.space + .3, st('condense') + 1.6, 540, 1560, { rise: 0 }); label(FT.slow, t, st('mouth') + .3, e('drain'), 540, 1560, { rise: 0 }); label(FT.zoom, t, st('macro') + .15, e('macro'), 540, 1560, { rise: 0 }); label(FT.fast, t, st('again') + .1, e('again'), 540, 1560, { rise: 0 });
  }
  return { draw, caps, T };
}

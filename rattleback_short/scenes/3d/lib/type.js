// scenes/3d/lib/type.js -- everything written on the picture, as a pure function of time. Captions: short groups of warm white Gelasio (Georgia's twin); a word
// brightens as the voice reaches it, and only a word that matters turns copper. Nothing jumps, nothing has a box. Then a few titles, the labels, and the two bars that show
// where the energy is (measured in the simulation).
import { cl, mix, sm, fadeWin } from './common.js';
import { toScreen } from '/scenes/web/runtime.js';

const RGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, u) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * u)).join(',')})`;
const out3 = (u) => 1 - (1 - cl(u)) ** 3, LAYER = new URLSearchParams(location.search).get('layer');                                       // 'caps' | 'titles': one of the two alone (tools/typelayer.py)
export function buildType({ ov, data, A, st, en, D }) {
  const P = data.palette, INK = RGB(P.ink), HOT = RGB(P.accent), root = ov.root;
  const E = (cls, html = '') => { const d = document.createElement('div'); d.className = 'ty ' + cls; d.innerHTML = html; d.style.display = 'none'; root.appendChild(d); return d; };
  const put = (d, x, y, o = 1) => { if (o < .004) { d.style.display = 'none'; return false; } d.style.display = 'block'; d.style.opacity = o.toFixed(3); d.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)`; return true; };
  const size = (d) => { if (d._w) return d; d.style.display = 'block'; d._w = d.offsetWidth; d._h = d.offsetHeight; return d; };

  // ================================================================== captions
  const caps = data.caps.map((g) => { const d = E('cap'); d.innerHTML = g.lines.map((l) => `<div class="cl">${l.map((w) => `<span class="w">${w.w}</span>`).join('')}</div>`).join(''); const S = [...d.querySelectorAll('.w')]; return { ...g, d, W: g.lines.flat().map((w, j) => ({ ...w, el: S[j] })) }; });
  caps.forEach((g, i) => { const n = caps[i + 1]; g.in = g.a - .07; g.out = n ? Math.min(n.a - .07, g.b + .50) : Math.min(D, g.b + .55); });
  function captions(t) { for (const g of caps) { if (!(t >= g.in && t < g.out)) { if (g.d.style.display !== 'none') g.d.style.display = 'none'; continue; } const o = Math.min(cl((t - g.in) / .09 + .2), 1 - sm(t, g.out - .07, g.out)); size(g.d); put(g.d, 0, g.y - g.d._h / 2, o); g.W.forEach((w) => { const on = sm(t, w.a - .05, w.a + .06); w.el.style.opacity = mix(.66, 1, on).toFixed(3); w.el.style.color = blend(INK, HOT, w.k ? on : 0); }); } }

  // ================================================================== titles, labels, bars
  const label = (d, t, a, b, x, y, { anchor = .5, f = .18, o = 1 } = {}) => { const q = fadeWin(t, a, b, f) * o; if (q < .004) { d.style.display = 'none'; return 0; } size(d); const X = Math.min(1080 - 48 - d._w * (1 - anchor), Math.max(48 + d._w * anchor, x)); put(d, X - d._w * anchor, y, q); d._x = X; return q; };
  const T = E('ttl', '<span class="ln"><span class="in">Rattleback</span></span>'); T.I = T.querySelector('.in');
  const L = { cw: E('dir', 'clockwise'), ccw: E('dir hot', 'anticlockwise'), cw2: E('lbl', 'spun clockwise'), ccw2: E('lbl', 'spun anticlockwise'), rev: E('lbl hot', 'it reverses'), keep: E('lbl', 'it just spins'), base: E('lbl hot', 'line of the base'), wgt: E('lbl', 'line of the weight'), fr: E('lbl hot', 'friction'), slow: E('foot', 'slow motion'), see: E('foot', 'see-through view') };
  const bar = (name, hot) => { const d = E('bar' + (hot ? ' hot' : ''), `<span class="bn">${name}</span><span class="tr"><span class="fl"></span></span>`); d.F = d.querySelector('.fl'); return d; }, B = { spin: bar('spin', true), rock: bar('rocking', false) };
  /** W: what the scene knows: {cam, wz, spin, rock (0..1 of the energy at the start), arrow, tipBase, tipWeight, stones} */
  function draw(t, s, W) {
    if (LAYER !== 'titles') captions(t); if (LAYER === 'caps') return; const S = (v) => toScreen(v, W.cam), e = (n) => en(n) - .01;
    { const on = s === 'hook', a = W.stopT; label(L.cw, on ? t : -9, -1, a - .10, 540, 240, { f: .16 }); label(L.ccw, on ? t : -9, a + .22, e('hook'), 540, 240, { f: .20 }); if (on && t < 1) L.cw.style.opacity = '1'; }
    { const on = s === 'both', a = st('both'), z = a + data.shots.stop, p = on ? W.stones.map(S) : [{ x: 0, y: 0 }, { x: 0, y: 0 }], y0 = 236; label(L.ccw2, on ? t : -9, a + .10, z + .45, p[0].x, p[0].y - 40, {}); label(L.cw2, on ? t : -9, a + .10, z - .05, p[1].x, p[1].y - 18, {}); label(L.rev, on ? t : -9, z + .12, e('both'), p[1].x, p[1].y + 8, {}); label(L.keep, on ? t : -9, z + .47, e('both'), p[0].x, p[0].y - 40, {}); }
    { const on = s === 'under', b = on ? S(W.tipBase) : { x: 0, y: 0 }, w = on ? S(W.tipWeight) : b; label(L.base, on ? t : -9, A.twisted + .05, e('under'), b.x + W.sideB * 26, b.y - 30, { anchor: W.sideB > 0 ? 0 : 1 }); label(L.wgt, on ? t : -9, A.weight - .30, e('under'), w.x - W.sideB * 26, w.y - 30, { anchor: W.sideB > 0 ? 1 : 0 }); label(L.see, on ? t : -9, A.curved_e + .1, e('under'), 540, 1590); }
    { const on = s === 'contact', p = on ? S(W.arrow) : { x: 0, y: 0 }; label(L.fr, on ? t : -9, st('contact') + .12, e('contact'), p.x - 60, p.y - 150, { anchor: 1 }); }
    { const on = ['wrong', 'contact', 'rock', 'drain', 'still', 'back'].includes(s); label(L.slow, on ? t : -9, st('wrong') + .1, e('back'), 540, 1590); }
    { const on = s === 'drain' || s === 'back', o = on ? (s === 'drain' ? sm(t, st('drain') + .05, st('drain') + .35) : 1 - sm(t, e('back') - .2, e('back'))) : 0; [['spin', W.spin, 250], ['rock', W.rock, 372]].forEach(([k, v, y]) => { put(B[k], 96, y, o); B[k].F.style.width = (888 * cl(v)).toFixed(1) + 'px'; }); }
    { const a = A.rattle - .22, b = data.shots.tap - .16, on = t >= a && t < b; if (!on) T.style.display = 'none'; else { size(T); T.I.style.transform = `translateY(${(115 * (1 - out3((t - a) / .55))).toFixed(2)}%)`; put(T, 540 - T._w / 2, 330, 1 - sm(t, b - .28, b)); } }
  }
  return { draw, caps, T };
}

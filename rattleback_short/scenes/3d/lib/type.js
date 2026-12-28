// scenes/3d/lib/type.js -- everything written on the picture, as a pure function of time. Captions: short groups; each word lights up in copper as it is spoken
// and grows by a few per cent about its own middle (a transform, so nothing else moves), and the words that carry the meaning act it out: "rock" rocks,
// "twist" ends up five degrees askew. Titles: few, each moves as its meaning does. No boxes anywhere. Two bars show where the energy is (from the simulation).
import { cl, mix, sm, fadeWin } from './common.js';
import { toScreen } from '/scenes/web/runtime.js';

const RGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, u) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * u)).join(',')})`;
const out3 = (u) => 1 - (1 - cl(u)) ** 3, back = (u) => { u = cl(u); return 1 - Math.pow(1 - u, 3) * Math.cos(u * 2.2); }, DIM = .76;                                // DIM: a word that is still to come
const LAYER = new URLSearchParams(location.search).get('layer');                                       // 'caps' | 'titles': one of the two alone (tools/typelayer.py)
export function buildType({ ov, data, A, st, en, D }) {
  const P = data.palette, INK = RGB(P.ink), HOT = RGB(P.accent), root = ov.root;
  const E = (cls, html = '') => { const d = document.createElement('div'); d.className = 'ty ' + cls; d.innerHTML = html; d.style.display = 'none'; root.appendChild(d); return d; };
  const put = (d, x, y, o = 1, tf = '') => { if (o < .004) { d.style.display = 'none'; return false; } d.style.display = 'block'; d.style.opacity = o.toFixed(3); d.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)${tf}`; return true; };
  const size = (d) => { if (d._w) return d; d.style.display = 'block'; d._w = d.offsetWidth; d._h = d.offsetHeight; return d; };

  // ================================================================== captions
  const caps = data.caps.map((g, i) => { const d = E('cap ' + g.tone); d.innerHTML = g.lines.map((l) => `<div class="cl">${l.map((w) => `<span class="w${w.k ? ' k' : ''}">${w.w}</span>`).join('')}</div>`).join(''); const S = [...d.querySelectorAll('.w')]; return { ...g, d, W: g.lines.flat().map((w, j) => ({ ...w, el: S[j] })), i }; });
  caps.forEach((g, i) => { const n = caps[i + 1]; g.in = i ? g.a - .055 : -1; g.out = n ? Math.min(n.a - .055, g.b + .42) : D + 1; g.W.forEach((w, j) => { w.n = j + 1 < g.W.length ? g.W[j + 1].a : Math.max(w.b, w.a + .22) + .06; }); });
  function word(w, t) {
    const u = t - w.a, on = sm(t, w.a - .045, w.a + .055), act = on * (1 - sm(t, w.n - .02, w.n + .16)), keep = w.k ? 1 : 0, lit = Math.max(act, keep * on); let x = 0, y = 0, r = 0, k = 1 + (w.k ? .065 : .085) * act, o = mix(DIM, 1, on); const dec = (q) => (u < 0 ? 0 : Math.exp(-u * q));
    switch (w.fx) {
      case 'stay': k = 1; break;                                                                          // stops: the one word that does not move
      case 'pop': k += .10 * Math.exp(-(((u - .07) / .07) ** 2)); break;
      case 'shake': x = 11 * Math.sin(u * 62) * dec(3.4); r = 2.2 * Math.sin(u * 47) * dec(3.4); break;
      case 'rock': r = 5.5 * Math.sin(u * 15) * dec(3.6); break;
      case 'turn': r = -16 * (1 - back(u < 0 ? 0 : u / .5)) * on; break;
      case 'twist': r = -5.3 * sm(u, 0, .32); break;                                                       // the base's own angle
      case 'drop': y = -30 * (u < 0 ? sm(u, -.16, 0) : 1 - back(u / .34)); break;
      case 'slide': x = -34 * (u < 0 ? sm(u, -.12, 0) : 1 - out3(u / .5)); break;
      case 'fade': o = mix(DIM, 1, on) * mix(1, .45, sm(t, w.a + .20, w.a + .60)); break;
      default: }
    const e = w.el.style; e.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) rotate(${r.toFixed(3)}deg) scale(${k.toFixed(4)})`; e.opacity = o.toFixed(3); e.color = blend(INK, HOT, lit); }
  function captions(t) { for (const g of caps) { if (!(t >= g.in && t < g.out)) { if (g.d.style.display !== 'none') g.d.style.display = 'none'; continue; } const u = t - g.in, o = Math.min(cl(u / .10 + .15), 1 - sm(t, g.out - .07, g.out)), r = 1 - out3(u / .24); size(g.d); put(g.d, 0, g.y - g.d._h / 2 + 26 * r, o); g.W.forEach((w) => word(w, t)); } }

  // ================================================================== titles, labels, bars
  const title = (lines, cls = '') => { const d = E('ttl ' + cls, lines.map(([s, px, c = '']) => `<span class="ln" style="font-size:${px}px;${c ? `color:${c};` : ''}"><span class="in">${s}</span></span>`).join('')); d.I = [...d.querySelectorAll('.in')]; return d; };
  const reveal = (d, t, a, b, x, y, { anchor = 0, gapT = .075, len = .42, tf = '' } = {}) => { if (t < a - .01 || t > b) { d.style.display = 'none'; return false; } size(d); const o = 1 - sm(t, b - .16, b); d.I.forEach((q, i) => { q.style.transform = `translateY(${(112 * (1 - out3((t - a - gapT * i) / len))).toFixed(2)}%)`; }); return put(d, x - d._w * anchor, y, o, tf); };
  const label = (d, t, a, b, x, y, { anchor = .5, f = .16, o = 1, rise = 18 } = {}) => { const q = fadeWin(t, a, b, f) * o; if (q < .004) { d.style.display = 'none'; return 0; } size(d); const X = Math.min(1080 - 44 - d._w * (1 - anchor), Math.max(44 + d._w * anchor, x)); put(d, X - d._w * anchor, y + rise * (1 - out3((t - a) / .35)), q); d._x = X; return q; };
  const L = (html, cls = 'lbl') => E(cls, html), T = { cw: title([['clockwise', 176]]), ccw: title([['anticlockwise', 150, P.accent]]), y: title([['1896', 300]]), never: title([['never', 128], ['turns back', 178, P.accent]]), name: title([['Rattleback', 200]]) };
  const N = [['1', 'flat', 'base'], ['2', 'round', 'base'], ['3', 'twisted', 'base']].map(([n, w, b], i) => ({ num: E('num', n), eye: E('eye', ['First try', 'Second try', 'Third try'][i]), big: title([[w, [226, 208, 184][i], P.accent]]), sub: title([[b, [112, 104, 92][i]]]) }));
  const B_ = { cw2: L('spun <b>clockwise</b>'), ccw2: L('spun <b>anticlockwise</b>'), rev: L('it turns <b class="hot">back</b>'), keep: L('it <b>keeps going</b>'), halt: L('it just <b class="hot">stops</b>'), deg: L('<b class="hot dg">0°</b>'), base: L('line of the <b class="hot">base</b>'), wgt: L('line of the <b>weight</b>'), side: L('sideways <b class="hot">push</b>'), slow: L('slow motion', 'foot'), see: L('see-through view', 'foot'), page: L('page re-created', 'foot') };
  const strike = ov.line(P.accent, 15); strike.setAttribute('opacity', 0); strike.setAttribute('stroke-linecap', 'round'); strike.ownerSVGElement.style.zIndex = 9; strike.style.filter = 'drop-shadow(0 2px 4px rgba(20,12,6,.5))';
  const bar = (name, hot) => { const d = E('bar' + (hot ? ' hot' : ''), `<span class="bn">${name}</span><span class="tr"><span class="fl"></span></span>`); d.F = d.querySelector('.fl'); return d; }, B = { spin: bar('spin', true), rock: bar('rocking', false) };
  // a try: its number as a tall copper outline, what it is, and the word doing what the base does
  const attempt = (i, t, a, b, tf = '', y = 262) => { const { num, eye, big, sub } = N[i]; if (!(t >= a && t < b)) { [num, eye, big, sub].forEach((d) => { d.style.display = 'none'; }); return; } [num, eye, big, sub].forEach(size); const o = 1 - sm(t, b - .16, b), u = out3((t - a) / .5), X = 76, x1 = X + num._w + 34; put(num, X, y + 40 * (1 - u), o * cl((t - a) / .12)); put(eye, x1, y - 8, o * sm(t, a + .08, a + .28)); reveal(big, t, a + .08, b, x1, y + 38, { tf }); reveal(sub, t, a + .20, b, x1 + big._w - 4, y + 38 + ([226, 208, 184][i] - [112, 104, 92][i]) * .86 - 4, {}); };
  /** W: what the scene knows: {cam, spin, rock (0..1 of the energy at the start), arrow, arrowTip, tipBase, tipWeight, deg, stones} */
  function draw(t, s, W) {
    if (LAYER !== 'titles') captions(t); if (LAYER === 'caps') return; const S = (v) => toScreen(v, W.cam), e = (n) => en(n) - .01, on = (n) => (s === n ? t : -9); strike.setAttribute('opacity', 0);
    // ---- the hook: CLOCKWISE is crossed out as the stone stops, and the other way takes its place
    { const a = -1, b = A.turns - .03; if (reveal(T.cw, t, a, b, 540, 250, { anchor: .5 })) { const u = out3((t - A.stops + .02) / .28); if (u > 0) { const x0 = 540 - T.cw._w / 2 - 22, x1 = 540 + T.cw._w / 2 + 22; strike.setAttribute('points', `${x0},${352} ${mix(x0, x1, u).toFixed(1)},${mix(352, 326, u).toFixed(1)}`); strike.setAttribute('opacity', (1 - sm(t, b - .16, b)).toFixed(3)); } } }
    reveal(T.ccw, t, A.turns + .02, e('turn'), 540, 262, { anchor: .5, tf: '' });
    { const a = st('both'), z = a + data.shots.stop - .30, p = s === 'both' ? W.stones.map(S) : [{ x: 0, y: 0 }, { x: 0, y: 0 }]; label(B_.ccw2, on('both'), a + .06, z + .30, p[0].x, p[0].y - 52); label(B_.cw2, on('both'), a + .06, z - .05, p[1].x, p[1].y - 18); label(B_.rev, on('both'), z + .10, e('both'), p[1].x, p[1].y - 18); label(B_.keep, on('both'), z + .32, e('both'), p[0].x, p[0].y - 52); }
    reveal(T.y, t, A.year - .10, e('desk'), 540, 236, { anchor: .5 });
    label(B_.page, on('desk'), st('desk') + .12, e('desk'), 800, 1588, { rise: 0 });
    // ---- the three tries
    { const u = t - A.flatw + .10; attempt(0, t, A.starting - .06, e('build1')); if (u > 0) { const q = N[0].big.style; if (q.display !== 'none') q.transform += ` scale(1, ${(1 - .16 * Math.exp(-((u - .16) ** 2) / .006)).toFixed(4)})`; } } label(B_.halt, on('scrape'), A.stops2 + .02, e('scrape'), 540, 300);
    attempt(1, t, A.roundw - .10, A.sonow - .12, ` rotate(${(5 * Math.sin((t - A.roundw) * 9) * Math.exp(-Math.max(0, t - A.roundw) * 1.1)).toFixed(3)}deg)`); reveal(T.never, t, A.butit - .02, e('never1'), 540, 250, { anchor: .5 });
    attempt(2, t, A.twistw - .30, e('skew'), ` rotate(${(-5.3 * sm(t, A.twistw - .05, A.degrees)).toFixed(3)}deg)`);
    { const k = s === 'skew', d = B_.deg; if (k) { d.querySelector('b').textContent = Math.round(W.deg) + '°'; } const p = k ? S(W.tipBase) : { x: 0, y: 0 }, q = k ? S(W.tipWeight) : p; label(d, on('skew'), A.twistw + .05, e('skew'), Math.max(p.x, q.x) - 40, Math.min(p.y, q.y) - 150, { rise: 0 }); }
    { const k = s === 'apart', b = k ? S(W.tipB2) : { x: 0, y: 0 }, w = k ? S(W.tipW2) : b, up = b.y < w.y; label(B_.base, on('apart'), st('apart') + .06, e('apart'), 540, 262); label(B_.wgt, on('apart'), A.weight - .45, e('apart'), 540, 346); label(B_.see, on('apart'), st('apart') + .3, e('apart'), 540, 1588, { rise: 8 }); }
    { const k = s === 'nudge', p = k ? S(W.arrowTip) : { x: 0, y: 0 }; label(B_.side, on('nudge'), A.pushes - .02, e('nudge'), 540, 300); }
    { const k = ['boat', 'nudge', 'always1', 'drain', 'pound', 'halt2', 'alive', 'again'].includes(s); label(B_.slow, k ? t : -9, st('boat') + .1, e('again'), 540, 1588, { rise: 0 }); } { const k = s === 'scrape' ? st('scrape') : st('swell'); if (s === 'scrape' || s === 'swell') label(B_.slow, t, s === 'scrape' ? st('scrape') + .05 : A.balances, e(s), 540, 1588, { rise: 0 }); }
    if (s === 'tap') label(B_.slow, t, data.shots.tap - .5, data.shots.tap + .9, 540, 1588, { rise: 0 });
    { const k = ['drain', 'pound', 'halt2', 'alive', 'again'].includes(s), o = k ? sm(t, st('drain') + .05, st('drain') + .35) * (1 - sm(t, e('again') - .25, e('again'))) : 0; [['spin', W.spin, 246], ['rock', W.rock, 366]].forEach(([q, v, y]) => { put(B[q], 96, y, o); B[q].F.style.width = (888 * cl(v)).toFixed(1) + 'px'; }); }
    { const a = A.rattle - .16, b = data.shots.tap - .10, r = 3.2 * Math.sin((t - a) * 17) * Math.exp(-Math.max(0, t - a) * 2.6); reveal(T.name, t, a, b, 540, 270, { anchor: .5, tf: ` rotate(${r.toFixed(3)}deg)` }); }
  }
  return { draw, caps, T };
}

// scenes/3d/lib/type.js -- everything written on the picture, as a pure function of time. Captions: short groups; each word lights up as it is
// spoken and grows by a few per cent about its own middle (a transform, so nothing else moves), and the words that carry the meaning act it out:
// "whirls" goes round, "expands" opens out. Titles: few, each built and moved in its own way. No boxes anywhere.
import { cl, mix, lin, sm, fadeWin } from './common.js';
import { ease } from '/scenes/web/runtime.js';

const RGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, u) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * u)).join(',')})`;
const out3 = (u) => 1 - (1 - cl(u)) ** 3, back = (u) => { u = cl(u); return 1 - Math.pow(1 - u, 3) * Math.cos(u * 2.2); };

const DIM = .76;                                                                                       // a word that is still to come
const LAYER = new URLSearchParams(location.search).get('layer');                                       // 'caps' | 'titles': one of the two alone (tools/typelayer.py)
export function buildType({ ov, data, A, st, en, D, scr }) {
  const P = data.palette, INK = RGB(P.ink), HOT = RGB(P.accent), PALE = RGB(P.accent2), POS = RGB(P.pos), NEG = RGB(P.neg), root = ov.root;
  const E = (cls, html = '') => { const d = document.createElement('div'); d.className = 'ty ' + cls; d.innerHTML = html; d.style.display = 'none'; root.appendChild(d); return d; };
  const put = (d, x, y, o = 1, k = 1) => { if (o < .004) { d.style.display = 'none'; return false; } d.style.display = 'block'; d.style.opacity = o.toFixed(3); d.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)${k === 1 ? '' : ` scale(${k.toFixed(4)})`}`; return true; };
  const size = (d) => { if (d._w) return d; d.style.display = 'block'; d._w = d.offsetWidth; d._h = d.offsetHeight; return d; };
  const chars = (s, cls = 'ch') => [...s].map((c) => `<span class="${cls}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');

  // ================================================================== captions
  const LET = new Set(['step', 'wake', 'apart', 'press', 'spin', 'out', 'slow']);
  const caps = data.caps.map((g, i) => { const d = E('cap ' + g.tone), W = []; d.innerHTML = g.lines.map((l) => `<div class="cl">${l.map((w) => `<span class="w${w.k ? ' k' : ''}${LET.has(w.fx) ? ' let' : ''}">${LET.has(w.fx) ? chars(w.w) : w.w}</span>`).join('')}</div>`).join(''); const S = [...d.querySelectorAll('.w')]; g.lines.flat().forEach((w, j) => W.push({ ...w, el: S[j], ch: [...S[j].querySelectorAll('.ch')] })); return { ...g, d, W, i }; });
  caps.forEach((g, i) => { const n = caps[i + 1]; g.in = i ? g.a - .055 : g.a - .10; g.out = n ? Math.min(n.a - .055, g.b + .42) : D; g.W.forEach((w, j) => { w.n = j + 1 < g.W.length ? g.W[j + 1].a : Math.max(w.b, w.a + .22) + .06; }); });
  function word(w, t, g, line, tone) {
    const u = t - w.a, on = sm(t, w.a - .045, w.a + .055), act = on * (1 - sm(t, w.n - .02, w.n + .16)), col = w.fx === 'hot' ? POS : w.fx === 'cold' ? NEG : tone === 'orange' ? PALE : HOT, keep = w.k ? 1 : 0;
    let x = 0, y = 0, k = 1 + (w.k ? .065 : .085) * act, o = mix(DIM, 1, on); const lit = Math.max(act, keep * on);
    const each = (f) => { const n = w.ch.length; w.ch.forEach((c, i) => { const q = f(i, (i - (n - 1) / 2), n); c.style.transform = `translate(${(q.x || 0).toFixed(2)}px, ${(q.y || 0).toFixed(2)}px)`; if (q.o !== undefined) c.style.opacity = q.o.toFixed(3); if (q.c !== undefined) c.style.color = blend(INK, col, q.c); }); };
    switch (w.fx) {
      case 'drop': y = -30 * (u < 0 ? sm(u, -.16, 0) : 1 - back(u / .34)); break;                                   // down: it falls into place
      case 'rise': y = 30 * (u < 0 ? sm(u, -.16, 0) : 1 - back(u / .34)); break;
      case 'pop': k += .10 * Math.exp(-(((u - .07) / .07) ** 2)); break;
      case 'stay': k = 1 + .04 * act; break;                                                             // stays: the one word that does not move
      case 'fade': o = mix(DIM, 1, on) * mix(1, .55, sm(t, w.a + .24, w.a + .75)); break;                 // leaves, gone, power, nothing: it goes out
      case 'step': each((i, c, n) => ({ o: u < 0 ? DIM : Math.floor(u / .055) >= i ? 1 : .25, c: u >= 0 && Math.floor(u / .055) >= i ? act : 0 })); o = 1; break;                       // pixel by pixel: letter by letter, in hard steps
      case 'wake': each((i, c, n) => ({ c: sm(t, w.a - .02 + .30 * i / n, w.a + .10 + .30 * i / n), o: mix(DIM, 1, sm(t, w.a - .04 + .30 * i / n, w.a + .06 + .30 * i / n)) })); o = 1; break;
      case 'apart': each((i, c, n) => ({ x: c * 5.2 * ease.inOut(cl(u / .75)), y: Math.sin(i * 2.4) * 9 * ease.inOut(cl(u / .75)) })); break;
      case 'press': each((i, c) => ({ x: c * 3.6 * (1 - out3(u / .30)) })); break;                          // attract, press: the letters close up
      case 'spin': each((i) => ({ x: u < 0 ? 0 : 7 * (Math.cos(u * 15 - i * .9) - Math.cos(i * .9)) * Math.exp(-u * 2.8), y: u < 0 ? 0 : 13 * Math.sin(u * 15 - i * .9) * Math.exp(-u * 2.4) * cl(u * 12) })); break;    // whirls: every letter goes round its place
      case 'out': each((i, c, n) => ({ x: c * 3 * ease.inOut(cl(u / .5)), c: u < 0 ? 0 : lit * sm(u, .30 * Math.abs(c) / n, .12 + .55 * Math.abs(c) / n) })); break;   // outwards: from its middle to both ends
      case 'slow': each((i) => ({ y: u < 0 ? 0 : 11 * Math.sin(24 * (1 - Math.exp(-u * 3.2)) - i * .7) * Math.exp(-u * 1.9) * cl(u * 12) })); break;                     // slows down: a quick wave that comes to rest
      default: }
    const e = w.el.style; e.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${k.toFixed(4)})`; e.opacity = o.toFixed(3); if (w.fx !== 'wake' && w.fx !== 'step' && w.fx !== 'out') e.color = blend(INK, col, lit); }
  function captions(t) { for (const g of caps) { const on = t >= g.in && t < g.out; if (!on) { if (g.d.style.display !== 'none') g.d.style.display = 'none'; continue; } const u = t - g.in, o = Math.min(cl(u / .10 + .15), 1 - sm(t, g.out - .07, g.out)), r = (1 - out3(u / .24)); size(g.d); if (!g.k) { g.d.style.display = 'block'; g.k = Math.min(1, ...[...g.d.querySelectorAll('.cl')].map((l) => { const W = l.children, z = W[W.length - 1]; return 940 / (z.offsetLeft + z.offsetWidth - W[0].offsetLeft); })); g.d.style.transformOrigin = '50% 50%'; } put(g.d, 0, g.y - g.d._h / 2 + 26 * r, o, g.k); g.W.forEach((w) => word(w, t, g, 0, g.tone)); } }

  // ================================================================== titles: lines that rise out of their own baseline (a mask), then something of their own
  const title = (lines, cls = '') => { const d = E('ttl ' + cls, lines.map(([s, px, c = '', split]) => `<span class="ln" style="font-size:${px}px;${c ? `color:${c};` : ''}"><span class="in">${split ? chars(s) : s}</span></span>`).join('')); d.I = [...d.querySelectorAll('.in')]; d.C = d.I.map((q) => [...q.querySelectorAll('.ch')]); return d; };
  const reveal = (d, t, a, b, x, y, { anchor = 0, gapT = .075, len = .42, dx = 0, at = null } = {}) => { if (t < a - .01 || t > b) { d.style.display = 'none'; return false; } size(d); const o = 1 - sm(t, b - .16, b); d.I.forEach((q, i) => { q.style.transform = `translateY(${(112 * (1 - out3((t - (at ? at[i] : a + gapT * i)) / len))).toFixed(2)}%)`; }); return put(d, x - d._w * anchor + dx, y, o); };
  const HOTC = P.pos, COLD = P.neg;
  const T = { c1: title([['Spin', 262, P.accent, 1]]), c2: title([['Pressure', 184, P.accent, 1]]), c3: title([['Friction', 200, P.accent, 1]]), no: title([['Heater', 168], ['Coolant', 168], ['Moving', 168], ['parts', 168]]), mil: null, not: title([['Not the', 150], ['whole answer', 150, P.accent]]), warm: title([['As warm', 150], ['as before', 178, P.accent]]), three: title([['3× faster', 190]]), cre: title([['Nothing', 178], ['created', 178, P.accent]]), arg: title([['Still', 128], ['debated', 214, P.accent]]), nm: title([['Nothing', 142], ['moves but', 142], ['the air', 190, P.accent]]) };
  const N = [1, 2, 3].map((n) => ({ num: E('num pale', String(n)), eye: E('eye', 'Clue') })), S = (cls, html) => E(cls, html);
  // temperatures: a big figure that can count, its unit, and the same in degrees Fahrenheit
  const temp = (px, col) => { const d = E('dig', `<span class="v" style="display:inline-block;text-align:right"></span><span style="font-size:${Math.round(px * .5)}px;vertical-align:${Math.round(px * .30)}px;margin-left:.06em">°C</span><div class="f" style="font-family:'Barlow Semi Condensed';font-weight:600;font-size:${Math.max(40, Math.round(px * .30))}px;line-height:1.25;letter-spacing:.01em;opacity:.92"></div>`); d.style.fontSize = px + 'px'; d.style.color = col; d.style.filter = 'drop-shadow(0 2px 3px rgba(5,18,16,.4)) drop-shadow(0 6px 22px rgba(5,18,16,.45))'; d.V = d.querySelector('.v'); d.F = d.querySelector('.f'); return d; };
  const num = (v) => String(Math.round(v)).replace('-', '−'), F_ = (c) => c * 9 / 5 + 32;
  const showT = (d, v, x, y, o, { k = 1, anchor = 0, f = true, col } = {}) => { if (o < .004) { d.style.display = 'none'; return; } d.V.textContent = num(v); d.F.textContent = f ? `${num(F_(v))} °F` : ''; if (col) d.style.color = col; d.style.display = 'block'; const w = d.offsetWidth; put(d, x - w * anchor, y, o, k); };
  const K = { hot: temp(196, HOTC), cold: temp(172, COLD), room: temp(230, P.ink), fr: temp(270, COLD), bo: temp(270, HOTC), rh: temp(230, HOTC), rc: temp(230, COLD), mx: temp(150, P.ink) };
  const MIL = E('dig'), MILS = S('lbl', 'turns a minute'); MIL.style.fontSize = '208px'; MIL.style.filter = 'drop-shadow(0 2px 3px rgba(5,18,16,.4)) drop-shadow(0 6px 22px rgba(5,18,16,.45))'; const DG = [...'1,000,000'].map((c) => { const s = document.createElement('span'); s.textContent = c; s.style.display = 'inline-block'; s.style.width = c === ',' ? '.23em' : '.47em'; s.style.textAlign = 'center'; MIL.appendChild(s); return s; });
  const LB = { slots: S('lbl', 'six slots, <b>all aimed sideways</b>'), cone: S('lbl', 'the <b>cone</b>'), out: S('lbl', '<b>outer air</b> gets out'), dn: S('lbl', 'inner whirl: <b>down</b>'), up: S('lbl', 'outer whirl: <b>up</b>'), hi: S('lbl', '<b>high</b> pressure'), lo: S('lbl', '<b>low</b> pressure'), seen: S('lbl sm', 'seen from above'), fm: S('lbl', '<b>fast</b> middle'), sl: S('lbl', '<b>slower</b> outside'), en: S('lbl', '<b>energy</b> moves outwards'), c4: S('lbl', '<b>4 parts</b> cold'), h1: S('lbl', '<b>1 part</b> hot'), a1: S('lbl', '<b>friction?</b>'), a2: S('lbl', '<b>pressure?</b>'), a3: S('lbl', '<b>sound waves?</b>'), gun: S('lbl', 'a <b>vortex tube</b>\nat work') };
  for (const k of ['a1', 'a2', 'a3']) LB[k].style.fontSize = '78px';
  const FT = { col: S('foot', 'colours show the air’s heat · tube drawn shorter'), slow: S('foot', 'slowed down more than 10,000 times'), typ: S('foot', 'typical tube, air at 7 bar (100 psi)'), sim: S('foot', 'flow from a simulation · speed differences exaggerated'), once: S('foot', 'the same air, seen from above'), mixf: S('foot', 'worked out from a maker’s figures') };
  const lines = Array.from({ length: 6 }, () => { const l = ov.line(P.ink, 3); l.setAttribute('opacity', 0); l.style.filter = 'drop-shadow(0 1px 3px rgba(5,18,16,.6))'; return l; }), dots = Array.from({ length: 6 }, () => { const c = ov.dot(P.accent, 7); c.setAttribute('opacity', 0); return c; });
  const line = (i, pts, o, col = P.ink, w = 3) => { const l = lines[i]; l.setAttribute('points', pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')); l.setAttribute('stroke', col); l.setAttribute('stroke-width', w); l.setAttribute('opacity', o.toFixed(3)); }, dot = (i, p, o, col = P.accent) => { const c = dots[i]; c.setAttribute('cx', p[0].toFixed(1)); c.setAttribute('cy', p[1].toFixed(1)); c.setAttribute('fill', col); c.setAttribute('opacity', o.toFixed(3)); };
  const label = (d, t, a, b, x, y, { anchor = .5, rise = 18 } = {}) => { const o = fadeWin(t, a, b, .16); if (o < .004) { d.style.display = 'none'; return 0; } size(d); const X = Math.min(1080 - 44 - d._w * (1 - anchor), Math.max(44 + d._w * anchor, x)); put(d, X - d._w * anchor, y + rise * (1 - out3((t - a) / .35)), o); d._x = X; return o; };
  // a label with a hairline to the thing it names: the line draws itself from the word to the thing
  const point = (i, d, t, a, b, x, y, to, { anchor = .5, col = P.ink, from = [0, 62] } = {}) => { const o = label(d, t, a, b, x, y, { anchor }); if (!o) return; const p0 = [d._x + from[0], y + from[1]], u = out3((t - a - .08) / .4), p1 = [mix(p0[0], to[0], u), mix(p0[1], to[1], u)]; line(i, [p0, p1], o * .9, col, 3); dot(i, p1, o, col); };
  const foot = (d, t, a, b, y = 1588) => label(d, t, a, b, 540, y, { rise: 8 });
  // a clue: its number as a tall copper outline, a hairline that draws itself, and the word
  const clue = (i, q, t, a, w, b, y = 270) => { const { num: n, eye } = N[i]; if (!(t >= a && t < b)) { n.style.display = eye.style.display = q.style.display = 'none'; return; } size(n); size(eye); size(q); const o = 1 - sm(t, b - .16, b), u = out3((t - a) / .5), X = 84; put(n, X - 6, y + 40 * (1 - u), o * cl((t - a) / .12)); put(eye, X + n._w + 34, y - 6, o * sm(t, a + .10, a + .30)); line(5, [[X + n._w + 34 + eye._w + 22, y + 20], [mix(X + n._w + 34 + eye._w + 22, 984, out3((t - a - .08) / .6)), y + 20]], o * sm(t, a + .08, a + .2), P.copper, 4);
    const s = [(c, j, m) => ({ y: 16 * Math.sin((t - w) * 15 - j * 1.1) * Math.exp(-(t - w) * 2.6) }), (c, j, m) => ({ x: (j - (m - 1) / 2) * 13 * (1 - out3((t - w) / .35)) }), (c, j, m) => ({ x: 7 * Math.sin((t - w) * 38 + j * 2.1) * Math.exp(-(t - w) * 5) })][i]; q.C[0].forEach((c, j) => { const r = t < w ? {} : s(c, j, q.C[0].length); c.style.transform = `translate(${(r.x || 0).toFixed(2)}px, ${(r.y || 0).toFixed(2)}px)`; }); reveal(q, t, w - .16, b, X + n._w + 34, y + 52, { len: .32 }); };

  function draw(t, s) {
    if (LAYER !== 'titles') captions(t); if (LAYER === 'caps') return; lines.forEach((l) => l.setAttribute('opacity', 0)); dots.forEach((c) => c.setAttribute('opacity', 0)); const E_ = (n) => en(n) - .015, off = (d) => { d.style.display = 'none'; }, B = (n) => st(n);
    // ---- the hook: both ends start at the same 21 degrees and race apart on their words
    { const on = s === 'hero', pop = (u) => 1 + .10 * Math.exp(-(((u - .10) / .09) ** 2)); if (on) { const o = 1 - sm(t, E_('hero') - .10, E_('hero')), uh = cl((t - A.heat + .04) / .42), uc = cl((t - A.cold + .04) / .40), ho = sm(t, A.heat - .10, A.heat + .02), co = sm(t, A.cold - .10, A.cold + .02), ph = scr(1.3, 10.3, 0), pc = scr(1.0, -.9, 0); showT(K.hot, mix(21, 127, ease.out(uh)), 1010, 262, o * ho, { anchor: 1, k: pop(t - A.heat) }); showT(K.cold, mix(21, -9, ease.out(uc)), 48, 1062, o * co, { k: pop(t - A.cold) }); } else { off(K.hot); off(K.cold); } }
    // ---- one stream in, two streams out
    s === 'enter' ? showT(K.room, 21, 84, 270 + 26 * (1 - out3((t - B('enter')) / .35)), Math.min(sm(t, B('enter'), B('enter') + .14), 1 - sm(t, E_('enter') - .12, E_('enter')))) : off(K.room);
    { const a = A.freezing - .12, v = mix(21, -9, ease.out(cl((t - a) / .55))); s === 'frost' ? showT(K.fr, v, 64, 800, Math.min(sm(t, a - .1, a + .04), 1 - sm(t, E_('frost') - .10, E_('frost')))) : off(K.fr); }
    { const a = A.hotter - .10, v = mix(21, 127, ease.out(cl((t - a) / .75))); s === 'boil' ? showT(K.bo, v, 84, 262, Math.min(sm(t, a - .1, a + .04), 1 - sm(t, E_('boil') - .10, E_('boil')))) : off(K.bo); }
    foot(FT.typ, t, A.freezing + .1, E_('boil'));
    { const at = [A.heater - .16, A.coolant - .16, A.nomoving - .16, A.nomoving - .10]; if (!T.no.bar) T.no.bar = [...T.no.children].map((l) => { const i = document.createElement('i'); i.style.cssText = `position:absolute;left:24px;top:52%;height:14px;background:${P.accent};border-radius:3px;transform-origin:0 50%;`; l.style.position = 'relative'; l.appendChild(i); return i; });
      if (reveal(T.no, t, A.heater - .16, E_('parts'), 84, 262, { at, len: .30 })) T.no.I.forEach((el, i) => { const hit = [A.heater + .22, A.coolant + .22, A.nomoving + .30, A.nomoving + .42][i], u = out3((t - hit) / .22), k = T.no.bar[i]; el.style.opacity = mix(1, .66, u); k.style.width = el.getBoundingClientRect().width + 32 + 'px'; k.style.transform = `rotate(-1.6deg) scaleX(${u.toFixed(4)})`; k.style.opacity = u > 0 ? 1 : 0; }); }
    // ---- clue 1
    clue(0, T.c1, t, A.clue1 - .20, A.spinw, E_('inlet')); label(LB.slots, t, A.fired - .1, E_('jets'), 540, 300);
    { const a = A.million - .25, b = E_('climb'), o = fadeWin(t, a, b, .14); if (s === 'climb' && o > .004) { const v = Math.min(1e6, Math.round(10 ** mix(2, 6.004, ease.out(cl((t - a) / .52))))), S_ = v.toLocaleString('en-US').padStart(9, ' '); DG.forEach((q, i) => { q.textContent = S_[i] === ' ' ? '' : S_[i]; }); put(MIL, 540 - size(MIL)._w / 2, 262, o); label(MILS, t, A.turns - .12, b, 540, 462); } else { off(MIL); off(MILS); } }
    foot(FT.slow, t, B('climb') + .15, E_('climb')); foot(FT.col, t, B('inlet') + .1, E_('inlet'));
    // ---- the way back
    point(0, LB.cone, t, A.cone - .08, A.outer - .1, 250, 330, scr(-.25, 9.62, 0)); point(1, LB.out, t, A.outer - .02, E_('cone'), 540, 300, scr(.92, 10.75, .3), { from: [120, 66] });
    if (s === 'twin') { point(0, LB.dn, t, A.sonow + .1, E_('twin'), 832, 640, scr(.18, 4.6, .1), { from: [-232, 30] }); point(1, LB.up, t, A.inside - .05, E_('twin'), 832, 860, scr(.93, 3.1, .3), { from: [-212, 30] }); } else { off(LB.up); off(LB.dn); }
    // ---- clue 2
    clue(1, T.c2, t, A.clue2 - .20, A.pressure, A.squeezes + .05); s === 'squeeze' && point(0, LB.hi, t, A.squeezes + .28, E_('squeeze'), 760, 330, scr(.70, 3, -.62)); s !== 'squeeze' && off(LB.hi);
    s === 'slip' ? point(1, LB.lo, t, A.slips + .15, E_('slip'), 540, 330, scr(0, 3.05, -.12)) : off(LB.lo);
    foot(FT.once, t, B('squeeze') + .15, E_('squeeze'));
    reveal(T.not, t, A.cant - .16, E_('doubt'), 84, 262); reveal(T.three, t, A.faster - .06, E_('faster'), 540, 268, { anchor: .5 }); reveal(T.warm, t, A.warm - .30, E_('slow'), 84, 262);
    // ---- clue 3
    clue(2, T.c3, t, A.clue3 - .20, A.friction, E_('layers')); if (s === 'rubbing') { point(0, LB.fm, t, A.fast + .0, E_('rubbing'), 330, 300, scr(-.05, 3.69, .02)); point(1, LB.sl, t, A.around + .0, E_('rubbing'), 730, 400, scr(.74, 3.15, -.50)); } else { off(LB.fm); off(LB.sl); }
    label(LB.en, t, A.energy - .05, E_('handon'), 540, 300); foot(FT.sim, t, B('rubbing') + .15, E_('rubbing'));
    { const on = s === 'result', b = E_('result'); if (on) { const oc = Math.min(sm(t, A.cold3 - .10, A.cold3 + .05), 1 - sm(t, b - .12, b)), oh = Math.min(sm(t, A.hot - .12, A.hot + .04), 1 - sm(t, b - .12, b)); showT(K.rh, 127, 84, 262, oh); showT(K.rc, -9, 64, 820, oc * (1 - sm(t, A.outside - .1, A.outside + .1))); } else { off(K.rh); off(K.rc); } }
    // ---- mixed again
    reveal(T.cre, t, A.nothing - .10, A.mixed - .12, 84, 262); if (s === 'mix') { label(LB.c4, t, A.mixed - .10, E_('mix'), 372, 290); label(LB.h1, t, A.mixed + .06, E_('mix'), 752, 290); } else { off(LB.c4); off(LB.h1); }
    s === 'dial' ? showT(K.mx, 18, 1010, 280, Math.min(sm(t, A.almost - .05, A.almost + .12), 1 - sm(t, E_('dial') - .12, E_('dial'))), { anchor: 1 }) : off(K.mx); foot(FT.mixf, t, A.almost, E_('dial'));
    // ---- what is not settled
    reveal(T.arg, t, A.argue - .30, E_('argue'), 84, 262);
    if (s === 'argue') { const q = (d, i, y) => { const w = .5 + .5 * Math.sin(t * 5.2 - i * 2.1); label(d, t, A.argue - .12 + i * .16, E_('argue'), 84, y, { anchor: 0 }); if (d.style.display !== 'none') d.style.opacity = (d.style.opacity * mix(.66, 1, w)).toFixed(3); }; q(LB.a1, 0, 640); q(LB.a2, 1, 748); q(LB.a3, 2, 856); } else for (const k of ['a1', 'a2', 'a3']) off(LB[k]);
    reveal(T.nm, t, A.withnothing - .05, E_('still'), 84, 262); label(LB.gun, t, A.already + .1, E_('mill'), 72, 270, { anchor: 0 });
  }
  return { draw, caps, T };
}

// scenes/3d/lib/type.js -- everything written on the picture, as a pure function of time. Captions: short groups; each word lights up as it is
// spoken and grows by a few per cent about its own middle (a transform, so nothing else moves), and the words that carry the meaning act it out:
// "down" drops, "drift apart" drifts apart. Titles: few, each built and moved in its own way. No boxes anywhere.
import { cl, mix, lin, sm, fadeWin } from './common.js';
import { ease } from '/scenes/web/runtime.js';

const RGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, u) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * u)).join(',')})`;
const out3 = (u) => 1 - (1 - cl(u)) ** 3, back = (u) => { u = cl(u); return 1 - Math.pow(1 - u, 3) * Math.cos(u * 2.2); };

const DIM = .76;                                                                                       // a word that is still to come
const LAYER = new URLSearchParams(location.search).get('layer');                                       // 'caps' | 'titles': one of the two alone (tools/typelayer.py)
export function buildType({ ov, data, A, st, en, D, scr, camera, camera2, gap, X0, DV, bitAt, wave, coilAt, gapAt }) {
  const P = data.palette, INK = RGB(P.ink), HOT = RGB(P.accent), PALE = RGB(P.accent2), POS = RGB(P.pos), NEG = RGB(P.neg), root = ov.root;
  const E = (cls, html = '') => { const d = document.createElement('div'); d.className = 'ty ' + cls; d.innerHTML = html; d.style.display = 'none'; root.appendChild(d); return d; };
  const put = (d, x, y, o = 1, k = 1) => { if (o < .004) { d.style.display = 'none'; return false; } d.style.display = 'block'; d.style.opacity = o.toFixed(3); d.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)${k === 1 ? '' : ` scale(${k.toFixed(4)})`}`; return true; };
  const size = (d) => { if (d._w) return d; d.style.display = 'block'; d._w = d.offsetWidth; d._h = d.offsetHeight; return d; };
  const chars = (s, cls = 'ch') => [...s].map((c) => `<span class="${cls}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');

  // ================================================================== captions
  const LET = new Set(['step', 'wake', 'apart', 'press', 'flicker', 'slosh', 'flip']);
  const caps = data.caps.map((g, i) => { const d = E('cap ' + g.tone), W = []; d.innerHTML = g.lines.map((l) => `<div class="cl">${l.map((w) => `<span class="w${w.k ? ' k' : ''}${LET.has(w.fx) ? ' let' : ''}">${LET.has(w.fx) ? chars(w.w) : w.w}</span>`).join('')}</div>`).join(''); const S = [...d.querySelectorAll('.w')]; g.lines.flat().forEach((w, j) => W.push({ ...w, el: S[j], ch: [...S[j].querySelectorAll('.ch')] })); return { ...g, d, W, i }; });
  caps.forEach((g, i) => { const n = caps[i + 1]; g.in = i ? g.a - .055 : g.a - .10; g.out = n ? Math.min(n.a - .055, g.b + .42) : D; g.W.forEach((w, j) => { w.n = j + 1 < g.W.length ? g.W[j + 1].a : Math.max(w.b, w.a + .22) + .06; }); });
  function word(w, t, g, line, tone) {
    const u = t - w.a, on = sm(t, w.a - .045, w.a + .055), act = on * (1 - sm(t, w.n - .02, w.n + .16)), col = w.fx === 'pos' ? POS : w.fx === 'neg' ? NEG : tone === 'orange' ? PALE : HOT, keep = w.k ? 1 : 0;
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
      case 'press': each((i, c) => ({ x: c * 7.5 * (1 - out3(u / .30)) })); break;                          // attract, press: the letters close up
      case 'flicker': each((i) => ({ o: u < 0 ? DIM : u > .62 ? 1 : mix(.35, 1, bitAt(t + i * .182, A.samefield)) })); o = 1; break;
      case 'slosh': each((i) => ({ x: u < 0 ? 0 : 9 * Math.sin(u * 13) * Math.exp(-u * 3.2) })); break;      // electrons: pushed to and fro
      case 'flip': each((i) => ({ y: u < 0 ? 0 : (i % 2 ? 1 : -1) * 9 * Math.sin(u * 22) * Math.exp(-u * 5) })); break;
      default: }
    const e = w.el.style; e.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${k.toFixed(4)})`; e.opacity = o.toFixed(3); if (w.fx !== 'wake' && w.fx !== 'step') e.color = blend(INK, col, lit); }
  function captions(t) { for (const g of caps) { const on = t >= g.in && t < g.out; if (!on) { if (g.d.style.display !== 'none') g.d.style.display = 'none'; continue; } const u = t - g.in, o = Math.min(cl(u / .10 + .15), 1 - sm(t, g.out - .07, g.out)), r = (1 - out3(u / .24)); size(g.d); put(g.d, 0, g.y - g.d._h / 2 + 26 * r, o); g.W.forEach((w) => word(w, t, g, 0, g.tone)); } }

  // ================================================================== titles: lines that rise out of their own baseline (a mask), then something of their own
  const title = (lines, cls = '') => { const d = E('ttl ' + cls, lines.map(([s, px, c = '', split]) => `<span class="ln" style="font-size:${px}px;${c ? `color:${c};` : ''}"><span class="in">${split ? chars(s) : s}</span></span>`).join('')); d.I = [...d.querySelectorAll('.in')]; d.C = d.I.map((q) => [...q.querySelectorAll('.ch')]); return d; };
  const reveal = (d, t, a, b, x, y, { anchor = 0, gapT = .075, len = .42, dx = 0 } = {}) => { if (t < a - .01 || t > b) { d.style.display = 'none'; return false; } size(d); const o = 1 - sm(t, b - .16, b); d.I.forEach((q, i) => { q.style.transform = `translateY(${(112 * (1 - out3((t - a - gapT * i) / len))).toFixed(2)}%)`; }); return put(d, x - d._w * anchor + dx, y, o); };
  const T = {
    q1: title([['Where’s the', 104], ['power?', 262, P.accent]]), q2: title([['Too little', 104], ['power', 262, P.accent, 1]]), q3: title([['What holds', 104], ['the picture?', 146]]),
    mhz: title([['13.56', 300], ['million times', 122], ['a second', 122]]), wake: title([['The chip', 118, '', 1], ['wakes up', 226, '', 1]]),
    opp: title([['Opposites', 124]]), att: title([['attract', 124, P.accent]]), nop: title([['No', 128], ['power', 300, '', 1]]), bi: title([['Stable', 128], ['both ways', 214]]) };
  const N = [1, 2, 3].map((n) => ({ num: E(n === 3 ? 'num pale' : 'num', String(n)), eye: E('eye', 'Problem') })), S = (cls, html) => E(cls, html);
  const LB = { coil: S('lbl', 'the phone’s <b>NFC coil</b>'), bits: S('lbl', 'the picture, <b>bit by bit</b>'), nofit: S('lbl', '<b>too big</b> for the gap'),
    l4: S('lbl sm', '<b>clear skin</b>'), l3: S('lbl sm', '<b>ink capsules</b>'), l2: S('lbl sm', '<b>pixel electrodes</b>'), l1: S('lbl sm', '<b>antenna and chip</b>'), pos: S('lbl', `<b class="sg" style="color:${P.pos}">+</b><b>white</b>`), neg: S('lbl', `<b class="sg" style="color:${P.neg}">−</b><b>black</b>`) };
  const FT = { slow: S('foot', 'slowed down'), thick: S('foot', 'layers drawn thicker'), big: S('foot', 'particles drawn bigger'), what: S('foot', 'if nothing held them'), days: S('foot', 'days pass') };
  const code = E('dig', ''); code.style.fontSize = '150px'; code.innerHTML = Array.from({ length: 9 }, () => '<span class="ty" style="display:block">0</span>').join(''); const digs = [...code.children];
  // thin copper lines and little marks, in the one SVG
  const lines = Array.from({ length: 6 }, () => { const l = ov.line(P.ink, 3); l.setAttribute('opacity', 0); l.style.filter = 'drop-shadow(0 1px 3px rgba(5,18,16,.6))'; return l; }), dots = Array.from({ length: 6 }, () => { const c = ov.dot(P.accent, 7); c.setAttribute('opacity', 0); return c; });
  const line = (i, pts, o, col = P.ink, w = 3) => { const l = lines[i]; l.setAttribute('points', pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')); l.setAttribute('stroke', col); l.setAttribute('stroke-width', w); l.setAttribute('opacity', o.toFixed(3)); }, dot = (i, p, o, col = P.accent) => { const c = dots[i]; c.setAttribute('cx', p[0].toFixed(1)); c.setAttribute('cy', p[1].toFixed(1)); c.setAttribute('fill', col); c.setAttribute('opacity', o.toFixed(3)); };
  const label = (d, t, a, b, x, y, { anchor = .5, rise = 18 } = {}) => { const o = fadeWin(t, a, b, .16); if (o < .004) { d.style.display = 'none'; return 0; } size(d); const X = Math.min(1080 - 44 - d._w * (1 - anchor), Math.max(44 + d._w * anchor, x)); put(d, X - d._w * anchor, y + rise * (1 - out3((t - a) / .35)), o); d._x = X; return o; };
  const foot = (d, t, a, b, y = 1588) => label(d, t, a, b, 540, y, { rise: 8 });
  // a problem: its number as a tall copper outline, a hairline that draws itself, and the question
  const problem = (i, q, t, a, b, y = 300) => { const { num, eye } = N[i]; const on = t >= a && t < b; if (!on) { num.style.display = eye.style.display = q.style.display = 'none'; return; } size(num); size(eye); size(q); const o = 1 - sm(t, b - .16, b), u = out3((t - a) / .5), X = 96; put(num, X - 6, y + 40 * (1 - u), o * cl((t - a) / .12)); put(eye, X + num._w + 34, y - 6, o * sm(t, a + .10, a + .30)); line(5, [[X + num._w + 34 + eye._w + 22, y + 20], [mix(X + num._w + 34 + eye._w + 22, 984, out3((t - a - .08) / .6)), y + 20]], o * sm(t, a + .08, a + .2), P.copper, 4); reveal(q, t, a + .10, b, X + num._w + 34, y + 58, { gapT: .10 }); };

  function draw(t, s, mixNow) {
    if (LAYER !== 'titles') captions(t); if (LAYER === 'caps') return; lines.forEach((l) => l.setAttribute('opacity', 0)); dots.forEach((c) => c.setAttribute('opacity', 0)); const E_ = (n) => en(n) - .015;
    problem(0, T.q1, t, A.problem - .30, A.socoil + .20);
    // ---- the coil in the phone, pointed out once
    { const o = label(LB.coil, t, st('fieldon') + .22, E_('fieldon'), 540, 330); if (o) { const p = scr(...coilAt(t)); line(0, [[LB.coil._x, 400], [mix(LB.coil._x, p[0], out3((t - st('fieldon') - .3) / .4)), mix(400, p[1] - 26, out3((t - st('fieldon') - .3) / .4))]], o); dot(0, p, o * sm(t, st('fieldon') + .55, st('fieldon') + .7)); } }
    // ---- 13.56 million: the figures run up and lock
    { const a = A.flips - .06, ok = reveal(T.mhz, t, a, E_('flip'), 96, 262, { gapT: .10 }); if (ok) { const u = out3((t - a) / .62), v = (13.56 * u).toFixed(2); T.mhz.I[0].textContent = v; } }
    foot(FT.slow, t, st('flip') + .12, E_('electrons'));
    // ---- the chip wakes up: the letters light one after another, from the side the current comes in, at the pace of the chip itself
    { const a = st('chip') + .06, d = T.wake; if (reveal(d, t, a, E_('chip'), 96, 268, { gapT: .06 })) { let i = 0; for (const L of d.C) for (const c of L) { const q = A.wakes + .02 + i * .052, on = sm(t, q, q + .07), fl = Math.exp(-(((t - q - .06) / .07) ** 2)); c.style.color = blend(INK, HOT, fl); c.style.opacity = mix(.20, 1, on).toFixed(3); i++; } } }
    // ---- the code: ones and noughts that march past; the one in the middle is what the field is doing right now
    { const o = fadeWin(t, st('code') + .10, E_('code'), .14); if (o > .004) { const R = 5.5, x = (t - A.samefield) * R, f = x - Math.floor(x), sl = f < .28 ? ease.inOut(f / .28) : 1; put(code, 540, 330, o); digs.forEach((d, i) => { const k = i - 4, b = bitAt((Math.floor(x) + k + .5) / R + A.samefield, A.samefield), X = (k + 1 - sl) * 112, near = Math.exp(-((X / 62) ** 2)), side = cl(1 - Math.abs(X) / 470); d.textContent = b; d.style.opacity = (mix(.42, 1, near) * Math.min(1, side * 2.4)).toFixed(3); d.style.color = blend(INK, HOT, near * (b ? 1 : .35)); d.style.transform = `translate(${(X - 32).toFixed(2)}px, ${(b ? 0 : 0)}px) scale(${(1 + .34 * near).toFixed(3)})`; }); } else code.style.display = 'none'; }
    label(LB.bits, t, st('bits') + .10, E_('bits'), 540, 300);
    // ---- problem 2: the word POWER burns down
    { const a = A.little - .20, b = E_('dark'); problem(1, T.q2, t, a, b, 268); if (t >= a && t < b) T.q2.C[1].forEach((c, i) => { const u = sm(t, A.little + .62 + .05 * i, A.little + 1.25 + .05 * i), fl = u > 0 && u < 1 ? .12 * Math.sin(t * 60 + i * 2) : 0; c.style.color = `rgba(${HOT.join(',')},${cl(mix(1, .20, u) + fl).toFixed(3)})`; }); }
    // ---- the layers
    foot(FT.thick, t, X0 + .35, DV + .28); if (s === 'explode' || s === 'dive') [['l4', 4, -3.5, .6], ['l3', 3, -2.46, .4], ['l2', 2, -2.46, .4], ['l1', 1, -3.5, .6]].forEach(([k, i, x, z], j) => { const a = X0 + .46 + .09 * j, o = fadeWin(t, a, DV + .26, .12), d = LB[k]; if (o < .004) { d.style.display = 'none'; return; } size(d); const p = scr(x, .05 + gap(t) * i, z), Y = p[1], u = out3((t - a) / .4), x0 = 52 + d._w + 16; put(d, 52, Y - d._h / 2 + 2, o); line(j, [[x0, Y], [mix(x0, p[0], u), Y]], o * (u > .1 && p[0] > x0 + 12 ? 1 : 0)); dot(j, p, o * sm(u, .8, 1)); }); else ['l1', 'l2', 'l3', 'l4'].forEach((k) => { LB[k].style.display = 'none'; });
    // ---- who is positive and who is negative
    label(LB.pos, t, A.positive + .02, E_('inside'), 300, 262); label(LB.neg, t, A.negative - .04, E_('inside'), 780, 262); foot(FT.big, t, A.positive + .2, E_('pull'));
    // ---- opposites attract: the two words come at each other from either side and stop where they touch
    { const a = A.attract - .56, b = A.electrode - .15, on = t >= a && t < b; for (const [d, sg] of [[T.opp, -1], [T.att, 1]]) { if (!on) { d.style.display = 'none'; continue; } size(d); const w0 = T.opp._w || size(T.opp)._w, w1 = size(T.att)._w, tot = w0 + w1 + 34, L = 540 - tot / 2, u = cl((t - a) / .52), v = u * u * (2.2 - 1.2 * u), hit = Math.exp(-Math.max(0, t - a - .52) * 16) * (t > a + .52 ? 1 : 0), x = (1 - v) * 250 + 9 * hit * Math.cos((t - a - .52) * 60); d.I.forEach((q) => { q.style.transform = 'none'; }); put(d, (sg < 0 ? L : L + w0 + 34) + sg * x, 262, cl((t - a) / .14) * (1 - sm(t, b - .16, b))); } }
    problem(2, T.q3, t, A.sowhy - .12, E_('drift'), 288); foot(FT.what, t, st('drift') + .4, E_('drift'));
    { const p = s === 'gap' ? gapAt(t) : null, o = p ? label(LB.nofit, t, A.cant - .08, E_('gap'), (p[0] + p[2]) / 2, Math.min(p[1], p[3]) - 236) : (LB.nofit.style.display = 'none', 0); if (o) { const u = out3((t - A.cant + .04) / .4), cx = (p[0] + p[2]) / 2, y = Math.min(p[1], p[3]) - 150, x0 = mix(cx, p[0], u), x1 = mix(cx, p[2], u); line(0, [[x0, y - 22], [x0, y + 22]], o, P.ink, 5); line(1, [[x0, y], [x1, y]], o, P.ink, 5); line(2, [[x1, y - 22], [x1, y + 22]], o, P.ink, 5); } }
    // ---- no power: the letters go dark one by one, and the picture does not care
    { const a = st('both') + .10, b = E_('both'), d = T.nop; if (reveal(d, t, a, b, 96, 262)) d.C[1].forEach((c, i) => { const q = A.both + .10 * i, u = sm(t, q, q + .32); c.style.opacity = mix(1, .16, u).toFixed(3); }); }
    { const a = A.bistab - .10; reveal(T.bi, t, a, E_('called'), 96, 262); } foot(FT.days, t, st('called') + .12, E_('called'));
  }
  return { draw, caps, T };
}

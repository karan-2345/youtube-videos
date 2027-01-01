// scenes/3d/lib/type.js -- the titles, labels, temperatures and counters, as a pure function of time (kit/look: white Gelasio Bold with a dark edge, never a
// box behind it, scenes/web/overlay.css). Titles rise into place with a short fade on a calm part of the picture; the captions are tools/captions.py.
import { cl, mix, fadeWin, sm } from './common.js';
import { ease } from '/scenes/web/runtime.js';

const out3 = (u) => 1 - (1 - cl(u)) ** 3;
export function buildType({ ov, data, A, st, en, D, scr, pts }) {
  const all = [], el = (html, cls) => { const d = ov.el(html, 't ' + cls); all.push(d); return d; };
  const ttl = (html, cls = '') => el(html, 'ttl ' + cls), tag = (html) => el(html, 'tag'), lab = (html) => el(html, 'lab');
  const lines = Array.from({ length: 6 }, () => { const l = ov.line(data.palette.ink, 4); l.style.filter = 'drop-shadow(0 0 3px rgba(6,8,10,.9))'; return l; }), dots = lines.map(() => { const c = ov.dot(data.palette.ink, 7); c.style.filter = 'drop-shadow(0 0 3px rgba(6,8,10,.9))'; return c; });
  let used = 0;
  /** shows e from a to b, centred on (x, y); wide ones shrink to fit the frame */
  const show = (e, t, a, b, y = 390, x = 540, f = .12) => { const o = fadeWin(t, a, b, f); if (o < .004) return 0; if (!e._fit) { e._fit = 1; const w = e.offsetWidth; if (w > 968) e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * 968 / w + 'px'; }
    const w = e.offsetWidth / 2 + 44; ov.place(e, Math.min(1080 - w, Math.max(w, x)), y, { anchor: 'c', opacity: o, dy: 16 * (1 - out3((t - a) / .24)) }); return o; };
  /** a problem: its number as a small line of its own over the title */
  const problem = (n, e, t, a, b, y = 400) => { if (show(e, t, a, b, y)) show(N[n - 1], t, a, b, y - e.offsetHeight / 2 - 40); };
  const foot = (e, t, a, b, y = 1590) => show(e, t, a, b, y);
  /** the name of a part with a thin line that draws itself to p = [x, y] on the screen */
  const label = (e, t, a, b, x, y, p) => { const o = show(e, t, a, b, y, x); if (!o || !p || used >= lines.length) return; const i = used++, s = p[1] > y ? 1 : -1, y0 = y + s * (e.offsetHeight / 2 + 12), u = out3((t - a - .08) / .4);
    lines[i].setAttribute('points', `${x},${y0} ${mix(x, p[0], u).toFixed(1)},${mix(y0, p[1], u).toFixed(1)}`); lines[i].setAttribute('opacity', o.toFixed(3)); dots[i].setAttribute('cx', p[0].toFixed(1)); dots[i].setAttribute('cy', p[1].toFixed(1)); dots[i].setAttribute('opacity', (o * cl((u - .8) * 5)).toFixed(3)); };
  // a temperature: a big figure that can count, and the same in degrees Fahrenheit under it
  const deg = () => { const d = el('<span class="n"></span><i>°C</i><small></small>', 'deg'); d.N = d.querySelector('.n'); d.F = d.querySelector('small'); return d; }, num = (v) => String(Math.round(v)).replace('-', '−');
  const temp = (e, t, a, b, v, x, y, f = .12) => { e.N.textContent = num(v); e.F.textContent = `${num(Math.round(v) * 9 / 5 + 32)} °F`; return show(e, t, a, b, y, x, f); };
  // a figure with its unit: 30×, 1 kW
  const fig = (unit, cls = '') => { const d = el(`<span class="n"></span><i>${unit}</i>`, 'deg fig ' + cls); d.N = d.querySelector('.n'); return d; }, figure = (e, t, a, b, v, x, y, f) => { e.N.textContent = String(v); return show(e, t, a, b, y, x, f); };

  const N = [1, 2, 3].map((n) => tag(`PROBLEM ${n}`));
  const T = { nomove: ttl('NO MOVING<br>PARTS'), hidden: ttl('THE HIDDEN<br>MACHINE'), cooling: ttl('COLD ISN’T COOLING', 'long'), ten: ttl('10× THE AIR'), bill: ttl('THE ELECTRICITY<br>BILL', 'long'), moves: ttl('IT ONLY<br>MOVES HEAT'), same: ttl('SAME COOLING'), why: ttl('SO WHY DOES<br>IT EXIST?'), el: ttl('THE ELECTRICITY', 'mid'), wear: ttl('NOTHING TO<br>WEAR OUT'), diff: ttl('A DIFFERENT<br>PROBLEM') };
  const K = { tube: deg(), ac: deg(), r1: deg(), r2: deg() }, F = { x30: fig('×'), kw1: fig('kW', 'sm'), kw30: fig('kW', 'sm') };
  const L = { vt: lab('vortex tube'), acu: lab('air conditioner'), pa: lab('compressed air'), comp: lab('the compressor'), sq: lab('squeezed, so it heats up'), valve: lab('a narrow valve<br>cools it again'), moved: lab('3 moved'), used: lab('1 used') };
  const G = { lapse: tag('MINUTES, SPED UP'), typ: tag('TYPICAL OUTLET TEMPERATURES'), thick: tag('PIPES DRAWN THICKER'), mk: tag('FROM MAKERS’ FIGURES, ROUNDED'), slow: tag('SLOWED DOWN'), same: tag('THE SAME ROOM, THE SAME HEAT') };

  function draw(t, s) {
    used = 0; for (const e of all) e.style.opacity = 0; for (const l of [...lines, ...dots]) l.setAttribute('opacity', 0); const E_ = (n) => en(n) - .02, run = (a, d) => ease.out(cl((t - a) / d));
    // ---- the hook: both blow cold air, and the little one is the colder of the two
    if (s === 'duo') { temp(K.tube, t, .30, E_(s), mix(21, -9, run(.36, .80)), 205, 590, .10); temp(K.ac, t, .55, E_(s), mix(21, 13, run(.61, .60)), 742, 236, .10); foot(G.typ, t, A.freezing - .1, E_(s)); }
    show(T.nomove, t, A.without - .04, E_('inside'), 430, 330);
    // ---- the first problem
    problem(1, T.hidden, t, A.first - .12, A.otherend + .30);
    if (s === 'hose') label(L.comp, t, A.compressor - .02, E_(s), 800, 1640, pts().comp);
    // ---- the second
    problem(2, T.cooling, t, A.second - .12, E_('thin'), 335); if (s === 'thin') { foot(G.lapse, t, st(s) + .12, A.cold1 - .12, 1610); const o = A.cold1 - .02; temp(K.r1, t, o, E_(s), pts().T[0], 290, 1610); temp(K.r2, t, o, E_(s), pts().T[1], 800, 1610); } foot(G.lapse, t, st('room') + .3, A.theroom - .1); foot(G.lapse, t, st('breeze') + .05, A.ten - .55);
    if (s === 'room') temp(K.r1, t, A.theroom - .20, E_(s), pts().T[0], 800, 330); if (s === 'breeze') { temp(K.r2, t, st(s) + .25, A.ten - .45, pts().T[1], 800, 262); show(T.ten, t, A.ten - .06, E_(s), 320); const o = A.ten + .25; temp(K.r1, t, o, E_(s), pts().T[0], 290, 1610); temp(K.r2, t, o, E_(s), pts().T[1], 800, 1610); }
    // ---- the third
    problem(3, T.bill, t, A.third - .12, E_('meter'), 300); show(T.moves, t, A.moves1 - .36, E_('moves'), 330);
    if (s === 'soak') foot(G.thick, t, st(s) + .1, E_(s)); 
    if (s === 'squeeze') { show(L.sq, t, A.comp2 - .1, E_(s), 262); foot(G.slow, t, st(s) + .1, E_(s)); }
    if (s === 'three') { const p = pts(); label(L.valve, t, st(s) + .10, A.energy - .1, 250, 1010, p.valve); show(L.moved, t, A.energy - .22, E_(s), p.m3[1] - 78, p.m3[0]); show(L.used, t, A.uses, E_(s), p.m1[1] - 78, p.m1[0]); }
    if (s === 'same') { show(T.same, t, A.same - .12, E_(s), 262); show(L.acu, t, st(s) + .1, E_(s), 520, 820); figure(F.kw1, t, st(s) + .1, E_(s), 1, 820, 640); show(L.vt, t, st(s) + .1, E_(s), 1080, 820); figure(F.kw30, t, st(s) + .1, E_(s), 30, 820, 1200); }
    if (s === 'thirty') { const n = pts().on; if (n > 1) figure(F.x30, t, A.need + .66, E_(s), n, 540, 290); show(T.el, t, A.need + .66, E_(s), 438); foot(G.mk, t, A.thirty + .3, E_(s), 518); }
    // ---- what it is for
    show(T.why, t, A.why - .06, E_('why'), 370); if (s === 'hall') label(L.pa, t, A.factories, A.pipes - .30, 270, 1180, pts().main); show(T.wear, t, A.nothing - .14, E_('still'), 400, 330); show(T.diff, t, A.different - .36, A.different + .95, 360);
  }
  return { draw };
}

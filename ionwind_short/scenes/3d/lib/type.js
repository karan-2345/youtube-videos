// scenes/3d/lib/type.js -- the titles, labels and counters, as a pure function of time (kit/look: white Gelasio Bold with a dark edge, never a box
// behind it, scenes/web/overlay.css). Titles sit centred near y 390 and rise into place with a short fade; the captions are tools/captions.py.
import { cl, mix, fadeWin } from './common.js';

const sm_ = (t, a, b) => { const u = cl((t - a) / (b - a)); return u * u * (3 - 2 * u); };
const out3 = (u) => 1 - (1 - cl(u)) ** 3;
export function buildType({ ov, data, A, st, en, D, scr }) {
  const all = [], el = (html, cls) => { const d = ov.el(html, 't ' + cls); all.push(d); return d; };
  const ttl = (html, cls = '') => el(html, 'ttl ' + cls), tag = (html) => el(html, 'tag'), lab = (html) => el(html, 'lab'), cnt = (name) => el(`${name}<b>0</b>`, 'cnt');
  const lines = Array.from({ length: 6 }, () => { const l = ov.line(data.palette.ink, 4); l.style.filter = 'drop-shadow(0 0 3px rgba(6,8,10,.9))'; return l; }), dots = lines.map(() => { const c = ov.dot(data.palette.ink, 7); c.style.filter = 'drop-shadow(0 0 3px rgba(6,8,10,.9))'; return c; });
  let used = 0;
  /** shows e from a to b, centred on (x, y); wide ones shrink to fit the frame */
  const show = (e, t, a, b, y = 390, x = 540, f = .12) => { const o = fadeWin(t, a, b, f); if (o < .004) return 0; if (!e._fit) { e._fit = 1; const w = e.offsetWidth; if (w > 968) e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * 968 / w + 'px'; }
    const w = e.offsetWidth / 2 + 44; ov.place(e, Math.min(1080 - w, Math.max(w, x)), y, { anchor: 'c', opacity: o, dy: 16 * (1 - out3((t - a) / .24)) }); return o; };
  /** a problem: its number as a small line of its own over the title */
  const problem = (n, e, t, a, b, y = 400) => { if (show(e, t, a, b, y)) show(N[n - 1], t, a, b, y - e.offsetHeight / 2 - 40); };
  /** a small line at the bottom that owns up: SLOW MOTION, DRAWN BIGGER */
  const foot = (e, t, a, b, y = 1590) => show(e, t, a, b, y);
  /** the name of a part with a thin line that draws itself to p = [x, y] on the screen */
  const label = (e, t, a, b, x, y, p) => { const o = show(e, t, a, b, y, x); if (!o || !p || used >= lines.length) return; const i = used++, s = p[1] > y ? 1 : -1, y0 = y + s * (e.offsetHeight / 2 + 12), u = out3((t - a - .08) / .4);
    lines[i].setAttribute('points', `${x},${y0} ${mix(x, p[0], u).toFixed(1)},${mix(y0, p[1], u).toFixed(1)}`); lines[i].setAttribute('opacity', o.toFixed(3)); dots[i].setAttribute('cx', p[0].toFixed(1)); dots[i].setAttribute('cy', p[1].toFixed(1)); dots[i].setAttribute('opacity', (o * cl((u - .8) * 5)).toFixed(3)); };
  const count = (e, t, a, b, v, y, x) => { { const b = e.querySelector('b'); b.textContent = String(v); b.style.fontSize = String(v).length > 7 ? '168px' : String(v).length > 6 ? '200px' : '230px'; } show(e, t, a, b, y, x); };

  const cut = (w) => `<span class="x">${w}<i></i></span>`, strike = (e, t, a) => e.querySelectorAll('.x i').forEach((q, i) => { q.style.transform = `rotate(-1.2deg) scaleX(${out3((t - a - i * .10) / .20).toFixed(4)})`; });
  const N = [1, 2, 3, 4].map((n) => tag(`PROBLEM ${n}`));
  const X = { prop: ttl(cut('PROPELLER')), jet: ttl(cut('JET ENGINE')), q1: ttl('NOTHING<br>MAY SPIN'), q2: ttl('AIR HAS<br>NO CHARGE'), q3: ttl('SO FEW<br>IONS'), q4: ttl('EVERY GRAM<br>COUNTS'), wind: ttl('IONIC WIND'), mit: ttl('MIT, 2018'), ten: ttl('10 FLIGHTS'), eff: ttl('ONLY 2.6%<br>EFFICIENT') };
  const L = { air: lab('air &rarr;'), fwd: lab('&larr; plane'), air2: lab('air &rarr;'), fwd2: lab('&larr; plane'), wire: lab('thin wire<br>+20,000 V'), strip: lab('wider strip<br>&minus;20,000 V'), neg: lab('negative strip'), el: lab('electron'), ion: lab('positive ions'), ion1: lab('one ion'), cell: lab('batteries'), conv: lab('converter') };
  const F = { rare: tag('IN REAL AIR: UNDER 1 IN A BILLION'), slow: tag('SLOWED DOWN, NOT TO SCALE'), slow2: tag('SLOWED DOWN, NOT TO SCALE'), mass: tag('WHOLE PLANE: 2.45 KG'), push: tag('PUSH: ABOUT 300 GRAMS') };
  const C = { volt0: ttl('40,000 VOLTS'), bump: cnt('BUMPS'), volt: cnt('VOLTS'), m: cnt('METRES') }, num = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ',');

  function draw(t, s, H = {}) {
    used = 0; for (const e of all) e.style.opacity = 0; for (const l of [...lines, ...dots]) l.setAttribute('opacity', 0); const E_ = (n) => en(n) - .02;
    if (s === 'hook') { show(X.prop, t, A.propeller - .12, A.ora - .02, 380); strike(X.prop, t, A.propeller + .26); show(X.jet, t, A.jet0 - .30, A.so0 - .05, 380); strike(X.jet, t, A.jet0 + .22); }
    if (s === 'cart') { show(L.air, t, A.andthat - .02, E_(s), 470, 850); show(L.fwd, t, A.fwd1 - .62, E_(s), 470, 230); }
    if (s === 'still') problem(1, X.q1, t, A.first - .10, E_(s));
    if (s === 'neutral') problem(2, X.q2, t, A.no - .12, E_(s));
    if (s === 'wire') { show(C.volt0, t, A.v40 - .08, A.thin - .12, 380); }
    if (s === 'wire' || s === 'field') { label(L.wire, t, A.thin - .08, A.field + .05, 250, 470, scr(0, 0, 0)); label(L.strip, t, A.wider - .08, A.field + .05, 800, 470, scr(9, .5, 0)); }
    if (s === 'slam' && H.el) { const q = H.el(t); label(L.el, t, st('slam') + .02, A.into1 - .10, 640, 470, q ? scr(...q) : null); foot(F.slow, t, st('slam') + .3, E_(s)); }
    if (s === 'ions') { show(L.ion, t, A.ions1 - .62, E_(s), 268); }
    if (s === 'few') { problem(3, X.q3, t, A.third - .05, E_(s)); foot(F.rare, t, A.few - .05, E_(s)); }
    if (s === 'across') label(L.neg, t, A.negative - .62, E_(s), 760, 430, scr(8.2, .6, -13));
    if (s === 'bump') { const b = H.bumps(t); count(C.bump, t, A.bumps - .25, E_(s), b, 420); foot(F.slow2, t, st('bump') + .2, E_(s)); }
    if (s === 'cart2') show(X.wind, t, A.ionic - .08, E_(s), 330);
    if (s === 'fly2') { show(L.air2, t, st(s) + .1, E_(s), 400, 850); show(L.fwd2, t, A.pushes2 - .05, E_(s), 400, 230); }
    if (s === 'soda') foot(F.push, t, A.harder - .1, E_(s));
    if (s === 'weight') { problem(4, X.q4, t, A.last - .05, E_(s)); foot(F.mass, t, A.weight - .10, E_(s)); }
    if (s === 'pod') label(L.cell, t, A.batteries - .10, E_(s), 300, 470, H.at(-.46, -.47, .02));
    if (s === 'volts') { label(L.conv, t, A.converter - .06, A.v200 - .16, 540, 400, H.at(-.215, -.475, .012)); const u = sm_(t, A.v200 + .55, A.v40b + .50), v = 200 * Math.pow(200, u); count(C.volt, t, A.v200 - .08, E_(s), num(u >= .999 ? 40000 : v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100), 430); }
    if (s === 'launch') show(X.mit, t, A.y2018 - .15, E_(s), 380);
    if (s === 'level') count(C.m, t, A.flew + .05, E_(s), Math.min(55, Math.floor(44.9 + (t - st(s)) * 4.8)), 430);
    if (s === 'ten') show(X.ten, t, A.ten - .10, E_(s), 380);
    if (s === 'seat') show(X.eff, t, A.efficiency - .10, E_(s), 360);
  }
  return { draw };
}

// scenes/3d/lib/type.js -- the titles, labels, temperatures and counters, as a pure function of time (kit/look: white Gelasio Bold with a dark edge, never a
// box behind it, scenes/web/overlay.css). Titles rise into place with a short fade on a calm part of the picture; the captions are tools/captions.py.
import { cl, mix, fadeWin } from './common.js';
import { ease } from '/scenes/web/runtime.js';

const out3 = (u) => 1 - (1 - cl(u)) ** 3;
export function buildType({ ov, data, A, st, en, D, scr }) {
  const all = [], el = (html, cls) => { const d = ov.el(html, 't ' + cls); all.push(d); return d; };
  const ttl = (html, cls = '') => el(html, 'ttl ' + cls), tag = (html) => el(html, 'tag'), lab = (html) => el(html, 'lab'), cnt = (name) => el(`${name}<b>0</b>`, 'cnt');
  const lines = Array.from({ length: 6 }, () => { const l = ov.line(data.palette.ink, 4); l.style.filter = 'drop-shadow(0 0 3px rgba(6,8,10,.9))'; return l; }), dots = lines.map(() => { const c = ov.dot(data.palette.ink, 7); c.style.filter = 'drop-shadow(0 0 3px rgba(6,8,10,.9))'; return c; });
  let used = 0;
  /** shows e from a to b, centred on (x, y); wide ones shrink to fit the frame */
  const show = (e, t, a, b, y = 390, x = 540, f = .12) => { const o = fadeWin(t, a, b, f); if (o < .004) return 0; if (!e._fit) { e._fit = 1; const w = e.offsetWidth; if (w > 968) e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * 968 / w + 'px'; }
    const w = e.offsetWidth / 2 + 44; ov.place(e, Math.min(1080 - w, Math.max(w, x)), y, { anchor: 'c', opacity: o, dy: 16 * (1 - out3((t - a) / .24)) }); return o; };
  /** a clue: its number as a small line of its own over the title */
  const clue = (n, e, t, a, b, y = 400) => { if (show(e, t, a, b, y)) show(N[n - 1], t, a, b, y - e.offsetHeight / 2 - 40); };
  /** a small line at the bottom that owns up: SLOW MOTION, DRAWN BIGGER */
  const foot = (e, t, a, b, y = 1590) => show(e, t, a, b, y);
  /** the name of a part with a thin line that draws itself to p = [x, y] on the screen */
  const label = (e, t, a, b, x, y, p) => { const o = show(e, t, a, b, y, x); if (!o || !p || used >= lines.length) return; const i = used++, s = p[1] > y ? 1 : -1, y0 = y + s * (e.offsetHeight / 2 + 12), u = out3((t - a - .08) / .4);
    lines[i].setAttribute('points', `${x},${y0} ${mix(x, p[0], u).toFixed(1)},${mix(y0, p[1], u).toFixed(1)}`); lines[i].setAttribute('opacity', o.toFixed(3)); dots[i].setAttribute('cx', p[0].toFixed(1)); dots[i].setAttribute('cy', p[1].toFixed(1)); dots[i].setAttribute('opacity', (o * cl((u - .8) * 5)).toFixed(3)); };
  const count = (e, t, a, b, v, y, x) => { e.querySelector('b').textContent = String(v); show(e, t, a, b, y, x); };

  // a temperature: a big figure that can count, and the same in degrees Fahrenheit under it
  const deg = () => { const d = el('<span class="n"></span><i>°C</i><small></small>', 'deg'); d.N = d.querySelector('.n'); d.F = d.querySelector('small'); return d; }, num = (v) => String(Math.round(v)).replace('-', '−');
  const temp = (e, t, a, b, v, x, y, f = .12) => { e.N.textContent = num(v); e.F.textContent = `${num(v * 9 / 5 + 32)} °F`; return show(e, t, a, b, y, x, f); };

  const N = [1, 2, 3].map((n) => tag(`CLUE ${n}`));
  // a word that gets crossed out: a line in the captions' crimson, drawn from left to right
  const cut = (w) => `<span class="x">${w}<i></i></span>`, strike = (e, t, a) => e.querySelectorAll('.x i').forEach((q, i) => { q.style.transform = `rotate(-1.4deg) scaleX(${out3((t - a - i * .12) / .22).toFixed(4)})`; });
  const T = { heater: ttl(cut('HEATER')), coolant: ttl(cut('COOLANT')), moving: ttl(cut('MOVING') + '<br>' + cut('PARTS')), spin: ttl('SPIN'), slots: ttl('SIX SLOTS,<br>ALL AIMED SIDEWAYS', 'long'), pressure: ttl('PRESSURE'), not: ttl('NOT THE<br>WHOLE ANSWER'), three: ttl('3× FASTER'), warm: ttl('AS WARM<br>AS BEFORE'), friction: ttl('FRICTION'), energy: ttl('ENERGY MOVES<br>OUTWARDS'),
    nothing: ttl('NOTHING<br>IS CREATED'), debated: ttl('STILL<br>DEBATED'), only: ttl('ONLY THE<br>AIR MOVES') };
  const K = { hot: deg(), cold: deg(), room: deg(), fr: deg(), bo: deg(), rh: deg(), rc: deg(), mx: deg() }, MIL = cnt('TURNS A MINUTE'); MIL.classList.add('wide');
  const L = { cone: lab('the cone'), out: lab('outer air<br>gets out'), dn: lab('inside: down'), up: lab('outside: up'), hi: lab('high pressure'), lo: lab('low pressure'), fm: lab('fast middle'), sl: lab('slower outside'), c4: lab('4 parts cold'), h1: lab('1 part hot'), a1: lab('friction?'), a2: lab('pressure?'), a3: lab('sound waves?'), gun: lab('a vortex tube<br>at work') };
  const F = { typ: tag('TYPICAL TUBE, AIR AT 7 BAR (100 PSI)'), short: tag('TUBE DRAWN SHORTER'), col: tag('COLOUR SHOWS THE AIR’S HEAT'), slow: tag('SLOWED DOWN OVER 10,000×'), above: tag('SEEN FROM ABOVE'), sim: tag('SPEED DIFFERENCES EXAGGERATED'), mk: tag('WORKED OUT FROM A MAKER’S FIGURES') };

  function draw(t, s) {
    used = 0; for (const e of all) e.style.opacity = 0; for (const l of [...lines, ...dots]) l.setAttribute('opacity', 0); const E_ = (n) => en(n) - .02, run = (a, d) => ease.out(cl((t - a) / d));
    // ---- the hook: on "the same air" both ends show the 21 degrees it came in with, then they race apart on their words
    if (s === 'hero') { temp(K.hot, t, A.same - .10, E_(s), mix(21, 127, run(A.heat - .04, .42)), 828, 420, .10); temp(K.cold, t, A.same - .02, E_(s), mix(21, -9, run(A.cold - .04, .40)), 214, 1010, .10); }
    // ---- one stream in, two streams out
    if (s === 'enter') temp(K.room, t, st(s), E_(s) - .45, 21, 800, 400);
    if (s === 'frost') temp(K.fr, t, A.freezing - .20, E_(s), mix(21, -9, run(A.freezing - .12, .55)), 270, 900);
    if (s === 'boil') temp(K.bo, t, A.hotter - .18, E_(s), mix(21, 127, run(A.hotter - .10, .75)), 300, 400);
    foot(F.typ, t, A.freezing + .1, E_('boil'));
    if (s === 'parts') { show(T.heater, t, A.heater - .14, A.coolant - .12, 400, 320, .08); show(T.coolant, t, A.coolant - .12, A.nomoving - .12, 400, 320, .08); show(T.moving, t, A.nomoving - .12, E_(s), 400, 320, .08); strike(T.heater, t, A.heater + .16); strike(T.coolant, t, A.coolant + .16); strike(T.moving, t, A.nomoving + .24); foot(F.short, t, st(s) + .3, E_(s)); }
    // ---- the first clue
    clue(1, T.spin, t, A.clue1 - .16, E_('inlet')); foot(F.col, t, st('inlet') + .1, E_('inlet')); show(T.slots, t, A.fired - .1, E_('jets'), 300);
    if (s === 'climb') { const a = A.million - .25, v = Math.min(1e6, Math.round(10 ** mix(2, 6.004, ease.out(cl((t - a) / .52))))); MIL.querySelector('b').textContent = v.toLocaleString('en-US'); show(MIL, t, a, E_(s), 400); foot(F.slow, t, st(s) + .15, E_(s)); }
    // ---- the way back
    label(L.cone, t, A.cone - .08, A.outer - .1, 250, 360, scr(-.25, 9.62, 0)); label(L.out, t, A.outer - .02, E_('cone'), 930, 400, scr(1.0, 10.72, .3));
    if (s === 'twin') { label(L.dn, t, A.sonow + .1, E_(s), 850, 560, scr(.18, 4.6, .1)); label(L.up, t, A.inside - .05, E_(s), 850, 860, scr(.93, 3.1, .3)); }
    // ---- the second clue
    clue(2, T.pressure, t, A.clue2 - .16, A.squeezes + .05); if (s === 'squeeze') { label(L.hi, t, A.squeezes + .28, E_(s), 760, 380, scr(.72, 3, -.60)); foot(F.above, t, st(s) + .15, E_(s)); }
    if (s === 'slip') label(L.lo, t, A.slips + .15, E_(s), 540, 300, scr(0, 3.05, -.12));
    show(T.not, t, A.cant - .16, E_('doubt')); show(T.three, t, A.faster - .06, E_('faster'), 330); show(T.warm, t, A.warm - .30, E_('slow'));
    // ---- the last clue
    clue(3, T.friction, t, A.clue3 - .16, E_('layers')); if (s === 'rubbing') { label(L.fm, t, A.fast, E_(s), 320, 360, scr(-.05, 3.69, .02)); label(L.sl, t, A.around, E_(s), 750, 470, scr(.74, 3.15, -.50)); foot(F.sim, t, st(s) + .15, E_(s)); }
    show(T.energy, t, A.energy - .05, E_('handon'));
    if (s === 'result') { temp(K.rc, t, A.cold3 - .12, A.outside + .02, -9, 270, 1060); temp(K.rh, t, A.hot - .14, E_(s), 127, 270, 400); }
    // ---- mixed again
    if (s === 'mix') { show(T.nothing, t, A.nothing - .10, A.mixed - .12); label(L.c4, t, A.mixed - .10, E_(s), 372, 340); label(L.h1, t, A.mixed + .06, E_(s), 752, 340); }
    if (s === 'dial') { temp(K.mx, t, A.almost - .05, E_(s), 18, 850, 420); foot(F.mk, t, A.almost, E_(s)); }
    // ---- what is not settled
    if (s === 'argue') { show(T.debated, t, A.argue - .24, E_(s), 400, 320); [L.a1, L.a2, L.a3].forEach((e, i) => { if (show(e, t, A.argue - .02 + i * .16, E_(s), 640 + i * 92, 320)) e.style.opacity = (e.style.opacity * mix(.66, 1, .5 + .5 * Math.sin(t * 5.2 - i * 2.1))).toFixed(3); }); }
    show(T.only, t, A.withnothing - .05, E_('still'), 400, 330); if (s === 'mill') label(L.gun, t, A.already + .1, E_(s), 270, 380, scr(-1.35, 1.9, .55));
  }
  return { draw };
}

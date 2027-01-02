// scenes/3d/lib/type.js -- the titles, labels and counters, as a pure function of time (kit/look: white Gelasio Bold with a dark edge, never a box
// behind it, scenes/web/overlay.css). Titles sit centred near y 390 and rise into place with a short fade; the captions are tools/captions.py.
import { cl, mix, fadeWin } from './common.js';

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
  const count = (e, t, a, b, v, y, x) => { e.querySelector('b').textContent = String(v); show(e, t, a, b, y, x); };

  const N = [1, 2, 3, 4, 5, 6].map((n) => tag(`PROBLEM ${n}`));
  const X = { ram: cnt('RAM PUMP VIDEO No.'), you: ttl('THIS ONE<br>IS FOR YOU'), up: ttl('WATER RUNS<br>UPHILL'), motor: ttl('NO MOTOR'), valves: ttl('NO VALVES'), bang: ttl('NO BANG'), turning: ttl('JUST BY<br>TURNING'),
    q1: ttl('NEVER HIGHER<br>THAN THE WHEEL', 'long'), y1746: cnt('ANDREAS WIRTZ, ZURICH'), pipe: ttl('A PIPE INSTEAD<br>OF BUCKETS', 'long'), water: ttl('SOME WATER...'), air: ttl('...THEN SOME AIR'), stays: ttl('THE WATER<br>STAYS LOW'), moves: ttl('THE PIPE<br>MOVES ON'),
    q2: ttl('THE HILL<br>PUSHES BACK'), tall: ttl('ONLY AS HIGH<br>AS THE LOOP'), spill: ttl('IT SPILLS OVER'), loops: ttl('ADD MORE LOOPS'), pass: ttl('AIR PASSES<br>THE PUSH ON'), add: ttl('THE PUSHES<br>ADD UP'),
    q3: ttl('THE AIR SHRINKS'), sq: tag('SQUEEZE EXAGGERATED'), small: ttl('SO THE LOOPS<br>SHRINK TOO'), spiral: ttl('A SPIRAL'), q4: ttl('THE WHEEL SPINS,<br>THE HILL DOESN’T', 'long'), shut: ttl('IT TWISTS SHUT'), sleeve: ttl('A SLEEVE<br>ON THE AXLE'), turns: lab('this turns'), stands: lab('this stands still'),
    bub: ttl('BUBBLES MAKE<br>IT LIGHTER'), alone: lab('the pushes alone'), higher: ttl('HIGHER STILL'), fills: ttl('IT FILLS IT'), turnsit: ttl('IT TURNS IT'), years: ttl('NEARLY 300<br>YEARS LATER'), m20: ttl('UP TO<br>20 METRES'), ft: tag('65 FEET') };

  function draw(t, s) {
    used = 0; for (const e of all) e.style.opacity = 0; for (const l of [...lines, ...dots]) l.setAttribute('opacity', 0); const E_ = (n) => en(n) - .02;
    if (s === 'rams') { count(X.ram, t, -.2, A.foryou - .16, Math.min(100, Math.round(1 + 99 * cl((t - .02) / (A.hundred + .30)) ** .8)), 470); show(X.you, t, A.foryou - .10, E_('rams') + .02); }
    show(X.up, t, A.uphill - .20, E_('climb')); show(X.motor, t, st('nomotor') + .02, E_('nomotor'), 390, 540, .08); show(X.valves, t, st('novalve') + .02, E_('novalve'), 390, 540, .08); show(X.bang, t, st('nobang') + .02, E_('nobang'), 390, 540, .08); show(X.turning, t, A.justby - .06, E_('turning'));
    problem(1, X.q1, t, A.never1 - .12, E_('never')); { const e = X.y1746; e.classList.add('yr'); e.querySelector('b').textContent = '1746'; show(e, t, A.in1746 - .06, A.swaps - .06, 440); } show(X.pipe, t, A.swaps + .02, E_('swap'));
    show(X.water, t, A.somewater - .06, A.someair - .30); show(X.air, t, A.someair - .22, E_('gulp')); show(X.stays, t, A.keeps - .1, A.so1 - .06); show(X.moves, t, A.walks - .35, E_('walking'));
    problem(2, X.q2, t, A.pushes1 - .50, E_('push')); show(X.tall, t, A.hold1 - .10, E_('hold'), 390, 430); show(X.spill, t, A.spills - .10, E_('spill')); show(X.loops, t, A.winds - .10, E_('wind')); show(X.pass, t, A.trapped - .10, E_('pass')); show(X.add, t, A.little - .02, E_('stack'));
    problem(3, X.q3, t, A.pressure1 - .10, E_('squeeze')); foot(X.sq, t, st('squeeze') + .1, E_('squeeze')); show(X.small, t, A.so2 + .02, E_('shrink')); show(X.spiral, t, A.becomes + .02, E_('spiral'));
    problem(4, X.q4, t, A.spins1 - .30, E_('spins')); show(X.shut, t, A.twist1 - .06, E_('wring')); show(X.sleeve, t, A.sleeve1 - .30, E_('sleeve'));
    if (s === 'free') { label(X.turns, t, st('free') + .04, E_('free'), 300, 470, scr(.06, .05, -1.40)); label(X.stands, t, st('free') + .30, E_('free'), 730, 600, scr(0, .10, -1.66)); }
    if (s === 'bubbles') { const p = scr(2.05, 5.5, -3.4); label(X.alone, t, st('bubbles') + .15, A.bubbles1 - .1, 330, Math.max(300, p[1] - 150), p); } show(X.bub, t, A.bubbles1 - .06, E_('bubbles')); show(X.higher, t, A.higher2 - .30, E_('top'));
    show(X.fills, t, A.fills1 - .20, E_('fills')); show(X.turnsit, t, A.turns1 - .20, E_('pays')); show(X.years, t, A.nearly - .06, E_('farm')); show(X.m20, t, A.twenty1 - .30, E_('twenty')); show(X.ft, t, A.twenty1 + .10, E_('twenty'), 545);
  }
  return { draw };
}

// scenes/3d/lib/type.js -- the titles, labels and counters, as a pure function of time (kit/look: white Gelasio Bold with a dark edge, never a box
// behind it, scenes/web/overlay.css). Titles sit centred near y 390 and rise into place with a short fade; the captions are tools/captions.py.
import { cl, mix, fadeWin } from './common.js';

const out3 = (u) => 1 - (1 - cl(u)) ** 3;
export function buildType({ ov, data, A, st, en, D, scr, P }) {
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
  const X = { q1: ttl('MOTORS ARE STIFF<br>AND HEAVY', 'long'), q2: ttl('RUBBER ONLY<br>SWELLS'), q3: ttl('HOW CAN<br>SWELLING PULL?'), q4: ttl('IT CAN\'T PUSH'), motor: lab('motor'), gears: lab('gears'), kg: lab('<span style="font-size:66px">150 kg</span>'), quarter: lab('<span style="font-size:66px">25% shorter</span>'), rub: lab('rubber'), thr: lab('thread'), bi: lab('biceps'), tri: lab('triceps'), mck: tag('JOSEPH McKIBBEN, 1950s'), air: tag('AIR DRAWN AS WHITE STREAKS'), slow: tag('SLOW MOTION') };

  function draw(t, s) {
    used = 0; for (const e of all) e.style.opacity = 0; for (const l of [...lines, ...dots]) l.setAttribute('opacity', 0); const E_ = (n) => en(n) - .02;
    if (s === 'hook') label(X.kg, t, A.lift, E_('hook'), 850, 660, P.kg());
    if (s === 'motor') { label(X.motor, t, A.motors - .08, E_('motor'), 230, 1510, P.motor('stator', 1.45, 230, 1510)); label(X.gears, t, A.gears - .08, E_('motor'), 850, 600, P.motor('ring', 1.5, 850, 600)); }
    problem(1, X.q1, t, A.which - .02, E_('stiff'), 410); problem(2, X.q2, t, A.but1 - .02, E_('bulge'), 410); problem(3, X.q3, t, st('braider') + .04, A.fifties + .75, 410); problem(4, X.q4, t, A.because3 - .02, E_('push'), 410);
    if (s === 'thread') { show(X.rub, t, st('thread') + .12, E_('thread'), 610, 185); show(X.thr, t, A.threads2 - .05, E_('thread'), 610, 900); }
    foot(X.mck, t, A.joseph - .05, A.wraps + .35); foot(X.air, t, st('inside') + .15, E_('inside'));
    if (s === 'quarter') show(X.quarter, t, A.quarter - .12, E_('quarter'), 1105, 590);
    if (s === 'body') { label(X.bi, t, A.biceps - .06, E_('body'), 800, 560, P.flesh(0)); label(X.tri, t, A.triceps - .06, E_('body'), 190, 1225, P.flesh(1)); }
  }
  return { draw };
}

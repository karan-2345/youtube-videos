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
  const count = (e, t, a, b, v, y, x) => { const B = e.querySelector('b'); B.textContent = String(v); B.style.fontSize = Math.min(230, 1640 / Math.max(5, String(v).length)) + 'px'; show(e, t, a, b, y, x); };

  const N = [];
  const X = { mice: ttl('DONE IN MICE'), dop: ttl('DOPAMINE', 'big'), noorg: ttl('NO ORGAN<br>FOR TIME'), m1: tag('ONE MINUTE'), m2: tag('THE SAME MINUTE'), nigra: ttl('SUBSTANTIA NIGRA', 'long'), scan: tag('FROM A REAL BRAIN SCAN'), con: cnt('CONNECTIONS'), short: lab('SHORT'), long: lab('LONG'), q: ttl('SHORT OR LONG?'), obey: ttl('CELLS THAT<br>OBEY LIGHT'),
    on: ttl('SWITCHED ON'), off: ttl('SILENCED'), col: tag('COLOURS SIMPLIFIED'), fs: ttl('FEELS SHORTER'), fl: ttl('FEELS LONGER'), real: lab('REAL GAP'), felt: lab('FELT GAP'), real2: lab('REAL GAP'), felt2: lab('FELT GAP'), awake: ttl('AWAKE DURING<br>BRAIN SURGERY') };
  const at3 = (v) => scr(v.x, v.y, v.z), left = (e, t, a, b, v) => { const p = at3(v); show(e, t, a, b, p[1], p[0] + e.offsetWidth / 2); };

  function draw(t, s, q) {
    used = 0; for (const e of all) e.style.opacity = 0; for (const l of [...lines, ...dots]) l.setAttribute('opacity', 0); const E_ = (n) => en(n) - .02;
    if (s === 'mouse') show(X.mice, t, A.mice - .30, E_(s), 330);
    if (s === 'molecule') show(X.dop, t, A.dopamine - .16, E_(s), 330);
    if (s === 'noorgan') show(X.noorg, t, A.noorgan + .04, E_(s), 330);
    if (s === 'wait') foot(X.m1, t, A.minute - .05, E_(s)); if (s === 'laugh') foot(X.m2, t, st(s) + .02, E_(s));
    if (s === 'inside') foot(X.scan, t, st(s) + .25, en(s) + 9); if (s === 'patches') { foot(X.scan, t, st('inside') + .25, A.dark + .2); show(X.nigra, t, A.black - .55, E_(s), 330); }
    if (s === 'tree') { const u = cl((t - A.branches - .1) / (A.million + .25 - A.branches - .1)), v = Math.min(1e6, Math.round(10 ** (6 * u ** .8))); count(X.con, t, A.branches + .05, E_(s), v >= 1e6 ? '1,000,000+' : v.toLocaleString('en-US'), 330); }
    if (s === 'choose' && q?.labels) { const a = at3(q.labels.short), b = at3(q.labels.long); show(X.short, t, A.short - .46, E_(s), a[1], a[0]); show(X.long, t, A.long - .20, E_(s), b[1], b[0]); }
    if (s === 'fibre') show(X.obey, t, A.obey - .12, E_(s), 330);
    if (s === 'flash') { show(X.on, t, A.switched - .10, E_(s), 330); foot(X.col, t, st(s) + .05, E_(s)); } if (s === 'quiet') { show(X.off, t, A.silenced - .12, E_(s), 330); foot(X.col, t, st(s) + .05, E_(s)); }
    if (s === 'gapS' && q?.labels) { left(X.real, t, st(s) + .04, E_(s), q.labels.real); left(X.felt, t, st(s) + .04, E_(s), q.labels.felt); show(X.fs, t, A.shorter - .20, E_(s), 1600); }
    if (s === 'gapL' && q?.labels) { left(X.real2, t, st(s) + .04, E_(s), q.labels.real); left(X.felt2, t, st(s) + .04, E_(s), q.labels.felt); show(X.fl, t, A.longer - .20, E_(s), 1600); }
    if (s === 'theatre') show(X.awake, t, A.awake - .12, E_(s), 330);
  }
  return { draw };
}

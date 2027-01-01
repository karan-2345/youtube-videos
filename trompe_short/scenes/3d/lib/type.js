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
  const X = { motor: ttl('NO MOTOR'), parts: ttl('NO MOVING PARTS', 'long'), p1: ttl("AIR WON'T<br>SQUEEZE ITSELF"), river: ttl('TRY A RIVER'), sucks: ttl('IT SUCKS IN AIR', 'long'), p2: ttl('BUBBLES FLOAT<br>BACK UP'), faster: ttl('MAKE IT FALL<br>FASTER'),
    p3: ttl('STUCK IN<br>THE WATER'), carve: ttl('CARVE A CHAMBER', 'long'), gather: ttl('THE AIR GATHERS', 'long'), p4: ttl('NO WAY OUT'), second: ttl('A SECOND SHAFT', 'long'), weight: ttl('ITS WEIGHT KEEPS<br>THE AIR SQUEEZED', 'long'), free: ttl('NOT FREE ENERGY', 'long'), pays: ttl('THIS DROP PAYS', 'long'),
    fall: ttl('A FALLING RIVER', 'long'), deep: ttl('A VERY DEEP SHAFT', 'long'), few: ttl('FEWER THAN 20<br>EVER BUILT'), depth: cnt('DEPTH'), size: cnt('SIZE'), year: cnt('YEAR'), bigger: tag('BUBBLE DRAWN BIGGER'), ragged: tag('RAGGED CHUTES, CANADA'), open: tag('CUT OPEN') };

  for (const e of [X.depth, X.size]) { const b = e.querySelector('b'); b.style.fontSize = '150px'; b.style.webkitTextStrokeWidth = '12px'; } X.year.querySelector('b').style.fontSize = '190px';
  function draw(t, s) {
    used = 0; for (const e of all) e.style.opacity = 0; for (const l of [...lines, ...dots]) l.setAttribute('opacity', 0); const E_ = (n) => en(n) - .02;
    switch (s) {
      case 'nomotor': show(X.motor, t, st(s) + .02, E_(s)); break;
      case 'noparts': show(X.parts, t, A.single1 - .06, E_(s), 330); break;
      case 'piston': problem(1, X.p1, t, A.motor2 - .30, E_(s)); break;
      case 'river': show(X.river, t, A.river1 - .55, E_(s), 360); break;
      case 'tubes': show(X.sucks, t, A.sucks - .06, E_(s), 330); break;
      case 'rise': problem(2, X.p2, t, st(s) + .06, E_(s)); break;
      case 'faster': show(X.faster, t, A.fall1 - .10, E_(s)); break;
      case 'one': { const d = window.dbg ? -window.dbg.heroY(t) : 0, n = 1 + Math.max(0, Math.floor(Math.round(d) / 10));      // one atmosphere more every 10 m: 1/2 at 10 m ... 1/5 at 40 m (config/facts.py)
        count(X.depth, t, A.themore - .05, E_(s), Math.round(d) + ' m', 300, 300); count(X.size, t, A.themore - .05, E_(s), n === 1 ? '1' : '1/' + n, 300, 790); foot(X.bigger, t, A.themore, E_(s)); break; }
      case 'stuck': problem(3, X.p3, t, A.still1 - .45, E_(s)); break;
      case 'carve': show(X.carve, t, A.carve1 - .30, E_(s), 360); break;
      case 'gather': show(X.gather, t, A.gather1 - .35, E_(s), 330); break;
      case 'wayout': problem(4, X.p4, t, A.needs - .25, E_(s), 380); break;
      case 'climb': show(X.second, t, A.second1 - .10, E_(s), 360); break;
      case 'weight': show(X.weight, t, A.weight1 - .12, E_(s), 350); break;
      case 'mines': count(X.year, t, A.canada - .1, E_(s), Math.round(1910 + 71 * cl((t - A.oneriver) / (A.seventy + .35 - A.oneriver))), 330, 540); foot(X.ragged, t, A.canada - .1, E_(s)); break;
      case 'drill': foot(X.open, t, st(s) + .1, E_(s)); break;
      case 'notfree': show(X.free, t, A.free1 - .25, E_(s), 360); break;
      case 'pays': show(X.pays, t, A.drop2 - .15, E_(s), 360); break;
      case 'deep': show(X.fall, t, A.falling2 - .12, A.andavery + .05, 360); show(X.deep, t, A.deep2 - .25, E_(s), 360); break;
      case 'few': show(X.few, t, A.sofewer + .15, E_(s), 380); break;
    }
  }
  return { draw };
}

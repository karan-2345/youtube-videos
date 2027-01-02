// scenes/3d/lib/type.js -- the titles, labels and counters, as a pure function of time (kit/look: white Gelasio Bold with a dark edge, never a box
// behind it, scenes/web/overlay.css). Titles sit centred near y 390 and rise into place with a short fade; the captions are tools/captions.py.
import { cl, mix, fadeWin } from './common.js';

const out3 = (u) => 1 - (1 - cl(u)) ** 3;
export function buildType({ ov, data, A, st, en, D, scr, diveU, X0, YL, GAP, FINX, TB, warmY }) {
  const all = [], el = (html, cls) => { const d = ov.el(html, 't ' + cls); all.push(d); return d; };
  const ttl = (html, cls = '') => el(html, 'ttl ' + cls), tag = (html) => el(html, 'tag'), lab = (html) => el(html, 'lab'), cnt = (name) => el(`${name}<b>0</b>`, 'cnt');
  const lines = Array.from({ length: 6 }, () => { const l = ov.line(data.palette.ink, 4); l.style.filter = 'drop-shadow(0 0 3px rgba(6,8,10,.9))'; return l; }), dots = lines.map(() => { const c = ov.dot(data.palette.ink, 7); c.style.filter = 'drop-shadow(0 0 3px rgba(6,8,10,.9))'; return c; });
  let used = 0;
  /** shows e from a to b, centred on (x, y); wide ones shrink to fit the frame */
  const show = (e, t, a, b, y = 390, x = 540, f = .12) => { const o = fadeWin(t, a, b, f); if (o < .004) return 0; if (!e._fit) { e._fit = 1; const w = e.offsetWidth; if (w > 968) e.style.fontSize = parseFloat(getComputedStyle(e).fontSize) * 968 / w + 'px'; }
    const w = e.offsetWidth / 2 + 44; ov.place(e, Math.min(1080 - w, Math.max(w, x)), y, { anchor: 'c', opacity: o, dy: 16 * (1 - out3((t - a) / .24)) }); return o; };
  /** a problem: its number as a small line of its own over the title */
  const problem = (n, e, t, a, b, y = 400, x = 540) => { if (show(e, t, a, b, y, x)) show(N[n - 1], t, a, b, y - e.offsetHeight / 2 - 40, x); };
  /** a small line at the bottom that owns up: SLOW MOTION, DRAWN BIGGER */
  const foot = (e, t, a, b, y = 1590) => show(e, t, a, b, y);
  /** the name of a part with a thin line that draws itself to p = [x, y] on the screen */
  const label = (e, t, a, b, x, y, p) => { const o = show(e, t, a, b, y, x); if (!o || !p || used >= lines.length) return; const i = used++, s = p[1] > y ? 1 : -1, y0 = y + s * (e.offsetHeight / 2 + 12), u = out3((t - a - .08) / .4);
    lines[i].setAttribute('points', `${x},${y0} ${mix(x, p[0], u).toFixed(1)},${mix(y0, p[1], u).toFixed(1)}`); lines[i].setAttribute('opacity', o.toFixed(3)); dots[i].setAttribute('cx', p[0].toFixed(1)); dots[i].setAttribute('cy', p[1].toFixed(1)); dots[i].setAttribute('opacity', (o * cl((u - .8) * 5)).toFixed(3)); };
  const count = (e, t, a, b, v, y, x) => { e.querySelector('b').textContent = String(v); show(e, t, a, b, y, x); };

  const N = [1, 2, 3, 4, 5, 6].map((n) => tag(`PROBLEM ${n}`));
  const num = (v) => Math.round(v).toLocaleString('en-US'), X = { depth: cnt('FEET DOWN'), why: ttl('WHY SIDEWAYS?'), temp: cnt('ROCK, °F'), oven: cnt('OVEN, °F'), still: cnt('ROCK, STILL °F'), cold: ttl('COLD DOWN'), hot: ttl('HOT UP'), clock: ttl('POWER AROUND<br>THE CLOCK', 'long'),
    q1: ttl('THE ROCK<br>IS SOLID'), q2: ttl('TOO FEW<br>CRACKS'), q3: ttl('TOO COOL<br>FOR STEAM'), q4: ttl('THE ROCK<br>COOLS DOWN'), sand: lab('sand'), chill: lab('cooled rock'), turn: ttl('SO THEY TURNED<br>SIDEWAYS', 'long'), side: cnt('FEET SIDEWAYS'), fewer: tag('FEWER CRACKS DRAWN'), wide: tag('WELLS DRAWN WIDER'), surf: ttl('MORE SURFACE,<br>MORE HEAT', 'long'),
    second: lab('second well'), ci: lab('cold in'), ho: lab('hot out'), water: cnt('WATER, °F'), need: tag('STEAM TURBINES NEED 360°F OR MORE'), hw: lab('hot water'), sl: lab('second liquid'), vap: lab('vapor'), tur: lab('turbine'), year: cnt('YEAR'), years: tag('YEARS SPED UP'), side2: cnt('FEET SIDEWAYS'), more: ttl('MORE CRACKS,<br>MORE ROOM', 'long'), utah: tag('CAPE STATION, UTAH'), daynight: tag('DAY AND NIGHT') };

  function draw(t, s) {
    used = 0; for (const e of all) e.style.opacity = 0; for (const l of [...lines, ...dots]) l.setAttribute('opacity', 0); const E_ = (n) => en(n) - .02, lin = (a, b) => cl((t - a) / (b - a));
    if (s === 'dive') count(X.depth, t, st('dive') + .05, E_('dive') + .1, num(Math.round(mix(1100, 7700, diveU(t)) / 50) * 50), 560, 740);
    show(X.why, t, A.why - .02, A.heat + .16, 470); show(X.wide, t, A.why + .1, A.hotter, 1590, 660);
    if (s === 'warm') { const y = warmY(t); count(X.temp, t, Math.max(A.deeper - .1, A.heat + .30), E_('warm') + .2, num(mix(55, 376, -y / 23.5)), 560, 690); }
    if (s === 'oven') count(X.oven, t, st('oven') - .2, E_('oven') + .2, 375, 560, 690); if (s === 'daynight') count(X.still, t, st('daynight') - .2, E_('daynight') + .1, 376, 560, 740);
    if (s === 'idea') { show(X.cold, t, A.water1, E_('idea'), 470, 690); show(X.hot, t, A.came - .05, E_('idea'), 580, 690); }
    show(X.clock, t, A.never - .05, E_('never'), 360);
    problem(1, X.q1, t, A.rock1 - .02, E_('solid1'), 420, 670); if (s === 'sand') label(X.sand, t, A.sand - .05, E_('sand'), 900, 400, scr(.30, 1.15, -.3));
    problem(2, X.q2, t, A.few - .62, E_('straight1'), 420, 745); if (s === 'chill') show(X.chill, t, A.loses - .1, E_('chill'), 1230, 790);
    show(X.turn, t, A.turned2 - .1, E_('turn'), 410); if (s === 'lie') count(X.side, t, st('lie') + .1, E_('lie'), num(Math.round(3250 * (1 - (1 - lin(st('lie') - .3, A.flat + .75)) ** 2) / 50) * 50), 560, 640); foot(X.fewer, t, A.canopen + .1, E_('fins'));
    show(X.surf, t, st('radiator') + .62, E_('radiator'), 410);
    if (s === 'pair1') label(X.second, t, A.second1 - .05, E_('pair1'), 540, 500, scr(1.0, YL + GAP, 0)); if (s === 'squeeze') { label(X.ci, t, st('squeeze') + .05, E_('squeeze'), 850, 1050, scr(.16, YL, .3)); label(X.ho, t, A.through - .25, E_('squeeze'), 850, 300, scr(.16, YL + GAP, .3)); } if (s === 'uphot') count(X.water, t, st('uphot') + .08, E_('uphot') + .1, 337, 560, 760);
    problem(3, X.q3, t, A.thats3 - .02, E_('gauge'), 330); foot(X.need, t, A.steam - .1, E_('gauge'));
    if (s === 'boil') { label(X.hw, t, st('boil') + .68, E_('boil') - .2, 235, 560, scr(-1.9, -.24, .2)); label(X.sl, t, A.second2 - .05, E_('boil') - .2, 745, 660, scr(1.2, .08, .1)); } 
    problem(4, X.q4, t, A.butrock - .02, A.soyear - .12, 410); if (s === 'slow') { const y = 1 + 9 * lin(A.soyear + .1, E_('slow') - .3); count(X.year, t, A.soyear + .0, E_('slow'), Math.floor(y + .001), 520, 540); foot(X.years, t, A.soyear + .85, E_('slow')); }
    if (s === 'longer') count(X.side2, t, st('longer') + .08, E_('longer'), num(Math.round(mix(3250, 7500, ((u) => u * u * (3 - 2 * u))(lin(st('longer') - .2, en('longer') - .25))) / 50) * 50), 540, 560); show(X.more, t, st('more') + .1, E_('more'), 410);
    foot(X.utah, t, A.utah1 - .15, E_('utah'));
  }
  return { draw };
}

// scenes/3d/lib/type.js -- the titles, labels and counters, as a pure function of time (kit/look: white Gelasio Bold with a dark edge, never a box
// behind it, scenes/web/overlay.css). Titles sit centred near y 390 and rise into place with a short fade; the captions are tools/captions.py.
import { cl, mix, fadeWin } from './common.js';

const out3 = (u) => 1 - (1 - cl(u)) ** 3;
export function buildType({ ov, data, A, st, en, D, scr, X: W }) {
  const all = [], el = (html, cls) => { const d = ov.el(html, 't ' + cls); all.push(d); return d; };
  const ttl = (html, cls = '') => el(html, 'ttl ' + cls), tag = (html) => el(html, 'tag'), lab = (html) => el(html, 'lab'), cnt = (name) => el(`${name}<b>0</b>`, 'cnt');
  const lines = Array.from({ length: 9 }, () => { const l = ov.line(data.palette.ink, 4); l.style.filter = 'drop-shadow(0 0 3px rgba(6,8,10,.9))'; return l; }), dots = lines.map(() => { const c = ov.dot(data.palette.ink, 7); c.style.filter = 'drop-shadow(0 0 3px rgba(6,8,10,.9))'; return c; });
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
  /** a measure: a line from p to q on the screen with a tick at each end, its text beside it */
  const dim = (e, t, a, b, p, q, x, y) => { const o = show(e, t, a, b, y, x); if (!o || used + 2 >= lines.length) return; const u = out3((t - a) / .35), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], P = [mix(m[0], p[0], u), mix(m[1], p[1], u)], R = [mix(m[0], q[0], u), mix(m[1], q[1], u)], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, n = [-(q[1] - p[1]) / l * 17, (q[0] - p[0]) / l * 17];
    for (const [c, d] of [[P, R], [[P[0] - n[0], P[1] - n[1]], [P[0] + n[0], P[1] + n[1]]], [[R[0] - n[0], R[1] - n[1]], [R[0] + n[0], R[1] + n[1]]]]) { const i = used++; lines[i].setAttribute('points', `${c[0].toFixed(1)},${c[1].toFixed(1)} ${d[0].toFixed(1)},${d[1].toFixed(1)}`); lines[i].setAttribute('opacity', o.toFixed(3)); } };
  const X = { hook: ttl('ONLY ONE<br>HEARS IT'), seen: tag('SOUND MADE VISIBLE'), sim: tag('SOUND SIMULATED FOR YOUR PHONE'), ord: tag('AN ORDINARY SPEAKER'), w34: lab('one wave: 34 cm'), w17: lab('speaker: 17 cm'), q1: ttl('SOUND<br>SPREADS OUT', 'long'), ultra: ttl('40,000 TIMES<br>A SECOND', 'long'), disc: lab('the disc'), sm: tag('SLOW MOTION, BEND EXAGGERATED'), add: lab('add up'), can1: lab('cancel'), can2: lab('cancel'), one: tag('ONE DISC'), all: ttl('MANY, IN STEP', 'long'), mm: lab('one wave:<br>8.6 mm'), big: tag('WAVES DRAWN BIGGER'), big2: tag('WAVES DRAWN BIGGER'),
    ears: ttl('EARS STOP AT<br>20,000 Hz', 'long'), forty: tag('THIS PANEL: 40,000 Hz'), q2: ttl('NOBODY<br>CAN HEAR IT', 'long'), hide: ttl('THE SONG SETS<br>THE HEIGHT', 'long'), song: lab('the song'), us: lab('the<br>ultrasound'), fast: lab('faster'), slow: lab('slower'), slowmo: tag('SLOW MOTION, BEND EXAGGERATED'), pack: tag('AIR PACKS TIGHT UNDER EACH PEAK'),
    back: ttl('THE MUSIC<br>COMES BACK', 'long'), none: ttl('NO MUSIC HERE', 'long'), air: ttl('THE AIR MAKES<br>THE MUSIC', 'long'), talks: ttl('THIS ONE TALKS', 'long'), quiet: ttl('THIS ONE<br>STAYS QUIET', 'long'), home: ttl('WHY NOT IN<br>EVERY HOME?', 'long'), full: ttl('FULL STORY<br>ON THE CHANNEL →', 'long') };

  function draw(t, s) {
    used = 0; for (const e of all) e.style.opacity = 0; for (const l of [...lines, ...dots]) l.setAttribute('opacity', 0); const E_ = (n) => en(n) - .02, H = W.made.hall, B = W.made.lab;
    if (s === 'hook') { show(X.hook, t, .20, 3.95, 400); foot(X.seen, t, 4.5, E_('hook')); }
    if (s === 'step') foot(X.sim, t, st('step') + .15, A.almost);
    if (s === 'spk') foot(X.ord, t, st('spk') + .05, E_('spk'), 1560);
    if (s === 'long' && H) { const y = H.spk.cone[1], z = 235, u = H.rip.U, c = 6.2832; if (t < A.spreadout - .1) { const top = 122 + 13.5; { const a = scr(-8.5, top, z - 13.5), b = scr(8.5, top, z - 13.5); dim(X.w17, t, A.speakerw - .45, A.spreadout - .22, a, b, 540, a[1] - 62); }
        const r0 = 34.3 * (u.uPh.value % 1) + 34.3 * (u.uPh.value % 1 < .35 ? 1 : 0), zc = H.spk.cone[2]; { const a = scr(0, y, zc - r0), b = scr(0, y, zc - r0 - 34.3); dim(X.w34, t, A.longer - .15, A.spreadout - .22, a, b, a[0] + 240, (a[1] + b[1]) / 2); } }
      problem(1, X.q1, t, A.spreadout - .05, E_('long'), 420); }
    if (s === 'disc') { show(X.ultra, t, A.forty - .10, E_('disc'), 400); const E = W.made.emitter; if (E) label(X.disc, t, st('disc') + .15, A.forty - .05, 840, 1235, scr(...E.disc)); foot(X.sm, t, st('disc') + .2, E_('disc')); }
    if (s === 'array') { foot(X.one, t, st('array') + .10, A.push + .05); show(X.all, t, A.push + .12, A.addup - .06, 262); show(X.add, t, A.addup - .06, E_('array'), 1130, 540); show(X.can1, t, A.cancel - .06, E_('array'), 1010, 170); show(X.can2, t, A.cancel - .06, E_('array'), 1010, 910); foot(X.big2, t, A.push + .3, E_('array')); }
    if (s === 'straight') foot(X.big, t, st('straight') + .15, E_('straight'));
    if (s === 'nail' && H) { const e = H.part('nail', t), L = .86, ph = H.sheets.U.uPh.value, k = Math.round(.9 / L + ph), y1 = (k - ph) * L; { const a = scr(e.x + 1.15, e.y + y1, e.z), b = scr(e.x + 1.15, e.y + y1 - L, e.z); dim(X.mm, t, st('nail') + .52, E_('nail'), a, b, a[0] + 190, (a[1] + b[1]) / 2); } }
    if (s === 'ear') { show(X.ears, t, st('ear') + .08, E_('ear'), 330); foot(X.forty, t, A.high - .1, E_('ear')); } if (s === 'nobody') problem(2, X.q2, t, st('nobody') + .06, E_('nobody'), 420);
    if (s === 'hide' && B) { label(X.song, t, st('hide') + .20, A.turns + .30, 270, 320, scr(-4.2, B.red(-4.2, t), 1.5)); label(X.us, t, st('hide') + .30, A.turns + .30, 230, 1275, scr(-4.4, -.2, 1.5)); }
    if (s === 'swell') show(X.hide, t, A.exact - .02, E_('swell'), 330);
    if ((s === 'peaks' || s === 'bend') && B) { const a = B.peak(0, t), b = B.dip(-1, t), p = scr(a[0] + .4, a[1] + .95, 1.2), q = scr(b[0] + .3, b[1] - .85, 1.2); show(X.fast, t, A.peaks + .05, A.bends - .05, p[1], p[0]); show(X.slow, t, A.dips - .05, A.bends - .05, q[1], q[0]); }
    if (s === 'strange' || s === 'peaks') foot(X.pack, t, A.strange + .5, A.faster - .1); if (s === 'peaks' || s === 'bend') foot(X.slowmo, t, A.faster + .05, E_('bend'));
    if (s === 'out') show(X.back, t, A.comes - .25, E_('out'), 330); if (s === 'notspk') show(X.none, t, A.isnt - .1, E_('notspk'), 1130); if (s === 'along') show(X.air, t, A.airitself + .42, A.alongb + .3, 420);
    if (s === 'museum') show(X.talks, t, A.talk - .12, E_('museum'), 380); if (s === 'quiet') show(X.quiet, t, A.next + .16, E_('quiet'), 400); if (s === 'end') { show(X.full, t, D - 2.0, D - .02, 420); }
  }
  return { draw };
}

// scenes/3d/lib/words.js -- every word on the screen that is not a caption: white Gelasio Bold on black or on a crimson plate.
import { ramp, ease, toScreen } from '/scenes/web/runtime.js';
import * as THREE from 'three';

export function makeOverlay(ov, X) {
  const { A, startOf: at, endOf: en, sm, lin, lerp } = X, E = (h, c) => ov.el(h, 't ' + c), T = {
    y24: E('1924', 'xl'), bank: E('<div class="t big"></div>', ''), osram: E('OSRAM: BULBS SOLD IN A YEAR', 'tag'), geneva: E('GENEVA, 23 DECEMBER 1924', 'tag'), lab: E('OVER 1,500 HOURS', 'plq psm'), pob: E('PLANNED OBSOLESCENCE', 'plq psx'), macro: E('TUNGSTEN WIRE, HUGELY MAGNIFIED', 'tag'), atoms: E('ATOMS NOT TO SCALE', 'tag'),
    l26: E('<b>IN 1926</b>1,800 HOURS', 'lvl'), l34: E('<b>IN 1934</b>1,205 HOURS', 'lvl'), more: E('+85 MILLION', 'plq'), moreb: E('FROM 335 TO 420 MILLION BULBS', 'tag'), cool: E('COOLER<span>LASTS LONGER</span>', 'lab2'), hot: E('HOTTER<span>MORE LIGHT</span>', 'lab2'), same: E('SAME POWER BILL', 'tag'), yes: E('TRUE', 'rub'),
    quote: E('“It is of the greatest\nimportance that we do not\nsink back into the same mire”', 'quote'), by: E('ANTON PHILIPS, HEAD OF PHILIPS', 'by'), y39: E('1939', 'xl'), y01: E('1901', 'xl'), mil: E('1,000,000+ HOURS', 'plq'), milb: E('LIVERMORE, CALIFORNIA', 'tag'), watt: E('60 WATTS THEN, 4 WATTS NOW', 'tag') };
  const big = E('', 'big'); T.bank.remove(); delete T.bank; const line = (w = 5) => ov.line('#FFFFFF', w), L1 = line(), L2 = line(), all = [...Object.values(T), big];
  return (t, s, camera, q) => {
    for (const e of all) if (e.style.opacity !== '0') e.style.opacity = 0; L1.setAttribute('opacity', 0); L2.setAttribute('opacity', 0);
    /** a line that rises into place at `a` and goes at `b` */
    const show = (e, a, b, y, x = 540, f = 0.16, anchor = 'c') => { if (t < a || t >= b) return; const u = ramp(t, a, a + f + 0.12, ease.out), o = Math.min(ramp(t, a, a + f, ease.out), 1 - ramp(t, b - 0.12, b)); ov.place(e, x, y, { anchor, opacity: o, dy: 26 * (1 - u) }); };
    show(T.y24, A.y1924 - 0.06, en('table') - 0.02, 400);
    if (s === 'grid') { const n = q.live(t); big.innerHTML = `${n}<small>MILLION</small>`; show(big, A.osram - 0.12, en('grid') + 0.2, 378); show(T.osram, A.osram + 0.10, en('grid') + 0.2, 536); }
    if (s === 'map') show(T.geneva, A.geneva - 0.05, en('map') + 0.2, 300);
    show(T.lab, A.toolong + 0.03, A.paid + 0.05, 360);
    show(T.pob, at('dial') + 0.02, en('dial') - 0.02, 1560);
    show(T.macro, at('coil') + 0.15, en('coil') - 0.02, 1580); show(T.atoms, at('atoms') + 0.15, en('atoms') - 0.02, 1580); show(T.macro, at('thin') + 0.10, A.snaps - 0.05, 1580);
    if (s === 'level') { const y = (k) => { const c = camera, v = new THREE.Vector3(2.9, q.yAt(k), 0); return toScreen(v, c).y; }, x0 = toScreen(new THREE.Vector3(3.7, q.yAt(1), 0), camera).x, u1 = ramp(t, A.average - 0.15, A.average + 0.25, ease.out), u2 = ramp(t, q.T1 - 0.05, q.T1 + 0.3, ease.out), ya = y(1), yb = y(q.F); const put = (L, e, yy, u, dim) => { if (u <= 0) return; L.setAttribute('points', `${x0},${yy} ${lerp(x0, 1016, u)},${yy}`); L.setAttribute('opacity', 0.95 * dim); ov.place(e, 1016, yy - 14, { anchor: 'rb', opacity: Math.min(1, u * 1.4) * dim }); }; put(L1, T.l26, ya, u1, 1 - 0.35 * u2); put(L2, T.l34, yb, u2, 1); }
    if (s === 'belt') { show(T.more, A.m85 - 0.10, en('belt') + 0.2, 350); show(T.moreb, A.m85 + 0.35, en('belt') + 0.2, 478); }
    if (s === 'compare') { const p = [-1, 1].map((d) => toScreen(new THREE.Vector3(d * 5.3, 16.6, 0), camera)); show(T.cool, at('compare') + 0.15, A.true1 - 0.08, p[0].y - 74, p[0].x); show(T.hot, A.hotter3 - 0.05, A.true1 - 0.08, p[1].y - 74, p[1].x); show(T.same, A.money - 0.35, A.true1 - 0.08, 1560); const a = A.true1 - 0.05; if (t >= a) { const k = lin(t, a, a + 0.11), z = lerp(1.9, 1, k * k) + 0.03 * Math.exp(-(t - a - 0.11) * 16) * Math.sin((t - a) * 60) * (k >= 1 ? 1 : 0); ov.place(T.yes, 540, 420, { anchor: 'c', opacity: Math.min(1, k * 2) }); T.yes.style.transform += ` rotate(-5deg) scale(${z.toFixed(4)})`; } }
    show(T.quote, A.sink - 0.30, en('tar') - 0.02, 372); show(T.by, A.sink + 0.15, en('tar') - 0.02, 536);
    show(T.y39, A.war - 0.02, en('blackout') - 0.02, 400); show(T.y01, A.y1901 - 0.06, en('dark') - 0.02, 400);
    T.mil.style.fontSize = '82px'; show(T.mil, A.still2 + 0.02, en('station') - 0.02, 1532); show(T.milb, A.glowing + 0.05, en('station') - 0.02, 1628);
    show(T.watt, A.gently + 0.1, en('gentle') - 0.02, 640); void sm;
  };
}

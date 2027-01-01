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
  const X = {
    hook:ttl('A SPEAKER<br>THAT COOLS?'),c:lab('COLDER'),h:lab('HOTTER'),
    heat:ttl('CAN SOUND<br>HEAT AIR?','long'), warm:ttl('WARMER'), cool:ttl('COOLER'), no:ttl('NO LASTING<br>COOLING'),
    amplify:ttl('BUILD UP<br>THE SOUND','long'),tone:ttl('ONE TONE'),reflection:ttl('REFLECTION','long'),
    wave:ttl('STANDING WAVE','long'),pressure:tag('WHITE LINE SHOWS PRESSURE'),
    net:ttl('MOVE HEAT<br>ONE WAY'), plates:ttl('THE STACK'), gaps:tag('GAPS ENLARGED'),one:ttl('ONE PATCH<br>OF AIR'),
    squeeze:ttl('COMPRESSION','long'),out:ttl('HEAT TO<br>THE WALL'), expand:ttl('EXPANSION'),into:ttl('HEAT FROM<br>THE WALL'),
    back:ttl('AIR RETURNS'),step:ttl('HEAT MOVES<br>RIGHT'), relay:ttl('A HEAT RELAY'),
    two:ttl('COOL THE FRIDGE','long'), load:ttl('HEAT FROM<br>THE FRIDGE','long'), room:ttl('HEAT TO<br>THE ROOM'),
    name:ttl('THERMOACOUSTIC<br>REFRIGERATOR','long'), electric:ttl('ELECTRICITY<br>DRIVES THE CONE','long'),
    slow:tag('SLOW MOTION'), time:tag('TEMPERATURE CHANGE SPED UP'), exaggerated:tag('MOTION SLOWED AND ENLARGED'),
    scale:tag('TEMPERATURE SWINGS ENLARGED'), heatArrows:tag('ARROWS SHOW HEAT FLOW'), few:ttl('FEW MOVING<br>PARTS','long'),
  };
  function draw(t,s){
    used=0; for(const e of all)e.style.opacity=0;
    for(const l of [...lines,...dots])l.setAttribute('opacity',0);
    const H=(e,a,b,y=386)=>show(e,t,a,b,y), F=(e,a,b)=>foot(e,t,a,b,1587);
    H(X.hook,.012,st('detail')-.04,309);
    F(X.time,.15,st('question')-.03);
    label(X.c,t,st('detail'),st('question')-.02,245,387,scr(.99,1.34,.14));
    label(X.h,t,st('detail'),st('question')-.02,835,387,scr(2.20,1.34,.14));
    F(X.slow,st('question'),st('cone')-.03);
    problem(1,X.heat,t,st('cone'),A.warm-.39,360);
    H(X.warm,A.warm-.34,st('expand')+.11);
    H(X.cool,A.expand-.22,st('reset')-.03);
    H(X.no,st('reset'),st('mount')-.03);
    F(X.scale,st('cone'),st('mount')-.03);
    problem(2,X.amplify,t,st('mount'),A.oneTone+.32,406);
    H(X.tone,A.oneTone+.37,A.pitch+.03,360);
    H(X.reflection,A.pitch+.05,A.reinforce+.14,352);
    H(X.wave,A.reinforce+.21,st('where')-.05,382);
    F(X.exaggerated,st('mount'),st('mode')-.1);
    F(X.pressure,st('mode'),st('where')-.04);
    problem(3,X.net,t,st('where'),st('plates')-.02,407);
    H(X.plates,st('plates'),st('dive')+.04,299);
    F(X.gaps,st('plates'),st('patch')-.02);
    H(X.one,st('patch'),st('compress')-.05,284);
    H(X.squeeze,st('compress'),st('release')-.05,300);
    H(X.out,st('release'),st('expandBack')-.02,284);
    H(X.expand,st('expandBack'),st('absorb')-.02,300);
    H(X.into,st('absorb'),st('relay')-.02,284);
    H(X.back,st('relay'),st('net')-.02,360);
    H(X.step,st('net'),st('chain')-.04,357);
    H(X.relay,st('chain'),st('gradient')-.05,353);
    F(X.exaggerated,st('patch'),st('release')-.05);
    F(X.heatArrows,st('release'),st('gradient')-.1);
    label(X.c,t,A.split+.38,st('couple')-.01,249,481,scr(1.16,.28,.3));
    label(X.h,t,A.split+1.29,st('couple')-.01,831,481,scr(2.025,.28,.3));
    F(X.time,st('gradient'),st('couple')-.03);
    problem(4,X.two,t,st('couple'),st('cabinet')-.02,376);
    H(X.load,st('cabinet'),st('fins')-.03,297);
    H(X.room,st('fins'),st('rig')-.03,357);
    H(X.name,st('rig'),A.end+2.32,392);
    H(X.few,A.end+2.37,st('return')-.03,382);
    H(X.electric,A.loss+.18,D-.39,279);
  }
  return {draw};
}

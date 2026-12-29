// scenes/3d/lib/type.js -- everything written on the picture, as a pure function of time. Captions: short groups; each word lights up as it is
// spoken and grows by a few per cent about its own middle (a transform, so nothing else moves), and the words that carry the meaning act it out:
// "down" drops, "drift apart" drifts apart. Titles: few, each built and moved in its own way. No boxes anywhere.
import { cl, mix, lin, sm, fadeWin } from './common.js';
import { ease } from '/scenes/web/runtime.js';

const RGB = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), blend = (a, b, u) => `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * u)).join(',')})`;
const out3 = (u) => 1 - (1 - cl(u)) ** 3, back = (u) => { u = cl(u); return 1 - Math.pow(1 - u, 3) * Math.cos(u * 2.2); };

const DIM = .76;                                                                                       // a word that is still to come
const LAYER = new URLSearchParams(location.search).get('layer');                                       // 'caps' | 'titles': one of the two alone (tools/typelayer.py)
export function buildType({ ov, data, A, st, en, D, bitAt = (t) => Math.floor(t * 11) % 2 }) {
  const P = data.palette, INK = RGB(P.ink), HOT = RGB(P.accent), PALE = RGB(P.accent2), POS = RGB(P.pos), NEG = RGB(P.neg), root = ov.root;
  const E = (cls, html = '') => { const d = document.createElement('div'); d.className = 'ty ' + cls; d.innerHTML = html; d.style.display = 'none'; root.appendChild(d); return d; };
  const put = (d, x, y, o = 1, k = 1) => { if (o < .004) { d.style.display = 'none'; return false; } d.style.display = 'block'; d.style.opacity = o.toFixed(3); d.style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)${k === 1 ? '' : ` scale(${k.toFixed(4)})`}`; return true; };
  const size = (d) => { if (d._w) return d; d.style.display = 'block'; d._w = d.offsetWidth; d._h = d.offsetHeight; return d; };
  const chars = (s, cls = 'ch') => [...s].map((c) => `<span class="${cls}">${c === ' ' ? '&nbsp;' : c}</span>`).join('');

  // ================================================================== captions
  const LET = new Set(['step', 'wake', 'apart', 'press', 'flicker', 'slosh', 'flip']);
  const caps = data.caps.map((g, i) => { const d = E('cap ' + g.tone), W = []; d.innerHTML = g.lines.map((l) => `<div class="cl">${l.map((w) => `<span class="w${w.k ? ' k' : ''}${LET.has(w.fx) ? ' let' : ''}">${LET.has(w.fx) ? chars(w.w) : w.w}</span>`).join('')}</div>`).join(''); const S = [...d.querySelectorAll('.w')]; g.lines.flat().forEach((w, j) => W.push({ ...w, el: S[j], ch: [...S[j].querySelectorAll('.ch')] })); return { ...g, d, W, i }; });
  caps.forEach((g, i) => { const n = caps[i + 1]; g.in = i ? g.a - .055 : g.a - .10; g.out = n ? Math.min(n.a - .055, g.b + .42) : D; g.W.forEach((w, j) => { w.n = j + 1 < g.W.length ? g.W[j + 1].a : Math.max(w.b, w.a + .22) + .06; }); });
  function word(w, t, g, line, tone) {
    const u = t - w.a, on = sm(t, w.a - .045, w.a + .055), act = on * (1 - sm(t, w.n - .02, w.n + .16)), col = w.fx === 'pos' ? POS : w.fx === 'neg' ? NEG : tone === 'orange' ? PALE : HOT, keep = w.k ? 1 : 0;
    let x = 0, y = 0, k = 1 + (w.k ? .065 : .085) * act, o = mix(DIM, 1, on); const lit = Math.max(act, keep * on);
    const each = (f) => { const n = w.ch.length; w.ch.forEach((c, i) => { const q = f(i, (i - (n - 1) / 2), n); c.style.transform = `translate(${(q.x || 0).toFixed(2)}px, ${(q.y || 0).toFixed(2)}px)`; if (q.o !== undefined) c.style.opacity = q.o.toFixed(3); if (q.c !== undefined) c.style.color = blend(INK, col, q.c); }); };
    switch (w.fx) {
      case 'drop': y = -30 * (u < 0 ? sm(u, -.16, 0) : 1 - back(u / .34)); break;                                   // down: it falls into place
      case 'rise': y = 30 * (u < 0 ? sm(u, -.16, 0) : 1 - back(u / .34)); break;
      case 'pop': k += .10 * Math.exp(-(((u - .07) / .07) ** 2)); break;
      case 'stay': k = 1 + .04 * act; break;                                                             // stays: the one word that does not move
      case 'fade': o = mix(DIM, 1, on) * mix(1, .55, sm(t, w.a + .24, w.a + .75)); break;                 // leaves, gone, power, nothing: it goes out
      case 'step': each((i, c, n) => ({ o: u < 0 ? DIM : Math.floor(u / .055) >= i ? 1 : .25, c: u >= 0 && Math.floor(u / .055) >= i ? act : 0 })); o = 1; break;                       // pixel by pixel: letter by letter, in hard steps
      case 'wake': each((i, c, n) => ({ c: sm(t, w.a - .02 + .30 * i / n, w.a + .10 + .30 * i / n), o: mix(DIM, 1, sm(t, w.a - .04 + .30 * i / n, w.a + .06 + .30 * i / n)) })); o = 1; break;
      case 'apart': each((i, c, n) => ({ x: c * 5.2 * ease.inOut(cl(u / .75)), y: Math.sin(i * 2.4) * 9 * ease.inOut(cl(u / .75)) })); break;
      case 'press': each((i, c) => ({ x: c * 7.5 * (1 - out3(u / .30)) })); break;                          // attract, press: the letters close up
      case 'flicker': each((i) => ({ o: u < 0 ? DIM : u > .62 ? 1 : mix(.35, 1, bitAt(t + i * .182)) })); o = 1; break;
      case 'slosh': each((i) => ({ x: u < 0 ? 0 : 9 * Math.sin(u * 13) * Math.exp(-u * 3.2) })); break;      // electrons: pushed to and fro
      case 'flip': each((i) => ({ y: u < 0 ? 0 : (i % 2 ? 1 : -1) * 9 * Math.sin(u * 22) * Math.exp(-u * 5) })); break;
      default: }
    const e = w.el.style; e.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${k.toFixed(4)})`; e.opacity = o.toFixed(3); if (w.fx !== 'wake' && w.fx !== 'step') e.color = blend(INK, col, lit); }
  function captions(t) { for (const g of caps) { const on = t >= g.in && t < g.out; if (!on) { if (g.d.style.display !== 'none') g.d.style.display = 'none'; continue; } const u = t - g.in, o = Math.min(cl(u / .10 + .15), 1 - sm(t, g.out - .07, g.out)), r = (1 - out3(u / .24)); size(g.d);
      if(!g.scale) {
        let width=0;
        for(const row of g.d.querySelectorAll('.cl')){
          const items=[...row.children];
          width=Math.max(width,items.at(-1).offsetLeft+items.at(-1).offsetWidth-items[0].offsetLeft);
        }
        g.scale=Math.min(g.lines.length===2?.85:.98,822/width);
      }
      put(g.d,0,g.y-g.d._h/2+14*r,o,g.scale); g.W.forEach((w) => word(w, t, g, 0, g.tone)); } }

  // ================================================================== titles: lines that rise out of their own baseline (a mask), then something of their own
  const title = (lines, cls = '') => { const d = E('ttl ' + cls, lines.map(([s, px, c = '', split]) => `<span class="ln" style="font-size:${px}px;${c ? `color:${c};` : ''}"><span class="in">${split ? chars(s) : s}</span></span>`).join('')); d.I = [...d.querySelectorAll('.in')]; d.C = d.I.map((q) => [...q.querySelectorAll('.ch')]); return d; };
  const reveal = (d, t, a, b, x, y, { anchor = 0, gapT = .075, len = .42, dx = 0 } = {}) => { if (t < a - .01 || t > b) { d.style.display = 'none'; return false; } size(d); const o = 1 - sm(t, b - .16, b); d.I.forEach((q, i) => { q.style.transform = `translateY(${(112 * (1 - out3((t - a - gapT * i) / len))).toFixed(2)}%)`; }); return put(d, x - d._w * anchor + dx, y, o); };
  const T = {
    q1:title([['Why does it',85],['go backwards?',113,P.accent]]),
    q2:title([['How much',89],['slower?',121,P.accent]]),
    name:title([['Harmonic drive',113]]),
    fixed:title([['Fixed ring',106,P.accent2]]),
    cup:title([['Flexible cup',111,P.accent]]),
    cam:title([['Wave generator',104]]),
    mesh:title([['Two contact zones',96]]),
    mark:title([['2 teeth',86]]),
    ratio:title([['100 to 1',147]]),
  };
  const N = [1, 2, 3].map((n) => ({ num: E(n === 3 ? 'num pale' : 'num', String(n)), eye: E('eye', 'Problem') })), S = (cls, html) => E(cls, html);
  const LB = {cup:S('lbl pitch','<b>200</b> on the cup'),ring:S('lbl pitch','<b>202</b> on the ring')};
  const FT = {bend:S('foot','BEND ENLARGED')};
  // thin copper lines and little marks, in the one SVG
  const lines = Array.from({ length: 6 }, () => { const l = ov.line(P.ink, 3); l.setAttribute('opacity', 0); l.style.filter = 'drop-shadow(0 1px 3px rgba(5,18,16,.6))'; return l; }), dots = Array.from({ length: 6 }, () => { const c = ov.dot(P.accent, 7); c.setAttribute('opacity', 0); return c; });
  const line = (i, pts, o, col = P.ink, w = 3) => { const l = lines[i]; l.setAttribute('points', pts.map((p) => p.map((v) => v.toFixed(1)).join(',')).join(' ')); l.setAttribute('stroke', col); l.setAttribute('stroke-width', w); l.setAttribute('opacity', o.toFixed(3)); }, dot = (i, p, o, col = P.accent) => { const c = dots[i]; c.setAttribute('cx', p[0].toFixed(1)); c.setAttribute('cy', p[1].toFixed(1)); c.setAttribute('fill', col); c.setAttribute('opacity', o.toFixed(3)); };
  const label = (d, t, a, b, x, y, { anchor = .5, rise = 18 } = {}) => { const o = fadeWin(t, a, b, .16); if (o < .004) { d.style.display = 'none'; return 0; } size(d); const X = Math.min(1080 - 44 - d._w * (1 - anchor), Math.max(44 + d._w * anchor, x)); put(d, X - d._w * anchor, y + rise * (1 - out3((t - a) / .35)), o); d._x = X; return o; };
  const foot = (d, t, a, b, y = 1588) => label(d, t, a, b, 540, y, { rise: 8 });
  // a problem: its number as a tall copper outline, a hairline that draws itself, and the question
  const problem = (i, q, t, a, b, y = 300) => { const { num, eye } = N[i]; const on = t >= a && t < b; if (!on) { num.style.display = eye.style.display = q.style.display = 'none'; return; } size(num); size(eye); size(q); const o = 1 - sm(t, b - .16, b), u = out3((t - a) / .5), X = 96; put(num, X - 6, y + 40 * (1 - u), o * cl((t - a) / .12)); put(eye, X + num._w + 34, y - 6, o * sm(t, a + .10, a + .30)); line(5, [[X + num._w + 34 + eye._w + 22, y + 20], [mix(X + num._w + 34 + eye._w + 22, 984, out3((t - a - .08) / .6)), y + 20]], o * sm(t, a + .08, a + .2), P.copper, 4); reveal(q, t, a + .10, b, X + num._w + 34, y + 58, { gapT: .10 }); };

  // Cover only. The baseline curves slightly like the rim of the cup.
  if (new URLSearchParams(location.search).has('cover')) {
    const head=title([['IT BENDS',204,P.ink,true]]);
    head.style.textAlign='center';
    head.style.fontFamily='"Barlow Semi Condensed"';
    head.style.letterSpacing='-.024em';
    head.firstChild.style.overflow='visible';
    const glyphs=head.C[0];
    glyphs.forEach((c,i)=>{
      const k=(i-3.5)/3.5;
      c.style.transform=`translateY(${26*k*k}px) rotate(${k*6.3}deg)`;
      if(i>=3)c.style.color=P.accent;
    });
    return {draw(){
      size(head);
      const scale=Math.min(1,908/head._w);
      head.style.transformOrigin='50% 0';
      put(head,540-head._w/2,246,1,scale);
    }};
  }
  function draw(t, s, mixNow) {
    if (LAYER !== 'titles') captions(t); if (LAYER === 'caps') return; lines.forEach((l) => l.setAttribute('opacity', 0)); dots.forEach((c) => c.setAttribute('opacity', 0)); const E_ = (n) => en(n) - .015;
    problem(0,T.q1,t,st('watch'),E_('watch'),248);
    problem(1,T.q2,t,st('turn'),A.once+.06,248);
    const cap=(d,a,b,y=270)=>reveal(d,t,a,b,540,y,{anchor:.5, len:.32});
    cap(T.name,A.name-.41,en('explode'),257);
    cap(T.fixed,st('case'),en('case'));cap(T.cup,st('cup'),en('cup'));
    cap(T.cam,A.motor-.1,en('input'));
    cap(T.mesh,st('wave'),E_('wave')); reveal(T.mark,t,A.exact-.09,en('index'),72,259,{len:.24});
    cap(T.ratio,A.hundred-.18,en('output'),254);
    label(LB.cup,t,A.small-.14,en('count'),540,1016);
    label(LB.ring,t,A.large-.14,en('count'),540,561);
    const bent=!['place','case','flank','cup','count','arm','explode','input'].includes(s);
    if(bent) {const h=s==='last'||s==='hero';foot(FT.bend,t,h?-2:st(s)-.16,h?D+2:en(s)+.16,1570);}
    else FT.bend.style.display='none';
    const circle=(x,y,r,a,b,o,col,i=0,w=5)=>{
      line(i,Array.from({length:53},(_,j)=>[x+r*Math.cos(mix(a,b,j/52)),y+r*Math.sin(mix(a,b,j/52))]),o,col,w);
    };
    if(['watch','dot','index'].includes(s)&&mixNow){
      const [x,y]=mixNow.dot, close=s!=='watch';
      const o=close?fadeWin(t,st(s),en(s),.16):fadeWin(t,A.watch-.14,en(s),.21);
      const r=close?(.053*1920/mixNow.h+13):28;
      const start=close?st(s):A.watch;
      circle(x,y,r,-1.57,-1.57+6.282*sm(t,start,start+.38),o,P.ink);
    }
    if(s==='wave'&&mixNow)for(let j=0;j<2;j++){
      line(j,mixNow.arcs[j],fadeWin(t,st(s),en(s),.16),P.ink,9);
    }
    if(s==='index'&&mixNow) {
      const x=mixNow.dot[0], z=mixNow.index[0], y=mixNow.index[1]+65;
      const o=fadeWin(t,A.exact-.1,en(s),.14),to=mix(z,x,out3((t-A.exact+.1)/.53));
      for(let j=0;j<2;j++)line(1+j,[[z,y-18],[z,y+18],[z,y],[to,y],[to,y-18],[to,y+18]],
        o,j?P.ink:'#0b2435',j?6:13);
      line(3,[[.5*(z+to),y-10],[.5*(z+to),y+10]],o,P.ink,4);
    }
  }
  return { draw, caps, T };
}

"""How far do the field lines move in one frame, in units of their own spacing? (python3 tools/strobe.py, 5 s)

0.5 is the worst: a pattern of stripes that jumps by half its spacing seems to stand still, flicker or run backwards. Keep it under about 0.4;
above that field.js keeps only every third line (lodOf). Stills never show this. Printed: seven moments of every shot, 90th percentile."""
import json, numpy as np
D='renders/cache/field/'; M=json.load(open(D+'field.json')); d=json.load(open('renders/cache/scene.json')); K=d['clock']; cuts=d['shots']['cuts']; J=[1,3,5,7]; pi=np.pi
def co(p,a): return np.array([f(j*p*a) for j in J for f in (np.cos,np.sin)])
C={}
def load(n,g,w,h):
    if n not in C: C[n]=[np.concatenate([np.fromfile(f'{D}{n}_A{k}{x}.bin',np.float32).reshape(h,w,4) for x in 'ab'],2) for k in ((1,) if n=='pair' else (1,2))]
    return C[n]
def A(n,a,b):
    g=M[n]
    if n=='pair': T=load(n,g,g['nx'],g['ny'])[0]; return (T@co(8,a+pi/2)-(T@co(8,b+pi/2+pi/8))[::-1])
    T=load(n,g,g['nth'],g['nr']); return T[0]@co(g['p1'],a)+T[1]@co(g['p2'],b)
kind={'hero':'pair','gap':'pair','drag':'pair','weak':'pair','slip':'pair','last':'pair','every':'lock','speed':'lock','sits':'cancel','help':'gear','hop':'gear','nudge':'gear','ratio':'gear','strong':'gear','over':'gear','slipin':'gear'}
lev={'hero':.0315,'last':.0315,'gap':.0165,'drag':.0345,'weak':.0215,'slip':.043,'every':.016,'speed':.04,'sits':.035,'help':.013,'hop':.014,'nudge':.011,'ratio':.016,'strong':.032,'over':.032,'slipin':.016}  # the levels in MagnetGear.js
rate=K['rate']
for i,(s,t0) in enumerate(cuts):
    if s not in kind: continue
    t1=cuts[i+1][1] if i+1<len(cuts) else d.get('duration',71.96); n=kind[s]; out=[]
    a,b=(K['lo'],K['up']) if n=='pair' else (K['inn'],K['out'])
    g=M[n]
    for t in np.linspace(t0+.05,t1-.06,7):
        k=int(t*rate); q=k+4
        dA=np.abs(A(n,a[q],b[q])-A(n,a[k],b[k]))/lev.get(s,.0135 if n=='pair' else .015)
        if n=='pair': dA=dA[g['ny']//2-40:g['ny']//2+40,g['nx']//2-60:g['nx']//2+60]
        else: r=np.linspace(g['r0'],g['r1'],g['nr']); dA=dA[(r>.62)&(r<g['o1'])]
        out.append(np.percentile(dA,90))
    print(f'{s:8s} {n:7s}',' '.join('%.2f'%v for v in out))

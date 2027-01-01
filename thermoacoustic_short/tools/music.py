"""Original stereo score. Pitched aluminium, felted keys and a muted pulse.
Twenty-eight bars. Silence for the speaker at the loop, space for the tuning sweep.
The clock spacing and every partial are generated here. No samples or library track.
"""
from pathlib import Path
import json
import numpy as np
from scipy.signal import butter,sosfilt
SR=48000
R=2*np.pi

def bed(total):
    A=json.loads((Path(__file__).resolve().parents[1]/'renders/cache/scene.json').read_text())['anchors']
    n=round(total*SR);buf=np.zeros((n,2));b=total/28
    rng=np.random.default_rng(31476)
    def note(tone,when,d,k,pan=.5,metal=False):
        t=np.arange(int(SR*d))/SR
        f=440.*2**((tone-69)/12)
        y=np.zeros_like(t)
        # Tuned fundamental with a brief, slightly inharmonic strike.
        for ratio,amp,fall in ([(1.,1.,3.4),(2.014,.27,5.6),(3.967,.105,8.2),(6.39,.054,11.)] if metal else [(1.,1.,2.3),(1.003,.38,2.2),(2.,.29,3.63),(3.005,.14,5.34)]):
            y+=amp*np.sin(R*f*ratio*t)*np.exp(-t*fall/d)
        y*=np.minimum(1.,t/(.009 if metal else .13))*np.minimum(1.,(d-t)/.18)
        i=round(when*SR);q=min(n-i,len(t))
        if q>0:buf[i:i+q]+=y[:q,None]*k*np.sqrt([1-pan,pan])
    colors=[(40,59,62,66),(36,55,59,64),(45,60,64,71),(43,57,62,71),
            (38,57,61,64),(40,55,59,62),(36,52,59,62),(35,54,57,64)]
    for j in range(1,28):
        base,u,v,w=colors[(j-1)%8];at=b*j
        note(base,at,1.70*b,.39)
        for k,tone in enumerate([u,v,w]):note(tone,at+k*.115*b,b*1.36,.096,.24+.26*k)
        # Broken phrases. The high response waits for a gap in the explanation.
        figure=[[(u,.0),(w,.375),(v,.75)],[(w,.125),(v,.625)],[(u,.25),(v,.625),(w,.875)],[(v,.125),(u,.5)]][j%4]
        for i,(p,off) in enumerate(figure):
            note(p+(12 if j in [4,11,20,23] and i==1 else 0),at+b*off,b*.56,.15,.28 if i==0 else .69,True)
        if A['tune_end']<at<A['end']:
            for dv in [0,.5]:
                t=np.arange(int(.23*SR))/SR
                y=.167*np.sin(R*(55*t+.84*(1-np.exp(-34*t))))*np.exp(-19*t)*np.minimum(1.,t/.005)
                start=round((at+dv*b)*SR);buf[start:start+len(y)]+=y[:,None]
            for dv in [.25,.6875,.875]:
                t=np.arange(int(.086*SR))/SR
                y=.029*sosfilt(butter(2,[710,4830],fs=SR,btype='bandpass',output='sos'),rng.normal(size=len(t)))*np.exp(-51*t)
                start=round((at+dv*b)*SR);buf[start:start+len(y)]+=y[:,None]
    for k,delay in enumerate((.117,.211,.338,.551)):
        buf+=np.roll(buf[:,::-1],int(delay*SR),axis=0)*(.128-.017*k)
    t=np.arange(n)/SR
    sm=lambda a,b:np.sin(.5*np.pi*np.clip((t-a)/(b-a),0,1))**2
    gate=sm(2.41,4.7)*(1-sm(A['power'],total-.61))
    gate*=1-.992*sm(A['attach'],A['oneTone'])*(1-sm(A['reinforce'],A['rock']))
    gate*=1-.35*sm(A['follow'],A['hot'])*(1-sm(A['relay'],A['chain']))
    buf*=gate[:,None]
    return (.45*buf/np.abs(buf).max()).astype('f4')

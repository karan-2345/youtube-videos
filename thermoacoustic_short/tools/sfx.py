"""Sound of the bench. Dry electrical drive, a returning pressure front,
ratchets, sliding plates and the two directions of heat exchange.
The acoustic cycle on screen is slowed. Gate a soft audible carrier on its
envelope, never play lab sound levels or put a full-scale sine in the mix.
"""
from pathlib import Path
import json
import numpy as np
from scipy.signal import butter, sosfilt, oaconvolve
SR=48000
TAU=2*np.pi
ROOT=Path(__file__).resolve().parents[1]

def clock(d):
    return np.arange(round(SR*d))/SR

def noise(t,rng,low,high):
    y=sosfilt(butter(2,[low,high],btype="bandpass",fs=SR,output="sos"),rng.standard_normal(len(t)))
    return y/(np.std(y)+1.e-10)

def window(t,d,a=.016,b=.08):
    return np.sin(np.pi/2*np.clip(np.minimum(t/a,(d-t)/b),0,1))**2

def bell(f,d,loss=4):
    t=clock(d)
    return window(t,d,.004,.022)*sum(a*np.exp(-t*k*loss)*np.sin(TAU*f*u*t)
                 for u,a,k in [(1,1,1),(1.008,.37,1.1),(2.71,.32,1.55),(4.31,.25,2.21),(5.77,.11,3.1)])

def click(f,rng):
    t=clock(.28)
    return window(t,.28,.001,.028)*(.42*noise(t,rng,750,6100)*np.exp(-t*131)
           +np.sin(TAU*t*f)*np.exp(-t*47)+.28*np.sin(TAU*t*f*3.6)*np.exp(-t*61))

def sweep(rng,d,up,f,high,ratio=1.78):
    t=clock(d);x=t/d;v=x if up else 1-x
    phase=TAU*np.cumsum(f*ratio**v)/SR
    return (np.sin(phase)+.25*np.sin(phase*1.99)+.35*noise(t,rng,112,high))*np.sin(np.pi*x)**1.65

def drive(d,rate,delay,f=164.814):
    t=clock(d)
    phase=TAU*t*f
    w=(.39+.61*np.sin((t+delay)*np.pi*rate+.7)**2)
    return w*(np.sin(phase)+.255*np.sin(2*phase+.3)+.08*np.sin(3*phase+.5))*window(t,d,.047,.24)

def render_track(total_s):
    data=json.loads((ROOT/'renders/cache/scene.json').read_text())
    A=data["anchors"]; C=dict(data["shots"]["cuts"])
    rng=np.random.default_rng(793); n=round(SR*total_s)
    buf=np.zeros(n)
    def put(at,a,gain):
        i=round(at*SR)%n;v=a*gain;k=min(len(v),n-i)
        buf[i:i+k]+=v[:k]
        if k<len(v):buf[:len(v)-k]+=v[k:]
    def seat(t,f=450,k=1.):
        put(t,click(f,rng),.58*k);put(t+.022,click(.38*f,rng),.41*k)
        put(t+.035,bell(1.41*f,.39,12),.095*k)
    # A switch and a short non-musical, amplitude-modulated drive under the first line.
    put(-.55,drive(2.86,2.12,-.55),.198)
    seat(.018,318,.68)
    for i in range(8):put(.38+.119*i,click(1600-i*29,rng),.046+.032*np.sin(np.pi*i/8))
    put(C["detail"],bell(777,.94,4.6),.088)
    put(A["sound"]-.32,sweep(rng,.97,True,94,1090),.104)
    put(A["push"]-.12,drive(1.16,1.34,-.12),.171)
    for a,b,h in [('forward','warm',True),('pull','cool',False),('cancel','again_e',True)]:
        put(A[a]-.06,sweep(rng,A[b]-A[a]+.24,h,88,1380,2.18),.142)
    put(A['again']+.34,drive(1.06,1.77,0),.127)
    put(C['mount'],sweep(rng,1.10,False,112,2560),.123);seat(A['pipe']+.24,375,.86)
    put(A['pipe']+.26,bell(1146,1.06,5),.095)
    # A real narrow-band second-order resonance driven from below, then locked.
    d=A["problem3"]-A["oneTone"]+.23;t=clock(d);target=164.814
    lock=A['pitch']-A["oneTone"]
    f=target-37*np.clip(1-t/lock,0,1)**1.35
    p=TAU*np.cumsum(f)/SR
    dr=np.sin(p)+.26*np.sin(2*p)+.066*np.sin(3*p)
    decay=clock(.58);imp=np.exp(-18*decay)*np.sin(TAU*target*decay)
    resonance=oaconvolve(dr,imp)[:len(t)]*36/SR
    env=.55+.45*np.cos(TAU*.78*(t+A['oneTone']-A['standing']))**2
    y=window(t,d,.14,.79)*(.115*dr+.13*resonance*env)
    y*=1.-.62*np.clip((t-lock-2)/1.64,0,1)
    put(A["oneTone"],y,1.)
    for j in range(3): # echoes audible at a handoff, with illustrative spacing
        put(A['bounce']-.35+.165*j,bell(target*2,.35,13),.158*.43**j)
    put(A['standing']-.21,sweep(rng,.78,True,83,1100),.083)
    put(A['problem3']+.04,click(268,rng),.25)
    for j in range(9):seat(A['stack']+.122*j-.07,840+28*j,.137)
    seat(C['dive']-.08,439,.63)
    put(C['dive'],sweep(rng,1.36,False,64,2360,3.51),.16)
    put(A['patch']-.04,bell(575,.51,7),.061)
    for h,a,b in ((1,'hot','compressed'),(0,'cold','larger')):
        put(A[a],sweep(rng,A[b]-A[a]+.45,h,107,890,1.80),.112)
    for a,h in [('give',1),('take',0)]:
        put(A[a]-.31,sweep(rng,.79,h,156,2810),.083)
        for i in range(3):put(A[a]+.07*i,bell((658 if h else 493)*(1+.31*i),.58,6),.072/(i+1))
    put(A['relay']-.05,drive(A['different']-A['relay'],.54,0,123.47),.10)
    for j,t in enumerate([A['oneStep'],A['neighbor']+.022,A['chain_end']-.28,A['split']+.02]):
        put(t,bell(329.63*2**(j*2/12),.62,7),.137)
    put(A['split']+.28,sweep(rng,2.56,True,102,1480),.063)
    put(C['couple'],sweep(rng,1.12,False,87,2560),.115)
    seat(A['hx']+.38,324,.97);seat(A['hx']+.49,483,.72)
    for a in ('absorb','reject'):put(A[a]-.13,sweep(rng,1.25,a=='reject',108,1930),.092)
    put(A['name']-.18,bell(329.63,1.72,2.70),.086)
    put(A['plain']-.18,sweep(rng,.85,True,112,840),.070)
    put(A['loss']-.12,drive(2.86,2.12,A['loss']-.12-total_s),.107)
    # Early reflections, no DC and no abrupt edge at the loop.
    return (buf+.082*np.roll(buf,1194)+.063*np.roll(buf,2237)+.031*np.roll(buf,4291)).astype('f4')

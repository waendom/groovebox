"""a voice taken apart at 48 kHz: pitch, the complex harmonics and what is between them, on a time axis bent to constant pitch"""
import numpy as np, numba as nb, sys
sys.path[:0]=['/home/claude/singer-g/tools/voice']
from fast import f0fast
from scipy.signal import resample_poly
SR=48000; HOP=240; PER=512
def pitch(x,lo=60,hi=1000):
    y=resample_poly(x,147,320); f,s=f0fast(y,22050,110,lo=lo,hi=hi); n=len(x)//HOP+1; t=np.arange(n)*HOP/SR*22050/110; i=np.minimum(len(f)-1,t.astype(int)); j=np.minimum(len(f)-1,i+1); u=t-i
    a,b=f[i],f[j]; g=np.where((a>0)&(b>0),a*(1-u)+b*u,np.where(u<.5,a,b)); return g,np.where(u<.5,s[i],s[j])
def fill(f):
    v=np.flatnonzero(f>0); 
    if not len(v): return np.full(len(f),200.)
    return np.exp(np.interp(np.arange(len(f)),v,np.log(f[v])))
@nb.njit(cache=True)
def _warp(x,pos,out):
    n=len(x)
    for i in range(len(pos)):
        p=pos[i]; k=int(np.floor(p)); u=p-k; s=0.; w=0.
        for q in range(-7,9):
            if 0<=k+q<n:
                d=u-q; c=np.cos(np.pi*d/16)**2; g=(np.sin(np.pi*d)/(np.pi*d) if abs(d)>1e-9 else 1.)*c; s+=x[k+q]*g
        out[i]=s
def phase(f,n):  # cycles at every sample
    g=np.interp(np.arange(n)/HOP,np.arange(len(f)),f); return np.concatenate([[0],np.cumsum((g[1:]+g[:-1])/2)])/SR
class Voice:
    def __init__(s,x,f0=None,lo=60,hi=1000,W=4):
        s.x=x; s.f,s.s=pitch(x,lo,hi) if f0 is None else (f0,None); s.v=s.f>0; s.g=fill(s.f); s.ph=phase(s.g,len(x)); T=s.ph[-1]; m=int(T*PER); s.pos=np.interp(np.arange(m)/PER,s.ph,np.arange(len(x))); y=np.zeros(m); _warp(x,s.pos,y); s.y=y
        s.n=len(s.f); s.t=np.minimum(len(x)-1,np.arange(s.n)*HOP); s.c=s.ph[s.t]*PER; w=np.hanning(W*PER+1)[:-1]; s.W=W; pad=W*PER; z=np.pad(y,(pad,pad)); H=np.zeros((s.n,PER//2*W+1),np.complex64)
        for a in range(0,s.n,2048):
            i=np.round(s.c[a:a+2048]).astype(int)-W*PER//2+pad; F=z[np.clip(i[:,None]+np.arange(W*PER),0,len(z)-1)]*w; H[a:a+2048]=np.fft.rfft(np.roll(F,-W*PER//2,1),axis=1)*2/w.sum()
        s.H=H
    def harm(s): return s.H[:,::s.W]           # complex, [frame, harmonic number], phase seen from the frame's middle
    def between(s): return s.H[:,s.W//2::s.W]  # hiss only (a Hann window has a zero there)

"""a voice put together again from what ana.py found, or from less of it"""
import numpy as np, numba as nb
from ana import *
@nb.njit(cache=True)
def _play(tab,ph,hop,out):
    n,L=tab.shape
    for i in range(len(out)):
        t=i/hop; k=min(n-2,int(t)); u=t-k; p=(ph[i]%1.)*L; a=int(p); d=p-a; a%=L; b=(a+1)%L; out[i]=(tab[k,a]*(1-d)+tab[k,b]*d)*(1-u)+(tab[k+1,a]*(1-d)+tab[k+1,b]*d)*u
def play(D,g,ph,n,sr=SR,L=2048):  # D: complex harmonics by frame, phase relative to the cycle
    H=D.shape[1]; h=np.arange(H); X=np.zeros((len(D),L//2+1),complex); m=(h[None]*g[:,None]<sr/2*.98)&(h>0); X[:,:H]=D*m; tab=np.fft.irfft(X,L,axis=1)*L/2; o=np.zeros(n); _play(tab,ph,HOP,o); return o
def hiss(N,n,rng,nf=1024):         # N: rms per bin of white noise's STFT (amplitude), [frame, nf/2+1] every HOP
    w=np.sqrt(np.hanning(nf+1)[:-1]); e=rng.standard_normal(n+2*nf); o=np.zeros(n+2*nf); 
    F=np.lib.stride_tricks.sliding_window_view(e,nf)[::HOP][:len(N)]; Y=np.fft.irfft(np.fft.rfft(F*w,axis=1)*N[:len(F)],nf,axis=1)*w
    for i in range(len(F)): o[i*HOP:i*HOP+nf]+=Y[i]
    return o[nf//2:nf//2+n]*HOP/(w*w).sum()
FQ=np.arange(513)*SR/1024
def dense(A,g,shift=0.,fl=1e-7):   # values at harmonics → 513 bins, log
    out=np.zeros((len(A),513)); la=np.log(np.abs(A)+fl)
    for i in range(len(A)):
        x=FQ/g[i]-shift; m=min(A.shape[1]-1,int(SR/2/g[i])-1); out[i]=np.interp(x,np.arange(1 if not shift else 0,m),la[i,(1 if not shift else 0):m])
    return out
def minph(E):  # log amplitude [.,513] → phase
    c=np.fft.irfft(E,1024,axis=1); c[:,1:512]*=2; c[:,513:]=0; return np.imag(np.fft.rfft(c,axis=1))
def tone_amp(E,g,K=PER//2+1): # sample dense log amplitude at harmonics
    h=np.arange(K); out=np.zeros((len(E),K))
    for i in range(len(E)): out[i]=np.where(h*g[i]<SR/2,np.exp(np.interp(h*g[i],FQ,E[i])),0)
    return out
class Take:
    def __init__(s,x,lo=60,hi=1000):
        s.x=x; s.n=len(x); v=s.a=Voice(x,lo=lo,hi=hi); H=v.harm(); h=np.arange(H.shape[1]); ph=np.round(v.c)/PER; s.D=H*np.exp(-2j*np.pi*h[None]*ph[:,None]); s.g=v.g; s.V=smooth(v.v.astype(float)); s.ph=v.ph
        B=v.between(); P=np.abs(B)**2; k=np.ones(5)/5; P=np.apply_along_axis(lambda q:np.convolve(q,k,'same'),1,P); P=nb_smooth_t(P,2)
        # rms of the hiss per 1/sqrt(Hz), from a window of W periods: noise power per bin × its bandwidth (1.5 bins of f0/W)
        s.N=dense(np.sqrt(P)/np.sqrt(1.5*s.g[:,None]/v.W/ (SR/2)*2)/np.sqrt(2)*1.0,s.g,.5)  # log amplitude density relative to white noise of rms 1
        U=np.zeros((v.n,513)); w=np.hanning(481)[:-1]; z=np.pad(x,(240,480)); F=np.lib.stride_tricks.sliding_window_view(z,480)[::HOP][:v.n]; Pu=np.abs(np.fft.rfft(F*w,1024,axis=1))**2/(w*w).sum(); Pu=np.apply_along_axis(lambda q:np.convolve(q,np.ones(9)/9,'same'),1,Pu); s.U=.5*np.log(Pu+1e-14)
        s.E=dense(s.D,s.g)
    def noise(s,N=None,U=None,rng=None): return hiss(np.exp(s.N if N is None else N)*s.V[:,None]+np.exp(s.U if U is None else U)*(1-s.V[:,None]),s.n,rng or np.random.default_rng(1))
    def tone(s,D): return play(D*s.V[:,None],s.g,s.ph,s.n)
def nb_smooth_t(P,r): 
    c=np.cumsum(np.pad(P,((r+1,r),(0,0)),mode='edge'),0); return (c[2*r+1:]-c[:-2*r-1])/(2*r+1)
def smooth(v,r=1): return np.convolve(np.pad(v,r,mode='edge'),np.ones(2*r+1)/(2*r+1),'valid')
def clean_noise(t):  # what the moving tone itself puts between its harmonics does not count as hiss
    y=t.tone(t.D); r=Voice(y,f0=t.a.f); k=np.ones(5)/5; f=lambda B:nb_smooth_t(np.apply_along_axis(lambda q:np.convolve(q,k,'same'),1,np.abs(B)**2),2)
    P,L=f(t.a.between()),f(r.between()); m=min(len(P),len(L)); Q=P[:m].copy(); Q=np.maximum(P[:m]-1.0*L[:m],.02*P[:m]); return dense(np.sqrt(Q)/np.sqrt(1.5*t.g[:m,None]/t.a.W/(SR/2)*2)/np.sqrt(2),t.g[:m],.5)

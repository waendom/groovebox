"""F0, spectral envelope (after CheapTrick, Morise 2015) and noise share; numpy."""
import numpy as np
from scipy.signal import lfilter, butter, sosfiltfilt
from scipy.interpolate import interp1d
def f0track(x,sr,hop,lo=65,hi=420):
    """normalised autocorrelation with parabolic peak and a small Viterbi; 0 = unvoiced. Returns f0, strength per frame"""
    sos=butter(2,[60,1100],'bandpass',fs=sr,output='sos'); y=sosfiltfilt(sos,x)
    W=int(sr*.040); H=W//2; n=len(x)//hop+1; L0=int(sr/hi); L1=int(sr/lo)
    pad=np.pad(y,(H+L1,H+L1+hop)); cand=[]
    for i in range(n):
        c=i*hop+H+L1; a=pad[c-H-L1//2:c+H-L1//2]; b=pad[c-H-L1//2:c+H-L1//2+L1+2]
        e0=(a*a).sum()+1e-9; cs=np.concatenate([[0],np.cumsum(b*b)]); N=len(b)+len(a); r=np.fft.irfft(np.fft.rfft(b,4096)*np.conj(np.fft.rfft(a,4096)),4096)[:L1+2]
        eb=cs[len(a):len(a)+L1+2]-cs[:L1+2]; nc=r/np.sqrt(e0*(eb+1e-9)); s=nc[L0:L1+1]
        pk=[k for k in range(1,len(s)-1) if s[k]>=s[k-1] and s[k]>s[k+1] and s[k]>.25]
        pk=sorted(pk,key=lambda k:-(s[k]-.0004*k))[:6]; C=[]
        for k in pk:
            d=.5*(s[k-1]-s[k+1])/(s[k-1]-2*s[k]+s[k+1]+1e-12); C.append((sr/(L0+k+d),s[k]-.0002*k))
        cand.append((C,np.sqrt(e0/W)))
    lv=np.array([c[1] for c in cand]); th=max(1e-5,np.percentile(lv,95)*.03)
    cost=None; back=[]; U=.52
    for C,e in cand:
        st=[(0.,.0)]+C; loc=np.array([U if e>th else .0]+[1-s+(0 if e>th else 1) for f,s in C]) if C else np.array([0.])
        if cost is None: cost=loc; back.append(None); prev=st; continue
        T=np.zeros((len(prev),len(st)))
        for a,(fa,_) in enumerate(prev):
            for b_,(fb,_) in enumerate(st): T[a,b_]=0 if fa==fb==0 else .18 if fa==0 or fb==0 else min(1.2,2.6*abs(np.log2(fa/fb)))
        tot=cost[:,None]+T; back.append(tot.argmin(0)); cost=tot.min(0)+loc; prev=st
    k=int(cost.argmin()); f=np.zeros(n); s=np.zeros(n)
    for i in range(n-1,-1,-1):
        st=[(0.,0.)]+cand[i][0]; f[i],s[i]=st[k]
        if i: k=int(back[i][k])
    return f,s
def envelope(x,sr,t,f0,nfft=1024):
    """log power envelope at time t (s) that does not show the harmonics"""
    if f0<=0: f0=220.; 
    T=sr/f0; h=int(round(1.5*T)); c=int(round(t*sr)); i=np.arange(-h,h+1); w=.5+.5*np.cos(np.pi*i/(1.5*T)); seg=np.zeros(len(i)); j=c+i; ok=(j>=0)&(j<len(x)); seg[ok]=x[j[ok]]
    w=w/np.sqrt((w*w).sum()); s=seg*w; s-=w*s.sum()/w.sum()
    P=np.abs(np.fft.rfft(s,nfft))**2+1e-14; fr=np.arange(nfft//2+1)*sr/nfft
    # below f0 mirror, then integrate over 2/3 f0
    lo=fr<f0; P[lo]+=np.interp(f0-fr[lo],fr,P)
    df=sr/nfft; full=np.concatenate([P[::-1],P[1:],P[-2::-1]]); cs=np.concatenate([[0],np.cumsum(full)])*df; ff=(np.arange(len(full)+1)-len(P)+.5)*df
    wd=f0/3; S=(np.interp(fr+wd,ff,cs)-np.interp(fr-wd,ff,cs))/(2*wd)
    L=np.log(np.maximum(S,1e-14)); C=np.fft.irfft(L,nfft); q=np.arange(nfft)/sr; q=np.minimum(q,nfft/sr-q)
    lift=np.sinc(f0*q)*(1.18-2*.09*np.cos(2*np.pi*q*f0)); return np.fft.rfft(C*lift,nfft).real
def warpfreq(sr,nfft,alpha):
    w=np.pi*np.arange(nfft//2+1)/(nfft//2); return w+2*np.arctan(alpha*np.sin(w)/(1-alpha*np.cos(w)))

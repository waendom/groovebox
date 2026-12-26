"""Measures of a steady voice: harmonics against what lies between them, per band; cepstral peak; balance; bandwidth of resonances."""
import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..')]; VOCALSET=os.environ.get('VOCALSET','vocalset-vowel-voicebanks')+'/source/vocalset/'
import sys,os,glob,json,subprocess,numpy as np
from scipy.signal import resample_poly
from fast import f0fast
def rd(f):
    p=subprocess.run(['ffmpeg','-v','error','-i',f,'-ac','1','-ar','48000','-f','f32le','-'],capture_output=True).stdout; return np.frombuffer(p,np.float32).astype(float)
BANDS=[(0,1000),(1000,2000),(2000,4000),(4000,8000),(8000,11000),(11000,16000)]
SR=48000
def f0of(x,near=None):
    y=resample_poly(x,147,320)
    if near is None:   # the fundamental: the lowest pitch whose correlation is nearly as good as the best
        z=y[len(y)//3:len(y)//3+8192]*np.hanning(8192); r=np.fft.irfft(np.abs(np.fft.rfft(z,16384))**2); r/=np.fft.irfft(np.abs(np.fft.rfft(np.hanning(8192),16384))**2)[:len(r)].clip(1e-3); L=np.arange(48,300); c=r[L]/r[0]; pk=[i for i in range(1,len(c)-1) if c[i]>=c[i-1] and c[i]>c[i+1]]; m=max(c[i] for i in pk); near=22050/L[next(i for i in pk if c[i]>.965*m)]
    f,s=f0fast(y,22050,110,lo=near*.8,hi=near*1.25); return f   # every 5 ms
def warp(x,f,P=512):
    """to P samples a period: phase integral of f0, then each period moved to fit the one before (what stays is noise and change of shape)"""
    t=np.arange(len(x))/SR; F=np.interp(t,np.arange(len(f))/ (22050/110),f); ph=np.cumsum(F)/SR; n=int((ph[-1]-ph[0])*P); g=ph[0]+np.arange(n)/P; at=np.interp(g,ph,np.arange(len(x)))
    # band-limited read
    k=np.floor(at).astype(int); u=at-k; X=np.pad(x,(16,17)); out=np.zeros(n)
    for j in range(-15,17):
        d=u-j; out+=X[k+16+j]*np.sinc(d)*(.5+.5*np.cos(np.pi*np.clip(d/16,-1,1)))
    return out
def steady(x,near=None,a=.35,b=1.6):
    """one held vowel → dict"""
    x=x[int(a*SR):int(b*SR)]; f=f0of(x,near); ok=f>0
    if ok.mean()<.8: return None
    f=np.interp(np.arange(len(f)),np.where(ok)[0],f[ok]); 
    # refine f0: smooth over 4 frames
    y=warp(x,f); f0=float(np.median(f)); P=512; N=16; H=N*P; w=np.blackman(H); w/=np.sqrt((w**2).sum()); har={};noi={}; S=[]
    for i in range(0,len(y)-H,H//4): S.append(np.abs(np.fft.rfft(y[i:i+H]*w))**2)
    if not S: return None
    S=np.mean(S,0); hs=np.arange(1,int(min(SR/2,22000)/f0)); hp=np.array([S[h*N-3:h*N+4].sum() for h in hs]); npw=np.array([S[h*N+4:h*N+13].sum()*N/9 for h in hs])   # noise spread over all bins
    hp=np.maximum(hp-npw*7/N,1e-14); out=dict(f0=f0)
    fr=hs*f0; out['hnr']=[round(float(10*np.log10(hp[(fr>=lo)&(fr<hi)].sum()/npw[(fr>=lo)&(fr<hi)].sum())),1) if ((fr>=lo)&(fr<hi)).any() else None for lo,hi in BANDS]
    tot=hp+npw; e1=tot[(fr<1000)].sum(); out['bal']=[round(float(10*np.log10(tot[(fr>=lo)&(fr<hi)].sum()/tot[fr<11000].sum())),1) if ((fr>=lo)&(fr<hi)).any() else None for lo,hi in BANDS]
    out['h']=(fr,10*np.log10(hp+1e-14),10*np.log10(npw+1e-14))
    # cepstral peak prominence, 40 ms Hann at 48 kHz
    C=[]; L=2048; ww=np.hanning(L)
    for i in range(0,len(x)-L,480):
        p=20*np.log10(np.abs(np.fft.rfft(x[i:i+L]*ww))+1e-9)[:int(5000*L/SR)]; p=np.concatenate([p,p[::-1]]); c=np.abs(np.fft.rfft(p-p.mean()))/len(p); q=np.arange(len(c))/ (len(p)*SR/L); C.append(20*np.log10(c+1e-9))
    C=np.mean(C,0); m=(q>.0014)&(q<.016); k=np.polyfit(q[m],C[m],1); j=np.argmin(abs(q-1/f0)); jj=slice(max(0,j-3),j+4); out['cpp']=round(float((C[jj]-np.polyval(k,q[jj])).max()),1)
    out['crest']=round(float(20*np.log10(np.abs(x).max()/np.sqrt((x**2).mean()))),1)
    d=np.diff(f)/f0; out['jit']=round(float(1200*np.log2(1+np.std((f-np.convolve(f,np.ones(9)/9,'same'))[8:-8])/f0)),1)
    return out
def row(n,r): return f"{n:16s} f0 {r['f0']:5.0f}  HNR "+' '.join(f'{v:5.1f}' if v is not None else '    -' for v in r['hnr'])+'  level '+' '.join(f'{v:6.1f}' if v is not None else '     -' for v in r['bal'])+f"  cpp {r['cpp']:4.1f} crest {r['crest']:4.1f} wobble {r['jit']}"

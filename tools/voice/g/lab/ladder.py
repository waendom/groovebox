import sys,json
from t0 import *; from syn import *
from analyse import B as B44, grid as G44
def wavw(f,x):
    w=wave.open(f,'wb'); w.setparams((1,2,SR,0,'NONE','')); w.writeframes((np.clip(x,-1,1)*32767).astype('<i2').tobytes()); w.close()
def clip(f,a,b,lo=60,hi=1000):
    x,sr=rdw(f); x=x[int(a*sr):int(b*sr)]; g=gcd(sr,SR); x=resample_poly(x,SR//g,sr//g) if sr!=SR else x; return x/np.sqrt((x**2).mean())*.06
A='/home/claude/data/acv/en/'; L='/home/claude/lottev1991/project-aidol-public-english-dataset/wav/'; 
def clips():
    a=sorted(glob.glob(A+'*.wav')); l=sorted(glob.glob(L+'*.wav')); k=sorted(glob.glob('/home/claude/rhasspy/dataset-voice-kathleen/data/*.wav'))
    C=[('acv',a[i],8,18) for i in (3,12,21,30,39)]+[('aid',l[i],30,40) for i in (3,15,27,39,45)]
    return C,k
to44=np.array([[np.interp(g,FQ,np.eye(513)[j]) for j in range(0)] for g in G44]) if 0 else None
def to_bands(E): # 513 log → 44 points → 513 again, as the engine does (mel triangle means, cubic between them)
    f=FQ[:236]; mel=lambda q:1127*np.log(1+q/700); M=mel(11025); P=np.arange(44)*M/43; W=np.zeros((44,513)); c=700*(np.exp(P/1127)-1)
    for i in range(44):
        l=c[i-1] if i else -50; r=c[i+1] if i<43 else 11425; l=min(l,c[i]-24); r=max(r,c[i]+24); W[i]=np.clip(np.minimum((FQ-l)/(c[i]-l),(r-FQ)/(r-c[i])),0,None)
        if W[i].sum()<=0: W[i,int(round(c[i]/SR*1024))]=1
    W/=W.sum(1,keepdims=True); S=E@W.T; from scipy.interpolate import CubicSpline
    cs=CubicSpline(P,S,axis=1); O=cs(np.minimum(M,mel(FQ))); hi=FQ>11025; O[:,hi]-= (FQ[hi]-11025)/6500; return O,S
def ladder(x,lo=60,hi=1000):
    t=Take(x,lo,hi); o={'original':x}; ang=np.angle(t.D); am=np.abs(t.D); n0=t.noise()
    o['all data']=t.tone(t.D)+n0
    o['no hiss under tone']=t.tone(t.D)+t.noise(N=t.N*0-30)
    E=t.E; mp=minph(E); K=t.D.shape[1]
    def withphase(E,extra=None):
        A_=tone_amp(E,t.g,K); P=minph(E); h=np.arange(K); ph=np.array([np.interp(h*t.g[i],FQ,P[i]) for i in range(len(E))]); return A_*np.exp(1j*ph)
    o['minimum phase']=t.tone(withphase(E))+n0
    D=t.D; from scipy.ndimage import uniform_filter1d as uf
    Ds=uf(D.real,9,axis=0)+1j*uf(D.imag,9,axis=0) if 0 else None
    es=uf(E,17,axis=0); o['smooth over 85 ms']=t.tone(np.exp(np.array([np.interp(np.arange(K)*t.g[i],FQ,es[i]) for i in range(len(E))]))*np.exp(1j*ang)*(np.arange(K)[None]*t.g[:,None]<SR/2))+n0
    Eb,S=to_bands(E); Nb,_=to_bands(t.N); Ub,_=to_bands(t.U)
    o['44 bands']=t.tone(tone_amp(Eb,t.g,K)*np.exp(1j*ang))+t.noise(N=Nb,U=Ub)
    o['44 bands, min phase']=t.tone(withphase(Eb))+t.noise(N=Nb,U=Ub)
    o['44 b, min ph, smooth']=t.tone(withphase(uf(Eb,17,axis=0)))+t.noise(N=uf(Nb,17,axis=0),U=uf(Ub,5,axis=0))
    return o,t,S
if __name__=='__main__':
    C,k=clips(); R={}
    import os; os.makedirs('lad',exist_ok=True)
    for q,(n,f,a,b) in enumerate(C):
        o,t,S=ladder(clip(f,a,b),*((60,600) if n=='acv' else (120,1000)))
        for m,y in o.items(): R.setdefault(m,[]).append((human(y,SR),dns(y,SR))); wavw(f"lad/{q}_{m.replace(' ','_').replace(',','')}.wav",y*2)
    for m,r in R.items(): print(f'{m:24s} margin {np.mean([h["margin"] for h,_ in r]):5.2f}  synthetic {np.mean([max(h["synsing"],h["synsp"]) for h,_ in r]):.3f}  sing {np.mean([max(h["sing"],h["mf"]) for h,_ in r]):.2f} synthesizer {np.mean([h["synth"] for h,_ in r]):.2f}  dnsmos {np.mean([d for _,d in r],0).round(2)}   per clip',[round(h['margin'],1) for h,_ in r],flush=True)

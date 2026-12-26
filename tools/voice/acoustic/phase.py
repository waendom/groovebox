import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path[:0]=[HERE,os.path.join(HERE,'..')]; VOCALSET=os.environ.get('VOCALSET','vocalset-vowel-voicebanks')+'/source/vocalset/'
import json; from met import *
L=json.load(open('lf.json')); W=97; mag=np.array(L['mag']).reshape(-1,W); pha=np.array(L['pha']).reshape(-1,W); RDs=np.array(L['rd'])
def minphase(logamp_f,f0,H):   # log amplitude at harmonics → phase at harmonics of a minimum phase system
    n=4096; fr=np.arange(n//2+1)*SR/n; h=np.arange(1,len(logamp_f)+1)*f0; la=np.interp(fr,np.concatenate([[0],h]),np.concatenate([[logamp_f[0]],logamp_f])); c=np.fft.irfft(la,n); c[1:n//2]*=2; c[n//2+1:]=0; ph=np.fft.rfft(c,n).imag; return np.interp(h[:H],fr,ph)
def test(x,near,K=14):
    f=f0of(x,near); f0=np.median(f[f>0]); y=warp(x,f); P=512; n=len(y)//P; C=np.fft.rfft(y[:n*P].reshape(n,P),axis=1)[:,1:]
    ref=np.angle(C[:,0]); hh=np.arange(1,C.shape[1]+1); D=C*np.exp(-1j*ref[:,None]*hh); X=D.mean(0); a=np.abs(X); top=int(8000/f0); la=np.log(a[:top]+1e-9); hs=np.arange(1,K+1)
    def fit(ph):  # best shift and sign, weighted by sqrt amplitude
        w=np.sqrt(a[:K]); d=np.angle(X[:K])-ph; best=max((abs((w*np.exp(1j*(d-hs*t))).sum().real)/w.sum(),t) for t in np.linspace(0,2*np.pi,720)); return best[0]
    r=dict(min=fit(minphase(la,f0,K))); 
    for i in range(1,20,2):
        m=mag[i,1:top+1]; r[f'{RDs[i]:.1f}']=fit(minphase(la-m,f0,K)+pha[i,1:K+1])
    return f0,r
V=VOCALSET; T={}
for s in ('m8','m3','m1','m5','m6','m11','m2','m10','f1','f2','f3','f8','f4'):
    for v in 'aeiou':
        x=rd(f'{V}{s}_long_straight_{v}.wav')[int(1.5*SR):int(2.7*SR)]
        try: f0,r=test(x,None)
        except Exception as e: continue
        T[s,v]=r; b=max((k for k in r if k!='min'),key=lambda k:r[k])
        if v in 'ai': print(s,v,round(f0),'min phase',round(r['min'],2),'| LF best',b,round(r[b],2),'| rd1.1',round(r['1.2'],2))
print('mean min',np.mean([r['min'] for r in T.values()]).round(3),{k:np.mean([r[k] for r in T.values()]).round(3) for k in list(T.values())[0] if k!='min'})

"""every recording → frames of 5 ms: pitch, voiced, tone (80 points of log amplitude up to 18 kHz), hiss (80), label"""
import sys,os,glob,json,time
from syn import *
from t0 import rdw
from math import gcd
from multiprocessing import Pool
K=80; TOPF=18000.; mel=lambda f:1127*np.log(1+f/700); inv=lambda m:700*(np.exp(m/1127)-1); GR=inv(mel(TOPF)*np.arange(K)/(K-1))
def tri():
    W=np.zeros((K,513))
    for i,c in enumerate(GR):
        l=GR[i-1] if i else -40; r=GR[i+1] if i<K-1 else TOPF+700; l=min(l,c-47); r=max(r,c+47); W[i]=np.clip(np.minimum((FQ-l)/(c-l),(r-FQ)/(r-c)),0,None)
    return (W/W.sum(1,keepdims=True)).astype(np.float32)
W80=tri()
def lab(f): return [(int(a)/1e7,int(b)/1e7,c) for a,b,c in (l.split() for l in open(f) if len(l.split())==3)]
def one(j):
    src,out,lo,hi,labf,off,dur,gain=j
    if os.path.exists(out): return out,0
    if src.endswith('.flac'): from vits_flac import flac; x,sr=flac(src),48000
    else: x,sr=rdw(src)
    if dur: x=x[int(off*sr):int((off+dur)*sr)]
    g=gcd(sr,SR); x=resample_poly(x,SR//g,sr//g) if sr!=SR else x; x=x*gain; L=20*SR; P=int(.2*SR); parts=[]
    for a in range(0,len(x),L):
        s=max(0,a-P); y=x[s:min(len(x),a+L+P)]
        if len(y)<SR//4: continue
        t=Take(y+1e-6*np.random.default_rng(1).standard_normal(len(y)),lo,hi); N=clean_noise(t); m=min(len(N),t.a.n); V=t.V[:m]; n=np.log(V[:,None]*np.exp(2*N[:m])+(1-V[:,None])*np.exp(2*t.U[:m])+1e-14)/2
        k0=(a-s)//HOP; k1=min(m,k0+L//HOP); parts.append((t.a.f[k0:k1].astype(np.float32),V[k0:k1].astype(np.float32),(t.E[k0:k1]@W80.T).astype(np.float16),(n[k0:k1]@W80.T).astype(np.float16),t.g[k0:k1].astype(np.float32)))
    f,V,E,N,g=[np.concatenate([p[i] for p in parts]) for i in range(5)]
    np.savez(out,f=f,V=V,E=E,N=N,g=g,lab=json.dumps([(a-off,b-off,c) for a,b,c in lab(labf)] if labf else [])); return out,len(f)
def jobs():
    J=[]; os.makedirs('fe',exist_ok=True)
    for f in sorted(glob.glob('/home/claude/data/acv/en/*.wav')): b=os.path.basename(f)[:-4]; J.append((f,f'fe/acv_{b}.npz',60,700,f[:-4]+'.lab',0,None,1.))
    L='/home/claude/lottev1991/project-aidol-public-english-dataset/'
    for f in sorted(glob.glob(L+'wav/*.wav')): b=os.path.basename(f)[:-4]; J.append((f,f"fe/aid_{b.replace(' ','_')}.npz",110,1100,L+'lab/'+b+'.lab',0,None,1.))
    V='/home/claude/mblackman/vocalset-vowel-voicebanks/source/vocalset/'
    for f in sorted(glob.glob(V+'*.wav')): b=os.path.basename(f)[:-4]; J.append((f,f'fe/voc_{b}.npz',*((60,700) if b[0]=='m' else (120,1100)),None,0,None,1.))
    return J
if __name__=='__main__':
    J=jobs(); print(len(J)); t=time.time()
    with Pool(2) as p:
        for i,(o,n) in enumerate(p.imap_unordered(one,J)): 
            if i%20==0: print(i,o,n,round(time.time()-t),flush=True)
    print('done',round(time.time()-t))

import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,sys,numpy as np
import analyse as A
from asr import readwav
from scipy.signal import resample_poly
from dsp import envelope
from fast import f0fast,apfast
C=json.load(open('out/copy.json')); o1=[];o2=[]
for i in range(40):
    u=C[i]; R=np.array(u['S']).reshape(-1,44); RA=np.array(u['A']).reshape(-1,5); RV=np.array(u['V']); RF=np.array(u['F']); x,sr=readwav(f'out/h/{i:02d}.wav'); y=resample_poly(x,147,320); f,s=f0fast(y,22050,110,lo=110,hi=400); ts=np.arange(0,len(y)/22050-.02,.005); X=[];XA=[];XV=[];XF=[]
    for t in ts:
        ff=f[min(len(f)-1,int(round(t*200)))]; X.append(A.B@envelope(y,22050,t,ff or 300.)*.5); XV.append(int(ff>0)); XF.append(ff)
        if ff>0:
            h=int(2*22050/ff); c=int(t*22050); a=max(0,c-h); z=min(len(y),c+h); XA.append(apfast(np.abs(np.fft.rfft(y[a:z]*np.hanning(z-a),4096))**2,ff))
        else: XA.append(np.ones(5))
    X=np.array(X);XA=np.array(XA);XV=np.array(XV);XF=np.array(XF)
    r=R-np.percentile(np.maximum(R,-9)[:,4:28].mean(1),90); xx=X-np.percentile(np.maximum(X,-9)[:,4:28].mean(1),90); a=np.maximum(r,-6.5)[:,1:40]; b=np.maximum(xx,-6.5)[:,1:40]
    D=np.sqrt(((a[:,None]-b[None])**2).mean(2)); n,m=D.shape; Q=np.full((n+1,m+1),1e9); Q[0,0]=0; bk=np.zeros((n+1,m+1),int)
    for p in range(1,n+1):
        for q in range(max(1,int(p*m/n)-60),min(m,int(p*m/n)+60)+1):
            c=(Q[p-1,q-1],Q[p-1,q]+.12,Q[p,q-1]+.12); k=int(np.argmin(c)); Q[p,q]=c[k]+D[p-1,q-1]; bk[p,q]=k
    p,q=n,m; path=[]
    while p>0 and q>0: path.append((p-1,q-1)); k=bk[p,q]; p,q=(p-1,q-1) if k==0 else (p-1,q) if k==1 else (p,q-1)
    path=np.array(path[::-1]); 
    mapq=np.array([path[path[:,1]==q,0].mean() if (path[:,1]==q).any() else 0 for q in range(m)]).round().astype(int)   # our time -> ref frame
    mapp=np.array([path[path[:,0]==p,1].mean() if (path[:,0]==p).any() else 0 for p in range(n)]).round().astype(int)   # ref time -> our frame
    pack=lambda S,Ap,V,F:dict(S=np.round(S,3).ravel().tolist(),A=np.round(Ap,3).ravel().tolist(),V=np.asarray(V).astype(int).tolist(),F=np.asarray(F).astype(float).tolist())
    o1.append(pack(R[mapq],RA[mapq],RV[mapq],XF)); o2.append(pack(X[mapp],XA[mapp],XV[mapp],RF))
json.dump(o1,open('out/refspec_ourtime.json','w')); json.dump(o2,open('out/ourspec_reftime.json','w'))

import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,sys,numpy as np
import analyse as A
from asr import readwav
from scipy.signal import resample_poly
from dsp import envelope
from fast import f0fast,apfast
C=json.load(open('out/copy.json')); L=json.load(open('out/labels.json')); V='AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW'.split(); CL=dict(vow=V,ax=['AX'],stop='P T K B D G CH JH DX'.split(),fric='F TH S SH V DH Z ZH HH'.split(),son='M N NG L R W Y'.split()); o={k:[] for k in CL}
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
    T=[t for t,*_ in L[i]]+[1e9]; lab=[L[i][min(len(L[i])-1,max(0,int(np.searchsorted(T,q*.005,side='right'))-1))][1] for q in range(m)]
    lv=np.percentile(np.maximum(X,-9)[:,4:28].mean(1),90)-np.percentile(np.maximum(R,-9)[:,4:28].mean(1),90)
    for k,c in CL.items():
        w=np.array([x in c for x in lab]).astype(float); w=np.convolve(np.pad(w,2,mode='edge'),np.ones(5)/5,'valid')[:,None]; o[k].append(pack(X*(1-w)+(R[mapq]+lv)*w,XA*(1-w)+RA[mapq]*w,np.where(w[:,0]>.5,RV[mapq],XV),XF))
for k in o: json.dump(o[k],open(f'out/sw_{k}.json','w'))

import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,sys,numpy as np,collections
import analyse as A
from asr import readwav
from scipy.signal import resample_poly
from dsp import envelope
from fast import f0fast
C=json.load(open('out/copy.json')); L=json.load(open('out/labels.json')); d=sys.argv[1]; big=collections.defaultdict(list); durs=collections.defaultdict(list); ctx=collections.defaultdict(list)
for i in range(40):
    R=np.array(C[i]['S']).reshape(-1,44); x,sr=readwav(f'{d}/{i:02d}.wav'); y=resample_poly(x,147,320); f,s=f0fast(y,22050,110,lo=110,hi=400); X=np.array([A.B@envelope(y,22050,t,(f[min(len(f)-1,int(t*200))] or 300.))*.5 for t in np.arange(0,len(y)/22050-.02,.005)])
    R=np.maximum(R,-9); X=np.maximum(X,-9); R=R-np.percentile(R[:,4:28].mean(1),90); X=X-np.percentile(X[:,4:28].mean(1),90); a=np.maximum(R,-6.5)[:,1:40]; b=np.maximum(X,-6.5)[:,1:40]
    D=np.sqrt(((a[:,None]-b[None])**2).mean(2)); n,m=D.shape; Q=np.full((n+1,m+1),1e9); Q[0,0]=0; bk=np.zeros((n+1,m+1),int)
    for p in range(1,n+1):
        for q in range(max(1,int(p*m/n)-60),min(m,int(p*m/n)+60)+1):
            c=(Q[p-1,q-1],Q[p-1,q]+.12,Q[p,q-1]+.12); k=int(np.argmin(c)); Q[p,q]=c[k]+D[p-1,q-1]; bk[p,q]=k
    p,q=n,m; path=[]
    while p>0 and q>0: path.append((p-1,q-1)); k=bk[p,q]; p,q=(p-1,q-1) if k==0 else (p-1,q) if k==1 else (p,q-1)
    path=path[::-1]; T=[t for t,*_ in L[i]]+[1e9]; per=collections.defaultdict(list)
    for p,q in path:
        t=q*.005; k=int(np.searchsorted(T,t,side='right'))-1
        if 0<=k<len(L[i]): per[k].append((D[p,q],p,q))
    for k,v in per.items():
        ph,nx,pv=L[i][k][1:]; ctx[(pv,ph,nx)].append((len({x[1] for x in v}),len({x[2] for x in v}))); big[(pv,ph,nx)].append(np.mean([x[0] for x in v])); durs[ph].append((len({x[1] for x in v}),len({x[2] for x in v})))
allv=[x for v in big.values() for x in v]; print('mean distance dB',8.7*np.mean(allv))
P=collections.defaultdict(list)
for (pv,ph,nx),v in big.items(): P[ph]+=v

V=set('AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW AX'.split()); ST=set('P T K B D G CH JH'.split())
def cls(x): return '_' if x in('_','') else 'V' if x in V else 'S' if x=='S' else 'St' if x in ST else 'N' if x in('M','N','NG') else 'L' if x in('L','R','W','Y') else 'F'
G=collections.defaultdict(list)
for (a,b,c),v in ctx.items():
    if b not in V and b!='_': G[(cls(a),cls(b),cls(c))]+=v
for k,v in sorted(G.items(),key=lambda z:-len(z[1]))[:46]: print(k,len(v),'ratio',round(sum(a for a,b in v)/sum(b for a,b in v),2),'ref ms',round(5*np.mean([a for a,b in v])))

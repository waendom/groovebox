"""many examples of a pair -> the most typical one: dia/<sid>_9.pkl (a take pack.py prefers)"""
import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import sys,pickle,numpy as np
sid=sys.argv[1]; I=pickle.load(open(f'dia/{sid}_s.inst','rb')); out={}; N1,N2=7,7
def vec(d): # both halves on a common time axis
    S=np.maximum(d['S'],-9.5); n=len(S); m=min(max(d['m'],1),n-2) if n>2 else 1; g=lambda a,b,k:np.array([S[int(x)]+(S[min(n-1,int(x)+1)]-S[int(x)])*(x-int(x)) for x in np.linspace(a,b,k)]); return np.concatenate([g(0,m,N1),g(m,n-1,N2)])
for k in list(I):
    if k[1] in ('Y.','W.','HH.','DX.'): I.setdefault((k[0],k[1][:-1]),[]).extend(I.pop(k))
for k,L in I.items():
    if len(L)<3: continue
    F=[x for x in L if x['full']]; L=F if len(F)>=3 else L
    X=np.array([vec(x) for x in L]); lev=X[:,:,4:30].mean((1,2)); X=X-lev[:,None,None]*.7; n=len(L); D=np.sqrt(((X[:,None]-X[None])**2)[:,:,:,:38].mean((2,3)))
    dur=np.array([len(x['S']) for x in L]); vo=np.array([x['v'].mean() for x in L]); med=np.median(dur); D2=np.sort(D,1)[:,1:max(2,n*2//3)].mean(1)
    c=D2+.5*np.abs(np.log(dur/med))+.5*np.abs(vo-np.median(vo))+.12*np.abs(lev-np.median(lev)); b=int(c.argmin()); d=dict(L[b]); d['n']=n; d['spread']=float(D2[b]); 
    # a little of its nearest relatives, on its own time axis: takes the chance out of one example
    near=np.argsort(D[b])[1:min(n,4)]; base=vec(L[b]); add=np.mean([X[q]+lev[q]*.7-(lev[q]-lev[b])*.7 for q in near],0)-base; m=min(max(d['m'],1),len(d['S'])-2); nn=len(d['S'])
    pos=np.array([N1-1 if False else (i/m*(N1-1) if i<=m else N1+(i-m)/(nn-1-m)*(N2-1)) for i in range(nn)]); a=np.floor(pos).astype(int); u=pos-a; a2=np.minimum(a+1,N1+N2-1); corr=add[a]*(1-u)[:,None]+add[a2]*u[:,None]; stop=(np.abs(np.diff(d['S'][:,10:30].mean(1),prepend=d['S'][0,10:30].mean()))>.5); corr[stop]*=.3; d['S']=(d['S']+.45*np.clip(corr,-1,1)).astype(np.float32)
    out[k]=d
pickle.dump(out,open(f'dia/{sid}_9.pkl','wb')); print(len(out),'typical pairs')

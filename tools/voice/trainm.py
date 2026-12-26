import numpy as np,pickle,sys,time
sid=sys.argv[1]; EP=int(sys.argv[2]); H1,H2=int(sys.argv[3]),int(sys.argv[4]); out=sys.argv[5]
rng=np.random.default_rng(3); D=pickle.load(open(f'dia/{sid}_ds.pkl','rb')); FL=np.log(3e-6)
LB=['_']+sorted({l[0] for r in D for l in r[4]}-{'_'}); li={l:i for i,l in enumerate(LB)}; TA=np.array([1.,3.,8.,20.])
def rows(r):
    E,Ap,v,lf,lab,bd,style=r; n=len(E); L=np.array([0,0]+[li[l[0]] for l in lab]+[0,0]); st=np.array([0,0]+[l[1] for l in lab]+[0,0]); cd=np.array([0,0]+[l[2] for l in lab]+[0,0]); wd=np.array([0,0]+[l[3] for l in lab]+[0,0]); b=np.array(bd); du=np.diff(b); dd=np.concatenate([[8,8],du,[8,8]])
    seg=np.searchsorted(b,np.arange(n),side='right')-1; seg=np.clip(seg,0,len(lab)-1); pf=np.arange(n)-b[seg]; pe=b[seg+1]-1-np.arange(n); j=seg+2
    I=np.stack([L[j-2],L[j-1],L[j],L[j+1],L[j+2]],1)
    F=feats(pf,pe,dd[j],dd[j-1],dd[j+1],st[j],st[j-1],st[j+1],cd[j],cd[j-1],cd[j+1],wd[j],wd[j+1],np.full(n,style))
    keep=~((L[j]==0)&(pf>10)&(pe>10)); return I[keep],F[keep],np.maximum(E,FL)[keep],np.sqrt(np.clip(Ap,0,1))[keep],v[keep]
def feats(pf,pe,d,dp,dn,s,sp,sn,c,cp,cn,w,wn,style):
    pf=pf[:,None].astype(np.float32); pe=pe[:,None].astype(np.float32); z=lambda x:np.asarray(x,np.float32)[:,None]
    return np.concatenate([np.exp(-pf/TA),np.exp(-pe/TA),z((pf[:,0]+.5)/np.maximum(d,1)),z(np.log1p(d)/4),z(np.log1p(np.minimum(dp,60))/4),z(np.log1p(np.minimum(dn,60))/4),z(s==1),z(s==2),z(sp==1),z(sn==1),z(c),z(cp),z(cn),z(w),z(wn),z(style)],1).astype(np.float32)
idx=rng.permutation(len(D)); te=[D[i] for i in idx[:30]]; tr=[D[i] for i in idx[30:]]
def pack(S):
    R=[rows(r) for r in S]; return [np.concatenate([x[k] for x in R]) for k in range(5)]
I,F,E,Ap,V=pack(tr); It,Ft,Et,At,Vt=pack(te); print(I.shape,F.shape,len(LB),flush=True)
mu=E.mean(0); w=np.ones(44,np.float32); w[38:]=.6; U,s,Vh=np.linalg.svd(((E-mu)*w)[::9],full_matrices=False); C=24; base=(Vh[:C]/w).astype(np.float32); proj=(Vh[:C]*w).astype(np.float32); SC=1.6
def tgt(E,Ap,V): return np.concatenate([(E-mu)@proj.T/SC,Ap*1.5,V[:,None]*1.2],1).astype(np.float32)
Y=tgt(E,Ap,V); Yt=tgt(Et,At,Vt); EM=16; NI=5*EM+F.shape[1]; NO=Y.shape[1]
he=lambda a,b:(rng.standard_normal((a,b))*np.sqrt(2/a)).astype(np.float32)
P=dict(em=(rng.standard_normal((5,len(LB),EM))*.4).astype(np.float32),w1=he(NI,H1),b1=np.zeros(H1,np.float32),w2=he(H1,H2),b2=np.zeros(H2,np.float32),w3=he(H2,NO)*.3,b3=Y.mean(0))
M={k:np.zeros_like(v) for k,v in P.items()}; G2={k:np.zeros_like(v) for k,v in P.items()}
lk=lambda x:np.where(x>0,x,.1*x)
def fwd(I,F):
    z=np.concatenate([P['em'][k][I[:,k]] for k in range(5)]+[F],1); a1=z@P['w1']+P['b1']; a=lk(a1); b1=a@P['w2']+P['b2']; b=lk(b1); return z,a1,a,b1,b,b@P['w3']+P['b3']
def test():
    o=np.concatenate([fwd(It[i:i+4096],Ft[i:i+4096])[-1] for i in range(0,len(It),4096)]); e=((o[:,:C]*SC)@base+mu)-Et; act=Et[:,4:36].mean(1)>-9; return 8.686*np.sqrt((e[act][:,:40]**2).mean()),np.abs(o[:,C:C+5]/1.5-At)[act].mean(),((o[:,-1]/1.2>.5)==Vt).mean()
BS=1024; N=len(I); steps=EP*(N//BS); t=0; T0=time.time()
for ep in range(EP):
    pm=rng.permutation(N); tl=0
    for q in range(0,N-BS+1,BS):
        j=pm[q:q+BS]; Ij=I[j]; z,a1,a,b1,b,o=fwd(Ij,F[j]); r=o-Y[j]; d=np.clip(r,-.35,.35)/BS; tl+=np.abs(r[:,:C]).mean()
        g={'w3':b.T@d,'b3':d.sum(0)}; db=(d@P['w3'].T)*np.where(b1>0,1,.1); g['w2']=a.T@db; g['b2']=db.sum(0); da=(db@P['w2'].T)*np.where(a1>0,1,.1); g['w1']=z.T@da; g['b1']=da.sum(0); dz=da@P['w1'].T; ge=np.zeros_like(P['em'])
        for k in range(5):
            for e in range(EM): ge[k,:,e]=np.bincount(Ij[:,k],dz[:,k*EM+e],len(LB))
        g['em']=ge; t+=1; lr=2.2e-3*min(1,t/400)*(.5+.5*np.cos(np.pi*t/steps))+1e-5
        for k in P:
            M[k]+=.1*(g[k]-M[k]); G2[k]+=.001*(g[k]*g[k]-G2[k]); P[k]=(P[k]-np.float32(lr/(1-.9**t))*M[k]/(np.sqrt(G2[k]/(1-.999**t))+1e-8)).astype(np.float32)
    if ep%3==2 or ep==EP-1: print(ep,round(tl/(N//BS),4),'dB %.2f ap %.3f v %.4f'%test(),round(time.time()-T0),flush=True); pickle.dump(dict(P=P,LB=LB,mu=mu,base=base,SC=SC,C=C,EM=EM),open(out,'wb'))

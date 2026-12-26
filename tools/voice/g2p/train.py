import numpy as np,pickle,time,sys
rng=np.random.default_rng(1); A,labs=pickle.load(open('aligned.pkl','rb')); li={l:i for i,l in enumerate(labs)}; NL=len(labs)
idx=rng.permutation(len(A)); test=[A[i] for i in idx[:4000]]; train=[A[i] for i in idx[4000:]]
W=7; CH=27; H1,H2=480,224
prim=np.array([1 if '1' in l else 0 for l in labs]); vow=np.array([1 if any(c in l for c in '012') else 0 for l in labs])
def rows(S):
    X=[];Q=[];F=[];Y=[];WT=[]
    for w,p,g in S:
        L=[0]*W+[ord(c)-96 for c in w]+[0]*W; G=[NL]*4+[li[x] for x in g]; st=0; nv=0
        for i in range(len(w)):
            X.append(L[i:i+2*W+1]); Q.append(G[i:i+4]); F.append((st,min(nv,3),i==0)); y=G[i+4]; Y.append(y); st|=prim[y]; nv+=vow[y]
    return np.array(X,np.int16),np.array(Q,np.int16),np.array(F,np.int8),np.array(Y,np.int16)
X,Q,F,Y=rows(train); print(X.shape,NL,flush=True)
EC,EQ=20,16; NI=EC*(2*W+1)+EQ*4+1+4
def init(a,b): return (rng.standard_normal((a,b))*np.sqrt(2/a)).astype(np.float32)
P=dict(ec=(rng.standard_normal((CH,EC))*.5).astype(np.float32),eq=(rng.standard_normal((NL+1,EQ))*.5).astype(np.float32),w1=init(NI,H1),b1=np.zeros(H1,np.float32),w2=init(H1,H2),b2=np.zeros(H2,np.float32),w3=(init(H2,NL)*.3),b3=np.zeros(NL,np.float32))
M={k:np.zeros_like(v) for k,v in P.items()}; V={k:np.zeros_like(v) for k,v in P.items()}
def feats(P,x,q,f):
    n=len(x); h=np.zeros((n,5),np.float32); h[:,0]=f[:,0]; h[np.arange(n),1+f[:,1]]=1
    return np.concatenate([P['ec'][x].reshape(n,-1),P['eq'][q].reshape(n,-1),h],1)
def fwd(P,z,drop=0):
    a=z@P['w1']+P['b1']; a=np.maximum(a,0)
    m1=None
    if drop: m1=(rng.random(a.shape,dtype=np.float32)>drop)/np.float32(1-drop); a=a*m1
    b=np.maximum(a@P['w2']+P['b2'],0); o=b@P['w3']+P['b3']; return a,b,o,m1
def lsm(o): o=o-o.max(1,keepdims=True); return o-np.log(np.exp(o).sum(1,keepdims=True))
EP=int(sys.argv[1]) if len(sys.argv)>1 else 22; BS=512; N=len(X); t=0; T0=time.time(); steps=EP*(N//BS)
for ep in range(EP):
    pm=rng.permutation(N); tl=0
    for s in range(0,N-BS+1,BS):
        j=pm[s:s+BS]; x,q,f,y=X[j],Q[j].copy(),F[j],Y[j]
        nz=rng.random(q.shape)<.03; q[nz]=rng.integers(0,NL,nz.sum())     # be able to go on after a wrong guess
        z=feats(P,x,q,f); a,b,o,m1=fwd(P,z,.15); lp=lsm(o); pr=np.exp(lp); tl-=lp[np.arange(BS),y].mean()
        d=pr; d[np.arange(BS),y]-=.95; d-=.05/NL; d/=BS
        g={}; g['w3']=b.T@d; g['b3']=d.sum(0); db=(d@P['w3'].T)*(b>0); g['w2']=a.T@db; g['b2']=db.sum(0); da=(db@P['w2'].T)*m1*(a>0); g['w1']=z.T@da; g['b1']=da.sum(0); dz=da@P['w1'].T
        ge=np.zeros_like(P['ec']); np.add.at(ge,x.reshape(-1),dz[:,:EC*(2*W+1)].reshape(-1,EC)); g['ec']=ge
        gq=np.zeros_like(P['eq']); np.add.at(gq,q.reshape(-1),dz[:,EC*(2*W+1):EC*(2*W+1)+EQ*4].reshape(-1,EQ)); g['eq']=gq
        t+=1; lr=2e-3*min(1,t/500)*(.5+.5*np.cos(np.pi*t/steps))+1e-5
        for k in P:
            M[k]+=.1*(g[k]-M[k]); V[k]+=.001*(g[k]**2-V[k]); P[k]-=np.float32(lr/(1-.9**t))*M[k]/(np.sqrt(V[k]/(1-.999**t))+1e-8)
            if k[0]=='w': P[k]*=np.float32(1-lr*.01)
    print(ep,round(tl/(N//BS),4),round(time.time()-T0),flush=True)
    if ep%4==3 or ep==EP-1: pickle.dump((P,labs,test),open('model.pkl','wb'))

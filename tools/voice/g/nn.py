"""a small learning library: numpy arrays that remember where they came from. float32, matrix products do the work."""
import numpy as np, numba as nb, pickle
class T:
    __slots__=('d','g','p','b','n')
    def __init__(s,d,p=(),b=None,n=True): s.d=d if isinstance(d,np.ndarray) and d.dtype==np.float32 else np.asarray(d,np.float32); s.g=None; s.p=p; s.b=b; s.n=n
    @property
    def shape(s): return s.d.shape
    def add(s,g):
        if not s.n: return
        if g.shape!=s.d.shape:
            while g.ndim>s.d.ndim: g=g.sum(0)
            for i,k in enumerate(s.d.shape):
                if k==1 and g.shape[i]!=1: g=g.sum(i,keepdims=True)
        if s.g is None: s.g=g.astype(np.float32,copy=True)
        else: s.g+=g
    def backward(s,g=None):
        o=[]; seen=set(); st=[(s,0)]
        while st:
            v,i=st.pop()
            if i==0:
                if id(v) in seen: continue
                seen.add(id(v))
            if i<len(v.p): st.append((v,i+1)); (id(v.p[i]) not in seen) and v.p[i].n and st.append((v.p[i],0))
            else: o.append(v)
        s.g=np.ones_like(s.d) if g is None else g
        for v in reversed(o):
            if v.b is not None and v.g is not None: v.b(v.g); v.g=None if v.p else v.g
    def __add__(a,b): b=b if isinstance(b,T) else T(b,n=False); return T(a.d+b.d,(a,b),lambda g:(a.add(g),b.add(g)))
    __radd__=__add__
    def __sub__(a,b): return a+(-1.*b if isinstance(b,T) else T(-np.asarray(b,np.float32),n=False))
    def __rmul__(a,k): return a*k
    def __mul__(a,b):
        b=b if isinstance(b,T) else T(b,n=False)
        def f(g): a.n and a.add(g*b.d); b.n and b.add(g*a.d)
        return T(a.d*b.d,(a,b),f)
    def __getitem__(a,k):
        def f(g): z=np.zeros_like(a.d); z[k]=g; a.add(z)
        return T(a.d[k],(a,),f)
    def reshape(a,*s): return T(a.d.reshape(*s),(a,),lambda g:a.add(g.reshape(a.d.shape)))
    def transpose(a,*s): i=np.argsort(s); return T(a.d.transpose(*s),(a,),lambda g:a.add(g.transpose(*i)))
    def sum(a,ax=None): return T(np.asarray(a.d.sum(ax)),(a,),lambda g:a.add(np.broadcast_to(g if ax is None else np.expand_dims(g,ax),a.d.shape)))
    def mean(a): n=a.d.size; return T(np.asarray(a.d.mean()),(a,),lambda g:a.add(np.full(a.d.shape,g/n,np.float32)))
def P(d): return T(np.asarray(d,np.float32))
def C(d): return T(d,n=False)
def lin(x,W,b=None):
    s=x.d.shape; X=x.d.reshape(-1,s[-1]); y=X@W.d; y=y+b.d if b is not None else y
    def f(g): G=g.reshape(-1,g.shape[-1]); W.add(X.T@G); b is not None and b.add(G.sum(0)); x.n and x.add((G@W.d.T).reshape(s))
    return T(y.reshape(*s[:-1],-1),(x,W)+((b,) if b is not None else ()),f)
def conv(x,W,b,dil=1,causal=False): # x [B,T,C], W [k,C,D]
    B,L,Cn=x.d.shape; k,_,D=W.d.shape; c=(k-1 if causal else k//2)*dil; Z=np.zeros((B,L,k,Cn),np.float32)
    for i in range(k):
        o=i*dil-c; a,e=max(0,-o),min(L,L-o)
        if e>a: Z[:,a:e,i]=x.d[:,a+o:e+o]
    Z=Z.reshape(B*L,k*Cn); y=(Z@W.d.reshape(k*Cn,D)+b.d).reshape(B,L,D)
    def f(g):
        G=g.reshape(-1,D); W.add((Z.T@G).reshape(W.d.shape)); b.add(G.sum(0))
        if x.n:
            Q=(G@W.d.reshape(k*Cn,D).T).reshape(B,L,k,Cn); r=np.zeros_like(x.d)
            for i in range(k):
                o=i*dil-c; a,e=max(0,-o),min(L,L-o)
                if e>a: r[:,a+o:e+o]+=Q[:,a:e,i]
            x.add(r)
    return T(y,(x,W,b),f)
@nb.njit(parallel=True,fastmath=True,cache=True)
def _dw(x,w,dil,c,y):
    B,L,Cn=x.shape; k=w.shape[0]
    for q in nb.prange(B):
        for i in range(k):
            o=i*dil-c
            for t in range(max(0,-o),min(L,L-o)):
                for j in range(Cn): y[q,t,j]+=x[q,t+o,j]*w[i,j]
@nb.njit(parallel=True,fastmath=True,cache=True)
def _dwb(x,w,dil,c,g,gx,gwb):
    B,L,Cn=x.shape; k=w.shape[0]
    for q in nb.prange(B):
        for i in range(k):
            o=i*dil-c
            for t in range(max(0,-o),min(L,L-o)):
                for j in range(Cn): gx[q,t+o,j]+=g[q,t,j]*w[i,j]; gwb[q,i,j]+=g[q,t,j]*x[q,t+o,j]
def dw(x,W,dil=1,look=None): # depthwise, W [k,C]; look: frames it may see ahead (None: as many as back)
    k=W.d.shape[0]; c=k//2*dil if look is None else (k-1)*dil-look; y=np.zeros_like(x.d); _dw(x.d,W.d,dil,c,y)
    def f(g): gx=np.zeros_like(x.d); gw=np.zeros((x.d.shape[0],)+W.d.shape,np.float32); _dwb(x.d,W.d,dil,c,g,gx,gw); x.add(gx); W.add(gw.sum(0))
    return T(y,(x,W),f)
def leaky(x,a=.1): m=np.where(x.d>0,np.float32(1),np.float32(a)); return T(x.d*m,(x,),lambda g:x.add(g*m))
def tanh(x): y=np.tanh(x.d); return T(y,(x,),lambda g:x.add(g*(1-y*y)))
def sig(x): y=1/(1+np.exp(-np.clip(x.d,-30,30))); return T(y,(x,),lambda g:x.add(g*y*(1-y)))
def exp(x): y=np.exp(np.clip(x.d,-30,12)); return T(y,(x,),lambda g:x.add(g*y))
def log(x,e=1e-5): return T(np.log(x.d+e),(x,),lambda g:x.add(g/(x.d+e)))
def absT(x): return T(np.abs(x.d),(x,),lambda g:x.add(g*np.sign(x.d)))
def norm(x,g_,b_): # over the channels
    m=x.d.mean(-1,keepdims=True); v=x.d-m; s=np.sqrt((v*v).mean(-1,keepdims=True)+1e-5); y=v/s
    def f(g): G=g*g_.d; g_.add((g*y).reshape(-1,y.shape[-1]).sum(0)); b_.add(g.reshape(-1,y.shape[-1]).sum(0)); G=G/s; G=G-G.mean(-1,keepdims=True)-y*(G*y).mean(-1,keepdims=True); x.add(G)
    return T(y*g_.d+b_.d,(x,g_,b_),f)
def emb(E,i):
    def f(g): z=np.zeros_like(E.d); np.add.at(z,i.ravel(),g.reshape(-1,E.d.shape[1])); E.add(z)
    return T(E.d[i],(E,),f)
def cat(xs,ax=-1):
    n=np.cumsum([0]+[x.d.shape[ax] for x in xs])
    def f(g):
        for x,a,b in zip(xs,n[:-1],n[1:]):
            if x.n: x.add(np.take(g,np.arange(a,b),ax) if ax not in(-1,g.ndim-1) else g[...,a:b])
    return T(np.concatenate([x.d for x in xs],ax),tuple(xs),f)
def huber(x,d=.3): a=np.abs(x.d); y=np.where(a<d,a*a/(2*d),a-d/2); return T(y,(x,),lambda g:x.add(g*np.clip(x.d/d,-1,1)))
import ctypes,os
_so=os.path.join(os.path.dirname(os.path.abspath(__file__)),'cv.so')
if not os.path.exists(_so): import subprocess; subprocess.run(['clang','-O3','-march=native','-ffast-math','-shared','-fPIC',_so[:-2]+'c','-o',_so],check=True)
_cv=ctypes.CDLL(_so); _fp=np.ctypeslib.ndpointer(np.float32,flags='C')
for _n,_k in (('fwd',4),('gw',3),('gx',3)): getattr(_cv,_n).argtypes=[_fp]*_k+[ctypes.c_int]*11; getattr(_cv,_n).restype=None
def conv2(x,W,b,st=(1,1)): # x [B,H,W,C], W [kh,kw,C,D], same padding; the work is in cv.c when D is 16, 32, 48 or 64
    if W.d.shape[3] not in(16,32,48,64): return conv2_(x,W,b,st)
    B,H,Wd,Cn=x.d.shape; kh,kw,_,D=W.d.shape; ph,pw=kh//2,kw//2; X=np.pad(x.d,((0,0),(ph,ph),(pw,pw),(0,0))); h=(H-1+2*ph-kh+1)//st[0]+1; w=(Wd-1+2*pw-kw+1)//st[1]+1; k=(B,H+2*ph,Wd+2*pw,Cn,kh,kw,*st,h,w,D); y=np.empty((B,h,w,D),np.float32); _cv.fwd(X,np.ascontiguousarray(W.d),b.d,y,*k)
    def f(g):
        g=np.ascontiguousarray(g,np.float32)
        if W.n: G=np.zeros_like(W.d); _cv.gw(X,g,G,*k); W.add(G); b.add(g.reshape(-1,D).sum(0))
        if x.n: r=np.zeros_like(X); _cv.gx(r,g,np.ascontiguousarray(W.d),*k); x.add(r[:,ph:ph+H,pw:pw+Wd])
    return T(y,(x,W,b),f)
def conv2_(x,W,b,st=(1,1)):
    B,H,Wd,Cn=x.d.shape; kh,kw,_,D=W.d.shape; ph,pw=kh//2,kw//2; X=np.pad(x.d,((0,0),(ph,ph),(pw,pw),(0,0))); v=np.lib.stride_tricks.sliding_window_view(X,(kh,kw),(1,2))[:,::st[0],::st[1]]; h,w=v.shape[1:3]; Z=np.ascontiguousarray(v.transpose(0,1,2,4,5,3)).reshape(B*h*w,kh*kw*Cn); y=(Z@W.d.reshape(-1,D)+b.d).reshape(B,h,w,D)
    def f(g):
        G=g.reshape(-1,D); W.add((Z.T@G).reshape(W.d.shape)); b.add(G.sum(0))
        if x.n:
            Q=(G@W.d.reshape(-1,D).T).reshape(B,h,w,kh,kw,Cn); r=np.zeros_like(X); _fold(r,Q,st[0],st[1]); x.add(r[:,ph:ph+H,pw:pw+Wd])
    return T(y,(x,W,b),f)
@nb.njit(parallel=True,fastmath=True,cache=True)
def _fold(r,Q,sh,sw):
    B,h,w,kh,kw,Cn=Q.shape
    for q in nb.prange(B):
        for i in range(h):
            for j in range(w):
                for a in range(kh):
                    for b in range(kw):
                        for c in range(Cn): r[q,i*sh+a,j*sw+b,c]+=Q[q,i,j,a,b,c]
class Adam:
    def __init__(s,p,lr=1e-3,b1=.9,b2=.999,wd=0.,clip=1.): s.p=p; s.lr=lr; s.b=(b1,b2); s.wd=wd; s.clip=clip; s.m={k:np.zeros_like(v.d) for k,v in p.items()}; s.v={k:np.zeros_like(v.d) for k,v in p.items()}; s.t=0
    def zero(s):
        for v in s.p.values(): v.g=None
    def step(s):
        s.t+=1; b1,b2=s.b; g2=np.sqrt(sum(float((v.g*v.g).sum()) for v in s.p.values() if v.g is not None)); k=min(1.,s.clip/(g2+1e-9)) if s.clip else 1.
        c=s.lr*np.sqrt(1-b2**s.t)/(1-b1**s.t)
        for n,v in s.p.items():
            if v.g is None: continue
            g=v.g*k; s.m[n]+=(1-b1)*(g-s.m[n]); s.v[n]+=(1-b2)*(g*g-s.v[n]); v.d-=c*s.m[n]/(np.sqrt(s.v[n])+1e-8)+(s.lr*s.wd*v.d if v.d.ndim>1 else 0); v.g=None
        return g2
def init(r,*s,k=1.): return P(r.standard_normal(s)*k/np.sqrt(np.prod(s[:-1])))
def save(f,p,**o): pickle.dump(({k:v.d for k,v in p.items()},o),open(f,'wb'))
def load(f): p,o=pickle.load(open(f,'rb')); return {k:P(v) for k,v in p.items()},o

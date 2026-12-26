"""the mouth, learned from people who sing: sounds, their times, pitch, effort, who → tone (80), hiss (80), voiced; every 5 ms"""
import sys,time,os
from nn import *; from nn import load as load_; from data import *
W,H,NB,EM,SE,NZ=160,320,5,20,12,8; DIL=[1,2,4,8,2]; NT=2*len(TAU)+6; NQ=4 # the trunk hears the times (NT numbers), not pitch and effort: those come in at the end as 1, pitch, pitch², effort
def make(r):
    p=dict(ph=init(r,len(TOK),EM,k=3.),sp=P(r.standard_normal((len(SPK),SE))*.3),i=init(r,EM*(2*CTX+1)+NT+SE+NZ,W),ib=P(np.zeros(W)))
    for k in range(NB): p[f'd{k}']=P(np.eye(7,dtype=np.float32)[3][:,None]*.5+r.standard_normal((7,W))*.08); p[f'g{k}']=P(np.ones(W)); p[f'c{k}']=P(np.zeros(W)); p[f'u{k}']=init(r,W+SE,H,k=1.3); p[f'ub{k}']=P(np.zeros(H)); p[f'v{k}']=init(r,H,W,k=.3); p[f'vb{k}']=P(np.zeros(W))
    p['og']=P(np.ones(W)); p['oc']=P(np.zeros(W)); p['o']=init(r,W,NQ*2*K+1,k=.3); p['ob']=P(np.zeros(NQ*2*K+1)); return p
def fwd(p,c,x,s,z,raw=False): # c [B,T,7], x [B,T,NX], s [B], z [B,T,NZ]
    B,L,_=c.shape; e=emb(p['ph'],c).reshape(B,L,-1); sp=emb(p['sp'],np.repeat(s[:,None],L,1)); h=lin(cat([e,C(x[...,:NT]),sp,C(z)]),p['i'],p['ib'])
    for k in range(NB): q=norm(dw(h,p[f'd{k}'],DIL[k]),p[f'g{k}'],p[f'c{k}']); h=h+lin(leaky(lin(cat([q,sp]),p[f'u{k}'],p[f'ub{k}'])),p[f'v{k}'],p[f'vb{k}'])
    o=lin(norm(h,p['og'],p['oc']),p['o'],p['ob']); return o if raw else mix(o,x)
def basis(x): lf=np.clip(x[...,NT],-1.6,2.); return np.stack([np.ones_like(lf),lf,lf*lf-.5,np.clip(x[...,-1],-2.5,1.2)],-1)
def mix(o,x):
    q=basis(x); a=o[...,:2*K]
    for i in range(1,NQ): a=a+o[...,i*2*K:(i+1)*2*K]*q[...,i:i+1]
    return cat([a,o[...,NQ*2*K:]])
def stats(D):
    Es=np.zeros(K); E2=np.zeros(K); w=0; Ns=np.zeros(K); N2=np.zeros(K); n=0
    for d in D: v=d['V'][:,None]; E=d['E'].astype(np.float64); N=d['N'].astype(np.float64); Es+=(E*v).sum(0); E2+=(E**2*v).sum(0); w+=v.sum(); Ns+=N.sum(0); N2+=(N**2).sum(0); n+=d['n']
    Es/=w; Ns/=n; return dict(em=Es.astype(np.float32),es=np.sqrt(E2/w-Es**2).astype(np.float32),nm=Ns.astype(np.float32),ns=np.sqrt(N2/n-Ns**2).astype(np.float32))
def znoise(r,B,L): 
    a=r.standard_normal((B,L,NZ//2)); b=r.standard_normal((B,L+24,NZ//2)); k=np.hanning(25); k/=np.sqrt((k*k).sum()); b=np.apply_along_axis(lambda q:np.convolve(q,k,'valid'),1,b); return np.concatenate([a,b],2).astype(np.float32)
class Batches:
    def __init__(s,D,r,B=16,L=384,mix=None): s.D=D; s.r=r; s.B=B; s.L=L; g={}; [g.setdefault('voc' if d['spk'][0] in 'fm' else d['spk'],[]).append(d) for d in D]; s.g=g; m=mix or {'acv':.4,'aid':.4,'voc':.2,'kat':.2,'v':.2}; s.k=[k for k in g if len(g[k])]; q=np.array([m.get(k,.2) for k in s.k]); s.q=q/q.sum()
    def next(s):
        c=[];x=[];sp=[];Y=[];w=[]
        while len(c)<s.B:
            G=s.g[s.k[s.r.choice(len(s.k),p=s.q)]]; n=np.array([d['n'] for d in G],float); d=G[s.r.choice(len(G),p=n/n.sum())]; 
            if d['n']<=s.L: continue
            a=int(s.r.integers(0,d['n']-s.L)); b=a+s.L; ph=d['ph'][a:b]
            if (ph==ID['_']).mean()>.6 or (ph==ID['XX']).mean()>.4: continue
            ci,xi=frames(d['tok'],d['g'],d['eff'],a,b); c.append(ci); x.append(xi); sp.append(SID[d['spk']]); Y.append((d['E'][a:b],d['N'][a:b],d['V'][a:b])); w.append(ph!=ID['XX'])
        return np.stack(c),np.stack(x),np.array(sp),[np.stack([y[i] for y in Y]) for i in range(3)],np.stack(w).astype(np.float32)
def loss(o,Y,w,S):
    E,N,V=Y; e=(E-S['em'])/S['es']; n=(N-S['nm'])/S['ns']; v=V[...,None]*w[...,None]; ww=w[...,None]
    a=(huber(o[...,:K]-e)*v).mean()*(1/max(.05,v.mean())); b=(huber(o[...,K:2*K]-n)*ww).mean(); q=o[...,2*K:]-V[...,None]*2+1.; c=(q*q*ww).mean()
    de=(huber((o[:,1:,:K]-o[:,:-1,:K])-(e[:,1:]-e[:,:-1]),.1)*(v[:,1:]*v[:,:-1])).mean(); return a+b*.7+c*.15+de*1.,(float(a.d),float(b.d),float(c.d))
if __name__=='__main__':
    name=sys.argv[1]; steps=int(sys.argv[2]); r=np.random.default_rng(1); A=everything(); D=[d for d in A if not istest(d,A)]; Te=[d for d in A if istest(d,A)]; S=stats(D); print(len(D),len(Te),sum(d['n'] for d in D)/12000,'min',flush=True)
    p=make(r); i0=0
    if len(sys.argv)>3: p,o_=load_(sys.argv[3]); print('norm',max(np.abs(S[k]-o_['S'][k]).max() for k in S)); S=o_['S']; i0=int(sys.argv[4]); r=np.random.default_rng(i0)
    del A; import gc; gc.collect(); print('params',sum(v.d.size for v in p.values())); o=Adam(p,2e-3,b2=.99,wd=.01); bt=Batches(D,r); vt=Batches(Te,np.random.default_rng(5),B=24); V=[vt.next() for _ in range(3)]; t=time.time(); m=np.zeros(3)
    for i in range(i0+1,steps+1):
        o.lr=2e-3*min(1,(i-i0)/300)*(.5+.5*np.cos(np.pi*i/steps))+2e-5; c,x,s,Y,w=bt.next(); y=fwd(p,c,x,s,znoise(r,*c.shape[:2])); l,q=loss(y,Y,w,S); l.backward(); o.step(); m=.98*m+.02*np.array(q)
        if i%250==0 or i==steps:
            z=np.mean([loss(fwd(p,c,x,s,znoise(r,*c.shape[:2])),Y,w,S)[1] for c,x,s,Y,w in V],0); print(i,round(time.time()-t),'train',(m/(1-.98**(i-i0))).round(4),'held-out songs',z.round(4),flush=True); save(name,p,S=S)

"""frames → sound, with a network that says what the plain filter cannot: how the folds' pulse is spread in time, what moves, how the hiss sits in the period. Learned against recordings."""
from ac import *; from syn import FQ,SR,HOP,PER,phase; from evalac import mel_
from scipy import fft as sf
LT=1024; NH=241 # table length of one period (a power of two), harmonics kept
VW,VH,VB,VZ=128,256,4,4; VD=[1,2,4,1]; VL=[1,1,0,0]; NVX=2*K+1+4
def vmake(r):
    p=dict(i=init(r,NVX+VZ,VW),ib=P(np.zeros(VW)))
    for k in range(VB): p[f'd{k}']=P(np.eye(7,dtype=np.float32)[6][:,None]*.5+r.standard_normal((7,VW))*.08); p[f'g{k}']=P(np.ones(VW)); p[f'c{k}']=P(np.zeros(VW)); p[f'u{k}']=init(r,VW,VH,k=1.3); p[f'ub{k}']=P(np.zeros(VH)); p[f'v{k}']=init(r,VH,VW,k=.3); p[f'vb{k}']=P(np.zeros(VW))
    p['og']=P(np.ones(VW)); p['oc']=P(np.zeros(VW)); p['o']=init(r,VW,3*K+4,k=.02); p['ob']=P(np.zeros(3*K+4)); return p
def vin(E,N,V,g,S): lf=np.log2(g/220.)[...,None]; return np.concatenate([np.clip((E-S['em'])/S['es'],-5,5)*V[...,None],np.clip((N-S['nm'])/S['ns'],-5,5),V[...,None],lf,lf**2,np.sin(3*lf),np.cos(3*lf)],-1).astype(np.float32)
def vfwd(p,x,z):
    h=lin(C(np.concatenate([x,z],-1)),p['i'],p['ib'])
    for k in range(VB): h=h+lin(leaky(lin(norm(dw(h,p[f'd{k}'],VD[k],VL[k]),p[f'g{k}'],p[f'c{k}']),p[f'u{k}'],p[f'ub{k}'])),p[f'v{k}'],p[f'vb{k}'])
    return lin(norm(h,p['og'],p['oc']),p['o'],p['ob'])
# --- the differentiable part: 80 points → harmonics → one period as a table → sound
MGR=mel_(GR).astype(np.float32); DM=MGR[1]-MGR[0]
def at_harm(M,g): # values at the harmonics: M [B,T,K] → [B,T,NH]
    f=np.arange(NH)*g[...,None]; x=np.minimum(mel_(np.minimum(f,18000))/DM,K-1.001); i=x.astype(np.int32); u=(x-i).astype(np.float32); B,L=g.shape; b=np.arange(B)[:,None,None]; t=np.arange(L)[None,:,None]
    y=M.d[b,t,i]*(1-u)+M.d[b,t,i+1]*u
    def f_(G): r=np.zeros_like(M.d); _sc(r,i,u,G.astype(np.float32)); M.add(r)
    return T(y,(M,),f_)
@nb.njit(parallel=True,cache=True)
def _sc(r,i,u,G):
    for b in nb.prange(i.shape[0]):
        for t in range(i.shape[1]):
            for h in range(i.shape[2]): k=i[b,t,h]; r[b,t,k]+=G[b,t,h]*(1-u[b,t,h]); r[b,t,k+1]+=G[b,t,h]*u[b,t,h]
def tables(la,th,g): # log amplitude, phase at harmonics → one period [B,T,LT]
    h=np.arange(NH); m=((h>0)&(h*g[...,None]<SR/2*.96)).astype(np.float32); A=np.exp(np.minimum(la.d,4))*m; X=np.zeros(g.shape+(LT//2+1,),np.complex64); X[...,:NH]=A*np.exp(1j*th.d); y=sf.irfft(X,LT,axis=-1,workers=2)*(LT/2)
    def f(G): Z=sf.rfft(G,axis=-1,workers=2)[...,:NH]; R=Z*np.conj(X[...,:NH]); la.add(R.real.astype(np.float32)); th.add(-(-R.imag).astype(np.float32)*1.)
    return T(y.astype(np.float32),(la,th),f)
@nb.njit(parallel=True,fastmath=True,cache=True)
def _pl(tab,ph,hop,out):
    B,n,L=tab.shape
    for q in nb.prange(B):
        for i in range(out.shape[1]):
            t=i/hop; k=min(n-2,int(t)); u=t-k; p=(ph[q,i]%1.)*L; a=int(p); d=p-a; a%=L; b=(a+1)%L; out[q,i]=(tab[q,k,a]*(1-d)+tab[q,k,b]*d)*(1-u)+(tab[q,k+1,a]*(1-d)+tab[q,k+1,b]*d)*u
@nb.njit(parallel=True,fastmath=True,cache=True)
def _plb(G,ph,hop,r):
    B,n,L=r.shape
    for q in nb.prange(B):
        for i in range(G.shape[1]):
            t=i/hop; k=min(n-2,int(t)); u=t-k; p=(ph[q,i]%1.)*L; a=int(p); d=p-a; a%=L; b=(a+1)%L; g=G[q,i]; r[q,k,a]+=g*(1-d)*(1-u); r[q,k,b]+=g*d*(1-u); r[q,k+1,a]+=g*(1-d)*u; r[q,k+1,b]+=g*d*u
def play_(tab,ph,n):
    y=np.zeros((tab.d.shape[0],n),np.float32); _pl(tab.d,ph,HOP,y)
    def f(G): r=np.zeros_like(tab.d); _plb(G,ph,HOP,r); tab.add(r)
    return T(y,(tab,),f)
NF=1024; WN=np.sqrt(np.hanning(NF+1)[:-1]).astype(np.float32); KN=HOP/(WN*WN).sum()
XN=mel_(np.minimum(FQ,18000))/DM; IN=np.minimum(K-2,XN.astype(int)); UN=(XN-IN).astype(np.float32); MN=np.zeros((K,513),np.float32); MN[IN,np.arange(513)]=1-UN; MN[IN+1,np.arange(513)]+=UN
def hiss_(LN,n,r): # log amplitude [B,T,K] → coloured noise [B,n]
    B,L,_=LN.d.shape; e=r.standard_normal((B,n+2*NF)).astype(np.float32); F=np.lib.stride_tricks.sliding_window_view(e,NF,1)[:,::HOP][:,:L]; Q=sf.rfft(F*WN,axis=-1,workers=2); A=np.exp(np.minimum(LN.d@MN,4)); y=sf.irfft(Q*A,NF,axis=-1,workers=2)*WN*KN; o=np.zeros((B,n+2*NF),np.float32); _ola(o,y.astype(np.float32),HOP)
    def f(G):
        P_=np.pad(G,((0,0),(NF//2,2*NF-NF//2))); H=np.lib.stride_tricks.sliding_window_view(P_,NF,1)[:,::HOP][:,:L]*WN*KN; Z=sf.rfft(H,axis=-1,workers=2); R=(Z*np.conj(Q*A)).real/NF*2; R[...,0]/=2; R[...,-1]/=2; LN.add(R.astype(np.float32)@MN.T)
    return T(o[:,NF//2:NF//2+n],(LN,),f)
@nb.njit(parallel=True,cache=True)
def _ola(o,y,hop):
    for q in nb.prange(y.shape[0]):
        for t in range(y.shape[1]):
            for i in range(y.shape[2]): o[q,t*hop+i]+=y[q,t,i]
def _mp(): # log amplitude at 80 points → minimum phase at the same 80 points, a matrix
    L=MN; c=sf.irfft(L,1024,axis=-1); c[...,1:512]*=2; c[...,513:]=0; ph=np.imag(sf.rfft(c,axis=-1)); x=np.minimum(GR*1024/SR,511.); i=x.astype(int); u=x-i; return (ph[:,i]*(1-u)+ph[:,i+1]*u).astype(np.float32)
MPH=_mp()
def voice(p,E,N,V,g,pc,r,S,z=None,parts=False):
    B,L=g.shape; n=(L-1)*HOP; z=znoise(r,B,L)[...,:VZ] if z is None else z
    if p is None: o=C(np.zeros((B,L,3*K+4)))
    else: o=vfwd(p,vin(E,N,V,g,S),z)
    la=at_harm(C(E)+o[...,:K],g); th=at_harm(o[...,K:2*K]*2.+C(E@MPH),g); tab=tables(la,th,g); a=play_(tab*C(V[...,None]),pc,n); q=C(N)+o[...,2*K:3*K]; h=hiss_(q,n,r)
    # the hiss follows the folds: louder in one part of the period, as far as the voice sounds
    m=np.repeat(np.arange(L-1),HOP); u=np.tile(np.arange(HOP)/HOP,L-1).astype(np.float32); co=o[...,3*K:3*K+2]; cc=co[:,m]*(1-u[None,:,None])+co[:,m+1]*u[None,:,None]; vv=(V[:,m]*(1-u)+V[:,m+1]*u).astype(np.float32); w=2*np.pi*pc[:,:n]; h=h*exp((cc[...,0]*np.cos(w).astype(np.float32)+cc[...,1]*np.sin(w).astype(np.float32))*C(vv))
    return (a,h,o) if parts else a+h
if __name__=='__main__':
    r=np.random.default_rng(0); s=lambda *k:r.standard_normal(k).astype(np.float32)
    def chk(name,f,*xs):
        xs=[P(x) for x in xs]; y=f(*xs); w=s(*y.d.shape); (y*w).sum().backward()
        for x in xs:
            d=s(*x.d.shape); e=3e-3; k=x.d.copy(); x.d=k+e*d; a=float((f(*xs).d*w).astype(np.float64).sum()); x.d=k-e*d; b=float((f(*xs).d*w).astype(np.float64).sum()); x.d=k; n=(a-b)/(2*e); G=float((x.g.astype(np.float64)*d).sum()); print(name,round(n,3),round(G,3))
    g=np.full((2,6),180.); g[1]=300; pc=np.stack([phase(q,1200) for q in g])
    chk('harm',lambda M:at_harm(M,g),s(2,6,K)*.3); chk('tab',lambda a,b:tables(a,b,g),s(2,6,NH)*.3,s(2,6,NH)); chk('play',lambda t:play_(t,pc,1200),s(2,6,LT)); chk('hiss',lambda M:hiss_(M,1200,np.random.default_rng(3)),s(2,6,K)*.3)

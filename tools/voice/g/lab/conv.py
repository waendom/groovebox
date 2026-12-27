"""how each of the six singers differs from the two who sang the songs: a stretch of the resonances and a colour. With that the songs become songs in their voices, so that the model hears them say consonants too"""
import sys; from ac import *; import pickle
KG=np.arange(K,dtype=np.float32)
def warp(M,a): # resonances a times higher
    f=GR/a; x=1127*np.log(1+f/700)/(1127*np.log(1+18000/700)/(K-1)); x=np.minimum(x,K-1.001); i=x.astype(int); u=(x-i).astype(np.float32); return M[...,i]*(1-u)+M[...,i+1]*u
def vowels(p,S,spk,st):
    o=[]
    for v in ('AA','EH','IY','AO','UW'):
        n=240; tk=[('_',0,20),(v,20,220),('_',220,240)]; g=np.full(n,440*2**((st-69)/12),np.float32); c,x=frames(tk,g,np.zeros(n,np.float32),0,n); y=np.mean([fwd(p,c[None],x[None],np.array([SID[spk]]),znoise(np.random.default_rng(s),1,n)).d[0,80:180] for s in range(3)],(0,1)); o.append((y[:K]*S['es']+S['em'],y[K:2*K]*S['ns']+S['nm']))
    return np.array([a for a,_ in o]),np.array([b for _,b in o])
def fit(p,S):
    R={}; k=np.hanning(15)[1:-1]; k/=k.sum(); sm=lambda x:np.convolve(np.pad(x,6,mode='edge'),k,'valid'); w=(GR<9000).astype(float); w[:2]=0; w/=w.sum()
    for t in [f'f{i}' for i in range(1,10)]+[f'm{i}' for i in range(1,12)]:
        st=72 if t[0]=='f' else 60; Et,Nt=vowels(p,S,t,st)
        for s in ('acv','aid'):
            Es,Ns=vowels(p,S,s,st); best=None
            for a in np.arange(.8,1.36,.02):
                W_=warp(Es,a); d=Et-W_; q=sm(d.mean(0)); c=((d-q)**2@w).mean()+.15*((q-q@w)**2@w)+2.*np.log(a if t[0]!='m' or s!='aid' else a)**2*.3
                if best is None or c<best[0]: best=(c,a,q)
            c,a,q=best; n=sm((Nt-warp(Ns,a)).mean(0)); R[(s,t)]=(float(a),q.astype(np.float32),n.astype(np.float32),float(np.mean(q[(GR>200)&(GR<4000)]))); print(s,t,'stretch',round(a,2),'left',round(np.sqrt(c),2),'colour',(q[[5,15,25,35,45,55,65,75]]-q@w).round(2),'level',round(q@w,2))
    return R
def turned(E,N,V,r): a,q,n,l=r; v=V[...,None]; return warp(E,a)+q,warp(N,a)+v*np.clip(n,l-1.5,l+1.5)+(1-v)*(l+.6*np.clip(q-l,-1,1))
if __name__=='__main__': p,o=load_('ac2_3500.pkl'); pickle.dump(fit(p,o['S']),open('conv.pkl','wb'))
def speech(p,S,R): # the people who read, as the singers
    k=np.hanning(15)[1:-1]; k/=k.sum(); sm=lambda x:np.convolve(np.pad(x,6,mode='edge'),k,'valid'); w=(GR<9000).astype(float); w[:2]=0; w/=w.sum()
    for s,T_,st in (('kat',[f'f{i}' for i in range(1,10)],60),('v0',[f'm{i}' for i in range(1,12)],50),('v1',[f'm{i}' for i in range(1,12)],50)):
        Es,Ns=vowels(p,S,s,st)
        for t in T_:
            Et,Nt=vowels(p,S,t,st); best=None
            for a in np.arange(.8,1.3,.02):
                W_=warp(Es,a); d=Et-W_; q=sm(d.mean(0)); c=((d-q)**2@w).mean()+.15*((q-q@w)**2@w)+.6*np.log(a)**2
                if best is None or c<best[0]: best=(c,a,q)
            c,a,q=best; n=sm((Nt-warp(Ns,a)).mean(0)); R[(s,t)]=(float(a),q.astype(np.float32),n.astype(np.float32),float(np.mean(q[(GR>200)&(GR<4000)])))
    return R

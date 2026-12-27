"""the pitch of a person singing a written note, 200 values a second, each drawn from what came before: learned from the songs"""
import sys,time
from nn import *; from nn import load as load_; from f0lib import *; from perf import fillst
CL={}; 
for i,g in enumerate(['_ AP EX XX Q','VF','P T K B D G CH JH','Pc Tc Kc CHc','Bc Dc Gc JHc','F TH S SH HH','V DH Z ZH','M N NG','L R W Y DX','IY IH UW UH','EH EY ER AX AH','AE AA AO AW AY OW OY']): CL.update({t:i for t in g.split()})
NC=12; PW,PE,PS=48,6,8; PD=[1,2,4,8,16,32]; NPX=2+2*PE+PS+11
def target(d): # the written note under every frame: it changes a little before the vowel, as the player sends it
    st,o=notes(d); n=d['n']; done=np.zeros(n,bool); 
    for a,b,_ in o: done[a:b]=1
    f=np.where(d['f']>0,69+12*np.log2(np.maximum(d['f'],1)/440),np.nan)
    for t,a,b in d['tok']:
        if t in VOW and not done[a:b].any():
            s=f[a:b]; s=s[~np.isnan(s)]
            if len(s)>=4: o.append((a,b,float(np.median(s))))
    if d['spk'] not in('acv','aid'):
        o=[(a,b,float(np.nanmedian(f[a+20:b-10]))) for t,a,b in d['tok'] if t in VOW and b-a>60]
    o.sort(); T_=np.full(n,np.nan); since=np.full(n,400.); step=np.zeros(n); pv=None; pe=-999
    for a,b,v in o:
        s=max(pe if a-pe<14 else a-7,a-7) if a>pe+1 else a; T_[s:]=v; since[s:]=np.arange(n-s); step[s:]=np.clip(v-pv,-12,12) if pv is not None and a-pe<70 else 0; pv=v; pe=b
    q=np.flatnonzero(~np.isnan(T_)); 
    if not len(q): return None
    T_[:q[0]]=T_[q[0]]; return T_,since,step
def prep(d):
    r=target(d); 
    if r is None: return None
    T_,since,step=r; f=d['f']; st=fillst(np.where(f>0,69+12*np.log2(np.maximum(f,1)/440),np.nan)); x=np.clip(st-T_,-7,7); xp=np.clip(np.r_[st[0]-T_[0],st[:-1]-T_[1:]],-7,7); c=np.array([CL.get(t,0) for t in TOK])[d['ph']]; nxt=np.zeros(d['n'],int); tk=d['tok']
    for i,(t,a,b) in enumerate(tk): nxt[a:b]=CL.get(tk[i+1][0],0) if i+1<len(tk) else 0
    ps=np.concatenate([np.arange(b-a) for t,a,b in tk]) if sum(b-a for _,a,b in tk)==d['n'] else np.zeros(d['n'])
    k=since/200; X=np.column_stack([step/6*np.exp(-k/.12),np.exp(-k/.03),np.exp(-k/.1),np.exp(-k/.4),np.minimum(k,3)/3,(T_-60)/12,d['V'],np.exp(-ps/6),np.abs(step)/6*np.exp(-k/.2)]).astype(np.float32); leap=np.abs(np.r_[0,np.diff(st)]); w=(f>0)&(np.abs(st-T_)<np.where(k<.25,7.,4.5))&(leap<1.); rs=st-T_; k_=since/200; bad=np.zeros(d['n'],bool); cut_=np.flatnonzero(np.diff(since)<0)+1; ed=[0,*cut_,d['n']]
    for a,b in zip(ed[:-1],ed[1:]): # a note that is sung elsewhere than written (a run, a wrong mark) teaches nothing
        if b-a>=34 and abs(np.median(rs[a+30:min(b,a+90)]))>.55: bad[a:b]=1
        elif b-a<34 and abs(rs[b-1])>1.2: bad[a:b]=1
    w=w&~bad&((k_<.25)|(np.abs(rs)<1.3)); sil=np.isin(d['ph'],[ID['_'],ID['AP'],ID['XX']]); la=np.maximum.accumulate(np.where(sil,np.arange(d['n']),-999)); u=np.minimum(np.arange(d['n'])-la,2000)/200; X=np.column_stack([X,np.exp(-u/.5),np.exp(-u/2.5)]).astype(np.float32); ef=np.clip(d['eff'],-3,3); we=(~sil)|(np.abs(np.gradient(ef))<.05); return dict(T=T_.astype(np.float32),y=ef.astype(np.float32),we=we.astype(np.float32),x=x.astype(np.float32),xp=xp.astype(np.float32),c=c,nx=nxt,X=X,w=w.astype(np.float32),s=SID[d['spk']],n=d['n'],spk=d['spk'])
def pmake(r):
    p=dict(e=init(r,NC,PE,k=2.),e2=init(r,NC,PE,k=2.),sp=P(r.standard_normal((len(SPK),PS))*.2),i=init(r,NPX,PW),ib=P(np.zeros(PW)),o=init(r,PW,4,k=.1),ob=P(np.array([0.,-3.,0.,-5.])))
    for k in range(len(PD)): p[f'a{k}']=init(r,3,PW,PW,k=1.); p[f'b{k}']=P(np.zeros(PW)); p[f'v{k}']=init(r,PW,PW,k=.3); p[f'z{k}']=P(np.zeros(PW))
    return p
def pfwd(p,x,y,c,nx,s,X): # x, y: pitch residual and effort one step back
    B,L=x.shape; h=lin(cat([C(x[...,None]),C(y[...,None]),emb(p['e'],c),emb(p['e2'],nx),emb(p['sp'],np.repeat(s[:,None],L,1)),C(X)]),p['i'],p['ib'])
    for k,d in enumerate(PD): h=h+lin(tanh(conv(h,p[f'a{k}'],p[f'b{k}'],d,causal=True)),p[f'v{k}'],p[f'z{k}'])
    return lin(tanh(h),p['o'],p['ob'])
def nll(o,x1,x,w,nu=4.,k=0): # the step from the last value; Student t: mostly small, sometimes a jump
    mu=o[...,k]; ls=o[...,k+1]; e=(C(x-x1)-mu)*exp(ls*-1.); l=ls+log(e*e*(1/nu)+1.,0.)*((nu+1)/2); return (l*w).mean()*(1/max(w.mean(),.01))
def draw(p,q,r,temp=1.,x0=0.,y0=-.5): # one by one
    n=q['n']; x=np.zeros(n); yy=np.zeros(n); py=y0; W={k:v.d for k,v in p.items()}; E=np.concatenate([W['e'][q['c']],W['e2'][q['nx']],np.repeat(W['sp'][q['s']][None],n,0),q['X']],1); H=[np.zeros((n+2*d,PW),np.float32) for d in PD]; pv=x0
    base=E@W['i'][2:]+W['ib']; 
    for t in range(n):
        if t: pv=np.clip(pv-(q['T'][t]-q['T'][t-1]),-7,7) # a new note
        h=base[t]+pv*W['i'][0]+py*W['i'][1]
        for k,d in enumerate(PD): b=H[k]; b[t+2*d]=h; y=np.tanh(b[t]@W[f'a{k}'][0]+b[t+d]@W[f'a{k}'][1]+h@W[f'a{k}'][2]+W[f'b{k}']); h=h+y@W[f'v{k}']+W[f'z{k}']
        o=np.tanh(h)@W['o']+W['ob']; z=np.clip(r.standard_t(4),-4,4); pv=np.clip(pv+o[0]+np.exp(o[1])*z*temp,-7,7); x[t]=pv; z=np.clip(r.standard_t(4),-4,4); py=np.clip(py+o[2]+np.exp(o[3])*z*temp,-3,2); yy[t]=py
    return x,yy
if __name__=='__main__':
    name=sys.argv[1]; steps=int(sys.argv[2]); r=np.random.default_rng(2); A=everything(); D=[q for q in (prep(d) for d in A if not istest(d,A)) if q]; Te=[q for q in (prep(d) for d in A if istest(d,A)) if q]; print(len(D),len(Te)); del A; import gc; gc.collect(); p=pmake(r); print('params',sum(v.d.size for v in p.values())); o=Adam(p,3e-3,b2=.99); B,L=24,400; t=time.time()
    def nudged(x,x1,w,r,tau=(12,26),far=(.5,2.5)): # thrown off by up to two and a half semitones now and then: it has to find back
        x,x1,w=x.copy(),x1.copy(),w.copy(); L_=x.shape[1]
        for b in range(len(x)):
            if r.random()<.6:
                for _ in range(2): t=int(r.integers(5,L_-60)); A=r.uniform(*far)*r.choice([-1,1]); o_=A*np.exp(-np.arange(L_-t)/r.uniform(*tau)); x[b,t:]+=o_; x1[b,t+1:]+=o_[:-1]; w[b,t]=0
        return x,x1,w
    def batch(D,r):
        G=[[q for q in D if q['spk']==s] for s in('acv','aid')]+[[q for q in D if q['spk'][0] in 'fm']]; o=[]
        while len(o)<B:
            g=G[r.choice(3,p=[.4,.35,.25])]; g=g or D; w=np.array([q['n'] for q in g],float); q=g[r.choice(len(g),p=w/w.sum())]; 
            if q['n']<=L+1: continue
            a=int(r.integers(1,q['n']-L)); 
            if q['w'][a:a+L].mean()<.3: continue
            o.append((q['x'][a:a+L],q['xp'][a:a+L],q['c'][a:a+L],q['nx'][a:a+L],q['s'],q['X'][a:a+L],q['w'][a:a+L],q['y'][a:a+L],q['y'][a-1:a+L-1],q['we'][a:a+L]))
        return [np.array([z[i] for z in o]) for i in range(10)]
    V=[batch(Te,np.random.default_rng(4)) for _ in range(3)]; m=me=0
    for i in range(1,steps+1):
        o.lr=3e-3*min(1,i/200)*(.5+.5*np.cos(np.pi*i/steps))+2e-5; x,x1,c,nx,s,X,w,y,y1,we=batch(D,r); x,x1,w=nudged(x,x1,w,r); y,y1,we=nudged(y,y1,we,r,(40,110),(.4,2.)); xn=x1+r.standard_normal(x1.shape).astype(np.float32)*.01; yn=y1+r.standard_normal(y1.shape).astype(np.float32)*.004; ou=pfwd(p,xn,yn,c,nx,s,X); l=nll(ou,x1,x,w); l2=nll(ou,y1,y,we,k=2); me=.98*me+.02*float(l2.d); (l+l2*.5).backward(); o.step(); m=.98*m+.02*float(l.d)
        if i%500==0 or i==steps: print(i,round(time.time()-t),round(m/(1-.98**i),4),'held-out',[round(float(np.mean([nll(pfwd(p,x1,y1,c,nx,s,X),a1,a,q,k=k).d for x,x1,c,nx,s,X,w,y,y1,we in V for a1,a,q in [((x1,x,w),(y1,y,we))[k//2]]])),4) for k in (0,2)],round(me/(1-.98**i),3),flush=True); save(name,p)

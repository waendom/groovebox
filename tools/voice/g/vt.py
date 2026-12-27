"""teach voc.py: spectra at several scales, then judges (small networks) that learn to tell its sound from recordings"""
import sys,time
from voc import *; from voc import _ola
def smag(x,n,hop):
    w=np.hanning(n+1)[:-1].astype(np.float32); X=np.pad(x.d,((0,0),(n//2,n//2)),mode='constant'); F=np.lib.stride_tricks.sliding_window_view(X,n,1)[:,::hop]; Z=sf.rfft(F*w,axis=-1,workers=2); m=np.abs(Z)+1e-7
    def f(G):
        Q=G*Z/m*(n/2); Q[...,0]*=2; Q[...,-1]*=2; y=(sf.irfft(Q,n,axis=-1,workers=2)*w).astype(np.float32); r=np.zeros_like(X); _ola(r,y,hop); x.add(r[:,n//2:n//2+x.d.shape[1]])
    return T(m.astype(np.float32),(x,),f)
RES=[(512,128),(1024,256),(2048,512),(4096,1024)]; TOPB={n:int(18500/48000*n) for n,_ in RES}
def spec_loss(y,t):
    tot=None; q=0
    for n,h in RES:
        a=smag(y,n,h)[...,1:TOPB[n]]; b=smag(C(t),n,h).d[...,1:TOPB[n]]; k=1./np.sqrt((np.hanning(n)**2).sum()); w=1/np.sqrt(1+np.arange(1,TOPB[n])*48000/n/800.).astype(np.float32); w=w/w.mean()
        l=(absT(log(a*k,2e-5)-np.log(b*k+2e-5))*w).mean(); e=a-b; s=(e*e).sum()*(1/((b*b).sum()+1e-6)); l=l+s*.5; q+=float(l.d)/len(RES); tot=l if tot is None else tot+l
    return tot*(1/len(RES)),q
CH=[2,16,16,32,48]
def dmake(r):
    p={}
    for i,_ in enumerate(DR):
        for k in range(4): p[f'{i}w{k}']=init(r,3,(9,9,9,5)[k],CH[k],CH[k+1],k=1.2); p[f'{i}b{k}']=P(np.zeros(CH[k+1]))
        p[f'{i}w4']=init(r,3,3,CH[4],1,k=1.); p[f'{i}b4']=P(np.zeros(1))
    return p
DR=[(512,160),(1024,240),(2048,480)]
def dfwd(p,x,only=None):
    out=[];ft=[]
    for i,(n,h) in enumerate(DR):
        if only is not None and i!=only: continue
        top=int(16000/48000*n); m=log(smag(x,n,h)[...,1:top+1]*(1./np.sqrt(n)),1e-4)*.25+.8; B,L,F=m.d.shape; pos=C(np.broadcast_to(np.linspace(-1,1,F,dtype=np.float32),(B,L,F))[...,None]); q=cat([m.reshape(B,L,F,1),pos])
        for k in range(4): q=leaky(conv2(q,p[f'{i}w{k}'],p[f'{i}b{k}'],((1,2) if k<3 else (2,2))),.2); ft.append(q)
        out.append(conv2(q,p[f'{i}w4'],p[f'{i}b4']))
    return out,ft
class Waves:
    def __init__(s,D,r,B=8,L=65,mix=None): s.B=B; s.L=L; s.r=r; s.D=[d for d in D if d['n']>L+20]; s.w={d['name']:np.load(f"wv/{d['name']}.npy",mmap_mode='r') for d in s.D}; g={}; [g.setdefault('voc' if d['spk'][0] in 'fm' else 'v' if d['spk'][0]=='v' else d['spk'],[]).append(d) for d in s.D]; s.g=g; m=mix or {'acv':.35,'aid':.3,'voc':.35,'kat':.15,'v':.15}; s.k=list(g); q=np.array([m.get(k,.2) for k in s.k]); s.q=q/q.sum()
    def next(s):
        o=[]
        while len(o)<s.B:
            G=s.g[s.k[s.r.choice(len(s.k),p=s.q)]]; n=np.array([d['n'] for d in G],float); d=G[s.r.choice(len(G),p=n/n.sum())]; a=int(s.r.integers(2,d['n']-s.L-4)); b=a+s.L; w=s.w[d['name']][a*HOP:a*HOP+(s.L-1)*HOP]
            if len(w)<(s.L-1)*HOP: continue
            w=w.astype(np.float32)/32768; e=float(np.sqrt((w**2).mean()))
            if e<.004: continue
            k=.06/max(e,.01)*np.exp(s.r.normal()*.4); lk=np.log(k); pc=phase(d['g'][a:b],(s.L-1)*HOP)+s.r.random(); o.append((d['E'][a:b]+lk,d['N'][a:b]+lk,d['V'][a:b],d['g'][a:b].astype(np.float64),pc,w*k,d['name'],a))
        return [np.stack([x[i] for x in o]) for i in range(6)]+[[x[6:] for x in o]]
if __name__=='__main__':
    name=sys.argv[1]; steps=int(sys.argv[2]); gan=float(sys.argv[3]); start=sys.argv[4] if len(sys.argv)>4 else None; r=np.random.default_rng(3); A=everything(); D=[d for d in A if not istest(d,A) and d['spk'] not in('f1','f8','m1','m5','m6','m11')]; Te=[d for d in A if istest(d,A)]; S=stats(D); print(len(D),flush=True)
    p=vmake(r); q=dmake(r); lr=8e-4
    if start: p,o_=load_(start); S=o_['S']; lr=3e-4; q=load_(start+'.d')[0] if os.path.exists(start+'.d') else q
    og=Adam(p,lr,b1=.8,b2=.99,clip=2.); od=Adam(q,3e-4,b1=.5,b2=.9,clip=5.); bt=Waves(D,r,B=6 if gan else 8,L=49 if gan else 65); vt=Waves(Te,np.random.default_rng(9),B=16); VX=[vt.next() for _ in range(2)]; print('params',sum(v.d.size for v in p.values()),sum(v.d.size for v in q.values())); 
    ev=lambda p_:np.mean([spec_loss(voice(p_,*b[:5],np.random.default_rng(1),S),b[5])[1] for b in VX]); print('plain filter',round(ev(None),4),flush=True); t=time.time(); m={}
    for i in range(1,steps+1):
        og.lr=lr*min(1,i/200)*(.5+.5*np.cos(np.pi*i/steps))+1e-5; b=bt.next(); y=voice(p,*b[:5],r,S); l,sl=spec_loss(y,b[5]); m['spec']=.98*m.get('spec',sl)+.02*sl
        if gan and i>(0 if start else 600):
            # one judge at a time, so that only one of their long memories exists
            fl=P(y.d); cq={k:C(v.d) for k,v in q.items()}; dl=gl=fmv=0.
            for j in range(len(DR)):
                of,_=dfwd(q,C(y.d),j); z=(of[0]*of[0]).mean(); z.backward(); dl+=float(z.d); del of; orl,_=dfwd(q,C(b[5]),j); z=((orl[0]-1.)*(orl[0]-1.)).mean(); z.backward(); dl+=float(z.d); del orl,z
            od.step()
            for j in range(len(DR)):
                fr=[k.d for k in dfwd(cq,C(b[5]),j)[1]]; of,ff=dfwd(cq,fl,j); lg=((of[0]-1.)*(of[0]-1.)).mean(); fm=None
                for a_,c in zip(ff,fr): z=absT(a_-c).mean()*(1/(np.abs(c).mean()+1e-5)); fm=z if fm is None else fm+z
                gl+=float(lg.d); fmv+=float(fm.d); ((lg+fm*.5)*gan).backward(); del fr,of,ff,lg,fm,z
            m['d']=.98*m.get('d',1.5)+.02*dl; m['g']=.98*m.get('g',1.)+.02*gl; m['fm']=.98*m.get('fm',1.)+.02*fmv; l=l*3.+(y*C(fl.g)).sum()
        l.backward(); og.step(); od.zero()
        if i%(100 if gan else 200)==0 or i==steps: print(i,round(time.time()-t),{k:round(v,3) for k,v in m.items()},'held-out',round(ev(p),4),flush=True); save(name,p,S=S); gan and save(name+'.d',q)

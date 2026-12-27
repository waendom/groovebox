"""second lesson for the mouth: judges that see pictures of tone and hiss (80 places × 5 ms, together with the sounds they belong to) learn to tell the model's from recorded ones; the model learns not to be told apart"""
import sys,time
from ac import *
CH=[4,16,32,48,64]; ST=[(1,2),(2,2),(2,2),(1,2)]; KS=[(5,5),(5,5),(3,5),(3,3)]
def dmake(r):
    p={}
    for i in range(2):
        p[f'{i}e']=init(r,len(TOK),16,k=2.); p[f'{i}c']=init(r,48,K,k=1.); p[f'{i}cb']=P(np.zeros(K))
        for k in range(4): p[f'{i}w{k}']=init(r,*KS[k],CH[k],CH[k+1],k=1.2); p[f'{i}b{k}']=P(np.zeros(CH[k+1]))
        p[f'{i}w4']=init(r,3,3,CH[4],1,k=1.); p[f'{i}b4']=P(np.zeros(1))
    return p
def dfwd(p,Y,c,only=None): # Y [B,L,161] (tone, hiss, sounding), c [B,L,7]
    out=[];ft=[]; B,L,_=Y.d.shape
    for i in range(2):
        if only is not None and i!=only: continue
        q=4 if i else 1; y=Y; cc=c
        if q>1: y=y.reshape(B,L//q,q,161).transpose(0,1,3,2).reshape(B*L//q*161,q); y=lin(y,C(np.full((q,1),1/q,np.float32))).reshape(B,L//q,161); cc=c[:,q//2::q]
        n=L//q; e=lin(emb(p[f'{i}e'],cc[...,2:5]).reshape(B,n,-1),p[f'{i}c'],p[f'{i}cb']); v=y[...,2*K:]*C(np.ones(K,np.float32)) # sounding, over all places
        x=cat([y[...,:K].reshape(B,n,K,1),y[...,K:2*K].reshape(B,n,K,1),v.reshape(B,n,K,1),(e*.5+C(np.linspace(-1,1,K,dtype=np.float32))).reshape(B,n,K,1)])
        for k in range(4): x=leaky(conv2(x,p[f'{i}w{k}'],p[f'{i}b{k}'],ST[k]),.2); ft.append(x)
        out.append(conv2(x,p[f'{i}w4'],p[f'{i}b4']))
    return out,ft
def pics(Y,S): # what is recorded, as the model says it
    E,N,V=Y; return np.concatenate([(E-S['em'])/S['es']*V[...,None],(N-S['nm'])/S['ns'],V[...,None]],-1).astype(np.float32)
def shown(o,V): v=C(V[...,None]); return cat([o[...,:K]*v,o[...,K:2*K],o[...,2*K:]*.5+.5])
if __name__=='__main__':
    start,name=sys.argv[1:3]; steps=int(sys.argv[3]); wg=float(sys.argv[4]); LR=float(sys.argv[5]) if len(sys.argv)>5 else 3e-4; r=np.random.default_rng(7); SONGS=os.environ.get('SONGS'); READ=os.environ.get('READ'); A=everything(speech=not SONGS); D=[d for d in A if not istest(d,A)]; Te=[d for d in A if istest(d,A)]; del A; p,o_=load_(start); S=o_['S']; q=load_(start+'.d')[0] if os.path.exists(start+'.d') else dmake(r); cold=not os.path.exists(start+'.d'); import pickle; TURN=pickle.load(open('conv.pkl','rb'))
    if start=='acg1.pkl':
        for n_,k_ in (('kat','aid'),('v0','acv'),('v1','acv')): p['sp'].d[SID[n_]]=p['sp'].d[SID[k_]]
    og=Adam(p,4e-4,b1=.8,b2=.99,wd=.002); od=Adam(q,4e-4,b1=.5,b2=.9,clip=5.); bt=Batches(D,r,B=12,L=128,mix={'acv':.42,'aid':.4,'voc':.18} if SONGS else {'acv':.07,'aid':.07,'voc':.03,'kat':.42,'v':.41} if READ else {'acv':.26,'aid':.24,'voc':.1,'kat':.2,'v':.2},turn=TURN,stretch=float(os.environ.get('STRETCH','0'))); vt=Batches(Te,np.random.default_rng(5),B=24,L=256); VX=[vt.next() for _ in range(3)]; print('judges',sum(v.d.size for v in q.values()),flush=True); t=time.time(); m={}
    def note(k,x): m[k]=.98*m.get(k,x)+.02*x
    def sharp(o,Y,S): # how lively: spread along time and along frequency against the recorded one
        a=o[...,:K]; b=(Y[0]-S['em'])/S['es']; v=(Y[2]>.8); d=lambda x:np.diff(x,axis=1)[v[:,1:]&v[:,:-1]].std(); f=lambda x:np.diff(x,2,axis=2)[v].std(); return d(a)/d(b),f(a)/f(b)
    for i in range(1,steps+1):
        og.lr=(LR if i>150 or not cold else 0.)*min(1,i/100)*(.04+.96*(.5+.5*np.cos(np.pi*i/steps))); c,x,s,Y,w=bt.next(); y=fwd(p,c,x,s,znoise(r,*c.shape[:2])); real=C(pics(Y,S)); fake=shown(y,Y[2])
        dl=0.
        for j in range(2):
            u=dfwd(q,C(fake.d),c,j)[0][0]; z=(u*u).mean(); z.backward(); dl+=float(z.d); u=dfwd(q,real,c,j)[0][0]; z=((u-1.)*(u-1.)).mean(); z.backward(); dl+=float(z.d); del u,z
        od.step(); note('d',dl)
        if i>150 or not cold:
            l,ql=loss(y,Y,w,S); note('rec',ql[0]); cq={k:C(v.d) for k,v in q.items()}; fl=P(fake.d); gl=fmv=0.
            for j in range(2):
                fr=[k.d for k in dfwd(cq,real,c,j)[1]]; a,fa=dfwd(cq,fl,c,j); g=((a[0]-1.)*(a[0]-1.)).mean(); fm=None
                for u,z in zip(fa,fr): k=absT(u-z).mean()*(1/(np.abs(z).mean()+1e-5)); fm=k if fm is None else fm+k
                gl+=float(g.d); fmv+=float(fm.d); (g*wg+fm*(.35*wg)).backward(); del fr,a,fa,g,fm,k
            note('g',gl); note('fm',fmv); (l+(fake*C(fl.g)).sum()).backward(); og.step(); od.zero()
        if i%150==0 or i==steps:
            z=[]; h=[]
            for c,x,s,Y,w in VX: y=fwd(p,c,x,s,znoise(r,*c.shape[:2])); z.append(loss(y,Y,w,S)[1]); h.append(sharp(y.d,Y,S))
            print(i,round(time.time()-t),{k:round(v,3) for k,v in m.items()},'held-out',np.mean(z,0).round(3),'movement and shape against recorded',np.mean(h,0).round(3),flush=True); save(name,p,S=S,lively=1.); save(name+'.d',q)

"""pairs of all takes -> js/vox/voice-<f|m>.js: 24 numbers a frame, frames only where the line bends"""
import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import sys,glob,pickle,base64,json,numpy as np
sid,out=sys.argv[1],sys.argv[2]; T=[pickle.load(open(f,'rb')) for f in sorted(glob.glob(f'dia/{sid}_[0-9].pkl'))]; names=sorted(glob.glob(f'dia/{sid}_[0-9].pkl')); print(len(T),'takes')
P='_ AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW AX B CH D DH F G HH JH K L M N NG P R S SH T TH V W Y Z ZH DX'.split(); P+=[p+'.' for p in P[17:-1] if p not in('HH','W','Y')]
VOW=set(P[1:17]); lvl=lambda s:s[:,2:34].mean(1) if s.ndim>1 else s[2:34].mean()
# how each sound looks at its cut, over all pairs
ends={p:[] for p in P}
for t in T:
    for (a,b),d in t.items(): ends[a].append(d['S'][0]); ends[b].append(d['S'][-1]); (ends[b[:-1]].append(d['S'][-1]) if b.endswith('.') else 0)
for p in P:
    if p.endswith('.'): ends[p]=ends[p]+ends[p[:-1]][:0]
mid={p:np.median(np.array(e),0) for p,e in ends.items() if e}
pickle.dump({p:m for p,m in mid.items() if p!='_' and not p.endswith('.')},open(f'dia/{sid}_mid.pkl','wb'))
def cost(k,d):
    a,b=k[0],k[1].rstrip('.'); S=d['S']; c=0
    for x,s in ((a,S[0]),(b,S[-1])):
        if x!='_': c+=np.sqrt(((s-mid[x])[:36]**2).mean())
    n=len(S); voiced=d['v']
    if len(S)<8 or d['m'] in(0,len(S)-1): c+=.6
    if a in VOW and b in VOW: c+=1.5*(1-voiced.mean())
    if b in VOW and d['on']>=0: c+=1.5*(1-voiced[d['on']:].mean())
    return c
TY=next((t for t,n in zip(T,names) if n.endswith('_9.pkl')),{}); T=[t for t,n in zip(T,names) if not n.endswith('_9.pkl')]; names=[n for n in names if not n.endswith('_9.pkl')]
def vec(d):
    S=np.maximum(d['S'],-9.5); n=len(S); m=min(max(d['m'],1),n-2) if n>2 else 1; g=lambda a,b,k:np.array([S[int(x)]+(S[min(n-1,int(x)+1)]-S[int(x)])*(x-int(x)) for x in np.linspace(a,b,k)]); v=np.concatenate([g(0,m,7),g(m,n-1,7)]); return v-v[:,4:30].mean()
import os
LAM=float(os.environ.get('LAM','1.2')); OUT=float(os.environ.get('OUT','1.45'))
db={}; swapped=0
for k in {k for t in T+[TY] for k in t}:
    c=[(cost(k,t[k])-(9 if '_' in k and names[i].endswith('_2.pkl') else 0)-(.8 if names[i].endswith('_3.pkl') else 0),i) for i,t in enumerate(T) if k in t]
    ty=TY.get(k); ok=ty is not None and ty['n']>=4 and ty['spread']<1.3
    if ok and '_' not in k:
        vt=vec(ty); dist={i:float(np.sqrt(((vec(T[i][k])-vt)[:,:38]**2).mean())) for _,i in c}; c=[(x+LAM*dist[i],i) for x,i in c]
        if not c or dist[min(c)[1]]>OUT: db[k]=ty; swapped+=1; continue
    db[k]=T[min(c)[1]][k] if c else ty
print('swapped for typical',swapped)
print(len(db),'pairs')
# even out the loudness at the cuts
for (a,b),d in db.items():
    S=d['S'].astype(float); q=[0 if x=='_' else np.clip(lvl(mid[x])-lvl(s),-.9,.9)*(1 if x in VOW else .6) for x,s in ((a,S[0]),(b,S[-1]))]
    if a=='_': q[0]=q[1]
    if b=='_': q[1]=q[0]
    X=S+np.linspace(q[0],q[1],len(S))[:,None]; n=len(X)
    if b=='_': m=min(5,n//2); X[n-m:]+=np.linspace(0,-7,m)[:,None]                     # the last bit fades to nothing
    if a=='_' and lvl(X[0])>-9: m=min(3,n//2); X[:m]+=np.linspace(-5,0,m)[:,None]
    d['X']=X
floor=np.log(3e-6)   # nothing below this is heard
A=np.concatenate([np.maximum(d['X'],floor) for d in db.values()]); mu=A.mean(0); w=np.ones(44); w[36:]=.6
U,s,Vt=np.linalg.svd(((A-mu)*w)[::3],full_matrices=False); C=22; base=(Vt[:C]/w); proj=Vt[:C]*w; print('PCA rest dB',8.7*np.sqrt((((A-mu)-((A-mu)@proj.T)@base)[:,:40]**2).mean()))
sc=np.abs((A-mu)@proj.T).max(0)/127
rows=[];index=[];tot=0
for a in P:
    for b in P:
        if (a,b) not in db: continue
        d=db[(a,b)]; X=(np.maximum(d['X'],floor)-mu)@proj.T; ap=np.sqrt(np.clip(d['ap'],0,1)); v=d['v'].astype(float); n=len(X); m,on=d['m'],d['on']; ms=d['dt']*1000
        # voicing without single gaps
        for i in range(1,n-1):
            if v[i-1]==v[i+1]!=v[i]: v[i]=v[i-1]
        Y=np.concatenate([X/ (sc*127)*1.0*np.sqrt(np.arange(C,0,-1)/C)[None]*0+X,],1)
        keep={0,n-1,m}|({on} if on>=0 else set())|{i for i in range(1,n) if v[i]!=v[i-1]}|{i-1 for i in range(1,n) if v[i]!=v[i-1]}; keep=sorted(keep)
        def split(i,j):
            if j-i<2: return []
            t=np.arange(i+1,j); L=X[i]+(X[j]-X[i])*((t-i)/(j-i))[:,None]; e=np.sqrt((((X[t]-L)@base)[:,:36]**2).mean(1)); La=ap[i]+(ap[j]-ap[i])*((t-i)/(j-i))[:,None]; e2=np.abs(ap[t]-La).mean(1)*.8; e=np.maximum(e,e2); k=int(e.argmax())
            if e[k]<.24: return []
            return split(i,t[k])+[int(t[k])]+split(t[k],j)
        K=sorted(set(keep)|{x for i,j in zip(keep,keep[1:]) for x in split(i,j)})
        r=np.zeros((len(K),C+4),np.int64); r[:,0]=[min(255,round(ms*(K[i]-K[i-1]))) if i else 0 for i in range(len(K))]
        r[:,1:C+1]=np.clip(np.round(X[K]/sc),-127,127)
        q=np.round(ap[K]*7).astype(int); r[:,C+1]=q[:,0]|q[:,1]<<3|(v[K]>0).astype(int)<<6; r[:,C+2]=q[:,2]|q[:,3]<<3; r[:,C+3]=q[:,4]
        rows.append((r&255).astype(np.uint8)); index.append([P.index(a),P.index(b),len(K),K.index(m),K.index(on) if on>=0 else 255]); tot+=len(K)
D=np.concatenate(rows).tobytes(); I=np.array(index,np.uint8).tobytes(); print(len(index),'pairs',tot,'rows',len(D)//1024,'KB, rows a pair',tot/len(index))
f=lambda x,d=4:[float(f'{v:.{d}g}') for v in np.asarray(x).ravel()]
meta=dict(C=C,phones=P,mean=f(mu),base=f(base),scale=f(sc)); b64=lambda x:base64.b64encode(x).decode()
meta['mid']={p:[int(v) for v in np.clip(np.round(((np.maximum(mid[p],floor)-mu)@proj.T)/sc),-127,127)] for p in P if p in mid and p!='_' and not p.endswith('.')}
name='female' if sid=='103' else 'male'
open(out,'w').write(f'''// The {name} voice: how the mouth moves from every sound to every other, measured, not recorded: no audio in here.
// Made with tools/voice (see there and README, "The voice"). Speaker model: VITS (MIT) trained on the VCTK corpus (CC BY 4.0).
export const voice = {json.dumps(meta,separators=(',',':'))};
voice.index = '{b64(I)}';
voice.data = '{b64(D)}';
''')

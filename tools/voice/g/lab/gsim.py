"""version G in Python, whole way: sounds + times of the vowels + notes → lengths, pitch, mouth, sound"""
from evalac import *; import pickle; from perf import PRE,POST,cls
PF=pickle.load(open('perf.pkl','rb')); DC,DR=pickle.load(open('durs.pkl','rb')); MV=PF['M']; HO=PF['H']; PCM=PF['PC']; Sg=PF['S']; esn,nsn=Sg['es'],Sg['ns']
def clen(q,w,n): 
    for k in ((q,w,min(n,3)),(q,'mid',min(n,3)),(q,'mid',2),(q,'mid',1)):
        if k in DC and DC[k][1]>=5: return DC[k][0]
    return .07
def layout(phr,n): # phrases as feedt.phrases gives them (ph, vowels, end) → tokens in frames; note list
    tok=[];notes_=[]; at=0
    def put(t,a,b):
        nonlocal at
        a=max(a,at); 
        if b<=a: return
        if a>at: tok.append(('_',at,a))
        tok.append((t,a,b)); at=b
    def cons(q,a,b):
        if q in STOP: c=int(round(a+(b-a)*DR.get(q,.6))); c=min(max(c,a+1),b-1) if b-a>2 else b; put(q+'c',a,c); put(q,c,b)
        else: put(q,a,b)
    for p in phr:
        ph=p['ph']; vi=[i for i,q in enumerate(ph) if q in VOW]; V=[int(round(v['t']*200)) for v in p['vowels']]; end=int(p['end']*200); m=min(len(vi),len(V)); vi,V=vi[:m],V[:m]
        if not m: continue
        on=ph[:vi[0]]; L=[clen(q,'start',len(on)) for q in on]; t=V[0]-int(round(200*sum(L))); 
        for q,l in zip(on,L): e=t+int(round(200*l)); cons(q,t,e if q is not on[-1] else V[0]); t=e
        for k in range(m):
            nx=vi[k+1] if k+1<m else len(ph); cs=ph[vi[k]+1:nx]; w='mid' if k+1<m else 'end'; L=[clen(q,w,len(cs)) for q in cs]; T1=V[k+1] if k+1<m else end; room=(T1-V[k])/200; f=min(1.,.6*room/max(1e-6,sum(L))) if L else 1; s=T1-sum(int(round(200*l*f)) for l in L); put(ph[vi[k]],V[k],s); t=s
            for q,l in zip(cs,L): e=t+int(round(200*l*f)); cons(q,t,e); t=e
            notes_.append((V[k],T1,p['vowels'][k]['note'],k==0,k==m-1))
    if at<n: tok.append(('_',at,n))
    return [(a,b,min(c,n)) for a,b,c in tok if b<n],notes_
def cross(a,b,w): return a*(1-w)+b*w
def sing(notes_,n,who,r,vib=1.,scoop=1.,nohold=False): # pitch (semitones) and what holds bring along
    st=np.full(n,np.nan); lev=np.zeros(n); pcs=np.zeros((n,8)); br=np.zeros(n); prev=None; hs=HO.get(who) or HO['acv']; hs=[h for h in hs if len(h[0])>200] or hs
    base=np.zeros(n); 
    for i,(a,b,note,first,last) in enumerate(notes_):
        iv=note-prev[2] if prev is not None and a-prev[1]<70 else None; c='S' if iv is None else cls(iv,False); L=min(b-a,POST); T_=MV[c]; ok=[t for t in T_ if t[1]>=min(L,POST-10)] or T_; 
        if iv is not None and c!='0': ok=sorted(ok,key=lambda t:abs(t[3]-abs(iv)))[:24]
        y,ln,_,_=ok[r.integers(len(ok))]; y=y.copy(); m=np.isnan(y); y[m]=(1. if c not in('S','0') else 0.)
        res=(prev[2]+y*iv) if c not in('S','0') else note+y*scoop
        s=a-PRE; hz=hs[r.integers(len(hs))][0]; o=int(r.integers(0,max(1,len(hz)-400))) ; k=np.arange(max(0,s),min(n,b)); j=np.clip(k-a-40,0,None); q=np.abs((j+o)%(2*len(hz)-2)-(len(hz)-1)); q=len(hz)-1-q; h=hz[q]; w=np.clip((k-a-60)/40,0,1); w=w*w*(3-2*w)
        x=np.where(k-s<PRE+POST,res[np.minimum(k-s,PRE+POST-1)],note); x=cross(x,note+h[:,0]*vib,w)
        # into the way from the note before
        ov=~np.isnan(st[k]); u=np.clip((k-s)/10,0,1); st[k]=np.where(ov,cross(np.nan_to_num(st[k]),x,u),x); g=0 if nohold else 1; lev[k]=cross(lev[k],h[:,1]*g,w); pcs[k]=cross(pcs[k],h[:,2:10]*g,w[:,None]); br[k]=cross(br[k],h[:,10]*g,w)
        prev=(a,b,note)
        if last:
            e=MV['E'][r.integers(len(MV['E']))][0]; k=np.arange(max(0,b-40),min(n,b+10)); st[k]=note+cross(np.nan_to_num(st[k],nan=note)-note,e[k-(b-40)],np.clip((k-(b-40))/20,0,1)); 
    v=np.flatnonzero(~np.isnan(st)); return np.interp(np.arange(n),v,st[v]),lev,pcs,br
def gsing(ac,S,phr,n,who,like=None,seed=0,f0=None,vocp=None,eff=0.,holdw=1.,rend=None):
    r=np.random.default_rng(seed); tok,nt=layout(phr,n); st,lev,pcs,br=sing(nt,n,like or who,r); g=440*2**((st-69)/12) if f0 is None else f0; d=dict(tok=tok,g=g.astype(np.float32),eff=np.full(n,eff,np.float32),spk=who); E,N,V=predict(ac,S,d,0,n,who,seed); vow=smooth(np.isin(np.concatenate([[ID[t]]*(b-a) for t,a,b in tok]),[ID[v] for v in VOW]).astype(float),21)[:,None]
    E=E+holdw*vow*esn*(lev[:,None]+pcs@PCM.T); N=N+holdw*vow*nsn*(lev+br)[:,None]*.7
    return (rend or render)(E,N,V,g),E,N,V,g,tok
if __name__=='__main__':
    from feedt import phrases,lab
    f=sys.argv[1]; p,o=load_(f); X=tests(); R={}; os.makedirs('ev',exist_ok=True); names={d['name']:d for d,_,_ in X}
    def put(k,i,y): y=y/np.sqrt((y**2).mean())*.06; R.setdefault(k,[]).append((human(y,SR),dns(y,SR))); wavw(f'ev/{i}_{k}.wav',y*2)
    from ladder import clips
    for i,((s,wf,a,b),(d,fa,fb)) in enumerate(zip(clips()[0],X)):
        L=lab(wf.replace('/wav/','/lab/').replace('.wav','.lab')); ph=phrases(L,a,b,d['f'][fa:fb]); 
        for q in ph: q['ph']=[z.rstrip('1') for z in q['text'][1:-1].split()]
        E,N,V=predict(p,o['S'],d,fa,fb); put('real times and pitch',i,render(E,N,V,d['g'][fa:fb])); put('G notes',i,gsing(p,o['S'],ph,fb-fa,s,seed=i)[0]); put('G notes, plain holds',i,gsing(p,o['S'],ph,fb-fa,s,seed=i,holdw=0.)[0]); put('G notes, real pitch',i,gsing(p,o['S'],ph,fb-fa,s,seed=i,f0=d['g'][fa:fb])[0]); put('G as f1 m6',i,gsing(p,o['S'],ph,fb-fa,'f1' if s=='aid' else 'm6',seed=i)[0])
    table(R)

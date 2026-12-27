"""where each sound of a sentence lies in its recording: the mouth model says it, then both are laid over each other"""
import sys,json; from ac import *; import numba as nb, pickle
DR_=pickle.load(open('durs.pkl','rb'))[1]
def bands(E,N,V): 
    w=np.gradient(GR)/1000.; L=.5*np.log(np.maximum(V[:,None],0)*np.exp(np.minimum(2*E,10))*.03+np.exp(np.minimum(2*N,10))+1e-7); L=L[:,:76].reshape(len(L),19,4).mean(2); v=V>.6; L=L-L[v].mean(0) if v.sum()>10 else L-L.mean(0); return np.maximum(L,L.max()-7.).astype(np.float32)
@nb.njit(cache=True,fastmath=True)
def dtw(A,B,va,vb,free,lam): # A: said [n], B: recorded [m]; free[i]: may be skipped or stay for nothing
    n,m=len(A),len(B); D=np.full((n,m),1e9,np.float32); S=np.zeros((n,m),np.int8)
    for i in range(n):
        for j in range(m):
            c=0.
            for k in range(A.shape[1]): c+=min(3.,abs(A[i,k]-B[j,k]))
            c=c/A.shape[1]+1.*abs(va[i]-vb[j])
            if i==0 and j==0: D[i,j]=c; continue
            q=1e9; s=0
            if i and j and D[i-1,j-1]<q: q=D[i-1,j-1]; s=0
            if j and D[i,j-1]+(0. if free[i] else lam)<q: q=D[i,j-1]+(0. if free[i] else lam); s=1
            if i and D[i-1,j]+(-c if free[i] else lam-c*.5)<q: q=D[i-1,j]+(-c if free[i] else lam-c*.5); s=2
            D[i,j]=q+c; S[i,j]=s
    p=np.zeros(m,np.int32); i,j=n-1,m-1
    while True:
        p[j]=i; s=S[i,j]
        if i==0 and j==0: break
        if s==0: i-=1; j-=1
        elif s==1: j-=1
        else: i-=1
    return p,D[n-1,m-1]/m
def tokens(ph): # [(phone, ms)] → tokens with frames
    o=[('_',30)]
    for p,ms in ph:
        n=max(2,round(ms/5)); 
        if p=='_': o.append(('_',12)); continue
        p='AX' if p not in ID else p
        if p in STOP: c=max(1,round(n*DR_.get(p,.6))); o+=[(p+'c',c),(p,max(1,n-c))]
        else: o.append((p,n))
    if o[-1][0]!='_': o.append(('_',12))
    o[-1]=('_',40); return o
def lay(tk): 
    r=[];t=0
    for p,n in tk: r.append((p,t,t+n)); t+=n
    return r,t
def align(p,S,d,ph,spk,rounds=3,lam=.25):
    tk=tokens(ph); B=bands(d['E'].astype(np.float32),d['N'].astype(np.float32),d['V']); g0=float(np.median(d['g'])); 
    for r in range(rounds):
        L,n=lay(tk); g=np.full(n,g0,np.float32); c,x=frames(L,g,np.zeros(n,np.float32),0,n); y=np.mean([fwd(p,c[None],x[None],np.array([SID[s]]),np.zeros((1,n,NZ),np.float32)).d[0] for s in spk],0); E=y[:,:K]*S['es']+S['em']; N=y[:,K:2*K]*S['ns']+S['nm']; V=np.clip((y[:,2*K]+1)/2,0,1); A=bands(E,N,V); fr=np.concatenate([[q=='_']*k for q,k in tk]); path,cost=dtw(A,B,V.astype(np.float32),d['V'].astype(np.float32),fr,lam); own=np.concatenate([[i]*k for i,(q,k) in enumerate(tk)])[path]
        o=[]; 
        for i,(q,k) in enumerate(tk): m=int((own==i).sum()); o.append((q,m))
        # every sound keeps at least a frame
        o=[(q,m if q=='_' else max(1,m)) for q,m in o]; ex=sum(m for _,m in o)-len(B)
        while ex>0: j=int(np.argmax([m for _,m in o])); o[j]=(o[j][0],o[j][1]-1); ex-=1
        o[-1]=(o[-1][0],o[-1][1]-ex) if ex<0 else o[-1]; tk=[(q,m) for q,m in o if m>0] if r==rounds-1 else [(q,max(m,2)) for q,m in o]
    return lay(tk)[0],float(cost)
if __name__=='__main__':
    p,o=load_('acg2.pkl'); S=o['S']
    if 'check' in sys.argv: # songs whose sounds are marked by hand: stretches of 6 s, told only the order and spoken lengths
        from evalac import tests; r=np.random.default_rng(0); er=[]; LEN=json.load(open('/tmp/par/phones.json')); ml={}; [ml.setdefault(a,[]).append(b) for s in LEN for a,b in s]; ml={k:np.median(v) for k,v in ml.items()}
        for d,a,b in tests():
            t=[q for q in d['tok'] if q[1]>=a and q[2]<=a+1300]; s0,s1=t[0][1],t[-1][2]; e=dict(E=d['E'][s0:s1],N=d['N'][s0:s1],V=d['V'][s0:s1],g=d['g'][s0:s1]); ph=[]; 
            for q,x,y in t:
                if q[-1]=='c' and q[:-1] in STOP: continue
                ph.append(('_' if q in('_','AP','EX','VF','Q','XX') else q,ml.get(q,60)))
            z,c=align(p,S,e,ph,['m2' if d['spk']=='acv' else 'f2']); own=np.concatenate([[q]*(y-x) for q,x,y in t]); got=np.concatenate([[q]*(y-x) for q,x,y in z])[:len(own)]; cl=lambda q:'_' if q in('_','AP','EX','VF','Q','XX') else q; same=np.mean([cl(u)==cl(v) for u,v in zip(own,got)]); near=np.mean([cl(v) in {cl(w) for w in own[max(0,i-6):i+7]} for i,v in enumerate(got)]); er.append((same,near)); print(d['name'],round(same,3),'within 30 ms',round(near,3),round(c,2))
        print(np.mean(er,0))
    else:
        J=json.load(open('speech.json')); R={}; n=0
        for k,j in J.items():
            f=f'fe/{k}.npz'
            if not os.path.exists(f): continue
            z=np.load(f); d=dict(E=z['E'],N=z['N'],V=z['V'],g=z['g']); T_,c=align(p,S,d,j['ph'],['kat'] if k[:3]=='kat' else [k[:2]]); R[k]=(T_,c); n+=1
        json.dump(R,open('align.json','w')); C_=np.array([c for _,c in R.values()]); print(n,'cost',np.percentile(C_,[5,50,95]).round(3))

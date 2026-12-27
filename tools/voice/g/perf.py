"""the performance: how the pitch gets to a note, stays on it and leaves it, cut out of real singing"""
from f0lib import *
import pickle
PRE,POST=24,100 # frames of 5 ms around the place where the vowel begins
def fillst(st):
    v=np.flatnonzero(~np.isnan(st)); return np.interp(np.arange(len(st)),v,st[v])
def cls(iv,legato):
    a=abs(iv)
    if a<.8: return '0'
    return ('L' if legato else '')+('U' if iv>0 else 'D')+('1' if a<2.6 else '2' if a<5.6 else '3')
def moves(D):
    out={}
    for d in D:
        st,o=notes(d); f=fillst(st); V=d['f']>0
        for i,(a,b,n) in enumerate(o):
            if b-a<44 or a<PRE+2: continue
            prev=o[i-1] if i else None; gap=a-prev[1] if prev else 1e9; seg=f[a-PRE:min(len(f),a+POST)]; ln=min(b-a,POST); y=np.full(PRE+POST,np.nan); 
            tail=f[a+ln//2:a+ln]-n
            if abs(np.median(tail))>.35 or np.abs(seg[PRE:PRE+ln]-n).max()>9: continue
            if gap>70 or prev is None:
                on=np.flatnonzero(V[a-PRE:a+5]); s=on[0] if len(on) else PRE
                if np.abs(seg[max(s,PRE-10):PRE+ln]-n).max()>4: continue
                y[:PRE+ln]=seg[:PRE+ln]-n; y[:s]=y[s]; c='S'
            else:
                iv=n-prev[2]; c=cls(iv,gap==0)
                if c=='0': y[:PRE+ln]=seg[:PRE+ln]-n; bad=np.abs(y[:PRE+ln]).max()>3
                else: y[:PRE+ln]=(seg[:PRE+ln]-prev[2])/iv; bad=np.nanmax(y)>1.9 or np.nanmin(y)<-.9 or abs(y[0])>.6
                if bad or prev[1]-prev[0]<20: continue
            out.setdefault(c,[]).append((y.astype(np.float32),ln,d['spk'],abs(iv) if c not in('S',) and prev else 0.))
            nx=o[i+1] if i+1<len(o) else None
            if (nx is None or nx[0]-b>60) and b-a>50:
                e=f[b-40:b+10]-n; w=V[b-40:b+10]; q=np.flatnonzero(w); e=e.copy(); 
                if len(q) and np.abs(e[:q[-1]]).max()<4: e[q[-1]:]=e[q[-1]]; out.setdefault('E',[]).append((e.astype(np.float32),50,d['spk'],0.))
    return out
def holds(D,S,PC): # long tones of the singers: pitch, level and the first shapes of the tone, all from the same moment
    H={}
    for d in D:
        if d['spk'] in('acv','aid'): L=[(a+70,b-16) for a,b,n in notes(d)[1] if b-a>260]
        else: L=[(a+60,b-40) for t,a,b in d['tok'] if t in VOW and b-a>240]
        st=fillst(np.where(d['f']>0,69+12*np.log2(np.maximum(d['f'],1)/440),np.nan))
        for a,b in L:
            v=d['V'][a:b]; 
            if b-a<160 or v.mean()<.99: continue
            p=st[a:b]; n=np.median(p); p=p-n
            if np.abs(p).max()>1.6: continue
            E=(d['E'][a:b]-S['em'])/S['es']; lv=E.mean(1); E=E-lv[:,None]; c=E@PC; N=(d['N'][a:b]-S['nm'])/S['ns']; nl=N[:,20:].mean(1)-lv
            q=np.column_stack([p,lv-lv.mean(),c-c.mean(0),nl-nl.mean()]).astype(np.float32); H.setdefault(d['spk'],[]).append((q,float(n),d['name'],d['tok'][0][0] if 0 else TOK[int(np.bincount(d['ph'][a:b]).argmax())]))
    return H
if __name__=='__main__':
    A=everything(); D=[d for d in A if not istest(d,A)]; import ac; S=ac.stats(D); r=np.random.default_rng(0); X=[]
    for d in D: v=np.flatnonzero(np.isin(d['ph'],[ID[q] for q in VOW])&(d['V']>.9)); v=r.choice(v,min(len(v),1500)); E=(d['E'][v]-S['em'])/S['es']; X.append(E-E.mean(1,keepdims=True))
    X=np.concatenate(X); u,s,vt=np.linalg.svd(X-X.mean(0),full_matrices=False); PC=vt[:8].T.astype(np.float32); print('shapes explain',np.cumsum(s**2/(s**2).sum())[:8].round(2))
    M=moves(D); H=holds(D,S,PC); pickle.dump(dict(M=M,H=H,PC=PC,S=S),open('perf.pkl','wb')); print({k:len(v) for k,v in M.items()}); print({k:(len(v),round(sum(len(q[0]) for q in v)/200)) for k,v in H.items()}); 
    for k,v in M.items(): Y=np.array([y for y,ln,_,_ in v if ln>=60 or k=='E']); len(Y) and print(k,np.nanmedian(Y[:,[0,8,16,24,28,32,40,50,64,84]] if k!='E' else Y[:,[0,10,20,30,40,49]],0).round(2))
    pickle.dump(dict(M=M,H=H,PC=PC,S=S),open('perf.pkl','wb'))

import numpy as np,json,glob,os
from feats import GR,K,HOP,SR
VOW='AA AE AH AO AW AX AY EH ER EY IH IY OW OY UH UW'.split(); CON='B CH D DH DX F G HH JH K L M N NG P R S SH T TH V W Y Z ZH'.split(); STOP='P T K B D G CH JH'.split()
TOK=['_','AP','EX','VF','Q','XX']+VOW+CON+[s+'c' for s in STOP]; ID={t:i for i,t in enumerate(TOK)}
MAP={'SP':'_','AP':'AP','EP':'EX','exh':'EX','axh':'EX','vf':'VF','cl':'Q','GS':'Q','mlem':'XX','hx':'HH','en':'N','MM':'M','Th':'TH'}
def tok(p): return MAP.get(p) or (p.upper() if p.upper() in ID and '/' not in p else (p.split('/')[1].upper() if p.startswith('en/') else 'XX'))
ALIGN=None
SPK=['acv','aid']+[f'f{i}' for i in range(1,10)]+[f'm{i}' for i in range(1,12)]+['kat']+[f'v{i}' for i in range(12)]; SID={s:i for i,s in enumerate(SPK)}
TESTS={'acv':(3,12,21,30,39),'aid':(3,15,27,39,45)}
def level(E,N,V): # loudness of a frame, roughly as heard: 300 Hz to 8 kHz
    b=(GR>200)&(GR<7000); w=np.gradient(GR)[b]; return .5*np.log((np.exp(2*N[:,b])*w).sum(1)/1e3+V*(np.exp(2*E[:,b])*w).sum(1)/2e2+1e-9)
def split(L,n,N,V):
    o=[]; hf=(GR>1500)&(GR<9000); e=N[:,hf].mean(1); 
    for a,b,p in L:
        t=tok(p); a,b=int(round(a*200)),int(round(b*200)); a=max(0,a); b=min(n,b)
        if b<=a: continue
        if t in STOP and b-a>=4:
            s=e[max(0,a-1):b]; d=np.diff(s); k=int(np.argmax(d[:max(1,len(d)-1)])); r=max(0,a-1)+k+1
            if s.max()-s.min()>.5 and r>a+1 and r<b: o+=[(t+'c',a,r),(t,r,b)]; continue
            o.append((t+'c',a,b)); continue
        if o and o[-1][0]==t and t in('_','AP'): o[-1]=(t,o[-1][1],b); continue
        o.append((t,a,b))
    return o
def smooth(x,w): k=np.hanning(w+2)[1:-1]; k/=k.sum(); return np.convolve(np.pad(x,w//2,mode='edge'),k,'valid')[:len(x)]
def load(f):
    z=np.load(f); n=len(z['f']); E,N,V=z['E'].astype(np.float32),z['N'].astype(np.float32),z['V']; b=os.path.basename(f)[:-4]; k=b.split('_'); s=k[1] if k[0]=='voc' else k[0]
    global ALIGN
    if k[0] in('kat','v0','v1'):
        if ALIGN is None: ALIGN=json.load(open('align.json'))
    if k[0]=='voc':
        v={'a':'AA','e':'EH','i':'IY','o':'AO','u':'UW'}[k[-1]]; on=V>.5; L=[]; i=0; lv=level(E,N,V); on&=lv>np.percentile(lv,90)-3
        while i<n:
            j=i
            while j<n and on[j]==on[i]: j+=1
            L.append((i/200,j/200,v if on[i] and j-i>40 else 'SP')); i=j
    else: L=json.loads(str(z['lab']))
    t=split(L,n,N,V) if k[0] not in('kat','v0','v1') else [tuple(q) for q in ALIGN[b][0]]; lv=level(E,N,V); w=(np.repeat([x[0] in VOW for x in t],[x[2]-x[1] for x in t]) if sum(x[2]-x[1] for x in t)==n else None)
    ph=np.full(n,ID['XX'],np.int32); wh=np.zeros(n,np.int32)
    for i,(q,a,c) in enumerate(t): ph[a:c]=ID[q]; wh[a:c]=i
    vow=np.isin(ph,[ID[v] for v in VOW])&(V>.5); g=lv.copy(); idx=np.flatnonzero(vow); g=np.interp(np.arange(n),idx,lv[idx]) if len(idx) else lv; med=np.median(lv[idx]) if len(idx) else 0; eff=smooth(g,121)-med
    return dict(name=b,spk=s,n=n,f=z['f'],g=z['g'],V=V,E=E.astype(np.float16),N=N.astype(np.float16),tok=t,ph=ph,wh=wh,lv=lv,eff=eff.astype(np.float32),med=med)
TAU=np.array([1,3,8,20,60],np.float32); CTX=3
def frames(tok,g,eff,a,b): # what the network is told, frames a to b
    ids=[ID['_']]*CTX+[ID[t] for t,_,_ in tok]+[ID['_']]*CTX; st=np.array([x[1] for x in tok]); en=np.array([x[2] for x in tok]); i=np.clip(np.searchsorted(st,np.arange(a,b),'right')-1,0,len(tok)-1); c=np.array([[ids[k+j] for j in range(2*CTX+1)] for k in range(len(tok))],np.int32)[i]
    t=np.arange(a,b); p=(t-st[i]).astype(np.float32); q=(en[i]-1-t).astype(np.float32); d=(en-st).astype(np.float32); D=np.log1p(np.minimum(np.concatenate([[60],[60],d,[60],[60]]),400))/4; lf=np.log2(g[a:b]/220.)
    x=[np.exp(-p[:,None]/TAU),np.exp(-q[:,None]/TAU),((p+.5)/d[i])[:,None],D[i+2][:,None],D[i+1][:,None],D[i+3][:,None],D[i][:,None],D[i+4][:,None],lf[:,None],(lf**2)[:,None],np.sin(3*lf)[:,None],np.cos(3*lf)[:,None],eff[a:b,None]]
    return c,np.concatenate(x,1).astype(np.float32)
NX=2*len(TAU)+11
def everything(pat='fe/*.npz',speech=False):
    F=sorted(glob.glob(pat)); talk=lambda f:os.path.basename(f).split('_')[0] in('kat','v0','v1')
    if speech: Q=json.load(open('align.json')); top=np.percentile([c for _,c in Q.values()],88); F=[f for f in F if not talk(f) or (os.path.basename(f)[:-4] in Q and Q[os.path.basename(f)[:-4]][1]<top)]
    else: F=[f for f in F if not talk(f)]
    return [load(f) for f in F]
def istest(d,all_):
    s=d['spk']; 
    if s in TESTS: names=sorted(x['name'] for x in all_ if x['spk']==s); return names.index(d['name']) in TESTS[s]
    return False

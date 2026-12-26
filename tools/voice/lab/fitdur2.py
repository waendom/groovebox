import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,sys,numpy as np,pickle,os
import dataset as DS
from tts import say
UN=set('P T K F S SH CH TH'.split()); rows=[];y=[];cl=[]; CLO={}
def feats_of(S,k):
    pass
T=json.load(open('texts.json'))
for sid in ('103','27'):
    cache=f'out/dur_{sid}.pkl'
    if not os.path.exists(cache):
        R=[]
        for u in T:
            ph=[];coda=[]
            for wi,w in enumerate(u['words']):
                sy=[s for s in u['syl'] if s['word']==wi]; ph+=w['phones']; coda+=[q for s in sy for q in [0]*len(s['on'])+[0]+[1]*len(s['off'])]
                if w['punct']: ph.append(w['punct'][0] if w['punct'][0] in ',.?' else '.'); coda.append(0)
                ph.append(' '); coda.append(0)
            y_,seg=say(ph[:-1],int(sid),noise=.4,noise_w=.4); lo,hi=(65,260) if sid=='27' else (110,400); r=DS.job((ph[:-1],coda[:-1],np.clip(y_*32767,-32768,32767).astype(np.int16),[(q[0],float(q[1]),float(q[2])) for q in seg],lo,hi,0)); R.append((r[4],r[5],r[3],r[0][:,4:32].mean(1)))
        pickle.dump(R,open(cache,'wb'))
    for u,(lab,bd,lf,lev) in zip(T,pickle.load(open(cache,'rb'))):
        P=[];i=0
        while i<len(lab):
            x=lab[i][0]
            if x=='_': i+=1; continue
            if x.endswith('c'): P.append((x[:-1],(bd[i+2]-bd[i])*5,(bd[i+1]-bd[i])*5)); i+=2
            else: P.append((x,(bd[i+1]-bd[i])*5,None)); i+=1
        S=u['syl']; q=0
        for k,s in enumerate(S):
            last=bool(s['punct']); st='w' if s.get('weak') else '1' if s['stress']>=1 else '2' if s['stress'] else '0'; prev=S[k-1] if k else None
            for part,j,x in [('on',j,x) for j,x in enumerate(s['on'])]+[('core',0,s['core'])]+[('off',j,x) for j,x in enumerate(s['off'])]:
                d=P[q]; q+=1; f={('p',x):1}
                if part=='core':
                    f[('st',st)]=1
                    if last: f[('last',)]=1
                    elif s['last']: f[('wend',)]=1
                    if s['off']: f[('off',)]=1
                    if len(s['off'])>1: f[('off2',)]=1
                    if (s['off'] and s['off'][0] in UN): f[('offU',)]=1
                else:
                    f[(part,'st',st)]=1; m=len(s[part])
                    if m>1: f[(part,'clu',min(j,1))]=1
                    if m>1 and j and x in('L','R','W','Y'): f[(part,'liq')]=1
                    if part=='on' and m==1 and (prev is None or not prev['off']): f[('on','free')]=1
                    if part=='on' and s['first']: f[('onword',)]=1
                    if part=='off' and last: f[('offlast',)]=1
                rows.append(f); y.append(np.log(max(8,d[1])))
                if d[2] is not None: CLO.setdefault((x,part),[]).append((d[2],d[1]-d[2]))
        assert q==len(P)
keys=sorted({k for r in rows for k in r},key=str); ix={k:i for i,k in enumerate(keys)}; X=np.zeros((len(rows),len(keys)+1)); X[:,-1]=1
for a,r in enumerate(rows):
    for k in r: X[a,ix[k]]=1
y=np.array(y); w=np.ones(len(y)); 
for it in range(6): R=np.eye(X.shape[1])*1.; R[-1,-1]=0; b=np.linalg.solve(X.T@(X*w[:,None])+R,X.T@(y*w)); e=y-X@b; w=1/np.maximum(1,np.abs(e)/.35)
print('rest',np.abs(e).mean(),len(y))
print({k[1]:round(float(np.exp(b[ix[k]]+b[-1]))) for k in keys if k[0]=='p'}); print({str(k):round(float(np.exp(b[ix[k]])),2) for k in keys if k[0]!='p'})
print({k:(round(np.median([a for a,_ in v])),round(np.median([c for _,c in v])),len(v)) for k,v in sorted(CLO.items())})

import sys,json,pickle,numpy as np,os
import dataset as DS
from tts import say
from trainm_f import feats
sid=sys.argv[1]; m=pickle.load(open(sys.argv[2],'rb')); P=m['P']; LB=m['LB']; li={l:i for i,l in enumerate(LB)}; C=m['C']; style=float(sys.argv[3]) if len(sys.argv)>3 else 0.
T={u['t']:u for u in json.load(open('texts.json'))}; H=[l.strip().strip('`;').replace('export const PHRASES=`','').replace("`.split('\\n')",'') for l in open('harvard.mjs')]; cache=f'out/harv_{sid}.pkl'
if not os.path.exists(cache):
    R=[]
    for t in H:
        if t not in T: continue
        ph=[];coda=[]
        for wi,w in enumerate(T[t]['words']):
            sy=[s for s in T[t]['syl'] if s['word']==wi]; c=[q for s in sy for q in [0]*len(s['on'])+[0]+[1]*len(s['off'])]
            ph+=w['phones']; coda+=c
            if w['punct']: ph.append(w['punct'][0] if w['punct'][0] in ',.?' else '.'); coda.append(0)
            ph.append(' '); coda.append(0)
        ph=ph[:-1];coda=coda[:-1]; y,seg=say(ph,int(sid),noise=.3,noise_w=.3); lo,hi=(65,260) if sid=='27' else (110,400)
        R.append(DS.job((ph,coda,np.clip(y*32767,-32768,32767).astype(np.int16),[(q[0],float(q[1]),float(q[2])) for q in seg],lo,hi,0)))
    pickle.dump(R,open(cache,'wb'))
R=pickle.load(open(cache,'rb')); lk=lambda x:np.where(x>0,x,.1*x); out=[]
for E,Ap,v,lf,lab,bd,_ in R:
    n=len(E); L=np.array([0,0]+[li.get(l[0],0) for l in lab]+[0,0]); st=np.array([0,0]+[l[1] for l in lab]+[0,0]); cd=np.array([0,0]+[l[2] for l in lab]+[0,0]); wd=np.array([0,0]+[l[3] for l in lab]+[0,0]); b=np.array(bd); dd=np.concatenate([[8,8],np.diff(b),[8,8]])
    seg=np.clip(np.searchsorted(b,np.arange(n),side='right')-1,0,len(lab)-1); pf=np.arange(n)-b[seg]; pe=b[seg+1]-1-np.arange(n); j=seg+2
    z=np.concatenate([P['em'][k][L[j-2+k]] for k in range(5)]+[feats(pf,pe,dd[j],dd[j-1],dd[j+1],st[j],st[j-1],st[j+1],cd[j],cd[j-1],cd[j+1],wd[j],wd[j+1],np.full(n,style))],1)
    o=lk(lk(z@P['w1']+P['b1'])@P['w2']+P['b2'])@P['w3']+P['b3']; S=(o[:,:C]*m['SC'])@m['base']+m['mu']; a=np.clip(o[:,C:C+5]/1.5,0,1)**2; V=(o[:,-1]/1.2>.5)
    F=np.where(lf>0,2.**lf,0); out.append(dict(S=np.round(S,3).ravel().tolist(),A=np.round(a,3).ravel().tolist(),V=V.astype(int).tolist(),F=F.tolist()))
json.dump(out,open('out/nn.json','w'))

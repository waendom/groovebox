import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,numpy as np,sys
T=json.load(open('texts.json')); D=json.load(open(f'prosody_{sys.argv[1]}.json'))
rows=[];y=[];meta=[];F0=[]
UN=set('P T K F S SH CH TH'.split())
for u,o in zip(T,D):
    P=o['P']; i=0; S=u['syl']; vf=[p['f'] for p in P if p['f']>0]; mean=np.mean(np.log2(vf))
    n=len(S); g0=0
    for k,s in enumerate(S):
        last=bool(s['punct']); seq=[('on',j,x) for j,x in enumerate(s['on'])]+[('core',0,s['core'])]+[('off',j,x) for j,x in enumerate(s['off'])]
        sylF=None
        for part,j,x in seq:
            p=P[i]; i+=1; f={('p',x):1}
            st='w' if s.get('weak') else '1' if s['stress']>=1 else '2' if s['stress'] else '0'
            if part=='core':
                f[('st',st)]=1
                if last: f[('last',st in '12')]=1
                elif s['last'] : f[('wend',)]=1
                if s['off']: f[('off',s['off'][0] in UN)]=1
                if len(s['off'])>1: f[('off2',)]=1
                if s['first'] and s['last']: f[('mono',)]=1
                sylF=p['f'] 
            else:
                f[(part,'st',st)]=1
                m=len(s[part]); 
                if m>1: f[(part,'clu',j==0)]=1
                if part=='off' and last: f[('offlast',)]=1
                if part=='on' and k>0 and S[k-1]['punct'] : f[('onfirst',)]=1
                if part=='on' and k==0: f[('on0',)]=1
                if part=='on' and s['first']: f[('onword',)]=1
            rows.append(f); y.append(np.log(max(.012,p['d'])))
        F0.append(dict(t=u['t'],k=k,g0=g0,stress=s['stress'],weak=bool(s.get('weak')),last=last,punct=s['punct'],f=12*(np.log2(sylF)-mean) if sylF else None,w=s['text'],first=k==g0))
        if last: g0=k+1
    assert i==len(P),u['t']
keys=sorted({k for r in rows for k in r},key=str); ix={k:i for i,k in enumerate(keys)}; X=np.zeros((len(rows),len(keys)+1)); X[:,-1]=1
for a,r in enumerate(rows):
    for k in r: X[a,ix[k]]=1
y=np.array(y); R=np.eye(X.shape[1])*1.2; R[-1,-1]=0; b=np.linalg.solve(X.T@X+R,X.T@y); e=y-X@b; print('rest (log)',e.std(),'of',y.std(),len(y)); 
for k in keys: print(k,round(float(np.exp(b[ix[k]]+(b[-1] if k[0]=='p' else 0))*(1000 if k[0]=='p' else 1)),2),end='; ')
print()
A=[x for x in F0 if x['f'] is not None]
import collections
G=collections.defaultdict(list)
for x in A: G[('weak' if x['weak'] else 's'+str(min(1,x['stress'])), 'last'+x['punct'][:1] if x['last'] else 'first' if x['first'] else 'mid')].append(x['f'])
for k in sorted(G): print(k,len(G[k]),'st',round(np.mean(G[k]),2),'sd',round(np.std(G[k]),2))

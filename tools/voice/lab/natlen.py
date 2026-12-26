import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,pickle,sys
T={u['t']:u for u in json.load(open('texts.json'))}; H=[l.strip().strip('`;').replace('export const PHRASES=`','').replace("`.split('\\n')",'') for l in open(HERE+'/../harvard.mjs')]; H=[t for t in H if t in T]
R=pickle.load(open(f'out/harv_{sys.argv[1]}.pkl','rb')); out=[]
for t,(E,Ap,v,lf,lab,bd,_) in zip(H,R):
    P=[];i=0
    while i<len(lab):
        x=lab[i][0]
        if x=='_': i+=1; continue
        if x.endswith('c'): P.append((x[:-1],(bd[i+2]-bd[i])*5,(bd[i+1]-bd[i])*5)); i+=2
        else: P.append((x,(bd[i+1]-bd[i])*5,0)); i+=1
    q=0;S=[]
    for s in T[t]['syl']:
        d={'on':[],'off':[],'son':[],'soff':[]}
        for x in s['on']: d['on'].append(P[q][1]/1000); d['son'].append(P[q][2]/1000); q+=1
        d['core']=P[q][1]/1000; q+=1
        for x in s['off']: d['off'].append(P[q][1]/1000); d['soff'].append(P[q][2]/1000); q+=1
        S.append(d)
    out.append((t,S))
json.dump(dict(out),open(f'out/natlen_{sys.argv[1]}.json','w')); print(len(out))

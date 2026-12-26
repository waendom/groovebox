import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,pickle,subprocess
out={}
for sid,v in(('103','f'),('27','m')):
    subprocess.run(['python3',HERE+'/../evalnn.py',sid,f'dia/{sid}_m.pkl','1'],check=True); nn=json.load(open('out/nn.json')); R=pickle.load(open(f'out/harv_{sid}.pkl','rb')); L=[]
    for r,o in list(zip(R,nn))[:12]:
        lab,bd=r[4],r[5]; u=[];i=0
        while i<len(lab):
            x,st,cd,w=lab[i]
            if x.endswith('c'): u.append(dict(id=x[:-1],ms=(bd[i+2]-bd[i])*5,shut=(bd[i+1]-bd[i])*5,stress=st,coda=bool(cd),word=w)); i+=2
            else: u.append(dict(id=x,ms=(bd[i+1]-bd[i])*5,shut=0,stress=st,coda=bool(cd),word=w)); i+=1
        L.append(dict(u=u,S=o['S'],A=o['A'],V=o['V']))
    out[v]=L
json.dump(out,open('out/units.json','w'))

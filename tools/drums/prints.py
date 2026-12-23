# what was heard on the recordings, as numbers for the test (tests/drum-prints.json), and the distances for the README
import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from lib import *
from order import ORDER
from specs import SPECS
EDG=np.array([0,.005,.012,.025,.05,.1,.2,.35,.6,1.,1.6]); OUT=HERE+'/out/'
SPEC={(s['kind'],s['name']):s for s in SPECS}; prints={}
for kind,items in ORDER.items():
    for it in items:
        name,shown=(it if isinstance(it,tuple) else (it,it)); f=OUT+kind+'_'+name.replace(' ','_'); sp=SPEC[(kind,name)]; st=sp.get('states') or [sp]
        if not os.path.exists(f+'.json'): print('missing',f); continue
        for i,s in enumerate(st):
            z=np.load(f+'_%d.npz'%i); x=[z['ref'].astype(float)]+([z['near'].astype(float)] if len(z['near'])!=len(z['ref']) or not np.allclose(z['near'],z['ref']) else []); L=min(len(q) for q in x)/SR; e=EDG[EDG<=L+1e-6]; n=max(3,len(e))
            if len(e)<n: x=[np.concatenate([q,np.zeros(int(.03*SR))]) for q in x]
            B=10*np.log10(np.mean([10**(bands(q,edges=EDG[:n])/10) for q in x],0)); top=B.max()
            prints['%s:%s:%g'%(kind,shown,s.get('at',0))]=[[int(round(max(v,top-60))) for v in row] for row in B]
json.dump(dict(edge=EDG.tolist(),makes=prints),open(HERE+'/../../tests/drum-prints.json','w'),separators=(',',':')); print(len(prints),'prints',os.path.getsize(HERE+'/../../tests/drum-prints.json')//1024,'KB')

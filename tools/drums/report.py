# every make as a pad plays it against its recording, and two takes of the same drum against each other -> report.json
import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from lib import *
from order import ORDER
from specs import SPECS
from multiprocessing import Pool
O=HERE+'/'; SPEC={(s['kind'],s['name']):s for s in SPECS}
ff=lambda p:np.fromfile(p,np.float32).astype(float)
def trim(x): return x[onset(x):]
def one(a):
    kind,shown,at,file,mach=a; name=[(i if isinstance(i,str) else i[0]) for i in ORDER[kind] if (i if isinstance(i,str) else i[1])==shown][0]; sp=SPEC[(kind,name)]; st=sp.get('states') or [sp]; i=[k for k,s in enumerate(st) if abs(s.get('at',0)-at)<1e-3][0]
    z=np.load(O+'out/%s_%s_%d.npz'%(kind,name.replace(' ','_'),i)); ref=z['ref'].astype(float); near=z['near'].astype(float); y=ff(O+'final/'+file).reshape(2,-1)
    d=np.mean([dist(ref,trim(v)) for v in y]); d0=dist(ref,near) if not(len(near)==len(ref) and np.allclose(near,ref)) else None
    return dict(kind=kind,name=shown,at=at,mach=mach,d=float(d),d0=None if d0 is None else float(d0))
if __name__=='__main__':
    L=json.load(open(O+'final/list.json'))
    with Pool(2) as p: R=p.map(one,L)
    json.dump(R,open(O+'report.json','w')); md=lambda v:float(np.median(v))
    for m in (False,True):
        q=[r for r in R if r['mach']==m]; print('machines' if m else 'real',len(q),'median %.2f, takes %s'%(md([r['d'] for r in q]),'%.2f'%md([r['d0'] for r in q if r['d0']]) if any(r['d0'] for r in q) else '-'))
        for k in ORDER:
            w=[r for r in q if r['kind']==k]
            if w: print('  %-7s %2d  %.2f  takes %s  worst %s'%(k,len(w),md([r['d'] for r in w]),'%.2f'%md([r['d0'] for r in w if r['d0']]) if any(r['d0'] for r in w) else '-',', '.join('%s@%g %.1f'%(r['name'],r['at'],r['d']) for r in sorted(w,key=lambda r:-r['d'])[:4])))

import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from multiprocessing import Pool
import time, traceback, io, contextlib
import os
OUT=os.environ.get('OUTD',HERE+'/out/')
MORE=eval(os.environ.get('MORE','{}'))
def key(s): return s['kind']+'_'+s['name'].replace(' ','_')
def go(k):
    import fit, specs
    s=[x for x in specs.SPECS if key(x)==k][0]; t=time.time(); b=io.StringIO()
    try:
        with contextlib.redirect_stdout(b): mk,o=fit.fit(dict(s,**MORE))
        fit.json.dump(dict(kind=s['kind'],make=mk,d=[x['d'] for x in o],d0=[x['d0'] for x in o]),open(OUT+k+'.json','w'))
        for i,x in enumerate(o): fit.np.savez(OUT+k+'_%d.npz'%i,ref=x['near'][0],near=x['near'][-1],sim=x['sim'][0])
        return '\n'.join(l for l in b.getvalue().split('\n') if '|' in l or 'leave' in l or 'falls' in l)+'   %.0f s'%(time.time()-t)
    except Exception: return k+' FAILED '+traceback.format_exc()[-700:]
if __name__=='__main__':
    import specs, os; os.makedirs(OUT,exist_ok=True); want=sys.argv[1:]
    ks=[key(s) for s in specs.SPECS if all(len(x['layers']) for x in (s.get('states') or [s]))]; 
    if want: ks=[k for k in ks if any(k==w or k.startswith(w+'_') or (w.endswith('*') and k.startswith(w[:-1])) for w in want)]
    else: ks=[k for k in ks if not os.path.exists(OUT+k+'.json')]
    pass
    print(len(ks),'to do',flush=True)
    with Pool(2) as p:
        for r in p.imap_unordered(go,ks): print(r,flush=True)

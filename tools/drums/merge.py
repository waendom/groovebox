# the better of two runs on the same recording: argv dirs -> out
import os, sys; HERE=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,HERE)
from lib import *
import glob, shutil
from multiprocessing import Pool
def one(a):
    k=a.split('/')[1][:-5]; n=len(glob.glob('out/%s_[0-9].npz'%k)); R=[]
    refs=[np.load('out/%s_%d.npz'%(k,i)) for i in range(n)]; now=float(np.mean([dist(z['ref'],z['sim']) for z in refs])); best=(now-.03,None)
    for d in sys.argv[1:]:
        if not os.path.exists('%s/%s.json'%(d,k)): continue
        try: v=float(np.mean([dist(z['ref'],np.load('%s/%s_%d.npz'%(d,k,i))['sim']) for i,z in enumerate(refs)]))
        except Exception as e: continue
        if v<best[0]: best=(v,d)
    if best[1]:
        for f in ['%s.json'%k]+['%s_%d.npz'%(k,i) for i in range(n)]:
            if f.endswith('npz'):
                # the recording stays the cleaned one
                o=np.load(best[1]+'/'+f); z=np.load('out/'+f); np.savez('out/'+f,ref=z['ref'],near=z['near'],sim=o['sim'])
            else: shutil.copyfile(best[1]+'/'+f,'out/'+f)
        return '%-16s %.2f -> %.2f (%s)'%(k,now,best[0],best[1])
if __name__=='__main__':
    with Pool(2) as p:
        for r in p.imap(one,sorted(glob.glob('out/*.json'))):
            if r: print(r)

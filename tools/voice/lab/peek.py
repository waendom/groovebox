import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import pickle,numpy as np,analyse as A,sys
D=pickle.load(open('dia/103_0.syn','rb')); R=[A.job(o+(100,400)) for o in D[:120]]; np.random.seed(2)
for k,v in [x for r in R for x in r]:
    if (k[0] in A.STOP or k[1] in A.STOP or 'AX' in k) and np.random.rand()<.25: print(k,'m',v['m'],'on',v['on'],'v',''.join('1' if q else '.' for q in v['v']),(v['S'][:, :30].mean(1)*8.7).round().astype(int).tolist())

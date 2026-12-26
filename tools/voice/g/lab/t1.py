from t0 import *
import sys
NAMES=['SOUL F','EDGE F','SOUL M','VELVET M','CLEAR M','SMOKE M']; r=lambda d,s,i:np.fromfile(f'{d}/{s}_{i}.f32',np.float32).astype(float)
for d in sys.argv[1:]:
    for it in ('melody','fast','plosives','vowels'):
        H=[human(r(d,s,it),48000) for s in range(6)]; N=np.mean([dns(r(d,s,it),48000) for s in range(6)],0)
        print(d,it,' '.join(f'{k} {np.mean([h[k] for h in H]):.2f}' for k in H[0]),'dnsmos',N.round(2),'| margins',[round(h['margin'],1) for h in H],flush=True)

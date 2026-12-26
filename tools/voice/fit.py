"""fit.py NAME…   how probable the sung text is to the recogniser (mean log probability per token), finer than counting errors"""
import sys,glob,numpy as np, asr
from asr import *
asr._load(); INV={v:k for k,v in asr._tok.items()}
def toks(text):
    b=(' '+text).encode(); n=len(b); best=[(0,None)]+[(1e9,None)]*n
    for i in range(1,n+1):
        for j in range(max(0,i-16),i):
            t=INV.get(b[j:i])
            if t is not None and best[j][0]+1<best[i][0]: best[i]=(best[j][0]+1,(j,t))
    out=[];i=n
    while i: j,t=best[i][1]; out.append(t); i=j
    return out[::-1]
def fit(x,sr,text):
    x=np.asarray(x,np.float64); g=gcd(sr,16000); x=resample_poly(x,16000//g,sr//g); x=x/(np.abs(x).max()+1e-9)*.7; x=np.pad(x,(4000,8000))
    ck,cv=asr._enc.run(None,{'mel':features(x)}); T=toks(text); k=np.zeros((6,1,448,512),np.float32); v=k.copy(); seq=[50257,50362]+T
    lg,_,_=asr._dec.run(None,{'tokens':np.array([seq],np.int64),'in_n_layer_self_k_cache':k,'in_n_layer_self_v_cache':v,'n_layer_cross_k':ck,'n_layer_cross_v':cv,'offset':np.array([0],np.int64)})
    s=0.
    for i,t in enumerate(T): l=lg[0,1+i].astype(np.float64); l-=l.max(); s+=max(-8,l[t]-np.log(np.exp(l).sum()))
    return s/len(T)
T=['I feel alive. I feel alive tonight.','Take me somewhere I have never been.','Let the rhythm carry me.','Under the midnight sky.','Nothing can change the way I love you.','Through the rain and through the fire.','Give me one more reason to stay.','The river runs down to the silver sea.','Dance with the shadows on the wall.','Hold on to every dream you have.']
def score(d):
    r=[fit(*readwav(f),T[int(f[-5])]) for f in sorted(glob.glob(f'out/v_{d}/*.wav'))]; return np.array(r)
if __name__=='__main__':
    for d in sys.argv[1:]: r=score(d); print(d,round(r.mean(),3),' '.join(f'{x:.2f}' for x in r),flush=True)

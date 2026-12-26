import os,sys,numpy as np
from asr import *
P=[l.strip().strip('`;').replace("export const PHRASES=`","").replace("`.split('\\n')","") for l in open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'harvard.mjs'))]; P=[p for p in P if p]
for d in sys.argv[1:]:
    W=[];C=[];L=[];bad=[]
    for i,t in enumerate(P):
        x,sr=readwav(f'{d}/{i:02d}.wav'); h,lp=transcribe(x,sr); W.append(min(1,wer(t,h)));C.append(min(1,cer(t,h)));L.append(lp)
        if C[-1]>.08: bad.append((round(C[-1],2),t,h))
    print(d,'WER',round(np.mean(W),3),'CER',round(np.mean(C),3),'logp',round(np.mean(L),3))
    for b in sorted(bad,reverse=True)[:int(12)]: print('  ',b,flush=True)

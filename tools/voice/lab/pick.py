import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,numpy as np
from tts import say
from asr import *
from dsp import f0track
P=json.load(open('phr.json'))
for sid in [103,42,15,66,64, 36,27,55,31,85,77]:
    C=[];L=[];H=[];F=[];bad=[]
    for i,o in P.items():
        ph=[p for p in o['ph'] if p in IPAK or p[0].isalpha() or p in ' ,.?!'] if False else o['ph']
        y,_=say(ph,sid,noise=.25,noise_w=.2); h,lp=transcribe(y,22050); c=cer(o['t'],h); C.append(c); L.append(lp)
        if c>.05: bad.append(h)
        f,s=f0track(y,22050,220); H.append(s[f>0].mean()); F.append(np.median(f[f>0]))
    print(sid,'F0',round(np.mean(F)),'CER',round(np.mean(C),3),'lp',round(np.mean(L),3),'HNR',round(np.mean(H),3),bad[:3],flush=True)

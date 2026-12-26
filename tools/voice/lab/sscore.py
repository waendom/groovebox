import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import sys,numpy as np
from asr import *
T=['I feel alive. I feel alive tonight.','Take me somewhere I have never been.','Let the rhythm carry me.','Under the midnight sky.','Nothing can change the way I love you.']
d=sys.argv[1]; N=['SOUL F','EDGE F','SOUL M','VELVET M','CLEAR M','SMOKE M']; al=[]
for s in range(6):
    C=[];H=[]
    for i,t in enumerate(T):
        try: x,sr=readwav(f'{d}/{s}_{i}.wav')
        except FileNotFoundError: continue
        h,lp=transcribe(x,sr); C.append(min(1,cer(t,h))); H.append(h)
    if C: print(N[s],'CER',round(np.mean(C),3),H); al+=C
print('all',round(np.mean(al),3))

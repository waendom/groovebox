import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import sys, json, subprocess, glob, numpy as np
from asr import *
P=json.loads(subprocess.run(['node','--input-type=module','-e',"import {PHRASES} from '"+HERE+"/../phrases.mjs'; console.log(JSON.stringify(PHRASES))"],capture_output=True,text=True).stdout)
for d in sys.argv[1:]:
    W=[];C=[]
    for i,t in enumerate(P):
        try: x,sr=readwav(f'{d}/{i:02d}.wav')
        except FileNotFoundError: print(i,t,'-- none'); continue
        h,lp=transcribe(x,sr); w,c=wer(t,h),cer(t,h); print(f'{i:2d} wer {w:.2f} cer {c:.2f}  {t}  ->  {h}')
        if i not in (7,8,9,10,11,12): W.append(w);C.append(c)
    print(d,'WER',round(np.mean(W),3),'CER',round(np.mean(C),3))

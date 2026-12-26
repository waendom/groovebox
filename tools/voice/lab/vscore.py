import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import sys,glob,re,numpy as np
from asr import *
T=['I feel alive. I feel alive tonight.','Take me somewhere I have never been.','Let the rhythm carry me.','Under the midnight sky.','Nothing can change the way I love you.','Through the rain and through the fire.','Give me one more reason to stay.','The river runs down to the silver sea.','Dance with the shadows on the wall.','Hold on to every dream you have.']
for d in sys.argv[1:]:
    C=[];H=[]
    for f in sorted(glob.glob(f'out/v_{d}/*.wav')):
        x,sr=readwav(f); h,_=transcribe(x,sr); t=T[int(f[-5])]; C.append(min(1,cer(t,h))); H.append(h)
    print(d,round(np.mean(C),3),[round(float(c),2) for c in C],flush=True)

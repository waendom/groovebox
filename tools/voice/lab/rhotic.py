import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import numpy as np
from tts import say
from dsp import *
from scipy.signal import find_peaks
fr=np.arange(513)*22050/1024
for sid in [1,15,100,62,103,19,65,17,42,64,66,44,54, 14,43,31,9,77,36,46,72,38,27,55,85]:
    d=[];pk=[]
    for P in ['HH ER1 | B ER1 D | W ER1 K .','DH AH0 | HH ER1 T | G ER1 L | S ER1 V D .']:
        L=[]
        for w in P.split('|'): L+=w.split()+[' ']
        y,seg=say(L,sid,rate=1.3,noise=.1,noise_w=.1); f,s=f0track(y,22050,110)
        for p,a,b in seg:
            if p=='ER1':
                E=np.mean([envelope(y,22050,t,f[min(len(f)-1,int(t*200))]) for t in np.linspace(a+.25*(b-a),a+.7*(b-a),5)],0)*4.34
                d.append(E[(fr>1500)&(fr<1950)].max()-E[(fr>2350)&(fr<2900)].max()); q,_=find_peaks(E[:180],prominence=1.); pk.append([int(fr[k]) for k in q[:4]])
    print(sid,'rhotic dB',round(np.mean(d),1),pk[:4])

import os,sys; HERE=os.path.dirname(os.path.abspath(__file__)); ROOT=os.path.join(HERE,'../../..'); sys.path[:0]=[HERE,os.path.join(HERE,'..'),os.path.join(HERE,'../g2p')]
import json,sys,wave,numpy as np
import analyse as A
from asr import readwav
from fast import f0fast,apfast
from dsp import envelope
out=[]
for i in range(40):
    y,sr=readwav(f'out/hrefF/{i:02d}.wav'); y=y.astype(float); f,s=f0fast(y,22050,110,lo=110,hi=400); ts=np.arange(0,len(y)/22050-.02,.005); S=[];ap=[];V=[];F=[]
    for t in ts:
        k=min(len(f)-1,int(round(t*200))); ff=f[k]; e=envelope(y,22050,t,ff if ff>0 else 300.); S.append(A.B@e*.5); V.append(int(ff>0)); F.append(float(ff))
        if ff>0:
            h=int(2*22050/ff); c=int(t*22050); a=max(0,c-h); z=min(len(y),c+h); ap.append(apfast(np.abs(np.fft.rfft(y[a:z]*np.hanning(z-a),4096))**2,ff))
        else: ap.append(np.ones(5))
    out.append(dict(S=np.round(np.array(S),3).ravel().tolist(),A=np.round(np.array(ap),3).ravel().tolist(),V=V,F=F))
json.dump(out,open('out/copy.json','w'))
